import type { User } from 'firebase/auth';
import {
  BookOpen,
  ClipboardCheck,
  Cloud,
  Plus,
  Shield,
  Store,
  User as UserIcon,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { CurrencyValue } from './components/CurrencyValue';
import { GuideModal } from './components/GuideModal';
import { PlayerDetailSheet, PlayerPickSheet } from './components/PlayerSheets';
import { QuestModal } from './components/QuestModal';
import { ShopModal, type ShopTabKey } from './components/ShopModal';
import {
  addApSafely,
  MAX_FREEKICK_RUN_AP,
  MAX_JUGGLE_RUN_AP,
  MAX_JUGGLE_RUN_STREAK,
  MAX_OFF_DAYS,
  MAX_PENALTY_RUN_AP,
  spendApSafely,
} from './engine/antiCheat';
import {
  CAMP_OPTIONS,
  grantCardCopyToState,
  PRESTIGE_ITEMS,
  syncShopBuckets,
  type TransferOffer,
} from './engine/economy';
import {
  loadCloudSave,
  type OnlineTeamRecord,
  saveCloudSave,
  signInWithGoogle,
  signOutAccount,
  subscribeAuth,
  subscribePublicTeams,
} from './engine/firebase';
import { advanceSimulationDays, getDayNumber } from './engine/league';
import {
  applyQuestEvent,
  countClaimableQuests,
  DAILY_QUESTS,
  syncQuestBuckets,
  WEEKLY_QUESTS,
} from './engine/quests';
import { sfx } from './engine/sound';
import {
  createInitialState,
  getCategoryOvr,
  getMergeLevel,
  loadState,
  MAX_MERGES,
  normalizeLoadedState,
  resolveNextCaptain,
  saveState,
  STORAGE_KEY,
} from './engine/state';
import { CardsScreen } from './screens/CardsScreen';
import { GachaScreen } from './screens/GachaScreen';
import { GamesScreen, type MiniGameKind } from './screens/GamesScreen';
import { HomeScreen } from './screens/HomeScreen';
import { LeagueScreen } from './screens/LeagueScreen';
import { SquadScreen } from './screens/SquadScreen';
import type { CompetitionCategory, GameState, TabKey } from './types';

const TABS: Array<{ key: TabKey; label: string; icon: string }> = [
  {
    key: 'home',
    label: 'Kulüp',
    icon: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  },
  {
    key: 'kadro',
    label: 'Kadro',
    icon: 'M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5zm0 7h16M12 12m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
  },
  {
    key: 'kartlar',
    label: 'Kartlarım',
    icon: 'M7 4h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm2 4h6M9 12h6',
  },
  {
    key: 'lig',
    label: 'Lig',
    icon: 'M5 20V10M12 20V4M19 20v-7',
  },
  {
    key: 'oyun',
    label: 'Oyun',
    icon: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm0 4l3 2-1 4h-4l-1-4 3-2z',
  },
  {
    key: 'gacha',
    label: 'Gacha',
    icon: 'M6 5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5zm3 3h6',
  },
];

export default function App() {
  const [state, setState] = useState<GameState>(() => loadState());
  const [tab, setTab] = useState<TabKey>('home');
  const [muted, setMuted] = useState(() => sfx.isMuted());
  const [detailSheet, setDetailSheet] = useState<{
    cardId: number;
    slotIndex?: number;
    category?: CompetitionCategory;
  } | null>(null);
  const [pickSheet, setPickSheet] = useState<{
    slotIndex: number;
    category: CompetitionCategory;
  } | null>(null);
  const [questModalOpen, setQuestModalOpen] = useState(false);
  const [shopModal, setShopModal] = useState<{ open: boolean; tab: ShopTabKey }>({
    open: false,
    tab: 'transfer',
  });
  const [autoLegendPull, setAutoLegendPull] = useState(false);
  const [guideOpen, setGuideOpen] = useState(() => !state.guideSeen);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Firebase Auth & Cloud Sync State
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [lastSyncAt, setLastSyncAt] = useState<number | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [onlineTeams, setOnlineTeams] = useState<Record<string, OnlineTeamRecord>>({});
  const [live, setLive] = useState(false);

  const lastSyncedHashRef = useRef<string>('');
  const hydratedUidRef = useRef<string | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const syncElapsedDays = useCallback(
    (s: GameState): GameState => {
      const simulated = advanceSimulationDays(s, onlineTeams, authUser?.uid ?? null);
      return syncShopBuckets(syncQuestBuckets(simulated));
    },
    [onlineTeams, authUser?.uid],
  );
  const syncElapsedDaysRef = useRef(syncElapsedDays);
  syncElapsedDaysRef.current = syncElapsedDays;

  useEffect(() => {
    setState((prev) => {
      const next = syncElapsedDays(prev);
      if (next !== prev) saveState(next);
      return next;
    });
  }, [syncElapsedDays]);

  useEffect(() => {
    saveState(state);
  }, [state]);

  // 1) Listen to Firebase Auth
  useEffect(() => {
    const unsub = subscribeAuth((user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        hydratedUidRef.current = null;
        setLive(false);
        setOnlineTeams({});
        setSyncStatus('idle');
      }
    });
    return unsub;
  }, []);

  // 2) Load / initialize Cloud Save once per sign-in
  useEffect(() => {
    if (!authReady || !authUser) return;
    if (hydratedUidRef.current === authUser.uid) return;
    hydratedUidRef.current = authUser.uid;
    let cancelled = false;

    (async () => {
      try {
        setSyncStatus('syncing');
        const cloud = await loadCloudSave(authUser.uid);
        if (cancelled) return;

        if (cloud.exists && cloud.save) {
          const hydrated = syncElapsedDaysRef.current(normalizeLoadedState(cloud.save));
          lastSyncedHashRef.current = JSON.stringify(hydrated);
          setState(hydrated);
          saveState(hydrated);
          setSyncStatus('synced');
          setLastSyncAt(Date.now());
          if (!hydrated.guideSeen) setGuideOpen(true);
        } else {
          const currentLocal = syncElapsedDaysRef.current(stateRef.current);
          const ovr = getCategoryOvr(currentLocal, 'lig', getDayNumber(currentLocal.off));
          await saveCloudSave(authUser.uid, currentLocal, ovr);
          if (cancelled) return;
          lastSyncedHashRef.current = JSON.stringify(currentLocal);
          setSyncStatus('synced');
          setLastSyncAt(Date.now());
        }
      } catch (err) {
        if (cancelled) return;
        setSyncStatus('error');
        setAuthError(
          err instanceof Error ? err.message : 'Bulut kaydı yüklenirken hata oluştu.',
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, authUser]);

  // 3) Subscribe to public teams ONLY after authReady && authUser
  useEffect(() => {
    if (!authReady || !authUser) return;
    const unsub = subscribePublicTeams(authReady, authUser.uid, (teams) => {
      setOnlineTeams(teams);
      setLive(true);
    });
    return unsub;
  }, [authReady, authUser]);

  // 4) Debounced Cloud Save on meaningful state changes (prevents Firestore quota burn)
  useEffect(() => {
    if (!authReady || !authUser) return;
    const serialized = JSON.stringify(state);
    if (serialized === lastSyncedHashRef.current) return;

    const timer = window.setTimeout(async () => {
      try {
        setSyncStatus('syncing');
        const ovr = getCategoryOvr(state, 'lig', getDayNumber(state.off));
        await saveCloudSave(authUser.uid, state, ovr);
        lastSyncedHashRef.current = serialized;
        setSyncStatus('synced');
        setLastSyncAt(Date.now());
      } catch {
        setSyncStatus('error');
      }
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [authReady, authUser, state]);

  const updateState = useCallback((updater: (prev: GameState) => GameState) => {
    setState((prev) => updater(prev));
  }, []);

  const handleCloseGuide = useCallback(() => {
    setGuideOpen(false);
    setState((prev) => (prev.guideSeen ? prev : { ...prev, guideSeen: true }));
  }, []);

  const handleSignIn = async () => {
    try {
      setAuthError(null);
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google ile giriş tamamlanamadı.',
      );
    }
  };

  const handleSignOut = async () => {
    try {
      setAuthError(null);
      await signOutAccount();
      setSyncStatus('idle');
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Çıkış yapılırken bir sorun oluştu.',
      );
    }
  };

  const handleManualSync = async () => {
    if (!authUser) return;
    try {
      setAuthError(null);
      setSyncStatus('syncing');
      const cur = stateRef.current;
      const ovr = getCategoryOvr(cur, 'lig', getDayNumber(cur.off));
      await saveCloudSave(authUser.uid, cur, ovr);
      lastSyncedHashRef.current = JSON.stringify(cur);
      setSyncStatus('synced');
      setLastSyncAt(Date.now());
    } catch (err) {
      setSyncStatus('error');
      setAuthError(err instanceof Error ? err.message : 'Eşitleme başarısız.');
    }
  };

  const handleNavigate = (nextTab: TabKey) => {
    sfx.click();
    setTab(nextTab);
    setDetailSheet(null);
    setPickSheet(null);
    window.scrollTo({ top: 0 });
  };

  const handleAdvanceTestDay = () => {
    sfx.click();
    setState((prev) => {
      if (prev.off >= MAX_OFF_DAYS) return prev;
      const bumped = { ...prev, off: Math.min(MAX_OFF_DAYS, prev.off + 1) };
      const simulated = syncElapsedDays(bumped);
      return applyQuestEvent(simulated, [
        { id: 'd_economy', amount: 1 },
        { id: 'w_days', amount: 1 },
      ]);
    });
  };

  const handleMergeDupe = useCallback((cardId: number) => {
    sfx.merge();
    setState((prev) => {
      const curDupes = prev.dupes[cardId] || 0;
      const curMerge = getMergeLevel(prev.merges, cardId);
      if (curDupes <= 0 || curMerge >= MAX_MERGES) return prev;
      const next: GameState = {
        ...prev,
        dupes: { ...prev.dupes, [cardId]: curDupes - 1 },
        merges: { ...prev.merges, [cardId]: curMerge + 1 },
      };
      return applyQuestEvent(next, [{ id: 'w_merge', amount: 1 }]);
    });
  }, []);

  const handleCompleteGame = useCallback(
    (kind: MiniGameKind, score: number, coins: number) => {
      const maxGain =
        kind === 'penalty'
          ? MAX_PENALTY_RUN_AP
          : kind === 'freekick'
            ? MAX_FREEKICK_RUN_AP
            : MAX_JUGGLE_RUN_AP;
      const safeScore =
        kind === 'juggle'
          ? Math.max(0, Math.min(MAX_JUGGLE_RUN_STREAK, Math.floor(score)))
          : Math.max(0, Math.min(5, Math.floor(score)));

      setState((prev) => {
        const awarded =
          coins > 0
            ? { ...prev, ap: addApSafely(prev.ap, coins, maxGain) }
            : prev;
        if (kind === 'penalty') {
          return applyQuestEvent(awarded, [
            { id: 'd_penalty', amount: 1 },
            ...(safeScore > 0 ? [{ id: 'w_goals', amount: safeScore }] : []),
          ]);
        }
        if (kind === 'freekick') {
          return applyQuestEvent(awarded, [
            { id: 'd_other_game', amount: 1 },
            ...(safeScore > 0 ? [{ id: 'w_goals', amount: safeScore }] : []),
          ]);
        }
        return applyQuestEvent(awarded, [
          { id: 'd_other_game', amount: 1 },
          ...(safeScore > 0
            ? [{ id: 'w_juggle', amount: safeScore, mode: 'max' as const }]
            : []),
        ]);
      });
    },
    [],
  );

  const handleClaimQuest = useCallback((scope: 'daily' | 'weekly', id: string) => {
    setState((prev) => {
      const synced = syncQuestBuckets(prev);
      const list = scope === 'daily' ? DAILY_QUESTS : WEEKLY_QUESTS;
      const def = list.find((item) => item.id === id);
      if (!def) return synced;

      const progressMap =
        scope === 'daily'
          ? synced.quests.dailyProgress
          : synced.quests.weeklyProgress;
      const claimedMap =
        scope === 'daily'
          ? synced.quests.dailyClaimed
          : synced.quests.weeklyClaimed;

      if ((progressMap[id] || 0) < def.target || claimedMap[id]) {
        return synced;
      }

      sfx.coin();
      const nextQuests =
        scope === 'daily'
          ? {
              ...synced.quests,
              dailyClaimed: { ...synced.quests.dailyClaimed, [id]: true },
            }
          : {
              ...synced.quests,
              weeklyClaimed: { ...synced.quests.weeklyClaimed, [id]: true },
            };

      return {
        ...synced,
        ap: addApSafely(synced.ap, def.reward, 600),
        quests: nextQuests,
      };
    });
  }, []);

  const handleClaimAllQuests = useCallback(() => {
    setState((prev) => {
      const synced = syncQuestBuckets(prev);
      const nextDailyClaimed = { ...synced.quests.dailyClaimed };
      const nextWeeklyClaimed = { ...synced.quests.weeklyClaimed };
      let rewardTotal = 0;

      for (const d of DAILY_QUESTS) {
        if (
          (synced.quests.dailyProgress[d.id] || 0) >= d.target &&
          !nextDailyClaimed[d.id]
        ) {
          nextDailyClaimed[d.id] = true;
          rewardTotal += d.reward;
        }
      }
      for (const w of WEEKLY_QUESTS) {
        if (
          (synced.quests.weeklyProgress[w.id] || 0) >= w.target &&
          !nextWeeklyClaimed[w.id]
        ) {
          nextWeeklyClaimed[w.id] = true;
          rewardTotal += w.reward;
        }
      }

      if (rewardTotal <= 0) return synced;
      sfx.coin();
      return {
        ...synced,
        ap: addApSafely(synced.ap, rewardTotal, 3200),
        quests: {
          ...synced.quests,
          dailyClaimed: nextDailyClaimed,
          weeklyClaimed: nextWeeklyClaimed,
        },
      };
    });
  }, []);

  const handleBuyTransfer = useCallback((offer: TransferOffer) => {
    setState((prev) => {
      const synced = syncShopBuckets(prev);
      const shop = synced.shop;
      const alreadyBought =
        offer.scope === 'daily'
          ? shop.dailyPurchased[offer.slotKey]
          : shop.weeklyPurchased[offer.slotKey];
      if (alreadyBought) return synced;
      const nextAp = spendApSafely(synced.ap, offer.price);
      if (nextAp === null) return synced;

      if (offer.kind === 'legend_shard') {
        if (shop.legendShards >= 5) return synced;
        sfx.coin();
        return {
          ...synced,
          ap: nextAp,
          shop: {
            ...shop,
            legendShards: Math.min(5, shop.legendShards + 1),
            weeklyPurchased: { ...shop.weeklyPurchased, [offer.slotKey]: true },
          },
        };
      }

      if (!offer.card || offer.card.r > 2) return synced;
      const curMerge = getMergeLevel(synced.merges, offer.card.id);
      const curDupes = synced.dupes[offer.card.id] || 0;
      if ((synced.cards[offer.card.id] || 0) > 0 && curMerge + curDupes >= MAX_MERGES) {
        return synced;
      }

      sfx.coin();
      const granted = grantCardCopyToState(synced, offer.card.id);
      return {
        ...granted,
        ap: nextAp,
        shop: {
          ...shop,
          dailyPurchased:
            offer.scope === 'daily'
              ? { ...shop.dailyPurchased, [offer.slotKey]: true }
              : shop.dailyPurchased,
          weeklyPurchased:
            offer.scope === 'weekly'
              ? { ...shop.weeklyPurchased, [offer.slotKey]: true }
              : shop.weeklyPurchased,
        },
      };
    });
  }, []);

  const handleBuyCamp = useCallback((campId: string) => {
    setState((prev) => {
      const synced = syncShopBuckets(prev);
      const dn = getDayNumber(synced.off);
      const camp = CAMP_OPTIONS.find((c) => c.id === campId);
      if (!camp) return synced;
      const nextAp = spendApSafely(synced.ap, camp.price);
      if (nextAp === null) return synced;

      const currentIds = synced.shop.campDay === dn ? [...synced.shop.campIds] : [];
      if (currentIds.includes(campId)) return synced;

      const nextIds =
        campId === 'camp_peak'
          ? [...currentIds.filter((id) => id !== 'camp_tactic'), 'camp_peak']
          : [...currentIds, campId];

      sfx.coin();
      return {
        ...synced,
        ap: nextAp,
        shop: {
          ...synced.shop,
          campDay: dn,
          campIds: nextIds,
        },
      };
    });
  }, []);

  const handleBuyOrEquipPrestige = useCallback((itemId: string) => {
    setState((prev) => {
      const synced = syncShopBuckets(prev);
      const shop = synced.shop;

      if (itemId === 'reset_frame') {
        sfx.click();
        return { ...synced, shop: { ...shop, activeFrame: 'default' } };
      }
      if (itemId === 'reset_theme') {
        sfx.click();
        return { ...synced, shop: { ...shop, activeTheme: 'default' } };
      }

      const item = PRESTIGE_ITEMS.find((i) => i.id === itemId);
      if (!item) return synced;

      if (item.category === 'slot') {
        const target = item.slotTarget || 2;
        if (shop.unlockedPresetSlots >= target || shop.unlockedPresetSlots < target - 1) {
          return synced;
        }
        const nextAp = spendApSafely(synced.ap, item.price);
        if (nextAp === null) return synced;
        sfx.coin();
        return {
          ...synced,
          ap: nextAp,
          shop: { ...shop, unlockedPresetSlots: target },
        };
      }

      if (item.category === 'title') {
        const owned = shop.unlockedTitles.includes(item.title);
        if (owned) {
          sfx.click();
          return {
            ...synced,
            shop: {
              ...shop,
              activeTitle: shop.activeTitle === item.title ? null : item.title,
            },
          };
        }
        const nextAp = spendApSafely(synced.ap, item.price);
        if (nextAp === null) return synced;
        sfx.coin();
        return {
          ...synced,
          ap: nextAp,
          shop: {
            ...shop,
            unlockedTitles: [...shop.unlockedTitles, item.title],
            activeTitle: item.title,
          },
        };
      }

      if (item.category === 'frame') {
        const owned = shop.unlockedFrames.includes(item.id);
        if (owned) {
          sfx.click();
          return { ...synced, shop: { ...shop, activeFrame: item.id } };
        }
        const nextAp = spendApSafely(synced.ap, item.price);
        if (nextAp === null) return synced;
        sfx.coin();
        return {
          ...synced,
          ap: nextAp,
          shop: {
            ...shop,
            unlockedFrames: [...shop.unlockedFrames, item.id],
            activeFrame: item.id,
          },
        };
      }

      const owned = shop.unlockedThemes.includes(item.id);
      if (owned) {
        sfx.click();
        return { ...synced, shop: { ...shop, activeTheme: item.id } };
      }
      const nextAp = spendApSafely(synced.ap, item.price);
      if (nextAp === null) return synced;
      sfx.coin();
      return {
        ...synced,
        ap: nextAp,
        shop: {
          ...shop,
          unlockedThemes: [...shop.unlockedThemes, item.id],
          activeTheme: item.id,
        },
      };
    });
  }, []);

  const handleSetCaptain = useCallback(
    (cardId: number | null, category: CompetitionCategory) => {
      sfx.click();
      setState((prev) => {
        const lu = category === 'kupa' ? prev.kupaLu : prev.lu;
        if (cardId !== null && !lu.includes(cardId)) return prev;
        return category === 'kupa'
          ? { ...prev, kupaCaptainId: cardId }
          : { ...prev, captainId: cardId };
      });
    },
    [],
  );

  const handleResetGame = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    const fresh = { ...createInitialState(), guideSeen: true };
    setState(fresh);
    setDetailSheet(null);
    setPickSheet(null);
  };

  const currentDay = getDayNumber(state.off);
  const myTeamOvr = getCategoryOvr(state, 'lig', currentDay);

  const pendingDupesCount = Object.entries(state.dupes || {}).reduce(
    (sum, [idStr, count]) => {
      const id = Number(idStr);
      return getMergeLevel(state.merges, id) < MAX_MERGES ? sum + count : sum;
    },
    0,
  );
  const claimableQuestsCount = countClaimableQuests(state);

  return (
    <div
      data-theme={state.shop.activeTheme}
      className="min-h-screen bg-[var(--ink)] text-[#eef7f2]"
    >
      {/* Compact Game HUD Top Bar */}
      {tab !== 'gacha' && (
        <header className="sticky top-0 z-30 h-12 px-3 sm:px-6 bg-[#06130e]/90 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className="flex items-center gap-2 min-w-0 text-left"
          >
            <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#006b3f] to-[#00529b] border border-[#ffd24a]/50 flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4 text-[#ffd24a]" />
            </span>
            <span className="font-display text-[20px] leading-none text-white truncate">
              {state.name}
            </span>
            <span className="text-[11px] font-bold text-[#ffd24a] tabular-nums shrink-0">
              {myTeamOvr} OVR
            </span>
          </button>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setGuideOpen(true);
              }}
              aria-label="Menajer Rehberi"
              title="Menajer Rehberi"
              className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-[#ffd24a] transition-colors"
            >
              <BookOpen className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                sfx.click();
                setAuthModalOpen(true);
              }}
              aria-label="Hesap ve Bulut Kayıt"
              title={authUser ? 'Bulut Hesabı Bağlı' : 'Giriş Yap / Kayıt Ol'}
              className={`relative h-8 px-2 rounded-full border flex items-center gap-1 text-xs font-semibold transition-colors ${
                authUser
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                  : 'bg-white/5 hover:bg-white/15 border-white/10 text-[#eef7f2]'
              }`}
            >
              {authUser ? (
                <Cloud className="w-3.5 h-3.5" />
              ) : (
                <UserIcon className="w-3.5 h-3.5 text-[#ffd24a]" />
              )}
              <span className="hidden md:inline">
                {authUser ? 'Bulut' : 'Giriş'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                sfx.click();
                setShopModal({ open: true, tab: 'transfer' });
              }}
              aria-label="Transfer Masası ve Market"
              title="Transfer Masası ve Market"
              className="relative h-8 px-2.5 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 flex items-center gap-1.5 text-xs font-semibold text-[#eef7f2] transition-colors"
            >
              <Store className="w-4 h-4 text-[#ffd24a]" />
              <span className="hidden sm:inline">Market</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sfx.click();
                setQuestModalOpen(true);
              }}
              aria-label="Günlük ve Haftalık Görevler"
              title="Günlük ve Haftalık Görevler"
              className="relative h-8 px-2.5 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 flex items-center gap-1.5 text-xs font-semibold text-[#eef7f2] transition-colors"
            >
              <ClipboardCheck className="w-4 h-4 text-[#ffd24a]" />
              <span className="hidden sm:inline">Görevler</span>
              {claimableQuestsCount > 0 && (
                <span className="min-w-[16px] h-4 px-1 rounded-full bg-[#ffd24a] text-[#1b1500] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {claimableQuestsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMuted(sfx.toggleMute())}
              aria-label={muted ? 'Sesi aç' : 'Sesi kapat'}
              title={muted ? 'Sesi aç' : 'Sesi kapat'}
              className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-[#8fb0a0] hover:text-white transition-colors"
            >
              {muted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#ffd24a]" />
              )}
            </button>

            <div className="flex items-center gap-1.5 bg-[#0d2219] border border-white/15 rounded-full pl-2.5 pr-1 py-0.5 shadow-inner">
              <CurrencyValue
                amount={state.ap}
                size="sm"
                className="text-[#ffd24a] text-sm"
              />
              <button
                type="button"
                onClick={() => handleNavigate('oyun')}
                title="Oyun oynayarak kazan"
                aria-label="Oyun oynayarak kazan"
                className="w-6 h-6 rounded-full bg-white/10 hover:bg-[#ffd24a] hover:text-[#1b1500] flex items-center justify-center transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </header>
      )}

      <main>
        {tab === 'home' && (
          <HomeScreen
            state={state}
            live={live}
            onlineTeams={onlineTeams}
            meId={authUser?.uid ?? null}
            isSignedIn={Boolean(authUser)}
            onUpdateState={updateState}
            onNavigate={handleNavigate}
            onInspectCard={(cardId) => setDetailSheet({ cardId })}
            onResetGame={handleResetGame}
            onOpenQuests={() => {
              sfx.click();
              setQuestModalOpen(true);
            }}
            onOpenShop={(shopTab) => setShopModal({ open: true, tab: shopTab })}
            onOpenGuide={() => setGuideOpen(true)}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {tab === 'kadro' && (
          <SquadScreen
            state={state}
            onUpdateState={updateState}
            onInspectSlot={(cardId, slotIndex, category) =>
              setDetailSheet({ cardId, slotIndex, category })
            }
            onInspectBench={(cardId, category) =>
              setDetailSheet({ cardId, category })
            }
            onPickSlot={(slotIndex, category) =>
              setPickSheet({ slotIndex, category })
            }
            onOpenShop={(shopTab) => setShopModal({ open: true, tab: shopTab })}
          />
        )}

        {tab === 'kartlar' && (
          <CardsScreen
            state={state}
            onMergeDupe={handleMergeDupe}
            onInspectCard={(cardId) => setDetailSheet({ cardId })}
          />
        )}

        {tab === 'lig' && (
          <LeagueScreen
            state={state}
            live={live}
            onlineTeams={onlineTeams}
            meId={authUser?.uid ?? null}
            onAdvanceTestDay={handleAdvanceTestDay}
            onOpenShop={(shopTab) => setShopModal({ open: true, tab: shopTab })}
          />
        )}

        {tab === 'oyun' && <GamesScreen onCompleteGame={handleCompleteGame} />}

        {tab === 'gacha' && (
          <GachaScreen
            state={state}
            onUpdateState={updateState}
            onInspectCard={(cardId) => setDetailSheet({ cardId })}
            onNavigate={handleNavigate}
            onOpenQuests={() => {
              sfx.click();
              setQuestModalOpen(true);
            }}
            onOpenShop={(shopTab) => setShopModal({ open: true, tab: shopTab })}
            autoLegendPull={autoLegendPull}
            onClearAutoLegendPull={() => setAutoLegendPull(false)}
          />
        )}
      </main>

      {detailSheet && (
        <PlayerDetailSheet
          cardId={detailSheet.cardId}
          slotIndex={detailSheet.slotIndex}
          category={detailSheet.category ?? 'lig'}
          state={state}
          currentDay={currentDay}
          onClose={() => setDetailSheet(null)}
          onMergeDupe={handleMergeDupe}
          onSetCaptain={handleSetCaptain}
          onPickSlot={(slotIdx, category) => {
            setDetailSheet(null);
            setPickSheet({ slotIndex: slotIdx, category });
          }}
          onClearSlot={(slotIdx, category) => {
            updateState((prev) => {
              const prevLu = category === 'kupa' ? prev.kupaLu : prev.lu;
              const prevCap = category === 'kupa' ? prev.kupaCaptainId : prev.captainId;
              const removedId = prevLu[slotIdx];
              const nextLu = [...prevLu];
              nextLu[slotIdx] = null;
              const nextCap = resolveNextCaptain(
                nextLu,
                prevCap,
                removedId,
                null,
                prev.merges,
              );
              return category === 'kupa'
                ? { ...prev, kupaLu: nextLu, kupaCaptainId: nextCap }
                : { ...prev, lu: nextLu, captainId: nextCap };
            });
            setDetailSheet(null);
          }}
        />
      )}

      {pickSheet && (
        <PlayerPickSheet
          slotIndex={pickSheet.slotIndex}
          state={state}
          category={pickSheet.category}
          currentDay={currentDay}
          onClose={() => setPickSheet(null)}
          onSelect={(slotIdx, cardId, category) => {
            sfx.click();
            updateState((prev) => {
              const prevLu = category === 'kupa' ? prev.kupaLu : prev.lu;
              const prevCap = category === 'kupa' ? prev.kupaCaptainId : prev.captainId;
              const replacedId = prevLu[slotIdx];
              const nextLu = [...prevLu];
              if (cardId !== null) {
                const existingIdx = nextLu.indexOf(cardId);
                if (existingIdx >= 0) nextLu[existingIdx] = null;
              }
              nextLu[slotIdx] = cardId;

              const nextCap = resolveNextCaptain(
                nextLu,
                prevCap,
                replacedId,
                cardId,
                prev.merges,
              );

              const updated =
                category === 'kupa'
                  ? { ...prev, kupaLu: nextLu, kupaCaptainId: nextCap }
                  : { ...prev, lu: nextLu, captainId: nextCap };

              return cardId !== null
                ? applyQuestEvent(updated, [{ id: 'd_squad', amount: 1 }])
                : updated;
            });
            setPickSheet(null);
          }}
        />
      )}

      {questModalOpen && (
        <QuestModal
          state={state}
          onClose={() => setQuestModalOpen(false)}
          onClaimQuest={handleClaimQuest}
          onClaimAll={handleClaimAllQuests}
        />
      )}

      {shopModal.open && (
        <ShopModal
          state={state}
          initialTab={shopModal.tab}
          onClose={() => setShopModal((prev) => ({ ...prev, open: false }))}
          onBuyTransfer={handleBuyTransfer}
          onRedeemLegendShards={() => {
            setShopModal((prev) => ({ ...prev, open: false }));
            setTab('gacha');
            setAutoLegendPull(true);
          }}
          onBuyCamp={handleBuyCamp}
          onBuyOrEquipPrestige={handleBuyOrEquipPrestige}
        />
      )}

      {guideOpen && <GuideModal onClose={handleCloseGuide} />}

      {authModalOpen && (
        <AuthModal
          user={authUser}
          syncStatus={syncStatus}
          lastSyncAt={lastSyncAt}
          authError={authError}
          onClose={() => setAuthModalOpen(false)}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onManualSync={handleManualSync}
        />
      )}

      {/* Sleek Bottom Game Dock */}
      <nav
        aria-label="Ana menü"
        className="fixed left-0 right-0 bottom-0 z-30 flex items-center px-1 pt-1 pb-[calc(6px+env(safe-area-inset-bottom,0px))] bg-[#06130e]/95 backdrop-blur-md border-t border-white/10 shadow-[0_-8px_24px_rgba(0,0,0,0.45)]"
      >
        {TABS.map((t) => {
          const isActive = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => handleNavigate(t.key)}
              className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[48px] text-[11px] transition-colors ${
                isActive ? 'text-[#ffd24a]' : 'text-[#8fb0a0] hover:text-white'
              }`}
            >
              {isActive && (
                <span className="absolute top-0 w-7 h-0.5 rounded-full bg-[#ffd24a] shadow-[0_0_8px_#ffd24a]" />
              )}
              <div className="relative">
                <svg
                  viewBox="0 0 24 24"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={`w-5 h-5 fill-none stroke-current stroke-[1.8] transition-transform ${
                    isActive ? '-translate-y-0.5 scale-110' : ''
                  }`}
                >
                  <path d={t.icon} />
                </svg>
                {t.key === 'kartlar' && pendingDupesCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center border border-[#06130e] shadow tabular-nums">
                    {pendingDupesCount}
                  </span>
                )}
              </div>
              <span className="whitespace-nowrap">{t.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
