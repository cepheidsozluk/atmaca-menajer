import type { User } from 'firebase/auth';
import { Cloud, CloudOff, LogIn, LogOut, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { sfx } from '../engine/sound';

interface AuthModalProps {
  user: User | null;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  lastSyncAt: number | null;
  authError: string | null;
  onClose: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onManualSync: () => void;
}

export function AuthModal({
  user,
  syncStatus,
  lastSyncAt,
  authError,
  onClose,
  onSignIn,
  onSignOut,
  onManualSync,
}: AuthModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-sheet bg-[#081711] border border-white/15 w-full max-w-[480px] rounded-t-3xl sm:rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.8)] overflow-hidden pb-[env(safe-area-inset-bottom,0px)]">
        <div className="px-5 pt-5 pb-4 border-b border-white/10 bg-[#0b1f17] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center text-[#ffd24a]">
              {user ? <Cloud className="w-5 h-5" /> : <CloudOff className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="font-display text-[30px] leading-none text-white m-0">
                Hesap &amp; Bulut Kayıt
              </h3>
              <p className="text-xs text-[#8fb0a0] mt-0.5 m-0">
                Kayıt ol veya oturum aç; kulübün her cihazda korunsun.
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

        <div className="p-5 space-y-4">
          {authError && (
            <div className="rounded-xl bg-red-950/50 border border-red-400/40 px-3.5 py-2.5 text-xs text-red-200">
              {authError}
            </div>
          )}

          {user ? (
            <>
              <div className="game-panel rounded-2xl p-4 flex items-center gap-3.5">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Menajer'}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-full border-2 border-[#ffd24a]/60 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-[#006b3f] border border-[#ffd24a]/60 flex items-center justify-center font-display text-2xl text-[#ffd24a] shrink-0">
                    {(user.displayName || 'M')[0]}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-white truncate">
                    {user.displayName || 'Menajer'}
                  </div>
                  <div className="text-xs text-[#8fb0a0] truncate">
                    {user.email}
                  </div>
                  <div className="inline-flex items-center gap-1 text-[11px] text-emerald-300 mt-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>
                      {syncStatus === 'syncing'
                        ? 'Buluta kaydediliyor...'
                        : syncStatus === 'error'
                          ? 'Senkronizasyon hatası'
                          : lastSyncAt
                            ? `Bulut güncel · ${new Date(lastSyncAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`
                            : 'Bulut kaydı aktif'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    onManualSync();
                  }}
                  className="flex-1 game-btn-gold font-bold text-xs px-4 py-2.5 rounded-full min-h-[42px] inline-flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Şimdi Eşitle</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    onSignOut();
                  }}
                  className="flex-1 border border-red-400/35 bg-red-950/30 hover:bg-red-950/50 text-red-200 font-semibold text-xs px-4 py-2.5 rounded-full min-h-[42px] inline-flex items-center justify-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Çıkış Yap</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="game-panel rounded-2xl p-4 space-y-2 text-xs text-[#eef7f2]">
                <div className="font-bold text-sm text-[#ffd24a]">
                  Neden Oturum Açmalısın?
                </div>
                <ul className="space-y-1.5 text-[#8fb0a0] m-0 pl-4 list-disc">
                  <li>Tarayıcı önbelleği silinse bile kadron, kartların ve sezon geçmişin kaybolmaz.</li>
                  <li>Farklı cihazlardan aynı kulüp profiliyle kaldığın yerden devam edersin.</li>
                  <li>Online çok kademeli liglerde kendi kulüp adın ve gücünle yer alırsın.</li>
                </ul>
              </div>

              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  onSignIn();
                }}
                className="w-full game-btn-gold font-bold text-sm px-5 py-3 rounded-full min-h-[46px] inline-flex items-center justify-center gap-2 active:scale-[0.99] transition-transform"
              >
                <LogIn className="w-4 h-4" />
                <span>Google ile Giriş Yap / Kayıt Ol</span>
              </button>
              <p className="text-[11px] text-center text-[#8fb0a0] m-0">
                İlk girişte mevcut kulüp ilerlemen otomatik olarak hesabına kaydedilir.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
