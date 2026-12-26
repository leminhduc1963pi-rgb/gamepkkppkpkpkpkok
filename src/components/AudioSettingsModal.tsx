import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Disc3, Play, RotateCcw, Search, Sliders, Sparkles, Volume2, X } from 'lucide-react';
import { AudioBankAsset, AudioBankIndex } from '../engine/AudioAssetBank';
import {
  DEFAULT_DSP_SETTINGS,
  DSP_MASTERING_PRESETS,
  DspMasteringSettings,
  DspPresetId,
  DspTelemetrySnapshot,
} from '../engine/AudioDspStudio';
import { AudioHealthSnapshot } from '../engine/AudioMixer';
import {
  AudioOutputMode,
  AudioSettings,
  DEFAULT_AUDIO_SETTINGS,
  SoundQuality,
} from '../engine/AudioTypes';
import { SkillSoundSignature } from '../engine/SkillAudioEngine';

interface AudioSettingsModalProps {
  open: boolean;
  settings: AudioSettings;
  audioStateLabel: string;
  musicMoodLabel: string;
  activeVoices: number;
  audioUnlocked: boolean;
  audioBpm: number;
  audioReverbEnv: string;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<AudioSettings>) => void;
  onPreviewTest: (kind: 'weapon' | 'thunder' | 'boss') => void;
  onPreviewSpatialDirection?: (
    dir: 'left' | 'right' | 'front' | 'back' | 'above' | 'below' | 'far' | 'occluded',
  ) => void;
  audioDebugEnabled?: boolean;
  onToggleAudioDebug?: (enabled: boolean) => void;
  getSpatialStats?: () => {
    pooledPannersInUse: number;
    pooledPannersTotal: number;
    hrtfVoicesActive: number;
    positionalAnchorsActive: number;
    crowdAggregatedCount: number;
  } | null;
  getAudioHealth?: () => AudioHealthSnapshot | null;
  onResetAudio?: () => boolean;
  onPreviewSkill: (sig: SkillSoundSignature) => void;
  onLoadLibraryIndex?: () => Promise<AudioBankIndex | null>;
  onPreviewAsset?: (assetId: string) => Promise<boolean>;
  getDspSettings?: () => DspMasteringSettings | null;
  onUpdateDspSettings?: (patch: Partial<DspMasteringSettings>) => DspMasteringSettings | null;
  onApplyDspPreset?: (presetId: DspPresetId) => DspMasteringSettings | null;
  getDspTelemetry?: () => DspTelemetrySnapshot | null;
  readDspVisualizer?: (freqOut: Uint8Array<ArrayBuffer>, waveOut: Uint8Array<ArrayBuffer>) => boolean;
}

const VOLUME_CONTROLS: Array<{
  key:
    | 'masterVolume'
    | 'musicVolume'
    | 'bassVolume'
    | 'kickVolume'
    | 'bossVolume'
    | 'combatVolume'
    | 'sfxVolume'
    | 'dialogueVolume'
    | 'environmentVolume'
    | 'weatherVolume';
  label: string;
}> = [
  { key: 'masterVolume', label: 'Âm Lượng Tổng (Master)' },
  { key: 'musicVolume', label: 'Nhạc Nền Thích Ứng (Music)' },
  { key: 'kickVolume', label: 'Trống Kick (150 Mẫu)' },
  { key: 'bassVolume', label: 'Dải Trầm Bass (150 Mẫu)' },
  { key: 'bossVolume', label: 'Boss & Quái Khổng Lồ (Boss)' },
  { key: 'combatVolume', label: 'Chiến Đấu & Va Chạm (Combat)' },
  { key: 'sfxVolume', label: 'Hiệu Ứng & Vũ Khí (SFX)' },
  { key: 'dialogueVolume', label: 'Giọng Nói & Thoại (Dialogue)' },
  { key: 'environmentVolume', label: 'Môi Trường (Environment)' },
  { key: 'weatherVolume', label: 'Thời Tiết & Sấm Mưa (Weather)' },
];

const QUALITY_OPTIONS: Array<{ id: SoundQuality; label: string }> = [
  { id: 'low', label: 'Thấp (24 Kênh)' },
  { id: 'medium', label: 'Trung (36 Kênh)' },
  { id: 'high', label: 'Cao (52 Kênh)' },
  { id: 'ultra', label: 'Ultra (68 Kênh)' },
];

const OUTPUT_OPTIONS: Array<{ id: AudioOutputMode; label: string }> = [
  { id: 'stereo', label: 'Stereo Chuẩn' },
  { id: 'binaural', label: 'Tai Nghe 3D HRTF' },
  { id: 'cinema', label: 'Rạp Điện Ảnh' },
];

const SKILL_SOUNDBOARD: Array<{ sig: SkillSoundSignature; label: string; accent: string }> = [
  { sig: 'meteor_drop', label: 'Thiên Thạch Rơi', accent: 'text-orange-300 border-orange-500/45' },
  { sig: 'sword_rain', label: 'Vạn Kiếm Quy Tông', accent: 'text-sky-300 border-sky-500/45' },
  { sig: 'dragon_breath', label: 'Long Thần Gầm Thét', accent: 'text-amber-300 border-amber-500/45' },
  { sig: 'phoenix_rebirth', label: 'Phượng Hoàng Tái Sinh', accent: 'text-rose-300 border-rose-500/45' },
  { sig: 'lightning_spear', label: 'Thiên Lôi Cửu Thiên', accent: 'text-cyan-300 border-cyan-500/45' },
  { sig: 'time_crystal', label: 'Ngưng Đọng Thời Gian', accent: 'text-indigo-200 border-indigo-400/50' },
  { sig: 'black_hole_devour', label: 'Hố Đen Không Gian', accent: 'text-purple-300 border-purple-500/45' },
  { sig: 'reverse_gravity', label: 'Đảo Ngược Trọng Lực', accent: 'text-fuchsia-300 border-fuchsia-500/45' },
  { sig: 'plasma_beam', label: 'Tia Plasma Hủy Diệt', accent: 'text-emerald-300 border-emerald-500/45' },
  { sig: 'fire_tornado', label: 'Bão Lửa Cuồng Phong', accent: 'text-red-300 border-red-500/45' },
  { sig: 'ice_storm', label: 'Bão Băng Vĩnh Cửu', accent: 'text-blue-200 border-blue-400/45' },
  { sig: 'cosmic_explosion', label: 'Tuyệt Kỹ Vũ Trụ', accent: 'text-yellow-200 border-yellow-400/70' },
];

const LIBRARY_CATS = [
  'ALL',
  'KICK',
  'BASS',
  'BOSSES',
  'MONSTERS',
  'COMBAT',
  'WEAPONS',
  'IMPACTS',
  'EXPLOSIONS',
  'MAGIC',
  'FOOTSTEPS',
  'MOVEMENT',
  'JUMP',
  'FLIGHT',
  'DASH',
  'WEATHER',
  'ENVIRONMENT',
  'CINEMATIC',
  'VOICE',
  'UI',
  'MUSIC',
];

export function AudioSettingsModal({
  open,
  settings,
  audioStateLabel,
  musicMoodLabel,
  activeVoices,
  audioUnlocked,
  audioBpm,
  audioReverbEnv,
  onClose,
  onUpdateSettings,
  onPreviewTest,
  onPreviewSpatialDirection,
  audioDebugEnabled = false,
  onToggleAudioDebug,
  getSpatialStats,
  getAudioHealth,
  onResetAudio,
  onPreviewSkill,
  onLoadLibraryIndex,
  onPreviewAsset,
  getDspSettings,
  onUpdateDspSettings,
  onApplyDspPreset,
  getDspTelemetry,
  readDspVisualizer,
}: AudioSettingsModalProps) {
  const [tab, setTab] = useState<'mixer' | 'studio' | 'library'>('mixer');
  const [bankIndex, setBankIndex] = useState<AudioBankIndex | null>(null);
  const [loadingIdx, setLoadingIdx] = useState(false);
  const [catFilter, setCatFilter] = useState<string>('KICK');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [health, setHealth] = useState<AudioHealthSnapshot | null>(null);
  const [dspSettings, setDspSettings] = useState<DspMasteringSettings>(DEFAULT_DSP_SETTINGS);
  const [dspTelemetry, setDspTelemetry] = useState<DspTelemetrySnapshot | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!open) return;
    if (getDspSettings) {
      const s = getDspSettings();
      if (s) setDspSettings(s);
    }
    if (getDspTelemetry) setDspTelemetry(getDspTelemetry());
    if (getAudioHealth) setHealth(getAudioHealth());
    const id = window.setInterval(() => {
      if (getAudioHealth) setHealth(getAudioHealth());
      if (tab === 'studio' && getDspTelemetry) {
        setDspTelemetry(getDspTelemetry());
      }
    }, tab === 'studio' ? 140 : 450);
    return () => window.clearInterval(id);
  }, [open, tab, getAudioHealth, getDspSettings, getDspTelemetry]);

  // Real-time DAW Spectrum Analyzer + Oscilloscope (active ONLY while modal is open on Studio tab)
  useEffect(() => {
    if (!open || tab !== 'studio' || !readDspVisualizer) return;
    const freqBuf = new Uint8Array(new ArrayBuffer(512));
    const waveBuf = new Uint8Array(new ArrayBuffer(1024));
    let rafId = 0;

    const renderFrame = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.fillStyle = '#0c0906';
          ctx.fillRect(0, 0, w, h);

          // Subtle studio grid lines
          ctx.strokeStyle = 'rgba(200, 165, 91, 0.12)';
          ctx.lineWidth = 1;
          for (let y = 0.25; y < 1; y += 0.25) {
            ctx.beginPath();
            ctx.moveTo(0, h * y);
            ctx.lineTo(w, h * y);
            ctx.stroke();
          }
          for (let x = 0.2; x < 1; x += 0.2) {
            ctx.beginPath();
            ctx.moveTo(w * x, 0);
            ctx.lineTo(w * x, h);
            ctx.stroke();
          }

          const ok = readDspVisualizer(freqBuf, waveBuf);
          if (ok) {
            // Spectrum bars (log-spaced feel across first 96 bins)
            const bars = 64;
            const barW = w / bars;
            for (let i = 0; i < bars; i++) {
              const binIdx = Math.min(freqBuf.length - 1, Math.floor(Math.pow(i / bars, 1.55) * 260));
              const v = freqBuf[binIdx] / 255;
              const bh = Math.max(2, v * (h - 14));
              const grad = ctx.createLinearGradient(0, h, 0, h - bh);
              grad.addColorStop(0, 'rgba(200, 165, 91, 0.35)');
              grad.addColorStop(0.65, 'rgba(243, 213, 138, 0.72)');
              grad.addColorStop(1, v > 0.86 ? '#fb7185' : '#38bdf8');
              ctx.fillStyle = grad;
              ctx.fillRect(i * barW + 1, h - bh, Math.max(1, barW - 2), bh);
            }

            // Oscilloscope waveform trace overlay
            ctx.beginPath();
            ctx.strokeStyle = 'rgba(125, 211, 252, 0.88)';
            ctx.lineWidth = 1.6;
            const step = waveBuf.length / w;
            for (let x = 0; x < w; x++) {
              const sample = (waveBuf[Math.floor(x * step)] - 128) / 128;
              const y = h * 0.5 + sample * (h * 0.36);
              if (x === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.stroke();
          } else {
            ctx.fillStyle = 'rgba(203, 184, 143, 0.55)';
            ctx.font = '11px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('Nhấn Start hoặc phát âm thanh để kích hoạt phổ DSP thời gian thực', w / 2, h / 2 + 4);
          }
        }
      }
      rafId = window.requestAnimationFrame(renderFrame);
    };
    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [open, tab, readDspVisualizer]);

  useEffect(() => {
    if (!open || bankIndex || loadingIdx || !onLoadLibraryIndex) return;
    setLoadingIdx(true);
    onLoadLibraryIndex()
      .then((idx) => {
        if (idx) setBankIndex(idx);
      })
      .finally(() => setLoadingIdx(false));
  }, [open, bankIndex, loadingIdx, onLoadLibraryIndex]);

  const filteredAssets = useMemo<AudioBankAsset[]>(() => {
    if (!bankIndex) return [];
    const q = searchQuery.trim().toLowerCase();
    return bankIndex.assets.filter((a) => {
      if (catFilter !== 'ALL' && a.category !== catFilter) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.id.toLowerCase().includes(q) ||
        a.subCategory.toLowerCase().includes(q) ||
        a.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [bankIndex, catFilter, searchQuery]);

  if (!open) return null;

  const handlePlayAsset = async (assetId: string) => {
    setPlayingId(assetId);
    if (onPreviewAsset) {
      await onPreviewAsset(assetId);
    }
    setTimeout(() => {
      setPlayingId((cur) => (cur === assetId ? null : cur));
    }, 650);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="sro-panel w-full max-w-3xl rounded-xl border border-[#c8a55b]/60 bg-[#14100b] text-[#efe6cf] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#8a7243]/50 bg-[#1a140d]">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-[#f3d58a]" />
            <div>
              <h2 className="font-display text-base font-bold text-[#f3d58a]">
                Đạo Diễn Âm Thanh AAA Pro (300+ Kick & Bass · CC0 SFX)
              </h2>
              <p className="text-[11px] text-[#cbb88f] font-mono-tabular">
                {(() => {
                  const sp = open ? getSpatialStats?.() : null;
                  const spText = sp
                    ? ` · Pool 3D: ${sp.pooledPannersInUse}/${sp.pooledPannersTotal} · HRTF: ${sp.hrtfVoicesActive}`
                    : '';
                  const ctxText = health
                    ? `${health.contextState} · Peak ${health.livePeakDb} dB`
                    : audioUnlocked
                      ? 'Đang Hoạt Động'
                      : 'Chờ Kích Hoạt';
                  return `WebAudio: ${ctxText} · ${audioStateLabel} · Nhạc: ${musicMoodLabel} (${audioBpm} BPM) · Vang: ${audioReverbEnv} · Kênh: ${activeVoices}${spText}`;
                })()}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md border border-[#8a7243]/60 hover:bg-[#2a2117] text-[#d5c39c]"
            aria-label="Đóng cài đặt âm thanh"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 px-5 pt-3 border-b border-[#8a7243]/30 bg-[#17120c]">
          <button
            onClick={() => setTab('mixer')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border-b-2 transition-colors ${
              tab === 'mixer'
                ? 'border-[#f3d58a] text-[#f3d58a]'
                : 'border-transparent text-[#a89774] hover:text-[#efe6cf]'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" /> Bàn Trộn 14 Bus & Đạo Diễn
          </button>
          <button
            onClick={() => setTab('studio')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border-b-2 transition-colors ${
              tab === 'studio'
                ? 'border-[#f3d58a] text-[#f3d58a]'
                : 'border-transparent text-[#a89774] hover:text-[#efe6cf]'
            }`}
          >
            <Activity className="w-3.5 h-3.5" /> DAW Studio DSP
          </button>
          <button
            onClick={() => setTab('library')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border-b-2 transition-colors ${
              tab === 'library'
                ? 'border-[#f3d58a] text-[#f3d58a]'
                : 'border-transparent text-[#a89774] hover:text-[#efe6cf]'
            }`}
          >
            <Disc3 className="w-3.5 h-3.5" /> Kho Âm Thanh ({bankIndex ? bankIndex.summary.counts.totalAssets : 517} Mẫu)
          </button>
        </div>

        {tab === 'studio' ? (
          <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
            {/* Live Spectrum Analyzer & Oscilloscope */}
            <div className="rounded-lg border border-[#c8a55b]/45 bg-[#0f0b07] p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#f3d58a]">
                  <Activity className="w-3.5 h-3.5 text-sky-300" />
                  <span>Phổ Tần Số & Sóng Âm Mastering (Thời Gian Thực)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold border bg-emerald-950/60 border-emerald-400/50 text-emerald-300">
                    Chống Rè 4× True-Peak{dspTelemetry && dspTelemetry.antiClipEvents > 0 ? ` (${dspTelemetry.antiClipEvents})` : ''}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                      dspTelemetry?.engineMode === 'worklet'
                        ? 'bg-emerald-950/60 border-emerald-400/50 text-emerald-300'
                        : 'bg-sky-950/60 border-sky-400/50 text-sky-300'
                    }`}
                  >
                    {dspTelemetry?.engineMode === 'worklet' ? 'AudioWorklet Thread' : 'Native WebAudio DSP'}
                  </span>
                </div>
              </div>

              <canvas
                ref={canvasRef}
                width={680}
                height={128}
                className="w-full h-[128px] rounded-md border border-[#8a7243]/35 bg-[#0c0906]"
              />

              {/* Live Telemetry Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[10px] font-mono-tabular">
                <div className="rounded border border-[#8a7243]/30 bg-[#18120c] px-2.5 py-1.5">
                  <div className="text-[#a89774]">True-Peak</div>
                  <div className="text-xs font-bold text-[#f3d58a]">
                    {dspTelemetry ? `${dspTelemetry.truePeakDb.toFixed(1)} dBFS` : '--'}
                  </div>
                </div>
                <div className="rounded border border-[#8a7243]/30 bg-[#18120c] px-2.5 py-1.5">
                  <div className="text-[#a89774]">Loudness</div>
                  <div className="text-xs font-bold text-sky-300">
                    {dspTelemetry ? `${dspTelemetry.rmsLufs.toFixed(1)} LUFS` : '--'}
                  </div>
                </div>
                <div className="rounded border border-[#8a7243]/30 bg-[#18120c] px-2.5 py-1.5">
                  <div className="text-[#a89774]">Pha Stereo</div>
                  <div
                    className={`text-xs font-bold ${
                      (dspTelemetry?.stereoCorrelation ?? 1) < 0 ? 'text-rose-300' : 'text-emerald-300'
                    }`}
                  >
                    {dspTelemetry ? `${dspTelemetry.stereoCorrelation >= 0 ? '+' : ''}${dspTelemetry.stereoCorrelation.toFixed(2)}` : '+1.00'}
                  </div>
                </div>
                <div className="rounded border border-[#8a7243]/30 bg-[#18120c] px-2.5 py-1.5">
                  <div className="text-[#a89774]">Nén Đỉnh (GR)</div>
                  <div className="text-xs font-bold text-amber-300">
                    {dspTelemetry ? `-${dspTelemetry.gainReductionDb.toFixed(1)} dB` : '0.0 dB'}
                  </div>
                </div>
                <div className="rounded border border-[#8a7243]/30 bg-[#18120c] px-2.5 py-1.5">
                  <div className="text-[#a89774]">AGC / Thoại</div>
                  <div className="text-xs font-bold text-[#efe6cf]">
                    {dspTelemetry
                      ? `${dspTelemetry.agcGainDb >= 0 ? '+' : ''}${dspTelemetry.agcGainDb.toFixed(1)} / ${dspTelemetry.speechCarveDb.toFixed(1)}dB`
                      : '0.0 / 0.0dB'}
                  </div>
                </div>
              </div>

              {/* Stereo L/R Peak Bars */}
              <div className="space-y-1">
                {(['L', 'R'] as const).map((ch) => {
                  const db = ch === 'L' ? (dspTelemetry?.leftPeakDb ?? -60) : (dspTelemetry?.rightPeakDb ?? -60);
                  const pct = Math.max(0, Math.min(100, ((db + 48) / 48) * 100));
                  return (
                    <div key={ch} className="flex items-center gap-2 text-[10px] font-mono-tabular">
                      <span className="w-3 text-[#cbb88f]">{ch}</span>
                      <div className="flex-1 h-2 rounded-full bg-[#1a140d] border border-[#8a7243]/30 overflow-hidden">
                        <div
                          className="h-full transition-all duration-75"
                          style={{
                            width: `${pct}%`,
                            background:
                              pct > 92
                                ? 'linear-gradient(90deg, #f59e0b, #fb7185)'
                                : 'linear-gradient(90deg, #22c55e, #f3d58a)',
                          }}
                        />
                      </div>
                      <span className="w-12 text-right text-[#cbb88f]">{db.toFixed(1)} dB</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 5 Mastering Presets */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#f3d58a]">5 Cấu Hình Mastering Chuyên Nghiệp (1 Chạm)</div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {DSP_MASTERING_PRESETS.map((p) => {
                  const active = dspSettings.presetId === p.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => {
                        const next = onApplyDspPreset?.(p.id);
                        if (next) setDspSettings(next);
                      }}
                      className={`p-2 rounded-md border text-left transition-colors ${
                        active
                          ? 'border-[#f3d58a] bg-[#2e2314] text-[#f3d58a]'
                          : 'border-[#8a7243]/40 bg-[#1a140d] text-[#cbb88f] hover:bg-[#251d13]'
                      }`}
                    >
                      <div className="text-[11px] font-bold leading-tight">{p.name}</div>
                      <div className="text-[9px] opacity-80 mt-0.5 leading-snug">{p.shortDesc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3-Band Series Mastering EQ + M/S Imaging + Exciter + Warmth */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-[#8a7243]/45 bg-[#1a140d]/85 p-3.5">
              {(
                [
                  { key: 'lowBandDb', label: 'Band Trầm LOW (<105 Hz)', min: -6, max: 6, step: 0.2, unit: 'dB' },
                  { key: 'midBandDb', label: 'Band Trung MID (1.45k Hz)', min: -6, max: 6, step: 0.2, unit: 'dB' },
                  { key: 'highBandDb', label: 'Band Cao HIGH (>4.6k Hz)', min: -6, max: 6, step: 0.2, unit: 'dB' },
                  { key: 'stereoWidthPct', label: 'Độ Rộng Stereo M/S', min: 0, max: 150, step: 1, unit: '%' },
                  { key: 'subExciterPct', label: 'Sub-Bass Focus (58 Hz)', min: 0, max: 100, step: 1, unit: '%' },
                  { key: 'tapeWarmthDrive', label: 'Analog Tape Warmth', min: 0, max: 100, step: 1, unit: '%' },
                ] as const
              ).map((ctrl) => {
                const val = dspSettings[ctrl.key];
                return (
                  <label key={ctrl.key} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#efe6cf] font-semibold">{ctrl.label}</span>
                      <span className="font-mono-tabular text-[#f3d58a]">
                        {ctrl.unit === 'dB' && val > 0 ? `+${val.toFixed(1)}` : ctrl.unit === 'dB' ? val.toFixed(1) : Math.round(val)}{' '}
                        {ctrl.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={ctrl.min}
                      max={ctrl.max}
                      step={ctrl.step}
                      value={val}
                      onChange={(e) => {
                        const num = parseFloat(e.target.value);
                        const next = onUpdateDspSettings?.({ [ctrl.key]: num });
                        setDspSettings(next ?? { ...dspSettings, [ctrl.key]: num });
                      }}
                      className="w-full accent-[#f3d58a]"
                    />
                  </label>
                );
              })}
            </div>

            {/* 4 Background DSP Feature Toggles */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { key: 'multibandEnabled', label: 'EQ 3-Band & Clarity' },
                  { key: 'workletEnabled', label: 'AudioWorklet Thread' },
                  { key: 'lufsStabilizer', label: 'Ổn Định -14 LUFS' },
                  { key: 'dynamicSpeechEq', label: 'EQ Ưu Tiên Thoại' },
                ] as const
              ).map((t) => {
                const on = dspSettings[t.key];
                return (
                  <button
                    key={t.key}
                    onClick={() => {
                      const nextVal = !on;
                      const next = onUpdateDspSettings?.({ [t.key]: nextVal });
                      setDspSettings(next ?? { ...dspSettings, [t.key]: nextVal });
                    }}
                    className={`px-3 py-2 rounded-md border text-[11px] font-bold transition-colors ${
                      on
                        ? 'border-emerald-400/60 bg-emerald-950/50 text-emerald-200'
                        : 'border-[#8a7243]/40 bg-[#1a140d] text-[#9b8d72]'
                    }`}
                  >
                    {t.label}: {on ? 'BẬT' : 'TẮT'}
                  </button>
                );
              })}
            </div>
          </div>
        ) : tab === 'mixer' ? (
          <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
            {/* 12-Signature Skill Audio Director Soundboard */}
            <div className="space-y-2 rounded-lg border border-[#8a7243]/50 bg-[#1a140d]/85 p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#f3d58a]">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  Bảng Kiểm Âm 12 Hệ Kỹ Năng Đặc Biệt (Click Nghe Trực Tiếp)
                </div>
                <span className="text-[10px] text-[#cbb88f]">16 chữ ký âm thanh riêng biệt</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {SKILL_SOUNDBOARD.map((item) => (
                  <button
                    key={item.sig}
                    onClick={() => onPreviewSkill(item.sig)}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded border bg-[#120e0a] hover:bg-[#271e15] text-[11px] font-semibold text-left transition-colors ${item.accent}`}
                  >
                    <Volume2 className="w-3 h-3 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 10 Mixer Bus Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2.5">
              {VOLUME_CONTROLS.map((ctrl) => {
                const rawVal = settings[ctrl.key] ?? DEFAULT_AUDIO_SETTINGS[ctrl.key];
                const val = Math.round(rawVal * 100);
                return (
                  <div key={ctrl.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#efe6cf]">{ctrl.label}</span>
                      <span className="font-mono-tabular font-bold text-[#f3d58a]">{val}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={val}
                      onChange={(e) =>
                        onUpdateSettings({ [ctrl.key]: Number(e.target.value) / 100 })
                      }
                      className="w-full h-1.5 rounded bg-[#272018] accent-[#d4af37] cursor-pointer"
                    />
                  </div>
                );
              })}
            </div>

            {/* Spatial Audio, Dynamic Music & Opt-In Debug Mode Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 border-t border-[#8a7243]/35">
              <button
                onClick={() => onUpdateSettings({ spatialAudio: !settings.spatialAudio })}
                className={`flex items-center justify-between px-3 py-2 rounded-md border text-xs font-semibold transition-colors ${
                  settings.spatialAudio
                    ? 'border-[#f3d58a]/80 bg-[#2a2115] text-[#f3d58a]'
                    : 'border-[#8a7243]/40 bg-[#19140e] text-[#9f8f70]'
                }`}
              >
                <span>Âm Thanh 3D</span>
                <span>{settings.spatialAudio ? 'BẬT' : 'TẮT'}</span>
              </button>

              <button
                onClick={() => onUpdateSettings({ dynamicMusic: !settings.dynamicMusic })}
                className={`flex items-center justify-between px-3 py-2 rounded-md border text-xs font-semibold transition-colors ${
                  settings.dynamicMusic
                    ? 'border-[#f3d58a]/80 bg-[#2a2115] text-[#f3d58a]'
                    : 'border-[#8a7243]/40 bg-[#19140e] text-[#9f8f70]'
                }`}
              >
                <span>Nhạc Thích Ứng</span>
                <span>{settings.dynamicMusic ? 'BẬT' : 'TẮT'}</span>
              </button>

              {onToggleAudioDebug && (
                <button
                  onClick={() => onToggleAudioDebug(!audioDebugEnabled)}
                  className={`flex items-center justify-between px-3 py-2 rounded-md border text-xs font-semibold transition-colors ${
                    audioDebugEnabled
                      ? 'border-cyan-400/80 bg-cyan-950/50 text-cyan-200'
                      : 'border-[#8a7243]/40 bg-[#19140e] text-[#9f8f70]'
                  }`}
                >
                  <span>Debug 3D (F8)</span>
                  <span>{audioDebugEnabled ? 'BẬT' : 'TẮT'}</span>
                </button>
              )}
            </div>

            {/* Sound Quality & Output Mode */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 border-t border-[#8a7243]/35">
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[#cbb88f]">Chất Lượng Xử Lý Âm Thanh</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {QUALITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => onUpdateSettings({ soundQuality: opt.id })}
                      className={`px-2 py-1.5 rounded text-[11px] font-semibold border transition-colors ${
                        settings.soundQuality === opt.id
                          ? 'bg-[#c8a55b] text-[#140f09] border-[#f3d58a]'
                          : 'bg-[#1c1610] text-[#d5c39c] border-[#8a7243]/50 hover:bg-[#272018]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[#cbb88f]">Chế Độ Đầu Ra</div>
                <div className="flex flex-col gap-1.5">
                  {OUTPUT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => onUpdateSettings({ outputMode: opt.id })}
                      className={`px-2.5 py-1.5 rounded text-[11px] font-semibold border text-left transition-colors ${
                        settings.outputMode === opt.id
                          ? 'bg-[#c8a55b] text-[#140f09] border-[#f3d58a]'
                          : 'bg-[#1c1610] text-[#d5c39c] border-[#8a7243]/50 hover:bg-[#272018]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Live Acoustic Preview & Reset */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#8a7243]/40">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => onPreviewTest('weapon')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#8a7243]/70 bg-[#201911] hover:bg-[#2d2318] text-xs font-semibold text-[#f3d58a]"
                >
                  <Volume2 className="w-3.5 h-3.5" /> Thử Vũ Khí
                </button>
                <button
                  onClick={() => onPreviewTest('thunder')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#8a7243]/70 bg-[#201911] hover:bg-[#2d2318] text-xs font-semibold text-sky-300"
                >
                  <Volume2 className="w-3.5 h-3.5" /> Thử Sấm Sét
                </button>
                <button
                  onClick={() => onPreviewTest('boss')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-rose-500/60 bg-[#2a1210] hover:bg-[#3f1916] text-xs font-semibold text-rose-200"
                >
                  <Volume2 className="w-3.5 h-3.5" /> Thử Tiếng Boss
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {onResetAudio && (
                  <button
                    onClick={() => {
                      onResetAudio();
                      if (getAudioHealth) setHealth(getAudioHealth());
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-emerald-400/70 bg-[#10261b] hover:bg-[#173626] text-xs font-bold text-emerald-200"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-emerald-300" /> Khởi Động Lại Audio & Thử Loa
                  </button>
                )}
                <button
                  onClick={() => onUpdateSettings({ ...DEFAULT_AUDIO_SETTINGS })}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#8a7243]/60 bg-[#181410] hover:bg-[#272018] text-xs font-medium text-[#cbb88f]"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Mặc Định
                </button>
              </div>
            </div>

            {onPreviewSpatialDirection && (
              <div className="space-y-2 rounded-lg border border-[#8a7243]/45 bg-[#18130d]/90 p-3">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-[#f3d58a]">Kiểm Tra Định Hướng 3D HRTF (6 Trục + Vật Cản)</span>
                  <span className="text-[#cbb88f]">Đeo tai nghe để nghe rõ 6 hướng & vật cản</span>
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                  {(
                    [
                      ['left', 'Trái'],
                      ['right', 'Phải'],
                      ['front', 'Trước'],
                      ['back', 'Sau'],
                      ['above', 'Trên'],
                      ['below', 'Dưới'],
                      ['far', 'Xa'],
                      ['occluded', 'Sau Tường'],
                    ] as const
                  ).map(([dir, label]) => (
                    <button
                      key={dir}
                      onClick={() => onPreviewSpatialDirection(dir)}
                      className="px-2 py-1.5 rounded border border-[#8a7243]/55 bg-[#120e0a] hover:bg-[#2a2117] text-[11px] font-semibold text-[#efe6cf] transition-colors"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="p-4 space-y-3 max-h-[75vh] flex flex-col">
            {bankIndex && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] px-3 py-2 rounded-md border border-[#8a7243]/40 bg-[#1b150e] text-[#cbb88f] font-mono-tabular">
                <span>
                  Kick: <strong className="text-[#f3d58a]">{bankIndex.summary.counts.kicks}</strong> · Bass:{' '}
                  <strong className="text-[#f3d58a]">{bankIndex.summary.counts.basses}</strong> · SFX tự tổng hợp:{' '}
                  <strong className="text-sky-300">{bankIndex.summary.counts.proceduralSfx}</strong> · CC0 GitHub:{' '}
                  <strong className="text-emerald-300">{bankIndex.summary.counts.importedCc0Sfx}</strong>
                </span>
                <span>48 kHz 24-bit WAV + OGG Vorbis</span>
              </div>
            )}

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[#a89774] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm kiếm kick, bass, boss roar, dragon, acid, reece, footstep..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-md border border-[#8a7243]/50 bg-[#100c08] text-xs text-[#efe6cf] placeholder:text-[#7f7052] focus:outline-none focus:border-[#f3d58a]"
                />
              </div>
              <span className="text-[11px] text-[#cbb88f] font-mono-tabular shrink-0">
                {filteredAssets.length} mẫu
              </span>
            </div>

            <div className="flex flex-wrap gap-1">
              {LIBRARY_CATS.map((c) => (
                <button
                  key={c}
                  onClick={() => setCatFilter(c)}
                  className={`px-2 py-1 rounded text-[10px] font-bold border transition-colors ${
                    catFilter === c
                      ? 'bg-[#c8a55b] text-[#140f09] border-[#f3d58a]'
                      : 'bg-[#1c1610] text-[#cbb88f] border-[#8a7243]/40 hover:bg-[#2a2117]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            <div className="overflow-y-auto flex-1 min-h-[260px] max-h-[360px] pr-1 space-y-1">
              {loadingIdx && (
                <div className="text-center py-8 text-xs text-[#cbb88f]">
                  Đang tải danh mục 517 mẫu âm thanh 48 kHz...
                </div>
              )}
              {!loadingIdx && filteredAssets.length === 0 && (
                <div className="text-center py-8 text-xs text-[#a89774]">
                  Không tìm thấy mẫu âm thanh phù hợp.
                </div>
              )}
              {filteredAssets.slice(0, 200).map((asset) => {
                const isPlaying = playingId === asset.id;
                return (
                  <button
                    key={asset.id}
                    onClick={() => handlePlayAsset(asset.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md border text-left transition-colors ${
                      isPlaying
                        ? 'border-[#f3d58a] bg-[#2f2414]'
                        : 'border-[#8a7243]/30 bg-[#1a140d] hover:bg-[#251d13]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Play className={`w-3.5 h-3.5 shrink-0 ${isPlaying ? 'text-[#f3d58a]' : 'text-[#cbb88f]'}`} />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#efe6cf] truncate">{asset.name}</div>
                        <div className="text-[10px] text-[#a89774] truncate">
                          {asset.category} · {asset.subCategory} · {asset.license}
                        </div>
                      </div>
                    </div>
                    <div className="text-[10px] font-mono-tabular text-[#cbb88f] shrink-0 text-right">
                      {asset.durationSec ? `${asset.durationSec}s` : 'OGG'}
                      {typeof asset.peakDb === 'number' ? ` · ${asset.peakDb}dB` : ''}
                    </div>
                  </button>
                );
              })}
              {filteredAssets.length > 200 && (
                <div className="text-center py-2 text-[10px] text-[#a89774]">
                  Hiển thị 200 / {filteredAssets.length} mẫu đầu. Nhập từ khóa để lọc chi tiết hơn.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
