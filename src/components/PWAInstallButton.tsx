import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../platform/usePwaAndNetwork';
import type { WebLocaleText } from '../platform/i18n';

interface PWAInstallButtonProps {
  t: WebLocaleText;
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ t, compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center gap-1.5 rounded-md border border-sky-400/60 bg-sky-950/80 hover:bg-sky-900 text-sky-100 font-semibold transition-colors whitespace-nowrap shrink-0 ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-4 py-2.5 text-xs'
        }`}
      >
        <Download className="w-3.5 h-3.5 text-sky-300" />
        <span>{t.installApp}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center gap-1.5 rounded-md border border-[#8a7243]/80 bg-[#1a1510]/90 hover:bg-[#2a2117] text-[#efe6cf] font-semibold transition-colors whitespace-nowrap shrink-0 ${
            compact ? 'px-2.5 py-1.5 text-xs' : 'px-4 py-2.5 text-xs'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5 text-[#f3d58a]" />
          <span>{t.iosInstall}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <div className="sro-panel w-full max-w-sm rounded-xl p-5 text-[#efe6cf]">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#8a7243]/35">
                <h3 className="font-display text-base font-bold text-[#f3d58a]">Cài Đặt Trên iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 rounded hover:bg-white/10 text-[#cbb88f]"
                  aria-label="Đóng"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-xs text-[#d9ccb2] list-decimal list-inside leading-relaxed">
                <li>Nhấn biểu tượng <strong>Chia sẻ (Share)</strong> ở thanh công cụ Safari.</li>
                <li>Cuộn xuống và chọn <strong>Thêm vào Màn hình chính (Add to Home Screen)</strong>.</li>
                <li>Mở game từ màn hình chính để chạy chế độ toàn màn hình.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full py-2 rounded-lg bg-[#c8a55b] text-[#140f09] text-xs font-bold hover:bg-[#dfba6b] transition-colors"
              >
                Đã Hiểu
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineStatusBanner: React.FC<{ message: string }> = ({ message }) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed bottom-20 left-1/2 -translate-x-1/2 z-[75] flex items-center gap-2 rounded-lg border border-amber-400/70 bg-[#2a1d0d]/95 px-3.5 py-1.5 text-xs font-semibold text-amber-200 shadow-xl"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
      <span className="whitespace-nowrap">{message}</span>
    </div>
  );
};
