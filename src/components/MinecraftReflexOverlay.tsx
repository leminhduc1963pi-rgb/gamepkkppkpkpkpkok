import React, { useState, useEffect } from 'react';
import { minecraftReflex, ReflexConfig, ReflexPipelineMetrics } from '../engine/MinecraftReflexEngine';

interface MinecraftReflexOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MinecraftReflexOverlay: React.FC<MinecraftReflexOverlayProps> = ({ isOpen, onClose }) => {
  const [config, setConfig] = useState<ReflexConfig>(minecraftReflex.getConfig());
  const [metrics, setMetrics] = useState<ReflexPipelineMetrics>(minecraftReflex.getMetrics());
  const [activeTab, setActiveTab] = useState<'general' | 'debug'>('general');

  useEffect(() => {
    if (!isOpen) return;
    setMetrics(minecraftReflex.getMetrics());
    const timer = setInterval(() => {
      setMetrics(minecraftReflex.getMetrics());
    }, 250); // 4Hz anti-flicker throttle
    return () => clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  const updateField = (key: keyof ReflexConfig, val: any) => {
    const updated = { ...config, [key]: val };
    setConfig(updated);
    minecraftReflex.updateConfig(updated);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4 animate-fade-in">
      <div className="bg-[#121318] border border-[#2d3139] rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col text-slate-100">
        {/* Header */}
        <div className="px-6 py-4 bg-[#1a1b22] border-b border-[#2d3139] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
            <div>
              <h2 className="text-lg font-bold text-emerald-400 tracking-wide">Minecraft-Reflex (Reflex AntiLag) v2.4</h2>
              <p className="text-xs text-slate-400">Synchronous Frame Warp, NVIDIA Reflex VK_NV_low_latency2 & Software VBlank Scheduler</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white px-3 py-1.5 rounded-lg bg-[#252732] hover:bg-[#323543] transition text-sm font-semibold"
          >
            Đóng [ESC]
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#2d3139] bg-[#16171e] px-6 gap-6">
          <button
            onClick={() => setActiveTab('general')}
            className={`py-3 text-sm font-bold border-b-2 transition ${
              activeTab === 'general' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            ⚙️ Cài đặt chung (General)
          </button>
          <button
            onClick={() => setActiveTab('debug')}
            className={`py-3 text-sm font-bold border-b-2 transition ${
              activeTab === 'debug' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            📊 Hiển thị & Gỡ lỗi (F3 Telemetry)
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto max-h-[65vh] space-y-6">
          {activeTab === 'general' ? (
            <div className="space-y-5">
              {/* Toggle Reflex */}
              <div className="flex items-center justify-between bg-[#1a1b22] p-4 rounded-xl border border-[#2d3139]">
                <div>
                  <div className="font-semibold text-sm">Bật Reflex AntiLag</div>
                  <div className="text-xs text-slate-400">Tính năng tổng kiểm soát độ trễ đầu vào & GPU</div>
                </div>
                <input
                  type="checkbox"
                  checked={config.enabled}
                  onChange={(e) => updateField('enabled', e.target.checked)}
                  className="w-5 h-5 accent-emerald-500 rounded cursor-pointer"
                />
              </div>

              {/* Low Latency Backend */}
              <div className="bg-[#1a1b22] p-4 rounded-xl border border-[#2d3139] space-y-2">
                <label className="text-sm font-semibold block">Độ trễ thấp Backend (Vulkan / WebGL)</label>
                <select
                  value={config.lowLatencyBackend}
                  onChange={(e) => updateField('lowLatencyBackend', e.target.value)}
                  className="w-full bg-[#252732] border border-[#3b3e4d] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="auto">Tự động (Ưu tiên nguyên bản / Trình điều khiển)</option>
                  <option value="software">Cưỡng chế bộ lập lịch phần mềm (Software Scheduler)</option>
                  <option value="nvidia">NVIDIA Reflex (VK_NV_low_latency2)</option>
                  <option value="amd">AMD Anti-Lag 2 (VK_AMD_anti_lag)</option>
                </select>
              </div>

              {/* NVIDIA Reflex + Boost */}
              <div className="flex items-center justify-between bg-[#1a1b22] p-4 rounded-xl border border-[#2d3139]">
                <div>
                  <div className="font-semibold text-sm">NVIDIA Reflex + Boost</div>
                  <div className="text-xs text-slate-400">Giữ xung nhịp GPU cao ở cảnh CPU nghẽn</div>
                </div>
                <input
                  type="checkbox"
                  checked={config.nvidiaReflexBoost}
                  onChange={(e) => updateField('nvidiaReflexBoost', e.target.checked)}
                  className="w-5 h-5 accent-emerald-500 rounded cursor-pointer"
                />
              </div>

              {/* Frame Warp Mode */}
              <div className="bg-[#1a1b22] p-4 rounded-xl border border-[#2d3139] space-y-2">
                <label className="text-sm font-semibold block">Tải xuống Frame Warp (Asynchronous Reprojection)</label>
                <select
                  value={config.frameWarpMode}
                  onChange={(e) => updateField('frameWarpMode', e.target.value)}
                  className="w-full bg-[#252732] border border-[#3b3e4d] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="off">Tắt (Off)</option>
                  <option value="3dof">3DoF 帧尾视角重投影 (3DoF Frame Tail Reprojection)</option>
                  <option value="6dof">6DoF 旋转+位移深度重投影 (6DoF Rotation + Depth Reprojection)</option>
                </select>
              </div>

              {/* Overscan Percent */}
              <div className="bg-[#1a1b22] p-4 rounded-xl border border-[#2d3139] space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="font-semibold">Frame Warp Overscan (Quét quá mức): {config.overscanPercent}%</span>
                  <span className="text-xs text-emerald-400">0% - 40%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={40}
                  step={5}
                  value={config.overscanPercent}
                  onChange={(e) => updateField('overscanPercent', Number(e.target.value))}
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>

              {/* Precision FPS Cap & VRR Auto Cap */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[#1a1b22] p-4 rounded-xl border border-[#2d3139] space-y-2">
                  <label className="text-sm font-semibold block">Giới hạn FPS chính xác (0 = Không giới hạn)</label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={config.precisionFpsCap}
                    onChange={(e) => updateField('precisionFpsCap', Number(e.target.value))}
                    className="w-full bg-[#252732] border border-[#3b3e4d] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="bg-[#1a1b22] p-4 rounded-xl border border-[#2d3139] flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-sm">VRR Auto Safe Cap</div>
                    <div className="text-xs text-slate-400">G-SYNC / FreeSync giới hạn an toàn</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.vrrAutoCap}
                    onChange={(e) => updateField('vrrAutoCap', e.target.checked)}
                    className="w-5 h-5 accent-emerald-500 rounded cursor-pointer"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Telemetry Switches */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-center justify-between bg-[#1a1b22] p-4 rounded-xl border border-[#2d3139]">
                  <span className="text-sm font-semibold">Hiển thị thẻ Reflex Metrics (F3)</span>
                  <input
                    type="checkbox"
                    checked={config.showMetrics}
                    onChange={(e) => updateField('showMetrics', e.target.checked)}
                    className="w-5 h-5 accent-emerald-500 rounded cursor-pointer"
                  />
                </div>
                <div className="flex items-center justify-between bg-[#1a1b22] p-4 rounded-xl border border-[#2d3139]">
                  <span className="text-sm font-semibold">Hiển thị Sơ đồ dòng thời gian (Gantt)</span>
                  <input
                    type="checkbox"
                    checked={config.showTimelineGantt}
                    onChange={(e) => updateField('showTimelineGantt', e.target.checked)}
                    className="w-5 h-5 accent-emerald-500 rounded cursor-pointer"
                  />
                </div>
              </div>

              {/* Live F3 Gantt Preview Box */}
              <div className="bg-[#0b0c10] border border-[#2d3139] p-4 rounded-xl font-mono text-xs space-y-2 text-emerald-400 shadow-inner">
                <div className="text-slate-300 font-bold border-b border-[#2d3139] pb-2 flex justify-between">
                  <span>[Reflex Pipeline] PC: {metrics.totalLatencyMs}ms (Sleep: {metrics.sleepMs}ms | Drv: {metrics.driverMs}ms)</span>
                  <span className="text-emerald-400">@cap {config.precisionFpsCap} · VSync-2</span>
                </div>
                <div>├─ Last │ {minecraftReflex.renderGanttRow('Last', 5, 30)} GPU done: T+{metrics.lastGpuCompleteMs}ms | AlignErr: {metrics.alignErrorMs}ms</div>
                <div>├─ Input │ {minecraftReflex.renderGanttRow('Input', 0, 5)} Input: T+{metrics.inputSampleMs}ms</div>
                <div>├─ Sim │ {minecraftReflex.renderGanttRow('Sim', 2, 10)} Simulation: {metrics.simulationMs}ms</div>
                <div>├─ Submit │ {minecraftReflex.renderGanttRow('Submit', 12, 18)} RenderSubmit: {metrics.renderSubmitMs}ms</div>
                <div>├─ Present │ {minecraftReflex.renderGanttRow('Present', 30, 4)} Present: {metrics.presentMs}ms</div>
                <div>├─ Drv │ {minecraftReflex.renderGanttRow('Drv', 12, 12)} Driver: {metrics.driverMs}ms</div>
                <div>├─ OSQ │ {minecraftReflex.renderGanttRow('OSQ', 24, 2)} OSQueue: {metrics.osQueueMs}ms</div>
                <div>└─ GPU │ {minecraftReflex.renderGanttRow('GPU', 14, 45)} GPU: {metrics.gpuExecutionMs}ms (Exec) + {metrics.gpuQueueMs}ms</div>
                <div className="pt-2 text-slate-400 border-t border-[#2d3139] flex justify-between">
                  <span>[Async Warp] FPS: {metrics.asyncWarpFps} · Mode: {config.frameWarpMode.toUpperCase()}</span>
                  <span className="text-emerald-300 font-bold">Overscan: {config.overscanPercent}%</span>
                </div>
              </div>

              {/* Manual Align Bias */}
              <div className="bg-[#1a1b22] p-4 rounded-xl border border-[#2d3139] space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="font-semibold">Thủ công對齊偏置 (Manual Align Bias): {config.manualAlignBiasMs} ms</span>
                  <span className="text-xs text-slate-400">Tích cực = Trễ, Tiêu cực = Sớm</span>
                </div>
                <input
                  type="range"
                  min={-5.0}
                  max={5.0}
                  step={0.1}
                  value={config.manualAlignBiasMs}
                  onChange={(e) => updateField('manualAlignBiasMs', Number(e.target.value))}
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#1a1b22] border-t border-[#2d3139] flex justify-between items-center text-xs text-slate-400">
          <span>Minecraft-Reflex v2.4 (VK_NV_low_latency2 + Software Frame Warp)</span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold transition shadow-lg shadow-emerald-900/30"
          >
            Lưu & Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
