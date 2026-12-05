import type { GameState, QuestState } from '../types';
import { getDayNumber, SEASON_DAYS } from './league';

export interface QuestDef {
  id: string;
  scope: 'daily' | 'weekly';
  title: string;
  desc: string;
  target: number;
  reward: number;
  mode?: 'sum' | 'max';
}

export const DAILY_QUESTS: QuestDef[] = [
  {
    id: 'd_penalty',
    scope: 'daily',
    title: 'Penaltı Antrenmanı',
    desc: 'Penaltı Düellosu oyununu 1 kez tamamla.',
    target: 1,
    reward: 120,
  },
  {
    id: 'd_other_game',
    scope: 'daily',
    title: 'Farklı Saha',
    desc: 'Serbest Vuruş veya Top Sektirme oyununu 1 kez oyna.',
    target: 1,
    reward: 140,
  },
  {
    id: 'd_squad',
    scope: 'daily',
    title: 'Taktik Dokunuş',
    desc: 'Kadroda diziliş değiştir veya oyuncu yerleştir.',
    target: 1,
    reward: 100,
  },
  {
    id: 'd_economy',
    scope: 'daily',
    title: 'Kulüp İdaresi',
    desc: 'Kulüp geliri topla veya 1 maç günü ilerlet.',
    target: 1,
    reward: 100,
  },
  {
    id: 'd_gacha',
    scope: 'daily',
    title: 'Gözlemci Raporu',
    desc: 'Gacha ekranında kart çekilişi yap.',
    target: 1,
    reward: 150,
  },
];

export const WEEKLY_QUESTS: QuestDef[] = [
  {
    id: 'w_goals',
    scope: 'weekly',
    title: 'Gol Makinesi',
    desc: 'Penaltı veya Serbest Vuruşta toplam 10 gol at.',
    target: 10,
    reward: 450,
  },
  {
    id: 'w_juggle',
    scope: 'weekly',
    title: 'Denge Ustası',
    desc: 'Top Sektirmede tek seferde en az 15 sektirme yap.',
    target: 15,
    reward: 400,
    mode: 'max',
  },
  {
    id: 'w_pulls',
    scope: 'weekly',
    title: 'Transfer Operasyonu',
    desc: 'Bu hafta toplam 10 kart çekilişi yap.',
    target: 10,
    reward: 600,
  },
  {
    id: 'w_merge',
    scope: 'weekly',
    title: 'Kadro Güçlendirme',
    desc: 'Kartlarım ekranında 1 kez dupe kart birleştir.',
    target: 1,
    reward: 350,
  },
  {
    id: 'w_days',
    scope: 'weekly',
    title: 'Sezon Mücadelesi',
    desc: 'Lig takviminde 3 maç günü ilerle.',
    target: 3,
    reward: 500,
  },
];

export function getQuestBuckets(): {
  dailyDay: number;
  weeklyIdx: number;
} {
  const dn = getDayNumber(0);
  return {
    dailyDay: dn,
    weeklyIdx: Math.floor(Math.max(0, dn - 1) / SEASON_DAYS),
  };
}

export function syncQuestBuckets(state: GameState): GameState {
  const { dailyDay, weeklyIdx } = getQuestBuckets();
  const q = state.quests;
  if (q.dailyDay === dailyDay && q.weeklyIdx === weeklyIdx) return state;

  const nextQ: QuestState = {
    dailyDay,
    weeklyIdx,
    dailyProgress: q.dailyDay === dailyDay ? q.dailyProgress : {},
    dailyClaimed: q.dailyDay === dailyDay ? q.dailyClaimed : {},
    weeklyProgress: q.weeklyIdx === weeklyIdx ? q.weeklyProgress : {},
    weeklyClaimed: q.weeklyIdx === weeklyIdx ? q.weeklyClaimed : {},
  };

  return { ...state, quests: nextQ };
}

export function applyQuestEvent(
  state: GameState,
  updates: Array<{ id: string; amount: number; mode?: 'sum' | 'max' }>,
): GameState {
  const synced = syncQuestBuckets(state);
  const q = {
    ...synced.quests,
    dailyProgress: { ...synced.quests.dailyProgress },
    weeklyProgress: { ...synced.quests.weeklyProgress },
  };

  for (const upd of updates) {
    const isDaily = upd.id.startsWith('d_');
    const map = isDaily ? q.dailyProgress : q.weeklyProgress;
    const prev = map[upd.id] || 0;
    map[upd.id] =
      upd.mode === 'max' ? Math.max(prev, upd.amount) : prev + upd.amount;
  }

  return { ...synced, quests: q };
}

export function countClaimableQuests(state: GameState): number {
  const synced = syncQuestBuckets(state);
  const q = synced.quests;
  let count = 0;

  for (const d of DAILY_QUESTS) {
    if ((q.dailyProgress[d.id] || 0) >= d.target && !q.dailyClaimed[d.id]) {
      count++;
    }
  }
  for (const w of WEEKLY_QUESTS) {
    if ((q.weeklyProgress[w.id] || 0) >= w.target && !q.weeklyClaimed[w.id]) {
      count++;
    }
  }
  return count;
}
