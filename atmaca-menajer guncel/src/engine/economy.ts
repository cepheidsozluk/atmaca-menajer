import { CARDS, getCardById } from '../data/cards';
import type { CardDef, GameState, ShopState } from '../types';
import { getDayNumber, hashStr, makePrng, SEASON_DAYS } from './league';
import { createDefaultShopState, getMergeLevel, MAX_MERGES } from './state';

export interface TransferOffer {
  slotKey: string;
  scope: 'daily' | 'weekly';
  kind: 'card' | 'owned_copy' | 'legend_shard';
  card?: CardDef;
  price: number;
  title: string;
  subtitle: string;
}

export interface CampOption {
  id: string;
  title: string;
  desc: string;
  price: number;
  ovrBonus: number;
  regenShield?: boolean;
}

export interface PrestigeItem {
  id: string;
  category: 'slot' | 'title' | 'frame' | 'theme';
  title: string;
  desc: string;
  price: number;
  slotTarget?: number; // 2 or 3
}

export interface BadgeDef {
  id: string;
  title: string;
  desc: string;
}

export const CAMP_OPTIONS: CampOption[] = [
  {
    id: 'camp_tactic',
    title: 'Taktik Analiz Kampı',
    desc: 'Sadece bugünkü maçlar için +1 Geçici Takım Gücü sağlar.',
    price: 160,
    ovrBonus: 1,
  },
  {
    id: 'camp_peak',
    title: 'Yoğun Maç Kampı',
    desc: 'Sadece bugünkü maçlar için +2 Geçici Takım Gücü sağlar (en yüksek seviye).',
    price: 340,
    ovrBonus: 2,
  },
  {
    id: 'camp_regen',
    title: 'Rejenerasyon & Kondisyon Kampı',
    desc: 'Bugünkü maç gününde sakatlık ve kart riskini %50 azaltır.',
    price: 200,
    ovrBonus: 0,
    regenShield: true,
  },
];

export const PRESTIGE_ITEMS: PrestigeItem[] = [
  {
    id: 'slot_2',
    category: 'slot',
    slotTarget: 2,
    title: '2. Hazır Kadro Şablonu',
    desc: 'Kadro ekranında ikinci bir hazır diziliş ve kaptan şablonunu kalıcı açar.',
    price: 850,
  },
  {
    id: 'slot_3',
    category: 'slot',
    slotTarget: 3,
    title: '3. Hazır Kadro Şablonu',
    desc: 'Lig ve Kupa için üçüncü taktik şablon slotunu kalıcı açar.',
    price: 1750,
  },
  {
    id: 'title_karadeniz',
    category: 'title',
    title: 'Karadeniz Beyi',
    desc: 'Kulüp adının altında prestijli "Karadeniz Beyi" unvanını gösterir.',
    price: 600,
  },
  {
    id: 'title_firtina',
    category: 'title',
    title: 'Fırtına Mimarı',
    desc: 'Kulüp adının altında prestijli "Fırtına Mimarı" unvanını gösterir.',
    price: 1200,
  },
  {
    id: 'title_efsane',
    category: 'title',
    title: 'Rize Efsanesi',
    desc: 'Kulüp profilinde altın "Rize Efsanesi" unvanını sergiler.',
    price: 2500,
  },
  {
    id: 'title_imparator',
    category: 'title',
    title: 'Atmaca İmparatoru',
    desc: 'En yüksek kulüp unvanı: "Atmaca İmparatoru".',
    price: 4500,
  },
  {
    id: 'emerald',
    category: 'frame',
    title: 'Zümrüt Varak Çerçeve',
    desc: 'Koleksiyonundaki tüm kartların dış çerçevesine zümrüt varak ekler.',
    price: 900,
  },
  {
    id: 'wave',
    category: 'frame',
    title: 'Karadeniz Dalga Çerçeve',
    desc: 'Tüm oyuncu kartlarının dış kenarına derin deniz mavisi ışık uygular.',
    price: 1800,
  },
  {
    id: 'champion',
    category: 'frame',
    title: 'Şampiyon Altın Çerçeve',
    desc: 'Tüm kartlarına özel altın şampiyonluk dış çerçevesi kazandırır.',
    price: 3200,
  },
  {
    id: 'night_storm',
    category: 'theme',
    title: 'Gece Fırtınası Teması',
    desc: 'Kulüp arayüzünü lacivert ve turkuaz gece stadyumu tonlarına çevirir.',
    price: 1000,
  },
  {
    id: 'golden_cage',
    category: 'theme',
    title: 'Altın Kafes Teması',
    desc: 'Arayüze siyah ve varaklı altın prestij görünümü uygular.',
    price: 2200,
  },
  {
    id: 'northern_lights',
    category: 'theme',
    title: 'Kuzey Işıkları Teması',
    desc: 'Zümrüt ve buzul yeşili özel kulüp temasını açar.',
    price: 3500,
  },
];

export const BADGE_CATALOG: Record<string, BadgeDef> = {
  first_season: {
    id: 'first_season',
    title: 'İlk Sezon',
    desc: '7 günlük lig sezonunu başarıyla tamamladın.',
  },
  promoted: {
    id: 'promoted',
    title: 'Üst Lige Çıkış',
    desc: 'Sezonu terfi potasında tamamlayıp bir üst lige yükseldin.',
  },
  tier_3_champ: {
    id: 'tier_3_champ',
    title: '3. Lig Grup Lideri',
    desc: '3. Lig grubunu 1. sırada zirvede bitirdin.',
  },
  tier_2_champ: {
    id: 'tier_2_champ',
    title: '2. Lig Şampiyonu',
    desc: '2. Lig’i şampiyon tamamlayıp 1. Lig’e yükseldin.',
  },
  tier_1_champ: {
    id: 'tier_1_champ',
    title: '1. Lig Şampiyonu',
    desc: '1. Lig’i zirvede bitirip Rize Süper Ligi’ne çıktın.',
  },
  lig_champ: {
    id: 'lig_champ',
    title: 'Süper Lig Şampiyonu',
    desc: 'En üst lig olan Rize Süper Ligi’ni 1. sırada bitirdin.',
  },
  lig_podium: {
    id: 'lig_podium',
    title: 'Podyum Kulübü',
    desc: 'Bulunduğun ligde sezonu ilk 3 içinde tamamladın.',
  },
  cup_champ: {
    id: 'cup_champ',
    title: 'Kupa Fatihi',
    desc: 'Atmaca Kupası Finali’ni kazanarak kupayı kaldırdın.',
  },
  cup_final: {
    id: 'cup_final',
    title: 'Kupa Finalisti',
    desc: 'Atmaca Kupası’nda finale kadar yükseldin.',
  },
  goal_machine: {
    id: 'goal_machine',
    title: 'Hücum Hattı',
    desc: 'Tek bir lig sezonunda 15 veya daha fazla gol attın.',
  },
  veteran_3: {
    id: 'veteran_3',
    title: '3 Sezonluk Çınar',
    desc: 'Kulübün başında en az 3 tam sezon tamamladın.',
  },
};

export function syncShopBuckets(state: GameState): GameState {
  const realDn = getDayNumber(0);
  const simDn = getDayNumber(state.off);
  const weeklyIdx = Math.floor(Math.max(0, realDn - 1) / SEASON_DAYS);
  const s: ShopState = state.shop || createDefaultShopState();

  const campExpired = s.campDay !== simDn;
  const dayChanged = s.dailyDay !== realDn;
  const weekChanged = s.weeklyIdx !== weeklyIdx;

  if (!campExpired && !dayChanged && !weekChanged) return state;

  return {
    ...state,
    shop: {
      ...s,
      dailyDay: realDn,
      weeklyIdx,
      dailyPurchased: dayChanged ? {} : s.dailyPurchased,
      weeklyPurchased: weekChanged ? {} : s.weeklyPurchased,
      campDay: campExpired ? -1 : s.campDay,
      campIds: campExpired ? [] : s.campIds,
    },
  };
}

/**
 * Generates deterministic daily & weekly Transfer Desk stock.
 * Strictly forbids direct SSR/UR purchases: only N, R, SR cards or non-maxed owned copies,
 * plus 1 weekly-limited Efsane Parçası (1/5) towards a random SSR/UR Gacha roll.
 */
export function getTransferOffers(state: GameState): {
  daily: TransferOffer[];
  weekly: TransferOffer[];
} {
  const dn = getDayNumber(0);
  const weeklyIdx = Math.floor(Math.max(0, dn - 1) / SEASON_DAYS);

  const notMaxed = (c: CardDef) =>
    !(state.cards[c.id] > 0 && getMergeLevel(state.merges, c.id) + (state.dupes[c.id] || 0) >= MAX_MERGES);

  const nPoolAll = CARDS.filter((c) => c.r === 0);
  const rPoolAll = CARDS.filter((c) => c.r === 1);
  const srPoolAll = CARDS.filter((c) => c.r === 2);

  const nPool = nPoolAll.some(notMaxed) ? nPoolAll.filter(notMaxed) : nPoolAll;
  const rPool = rPoolAll.some(notMaxed) ? rPoolAll.filter(notMaxed) : rPoolAll;
  const srPool = srPoolAll.some(notMaxed) ? srPoolAll.filter(notMaxed) : srPoolAll;

  const ownedNonLegendUpgrades = CARDS.filter(
    (c) =>
      c.r <= 2 &&
      (state.cards[c.id] || 0) > 0 &&
      getMergeLevel(state.merges, c.id) + (state.dupes[c.id] || 0) < MAX_MERGES,
  );

  const rngD = makePrng(hashStr(`transfer-daily-${dn}`));
  const pickD = <T,>(arr: T[]): T | undefined =>
    arr.length ? arr[Math.floor(rngD() * arr.length)] : undefined;

  const d1 = pickD(nPool);
  const d2 = pickD(rPool);
  const d3Pool = rPool.filter((c) => c.id !== d2?.id);
  const d3 = pickD(d3Pool.length ? d3Pool : rPool);

  const daily: TransferOffer[] = [];
  if (d1) {
    daily.push({
      slotKey: `d_n_${d1.id}`,
      scope: 'daily',
      kind: 'card',
      card: d1,
      price: 85,
      title: d1.n,
      subtitle: `${d1.p} · N Kart · Günlük Stok (1/1)`,
    });
  }
  if (d2) {
    daily.push({
      slotKey: `d_r1_${d2.id}`,
      scope: 'daily',
      kind: 'card',
      card: d2,
      price: 165,
      title: d2.n,
      subtitle: `${d2.p} · R Kart · Günlük Stok (1/1)`,
    });
  }
  if (d3) {
    daily.push({
      slotKey: `d_r2_${d3.id}`,
      scope: 'daily',
      kind: 'card',
      card: d3,
      price: 175,
      title: d3.n,
      subtitle: `${d3.p} · R Kart · Günlük Stok (1/1)`,
    });
  }

  const rngW = makePrng(hashStr(`transfer-weekly-${weeklyIdx}`));
  const pickW = <T,>(arr: T[]): T | undefined =>
    arr.length ? arr[Math.floor(rngW() * arr.length)] : undefined;

  const wSr = pickW(srPool);
  const wCopy = pickW(ownedNonLegendUpgrades.length ? ownedNonLegendUpgrades : srPool);

  const weekly: TransferOffer[] = [];
  if (wSr) {
    weekly.push({
      slotKey: `w_sr_${wSr.id}`,
      scope: 'weekly',
      kind: 'card',
      card: wSr,
      price: 390,
      title: wSr.n,
      subtitle: `${wSr.p} · SR Kart · Haftalık Stok (1/1)`,
    });
  }
  if (wCopy) {
    const copyPrice = wCopy.r === 2 ? 360 : wCopy.r === 1 ? 150 : 80;
    weekly.push({
      slotKey: `w_copy_${wCopy.id}`,
      scope: 'weekly',
      kind: 'owned_copy',
      card: wCopy,
      price: copyPrice,
      title: `${wCopy.n} (Kopya)`,
      subtitle: `${wCopy.p} · Sahip Olunan Kart Yükseltme Kopyası`,
    });
  }

  weekly.push({
    slotKey: 'w_legend_shard',
    scope: 'weekly',
    kind: 'legend_shard',
    price: 650,
    title: 'Efsane Parçası (1/5)',
    subtitle: '5 parça birikince Gacha’da 1 rastgele SSR/UR çekilişi açar.',
  });

  return { daily, weekly };
}

export function grantCardCopyToState(
  state: GameState,
  cardId: number,
): GameState {
  const card = getCardById(cardId);
  if (!card) return state;

  const owned = Boolean(state.cards[cardId]);
  if (!owned) {
    return {
      ...state,
      cards: { ...state.cards, [cardId]: 1 },
    };
  }

  const curMerge = getMergeLevel(state.merges, cardId);
  const curDupes = state.dupes[cardId] || 0;
  if (curMerge + curDupes >= MAX_MERGES) {
    return state;
  }

  return {
    ...state,
    dupes: { ...state.dupes, [cardId]: curDupes + 1 },
  };
}
