import { Check, Layers, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { PlayerCard } from '../components/PlayerCard';
import { CARDS, RARITY_NAMES } from '../data/cards';
import { getDayNumber } from '../engine/league';
import { sfx } from '../engine/sound';
import { getMergeLevel, getOvr, MAX_MERGES } from '../engine/state';
import type { GameState } from '../types';

interface CardsScreenProps {
  state: GameState;
  onMergeDupe: (cardId: number) => void;
  onInspectCard: (cardId: number) => void;
}

type CardsFilter = 'owned' | 'mergeable' | 'maxed' | 'locked';

export function CardsScreen({
  state,
  onMergeDupe,
  onInspectCard,
}: CardsScreenProps) {
  const [filter, setFilter] = useState<CardsFilter>('owned');
  const [justMergedId, setJustMergedId] = useState<number | null>(null);

  const currentDay = getDayNumber(state.off);
  const ownedCards = CARDS.filter((c) => (state.cards[c.id] || 0) > 0);
  const lockedCards = CARDS.filter((c) => !(state.cards[c.id] || 0));

  const mergeableCards = ownedCards.filter(
    (c) => (state.dupes[c.id] || 0) > 0 && getMergeLevel(state.merges, c.id) < MAX_MERGES,
  );
  const maxedCards = ownedCards.filter(
    (c) => getMergeLevel(state.merges, c.id) >= MAX_MERGES,
  );

  const totalPendingDupes = ownedCards.reduce(
    (sum, c) =>
      sum +
      (getMergeLevel(state.merges, c.id) < MAX_MERGES ? state.dupes[c.id] || 0 : 0),
    0,
  );

  const visibleList = (
    filter === 'owned'
      ? ownedCards
      : filter === 'mergeable'
        ? mergeableCards
        : filter === 'maxed'
          ? maxedCards
          : lockedCards
  ).sort((a, b) => {
    const aReady =
      (state.dupes[a.id] || 0) > 0 && getMergeLevel(state.merges, a.id) < MAX_MERGES
        ? 1
        : 0;
    const bReady =
      (state.dupes[b.id] || 0) > 0 && getMergeLevel(state.merges, b.id) < MAX_MERGES
        ? 1
        : 0;
    if (aReady !== bReady) return bReady - aReady;
    return getOvr(b, state.merges) - getOvr(a, state.merges);
  });

  const handleMerge = (cardId: number) => {
    onMergeDupe(cardId);
    setJustMergedId(cardId);
    window.setTimeout(() => {
      setJustMergedId((prev) => (prev === cardId ? null : prev));
    }, 600);
  };

  return (
    <div className="w-full max-w-[1120px] mx-auto px-5 py-7 sm:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <div>
          <h2 className="font-display text-[44px] leading-none text-white m-0">
            Kartlarım
          </h2>
          <p className="text-sm text-[#8fb0a0] mt-1.5">
            {ownedCards.length}/{CARDS.length} Rizespor oyuncusu kulüpte · Sv.1–{MAX_MERGES}{' '}
            <b className="text-[#ffd24a]">+1 OVR</b>, Sv.3 ve Sv.6’da özel iç çerçeve &amp;
            pasif kazandırır.
          </p>
        </div>

        {totalPendingDupes > 0 && (
          <div className="inline-flex items-center gap-2 bg-red-600/20 border border-red-400/50 text-red-200 px-4 py-2 rounded-full text-xs font-semibold">
            <Layers className="w-4 h-4 text-red-400" />
            <span>{totalPendingDupes} dupe birleştirmeye hazır</span>
          </div>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 p-1 game-panel rounded-xl overflow-x-auto max-w-full mb-6 w-fit">
        <button
          type="button"
          onClick={() => {
            sfx.click();
            setFilter('owned');
          }}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            filter === 'owned'
              ? 'bg-[#ffd24a] text-[#1b1500]'
              : 'text-[#8fb0a0] hover:text-white'
          }`}
        >
          Sahip Olunan ({ownedCards.length})
        </button>
        <button
          type="button"
          onClick={() => {
            sfx.click();
            setFilter('mergeable');
          }}
          className={`relative px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            filter === 'mergeable'
              ? 'bg-[#ffd24a] text-[#1b1500]'
              : 'text-[#8fb0a0] hover:text-white'
          }`}
        >
          Dupe Hazır ({mergeableCards.length})
        </button>
        <button
          type="button"
          onClick={() => {
            sfx.click();
            setFilter('maxed');
          }}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            filter === 'maxed'
              ? 'bg-[#ffd24a] text-[#1b1500]'
              : 'text-[#8fb0a0] hover:text-white'
          }`}
        >
          Maksimum ({maxedCards.length})
        </button>
        <button
          type="button"
          onClick={() => {
            sfx.click();
            setFilter('locked');
          }}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            filter === 'locked'
              ? 'bg-[#ffd24a] text-[#1b1500]'
              : 'text-[#8fb0a0] hover:text-white'
          }`}
        >
          Kilitli ({lockedCards.length})
        </button>
      </div>

      {/* Card Grid */}
      {visibleList.length === 0 ? (
        <div className="game-panel rounded-2xl p-8 text-center text-sm text-[#8fb0a0]">
          Bu kategoride gösterilecek kart yok.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleList.map((card) => {
            const isOwned = (state.cards[card.id] || 0) > 0;
            const mergeLvl = getMergeLevel(state.merges, card.id);
            const dupeCount = state.dupes[card.id] || 0;
            const canMerge = isOwned && dupeCount > 0 && mergeLvl < MAX_MERGES;
            const isMaxed = mergeLvl >= MAX_MERGES;
            const ovr = getOvr(card, state.merges);
            const flash = justMergedId === card.id;

            return (
              <div
                key={card.id}
                className={`relative game-panel rounded-2xl p-3.5 flex items-center gap-4 transition-all ${
                  !isOwned
                    ? 'opacity-50'
                    : flash
                      ? 'border-[#ffd24a] shadow-[0_0_26px_rgba(255,210,74,0.4)] scale-[1.02]'
                      : canMerge
                        ? 'border-red-400/50'
                        : ''
                }`}
              >
                {canMerge && (
                  <span
                    title={`${dupeCount} dupe birleştirilebilir`}
                    className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-600 text-white text-[11px] font-extrabold flex items-center justify-center border-2 border-[#06130e] shadow-md tabular-nums z-10"
                  >
                    {dupeCount}
                  </span>
                )}

                <PlayerCard
                  card={card}
                  merges={state.merges}
                  dupesCount={isOwned ? dupeCount : 0}
                  currentDay={currentDay}
                  statusMap={isOwned ? state.status : undefined}
                  activeFrame={state.shop.activeFrame}
                  isCaptain={state.captainId === card.id}
                  compact
                  onClick={isOwned ? () => onInspectCard(card.id) : undefined}
                />

                <div className="min-w-0 flex-1 flex flex-col justify-between self-stretch py-1">
                  <div>
                    <div className="text-xs text-[#8fb0a0]">
                      {RARITY_NAMES[card.r]} · {card.p}
                    </div>
                    <h3 className="font-display text-[26px] leading-none text-white m-0 mt-0.5 truncate">
                      {card.n}
                    </h3>
                    <div className="text-sm font-semibold text-white mt-1.5 tabular-nums">
                      Genel Güç: <span className="text-[#ffd24a]">{ovr}</span>
                      {mergeLvl > 0 && (
                        <span className="text-emerald-400 text-xs ml-1.5">
                          (Sv.{mergeLvl})
                        </span>
                      )}
                    </div>
                  </div>

                  {isOwned ? (
                    <div className="mt-3 space-y-2.5">
                      <div>
                        <div className="flex items-center justify-between text-[11px] text-[#8fb0a0] mb-1 tabular-nums">
                          <span>Kopya Seviyesi</span>
                          <span>
                            Sv.{mergeLvl}/{MAX_MERGES}
                          </span>
                        </div>
                        <div className="flex gap-1">
                          {Array.from({ length: MAX_MERGES }).map((_, i) => {
                            const lvl = i + 1;
                            const isMile = lvl === 3 || lvl === 6;
                            return (
                              <span
                                key={i}
                                className={`h-1.5 flex-1 rounded-full transition-colors ${
                                  i < mergeLvl
                                    ? lvl >= 6
                                      ? 'bg-[#ffd24a]'
                                      : lvl >= 3
                                        ? 'bg-slate-200'
                                        : 'bg-emerald-400'
                                    : isMile
                                      ? 'bg-white/25'
                                      : 'bg-white/10'
                                }`}
                              />
                            );
                          })}
                        </div>
                      </div>

                      {canMerge ? (
                        <button
                          type="button"
                          onClick={() => handleMerge(card.id)}
                          className="w-full game-btn-gold font-bold text-xs px-3 py-2.5 rounded-xl flex items-center justify-center gap-1.5 min-h-[40px] active:scale-95 transition-transform"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>
                            Birleştir (+1 OVR) · {dupeCount} dupe
                          </span>
                        </button>
                      ) : isMaxed ? (
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#ffd24a]">
                          <Check className="w-4 h-4" />
                          <span>Sv.6 Altın Lider Tamamlandı</span>
                        </div>
                      ) : (
                        <div className="text-xs text-[#8fb0a0]">
                          Birleştirmek için kopya çıkar.
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mt-3 text-xs text-[#8fb0a0]">
                      Gacha veya Transfer Masası’ndan açılır.
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
