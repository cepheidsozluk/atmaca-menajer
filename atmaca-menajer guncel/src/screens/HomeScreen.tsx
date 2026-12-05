import {
  BookOpen,
  ChevronRight,
  ClipboardCheck,
  Cloud,
  CloudOff,
  Crown,
  Layers,
  Pencil,
  Shield,
  Sparkles,
  Store,
  Trophy,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { CurrencyIcon, CurrencyValue } from '../components/CurrencyValue';
import { PlayerCard } from '../components/PlayerCard';
import type { ShopTabKey } from '../components/ShopModal';
import { CARDS } from '../data/cards';
import { addApSafely, MAX_AFK_REWARD } from '../engine/antiCheat';
import type { OnlineTeamRecord } from '../engine/firebase';
import {
  buildTeamsForLeague,
  computeLeagueSeason,
  getDayNumber,
  GROUP_LABELS,
  LEAGUE_TIERS,
} from '../engine/league';
import {
  applyQuestEvent,
  countClaimableQuests,
  DAILY_QUESTS,
  syncQuestBuckets,
  WEEKLY_QUESTS,
} from '../engine/quests';
import { sfx } from '../engine/sound';
import {
  getAccruedIncome,
  getAvailability,
  getCampOvrBonus,
  getCategoryOvr,
  getMergeLevel,
  getOvr,
  MAX_MERGES,
} from '../engine/state';
import type { GameState, TabKey } from '../types';

interface HomeScreenProps {
  state: GameState;
  live: boolean;
  onlineTeams: Record<string, OnlineTeamRecord>;
  meId: string | null;
  isSignedIn: boolean;
  onUpdateState: (updater: (prev: GameState) => GameState) => void;
  onNavigate: (tab: TabKey) => void;
  onInspectCard: (cardId: number) => void;
  onResetGame: () => void;
  onOpenQuests: () => void;
  onOpenShop: (tab: ShopTabKey) => void;
  onOpenGuide: () => void;
  onOpenAuth: () => void;
}

export function HomeScreen({
  state,
  live,
  onlineTeams,
  meId,
  isSignedIn,
  onUpdateState,
  onNavigate,
  onInspectCard,
  onResetGame,
  onOpenQuests,
  onOpenShop,
  onOpenGuide,
  onOpenAuth,
}: HomeScreenProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [nameDraft, setNameDraft] = useState(state.name);

  useEffect(() => {
    setNameDraft(state.name);
  }, [state.name]);

  const currentDay = getDayNumber(state.off);
  const myOvr = getCategoryOvr(state, 'lig', currentDay);
  const campBonus = getCampOvrBonus(state.shop, currentDay);

  const tierMeta = LEAGUE_TIERS[state.leagueTier];
  const divisionText = tierMeta.hasGroups
    ? `${tierMeta.shortName} · ${GROUP_LABELS[state.leagueGroup]}`
    : tierMeta.name;

  const teams = buildTeamsForLeague(
    state.name,
    myOvr,
    state.leagueTier,
    state.leagueGroup,
    true,
    onlineTeams,
    meId,
  );
  const league = computeLeagueSeason(
    teams,
    state.off,
    state.leagueTier,
    state.leagueGroup,
    state.dayOvrHistory,
    myOvr,
  );
  const myRank = league.dayInSeason
    ? league.table.findIndex((row) => teams[row.i]?.me) + 1
    : null;
  const filledCount = state.lu.filter((id) => id !== null).length;
  const accrued = getAccruedIncome(state.afk);
  const incomeProgress = Math.min(100, Math.round((accrued / 160) * 100));

  const unavailableStarters = state.lu.filter((id) => {
    if (id === null) return false;
    return getAvailability(id, 'lig', currentDay, state.status).blocked;
  }).length;

  const ownedCards = CARDS.filter((c) => (state.cards[c.id] || 0) > 0).sort(
    (a, b) => getOvr(b, state.merges) - getOvr(a, state.merges),
  );
  const pendingDupes = ownedCards.reduce(
    (acc, c) =>
      acc +
      (getMergeLevel(state.merges, c.id) < MAX_MERGES
        ? state.dupes[c.id] || 0
        : 0),
    0,
  );
  const syncedQuests = syncQuestBuckets(state).quests;
  const claimableQuests = countClaimableQuests(state);
  const dailyDoneCount = DAILY_QUESTS.filter(
    (d) => (syncedQuests.dailyProgress[d.id] || 0) >= d.target,
  ).length;
  const weeklyDoneCount = WEEKLY_QUESTS.filter(
    (w) => (syncedQuests.weeklyProgress[w.id] || 0) >= w.target,
  ).length;

  return (
    <div className="w-full max-w-[1100px] mx-auto pb-8">
      {/* Floodlit Black Sea Stadium Hero HQ */}
      <section className="relative overflow-hidden border-b border-white/15">
        <img
          src="/src/assets/images/stadium_club_hero_1796491141065.jpg"
          alt="Atmaca Stadyumu"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(6,19,14,0.72) 0%, rgba(6,19,14,0.48) 45%, rgba(6,19,14,0.96) 100%), linear-gradient(90deg, rgba(6,19,14,0.88) 0%, rgba(6,19,14,0.35) 65%, rgba(6,19,14,0.65) 100%)',
          }}
        />

        <div className="relative z-10 px-5 pt-14 pb-8 sm:px-8 sm:pt-18 sm:pb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          {/* Club Crest & Manager Nameplate */}
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-[#006b3f] to-[#003c5f] border-2 border-[#ffd24a]/70 shadow-[0_0_24px_rgba(0,107,63,0.6)] flex items-center justify-center shrink-0">
              <Shield className="w-9 h-9 sm:w-10 sm:h-10 text-[#ffd24a]" />
            </div>

            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#ffd24a] tracking-wide mb-1">
                {divisionText} · {state.fm}
              </div>
              <div className="flex items-center gap-2">
                <label className="sr-only" htmlFor="club-name-input">
                  Kulüp adı
                </label>
                <input
                  id="club-name-input"
                  value={nameDraft}
                  maxLength={18}
                  aria-label="Kulüp adı"
                  onChange={(e) => {
                    const val = e.target.value;
                    setNameDraft(val);
                    const trimmed = val.trim();
                    if (trimmed.length > 0) {
                      onUpdateState((prev) => ({ ...prev, name: trimmed }));
                    }
                  }}
                  onBlur={() => {
                    const finalName = nameDraft.trim() || 'Menajer';
                    setNameDraft(finalName);
                    onUpdateState((prev) =>
                      prev.name === finalName ? prev : { ...prev, name: finalName },
                    );
                  }}
                  className="bg-black/45 hover:bg-black/60 focus:bg-black/75 border border-white/20 focus:border-[#ffd24a] rounded-xl px-3 py-1.5 text-white font-display text-[32px] sm:text-[38px] leading-none tracking-wide w-full max-w-[270px] focus:outline-none transition-colors"
                />
                <Pencil className="w-4 h-4 text-white/50 shrink-0 pointer-events-none" />
              </div>
              <div className="text-xs text-[#8fb0a0] mt-1.5 flex items-center gap-2 flex-wrap">
                {state.shop.activeTitle && (
                  <span className="inline-flex items-center gap-1 bg-[#ffd24a]/15 border border-[#ffd24a]/45 text-[#ffd24a] font-semibold px-2 py-0.5 rounded-full text-[11px]">
                    <Crown className="w-3 h-3" />
                    {state.shop.activeTitle}
                  </span>
                )}
                <span>
                  Sezon {league.seasonIndex + 1} ·{' '}
                  {live ? 'Online Lig Aktif' : 'Yerel Sezon Modu'}
                </span>
              </div>
            </div>
          </div>

          {/* Team Overall Shield Gauge */}
          <div className="game-panel rounded-2xl px-5 py-3.5 flex items-center gap-4 self-start sm:self-auto">
            <div>
              <div className="text-[11px] font-semibold text-[#8fb0a0] uppercase tracking-wider">
                Lig Takım Gücü
              </div>
              <div className="text-xs text-white/75 mt-0.5">
                {filledCount}/11 Oyuncu
                {campBonus > 0 ? ` · +${campBonus} Kamp` : ''}
              </div>
            </div>
            <div className="font-display text-[56px] leading-[0.85] text-[#ffd24a] tabular-nums drop-shadow-[0_2px_12px_rgba(255,210,74,0.35)]">
              {myOvr}
            </div>
          </div>
        </div>
      </section>

      {/* Quick Cloud Account + Guide Bar */}
      <section className="px-5 sm:px-8 pt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => {
            sfx.click();
            onOpenAuth();
          }}
          className="game-panel rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-left hover:border-[#ffd24a]/45 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                isSignedIn
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                  : 'bg-white/5 border-white/15 text-[#ffd24a]'
              }`}
            >
              {isSignedIn ? <Cloud className="w-5 h-5" /> : <CloudOff className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white truncate">
                {isSignedIn ? 'Bulut Kaydı Aktif' : 'Hesap Oluştur / Giriş Yap'}
              </div>
              <div className="text-[11px] text-[#8fb0a0] truncate">
                {isSignedIn
                  ? 'İlerlemen Google hesabına otomatik eşitleniyor'
                  : 'İlerlemeni buluta kaydet, yedeklemeye gerek kalmasın'}
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#ffd24a] shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => {
            sfx.click();
            onOpenGuide();
          }}
          className="game-panel rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-left hover:border-[#ffd24a]/45 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-[#ffd24a]/35 flex items-center justify-center text-[#ffd24a] shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white truncate">Menajer Rehberi</div>
              <div className="text-[11px] text-[#8fb0a0] truncate">
                Lig yükselme, kaptanlık, Sv.6 birleştirme ve ekonomi kuralları
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#ffd24a] shrink-0" />
        </button>
      </section>

      {/* Quests + Transfer & Tactical Camp Bar */}
      <section className="px-5 sm:px-8 pt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={onOpenQuests}
          className={`w-full rounded-2xl p-4 sm:px-5 flex items-center justify-between gap-3 text-left transition-all active:scale-[0.99] border ${
            claimableQuests > 0
              ? 'bg-gradient-to-r from-amber-950/55 via-emerald-950/60 to-[#0b1c14] border-[#ffd24a]/60 shadow-[0_0_24px_rgba(255,210,74,0.16)]'
              : 'game-panel hover:border-[#ffd24a]/45'
          }`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-[#ffd24a]/35 flex items-center justify-center text-[#ffd24a] shrink-0">
              <ClipboardCheck className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-display text-[26px] leading-none text-white m-0">
                  Günlük &amp; Haftalık Görevler
                </h3>
                {claimableQuests > 0 && (
                  <span className="bg-[#ffd24a] text-[#1b1500] text-[10px] font-bold px-2 py-0.5 rounded-full tabular-nums">
                    {claimableQuests} Ödül
                  </span>
                )}
              </div>
              <div className="text-xs text-[#8fb0a0] mt-1 tabular-nums truncate">
                Günlük {dailyDoneCount}/{DAILY_QUESTS.length} · Haftalık {weeklyDoneCount}/{WEEKLY_QUESTS.length}
              </div>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-[#ffd24a] shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => {
            sfx.click();
            onOpenShop('transfer');
          }}
          className="game-panel rounded-2xl p-4 sm:px-5 flex items-center justify-between gap-3 text-left hover:border-[#ffd24a]/45 transition-all active:scale-[0.99]"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center text-[#ffd24a] shrink-0">
              <Store className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-[26px] leading-none text-white m-0">
                Transfer Masası &amp; Kamp
              </h3>
              <div className="text-xs text-[#8fb0a0] mt-1 truncate">
                Günlük N/R/SR kartlar, Taktik Kampı ve Prestij Mağazası
              </div>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-[#ffd24a] shrink-0" />
        </button>
      </section>

      {/* Tactile 2x2 Game Command Deck */}
      <section className="px-5 sm:px-8 pt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Tile 1: İlk 11 */}
        <button
          type="button"
          onClick={() => {
            sfx.click();
            onNavigate('kadro');
          }}
          className="game-panel rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4 text-left hover:border-[#ffd24a]/45 transition-all active:scale-[0.99] group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300 shrink-0">
              <Users className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-[28px] leading-none text-white m-0">
                İlk 11 Sahası
              </h3>
              <div className="text-xs text-[#8fb0a0] mt-1 truncate">
                {filledCount}/11 dizili · {state.fm}
                {unavailableStarters > 0 && (
                  <span className="text-red-400 font-semibold">
                    {' '}
                    · {unavailableStarters} sakat/cezalı
                  </span>
                )}
              </div>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-[#8fb0a0] group-hover:text-[#ffd24a] group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        {/* Tile 2: Lig & Kupa */}
        <button
          type="button"
          onClick={() => {
            sfx.click();
            onNavigate('lig');
          }}
          className="game-panel rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4 text-left hover:border-[#ffd24a]/45 transition-all active:scale-[0.99] group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-300 shrink-0">
              <Trophy className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-[28px] leading-none text-white m-0">
                Lig &amp; Kupa · {myRank ? `${myRank}. Sıra` : 'Başlıyor'}
              </h3>
              <div className="text-xs text-[#8fb0a0] mt-1 truncate">
                {divisionText} · Gün {league.dayInSeason}/7
              </div>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-[#8fb0a0] group-hover:text-[#ffd24a] group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        {/* Tile 3: Kulüp Hazinesi (Income) */}
        <div className="game-panel rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0 flex-1">
            <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-[#ffd24a]/30 flex items-center justify-center shrink-0">
              <CurrencyIcon size="lg" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-[28px] leading-none text-white m-0">
                Kulüp Hazinesi
              </h3>
              <div className="text-xs text-[#8fb0a0] mt-1 flex items-center gap-1.5">
                <CurrencyValue amount={accrued} size="xs" className="text-[#ffd24a]" />
                <span>/ 160 birikti</span>
              </div>
              <div className="h-1.5 w-full max-w-[180px] bg-white/10 rounded-full overflow-hidden mt-1.5">
                <div
                  className="h-full bg-[#ffd24a] transition-all duration-300"
                  style={{ width: `${incomeProgress}%` }}
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={accrued <= 0}
            onClick={() => {
              sfx.coin();
              onUpdateState((prev) => {
                const amount = getAccruedIncome(prev.afk);
                if (amount <= 0) return prev;
                return applyQuestEvent(
                  {
                    ...prev,
                    ap: addApSafely(prev.ap, amount, MAX_AFK_REWARD),
                    afk: Date.now(),
                  },
                  [{ id: 'd_economy', amount: 1 }],
                );
              });
            }}
            className="game-btn-gold font-bold text-sm px-5 py-2.5 rounded-full whitespace-nowrap disabled:opacity-35 min-h-[44px] active:scale-95 transition-transform"
          >
            Topla
          </button>
        </div>

        {/* Tile 4: Kart Çekilişi & Koleksiyon */}
        <button
          type="button"
          onClick={() => {
            sfx.click();
            onNavigate(pendingDupes > 0 ? 'kartlar' : 'gacha');
          }}
          className="relative game-panel rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4 text-left hover:border-[#ffd24a]/45 transition-all active:scale-[0.99] group"
        >
          {pendingDupes > 0 && (
            <span className="absolute -top-2 -right-2 min-w-[22px] h-[22px] px-1.5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center border-2 border-[#06130e] shadow-md tabular-nums">
              {pendingDupes}
            </span>
          )}
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-purple-500/15 border border-purple-400/30 flex items-center justify-center text-purple-300 shrink-0">
              {pendingDupes > 0 ? (
                <Layers className="w-6 h-6 text-[#ffd24a]" />
              ) : (
                <Sparkles className="w-6 h-6" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-[28px] leading-none text-white m-0">
                {pendingDupes > 0 ? `${pendingDupes} Dupe Hazır` : 'Kart Çekilişi'}
              </h3>
              <div className="text-xs text-[#8fb0a0] mt-1 truncate">
                {pendingDupes > 0
                  ? 'Kartlarım bölümünden +1 OVR birleştir (Sv.6’ya kadar)'
                  : `${ownedCards.length}/${CARDS.length} Rizespor kartı kulüpte`}
              </div>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-[#8fb0a0] group-hover:text-[#ffd24a] group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>
      </section>

      {/* Cards Strip */}
      <section className="pt-7">
        <div className="px-5 sm:px-8 pb-2 flex items-baseline justify-between gap-3">
          <h2 className="font-display text-[36px] leading-none text-white m-0">
            Takım Yıldızları
          </h2>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onNavigate('kartlar');
            }}
            className="text-xs font-semibold text-[#ffd24a] hover:underline whitespace-nowrap"
          >
            {pendingDupes > 0
              ? `${pendingDupes} Dupe Birleştir ›`
              : 'Tüm Kartları Gör ›'}
          </button>
        </div>
        <div className="flex gap-3.5 overflow-x-auto px-5 sm:px-8 py-3">
          {ownedCards.map((c) => (
            <PlayerCard
              key={c.id}
              card={c}
              merges={state.merges}
              dupesCount={state.dupes[c.id] || 0}
              currentDay={currentDay}
              statusMap={state.status}
              activeFrame={state.shop.activeFrame}
              isCaptain={state.captainId === c.id}
              onClick={() => {
                sfx.click();
                onInspectCard(c.id);
              }}
            />
          ))}
        </div>
      </section>

      {/* Reset Control */}
      <div className="px-5 sm:px-8 pt-5">
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="border border-white/15 px-4 py-2 rounded-full text-xs font-semibold text-[#8fb0a0] hover:text-white hover:border-white/30 min-h-[40px]"
          >
            Kariyeri Sıfırla
          </button>
        ) : (
          <div className="inline-flex items-center gap-2 flex-wrap bg-red-950/40 border border-red-500/30 rounded-2xl px-4 py-2.5">
            <span className="text-xs text-red-100">Tüm ilerleme silinsin mi?</span>
            <button
              type="button"
              onClick={() => {
                setConfirmReset(false);
                onResetGame();
              }}
              className="bg-red-600 hover:bg-red-500 text-white px-4 py-1.5 rounded-full text-xs font-semibold min-h-[36px]"
            >
              Evet, Sıfırla
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="border border-white/15 px-4 py-1.5 rounded-full text-xs font-semibold min-h-[36px]"
            >
              İptal
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
