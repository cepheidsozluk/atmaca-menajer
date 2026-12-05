import { BookOpen, Crown, Layers, Shield, Sparkles, Trophy, X } from 'lucide-react';
import { useState } from 'react';
import { sfx } from '../engine/sound';

interface GuideModalProps {
  onClose: () => void;
}

const GUIDE_SECTIONS = [
  {
    icon: Shield,
    title: '1. İlk 11, Lig & Kupa Kadrosu ve Kaptanlık',
    body: [
      'Kadro ekranında Lig İlk 11’i ve Kupa İlk 11’i artık tamamen ayrı tutulur. Her iki kulvar için farklı formasyon ve farklı Kaptan seçebilirsin.',
      'Yedeklerden saha içine sürükle-bırak yapabilir ya da "Kaptan Seç" modunu açarak sahadaki oyuncuya tek dokunuşla kaptanlık verebilirsin.',
      'Mevkisiyle eşleşen oyuncular ve tamamlanan hatlar (Savunma / Orta Saha / Hücum) Takım Kimyası puanını artırıp +4’e kadar ekstra OVR sağlar.',
    ],
  },
  {
    icon: Trophy,
    title: '2. Çok Kademeli Ligler ve Kalıcı Skorlar',
    body: [
      'Her yeni kulüp Bölgesel 3. Lig’in 4 grubundan birinde başlar. 7 günlük sezon sonunda grubunda ilk 2’ye girersen 2. Lig’e, ardından 1. Lig’e ve en üst lig olan Rize Süper Ligi’ne yükselirsin.',
      'Oynanmış geçmiş günlerin maç skorları o günkü Takım Gücüne göre kilitlenir; sonradan yapılan transfer veya sakatlıklar geçmiş skorları değiştirmez.',
      'Sakatlanan veya aynı kulvarda kırmızı / 4 sarı kart gören oyuncular sadece o kulvarda cezalı kalır.',
    ],
  },
  {
    icon: Layers,
    title: '3. Rizespor Kartları, Sv.6 Sınırı ve Dupe Bildirimi',
    body: [
      'Kartlarım ekranında aynı karttan dupe çıkınca sağ üstte kırmızı daire içinde sayısı görünür. Her manuel birleştirme +1 OVR kazandırır (maksimum Sv.6).',
      'Sv.3 seviyesinde Gümüş İç Çerçeve (+2 Takım Kimyası), Sv.6 seviyesinde Altın Lider Çerçevesi (-%28 sakatlık/kart riski ve Kaptansa +2 OVR) açılır.',
      'Prestij Mağazası çerçeveleri dış kenara, Sv.3/Sv.6 ise iç kenara uygulanır; iki çerçeve asla birbirini ezmez.',
    ],
  },
  {
    icon: Sparkles,
    title: '4. Gacha, Transfer Masası & Günlük Kamp',
    body: [
      'SSR ve UR Rizespor efsaneleri yalnızca Gacha’dan veya haftalık 1 adet alınabilen 5 Efsane Parçası tamamlandığında açılır. Tüm çekilişlerin Gacha Geçmişi’nde kaydedilir.',
      'Transfer Masası her gün/hafta yenilenir ve yalnızca N, R, SR kartlar sunar; zamanlayıcıdan yenilenmeye kalan süreyi takip edebilirsin.',
      'Günlük Taktik Kampı sadece o günkü maçlar için geçici güç ve sakatlık koruması verir, ertesi gün otomatik sıfırlanır.',
    ],
  },
  {
    icon: Crown,
    title: '5. AP Ekonomisi ve Bulut Hesap',
    body: [
      'AP kazanmanın yolları: Kulüp Hazinesi (AFK gelir), 3 Mini Oyun (Penaltı, Serbest Vuruş, Top Sektirme) ve Günlük/Haftalık Görevler.',
      'Üst menüdeki Hesap butonundan Google ile giriş yaparak kulübünü buluta kaydedebilir, başka cihazlardan kayıpsız devam edebilirsin.',
    ],
  },
];

export function GuideModal({ onClose }: GuideModalProps) {
  const [step, setStep] = useState(0);
  const current = GUIDE_SECTIONS[step];
  const Icon = current.icon;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-sheet bg-[#081711] border border-white/15 w-full max-w-[600px] max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.8)] overflow-hidden pb-[env(safe-area-inset-bottom,0px)]">
        <div className="px-5 pt-5 pb-4 border-b border-white/10 bg-[#0b1f17] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-[#ffd24a]/40 flex items-center justify-center text-[#ffd24a]">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-[30px] leading-none text-white m-0">
                Menajer Rehberi
              </h3>
              <p className="text-xs text-[#8fb0a0] mt-0.5 m-0">
                Adım {step + 1}/{GUIDE_SECTIONS.length} · Atmaca Menajer hızlı başlangıç
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/15 border border-white/15 flex items-center justify-center text-white/80"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step pills */}
        <div className="px-5 pt-3 pb-2 flex items-center gap-1.5 overflow-x-auto border-b border-white/5">
          {GUIDE_SECTIONS.map((sec, idx) => (
            <button
              key={sec.title}
              type="button"
              onClick={() => {
                sfx.click();
                setStep(idx);
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                step === idx
                  ? 'bg-[#ffd24a] text-[#1b1500]'
                  : 'bg-white/5 text-[#8fb0a0] hover:text-white'
              }`}
            >
              {idx + 1}. Bölüm
            </button>
          ))}
        </div>

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          <div className="game-panel rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center text-[#ffd24a] shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <h4 className="font-display text-[26px] leading-none text-white m-0">
                {current.title}
              </h4>
            </div>

            <div className="space-y-2.5 text-xs sm:text-sm text-[#eef7f2]/90 leading-relaxed">
              {current.body.map((p, idx) => (
                <p key={idx} className="m-0 bg-black/25 border border-white/5 rounded-xl p-3">
                  {p}
                </p>
              ))}
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-white/10 bg-[#0b1f17] flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => {
              sfx.click();
              setStep((s) => Math.max(0, s - 1));
            }}
            className="border border-white/15 px-4 py-2 rounded-full text-xs font-semibold text-white/80 disabled:opacity-35"
          >
            Önceki
          </button>

          {step < GUIDE_SECTIONS.length - 1 ? (
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setStep((s) => Math.min(GUIDE_SECTIONS.length - 1, s + 1));
              }}
              className="game-btn-gold font-bold px-5 py-2 rounded-full text-xs"
            >
              Sonraki Bölüm
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                sfx.click();
                onClose();
              }}
              className="game-btn-gold font-bold px-5 py-2 rounded-full text-xs"
            >
              Anladım, Sahaya İn!
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
