import { getCardById } from '../data/cards';
import type {
  CompetitionCategory,
  DayAlert,
  GameState,
  LeagueTier,
  MatchEvent,
  PlayerStatus,
  SeasonRecord,
  SimMatch,
  StandingRow,
  TeamEntry,
} from '../types';
import type { OnlineTeamRecord } from './firebase';
import {
  DEFAULT_PLAYER_STATUS,
  getAvailability,
  getCategoryOvr,
  getMergeLevel,
  hasCampRegen,
} from './state';

export interface LeagueTierMeta {
  tier: LeagueTier;
  name: string;
  shortName: string;
  teamCount: number;
  hasGroups: boolean;
  promoCount: number;
  relegCount: number;
  minBotOvr: number;
  maxBotOvr: number;
}

export const LEAGUE_TIERS: Record<LeagueTier, LeagueTierMeta> = {
  0: {
    tier: 0,
    name: 'Rize Süper Ligi (En Üst Lig)',
    shortName: 'Süper Lig',
    teamCount: 20,
    hasGroups: false,
    promoCount: 0,
    relegCount: 3,
    minBotOvr: 82,
    maxBotOvr: 91,
  },
  1: {
    tier: 1,
    name: 'Karadeniz 1. Ligi',
    shortName: '1. Lig',
    teamCount: 18,
    hasGroups: false,
    promoCount: 3,
    relegCount: 3,
    minBotOvr: 74,
    maxBotOvr: 82,
  },
  2: {
    tier: 2,
    name: 'Karadeniz 2. Ligi',
    shortName: '2. Lig',
    teamCount: 16,
    hasGroups: false,
    promoCount: 3,
    relegCount: 3,
    minBotOvr: 66,
    maxBotOvr: 74,
  },
  3: {
    tier: 3,
    name: 'Bölgesel 3. Lig (Gruplu)',
    shortName: '3. Lig',
    teamCount: 10,
    hasGroups: true,
    promoCount: 2,
    relegCount: 0,
    minBotOvr: 55,
    maxBotOvr: 65,
  },
};

export const GROUP_LABELS = ['Grup A', 'Grup B', 'Grup C', 'Grup D'] as const;

export const BOT_TEAMS = [
  'Çay Bahçesi SK',
  'Karadeniz Fırtına',
  'Fındıklı Gençlik',
  'Ardeşen Spor',
  'Pazar 53 FK',
  'Çamlıhemşin SK',
  'İyidere Atmacaları',
  'Güneysu Yeşil',
  'Derepazarı SK',
  'Ayder Yaylaspor',
  'Kalkandere FK',
  'İkizdere Dağspor',
  'Hemşin Gücü',
  'Zihni Derin FK',
  'Fırtına Vadisi',
  'Sahil Kartalları',
  'Muhabbet 53 SK',
  'Tezgâh Spor',
  'Hamsi Birliği',
  'Ofspor 1968',
  'Artvin Hopaspor',
  'Giresun Yalı FK',
  'Ordu Sahil SK',
  'Sürmene Çay FK',
  'Akçaabat Gençlik',
  'Bafra Yıldızları',
  'Sinop Kale FK',
  'Amasra Deniz SK',
  'Zonguldak Kömür',
  'Bartın Çayı FK',
  'Kastamonu Kale',
  'Çayeli Liman FK',
  'Fındıkoba SK',
  'Kaçkar Zirve',
  'Salarha Vadisi',
  'Kendirli FK',
  'Gündoğdu Gücü',
  'Muradiye Spor',
  'Tunca Yayla FK',
  'Büyükköy SK',
];

export const EPOCH = Date.UTC(2026, 11, 5, 18, 0, 0);
export const SEASON_DAYS = 7;
export const DAY_MS = 864e5;

export const INJURY_TYPES: Array<{ name: string; days: number }> = [
  { name: 'Hafif Çekme', days: 1 },
  { name: 'Adale Zorlanması', days: 2 },
  { name: 'Bilek Burkulması', days: 3 },
  { name: 'Diz Esnemesi', days: 4 },
];

export function getDayNumber(offDays: number): number {
  const t = Date.now() + offDays * DAY_MS;
  return t < EPOCH ? 0 : Math.floor((t - EPOCH) / DAY_MS) + 1;
}

export function makePrng(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStr(s: string): number {
  let h = 7;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  }
  return h;
}

function poisson(lambda: number, r: () => number): number {
  const L = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= r();
  } while (p > L);
  return k - 1;
}

export function buildTeamsForLeague(
  myName: string,
  myOvr: number,
  tier: LeagueTier,
  group: number,
  includeMe: boolean,
  onlineTeams: Record<string, OnlineTeamRecord> = {},
  meId: string | null = null,
): TeamEntry[] {
  const meta = LEAGUE_TIERS[tier];
  const matchingOnline: TeamEntry[] = Object.entries(onlineTeams)
    .filter(([id, x]) => {
      if (id === meId) return false;
      const t = x.leagueTier ?? 3;
      const g = x.leagueGroup ?? 0;
      return t === tier && (!meta.hasGroups || g === group);
    })
    .map(([id, x]) => ({
      id,
      name: x.name || 'Menajer',
      ovr: x.ovr || meta.minBotOvr,
      leagueTier: tier,
      leagueGroup: group,
    }))
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .slice(0, meta.teamCount - (includeMe ? 1 : 0));

  const list = [...matchingOnline];
  if (includeMe) {
    list.push({
      id: meId || 'me',
      name: myName,
      ovr: myOvr,
      leagueTier: tier,
      leagueGroup: group,
      me: true,
    });
  }
  list.sort((a, b) => (a.id < b.id ? -1 : 1));

  const span = Math.max(1, meta.maxBotOvr - meta.minBotOvr);
  const nameOffset = tier * 9 + (meta.hasGroups ? group * 7 : 0);
  for (let i = 0; list.length < meta.teamCount; i++) {
    const botName = BOT_TEAMS[(nameOffset + i) % BOT_TEAMS.length];
    const botOvr = meta.minBotOvr + ((i * 5 + group * 3) % (span + 1));
    list.push({
      id: `b_t${tier}_g${group}_${i}`,
      name:
        meta.hasGroups && group > 0 && tier === 3
          ? `${botName}`
          : botName,
      ovr: botOvr,
      leagueTier: tier,
      leagueGroup: group,
    });
  }

  return list;
}

export function buildCupTeams(
  myName: string,
  myKupaOvr: number,
  onlineTeams: Record<string, OnlineTeamRecord> = {},
  meId: string | null = null,
): TeamEntry[] {
  const list: TeamEntry[] = Object.entries(onlineTeams)
    .filter(([id]) => id !== meId)
    .map(([id, x]) => ({
      id,
      name: x.name || 'Menajer',
      ovr: x.ovr || 64,
    }))
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .slice(0, 19);

  list.push({ id: meId || 'me', name: myName, ovr: myKupaOvr, me: true });
  list.sort((a, b) => (a.id < b.id ? -1 : 1));

  for (let i = 0; list.length < 20; i++) {
    list.push({
      id: 'cup_b' + i,
      name: BOT_TEAMS[i % BOT_TEAMS.length],
      ovr: 62 + ((i * 7) % 24),
    });
  }
  return list;
}

export function simulateBaseMatch(
  T: TeamEntry[],
  dayAbs: number,
  i: number,
  j: number,
  category: CompetitionCategory = 'lig',
  roundLabel?: string,
  meOvrOverride?: number,
  tierSeed = 0,
): SimMatch {
  const r = makePrng(hashStr(`${category}|t${tierSeed}|${dayAbs}|${T[i].id}|${T[j].id}`));
  const h = (dayAbs + i + j) % 2 ? i : j;
  const a = h === i ? j : i;

  const hOvr = T[h].me && meOvrOverride !== undefined ? meOvrOverride : T[h].ovr;
  const aOvr = T[a].me && meOvrOverride !== undefined ? meOvrOverride : T[a].ovr;

  const dd = hOvr - aOvr;
  const hg = poisson(1.4 * Math.exp(dd / 22), r);
  let ag = poisson(1.1 * Math.exp(-dd / 22), r);

  if (category === 'kupa' && roundLabel && roundLabel.includes('Final') && hg === ag) {
    if (r() < 0.55) {
      ag = Math.max(0, ag - 1);
    }
  }

  const ev: MatchEvent[] = [];
  const goals: Array<[number, number]> = [
    [hg, h],
    [ag, a],
  ];

  for (const [g, t] of goals) {
    for (let k = 0; k < g; k++) {
      ev.push({
        min: 1 + Math.floor(r() * 89),
        teamIdx: t,
        kind: 'goal',
        text: `Gol · ${T[t].name}`,
      });
    }
  }

  if (r() < 0.58) {
    const t = r() < 0.5 ? h : a;
    ev.push({
      min: 1 + Math.floor(r() * 89),
      teamIdx: t,
      kind: 'yellow',
      text: `Sarı kart · ${T[t].name}`,
    });
  }

  if (r() < 0.08) {
    const t = r() < 0.5 ? h : a;
    ev.push({
      min: 1 + Math.floor(r() * 89),
      teamIdx: t,
      kind: 'red',
      text: `Kırmızı kart · ${T[t].name}`,
    });
  }

  ev.sort((x, y) => x.min - y.min);
  return { h, a, hg, ag, ev, category, roundLabel };
}

export interface LeagueSeasonResult {
  seasonIndex: number;
  dayInSeason: number;
  dayAbs: number;
  table: StandingRow[];
}

export function getDayOvrFromHistory(
  history: Record<number, number> | undefined,
  dayAbs: number,
  fallbackOvr: number,
): number {
  const locked = history?.[dayAbs];
  return typeof locked === 'number' ? locked : fallbackOvr;
}

/**
 * Generates deterministic daily match pairings for a team list of size N (10..20)
 * so every day has rich fixtures without overwhelming UI.
 */
export function getLeagueMatchesForDay(
  T: TeamEntry[],
  dayAbs: number,
  tier: LeagueTier,
  group: number,
  dayOvrOverride?: number,
): SimMatch[] {
  const n = T.length;
  const matches: SimMatch[] = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      // Spread large leagues cleanly or run full round-robin pairs per day
      matches.push(
        simulateBaseMatch(T, dayAbs, i, j, 'lig', undefined, dayOvrOverride, tier * 10 + group),
      );
    }
  }
  return matches;
}

export function computeLeagueForSeason(
  T: TeamEntry[],
  seasonIndex: number,
  dayInSeason: number,
  tier: LeagueTier,
  group: number,
  dayOvrHistory?: Record<number, number>,
  fallbackOvr?: number,
): LeagueSeasonResult {
  const rows: StandingRow[] = T.map((_, i) => ({
    i,
    o: 0,
    g: 0,
    b: 0,
    m: 0,
    f: 0,
    y: 0,
    p: 0,
    av: 0,
  }));

  for (let d = 0; d < dayInSeason; d++) {
    const dayAbs = seasonIndex * SEASON_DAYS + d;
    const lockedOvr =
      fallbackOvr !== undefined
        ? getDayOvrFromHistory(dayOvrHistory, dayAbs, fallbackOvr)
        : undefined;
    const dayMatches = getLeagueMatchesForDay(T, dayAbs, tier, group, lockedOvr);

    for (const m of dayMatches) {
      const H = rows[m.h];
      const A = rows[m.a];
      H.o++;
      A.o++;
      H.f += m.hg;
      H.y += m.ag;
      A.f += m.ag;
      A.y += m.hg;
      if (m.hg > m.ag) {
        H.g++;
        A.m++;
      } else if (m.hg < m.ag) {
        A.g++;
        H.m++;
      } else {
        H.b++;
        A.b++;
      }
    }
  }

  rows.forEach((x) => {
    x.av = x.f - x.y;
    x.p = x.g * 3 + x.b;
  });

  return {
    seasonIndex,
    dayInSeason,
    dayAbs: seasonIndex * SEASON_DAYS + dayInSeason - 1,
    table: [...rows].sort((a, b) => b.p - a.p || b.av - a.av || b.f - a.f || a.i - b.i),
  };
}

export function computeLeagueSeason(
  T: TeamEntry[],
  offDays: number,
  tier: LeagueTier,
  group: number,
  dayOvrHistory?: Record<number, number>,
  fallbackOvr?: number,
): LeagueSeasonResult {
  const dn = getDayNumber(offDays);
  const seasonIndex = Math.max(0, Math.floor((dn - 1) / SEASON_DAYS));
  const dayInSeason = dn ? ((dn - 1) % SEASON_DAYS) + 1 : 0;
  return computeLeagueForSeason(T, seasonIndex, dayInSeason, tier, group, dayOvrHistory, fallbackOvr);
}

export interface CupGroup {
  name: string;
  teamIndices: number[];
  standings: StandingRow[];
}

export interface CupKnockoutRound {
  label: string;
  dayInSeason: number;
  matches: Array<SimMatch & { winnerIdx: number }>;
}

export interface CupSeasonResult {
  seasonIndex: number;
  dayInSeason: number;
  groups: CupGroup[];
  knockoutRounds: CupKnockoutRound[];
  todayMatches: SimMatch[];
  championIdx: number | null;
}

const GROUP_PAIRINGS: Array<[number, number, number, number]> = [
  [0, 1, 2, 3],
  [0, 2, 1, 3],
  [0, 3, 1, 2],
];

export function computeCupForSeason(
  T: TeamEntry[],
  seasonIndex: number,
  dayInSeason: number,
  dayKupaOvrHistory?: Record<number, number>,
  fallbackKupaOvr?: number,
): CupSeasonResult {
  const order = T.map((_, idx) => idx);
  const rShuffle = makePrng(hashStr(`cup-groups-${seasonIndex}`));
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rShuffle() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }

  const ovrAt = (dayAbs: number) =>
    fallbackKupaOvr !== undefined
      ? getDayOvrFromHistory(dayKupaOvrHistory, dayAbs, fallbackKupaOvr)
      : undefined;

  const groupNames = ['Grup A', 'Grup B', 'Grup C', 'Grup D', 'Grup E'];
  const groups: CupGroup[] = groupNames.map((name, gIdx) => {
    const teamIndices = order.slice(gIdx * 4, gIdx * 4 + 4);
    const mapRow: Record<number, StandingRow> = {};
    teamIndices.forEach((ti) => {
      mapRow[ti] = { i: ti, o: 0, g: 0, b: 0, m: 0, f: 0, y: 0, p: 0, av: 0 };
    });

    const playedGroupDays = Math.min(3, dayInSeason);
    for (let d = 0; d < playedGroupDays; d++) {
      const dayAbs = seasonIndex * SEASON_DAYS + d;
      const [a1, b1, a2, b2] = GROUP_PAIRINGS[d];
      const pairs: Array<[number, number]> = [
        [teamIndices[a1], teamIndices[b1]],
        [teamIndices[a2], teamIndices[b2]],
      ];
      for (const [t1, t2] of pairs) {
        const m = simulateBaseMatch(T, dayAbs, t1, t2, 'kupa', name, ovrAt(dayAbs));
        const H = mapRow[m.h];
        const A = mapRow[m.a];
        H.o++;
        A.o++;
        H.f += m.hg;
        H.y += m.ag;
        A.f += m.ag;
        A.y += m.hg;
        if (m.hg > m.ag) {
          H.g++;
          A.m++;
        } else if (m.hg < m.ag) {
          A.g++;
          H.m++;
        } else {
          H.b++;
          A.b++;
        }
      }
    }

    const standings = Object.values(mapRow)
      .map((x) => ({ ...x, av: x.f - x.y, p: x.g * 3 + x.b }))
      .sort((a, b) => b.p - a.p || b.av - a.av || b.f - a.f || a.i - b.i);

    return { name, teamIndices, standings };
  });

  const todayMatches: SimMatch[] = [];
  if (dayInSeason >= 1 && dayInSeason <= 3) {
    const d = dayInSeason - 1;
    const dayAbs = seasonIndex * SEASON_DAYS + d;
    const [a1, b1, a2, b2] = GROUP_PAIRINGS[d];
    groups.forEach((grp) => {
      todayMatches.push(
        simulateBaseMatch(
          T,
          dayAbs,
          grp.teamIndices[a1],
          grp.teamIndices[b1],
          'kupa',
          grp.name,
          ovrAt(dayAbs),
        ),
      );
      todayMatches.push(
        simulateBaseMatch(
          T,
          dayAbs,
          grp.teamIndices[a2],
          grp.teamIndices[b2],
          'kupa',
          grp.name,
          ovrAt(dayAbs),
        ),
      );
    });
  }

  const knockoutRounds: CupKnockoutRound[] = [];
  let championIdx: number | null = null;

  const resolveWinner = (m: SimMatch, dayAbs: number): number => {
    if (m.hg > m.ag) return m.h;
    if (m.ag > m.hg) return m.a;
    const tie = makePrng(hashStr(`pen-${dayAbs}-${m.h}-${m.a}`))();
    return tie < 0.5 ? m.h : m.a;
  };

  if (dayInSeason >= 4) {
    const winners = groups.map((g) => g.standings[0]);
    const runners = groups
      .map((g) => g.standings[1])
      .sort((a, b) => b.p - a.p || b.av - a.av || b.f - a.f || a.i - b.i)
      .slice(0, 3);
    const qfSeeds = [...winners, ...runners].sort(
      (a, b) => b.p - a.p || b.av - a.av || b.f - a.f || a.i - b.i,
    );

    const qfPairs: Array<[number, number]> = [
      [qfSeeds[0].i, qfSeeds[7].i],
      [qfSeeds[1].i, qfSeeds[6].i],
      [qfSeeds[2].i, qfSeeds[5].i],
      [qfSeeds[3].i, qfSeeds[4].i],
    ];
    const qfDayAbs = seasonIndex * SEASON_DAYS + 3;
    const qfMatches = qfPairs.map(([t1, t2]) => {
      const m = simulateBaseMatch(T, qfDayAbs, t1, t2, 'kupa', 'Çeyrek Final', ovrAt(qfDayAbs));
      return { ...m, winnerIdx: resolveWinner(m, qfDayAbs) };
    });
    knockoutRounds.push({ label: 'Çeyrek Final', dayInSeason: 4, matches: qfMatches });
    if (dayInSeason === 4) {
      todayMatches.push(...qfMatches);
    }

    if (dayInSeason >= 5) {
      const sfPairs: Array<[number, number]> = [
        [qfMatches[0].winnerIdx, qfMatches[3].winnerIdx],
        [qfMatches[1].winnerIdx, qfMatches[2].winnerIdx],
      ];
      const sfDayAbs = seasonIndex * SEASON_DAYS + 4;
      const sfMatches = sfPairs.map(([t1, t2]) => {
        const m = simulateBaseMatch(T, sfDayAbs, t1, t2, 'kupa', 'Yarı Final', ovrAt(sfDayAbs));
        return { ...m, winnerIdx: resolveWinner(m, sfDayAbs) };
      });
      knockoutRounds.push({ label: 'Yarı Final', dayInSeason: 5, matches: sfMatches });
      if (dayInSeason === 5) {
        todayMatches.push(...sfMatches);
      }

      if (dayInSeason >= 6) {
        const thirdTeams: [number, number] = [
          sfMatches[0].winnerIdx === sfMatches[0].h ? sfMatches[0].a : sfMatches[0].h,
          sfMatches[1].winnerIdx === sfMatches[1].h ? sfMatches[1].a : sfMatches[1].h,
        ];
        const thirdDayAbs = seasonIndex * SEASON_DAYS + 5;
        const thirdM = simulateBaseMatch(
          T,
          thirdDayAbs,
          thirdTeams[0],
          thirdTeams[1],
          'kupa',
          '3.’lük Maçı',
          ovrAt(thirdDayAbs),
        );
        const thirdWithW = { ...thirdM, winnerIdx: resolveWinner(thirdM, thirdDayAbs) };
        knockoutRounds.push({ label: '3.’lük Maçı', dayInSeason: 6, matches: [thirdWithW] });
        if (dayInSeason === 6) {
          todayMatches.push(thirdWithW);
        }
      }

      if (dayInSeason >= 7) {
        const finDayAbs = seasonIndex * SEASON_DAYS + 6;
        const finM = simulateBaseMatch(
          T,
          finDayAbs,
          sfMatches[0].winnerIdx,
          sfMatches[1].winnerIdx,
          'kupa',
          'Kupa Finali',
          ovrAt(finDayAbs),
        );
        const winnerIdx = resolveWinner(finM, finDayAbs);
        knockoutRounds.push({
          label: 'Kupa Finali',
          dayInSeason: 7,
          matches: [{ ...finM, winnerIdx }],
        });
        championIdx = winnerIdx;
        if (dayInSeason === 7) {
          todayMatches.push(finM);
        }
      }
    }
  }

  return {
    seasonIndex,
    dayInSeason,
    groups,
    knockoutRounds,
    todayMatches,
    championIdx,
  };
}

export function computeCupSeason(
  T: TeamEntry[],
  offDays: number,
  dayKupaOvrHistory?: Record<number, number>,
  fallbackKupaOvr?: number,
): CupSeasonResult {
  const dn = getDayNumber(offDays);
  const seasonIndex = Math.max(0, Math.floor((dn - 1) / SEASON_DAYS));
  const dayInSeason = dn ? ((dn - 1) % SEASON_DAYS) + 1 : 0;
  return computeCupForSeason(T, seasonIndex, dayInSeason, dayKupaOvrHistory, fallbackKupaOvr);
}

/**
 * Simulates player-level yellow cards, red cards, 4-yellow-card (1 week) bans,
 * injuries, AND locks immutable OVR snapshots for every simulated day so past scores never change retroactively.
 */
export function advanceSimulationDays(
  state: GameState,
  onlineTeams: Record<string, OnlineTeamRecord>,
  meId: string | null,
): GameState {
  const dn = getDayNumber(state.off);
  const targetLastDay = dn - 1;
  if (targetLastDay <= state.lastSimDay && state.dayOvrHistory[targetLastDay] !== undefined) {
    return state;
  }

  const nextStatus: Record<number, PlayerStatus> = { ...state.status };
  const alerts: DayAlert[] = [...state.dayAlerts];
  const nextLigOvrs: Record<number, number> = { ...(state.dayOvrHistory || {}) };
  const nextKupaOvrs: Record<number, number> = { ...(state.dayKupaOvrHistory || {}) };

  const ensureStatus = (id: number): PlayerStatus => {
    if (!nextStatus[id]) {
      nextStatus[id] = { ...DEFAULT_PLAYER_STATUS };
    } else {
      nextStatus[id] = { ...nextStatus[id] };
    }
    return nextStatus[id];
  };

  const ownedIds = Object.keys(state.cards)
    .map(Number)
    .filter((id) => (state.cards[id] || 0) > 0);
  const ligPoolBase = state.lu.filter((id): id is number => id !== null);
  const kupaPoolBase = state.kupaLu.filter((id): id is number => id !== null);

  const cupTeamsStatic = buildCupTeams(
    state.name,
    getCategoryOvr(state, 'kupa', dn),
    onlineTeams,
    meId,
  );
  const cupMeIdx = cupTeamsStatic.findIndex((t) => t.me);
  const teamIdSeed = meId || 'me';

  const startDay = Math.max(0, state.lastSimDay + 1);
  for (let dayAbs = startDay; dayAbs <= targetLastDay; dayAbs++) {
    // Lock OVR snapshots cleanly for this historical day so future edits never alter past scores
    const snapState: GameState = { ...state, status: nextStatus };
    if (nextLigOvrs[dayAbs] === undefined) {
      nextLigOvrs[dayAbs] = getCategoryOvr(snapState, 'lig', dayAbs);
    }
    if (nextKupaOvrs[dayAbs] === undefined) {
      nextKupaOvrs[dayAbs] = getCategoryOvr(snapState, 'kupa', dayAbs);
    }

    const processCategoryDay = (category: CompetitionCategory) => {
      const basePool =
        category === 'kupa'
          ? kupaPoolBase.length > 0
            ? kupaPoolBase
            : ownedIds.slice(0, 11)
          : ligPoolBase.length > 0
            ? ligPoolBase
            : ownedIds.slice(0, 11);

      const eligible = basePool.filter(
        (id) => !getAvailability(id, category, dayAbs, nextStatus).blocked,
      );
      if (eligible.length === 0) return;

      const rng = makePrng(hashStr(`player-events|${category}|${dayAbs}|${teamIdSeed}`));
      const campRegenFactor = hasCampRegen(state.shop, dayAbs) ? 0.5 : 1;

      const yellowBaseProb = category === 'lig' ? 0.72 : 0.48;
      const yellowCount =
        rng() < yellowBaseProb * campRegenFactor
          ? category === 'lig' && rng() < 0.38
            ? 2
            : 1
          : 0;

      for (let k = 0; k < yellowCount; k++) {
        const pickId = eligible[Math.floor(rng() * eligible.length)];
        if (getMergeLevel(state.merges, pickId) >= 6 && rng() < 0.28) continue;
        const st = ensureStatus(pickId);
        const cardName = getCardById(pickId)?.n || 'Oyuncu';

        if (category === 'lig') {
          st.ligY += 1;
          if (st.ligY >= 4) {
            st.ligY = 0;
            st.ligBanUntil = Math.max(st.ligBanUntil, dayAbs + 8);
            st.ligBanReason = '4 Sarı Kart (1 Hafta)';
            alerts.push({
              dayAbs,
              category: 'lig',
              cardId: pickId,
              kind: 'yellow4',
              summary: `${cardName} Lig'de 4. sarı kartı gördü — 1 hafta (7 gün) cezalı.`,
            });
          } else {
            alerts.push({
              dayAbs,
              category: 'lig',
              cardId: pickId,
              kind: 'yellow',
              summary: `${cardName} Lig'de sarı kart gördü (${st.ligY}/4).`,
            });
          }
        } else {
          st.kupaY += 1;
          if (st.kupaY >= 4) {
            st.kupaY = 0;
            st.kupaBanUntil = Math.max(st.kupaBanUntil, dayAbs + 8);
            st.kupaBanReason = '4 Sarı Kart (1 Hafta)';
            alerts.push({
              dayAbs,
              category: 'kupa',
              cardId: pickId,
              kind: 'yellow4',
              summary: `${cardName} Kupa'da 4. sarı kartı gördü — 1 hafta (7 gün) cezalı.`,
            });
          } else {
            alerts.push({
              dayAbs,
              category: 'kupa',
              cardId: pickId,
              kind: 'yellow',
              summary: `${cardName} Kupa'da sarı kart gördü (${st.kupaY}/4).`,
            });
          }
        }
      }

      const redProb = (category === 'lig' ? 0.12 : 0.08) * campRegenFactor;
      if (rng() < redProb) {
        const pickId = eligible[Math.floor(rng() * eligible.length)];
        if (!(getMergeLevel(state.merges, pickId) >= 6 && rng() < 0.28)) {
          const st = ensureStatus(pickId);
          const cardName = getCardById(pickId)?.n || 'Oyuncu';
          const banDays = rng() < 0.35 ? 2 : 1;
          if (category === 'lig') {
            st.ligBanUntil = Math.max(st.ligBanUntil, dayAbs + 1 + banDays);
            st.ligBanReason = `Kırmızı Kart (${banDays} gün)`;
          } else {
            st.kupaBanUntil = Math.max(st.kupaBanUntil, dayAbs + 1 + banDays);
            st.kupaBanReason = `Kırmızı Kart (${banDays} gün)`;
          }
          alerts.push({
            dayAbs,
            category,
            cardId: pickId,
            kind: 'red',
            summary: `${cardName} ${category === 'lig' ? 'Lig' : 'Kupa'}'da kırmızı kart gördü — ${banDays} gün cezalı.`,
          });
        }
      }

      const injProb = (category === 'lig' ? 0.15 : 0.09) * campRegenFactor;
      if (rng() < injProb) {
        const pickId = eligible[Math.floor(rng() * eligible.length)];
        if (!(getMergeLevel(state.merges, pickId) >= 6 && rng() < 0.28)) {
          const st = ensureStatus(pickId);
          const inj = INJURY_TYPES[Math.floor(rng() * INJURY_TYPES.length)];
          const cardName = getCardById(pickId)?.n || 'Oyuncu';
          if (dayAbs + 1 + inj.days > st.injuryUntil) {
            st.injuryUntil = dayAbs + 1 + inj.days;
            st.injuryReason = inj.name;
            alerts.push({
              dayAbs,
              category,
              cardId: pickId,
              kind: 'injury',
              summary: `${cardName} sakatlandı: ${inj.name} (${inj.days} gün).`,
            });
          }
        }
      }
    };

    processCategoryDay('lig');

    const seasonIdx = Math.floor(dayAbs / SEASON_DAYS);
    const dayInSeason = (dayAbs % SEASON_DAYS) + 1;
    const cupSnap = computeCupForSeason(cupTeamsStatic, seasonIdx, dayInSeason, nextKupaOvrs);
    const playsCupToday =
      cupMeIdx >= 0 && cupSnap.todayMatches.some((m) => m.h === cupMeIdx || m.a === cupMeIdx);

    if (playsCupToday) {
      processCategoryDay('kupa');
    }
  }

  // Also keep only recent 60 days of OVR snapshots to keep Firestore payload compact
  const prunedLigOvrs: Record<number, number> = {};
  const prunedKupaOvrs: Record<number, number> = {};
  const minKeep = Math.max(0, targetLastDay - 60);
  Object.entries(nextLigOvrs).forEach(([k, v]) => {
    if (Number(k) >= minKeep) prunedLigOvrs[Number(k)] = v;
  });
  Object.entries(nextKupaOvrs).forEach(([k, v]) => {
    if (Number(k) >= minKeep) prunedKupaOvrs[Number(k)] = v;
  });

  return archiveCompletedSeasons(
    {
      ...state,
      lastSimDay: Math.max(state.lastSimDay, targetLastDay),
      dayOvrHistory: prunedLigOvrs,
      dayKupaOvrHistory: prunedKupaOvrs,
      status: nextStatus,
      dayAlerts: alerts.slice(-35),
    },
    onlineTeams,
    meId,
  );
}

/**
 * Evaluates completed 7-day seasons, records SeasonHistory + Prestige Badges,
 * and actually promotes or relegates the club across the 4-tier pyramid (3. Lig -> 2. Lig -> 1. Lig -> Süper Lig).
 */
export function archiveCompletedSeasons(
  state: GameState,
  onlineTeams: Record<string, OnlineTeamRecord>,
  meId: string | null,
): GameState {
  const dn = getDayNumber(state.off);
  const currentSeasonIdx = Math.max(0, Math.floor((dn - 1) / SEASON_DAYS));
  const completedUpTo = currentSeasonIdx - 1;
  if (completedUpTo <= state.lastRecordedSeason) return state;

  const history: SeasonRecord[] = [...(state.seasonHistory || [])];
  const badgeSet = new Set<string>(state.badges || []);
  let workingTier: LeagueTier = state.leagueTier;
  let workingGroup = state.leagueGroup;

  const fallbackLigOvr = getCategoryOvr(state, 'lig', dn);
  const fallbackKupaOvr = getCategoryOvr(state, 'kupa', dn);
  const cupTeams = buildCupTeams(state.name, fallbackKupaOvr, onlineTeams, meId);
  const cupMeIdx = cupTeams.findIndex((t) => t.me);

  for (let sIdx = state.lastRecordedSeason + 1; sIdx <= completedUpTo; sIdx++) {
    if (history.some((h) => h.seasonIndex === sIdx)) continue;

    const meta = LEAGUE_TIERS[workingTier];
    const ligTeams = buildTeamsForLeague(
      state.name,
      fallbackLigOvr,
      workingTier,
      workingGroup,
      true,
      onlineTeams,
      meId,
    );
    const ligMeIdx = ligTeams.findIndex((t) => t.me);

    const ligRes = computeLeagueForSeason(
      ligTeams,
      sIdx,
      SEASON_DAYS,
      workingTier,
      workingGroup,
      state.dayOvrHistory,
      fallbackLigOvr,
    );
    const cupRes = computeCupForSeason(
      cupTeams,
      sIdx,
      SEASON_DAYS,
      state.dayKupaOvrHistory,
      fallbackKupaOvr,
    );

    const rankIdx = ligRes.table.findIndex((row) => row.i === ligMeIdx);
    const myRow = ligRes.table[rankIdx];
    const leagueRank = rankIdx >= 0 ? rankIdx + 1 : meta.teamCount;

    let cupReached = 'Grup';
    if (cupRes.championIdx === cupMeIdx) {
      cupReached = 'Şampiyon';
    } else {
      const fin = cupRes.knockoutRounds.find((r) => r.label === 'Kupa Finali');
      const sf = cupRes.knockoutRounds.find((r) => r.label === 'Yarı Final');
      const qf = cupRes.knockoutRounds.find((r) => r.label === 'Çeyrek Final');
      if (fin?.matches.some((m) => m.h === cupMeIdx || m.a === cupMeIdx)) {
        cupReached = 'Final';
      } else if (sf?.matches.some((m) => m.h === cupMeIdx || m.a === cupMeIdx)) {
        cupReached = 'Yarı Final';
      } else if (qf?.matches.some((m) => m.h === cupMeIdx || m.a === cupMeIdx)) {
        cupReached = 'Çeyrek Final';
      }
    }

    const championLeague = leagueRank === 1;
    const championCup = cupRes.championIdx === cupMeIdx;
    const promoted = meta.promoCount > 0 && leagueRank <= meta.promoCount;
    const relegated =
      meta.relegCount > 0 && leagueRank > meta.teamCount - meta.relegCount;

    const outcomeText =
      workingTier === 0 && championLeague
        ? 'Süper Lig Şampiyonu'
        : promoted
          ? 'Üst Lige Çıktı'
          : relegated
            ? 'Alt Lige Düştü'
            : championLeague
              ? 'Lig Şampiyonu'
              : 'Ligde Kaldı';

    const tierLabel = meta.hasGroups
      ? `${meta.shortName} · ${GROUP_LABELS[workingGroup]}`
      : meta.shortName;

    history.push({
      seasonIndex: sIdx,
      leagueTier: workingTier,
      leagueGroup: meta.hasGroups ? workingGroup : undefined,
      tierLabel,
      leagueRank,
      leaguePoints: myRow?.p ?? 0,
      goalsFor: myRow?.f ?? 0,
      goalsAgainst: myRow?.y ?? 0,
      cupReached,
      championLeague,
      championCup,
      outcomeText,
    });

    badgeSet.add('first_season');
    if (championLeague) {
      if (workingTier === 0) badgeSet.add('lig_champ');
      if (workingTier === 1) badgeSet.add('tier_1_champ');
      if (workingTier === 2) badgeSet.add('tier_2_champ');
      if (workingTier === 3) badgeSet.add('tier_3_champ');
    }
    if (leagueRank <= 3) badgeSet.add('lig_podium');
    if (promoted) badgeSet.add('promoted');
    if (championCup) badgeSet.add('cup_champ');
    if (cupReached === 'Şampiyon' || cupReached === 'Final') badgeSet.add('cup_final');
    if ((myRow?.f ?? 0) >= 15) badgeSet.add('goal_machine');

    // Apply actual promotion / relegation for the next season
    if (promoted && workingTier > 0) {
      workingTier = (workingTier - 1) as LeagueTier;
    } else if (relegated && workingTier < 3) {
      workingTier = (workingTier + 1) as LeagueTier;
      if (workingTier === 3) {
        workingGroup = sIdx % 4;
      }
    }
  }

  if (history.length >= 3) badgeSet.add('veteran_3');

  return {
    ...state,
    leagueTier: workingTier,
    leagueGroup: workingGroup,
    lastRecordedSeason: completedUpTo,
    seasonHistory: history.slice(-20),
    badges: Array.from(badgeSet),
  };
}

export function enrichMatchEvents(
  m: SimMatch,
  meIndex: number,
  dayAbs: number,
  dayAlerts: DayAlert[],
): MatchEvent[] {
  const myAlerts = dayAlerts.filter(
    (a) => a.dayAbs === dayAbs && a.category === m.category,
  );
  const events = m.ev.map((e) => ({ ...e }));

  if ((m.h === meIndex || m.a === meIndex) && myAlerts.length > 0) {
    let alertIdx = 0;
    for (const ev of events) {
      if (ev.teamIdx === meIndex && (ev.kind === 'yellow' || ev.kind === 'red')) {
        const matching = myAlerts.find(
          (a) =>
            (ev.kind === 'red' && a.kind === 'red') ||
            (ev.kind === 'yellow' && (a.kind === 'yellow' || a.kind === 'yellow4')),
        );
        const chosen = matching || myAlerts[alertIdx % myAlerts.length];
        if (chosen) {
          ev.text = chosen.summary;
          ev.cardId = chosen.cardId;
          alertIdx++;
        }
      }
    }
    const injuryAlerts = myAlerts.filter((a) => a.kind === 'injury');
    injuryAlerts.forEach((inj, idx) => {
      if (!events.some((e) => e.cardId === inj.cardId && e.kind === 'injury')) {
        events.push({
          min: Math.min(89, 24 + idx * 19 + (dayAbs % 17)),
          teamIdx: meIndex,
          kind: 'injury',
          text: inj.summary,
          cardId: inj.cardId,
        });
      }
    });
    events.sort((a, b) => a.min - b.min);
  }

  return events;
}
