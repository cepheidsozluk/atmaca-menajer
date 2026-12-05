import {
  Bookmark,
  ChevronDown,
  Crown,
  Flame,
  GripVertical,
  Lock,
  Shield,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ShopTabKey } from '../components/ShopModal';
import { CARDS, getCardById } from '../data/cards';
import { FORMATIONS, getSlots } from '../data/formations';
import { getDayNumber } from '../engine/league';
import { applyQuestEvent } from '../engine/quests';
import { sfx } from '../engine/sound';
import {
  autoFillLineup,
  computeTeamChemistry,
  getAvailability,
  getCampOvrBonus,
  getEffectiveOvr,
  getMergeLevel,
  getOvr,
  getPlayerStatus,
  getTeamOvr,
  MAX_MERGES,
  resolveNextCaptain,
} from '../engine/state';
import type { CompetitionCategory, GameState } from '../types';

interface SquadScreenProps {
  state: GameState;
  onUpdateState: (updater: (prev: GameState) => GameState) => void;
  onInspectSlot: (cardId: number, slotIndex: number, category: CompetitionCategory) => void;
  onInspectBench: (cardId: number, category: CompetitionCategory) => void;
  onPickSlot: (slotIndex: number, category: CompetitionCategory) => void;
  onOpenShop: (tab: ShopTabKey) => void;
}

export function SquadScreen({
  state,
  onUpdateState,
  onInspectSlot,
  onInspectBench,
  onPickSlot,
  onOpenShop,
}: SquadScreenProps) {
  const [category, setCategory] = useState<CompetitionCategory>('lig');
  const [showFmPicker, setShowFmPicker] = useState(false);
  const [captainMode, setCaptainMode] = useState(false);

  const [dragState, setDragState] = useState<{
    index: number;
    dx: number;
    dy: number;
    active: boolean;
  } | null>(null);

  const [benchDrag, setBenchDrag] = useState<{
    cardId: number;
    clientX: number;
    clientY: number;
    hoveredSlot: number | null;
  } | null>(null);

  const pitchRef = useRef<HTMLDivElement>(null);
  const dragOriginRef = useRef<{
    index: number;
    x0: number;
    y0: number;
    moved: boolean;
  } | null>(null);

  const benchOriginRef = useRef<{
    cardId: number;
    x0: number;
    y0: number;
    moved: boolean;
  } | null>(null);

  const currentDay = getDayNumber(state.off);
  const activeFm = category === 'kupa' ? state.kupaFm : state.fm;
  const activeLu = category === 'kupa' ? state.kupaLu : state.lu;
  const activeCaptainId = category === 'kupa' ? state.kupaCaptainId : state.captainId;

  const slots = getSlots(activeFm);
  const teamRating = getTeamOvr(activeLu, activeFm, state.merges, {
    category,
    currentDay,
    status: state.status,
    captainId: activeCaptainId,
    shop: state.shop,
  });
  const chem = computeTeamChemistry(
    activeLu,
    activeFm,
    state.merges,
    activeCaptainId,
    category,
    currentDay,
    state.status,
  );
  const campBonus = getCampOvrBonus(state.shop, currentDay);

  const bench = CARDS.filter(
    (c) => (state.cards[c.id] || 0) > 0 && !activeLu.includes(c.id),
  ).sort((a, b) => getOvr(b, state.merges) - getOvr(a, state.merges));

  const unavailableStarters = activeLu
    .map((id, idx) => ({ id, idx }))
    .filter(
      (item): item is { id: number; idx: number } =>
        item.id !== null &&
        getAvailability(item.id, category, currentDay, state.status).blocked,
    );

  const findNearestPitchSlot = (clientX: number, clientY: number): number | null => {
    const rect = pitchRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const margin = 28;
    if (
      clientX < rect.left - margin ||
      clientX > rect.right + margin ||
      clientY < rect.top - margin ||
      clientY > rect.bottom + margin
    ) {
      return null;
    }

    const px = ((clientX - rect.left) / rect.width) * 100;
    const py = ((clientY - rect.top) / rect.height) * 100;
    let bestIdx = -1;
    let bestDist = 1e9;
    slots.forEach((s, j) => {
      const d = Math.hypot(
        ((s.x - px) * rect.width) / 100,
        ((s.y - py) * rect.height) / 100,
      );
      if (d < bestDist) {
        bestDist = d;
        bestIdx = j;
      }
    });
    return bestIdx >= 0 && bestDist < 72 ? bestIdx : null;
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const orig = benchOriginRef.current;
      if (!orig) return;
      const dist = Math.hypot(e.clientX - orig.x0, e.clientY - orig.y0);
      if (!orig.moved && dist > 8) {
        orig.moved = true;
      }
      if (orig.moved) {
        const hoveredSlot = findNearestPitchSlot(e.clientX, e.clientY);
        setBenchDrag({
          cardId: orig.cardId,
          clientX: e.clientX,
          clientY: e.clientY,
          hoveredSlot,
        });
      }
    };

    const onUp = (e: PointerEvent) => {
      const orig = benchOriginRef.current;
      if (!orig) return;
      benchOriginRef.current = null;
      setBenchDrag(null);

      if (!orig.moved) {
        sfx.click();
        onInspectBench(orig.cardId, category);
        return;
      }

      const targetSlot = findNearestPitchSlot(e.clientX, e.clientY);
      if (targetSlot !== null) {
        sfx.click();
        onUpdateState((prev) => {
          const prevLu = category === 'kupa' ? prev.kupaLu : prev.lu;
          const prevCap = category === 'kupa' ? prev.kupaCaptainId : prev.captainId;
          const replacedId = prevLu[targetSlot];
          const nextLu = [...prevLu];
          const prevIdx = nextLu.indexOf(orig.cardId);
          if (prevIdx >= 0) nextLu[prevIdx] = null;
          nextLu[targetSlot] = orig.cardId;

          const nextCap = resolveNextCaptain(
            nextLu,
            prevCap,
            replacedId,
            orig.cardId,
            prev.merges,
          );

          const updated =
            category === 'kupa'
              ? { ...prev, kupaLu: nextLu, kupaCaptainId: nextCap }
              : { ...prev, lu: nextLu, captainId: nextCap };

          return applyQuestEvent(updated, [{ id: 'd_squad', amount: 1 }]);
        });
      }
    };

    const onCancel = () => {
      benchOriginRef.current = null;
      setBenchDrag(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
  });

  const handleAutoFill = () => {
    sfx.click();
    const ownedIds = CARDS.filter((c) => (state.cards[c.id] || 0) > 0).map(
      (c) => c.id,
    );
    const nextLu = autoFillLineup(
      ownedIds,
      activeFm,
      state.merges,
      category,
      currentDay,
      state.status,
    );
    onUpdateState((prev) => {
      const prevCap = category === 'kupa' ? prev.kupaCaptainId : prev.captainId;
      const nextCap = resolveNextCaptain(nextLu, prevCap, null, null, prev.merges);
      const updated =
        category === 'kupa'
          ? { ...prev, kupaLu: nextLu, kupaCaptainId: nextCap }
          : { ...prev, lu: nextLu, captainId: nextCap };
      return applyQuestEvent(updated, [{ id: 'd_squad', amount: 1 }]);
    });
  };

  const handleFormationChange = (nextFm: string) => {
    sfx.click();
    const currentPool = activeLu.filter((id): id is number => id !== null);
    const nextLu = autoFillLineup(
      currentPool,
      nextFm,
      state.merges,
      category,
      currentDay,
      state.status,
    );
    onUpdateState((prev) => {
      const prevCap = category === 'kupa' ? prev.kupaCaptainId : prev.captainId;
      const nextCap = resolveNextCaptain(nextLu, prevCap, null, null, prev.merges);
      const updated =
        category === 'kupa'
          ? { ...prev, kupaFm: nextFm, kupaLu: nextLu, kupaCaptainId: nextCap }
          : { ...prev, fm: nextFm, lu: nextLu, captainId: nextCap };
      return applyQuestEvent(updated, [{ id: 'd_squad', amount: 1 }]);
    });
    setShowFmPicker(false);
  };

  const handleTap = (slotIndex: number) => {
    sfx.click();
    const cardId = activeLu[slotIndex];
    if (captainMode) {
      if (cardId !== null) {
        onUpdateState((prev) =>
          category === 'kupa'
            ? { ...prev, kupaCaptainId: prev.kupaCaptainId === cardId ? null : cardId }
            : { ...prev, captainId: prev.captainId === cardId ? null : cardId },
        );
        setCaptainMode(false);
      }
      return;
    }

    if (cardId !== null) {
      onInspectSlot(cardId, slotIndex, category);
    } else {
      onPickSlot(slotIndex, category);
    }
  };

  const draggedBenchCard = benchDrag ? getCardById(benchDrag.cardId) : null;

  return (
    <div className="w-full max-w-[1100px] mx-auto px-4 sm:px-8 py-6">
      {/* Top Tactical Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#006b3f] to-[#004c34] border border-[#ffd24a]/50 flex items-center justify-center shadow-lg">
            <span className="font-display text-[28px] leading-none text-[#ffd24a] tabular-nums">
              {teamRating}
            </span>
          </div>
          <div>
            <h2 className="font-display text-[38px] leading-none text-white m-0">
              {category === 'lig' ? 'Lig Taktik Tahtası' : 'Kupa Taktik Tahtası'}
            </h2>
            <p className="text-xs text-[#8fb0a0] mt-0.5">
              Lig ve Kupa kadroları birbirinden bağımsızdır · Sürükle-bırak ile yerleştir
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1 p-1 game-panel rounded-full">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setCategory('lig');
              setCaptainMode(false);
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
              category === 'lig'
                ? 'bg-[#ffd24a] text-[#1b1500]'
                : 'text-[#8fb0a0] hover:text-white'
            }`}
          >
            Lig Kadrosu
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setCategory('kupa');
              setCaptainMode(false);
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
              category === 'kupa'
                ? 'bg-[#ffd24a] text-[#1b1500]'
                : 'text-[#8fb0a0] hover:text-white'
            }`}
          >
            Kupa Kadrosu
          </button>
        </div>
      </div>

      {/* Tactical Chemistry, Captain (with 1-tap toggle) & Daily Camp Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-5">
        <div className="game-panel rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold text-[#8fb0a0] uppercase tracking-wider">
              Takım Kimyası
            </div>
            <div className="text-xs text-white/85 mt-0.5 tabular-nums">
              {chem.posMatches}/11 Mevki · {chem.linesComplete}/3 Hat ·{' '}
              <b className="text-emerald-300">+{chem.bonusOvr} OVR</b>
            </div>
          </div>
          <div className="font-display text-[32px] leading-none text-emerald-300 tabular-nums">
            {chem.score}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            sfx.click();
            setCaptainMode((v) => !v);
          }}
          className={`rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-left border transition-colors ${
            captainMode
              ? 'bg-[#ffd24a]/15 border-[#ffd24a] shadow-[0_0_20px_rgba(255,210,74,0.2)]'
              : 'game-panel hover:border-[#ffd24a]/45'
          }`}
        >
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-[#8fb0a0] uppercase tracking-wider flex items-center gap-1">
              <Crown className="w-3.5 h-3.5 text-[#ffd24a]" />
              <span>{category === 'kupa' ? 'Kupa Kaptanı' : 'Lig Kaptanı'}</span>
            </div>
            <div className="text-xs text-white mt-0.5 truncate">
              {captainMode
                ? 'Sahadan yeni kaptana dokun...'
                : chem.captainActive && activeCaptainId !== null
                  ? `${getCardById(activeCaptainId)?.n ?? 'Seçili'} (+${chem.captainBonusOvr} OVR)`
                  : 'Kaptan seçmek için dokun'}
            </div>
          </div>
          <span
            className={`text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0 ${
              captainMode
                ? 'bg-[#ffd24a] text-[#1b1500]'
                : 'bg-white/10 text-[#ffd24a]'
            }`}
          >
            {captainMode ? 'İptal' : 'Kaptan Seç'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            sfx.click();
            onOpenShop('camp');
          }}
          className="game-panel rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-left hover:border-[#ffd24a]/45 transition-colors"
        >
          <div>
            <div className="text-[11px] font-semibold text-[#8fb0a0] uppercase tracking-wider flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-[#ffd24a]" />
              <span>Günlük Kamp</span>
            </div>
            <div className="text-xs text-white mt-0.5">
              {campBonus > 0
                ? `Bugün +${campBonus} Geçici OVR aktif`
                : 'Bugünkü maçlara geçici kamp takviyesi al'}
            </div>
          </div>
          <span className="text-xs font-bold text-[#ffd24a] shrink-0">
            {campBonus > 0 ? `+${campBonus}` : 'Aç'}
          </span>
        </button>
      </div>

      {unavailableStarters.length > 0 && (
        <div className="mb-4 rounded-xl bg-red-950/50 border border-red-400/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="text-red-200">
            <b>{unavailableStarters.length} oyuncu</b>{' '}
            {category === 'lig' ? 'Lig' : 'Kupa'} müsabakasında sakat veya cezalı.
          </div>
          <button
            type="button"
            onClick={handleAutoFill}
            className="bg-red-600 hover:bg-red-500 text-white text-xs font-semibold px-4 py-2 rounded-full whitespace-nowrap"
          >
            Sağlamları otomatik diz
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] gap-7 items-start">
        {/* Left: Formation Trigger + Football Pitch */}
        <div>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setShowFmPicker(true);
            }}
            className="w-full max-w-[520px] mx-auto game-panel rounded-xl px-4 py-3 mb-4 flex items-center justify-between gap-3 hover:border-[#ffd24a]/50 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <Shield className="w-4 h-4 text-[#ffd24a]" />
              <span className="text-xs text-[#8fb0a0]">
                {category === 'lig' ? 'Lig Dizilişi:' : 'Kupa Dizilişi:'}
              </span>
              <b className="text-sm text-white">{activeFm}</b>
            </div>
            <ChevronDown className="w-4 h-4 text-[#8fb0a0]" />
          </button>

          <div
            ref={pitchRef}
            className={`relative aspect-[3/4] max-w-[520px] mx-auto rounded-2xl pitch-surface border-2 overflow-hidden select-none shadow-[0_20px_50px_rgba(0,0,0,0.65)] transition-colors ${
              captainMode
                ? 'border-[#ffd24a]'
                : benchDrag
                  ? 'border-[#ffd24a]/85'
                  : 'border-white/40'
            }`}
          >
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 45%, rgba(125,240,192,0.12), transparent 70%), radial-gradient(circle at 50% 50%, transparent 55%, rgba(0,0,0,0.42) 100%)',
              }}
            />

            {/* Pitch Markings */}
            <div className="absolute inset-3 border border-white/30 rounded-lg pointer-events-none">
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[54%] h-[15%] border-x border-b border-white/30" />
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[26%] h-[6%] border-x border-b border-white/30" />
              <div className="absolute top-[11%] left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-white/40" />
              <div className="absolute left-0 right-0 top-1/2 border-t border-white/35" />
              <div className="absolute left-1/2 top-1/2 w-[92px] h-[92px] -ml-[46px] -mt-[46px] border border-white/35 rounded-full" />
              <div className="absolute left-1/2 top-1/2 w-2 h-2 -ml-1 -mt-1 rounded-full bg-white/45" />
              <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[54%] h-[15%] border-x border-t border-white/30" />
              <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[26%] h-[6%] border-x border-t border-white/30" />
              <div className="absolute bottom-[11%] left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-white/40" />
            </div>

            {slots.map((slot, i) => {
              const cardId = activeLu[i];
              const card = getCardById(cardId);
              const avail = card
                ? getAvailability(card.id, category, currentDay, state.status)
                : null;
              const pStatus = card ? getPlayerStatus(state.status, card.id) : null;
              const yellowCount = pStatus
                ? category === 'lig'
                  ? pStatus.ligY
                  : pStatus.kupaY
                : 0;
              const isDragging = dragState?.index === i && dragState.active;
              const isDropTarget = benchDrag?.hoveredSlot === i;
              const eff = getEffectiveOvr(card, slot.pos, state.merges, {
                category,
                currentDay,
                status: state.status,
              });

              return (
                <button
                  key={`${slot.pos}-${i}`}
                  type="button"
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    dragOriginRef.current = {
                      index: i,
                      x0: e.clientX,
                      y0: e.clientY,
                      moved: false,
                    };
                  }}
                  onPointerMove={(e) => {
                    const orig = dragOriginRef.current;
                    if (!orig || orig.index !== i) return;
                    const dx = e.clientX - orig.x0;
                    const dy = e.clientY - orig.y0;
                    if (!orig.moved && Math.hypot(dx, dy) > 8) {
                      orig.moved = true;
                    }
                    if (orig.moved) {
                      setDragState({ index: i, dx, dy, active: true });
                    }
                  }}
                  onPointerCancel={() => {
                    dragOriginRef.current = null;
                    setDragState(null);
                  }}
                  onPointerUp={(e) => {
                    const orig = dragOriginRef.current;
                    dragOriginRef.current = null;
                    setDragState(null);
                    if (!orig || orig.index !== i) return;
                    if (!orig.moved) {
                      handleTap(i);
                      return;
                    }
                    const rect = pitchRef.current?.getBoundingClientRect();
                    if (!rect) return;
                    const px = ((e.clientX - rect.left) / rect.width) * 100;
                    const py = ((e.clientY - rect.top) / rect.height) * 100;
                    let bestIdx = -1;
                    let bestDist = 1e9;
                    slots.forEach((s, j) => {
                      const d = Math.hypot(
                        ((s.x - px) * rect.width) / 100,
                        ((s.y - py) * rect.height) / 100,
                      );
                      if (d < bestDist) {
                        bestDist = d;
                        bestIdx = j;
                      }
                    });
                    if (bestIdx >= 0 && bestIdx !== i && bestDist < 58) {
                      sfx.click();
                      onUpdateState((prev) => {
                        const prevLu = category === 'kupa' ? prev.kupaLu : prev.lu;
                        const nextLu = [...prevLu];
                        [nextLu[i], nextLu[bestIdx]] = [nextLu[bestIdx], nextLu[i]];
                        const updated =
                          category === 'kupa'
                            ? { ...prev, kupaLu: nextLu }
                            : { ...prev, lu: nextLu };
                        return applyQuestEvent(updated, [{ id: 'd_squad', amount: 1 }]);
                      });
                    }
                  }}
                  style={{
                    left: `${slot.x}%`,
                    top: `${slot.y}%`,
                    transform: isDragging
                      ? `translate(calc(-50% + ${dragState.dx}px), calc(-50% + ${dragState.dy}px)) scale(1.16)`
                      : isDropTarget
                        ? 'translate(-50%, -50%) scale(1.18)'
                        : 'translate(-50%, -50%)',
                    zIndex: isDragging ? 20 : isDropTarget ? 15 : 1,
                  }}
                  className="absolute w-[62px] text-center text-[10px] font-semibold touch-none cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-[#ffd24a] rounded-xl transition-transform duration-100"
                >
                  <div className="relative mx-auto w-[44px] h-[48px]">
                    <span
                      className={`flex flex-col items-center justify-center w-full h-full rounded-[10px_10px_18px_10px] shadow-[0_6px_12px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.45)] tabular-nums ${
                        isDropTarget
                          ? 'ring-4 ring-[#ffd24a] bg-[#ffd24a] text-[#1b1500]'
                          : card
                            ? avail?.blocked
                              ? 'bg-red-950/95 border-2 border-red-400 text-red-200'
                              : `r${card.r} text-[#10130f] ${
                                  captainMode ? 'ring-2 ring-[#ffd24a]/80 animate-pulse' : ''
                                }`
                            : 'bg-black/45 border-2 border-dashed border-white/55 text-white'
                      }`}
                    >
                      <span className="font-display text-[21px] leading-[0.85]">
                        {card ? eff : '+'}
                      </span>
                      <span className="text-[8px] font-extrabold opacity-80 leading-none mt-0.5">
                        {slot.pos}
                      </span>
                    </span>

                    {!avail?.blocked && card && activeCaptainId === card.id && (
                      <span
                        title="Takım Kaptanı"
                        className="absolute -top-1 -left-1 w-4 h-4 rounded-full bg-[#ffd24a] text-[#1b1500] flex items-center justify-center border border-[#06130e] shadow"
                      >
                        <Crown className="w-2.5 h-2.5" />
                      </span>
                    )}
                    {avail?.blocked && (
                      <span
                        title={avail.reason ?? undefined}
                        className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center border border-[#06130e]"
                      >
                        {avail.injured ? '+' : '!'}
                      </span>
                    )}
                    {!avail?.blocked && yellowCount > 0 && (
                      <span
                        title={`${yellowCount}/4 sarı kart`}
                        className="absolute -top-1 -right-1 px-1 h-4 rounded-full bg-amber-400 text-[#1b1500] text-[9px] font-bold flex items-center justify-center border border-[#06130e]"
                      >
                        {yellowCount}
                      </span>
                    )}
                  </div>

                  <span className="inline-block max-w-full truncate bg-black/70 text-white px-1.5 py-0.5 rounded text-[9px] font-semibold mt-0.5 border border-white/10">
                    {card ? card.n.split(' ')[0] : 'Boş'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2.5 mt-4 max-w-[520px] mx-auto">
            <button
              type="button"
              onClick={handleAutoFill}
              className="game-btn-gold font-bold px-5 py-2.5 rounded-full min-h-[44px] active:scale-95 transition-transform"
            >
              Otomatik diz
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.click();
                onUpdateState((prev) =>
                  category === 'kupa'
                    ? { ...prev, kupaLu: Array(11).fill(null), kupaCaptainId: null }
                    : { ...prev, lu: Array(11).fill(null), captainId: null },
                );
              }}
              className="game-panel px-5 py-2.5 rounded-full font-semibold min-h-[44px] hover:border-white/30"
            >
              Boşalt
            </button>
          </div>

          {/* Saved Squad Preset Slots with OVR & Captain preview */}
          <div className="mt-4 max-w-[520px] mx-auto game-panel rounded-2xl p-3.5">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                <Bookmark className="w-3.5 h-3.5 text-[#ffd24a]" />
                <span>Hazır Kadro Şablonları</span>
              </div>
              <span className="text-[11px] text-[#8fb0a0]">
                {state.shop.unlockedPresetSlots}/3 slot açık
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[0, 1, 2].map((slotIdx) => {
                const isUnlocked = slotIdx < state.shop.unlockedPresetSlots;
                const saved = state.shop.presets[slotIdx];
                const savedOvr = saved
                  ? getTeamOvr(saved.lu, saved.fm, state.merges, {
                      category,
                      currentDay,
                      status: state.status,
                      captainId: saved.captainId,
                      shop: state.shop,
                    })
                  : null;
                const savedCap = saved?.captainId ? getCardById(saved.captainId) : null;

                if (!isUnlocked) {
                  return (
                    <button
                      key={slotIdx}
                      type="button"
                      onClick={() => {
                        sfx.click();
                        onOpenShop('prestige');
                      }}
                      className="rounded-xl border border-dashed border-white/20 bg-black/25 p-2.5 text-center hover:border-[#ffd24a]/50 transition-colors"
                    >
                      <Lock className="w-3.5 h-3.5 text-[#ffd24a] mx-auto mb-1" />
                      <div className="text-[11px] font-semibold text-white">
                        Slot {slotIdx + 1}
                      </div>
                      <div className="text-[10px] text-[#8fb0a0]">Prestij’den Aç</div>
                    </button>
                  );
                }

                return (
                  <div
                    key={slotIdx}
                    className="rounded-xl border border-white/10 bg-black/30 p-2.5 flex flex-col justify-between gap-1.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-white">
                        <span>Slot {slotIdx + 1}</span>
                        {saved && (
                          <span className="text-[#ffd24a] tabular-nums">{savedOvr} OVR</span>
                        )}
                      </div>
                      <div className="text-[10px] text-[#8fb0a0] truncate mt-0.5">
                        {saved
                          ? `${saved.fm}${savedCap ? ` · K: ${savedCap.n.split(' ')[0]}` : ''}`
                          : 'Boş şablon'}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          sfx.click();
                          onUpdateState((prev) => {
                            const nextPresets = [...prev.shop.presets];
                            nextPresets[slotIdx] = {
                              fm: category === 'kupa' ? prev.kupaFm : prev.fm,
                              lu: [...(category === 'kupa' ? prev.kupaLu : prev.lu)],
                              captainId:
                                category === 'kupa'
                                  ? prev.kupaCaptainId
                                  : prev.captainId,
                            };
                            return {
                              ...prev,
                              shop: { ...prev.shop, presets: nextPresets },
                            };
                          });
                        }}
                        className="flex-1 bg-white/10 hover:bg-white/20 text-white text-[10px] font-semibold py-1 rounded-md"
                      >
                        Kaydet
                      </button>
                      {saved && (
                        <button
                          type="button"
                          onClick={() => {
                            sfx.click();
                            onUpdateState((prev) => {
                              const nextCap = resolveNextCaptain(
                                saved.lu,
                                saved.captainId,
                                null,
                                null,
                                prev.merges,
                              );
                              const updated =
                                category === 'kupa'
                                  ? {
                                      ...prev,
                                      kupaFm: saved.fm,
                                      kupaLu: [...saved.lu],
                                      kupaCaptainId: nextCap,
                                    }
                                  : {
                                      ...prev,
                                      fm: saved.fm,
                                      lu: [...saved.lu],
                                      captainId: nextCap,
                                    };
                              return applyQuestEvent(updated, [{ id: 'd_squad', amount: 1 }]);
                            });
                          }}
                          className="flex-1 bg-[#ffd24a] text-[#1b1500] text-[10px] font-bold py-1 rounded-md"
                        >
                          Yükle
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Locker Room Bench */}
        <div>
          <div className="flex items-baseline justify-between gap-2 mb-3">
            <h3 className="font-display text-[32px] leading-none text-white m-0">
              Yedek Kulübesi ({bench.length})
            </h3>
            <span className="text-xs text-[#8fb0a0]">Sahaya sürükle &amp; bırak</span>
          </div>

          {bench.length === 0 ? (
            <div className="game-panel rounded-2xl p-6 text-center text-sm text-[#8fb0a0]">
              Yedek kulübesinde oyuncu yok.
            </div>
          ) : (
            <div className="space-y-2.5">
              {bench.map((c) => {
                const avail = getAvailability(c.id, category, currentDay, state.status);
                const pStatus = getPlayerStatus(state.status, c.id);
                const yellows = category === 'lig' ? pStatus.ligY : pStatus.kupaY;
                const mergeLvl = getMergeLevel(state.merges, c.id);
                const isBeingDragged = benchDrag?.cardId === c.id;

                return (
                  <div
                    key={c.id}
                    onPointerDown={(e) => {
                      if (e.pointerType === 'mouse') {
                        benchOriginRef.current = {
                          cardId: c.id,
                          x0: e.clientX,
                          y0: e.clientY,
                          moved: false,
                        };
                      }
                    }}
                    className={`game-panel rounded-xl px-2.5 py-2 flex items-center gap-2.5 transition-all select-none ${
                      isBeingDragged
                        ? 'opacity-30 scale-95'
                        : 'hover:border-[#ffd24a]/35'
                    }`}
                  >
                    <button
                      type="button"
                      aria-label={`${c.n} oyuncusunu sahaya sürükle`}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        benchOriginRef.current = {
                          cardId: c.id,
                          x0: e.clientX,
                          y0: e.clientY,
                          moved: false,
                        };
                      }}
                      className="touch-none cursor-grab active:cursor-grabbing flex items-center gap-1.5 min-h-[44px] pr-1 shrink-0"
                    >
                      <GripVertical className="w-4 h-4 text-[#8fb0a0]" />
                      <em
                        className={`not-italic font-display text-[25px] w-11 h-10 flex items-center justify-center rounded-[8px_8px_14px_8px] text-[#10130f] tabular-nums shadow inset-ring-1 inset-ring-white/30 r${c.r}`}
                      >
                        {getOvr(c, state.merges)}
                      </em>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        onInspectBench(c.id, category);
                      }}
                      className="min-w-0 flex-1 flex items-center justify-between gap-2 text-left min-h-[44px]"
                    >
                      <div className="min-w-0">
                        <b className="font-semibold text-white block truncate text-sm">
                          {c.n}
                        </b>
                        {avail.blocked ? (
                          <span className="text-xs text-red-400 font-semibold">
                            {avail.reason}
                          </span>
                        ) : yellows > 0 ? (
                          <span className="text-xs text-amber-300">
                            {category === 'lig' ? 'Lig' : 'Kupa'} sarı kart: {yellows}/4
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#8fb0a0]">
                            Oynamaya hazır
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-[#8fb0a0] shrink-0 font-semibold tabular-nums">
                        {c.p} · Sv.{mergeLvl}/{MAX_MERGES}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Formation Picker Modal */}
      {showFmPicker && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowFmPicker(false);
          }}
        >
          <div className="animate-sheet bg-[#0b1c14] border border-white/15 w-full max-w-[660px] max-h-[80vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 pb-[calc(24px+env(safe-area-inset-bottom,0px))]">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-white/10">
              <h3 className="font-display text-[32px] leading-none text-white m-0">
                {category === 'lig' ? 'Lig Dizilişi Seç' : 'Kupa Dizilişi Seç'}
              </h3>
              <button
                type="button"
                onClick={() => setShowFmPicker(false)}
                className="border border-white/15 px-4 py-1.5 rounded-full text-xs font-semibold min-h-[38px]"
              >
                Kapat
              </button>
            </div>

            <div className="space-y-5">
              {FORMATIONS.map(([group, list]) => (
                <div key={group}>
                  <div className="text-xs font-semibold text-[#ffd24a] mb-2">
                    {group}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {list.map((fm) => {
                      const active = fm === activeFm;
                      return (
                        <button
                          key={fm}
                          type="button"
                          onClick={() => handleFormationChange(fm)}
                          className={`px-3 py-2.5 rounded-xl text-xs font-semibold text-left transition-all border ${
                            active
                              ? 'bg-[#ffd24a] text-[#1b1500] border-[#ffd24a]'
                              : 'bg-white/[0.04] text-white/90 border-white/10 hover:border-white/30'
                          }`}
                        >
                          {fm}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Floating Ghost Chip during Bench-to-Pitch Drag */}
      {benchDrag && draggedBenchCard && (
        <div
          className="fixed pointer-events-none z-50 -translate-x-1/2 -translate-y-1/2 flex items-center gap-2 bg-[#0c1d15]/95 border-2 border-[#ffd24a] rounded-full pl-1.5 pr-3.5 py-1 shadow-2xl"
          style={{ left: benchDrag.clientX, top: benchDrag.clientY }}
        >
          <span
            className={`w-8 h-8 rounded-full font-display text-[18px] flex items-center justify-center text-[#10130f] r${draggedBenchCard.r}`}
          >
            {getOvr(draggedBenchCard, state.merges)}
          </span>
          <span className="text-xs font-bold text-white whitespace-nowrap">
            {draggedBenchCard.n}
          </span>
        </div>
      )}
    </div>
  );
}
