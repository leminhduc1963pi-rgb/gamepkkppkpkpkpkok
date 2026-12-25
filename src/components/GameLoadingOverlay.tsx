import React, { useState } from 'react';
import { AlertTriangle, Check, RotateCcw, ShieldCheck } from 'lucide-react';
import portalBannerImg from '../assets/images/omega_portal_banner_1797844010106.jpg';
import crestEmblemImg from '../assets/images/omega_crest_emblem_1797844010060.jpg';

interface GameLoadingOverlayProps {
  pct: number;
  stage: string;
  heroName: string;
  heroLevel: number;
  mapName: string;
  error?: string | null;
  onRetry?: () => void;
  onBackToStart?: () => void;
}

const MILESTONES: Array<{ label: string; threshold: number }> = [
  { label: 'Bản đồ', threshold: 25 },
  { label: 'Nhân vật', threshold: 55 },
  { label: 'Chiến trường', threshold: 80 },
  { label: 'Đồ họa', threshold: 95 },
];

export const GameLoadingOverlay: React.FC<GameLoadingOverlayProps> = ({
  pct,
  stage,
  heroName,
  heroLevel,
  mapName,
  error = null,
  onRetry,
  onBackToStart,
}) => {
  const [bannerFailed, setBannerFailed] = useState(false);
  const [emblemFailed, setEmblemFailed] = useState(false);

  const clampedPct = Math.max(0, Math.min(100, Math.round(pct)));

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Đang tải dữ liệu trò chơi"
      className="fixed inset-0 z-[90] flex flex-col justify-between bg-[#080a0f] text-[#efe6cf] overflow-hidden select-none"
    >
      {/* Full-bleed Backdrop Artwork with Measured Contrast Scrim */}
      <div className="absolute inset-0 pointer-events-none">
        {!bannerFailed ? (
          <img
            src={portalBannerImg}
            alt="Omega Realm 3D"
            referrerPolicy="no-referrer"
            onError={() => setBannerFailed(true)}
            className="w-full h-full object-cover opacity-40"
          />
        ) : (
          <div
            className="w-full h-full"
            style={{
              background:
                'radial-gradient(ellipse at 35% 30%, rgba(200,165,91,0.22), transparent 55%), radial-gradient(ellipse at 70% 60%, rgba(56,189,248,0.14), transparent 60%), #080a0f',
            }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#07090e] via-[#07090e]/80 to-[#07090e]/75" />
      </div>

      {/* Top Brand Bar */}
      <header className="relative z-10 flex items-center justify-between px-6 md:px-10 py-4 border-b border-white/10">
        <span className="font-display text-lg font-bold tracking-tight text-[#f3d58a]">
          Omega Realm 3D
        </span>
        <span className="text-xs text-[#cbb88f] font-mono-tabular">
          {mapName}
        </span>
      </header>

      {/* Centered Progress Stage */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-6">
        <div className="w-full max-w-xl sro-panel rounded-2xl border border-[#c8a55b]/45 bg-[#0c0e14]/90 p-6 md:p-8 shadow-2xl space-y-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl border border-[#c8a55b]/70 bg-[#120e0a] overflow-hidden shrink-0 flex items-center justify-center">
              {!emblemFailed ? (
                <img
                  src={crestEmblemImg}
                  alt="Omega Realm Emblem"
                  referrerPolicy="no-referrer"
                  onError={() => setEmblemFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <ShieldCheck className="w-7 h-7 text-[#f3d58a]" />
              )}
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-white">
                {error ? 'Không thể tải chiến trường' : 'Đang nạp thế giới 3D'}
              </h1>
              <div className="text-xs text-[#cbb88f] mt-1 flex flex-wrap items-center gap-2">
                <span className="text-[#f3d58a] font-semibold truncate">{heroName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">Lv.{heroLevel}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{mapName}</span>
              </div>
            </div>
          </div>

          {error ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-rose-400/50 bg-[#231015]/90 p-4 flex items-start gap-3 text-xs text-rose-100">
                <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <div className="font-bold text-rose-200">Khởi tạo đồ họa WebGL gặp sự cố</div>
                  <p className="mt-1 text-rose-100/85">{error}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {onRetry && (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#c8a55b] hover:bg-[#e1be70] text-[#140f09] text-xs font-extrabold transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Thử Lại</span>
                  </button>
                )}
                {onBackToStart && (
                  <button
                    type="button"
                    onClick={onBackToStart}
                    className="px-4 py-2.5 rounded-lg border border-[#8a7243]/70 bg-[#181410] hover:bg-[#272018] text-xs font-semibold text-[#efe6cf] transition-colors"
                  >
                    Quay Lại Màn Hình Start
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Stage label + bold tabular percentage */}
              <div className="flex items-end justify-between gap-4">
                <span className="text-xs md:text-sm font-medium text-[#e4d7b7] truncate">
                  {stage || 'Đang chuẩn bị dữ liệu chiến trường...'}
                </span>
                <span className="font-mono-tabular text-2xl md:text-3xl font-bold text-[#f3d58a] shrink-0 leading-none">
                  {clampedPct}%
                </span>
              </div>

              {/* Compositor-only progress bar */}
              <div
                className="w-full h-3 rounded-full bg-[#19150f] border border-[#c8a55b]/35 overflow-hidden"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={clampedPct}
              >
                <div
                  className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#9c7a36] via-[#c8a55b] to-[#f3d58a] transition-transform duration-200 ease-out"
                  style={{ transform: `scaleX(${clampedPct / 100})` }}
                />
              </div>

              {/* Quiet milestone indicators (explicit checkmarks + text, zero pills) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-xs">
                {MILESTONES.map((m) => {
                  const done = clampedPct >= m.threshold;
                  return (
                    <div
                      key={m.label}
                      className={`flex items-center gap-1.5 ${
                        done ? 'text-[#f3d58a] font-semibold' : 'text-[#8c7e62]'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          done
                            ? 'border-[#c8a55b] bg-[#c8a55b]/20 text-[#f3d58a]'
                            : 'border-[#5c513d] bg-transparent'
                        }`}
                      >
                        {done && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </span>
                      <span className="truncate">{m.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Editorial Controls Footer */}
      <footer className="relative z-10 px-6 md:px-10 py-3.5 border-t border-white/10 flex flex-wrap items-center justify-center gap-4 text-[11px] text-[#9f8f70]">
        <span>WASD Di Chuyển</span>
        <span aria-hidden="true">·</span>
        <span>Chuột Trái Tấn Công</span>
        <span aria-hidden="true">·</span>
        <span>[B] Auto-Battle</span>
        <span aria-hidden="true">·</span>
        <span>[F1] Hệ Thống</span>
      </footer>
    </div>
  );
};
