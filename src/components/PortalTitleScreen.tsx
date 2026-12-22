import React, { useState } from 'react';
import { AlertTriangle, BookOpen, Compass, Globe, LogIn, Play, Server, ShieldCheck, Sparkles, UserCheck, UserPlus } from 'lucide-react';
import type { PlayerRpgSaveState } from '../engine/SaveSystem';
import { cycleWebLang, WEB_LANG_LABELS, WebLocaleText, WebLang } from '../platform/i18n';
import type { PortalBootstrapData, SelfPortalUser } from '../platform/onlinePortalClient';
import type { CareerStatsState } from '../platform/webPlatformStore';
import { PWAInstallButton } from './PWAInstallButton';

interface PortalTitleScreenProps {
  open: boolean;
  saveState: PlayerRpgSaveState;
  career: CareerStatsState;
  heroName: string;
  mapName: string;
  language: WebLang;
  skipNextTime: boolean;
  hasUnreadPatch?: boolean;
  currentUser: SelfPortalUser | null;
  bootstrap: PortalBootstrapData | null;
  t: WebLocaleText;
  onEnterGame: () => void;
  onOpenQuickTour: () => void;
  onOpenPatchNotes: () => void;
  onOpenOnlinePortal: () => void;
  onOpenAuth: (mode: 'register' | 'login' | 'profile') => void;
  onToggleSkipNextTime: (val: boolean) => void;
  onToggleLanguage: (lang: WebLang) => void;
}

export const PortalTitleScreen: React.FC<PortalTitleScreenProps> = ({
  open,
  saveState,
  career,
  heroName,
  mapName,
  language,
  skipNextTime,
  hasUnreadPatch = false,
  currentUser,
  bootstrap,
  t,
  onEnterGame,
  onOpenQuickTour,
  onOpenPatchNotes,
  onOpenOnlinePortal,
  onOpenAuth,
  onToggleSkipNextTime,
  onToggleLanguage,
}) => {
  const [bannerFailed, setBannerFailed] = useState(false);
  const [emblemFailed, setEmblemFailed] = useState(false);

  if (!open) return null;

  const playMins = Math.floor(career.totalPlaySeconds / 60);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Omega Realm 3D Title Screen"
      className="fixed inset-0 z-[80] flex flex-col justify-between bg-[#080a0f] text-[#efe6cf] overflow-y-auto"
    >
      {/* Full-bleed Backdrop Artwork with Measured Contrast Scrim */}
      <div className="fixed inset-0 pointer-events-none">
        {!bannerFailed ? (
          <img
            src="/src/assets/images/omega_portal_banner_1797844010106.jpg"
            alt="Omega Realm 3D Citadel Battlefield"
            referrerPolicy="no-referrer"
            onError={() => setBannerFailed(true)}
            className="w-full h-full object-cover opacity-55"
          />
        ) : (
          <div
            className="w-full h-full"
            style={{
              background:
                'radial-gradient(ellipse at 35% 30%, rgba(200,165,91,0.22), transparent 55%), radial-gradient(ellipse at 70% 60%, rgba(56,189,248,0.16), transparent 60%), #080a0f',
            }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#07090e]/95 via-[#07090e]/75 to-[#07090e]/45" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07090e] via-transparent to-[#07090e]/65" />
      </div>

      {/* Top Navigation Bar (Strict 3-zone contract) */}
      <header className="relative z-10 flex items-center justify-between gap-8 px-6 md:px-10 py-4 border-b border-white/10 bg-[#080a0f]/55 backdrop-blur-md">
        <span className="font-display text-lg font-bold tracking-tight text-[#f3d58a] whitespace-nowrap shrink-0">
          Omega Realm 3D
        </span>

        <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-[#cbb88f]">
          <button
            type="button"
            onClick={onEnterGame}
            className="hover:text-[#f3d58a] transition-colors whitespace-nowrap shrink-0"
          >
            {language === 'vi' ? 'Chiến Trường' : 'Battlefield'}
          </button>
          <button
            type="button"
            onClick={onOpenQuickTour}
            className="hover:text-[#f3d58a] transition-colors whitespace-nowrap shrink-0"
          >
            {t.quickTour}
          </button>
          <button
            type="button"
            onClick={onOpenOnlinePortal}
            className="hover:text-[#f3d58a] transition-colors whitespace-nowrap shrink-0"
          >
            {language === 'vi' ? 'Cổng Online & BXH' : 'Online Portal'}
          </button>
          <button
            type="button"
            onClick={onOpenPatchNotes}
            className="inline-flex items-center gap-1.5 hover:text-[#f3d58a] transition-colors whitespace-nowrap shrink-0"
          >
            <span>{t.tabNews}</span>
            {hasUnreadPatch && (
              <span className="text-[10px] font-extrabold text-amber-300">{t.newsBadgeNew}</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => onToggleLanguage(cycleWebLang(language))}
            className="inline-flex items-center gap-1 hover:text-[#f3d58a] transition-colors whitespace-nowrap shrink-0"
            title="Chuyển ngôn ngữ (VI / EN / JA / KO)"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{WEB_LANG_LABELS[language]}</span>
          </button>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          {currentUser ? (
            <button
              type="button"
              onClick={() => onOpenAuth('profile')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-400/60 bg-[#0e2219] text-xs font-bold text-emerald-200 whitespace-nowrap shrink-0"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>@{currentUser.handle}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#c8a55b]/70 bg-[#1a1510] hover:bg-[#2a2117] text-xs font-bold text-[#f3d58a] whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{t.registerAccount}</span>
            </button>
          )}
          <PWAInstallButton t={t} compact />
          <button
            type="button"
            onClick={onEnterGame}
            className="px-4 py-2 rounded-lg bg-[#c8a55b] hover:bg-[#dfba6b] text-[#140f09] text-xs font-bold transition-colors whitespace-nowrap shrink-0"
          >
            {t.enterBattle}
          </button>
        </div>
      </header>

      {/* Main Focal Hero Content */}
      <main className="relative z-10 flex-1 flex items-center px-6 md:px-14 py-8 max-w-6xl w-full mx-auto">
        <div className="max-w-2xl space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-xl border border-[#c8a55b]/70 bg-[#120e0a] overflow-hidden shrink-0 flex items-center justify-center shadow-lg">
              {!emblemFailed ? (
                <img
                  src="/src/assets/images/omega_crest_emblem_1797844010060.jpg"
                  alt="Omega Realm Emblem"
                  referrerPolicy="no-referrer"
                  onError={() => setEmblemFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <ShieldCheck className="w-7 h-7 text-[#f3d58a]" />
              )}
            </div>
            <div className="text-xs text-[#cbb88f] flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#f3d58a]">Three.js WebGL2</span>
              <span aria-hidden="true">·</span>
              <span>5.000 Tướng</span>
              <span aria-hidden="true">·</span>
              <span>1.000 Boss Titan</span>
              <span aria-hidden="true">·</span>
              <span>WebCodecs 60FPS</span>
            </div>
          </div>

          {bootstrap?.maintenance?.active && (
            <div className="rounded-xl border border-amber-400/60 bg-[#251a0b]/90 px-4 py-2.5 text-xs text-amber-100 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
              <span>
                <strong className="text-amber-300">{t.maintenanceNotice}:</strong> {bootstrap.maintenance.message}
              </span>
            </div>
          )}

          <h1 className="font-display text-4xl md:text-6xl font-bold tracking-tight text-white [text-wrap:balance]">
            {t.portalTitle}
          </h1>

          <p className="text-sm md:text-base text-[#d9ccb2] leading-relaxed max-w-xl">
            {t.portalSubtitle}
          </p>

          {/* Saved Progress Strip */}
          <div className="sro-panel rounded-xl px-4 py-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <div className="text-[#9f8f70]">Nhân vật hiện tại</div>
              <div className="font-bold text-[#f3d58a] truncate mt-0.5">{heroName}</div>
            </div>
            <div>
              <div className="text-[#9f8f70]">Cấp & Đại Lục</div>
              <div className="font-mono-tabular font-bold text-white truncate mt-0.5">
                Lv.{saveState.level} · {mapName}
              </div>
            </div>
            <div>
              <div className="text-[#9f8f70]">Boss Đã Hạ</div>
              <div className="font-mono-tabular font-bold text-rose-300 mt-0.5">
                {saveState.defeatedBossIds.length} Boss
              </div>
            </div>
            <div>
              <div className="text-[#9f8f70]">Thời Gian Chơi</div>
              <div className="font-mono-tabular font-bold text-sky-300 mt-0.5">
                {playMins} phút · {career.unlockedAchievementIds.length}/12 Huy hiệu
              </div>
            </div>
          </div>

          {/* Primary Action Row */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onEnterGame}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#c8a55b] hover:bg-[#e1be70] text-[#140f09] text-sm font-extrabold shadow-xl transition-transform active:scale-[0.98] whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{saveState.level > 1 || career.killsMonsters > 0 ? t.continueSave : t.enterBattle}</span>
            </button>

            {!currentUser ? (
              <>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-lg border border-emerald-400/70 bg-[#0d2218]/90 hover:bg-[#133324] text-xs font-bold text-emerald-200 transition-colors whitespace-nowrap shrink-0"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{t.registerAccount}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-lg border border-[#8a7243]/70 bg-[#181410]/90 hover:bg-[#272018] text-xs font-semibold text-[#efe6cf] transition-colors whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-4 h-4 text-[#f3d58a]" />
                  <span>{t.loginAccount}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenOnlinePortal}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-lg border border-sky-400/60 bg-[#0f1f2e]/90 hover:bg-[#173047] text-xs font-bold text-sky-200 transition-colors whitespace-nowrap shrink-0"
              >
                <Server className="w-4 h-4" />
                <span>{t.tabOnlinePortal}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenQuickTour}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-lg border border-[#8a7243]/80 bg-[#181410]/90 hover:bg-[#272018] text-xs font-bold text-[#efe6cf] transition-colors whitespace-nowrap shrink-0"
            >
              <Compass className="w-4 h-4 text-sky-300" />
              <span>{t.quickTour}</span>
            </button>

            <button
              type="button"
              onClick={onOpenPatchNotes}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-lg border border-[#8a7243]/60 bg-[#14100b]/85 hover:bg-[#221b13] text-xs font-semibold text-[#cbb88f] transition-colors whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-4 h-4 text-[#f3d58a]" />
              <span>{t.tabNews}</span>
              {hasUnreadPatch && (
                <span className="text-[10px] font-extrabold text-amber-300">{t.newsBadgeNew}</span>
              )}
            </button>
          </div>

          {bootstrap && (
            <div className="text-[11px] text-[#cbb88f] flex flex-wrap items-center gap-3 pt-1">
              <span className="text-emerald-300 font-semibold">3 Cụm Server Trực Tuyến (S1 · S2 · S3)</span>
              <span aria-hidden="true">·</span>
              <span>{bootstrap.stats.totalPlayers} Tài khoản đã đăng ký</span>
              <span aria-hidden="true">·</span>
              <span>{bootstrap.stats.totalClans} Bang hội</span>
            </div>
          )}

          <label className="inline-flex items-center gap-2 text-xs text-[#b9aa8a] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={skipNextTime}
              onChange={(e) => onToggleSkipNextTime(e.target.checked)}
              className="rounded border-[#8a7243] bg-[#14100b] accent-[#c8a55b]"
            />
            <span>{t.skipNextTime}</span>
          </label>
        </div>
      </main>

      {/* Clean Editorial Footer */}
      <footer className="relative z-10 px-6 md:px-10 py-3.5 border-t border-white/10 bg-[#080a0f]/70 flex flex-wrap items-center justify-between gap-4 text-[11px] text-[#9f8f70]">
        <div className="flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-[#c8a55b]" />
          <span>Omega Realm 3D Web Edition · Save cục bộ tự động (IndexedDB + Checksum)</span>
        </div>
        <div className="flex items-center gap-4">
          <span>WASD Di Chuyển</span>
          <span aria-hidden="true">·</span>
          <span>Chuột Trái Tấn Công</span>
          <span aria-hidden="true">·</span>
          <span>[B] Auto-Battle</span>
          <span aria-hidden="true">·</span>
          <span>[F1] Hệ Thống</span>
        </div>
      </footer>
    </div>
  );
};
