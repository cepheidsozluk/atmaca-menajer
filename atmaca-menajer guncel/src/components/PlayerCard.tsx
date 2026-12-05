import { GK_LABELS, RARITY_NAMES, STAT_LABELS } from '../data/cards';
import { getAvailability, getMergeLevel, getOvr, getStat, MAX_MERGES } from '../engine/state';
import type { CardDef, PlayerStatus } from '../types';

interface PlayerCardProps {
  card: CardDef;
  merges: Record<number, number>;
  dupesCount?: number;
  currentDay?: number;
  statusMap?: Record<number, PlayerStatus>;
  activeFrame?: string;
  isCaptain?: boolean;
  animateDelay?: number;
  isNew?: boolean;
  compact?: boolean;
  onClick?: () => void;
}

export function PlayerCard({
  card,
  merges,
  dupesCount = 0,
  currentDay = 0,
  statusMap,
  activeFrame = 'default',
  isCaptain = false,
  animateDelay,
  isNew = false,
  compact = false,
  onClick,
}: PlayerCardProps) {
  const labels = card.p === 'K' ? GK_LABELS : STAT_LABELS;
  const mergeLvl = getMergeLevel(merges, card.id);
  const ovr = getOvr(card, merges);
  const hasArt = Boolean(card.img);
  const hasFoil = card.r >= 3 || mergeLvl >= 6;

  // Inner card trim reflects copy upgrade level (Sv.3 Silver, Sv.6 Gold Leader)
  const mergeRimClass =
    mergeLvl >= 6 ? 'merge-rim-6' : mergeLvl >= 3 ? 'merge-rim-3' : '';

  // Outer bezel strictly holds Prestige Shop frame without touching inner merge trim
  const outerBezelClass =
    activeFrame === 'emerald'
      ? 'p-[3px] outer-frame-emerald'
      : activeFrame === 'wave'
        ? 'p-[3px] outer-frame-wave'
        : activeFrame === 'champion'
          ? 'p-[3px] outer-frame-champion'
          : '';

  const ligAvail = statusMap
    ? getAvailability(card.id, 'lig', currentDay, statusMap)
    : null;
  const kupaAvail = statusMap
    ? getAvailability(card.id, 'kupa', currentDay, statusMap)
    : null;
  const hasIssue = Boolean(ligAvail?.blocked || kupaAvail?.blocked);

  const cardBody = (
    <div
      className={`relative overflow-hidden flex flex-col justify-between text-left select-none w-full h-full r${card.r} rounded-[12px_12px_32px_12px] p-[9px_11px] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.28),0_10px_22px_-8px_rgba(0,0,0,0.65)] ${
        hasArt ? 'text-white' : 'text-[#10130f]'
      } ${hasFoil ? 'card-foil' : ''} ${mergeRimClass}`}
    >
      {card.img ? (
        <div
          className="absolute inset-0 z-0 bg-cover bg-top"
          style={{ backgroundImage: `url(${card.img})` }}
        >
          <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/10 to-black/90" />
        </div>
      ) : (
        <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'radial-gradient(circle at 75% 25%, rgba(255,255,255,0.45), transparent 55%), repeating-linear-gradient(-45deg, transparent 0 8px, rgba(0,0,0,0.06) 8px 16px)',
            }}
          />
          <svg
            viewBox="0 0 100 100"
            className="absolute right-[-12px] top-[18%] w-[108px] h-[108px] opacity-[0.18] fill-current"
          >
            <path d="M32 14 L42 22 C46 25 54 25 58 22 L68 14 L86 24 L80 42 L70 38 L70 86 L30 86 L30 38 L20 42 L14 24 Z" />
          </svg>
        </div>
      )}

      {/* Top Left OVR / POS Shield + Top Right Badges */}
      <div className="relative z-10 flex items-start justify-between gap-1">
        <div className="leading-none">
          <span className="font-display text-[42px] leading-[0.82] block tabular-nums drop-shadow-sm">
            {ovr}
          </span>
          <div
            className={`mt-1 pt-0.5 border-t text-[10px] font-bold tracking-wide ${
              hasArt ? 'border-white/35 text-white/95' : 'border-black/20 text-black/80'
            }`}
          >
            {card.p} · {RARITY_NAMES[card.r]}
          </div>
          {mergeLvl > 0 && (
            <div
              className={`mt-0.5 inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-extrabold ${
                mergeLvl >= 6
                  ? 'bg-[#ffd24a] text-[#1b1500]'
                  : mergeLvl >= 3
                    ? 'bg-slate-200 text-[#10130f]'
                    : 'bg-black/30 text-white'
              }`}
            >
              Sv.{mergeLvl}
            </div>
          )}
        </div>

        <div className="flex flex-col items-end gap-1">
          {isCaptain && (
            <span className="bg-[#ffd24a] text-[#1b1500] text-[9px] font-extrabold px-1.5 py-0.5 rounded shadow">
              KAPTAN
            </span>
          )}
          {hasIssue && (
            <span className="bg-red-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow">
              {ligAvail?.injured ? 'SAKAT' : 'CEZALI'}
            </span>
          )}
          {dupesCount > 0 && mergeLvl < MAX_MERGES && (
            <span className="bg-red-600 text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded-full shadow">
              {dupesCount} KOPYA
            </span>
          )}
        </div>
      </div>

      {/* Bottom Name & Frosted Stat Plate */}
      <div
        className={`relative z-10 rounded-lg px-2 py-1.5 -mx-1 ${
          hasArt
            ? 'bg-black/55 backdrop-blur-[2px] border border-white/15'
            : 'bg-black/15 border border-black/10'
        }`}
      >
        <b className="font-display text-[19px] leading-[0.95] block mb-1 truncate tracking-wide">
          {card.n}
        </b>
        <div className="grid grid-cols-3 text-[10px] font-bold gap-x-1 gap-y-0.5 tabular-nums">
          {labels.map((lbl, idx) => (
            <div key={lbl} className="flex items-center justify-between gap-0.5">
              <span className="opacity-75 text-[9px]">{lbl}</span>
              <span>{getStat(card, idx, merges)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const wrapped = (
    <div
      className={`${compact ? 'w-[136px]' : 'w-[148px]'} aspect-[3/4.1] rounded-[14px_14px_34px_14px] ${outerBezelClass} ${
        isNew ? 'tc-new' : ''
      }`}
      style={animateDelay !== undefined ? { animationDelay: `${animateDelay}ms` } : undefined}
    >
      {cardBody}
    </div>
  );

  if (!onClick) return wrapped;

  return (
    <button
      type="button"
      onClick={onClick}
      className="shrink-0 transition-transform duration-150 hover:-translate-y-1.5 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#ffd24a] rounded-[16px]"
    >
      {wrapped}
    </button>
  );
}
