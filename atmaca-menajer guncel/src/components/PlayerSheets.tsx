import { useEffect } from 'react';
import { CARDS, getCardById, GK_LABELS, RARITY_NAMES, STAT_LABELS } from '../data/cards';
import { getSlots } from '../data/formations';
import {
  getAvailability,
  getEffectiveOvr,
  getMergeLevel,
  getOvr,
  getPlayerStatus,
  getStat,
  MAX_MERGES,
} from '../engine/state';
import type { CompetitionCategory, GameState } from '../types';

interface DetailSheetProps {
  cardId: number;
  slotIndex?: number;
  category?: CompetitionCategory;
  state: GameState;
  currentDay: number;
  onClose: () => void;
  onPickSlot?: (slotIndex: number, category: CompetitionCategory) => void;
  onClearSlot?: (slotIndex: number, category: CompetitionCategory) => void;
  onMergeDupe?: (cardId: number) => void;
  onSetCaptain?: (cardId: number | null, category: CompetitionCategory) => void;
}

export function PlayerDetailSheet({
  cardId,
  slotIndex,
  category = 'lig',
  state,
  currentDay,
  onClose,
  onPickSlot,
  onClearSlot,
  onMergeDupe,
  onSetCaptain,
}: DetailSheetProps) {
  const card = getCardById(cardId);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!card) return null;

  const labels = card.p === 'K' ? GK_LABELS : STAT_LABELS;
  const mergeLvl = getMergeLevel(state.merges, cardId);
  const dupeCount = state.dupes[cardId] || 0;
  const canMerge = Boolean(onMergeDupe && dupeCount > 0 && mergeLvl < MAX_MERGES);
  const st = getPlayerStatus(state.status, cardId);
  const ligAvail = getAvailability(cardId, 'lig', currentDay, state.status);
  const extraEntries = card.extraStats ? Object.entries(card.extraStats) : [];

  const activeLu = category === 'kupa' ? state.kupaLu : state.lu;
  const activeCaptainId = category === 'kupa' ? state.kupaCaptainId : state.captainId;
  const inActiveLineup = activeLu.includes(cardId);
  const isCaptainHere = activeCaptainId === cardId;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end justify-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-sheet bg-[#0c1d15] w-full max-w-[680px] max-h-[84vh] overflow-y-auto rounded-t-3xl p-5 pb-[calc(24px+env(safe-area-inset-bottom,0px))] border-t border-white/10">
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-white/10">
          <div className="flex items-center gap-3.5 min-w-0">
            {card.img && (
              <img
                src={card.img}
                alt={card.n}
                referrerPolicy="no-referrer"
                className="w-16 h-20 rounded-xl object-cover object-top border border-white/20 shrink-0 shadow-lg"
              />
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-[40px] leading-none text-white m-0 truncate">
                  {card.n}
                </h2>
                {card.meta?.number !== undefined && (
                  <span className="text-xs font-bold bg-white/10 border border-white/15 px-2 py-0.5 rounded-md text-[#ffd24a] tabular-nums">
                    #{card.meta.number}
                  </span>
                )}
              </div>
              <p className="text-[#8fb0a0] text-sm mt-1">
                {card.p} · {RARITY_NAMES[card.r]} · Sv.{mergeLvl}/{MAX_MERGES}
                {card.meta?.trait ? ` · ${card.meta.trait}` : ''}
              </p>
              {card.meta?.bio && (
                <p className="text-xs text-white/75 mt-1 m-0">{card.meta.bio}</p>
              )}
            </div>
          </div>
          <div
            className={`font-display text-[48px] leading-none px-3.5 py-1.5 rounded-xl text-[#10130f] r${card.r} tabular-nums shrink-0`}
          >
            {getOvr(card, state.merges)}
          </div>
        </div>

        {/* Stat Bars */}
        <div className="my-4 space-y-2.5">
          {labels.map((lbl, idx) => {
            const val = getStat(card, idx, state.merges);
            return (
              <div key={lbl} className="flex items-center gap-3 text-sm tabular-nums">
                <span className="w-10 text-[#8fb0a0] text-xs font-semibold">{lbl}</span>
                <div className="flex-1 h-2 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${val}%`,
                      backgroundColor: `hsl(${Math.round(val * 1.3)} 70% 50%)`,
                    }}
                  />
                </div>
                <b className="w-8 text-right font-semibold">{val}</b>
              </div>
            );
          })}
        </div>

        {extraEntries.length > 0 && (
          <div className="my-4 rounded-xl bg-white/[0.03] border border-white/10 p-3.5 space-y-2">
            <div className="text-xs font-semibold text-[#ffd24a]">Ek Özellikler</div>
            {extraEntries.map(([statName, rawVal]) => {
              const val = Math.min(99, rawVal + mergeLvl);
              return (
                <div key={statName} className="flex items-center gap-3 text-xs tabular-nums">
                  <span className="w-24 text-[#8fb0a0] font-semibold truncate">
                    {statName}
                  </span>
                  <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#ffd24a] transition-all duration-300"
                      style={{ width: `${val}%` }}
                    />
                  </div>
                  <b className="w-7 text-right font-semibold text-white">{val}</b>
                </div>
              );
            })}
          </div>
        )}

        {/* Merge Progress & Thresholds (Sv.3 / Sv.6 max) */}
        <div className="my-4 rounded-xl bg-white/[0.04] border border-white/10 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-white">
                Kopya Yükseltme · Sv.{mergeLvl}/{MAX_MERGES}
              </div>
              <div className="text-xs text-[#8fb0a0] mt-0.5">
                {mergeLvl >= MAX_MERGES
                  ? 'Maksimum seviyeye ulaşıldı (Sv.6 · Altın Lider Çerçevesi).'
                  : `Bekleyen Kopya: ${dupeCount} · Her seviye +1 OVR, Sv.3 ve Sv.6 ek pasif açar.`}
              </div>
              <div className="flex gap-1.5 mt-2">
                {Array.from({ length: MAX_MERGES }).map((_, i) => {
                  const lvl = i + 1;
                  const isMilestone = lvl === 3 || lvl === 6;
                  return (
                    <span
                      key={i}
                      title={`Sv.${lvl}`}
                      className={`h-2 flex-1 max-w-[32px] rounded-full ${
                        i < mergeLvl
                          ? lvl >= 6
                            ? 'bg-[#ffd24a]'
                            : lvl >= 3
                              ? 'bg-slate-200'
                              : 'bg-emerald-400'
                          : isMilestone
                            ? 'bg-white/25 ring-1 ring-[#ffd24a]/40'
                            : 'bg-white/10'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {canMerge && (
              <button
                type="button"
                onClick={() => onMergeDupe!(cardId)}
                className="bg-[#ffd24a] text-[#1b1500] text-xs font-bold px-4 py-2.5 rounded-full min-h-[40px] active:scale-95 transition-transform"
              >
                Birleştir (Sv.{mergeLvl + 1})
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
            <div
              className={`rounded-lg px-3 py-2 border ${
                mergeLvl >= 3
                  ? 'bg-slate-200/10 border-slate-200/45 text-white'
                  : 'bg-black/25 border-white/10 text-[#8fb0a0]'
              }`}
            >
              <b className="block">Sv.3 · Gümüş İç Çerçeve</b>
              <span>Kimya Ustası (+2 Takım Kimyası puanı)</span>
            </div>
            <div
              className={`rounded-lg px-3 py-2 border ${
                mergeLvl >= 6
                  ? 'bg-[#ffd24a]/15 border-[#ffd24a]/55 text-white'
                  : 'bg-black/25 border-white/10 text-[#8fb0a0]'
              }`}
            >
              <b className="block">Sv.6 · Altın Lider Çerçevesi</b>
              <span>Demir Ciğer (-%28 kart/sakatlık) &amp; +2 Kaptan OVR</span>
            </div>
          </div>
        </div>

        {/* Health & Discipline Status */}
        <div className="my-4 rounded-xl bg-black/25 border border-white/10 p-3.5 text-sm space-y-2">
          <div className="font-semibold text-white/90">Sağlık ve Disiplin Durumu</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <div className="bg-white/5 rounded-lg p-2.5">
              <div className="text-[#8fb0a0]">Sağlık</div>
              <div
                className={`font-semibold mt-0.5 ${
                  ligAvail.injured ? 'text-red-400' : 'text-emerald-400'
                }`}
              >
                {ligAvail.injured
                  ? `${st.injuryReason || 'Sakat'} · ${ligAvail.daysLeft} gün`
                  : 'Sağlam'}
              </div>
            </div>
            <div className="bg-white/5 rounded-lg p-2.5">
              <div className="text-[#8fb0a0]">Lig · Sarı {st.ligY}/4</div>
              <div
                className={`font-semibold mt-0.5 ${
                  st.ligBanUntil > currentDay ? 'text-red-400' : 'text-white'
                }`}
              >
                {st.ligBanUntil > currentDay
                  ? `${st.ligBanReason} (${st.ligBanUntil - currentDay} gün)`
                  : 'Müsait'}
              </div>
            </div>
            <div className="bg-white/5 rounded-lg p-2.5">
              <div className="text-[#8fb0a0]">Kupa · Sarı {st.kupaY}/4</div>
              <div
                className={`font-semibold mt-0.5 ${
                  st.kupaBanUntil > currentDay ? 'text-red-400' : 'text-white'
                }`}
              >
                {st.kupaBanUntil > currentDay
                  ? `${st.kupaBanReason} (${st.kupaBanUntil - currentDay} gün)`
                  : 'Müsait'}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {onSetCaptain && inActiveLineup && (
            <button
              type="button"
              onClick={() =>
                onSetCaptain(isCaptainHere ? null : cardId, category)
              }
              className={`font-semibold px-5 py-2.5 rounded-full min-h-[44px] ${
                isCaptainHere
                  ? 'bg-emerald-500/20 border border-emerald-400 text-emerald-300'
                  : 'bg-white/10 hover:bg-white/20 border border-[#ffd24a]/50 text-[#ffd24a]'
              }`}
            >
              {isCaptainHere
                ? `${category === 'kupa' ? 'Kupa ' : ''}Kaptanı Aktif`
                : `${category === 'kupa' ? 'Kupa ' : ''}Kaptanı Yap`}
            </button>
          )}
          {slotIndex !== undefined && onPickSlot && (
            <button
              type="button"
              onClick={() => onPickSlot(slotIndex, category)}
              className="bg-[#ffd24a] text-[#1b1500] font-semibold px-5 py-2.5 rounded-full min-h-[44px]"
            >
              Değiştir
            </button>
          )}
          {slotIndex !== undefined && onClearSlot && (
            <button
              type="button"
              onClick={() => onClearSlot(slotIndex, category)}
              className="border border-white/15 px-5 py-2.5 rounded-full font-semibold min-h-[44px]"
            >
              Boşalt
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="border border-white/15 px-5 py-2.5 rounded-full font-semibold min-h-[44px]"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
}

interface PickSheetProps {
  slotIndex: number;
  state: GameState;
  category: CompetitionCategory;
  currentDay: number;
  onSelect: (slotIndex: number, cardId: number | null, category: CompetitionCategory) => void;
  onClose: () => void;
}

export function PlayerPickSheet({
  slotIndex,
  state,
  category,
  currentDay,
  onSelect,
  onClose,
}: PickSheetProps) {
  const activeFm = category === 'kupa' ? state.kupaFm : state.fm;
  const activeLu = category === 'kupa' ? state.kupaLu : state.lu;
  const slot = getSlots(activeFm)[slotIndex];
  const owned = CARDS.filter((c) => (state.cards[c.id] || 0) > 0).sort(
    (a, b) =>
      getEffectiveOvr(b, slot.pos, state.merges, {
        category,
        currentDay,
        status: state.status,
      }) -
      getEffectiveOvr(a, slot.pos, state.merges, {
        category,
        currentDay,
        status: state.status,
      }),
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end justify-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-sheet bg-[#0c1d15] w-full max-w-[680px] max-h-[78vh] overflow-y-auto rounded-t-3xl p-5 pb-[calc(24px+env(safe-area-inset-bottom,0px))] border-t border-white/10">
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-white/10">
          <div>
            <h2 className="font-display text-[34px] leading-none text-white m-0">
              {slot.pos} seç
            </h2>
            <p className="text-xs text-[#8fb0a0] mt-0.5">
              Kadro: {category === 'lig' ? 'Lig İlk 11' : 'Kupa İlk 11'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="border border-white/15 px-4 py-2 rounded-full text-sm font-semibold min-h-[44px]"
          >
            Kapat
          </button>
        </div>

        <div className="divide-y divide-white/10 mt-1">
          {owned.map((c) => {
            const avail = getAvailability(c.id, category, currentDay, state.status);
            const effVal = getEffectiveOvr(c, slot.pos, state.merges, {
              category,
              currentDay,
              status: state.status,
            });
            const mergeLvl = getMergeLevel(state.merges, c.id);
            const isSlotted = activeLu.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelect(slotIndex, c.id, category)}
                className="w-full flex items-center gap-3.5 py-3 text-left hover:bg-white/5 transition-colors px-1 rounded-lg"
              >
                <em
                  className={`not-italic font-display text-[26px] w-11 h-9 flex items-center justify-center rounded-lg text-[#10130f] shrink-0 tabular-nums r${c.r}`}
                >
                  {effVal}
                </em>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <b className="font-semibold text-white truncate">{c.n}</b>
                    {avail.blocked && (
                      <span className="text-[11px] font-semibold text-red-400">
                        {avail.reason}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#8fb0a0] tabular-nums">
                    {c.s.map((_, k) => getStat(c, k, state.merges)).join(' · ')}
                  </div>
                </div>
                <span className="text-xs text-[#8fb0a0] shrink-0 text-right">
                  {c.p} · Sv.{mergeLvl}/{MAX_MERGES}
                  {isSlotted ? ' · dizili' : ''}
                </span>
              </button>
            );
          })}
          {activeLu[slotIndex] !== null && (
            <button
              type="button"
              onClick={() => onSelect(slotIndex, null, category)}
              className="w-full py-3.5 text-left text-red-400 font-semibold text-sm hover:bg-white/5 px-1"
            >
              Bu mevkiyi boşalt
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
