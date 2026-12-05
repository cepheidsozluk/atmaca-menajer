import { Crosshair, Flame, Target, Trophy } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CurrencyValue } from '../components/CurrencyValue';
import {
  MAX_FREEKICK_RUN_AP,
  MAX_JUGGLE_RUN_AP,
  MAX_JUGGLE_RUN_STREAK,
  MAX_PENALTY_RUN_AP,
} from '../engine/antiCheat';
import { sfx } from '../engine/sound';

export type MiniGameKind = 'penalty' | 'freekick' | 'juggle';

interface GamesScreenProps {
  onCompleteGame: (kind: MiniGameKind, score: number, coins: number) => void;
}

const JUGGLE_BEST_KEY = 'atmaca_juggle_best_v1';

function FootballSvg({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      className={`${className} drop-shadow-[0_4px_8px_rgba(0,0,0,0.65)]`}
    >
      <circle
        cx="18"
        cy="18"
        r="16"
        fill="#f5f7f8"
        stroke="#1b1f23"
        strokeWidth="1.5"
      />
      <polygon points="18,10 24,15 22,22 14,22 12,15" fill="#1b1f23" />
      <path
        d="M18 10 V2 M24 15 L32 12 M22 22 L28 30 M14 22 L8 30 M12 15 L4 12"
        stroke="#1b1f23"
        strokeWidth="1.6"
      />
    </svg>
  );
}

function PenaltyGame({
  onFinish,
}: {
  onFinish: (goals: number, coins: number) => void;
}) {
  const [shots, setShots] = useState<Array<'g' | 'm' | null>>([
    null,
    null,
    null,
    null,
    null,
  ]);
  const [shotIdx, setShotIdx] = useState(0);
  const [combo, setCombo] = useState(0);
  const [won, setWon] = useState(0);
  const [running, setRunning] = useState(false);
  const [markerPos, setMarkerPos] = useState(0);
  const [ballState, setBallState] = useState<{
    left: string;
    bottom: string;
    scale: number;
    rotate: number;
  }>({ left: 'calc(50% - 16px)', bottom: '12px', scale: 1, rotate: 0 });
  const [keeperState, setKeeperState] = useState<{
    left: string;
    tilt: number;
  }>({ left: '50%', tilt: 0 });
  const [message, setMessage] = useState('Atışa Hazır');
  const [popKey, setPopKey] = useState(0);
  const [shakeKey, setShakeKey] = useState(0);
  const [goalFlash, setGoalFlash] = useState(false);

  const posRef = useRef(0);
  const dirRef = useRef(1);
  const speedRef = useRef(1.55);
  const rafRef = useRef<number | null>(null);
  const lastActionAtRef = useRef(0);
  const finishedRef = useRef(false);

  useEffect(() => {
    if (!running) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      return;
    }

    const tick = () => {
      posRef.current += dirRef.current * speedRef.current;
      if (posRef.current >= 100 || posRef.current <= 0) {
        posRef.current = Math.max(0, Math.min(100, posRef.current));
        dirRef.current *= -1;
      }
      setMarkerPos(posRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [running]);

  const resetGame = () => {
    sfx.click();
    finishedRef.current = false;
    setShots([null, null, null, null, null]);
    setShotIdx(0);
    setCombo(0);
    setWon(0);
    setRunning(false);
    posRef.current = 0;
    dirRef.current = 1;
    speedRef.current = 1.55;
    setMarkerPos(0);
    setBallState({
      left: 'calc(50% - 16px)',
      bottom: '12px',
      scale: 1,
      rotate: 0,
    });
    setKeeperState({ left: '50%', tilt: 0 });
    setMessage('Atışa Hazır');
    setGoalFlash(false);
  };

  const handleAction = () => {
    const now = performance.now();
    if (now - lastActionAtRef.current < 150) return;
    lastActionAtRef.current = now;

    if (shotIdx >= 5) {
      resetGame();
      return;
    }

    if (!running) {
      sfx.click();
      setBallState({
        left: 'calc(50% - 16px)',
        bottom: '12px',
        scale: 1,
        rotate: 0,
      });
      setKeeperState({ left: '50%', tilt: 0 });
      setGoalFlash(false);
      setMessage('Nişan Al!');
      setRunning(true);
      return;
    }

    setRunning(false);
    sfx.kick();

    const p = posRef.current;
    const dist = Math.abs(p - 50);
    const far = dist > 22;
    const goal = dist <= 10 || (!far && Math.random() < 0.5);
    const bx = Math.max(8, Math.min(92, p));

    setBallState({
      left: `calc(${bx}% - 16px)`,
      bottom: `${far ? 210 : 108 + Math.random() * 44}px`,
      scale: 0.62,
      rotate: (bx - 50) * 6,
    });

    const keeperTarget = goal
      ? bx < 50
        ? 78
        : 22
      : Math.max(16, Math.min(84, bx));
    const tilt = keeperTarget < 50 ? -36 : keeperTarget > 50 ? 36 : 0;
    setKeeperState({ left: `${keeperTarget}%`, tilt });

    let reward = 0;
    let nextCombo = 0;
    if (goal) {
      nextCombo = combo + 1;
      reward = Math.round(15 * (1 + (nextCombo - 1) * 0.5));
      window.setTimeout(() => {
        sfx.goal();
        setGoalFlash(true);
        setShakeKey((k) => k + 1);
      }, 170);
    } else {
      window.setTimeout(() => sfx.save(), 170);
    }

    const nextWon = won + reward;
    setCombo(nextCombo);
    setWon(nextWon);
    setMessage(
      goal
        ? `GOL! +${reward}${nextCombo > 1 ? ` · ${nextCombo}x KOMBO` : ''}`
        : far
          ? 'AUTA GİTTİ!'
          : 'KALECİ KURTARDI!',
    );
    setPopKey((k) => k + 1);

    const updatedShots = [...shots];
    updatedShots[shotIdx] = goal ? 'g' : 'm';
    setShots(updatedShots);

    const nextIdx = shotIdx + 1;
    setShotIdx(nextIdx);
    speedRef.current += 0.45;

    if (nextIdx >= 5 && !finishedRef.current) {
      finishedRef.current = true;
      const goalsScored = updatedShots.filter((s) => s === 'g').length;
      onFinish(goalsScored, Math.min(MAX_PENALTY_RUN_AP, nextWon));
    }
  };

  return (
    <div
      key={shakeKey}
      className={shakeKey > 0 ? 'animate-shake' : ''}
    >
      {/* Arcade Header Scoreboard */}
      <div className="game-panel rounded-2xl px-4 py-3 mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-[34px] leading-none text-white m-0">
            Penaltı Düellosu
          </h2>
          <div className="text-xs text-[#8fb0a0] mt-0.5">
            Yeşil bölgede vur, komboyu katla!
          </div>
        </div>

        <div className="flex items-center gap-3">
          {combo > 1 && (
            <span className="bg-[#ffd24a]/15 border border-[#ffd24a]/50 text-[#ffd24a] font-display text-[20px] px-2.5 py-0.5 rounded-lg">
              x{1 + (combo - 1) * 0.5}
            </span>
          )}
          <div className="bg-black/40 border border-white/15 rounded-xl px-3 py-1.5">
            <CurrencyValue
              amount={won}
              prefix="+"
              size="sm"
              className="text-[#ffd24a] text-base"
            />
          </div>
        </div>
      </div>

      {/* Night Floodlit Stadium Arena */}
      <div className="relative rounded-2xl overflow-hidden border border-white/15 bg-[#061016] shadow-[0_24px_60px_rgba(0,0,0,0.75)]">
        <div
          className="relative h-[250px] sm:h-[275px] flex flex-col justify-end overflow-hidden"
          style={{
            background:
              'radial-gradient(circle at 20% 8%, rgba(160,220,255,0.22), transparent 36%), radial-gradient(circle at 80% 8%, rgba(160,220,255,0.22), transparent 36%), linear-gradient(180deg, #07121c 0%, #0b2220 55%, #0b5a36 55%, #074428 100%)',
          }}
        >
          <div
            className="absolute inset-x-0 top-[28%] h-[27%] opacity-35 pointer-events-none"
            style={{
              backgroundImage:
                'radial-gradient(circle, rgba(255,255,255,0.35) 1px, transparent 1px)',
              backgroundSize: '8px 8px',
            }}
          />

          <div
            className={`relative mx-auto w-[84%] max-w-[460px] h-[135px] mb-[62px] border-[5px] border-b-0 border-white/95 rounded-t-md transition-all duration-200 ${
              goalFlash
                ? 'shadow-[0_0_40px_rgba(63,220,138,0.65)] bg-emerald-400/15'
                : 'bg-black/25'
            }`}
          >
            <div
              className="absolute inset-0 opacity-35 pointer-events-none"
              style={{
                backgroundImage:
                  'linear-gradient(45deg, rgba(255,255,255,0.25) 1px, transparent 1px), linear-gradient(-45deg, rgba(255,255,255,0.25) 1px, transparent 1px)',
                backgroundSize: '14px 14px',
              }}
            />

            <div
              className="absolute bottom-0 w-[64px] h-[82px] -translate-x-1/2 transition-all duration-300 delay-100"
              style={{
                left: keeperState.left,
                transform: `translateX(-50%) rotate(${keeperState.tilt}deg)`,
              }}
            >
              <svg viewBox="0 0 64 82" className="w-full h-full drop-shadow-lg">
                <path
                  d="M12 24 L4 14 M52 24 L60 14"
                  stroke="#ffd24a"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <circle cx="5" cy="13" r="5" fill="#fff" />
                <circle cx="59" cy="13" r="5" fill="#fff" />
                <rect x="16" y="20" width="32" height="34" rx="8" fill="#ffd24a" />
                <rect x="20" y="20" width="24" height="8" rx="3" fill="#06130e" />
                <circle cx="32" cy="11" r="8" fill="#f3c6a5" />
                <path d="M24 9 Q32 1 40 9" fill="#18221e" />
                <rect x="18" y="54" width="12" height="24" rx="4" fill="#101815" />
                <rect x="34" y="54" width="12" height="24" rx="4" fill="#101815" />
              </svg>
            </div>
          </div>

          <div className="absolute bottom-[20px] inset-x-0 border-t border-white/25 pointer-events-none" />
          <div className="absolute bottom-[22px] left-1/2 -translate-x-1/2 w-3 h-1.5 rounded-full bg-white/70 pointer-events-none" />

          <div
            className="absolute w-[32px] h-[32px] transition-all duration-400 ease-out z-10"
            style={{
              left: ballState.left,
              bottom: ballState.bottom,
              transform: `scale(${ballState.scale}) rotate(${ballState.rotate}deg)`,
            }}
          >
            <FootballSvg />
          </div>
        </div>

        <div className="p-5 bg-[#081711] border-t border-white/10">
          <div
            key={popKey}
            className={`animate-pop h-[44px] flex items-center justify-center font-display text-[32px] tracking-wide ${
              message.startsWith('GOL')
                ? 'text-[#3fdc8a]'
                : message.includes('KURTARDI') || message.includes('AUTA')
                  ? 'text-[#e5534b]'
                  : 'text-white'
            }`}
          >
            {message}
          </div>

          <div className="relative h-[22px] rounded-full my-3 timing-bar border border-white/15 shadow-inner">
            <i
              className="absolute -top-[6px] -bottom-[6px] w-2.5 rounded bg-white shadow-[0_0_10px_#fff]"
              style={{ left: `calc(${markerPos}% - 5px)` }}
            />
          </div>

          <div className="flex gap-2.5 justify-center my-4">
            {shots.map((s, idx) => (
              <div
                key={idx}
                className={`w-7 h-7 rounded-full border flex items-center justify-center text-xs font-bold transition-all ${
                  s === 'g'
                    ? 'bg-[#1f9d5f] border-emerald-300 text-white scale-110 shadow-[0_0_10px_rgba(31,157,95,0.6)]'
                    : s === 'm'
                      ? 'bg-[#e5534b] border-red-300 text-white scale-105'
                      : idx === shotIdx
                        ? 'bg-white/10 border-[#ffd24a] text-[#ffd24a]'
                        : 'bg-white/5 border-white/15 text-white/40'
                }`}
              >
                {s === 'g' ? '✓' : s === 'm' ? '✕' : idx + 1}
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={handleAction}
            className="w-full py-3.5 rounded-2xl font-display text-[34px] leading-none game-btn-gold min-h-[58px] active:scale-[0.98] transition-transform flex items-center justify-center gap-3"
          >
            {shotIdx >= 5 ? (
              <>
                <span>TEKRAR OYNA</span>
                <span className="text-[24px] inline-flex items-center gap-1">
                  (+
                  <CurrencyValue amount={won} size="sm" />)
                </span>
              </>
            ) : running ? (
              'ŞUT ÇEK!'
            ) : shotIdx === 0 ? (
              'BAŞLA'
            ) : (
              'SIRADAKİ ATIŞ'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

type FreeKickZone = 'left90' | 'center' | 'right90';

function FreeKickGame({
  onFinish,
}: {
  onFinish: (goals: number, coins: number) => void;
}) {
  const [shots, setShots] = useState<Array<'g' | 'm' | null>>([
    null,
    null,
    null,
    null,
    null,
  ]);
  const [shotIdx, setShotIdx] = useState(0);
  const [zone, setZone] = useState<FreeKickZone>('left90');
  const [won, setWon] = useState(0);
  const [running, setRunning] = useState(false);
  const [powerPos, setPowerPos] = useState(0);
  const [wallJump, setWallJump] = useState(false);
  const [ballState, setBallState] = useState<{
    left: string;
    bottom: string;
    scale: number;
    rotate: number;
  }>({ left: 'calc(50% - 16px)', bottom: '12px', scale: 1, rotate: 0 });
  const [keeperState, setKeeperState] = useState<{
    left: string;
    tilt: number;
  }>({ left: '62%', tilt: 0 });
  const [message, setMessage] = useState('Hedef Köşeyi Seç ve Başla');
  const [popKey, setPopKey] = useState(0);
  const [shakeKey, setShakeKey] = useState(0);
  const [goalFlash, setGoalFlash] = useState(false);

  const posRef = useRef(0);
  const dirRef = useRef(1);
  const speedRef = useRef(1.8);
  const rafRef = useRef<number | null>(null);
  const lastActionAtRef = useRef(0);
  const finishedRef = useRef(false);

  useEffect(() => {
    if (!running) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      return;
    }

    const tick = () => {
      posRef.current += dirRef.current * speedRef.current;
      if (posRef.current >= 100 || posRef.current <= 0) {
        posRef.current = Math.max(0, Math.min(100, posRef.current));
        dirRef.current *= -1;
      }
      setPowerPos(posRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [running]);

  const resetGame = () => {
    sfx.click();
    finishedRef.current = false;
    setShots([null, null, null, null, null]);
    setShotIdx(0);
    setWon(0);
    setRunning(false);
    setWallJump(false);
    posRef.current = 0;
    dirRef.current = 1;
    speedRef.current = 1.8;
    setPowerPos(0);
    setBallState({
      left: 'calc(50% - 16px)',
      bottom: '12px',
      scale: 1,
      rotate: 0,
    });
    setKeeperState({ left: '62%', tilt: 0 });
    setMessage('Hedef Köşeyi Seç ve Başla');
    setGoalFlash(false);
  };

  const handleAction = () => {
    const now = performance.now();
    if (now - lastActionAtRef.current < 150) return;
    lastActionAtRef.current = now;

    if (shotIdx >= 5) {
      resetGame();
      return;
    }

    if (!running) {
      sfx.click();
      setBallState({
        left: 'calc(50% - 16px)',
        bottom: '12px',
        scale: 1,
        rotate: 0,
      });
      setKeeperState({ left: '62%', tilt: 0 });
      setWallJump(false);
      setGoalFlash(false);
      setMessage('Falso Gücünü Ayarla!');
      setRunning(true);
      return;
    }

    setRunning(false);
    sfx.kick();
    setWallJump(true);

    const p = posRef.current;
    // Sweet spot around 58..80 (top corner curl), 45..88 decent, <25 hits wall, >90 sails over crossbar
    const tooWeak = p < 26;
    const tooStrong = p > 88;
    const inSweetSpot = p >= 52 && p <= 80;
    const inMedium = !tooWeak && !tooStrong && !inSweetSpot;

    const targetX = zone === 'left90' ? 18 : zone === 'center' ? 50 : 82;
    let isGoal = false;
    let failReason = '';

    if (tooWeak) {
      failReason = 'BARAJDAN DÖNDÜ!';
    } else if (tooStrong) {
      failReason = 'ÜSTTEN AUT!';
    } else if (inSweetSpot) {
      isGoal = true;
    } else if (inMedium) {
      isGoal = zone === 'center' ? Math.random() < 0.45 : Math.random() < 0.65;
      if (!isGoal) failReason = 'KALECİ ÇIKARDI!';
    }

    if (tooWeak) {
      setBallState({
        left: 'calc(44% - 16px)',
        bottom: '84px',
        scale: 0.78,
        rotate: -180,
      });
    } else if (tooStrong) {
      setBallState({
        left: `calc(${targetX}% - 16px)`,
        bottom: '225px',
        scale: 0.56,
        rotate: zone === 'left90' ? -420 : 420,
      });
    } else {
      setBallState({
        left: `calc(${targetX}% - 16px)`,
        bottom: zone === 'center' ? '145px' : '172px',
        scale: 0.62,
        rotate: zone === 'left90' ? -360 : zone === 'right90' ? 360 : 180,
      });
    }

    const keeperDive = isGoal
      ? zone === 'left90'
        ? 72
        : 30
      : targetX;
    setKeeperState({
      left: `${keeperDive}%`,
      tilt: keeperDive < 50 ? -38 : 38,
    });

    const isCorner = zone !== 'center';
    const reward = isGoal ? (isCorner ? 30 : 20) : 0;

    if (isGoal) {
      window.setTimeout(() => {
        sfx.goal();
        setGoalFlash(true);
        setShakeKey((k) => k + 1);
      }, 170);
    } else {
      window.setTimeout(() => sfx.save(), 170);
    }

    const nextWon = won + reward;
    setWon(nextWon);
    setMessage(
      isGoal
        ? isCorner
          ? `DOKSANA! +${reward}`
          : `GOL! +${reward}`
        : failReason,
    );
    setPopKey((k) => k + 1);

    const updated = [...shots];
    updated[shotIdx] = isGoal ? 'g' : 'm';
    setShots(updated);

    const nextIdx = shotIdx + 1;
    setShotIdx(nextIdx);
    speedRef.current += 0.35;

    if (nextIdx >= 5 && !finishedRef.current) {
      finishedRef.current = true;
      const goalsScored = updated.filter((s) => s === 'g').length;
      onFinish(goalsScored, Math.min(MAX_FREEKICK_RUN_AP, nextWon));
    }
  };

  return (
    <div key={shakeKey} className={shakeKey > 0 ? 'animate-shake' : ''}>
      {/* Header */}
      <div className="game-panel rounded-2xl px-4 py-3 mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-[34px] leading-none text-white m-0">
            Serbest Vuruş · Baraj &amp; Falso
          </h2>
          <div className="text-xs text-[#8fb0a0] mt-0.5">
            Kaleye köşe seç, barajın üstünden 90&apos;a gönder (+30)!
          </div>
        </div>

        <div className="bg-black/40 border border-white/15 rounded-xl px-3 py-1.5 shrink-0">
          <CurrencyValue
            amount={won}
            prefix="+"
            size="sm"
            className="text-[#ffd24a] text-base"
          />
        </div>
      </div>

      {/* Arena */}
      <div className="relative rounded-2xl overflow-hidden border border-white/15 bg-[#061016] shadow-[0_24px_60px_rgba(0,0,0,0.75)]">
        <div
          className="relative h-[265px] sm:h-[290px] flex flex-col justify-end overflow-hidden"
          style={{
            background:
              'radial-gradient(circle at 25% 10%, rgba(160,220,255,0.22), transparent 38%), radial-gradient(circle at 75% 10%, rgba(160,220,255,0.22), transparent 38%), linear-gradient(180deg, #07121c 0%, #0b2220 52%, #0b5a36 52%, #074428 100%)',
          }}
        >
          {/* Goal Frame with Clickable Aim Targets */}
          <div
            className={`relative mx-auto w-[86%] max-w-[460px] h-[132px] mb-[82px] border-[5px] border-b-0 border-white/95 rounded-t-md transition-all duration-200 ${
              goalFlash
                ? 'shadow-[0_0_40px_rgba(63,220,138,0.65)] bg-emerald-400/15'
                : 'bg-black/25'
            }`}
          >
            <div
              className="absolute inset-0 opacity-30 pointer-events-none"
              style={{
                backgroundImage:
                  'linear-gradient(45deg, rgba(255,255,255,0.25) 1px, transparent 1px), linear-gradient(-45deg, rgba(255,255,255,0.25) 1px, transparent 1px)',
                backgroundSize: '14px 14px',
              }}
            />

            {/* Interactive Aim Bullseyes */}
            {(
              [
                { id: 'left90', label: '90', left: '16%', top: '26%' },
                { id: 'center', label: 'Orta', left: '50%', top: '34%' },
                { id: 'right90', label: '90', left: '84%', top: '26%' },
              ] as const
            ).map((t) => {
              const active = zone === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={running}
                  onClick={() => {
                    sfx.click();
                    setZone(t.id);
                  }}
                  style={{ left: t.left, top: t.top }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full border-2 flex items-center justify-center text-[10px] font-bold transition-all ${
                    active
                      ? 'border-[#ffd24a] bg-[#ffd24a]/30 text-[#ffd24a] scale-115 shadow-[0_0_16px_rgba(255,210,74,0.65)]'
                      : 'border-white/40 bg-black/35 text-white/75 hover:border-white'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}

            {/* Keeper */}
            <div
              className="absolute bottom-0 w-[56px] h-[74px] -translate-x-1/2 transition-all duration-300 delay-100"
              style={{
                left: keeperState.left,
                transform: `translateX(-50%) rotate(${keeperState.tilt}deg)`,
              }}
            >
              <svg viewBox="0 0 64 82" className="w-full h-full drop-shadow-lg">
                <path
                  d="M12 24 L4 14 M52 24 L60 14"
                  stroke="#38bdf8"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <circle cx="5" cy="13" r="5" fill="#fff" />
                <circle cx="59" cy="13" r="5" fill="#fff" />
                <rect x="16" y="20" width="32" height="34" rx="8" fill="#38bdf8" />
                <circle cx="32" cy="11" r="8" fill="#f3c6a5" />
                <rect x="18" y="54" width="12" height="24" rx="4" fill="#101815" />
                <rect x="34" y="54" width="12" height="24" rx="4" fill="#101815" />
              </svg>
            </div>
          </div>

          {/* 3-Player Defensive Wall */}
          <div
            className={`absolute left-[43%] -translate-x-1/2 bottom-[58px] flex items-end gap-1 z-10 transition-transform duration-200 ${
              wallJump ? '-translate-y-4' : ''
            }`}
          >
            {[0, 1, 2].map((p) => (
              <svg
                key={p}
                viewBox="0 0 32 58"
                className="w-[26px] h-[48px] drop-shadow-md"
              >
                <circle cx="16" cy="8" r="6" fill="#f3c6a5" />
                <rect x="6" y="15" width="20" height="24" rx="5" fill="#e5534b" />
                <rect x="8" y="39" width="7" height="17" rx="3" fill="#111827" />
                <rect x="17" y="39" width="7" height="17" rx="3" fill="#111827" />
              </svg>
            ))}
          </div>

          {/* Free-kick Arc */}
          <div className="absolute bottom-[18px] inset-x-0 border-t border-white/25 pointer-events-none" />
          <div
            className="absolute w-[32px] h-[32px] transition-all duration-400 ease-out z-20"
            style={{
              left: ballState.left,
              bottom: ballState.bottom,
              transform: `scale(${ballState.scale}) rotate(${ballState.rotate}deg)`,
            }}
          >
            <FootballSvg />
          </div>
        </div>

        {/* Controls */}
        <div className="p-5 bg-[#081711] border-t border-white/10">
          <div
            key={popKey}
            className={`animate-pop h-[42px] flex items-center justify-center font-display text-[30px] tracking-wide ${
              message.startsWith('GOL') || message.startsWith('DOKSANA')
                ? 'text-[#3fdc8a]'
                : message.includes('BARAJ') ||
                    message.includes('AUT') ||
                    message.includes('ÇIKARDI')
                  ? 'text-[#e5534b]'
                  : 'text-white'
            }`}
          >
            {message}
          </div>

          {/* Zone Quick Buttons */}
          <div className="grid grid-cols-3 gap-2 my-2.5">
            {(
              [
                { id: 'left90', label: 'Sol Üst 90 (+30)' },
                { id: 'center', label: 'Orta Şut (+20)' },
                { id: 'right90', label: 'Sağ Üst 90 (+30)' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                disabled={running}
                onClick={() => {
                  sfx.click();
                  setZone(btn.id);
                }}
                className={`py-2 px-2 rounded-xl text-[11px] font-semibold border transition-colors ${
                  zone === btn.id
                    ? 'bg-[#ffd24a]/20 border-[#ffd24a] text-[#ffd24a]'
                    : 'bg-white/[0.04] border-white/10 text-[#8fb0a0] hover:text-white'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          {/* Power & Curve Bar (sweet spot 52-80%) */}
          <div className="relative h-[22px] rounded-full my-3 overflow-hidden border border-white/15 bg-black/50 shadow-inner">
            <div
              className="absolute inset-y-0 bg-red-600/55"
              style={{ left: '0%', width: '26%' }}
            />
            <div
              className="absolute inset-y-0 bg-amber-500/45"
              style={{ left: '26%', width: '26%' }}
            />
            <div
              className="absolute inset-y-0 bg-emerald-500/80"
              style={{ left: '52%', width: '28%' }}
            />
            <div
              className="absolute inset-y-0 bg-amber-500/45"
              style={{ left: '80%', width: '8%' }}
            />
            <div
              className="absolute inset-y-0 bg-red-600/55"
              style={{ left: '88%', width: '12%' }}
            />
            <i
              className="absolute top-0 bottom-0 w-2.5 rounded bg-white shadow-[0_0_10px_#fff]"
              style={{ left: `calc(${powerPos}% - 5px)` }}
            />
          </div>

          <div className="flex justify-between text-[10px] text-[#8fb0a0] mb-3 px-1">
            <span>Baraj Riski</span>
            <span className="text-emerald-400 font-semibold">Altın Falso Bölgesi</span>
            <span>Aut Riski</span>
          </div>

          <div className="flex gap-2.5 justify-center mb-4">
            {shots.map((s, idx) => (
              <div
                key={idx}
                className={`w-7 h-7 rounded-full border flex items-center justify-center text-xs font-bold transition-all ${
                  s === 'g'
                    ? 'bg-[#1f9d5f] border-emerald-300 text-white scale-110'
                    : s === 'm'
                      ? 'bg-[#e5534b] border-red-300 text-white scale-105'
                      : idx === shotIdx
                        ? 'bg-white/10 border-[#ffd24a] text-[#ffd24a]'
                        : 'bg-white/5 border-white/15 text-white/40'
                }`}
              >
                {s === 'g' ? '✓' : s === 'm' ? '✕' : idx + 1}
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={handleAction}
            className="w-full py-3.5 rounded-2xl font-display text-[34px] leading-none game-btn-gold min-h-[58px] active:scale-[0.98] transition-transform flex items-center justify-center gap-3"
          >
            {shotIdx >= 5 ? (
              <>
                <span>TEKRAR OYNA</span>
                <span className="text-[24px] inline-flex items-center gap-1">
                  (+
                  <CurrencyValue amount={won} size="sm" />)
                </span>
              </>
            ) : running ? (
              'FALSOYU VUR!'
            ) : shotIdx === 0 ? (
              'BAŞLA'
            ) : (
              'SIRADAKİ FRİKİK'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function KeepyUppyGame({
  onFinish,
}: {
  onFinish: (streak: number, coins: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const [phase, setPhase] = useState<'ready' | 'playing' | 'over'>('ready');
  const [juggles, setJuggles] = useState(0);
  const [runCoins, setRunCoins] = useState(0);
  const [bestStreak, setBestStreak] = useState<number>(() => {
    try {
      const val = Number(localStorage.getItem(JUGGLE_BEST_KEY) || 0);
      return Number.isFinite(val) ? Math.max(0, Math.min(MAX_JUGGLE_RUN_STREAK, Math.floor(val))) : 0;
    } catch {
      return 0;
    }
  });

  const engineRef = useRef({
    running: false,
    finished: false,
    lastTapAt: 0,
    x: 200,
    y: 120,
    vx: 0,
    vy: 0,
    angle: 0,
    va: 0,
    radius: 26,
    juggles: 0,
    coins: 0,
    bonus: null as { x: number; y: number; ttl: number } | null,
    floating: [] as Array<{ x: number; y: number; text: string; alpha: number }>,
  });

  const startRun = useCallback(() => {
    sfx.click();
    const canvas = canvasRef.current;
    const width = canvas ? canvas.clientWidth : 400;
    const e = engineRef.current;
    e.running = true;
    e.finished = false;
    e.lastTapAt = 0;
    e.x = width / 2;
    e.y = 100;
    e.vx = (Math.random() - 0.5) * 2.2;
    e.vy = -6.5;
    e.angle = 0;
    e.va = 0.04;
    e.juggles = 0;
    e.coins = 0;
    e.bonus = null;
    e.floating = [];
    setJuggles(0);
    setRunCoins(0);
    setPhase('playing');
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const drawFrame = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const floorY = h - 22;
      const e = engineRef.current;

      // Update physics if playing
      if (e.running) {
        const gravity = 0.34 + Math.min(0.16, e.juggles * 0.004);
        e.vy += gravity;
        e.x += e.vx;
        e.y += e.vy;
        e.angle += e.va;

        if (e.x - e.radius < 8) {
          e.x = 8 + e.radius;
          e.vx = Math.abs(e.vx) * 0.85;
          e.va *= -0.8;
        } else if (e.x + e.radius > w - 8) {
          e.x = w - 8 - e.radius;
          e.vx = -Math.abs(e.vx) * 0.85;
          e.va *= -0.8;
        }

        if (e.y - e.radius < 8) {
          e.y = 8 + e.radius;
          e.vy = Math.abs(e.vy) * 0.6;
        }

        // Golden bonus star collision
        if (e.bonus) {
          e.bonus.ttl -= 1;
          const distBonus = Math.hypot(e.x - e.bonus.x, e.y - e.bonus.y);
          if (distBonus < e.radius + 16) {
            e.coins = Math.min(MAX_JUGGLE_RUN_AP, e.coins + 10);
            setRunCoins(e.coins);
            sfx.coin();
            e.floating.push({
              x: e.bonus.x,
              y: e.bonus.y,
              text: e.coins >= MAX_JUGGLE_RUN_AP ? 'MAX' : '+10 BONUS',
              alpha: 1,
            });
            e.bonus = null;
          } else if (e.bonus.ttl <= 0) {
            e.bonus = null;
          }
        }

        // Turf drop check
        if (e.y + e.radius >= floorY && !e.finished) {
          e.y = floorY - e.radius;
          e.running = false;
          e.finished = true;
          setPhase('over');
          if (e.coins > 0) {
            sfx.goal();
          } else {
            sfx.save();
          }
          const finalStreak = Math.min(MAX_JUGGLE_RUN_STREAK, e.juggles);
          const finalCoins = Math.min(MAX_JUGGLE_RUN_AP, e.coins);
          setBestStreak((prevBest) => {
            const nextBest = Math.max(prevBest, finalStreak);
            try {
              localStorage.setItem(JUGGLE_BEST_KEY, String(nextBest));
            } catch {
              // ignore
            }
            return nextBest;
          });
          onFinishRef.current(finalStreak, finalCoins);
        }
      }

      // Draw Stadium Night Sky & Turf
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
      skyGrad.addColorStop(0, '#07121c');
      skyGrad.addColorStop(0.76, '#0b2220');
      skyGrad.addColorStop(0.76, '#0b5a36');
      skyGrad.addColorStop(1, '#074428');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // Spotlight glow
      const glow = ctx.createRadialGradient(w / 2, 20, 10, w / 2, 90, w * 0.65);
      glow.addColorStop(0, 'rgba(160, 225, 255, 0.16)');
      glow.addColorStop(1, 'rgba(160, 225, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // Pitch ground line
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, floorY);
      ctx.lineTo(w, floorY);
      ctx.stroke();

      // Ball ground shadow
      const shadowScale = Math.max(0.25, 1 - (floorY - e.y) / 280);
      ctx.fillStyle = `rgba(0,0,0,${0.45 * shadowScale})`;
      ctx.beginPath();
      ctx.ellipse(
        e.x,
        floorY + 5,
        e.radius * shadowScale,
        6 * shadowScale,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      // Golden bonus target
      if (e.bonus) {
        const pulse = 1 + Math.sin(Date.now() * 0.01) * 0.12;
        ctx.save();
        ctx.translate(e.bonus.x, e.bonus.y);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = 'rgba(255, 210, 74, 0.22)';
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd24a';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1b1500';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', 0, 1);
        ctx.restore();
      }

      // Draw Football
      const bx = e.running || phase === 'over' ? e.x : w / 2;
      const by = e.running || phase === 'over' ? e.y : h * 0.44;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(e.angle);

      ctx.fillStyle = '#f5f7f8';
      ctx.strokeStyle = '#1b1f23';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Center pentagon
      ctx.fillStyle = '#1b1f23';
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
        const px = Math.cos(a) * 10;
        const py = Math.sin(a) * 10;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      // Seams
      ctx.strokeStyle = '#1b1f23';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 5; i++) {
        const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
        ctx.lineTo(Math.cos(a) * e.radius, Math.sin(a) * e.radius);
        ctx.stroke();
      }
      ctx.restore();

      // Floating texts
      e.floating = e.floating.filter((f) => f.alpha > 0.03);
      for (const f of e.floating) {
        f.y -= 1.1;
        f.alpha *= 0.94;
        ctx.fillStyle = `rgba(255, 210, 74, ${f.alpha})`;
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(f.text, f.x, f.y);
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [phase]);

  const handleCanvasTap = (evt: React.PointerEvent<HTMLCanvasElement>) => {
    const e = engineRef.current;
    if (!e.running) {
      startRun();
      return;
    }

    const now = performance.now();
    if (now - e.lastTapAt < 110) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const tx = evt.clientX - rect.left;
    const ty = evt.clientY - rect.top;

    const dx = e.x - tx;
    const dy = e.y - ty;
    const dist = Math.hypot(dx, dy);

    // Generous hitbox around/under the ball
    if (dist <= e.radius + 46) {
      e.lastTapAt = now;
      sfx.kick();
      e.vy = -(8.6 + Math.random() * 1.4);
      e.vx = Math.max(-6.8, Math.min(6.8, (dx / 24) * 2.4 + (Math.random() - 0.5) * 1.2));
      e.va = e.vx * 0.04;
      e.juggles += 1;
      const nextCoins = Math.min(MAX_JUGGLE_RUN_AP, e.coins + 3);
      const added = nextCoins - e.coins;
      e.coins = nextCoins;
      setJuggles(e.juggles);
      setRunCoins(e.coins);

      e.floating.push({
        x: e.x,
        y: e.y - e.radius - 6,
        text: added > 0 ? `+${added}` : 'MAX',
        alpha: 1,
      });

      if (!e.bonus && e.coins < MAX_JUGGLE_RUN_AP && e.juggles % 4 === 0) {
        e.bonus = {
          x: 48 + Math.random() * Math.max(80, rect.width - 96),
          y: 52 + Math.random() * Math.max(60, rect.height * 0.45),
          ttl: 240,
        };
      }
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="game-panel rounded-2xl px-4 py-3 mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-[34px] leading-none text-white m-0">
            Top Sektirme
          </h2>
          <div className="text-xs text-[#8fb0a0] mt-0.5">
            Topa dokunarak havada tut! Her sektirme +3, altın yıldız +10 kazandırır.
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="bg-black/40 border border-white/15 rounded-xl px-3 py-1.5 text-center">
            <div className="text-[10px] text-[#8fb0a0] leading-none">Rekor</div>
            <div className="font-display text-[22px] leading-tight text-white tabular-nums">
              {bestStreak}
            </div>
          </div>
          <div className="bg-black/40 border border-white/15 rounded-xl px-3 py-1.5">
            <CurrencyValue
              amount={runCoins}
              prefix="+"
              size="sm"
              className="text-[#ffd24a] text-base"
            />
          </div>
        </div>
      </div>

      {/* Canvas Arena */}
      <div className="relative rounded-2xl overflow-hidden border border-white/15 bg-[#061016] shadow-[0_24px_60px_rgba(0,0,0,0.75)]">
        <div className="relative h-[340px] sm:h-[380px] select-none">
          <canvas
            ref={canvasRef}
            onPointerDown={handleCanvasTap}
            className="w-full h-full block touch-none cursor-pointer"
          />

          {/* Live Juggle Counter Overlay */}
          <div className="absolute top-3 left-4 pointer-events-none flex items-center gap-2 bg-black/55 backdrop-blur-xs border border-white/15 rounded-full px-3.5 py-1">
            <span className="text-xs text-[#8fb0a0]">Seri:</span>
            <b className="font-display text-[24px] leading-none text-[#ffd24a] tabular-nums">
              {juggles}
            </b>
          </div>

          {phase === 'ready' && (
            <div className="absolute inset-0 bg-black/45 backdrop-blur-[2px] flex flex-col items-center justify-center p-4 text-center">
              <div className="font-display text-[42px] leading-none text-white mb-2">
                Topu Yere Düşürme!
              </div>
              <p className="text-xs sm:text-sm text-white/80 max-w-[320px] mb-5">
                Topun altına veya üstüne dokunarak sektir. Tek seferde 15 sektirmeye
                ulaşırsan haftalık görev de tamamlanır!
              </p>
              <button
                type="button"
                onClick={startRun}
                className="game-btn-gold font-display text-[32px] leading-none px-10 py-3 rounded-2xl min-h-[54px] active:scale-95 transition-transform"
              >
                BAŞLA
              </button>
            </div>
          )}

          {phase === 'over' && (
            <div className="animate-pop absolute inset-0 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center p-4 text-center">
              <div className="text-xs font-bold text-[#ffd24a] uppercase tracking-wider mb-1">
                Oyun Bitti
              </div>
              <div className="font-display text-[46px] leading-none text-white mb-2 tabular-nums">
                {juggles} Sektirme!
              </div>
              <div className="inline-flex items-center gap-2 bg-black/50 border border-[#ffd24a]/40 rounded-full px-4 py-1.5 mb-5">
                <span className="text-xs text-white/80">Kazanılan:</span>
                <CurrencyValue
                  amount={runCoins}
                  prefix="+"
                  size="sm"
                  className="text-[#ffd24a] text-base"
                />
              </div>
              <button
                type="button"
                onClick={startRun}
                className="game-btn-gold font-display text-[32px] leading-none px-9 py-3 rounded-2xl min-h-[54px] active:scale-95 transition-transform"
              >
                TEKRAR OYNA
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function GamesScreen({ onCompleteGame }: GamesScreenProps) {
  const [activeGame, setActiveGame] = useState<MiniGameKind>('penalty');

  const tabs: Array<{
    key: MiniGameKind;
    label: string;
    icon: typeof Trophy;
  }> = [
    { key: 'penalty', label: 'Penaltı Düellosu', icon: Trophy },
    { key: 'freekick', label: 'Serbest Vuruş', icon: Crosshair },
    { key: 'juggle', label: 'Top Sektirme', icon: Flame },
  ];

  return (
    <div className="w-full max-w-[760px] mx-auto px-4 sm:px-8 py-6">
      {/* Arcade Game Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="inline-flex items-center gap-1.5 p-1 game-panel rounded-2xl w-full sm:w-auto overflow-x-auto">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeGame === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  sfx.click();
                  setActiveGame(t.key);
                }}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap min-h-[40px] ${
                  active
                    ? 'bg-[#ffd24a] text-[#1b1500] shadow-sm'
                    : 'text-[#8fb0a0] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#8fb0a0]">
          <Target className="w-3.5 h-3.5 text-[#ffd24a]" />
          <span>Oyunlar günlük &amp; haftalık görevleri ilerletir</span>
        </div>
      </div>

      {activeGame === 'penalty' && (
        <PenaltyGame
          onFinish={(goals, coins) => onCompleteGame('penalty', goals, coins)}
        />
      )}

      {activeGame === 'freekick' && (
        <FreeKickGame
          onFinish={(goals, coins) => onCompleteGame('freekick', goals, coins)}
        />
      )}

      {activeGame === 'juggle' && (
        <KeepyUppyGame
          onFinish={(streak, coins) => onCompleteGame('juggle', streak, coins)}
        />
      )}
    </div>
  );
}
