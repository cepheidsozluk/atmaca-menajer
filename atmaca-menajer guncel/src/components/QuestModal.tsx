import { Check, ClipboardCheck, Gift, X } from 'lucide-react';
import { useState } from 'react';
import { CurrencyValue } from './CurrencyValue';
import {
  DAILY_QUESTS,
  QuestDef,
  syncQuestBuckets,
  WEEKLY_QUESTS,
} from '../engine/quests';
import { sfx } from '../engine/sound';
import type { GameState } from '../types';

interface QuestModalProps {
  state: GameState;
  onClose: () => void;
  onClaimQuest: (scope: 'daily' | 'weekly', id: string) => void;
  onClaimAll: () => void;
}

export function QuestModal({
  state,
  onClose,
  onClaimQuest,
  onClaimAll,
}: QuestModalProps) {
  const [tab, setTab] = useState<'daily' | 'weekly'>('daily');

  const synced = syncQuestBuckets(state);
  const q = synced.quests;

  const dailyClaimable = DAILY_QUESTS.filter(
    (d) => (q.dailyProgress[d.id] || 0) >= d.target && !q.dailyClaimed[d.id],
  ).length;
  const weeklyClaimable = WEEKLY_QUESTS.filter(
    (w) => (q.weeklyProgress[w.id] || 0) >= w.target && !q.weeklyClaimed[w.id],
  ).length;
  const totalClaimable = dailyClaimable + weeklyClaimable;

  const totalPendingReward =
    DAILY_QUESTS.reduce(
      (sum, d) =>
        (q.dailyProgress[d.id] || 0) >= d.target && !q.dailyClaimed[d.id]
          ? sum + d.reward
          : sum,
      0,
    ) +
    WEEKLY_QUESTS.reduce(
      (sum, w) =>
        (q.weeklyProgress[w.id] || 0) >= w.target && !q.weeklyClaimed[w.id]
          ? sum + w.reward
          : sum,
      0,
    );

  const list: QuestDef[] = tab === 'daily' ? DAILY_QUESTS : WEEKLY_QUESTS;
  const progressMap = tab === 'daily' ? q.dailyProgress : q.weeklyProgress;
  const claimedMap = tab === 'daily' ? q.dailyClaimed : q.weeklyClaimed;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-sheet bg-[#081711] border border-white/15 w-full max-w-[660px] max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.8)] overflow-hidden pb-[env(safe-area-inset-bottom,0px)]">
        {/* Header */}
        <div className="px-5 pt-5 pb-4 border-b border-white/10 bg-[#0b1f17] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-[#ffd24a]/40 flex items-center justify-center text-[#ffd24a] shrink-0">
              <ClipboardCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-[32px] leading-none text-white m-0">
                Görev Merkezi
              </h3>
              <p className="text-xs text-[#8fb0a0] mt-0.5 m-0">
                Gün {q.dailyDay} · Sezon {q.weeklyIdx + 1} · Görevleri tamamla, hızlı kazan!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/15 border border-white/15 flex items-center justify-center text-white/80 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs & Claim All */}
        <div className="px-5 pt-3.5 pb-2 flex flex-wrap items-center justify-between gap-2.5 border-b border-white/5">
          <div className="inline-flex items-center gap-1 p-1 game-panel rounded-full">
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setTab('daily');
              }}
              className={`relative px-4 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                tab === 'daily'
                  ? 'bg-[#ffd24a] text-[#1b1500]'
                  : 'text-[#8fb0a0] hover:text-white'
              }`}
            >
              <span>Günlük Görevler</span>
              {dailyClaimable > 0 && (
                <span
                  className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums ${
                    tab === 'daily'
                      ? 'bg-[#1b1500] text-[#ffd24a]'
                      : 'bg-[#ffd24a] text-[#1b1500]'
                  }`}
                >
                  {dailyClaimable}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                sfx.click();
                setTab('weekly');
              }}
              className={`relative px-4 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                tab === 'weekly'
                  ? 'bg-[#ffd24a] text-[#1b1500]'
                  : 'text-[#8fb0a0] hover:text-white'
              }`}
            >
              <span>Haftalık Görevler</span>
              {weeklyClaimable > 0 && (
                <span
                  className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums ${
                    tab === 'weekly'
                      ? 'bg-[#1b1500] text-[#ffd24a]'
                      : 'bg-[#ffd24a] text-[#1b1500]'
                  }`}
                >
                  {weeklyClaimable}
                </span>
              )}
            </button>
          </div>

          {totalClaimable > 0 && (
            <button
              type="button"
              onClick={onClaimAll}
              className="game-btn-gold text-xs font-bold px-4 py-2 rounded-full inline-flex items-center gap-1.5 min-h-[38px] active:scale-95 transition-transform"
            >
              <Gift className="w-3.5 h-3.5" />
              <span>Tümünü Topla</span>
              <span className="tabular-nums">(+{totalPendingReward})</span>
            </button>
          )}
        </div>

        {/* Quest List */}
        <div className="p-5 overflow-y-auto space-y-3 flex-1">
          {list.map((quest) => {
            const raw = progressMap[quest.id] || 0;
            const current = Math.min(quest.target, raw);
            const pct = Math.min(100, Math.round((current / quest.target) * 100));
            const claimed = !!claimedMap[quest.id];
            const ready = current >= quest.target && !claimed;

            return (
              <div
                key={quest.id}
                className={`rounded-2xl p-4 border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  ready
                    ? 'bg-emerald-950/40 border-[#ffd24a]/55 shadow-[0_0_20px_rgba(255,210,74,0.12)]'
                    : claimed
                      ? 'bg-white/[0.02] border-white/10 opacity-65'
                      : 'game-panel'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-display text-[23px] leading-none text-white m-0">
                      {quest.title}
                    </h4>
                    <span className="text-[11px] font-bold text-[#ffd24a] bg-black/40 border border-[#ffd24a]/30 rounded-full px-2 py-0.5 inline-flex items-center gap-1">
                      <CurrencyValue amount={quest.reward} prefix="+" size="xs" />
                    </span>
                  </div>

                  <p className="text-xs text-[#8fb0a0] mt-1 mb-2.5 m-0">
                    {quest.desc}
                  </p>

                  <div className="flex items-center gap-2.5">
                    <div className="flex-1 h-2 bg-black/50 border border-white/10 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          claimed
                            ? 'bg-emerald-500/60'
                            : ready
                              ? 'bg-[#ffd24a]'
                              : 'bg-emerald-400'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-xs font-bold text-white/85 tabular-nums shrink-0">
                      {current}/{quest.target}
                    </span>
                  </div>
                </div>

                <div className="shrink-0 flex sm:justify-end">
                  {claimed ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-400/25 px-3.5 py-2 rounded-full min-h-[40px]">
                      <Check className="w-3.5 h-3.5" />
                      Alındı
                    </span>
                  ) : ready ? (
                    <button
                      type="button"
                      onClick={() => onClaimQuest(quest.scope, quest.id)}
                      className="game-btn-gold text-xs font-bold px-5 py-2 rounded-full min-h-[40px] active:scale-95 transition-transform whitespace-nowrap"
                    >
                      Ödülü Al
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-[#8fb0a0] bg-white/[0.04] border border-white/10 px-4 py-2 rounded-full min-h-[40px] inline-flex items-center">
                      Devam Ediyor
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Note */}
        <div className="px-5 py-3 bg-[#06120d] border-t border-white/10 text-[11px] text-[#8fb0a0] flex items-center justify-between gap-2">
          <span>
            {tab === 'daily'
              ? 'Günlük görevler her maç günü yenilenir.'
              : 'Haftalık görevler her 7 günlük sezonda yenilenir.'}
          </span>
          <span className="text-white/60 tabular-nums">
            {list.filter((item) => claimedMap[item.id]).length}/{list.length} tamamlandı
          </span>
        </div>
      </div>
    </div>
  );
}
