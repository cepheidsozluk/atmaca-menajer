export type Position = 'FV' | 'KNT' | 'OS' | 'DOS' | 'STP' | 'BEK' | 'K';

export type RarityName = 'N' | 'R' | 'SR' | 'SSR' | 'UR';

export type TabKey = 'home' | 'kadro' | 'kartlar' | 'lig' | 'oyun' | 'gacha';

export type CompetitionCategory = 'lig' | 'kupa';

/** 0: En Üst Lig (Rize Süper Ligi), 1: 1. Lig, 2: 2. Lig, 3: 3. Lig (4 Gruplu) */
export type LeagueTier = 0 | 1 | 2 | 3;

export interface CardDef {
  id: number;
  n: string;
  p: Position;
  r: number; // 0: N, 1: R, 2: SR, 3: SSR, 4: UR
  s: [number, number, number, number, number, number];
  img: string | null;
  extraStats?: Record<string, number>;
  meta?: {
    number?: number;
    trait?: string;
    bio?: string;
  };
}

export interface PlayerStatus {
  ligY: number; // 0..3 yellow cards accumulated in Lig
  kupaY: number; // 0..3 yellow cards accumulated in Kupa
  ligBanUntil: number; // exclusive day index (playable when currentDay >= ligBanUntil)
  kupaBanUntil: number; // exclusive day index
  injuryUntil: number; // exclusive day index (blocks both Lig & Kupa)
  injuryReason: string;
  ligBanReason: string;
  kupaBanReason: string;
}

export interface MatchEvent {
  min: number;
  teamIdx: number;
  kind: 'goal' | 'yellow' | 'red' | 'injury';
  text: string;
  cardId?: number;
}

export interface SimMatch {
  h: number;
  a: number;
  hg: number;
  ag: number;
  ev: MatchEvent[];
  category: CompetitionCategory;
  roundLabel?: string;
}

export interface DayAlert {
  dayAbs: number;
  category: CompetitionCategory;
  cardId: number;
  kind: 'injury' | 'red' | 'yellow4' | 'yellow';
  summary: string;
}

export interface QuestState {
  dailyDay: number;
  weeklyIdx: number;
  dailyProgress: Record<string, number>;
  dailyClaimed: Record<string, boolean>;
  weeklyProgress: Record<string, number>;
  weeklyClaimed: Record<string, boolean>;
}

export interface LineupPreset {
  fm: string;
  lu: Array<number | null>;
  captainId: number | null;
}

export interface SeasonRecord {
  seasonIndex: number;
  leagueTier: LeagueTier;
  leagueGroup?: number;
  tierLabel: string;
  leagueRank: number;
  leaguePoints: number;
  goalsFor: number;
  goalsAgainst: number;
  cupReached: string;
  championLeague: boolean;
  championCup: boolean;
  outcomeText: string;
}

export interface GachaHistoryEntry {
  id: string;
  ts: number;
  bannerName: string;
  cardId: number;
  rarity: number;
  outcome: 'new' | 'dupe' | 'converted';
}

export interface ShopState {
  dailyDay: number;
  weeklyIdx: number;
  dailyPurchased: Record<string, boolean>;
  weeklyPurchased: Record<string, boolean>;
  legendShards: number; // 0..5 towards 1 guaranteed random SSR/UR Gacha pull
  campDay: number;
  campIds: string[];
  unlockedTitles: string[];
  activeTitle: string | null;
  unlockedFrames: string[];
  activeFrame: string;
  unlockedThemes: string[];
  activeTheme: string;
  unlockedPresetSlots: number;
  presets: Array<LineupPreset | null>;
}

export interface GameState {
  fm: string;
  kupaFm: string;
  ap: number;
  cards: Record<number, number>; // 1 if owned
  dupes: Record<number, number>; // unmerged duplicate copies waiting in Kartlarım
  merges: Record<number, number>; // manual merges applied (0..6)
  lu: Array<number | null>; // Lig İlk 11
  kupaLu: Array<number | null>; // Kupa İlk 11
  captainId: number | null;
  kupaCaptainId: number | null;
  name: string;
  off: number;
  pity: number;
  pt: Record<string, number>;
  afk: number;
  lastSimDay: number;
  lastRecordedSeason: number;
  leagueTier: LeagueTier;
  leagueGroup: number; // 0..3 for 3. Lig groups
  dayOvrHistory: Record<number, number>;
  dayKupaOvrHistory: Record<number, number>;
  status: Record<number, PlayerStatus>;
  dayAlerts: DayAlert[];
  quests: QuestState;
  shop: ShopState;
  seasonHistory: SeasonRecord[];
  badges: string[];
  pullHistory: GachaHistoryEntry[];
  guideSeen: boolean;
}

export interface TeamEntry {
  id: string;
  name: string;
  ovr: number;
  leagueTier?: LeagueTier;
  leagueGroup?: number;
  me?: boolean;
}

export interface StandingRow {
  i: number;
  o: number;
  g: number;
  b: number;
  m: number;
  f: number;
  y: number;
  p: number;
  av: number;
}
