import {
  Check,
  Crown,
  Flame,
  Lock,
  Palette,
  Shield,
  ShoppingBag,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { RARITY_NAMES } from '../data/cards';
import {
  CAMP_OPTIONS,
  getTransferOffers,
  PRESTIGE_ITEMS,
  syncShopBuckets,
  type TransferOffer,
} from '../engine/economy';
import { getDayNumber } from '../engine/league';
import { sfx } from '../engine/sound';
import {
  getActiveCampIds,
  getCampOvrBonus,
  getMergeLevel,
  getOvr,
  MAX_MERGES,
} from '../engine/state';
import type { GameState } from '../types';
import { CurrencyValue } from './CurrencyValue';

export type ShopTabKey = 'transfer' | 'camp' | 'prestige';

interface ShopModalProps {
  state: GameState;
  initialTab?: ShopTabKey;
  onClose: () => void;
  onBuyTransfer: (offer: TransferOffer) => void;
  onRedeemLegendShards: () => void;
  onBuyCamp: (campId: string) => void;
  onBuyOrEquipPrestige: (itemId: string) => void;
}

export function ShopModal({
  state,
  initialTab = 'transfer',
  onClose,
  onBuyTransfer,
  onRedeemLegendShards,
  onBuyCamp,
  onBuyOrEquipPrestige,
}: ShopModalProps) {
  const [tab, setTab] = useState<ShopTabKey>(initialTab);
  const synced = syncShopBuckets(state);
  const shop = synced.shop;
  const dn = getDayNumber(synced.off);
  const { daily, weekly } = getTransferOffers(synced);
  const activeCamps = getActiveCampIds(shop, dn);
  const activeCampOvr = getCampOvrBonus(shop, dn);

  const renderOfferCard = (offer: TransferOffer) => {
    const purchased =
      offer.scope === 'daily'
        ? !!shop.dailyPurchased[offer.slotKey]
        : !!shop.weeklyPurchased[offer.slotKey];

    const card = offer.card;
    const isMaxedCard = card
      ? (synced.cards[card.id] || 0) > 0 &&
        getMergeLevel(synced.merges, card.id) + (synced.dupes[card.id] || 0) >= MAX_MERGES
      : false;
    const shardsFull = offer.kind === 'legend_shard' && shop.legendShards >= 5;
    const canAfford = synced.ap >= offer.price;
    const disabled = purchased || isMaxedCard || shardsFull || !canAfford;

    return (
      <div
        key={offer.slotKey}
        className={`rounded-2xl p-3.5 border flex items-center justify-between gap-3 ${
          purchased
            ? 'bg-white/[0.02] border-white/10 opacity-60'
            : 'game-panel'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          {card ? (
            <div
              className={`w-12 h-14 rounded-xl r${card.r} text-[#10130f] flex flex-col items-center justify-center shrink-0 shadow`}
            >
              <span className="font-display text-[24px] leading-none tabular-nums">
                {getOvr(card, synced.merges)}
              </span>
              <span className="text-[9px] font-bold">
                {RARITY_NAMES[card.r]}
              </span>
            </div>
          ) : (
            <div className="w-12 h-14 rounded-xl bg-gradient-to-br from-[#ffe58a] to-[#c8921c] text-[#1b1500] flex flex-col items-center justify-center shrink-0 shadow">
              <Sparkles className="w-5 h-5" />
              <span className="text-[9px] font-extrabold mt-0.5 tabular-nums">
                {shop.legendShards}/5
              </span>
            </div>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="font-display text-[24px] leading-none text-white m-0 truncate">
                {offer.title}
              </h4>
              {card && (synced.cards[card.id] || 0) > 0 && (
                <span className="text-[10px] font-semibold bg-white/10 text-[#ffd24a] px-2 py-0.5 rounded-full">
                  +1 Kopya
                </span>
              )}
            </div>
            <p className="text-xs text-[#8fb0a0] mt-1 m-0">{offer.subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={() => onBuyTransfer(offer)}
          className={`shrink-0 px-4 py-2 rounded-full text-xs font-bold min-h-[40px] transition-transform active:scale-95 ${
            purchased
              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-400/25'
              : isMaxedCard || shardsFull
                ? 'bg-white/10 text-white/60'
                : 'game-btn-gold disabled:opacity-35'
          }`}
        >
          {purchased ? (
            <span className="inline-flex items-center gap-1">
              <Check className="w-3.5 h-3.5" /> Alındı
            </span>
          ) : isMaxedCard ? (
            'Sv.6 Dolu'
          ) : shardsFull ? (
            '5/5 Hazır'
          ) : (
            <CurrencyValue amount={offer.price} size="xs" />
          )}
        </button>
      </div>
    );
  };

  // Compute remaining ms until next real day / next 7-day real week reset
  const dayMs = 864e5;
  const epoch = Date.UTC(2026, 11, 5, 18, 0, 0);
  const nowReal = Date.now();
  const realDn = getDayNumber(0);
  const dailyLeftMs = Math.max(0, epoch + realDn * dayMs - nowReal);
  const weeklyEndDay = (shop.weeklyIdx + 1) * 7;
  const weeklyLeftMs = Math.max(0, epoch + weeklyEndDay * dayMs - nowReal);
  const fmtLeft = (ms: number) => {
    const days = Math.floor(ms / dayMs);
    const hrs = Math.floor((ms % dayMs) / 36e5);
    const mins = Math.floor((ms % 36e5) / 6e4);
    return days > 0 ? `${days}g ${hrs}sa` : `${hrs}sa ${mins}dk`;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-sheet bg-[#081711] border border-white/15 w-full max-w-[740px] max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.8)] overflow-hidden pb-[env(safe-area-inset-bottom,0px)]">
        {/* Header */}
        <div className="px-5 pt-5 pb-4 border-b border-white/10 bg-[#0b1f17] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-[#ffd24a]/40 flex items-center justify-center text-[#ffd24a] shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-[32px] leading-none text-white m-0">
                Kulüp Marketi &amp; Kamp
              </h3>
              <p className="text-xs text-[#8fb0a0] mt-0.5 m-0">
                Gün {dn} · Sezon {shop.weeklyIdx + 1} · Denge korumalı harcama merkezi
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="bg-black/45 border border-white/15 rounded-full px-3 py-1">
              <CurrencyValue
                amount={synced.ap}
                size="sm"
                className="text-[#ffd24a] text-sm"
              />
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/15 border border-white/15 flex items-center justify-center text-white/80 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-white/5 flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              { key: 'transfer', label: 'Transfer Masası', icon: ShoppingBag },
              { key: 'camp', label: 'Günlük Kamp', icon: Flame },
              { key: 'prestige', label: 'Prestij & Slotlar', icon: Crown },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  sfx.click();
                  setTab(item.key);
                }}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#ffd24a] text-[#1b1500]'
                    : 'bg-white/5 text-[#8fb0a0] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {/* TAB 1: TRANSFER DESK */}
          {tab === 'transfer' && (
            <>
              <div className="rounded-xl bg-emerald-950/40 border border-emerald-400/25 px-3.5 py-2.5 text-xs text-emerald-100/90 flex items-center justify-between gap-3 flex-wrap">
                <span>
                  SSR ve UR kartlar doğrudan satılmaz, yalnızca Gacha’dan çıkar. Transfer Masası
                  günlük/haftalık <b>N, R, SR</b> ve haftalık <b>Efsane Parçası</b> sunar.
                </span>
              </div>

              {/* Legend Shard Bar */}
              <div className="game-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#ffd24a]" />
                    <span>Efsane Parçası İlerlemesi ({shop.legendShards}/5)</span>
                  </div>
                  <p className="text-xs text-[#8fb0a0] mt-0.5 mb-2 m-0">
                    5 parça tamamlandığında Gacha’dan 1 adet rastgele SSR/UR çağrısı açılır.
                  </p>
                  <div className="flex gap-1.5">
                    {[0, 1, 2, 3, 4].map((idx) => (
                      <span
                        key={idx}
                        className={`h-2 w-8 rounded-full transition-colors ${
                          idx < shop.legendShards ? 'bg-[#ffd24a]' : 'bg-white/15'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {shop.legendShards >= 5 && (
                  <button
                    type="button"
                    onClick={onRedeemLegendShards}
                    className="game-btn-gold text-xs font-bold px-4 py-2.5 rounded-full min-h-[42px] active:scale-95 transition-transform"
                  >
                    5/5 Parça ile SSR/UR Çağır
                  </button>
                )}
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2 mb-2.5">
                  <h4 className="font-display text-[26px] leading-none text-white m-0">
                    Günlük Vitrin (N &amp; R)
                  </h4>
                  <span className="text-[11px] font-semibold text-[#ffd24a] tabular-nums">
                    Yenilenme: {fmtLeft(dailyLeftMs)}
                  </span>
                </div>
                <div className="space-y-2.5">{daily.map(renderOfferCard)}</div>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2 mb-2.5">
                  <h4 className="font-display text-[26px] leading-none text-white m-0">
                    Haftalık Vitrin (SR, Kopya &amp; Efsane Parçası)
                  </h4>
                  <span className="text-[11px] font-semibold text-emerald-300 tabular-nums">
                    Yenilenme: {fmtLeft(weeklyLeftMs)}
                  </span>
                </div>
                <div className="space-y-2.5">{weekly.map(renderOfferCard)}</div>
              </div>
            </>
          )}

          {/* TAB 2: DAILY TACTICAL CAMP */}
          {tab === 'camp' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-amber-950/35 border border-[#ffd24a]/30 px-4 py-3 text-xs text-amber-100/90 flex items-center justify-between gap-3 flex-wrap">
                <span>
                  Günlük Taktik Kampı takviyeleri yalnızca <b>bugünkü (Gün {dn})</b> maçlar için
                  geçerlidir ve ertesi gün sıfırlanır. Kalıcı güç şişirmesi yapmaz.
                </span>
                <span className="font-bold text-[#ffd24a] shrink-0">
                  Bugünkü Etki: +{activeCampOvr} OVR
                  {activeCamps.includes('camp_regen') ? ' · %50 Koruma' : ''}
                </span>
              </div>

              <div className="space-y-3">
                {CAMP_OPTIONS.map((camp) => {
                  const isActive = activeCamps.includes(camp.id);
                  const superseded =
                    camp.id === 'camp_tactic' && activeCamps.includes('camp_peak');
                  const canBuy = !isActive && !superseded && synced.ap >= camp.price;

                  return (
                    <div
                      key={camp.id}
                      className={`rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isActive
                          ? 'bg-emerald-950/45 border-[#ffd24a]/60'
                          : 'game-panel'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-display text-[26px] leading-none text-white m-0">
                            {camp.title}
                          </h4>
                          {isActive && (
                            <span className="text-[10px] font-bold bg-[#ffd24a] text-[#1b1500] px-2 py-0.5 rounded-full">
                              BUGÜN AKTİF
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#8fb0a0] mt-1 m-0">{camp.desc}</p>
                      </div>

                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => onBuyCamp(camp.id)}
                        className={`shrink-0 px-5 py-2.5 rounded-full text-xs font-bold min-h-[42px] transition-transform active:scale-95 ${
                          isActive
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-400/25'
                            : superseded
                              ? 'bg-white/10 text-white/50'
                              : 'game-btn-gold disabled:opacity-35'
                        }`}
                      >
                        {isActive ? (
                          'Aktif'
                        ) : superseded ? (
                          '+2 Kamp Aktif'
                        ) : (
                          <CurrencyValue amount={camp.price} size="xs" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: PRESTIGE & SLOTS */}
          {tab === 'prestige' && (
            <div className="space-y-5">
              <p className="text-xs text-[#8fb0a0] m-0">
                Maç dengesini bozmayan kalıcı kulüp özelleştirmeleri, ekstra taktik slotları ve
                prestij öğeleri.
              </p>

              {(
                [
                  { cat: 'slot', heading: 'Ekstra Hazır Kadro Slotları', icon: Shield },
                  { cat: 'title', heading: 'Kulüp Unvanları', icon: Crown },
                  { cat: 'frame', heading: 'Özel Kart Çerçeveleri', icon: Sparkles },
                  { cat: 'theme', heading: 'Kulüp Görünüm Temaları', icon: Palette },
                ] as const
              ).map((group) => {
                const Icon = group.icon;
                const items = PRESTIGE_ITEMS.filter((i) => i.category === group.cat);

                return (
                  <div key={group.cat}>
                    <div className="flex items-center gap-2 mb-2.5">
                      <Icon className="w-4 h-4 text-[#ffd24a]" />
                      <h4 className="font-display text-[26px] leading-none text-white m-0">
                        {group.heading}
                      </h4>
                    </div>

                    <div className="space-y-2.5">
                      {items.map((item) => {
                        let owned = false;
                        let equipped = false;
                        let lockedOrder = false;

                        if (item.category === 'slot') {
                          const req = (item.slotTarget || 2) - 1;
                          owned = shop.unlockedPresetSlots >= (item.slotTarget || 2);
                          equipped = owned;
                          lockedOrder = !owned && shop.unlockedPresetSlots < req;
                        } else if (item.category === 'title') {
                          owned = shop.unlockedTitles.includes(item.title);
                          equipped = shop.activeTitle === item.title;
                        } else if (item.category === 'frame') {
                          owned = shop.unlockedFrames.includes(item.id);
                          equipped = shop.activeFrame === item.id;
                        } else if (item.category === 'theme') {
                          owned = shop.unlockedThemes.includes(item.id);
                          equipped = shop.activeTheme === item.id;
                        }

                        const canAfford = synced.ap >= item.price;

                        return (
                          <div
                            key={item.id}
                            className={`rounded-2xl p-3.5 border flex items-center justify-between gap-3 ${
                              equipped
                                ? 'bg-emerald-950/40 border-[#ffd24a]/50'
                                : 'game-panel'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-sm text-white">
                                {item.title}
                              </div>
                              <div className="text-xs text-[#8fb0a0] mt-0.5">
                                {item.desc}
                              </div>
                            </div>

                            {item.category === 'slot' ? (
                              owned ? (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-400/25 px-3.5 py-2 rounded-full shrink-0">
                                  <Check className="w-3.5 h-3.5" /> Açık
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={lockedOrder || !canAfford}
                                  onClick={() => onBuyOrEquipPrestige(item.id)}
                                  className="game-btn-gold text-xs font-bold px-4 py-2 rounded-full min-h-[40px] disabled:opacity-35 shrink-0 inline-flex items-center gap-1"
                                >
                                  {lockedOrder && <Lock className="w-3 h-3" />}
                                  <CurrencyValue amount={item.price} size="xs" />
                                </button>
                              )
                            ) : owned ? (
                              <button
                                type="button"
                                onClick={() => onBuyOrEquipPrestige(item.id)}
                                className={`px-4 py-2 rounded-full text-xs font-bold min-h-[40px] shrink-0 transition-colors ${
                                  equipped
                                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-400/30'
                                    : 'bg-white/10 hover:bg-white/20 text-white border border-white/20'
                                }`}
                              >
                                {equipped ? 'Kullanılıyor' : 'Aktif Et'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={!canAfford}
                                onClick={() => onBuyOrEquipPrestige(item.id)}
                                className="game-btn-gold text-xs font-bold px-4 py-2 rounded-full min-h-[40px] disabled:opacity-35 shrink-0"
                              >
                                <CurrencyValue amount={item.price} size="xs" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Reset visual theme/frame back to classic defaults */}
              {(shop.activeFrame !== 'default' || shop.activeTheme !== 'default') && (
                <div className="pt-2 flex flex-wrap gap-2">
                  {shop.activeFrame !== 'default' && (
                    <button
                      type="button"
                      onClick={() => onBuyOrEquipPrestige('reset_frame')}
                      className="border border-white/15 text-xs text-[#8fb0a0] hover:text-white px-3.5 py-2 rounded-full"
                    >
                      Varsayılan Kart Çerçevesine Dön
                    </button>
                  )}
                  {shop.activeTheme !== 'default' && (
                    <button
                      type="button"
                      onClick={() => onBuyOrEquipPrestige('reset_theme')}
                      className="border border-white/15 text-xs text-[#8fb0a0] hover:text-white px-3.5 py-2 rounded-full"
                    >
                      Klasik Çay Yeşili Temaya Dön
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
