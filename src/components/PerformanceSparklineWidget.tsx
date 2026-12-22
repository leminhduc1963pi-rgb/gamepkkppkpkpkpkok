import React from 'react';
import type { ActivityLogEntry } from '../platform/webPlatformStore';

interface PerformanceSparklineWidgetProps {
  visible: boolean;
  fpsHistory: number[];
  fps: number;
  frameTimeMs: number;
  drawCalls: number;
  triangles: number;
}

export const PerformanceSparklineWidget: React.FC<PerformanceSparklineWidgetProps> = ({
  visible,
  fpsHistory,
  fps,
  frameTimeMs,
  drawCalls,
  triangles,
}) => {
  if (!visible || fpsHistory.length < 2) return null;

  const w = 180;
  const h = 40;
  const maxFps = Math.max(60, ...fpsHistory);
  const pts = fpsHistory
    .map((val, idx) => {
      const x = (idx / Math.max(1, fpsHistory.length - 1)) * w;
      const y = h - Math.max(2, Math.min(h - 2, (val / maxFps) * (h - 4)));
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="pointer-events-none sro-panel rounded-lg px-2.5 py-2 w-[210px] text-[10px]">
      <div className="flex items-center justify-between font-mono-tabular text-[#f3d58a] font-bold">
        <span>{fps} FPS</span>
        <span className="text-emerald-300">{frameTimeMs.toFixed(1)} ms</span>
      </div>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="mt-1 overflow-visible">
        <polyline
          fill="none"
          stroke="#38bdf8"
          strokeWidth="1.8"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={pts}
        />
      </svg>
      <div className="mt-1 flex items-center justify-between font-mono-tabular text-[#b9aa8a]">
        <span>Draw: {drawCalls}</span>
        <span>Tris: {(triangles / 1000).toFixed(0)}k</span>
      </div>
    </div>
  );
};

export const ActivityFeedPopover: React.FC<{
  open: boolean;
  entries: ActivityLogEntry[];
  onClose: () => void;
}> = ({ open, entries, onClose }) => {
  if (!open) return null;

  return (
    <div className="pointer-events-auto sro-panel rounded-xl p-3 w-80 max-h-72 flex flex-col shadow-2xl">
      <div className="flex items-center justify-between pb-2 border-b border-[#8a7243]/35">
        <span className="text-xs font-bold text-[#f3d58a]">Nhật Ký Chiến Trường ({entries.length})</span>
        <button
          type="button"
          onClick={onClose}
          className="text-[11px] text-[#cbb88f] hover:text-white px-1.5 py-0.5 rounded hover:bg-white/10"
        >
          Đóng
        </button>
      </div>
      <div className="mt-2 space-y-1.5 overflow-y-auto pr-1 text-[11px]">
        {entries.length === 0 ? (
          <div className="text-[#9f8f70] py-4 text-center">Chưa có sự kiện nào được ghi nhận.</div>
        ) : (
          entries.map((entry) => (
            <div key={entry.id} className="flex items-start justify-between gap-2 py-1 border-b border-white/5 last:border-0">
              <span className="text-[#efe6cf] leading-snug">{entry.message}</span>
              <span className="font-mono-tabular text-[10px] text-[#9f8f70] shrink-0">
                {new Date(entry.at).toLocaleTimeString('vi-VN', { hour12: false })}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
