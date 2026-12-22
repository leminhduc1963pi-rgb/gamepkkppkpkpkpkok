import React, { useEffect, useState } from 'react';
import { Camera, Download, Share2, Sparkles, X } from 'lucide-react';

type PhotoFilter = 'none' | 'warm' | 'noir' | 'epic';

interface PhotoModeModalProps {
  open: boolean;
  onClose: () => void;
  characterName: string;
  mapName: string;
  onCaptureRaw: () => string | null;
  onScreenshotSaved: () => void;
  onToast: (msg: string) => void;
}

export const PhotoModeModal: React.FC<PhotoModeModalProps> = ({
  open,
  onClose,
  characterName,
  mapName,
  onCaptureRaw,
  onScreenshotSaved,
  onToast,
}) => {
  const [filter, setFilter] = useState<PhotoFilter>('none');
  const [includeWatermark, setIncludeWatermark] = useState(true);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [gallery, setGallery] = useState<Array<{ url: string; label: string }>>([]);

  const composeFilteredShot = (rawDataUrl: string, chosenFilter: PhotoFilter, watermark: boolean) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (chosenFilter === 'warm') {
        ctx.filter = 'contrast(1.08) saturate(1.22) sepia(0.18)';
      } else if (chosenFilter === 'noir') {
        ctx.filter = 'grayscale(1) contrast(1.25) brightness(0.96)';
      } else if (chosenFilter === 'epic') {
        ctx.filter = 'contrast(1.16) saturate(1.15) brightness(1.02)';
      } else {
        ctx.filter = 'none';
      }
      ctx.drawImage(img, 0, 0);
      ctx.filter = 'none';

      if (watermark) {
        const pad = Math.max(20, Math.round(canvas.width * 0.02));
        const fontSize = Math.max(16, Math.round(canvas.width * 0.016));
        ctx.font = `700 ${fontSize}px Oxanium, sans-serif`;
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(11, 14, 20, 0.72)';
        const label = `OMEGA REALM 3D · ${characterName} · ${mapName}`;
        const metrics = ctx.measureText(label);
        ctx.fillRect(
          canvas.width - pad - metrics.width - 22,
          canvas.height - pad - fontSize - 14,
          metrics.width + 24,
          fontSize + 18,
        );
        ctx.fillStyle = '#f3d58a';
        ctx.fillText(label, canvas.width - pad - 10, canvas.height - pad - 8);
      }

      const finalUrl = canvas.toDataURL('image/png');
      setPreviewUrl(finalUrl);
      setGallery((prev) => [{ url: finalUrl, label: `${mapName} (${chosenFilter})` }, ...prev].slice(0, 6));
      onScreenshotSaved();
    };
    img.src = rawDataUrl;
  };

  useEffect(() => {
    if (!open) return;
    const raw = onCaptureRaw();
    if (raw) {
      composeFilteredShot(raw, filter, includeWatermark);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const handleRetake = () => {
    const raw = onCaptureRaw();
    if (!raw) {
      onToast('Không thể chụp khung hình lúc này.');
      return;
    }
    composeFilteredShot(raw, filter, includeWatermark);
    onToast('Đã chụp khoảnh khắc mới!');
  };

  const handleDownload = () => {
    if (!previewUrl) return;
    const a = document.createElement('a');
    a.href = previewUrl;
    a.download = `omega-realm-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      if (a.parentNode) a.parentNode.removeChild(a);
    }, 500);
    onToast('Đã tải ảnh PNG chất lượng cao!');
  };

  const handleShare = async () => {
    if (!previewUrl) return;
    try {
      const res = await fetch(previewUrl);
      const blob = await res.blob();
      const file = new File([blob], 'omega-realm-shot.png', { type: 'image/png' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: 'Omega Realm 3D — Khoảnh Khắc Chiến Trường',
          text: `${characterName} tại ${mapName}`,
          files: [file],
        });
        return;
      }
      await navigator.clipboard.writeText(window.location.href);
      onToast('Đã sao chép liên kết trò chơi để chia sẻ!');
    } catch {
      onToast('Trình duyệt không hỗ trợ chia sẻ trực tiếp; bạn có thể tải ảnh PNG.');
    }
  };

  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col sro-panel rounded-xl overflow-hidden text-[#efe6cf]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#8a7243]/50 bg-[#120e0a]">
          <div className="flex items-center gap-2.5">
            <Camera className="w-5 h-5 text-sky-300" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#f3d58a]">Chế Độ Ảnh Điện Ảnh [F9]</h2>
              <p className="text-xs text-[#b9aa8a]">Chụp khung hình 3D sạch không dính HUD, áp dụng bộ lọc &amp; tải ảnh PNG</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md border border-[#8a7243]/60 hover:bg-[#2a2016] text-[#d5c39c]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="rounded-xl border border-[#8a7243]/50 bg-[#080a0f] overflow-hidden aspect-video flex items-center justify-center">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Ảnh chụp chiến trường 3D"
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="text-xs text-[#b9aa8a]">Đang chuẩn bị ảnh chụp...</div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'none', label: 'Nguyên Bản' },
                  { id: 'epic', label: 'Tương Phản Sử Thi' },
                  { id: 'warm', label: 'Hoàng Hôn Ấm' },
                  { id: 'noir', label: 'Hắc Bạch Noir' },
                ] as Array<{ id: PhotoFilter; label: string }>
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setFilter(f.id);
                    const raw = onCaptureRaw();
                    if (raw) composeFilteredShot(raw, f.id, includeWatermark);
                  }}
                  className={`px-3 py-1.5 rounded-md border text-xs font-semibold transition-colors ${
                    filter === f.id
                      ? 'bg-[#c8a55b] text-[#140f09] border-[#f3d58a]'
                      : 'bg-[#18130e] border-[#8a7243]/40 text-[#efe6cf] hover:bg-[#272018]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
              <label className="ml-2 inline-flex items-center gap-1.5 text-xs text-[#cbb88f] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeWatermark}
                  onChange={(e) => {
                    setIncludeWatermark(e.target.checked);
                    const raw = onCaptureRaw();
                    if (raw) composeFilteredShot(raw, filter, e.target.checked);
                  }}
                  className="accent-[#c8a55b]"
                />
                <span>Gắn dấu Omega Realm</span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRetake}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#8a7243] bg-[#1a1510] hover:bg-[#272018] text-xs font-semibold text-[#efe6cf]"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#f3d58a]" />
                <span>Chụp Lại</span>
              </button>
              <button
                type="button"
                onClick={() => void handleShare()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-sky-400/60 bg-[#112233] hover:bg-[#19324b] text-xs font-semibold text-sky-200"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Chia Sẻ</span>
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#c8a55b] hover:bg-[#dec078] text-[#140f09] text-xs font-bold"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải Ảnh PNG</span>
              </button>
            </div>
          </div>

          {gallery.length > 1 && (
            <div className="pt-2 border-t border-[#8a7243]/30">
              <div className="text-[11px] font-semibold text-[#cbb88f] mb-2">Thư Viện Phiên Chơi ({gallery.length})</div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {gallery.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPreviewUrl(item.url)}
                    className="rounded-md overflow-hidden border border-[#8a7243]/50 hover:border-[#f3d58a] aspect-video bg-black"
                  >
                    <img src={item.url} alt={item.label} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
