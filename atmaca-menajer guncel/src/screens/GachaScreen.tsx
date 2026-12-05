import {
  ClipboardCheck,
  Clock,
  FastForward,
  History,
  Info,
  Plus,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { CurrencyIcon, CurrencyValue } from '../components/CurrencyValue';
import { PlayerCard } from '../components/PlayerCard';
import type { ShopTabKey } from '../components/ShopModal';
import { CARDS, getCardById, RARITY_NAMES } from '../data/cards';
import { addApSafely, spendApSafely } from '../engine/antiCheat';
import { DAY_MS, EPOCH } from '../engine/league';
import { applyQuestEvent, countClaimableQuests } from '../engine/quests';
import { sfx } from '../engine/sound';
import { getOvr, MAX_MERGES } from '../engine/state';
import type { CardDef, GachaHistoryEntry, GameState, TabKey } from '../types';

interface BannerDef {
  k: string;
  tag: 'LİMİTED' | 'STANDART';
  kind: string;
  n: string;
  feat: number;
  up: number[];
  c: number;
  w: [number, number, number, number, number];
  pity: number;
  art: string;
  accent: string;
}

interface PullResultItem {
  card: CardDef;
  outcome: 'new' | 'dupe' | 'converted';
  bonusCoin: number;
}

const BANNER_END = EPOCH + 28 * DAY_MS;
const EXCESS_COIN_BY_RARITY = [15, 30, 60, 120, 250] as const;

const BANNERS: BannerDef[] = [
  {
    k: 'l1',
    tag: 'LİMİTED',
    kind: 'Öne Çıkan Kart Çekilişi',
    n: 'Rize Efsanesi · Muriqi',
    feat: 19,
    up: [1, 3, 5],
    c: 200,
    w: [40, 30, 22, 4, 4],
    pity: 30,
    art: '/src/assets/images/banner_dadas_hamsi_1796489947027.jpg',
    accent: 'from-emerald-950/90 via-[#071821]/75 to-transparent',
  },
  {
    k: 'l2',
    tag: 'LİMİTED',
    kind: 'Öne Çıkan Kart Çekilişi',
    n: 'Karadeniz Golcüsü · Pohjanpalo',
    feat: 20,
    up: [4, 29, 30],
    c: 200,
    w: [40, 30, 22, 4, 4],
    pity: 30,
    art: '/src/assets/images/banner_karadeniz_firtinasi_1796489947535.jpg',
    accent: 'from-[#091224]/90 via-[#0e1a33]/70 to-transparent',
  },
  {
    k: 's',
    tag: 'STANDART',
    kind: 'Standart Kart Çekilişi',
    n: 'Atmaca Kadro',
    feat: 0,
    up: [],
    c: 100,
    w: [60, 28, 10, 2, 0],
    pity: 0,
    art: '/src/assets/images/banner_atmaca_kadro_1796489948292.jpg',
    accent: 'from-[#071512]/92 via-[#091d19]/75 to-transparent',
  },
];

interface GachaScreenProps {
  state: GameState;
  onUpdateState: (updater: (prev: GameState) => GameState) => void;
  onInspectCard: (cardId: number) => void;
  onNavigate: (tab: TabKey) => void;
  onOpenQuests: () => void;
  onOpenShop: (tab: ShopTabKey) => void;
  autoLegendPull?: boolean;
  onClearAutoLegendPull?: () => void;
}

export function GachaScreen({
  state,
  onUpdateState,
  onInspectCard,
  onNavigate,
  onOpenQuests,
  onOpenShop,
  autoLegendPull = false,
  onClearAutoLegendPull,
}: GachaScreenProps) {
  const [bannerIdx, setBannerIdx] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'animating' | 'summary'>('idle');
  const [pullResults, setPullResults] = useState<PullResultItem[]>([]);
  const [showRates, setShowRates] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const banner = BANNERS[bannerIdx];
  const featured = getCardById(banner.feat) ?? CARDS[0];
  const pityCount = state.pt?.[banner.k] || 0;

  const remainingMs = Math.max(0, BANNER_END - (Date.now() + state.off * DAY_MS));
  const remainingText = `${Math.floor(remainingMs / DAY_MS)}g ${Math.floor(
    (remainingMs % DAY_MS) / 36e5,
  )}sa`;

  useEffect(() => {
    if (phase !== 'animating') return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => {
      const topR = pullResults.reduce((m, x) => Math.max(m, x.card.r), 0);
      sfx.wishReveal(topR);
      setPhase('summary');
    }, reduced ? 150 : 2350);
    return () => window.clearTimeout(timer);
  }, [phase, pullResults]);

  const pullOne = (
    b: BannerDef,
    forceSrPlus: boolean,
    ptMap: Record<string, number>,
  ): { card: CardDef; nextPt: Record<string, number> } => {
    const curPt = ptMap[b.k] || 0;
    let r = 0;
    const x = Math.random() * 100;
    let acc = 0;

    if (b.pity && curPt >= b.pity - 1) {
      r = 4;
    } else {
      for (let j = 0; j < 5; j++) {
        acc += b.w[j];
        if (x < acc) {
          r = j;
          break;
        }
      }
    }

    if (forceSrPlus && r < 2) r = 2;

    const nextPt = { ...ptMap };
    if (b.pity) {
      nextPt[b.k] = r === 4 ? 0 : curPt + 1;
    }

    let pool = CARDS.filter((c) => c.r === r);
    const featCard = getCardById(b.feat);
    if (r === 4 && b.pity && featCard && Math.random() < 0.7) {
      pool = [featCard];
    }
    if (r === 2 && b.up.length > 0 && Math.random() < 0.5) {
      const upPool = b.up
        .map((id) => getCardById(id))
        .filter((c): c is CardDef => Boolean(c));
      if (upPool.length > 0) pool = upPool;
    }
    if (pool.length === 0) pool = CARDS;

    const picked = pool[Math.floor(Math.random() * pool.length)];
    return { card: picked, nextPt };
  };

  const handlePull = (count: 1 | 10) => {
    if (phase !== 'idle') return;
    const cost = count === 10 ? banner.c * 9 : banner.c;
    if (state.ap < cost) return;

    const rawCards: CardDef[] = [];
    let workingPt = { ...(state.pt || {}) };

    for (let k = 0; k < count; k++) {
      const force = count === 10 && k === 9 && !rawCards.some((c) => c.r >= 2);
      const res = pullOne(banner, force, workingPt);
      rawCards.push(res.card);
      workingPt = res.nextPt;
    }

    const simOwned = { ...state.cards };
    const simDupes = { ...(state.dupes || {}) };
    const simMerges = { ...(state.merges || {}) };
    let totalBonusCoins = 0;
    const now = Date.now();

    const items: PullResultItem[] = rawCards.map((c) => {
      if (!simOwned[c.id]) {
        simOwned[c.id] = 1;
        return { card: c, outcome: 'new', bonusCoin: 0 };
      }
      const capacity = (simMerges[c.id] || 0) + (simDupes[c.id] || 0);
      if (capacity < MAX_MERGES) {
        simDupes[c.id] = (simDupes[c.id] || 0) + 1;
        return { card: c, outcome: 'dupe', bonusCoin: 0 };
      }
      const coin = EXCESS_COIN_BY_RARITY[c.r] || 15;
      totalBonusCoins += coin;
      return { card: c, outcome: 'converted', bonusCoin: coin };
    });

    const newHistoryEntries: GachaHistoryEntry[] = items.map((item, idx) => ({
      id: `${now}-${idx}-${item.card.id}`,
      ts: now,
      bannerName: banner.n,
      cardId: item.card.id,
      rarity: item.card.r,
      outcome: item.outcome,
    }));

    items.sort((a, b) => b.card.r - a.card.r);

    onUpdateState((prev) => {
      const afterSpend = spendApSafely(prev.ap, cost);
      if (afterSpend === null) return prev;
      return applyQuestEvent(
        {
          ...prev,
          ap: addApSafely(afterSpend, totalBonusCoins, 2500),
          pt: workingPt,
          cards: simOwned,
          dupes: simDupes,
          pullHistory: [...newHistoryEntries, ...(prev.pullHistory || [])].slice(0, 60),
        },
        [
          { id: 'd_gacha', amount: 1 },
          { id: 'w_pulls', amount: count },
        ],
      );
    });

    setPullResults(items);
    sfx.wishStart();
    setPhase('animating');
  };

  const handleLegendShardPull = useCallback(() => {
    if (phase !== 'idle' || state.shop.legendShards < 5) return;
    const legendPool = CARDS.filter((c) => c.r >= 3);
    if (legendPool.length === 0) return;

    const picked = legendPool[Math.floor(Math.random() * legendPool.length)];
    const simOwned = { ...state.cards };
    const simDupes = { ...(state.dupes || {}) };
    const simMerges = { ...(state.merges || {}) };
    let bonusCoin = 0;
    let outcome: PullResultItem['outcome'] = 'new';

    if (!simOwned[picked.id]) {
      simOwned[picked.id] = 1;
      outcome = 'new';
    } else if ((simMerges[picked.id] || 0) + (simDupes[picked.id] || 0) < MAX_MERGES) {
      simDupes[picked.id] = (simDupes[picked.id] || 0) + 1;
      outcome = 'dupe';
    } else {
      bonusCoin = EXCESS_COIN_BY_RARITY[picked.r] || 120;
      outcome = 'converted';
    }

    const now = Date.now();
    const entry: GachaHistoryEntry = {
      id: `${now}-shard-${picked.id}`,
      ts: now,
      bannerName: 'Efsane Parçası (5/5)',
      cardId: picked.id,
      rarity: picked.r,
      outcome,
    };

    onUpdateState((prev) => {
      if (prev.shop.legendShards < 5) return prev;
      return applyQuestEvent(
        {
          ...prev,
          ap: addApSafely(prev.ap, bonusCoin, 300),
          cards: simOwned,
          dupes: simDupes,
          pullHistory: [entry, ...(prev.pullHistory || [])].slice(0, 60),
          shop: {
            ...prev.shop,
            legendShards: Math.max(0, prev.shop.legendShards - 5),
          },
        },
        [
          { id: 'd_gacha', amount: 1 },
          { id: 'w_pulls', amount: 1 },
        ],
      );
    });

    setPullResults([{ card: picked, outcome, bonusCoin }]);
    sfx.wishStart();
    setPhase('animating');
  }, [phase, state.cards, state.dupes, state.merges, state.shop.legendShards, onUpdateState]);

  useEffect(() => {
    if (autoLegendPull && state.shop.legendShards >= 5 && phase === 'idle') {
      onClearAutoLegendPull?.();
      handleLegendShardPull();
    } else if (autoLegendPull) {
      onClearAutoLegendPull?.();
    }
  }, [autoLegendPull, state.shop.legendShards, phase, onClearAutoLegendPull, handleLegendShardPull]);

  const claimableQuests = countClaimableQuests(state);
  const starCount = featured.r >= 3 ? 5 : 4;
  const maxRarity = pullResults.reduce((acc, item) => Math.max(acc, item.card.r), 0);
  const dupeCountInPull = pullResults.filter((p) => p.outcome === 'dupe').length;
  const convertedCoinsInPull = pullResults.reduce((sum, p) => sum + p.bonusCoin, 0);

  const wishTheme =
    maxRarity >= 3
      ? {
          glow: 'rgba(255, 210, 74, 0.9)',
          trail: 'from-white via-[#ffd24a] to-amber-500/0',
          ring: 'border-[#ffd24a]/60',
          label: '5★ Efsanevi Çağrı',
        }
      : maxRarity === 2
        ? {
            glow: 'rgba(192, 132, 252, 0.9)',
            trail: 'from-white via-purple-400 to-violet-600/0',
            ring: 'border-purple-400/60',
            label: '4★ Seçkin Çağrı',
          }
        : {
            glow: 'rgba(96, 165, 250, 0.85)',
            trail: 'from-white via-sky-400 to-blue-600/0',
            ring: 'border-sky-400/50',
            label: 'Kadro Çağrısı',
          };

  return (
    <div className="w-full max-w-[1260px] mx-auto px-3 sm:px-6 pt-3 pb-6">
      {/* Top Convene Bar */}
      <div className="flex items-center justify-between gap-3 mb-3 px-1">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center text-[#ffd24a]">
            <Sparkles className="w-4 h-4" />
          </span>
          <span className="font-display text-[26px] tracking-wide text-white leading-none">
            Kart Çekilişi
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setShowHistory(true);
            }}
            title="Çekiliş Geçmişi"
            aria-label="Çekiliş Geçmişi"
            className="h-9 px-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center gap-1.5 text-xs font-semibold text-white"
          >
            <History className="w-4 h-4 text-[#ffd24a]" />
            <span className="hidden sm:inline">Geçmiş</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sfx.click();
              onOpenShop('transfer');
            }}
            title="Transfer Masası"
            aria-label="Transfer Masası"
            className="h-9 px-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center gap-1.5 text-xs font-semibold text-white"
          >
            <Store className="w-4 h-4 text-[#ffd24a]" />
            <span className="hidden sm:inline">Transfer</span>
          </button>

          <button
            type="button"
            onClick={onOpenQuests}
            title="Görevler"
            aria-label="Görevler"
            className="relative h-9 px-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center gap-1.5 text-xs font-semibold text-white"
          >
            <ClipboardCheck className="w-4 h-4 text-[#ffd24a]" />
            <span className="hidden sm:inline">Görevler</span>
            {claimableQuests > 0 && (
              <span className="min-w-[16px] h-4 px-1 rounded-full bg-[#ffd24a] text-[#1b1500] text-[10px] font-bold flex items-center justify-center tabular-nums">
                {claimableQuests}
              </span>
            )}
          </button>

          <div className="flex items-center gap-2 bg-[#0c1a15]/90 border border-white/15 rounded-full pl-2.5 pr-1 py-1">
            <CurrencyValue amount={state.ap} size="sm" className="text-white text-sm" />
            <button
              type="button"
              onClick={() => onNavigate('oyun')}
              title="Oyun oynayarak para kazan"
              aria-label="Para kazan"
              className="w-6 h-6 rounded-full bg-white/15 hover:bg-[#ffd24a] hover:text-[#1b1500] flex items-center justify-center transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowRates((v) => !v)}
            title="Oranlar ve Kurallar"
            aria-label="Oranlar ve Kurallar"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white"
          >
            <Info className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main WuWa Convene Split Layout */}
      <div className="grid grid-cols-1 md:grid-cols-[128px_1fr] lg:grid-cols-[152px_1fr] gap-3 items-stretch">
        {/* Left Banner Rail */}
        <div className="grid grid-cols-3 md:grid-cols-1 gap-2.5 content-start">
          {BANNERS.map((b, i) => {
            const isOn = i === bannerIdx;
            return (
              <button
                key={b.k}
                type="button"
                onClick={() => setBannerIdx(i)}
                className={`relative h-[68px] md:h-[78px] rounded-xl overflow-hidden text-left transition-all border-2 ${
                  isOn
                    ? 'border-white shadow-[0_0_18px_rgba(255,210,74,0.35)] opacity-100 md:scale-[1.03]'
                    : 'border-white/10 opacity-65 hover:opacity-90'
                }`}
              >
                <img
                  src={b.art}
                  alt={b.n}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/20" />
                <span
                  className={`absolute top-0 left-0 text-[9px] font-bold px-2 py-0.5 rounded-br-lg tracking-wide ${
                    b.tag === 'LİMİTED'
                      ? 'bg-[#ffd24a] text-[#1b1500]'
                      : 'bg-[#1b5e57] text-emerald-100'
                  }`}
                >
                  {b.tag}
                </span>
                <div className="relative z-10 h-full flex items-end p-2">
                  <span className="font-display text-[15px] leading-[0.95] text-white drop-shadow truncate">
                    {b.n}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Cinematic Banner Stage */}
        <div className="relative rounded-2xl overflow-hidden border border-white/15 min-h-[500px] sm:min-h-[540px] flex flex-col justify-between bg-[#081310]">
          <img
            src={banner.art}
            alt={banner.n}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center sm:object-right transition-opacity duration-300"
          />

          <div
            className={`absolute inset-0 bg-gradient-to-r ${banner.accent} pointer-events-none`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/35 pointer-events-none" />

          <div className="relative z-10 p-5 sm:p-7 flex flex-col lg:flex-row lg:items-start justify-between gap-6 flex-1">
            {/* Left Typography & Rules */}
            <div className="max-w-[430px] space-y-3">
              <div className="text-[#ffd24a] text-sm font-semibold tracking-wide">
                {banner.kind}
              </div>
              <h2 className="font-display text-[44px] sm:text-[54px] leading-[0.88] text-white m-0 drop-shadow">
                {banner.n}
              </h2>

              <div className="inline-flex items-center gap-1.5 text-xs text-white/85">
                <Clock className="w-3.5 h-3.5 text-[#ffd24a]" />
                <span>Kalan: {banner.pity ? remainingText : 'Süresiz'}</span>
              </div>

              <div className="text-sm text-white/85 leading-relaxed space-y-1 pt-1">
                <p className="m-0">
                  Her <b className="text-[#ffd24a]">10</b> çekilişte en az 1{' '}
                  <b className="text-[#ffd24a]">SR</b> veya üzeri Rizespor kartı garantili.
                </p>
                {banner.pity > 0 ? (
                  <p className="m-0">
                    <b className="text-[#ffd24a]">{banner.pity}</b> çekiliş içinde bir{' '}
                    <b className="text-[#ffd24a]">UR</b> efsane kartı garantili.
                  </p>
                ) : (
                  <p className="m-0">Standart Rizespor kadro havuzundan kalıcı çekiliş.</p>
                )}
              </div>

              {banner.pity > 0 && (
                <div className="pt-2 max-w-[280px]">
                  <div className="flex justify-between text-xs text-white/80 mb-1 tabular-nums">
                    <span>UR Garantisi</span>
                    <span className="text-[#ffd24a] font-semibold">
                      {pityCount}/{banner.pity}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full bg-[#ffd24a] transition-all duration-300"
                      style={{ width: `${(pityCount / banner.pity) * 100}%` }}
                    />
                  </div>
                </div>
              )}

              {banner.up.length > 0 && (
                <div className="pt-3">
                  <div className="text-xs text-white/75 mb-2">
                    SR Öne Çıkanlar (%50 oran artışı)
                  </div>
                  <div className="flex items-center gap-2.5">
                    {banner.up.map((id) => {
                      const c = getCardById(id);
                      if (!c) return null;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onInspectCard(id)}
                          className={`group w-[68px] h-[68px] rounded-xl r${c.r} text-[#10130f] flex flex-col items-center justify-center p-1 border border-white/30 hover:scale-105 transition-transform`}
                        >
                          <b className="font-display text-[24px] leading-none tabular-nums">
                            {getOvr(c, state.merges)}
                          </b>
                          <small className="text-[10px] font-semibold truncate w-full text-center mt-0.5">
                            {c.n.split(' ')[0]}
                          </small>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Right Featured Card + WuWa Nameplate */}
            <div className="flex flex-col items-center lg:items-end justify-center gap-3 self-center lg:self-end pb-2">
              <div className="relative animate-float">
                <PlayerCard
                  card={featured}
                  merges={state.merges}
                  activeFrame={state.shop.activeFrame}
                  compact
                  onClick={() => onInspectCard(featured.id)}
                />
                {banner.pity > 0 && (
                  <span className="absolute -top-2.5 -right-2.5 bg-[#ffd24a] text-[#1b1500] font-display text-[16px] px-2.5 py-0.5 rounded-full shadow-lg">
                    UP!
                  </span>
                )}
              </div>

              <div className="bg-black/65 backdrop-blur-md border border-white/15 rounded-xl px-4 py-2.5 flex items-center gap-4">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-white font-semibold text-base leading-tight">
                      {featured.n}
                    </span>
                    <span className="text-[11px] font-bold text-[#ffd24a]">
                      {RARITY_NAMES[featured.r]}
                    </span>
                  </div>
                  <div className="text-[#ffd24a] text-xs tracking-widest mt-0.5">
                    {'★'.repeat(starCount)}
                    <span className="text-white/70 ml-2 tracking-normal">
                      {featured.p}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onInspectCard(featured.id)}
                  className="bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold px-3 py-1.5 rounded-lg whitespace-nowrap"
                >
                  Kartı İncele
                </button>
              </div>
            </div>
          </div>

          {/* Bottom Action Row */}
          <div className="relative z-10 px-5 sm:px-7 py-4 bg-black/45 backdrop-blur-sm border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-white/75">
              Oranlar: UR %{banner.w[4]} · SSR %{banner.w[3]} · SR %{banner.w[2]}
            </div>

            <div className="flex items-center gap-2.5 w-full sm:w-auto flex-wrap">
              {state.shop.legendShards >= 5 && (
                <button
                  type="button"
                  disabled={phase !== 'idle'}
                  onClick={handleLegendShardPull}
                  className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-[#ffe58a] to-[#c8921c] text-[#1b1500] font-bold px-4 py-2.5 rounded-full min-h-[46px] text-xs disabled:opacity-35 active:scale-95 transition-all whitespace-nowrap shadow-lg"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>5/5 Parça · SSR/UR Aç</span>
                </button>
              )}

              <button
                type="button"
                disabled={phase !== 'idle' || state.ap < banner.c}
                onClick={() => handlePull(1)}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2.5 bg-[#12211b]/95 hover:bg-[#1a3027] border border-white/25 text-white font-semibold px-5 py-2.5 rounded-full min-h-[46px] disabled:opacity-35 active:scale-95 transition-all whitespace-nowrap"
              >
                <CurrencyIcon size="sm" />
                <span className="tabular-nums text-sm">×{banner.c}</span>
                <span className="text-xs text-white/80 border-l border-white/20 pl-2">
                  Çekiliş ×1
                </span>
              </button>

              <button
                type="button"
                disabled={phase !== 'idle' || state.ap < banner.c * 9}
                onClick={() => handlePull(10)}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2.5 bg-[#f7f2dc] hover:bg-[#ffd24a] text-[#1b1500] font-bold px-6 py-2.5 rounded-full min-h-[46px] disabled:opacity-35 active:scale-95 transition-all whitespace-nowrap shadow-lg"
              >
                <CurrencyIcon size="sm" />
                <span className="tabular-nums text-sm">×{banner.c * 9}</span>
                <span className="text-xs border-l border-[#1b1500]/20 pl-2">
                  Çekiliş ×10
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Drop Rates Info Modal */}
      {showRates && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowRates(false);
          }}
        >
          <div className="bg-[#0c1d15] border border-white/15 rounded-2xl max-w-[460px] w-full p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-[30px] leading-none text-white m-0">
                {banner.n} · Oranlar
              </h3>
              <button
                type="button"
                onClick={() => setShowRates(false)}
                className="border border-white/15 px-3.5 py-1.5 rounded-full text-xs font-semibold"
              >
                Kapat
              </button>
            </div>
            <div className="text-sm text-[#8fb0a0] space-y-1.5 tabular-nums">
              <div>UR (5★ · Kulüp Efsaneleri): %{banner.w[4]}</div>
              <div>SSR (5★ · Yıldız &amp; Taraftar Sevgilileri): %{banner.w[3]}</div>
              <div>SR (4★ · Beğenilen İlk 11): %{banner.w[2]}</div>
              <div>R (3★ · Rotasyon): %{banner.w[1]}</div>
              <div>N (3★ · Genç &amp; Akademi): %{banner.w[0]}</div>
            </div>
            <p className="text-xs text-white/75 m-0">
              Sahip olduğun bir kart tekrar çıktığında (Dupe), <b>Kartlarım</b>{' '}
              ekranından manuel olarak birleştirip +1 OVR kazanabilirsin (en fazla Sv.
              {MAX_MERGES}). Sv.{MAX_MERGES} tamamlanmış kartların ekstra kopyaları
              doğrudan Atmaca Parasına dönüşür.
            </p>
          </div>
        </div>
      )}

      {/* Gacha Pull History Modal */}
      {showHistory && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowHistory(false);
          }}
        >
          <div className="animate-sheet bg-[#081711] border border-white/15 w-full max-w-[560px] max-h-[82vh] flex flex-col rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom,0px)]">
            <div className="px-5 pt-5 pb-4 border-b border-white/10 bg-[#0b1f17] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <History className="w-5 h-5 text-[#ffd24a]" />
                <div>
                  <h3 className="font-display text-[30px] leading-none text-white m-0">
                    Çekiliş Geçmişi
                  </h3>
                  <p className="text-xs text-[#8fb0a0] m-0 mt-0.5">
                    Son {(state.pullHistory || []).length} çekiliş kaydı tutulur
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowHistory(false)}
                aria-label="Kapat"
                className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/15 border border-white/15 flex items-center justify-center text-white/80"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1">
              {!state.pullHistory || state.pullHistory.length === 0 ? (
                <div className="rounded-xl bg-black/25 border border-white/10 p-6 text-center text-sm text-[#8fb0a0]">
                  Henüz kart çekilişi yapılmadı. Çekiliş yaptıkça tüm kayıtlar burada
                  listelenir.
                </div>
              ) : (
                <div className="divide-y divide-white/10">
                  {state.pullHistory.map((h) => {
                    const card = getCardById(h.cardId);
                    if (!card) return null;
                    return (
                      <div
                        key={h.id}
                        className="py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`px-2 py-0.5 rounded font-bold text-[10px] r${card.r} text-[#10130f] shrink-0`}
                          >
                            {RARITY_NAMES[card.r]}
                          </span>
                          <div className="min-w-0">
                            <div className="font-semibold text-white truncate">
                              {card.n}{' '}
                              <span className="text-[#8fb0a0] font-normal">
                                · {card.p}
                              </span>
                            </div>
                            <div className="text-[10px] text-[#8fb0a0] truncate">
                              {h.bannerName} ·{' '}
                              {new Date(h.ts).toLocaleTimeString('tr-TR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </div>
                          </div>
                        </div>

                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            h.outcome === 'new'
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                              : h.outcome === 'dupe'
                                ? 'bg-red-500/20 text-red-200 border border-red-400/35'
                                : 'bg-amber-500/20 text-[#ffd24a] border border-amber-400/35'
                          }`}
                        >
                          {h.outcome === 'new'
                            ? 'YENİ'
                            : h.outcome === 'dupe'
                              ? 'DUPE'
                              : `+${EXCESS_COIN_BY_RARITY[h.rarity] || 15} AP`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PHASE 1: Skippable Genshin / WuWa Wish Animation */}
      {phase === 'animating' && (
        <div
          onClick={() => {
            sfx.wishReveal(maxRarity);
            setPhase('summary');
          }}
          className="fixed inset-0 z-50 bg-[#03060c] overflow-hidden flex items-center justify-center select-none cursor-pointer"
        >
          <div
            className="absolute inset-0 opacity-60"
            style={{
              background: `radial-gradient(circle at 50% 50%, ${wishTheme.glow}, transparent 68%)`,
            }}
          />

          <div className="animate-wish-spin relative w-[340px] h-[340px] sm:w-[480px] sm:h-[480px] flex items-center justify-center">
            <div
              className={`absolute inset-0 rounded-full border ${wishTheme.ring} opacity-50`}
            />
            <div
              className={`absolute inset-8 rounded-full border border-dashed ${wishTheme.ring} opacity-75`}
            />
            <div
              className={`absolute inset-20 rounded-full border ${wishTheme.ring} opacity-40`}
            />
          </div>

          <div className="animate-wish-meteor absolute flex items-center">
            <div
              className={`w-[240px] sm:w-[340px] h-2 bg-gradient-to-l ${wishTheme.trail} rounded-full blur-[1px]`}
            />
            <div
              className="w-7 h-7 rounded-full bg-white shrink-0"
              style={{
                boxShadow: `0 0 36px 14px ${wishTheme.glow}`,
              }}
            />
          </div>

          <div
            className="animate-wish-burst absolute w-[220px] h-[220px] rounded-full border-4 border-white/80"
            style={{ boxShadow: `0 0 80px 24px ${wishTheme.glow}` }}
          />

          <div className="animate-wish-flash absolute inset-0 bg-white pointer-events-none" />

          <div className="absolute top-[calc(env(safe-area-inset-top,0px)+18px)] left-5 text-xs text-white/75 tracking-wider uppercase">
            {wishTheme.label}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              sfx.wishReveal(maxRarity);
              setPhase('summary');
            }}
            className="absolute top-[calc(env(safe-area-inset-top,0px)+14px)] right-5 z-20 inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/25 backdrop-blur-md border border-white/25 text-white text-sm font-semibold px-4 py-2 rounded-full min-h-[44px]"
          >
            <span>Atla</span>
            <FastForward className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* PHASE 2: Wuthering Waves 5x2 Draw Summary Screen */}
      {phase === 'summary' && (
        <div className="fixed inset-0 z-50 bg-[#0b0f14] overflow-y-auto flex flex-col justify-between">
          <div
            className="fixed inset-0 pointer-events-none opacity-45"
            style={{
              background:
                'radial-gradient(ellipse at 25% 35%, rgba(255,210,74,0.16), transparent 55%), radial-gradient(ellipse at 80% 75%, rgba(56,189,248,0.12), transparent 50%), linear-gradient(135deg, #0b0f14 0%, #161922 50%, #0b0f14 100%)',
            }}
          />

          <div className="fixed inset-y-0 left-5 w-px bg-white/10 pointer-events-none hidden lg:block" />
          <div className="fixed inset-y-0 right-5 w-px bg-white/10 pointer-events-none hidden lg:block" />

          <div className="relative z-10 w-full max-w-[1220px] mx-auto px-5 sm:px-10 pt-5 pb-3 flex items-start justify-between gap-4">
            <div>
              <div className="text-xs text-[#ffd24a] font-semibold tracking-wide">
                {banner.n}
              </div>
              <h2 className="font-display text-[36px] sm:text-[42px] leading-none text-white m-0 mt-0.5">
                Çekiliş Sonucu
              </h2>
            </div>

            {(dupeCountInPull > 0 || convertedCoinsInPull > 0) && (
              <div className="text-right">
                <div className="text-[11px] text-white/75 mb-1.5">Ekstra Ödüller</div>
                <div className="flex items-center justify-end gap-2">
                  {dupeCountInPull > 0 && (
                    <div className="w-[54px] h-[54px] rounded-lg bg-white/10 border border-red-400/50 flex flex-col items-center justify-center">
                      <span className="text-[10px] text-red-200 font-semibold">
                        DUPE
                      </span>
                      <b className="text-sm text-white tabular-nums">
                        +{dupeCountInPull}
                      </b>
                    </div>
                  )}
                  {convertedCoinsInPull > 0 && (
                    <div className="w-[54px] h-[54px] rounded-lg bg-white/10 border border-[#ffd24a]/50 flex flex-col items-center justify-center gap-0.5">
                      <CurrencyIcon size="sm" />
                      <b className="text-xs text-[#ffd24a] tabular-nums">
                        {convertedCoinsInPull}
                      </b>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="relative z-10 w-full max-w-[1160px] mx-auto px-5 sm:px-10 py-3 my-auto">
            <div
              className={
                pullResults.length === 1
                  ? 'flex justify-center'
                  : 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-3.5'
              }
            >
              {pullResults.map((item, idx) => {
                const { card, outcome, bonusCoin } = item;
                const stars = card.r >= 3 ? 5 : card.r === 2 ? 4 : 3;
                const auraShadow =
                  card.r >= 3
                    ? 'shadow-[0_0_24px_rgba(255,210,74,0.45)] border-[#ffd24a]/80'
                    : card.r === 2
                      ? 'shadow-[0_0_22px_rgba(168,85,247,0.45)] border-purple-400/75'
                      : 'border-white/20';

                const bottomGlow =
                  card.r >= 3
                    ? 'from-[#ffd24a]/45 via-transparent to-[#ffd24a]/25'
                    : card.r === 2
                      ? 'from-purple-500/45 via-transparent to-purple-500/25'
                      : 'from-sky-400/20 via-transparent to-transparent';

                return (
                  <button
                    key={`${card.id}-${idx}`}
                    type="button"
                    onClick={() => {
                      setPhase('idle');
                      onInspectCard(card.id);
                    }}
                    style={{ animationDelay: `${idx * 65}ms` }}
                    className={`tc-new group relative overflow-hidden rounded-lg border text-left transition-transform hover:scale-[1.03] ${
                      pullResults.length === 1 ? 'w-[220px]' : 'w-full'
                    } aspect-[3/4.2] bg-[#1e2530] ${auraShadow}`}
                  >
                    {card.img ? (
                      <img
                        src={card.img}
                        alt={card.n}
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div
                        className={`absolute inset-0 r${card.r} opacity-85 flex items-center justify-center`}
                      >
                        <span className="font-display text-[68px] text-black/25 tabular-nums select-none">
                          {getOvr(card, state.merges)}
                        </span>
                      </div>
                    )}

                    <div
                      className={`absolute inset-0 bg-gradient-to-t ${bottomGlow} pointer-events-none`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent pointer-events-none" />

                    <div className="relative z-10 p-2.5 flex items-start justify-between gap-1">
                      <span className="font-display text-[28px] leading-none text-white drop-shadow tabular-nums">
                        {getOvr(card, state.merges)}
                      </span>
                      {outcome === 'new' && (
                        <span className="bg-emerald-400 text-[#052014] text-[10px] font-bold px-2 py-0.5 rounded">
                          YENİ
                        </span>
                      )}
                    </div>

                    {outcome === 'dupe' && (
                      <div className="relative z-10 mx-2.5 mt-auto mb-1 flex items-center justify-between bg-black/65 backdrop-blur-xs border border-red-400/50 rounded px-2 py-1">
                        <span className="text-[10px] text-red-200 font-semibold">
                          Dupe
                        </span>
                        <span className="text-[10px] text-[#ffd24a] font-bold">
                          +1 Kopya
                        </span>
                      </div>
                    )}

                    {outcome === 'converted' && (
                      <div className="relative z-10 mx-2.5 mt-auto mb-1 flex items-center justify-between bg-black/65 backdrop-blur-xs border border-[#ffd24a]/40 rounded px-2 py-1">
                        <span className="text-[10px] text-white/80 font-semibold">
                          Dönüştü
                        </span>
                        <CurrencyValue
                          amount={bonusCoin}
                          prefix="+"
                          size="xs"
                          className="text-[#ffd24a] text-[11px]"
                        />
                      </div>
                    )}

                    <div className="absolute inset-x-0 bottom-0 z-10 p-2.5 flex items-end justify-between gap-1.5">
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold text-white/75 leading-none mb-0.5">
                          {card.p} · {RARITY_NAMES[card.r]}
                        </div>
                        <div className="text-xs font-semibold text-white truncate">
                          {card.n}
                        </div>
                      </div>
                      <div className="text-[#ffd24a] text-[10px] tracking-tighter shrink-0 leading-none pb-0.5">
                        {'★'.repeat(stars)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relative z-10 w-full max-w-[1160px] mx-auto px-5 sm:px-10 py-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10">
            <div className="text-xs text-white/70">
              {dupeCountInPull > 0
                ? `${dupeCountInPull} dupe kart kazandın — Kartlarım bölümünden +1 OVR için birleştirebilirsin.`
                : 'Bir karta dokunarak detaylarını inceleyebilirsin.'}
            </div>

            <div className="flex items-center gap-2.5 ml-auto">
              {dupeCountInPull > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setPhase('idle');
                    onNavigate('kartlar');
                  }}
                  className="border border-[#ffd24a]/60 text-[#ffd24a] hover:bg-[#ffd24a]/10 font-semibold px-5 py-2.5 rounded-full min-h-[44px] text-sm"
                >
                  Kartlarım&apos;a Git
                </button>
              )}
              <button
                type="button"
                onClick={() => setPhase('idle')}
                className="bg-[#f7f2dc] hover:bg-[#ffd24a] text-[#1b1500] font-bold px-7 py-2.5 rounded-full min-h-[44px] text-sm"
              >
                Tamam
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
