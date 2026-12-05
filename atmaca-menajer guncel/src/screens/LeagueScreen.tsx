import { Award, Flame, Shield, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ShopTabKey } from '../components/ShopModal';
import { CARDS, getCardById } from '../data/cards';
import { BADGE_CATALOG } from '../engine/economy';
import type { OnlineTeamRecord } from '../engine/firebase';
import {
  buildCupTeams,
  buildTeamsForLeague,
  computeCupSeason,
  computeLeagueSeason,
  DAY_MS,
  enrichMatchEvents,
  EPOCH,
  getDayNumber,
  getDayOvrFromHistory,
  getLeagueMatchesForDay,
  GROUP_LABELS,
  LEAGUE_TIERS,
  SEASON_DAYS,
} from '../engine/league';
import { sfx } from '../engine/sound';
import {
  getAvailability,
  getCampOvrBonus,
  getCategoryOvr,
  getPlayerStatus,
} from '../engine/state';
import type { CompetitionCategory, GameState, LeagueTier, SimMatch } from '../types';

interface LeagueScreenProps {
  state: GameState;
  live: boolean;
  onlineTeams: Record<string, OnlineTeamRecord>;
  meId: string | null;
  onAdvanceTestDay: () => void;
  onOpenShop: (tab: ShopTabKey) => void;
}

type LeagueTab = 'standings' | 'scores' | 'discipline' | 'prestige';

function TeamCrest({ name, isMe }: { name: string; isMe?: boolean }) {
  const letters = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <span
      className={`w-6 h-6 rounded-md text-[10px] font-extrabold inline-flex items-center justify-center shrink-0 border ${
        isMe
          ? 'bg-[#006b3f] border-[#ffd24a] text-[#ffd24a]'
          : 'bg-white/10 border-white/15 text-white/80'
      }`}
    >
      {letters || 'AT'}
    </span>
  );
}

export function LeagueScreen({
  state,
  live,
  onlineTeams,
  meId,
  onAdvanceTestDay,
  onOpenShop,
}: LeagueScreenProps) {
  const [comp, setComp] = useState<CompetitionCategory>('lig');
  const [windowTab, setWindowTab] = useState<LeagueTab>('standings');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [scoresScope, setScoresScope] = useState<'mine' | 'all'>('mine');
  const [scoresLimit, setScoresLimit] = useState<number>(24);
  const [viewTier, setViewTier] = useState<LeagueTier>(state.leagueTier);
  const [viewGroup, setViewGroup] = useState<number>(state.leagueGroup);

  useEffect(() => {
    setViewTier(state.leagueTier);
    setViewGroup(state.leagueGroup);
  }, [state.leagueTier, state.leagueGroup]);

  const dn = getDayNumber(state.off);
  const myLigOvr = getCategoryOvr(state, 'lig', dn);
  const myKupaOvr = getCategoryOvr(state, 'kupa', dn);
  const campBonus = getCampOvrBonus(state.shop, dn);

  const viewMeta = LEAGUE_TIERS[viewTier];
  const meInViewedTier =
    viewTier === state.leagueTier && (!viewMeta.hasGroups || viewGroup === state.leagueGroup);

  const ligTeams = buildTeamsForLeague(
    state.name,
    myLigOvr,
    viewTier,
    viewGroup,
    meInViewedTier,
    onlineTeams,
    meId,
  );
  const ligMeIndex = ligTeams.findIndex((t) => t.me);
  const league = computeLeagueSeason(
    ligTeams,
    state.off,
    viewTier,
    viewGroup,
    meInViewedTier ? state.dayOvrHistory : undefined,
    meInViewedTier ? myLigOvr : undefined,
  );

  const cupTeams = buildCupTeams(state.name, myKupaOvr, onlineTeams, meId);
  const cupMeIndex = cupTeams.findIndex((t) => t.me);
  const cup = computeCupSeason(cupTeams, state.off, state.dayKupaOvrHistory, myKupaOvr);

  const ms = Math.max(0, EPOCH + dn * DAY_MS - (Date.now() + state.off * DAY_MS));
  const cd = `${Math.floor(ms / 36e5)} sa ${Math.floor((ms % 36e5) / 6e4)} dk`;

  const myRank = ligMeIndex >= 0 ? league.table.findIndex((x) => x.i === ligMeIndex) : -1;

  const ligMatchesToday: SimMatch[] = [];
  if (league.dayInSeason > 0) {
    const todayLockedOvr = meInViewedTier
      ? getDayOvrFromHistory(state.dayOvrHistory, league.dayAbs, myLigOvr)
      : undefined;
    const allDayMatches = getLeagueMatchesForDay(
      ligTeams,
      league.dayAbs,
      viewTier,
      viewGroup,
      todayLockedOvr,
    );
    if (scoresScope === 'mine' && ligMeIndex >= 0) {
      allDayMatches.forEach((m) => {
        if (m.h === ligMeIndex || m.a === ligMeIndex) {
          ligMatchesToday.push(m);
        }
      });
    } else {
      ligMatchesToday.push(...allDayMatches);
    }
  }

  const cupMatchesToday = cup.todayMatches;
  const displayedMatches = comp === 'lig' ? ligMatchesToday : cupMatchesToday;
  const activeTeams = comp === 'lig' ? ligTeams : cupTeams;
  const activeMeIndex = comp === 'lig' ? ligMeIndex : cupMeIndex;

  const ownedIds = CARDS.filter((c) => (state.cards[c.id] || 0) > 0).map((c) => c.id);
  const disciplinaryList = ownedIds
    .map((id) => {
      const card = getCardById(id);
      if (!card) return null;
      const st = getPlayerStatus(state.status, id);
      const ligAvail = getAvailability(id, 'lig', dn, state.status);
      const kupaAvail = getAvailability(id, 'kupa', dn, state.status);
      const score =
        (ligAvail.blocked ? 100 : 0) +
        (kupaAvail.blocked ? 80 : 0) +
        st.ligY * 10 +
        st.kupaY * 10;
      return { card, st, ligAvail, kupaAvail, score };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null && item.score > 0)
    .sort((a, b) => b.score - a.score);

  const activeAlerts = [...state.dayAlerts].reverse().slice(0, 14);

  const orderedGroups = [...cup.groups].sort((a, b) => {
    const aHasMe = a.teamIndices.includes(cupMeIndex) ? 0 : 1;
    const bHasMe = b.teamIndices.includes(cupMeIndex) ? 0 : 1;
    return aHasMe - bHasMe;
  });

  const activeDivisionTitle = viewMeta.hasGroups
    ? `${viewMeta.name} · ${GROUP_LABELS[viewGroup]}`
    : viewMeta.name;

  return (
    <div className="w-full max-w-[1100px] mx-auto px-4 sm:px-8 py-6">
      {/* Competition Header Banner */}
      <div className="game-panel rounded-2xl p-4 sm:p-5 mb-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className={`w-12 h-12 rounded-xl flex items-center justify-center border shrink-0 ${
              comp === 'lig'
                ? 'bg-emerald-500/15 border-emerald-400/35 text-[#ffd24a]'
                : 'bg-sky-500/15 border-sky-400/35 text-[#ffd24a]'
            }`}
          >
            {comp === 'lig' ? (
              <Trophy className="w-6 h-6" />
            ) : (
              <Shield className="w-6 h-6" />
            )}
          </div>

          <div>
            <h2 className="font-display text-[32px] sm:text-[40px] leading-none text-white m-0">
              {comp === 'lig' ? activeDivisionTitle : 'Atmaca Kupası'}
            </h2>
            <p className="text-xs sm:text-sm text-[#8fb0a0] mt-1">
              {live ? 'Online Lig' : 'Yerel Sezon'} · Sezon {league.seasonIndex + 1}, Gün{' '}
              {league.dayInSeason}/{SEASON_DAYS} · Sonraki maç: {cd}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onOpenShop('camp');
            }}
            className="inline-flex items-center gap-1.5 border border-[#ffd24a]/40 bg-black/35 hover:bg-black/55 text-[#ffd24a] font-semibold px-3.5 py-2 rounded-full text-xs min-h-[42px] transition-colors"
          >
            <Flame className="w-3.5 h-3.5" />
            <span>{campBonus > 0 ? `Kamp: +${campBonus} OVR` : 'Günlük Kamp'}</span>
          </button>
          <button
            type="button"
            onClick={onAdvanceTestDay}
            className="game-btn-gold font-bold px-4 py-2 rounded-full text-xs sm:text-sm min-h-[42px] active:scale-95 transition-transform"
          >
            +1 Gün Simüle Et
          </button>
        </div>
      </div>

      {/* Multi-Tier League Selector (when in Lig mode) */}
      {comp === 'lig' && (
        <div className="game-panel rounded-2xl p-3 mb-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {([0, 1, 2, 3] as LeagueTier[]).map((t) => {
                const meta = LEAGUE_TIERS[t];
                const isSelected = viewTier === t;
                const isMineTier = state.leagueTier === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      sfx.click();
                      setViewTier(t);
                      if (t === 3 && state.leagueTier === 3) {
                        setViewGroup(state.leagueGroup);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-[#ffd24a] text-[#1b1500]'
                        : 'bg-white/5 text-[#8fb0a0] hover:text-white'
                    }`}
                  >
                    <span>{meta.shortName}</span>
                    {isMineTier && (
                      <span
                        className={`text-[9px] px-1.5 py-0.2 rounded-full font-bold ${
                          isSelected
                            ? 'bg-[#1b1500]/15 text-[#1b1500]'
                            : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        Kulübün
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="text-[11px] text-[#8fb0a0]">
              {viewMeta.promoCount > 0 ? `İlk ${viewMeta.promoCount} Yükselir` : 'Zirve Ligi'}
              {viewMeta.relegCount > 0 ? ` · Son ${viewMeta.relegCount} Düşer` : ''}
            </div>
          </div>

          {viewMeta.hasGroups && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10">
              {GROUP_LABELS.map((grpLabel, gIdx) => {
                const isMyGrp = state.leagueTier === 3 && state.leagueGroup === gIdx;
                const active = viewGroup === gIdx;
                return (
                  <button
                    key={grpLabel}
                    type="button"
                    onClick={() => {
                      sfx.click();
                      setViewGroup(gIdx);
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#006b3f] text-white border border-[#ffd24a]/60'
                        : 'bg-white/5 text-[#8fb0a0] hover:text-white'
                    }`}
                  >
                    {grpLabel}
                    {isMyGrp ? ' ★' : ''}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Category & Window Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="inline-flex items-center gap-1 p-1 game-panel rounded-full">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setComp('lig');
              setExpandedKey(null);
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
              comp === 'lig'
                ? 'bg-[#006b3f] text-white shadow'
                : 'text-[#8fb0a0] hover:text-white'
            }`}
          >
            Lig
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setComp('kupa');
              setExpandedKey(null);
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
              comp === 'kupa'
                ? 'bg-[#00529b] text-white shadow'
                : 'text-[#8fb0a0] hover:text-white'
            }`}
          >
            Kupa (Kadron: {myKupaOvr} OVR)
          </button>
        </div>

        <div className="inline-flex items-center gap-1 p-1 game-panel rounded-xl overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setWindowTab('standings');
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              windowTab === 'standings'
                ? 'bg-[#ffd24a] text-[#1b1500]'
                : 'text-[#8fb0a0] hover:text-white'
            }`}
          >
            {comp === 'lig' ? 'Lig Tablosu' : 'Kupa Tablosu'}
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setWindowTab('scores');
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              windowTab === 'scores'
                ? 'bg-[#ffd24a] text-[#1b1500]'
                : 'text-[#8fb0a0] hover:text-white'
            }`}
          >
            Bugünün Skorları
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setWindowTab('discipline');
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              windowTab === 'discipline'
                ? 'bg-[#ffd24a] text-[#1b1500]'
                : 'text-[#8fb0a0] hover:text-white'
            }`}
          >
            Sakatlık &amp; Ceza
            {disciplinaryList.filter((d) => d.ligAvail.blocked || d.kupaAvail.blocked).length >
              0 && (
              <span className="ml-1.5 inline-block px-1.5 py-0.2 rounded-full bg-red-600 text-white text-[10px]">
                {
                  disciplinaryList.filter(
                    (d) => d.ligAvail.blocked || d.kupaAvail.blocked,
                  ).length
                }
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setWindowTab('prestige');
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              windowTab === 'prestige'
                ? 'bg-[#ffd24a] text-[#1b1500]'
                : 'text-[#8fb0a0] hover:text-white'
            }`}
          >
            Sezon Prestiji
          </button>
        </div>
      </div>

      {/* WINDOW 1: Standings */}
      {windowTab === 'standings' && comp === 'lig' && (
        <div>
          <div className="game-panel overflow-x-auto rounded-2xl">
            <table className="w-full border-collapse text-sm tabular-nums">
              <thead>
                <tr className="text-[#8fb0a0] text-xs border-b border-white/10 bg-black/25">
                  <th className="py-3 px-2 text-center w-10 font-semibold">#</th>
                  <th className="py-3 px-3 text-left font-semibold">Takım</th>
                  <th className="py-3 px-2 text-center font-semibold">O</th>
                  <th className="py-3 px-2 text-center font-semibold">G</th>
                  <th className="py-3 px-2 text-center font-semibold">B</th>
                  <th className="py-3 px-2 text-center font-semibold">M</th>
                  <th className="py-3 px-2 text-center font-semibold">AV</th>
                  <th className="py-3 px-3 text-center font-semibold">P</th>
                </tr>
              </thead>
              <tbody>
                {league.table.map((x, idx) => {
                  const isMe = x.i === ligMeIndex;
                  const promo =
                    league.dayInSeason > 0 &&
                    ((viewMeta.promoCount > 0 && idx < viewMeta.promoCount) ||
                      (viewTier === 0 && idx === 0));
                  const releg =
                    league.dayInSeason > 0 &&
                    viewMeta.relegCount > 0 &&
                    idx >= viewMeta.teamCount - viewMeta.relegCount;
                  return (
                    <tr
                      key={ligTeams[x.i].id}
                      className={`border-t border-white/[0.06] ${
                        isMe ? 'bg-[#006b3f]/45 text-white font-semibold' : ''
                      }`}
                    >
                      <td
                        className={`py-2.5 px-2 text-center font-bold ${
                          idx === 0
                            ? 'text-[#ffd24a]'
                            : idx === 1
                              ? 'text-slate-200'
                              : idx === 2
                                ? 'text-amber-500'
                                : 'text-[#8fb0a0]'
                        } ${
                          promo
                            ? 'shadow-[inset_3px_0_0_#ffd24a]'
                            : releg
                              ? 'shadow-[inset_3px_0_0_#e5534b]'
                              : ''
                        }`}
                      >
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3 text-left">
                        <div className="flex items-center gap-2.5">
                          <TeamCrest name={ligTeams[x.i].name} isMe={isMe} />
                          <span className="truncate">{ligTeams[x.i].name}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-center">{x.o}</td>
                      <td className="py-2.5 px-2 text-center">{x.g}</td>
                      <td className="py-2.5 px-2 text-center">{x.b}</td>
                      <td className="py-2.5 px-2 text-center">{x.m}</td>
                      <td className="py-2.5 px-2 text-center">{x.av}</td>
                      <td className="py-2.5 px-3 text-center font-bold text-white">
                        {x.p}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {meInViewedTier && league.dayInSeason >= SEASON_DAYS && myRank >= 0 && (
            <div className="game-panel rounded-2xl p-4 mt-4 text-center">
              <p className="font-display text-[32px] text-[#ffd24a] m-0">
                {myRank === 0 && viewTier === 0
                  ? 'RİZE SÜPER LİGİ ŞAMPİYONUSUN!'
                  : viewMeta.promoCount > 0 && myRank < viewMeta.promoCount
                    ? 'ÜST LİGE YÜKSELDİN!'
                    : viewMeta.relegCount > 0 &&
                        myRank >= viewMeta.teamCount - viewMeta.relegCount
                      ? 'ALT LİGE DÜŞTÜN'
                      : myRank === 0
                        ? 'GRUP / LİG ŞAMPİYONU!'
                        : 'LİGDE KALDIN'}
              </p>
            </div>
          )}
        </div>
      )}

      {windowTab === 'standings' && comp === 'kupa' && (
        <div className="space-y-6">
          {cup.championIdx !== null && (
            <div className="game-panel rounded-2xl border-[#ffd24a]/45 px-4 py-3.5 text-sm flex items-center gap-3">
              <Trophy className="w-5 h-5 text-[#ffd24a]" />
              <span>
                Kupa Şampiyonu:{' '}
                <b className="text-[#ffd24a]">{cupTeams[cup.championIdx].name}</b>
              </span>
            </div>
          )}

          {cup.knockoutRounds.length > 0 && (
            <div>
              <h3 className="font-display text-[28px] leading-none text-white mb-3">
                Eleme Turları
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {cup.knockoutRounds.map((round) => (
                  <div key={round.label} className="game-panel rounded-2xl p-3.5">
                    <div className="text-xs font-semibold text-[#ffd24a] mb-2">
                      {round.label} · Gün {round.dayInSeason}
                    </div>
                    <div className="space-y-2">
                      {round.matches.map((m, idx) => {
                        const isMine = m.h === cupMeIndex || m.a === cupMeIndex;
                        return (
                          <div
                            key={`${round.label}-${idx}`}
                            className={`flex items-center justify-between text-xs px-2.5 py-2 rounded-lg ${
                              isMine ? 'bg-[#006b3f]/40 font-semibold' : 'bg-white/5'
                            }`}
                          >
                            <span
                              className={`truncate flex-1 ${
                                m.winnerIdx === m.h ? 'text-white' : 'text-[#8fb0a0]'
                              }`}
                            >
                              {cupTeams[m.h].name}
                            </span>
                            <b className="mx-2 font-display text-lg tabular-nums">
                              {m.hg}–{m.ag}
                            </b>
                            <span
                              className={`truncate flex-1 text-right ${
                                m.winnerIdx === m.a ? 'text-white' : 'text-[#8fb0a0]'
                              }`}
                            >
                              {cupTeams[m.a].name}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <h3 className="font-display text-[28px] leading-none text-white mb-3">
              Grup Aşaması (Gün 1–3)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {orderedGroups.map((grp) => (
                <div key={grp.name} className="game-panel rounded-2xl overflow-hidden">
                  <div className="px-3.5 py-2.5 border-b border-white/10 bg-black/25 text-xs font-semibold text-[#ffd24a] flex justify-between">
                    <span>{grp.name}</span>
                    {grp.teamIndices.includes(cupMeIndex) && <span>Senin Grubun</span>}
                  </div>
                  <table className="w-full text-xs tabular-nums border-collapse">
                    <thead>
                      <tr className="text-[#8fb0a0]">
                        <th className="py-1.5 px-2 text-left font-normal">Takım</th>
                        <th className="py-1.5 px-1.5 text-center font-normal">O</th>
                        <th className="py-1.5 px-1.5 text-center font-normal">AV</th>
                        <th className="py-1.5 px-2 text-center font-normal">P</th>
                      </tr>
                    </thead>
                    <tbody>
                      {grp.standings.map((row, idx) => (
                        <tr
                          key={cupTeams[row.i].id}
                          className={`border-t border-white/[0.06] ${
                            row.i === cupMeIndex
                              ? 'bg-[#006b3f]/45 font-semibold text-white'
                              : ''
                          }`}
                        >
                          <td className="py-2 px-2 text-left truncate max-w-[170px]">
                            <span className="text-[#8fb0a0] mr-1.5">{idx + 1}.</span>
                            {cupTeams[row.i].name}
                          </td>
                          <td className="py-2 px-1.5 text-center">{row.o}</td>
                          <td className="py-2 px-1.5 text-center">{row.av}</td>
                          <td className="py-2 px-2 text-center font-bold">{row.p}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* WINDOW 2: Broadcast Match Scoreboards */}
      {windowTab === 'scores' && (
        <div>
          {comp === 'lig' && (
            <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
              <div className="text-sm text-[#8fb0a0]">
                Geçmiş skorlar kilitlidir; bugünkü maç detayları için skora dokun.
              </div>
              <div className="inline-flex gap-1 p-1 game-panel rounded-full">
                {meInViewedTier && (
                  <button
                    type="button"
                    onClick={() => {
                      sfx.click();
                      setScoresScope('mine');
                    }}
                    className={`px-3.5 py-1 rounded-full text-xs font-semibold ${
                      scoresScope === 'mine'
                        ? 'bg-[#ffd24a] text-[#1b1500]'
                        : 'text-[#8fb0a0]'
                    }`}
                  >
                    Kendi Maçların
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setScoresScope('all');
                  }}
                  className={`px-3.5 py-1 rounded-full text-xs font-semibold ${
                    scoresScope === 'all' || !meInViewedTier
                      ? 'bg-[#ffd24a] text-[#1b1500]'
                      : 'text-[#8fb0a0]'
                  }`}
                >
                  Tüm Lig
                </button>
              </div>
            </div>
          )}

          {displayedMatches.length === 0 ? (
            <div className="game-panel rounded-2xl p-7 text-center text-sm text-[#8fb0a0]">
              İlk maç günü henüz oynanmadı. Yukarıdaki <b>+1 Gün Simüle Et</b>{' '}
              butonunu kullanabilirsin.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {displayedMatches.slice(0, scoresLimit).map((m, idx) => {
                  const homeTeam = activeTeams[m.h];
                  const awayTeam = activeTeams[m.a];
                  if (!homeTeam || !awayTeam) return null;
                  const key = `${comp}-${m.h}-${m.a}-${idx}`;
                const isOpen = expandedKey === key;
                const isMine = activeMeIndex >= 0 && (m.h === activeMeIndex || m.a === activeMeIndex);
                const gf = m.h === activeMeIndex ? m.hg : m.ag;
                const ga = m.h === activeMeIndex ? m.ag : m.hg;
                const scoreBg = !isMine
                  ? 'bg-black/45 text-white border-white/10'
                  : gf > ga
                    ? 'bg-emerald-500/20 text-[#3fdc8a] border-emerald-400/35'
                    : gf < ga
                      ? 'bg-red-500/20 text-[#e5534b] border-red-400/35'
                      : 'bg-amber-500/20 text-[#ffd24a] border-amber-400/35';

                const events = enrichMatchEvents(
                  m,
                  activeMeIndex,
                  league.dayAbs,
                  state.dayAlerts,
                );

                return (
                  <div
                    key={key}
                    className={`game-panel rounded-2xl overflow-hidden transition-colors ${
                      isMine ? 'border-emerald-500/35' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        setExpandedKey(isOpen ? null : key);
                      }}
                      className="w-full flex items-center justify-between gap-2 px-3.5 py-3 text-left min-h-[58px]"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <TeamCrest
                          name={homeTeam.name}
                          isMe={m.h === activeMeIndex}
                        />
                        <span className="text-xs sm:text-sm font-medium text-white truncate">
                          {homeTeam.name}
                        </span>
                      </div>

                      <div
                        className={`px-3 py-1 rounded-lg border font-display text-[24px] leading-none shrink-0 tabular-nums ${scoreBg}`}
                      >
                        {m.hg}–{m.ag}
                      </div>

                      <div className="flex items-center justify-end gap-2 min-w-0 flex-1">
                        <span className="text-xs sm:text-sm font-medium text-white truncate text-right">
                          {awayTeam.name}
                        </span>
                        <TeamCrest
                          name={awayTeam.name}
                          isMe={m.a === activeMeIndex}
                        />
                      </div>
                    </button>

                    {isOpen && (
                      <ul className="px-4 pb-3 pt-2 bg-black/30 border-t border-white/10 space-y-1.5 text-xs">
                        {events.length === 0 ? (
                          <li className="text-[#8fb0a0]">Olaysız geçti.</li>
                        ) : (
                          events.map((ev, eIdx) => (
                            <li
                              key={eIdx}
                              className="flex items-start gap-2 text-white/90"
                            >
                              <span className="text-[#8fb0a0] w-7 shrink-0 tabular-nums">
                                {ev.min}’
                              </span>
                              <span
                                className={
                                  ev.kind === 'goal'
                                    ? 'text-emerald-300 font-semibold'
                                    : ev.kind === 'red' || ev.kind === 'injury'
                                      ? 'text-red-300 font-semibold'
                                      : 'text-amber-300'
                                }
                              >
                                {ev.text}
                              </span>
                            </li>
                          ))
                        )}
                      </ul>
                    )}
                  </div>
                );
              })}
              </div>

              {displayedMatches.length > scoresLimit && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      sfx.click();
                      setScoresLimit((n) => n + 30);
                    }}
                    className="border border-white/20 bg-white/5 hover:bg-white/15 text-xs font-semibold text-[#ffd24a] px-5 py-2.5 rounded-full"
                  >
                    Daha Fazla Maç Göster ({displayedMatches.length - scoresLimit} kaldı)
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* WINDOW 3: Injuries & Bans */}
      {windowTab === 'discipline' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="game-panel rounded-2xl p-4 sm:p-5">
            <h3 className="font-display text-[28px] leading-none text-white m-0 mb-1">
              Kadro Sağlığı &amp; Kart Durumu
            </h3>
            <p className="text-xs text-[#8fb0a0] mb-4">
              Kırmızı kart maç cezası verir. Aynı kategoride (Lig veya Kupa) 4 sarı
              kart 1 hafta (7 gün) ceza verir. Sakatlık tüm müsabakaları etkiler.
            </p>

            {disciplinaryList.length === 0 ? (
              <p className="text-sm text-[#8fb0a0] py-4">
                Tüm oyuncuların sağlam ve kart/ceza kaydı temiz.
              </p>
            ) : (
              <div className="divide-y divide-white/10">
                {disciplinaryList.map(({ card, st, ligAvail, kupaAvail }) => (
                  <div key={card.id} className="py-3 flex items-start justify-between gap-3">
                    <div>
                      <div className="font-semibold text-sm text-white">
                        {card.n}{' '}
                        <span className="text-xs text-[#8fb0a0] font-normal">
                          · {card.p}
                        </span>
                      </div>
                      <div className="text-xs text-[#8fb0a0] mt-1 flex flex-wrap gap-x-3 gap-y-1">
                        <span>Lig Sarı: {st.ligY}/4</span>
                        <span>Kupa Sarı: {st.kupaY}/4</span>
                      </div>
                    </div>

                    <div className="text-right text-xs space-y-1 shrink-0">
                      {ligAvail.injured && (
                        <div className="text-red-400 font-semibold">
                          Sakat: {st.injuryReason} ({ligAvail.daysLeft}g)
                        </div>
                      )}
                      {!ligAvail.injured && ligAvail.banned && (
                        <div className="text-red-400 font-semibold">
                          Lig: {st.ligBanReason} ({ligAvail.daysLeft}g)
                        </div>
                      )}
                      {!kupaAvail.injured && kupaAvail.banned && (
                        <div className="text-amber-300 font-semibold">
                          Kupa: {st.kupaBanReason} ({kupaAvail.daysLeft}g)
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="game-panel rounded-2xl p-4 sm:p-5">
            <h3 className="font-display text-[28px] leading-none text-white m-0 mb-1">
              Disiplin ve Sağlık Günlüğü
            </h3>
            <p className="text-xs text-[#8fb0a0] mb-4">
              Maç günlerinde oluşan kart, ceza ve sakatlık kayıtları.
            </p>

            {activeAlerts.length === 0 ? (
              <p className="text-sm text-[#8fb0a0] py-4">
                Henüz kaydedilmiş bir sakatlık veya kart olayı yok.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                {activeAlerts.map((al, i) => (
                  <div
                    key={`${al.dayAbs}-${al.cardId}-${i}`}
                    className="rounded-xl bg-black/30 border border-white/[0.08] px-3 py-2.5 text-xs flex items-start justify-between gap-3"
                  >
                    <span
                      className={
                        al.kind === 'injury' || al.kind === 'red' || al.kind === 'yellow4'
                          ? 'text-red-300 font-semibold'
                          : 'text-amber-200'
                      }
                    >
                      {al.summary}
                    </span>
                    <span className="text-[#8fb0a0] shrink-0 tabular-nums">
                      Gün {(al.dayAbs % SEASON_DAYS) + 1} ·{' '}
                      {al.category === 'lig' ? 'Lig' : 'Kupa'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* WINDOW 4: Season Prestige (Badges & Past Seasons — 0 Extra AP) */}
      {windowTab === 'prestige' && (
        <div className="space-y-6">
          <div className="game-panel rounded-2xl p-4 sm:p-5">
            <div className="flex items-center gap-2.5 mb-1">
              <Award className="w-5 h-5 text-[#ffd24a]" />
              <h3 className="font-display text-[30px] leading-none text-white m-0">
                Kupa &amp; Başarım Rozetleri
              </h3>
            </div>
            <p className="text-xs text-[#8fb0a0] mb-4">
              Her 7 günlük sezon sonunda yükselme/şampiyonluk derecelerine göre kalıcı
              prestij rozetleri kazanırsın (ekonomi dengesi için ekstra AP dağıtmaz).
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {Object.values(BADGE_CATALOG).map((badge) => {
                const earned = state.badges.includes(badge.id);
                return (
                  <div
                    key={badge.id}
                    className={`rounded-2xl p-3.5 border transition-colors ${
                      earned
                        ? 'bg-emerald-950/45 border-[#ffd24a]/55'
                        : 'bg-black/25 border-white/10 opacity-55'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-display text-[22px] leading-none text-white">
                        {badge.title}
                      </span>
                      {earned && (
                        <span className="text-[10px] font-bold bg-[#ffd24a] text-[#1b1500] px-2 py-0.5 rounded-full">
                          KAZANILDI
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#8fb0a0] m-0">{badge.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="game-panel rounded-2xl p-4 sm:p-5">
            <h3 className="font-display text-[30px] leading-none text-white m-0 mb-1">
              Önceki Sezon Sıralama Geçmişi
            </h3>
            <p className="text-xs text-[#8fb0a0] mb-4">
              Tamamlanan sezonlardaki kademe, sıra, yükselme/düşme ve kupa derecelerin.
            </p>

            {state.seasonHistory.length === 0 ? (
              <div className="rounded-xl bg-black/25 border border-white/10 p-6 text-center text-sm text-[#8fb0a0]">
                Henüz tamamlanmış sezon yok. Sezon 7. günün sonunda otomatik olarak
                arşivlenir.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm tabular-nums">
                  <thead>
                    <tr className="text-xs text-[#8fb0a0] border-b border-white/10">
                      <th className="py-2.5 px-3 text-left font-semibold">Sezon</th>
                      <th className="py-2.5 px-3 text-left font-semibold">Kademe</th>
                      <th className="py-2.5 px-3 text-center font-semibold">Sıra</th>
                      <th className="py-2.5 px-3 text-center font-semibold">Puan</th>
                      <th className="py-2.5 px-3 text-center font-semibold">Gol</th>
                      <th className="py-2.5 px-3 text-center font-semibold">Durum</th>
                      <th className="py-2.5 px-3 text-right font-semibold">Kupa</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...state.seasonHistory].reverse().map((rec) => (
                      <tr
                        key={rec.seasonIndex}
                        className="border-t border-white/[0.06]"
                      >
                        <td className="py-2.5 px-3 font-semibold text-white">
                          Sezon {rec.seasonIndex + 1}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-[#8fb0a0]">
                          {rec.tierLabel || 'Rize Ligi'}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-[#ffd24a]">
                          {rec.leagueRank}.
                        </td>
                        <td className="py-2.5 px-3 text-center">{rec.leaguePoints}</td>
                        <td className="py-2.5 px-3 text-center text-[#8fb0a0]">
                          {rec.goalsFor}/{rec.goalsAgainst}
                        </td>
                        <td className="py-2.5 px-3 text-center text-xs font-semibold text-white">
                          {rec.outcomeText}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-emerald-300">
                          {rec.cupReached}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
