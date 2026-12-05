import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { sanitizeStateBounds } from './antiCheat';
import type { GameState, LeagueTier } from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function subscribeAuth(
  cb: (user: User | null) => void,
): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export interface OnlineTeamRecord {
  name?: string;
  ovr?: number;
  leagueTier?: LeagueTier;
  leagueGroup?: number;
}

export function subscribePublicTeams(
  authReady: boolean,
  uid: string | null,
  onTeams: (teams: Record<string, OnlineTeamRecord>) => void,
): () => void {
  if (!authReady || !uid) return () => {};
  const path = 'teams';
  const q = query(
    collection(db, path),
    where('leagueTier', '>=', 0),
    where('leagueTier', '<=', 3),
    limit(50),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const next: Record<string, OnlineTeamRecord> = {};
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        next[docSnap.id] = {
          name: typeof d.name === 'string' ? d.name : 'Menajer',
          ovr: typeof d.ovr === 'number' ? d.ovr : 60,
          leagueTier:
            typeof d.leagueTier === 'number'
              ? (Math.max(0, Math.min(3, d.leagueTier)) as LeagueTier)
              : 3,
          leagueGroup: typeof d.leagueGroup === 'number' ? d.leagueGroup : 0,
        };
      });
      onTeams(next);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => (item === undefined ? null : stripUndefinedDeep(item))) as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

export async function loadCloudSave(uid: string): Promise<{
  exists: boolean;
  save: Partial<GameState> | null;
  createdAt?: Timestamp;
}> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) {
      return { exists: false, save: null };
    }
    const data = snap.data();
    return {
      exists: true,
      save: (data.save as Partial<GameState>) || null,
      createdAt: data.createdAt as Timestamp | undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudSave(
  uid: string,
  state: GameState,
  ovr: number,
): Promise<void> {
  const sanitized = sanitizeStateBounds(state);
  const clubName = (sanitized.name || 'Atmaca Kulübü').trim().slice(0, 32) || 'Atmaca';
  const leagueTier = Math.max(0, Math.min(3, Math.floor(sanitized.leagueTier))) as LeagueTier;
  const leagueGroup = Math.max(0, Math.min(3, Math.floor(sanitized.leagueGroup)));
  const safeOvr = Math.max(
    0,
    Math.min(115, Math.round(Number.isFinite(ovr) ? ovr : 60)),
  );
  const boundedSave = stripUndefinedDeep({
    ...sanitized,
    leagueTier,
    leagueGroup,
    pullHistory: (sanitized.pullHistory || []).slice(0, 50),
    dayAlerts: (sanitized.dayAlerts || []).slice(-35),
    seasonHistory: (sanitized.seasonHistory || []).slice(-20),
  });

  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  try {
    const existing = await getDoc(userRef);
    if (!existing.exists()) {
      await setDoc(userRef, {
        ownerUid: uid,
        clubName,
        leagueTier,
        leagueGroup,
        ovr: safeOvr,
        save: boundedSave,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        clubName,
        leagueTier,
        leagueGroup,
        ovr: safeOvr,
        save: boundedSave,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  const teamPath = `teams/${uid}`;
  const teamRef = doc(db, 'teams', uid);
  try {
    const existingTeam = await getDoc(teamRef);
    if (!existingTeam.exists()) {
      await setDoc(teamRef, {
        ownerUid: uid,
        name: clubName,
        ovr: safeOvr,
        leagueTier,
        leagueGroup,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(teamRef, {
        name: clubName,
        ovr: safeOvr,
        leagueTier,
        leagueGroup,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, teamPath);
  }
}
