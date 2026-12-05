import { getCardById, POS_WEIGHTS } from '../data/cards';
import { getSlots } from '../data/formations';
import type {
  CardDef,
  CompetitionCategory,
  GameState,
  LeagueTier,
  PlayerStatus,
  Position,
  QuestState,
  ShopState,
} from '../types';
import {
  createSealedEnvelope,
  sanitizeStateBounds,
  verifySealedEnvelope,
} from './antiCheat';

export const STORAGE_KEY = 'atmaca3';
export const MAX_MERGES = 6;

export const DEFAULT_PLAYER_STATUS: PlayerStatus = {
  ligY: 0,
  kupaY: 0,
  ligBanUntil: 0,
  kupaBanUntil: 0,
  injuryUntil: 0,
  injuryReason: '',
  ligBanReason: '',
  kupaBanReason: '',
};

export function createDefaultQuestState(): QuestState {
  return {
    dailyDay: -1,
    weeklyIdx: -1,
    dailyProgress: {},
    dailyClaimed: {},
    weeklyProgress: {},
    weeklyClaimed: {},
  };
}

export function createDefaultShopState(): ShopState {
  return {
    dailyDay: -1,
    weeklyIdx: -1,
    dailyPurchased: {},
    weeklyPurchased: {},
    legendShards: 0,
    campDay: -1,
    campIds: [],
    unlockedTitles: [],
    activeTitle: null,
    unlockedFrames: ['default'],
    activeFrame: 'default',
    unlockedThemes: ['default'],
    activeTheme: 'default',
    unlockedPresetSlots: 1,
    presets: [null, null, null],
  };
}

export function createInitialState(): GameState {
  const starterIds = [11, 12, 17, 14, 7, 13, 16, 6, 18, 15, 10];
  const cards: Record<number, number> = {};
  starterIds.forEach((id) => {
    cards[id] = 1;
  });

  const starterLu = autoFillLineup(starterIds, '4-3-3', {});
  const starterCap = resolveNextCaptain(starterLu, null, null, null, {});

  return {
    fm: '4-3-3',
    kupaFm: '4-3-3',
    ap: 500,
    cards,
    dupes: {},
    merges: {},
    lu: starterLu,
    kupaLu: [...starterLu],
    captainId: starterCap,
    kupaCaptainId: starterCap,
    name: 'Menajer ' + (100 + Math.floor(Math.random() * 899)),
    off: 0,
    pity: 0,
    pt: {},
    afk: Date.now(),
    lastSimDay: -1,
    lastRecordedSeason: -1,
    leagueTier: 3, // Çoğunluk 3. Lig gruplarında başlar
    leagueGroup: Math.floor(Math.random() * 4),
    dayOvrHistory: {},
    dayKupaOvrHistory: {},
    status: {},
    dayAlerts: [],
    quests: createDefaultQuestState(),
    shop: createDefaultShopState(),
    seasonHistory: [],
    badges: [],
    pullHistory: [],
    guideSeen: false,
  };
}

export function normalizeLoadedState(
  parsed: Partial<GameState> | null | undefined,
  options?: { isUnsealedLegacy?: boolean },
): GameState {
  const base = createInitialState();
  if (!parsed || typeof parsed !== 'object') return base;

  const cards: Record<number, number> = { ...(parsed.cards || base.cards) };
  const dupes: Record<number, number> = { ...(parsed.dupes || {}) };
  const mergesRaw: Record<number, number> = { ...(parsed.merges || {}) };
  const merges: Record<number, number> = {};

  Object.entries(mergesRaw).forEach(([idStr, val]) => {
    const id = Number(idStr);
    merges[id] = Math.min(MAX_MERGES, Math.max(0, Number(val) || 0));
  });

  if (!parsed.merges && !parsed.dupes) {
    Object.entries(cards).forEach(([idStr, count]) => {
      const id = Number(idStr);
      if (count > 1) {
        dupes[id] = Math.min(MAX_MERGES, count - 1);
        cards[id] = 1;
      }
    });
  }

  const parsedShop = parsed.shop || ({} as Partial<ShopState>);
  const defaultShop = createDefaultShopState();

  const normalizedLu =
    Array.isArray(parsed.lu) && parsed.lu.length === 11 ? parsed.lu : base.lu;
  const normalizedKupaLu =
    Array.isArray(parsed.kupaLu) && parsed.kupaLu.length === 11
      ? parsed.kupaLu
      : [...normalizedLu];

  const rawTier = typeof parsed.leagueTier === 'number' ? parsed.leagueTier : 3;
  const leagueTier = Math.max(0, Math.min(3, Math.round(rawTier))) as LeagueTier;
  const rawGroup = typeof parsed.leagueGroup === 'number' ? parsed.leagueGroup : base.leagueGroup;
  const leagueGroup = Math.max(0, Math.min(3, Math.round(rawGroup)));

  const merged: GameState = {
    ...base,
    ...parsed,
    fm: parsed.fm || '4-3-3',
    kupaFm: parsed.kupaFm || parsed.fm || '4-3-3',
    cards,
    dupes,
    merges,
    lu: normalizedLu,
    kupaLu: normalizedKupaLu,
    captainId: typeof parsed.captainId === 'number' ? parsed.captainId : null,
    kupaCaptainId:
      typeof parsed.kupaCaptainId === 'number'
        ? parsed.kupaCaptainId
        : typeof parsed.captainId === 'number'
          ? parsed.captainId
          : null,
    pt: parsed.pt || {},
    lastSimDay: typeof parsed.lastSimDay === 'number' ? parsed.lastSimDay : -1,
    lastRecordedSeason:
      typeof parsed.lastRecordedSeason === 'number' ? parsed.lastRecordedSeason : -1,
    leagueTier,
    leagueGroup,
    dayOvrHistory: parsed.dayOvrHistory && typeof parsed.dayOvrHistory === 'object' ? parsed.dayOvrHistory : {},
    dayKupaOvrHistory:
      parsed.dayKupaOvrHistory && typeof parsed.dayKupaOvrHistory === 'object'
        ? parsed.dayKupaOvrHistory
        : {},
    status: parsed.status || {},
    dayAlerts: Array.isArray(parsed.dayAlerts) ? parsed.dayAlerts : [],
    quests: parsed.quests
      ? { ...createDefaultQuestState(), ...parsed.quests }
      : createDefaultQuestState(),
    shop: {
      ...defaultShop,
      ...parsedShop,
      unlockedFrames: Array.isArray(parsedShop.unlockedFrames)
        ? Array.from(new Set(['default', ...parsedShop.unlockedFrames]))
        : defaultShop.unlockedFrames,
      unlockedThemes: Array.isArray(parsedShop.unlockedThemes)
        ? Array.from(new Set(['default', ...parsedShop.unlockedThemes]))
        : defaultShop.unlockedThemes,
      unlockedTitles: Array.isArray(parsedShop.unlockedTitles)
        ? parsedShop.unlockedTitles
        : [],
      unlockedPresetSlots: Math.max(
        1,
        Math.min(3, parsedShop.unlockedPresetSlots || 1),
      ),
      presets:
        Array.isArray(parsedShop.presets) && parsedShop.presets.length === 3
          ? parsedShop.presets
          : defaultShop.presets,
    },
    seasonHistory: Array.isArray(parsed.seasonHistory) ? parsed.seasonHistory : [],
    badges: Array.isArray(parsed.badges) ? parsed.badges : [],
    pullHistory: Array.isArray(parsed.pullHistory) ? parsed.pullHistory.slice(0, 60) : [],
    guideSeen: Boolean(parsed.guideSeen),
  };

  return sanitizeStateBounds(merged, options);
}

export function loadState(): GameState {
  const base = createInitialState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsedUnknown = JSON.parse(raw) as unknown;
    const check = verifySealedEnvelope(parsedUnknown);
    if (check.status === 'tampered') {
      saveState(base);
      return base;
    }
    const normalized = normalizeLoadedState(check.data, {
      isUnsealedLegacy: check.status === 'legacy',
    });
    if (check.status === 'legacy') {
      saveState(normalized);
    }
    return normalized;
  } catch {
    return base;
  }
}

export function saveState(state: GameState): void {
  try {
    const sanitized = sanitizeStateBounds(state);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(createSealedEnvelope(sanitized)));
  } catch {
    // ignore storage quota errors
  }
}

export function getMergeLevel(merges: Record<number, number> | undefined, cardId: number): number {
  return Math.min(MAX_MERGES, Math.max(0, merges?.[cardId] || 0));
}

/**
 * Sv.1..Sv.6 grant +1 OVR/stat each (+6 cap), with special milestone perks at Sv.3 and Sv.6.
 */
export function getMergeStatBonus(mergeLvl: number): number {
  return Math.min(MAX_MERGES, Math.max(0, mergeLvl));
}

export interface CardThresholdInfo {
  hasSilverFrame: boolean; // Sv.3
  hasGoldLeaderFrame: boolean; // Sv.6
  chemistryBonus: number; // +2 at Sv.3
  disciplineShield: boolean; // -28% injury/yellow risk at Sv.6
  captainLeaderBonus: boolean; // +2 captain OVR at Sv.6
}

export function getCardThresholdInfo(mergeLvl: number): CardThresholdInfo {
  return {
    hasSilverFrame: mergeLvl >= 3,
    hasGoldLeaderFrame: mergeLvl >= 6,
    chemistryBonus: mergeLvl >= 3 ? 2 : 0,
    disciplineShield: mergeLvl >= 6,
    captainLeaderBonus: mergeLvl >= 6,
  };
}

export function getStat(
  c: CardDef,
  statIndex: number,
  merges: Record<number, number> | undefined,
): number {
  return Math.min(99, c.s[statIndex] + getMergeStatBonus(getMergeLevel(merges, c.id)));
}

export function getOvr(c: CardDef, merges: Record<number, number> | undefined): number {
  const weights = POS_WEIGHTS[c.p];
  const baseOvr = Math.round(weights.reduce((acc, w, k) => acc + w * c.s[k], 0));
  return baseOvr + getMergeStatBonus(getMergeLevel(merges, c.id));
}

export function getPlayerStatus(
  statusMap: Record<number, PlayerStatus>,
  cardId: number,
): PlayerStatus {
  return statusMap[cardId] ?? DEFAULT_PLAYER_STATUS;
}

export interface AvailabilityInfo {
  blocked: boolean;
  injured: boolean;
  banned: boolean;
  daysLeft: number;
  reason: string | null;
}

export function getAvailability(
  cardId: number,
  category: CompetitionCategory,
  currentDay: number,
  statusMap: Record<number, PlayerStatus>,
): AvailabilityInfo {
  const st = getPlayerStatus(statusMap, cardId);
  if (st.injuryUntil > currentDay) {
    const daysLeft = st.injuryUntil - currentDay;
    return {
      blocked: true,
      injured: true,
      banned: false,
      daysLeft,
      reason: `${st.injuryReason || 'Sakat'} (${daysLeft} gün)`,
    };
  }
  if (category === 'lig' && st.ligBanUntil > currentDay) {
    const daysLeft = st.ligBanUntil - currentDay;
    return {
      blocked: true,
      injured: false,
      banned: true,
      daysLeft,
      reason: `${st.ligBanReason || 'Lig Cezalı'} (${daysLeft} gün)`,
    };
  }
  if (category === 'kupa' && st.kupaBanUntil > currentDay) {
    const daysLeft = st.kupaBanUntil - currentDay;
    return {
      blocked: true,
      injured: false,
      banned: true,
      daysLeft,
      reason: `${st.kupaBanReason || 'Kupa Cezalı'} (${daysLeft} gün)`,
    };
  }
  return {
    blocked: false,
    injured: false,
    banned: false,
    daysLeft: 0,
    reason: null,
  };
}

export function getEffectiveOvr(
  c: CardDef | undefined,
  slotPos: Position,
  merges: Record<number, number> | undefined,
  options?: {
    category?: CompetitionCategory;
    currentDay?: number;
    status?: Record<number, PlayerStatus>;
  },
): number {
  if (!c) return 40;
  if (options?.category && options.status !== undefined && options.currentDay !== undefined) {
    const avail = getAvailability(c.id, options.category, options.currentDay, options.status);
    if (avail.blocked) return 35;
  }
  return Math.round(getOvr(c, merges) * (c.p === slotPos ? 1 : 0.88));
}

/**
 * Ensures captaincy stays intact or transfers gracefully when the active captain leaves the 11.
 */
export function resolveNextCaptain(
  nextLu: Array<number | null>,
  prevCaptainId: number | null,
  replacedId: number | null,
  newCardId: number | null,
  merges: Record<number, number> | undefined,
): number | null {
  if (prevCaptainId !== null && nextLu.includes(prevCaptainId)) {
    return prevCaptainId;
  }
  if (prevCaptainId !== null && prevCaptainId === replacedId && newCardId !== null && nextLu.includes(newCardId)) {
    return newCardId;
  }
  // Fall back to highest-OVR player remaining on the pitch
  let bestId: number | null = null;
  let bestOvr = -1;
  for (const id of nextLu) {
    if (id === null) continue;
    const card = getCardById(id);
    if (!card) continue;
    const ovr = getOvr(card, merges);
    if (ovr > bestOvr) {
      bestOvr = ovr;
      bestId = id;
    }
  }
  return bestId;
}

export interface ChemistryBreakdown {
  score: number; // 0..100
  bonusOvr: number; // 0..4
  posMatches: number;
  linesComplete: number; // 0..3 (Savunma, Orta Saha, Hücum)
  captainActive: boolean;
  captainBonusOvr: number; // 0..2
  sv3Count: number;
}

export function computeTeamChemistry(
  lu: Array<number | null>,
  fm: string,
  merges: Record<number, number> | undefined,
  captainId: number | null | undefined,
  category: CompetitionCategory = 'lig',
  currentDay = 0,
  status: Record<number, PlayerStatus> = {},
): ChemistryBreakdown {
  const sl = getSlots(fm);
  let posMatches = 0;
  let sv3Count = 0;
  let sv3Chem = 0;

  let defTotal = 0;
  let defReady = 0;
  let midTotal = 0;
  let midReady = 0;
  let attTotal = 0;
  let attReady = 0;

  sl.forEach((slot, idx) => {
    const isDef = slot.pos === 'K' || slot.pos === 'STP' || slot.pos === 'BEK';
    const isMid = slot.pos === 'DOS' || slot.pos === 'OS';
    if (isDef) defTotal++;
    else if (isMid) midTotal++;
    else attTotal++;

    const card = getCardById(lu[idx]);
    if (!card) return;
    const blocked = getAvailability(card.id, category, currentDay, status).blocked;
    if (blocked) return;

    if (isDef) defReady++;
    else if (isMid) midReady++;
    else attReady++;

    if (card.p === slot.pos) posMatches++;

    const lvl = getMergeLevel(merges, card.id);
    if (lvl >= 3) {
      sv3Count++;
      sv3Chem += 2;
    }
  });

  const linesComplete =
    (defTotal > 0 && defReady === defTotal ? 1 : 0) +
    (midTotal > 0 && midReady === midTotal ? 1 : 0) +
    (attTotal > 0 && attReady === attTotal ? 1 : 0);

  const captainActive =
    captainId !== null &&
    captainId !== undefined &&
    lu.includes(captainId) &&
    !getAvailability(captainId, category, currentDay, status).blocked;

  const captainMerge = captainActive && captainId !== null ? getMergeLevel(merges, captainId) : 0;
  const captainBonusOvr = captainActive ? (captainMerge >= 6 ? 2 : 1) : 0;

  const rawScore =
    posMatches * 6 +
    linesComplete * 8 +
    (captainActive ? (captainMerge >= 6 ? 8 : 5) : 0) +
    Math.min(10, sv3Chem);
  const score = Math.min(100, rawScore);

  const bonusOvr =
    score >= 95 ? 4 : score >= 75 ? 3 : score >= 55 ? 2 : score >= 35 ? 1 : 0;

  return {
    score,
    bonusOvr,
    posMatches,
    linesComplete,
    captainActive,
    captainBonusOvr,
    sv3Count,
  };
}

export function getActiveCampIds(shop: ShopState | undefined, currentDay: number): string[] {
  if (!shop || shop.campDay !== currentDay) return [];
  return shop.campIds || [];
}

export function getCampOvrBonus(shop: ShopState | undefined, currentDay: number): number {
  const active = getActiveCampIds(shop, currentDay);
  if (active.includes('camp_peak')) return 2;
  if (active.includes('camp_tactic')) return 1;
  return 0;
}

export function hasCampRegen(shop: ShopState | undefined, currentDay: number): boolean {
  return getActiveCampIds(shop, currentDay).includes('camp_regen');
}

export function getTeamOvr(
  lu: Array<number | null>,
  fm: string,
  merges: Record<number, number> | undefined,
  options?: {
    category?: CompetitionCategory;
    currentDay?: number;
    status?: Record<number, PlayerStatus>;
    captainId?: number | null;
    shop?: ShopState;
  },
): number {
  const sl = getSlots(fm);
  const sum = sl.reduce((acc, s, i) => {
    const card = getCardById(lu[i]);
    return acc + getEffectiveOvr(card, s.pos, merges, options);
  }, 0);
  const baseTeamOvr = Math.round(sum / 11);

  const chem = computeTeamChemistry(
    lu,
    fm,
    merges,
    options?.captainId,
    options?.category ?? 'lig',
    options?.currentDay ?? 0,
    options?.status ?? {},
  );
  const campBonus =
    options?.currentDay !== undefined
      ? getCampOvrBonus(options.shop, options.currentDay)
      : 0;

  return baseTeamOvr + chem.bonusOvr + chem.captainBonusOvr + campBonus;
}

export function getCategoryOvr(
  state: GameState,
  category: CompetitionCategory,
  currentDay: number,
): number {
  const lu = category === 'kupa' ? state.kupaLu : state.lu;
  const fm = category === 'kupa' ? state.kupaFm : state.fm;
  const cap = category === 'kupa' ? state.kupaCaptainId : state.captainId;
  return getTeamOvr(lu, fm, state.merges, {
    category,
    currentDay,
    status: state.status,
    captainId: cap,
    shop: state.shop,
  });
}

export function autoFillLineup(
  candidateIds: number[],
  fm: string,
  merges: Record<number, number> | undefined,
  category: CompetitionCategory = 'lig',
  currentDay = 0,
  status: Record<number, PlayerStatus> = {},
): Array<number | null> {
  const used = new Set<number>();
  return getSlots(fm).map((slot) => {
    let bestId: number | null = null;
    let bestVal = -1;
    for (const id of candidateIds) {
      if (used.has(id)) continue;
      const avail = getAvailability(id, category, currentDay, status);
      const card = getCardById(id);
      const val = avail.blocked
        ? -100 + getEffectiveOvr(card, slot.pos, merges)
        : getEffectiveOvr(card, slot.pos, merges);
      if (val > bestVal) {
        bestVal = val;
        bestId = id;
      }
    }
    if (bestId !== null) used.add(bestId);
    return bestId;
  });
}

export function getAccruedIncome(afkTimestamp: number): number {
  if (!Number.isFinite(afkTimestamp)) return 0;
  return Math.floor(Math.min(8, Math.max(0, (Date.now() - afkTimestamp) / 36e5)) * 20);
}
