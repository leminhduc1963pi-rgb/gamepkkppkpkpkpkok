import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Cpu,
  Film,
  FolderOpen,
  Mic,
  Pause,
  Play,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Square,
  Trash2,
  Users,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { BackgroundRuntimeStatus } from '../engine/BackgroundRuntimeEngine';
import { BENCHMARK_SCENARIOS, BenchmarkResult, BenchmarkScenarioId } from '../engine/BenchmarkEngine';
import {
  CommentatorFrequency,
  CommentatorGender,
  CommentatorLine,
  CommentatorSettings,
  CommentatorStyle,
  CommentatorVoiceEngine,
} from '../engine/CommentatorSystem';
import { GameEngine } from '../engine/GameEngine';
import { VerificationSuiteReport } from '../engine/VerificationSuite';
import {
  AvSyncProbeReport,
  VideoAudioSourceMode,
  VideoCodecFamily,
  VideoCommentaryLang,
  VideoContainerFormat,
  VideoExportConfig,
  VideoExportStatus,
  VideoFpsPreset,
  VideoResolutionPreset,
  VideoSubtitleMode,
} from '../engine/VideoExportEngine';
import {
  fetchTtsBackendStatus,
  getDefaultVoiceForProvider,
  OfflineTtsConfig,
  TTS_VOICE_OPTIONS,
  TtsBackendStatus,
  TtsProvider,
} from '../engine/OfflineTtsMixer';
import { VoiceTelemetry } from '../engine/VoiceSystem';
import { GraphicsQuality } from '../types/game';

type StudioTab = 'crowd' | 'voices' | 'video' | 'benchmark' | 'qa';

export interface BatchExportProgress {
  active: boolean;
  paused: boolean;
  currentIndex: number;
  total: number;
  completed: number;
  failed: number;
  lastFilename?: string;
}

interface UpgradeStudioModalProps {
  open: boolean;
  onClose: () => void;
  engine: GameEngine | null;
  recording: boolean;
  onToggleSyncedRecord: () => void;
  onQualityChange: (q: GraphicsQuality) => void;
  onToast: (msg: string) => void;
  batchProgress?: BatchExportProgress | null;
  onPauseResumeBatch?: () => void;
  onStopBatch?: () => void;
}

const QUALITY_OPTIONS: Array<{ id: GraphicsQuality; label: string; note: string }> = [
  { id: 'low', label: 'Thấp (Low)', note: '320 hạt · Tiết kiệm tối đa' },
  { id: 'medium', label: 'Trung Bình', note: '600 hạt · Cân bằng mượt mà' },
  { id: 'high', label: 'Cao (High)', note: '950 hạt · Chuẩn chiến trường' },
  { id: 'ultra', label: 'Siêu Cao (Ultra)', note: '1.250 hạt · Sóng nước & tán cây' },
  { id: 'cinematic', label: 'Điện Ảnh 4K', note: '1.400 hạt · Hậu kỳ tối đa' },
];

export const UpgradeStudioModal: React.FC<UpgradeStudioModalProps> = ({
  open,
  onClose,
  engine,
  recording,
  onToggleSyncedRecord,
  onQualityChange,
  onToast,
  batchProgress,
  onPauseResumeBatch,
  onStopBatch,
}) => {
  const [tab, setTab] = useState<StudioTab>('crowd');
  const [quality, setQuality] = useState<GraphicsQuality>('high');
  const [vfxIntensity, setVfxIntensityState] = useState<number>(0.78);
  const [particleStats, setParticleStats] = useState({ active: 0, budget: 950 });
  const [crowdCounts, setCrowdCounts] = useState({ heroes: 0, bosses: 0 });
  const [voiceTelemetry, setVoiceTelemetry] = useState<VoiceTelemetry | null>(null);
  const [commentSettings, setCommentSettings] = useState<CommentatorSettings | null>(null);
  const [commentHistory, setCommentHistory] = useState<CommentatorLine[]>([]);
  const [videoConfig, setVideoConfig] = useState<VideoExportConfig | null>(null);
  const [videoStatus, setVideoStatus] = useState<VideoExportStatus | null>(null);
  const [ttsConfig, setTtsConfig] = useState<OfflineTtsConfig | null>(null);
  const [ttsBackendStatus, setTtsBackendStatus] = useState<TtsBackendStatus | null>(null);
  const [previewingTts, setPreviewingTts] = useState(false);
  const [avProbe, setAvProbe] = useState<AvSyncProbeReport | null>(null);
  const [probingSync, setProbingSync] = useState(false);
  const [deckStats, setDeckStats] = useState<{
    loadedLines: number;
    totalLibraryLines: number;
    seenCount: number;
    categoriesLoaded: number;
    totalCategories: number;
    languageMode: VideoCommentaryLang;
  } | null>(null);
  const [bgStatus, setBgStatus] = useState<BackgroundRuntimeStatus | null>(null);

  const [benchResults, setBenchResults] = useState<BenchmarkResult[]>([]);
  const [runningBench, setRunningBench] = useState(false);
  const [qaReport, setQaReport] = useState<VerificationSuiteReport | null>(null);
  const [runningQa, setRunningQa] = useState(false);

  useEffect(() => {
    if (!open || !engine) return;
    void fetchTtsBackendStatus().then(setTtsBackendStatus);
    const syncNow = () => {
      const api = engine.getUpgradeStudioApi();
      setQuality(api.getQuality());
      setVfxIntensityState(api.getVfxIntensity());
      setParticleStats(api.getParticleStats());
      setCrowdCounts(api.getCrowdCounts());
      setVoiceTelemetry(api.getVoiceTelemetry());
      setCommentSettings(api.getCommentatorSettings());
      setCommentHistory(api.getCommentatorHistory());
      setVideoConfig(api.getVideoConfig());
      setTtsConfig(api.getTtsConfig());
      setVideoStatus(api.getVideoStatus());
      setDeckStats(api.getCommentaryDeckStats());
      setBgStatus(api.getBackgroundRuntimeStatus());
    };
    syncNow();
    const id = window.setInterval(syncNow, recording ? 180 : 450);
    return () => window.clearInterval(id);
  }, [open, engine, recording]);

  if (!open || !engine) return null;
  const api = engine.getUpgradeStudioApi();

  const applyQuality = (q: GraphicsQuality) => {
    setQuality(q);
    api.setQuality(q);
    onQualityChange(q);
    setParticleStats(api.getParticleStats());
    onToast(`Đã đặt chất lượng đồ họa: ${q.toUpperCase()}`);
  };

  const applyCrowdPreset = (heroes: number, bosses: number, label: string) => {
    api.configureCrowd(heroes, bosses);
    setCrowdCounts(api.getCrowdCounts());
    onToast(`Đã triển khai ${label}`);
  };

  const updateComment = (patch: Partial<CommentatorSettings>) => {
    api.updateCommentatorSettings(patch);
    setCommentSettings(api.getCommentatorSettings());
  };

  const updateVideo = (patch: Partial<VideoExportConfig>) => {
    api.updateVideoConfig(patch);
    setVideoConfig(api.getVideoConfig());
    setVideoStatus(api.getVideoStatus());
  };

  const updateTts = (patch: Partial<OfflineTtsConfig>) => {
    api.updateTtsConfig(patch);
    setTtsConfig(api.getTtsConfig());
    setVideoStatus(api.getVideoStatus());
  };

  const handlePreviewTts = async () => {
    setPreviewingTts(true);
    try {
      const res = await api.previewTtsVoice();
      onToast(
        `Đã giải mã ${res.segments.length} đoạn thoại (${(res.totalBytes / 1024).toFixed(1)} KB · ${res.totalSpeechSec.toFixed(1)}s) qua ${res.providerSummary}!`,
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Lỗi tổng hợp giọng đọc TTS.');
    } finally {
      setPreviewingTts(false);
    }
  };

  const handleRunAvProbe = async () => {
    setProbingSync(true);
    try {
      const rep = await api.runAvSyncProbe();
      setAvProbe(rep);
    } finally {
      setProbingSync(false);
    }
  };

  const handleRunScenario = async (id: BenchmarkScenarioId) => {
    setRunningBench(true);
    try {
      const res = await api.runBenchmarkScenario(id);
      setBenchResults((prev) => [...prev.filter((r) => r.id !== res.id), res].sort((a, b) => a.id.localeCompare(b.id)));
      onToast(`Hoàn tất Kịch bản ${res.id}: ${res.avgFps} FPS`);
    } finally {
      setRunningBench(false);
    }
  };

  const handleRunAllBenchmarks = async () => {
    setRunningBench(true);
    setBenchResults([]);
    try {
      await api.runAllBenchmarks((res) => {
        setBenchResults((prev) => [...prev, res]);
      });
      onToast('Đã hoàn thành toàn bộ Benchmark A–G!');
    } finally {
      setRunningBench(false);
    }
  };

  const handleRunQa = async () => {
    setRunningQa(true);
    try {
      const rep = await api.runVerificationSuite();
      setQaReport(rep);
      onToast(`Kiểm định ${rep.totalCount} hạng mục: ${rep.passedCount}/${rep.totalCount} ĐẠT`);
    } finally {
      setRunningQa(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col sro-panel rounded-xl overflow-hidden text-[#efe6cf]">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#8a7243]/50 bg-[#120e0a]">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f3d58a]">
              AAA Combat, AI Voices &amp; Export Studio
            </h2>
            <p className="text-xs text-[#b9aa8a]">
              Điều khiển Đám Đông 2.000 đơn vị · Giọng 5.000 Tướng &amp; 100 Boss · BLV AI · Quay Video Đồng Bộ A/V · Benchmark A–G
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md border border-[#8a7243]/60 hover:bg-[#2a2016] text-[#d5c39c]"
            aria-label="Đóng AAA Studio"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="flex flex-wrap items-center gap-1.5 px-5 py-2.5 border-b border-[#8a7243]/40 bg-[#17120d]">
          {[
            { id: 'crowd', label: 'Chất Lượng & Đám Đông', icon: <Users className="w-3.5 h-3.5" /> },
            { id: 'voices', label: 'Giọng Nói & BLV AI', icon: <Mic className="w-3.5 h-3.5" /> },
            { id: 'video', label: 'Xuất Video Đồng Bộ', icon: <Film className="w-3.5 h-3.5" /> },
            { id: 'benchmark', label: 'Benchmark A–G', icon: <Activity className="w-3.5 h-3.5" /> },
            { id: 'qa', label: 'Kiểm Định 13 Hệ Thống', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id as StudioTab)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? 'bg-[#c8a55b] text-[#140f09] border-[#f3d58a]'
                  : 'bg-[#1e1812] hover:bg-[#2b2219] text-[#d5c39c] border-[#8a7243]/50'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === 'crowd' && (
            <div className="space-y-5">
              <section className="rounded-lg border border-[#8a7243]/45 bg-[#120e0a] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#f3d58a]">Chất Lượng Đồ Họa &amp; Ngân Sách Hạt VFX</h3>
                    <p className="text-xs text-[#b9aa8a]">
                      Đang hoạt động:{' '}
                      <span className="font-mono-tabular text-amber-300">
                        {particleStats.active} / {particleStats.budget}
                      </span>{' '}
                      hạt · Sóng nước · Rạn đất · Tán cây rung theo xung lực
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {QUALITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => applyQuality(opt.id)}
                      className={`p-2.5 rounded-md border text-left transition-colors ${
                        quality === opt.id
                          ? 'bg-[#332412] border-[#f3d58a] text-[#fff2cc]'
                          : 'bg-[#1a1510] hover:bg-[#261e16] border-[#8a7243]/45 text-[#cbb88f]'
                      }`}
                    >
                      <div className="text-xs font-bold">{opt.label}</div>
                      <div className="text-[10px] text-[#a89878] mt-0.5">{opt.note}</div>
                    </button>
                  ))}
                </div>

                <div className="mt-4 pt-3 border-t border-[#8a7243]/35 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-bold text-[#f3d58a]">Độ Sáng Kỹ Năng (Chống Chói VFX)</span>
                      <span className="ml-2 text-[#b9aa8a] font-mono-tabular">
                        {Math.round(vfxIntensity * 100)}%
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {[
                        { label: 'Dịu Mắt 55%', val: 0.55 },
                        { label: 'Cân Bằng 78%', val: 0.78 },
                        { label: 'Rực Rỡ 105%', val: 1.05 },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          onClick={() => {
                            api.setVfxIntensity(preset.val);
                            setVfxIntensityState(preset.val);
                          }}
                          className={`px-2 py-1 rounded border text-[11px] font-semibold ${
                            Math.abs(vfxIntensity - preset.val) < 0.03
                              ? 'bg-[#c8a55b] text-[#140f09] border-[#f3d58a]'
                              : 'bg-[#1a1510] hover:bg-[#261e16] text-[#cbb88f] border-[#8a7243]/50'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    type="range"
                    min={35}
                    max={125}
                    value={Math.round(vfxIntensity * 100)}
                    onChange={(e) => {
                      const nextVal = Number(e.target.value) / 100;
                      api.setVfxIntensity(nextVal);
                      setVfxIntensityState(nextVal);
                    }}
                    className="w-full accent-amber-400"
                  />
                </div>
              </section>

              <section className="rounded-lg border border-[#8a7243]/45 bg-[#120e0a] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#f3d58a]">Triển Khai Đám Đông GPU Instanced &amp; Thử AoE</h3>
                    <p className="text-xs text-[#b9aa8a]">
                      Đang hiển thị:{' '}
                      <span className="font-mono-tabular text-sky-300">{crowdCounts.heroes} Tướng</span> ·{' '}
                      <span className="font-mono-tabular text-rose-300">{crowdCounts.bosses} Boss</span> (chỉ 6 Draw Calls qua GPU InstancedMesh + SpatialHashGrid O(1))
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      const hit = api.triggerCrowdAoE();
                      onToast(`Bùng nổ AoE xung quanh người chơi — tác động ${hit} đơn vị & rung tán cây!`);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-orange-400/70 bg-[#3a1c10] hover:bg-[#4e2414] text-xs font-bold text-orange-200 whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Kích Nổ AoE Lửa + Sóng Cây
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {[
                    { h: 0, b: 0, label: 'Tắt Đám Đông (0)' },
                    { h: 100, b: 0, label: '100 Tướng (A)' },
                    { h: 500, b: 0, label: '500 Tướng (B)' },
                    { h: 1000, b: 0, label: '1.000 Tướng (C)' },
                    { h: 500, b: 100, label: '500 Tướng + 100 Boss (D)' },
                    { h: 1000, b: 1000, label: '1.000 Tướng + 1.000 Boss (E)' },
                  ].map((p) => (
                    <button
                      key={p.label}
                      onClick={() => applyCrowdPreset(p.h, p.b, p.label)}
                      className="px-3 py-1.5 rounded-md border border-[#8a7243]/60 bg-[#1c1610] hover:bg-[#2a2117] text-xs font-semibold text-[#efe6cf] whitespace-nowrap shrink-0"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </section>
            </div>
          )}

          {tab === 'voices' && voiceTelemetry && commentSettings && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <section className="rounded-lg border border-[#8a7243]/45 bg-[#120e0a] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#f3d58a]">Hệ Thống Giọng 5.000 Nhân Vật &amp; 100 Boss</h3>
                  <span className="font-mono-tabular text-[11px] text-[#b9aa8a]">
                    {voiceTelemetry.voiceGroups} nhóm tướng · {voiceTelemetry.bossArchetypes} archetype Boss
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      api.setCharacterVoices(!voiceTelemetry.characterVoicesEnabled);
                      setVoiceTelemetry(api.getVoiceTelemetry());
                    }}
                    className={`px-3 py-2 rounded-md border text-xs font-semibold ${
                      voiceTelemetry.characterVoicesEnabled
                        ? 'bg-[#1a3324] border-emerald-400/60 text-emerald-200'
                        : 'bg-[#1e1812] border-[#8a7243]/50 text-[#9f8f70]'
                    }`}
                  >
                    Giọng Nhân Vật: {voiceTelemetry.characterVoicesEnabled ? 'BẬT' : 'TẮT'}
                  </button>
                  <button
                    onClick={() => {
                      api.setBossVoices(!voiceTelemetry.bossVoicesEnabled);
                      setVoiceTelemetry(api.getVoiceTelemetry());
                    }}
                    className={`px-3 py-2 rounded-md border text-xs font-semibold ${
                      voiceTelemetry.bossVoicesEnabled
                        ? 'bg-[#36161d] border-rose-400/60 text-rose-200'
                        : 'bg-[#1e1812] border-[#8a7243]/50 text-[#9f8f70]'
                    }`}
                  >
                    Giọng Boss Gầm: {voiceTelemetry.bossVoicesEnabled ? 'BẬT' : 'TẮT'}
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => {
                      const line = api.previewHeroVoice();
                      if (line) onToast(`Thoại Tướng: "${line}"`);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-sky-400/60 bg-[#112438] hover:bg-[#193450] text-xs font-semibold text-sky-200 whitespace-nowrap shrink-0"
                  >
                    <Volume2 className="w-3.5 h-3.5" /> Thử Giọng Tướng Hiện Tại
                  </button>
                  <button
                    onClick={() => {
                      const line = api.previewBossVoice();
                      if (line) onToast(`Thoại Boss: "${line}"`);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-rose-400/60 bg-[#2e1319] hover:bg-[#411a23] text-xs font-semibold text-rose-200 whitespace-nowrap shrink-0"
                  >
                    <Volume2 className="w-3.5 h-3.5" /> Thử Giọng Boss Gầm
                  </button>
                </div>

                <div className="text-xs text-[#b9aa8a] font-mono-tabular pt-1">
                  LRU Cache Formant Buffer: {voiceTelemetry.cacheSize} / 96 · Hits: {voiceTelemetry.cacheHits} · Misses:{' '}
                  {voiceTelemetry.cacheMisses} (Đi qua AudioMixer để thu vào video)
                </div>
              </section>

              <section className="rounded-lg border border-[#8a7243]/45 bg-[#120e0a] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#f3d58a]">Bình Luận Viên AI (BLV Chính + Co-Host)</h3>
                  <button
                    onClick={() => api.triggerSampleCommentary()}
                    className="px-2.5 py-1 rounded border border-[#c8a55b]/70 bg-[#2a2013] hover:bg-[#3a2c1a] text-[11px] font-semibold text-[#f3d58a] whitespace-nowrap shrink-0"
                  >
                    Thử Bình Luận
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    onClick={() => updateComment({ enabled: !commentSettings.enabled })}
                    className={`px-3 py-1.5 rounded border font-semibold ${
                      commentSettings.enabled
                        ? 'bg-[#1a3324] border-emerald-400/60 text-emerald-200'
                        : 'bg-[#1e1812] border-[#8a7243]/50 text-[#9f8f70]'
                    }`}
                  >
                    BLV AI: {commentSettings.enabled ? 'BẬT' : 'TẮT'}
                  </button>
                  <button
                    onClick={() => updateComment({ coHostEnabled: !commentSettings.coHostEnabled })}
                    className={`px-3 py-1.5 rounded border font-semibold ${
                      commentSettings.coHostEnabled
                        ? 'bg-[#17283b] border-sky-400/60 text-sky-200'
                        : 'bg-[#1e1812] border-[#8a7243]/50 text-[#9f8f70]'
                    }`}
                  >
                    Co-Host Phân Tích: {commentSettings.coHostEnabled ? 'BẬT' : 'TẮT'}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b9aa8a]">Phong cách</span>
                    <select
                      value={commentSettings.style}
                      onChange={(e) => updateComment({ style: e.target.value as CommentatorStyle })}
                      className="w-full rounded bg-[#1b1510] border border-[#8a7243]/60 px-2 py-1 text-xs"
                    >
                      <option value="mrbeast">MrBeast Hype (Bùng Nổ VN)</option>
                      <option value="esports">Esports Sôi Động</option>
                      <option value="epic">Sử Thi Cổ Trang</option>
                      <option value="tactical">Phân Tích Chiến Thuật</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b9aa8a]">Giọng AI (Neural)</span>
                    <select
                      value={commentSettings.voiceEngine || 'auto'}
                      onChange={(e) => updateComment({ voiceEngine: e.target.value as CommentatorVoiceEngine })}
                      className="w-full rounded bg-[#1b1510] border border-[#8a7243]/60 px-2 py-1 text-xs"
                    >
                      <option value="auto">Tự Động (Gemini 3.8 / Edge VN)</option>
                      <option value="gemini">Gemini 3.8 Cảm Xúc Cao</option>
                      <option value="edge">Edge Neural VN (Nhanh)</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b9aa8a]">Giọng BLV Chính</span>
                    <select
                      value={commentSettings.mainGender}
                      onChange={(e) => updateComment({ mainGender: e.target.value as CommentatorGender })}
                      className="w-full rounded bg-[#1b1510] border border-[#8a7243]/60 px-2 py-1 text-xs"
                    >
                      <option value="male">Nam</option>
                      <option value="female">Nữ</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b9aa8a]">Tần suất nói</span>
                    <select
                      value={commentSettings.frequency}
                      onChange={(e) => updateComment({ frequency: e.target.value as CommentatorFrequency })}
                      className="w-full rounded bg-[#1b1510] border border-[#8a7243]/60 px-2 py-1 text-xs"
                    >
                      <option value="low">Ít</option>
                      <option value="medium">Vừa</option>
                      <option value="high">Nhiều</option>
                    </select>
                  </label>
                </div>

                <label className="block text-xs space-y-1">
                  <div className="flex justify-between text-[#b9aa8a]">
                    <span>Âm lượng Bình luận viên</span>
                    <span className="font-mono-tabular">{Math.round(commentSettings.volume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(commentSettings.volume * 100)}
                    onChange={(e) => updateComment({ volume: Number(e.target.value) / 100 })}
                    className="w-full accent-amber-400"
                  />
                </label>

                <div className="border-t border-[#8a7243]/35 pt-2 max-h-32 overflow-y-auto space-y-1">
                  {commentHistory.length === 0 ? (
                    <div className="text-[11px] text-[#8f8064]">Chưa có câu tường thuật nào. Nhấn &ldquo;Thử Bình Luận&rdquo; hoặc bắt đầu giao tranh.</div>
                  ) : (
                    commentHistory.slice(0, 6).map((c) => (
                      <div key={c.id} className="text-[11px] leading-snug">
                        <span className="font-bold text-[#f3d58a]">{c.speaker}:</span>{' '}
                        <span className="text-[#efe6cf]">{c.text}</span>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          )}

          {tab === 'video' && videoConfig && (
            <div className="space-y-4">
              <section className="rounded-lg border border-[#8a7243]/45 bg-[#120e0a] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#f3d58a]">
                      Kết Xuất Video Offline (WebGL + Canvas 2D + WebCodecs)
                    </h3>
                    <p className="text-xs text-[#b9aa8a]">
                      Kết xuất từng khung hình ở đúng độ phân giải mục tiêu (HD → 4K), vẽ trực tiếp HUD trên Canvas 2D,
                      mã hóa phần cứng H.264/HEVC/AV1/VP9 đến 250 FPS và đóng gói .MP4 / .WEBM nội bộ (đã xóa hoàn toàn chế độ quay màn hình MediaRecorder).
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleRunAvProbe}
                      disabled={probingSync || recording}
                      className="px-3 py-1.5 rounded-md border border-sky-400/60 bg-[#102236] hover:bg-[#17314e] disabled:opacity-50 text-xs font-semibold text-sky-200 whitespace-nowrap shrink-0"
                    >
                      {probingSync ? 'Đang kiểm tra...' : 'Kiểm Tra Đồng Bộ A/V'}
                    </button>
                    <button
                      onClick={onToggleSyncedRecord}
                      disabled={!recording && !batchProgress?.active && !videoStatus?.webCodecsSupported}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md border text-xs font-bold whitespace-nowrap shrink-0 disabled:opacity-50 ${
                        recording || batchProgress?.active
                          ? 'bg-rose-600 hover:bg-rose-500 border-rose-300 text-white'
                          : 'bg-emerald-700 hover:bg-emerald-600 border-emerald-400 text-white'
                      }`}
                    >
                      {recording || batchProgress?.active ? (
                        <Square className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                      {recording || batchProgress?.active
                        ? 'Hủy Kết Xuất'
                        : videoConfig.batchCount > 1
                          ? `Xuất Hàng Loạt ${videoConfig.batchCount.toLocaleString('vi-VN')} Clip`
                          : 'Bắt Đầu Xuất Video'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b9aa8a]">Cơ chế kết xuất</span>
                    <select
                      value="offline_webcodecs"
                      disabled
                      className="w-full rounded bg-[#1b1510] border border-emerald-500/40 px-2 py-1.5 text-xs text-emerald-300 font-semibold"
                    >
                      <option value="offline_webcodecs">Zero-Copy WebCodecs + OPFS (Vẽ Nội Bộ)</option>
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b9aa8a]">Độ phân giải mục tiêu</span>
                    <select
                      value={videoConfig.resolution}
                      disabled={recording}
                      onChange={(e) => {
                        const res = e.target.value as VideoResolutionPreset;
                        const recBitrate =
                          res === '4k' || res === 'tiktok_4k'
                            ? 45
                            : res === '1440p' ||
                                res === 'tiktok_1440p' ||
                                res === 'portrait_4_5_2k' ||
                                res === 'square_2k'
                              ? 24
                              : res === '720p' || res === 'tiktok_720p'
                                ? 8
                                : 16;
                        updateVideo({
                          resolution: res,
                          bitrateMbps: Math.max(videoConfig.bitrateMbps, recBitrate),
                        });
                      }}
                      className="w-full rounded bg-[#1b1510] border border-[#8a7243]/60 px-2 py-1.5 text-xs"
                    >
                      <optgroup label="Khung Dọc 9:16 (TikTok / YouTube Shorts / Reels)">
                        <option value="tiktok_720p">9:16 HD — 720×1280 (Nhẹ)</option>
                        <option value="tiktok_1080p">9:16 Full HD — 1080×1920 (Chuẩn TikTok / Shorts)</option>
                        <option value="tiktok_1440p">9:16 2K — 1440×2560 (Sắc nét)</option>
                        <option value="tiktok_4k">9:16 4K UHD — 2160×3840 (Ultra Shorts)</option>
                      </optgroup>
                      <optgroup label="Khung Dọc Feed &amp; Vuông (IG / FB / YT / TikTok)">
                        <option value="portrait_4_5_1080">4:5 Dọc Feed — 1080×1350 (IG/FB/YT)</option>
                        <option value="portrait_4_5_2k">4:5 Dọc 2K — 1440×1800 (Sắc nét)</option>
                        <option value="portrait_3_4_1080">3:4 Dọc — 1080×1440 (TikTok/Reels)</option>
                        <option value="portrait_2_3_1080">2:3 Dọc — 1080×1620 (YT Vertical)</option>
                        <option value="square_1080">1:1 Vuông — 1080×1080 (TikTok/YT/FB)</option>
                        <option value="square_2k">1:1 Vuông 2K — 1440×1440 (Master)</option>
                      </optgroup>
                      <optgroup label="Khung Ngang 16:9 (YouTube / Điện Ảnh)">
                        <option value="720p">16:9 HD — 1280×720</option>
                        <option value="1080p">16:9 Full HD — 1920×1080</option>
                        <option value="1440p">16:9 2K QHD — 2560×1440</option>
                        <option value="4k">16:9 4K UHD — 3840×2160</option>
                      </optgroup>
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b9aa8a]">Tốc độ khung hình</span>
                    <select
                      value={videoConfig.fps}
                      disabled={recording}
                      onChange={(e) => updateVideo({ fps: Number(e.target.value) as VideoFpsPreset })}
                      className="w-full rounded bg-[#1b1510] border border-[#8a7243]/60 px-2 py-1.5 text-xs"
                    >
                      <option value={30}>30 FPS</option>
                      <option value={60}>60 FPS</option>
                      <option value={80}>80 FPS</option>
                      <option value={90}>90 FPS</option>
                      <option value={120}>120 FPS</option>
                      <option value={144}>144 FPS</option>
                      <option value={240}>240 FPS (Siêu mượt)</option>
                      <option value={250}>250 FPS (Tối đa)</option>
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b9aa8a]">Codec Phần Cứng</span>
                    <select
                      value={videoConfig.codec}
                      disabled={recording}
                      onChange={(e) => updateVideo({ codec: e.target.value as VideoCodecFamily })}
                      className="w-full rounded bg-[#1b1510] border border-[#8a7243]/60 px-2 py-1.5 text-xs"
                    >
                      <option value="avc">H.264 / AVC (GPU Nhanh · Mặc định)</option>
                      <option value="auto">Tự động chọn tốt nhất</option>
                      <option value="hevc">HEVC / H.265</option>
                      <option value="av1">AV1</option>
                      <option value="vp9">VP9</option>
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b9aa8a]">Định dạng đóng gói</span>
                    <select
                      value={videoConfig.container}
                      disabled={recording}
                      onChange={(e) => updateVideo({ container: e.target.value as VideoContainerFormat })}
                      className="w-full rounded bg-[#1b1510] border border-[#8a7243]/60 px-2 py-1.5 text-xs"
                    >
                      <option value="mp4">.MP4 (mp4-muxer)</option>
                      <option value="webm">.WEBM (webm-muxer)</option>
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b9aa8a]">Thời lượng xuất video</span>
                    <select
                      value={videoConfig.clipDurationSec}
                      disabled={recording}
                      onChange={(e) => updateVideo({ clipDurationSec: Number(e.target.value) })}
                      className="w-full rounded bg-[#1b1510] border border-[#8a7243]/60 px-2 py-1.5 text-xs disabled:opacity-50"
                    >
                      <option value={10}>10 giây (Test nhanh · MP4 Offline)</option>
                      <option value={30}>30 giây (MP4 Offline)</option>
                      <option value={60}>1 phút (MP4 Offline)</option>
                      <option value={120}>2 phút (MP4 Offline + BLV &amp; Game Audio)</option>
                      <option value={300}>5 phút (MP4 Offline · Siêu nét + Đủ âm thanh)</option>
                      <option value={900}>15 phút (MP4 Offline · OPFS)</option>
                      <option value={3600}>1 tiếng (MP4 Offline · OPFS / Nét cao)</option>
                      <option value={7200}>2 tiếng (Tối đa MP4 Offline · OPFS + Full Âm Thanh)</option>
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b9aa8a]">Bitrate Video</span>
                    <select
                      value={videoConfig.bitrateMbps}
                      disabled={recording}
                      onChange={(e) => updateVideo({ bitrateMbps: Number(e.target.value) })}
                      className="w-full rounded bg-[#1b1510] border border-[#8a7243]/60 px-2 py-1.5 text-xs"
                    >
                      <option value={8}>8 Mbps (Nhẹ)</option>
                      <option value={16}>16 Mbps (Chuẩn HD)</option>
                      <option value={24}>24 Mbps (Cao 2K/4K)</option>
                      <option value={45}>45 Mbps (Siêu nét 4K)</option>
                      <option value={80}>80 Mbps (4K 120–250 FPS)</option>
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] text-[#b9aa8a]">Nguồn Âm Thanh</span>
                    <select
                      value={videoConfig.audioMode}
                      disabled={recording}
                      onChange={(e) => updateVideo({ audioMode: e.target.value as VideoAudioSourceMode })}
                      className="w-full rounded bg-[#1b1510] border border-[#8a7243]/60 px-2 py-1.5 text-xs"
                    >
                      <option value="full_mix">Toàn Bộ (SFX + Nhạc + Giọng + BLV)</option>
                      <option value="sfx_music_only">Chỉ SFX + Nhạc nền</option>
                      <option value="voice_commentator_only">Ưu Tiên Giọng + BLV</option>
                      <option value="silent">Không Âm Thanh</option>
                    </select>
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-[#efe6cf] cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={recording}
                      checked={videoConfig.includeHud}
                      onChange={(e) => updateVideo({ includeHud: e.target.checked })}
                      className="accent-amber-400"
                    />
                    <span>
                      Hiển thị HUD đầy đủ (Nhân vật, HP/MP, Boss, Radar, Kỹ năng) ·{' '}
                      <span className="text-emerald-300 font-semibold">
                        {videoConfig.includeHud
                          ? 'Zero-Copy GPU + Trộn HUD trực tiếp trên GPU'
                          : 'Zero-Copy GPU thuần (nhanh nhất)'}
                      </span>
                    </span>
                  </label>
                  {videoStatus && (
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded border ${
                        videoStatus.webCodecsSupported
                          ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-300'
                          : 'border-amber-500/40 bg-amber-950/50 text-amber-300'
                      }`}
                    >
                      {videoStatus.webCodecsSupported
                        ? 'WebCodecs Offline: Sẵn Sàng (Không dùng quay màn hình)'
                        : 'Trình duyệt thiếu WebCodecs — Không thể xuất video offline'}
                    </span>
                  )}
                </div>

                {/* Ngôn Ngữ BLV, Phụ Đề (VietSub / EngSub) & Kho 21.5K Bình Luận */}
                <div className="rounded-md border border-[#8a7243]/45 bg-[#18130e] p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-[#f3d58a]">
                      Ngôn Ngữ BLV &amp; Phụ Đề Video (Random Kho 21.5K Câu Chống Lặp F5)
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      {deckStats && (
                        <span className="font-mono-tabular text-[#b9aa8a]">
                          Đã nạp {deckStats.loadedLines.toLocaleString('vi-VN')}/{deckStats.totalLibraryLines.toLocaleString('vi-VN')} ({deckStats.categoriesLoaded}/{deckStats.totalCategories} chủ đề) · Đã dùng {deckStats.seenCount.toLocaleString('vi-VN')} câu
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={recording || Boolean(batchProgress?.active)}
                        onClick={() => {
                          const nextStats = api.reshuffleCommentaryDeck(false);
                          setDeckStats(nextStats);
                          onToast('Đã đảo ngẫu nhiên lại toàn bộ kho 21.5K bình luận!');
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#2a2117] hover:bg-[#3b2f21] border border-[#8a7243]/60 text-[#f3d58a] font-semibold disabled:opacity-50"
                      >
                        <Shuffle className="w-3 h-3" /> Đảo Ngẫu Nhiên 21.5K
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="text-[11px] text-[#b9aa8a]">Ngôn Ngữ BLV (Voiceover)</span>
                      <select
                        value={videoConfig.commentaryLang}
                        disabled={recording || Boolean(batchProgress?.active)}
                        onChange={(e) => {
                          const nextLang = e.target.value as VideoCommentaryLang;
                          api.setCommentaryLanguage(nextLang);
                          updateVideo({ commentaryLang: nextLang });
                          if (ttsConfig?.provider === 'edge') {
                            const isFemale = /HoaiMy|Aria/i.test(ttsConfig.voice);
                            const nextVoice =
                              nextLang === 'en'
                                ? isFemale
                                  ? 'en-US-AriaNeural'
                                  : 'en-US-GuyNeural'
                                : isFemale
                                  ? 'vi-VN-HoaiMyNeural'
                                  : 'vi-VN-NamMinhNeural';
                            updateTts({ voice: nextVoice });
                          }
                          setDeckStats(api.getCommentaryDeckStats());
                        }}
                        className="w-full rounded bg-[#1b1510] border border-[#8a7243]/60 px-2 py-1.5 text-xs"
                      >
                        <option value="vi">BLV Tiếng Việt (21.5K câu VN · Nam Minh / Hoài My)</option>
                        <option value="en">BLV Tiếng Anh (21.5K câu EN · Guy / Aria)</option>
                        <option value="both">Song Ngữ Anh + Việt (43K câu luân phiên)</option>
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className="text-[11px] text-[#b9aa8a]">Phụ Đề Đốt Thẳng Vào Video (VietSub / EngSub)</span>
                      <select
                        value={videoConfig.subtitleMode}
                        disabled={recording || Boolean(batchProgress?.active)}
                        onChange={(e) => updateVideo({ subtitleMode: e.target.value as VideoSubtitleMode })}
                        className="w-full rounded bg-[#1b1510] border border-[#8a7243]/60 px-2 py-1.5 text-xs"
                      >
                        <option value="vi">VietSub (Phụ đề Tiếng Việt)</option>
                        <option value="en">EngSub (Phụ đề Tiếng Anh)</option>
                        <option value="both">Song Ngữ (VietSub + EngSub 2 dòng)</option>
                        <option value="off">Tắt phụ đề trên video</option>
                      </select>
                    </label>
                  </div>
                </div>

                {/* Chế Độ Kết Xuất Hàng Loạt Liên Tục (1.000 -> 10.000 Clip) */}
                <div className="rounded-md border border-amber-500/35 bg-[#17120c] p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-[#f3d58a]">
                      Kết Xuất Liên Tục Hàng Loạt (Tự Đảo Bình Luận Mới Mỗi Clip · Lưu Cấu Hình Tự Động)
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#efe6cf] cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={recording || Boolean(batchProgress?.active)}
                        checked={videoConfig.autoDownloadBatch}
                        onChange={(e) => updateVideo({ autoDownloadBatch: e.target.checked })}
                        className="accent-emerald-400"
                      />
                      Tự động tải xuống từng clip
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {[1, 10, 50, 100, 1000, 10000].map((preset) => {
                      const active = videoConfig.batchCount === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          disabled={recording || Boolean(batchProgress?.active)}
                          onClick={() => updateVideo({ batchCount: preset })}
                          className={`px-2.5 py-1 rounded border text-xs font-mono-tabular font-bold transition-colors disabled:opacity-50 ${
                            active
                              ? 'bg-amber-600 border-amber-300 text-white'
                              : 'bg-[#221b14] border-[#8a7243]/50 text-[#efe6cf] hover:bg-[#31261b]'
                          }`}
                        >
                          {preset.toLocaleString('vi-VN')} clip
                        </button>
                      );
                    })}
                    <label className="inline-flex items-center gap-1.5 ml-auto text-xs text-[#b9aa8a]">
                      <span>Số lượng tùy chỉnh:</span>
                      <input
                        type="number"
                        min={1}
                        max={10000}
                        disabled={recording || Boolean(batchProgress?.active)}
                        value={videoConfig.batchCount}
                        onChange={(e) => {
                          const v = Math.min(10000, Math.max(1, Math.round(Number(e.target.value) || 1)));
                          updateVideo({ batchCount: v });
                        }}
                        className="w-24 rounded bg-[#1b1510] border border-[#8a7243]/60 px-2 py-1 text-xs font-mono-tabular text-[#efe6cf]"
                      />
                    </label>
                  </div>

                  {batchProgress && batchProgress.active && (
                    <div className="rounded border border-emerald-500/45 bg-[#0f1914] p-2.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
                        <span className="font-bold text-emerald-300">
                          {batchProgress.paused ? 'ĐANG TẠM DỪNG' : 'ĐANG CHẠY HÀNG ĐỢI'}: Clip #
                          {batchProgress.currentIndex.toLocaleString('vi-VN')} /{' '}
                          {batchProgress.total.toLocaleString('vi-VN')} · Xong:{' '}
                          {batchProgress.completed.toLocaleString('vi-VN')} · Lỗi: {batchProgress.failed}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={onPauseResumeBatch}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 border border-amber-300 text-white text-[11px] font-bold"
                          >
                            {batchProgress.paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                            {batchProgress.paused ? 'Tiếp Tục' : 'Tạm Dừng'}
                          </button>
                          <button
                            type="button"
                            onClick={onStopBatch}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 border border-rose-300 text-white text-[11px] font-bold"
                          >
                            <Square className="w-3 h-3" /> Dừng Hàng Đợi
                          </button>
                        </div>
                      </div>
                      <div className="h-1.5 w-full rounded bg-slate-900 overflow-hidden">
                        <div
                          className="h-full bg-emerald-400 transition-all duration-300"
                          style={{
                            width: `${Math.max(1, Math.min(100, (batchProgress.completed / Math.max(1, batchProgress.total)) * 100))}%`,
                          }}
                        />
                      </div>
                      {batchProgress.lastFilename && (
                        <div className="text-[10px] text-[#9ec5b2] font-mono-tabular truncate">
                          File gần nhất: {batchProgress.lastFilename}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 5 Công Nghệ Chạy Nền Đa Nhiệm & Tự Động Lưu Thẳng Vào Máy */}
                {bgStatus && (
                  <div className="rounded-md border border-sky-500/35 bg-[#0f161f] p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-sky-200">
                          Chạy Nền Đa Nhiệm — 5 Công Nghệ Chống Dừng Khi Chuyển Tab / Mở App Khác
                        </div>
                        <div className="text-[11px] text-[#9db0c4]">
                          Giữ game &amp; hàng đợi xuất video chạy liên tục bằng Worker Clock, Wake Lock, Web Lock, Audio Keep-Alive và ghi thẳng thư mục máy tính.
                        </div>
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs font-bold text-[#efe6cf] cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          checked={bgStatus.enabled}
                          onChange={(e) => {
                            api.setBackgroundRuntimeEnabled(e.target.checked);
                            setBgStatus(api.getBackgroundRuntimeStatus());
                            onToast(
                              e.target.checked
                                ? 'Đã bật 5 công nghệ chạy nền đa nhiệm!'
                                : 'Đã tắt giữ chạy nền chủ động.',
                            );
                          }}
                          className="accent-sky-400"
                        />
                        Bật Chạy Nền
                      </label>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-[11px]">
                      <div className="rounded border border-sky-400/25 bg-[#0a1017] px-2 py-1.5">
                        <div className="text-[#8ea5bc]">1. Worker Clock</div>
                        <div className={bgStatus.workerClockActive ? 'text-emerald-300 font-bold' : 'text-amber-300 font-bold'}>
                          {bgStatus.workerClockActive ? 'Sẵn sàng' : 'Fallback'}
                        </div>
                      </div>
                      <div className="rounded border border-sky-400/25 bg-[#0a1017] px-2 py-1.5">
                        <div className="text-[#8ea5bc]">2. Wake Lock</div>
                        <div className={bgStatus.wakeLockActive ? 'text-emerald-300 font-bold' : 'text-slate-300'}>
                          {bgStatus.wakeLockActive ? 'Đang khóa thức' : bgStatus.wakeLockSupported ? 'Chờ tương tác' : 'Không hỗ trợ'}
                        </div>
                      </div>
                      <div className="rounded border border-sky-400/25 bg-[#0a1017] px-2 py-1.5">
                        <div className="text-[#8ea5bc]">3. Web Lock</div>
                        <div className={bgStatus.webLockActive ? 'text-emerald-300 font-bold' : 'text-slate-300'}>
                          {bgStatus.webLockActive ? 'Chống đóng băng' : bgStatus.webLockSupported ? 'Sẵn sàng' : 'Không hỗ trợ'}
                        </div>
                      </div>
                      <div className="rounded border border-sky-400/25 bg-[#0a1017] px-2 py-1.5">
                        <div className="text-[#8ea5bc]">4. Audio Anchor</div>
                        <div className={bgStatus.audioKeepAliveActive ? 'text-emerald-300 font-bold' : 'text-slate-300'}>
                          {bgStatus.audioKeepAliveActive ? 'Đang neo nền' : 'Chờ click'}
                        </div>
                      </div>
                      <div className="rounded border border-sky-400/25 bg-[#0a1017] px-2 py-1.5">
                        <div className="text-[#8ea5bc]">5. Ghi Thẳng Đĩa</div>
                        <div className={bgStatus.folderConnected ? 'text-emerald-300 font-bold truncate' : 'text-slate-300'}>
                          {bgStatus.folderConnected ? bgStatus.folderName || 'Đã nối' : 'Tải trình duyệt'}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            void api.pickExportDirectory().then((res) => {
                              setBgStatus(api.getBackgroundRuntimeStatus());
                              if (res.ok && res.name) {
                                onToast(`Đã kết nối thư mục lưu trực tiếp: "${res.name}" — xuất 1.000–10.000 clip không bị chặn tải!`);
                              } else if (res.error && !/abort|cancel|hủy/i.test(res.error)) {
                                onToast(res.error);
                              }
                            });
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-sky-700 hover:bg-sky-600 border border-sky-400/60 text-white font-semibold"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          {bgStatus.folderConnected ? 'Đổi Thư Mục Lưu' : 'Chọn Thư Mục Lưu Trực Tiếp'}
                        </button>
                        {bgStatus.folderConnected && (
                          <button
                            type="button"
                            onClick={() => {
                              api.clearExportDirectory();
                              setBgStatus(api.getBackgroundRuntimeStatus());
                              onToast('Đã ngắt thư mục — chuyển về tải tự động qua trình duyệt.');
                            }}
                            className="px-2 py-1 rounded bg-[#1d2630] hover:bg-[#2a3644] border border-sky-400/35 text-sky-200 font-semibold"
                          >
                            Bỏ Thư Mục
                          </button>
                        )}
                      </div>
                      <span className="font-mono-tabular text-[#9db0c4]">
                        Ghi thẳng: {bgStatus.directSavedCount} · Tải browser: {bgStatus.fallbackDownloadCount} · Nhịp nền: {bgStatus.backgroundTicks.toLocaleString('vi-VN')}
                      </span>
                    </div>
                  </div>
                )}

                {videoStatus && videoStatus.isRecording && (
                  <div className="rounded border border-amber-500/40 bg-[#1a130b] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular">
                      <span className="text-amber-300 font-semibold truncate">{videoStatus.phaseLabel}</span>
                      <span className="text-[#efe6cf] shrink-0">
                        {`${videoStatus.framesEncoded}/${videoStatus.totalFrames} frames (${videoStatus.progressPct}%)`}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded bg-slate-900 overflow-hidden">
                      <div
                        className="h-full bg-amber-400 transition-all duration-300"
                        style={{ width: `${Math.max(2, Math.min(100, videoStatus.progressPct))}%` }}
                      />
                    </div>
                  </div>
                )}

                {videoStatus && (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 border-t border-[#8a7243]/35 pt-3 text-xs font-mono-tabular">
                    <div>
                      <div className="text-[10px] text-[#b9aa8a]">Trạng thái</div>
                      <div className={videoStatus.isRecording ? 'text-rose-400 font-bold' : 'text-[#efe6cf]'}>
                        {videoStatus.isRecording ? `${videoStatus.phaseLabel}` : 'Sẵn sàng'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#b9aa8a]">Độ lệch A/V / FPS</div>
                      <div className="text-emerald-300">
                        {videoStatus.avDriftMs} ms · {videoStatus.targetFps}fps
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#b9aa8a]">Tracks Gộp</div>
                      <div>{videoStatus.videoTracks}V / {videoStatus.audioTracks}A</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#b9aa8a]">Dung lượng tạm</div>
                      <div>{videoStatus.estimatedSizeMb} MB</div>
                    </div>
                    <div className="truncate">
                      <div className="text-[10px] text-[#b9aa8a]">Codec / Đóng gói</div>
                      <div className="truncate">{videoStatus.codec}</div>
                    </div>
                  </div>
                )}

                {avProbe && (
                  <div className="rounded border border-sky-400/40 bg-[#0d1926] p-3 text-xs space-y-1.5">
                    <div className="flex items-center justify-between font-bold text-sky-200">
                      <span>Báo Cáo Probe Đồng Bộ A/V: {avProbe.status}</span>
                      <span className="font-mono-tabular">
                        Drift {avProbe.measuredDriftMs} ms · Jitter {avProbe.frameJitterMs} ms · {avProbe.sampleRate} Hz
                      </span>
                    </div>
                    {avProbe.notes.map((n, i) => (
                      <div key={i} className="text-[#cbd5e1]">
                        • {n}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Bảng Thông Báo Lỗi & Nhật Ký Kết Xuất trực tiếp bên dưới */}
              {videoStatus && (
                <section
                  className={`rounded-lg border p-3.5 space-y-2.5 ${
                    videoStatus.lastError
                      ? 'border-rose-500/80 bg-[#230e12]'
                      : videoStatus.logs.some((l) => l.level === 'warn')
                        ? 'border-amber-500/60 bg-[#1c150b]'
                        : 'border-[#8a7243]/45 bg-[#120e0a]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <AlertTriangle
                        className={`w-4 h-4 shrink-0 ${
                          videoStatus.lastError
                            ? 'text-rose-400'
                            : videoStatus.logs.some((l) => l.level === 'warn')
                              ? 'text-amber-300'
                              : 'text-emerald-400'
                        }`}
                      />
                      <div className="min-w-0">
                        <h3
                          className={`text-xs font-bold ${
                            videoStatus.lastError ? 'text-rose-200' : 'text-[#f3d58a]'
                          }`}
                        >
                          Bảng Thông Báo Lỗi &amp; Nhật Ký Kết Xuất (Giai đoạn: {videoStatus.currentStage})
                        </h3>
                        <p className="text-[11px] text-[#b9aa8a]">
                          {videoStatus.lastError
                            ? `Có lỗi tại bước ${videoStatus.lastErrorStage || videoStatus.currentStage}`
                            : videoStatus.logs.length > 0
                              ? `Đang ghi nhận ${videoStatus.logs.length} dòng nhật ký · ${videoStatus.logs.filter((l) => l.level === 'warn').length} cảnh báo`
                              : 'Chưa có lỗi nào. Mọi bước vẽ video, lồng tiếng TTS, trộn âm thanh và đóng gói MP4 sẽ hiện trực tiếp tại đây.'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={videoStatus.logs.length === 0 && !videoStatus.lastError}
                        onClick={() => {
                          const text = [
                            videoStatus.lastError ? `[LỖI CUỐI] ${videoStatus.lastError}` : '',
                            ...videoStatus.logs.map((l) => `[${l.timeLabel}] [${l.level.toUpperCase()}] [${l.stage}] ${l.message}`),
                          ]
                            .filter(Boolean)
                            .join('\n');
                          void navigator.clipboard?.writeText(text).then(
                            () => onToast('Đã sao chép toàn bộ nhật ký lỗi kết xuất!'),
                            () => onToast('Không sao chép tự động được — anh bôi đen bảng để copy.'),
                          );
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#8a7243]/60 bg-[#1e1812] hover:bg-[#2c2218] disabled:opacity-40 text-[11px] font-semibold text-[#efe6cf]"
                      >
                        <Copy className="w-3 h-3" /> Sao Chép
                      </button>
                      <button
                        type="button"
                        disabled={videoStatus.logs.length === 0 && !videoStatus.lastError}
                        onClick={() => {
                          api.clearVideoExportLogs();
                          setVideoStatus(api.getVideoStatus());
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#8a7243]/60 bg-[#1e1812] hover:bg-[#2c2218] disabled:opacity-40 text-[11px] font-semibold text-[#efe6cf]"
                      >
                        <Trash2 className="w-3 h-3" /> Xóa Log
                      </button>
                    </div>
                  </div>

                  {videoStatus.lastError && (
                    <div className="rounded border border-rose-400/70 bg-rose-950/75 px-3 py-2 text-xs text-rose-100 font-mono-tabular break-words select-text">
                      <span className="font-bold text-rose-300">LỖI: </span>
                      {videoStatus.lastError}
                    </div>
                  )}

                  {videoStatus.logs.length > 0 && (
                    <div className="max-h-36 overflow-y-auto rounded border border-[#8a7243]/35 bg-[#0c0907] p-2 space-y-1 font-mono-tabular text-[11px] select-text">
                      {videoStatus.logs
                        .slice()
                        .reverse()
                        .map((entry) => (
                          <div
                            key={entry.id}
                            className={`leading-snug break-words ${
                              entry.level === 'error'
                                ? 'text-rose-300 font-semibold'
                                : entry.level === 'warn'
                                  ? 'text-amber-300'
                                  : 'text-[#cbd5e1]'
                            }`}
                          >
                            <span className="text-[#8d7d60]">[{entry.timeLabel}]</span>{' '}
                            <span className="text-sky-300">[{entry.stage}]</span> {entry.message}
                          </div>
                        ))}
                    </div>
                  )}
                </section>
              )}

              {ttsConfig && (
                <section className="rounded-lg border border-[#8a7243]/45 bg-[#120e0a] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#f3d58a]">
                        Lồng Tiếng TTS Ngoại Tuyến &amp; Tự Hạ Nhạc (Direct Byte Audio + OfflineAudioContext)
                      </h3>
                      <p className="text-xs text-[#b9aa8a]">
                        Máy chủ tổng hợp trực tiếp MP3/WAV (Edge Neural Hoài My / Nam Minh, Gemini TTS hoặc OmniVoice), trình duyệt giải mã &amp; trộn tự động hạ nhỏ nhạc trong RAM rồi nén AAC vào MP4.
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-[#efe6cf] cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        disabled={recording}
                        checked={ttsConfig.enabled}
                        onChange={(e) => updateTts({ enabled: e.target.checked })}
                        className="accent-emerald-400"
                      />
                      Bật Lồng Tiếng Khi Xuất MP4
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="text-[11px] text-[#b9aa8a]">Bộ Tổng Hợp TTS</span>
                      <select
                        value={ttsConfig.provider}
                        disabled={recording}
                        onChange={(e) => {
                          const nextProvider = e.target.value as TtsProvider;
                          updateTts({
                            provider: nextProvider,
                            voice: getDefaultVoiceForProvider(nextProvider),
                          });
                        }}
                        className="w-full rounded bg-[#1b1510] border border-[#8a7243]/60 px-2 py-1.5 text-xs"
                      >
                        <option value="edge">Microsoft Edge Neural (Mặc định)</option>
                        <option value="gemini">
                          Gemini 3.8 TTS {ttsBackendStatus?.geminiReady ? '✓' : '(Cần GEMINI_API_KEY)'}
                        </option>
                        <option value="omnivoice">
                          OmniVoice {ttsBackendStatus?.omniVoiceReady ? '✓' : '(Cần Endpoint / Key)'}
                        </option>
                      </select>
                    </label>

                    <label className="space-y-1 sm:col-span-2">
                      <span className="text-[11px] text-[#b9aa8a]">Giọng Đọc AI</span>
                      <select
                        value={ttsConfig.voice}
                        disabled={recording}
                        onChange={(e) => updateTts({ voice: e.target.value })}
                        className="w-full rounded bg-[#1b1510] border border-[#8a7243]/60 px-2 py-1.5 text-xs"
                      >
                        {TTS_VOICE_OPTIONS.filter((v) =>
                          ttsConfig.provider === 'edge' ? v.provider === 'edge' : v.provider === 'gemini',
                        ).map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1">
                      <div className="flex justify-between text-[11px] text-[#b9aa8a]">
                        <span>Tốc độ đọc</span>
                        <span className="font-mono-tabular">{ttsConfig.rate.toFixed(2)}×</span>
                      </div>
                      <input
                        type="range"
                        disabled={recording}
                        min={75}
                        max={135}
                        value={Math.round(ttsConfig.rate * 100)}
                        onChange={(e) => updateTts({ rate: Number(e.target.value) / 100 })}
                        className="w-full accent-amber-400"
                      />
                    </label>
                  </div>

                  {ttsConfig.provider !== 'edge' && (
                    <label className="block text-xs space-y-1">
                      <span className="text-[11px] text-[#b9aa8a]">Phong cách giọng đọc (Gemini / OmniVoice Style)</span>
                      <input
                        type="text"
                        disabled={recording}
                        value={ttsConfig.stylePrompt}
                        onChange={(e) => updateTts({ stylePrompt: e.target.value })}
                        className="w-full rounded bg-[#1b1510] border border-[#8a7243]/60 px-2.5 py-1.5 text-xs text-[#efe6cf]"
                        placeholder="Ví dụ: Bình luận viên đại chiến hào hùng, rõ nét..."
                      />
                    </label>
                  )}

                  <label className="block text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#b9aa8a]">
                      <span>Kịch bản lời thoại (hỗ trợ mốc thời gian dạng `00:04 | Lời thoại...` hoặc viết nhiều dòng)</span>
                      <button
                        type="button"
                        disabled={recording || Boolean(batchProgress?.active)}
                        onClick={() => updateTts({ scriptText: api.generateTtsBattleScript(videoConfig?.commentaryLang) })}
                        className="px-2 py-0.5 rounded bg-[#272017] hover:bg-[#382d1f] border border-[#8a7243]/60 text-[#f3d58a] font-semibold"
                      >
                        Random Kịch Bản 21.5K ({videoConfig?.commentaryLang === 'en' ? 'EN' : videoConfig?.commentaryLang === 'both' ? 'VI·EN' : 'VI'})
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      disabled={recording}
                      value={ttsConfig.scriptText}
                      onChange={(e) => updateTts({ scriptText: e.target.value })}
                      className="w-full rounded bg-[#1b1510] border border-[#8a7243]/60 px-2.5 py-2 text-xs text-[#efe6cf] font-sans leading-relaxed"
                      placeholder="00:00 | Đại quân Omega Realm chính thức xung trận!"
                    />
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
                    <div className="flex flex-wrap items-center gap-4">
                      <label className="inline-flex items-center gap-2 text-[#b9aa8a]">
                        <span>Tự hạ nhỏ nhạc khi nói:</span>
                        <input
                          type="range"
                          disabled={recording}
                          min={30}
                          max={90}
                          value={Math.round(ttsConfig.duckingStrength * 100)}
                          onChange={(e) => updateTts({ duckingStrength: Number(e.target.value) / 100 })}
                          className="w-24 accent-emerald-400"
                        />
                        <span className="font-mono-tabular text-[#efe6cf]">{Math.round(ttsConfig.duckingStrength * 100)}%</span>
                      </label>

                      <label className="inline-flex items-center gap-1.5 text-[#efe6cf] cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={recording}
                          checked={ttsConfig.autoFitDuration}
                          onChange={(e) => updateTts({ autoFitDuration: e.target.checked })}
                          className="accent-amber-400"
                        />
                        Căn vừa thời lượng video
                      </label>
                    </div>

                    <button
                      type="button"
                      disabled={previewingTts || recording || ttsConfig.scriptText.trim().length === 0}
                      onClick={handlePreviewTts}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-emerald-500/50 bg-emerald-950/60 hover:bg-emerald-900/70 disabled:opacity-50 text-xs font-semibold text-emerald-200"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      {previewingTts ? 'Đang giải mã TTS...' : 'Nghe Thử Giọng Đọc (Byte MP3/WAV)'}
                    </button>
                  </div>
                </section>
              )}
            </div>
          )}

          {tab === 'benchmark' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#f3d58a]">Đo Hiệu Năng Thực Tế A–G (Real Timed WebGL Telemetry)</h3>
                  <p className="text-xs text-[#b9aa8a]">
                    Mọi con số đều đo trực tiếp bằng `performance.now()` và `renderer.info` trên trình duyệt của bạn, không nội suy hay giả lập.
                  </p>
                </div>
                <button
                  onClick={handleRunAllBenchmarks}
                  disabled={runningBench}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md border border-[#f3d58a] bg-[#7c1d13] hover:bg-[#9b2519] disabled:opacity-50 text-xs font-bold text-[#fff2cc] whitespace-nowrap shrink-0"
                >
                  <Cpu className="w-3.5 h-3.5" />
                  {runningBench ? 'Đang chạy Benchmark...' : 'Chạy Tất Cả Kịch Bản A–G'}
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {BENCHMARK_SCENARIOS.map((sc) => (
                  <button
                    key={sc.id}
                    disabled={runningBench}
                    onClick={() => handleRunScenario(sc.id)}
                    className="px-2.5 py-1 rounded border border-[#8a7243]/60 bg-[#1a140e] hover:bg-[#2a2016] disabled:opacity-50 text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    Chạy {sc.id} ({sc.heroCount}H / {sc.bossCount}B)
                  </button>
                ))}
              </div>

              {benchResults.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] text-amber-200">{benchResults[0].gpuNote}</div>
                  <div className="overflow-x-auto rounded-lg border border-[#8a7243]/45">
                    <table className="w-full text-left text-xs font-mono-tabular">
                      <thead className="bg-[#1b150f] text-[#f3d58a] border-b border-[#8a7243]/45">
                        <tr>
                          <th className="px-3 py-2">Kịch Bản</th>
                          <th className="px-2 py-2">Avg FPS</th>
                          <th className="px-2 py-2">1% Low</th>
                          <th className="px-2 py-2">Frame ms</th>
                          <th className="px-2 py-2">Draw Calls</th>
                          <th className="px-2 py-2">Triangles</th>
                          <th className="px-2 py-2">Va Chạm</th>
                          <th className="px-2 py-2">Hạt</th>
                          <th className="px-2 py-2">RAM / VRAM</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#8a7243]/25 bg-[#100c08]">
                        {benchResults.map((r) => (
                          <tr key={r.id}>
                            <td className="px-3 py-2 font-sans font-semibold text-[#efe6cf]">{r.nameVi}</td>
                            <td className="px-2 py-2 text-emerald-300 font-bold">{r.avgFps}</td>
                            <td className="px-2 py-2 text-sky-300">{r.onePercentLowFps}</td>
                            <td className="px-2 py-2">{r.avgFrameMs} ms</td>
                            <td className="px-2 py-2">{r.drawCalls}</td>
                            <td className="px-2 py-2">{r.triangles.toLocaleString('en-US')}</td>
                            <td className="px-2 py-2">{r.collisionPairs}</td>
                            <td className="px-2 py-2">{r.activeParticles}</td>
                            <td className="px-2 py-2">
                              {r.ramMb !== null ? `${r.ramMb}MB` : 'N/A'} / {r.vramEstimateMb}MB
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'qa' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#f3d58a]">Bộ Kiểm Định Tự Động 15 Hạng Mục AAA</h3>
                  <p className="text-xs text-[#b9aa8a]">
                    Kiểm tra phân tách vật lý Boss/Tướng, 500 vũ khí 3D khổng lồ, 23 pose Boss, cân bằng sáng VFX, Zero-BoxGeometry, SpatialHashGrid, 1000 Crowd, 5000 Giọng &amp; A/V Sync.
                  </p>
                </div>
                <button
                  onClick={handleRunQa}
                  disabled={runningQa}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md border border-emerald-400/70 bg-emerald-800 hover:bg-emerald-700 disabled:opacity-50 text-xs font-bold text-white whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {runningQa ? 'Đang kiểm định...' : 'Chạy Kiểm Định 15 Hạng Mục'}
                </button>
              </div>

              {qaReport && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-emerald-300 font-mono-tabular">
                    KẾT QUẢ TỔNG HỢP: {qaReport.passedCount} / {qaReport.totalCount} HẠNG MỤC ĐẠT · {qaReport.timestampIso}
                  </div>
                  <div className="divide-y divide-[#8a7243]/30 rounded-lg border border-[#8a7243]/45 bg-[#100c08]">
                    {qaReport.results.map((item) => (
                      <div key={item.id} className="px-3.5 py-2.5 flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2 min-w-0">
                          {item.passed ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          ) : (
                            <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#f3d58a]">{item.nameVi}</div>
                            <div className="text-[11px] text-[#cbb88f] mt-0.5">{item.detailVi}</div>
                          </div>
                        </div>
                        <span className="font-mono-tabular text-[11px] text-[#9f8f70] shrink-0">
                          {item.durationMs} ms
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
