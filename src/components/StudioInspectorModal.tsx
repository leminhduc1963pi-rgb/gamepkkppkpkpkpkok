import React, { useState } from 'react';
import { Boxes, Cpu, RefreshCw, X } from 'lucide-react';
import { REPO_AUDIT_LIST } from '../data/gameData';
import { HudSnapshot, SceneNodeSummary } from '../types/game';

interface StudioInspectorModalProps {
  open: boolean;
  onClose: () => void;
  hud: HudSnapshot;
  sceneNodes: SceneNodeSummary[];
  onRegenerateSeed: (seed: number) => void;
}

export const StudioInspectorModal: React.FC<StudioInspectorModalProps> = ({
  open,
  onClose,
  hud,
  sceneNodes,
  onRegenerateSeed,
}) => {
  const [seedInput, setSeedInput] = useState('201604');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-4xl max-h-[86vh] flex flex-col rounded-xl border border-white/15 bg-[#101520] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Cpu className="w-5 h-5 text-sky-400" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">Kiến Trúc Engine & Audit GitHub</h2>
              <p className="text-xs text-slate-400">
                Kiểm tra Scene Graph thời gian thực, Seed địa hình & đối chiếu 14 kho mã nguồn mở
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Đóng trình kiểm tra"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Live Metrics & Seed Regenerator */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-lg border border-white/10 bg-[#151c2b]">
              <div className="text-xs text-slate-400">Tốc độ khung hình</div>
              <div className="font-mono-tabular text-xl font-bold text-emerald-400 mt-1">{hud.fps} FPS</div>
            </div>
            <div className="p-3.5 rounded-lg border border-white/10 bg-[#151c2b]">
              <div className="text-xs text-slate-400">Draw Calls</div>
              <div className="font-mono-tabular text-xl font-bold text-sky-400 mt-1">{hud.drawCalls}</div>
            </div>
            <div className="p-3.5 rounded-lg border border-white/10 bg-[#151c2b]">
              <div className="text-xs text-slate-400">Tam giác (Triangles)</div>
              <div className="font-mono-tabular text-xl font-bold text-amber-400 mt-1">
                {hud.triangles.toLocaleString('en-US')}
              </div>
            </div>
            <div className="p-3.5 rounded-lg border border-white/10 bg-[#151c2b]">
              <div className="text-xs text-slate-400">Tọa độ (X, Y, Z)</div>
              <div className="font-mono-tabular text-sm font-semibold text-white mt-2">
                {hud.playerPos.x}, {hud.playerPos.y}, {hud.playerPos.z}
              </div>
            </div>
          </div>

          {/* World Seed Control */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-lg border border-white/10 bg-[#151c2b]">
            <div>
              <h3 className="text-sm font-semibold text-white">Tạo Lại Bản Đồ Thế Giới Mở Theo Seed</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Simplex 2D fBM tự động tính lại độ cao núi, rừng, khe sông, cây cối và đặt lại quái vật
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={seedInput}
                onChange={(e) => setSeedInput(e.target.value)}
                className="w-28 px-3 py-1.5 rounded-md bg-[#0b0e14] border border-white/15 text-sm font-mono-tabular text-white focus:outline-none focus:border-sky-400"
              />
              <button
                onClick={() => onRegenerateSeed(Number(seedInput) || Math.floor(Math.random() * 999999))}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Tạo Địa Hình
              </button>
            </div>
          </div>

          {/* Declarative Scene Graph Inspector (Rojo-inspired without Roblox APIs) */}
          <div>
            <div className="flex items-center gap-2 mb-2.5">
              <Boxes className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-semibold text-white">Cây Phân Cấp Scene Three.js Hiện Tại</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {sceneNodes.map((node, i) => (
                <div
                  key={`${node.name}-${i}`}
                  className="px-3 py-2 rounded-md border border-white/10 bg-[#141a27] flex items-center justify-between text-xs"
                >
                  <span className="text-slate-200 font-medium truncate">{node.name}</span>
                  <span className="text-slate-400 font-mono-tabular shrink-0 ml-2">
                    {node.type} · {node.childrenCount}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* GitHub Repository & Open Source Audit Table */}
          <div>
            <h3 className="text-sm font-semibold text-white mb-2.5">
              Báo Cáo Audit Repository & Giấy Phép (Xem thêm ASSET_MANIFEST.md)
            </h3>
            <div className="border border-white/10 rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#151c2b] text-slate-300 border-b border-white/10">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Repository / Nguồn</th>
                    <th className="py-2.5 px-3 font-semibold">Giấy Phép</th>
                    <th className="py-2.5 px-3 font-semibold">Vai Trò Kỹ Thuật</th>
                    <th className="py-2.5 px-3 font-semibold">Trạng Thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 bg-[#0e131d]">
                  {REPO_AUDIT_LIST.map((row) => (
                    <tr key={row.name}>
                      <td className="py-2 px-3 font-mono-tabular text-sky-300">{row.name}</td>
                      <td className="py-2 px-3 text-slate-300 whitespace-nowrap">{row.license}</td>
                      <td className="py-2 px-3 text-slate-400">{row.role}</td>
                      <td className="py-2 px-3 text-emerald-400 whitespace-nowrap">{row.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
