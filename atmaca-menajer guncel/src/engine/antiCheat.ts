import { CARDS_BY_ID } from '../data/cards';
import { FORMATIONS } from '../data/formations';
import type { GameState, LeagueTier } from '../types';

export const MAX_AP = 250_000;
export const MAX_LEGACY_UNSEALED_AP = 25_000;
export const MAX_OFF_DAYS = 365;
export const MAX_MERGES_CAP = 6;
export const MAX_AFK_HOURS = 8;
export const MAX_AFK_REWARD = 160;
export const MAX_PENALTY_RUN_AP = 150;
export const MAX_FREEKICK_RUN_AP = 150;
export const MAX_JUGGLE_RUN_AP = 180;
export const MAX_JUGGLE_RUN_STREAK = 120;

export const VALID_FORMATIONS = new Set<string>(
  FORMATIONS.flatMap(([, list]) => list),
);

const VALID_TITLES = new Set<string>([
  'Karadeniz Beyi',
  'Fırtına Mimarı',
  'Rize Efsanesi',
  'Atmaca İmparatoru',
]);

const VALID_FRAMES = new Set<string>([
  'default',
  'emerald',
  'wave',
  'champion',
]);

const VALID_THEMES = new Set<string>([
  'default',
  'night_storm',
  'golden_cage',
  'northern_lights',
]);

const SEAL_PEPPER = 'Rize53!Atmaca#AntiTamper$2026_v2';

function fnv1a32(input: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  // Murmur-style avalanche mixing
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

function buildCanonicalDigestInput(s: GameState): string {
  const sortNumRecord = (rec: Record<string, number> | undefined) =>
    Object.entries(rec || {})
      .filter(([, v]) => Number(v) > 0)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => `${k}:${Math.floor(v)}`)
      .join(',');

  const sortBoolRecord = (rec: Record<string, boolean> | undefined) =>
    Object.entries(rec || {})
      .filter(([, v]) => Boolean(v))
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k]) => k)
      .join(',');

  return [
    `ap=${Math.floor(s.ap)}`,
    `off=${Math.floor(s.off)}`,
    `afk=${Math.floor(s.afk)}`,
    `tier=${s.leagueTier}`,
    `grp=${s.leagueGroup}`,
    `cards=${sortNumRecord(s.cards as unknown as Record<string, number>)}`,
    `dupes=${sortNumRecord(s.dupes as unknown as Record<string, number>)}`,
    `merges=${sortNumRecord(s.merges as unknown as Record<string, number>)}`,
    `pt=${sortNumRecord(s.pt)}`,
    `shards=${s.shop?.legendShards || 0}`,
    `slots=${s.shop?.unlockedPresetSlots || 1}`,
    `titles=${(s.shop?.unlockedTitles || []).slice().sort().join(',')}`,
    `frames=${(s.shop?.unlockedFrames || []).slice().sort().join(',')}`,
    `themes=${(s.shop?.unlockedThemes || []).slice().sort().join(',')}`,
    `qd=${s.quests?.dailyDay || -1}:${sortBoolRecord(s.quests?.dailyClaimed)}`,
    `qw=${s.quests?.weeklyIdx || -1}:${sortBoolRecord(s.quests?.weeklyClaimed)}`,
    `sd=${s.shop?.dailyDay || -1}:${sortBoolRecord(s.shop?.dailyPurchased)}`,
    `sw=${s.shop?.weeklyIdx || -1}:${sortBoolRecord(s.shop?.weeklyPurchased)}`,
    `camp=${s.shop?.campDay || -1}:${(s.shop?.campIds || []).slice().sort().join(',')}`,
    `seasons=${(s.seasonHistory || []).length}`,
    `badges=${(s.badges || []).slice().sort().join(',')}`,
  ].join('|');
}

export function computeStateSignature(state: GameState): string {
  const payload = `${SEAL_PEPPER}|${buildCanonicalDigestInput(state)}`;
  const h1 = fnv1a32(payload, 0x811c9dc5);
  const h2 = fnv1a32(payload.split('').reverse().join(''), 0x9e3779b9);
  const h3 = fnv1a32(`${h1}:${h2}:${SEAL_PEPPER}`, 0x517cc1b7);
  return `${h1.toString(36)}.${h2.toString(36)}.${h3.toString(36)}`;
}

export interface SealedStorageEnvelope {
  v: 2;
  data: GameState;
  sig: string;
}

export function createSealedEnvelope(state: GameState): SealedStorageEnvelope {
  return {
    v: 2,
    data: state,
    sig: computeStateSignature(state),
  };
}

export function verifySealedEnvelope(
  rawParsed: unknown,
): { status: 'valid'; data: Partial<GameState> } | { status: 'legacy'; data: Partial<GameState> } | { status: 'tampered' } {
  if (!rawParsed || typeof rawParsed !== 'object') {
    return { status: 'tampered' };
  }

  const obj = rawParsed as Record<string, unknown>;
  if (obj.v === 2 && obj.data && typeof obj.data === 'object' && typeof obj.sig === 'string') {
    const candidate = obj.data as GameState;
    const expectedSig = computeStateSignature(candidate);
    if (obj.sig === expectedSig) {
      return { status: 'valid', data: candidate };
    }
    return { status: 'tampered' };
  }

  // Legacy unsigned JSON from prior version before v2 seal
  return { status: 'legacy', data: rawParsed as Partial<GameState> };
}

export function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(num)));
}

export function addApSafely(
  currentAp: number,
  delta: number,
  maxSingleGain = 5000,
): number {
  const base = clampInt(currentAp, 0, MAX_AP, 0);
  if (!Number.isFinite(delta) || delta <= 0) return base;
  const safeGain = Math.min(maxSingleGain, Math.floor(delta));
  return Math.min(MAX_AP, base + safeGain);
}

export function spendApSafely(currentAp: number, cost: number): number | null {
  const base = clampInt(currentAp, 0, MAX_AP, 0);
  if (!Number.isFinite(cost) || cost < 0) return null;
  const intCost = Math.floor(cost);
  if (base < intCost) return null;
  return base - intCost;
}

export function sanitizeStateBounds(
  state: GameState,
  options?: { isUnsealedLegacy?: boolean },
): GameState {
  const now = Date.now();
  const apCap = options?.isUnsealedLegacy ? MAX_LEGACY_UNSEALED_AP : MAX_AP;

  const cards: Record<number, number> = {};
  for (const [idStr, count] of Object.entries(state.cards || {})) {
    const id = Number(idStr);
    if (Number.isInteger(id) && CARDS_BY_ID.has(id) && Number(count) >= 1) {
      cards[id] = 1;
    }
  }

  const merges: Record<number, number> = {};
  for (const [idStr, lvl] of Object.entries(state.merges || {})) {
    const id = Number(idStr);
    if (cards[id]) {
      const clamped = clampInt(lvl, 0, MAX_MERGES_CAP, 0);
      if (clamped > 0) merges[id] = clamped;
    }
  }

  const dupes: Record<number, number> = {};
  for (const [idStr, cnt] of Object.entries(state.dupes || {})) {
    const id = Number(idStr);
    if (cards[id]) {
      const maxRemaining = Math.max(0, MAX_MERGES_CAP - (merges[id] || 0));
      const clamped = clampInt(cnt, 0, maxRemaining, 0);
      if (clamped > 0) dupes[id] = clamped;
    }
  }

  const sanitizeLu = (arr: Array<number | null> | undefined): Array<number | null> => {
    const seen = new Set<number>();
    const out: Array<number | null> = Array(11).fill(null);
    if (!Array.isArray(arr)) return out;
    for (let i = 0; i < 11; i++) {
      const val = arr[i];
      if (typeof val === 'number' && Number.isInteger(val) && cards[val] && !seen.has(val)) {
        seen.add(val);
        out[i] = val;
      }
    }
    return out;
  };

  const lu = sanitizeLu(state.lu);
  const kupaLu = sanitizeLu(state.kupaLu);

  const captainId =
    typeof state.captainId === 'number' && lu.includes(state.captainId)
      ? state.captainId
      : null;
  const kupaCaptainId =
    typeof state.kupaCaptainId === 'number' && kupaLu.includes(state.kupaCaptainId)
      ? state.kupaCaptainId
      : null;

  const fm = VALID_FORMATIONS.has(state.fm) ? state.fm : '4-3-3';
  const kupaFm = VALID_FORMATIONS.has(state.kupaFm) ? state.kupaFm : fm;

  const pt: Record<string, number> = {};
  for (const [key, val] of Object.entries(state.pt || {})) {
    if (key === 'l1' || key === 'l2') {
      pt[key] = clampInt(val, 0, 30, 0);
    }
  }

  const minAfkTs = now - MAX_AFK_HOURS * 36e5;
  const afkRaw = typeof state.afk === 'number' && Number.isFinite(state.afk) ? state.afk : now;
  const afk = Math.max(minAfkTs, Math.min(now, Math.floor(afkRaw)));

  const off = clampInt(state.off, 0, MAX_OFF_DAYS, 0);
  const leagueTier = clampInt(state.leagueTier, 0, 3, 3) as LeagueTier;
  const leagueGroup = clampInt(state.leagueGroup, 0, 3, 0);

  const unlockedTitles = Array.from(
    new Set((state.shop?.unlockedTitles || []).filter((t) => VALID_TITLES.has(t))),
  );
  const unlockedFrames = Array.from(
    new Set(['default', ...(state.shop?.unlockedFrames || []).filter((f) => VALID_FRAMES.has(f))]),
  );
  const unlockedThemes = Array.from(
    new Set(['default', ...(state.shop?.unlockedThemes || []).filter((t) => VALID_THEMES.has(t))]),
  );

  const unlockedPresetSlots = clampInt(state.shop?.unlockedPresetSlots, 1, 3, 1);
  const activeTitle =
    state.shop?.activeTitle && unlockedTitles.includes(state.shop.activeTitle)
      ? state.shop.activeTitle
      : null;
  const activeFrame =
    state.shop?.activeFrame && unlockedFrames.includes(state.shop.activeFrame)
      ? state.shop.activeFrame
      : 'default';
  const activeTheme =
    state.shop?.activeTheme && unlockedThemes.includes(state.shop.activeTheme)
      ? state.shop.activeTheme
      : 'default';

  const cleanPresets = (state.shop?.presets || [null, null, null])
    .slice(0, 3)
    .map((preset) => {
      if (!preset || typeof preset !== 'object') return null;
      const pLu = sanitizeLu(preset.lu);
      const pFm = VALID_FORMATIONS.has(preset.fm) ? preset.fm : '4-3-3';
      const pCap =
        typeof preset.captainId === 'number' && pLu.includes(preset.captainId)
          ? preset.captainId
          : null;
      return { fm: pFm, lu: pLu, captainId: pCap };
    });
  while (cleanPresets.length < 3) cleanPresets.push(null);

  const nameClean =
    typeof state.name === 'string' && state.name.trim().length > 0
      ? state.name.trim().slice(0, 18)
      : 'Menajer';

  return {
    ...state,
    name: nameClean,
    ap: clampInt(state.ap, 0, apCap, 500),
    fm,
    kupaFm,
    cards,
    dupes,
    merges,
    lu,
    kupaLu,
    captainId,
    kupaCaptainId,
    off,
    afk,
    pt,
    pity: clampInt(state.pity, 0, 30, 0),
    leagueTier,
    leagueGroup,
    shop: {
      ...state.shop,
      legendShards: clampInt(state.shop?.legendShards, 0, 5, 0),
      unlockedPresetSlots,
      unlockedTitles,
      activeTitle,
      unlockedFrames,
      activeFrame,
      unlockedThemes,
      activeTheme,
      presets: cleanPresets,
    },
    pullHistory: Array.isArray(state.pullHistory)
      ? state.pullHistory.filter((h) => h && CARDS_BY_ID.has(h.cardId)).slice(0, 60)
      : [],
  };
}
