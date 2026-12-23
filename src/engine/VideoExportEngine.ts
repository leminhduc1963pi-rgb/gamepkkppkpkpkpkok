import {
  ArrayBufferTarget as Mp4ArrayBufferTarget,
  FileSystemWritableFileStreamTarget as Mp4FileSystemWritableFileStreamTarget,
  Muxer as Mp4Muxer,
  StreamTarget as Mp4StreamTarget,
} from 'mp4-muxer';
import {
  ArrayBufferTarget as WebmArrayBufferTarget,
  FileSystemWritableFileStreamTarget as WebmFileSystemWritableFileStreamTarget,
  Muxer as WebmMuxer,
  StreamTarget as WebmStreamTarget,
} from 'webm-muxer';
import { AudioDirector, RecordedDirectorAudioEvent } from './AudioDirector';
import type { RecordedBankSample } from './AudioAssetBank';
import { AudioSettings } from './AudioTypes';
import { computeSkillAudioFingerprint, SkillAudioContextHint } from './SkillAudioEngine';
import {
  DecodedTtsSegment,
  DEFAULT_OFFLINE_TTS_CONFIG,
  DEFAULT_TTS_SCRIPT,
  OfflineTtsConfig,
  parseTtsScriptLines,
  previewDecodedSegmentsInSpeaker,
  scheduleTtsWithAutoDucking,
  synthesizeTtsSegmentsOffline,
  TtsSynthesisResult,
} from './OfflineTtsMixer';
import { fixWebmDuration } from './webmDurationFix';

export type VideoResolutionPreset = '720p' | '1080p' | '1440p' | '4k' | '8k';
export type VideoFpsPreset = 30 | 60 | 80 | 90 | 120 | 144 | 240 | 250;
export type VideoAudioSourceMode = 'full_mix' | 'sfx_music_only' | 'voice_commentator_only' | 'silent';
export type VideoCodecFamily = 'auto' | 'avc' | 'hevc' | 'av1' | 'vp9' | 'vp8';
export type VideoContainerFormat = 'mp4' | 'webm';
export type VideoExportMode = 'offline_webcodecs' | 'mediarecorder_fallback';

export interface VideoExportConfig {
  resolution: VideoResolutionPreset;
  fps: VideoFpsPreset;
  bitrateMbps: number;
  audioMode: VideoAudioSourceMode;
  codec: VideoCodecFamily;
  container: VideoContainerFormat;
  exportMode: VideoExportMode;
  clipDurationSec: number;
  includeHud: boolean;
}

export interface VideoExportStatus {
  isRecording: boolean;
  durationSec: number;
  avDriftMs: number;
  codec: string;
  videoTracks: number;
  audioTracks: number;
  resolutionLabel: string;
  targetFps: number;
  estimatedSizeMb: number;
  modeUsed: VideoExportMode;
  progressPct: number;
  framesEncoded: number;
  totalFrames: number;
  phaseLabel: string;
  webCodecsSupported: boolean;
}

export interface AvSyncProbeReport {
  probeTimestampIso: string;
  hasVideoTrack: boolean;
  hasAudioTrack: boolean;
  audioContextState: string;
  sampleRate: number;
  baseLatencyMs: number;
  measuredDriftMs: number;
  frameJitterMs: number;
  codecSelected: string;
  status: 'SYNC_OK' | 'WARNING' | 'UNSUPPORTED';
  notes: string[];
}

export interface OfflineAudioCue {
  timeSec: number;
  kind:
    | 'hit'
    | 'crit'
    | 'skill'
    | 'boss'
    | 'explosion'
    | 'dodge'
    | 'flip'
    | 'jump'
    | 'kill'
    | 'roar'
    | 'footstep';
  intensity: number;
  worldPos?: { x: number; y: number; z: number };
}

export interface OfflineTelemetryFrame {
  frameIdx: number;
  timeSec: number;
  speedHoriz: number;
  isAirborne: boolean;
  isFlying: boolean;
  isFlipping: boolean;
  isDodging: boolean;
  nearbyEnemies: number;
  bossActive: boolean;
  bossDistance: number;
  playerPos: { x: number; y: number; z: number };
  camPos: { x: number; y: number; z: number };
  camRight: { x: number; z: number };
  activeSkill: string;
}

export interface OfflineHudFloatingCallout {
  nx: number;
  ny: number;
  text: string;
  color: string;
  ageNorm: number;
}

export interface OfflineHudOverheadTag {
  nx: number;
  ny: number;
  name: string;
  tier: number;
  rankName: string;
  badgeColor: string;
  team: 'teamA' | 'teamB';
  isPlayer: boolean;
}

export interface OfflineHudQuickSkill {
  slotIndex: number;
  name: string;
  cd: number;
  mpCost: number;
}

export interface OfflineHudSupermanSkill {
  index: number;
  nameVi: string;
  hotkey: string;
  cd: number;
  active: boolean;
}

export interface OfflineHudFrameData {
  clipTimeSec: number;
  targetDurationSec: number;
  targetFps: number;
  heroName: string;
  heroClass: string;
  evolutionTier: number;
  rankName: string;
  rankColor: string;
  playerImmortal: boolean;
  gold: number;
  rpgEssence: number;
  aiState: string;
  level: number;
  hp: number;
  maxHp: number;
  regenPerSec: number;
  mp: number;
  maxMp: number;
  stamina: number;
  maxStamina: number;
  berserkOrbs: number;
  berserkActive: boolean;
  berserkRemaining: number;
  attackPower: number;
  totalSkillsPerHero: number;
  activeFighterCount: number;
  legionSoldierCount: number;
  mapName: string;
  biomeLabel: string;
  aliveTeamA: number;
  aliveTeamB: number;
  invasionWave: number;
  aliveMonsters: number;
  activeSkillName: string;
  cameraModeLabel: string;
  weatherLabel: string;
  slowMoActive: boolean;
  camFocusName?: string;
  camAngleLabel?: string;
  hazardWarning?: string | null;
  storyMission?: {
    id: string;
    title: string;
    objectiveText: string;
    progress: number;
    required: number;
    completedCount: number;
  } | null;
  activeScenario?: {
    id: string;
    objectiveLabel: string;
    progressPct: number;
    timeRemainingSec: number;
  } | null;
  bossName?: string;
  bossTitle?: string;
  bossPhase?: number;
  bossHp?: number;
  bossMaxHp?: number;
  targetName?: string;
  targetSubtitle?: string;
  targetTier?: number;
  targetRankName?: string;
  targetRankColor?: string;
  targetHp?: number;
  targetMaxHp?: number;
  targetKind?: 'boss' | 'monster' | 'rival';
  audioStateLabel: string;
  musicMoodLabel: string;
  audioBpm: number;
  activeAudioVoices: number;
  playerPos: { x: number; z: number };
  camYaw: number;
  radarDots: Array<{ x: number; z: number; kind: 'ally' | 'rival' | 'monster' | 'boss' }>;
  overheadTags: OfflineHudOverheadTag[];
  floatingCallouts: OfflineHudFloatingCallout[];
  movementArchetypeName: string;
  weaponStyleLabel: string;
  movementStateLabel: string;
  combatMoveName?: string | null;
  aerialComboCount: number;
  speedKmh: number;
  altitudeMeters: number;
  lockedTargetName?: string | null;
  supermanSkills: OfflineHudSupermanSkill[];
  aerialFlipCooldowns?: [number, number, number, number];
  pursuitActive: boolean;
  equippedWeaponCode: string;
  equippedWeaponName: string;
  equippedWeaponLevel: number;
  activeTacticName: string;
  activeMountName?: string | null;
  capturedTowersTeamA: number;
  capturedTowersTeamB: number;
  activeSkillGroup: string;
  skillGroupLabels: Array<{ key: string; label: string }>;
  dodgeCounterReady: boolean;
  quickSkills: OfflineHudQuickSkill[];
  xp: number;
  xpToNext: number;
  cutscene?: {
    title: string;
    subtitle: string;
    heroName: string;
    heroLine?: string;
    remainingSec: number;
  } | null;
}

export interface OfflineExportCallbacks {
  canvas: HTMLCanvasElement;
  director: AudioDirector;
  isSoftwareGl: boolean;
  maxRenderDim?: number;
  onApplyRenderSize?: (w: number, h: number) => () => void;
  prepareOfflineFramePipeline?: (
    w: number,
    h: number,
    totalFrames?: number,
    includeHud?: boolean,
  ) => {
    setOfflineHudOverlayCanvas?: (canvas: HTMLCanvasElement | null, dirty?: boolean) => void;
    stepAndRenderFrame: (
      fixedDt: number,
      simTimeSec: number,
      frameIdx: number,
      includeHud?: boolean,
      onPrepareHudLayer?: (hud: OfflineHudFrameData | null) => void,
    ) => OfflineHudFrameData | null;
    drainAudioCues: () => OfflineAudioCue[];
    drainDirectorAudioEvents?: () => RecordedDirectorAudioEvent[];
    drainBankSamples?: () => RecordedBankSample[];
    drainTelemetryTimeline?: () => OfflineTelemetryFrame[];
    getWeatherMode?: () => string;
    buildAutoCommentaryScript?: (
      telemetry: OfflineTelemetryFrame[],
      cues: OfflineAudioCue[],
      durationSec: number,
    ) => string;
    restorePipeline: () => void;
  };
  onProgress?: (status: VideoExportStatus) => void;
  onFinished: (blob: Blob, filename: string, status: VideoExportStatus) => void;
  onError: (message: string) => void;
}

export const DEFAULT_VIDEO_EXPORT_CONFIG: VideoExportConfig = {
  resolution: '1080p',
  fps: 60,
  bitrateMbps: 16,
  audioMode: 'full_mix',
  codec: 'avc',
  container: 'mp4',
  exportMode: 'offline_webcodecs',
  clipDurationSec: 30,
  includeHud: true,
};

export const RESOLUTION_DIMENSIONS: Record<VideoResolutionPreset, { w: number; h: number; label: string }> = {
  '720p': { w: 1280, h: 720, label: '1280×720 (HD)' },
  '1080p': { w: 1920, h: 1080, label: '1920×1080 (Full HD)' },
  '1440p': { w: 2560, h: 1440, label: '2560×1440 (2K QHD)' },
  '4k': { w: 3840, h: 2160, label: '3840×2160 (4K UHD)' },
  '8k': { w: 7680, h: 4320, label: '7680×4320 (8K UHD)' },
};

const CODEC_PRIORITY_MEDIA_RECORDER_AVC = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1,mp4a',
  'video/webm;codecs=h264,opus',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
];

const CODEC_PRIORITY_MEDIA_RECORDER_WEBM = [
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1,mp4a',
];

export function selectSupportedCodec(prefCodec: VideoCodecFamily = 'avc'): { mimeType: string; ext: 'mp4' | 'webm' } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/mp4', ext: 'mp4' };
  }
  const list =
    prefCodec === 'vp9' || prefCodec === 'vp8' || prefCodec === 'av1'
      ? CODEC_PRIORITY_MEDIA_RECORDER_WEBM
      : CODEC_PRIORITY_MEDIA_RECORDER_AVC;
  for (const c of list) {
    try {
      if (MediaRecorder.isTypeSupported(c)) {
        return { mimeType: c, ext: c.startsWith('video/mp4') ? 'mp4' : 'webm' };
      }
    } catch {
      // Ignore probe failure
    }
  }
  return { mimeType: 'video/webm', ext: 'webm' };
}

export function isWebCodecsSupported(): boolean {
  return (
    typeof globalThis !== 'undefined' &&
    typeof (globalThis as { VideoEncoder?: unknown }).VideoEncoder === 'function' &&
    typeof (globalThis as { VideoFrame?: unknown }).VideoFrame === 'function'
  );
}

interface ResolvedWebCodecsVideo {
  family: Exclude<VideoCodecFamily, 'auto'>;
  codecString: string;
  muxerCodecMp4: 'avc' | 'hevc' | 'av1' | 'vp9';
  muxerCodecWebm: 'V_VP9' | 'V_AV1' | 'V_VP8';
  container: VideoContainerFormat;
  hardwareAcceleration: HardwareAcceleration;
  encoderFramerate: number;
  latencyMode: LatencyMode;
  avcFormat?: 'avc' | 'annexb';
}

const WEBCODECS_CANDIDATES: Record<Exclude<VideoCodecFamily, 'auto'>, string[]> = {
  // H.264 descending from Level 6.2 down to Baseline Level 3.0 (prefer hardware GPU NVENC/QSV/VCE/VideoToolbox)
  avc: [
    'avc1.64003E',
    'avc1.640034',
    'avc1.640033',
    'avc1.64002A',
    'avc1.4D402A',
    'avc1.4D401F',
    'avc1.42E01F',
    'avc1.42001E',
  ],
  hevc: ['hvc1.1.6.L183.B0', 'hev1.1.6.L153.B0', 'hvc1.1.6.L150.90', 'hvc1.1.6.L123.B0'],
  av1: ['av01.0.16M.08', 'av01.0.12M.08', 'av01.0.09M.08', 'av01.0.05M.08'],
  vp9: ['vp09.00.61.08', 'vp09.00.51.08', 'vp09.00.41.08', 'vp09.00.31.08'],
  vp8: ['vp8'],
};

async function resolveBestWebCodecsVideo(
  width: number,
  height: number,
  fps: number,
  bitrateBps: number,
  prefCodec: VideoCodecFamily,
  prefContainer: VideoContainerFormat,
): Promise<ResolvedWebCodecsVideo | null> {
  if (!isWebCodecsSupported()) return null;

  const evenW = Math.max(2, Math.round(width) & ~1);
  const evenH = Math.max(2, Math.round(height) & ~1);
  const allFamilies: Array<Exclude<VideoCodecFamily, 'auto'>> = ['avc', 'hevc', 'av1', 'vp9', 'vp8'];

  const order: Array<Exclude<VideoCodecFamily, 'auto'>> =
    prefCodec === 'auto'
      ? prefContainer === 'webm'
        ? ['vp9', 'av1', 'vp8', 'avc', 'hevc']
        : allFamilies
      : [prefCodec, ...allFamilies.filter((c) => c !== prefCodec)];

  const accelOrder: HardwareAcceleration[] = ['prefer-hardware', 'no-preference'];
  // If browser rejects >120 fps in encoder config (e.g. 240/250 FPS), configure encoder at 120
  // while preserving true 240/250 FPS integer microsecond timestamps in VideoFrame & muxer.
  const fpsTryList = fps > 120 ? [fps, 120] : [fps];

  const latencyOrder: LatencyMode[] = ['quality', 'realtime'];

  for (const accel of accelOrder) {
    for (const family of order) {
      // WebM accepts VP9/AV1/VP8; MP4 accepts AVC/HEVC/AV1/VP9
      const targetContainer: VideoContainerFormat =
        prefContainer === 'webm' && (family === 'avc' || family === 'hevc')
          ? 'mp4'
          : prefContainer === 'mp4' && family === 'vp8'
            ? 'webm'
            : prefContainer;

      for (const tryFps of fpsTryList) {
        for (const latencyMode of latencyOrder) {
          for (const codecString of WEBCODECS_CANDIDATES[family]) {
            const cfg: VideoEncoderConfig = {
              codec: codecString,
              width: evenW,
              height: evenH,
              bitrate: bitrateBps,
              framerate: tryFps,
              hardwareAcceleration: accel,
              latencyMode,
            };
            if (family === 'avc') {
              cfg.avc = { format: 'avc' };
            }
            try {
              const res = await VideoEncoder.isConfigSupported(cfg);
              if (res.supported) {
                return {
                  family,
                  codecString,
                  muxerCodecMp4: family === 'vp8' ? 'vp9' : family,
                  muxerCodecWebm: family === 'av1' ? 'V_AV1' : family === 'vp8' ? 'V_VP8' : 'V_VP9',
                  container: targetContainer,
                  hardwareAcceleration: accel,
                  encoderFramerate: tryFps,
                  latencyMode,
                  avcFormat: family === 'avc' ? 'avc' : undefined,
                };
              }
            } catch {
              // Try next codec profile
            }
          }
        }
      }
    }
  }
  return null;
}

async function resolveSupportedAudioCodec(container: VideoContainerFormat): Promise<{
  codecString: string;
  sampleRate: number;
  muxerCodecMp4: 'aac';
  muxerCodecWebm: 'A_OPUS';
} | null> {
  if (typeof globalThis === 'undefined' || typeof (globalThis as { AudioEncoder?: unknown }).AudioEncoder !== 'function') {
    return null;
  }
  // AAC (mp4a.40.2) at 44.1 kHz for MP4 (fallback 48 kHz if needed); Opus at 48 kHz for WebM.
  const tryConfigs =
    container === 'mp4'
      ? [
          { codecString: 'mp4a.40.2', sampleRate: 44100, muxerCodecMp4: 'aac' as const, muxerCodecWebm: 'A_OPUS' as const },
          { codecString: 'mp4a.40.2', sampleRate: 48000, muxerCodecMp4: 'aac' as const, muxerCodecWebm: 'A_OPUS' as const },
        ]
      : [{ codecString: 'opus', sampleRate: 48000, muxerCodecMp4: 'aac' as const, muxerCodecWebm: 'A_OPUS' as const }];

  for (const item of tryConfigs) {
    try {
      const res = await AudioEncoder.isConfigSupported({
        codec: item.codecString,
        sampleRate: item.sampleRate,
        numberOfChannels: 2,
        bitrate: 192_000,
      });
      if (res.supported) return item;
    } catch {
      // Try next audio codec
    }
  }
  return null;
}

function formatCompactVi(v: number): string {
  const n = Math.round(v);
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function formatClockTime(sec: number): string {
  const s = Math.max(0, sec);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(Math.floor(rem)).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(2).padStart(5, '0')}`;
}

const OPFS_TEMP_PREFIX = 'omega-export-tmp-';

async function openOpfsTempWritable(filename: string): Promise<{
  fileHandle: FileSystemFileHandle;
  writable: FileSystemWritableFileStream;
} | null> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage || typeof navigator.storage.getDirectory !== 'function') {
      return null;
    }
    const root = await navigator.storage.getDirectory();
    // Clean stale temp files from prior exports so disk quota stays free
    const dirIter = (root as unknown as { keys?: () => AsyncIterable<string> }).keys;
    if (typeof dirIter === 'function') {
      const toDelete: string[] = [];
      for await (const key of dirIter.call(root)) {
        if (key.startsWith(OPFS_TEMP_PREFIX)) toDelete.push(key);
      }
      for (const oldKey of toDelete) {
        try {
          await root.removeEntry(oldKey);
        } catch {
          // Ignore locked handle
        }
      }
    }
    const fileHandle = await root.getFileHandle(`${OPFS_TEMP_PREFIX}${filename}`, { create: true });
    const writable = await fileHandle.createWritable();
    return { fileHandle, writable };
  } catch {
    return null;
  }
}

function lowerBoundTime<T extends { timeSec: number }>(arr: T[], targetSec: number): number {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (arr[mid].timeSec < targetSec) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

const STREAM_PAGE_BYTES = 16 * 1024 * 1024; // 16 MiB pages avoid 2+ GB contiguous ArrayBuffer OOM on medium-long MP4s

function createPagedStreamCollector(mimeType: string) {
  const pages = new Map<number, Uint8Array<ArrayBuffer>>();
  let maxEnd = 0;

  const write = (data: Uint8Array, position: number) => {
    if (!data || data.byteLength === 0) return;
    let srcOff = 0;
    let curPos = position;
    while (srcOff < data.byteLength) {
      const pageIdx = Math.floor(curPos / STREAM_PAGE_BYTES);
      const pageOff = curPos - pageIdx * STREAM_PAGE_BYTES;
      let page = pages.get(pageIdx);
      if (!page) {
        page = new Uint8Array(STREAM_PAGE_BYTES);
        pages.set(pageIdx, page);
      }
      const copyLen = Math.min(data.byteLength - srcOff, STREAM_PAGE_BYTES - pageOff);
      page.set(data.subarray(srcOff, srcOff + copyLen), pageOff);
      srcOff += copyLen;
      curPos += copyLen;
    }
    if (curPos > maxEnd) maxEnd = curPos;
  };

  const toBlob = (): Blob => {
    const pageCount = Math.ceil(maxEnd / STREAM_PAGE_BYTES);
    const parts: BlobPart[] = [];
    for (let i = 0; i < pageCount; i++) {
      const page = pages.get(i);
      const validLen = i === pageCount - 1 ? maxEnd - i * STREAM_PAGE_BYTES : STREAM_PAGE_BYTES;
      if (page) {
        parts.push(validLen === STREAM_PAGE_BYTES ? page : page.subarray(0, validLen));
      } else if (validLen > 0) {
        parts.push(new Uint8Array(validLen));
      }
    }
    const blob = new Blob(parts, { type: mimeType });
    pages.clear();
    return blob;
  };

  return { write, toBlob };
}

const _yieldWaiters: Array<() => void> = [];
let _yieldChannel: MessageChannel | null = null;

function yieldZeroDelayMacrotask(): Promise<void> {
  if (typeof MessageChannel === 'undefined') {
    return new Promise((resolve) => window.setTimeout(resolve, 0));
  }
  if (!_yieldChannel) {
    _yieldChannel = new MessageChannel();
    _yieldChannel.port1.onmessage = () => {
      const batch = _yieldWaiters.splice(0, _yieldWaiters.length);
      for (let i = 0; i < batch.length; i++) batch[i]();
    };
  }
  return new Promise((resolve) => {
    const wasEmpty = _yieldWaiters.length === 0;
    _yieldWaiters.push(resolve);
    if (wasEmpty) {
      _yieldChannel!.port2.postMessage(null);
    }
  });
}

export class VideoExportEngine {
  private recorder: MediaRecorder | null = null;
  private combinedStream: MediaStream | null = null;
  private chunks: Blob[] = [];
  private byteCount = 0;
  private startedWallMs = 0;
  private startedAudioSec = 0;
  private config: VideoExportConfig = { ...DEFAULT_VIDEO_EXPORT_CONFIG };
  private ttsConfig: OfflineTtsConfig = { ...DEFAULT_OFFLINE_TTS_CONFIG };
  private codecInfo = selectSupportedCodec();
  private savedAudioSettings: AudioSettings | null = null;
  private lastDurationSec = 0;
  private lastDriftMs = 0;
  private lastVideoTracks = 0;
  private lastAudioTracks = 0;
  private restoreViewportCb?: () => void;

  // Offline WebGL + GPU HUD + WebCodecs export state
  private offlineCanvas: HTMLCanvasElement | null = null;
  private offlineCtx: CanvasRenderingContext2D | null = null;
  private offlineHudCanvas: HTMLCanvasElement | null = null;
  private offlineHudCtx: CanvasRenderingContext2D | null = null;
  private offlineActive = false;
  private offlineStopRequested = false;
  private offlineFramesDone = 0;
  private offlineFramesTotal = 0;
  private offlineStageProgressPct = 0;
  private offlineCodecLabel = '';
  private offlinePhaseLabel = 'Sẵn sàng';
  private activeModeUsed: VideoExportMode = 'offline_webcodecs';
  private keepAliveOsc: OscillatorNode | null = null;
  private keepAliveGain: GainNode | null = null;
  private autoStopTimer: number | null = null;
  private mediaProgressTimer: number | null = null;
  private onLiveProgressCb?: (status: VideoExportStatus) => void;
  private mediaDirectorRef?: AudioDirector;

  public getConfig(): VideoExportConfig {
    return { ...this.config };
  }

  public updateConfig(patch: Partial<VideoExportConfig>) {
    this.config = { ...this.config, ...patch };
  }

  public getTtsConfig(): OfflineTtsConfig {
    return { ...this.ttsConfig };
  }

  public updateTtsConfig(patch: Partial<OfflineTtsConfig>) {
    this.ttsConfig = { ...this.ttsConfig, ...patch };
  }

  public async previewTtsVoice(): Promise<TtsSynthesisResult> {
    const res = await synthesizeTtsSegmentsOffline(this.ttsConfig);
    await previewDecodedSegmentsInSpeaker(res.segments);
    return res;
  }

  public isRecording(): boolean {
    return this.offlineActive || Boolean(this.recorder && this.recorder.state === 'recording');
  }

  public getStatus(director?: AudioDirector | null): VideoExportStatus {
    const rec = this.isRecording();
    let driftMs = this.lastDriftMs;
    let durSec = this.lastDurationSec;

    if (this.offlineActive) {
      durSec = Number((this.offlineFramesDone / Math.max(1, this.config.fps)).toFixed(1));
      driftMs = 0;
    } else if (rec) {
      const wallElapsedMs = performance.now() - this.startedWallMs;
      durSec = Math.round(wallElapsedMs / 1000);
      this.lastDurationSec = durSec;
      const ctx = director?.mixer.ctx;
      if (ctx && ctx.state === 'running') {
        const audioElapsedMs = (ctx.currentTime - this.startedAudioSec) * 1000;
        driftMs = Number((audioElapsedMs - wallElapsedMs).toFixed(1));
        this.lastDriftMs = driftMs;
      }
    }

    const totalSec = Math.max(1, this.config.clipDurationSec);
    const totalFrames = this.offlineActive
      ? this.offlineFramesTotal
      : Math.max(1, Math.round(totalSec * this.config.fps));
    const progressPct = this.offlineActive
      ? Math.max(0, Math.min(99, Math.round(this.offlineStageProgressPct)))
      : rec
        ? Math.min(100, Math.round((durSec / totalSec) * 100))
        : 0;

    return {
      isRecording: rec,
      durationSec: durSec,
      avDriftMs: driftMs,
      codec: this.offlineActive && this.offlineCodecLabel ? this.offlineCodecLabel : this.codecInfo.mimeType,
      videoTracks: this.offlineActive
        ? 1
        : this.combinedStream
          ? this.combinedStream.getVideoTracks().length
          : this.lastVideoTracks,
      audioTracks: this.offlineActive
        ? this.config.audioMode !== 'silent' || this.ttsConfig.enabled
          ? 1
          : 0
        : this.combinedStream
          ? this.combinedStream.getAudioTracks().length
          : this.lastAudioTracks,
      resolutionLabel: RESOLUTION_DIMENSIONS[this.config.resolution].label,
      targetFps: this.config.fps,
      estimatedSizeMb: Number((this.byteCount / (1024 * 1024)).toFixed(2)),
      modeUsed: this.offlineActive ? 'offline_webcodecs' : this.activeModeUsed,
      progressPct,
      framesEncoded: this.offlineActive ? this.offlineFramesDone : Math.round(durSec * this.config.fps),
      totalFrames,
      phaseLabel: this.offlineActive
        ? this.offlinePhaseLabel
        : rec
          ? `Đang quay thực tế ${formatClockTime(durSec)} / ${formatClockTime(totalSec)} (Game + BLV + Thoại)`
          : 'Sẵn sàng',
      webCodecsSupported: isWebCodecsSupported(),
    };
  }

  private getOrCreateCompositionCanvas(width: number, height: number): CanvasRenderingContext2D {
    if (!this.offlineCanvas) {
      this.offlineCanvas = document.createElement('canvas');
    }
    if (this.offlineCanvas.width !== width || this.offlineCanvas.height !== height) {
      this.offlineCanvas.width = width;
      this.offlineCanvas.height = height;
    }
    if (!this.offlineCtx) {
      this.offlineCtx = this.offlineCanvas.getContext('2d', { alpha: false });
    }
    if (!this.offlineCtx) {
      throw new Error('Không thể khởi tạo Canvas 2D cho kết xuất offline.');
    }
    return this.offlineCtx;
  }

  private getOrCreateHudOverlayCanvas(width: number, height: number): {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
  } {
    if (!this.offlineHudCanvas) {
      this.offlineHudCanvas = document.createElement('canvas');
    }
    if (this.offlineHudCanvas.width !== width || this.offlineHudCanvas.height !== height) {
      this.offlineHudCanvas.width = width;
      this.offlineHudCanvas.height = height;
    }
    if (!this.offlineHudCtx) {
      this.offlineHudCtx = this.offlineHudCanvas.getContext('2d', { alpha: true });
    }
    if (!this.offlineHudCtx) {
      throw new Error('Không thể khởi tạo lớp phủ HUD GPU.');
    }
    return { canvas: this.offlineHudCanvas, ctx: this.offlineHudCtx };
  }

  private drawOfflineHudOverlay(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    hud: OfflineHudFrameData,
    codecTag: string,
    displayLabel?: string,
  ) {
    const s = h / 1080;
    const pad = Math.round(16 * s);

    const drawPanel = (x: number, y: number, pw: number, ph: number, r = 8 * s, border = 'rgba(200, 165, 91, 0.72)') => {
      ctx.fillStyle = 'rgba(13, 10, 8, 0.84)';
      ctx.strokeStyle = border;
      ctx.lineWidth = Math.max(1.2, 1.5 * s);
      ctx.beginPath();
      ctx.roundRect(x, y, pw, ph, r);
      ctx.fill();
      ctx.stroke();
    };

    const drawPill = (
      x: number,
      y: number,
      pw: number,
      ph: number,
      text: string,
      bg: string,
      border: string,
      fg: string,
      fontSize: number,
    ) => {
      ctx.fillStyle = bg;
      ctx.strokeStyle = border;
      ctx.lineWidth = Math.max(1, 1.1 * s);
      ctx.beginPath();
      ctx.roundRect(x, y, pw, ph, 4 * s);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fg;
      ctx.font = `700 ${Math.round(fontSize)}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x + pw * 0.5, y + ph * 0.5 + 0.5 * s, pw - 6 * s);
    };

    ctx.save();

    // 0. World-projected overhead rank/name tags + floating combat damage numbers (lightweight 2D pass)
    ctx.textBaseline = 'middle';
    for (let i = 0; i < hud.overheadTags.length; i++) {
      const tag = hud.overheadTags[i];
      const tx = tag.nx * w;
      const ty = tag.ny * h - 6 * s;
      if (tx < 40 || tx > w - 40 || ty < 24 || ty > h - 30) continue;
      const label = `Bậc ${tag.tier} · ${tag.rankName}  ${tag.name}`;
      ctx.font = `700 ${Math.round(10.5 * s)}px Inter, system-ui, sans-serif`;
      const tw = Math.min(240 * s, ctx.measureText(label).width + 14 * s);
      const th = 17 * s;
      ctx.fillStyle = 'rgba(12, 10, 8, 0.84)';
      ctx.strokeStyle = tag.isPlayer ? '#fde047' : tag.badgeColor;
      ctx.lineWidth = Math.max(1, 1.1 * s);
      ctx.beginPath();
      ctx.roundRect(tx - tw * 0.5, ty - th, tw, th, 4 * s);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = tag.isPlayer ? '#fef08a' : tag.team === 'teamA' ? '#bae6fd' : '#fecdd3';
      ctx.fillText(label, tx, ty - th * 0.5 + 0.5 * s, tw - 8 * s);
    }

    ctx.textAlign = 'center';
    for (let i = 0; i < hud.floatingCallouts.length; i++) {
      const c = hud.floatingCallouts[i];
      const cx = c.nx * w;
      const cy = c.ny * h;
      if (cx < 20 || cx > w - 20 || cy < 20 || cy > h - 20) continue;
      ctx.globalAlpha = Math.max(0.18, 1 - c.ageNorm);
      const fSize = Math.round((c.text.includes('!') || c.color === '#facc15' ? 28 : 22) * s);
      ctx.font = `900 ${fSize}px Inter, system-ui, sans-serif`;
      ctx.lineWidth = Math.max(2, 4 * s);
      ctx.strokeStyle = 'rgba(0,0,0,0.88)';
      ctx.strokeText(c.text, cx, cy);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, cx, cy);
    }
    ctx.globalAlpha = 1;

    // 1. TOP-LEFT: Full Silkroad Hero Plate (Cấp, Rank, Bất Tử, Gold/TH, 5 Hồn Nộ, HP/MP/Stamina, Tuyệt Chiêu, Quân Đoàn, FPS)
    const pW = Math.round(362 * s);
    const pH = Math.round(234 * s);
    const px0 = pad;
    const py0 = pad;
    drawPanel(px0, py0, pW, pH, 9 * s);

    // Level circle badge
    const lvR = 20 * s;
    const lvCx = px0 + 30 * s;
    const lvCy = py0 + 30 * s;
    ctx.fillStyle = '#1a140d';
    ctx.strokeStyle = '#c8a55b';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.arc(lvCx, lvCy, lvR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#b9aa8a';
    ctx.font = `600 ${Math.round(9.5 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText('Cấp', lvCx, lvCy - 8 * s);
    ctx.fillStyle = '#f3d58a';
    ctx.font = `800 ${Math.round(15 * s)}px monospace`;
    ctx.fillText(String(hud.level), lvCx, lvCy + 8 * s);

    // Name + Rank + Immortal + Currency
    const hTextX = px0 + 58 * s;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f3d58a';
    ctx.font = `800 ${Math.round(14.5 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText(hud.heroName, hTextX, py0 + 19 * s, 118 * s);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#efe6cf';
    ctx.font = `700 ${Math.round(11 * s)}px monospace`;
    ctx.fillText(`${formatCompactVi(hud.gold)}V · ${hud.rpgEssence}TH`, px0 + pW - 12 * s, py0 + 19 * s);

    // Rank badge & BẤT TỬ pill
    const rankLabel = `Bậc ${hud.evolutionTier} · ${hud.rankName}`;
    ctx.font = `700 ${Math.round(9.5 * s)}px Inter, system-ui, sans-serif`;
    const rankW = Math.min(130 * s, ctx.measureText(rankLabel).width + 12 * s);
    drawPill(
      hTextX,
      py0 + 27 * s,
      rankW,
      16 * s,
      rankLabel,
      'rgba(20, 16, 11, 0.92)',
      hud.rankColor || '#c8a55b',
      hud.rankColor || '#f3d58a',
      9.5 * s,
    );
    if (hud.playerImmortal) {
      drawPill(
        hTextX + rankW + 5 * s,
        py0 + 27 * s,
        52 * s,
        16 * s,
        'BẤT TỬ',
        'rgba(245, 158, 11, 0.22)',
        'rgba(252, 211, 77, 0.78)',
        '#fde68a',
        9.5 * s,
      );
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbb88f';
    ctx.font = `600 ${Math.round(11 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText(`${hud.heroClass} · ${hud.mapName}`, hTextX, py0 + 53 * s, pW - 145 * s);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fde68a';
    ctx.font = `700 ${Math.round(10 * s)}px monospace`;
    ctx.fillText(hud.aiState, px0 + pW - 12 * s, py0 + 53 * s);

    // 5-Orb Hồn Nộ row
    ctx.textAlign = 'left';
    ctx.fillStyle = '#d5c39c';
    ctx.font = `700 ${Math.round(10.5 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText('Hồn Nộ', px0 + 12 * s, py0 + 73 * s);
    for (let o = 0; o < 5; o++) {
      const lit = hud.berserkActive || o < hud.berserkOrbs;
      const ox = px0 + (62 + o * 18) * s;
      const oy = py0 + 73 * s;
      ctx.fillStyle = lit ? '#f59e0b' : '#0f0c09';
      ctx.strokeStyle = lit ? '#fef08a' : '#6b5835';
      ctx.lineWidth = 1.4 * s;
      ctx.beginPath();
      ctx.arc(ox, oy, 6 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    drawPill(
      px0 + pW - 118 * s,
      py0 + 64 * s,
      106 * s,
      18 * s,
      hud.berserkActive ? `Cuồng Nộ ${hud.berserkRemaining}s` : hud.berserkOrbs >= 5 ? 'Kích Cuồng Nộ [Tab]' : 'Cuồng Nộ [Tab]',
      hud.berserkActive ? '#d97706' : hud.berserkOrbs >= 5 ? '#8f291c' : '#1a1510',
      hud.berserkActive || hud.berserkOrbs >= 5 ? '#f3d58a' : 'rgba(107, 88, 53, 0.75)',
      '#fff2cc',
      9.5 * s,
    );

    // HP Groove
    const bx = px0 + 12 * s;
    const bw = pW - 24 * s;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#efe6cf';
    ctx.font = `600 ${Math.round(10.5 * s)}px monospace`;
    ctx.fillText(`Sinh lực (+${formatCompactVi(hud.regenPerSec)}/s)`, bx, py0 + 93 * s);
    ctx.textAlign = 'right';
    ctx.fillText(`${formatCompactVi(hud.hp)} / ${formatCompactVi(hud.maxHp)}`, bx + bw, py0 + 93 * s);
    ctx.fillStyle = 'rgba(16, 12, 10, 0.95)';
    ctx.fillRect(bx, py0 + 101 * s, bw, 11 * s);
    const hpRatio = Math.max(0, Math.min(1, hud.hp / Math.max(1, hud.maxHp)));
    const hpGrad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    hpGrad.addColorStop(0, '#dc2626');
    hpGrad.addColorStop(1, '#ef4444');
    ctx.fillStyle = hpGrad;
    ctx.fillRect(bx, py0 + 101 * s, bw * hpRatio, 11 * s);

    // MP & Stamina Split Bars
    const halfW = (bw - 10 * s) * 0.5;
    const mpRatio = Math.max(0, Math.min(1, hud.mp / Math.max(1, hud.maxMp)));
    const stRatio = Math.max(0, Math.min(1, hud.stamina / Math.max(1, hud.maxStamina)));
    ctx.textAlign = 'left';
    ctx.fillStyle = '#c8d8ef';
    ctx.font = `600 ${Math.round(10 * s)}px monospace`;
    ctx.fillText('Nội lực', bx, py0 + 123 * s);
    ctx.textAlign = 'right';
    ctx.fillText(`${hud.mp}/${hud.maxMp}`, bx + halfW, py0 + 123 * s);
    ctx.fillStyle = 'rgba(16, 12, 10, 0.95)';
    ctx.fillRect(bx, py0 + 130 * s, halfW, 8 * s);
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(bx, py0 + 130 * s, halfW * mpRatio, 8 * s);

    const stX = bx + halfW + 10 * s;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e5cf9b';
    ctx.fillText('Thể lực', stX, py0 + 123 * s);
    ctx.textAlign = 'right';
    ctx.fillText(String(hud.stamina), stX + halfW, py0 + 123 * s);
    ctx.fillStyle = 'rgba(16, 12, 10, 0.95)';
    ctx.fillRect(stX, py0 + 130 * s, halfW, 8 * s);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(stX, py0 + 130 * s, halfW * stRatio, 8 * s);

    // Divider & Bottom Summary Rows of Hero Plate
    ctx.strokeStyle = 'rgba(138, 114, 67, 0.4)';
    ctx.beginPath();
    ctx.moveTo(bx, py0 + 148 * s);
    ctx.lineTo(bx + bw, py0 + 148 * s);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbb88f';
    ctx.font = `600 ${Math.round(10.5 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText(`Tuyệt chiêu (${hud.totalSkillsPerHero} kỹ năng):`, bx, py0 + 163 * s);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f3d58a';
    ctx.font = `700 ${Math.round(11 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText(hud.activeSkillName, bx + bw, py0 + 163 * s, 175 * s);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#d9ccb2';
    ctx.font = `600 ${Math.round(10.5 * s)}px monospace`;
    ctx.fillText(
      `${hud.activeFighterCount} Tướng (${hud.aliveTeamA}v${hud.aliveTeamB}) · ${hud.legionSoldierCount} Quân Đoàn`,
      bx,
      py0 + 184 * s,
      225 * s,
    );
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fda4af';
    ctx.fillText(`Đợt ${hud.invasionWave} · ${hud.aliveMonsters} Quái`, bx + bw, py0 + 184 * s);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#a99a7c';
    ctx.fillText(`ATK ${formatCompactVi(hud.attackPower)} · Đại lục 7km`, bx, py0 + 206 * s, 210 * s);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#6ee7b7';
    ctx.font = `700 ${Math.round(11 * s)}px monospace`;
    ctx.fillText(`${hud.targetFps} FPS · ${displayLabel || `${w}×${h}`} · ${codecTag}`, bx + bw, py0 + 206 * s);

    // 2. TOP-CENTER: Director Bar + Mission/Scenario + Boss / Target Plate
    const cW = Math.round(520 * s);
    const cx0 = Math.round((w - cW) * 0.5);
    let cy = pad;

    drawPanel(cx0, cy, cW, 34 * s, 7 * s);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f3d58a';
    ctx.font = `700 ${Math.round(11.5 * s)}px Inter, system-ui, sans-serif`;
    const slowTag = hud.slowMoActive ? ' · SLOW-MO' : '';
    ctx.fillText(
      `${hud.cameraModeLabel}${hud.camFocusName ? ` · ${hud.camFocusName}` : ''} · ${hud.weatherLabel}${slowTag} · ${formatClockTime(hud.clipTimeSec)} / ${formatClockTime(hud.targetDurationSec)}`,
      w * 0.5,
      cy + 18 * s,
      cW - 18 * s,
    );
    cy += 40 * s;

    if (hud.hazardWarning) {
      drawPanel(cx0 + 30 * s, cy, cW - 60 * s, 26 * s, 6 * s, 'rgba(251, 113, 133, 0.85)');
      ctx.fillStyle = '#fecdd3';
      ctx.font = `800 ${Math.round(11 * s)}px Inter, system-ui, sans-serif`;
      ctx.fillText(hud.hazardWarning, w * 0.5, cy + 13 * s, cW - 76 * s);
      cy += 32 * s;
    }

    if (hud.activeScenario) {
      drawPanel(cx0 + 20 * s, cy, cW - 40 * s, 50 * s, 7 * s, 'rgba(251, 191, 36, 0.7)');
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fcd34d';
      ctx.font = `700 ${Math.round(11.5 * s)}px Inter, system-ui, sans-serif`;
      ctx.fillText(`${hud.activeScenario.id} · ${hud.activeScenario.objectiveLabel}`, cx0 + 32 * s, cy + 16 * s, cW - 140 * s);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#e2e8f0';
      ctx.font = `700 ${Math.round(11 * s)}px monospace`;
      ctx.fillText(`${hud.activeScenario.progressPct}% · ${hud.activeScenario.timeRemainingSec}s`, cx0 + cW - 32 * s, cy + 16 * s);
      ctx.fillStyle = '#161c28';
      ctx.fillRect(cx0 + 32 * s, cy + 28 * s, cW - 64 * s, 8 * s);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(cx0 + 32 * s, cy + 28 * s, ((cW - 64 * s) * Math.max(0, Math.min(100, hud.activeScenario.progressPct))) / 100, 8 * s);
      cy += 56 * s;
    } else if (hud.storyMission) {
      drawPanel(cx0 + 20 * s, cy, cW - 40 * s, 46 * s, 7 * s, 'rgba(56, 189, 248, 0.65)');
      ctx.textAlign = 'left';
      ctx.fillStyle = '#7dd3fc';
      ctx.font = `700 ${Math.round(11.5 * s)}px Inter, system-ui, sans-serif`;
      ctx.fillText(`${hud.storyMission.id} · ${hud.storyMission.title}`, cx0 + 32 * s, cy + 16 * s, cW - 135 * s);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fcd34d';
      ctx.font = `700 ${Math.round(10.5 * s)}px monospace`;
      ctx.fillText(`${hud.storyMission.completedCount}/200`, cx0 + cW - 32 * s, cy + 16 * s);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#e2e8f0';
      ctx.font = `600 ${Math.round(10.5 * s)}px Inter, system-ui, sans-serif`;
      ctx.fillText(
        `${hud.storyMission.objectiveText} (${hud.storyMission.progress}/${hud.storyMission.required})`,
        cx0 + 32 * s,
        cy + 34 * s,
        cW - 64 * s,
      );
      cy += 52 * s;
    }

    if (hud.bossName) {
      drawPanel(cx0 + 20 * s, cy, cW - 40 * s, 68 * s, 8 * s);
      drawPill(
        cx0 + 32 * s,
        cy + 10 * s,
        66 * s,
        16 * s,
        `PHASE ${hud.bossPhase ?? 1}/3`,
        '#7c1d13',
        'rgba(243, 213, 138, 0.65)',
        '#f3d58a',
        9.5 * s,
      );
      ctx.textAlign = 'left';
      ctx.fillStyle = '#f3d58a';
      ctx.font = `800 ${Math.round(13.5 * s)}px Inter, system-ui, sans-serif`;
      ctx.fillText(hud.bossName, cx0 + 106 * s, cy + 18 * s, 210 * s);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#cbb88f';
      ctx.font = `600 ${Math.round(10.5 * s)}px Inter, system-ui, sans-serif`;
      ctx.fillText(hud.bossTitle || '', cx0 + cW - 32 * s, cy + 18 * s, 165 * s);
      const bRatio = Math.max(0, Math.min(1, (hud.bossHp ?? 0) / Math.max(1, hud.bossMaxHp ?? 1)));
      ctx.fillStyle = 'rgba(20, 10, 12, 0.94)';
      ctx.fillRect(cx0 + 32 * s, cy + 32 * s, cW - 64 * s, 11 * s);
      ctx.fillStyle = hud.bossPhase === 3 ? '#d946ef' : hud.bossPhase === 2 ? '#ef4444' : '#e11d48';
      ctx.fillRect(cx0 + 32 * s, cy + 32 * s, (cW - 64 * s) * bRatio, 11 * s);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#cbb88f';
      ctx.font = `700 ${Math.round(10.5 * s)}px monospace`;
      ctx.fillText(`${formatCompactVi(hud.bossHp ?? 0)} / ${formatCompactVi(hud.bossMaxHp ?? 1)}`, cx0 + 32 * s, cy + 56 * s);
      ctx.textAlign = 'right';
      ctx.fillText(`${Math.round(bRatio * 100)}%`, cx0 + cW - 32 * s, cy + 56 * s);
    } else if (hud.targetName) {
      drawPanel(cx0 + 60 * s, cy, cW - 120 * s, 56 * s, 8 * s);
      const tKindTxt = hud.targetKind === 'boss' ? 'TRÙM' : hud.targetKind === 'rival' ? 'ĐỐI THỦ' : 'QUÁI';
      drawPill(
        cx0 + 72 * s,
        cy + 9 * s,
        56 * s,
        15 * s,
        tKindTxt,
        hud.targetKind === 'boss' ? '#7c1d13' : hud.targetKind === 'rival' ? '#5c1623' : '#4f2810',
        'rgba(248, 113, 113, 0.6)',
        '#fecdd3',
        9.5 * s,
      );
      ctx.textAlign = 'left';
      ctx.fillStyle = '#f3d58a';
      ctx.font = `700 ${Math.round(12 * s)}px Inter, system-ui, sans-serif`;
      ctx.fillText(hud.targetName, cx0 + 134 * s, cy + 16 * s, 165 * s);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#b9aa8a';
      ctx.font = `600 ${Math.round(10 * s)}px Inter, system-ui, sans-serif`;
      ctx.fillText(hud.targetSubtitle || '', cx0 + cW - 72 * s, cy + 16 * s, 110 * s);
      const tRatio = Math.max(0, Math.min(1, (hud.targetHp ?? 0) / Math.max(1, hud.targetMaxHp ?? 1)));
      ctx.fillStyle = 'rgba(20, 12, 12, 0.94)';
      ctx.fillRect(cx0 + 72 * s, cy + 29 * s, cW - 144 * s, 9 * s);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(cx0 + 72 * s, cy + 29 * s, (cW - 144 * s) * tRatio, 9 * s);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#cbb88f';
      ctx.font = `700 ${Math.round(10 * s)}px monospace`;
      ctx.fillText(`${formatCompactVi(hud.targetHp ?? 0)} / ${formatCompactVi(hud.targetMaxHp ?? 1)}`, cx0 + 72 * s, cy + 48 * s);
      ctx.textAlign = 'right';
      ctx.fillText(`${Math.round(tRatio * 100)}%`, cx0 + cW - 72 * s, cy + 48 * s);
    }

    // 3. TOP-RIGHT: Live Audio Director Readout + Circular Radar Minimap
    const audioBoxW = Math.round(356 * s);
    drawPanel(w - pad - audioBoxW, pad, audioBoxW, 26 * s, 6 * s);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#d5c39c';
    ctx.font = `600 ${Math.round(10 * s)}px monospace`;
    ctx.fillText(
      `Âm Thanh: ${hud.audioStateLabel} · ${hud.musicMoodLabel} (${hud.audioBpm} BPM) · ${hud.activeAudioVoices} kênh`,
      w - pad - 10 * s,
      pad + 13 * s,
      audioBoxW - 20 * s,
    );

    const radarBoxW = Math.round(188 * s);
    const radarBoxH = Math.round(202 * s);
    const rx0 = w - pad - radarBoxW;
    const ry0 = pad + 34 * s;
    drawPanel(rx0, ry0, radarBoxW, radarBoxH, 9 * s);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f3d58a';
    ctx.font = `700 ${Math.round(10.5 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText(hud.mapName, rx0 + 10 * s, ry0 + 14 * s, 100 * s);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#cbb88f';
    ctx.font = `600 ${Math.round(9.5 * s)}px monospace`;
    ctx.fillText(`${Math.round(hud.playerPos.x)}, ${Math.round(hud.playerPos.z)}`, rx0 + radarBoxW - 10 * s, ry0 + 14 * s);

    const rRadius = 66 * s;
    const rCx = rx0 + radarBoxW * 0.5;
    const rCy = ry0 + 96 * s;
    ctx.fillStyle = 'rgba(7, 11, 18, 0.92)';
    ctx.strokeStyle = 'rgba(200, 165, 91, 0.65)';
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.arc(rCx, rCy, rRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1 * s;
    ctx.beginPath();
    ctx.arc(rCx, rCy, rRadius * 0.55, 0, Math.PI * 2);
    ctx.moveTo(rCx - rRadius, rCy);
    ctx.lineTo(rCx + rRadius, rCy);
    ctx.moveTo(rCx, rCy - rRadius);
    ctx.lineTo(rCx, rCy + rRadius);
    ctx.stroke();

    const mapSpan = 950;
    for (let i = 0; i < hud.radarDots.length; i++) {
      const d = hud.radarDots[i];
      const dx = ((d.x - hud.playerPos.x) / mapSpan) * rRadius;
      const dz = ((d.z - hud.playerPos.z) / mapSpan) * rRadius;
      if (dx * dx + dz * dz > (rRadius - 4 * s) ** 2) continue;
      ctx.fillStyle =
        d.kind === 'boss' ? '#f43f5e' : d.kind === 'monster' ? '#f59e0b' : d.kind === 'ally' ? '#38bdf8' : '#ef4444';
      ctx.beginPath();
      ctx.arc(rCx + dx, rCy + dz, d.kind === 'boss' ? 3.8 * s : 2.1 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(rCx, rCy, 3.6 * s, 0, Math.PI * 2);
    ctx.fill();

    // Radar legend
    ctx.textAlign = 'center';
    ctx.font = `600 ${Math.round(9.5 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('● Ta', rCx - 42 * s, ry0 + radarBoxH - 14 * s);
    ctx.fillStyle = '#ef4444';
    ctx.fillText('● Địch', rCx, ry0 + radarBoxH - 14 * s);
    ctx.fillStyle = '#f59e0b';
    ctx.fillText('● Quái', rCx + 42 * s, ry0 + radarBoxH - 14 * s);

    // 4. BOTTOM-LEFT: Movement Telemetry, 10 Tuyệt Chiêu Siêu Nhân, 4 Nhào Lộn, Weapon & Mount
    const mW = Math.round(356 * s);
    const mH = Math.round(298 * s);
    const mx0 = pad;
    const my0 = h - pad - mH;
    drawPanel(mx0, my0, mW, mH, 9 * s);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#b9aa8a';
    ctx.font = `600 ${Math.round(10 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText(`${hud.movementArchetypeName} · ${hud.weaponStyleLabel}`, mx0 + 12 * s, my0 + 16 * s, 210 * s);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = `800 ${Math.round(11.5 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText(
      `${hud.combatMoveName || hud.movementStateLabel}${hud.aerialComboCount > 0 ? ` · Không Kích x${hud.aerialComboCount}` : ''}`,
      mx0 + 12 * s,
      my0 + 32 * s,
      215 * s,
    );

    ctx.textAlign = 'right';
    ctx.fillStyle = '#f3d58a';
    ctx.font = `800 ${Math.round(15.5 * s)}px monospace`;
    ctx.fillText(`${hud.speedKmh} km/h`, mx0 + mW - 12 * s, my0 + 19 * s);
    ctx.fillStyle = '#cbb88f';
    ctx.font = `600 ${Math.round(10 * s)}px monospace`;
    ctx.fillText(`Cao ${hud.altitudeMeters}m`, mx0 + mW - 12 * s, my0 + 33 * s);

    let skillGridY = my0 + 50 * s;
    if (hud.lockedTargetName) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fcd34d';
      ctx.font = `700 ${Math.round(10 * s)}px Inter, system-ui, sans-serif`;
      ctx.fillText(`Đang truy đuổi: ${hud.lockedTargetName}`, mx0 + 12 * s, my0 + 47 * s, mW - 24 * s);
      skillGridY = my0 + 60 * s;
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#7dd3fc';
    ctx.font = `800 ${Math.round(10 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText('10 TUYỆT CHIÊU SIÊU NHÂN', mx0 + 12 * s, skillGridY);

    const gridTop = skillGridY + 11 * s;
    const cellW = (mW - 28 * s) * 0.5;
    const cellH = 21 * s;
    const gapX = 4 * s;
    const gapY = 4 * s;
    for (let i = 0; i < Math.min(10, hud.supermanSkills.length); i++) {
      const sk = hud.supermanSkills[i];
      const col = i % 2;
      const row = Math.floor(i / 2);
      const sx = mx0 + 12 * s + col * (cellW + gapX);
      const sy = gridTop + row * (cellH + gapY);
      ctx.fillStyle = sk.active ? '#0ea5e9' : sk.cd > 0 ? '#13100d' : '#1a1510';
      ctx.strokeStyle = sk.active ? '#7dd3fc' : sk.cd > 0 ? 'rgba(138, 114, 67, 0.35)' : 'rgba(138, 114, 67, 0.62)';
      ctx.lineWidth = 1 * s;
      ctx.beginPath();
      ctx.roundRect(sx, sy, cellW, cellH, 4 * s);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = sk.active ? '#082f49' : sk.cd > 0 ? '#8d7d60' : '#efe6cf';
      ctx.font = `700 ${Math.round(9.5 * s)}px Inter, system-ui, sans-serif`;
      ctx.fillText(`${sk.index}. ${sk.nameVi}`, sx + 5 * s, sy + cellH * 0.5 + 0.5 * s, cellW - 42 * s);
      ctx.textAlign = 'right';
      ctx.fillStyle = sk.active ? '#082f49' : '#fcd34d';
      ctx.font = `700 ${Math.round(8.5 * s)}px monospace`;
      ctx.fillText(sk.cd > 0 ? `${sk.cd.toFixed(1)}s` : `[${sk.hotkey}]`, sx + cellW - 5 * s, sy + cellH * 0.5 + 0.5 * s);
    }

    const rowBtnY = gridTop + 5 * (cellH + gapY) + 3 * s;
    drawPill(
      mx0 + 12 * s,
      rowBtnY,
      82 * s,
      17 * s,
      'Truy Đuổi [Y]',
      hud.pursuitActive ? '#f59e0b' : '#1a1510',
      hud.pursuitActive ? '#fcd34d' : 'rgba(138, 114, 67, 0.6)',
      hud.pursuitActive ? '#09090b' : '#efe6cf',
      9 * s,
    );
    drawPill(mx0 + 98 * s, rowBtnY, 54 * s, 17 * s, 'Móc [U]', '#1a1510', 'rgba(138, 114, 67, 0.6)', '#efe6cf', 9 * s);
    drawPill(mx0 + 156 * s, rowBtnY, 82 * s, 17 * s, 'Xoay Không [-]', '#1a1510', 'rgba(138, 114, 67, 0.6)', '#efe6cf', 9 * s);
    drawPill(mx0 + 242 * s, rowBtnY, 76 * s, 17 * s, 'Bay Xoắn [\\]', '#1a1510', 'rgba(138, 114, 67, 0.6)', '#efe6cf', 9 * s);

    const flipRowY = rowBtnY + 21 * s;
    const flipCds = hud.aerialFlipCooldowns || [0, 0, 0, 0];
    const flipSpecs = [
      { label: flipCds[0] > 0 ? `Lộn ${flipCds[0].toFixed(1)}s` : 'Lộn [V]', bg: '#082f49', br: 'rgba(56, 189, 248, 0.72)', fg: '#bae6fd' },
      { label: flipCds[1] > 0 ? `Xoáy ${flipCds[1].toFixed(1)}s` : 'Đá Xoáy [;]', bg: '#4c0519', br: 'rgba(244, 63, 94, 0.72)', fg: '#fecdd3' },
      { label: flipCds[2] > 0 ? `Lăn ${flipCds[2].toFixed(1)}s` : "Lăn [']", bg: '#3b0764', br: 'rgba(168, 85, 247, 0.72)', fg: '#e9d5ff' },
      { label: flipCds[3] > 0 ? `Tam ${flipCds[3].toFixed(1)}s` : 'Tam Liên [/]', bg: '#451a03', br: 'rgba(245, 158, 11, 0.75)', fg: '#fde68a' },
    ];
    const fpW = (mW - 36 * s) * 0.25;
    for (let fi = 0; fi < 4; fi++) {
      const fsp = flipSpecs[fi];
      const onCd = flipCds[fi] > 0;
      drawPill(
        mx0 + 12 * s + fi * (fpW + 4 * s),
        flipRowY,
        fpW,
        17 * s,
        fsp.label,
        onCd ? '#13100d' : fsp.bg,
        onCd ? 'rgba(138, 114, 67, 0.35)' : fsp.br,
        onCd ? '#8d7d60' : fsp.fg,
        8.2 * s,
      );
    }

    // Weapon / Tactic / Mount footer
    const footY = my0 + mH - 36 * s;
    ctx.strokeStyle = 'rgba(138, 114, 67, 0.35)';
    ctx.beginPath();
    ctx.moveTo(mx0 + 12 * s, footY - 4 * s);
    ctx.lineTo(mx0 + mW - 12 * s, footY - 4 * s);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#fcd34d';
    ctx.font = `700 ${Math.round(9.5 * s)}px Inter, system-ui, sans-serif`;
    ctx.fillText(`${hud.equippedWeaponCode} Lv.${hud.equippedWeaponLevel} · ${hud.equippedWeaponName}`, mx0 + 12 * s, footY + 7 * s, 235 * s);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(`Tháp ${hud.capturedTowersTeamA}/${hud.capturedTowersTeamB}`, mx0 + mW - 12 * s, footY + 7 * s);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbb88f';
    ctx.fillText(`Chiến thuật: ${hud.activeTacticName}`, mx0 + 12 * s, footY + 23 * s, 185 * s);
    if (hud.activeMountName) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#67e8f9';
      ctx.fillText(hud.activeMountName, mx0 + mW - 12 * s, footY + 23 * s, 125 * s);
    }

    // 5. BOTTOM-CENTER: Silkroad Action Underbar + Quick Skills + EXP Strip
    const uW = Math.round(900 * s);
    const uH = Math.round(92 * s);
    const ux0 = Math.round((w - uW) * 0.5 + 88 * s);
    const uxClamped = Math.min(w - pad - uW, Math.max(mx0 + mW + 14 * s, ux0));
    const uRealW = Math.min(uW, w - pad - uxClamped);
    const uy0 = h - pad - uH;
    drawPanel(uxClamped, uy0, uRealW, uH, 9 * s);

    // Group switcher tabs
    let gx = uxClamped + 10 * s;
    for (let i = 0; i < hud.skillGroupLabels.length; i++) {
      const grp = hud.skillGroupLabels[i];
      const active = grp.key === hud.activeSkillGroup;
      const gw = Math.min(115 * s, Math.max(54 * s, grp.label.length * 5.2 * s));
      if (gx + gw > uxClamped + uRealW - 260 * s) break;
      drawPill(
        gx,
        uy0 + 8 * s,
        gw,
        17 * s,
        grp.label,
        active ? '#c8a55b' : '#1c1610',
        active ? '#f3d58a' : 'rgba(138, 114, 67, 0.4)',
        active ? '#140f09' : '#cbb88f',
        8.8 * s,
      );
      gx += gw + 4 * s;
    }
    const qert: Array<{ txt: string; bg: string; fg: string; bd: string }> = [
      { txt: '[Q] Thiên Thạch', bg: '#271811', fg: '#fed7aa', bd: 'rgba(251, 146, 60, 0.5)' },
      { txt: '[E] Hư Không', bg: '#18172b', fg: '#e9d5ff', bd: 'rgba(192, 132, 252, 0.5)' },
      { txt: '[R] Thiên Hành', bg: '#112233', fg: '#bae6fd', bd: 'rgba(56, 189, 248, 0.5)' },
      { txt: '[T] Hủy Diệt', bg: '#331a12', fg: '#fde68a', bd: 'rgba(252, 211, 77, 0.6)' },
    ];
    let qx = uxClamped + uRealW - 10 * s;
    for (let i = qert.length - 1; i >= 0; i--) {
      const item = qert[i];
      const qw = 82 * s;
      qx -= qw;
      drawPill(qx, uy0 + 8 * s, qw, 17 * s, item.txt, item.bg, item.bd, item.fg, 8.8 * s);
      qx -= 4 * s;
    }

    // Main Combat Moves + 6 Quick Skills row
    const sRowY = uy0 + 34 * s;
    const baseMoves = [
      hud.dodgeCounterReady ? 'PHẢN ĐÒN! [LMB]' : 'Đánh [LMB]',
      'Né [Shift]',
      'Lao Chém',
      'Xoay 360°',
      'Ném Vũ Khí',
      'Đập Đất',
    ];
    let sx = uxClamped + 10 * s;
    for (let i = 0; i < baseMoves.length; i++) {
      const mw = i === 0 ? 78 * s : 62 * s;
      drawPill(
        sx,
        sRowY,
        mw,
        28 * s,
        baseMoves[i],
        i === 0 && hud.dodgeCounterReady ? '#f59e0b' : '#231d16',
        'rgba(138, 114, 67, 0.65)',
        i === 0 && hud.dodgeCounterReady ? '#09090b' : '#f3d58a',
        9.2 * s,
      );
      sx += mw + 4 * s;
    }
    const remainW = uxClamped + uRealW - 10 * s - sx;
    const quickCount = Math.min(6, hud.quickSkills.length);
    const qSkillW = quickCount > 0 ? Math.min(92 * s, (remainW - (quickCount - 1) * 4 * s) / quickCount) : 70 * s;
    for (let i = 0; i < quickCount; i++) {
      const sk = hud.quickSkills[i];
      const onCd = sk.cd > 0.05;
      drawPill(
        sx,
        sRowY,
        qSkillW,
        28 * s,
        onCd ? `${i + 1}. ${sk.cd.toFixed(1)}s` : `${i + 1}. ${sk.name}`,
        onCd ? '#13100d' : '#1b1610',
        onCd ? 'rgba(138, 114, 67, 0.35)' : 'rgba(200, 165, 91, 0.72)',
        onCd ? '#94a3b8' : '#efe6cf',
        9 * s,
      );
      sx += qSkillW + 4 * s;
    }

    // Bottom EXP bar
    const expPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));
    const expY = uy0 + uH - 16 * s;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f3d58a';
    ctx.font = `700 ${Math.round(10 * s)}px monospace`;
    ctx.fillText(`EXP ${Math.round(expPct)}%`, uxClamped + 12 * s, expY);
    const expBarX = uxClamped + 68 * s;
    const expBarW = uRealW - 156 * s;
    ctx.fillStyle = 'rgba(16, 12, 10, 0.95)';
    ctx.fillRect(expBarX, expY - 3.5 * s, expBarW, 7 * s);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(expBarX, expY - 3.5 * s, (expBarW * expPct) / 100, 7 * s);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#b9aa8a';
    ctx.fillText(`${formatCompactVi(hud.xp)}/${formatCompactVi(hud.xpToNext)}`, uxClamped + uRealW - 12 * s, expY);

    // 6. Cutscene Dialogue Overlay (if active)
    if (hud.cutscene) {
      const cutW = Math.round(580 * s);
      const cutH = Math.round((hud.cutscene.heroLine ? 88 : 54) * s);
      const cutX = Math.round((w - cutW) * 0.5);
      const cutY = uy0 - cutH - 14 * s;
      drawPanel(cutX, cutY, cutW, cutH, 10 * s, 'rgba(252, 211, 77, 0.85)');
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fcd34d';
      ctx.font = `800 ${Math.round(11 * s)}px Inter, system-ui, sans-serif`;
      ctx.fillText(`${hud.cutscene.title} · ${hud.cutscene.remainingSec}s`, w * 0.5, cutY + 17 * s);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = `600 ${Math.round(11 * s)}px Inter, system-ui, sans-serif`;
      ctx.fillText(hud.cutscene.subtitle, w * 0.5, cutY + 35 * s, cutW - 32 * s);
      if (hud.cutscene.heroLine) {
        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${Math.round(14.5 * s)}px Inter, system-ui, sans-serif`;
        ctx.fillText(`${hud.cutscene.heroName}: "${hud.cutscene.heroLine}"`, w * 0.5, cutY + 66 * s, cutW - 36 * s);
      }
    }

    ctx.restore();
  }

  private async renderSynchronizedOfflineAudioWindow(
    windowStartSec: number,
    windowDurSec: number,
    totalDurationSec: number,
    sampleRate: number,
    cues: OfflineAudioCue[],
    directorEvents: RecordedDirectorAudioEvent[],
    bankSamples: RecordedBankSample[],
    weatherMode: string,
    director: AudioDirector,
    audioMode: VideoAudioSourceMode,
    ttsSegments: DecodedTtsSegment[] = [],
    telemetry: OfflineTelemetryFrame[] = [],
  ): Promise<AudioBuffer | null> {
    const hasTts = ttsSegments.length > 0;
    if ((audioMode === 'silent' && !hasTts) || windowDurSec <= 0.05) return null;
    if (typeof OfflineAudioContext === 'undefined') return null;

    const totalSamples = Math.max(2048, Math.round(windowDurSec * sampleRate));
    const offlineCtx = new OfflineAudioContext(2, totalSamples, sampleRate);
    const settings = director.getSettings();
    const windowEndSec = windowStartSec + windowDurSec;

    // Clean two-stage mastering chain (glue compressor + brickwall limiter)
    const limiter = offlineCtx.createDynamicsCompressor();
    limiter.threshold.setValueAtTime(-2.5, 0);
    limiter.knee.setValueAtTime(0, 0);
    limiter.ratio.setValueAtTime(20, 0);
    limiter.attack.setValueAtTime(0.002, 0);
    limiter.release.setValueAtTime(0.11, 0);
    limiter.connect(offlineCtx.destination);

    const compressor = offlineCtx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-16, 0);
    compressor.knee.setValueAtTime(16, 0);
    compressor.ratio.setValueAtTime(3.2, 0);
    compressor.attack.setValueAtTime(0.008, 0);
    compressor.release.setValueAtTime(0.18, 0);
    compressor.connect(limiter);

    const master = offlineCtx.createGain();
    master.gain.value = Math.min(0.68, Math.max(0.32, settings.masterVolume * 0.68));
    master.connect(compressor);

    const musicBus = offlineCtx.createGain();
    musicBus.gain.setValueAtTime(0.84, 0);
    musicBus.connect(master);

    const sfxBus = offlineCtx.createGain();
    sfxBus.gain.setValueAtTime(0.92, 0);
    sfxBus.connect(master);

    const envBus = offlineCtx.createGain();
    envBus.gain.setValueAtTime(0.72, 0);
    envBus.connect(master);

    // Studio broadcast vocal chain on voiceBus
    const vHpf = offlineCtx.createBiquadFilter();
    vHpf.type = 'highpass';
    vHpf.frequency.setValueAtTime(85, 0);
    const vWarm = offlineCtx.createBiquadFilter();
    vWarm.type = 'lowshelf';
    vWarm.frequency.setValueAtTime(175, 0);
    vWarm.gain.setValueAtTime(1.6, 0);
    const vDeBox = offlineCtx.createBiquadFilter();
    vDeBox.type = 'peaking';
    vDeBox.frequency.setValueAtTime(420, 0);
    vDeBox.Q.setValueAtTime(1.2, 0);
    vDeBox.gain.setValueAtTime(-1.4, 0);
    const vPres = offlineCtx.createBiquadFilter();
    vPres.type = 'peaking';
    vPres.frequency.setValueAtTime(3200, 0);
    vPres.Q.setValueAtTime(1.0, 0);
    vPres.gain.setValueAtTime(1.9, 0);
    const vAir = offlineCtx.createBiquadFilter();
    vAir.type = 'highshelf';
    vAir.frequency.setValueAtTime(9200, 0);
    vAir.gain.setValueAtTime(1.2, 0);
    const voiceBus = offlineCtx.createGain();
    voiceBus.gain.setValueAtTime(Math.max(0.5, Math.min(1.05, this.ttsConfig.voiceGain)), 0);
    voiceBus.connect(vHpf).connect(vWarm).connect(vDeBox).connect(vPres).connect(vAir).connect(master);

    // Pre-generate deterministic pink-weighted broadband noise buffer for impacts, wind & weather
    const noiseLen = Math.floor(sampleRate * 0.55);
    const noiseBuf = offlineCtx.createBuffer(1, noiseLen, sampleRate);
    const noiseData = noiseBuf.getChannelData(0);
    let seed = 0x9e3779b9;
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < noiseLen; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const white = (seed / 0xffffffff) * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      noiseData[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.35) * 0.9));
    }

    const sampleTelemetryAt = (absSec: number): OfflineTelemetryFrame | null => {
      if (telemetry.length === 0) return null;
      const approxIdx = Math.max(
        0,
        Math.min(telemetry.length - 1, Math.round((absSec / Math.max(0.01, totalDurationSec)) * (telemetry.length - 1))),
      );
      return telemetry[approxIdx];
    };

    // Pre-allocate 5 shared spatial panner lanes (-0.75, -0.35, 0, +0.35, +0.75) instead of per-event panners
    const panValues = [-0.75, -0.35, 0, 0.35, 0.75];
    const panLanes: AudioNode[] = panValues.map((pv) => {
      if (pv !== 0 && typeof offlineCtx.createStereoPanner === 'function') {
        const p = offlineCtx.createStereoPanner();
        p.pan.setValueAtTime(pv, 0);
        p.connect(sfxBus);
        return p;
      }
      return sfxBus;
    });

    const makeSpatialTarget = (
      absSec: number,
      worldPos?: { x: number; y: number; z: number },
      bus: AudioNode = sfxBus,
    ): { node: AudioNode; gainScale: number } => {
      const tel = sampleTelemetryAt(absSec);
      if (!tel || !worldPos) return { node: bus, gainScale: 1.0 };
      const dx = worldPos.x - tel.camPos.x;
      const dy = worldPos.y - tel.camPos.y;
      const dz = worldPos.z - tel.camPos.z;
      const dist = Math.hypot(dx, dy, dz);
      const gainScale = Math.max(0.28, Math.min(1.0, 1 - Math.max(0, dist - 8) / 105));
      if (bus === sfxBus && dist > 0.25) {
        const horiz = Math.hypot(dx, dz) || 1;
        const panVal = Math.max(-0.92, Math.min(0.92, (dx / horiz) * tel.camRight.x + (dz / horiz) * tel.camRight.z));
        const bucketIdx = Math.max(0, Math.min(4, Math.round((panVal + 0.92) / 0.46)));
        return { node: panLanes[bucketIdx], gainScale };
      }
      return { node: bus, gainScale };
    };

    const bank = director.mixer.assetBank;
    const getSample = (cat: string, idx: number): AudioBuffer | null => {
      const list = bank.getByCategory(cat);
      if (!list || list.length === 0) return null;
      return bank.getCachedBuffer(list[idx % list.length].id);
    };

    const ELEMENT_AUDIO_PROFILE: Record<string, { baseHz: number; topHz: number; filterHz: number; wave: OscillatorType }> = {
      fire: { baseHz: 118, topHz: 520, filterHz: 1800, wave: 'sawtooth' },
      ice: { baseHz: 620, topHz: 2400, filterHz: 3400, wave: 'triangle' },
      lightning: { baseHz: 240, topHz: 2900, filterHz: 4200, wave: 'square' },
      void: { baseHz: 58, topHz: 190, filterHz: 720, wave: 'sawtooth' },
      cosmic: { baseHz: 185, topHz: 1620, filterHz: 2800, wave: 'triangle' },
      holy: { baseHz: 392, topHz: 1760, filterHz: 3600, wave: 'sine' },
      shadow: { baseHz: 74, topHz: 290, filterHz: 960, wave: 'sawtooth' },
      earth: { baseHz: 64, topHz: 155, filterHz: 580, wave: 'triangle' },
      wind: { baseHz: 310, topHz: 1380, filterHz: 2200, wave: 'sine' },
    };

    // 1. Telemetry-Driven Dynamic War Music + Wind / Aerial Rush + Weather Ambience
    if (audioMode === 'full_mix' || audioMode === 'sfx_music_only') {
      const musicLevel = offlineCtx.createGain();
      musicLevel.gain.value = Math.max(0.16, settings.musicVolume * 0.36);
      musicLevel.connect(musicBus);

      // 4ms chunk-edge micro fade prevents any click across 60s window seams
      const padGain = offlineCtx.createGain();
      padGain.gain.setValueAtTime(windowStartSec > 0 ? 0.0001 : 0.14, 0);
      if (windowStartSec > 0) padGain.gain.linearRampToValueAtTime(0.14, Math.min(0.004, windowDurSec * 0.1));
      if (windowEndSec < totalDurationSec - 0.01 && windowDurSec > 0.02) {
        padGain.gain.setValueAtTime(0.14, windowDurSec - 0.004);
        padGain.gain.linearRampToValueAtTime(0.0001, windowDurSec);
      }
      const padFilter = offlineCtx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.setValueAtTime(380, 0);
      padGain.connect(padFilter).connect(musicLevel);

      for (const f of [73.42, 110.0, 146.83]) {
        const osc = offlineCtx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, 0);
        osc.connect(padGain);
        osc.start(0);
        osc.stop(windowDurSec);
      }

      // Dynamic wind / flight / aerial-flip rush bed driven by telemetry
      const windSrc = offlineCtx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;
      const windBp = offlineCtx.createBiquadFilter();
      windBp.type = 'bandpass';
      windBp.frequency.setValueAtTime(320, 0);
      windBp.Q.setValueAtTime(0.85, 0);
      const windGain = offlineCtx.createGain();
      windGain.gain.setValueAtTime(0.024, 0);
      windSrc.connect(windBp).connect(windGain).connect(envBus);
      windSrc.start(0);
      windSrc.stop(windowDurSec);

      // Weather bed (rain / storm / blizzard) matching active map atmosphere
      if (weatherMode === 'rain' || weatherMode === 'storm' || weatherMode === 'blizzard' || weatherMode === 'snow') {
        const wSrc = offlineCtx.createBufferSource();
        wSrc.buffer = noiseBuf;
        wSrc.loop = true;
        const wFilter = offlineCtx.createBiquadFilter();
        wFilter.type = weatherMode === 'rain' || weatherMode === 'storm' ? 'highpass' : 'bandpass';
        wFilter.frequency.setValueAtTime(weatherMode === 'rain' || weatherMode === 'storm' ? 1400 : 620, 0);
        const wGain = offlineCtx.createGain();
        const wAmp = Math.max(0.02, settings.environmentVolume * (weatherMode === 'storm' ? 0.14 : 0.08));
        wGain.gain.setValueAtTime(wAmp, 0);
        wSrc.connect(wFilter).connect(wGain).connect(envBus);
        wSrc.start(0);
        wSrc.stop(windowDurSec);
      }

      const telStart = lowerBoundTime(telemetry, windowStartSec);
      const telEnd = lowerBoundTime(telemetry, windowEndSec);
      const telSpan = Math.max(0, telEnd - telStart);
      if (telSpan > 1) {
        const step = Math.max(1, Math.floor(telSpan / Math.min(180, telSpan)));
        for (let i = telStart; i < telEnd; i += step) {
          const tf = telemetry[i];
          const t = Math.max(0, Math.min(windowDurSec - 0.01, tf.timeSec - windowStartSec));
          const speedNorm = Math.min(1, tf.speedHoriz / 38);
          const airBoost = tf.isFlipping ? 0.16 : tf.isFlying ? 0.1 : tf.isAirborne ? 0.06 : 0;
          const intensity = Math.min(1, tf.nearbyEnemies / 12 + (tf.bossActive ? 0.45 : 0));
          padFilter.frequency.linearRampToValueAtTime(320 + intensity * 520, t);
          windBp.frequency.linearRampToValueAtTime(280 + speedNorm * 950 + (tf.isFlipping ? 480 : 0), t);
          windGain.gain.linearRampToValueAtTime(0.018 + speedNorm * 0.095 + airBoost, t);
        }
      }

      // 120 BPM War Kick + Offbeat Bass + War Snare phase-locked globally across 60s windows
      const beatSec = 0.5;
      const bassNotes = [36.71, 36.71, 43.65, 41.2];
      let beatIdx = Math.max(0, Math.ceil(windowStartSec / beatSec - 1e-6));
      for (let tAbs = beatIdx * beatSec; tAbs < windowEndSec - 0.04; tAbs += beatSec) {
        const t = tAbs - windowStartSec;
        if (t < 0) {
          beatIdx++;
          continue;
        }
        const tel = sampleTelemetryAt(tAbs);
        const bossBoost = tel?.bossActive ? 1.15 : 0.92;
        const kickBuf = getSample('KICK', beatIdx);
        if (kickBuf) {
          const ks = offlineCtx.createBufferSource();
          ks.buffer = kickBuf;
          const kg = offlineCtx.createGain();
          kg.gain.setValueAtTime(0.42 * bossBoost, t);
          ks.connect(kg).connect(musicLevel);
          ks.start(t);
          if (kickBuf.duration > 0.45) ks.stop(Math.min(windowDurSec, t + 0.45));
        } else {
          const kOsc = offlineCtx.createOscillator();
          const kGain = offlineCtx.createGain();
          kOsc.type = 'sine';
          kOsc.frequency.setValueAtTime(132, t);
          kOsc.frequency.exponentialRampToValueAtTime(38, t + 0.14);
          kGain.gain.setValueAtTime(0.0001, t);
          kGain.gain.linearRampToValueAtTime(0.72 * bossBoost, t + 0.005);
          kGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
          kOsc.connect(kGain).connect(musicLevel);
          kOsc.start(t);
          kOsc.stop(Math.min(windowDurSec, t + 0.28));
        }

        const bt = t + beatSec * 0.5;
        if (bt < windowDurSec - 0.04) {
          const bOsc = offlineCtx.createOscillator();
          const bFilter = offlineCtx.createBiquadFilter();
          const bGain = offlineCtx.createGain();
          bOsc.type = 'sawtooth';
          bOsc.frequency.setValueAtTime(bassNotes[Math.floor(beatIdx / 2) % bassNotes.length], bt);
          bFilter.type = 'lowpass';
          bFilter.frequency.setValueAtTime(tel?.bossActive ? 540 : 420, bt);
          bFilter.frequency.exponentialRampToValueAtTime(105, bt + 0.2);
          bGain.gain.setValueAtTime(0.0001, bt);
          bGain.gain.linearRampToValueAtTime(0.38 * bossBoost, bt + 0.012);
          bGain.gain.exponentialRampToValueAtTime(0.0001, bt + 0.23);
          bOsc.connect(bFilter).connect(bGain).connect(musicLevel);
          bOsc.start(bt);
          bOsc.stop(Math.min(windowDurSec, bt + 0.24));
        }

        if (beatIdx % 2 === 1) {
          // Crisp layered cinematic snare (chest thump + highpass snare wires, avoiding dry woodblock clack)
          const snChest = offlineCtx.createOscillator();
          const snChestG = offlineCtx.createGain();
          snChest.type = 'sine';
          snChest.frequency.setValueAtTime(168, t);
          snChest.frequency.exponentialRampToValueAtTime(74, t + 0.085);
          snChestG.gain.setValueAtTime(0.16 * bossBoost, t);
          snChestG.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);
          snChest.connect(snChestG).connect(musicLevel);
          snChest.start(t);
          snChest.stop(Math.min(windowDurSec, t + 0.1));

          const sSrc = offlineCtx.createBufferSource();
          sSrc.buffer = noiseBuf;
          const sHp = offlineCtx.createBiquadFilter();
          sHp.type = 'highpass';
          sHp.frequency.setValueAtTime(2200, t);
          const sGain = offlineCtx.createGain();
          sGain.gain.setValueAtTime(0.13 * bossBoost, t);
          sGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
          sSrc.connect(sHp).connect(sGain).connect(musicLevel);
          sSrc.start(t);
          sSrc.stop(Math.min(windowDurSec, t + 0.13));
        }
        beatIdx++;
      }
    }

    // 2. Exact Real Game Audio Layers (RecordedBankSample[] + RecordedDirectorAudioEvent[] + fallback cues)
    if (audioMode !== 'silent') {
      const sfxLevel =
        audioMode === 'voice_commentator_only'
          ? 0.36
          : Math.max(0.4, settings.sfxVolume * settings.combatVolume);

      // 2A. Exact real decoded /AUDIO/ samples triggered by the game during stepping inside this window
      const bankStartIdx = lowerBoundTime(bankSamples, windowStartSec);
      const bankEndIdx = lowerBoundTime(bankSamples, windowEndSec - 0.015);
      const maxWindowBank = Math.max(650, Math.round(windowDurSec * 24));
      const lastBankByAsset = new Map<string, number>();
      let scheduledBank = 0;
      for (let i = bankStartIdx; i < bankEndIdx && scheduledBank < maxWindowBank; i++) {
        const s = bankSamples[i];
        const t0 = s.timeSec - windowStartSec;
        if (t0 < 0 || t0 >= windowDurSec - 0.015) continue;
        const prevT = lastBankByAsset.get(s.assetId) ?? -1;
        if (t0 - prevT < 0.028) continue;
        const buf = bank.getCachedBuffer(s.assetId);
        if (!buf) continue;
        lastBankByAsset.set(s.assetId, t0);
        scheduledBank++;
        const src = offlineCtx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.setValueAtTime(Math.max(0.4, Math.min(2.2, s.rate || 1.0)), t0);
        const g = offlineCtx.createGain();
        g.gain.setValueAtTime(Math.max(0.01, Math.min(0.85, s.gain * sfxLevel)), t0);
        if (s.filterCutoffHz) {
          const fl = offlineCtx.createBiquadFilter();
          fl.type = s.filterType ?? 'lowpass';
          fl.frequency.setValueAtTime(Math.max(60, Math.min(18000, s.filterCutoffHz)), t0);
          src.connect(fl).connect(g).connect(sfxBus);
        } else {
          src.connect(g).connect(sfxBus);
        }
        src.start(t0);
        if (buf.duration > 1.8) {
          src.stop(Math.min(windowDurSec, t0 + 1.8));
        }
      }

      // O(1) time-bucket set so generic cues never double-stack identical hits
      const coveredHitBuckets = new Set<number>();
      const lastDomainTime = new Map<string, number>();

      // 2B. All 6 AudioDirector Domains (weapon, movement, boss, legion, ui, skill)
      const dirStartIdx = lowerBoundTime(directorEvents, windowStartSec);
      const dirEndIdx = lowerBoundTime(directorEvents, windowEndSec - 0.015);
      const maxWindowDir = Math.max(1200, Math.round(windowDurSec * 42));
      let scheduledDir = 0;
      for (let i = dirStartIdx; i < dirEndIdx && scheduledDir < maxWindowDir; i++) {
        const ev = directorEvents[i];
        const t0 = ev.timeSec - windowStartSec;
        if (t0 < 0 || t0 >= windowDurSec - 0.015) continue;
        const minGap = ev.domain === 'boss' || ev.domain === 'ui' || ev.domain === 'skill' ? 0.015 : 0.026;
        const dedupeKey = `${ev.domain}:${ev.skillId || ev.slot || ev.action}`;
        const lastT = lastDomainTime.get(dedupeKey) ?? -1;
        if (t0 - lastT < minGap) continue;
        lastDomainTime.set(dedupeKey, t0);
        scheduledDir++;
        const { node: out, gainScale } = makeSpatialTarget(ev.timeSec, ev.worldPos, sfxBus);
        const amp = Math.min(0.82, sfxLevel * ev.intensity * gainScale);

        if (ev.domain === 'weapon') {
          coveredHitBuckets.add(Math.round(t0 * 25));
          const isCrit = ev.action === 'critical_hit' || ev.action === 'ultimate_attack';
          const isClash =
            ev.action === 'weapon_clash' ||
            ev.action === 'perfect_parry' ||
            ev.action === 'parry_clang' ||
            ev.action === 'metal_clash' ||
            ev.action === 'shield_block' ||
            ev.action === 'weapon_break';
          const isSwing =
            ev.action === 'light_attack' ||
            ev.action === 'heavy_attack' ||
            ev.action === 'combo_attack' ||
            ev.action === 'bow_release' ||
            ev.action === 'ground_slash';
          const cat = isSwing ? 'WEAPONS' : isCrit ? 'IMPACTS' : 'COMBAT';
          const realBuf = getSample(cat, i);
          if (realBuf) {
            const rs = offlineCtx.createBufferSource();
            rs.buffer = realBuf;
            rs.playbackRate.value = isCrit ? 0.92 : 0.96 + (i % 5) * 0.03;
            const rg = offlineCtx.createGain();
            rg.gain.setValueAtTime(amp * (isCrit ? 0.56 : 0.4), t0);
            rs.connect(rg).connect(out);
            rs.start(t0);
            if (realBuf.duration > 1.0) rs.stop(Math.min(windowDurSec, t0 + 1.0));
          }

          if (isClash) {
            // Pure steel resonance + sub thump (no dry triangle stick knock)
            const sub = offlineCtx.createOscillator();
            const sg = offlineCtx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(108, t0);
            sub.frequency.exponentialRampToValueAtTime(28, t0 + 0.14);
            sg.gain.setValueAtTime(amp * 0.46, t0);
            sg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
            sub.connect(sg).connect(out);
            sub.start(t0);
            sub.stop(Math.min(windowDurSec, t0 + 0.16));

            const isParry = ev.action === 'perfect_parry' || ev.action === 'parry_clang';
            const partials = isParry ? [1840, 2910] : [1360, 2140];
            for (let pi = 0; pi < partials.length; pi++) {
              const pOsc = offlineCtx.createOscillator();
              const pg = offlineCtx.createGain();
              pOsc.type = 'sine';
              pOsc.frequency.setValueAtTime(partials[pi] * (0.97 + (i % 3) * 0.02), t0);
              pOsc.frequency.exponentialRampToValueAtTime(partials[pi] * 0.91, t0 + (isParry ? 0.3 : 0.2));
              pg.gain.setValueAtTime(amp * (0.16 / (pi + 1)), t0);
              pg.gain.exponentialRampToValueAtTime(0.0001, t0 + (isParry ? 0.32 : 0.21));
              pOsc.connect(pg).connect(out);
              pOsc.start(t0);
              pOsc.stop(Math.min(windowDurSec, t0 + 0.34));
            }

            const nSrc = offlineCtx.createBufferSource();
            nSrc.buffer = noiseBuf;
            const bp = offlineCtx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(2750, t0);
            bp.Q.setValueAtTime(1.8, t0);
            const ng = offlineCtx.createGain();
            ng.gain.setValueAtTime(amp * 0.22, t0);
            ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
            nSrc.connect(bp).connect(ng).connect(out);
            nSrc.start(t0);
            nSrc.stop(Math.min(windowDurSec, t0 + 0.1));
          } else if (isSwing) {
            const isHeavy = ev.action === 'heavy_attack' || ev.action === 'ground_slash';
            const nSrc = offlineCtx.createBufferSource();
            nSrc.buffer = noiseBuf;
            const bp = offlineCtx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(isHeavy ? 620 : 1240, t0);
            bp.frequency.exponentialRampToValueAtTime(isHeavy ? 260 : 480, t0 + (isHeavy ? 0.18 : 0.12));
            bp.Q.setValueAtTime(1.3, t0);
            const ng = offlineCtx.createGain();
            ng.gain.setValueAtTime(amp * 0.44, t0);
            ng.gain.exponentialRampToValueAtTime(0.0001, t0 + (isHeavy ? 0.19 : 0.13));
            nSrc.connect(bp).connect(ng).connect(out);
            nSrc.start(t0);
            nSrc.stop(Math.min(windowDurSec, t0 + 0.2));

            const chest = offlineCtx.createOscillator();
            const cg = offlineCtx.createGain();
            chest.type = 'sine';
            chest.frequency.setValueAtTime(isHeavy ? 140 : 185, t0);
            chest.frequency.exponentialRampToValueAtTime(52, t0 + 0.1);
            cg.gain.setValueAtTime(amp * 0.24, t0);
            cg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);
            chest.connect(cg).connect(out);
            chest.start(t0);
            chest.stop(Math.min(windowDurSec, t0 + 0.12));
          } else {
            const isMidAir = ev.action === 'aerial_collision' || ev.action === 'aerial_impact';
            const osc = offlineCtx.createOscillator();
            const og = offlineCtx.createGain();
            osc.type = isCrit || isMidAir ? 'sawtooth' : 'sine';
            osc.frequency.setValueAtTime(isCrit ? 195 : isMidAir ? 172 : 148, t0);
            osc.frequency.exponentialRampToValueAtTime(34, t0 + (isCrit ? 0.2 : 0.12));
            og.gain.setValueAtTime(amp * (isCrit ? 0.64 : 0.46), t0);
            og.gain.exponentialRampToValueAtTime(0.0001, t0 + (isCrit ? 0.21 : 0.13));
            const lp = offlineCtx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(isCrit ? 1050 : 680, t0);
            osc.connect(lp).connect(og).connect(out);
            osc.start(t0);
            osc.stop(Math.min(windowDurSec, t0 + 0.22));

            const tSrc = offlineCtx.createBufferSource();
            tSrc.buffer = noiseBuf;
            const tBp = offlineCtx.createBiquadFilter();
            tBp.type = 'bandpass';
            tBp.frequency.setValueAtTime(isCrit ? 1850 : 1120, t0);
            tBp.Q.setValueAtTime(1.4, t0);
            const tg = offlineCtx.createGain();
            tg.gain.setValueAtTime(amp * (isCrit ? 0.34 : 0.2), t0);
            tg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
            tSrc.connect(tBp).connect(tg).connect(out);
            tSrc.start(t0);
            tSrc.stop(Math.min(windowDurSec, t0 + 0.1));
          }
          continue;
        }

        if (ev.domain === 'movement') {
          const act = ev.action || 'dash';
          const isHeavyLand = act === 'heavy_landing' || act === 'meteor_landing';
          const realBuf = getSample(isHeavyLand ? 'IMPACTS' : 'FOOTSTEPS', i);
          if (realBuf) {
            const rs = offlineCtx.createBufferSource();
            rs.buffer = realBuf;
            rs.playbackRate.value = isHeavyLand ? 0.72 : 1.02;
            const rg = offlineCtx.createGain();
            rg.gain.setValueAtTime(amp * (isHeavyLand ? 0.56 : 0.34), t0);
            rs.connect(rg).connect(out);
            rs.start(t0);
            if (realBuf.duration > 0.9) rs.stop(Math.min(windowDurSec, t0 + 0.9));
          }

          if (act === 'frontflip' || act === 'backflip_kick' || act === 'barrel_roll_slash' || act === 'triple_sky_flip') {
            const isBack = act === 'backflip_kick';
            const isRoll = act === 'barrel_roll_slash';
            const isTriple = act === 'triple_sky_flip';
            const sweeps = isTriple ? 3 : 1;
            for (let sw = 0; sw < sweeps; sw++) {
              const st = t0 + sw * 0.14;
              if (st >= windowDurSec - 0.02) break;
              const nSrc = offlineCtx.createBufferSource();
              nSrc.buffer = noiseBuf;
              const bp = offlineCtx.createBiquadFilter();
              bp.type = 'bandpass';
              bp.frequency.setValueAtTime(isBack ? 780 : isRoll ? 560 : 520 + sw * 160, st);
              bp.frequency.exponentialRampToValueAtTime(isRoll ? 3100 : isBack ? 2400 : 2850, st + 0.16);
              bp.Q.setValueAtTime(1.4, st);
              const ng = offlineCtx.createGain();
              ng.gain.setValueAtTime(amp * 0.56, st);
              ng.gain.exponentialRampToValueAtTime(0.0001, st + 0.22);
              nSrc.connect(bp).connect(ng).connect(out);
              nSrc.start(st);
              nSrc.stop(Math.min(windowDurSec, st + 0.24));
            }
            const fOsc = offlineCtx.createOscillator();
            const fg = offlineCtx.createGain();
            fOsc.type = isRoll ? 'sawtooth' : 'sine';
            fOsc.frequency.setValueAtTime(isBack ? 420 : isRoll ? 260 : isTriple ? 360 : 320, t0);
            fOsc.frequency.exponentialRampToValueAtTime(isTriple ? 1280 : isRoll ? 920 : 980, t0 + (isTriple ? 0.34 : 0.18));
            fOsc.frequency.exponentialRampToValueAtTime(isBack ? 110 : 180, t0 + (isTriple ? 0.56 : 0.34));
            const flp = offlineCtx.createBiquadFilter();
            flp.type = 'lowpass';
            flp.frequency.setValueAtTime(isRoll ? 1900 : 1400, t0);
            fg.gain.setValueAtTime(amp * (isTriple ? 0.44 : 0.34), t0);
            fg.gain.exponentialRampToValueAtTime(0.0001, t0 + (isTriple ? 0.58 : 0.36));
            fOsc.connect(flp).connect(fg).connect(out);
            fOsc.start(t0);
            fOsc.stop(Math.min(windowDurSec, t0 + 0.6));
          } else if (act === 'teleport' || act === 'shadow_step') {
            const cOsc = offlineCtx.createOscillator();
            const cg = offlineCtx.createGain();
            cOsc.type = 'sine';
            cOsc.frequency.setValueAtTime(act === 'shadow_step' ? 540 : 880, t0);
            cOsc.frequency.exponentialRampToValueAtTime(act === 'shadow_step' ? 210 : 2420, t0 + 0.18);
            cg.gain.setValueAtTime(amp * 0.38, t0);
            cg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
            cOsc.connect(cg).connect(out);
            cOsc.start(t0);
            cOsc.stop(Math.min(windowDurSec, t0 + 0.24));

            const sub = offlineCtx.createOscillator();
            const sg = offlineCtx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(125, t0);
            sub.frequency.exponentialRampToValueAtTime(32, t0 + 0.16);
            sg.gain.setValueAtTime(amp * 0.48, t0);
            sg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
            sub.connect(sg).connect(out);
            sub.start(t0);
            sub.stop(Math.min(windowDurSec, t0 + 0.2));
          } else if (act === 'god_movement') {
            const chord = [220, 330, 554.37];
            for (let ci = 0; ci < chord.length; ci++) {
              const gOsc = offlineCtx.createOscillator();
              const gg = offlineCtx.createGain();
              gOsc.type = ci === 0 ? 'sawtooth' : 'sine';
              gOsc.frequency.setValueAtTime(chord[ci], t0);
              gOsc.frequency.exponentialRampToValueAtTime(chord[ci] * 1.12, t0 + 0.45);
              const glp = offlineCtx.createBiquadFilter();
              glp.type = 'lowpass';
              glp.frequency.setValueAtTime(1800, t0);
              gg.gain.setValueAtTime(amp * (0.24 / (ci + 1)), t0);
              gg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.52);
              gOsc.connect(glp).connect(gg).connect(out);
              gOsc.start(t0);
              gOsc.stop(Math.min(windowDurSec, t0 + 0.54));
            }
          } else if (act === 'grappling_hook' || act === 'pursuit_lock') {
            const zOsc = offlineCtx.createOscillator();
            const zg = offlineCtx.createGain();
            zOsc.type = 'sine';
            zOsc.frequency.setValueAtTime(920, t0);
            zOsc.frequency.exponentialRampToValueAtTime(2180, t0 + 0.15);
            zg.gain.setValueAtTime(amp * 0.28, t0);
            zg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
            zOsc.connect(zg).connect(out);
            zOsc.start(t0);
            zOsc.stop(Math.min(windowDurSec, t0 + 0.2));
          } else if (act === 'water_running') {
            const nSrc = offlineCtx.createBufferSource();
            nSrc.buffer = noiseBuf;
            const bp = offlineCtx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(1450, t0);
            bp.frequency.exponentialRampToValueAtTime(3400, t0 + 0.12);
            bp.Q.setValueAtTime(1.5, t0);
            const ng = offlineCtx.createGain();
            ng.gain.setValueAtTime(amp * 0.32, t0);
            ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);
            nSrc.connect(bp).connect(ng).connect(out);
            nSrc.start(t0);
            nSrc.stop(Math.min(windowDurSec, t0 + 0.15));
          } else if (isHeavyLand || act === 'meteor_descent') {
            const lOsc = offlineCtx.createOscillator();
            const lg = offlineCtx.createGain();
            lOsc.type = 'sine';
            lOsc.frequency.setValueAtTime(act === 'meteor_landing' ? 115 : 96, t0);
            lOsc.frequency.exponentialRampToValueAtTime(24, t0 + 0.36);
            lg.gain.setValueAtTime(amp * 0.68, t0);
            lg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.38);
            lOsc.connect(lg).connect(out);
            lOsc.start(t0);
            lOsc.stop(Math.min(windowDurSec, t0 + 0.4));
          } else if (act !== 'walk' && act !== 'landing') {
            // Sprint, extreme_sprint, dash, high_speed_dash, free_flight, spiral_flight, aerial_spin, super_jump, double_jump, triple_jump, parkour_vault, slide, wall_run, hovering, aerial_chase, world_travel
            const isUp = act === 'super_jump' || act === 'double_jump' || act === 'triple_jump' || act === 'parkour_vault' || act === 'free_flight';
            const isSpin = act === 'spiral_flight' || act === 'aerial_spin';
            const nSrc = offlineCtx.createBufferSource();
            nSrc.buffer = noiseBuf;
            const bp = offlineCtx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(isSpin ? 460 : isUp ? 380 : 580, t0);
            bp.frequency.exponentialRampToValueAtTime(isSpin ? 2100 : isUp ? 1950 : 2800, t0 + 0.22);
            bp.Q.setValueAtTime(1.1, t0);
            const ng = offlineCtx.createGain();
            ng.gain.setValueAtTime(amp * 0.48, t0);
            ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.26);
            nSrc.connect(bp).connect(ng).connect(out);
            nSrc.start(t0);
            nSrc.stop(Math.min(windowDurSec, t0 + 0.28));

            const mOsc = offlineCtx.createOscillator();
            const mg = offlineCtx.createGain();
            mOsc.type = 'sine';
            mOsc.frequency.setValueAtTime(isUp ? 190 : 140, t0);
            mOsc.frequency.exponentialRampToValueAtTime(isUp ? 520 : 48, t0 + 0.16);
            mg.gain.setValueAtTime(amp * 0.3, t0);
            mg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
            mOsc.connect(mg).connect(out);
            mOsc.start(t0);
            mOsc.stop(Math.min(windowDurSec, t0 + 0.2));
          }
          continue;
        }

        if (ev.domain === 'boss') {
          coveredHitBuckets.add(Math.round(t0 * 25));
          const bossBuf = getSample(ev.action === 'defeat' ? 'EXPLOSIONS' : 'BOSSES', i) || getSample('MONSTERS', i);
          if (bossBuf) {
            const rs = offlineCtx.createBufferSource();
            rs.buffer = bossBuf;
            rs.playbackRate.value = ev.isBoss ? 0.84 : 1.0;
            const rg = offlineCtx.createGain();
            rg.gain.setValueAtTime(amp * 0.78, t0);
            rs.connect(rg).connect(out);
            rs.start(t0);
            if (bossBuf.duration > 1.8) rs.stop(Math.min(windowDurSec, t0 + 1.8));
          }
          const bOsc = offlineCtx.createOscillator();
          const bg = offlineCtx.createGain();
          bOsc.type = 'sawtooth';
          bOsc.frequency.setValueAtTime(ev.action === 'roar' || ev.action === 'enrage' ? 115 : 88, t0);
          bOsc.frequency.exponentialRampToValueAtTime(28, t0 + 0.48);
          const lp = offlineCtx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(420, t0);
          bg.gain.setValueAtTime(amp * 0.72, t0);
          bg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.52);
          bOsc.connect(lp).connect(bg).connect(out);
          bOsc.start(t0);
          bOsc.stop(Math.min(windowDurSec, t0 + 0.54));
          continue;
        }

        if (ev.domain === 'skill') {
          coveredHitBuckets.add(Math.round(t0 * 25));
          const prof = ELEMENT_AUDIO_PROFILE[ev.element || 'cosmic'] || ELEMENT_AUDIO_PROFILE.cosmic;
          const fp = computeSkillAudioFingerprint({
            skillId: ev.skillId,
            slot: ev.slot,
            element: (ev.element || 'cosmic') as SkillAudioContextHint['element'],
            pattern: ev.pattern as SkillAudioContextHint['pattern'],
            category9: ev.category9,
            pitchScale: ev.pitchScale,
            bassGain: ev.bassGain,
            isUltimate: ev.isUltimate,
            skillName: ev.skillName,
          });
          const isBoom = ev.action === 'explosion' || ev.action === 'impact' || ev.action === 'shockwave';
          const isCharge = ev.action === 'charging' || ev.action === 'cast';
          const realBuf = getSample(isBoom ? 'EXPLOSIONS' : 'COMBAT', i);
          if (realBuf) {
            const rs = offlineCtx.createBufferSource();
            rs.buffer = realBuf;
            rs.playbackRate.value = Math.max(0.6, Math.min(1.6, fp.pitchFactor * (ev.isUltimate ? 0.88 : 1.0)));
            const rg = offlineCtx.createGain();
            rg.gain.setValueAtTime(amp * (isBoom ? 0.65 : 0.44), t0);
            rs.connect(rg).connect(out);
            rs.start(t0);
            if (realBuf.duration > 1.4) rs.stop(Math.min(windowDurSec, t0 + 1.4));
          }

          const dur = isBoom ? 0.36 : isCharge ? 0.24 : 0.26;
          const rootStart = Math.max(55, (isCharge ? prof.baseHz : prof.topHz * 0.52) * fp.pitchFactor);
          const rootEnd = Math.max(38, (isCharge ? prof.topHz * 0.92 : prof.baseHz) * fp.pitchFactor);

          // Voice 1: Fingerprinted primary timbre
          const sOsc = offlineCtx.createOscillator();
          const sLp = offlineCtx.createBiquadFilter();
          const sg = offlineCtx.createGain();
          sOsc.type = fp.timbreA;
          sOsc.frequency.setValueAtTime(rootStart, t0);
          sOsc.frequency.exponentialRampToValueAtTime(rootEnd, t0 + dur);
          sLp.type = 'lowpass';
          sLp.frequency.setValueAtTime(Math.min(6000, prof.filterHz * fp.pitchFactor), t0);
          sg.gain.setValueAtTime(amp * (isBoom ? 0.46 : 0.3), t0);
          sg.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.02);
          sOsc.connect(sLp).connect(sg).connect(out);
          sOsc.start(t0);
          sOsc.stop(Math.min(windowDurSec, t0 + dur + 0.04));

          // Voice 2: Unique harmonic interval voice per skill
          const hOsc = offlineCtx.createOscillator();
          const hg = offlineCtx.createGain();
          hOsc.type = fp.timbreB;
          hOsc.frequency.setValueAtTime(Math.min(5200, rootStart * fp.intervalRatio), t0);
          hOsc.frequency.exponentialRampToValueAtTime(
            Math.max(45, rootEnd * (ev.isUltimate ? fp.chordThirdRatio : fp.intervalRatio)),
            t0 + dur,
          );
          hg.gain.setValueAtTime(amp * (isBoom ? 0.24 : 0.18), t0);
          hg.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
          hOsc.connect(hg).connect(out);
          hOsc.start(t0);
          hOsc.stop(Math.min(windowDurSec, t0 + dur + 0.03));

          // Voice 3: Sculpted elemental noise sweep + sub punch on impact
          const nSrc = offlineCtx.createBufferSource();
          nSrc.buffer = noiseBuf;
          const nBp = offlineCtx.createBiquadFilter();
          nBp.type = 'bandpass';
          nBp.frequency.setValueAtTime(fp.noiseBandHz, t0);
          nBp.frequency.exponentialRampToValueAtTime(fp.noiseEndHz, t0 + dur);
          nBp.Q.setValueAtTime(1.4, t0);
          const ng = offlineCtx.createGain();
          ng.gain.setValueAtTime(amp * (isBoom ? 0.34 : 0.22), t0);
          ng.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
          nSrc.connect(nBp).connect(ng).connect(out);
          nSrc.start(t0);
          nSrc.stop(Math.min(windowDurSec, t0 + dur + 0.03));

          if (isBoom) {
            const sub = offlineCtx.createOscillator();
            const subG = offlineCtx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(Math.max(55, fp.subDropHz * 2.2), t0);
            sub.frequency.exponentialRampToValueAtTime(Math.max(24, fp.subDropHz * 0.6), t0 + 0.28);
            subG.gain.setValueAtTime(amp * Math.min(0.75, 0.45 * (ev.bassGain ?? 1)), t0);
            subG.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.3);
            sub.connect(subG).connect(out);
            sub.start(t0);
            sub.stop(Math.min(windowDurSec, t0 + 0.32));
          }
          continue;
        }

        if (ev.domain === 'legion') {
          const lBuf = getSample('COMBAT', i);
          if (lBuf) {
            const rs = offlineCtx.createBufferSource();
            rs.buffer = lBuf;
            const rg = offlineCtx.createGain();
            rg.gain.setValueAtTime(amp * 0.28, t0);
            rs.connect(rg).connect(out);
            rs.start(t0);
            if (lBuf.duration > 0.7) rs.stop(Math.min(windowDurSec, t0 + 0.7));
          }
          // Warm distant battlefield thud + gentle blade air sweep (zero wooden clacks)
          const thud = offlineCtx.createOscillator();
          const tg = offlineCtx.createGain();
          thud.type = 'sine';
          thud.frequency.setValueAtTime(84, t0);
          thud.frequency.exponentialRampToValueAtTime(32, t0 + 0.14);
          tg.gain.setValueAtTime(amp * 0.22, t0);
          tg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
          thud.connect(tg).connect(out);
          thud.start(t0);
          thud.stop(Math.min(windowDurSec, t0 + 0.18));

          const lSrc = offlineCtx.createBufferSource();
          lSrc.buffer = noiseBuf;
          const lBp = offlineCtx.createBiquadFilter();
          lBp.type = 'bandpass';
          lBp.frequency.setValueAtTime(860, t0);
          lBp.frequency.exponentialRampToValueAtTime(340, t0 + 0.12);
          const lg = offlineCtx.createGain();
          lg.gain.setValueAtTime(amp * 0.14, t0);
          lg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.13);
          lSrc.connect(lBp).connect(lg).connect(out);
          lSrc.start(t0);
          lSrc.stop(Math.min(windowDurSec, t0 + 0.14));
          continue;
        }

        if (ev.domain === 'ui') {
          const uOsc = offlineCtx.createOscillator();
          const ug = offlineCtx.createGain();
          uOsc.type = 'sine';
          uOsc.frequency.setValueAtTime(ev.action === 'level_up' || ev.action === 'immortal' ? 523.25 : 680, t0);
          uOsc.frequency.exponentialRampToValueAtTime(ev.action === 'level_up' ? 1046.5 : 880, t0 + 0.22);
          ug.gain.setValueAtTime(amp * 0.26, t0);
          ug.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.26);
          uOsc.connect(ug).connect(sfxBus);
          uOsc.start(t0);
          uOsc.stop(Math.min(windowDurSec, t0 + 0.28));
        }
      }

      // 2C. Spatial 3D fallback cues for any moments not already covered by AudioDirector events
      const cueStartIdx = lowerBoundTime(cues, windowStartSec);
      const cueEndIdx = lowerBoundTime(cues, windowEndSec - 0.015);
      const maxWindowCues = Math.max(550, Math.round(windowDurSec * 20));
      let scheduledCues = 0;
      let lastCueT = -1;
      for (let i = cueStartIdx; i < cueEndIdx && scheduledCues < maxWindowCues; i++) {
        const cue = cues[i];
        const t0 = cue.timeSec - windowStartSec;
        if (t0 < 0 || t0 >= windowDurSec - 0.015) continue;
        if (cue.kind === 'hit') {
          const b = Math.round(t0 * 25);
          if (coveredHitBuckets.has(b) || coveredHitBuckets.has(b - 1) || coveredHitBuckets.has(b + 1)) {
            continue;
          }
        }
        if (cue.kind !== 'flip' && cue.kind !== 'explosion' && cue.kind !== 'roar' && t0 - lastCueT < 0.025) {
          continue;
        }
        lastCueT = t0;
        scheduledCues++;

        const { node: spatialOut, gainScale } = makeSpatialTarget(cue.timeSec, cue.worldPos, sfxBus);
        const ampBase = Math.min(0.74, sfxLevel * cue.intensity * gainScale);

        if (cue.kind === 'footstep') {
          const thud = offlineCtx.createOscillator();
          const tg = offlineCtx.createGain();
          thud.type = 'sine';
          thud.frequency.setValueAtTime(92, t0);
          thud.frequency.exponentialRampToValueAtTime(34, t0 + 0.055);
          tg.gain.setValueAtTime(ampBase * 0.2, t0);
          tg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.06);
          thud.connect(tg).connect(spatialOut);
          thud.start(t0);
          thud.stop(Math.min(windowDurSec, t0 + 0.065));

          const nSrc = offlineCtx.createBufferSource();
          nSrc.buffer = noiseBuf;
          const lp = offlineCtx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(320 + (i % 3) * 40, t0);
          const g = offlineCtx.createGain();
          g.gain.setValueAtTime(ampBase * 0.14, t0);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.05);
          nSrc.connect(lp).connect(g).connect(spatialOut);
          nSrc.start(t0);
          nSrc.stop(Math.min(windowDurSec, t0 + 0.055));
          continue;
        }

        if (cue.kind === 'flip' || cue.kind === 'dodge' || cue.kind === 'jump') {
          const isFlip = cue.kind === 'flip';
          const nSrc = offlineCtx.createBufferSource();
          nSrc.buffer = noiseBuf;
          const bp = offlineCtx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(isFlip ? 520 : 680, t0);
          bp.frequency.exponentialRampToValueAtTime(isFlip ? 2800 : 1900, t0 + (isFlip ? 0.26 : 0.14));
          bp.Q.setValueAtTime(1.1, t0);
          const ng = offlineCtx.createGain();
          ng.gain.setValueAtTime(0.0001, t0);
          ng.gain.linearRampToValueAtTime(ampBase * (isFlip ? 0.65 : 0.45), t0 + 0.04);
          ng.gain.exponentialRampToValueAtTime(0.0001, t0 + (isFlip ? 0.34 : 0.19));
          nSrc.connect(bp).connect(ng).connect(spatialOut);
          nSrc.start(t0);
          nSrc.stop(Math.min(windowDurSec, t0 + 0.36));
          if (isFlip) {
            const wOsc = offlineCtx.createOscillator();
            const wg = offlineCtx.createGain();
            wOsc.type = 'triangle';
            wOsc.frequency.setValueAtTime(340, t0);
            wOsc.frequency.exponentialRampToValueAtTime(980, t0 + 0.18);
            wOsc.frequency.exponentialRampToValueAtTime(220, t0 + 0.36);
            wg.gain.setValueAtTime(ampBase * 0.22, t0);
            wg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.37);
            wOsc.connect(wg).connect(spatialOut);
            wOsc.start(t0);
            wOsc.stop(Math.min(windowDurSec, t0 + 0.38));
          }
          continue;
        }

        const isBoss = cue.kind === 'boss' || cue.kind === 'roar';
        const isExplosion = cue.kind === 'explosion';
        const isKill = cue.kind === 'kill';
        const isCrit = cue.kind === 'crit';
        const isSkill = cue.kind === 'skill';

        const sampleCat = isExplosion ? 'EXPLOSIONS' : isSkill ? 'COMBAT' : isCrit || isBoss ? 'IMPACTS' : 'WEAPONS';
        const realBuf = getSample(sampleCat, i);
        if (realBuf) {
          const rs = offlineCtx.createBufferSource();
          rs.buffer = realBuf;
          rs.playbackRate.value = isBoss ? 0.85 : 0.94 + (i % 5) * 0.03;
          const rg = offlineCtx.createGain();
          rg.gain.setValueAtTime(ampBase * (isExplosion ? 0.62 : 0.44), t0);
          rs.connect(rg).connect(spatialOut);
          rs.start(t0);
          if (realBuf.duration > 1.2) rs.stop(Math.min(windowDurSec, t0 + 1.2));
        }

        const dur = isBoss || isExplosion ? 0.36 : isKill ? 0.28 : isCrit ? 0.2 : isSkill ? 0.17 : 0.11;
        const amp = ampBase * (isBoss || isExplosion ? 0.84 : isKill ? 0.74 : isCrit ? 0.68 : isSkill ? 0.56 : 0.44);
        const osc = offlineCtx.createOscillator();
        const g = offlineCtx.createGain();
        osc.type = isBoss ? 'sawtooth' : 'sine';
        osc.frequency.setValueAtTime(isBoss ? 110 : isExplosion ? 96 : isCrit ? 195 : isSkill ? 280 : 158, t0);
        osc.frequency.exponentialRampToValueAtTime(isBoss || isExplosion ? 26 : isCrit ? 42 : 52, t0 + dur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(amp, t0 + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        const bodyFilter = offlineCtx.createBiquadFilter();
        bodyFilter.type = 'lowpass';
        bodyFilter.frequency.setValueAtTime(isBoss ? 460 : 880, t0);
        osc.connect(bodyFilter).connect(g).connect(spatialOut);
        osc.start(t0);
        osc.stop(Math.min(windowDurSec, t0 + dur + 0.02));
      }
    }

    // 3. Direct TTS Speech Buffers + Automatic Music/SFX Ducking sliced cleanly for this audio window
    if (hasTts) {
      scheduleTtsWithAutoDucking(
        offlineCtx,
        windowDurSec,
        musicBus,
        sfxBus,
        voiceBus,
        ttsSegments,
        this.ttsConfig,
        windowStartSec,
        windowDurSec,
      );
    }

    return Promise.race([
      offlineCtx.startRendering(),
      new Promise<AudioBuffer | null>((resolve) =>
        window.setTimeout(() => resolve(null), Math.max(90_000, Math.round(windowDurSec * 2500))),
      ),
    ]);
  }

  public startRecording(opts: OfflineExportCallbacks): boolean {
    if (this.isRecording()) return false;

    // Offline WebCodecs + OPFS Muxer supports clips up to 2 hours (<= 7200s) using disk-backed writing
    // and 60s chunked OfflineAudioContext. 3h+ ultra-long streams use live MediaRecorder.
    if (
      this.config.exportMode === 'offline_webcodecs' &&
      this.config.clipDurationSec <= 7200 &&
      isWebCodecsSupported() &&
      opts.prepareOfflineFramePipeline
    ) {
      void this.runOfflineWebCodecsExport(opts);
      return true;
    }

    this.activeModeUsed = 'mediarecorder_fallback';
    return this.startMediaRecorderFallback(opts);
  }

  private async runOfflineWebCodecsExport(opts: OfflineExportCallbacks) {
    const rawDim = RESOLUTION_DIMENSIONS[this.config.resolution];
    const maxGpuDim = Math.max(1024, (opts.maxRenderDim || 8192) & ~1);
    const aspect = rawDim.w / Math.max(1, rawDim.h);
    const targetW = Math.max(2, Math.min(Math.round(rawDim.w) & ~1, maxGpuDim));
    const targetH = Math.max(2, Math.min(Math.round(targetW / aspect) & ~1, maxGpuDim));
    const dim = { w: targetW, h: targetH, label: `${targetW}×${targetH}` };
    const fps = this.config.fps;
    const minRecommendedBps =
      targetW >= 7680
        ? fps >= 60
          ? 110_000_000
          : 85_000_000
        : targetW >= 3840
          ? fps >= 60
            ? 45_000_000
            : 32_000_000
          : targetW >= 2560
            ? 24_000_000
            : 8_000_000;
    const bitrateBps = Math.max(
      minRecommendedBps,
      Math.min(180_000_000, this.config.bitrateMbps * 1_000_000),
    );
    const totalFrames = Math.max(1, Math.round(this.config.clipDurationSec * fps));

    this.offlineActive = true;
    this.offlineStopRequested = false;
    this.offlineFramesDone = 0;
    this.offlineFramesTotal = totalFrames;
    this.offlineStageProgressPct = 1;
    this.byteCount = 0;
    this.activeModeUsed = 'offline_webcodecs';
    this.offlinePhaseLabel = 'Đang kiểm tra phần cứng WebCodecs...';
    opts.onProgress?.(this.getStatus(opts.director));

    const resolvedVideo = await resolveBestWebCodecsVideo(
      dim.w,
      dim.h,
      fps,
      bitrateBps,
      this.config.codec,
      this.config.container,
    );

    if (!resolvedVideo) {
      this.offlineActive = false;
      this.activeModeUsed = 'mediarecorder_fallback';
      const ok = this.startMediaRecorderFallback(opts);
      if (!ok) {
        opts.onError('Trình duyệt không hỗ trợ cấu hình WebCodecs hoặc MediaRecorder khả dụng.');
      }
      return;
    }

    // 0A + 0B. Preload /AUDIO/ SFX bank AND synthesize initial TTS script CONCURRENTLY (zero serial stall)
    const needsSfxMusicBank =
      this.config.audioMode === 'full_mix' || this.config.audioMode === 'sfx_music_only';
    const usingDefaultScript = this.ttsConfig.scriptText.trim() === DEFAULT_TTS_SCRIPT.trim();
    const wantsInitialTts = this.ttsConfig.enabled && this.ttsConfig.scriptText.trim().length > 0;
    let ttsSegments: DecodedTtsSegment[] = [];

    if (needsSfxMusicBank || wantsInitialTts) {
      this.offlineStageProgressPct = 2;
      this.offlinePhaseLabel = 'Đang nạp song song kho âm thanh & giọng đọc TTS...';
      opts.onProgress?.(this.getStatus(opts.director));

      const preloadAudioTask = needsSfxMusicBank
        ? (async () => {
            try {
              const decodeCtx =
                opts.director.mixer.ensureContext() || (typeof AudioContext !== 'undefined' ? new AudioContext() : null);
              if (decodeCtx) {
                const cachedCount = await opts.director.mixer.assetBank.preloadAllForExport(decodeCtx, (loaded, total) => {
                  if (loaded === total) {
                    this.offlinePhaseLabel = `Kho âm thanh sẵn sàng (${loaded} mẫu)...`;
                    opts.onProgress?.(this.getStatus(opts.director));
                  } else if (loaded % 25 === 0) {
                    this.offlinePhaseLabel = `Đang nạp cache âm thanh (${loaded}/${total})...`;
                    opts.onProgress?.(this.getStatus(opts.director));
                  }
                });
                if (cachedCount > 0 && !wantsInitialTts) {
                  this.offlinePhaseLabel = `Đã nạp sẵn ${cachedCount} mẫu âm thanh!`;
                }
              }
            } catch {
              // Non-fatal: synth layers continue cleanly
            }
          })()
        : Promise.resolve();

      const preloadTtsTask = wantsInitialTts
        ? (async () => {
            try {
              const ttsRes = await synthesizeTtsSegmentsOffline(
                this.ttsConfig,
                (done, total) => {
                  this.offlinePhaseLabel = `Đang tổng hợp TTS (${done}/${total})...`;
                  opts.onProgress?.(this.getStatus(opts.director));
                },
                { perLineTimeoutMs: 7500, tolerateErrors: true },
              );
              ttsSegments = ttsRes.segments;
            } catch (ttsErr) {
              console.warn('[VideoExportEngine] Pre-export TTS warning (continuing with game audio):', ttsErr);
            }
          })()
        : Promise.resolve();

      await Promise.all([preloadAudioTask, preloadTtsTask]);

      if (this.offlineStopRequested) {
        this.offlineActive = false;
        opts.onProgress?.(this.getStatus(opts.director));
        opts.onError('Đã hủy quá trình xuất video offline.');
        return;
      }
    }

    let activeVideo = resolvedVideo;
    let useContainer: VideoContainerFormat = activeVideo.container;
    const wantsAudio = this.config.audioMode !== 'silent' || ttsSegments.length > 0;
    let resolvedAudio = wantsAudio ? await resolveSupportedAudioCodec(useContainer) : null;

    // Never silently export a video-only file when audio was requested.
    // Fallback cleanly: MP4 (AAC) -> WebM (VP9/AV1/VP8 + Opus) -> MediaRecorder (+ fix-webm-duration)
    if (wantsAudio && !resolvedAudio && useContainer === 'mp4') {
      const webmAudio = await resolveSupportedAudioCodec('webm');
      if (webmAudio) {
        const webmVideo =
          activeVideo.family === 'vp9' || activeVideo.family === 'av1' || activeVideo.family === 'vp8'
            ? { ...activeVideo, container: 'webm' as const }
            : await resolveBestWebCodecsVideo(dim.w, dim.h, fps, bitrateBps, 'vp9', 'webm');
        if (webmVideo && (webmVideo.family === 'vp9' || webmVideo.family === 'av1' || webmVideo.family === 'vp8')) {
          activeVideo = { ...webmVideo, container: 'webm' };
          useContainer = 'webm';
          resolvedAudio = webmAudio;
          this.offlinePhaseLabel = 'Trình duyệt thiếu AAC cho MP4 — tự chuyển sang WebM + Opus để giữ nguyên âm thanh!';
          opts.onProgress?.(this.getStatus(opts.director));
        }
      }
    }

    if (wantsAudio && !resolvedAudio) {
      this.offlineActive = false;
      this.activeModeUsed = 'mediarecorder_fallback';
      const fallbackOk = this.startMediaRecorderFallback(opts);
      if (!fallbackOk) {
        opts.onError('Trình duyệt không hỗ trợ bộ mã hóa âm thanh cho video xuất offline.');
      }
      return;
    }

    this.offlineStageProgressPct = 3;

    const audioSampleRate = resolvedAudio?.sampleRate ?? (useContainer === 'mp4' ? 44100 : 48000);
    this.lastVideoTracks = 1;
    this.lastAudioTracks = resolvedAudio ? 1 : 0;
    this.offlineCodecLabel = `${activeVideo.codecString}${resolvedAudio ? ` + ${resolvedAudio.codecString}@${audioSampleRate}Hz` : ''} (${activeVideo.hardwareAcceleration === 'prefer-hardware' ? 'HW' : 'SW'})`;
    let pipelineSession: ReturnType<NonNullable<OfflineExportCallbacks['prepareOfflineFramePipeline']>> | null = null;
    let videoEncoder: VideoEncoder | null = null;
    let audioEncoder: AudioEncoder | null = null;
    let opfsSession: { fileHandle: FileSystemFileHandle; writable: FileSystemWritableFileStream } | null = null;

    try {
      pipelineSession = opts.prepareOfflineFramePipeline!(dim.w, dim.h, totalFrames, this.config.includeHud);
      const gpuHudSupported = typeof pipelineSession.setOfflineHudOverlayCanvas === 'function';
      const canZeroCopyGpu =
        opts.canvas.width === dim.w &&
        opts.canvas.height === dim.h &&
        (!this.config.includeHud || gpuHudSupported);
      const canGpuCompositeHud = canZeroCopyGpu && this.config.includeHud && gpuHudSupported;
      const compCtx = canZeroCopyGpu ? null : this.getOrCreateCompositionCanvas(dim.w, dim.h);
      const compCanvas = canZeroCopyGpu ? null : this.offlineCanvas!;
      const hudTexW = Math.min(3840, dim.w);
      const hudTexH = Math.max(2, Math.round((hudTexW / Math.max(1, dim.w)) * dim.h) & ~1);
      const gpuHudSurface = canGpuCompositeHud ? this.getOrCreateHudOverlayCanvas(hudTexW, hudTexH) : null;
      if (gpuHudSurface && pipelineSession.setOfflineHudOverlayCanvas) {
        pipelineSession.setOfflineHudOverlayCanvas(gpuHudSurface.canvas, true);
      }

      const ext = useContainer;
      const exportStamp = Date.now();
      const filename = `omega-realm-${this.config.resolution}-${fps}fps-${activeVideo.family}-${exportStamp}.${ext}`;

      let finalizedBlob: Blob | null = null;
      const estimatedOutputBytes = (bitrateBps / 8) * this.config.clipDurationSec;
      const useDiskOrPaged = this.config.clipDurationSec > 90 || estimatedOutputBytes > 380 * 1024 * 1024;
      if (useDiskOrPaged) {
        opfsSession = await openOpfsTempWritable(filename);
      }
      if (this.config.clipDurationSec > 900 && !opfsSession) {
        throw new Error('Trình duyệt không mở được bộ nhớ đĩa OPFS cho video trên 15 phút — tự chuyển MediaRecorder.');
      }

      const mp4Collector =
        useContainer === 'mp4' && useDiskOrPaged && !opfsSession ? createPagedStreamCollector('video/mp4') : null;
      const webmCollector =
        useContainer === 'webm' && useDiskOrPaged && !opfsSession ? createPagedStreamCollector('video/webm') : null;

      const mp4Target =
        useContainer === 'mp4'
          ? opfsSession
            ? new Mp4FileSystemWritableFileStreamTarget(opfsSession.writable, { chunkSize: STREAM_PAGE_BYTES })
            : mp4Collector
              ? new Mp4StreamTarget({ onData: mp4Collector.write, chunked: false })
              : new Mp4ArrayBufferTarget()
          : null;
      const webmTarget =
        useContainer === 'webm'
          ? opfsSession
            ? new WebmFileSystemWritableFileStreamTarget(opfsSession.writable, { chunkSize: STREAM_PAGE_BYTES })
            : webmCollector
              ? new WebmStreamTarget({ onData: webmCollector.write, chunked: false })
              : new WebmArrayBufferTarget()
          : null;

      const mp4Muxer = mp4Target
        ? new Mp4Muxer({
            target: mp4Target,
            video: {
              codec: activeVideo.muxerCodecMp4,
              width: dim.w,
              height: dim.h,
              frameRate: fps,
            },
            audio: resolvedAudio
              ? {
                  codec: resolvedAudio.muxerCodecMp4,
                  numberOfChannels: 2,
                  sampleRate: audioSampleRate,
                }
              : undefined,
            fastStart:
              this.config.clipDurationSec > 900
                ? 'fragmented'
                : useDiskOrPaged
                  ? {
                      expectedVideoChunks: totalFrames + 512,
                      expectedAudioChunks: resolvedAudio ? Math.ceil(this.config.clipDurationSec * 65) + 1024 : 0,
                    }
                  : 'in-memory',
            minFragmentDuration: this.config.clipDurationSec > 900 ? 2 : undefined,
          })
        : null;

      const webmMuxer = webmTarget
        ? new WebmMuxer({
            target: webmTarget,
            video: {
              codec: activeVideo.muxerCodecWebm,
              width: dim.w,
              height: dim.h,
              frameRate: fps,
            },
            audio: resolvedAudio
              ? {
                  codec: resolvedAudio.muxerCodecWebm,
                  numberOfChannels: 2,
                  sampleRate: audioSampleRate,
                }
              : undefined,
          })
        : null;

      let encoderFailure: Error | null = null;
      let dequeueWaiters: Array<() => void> = [];
      const notifyDequeue = () => {
        if (dequeueWaiters.length === 0) return;
        const copy = dequeueWaiters;
        dequeueWaiters = [];
        for (const w of copy) w();
      };

      videoEncoder = new VideoEncoder({
        output: (chunk, meta) => {
          this.byteCount += chunk.byteLength;
          if (mp4Muxer) mp4Muxer.addVideoChunk(chunk, meta);
          else if (webmMuxer) webmMuxer.addVideoChunk(chunk, meta);
        },
        error: (err) => {
          encoderFailure = err instanceof Error ? err : new Error(String(err));
          notifyDequeue();
        },
      });
      videoEncoder.addEventListener('dequeue', notifyDequeue);

      const videoCfg: VideoEncoderConfig = {
        codec: activeVideo.codecString,
        width: dim.w,
        height: dim.h,
        bitrate: bitrateBps,
        framerate: activeVideo.encoderFramerate,
        hardwareAcceleration: activeVideo.hardwareAcceleration,
        latencyMode: activeVideo.latencyMode,
      };
      if (activeVideo.avcFormat) {
        videoCfg.avc = { format: activeVideo.avcFormat };
      }
      videoEncoder.configure(videoCfg);

      const fixedDt = 1 / fps;
      const keyFrameInterval = Math.max(1, Math.round(fps));
      const totalPixels = dim.w * dim.h;
      const maxQueueDepth =
        activeVideo.hardwareAcceleration === 'prefer-hardware'
          ? totalPixels > 16_000_000
            ? 2
            : totalPixels > 4_000_000
              ? 4
              : 6
          : 3;
      const hudUpdateStride = Math.max(2, Math.round(fps / 12));
      const zeroCopyTag = canZeroCopyGpu
        ? canGpuCompositeHud
          ? ' · Zero-Copy GPU + HUD'
          : ' · Zero-Copy GPU'
        : '';
      this.offlinePhaseLabel = `Đang kết xuất ${dim.label} @ ${fps} FPS · ${activeVideo.family.toUpperCase()}${zeroCopyTag}${opfsSession ? ' (OPFS)' : ''}...`;

      let renderedFrames = 0;
      let lastYieldMs = performance.now();
      let lastProgressMs = lastYieldMs;
      const codecUpper = activeVideo.family.toUpperCase();

      for (let i = 0; i < totalFrames; i++) {
        if (this.offlineStopRequested || encoderFailure) break;

        // Adaptive backpressure pipeline: prevents GPU VRAM overflow on 4K/8K while keeping hardware NVENC/QSV busy
        while (videoEncoder.encodeQueueSize > maxQueueDepth && !this.offlineStopRequested && !encoderFailure) {
          await new Promise<void>((resolve) => {
            let settled = false;
            const waiter = () => {
              if (settled) return;
              settled = true;
              resolve();
            };
            dequeueWaiters.push(waiter);
            yieldZeroDelayMacrotask().then(() => {
              if (!settled) {
                const idx = dequeueWaiters.indexOf(waiter);
                if (idx >= 0) dequeueWaiters.splice(idx, 1);
                settled = true;
                resolve();
              }
            });
          });
        }
        if (this.offlineStopRequested || encoderFailure) break;

        const simTimeSec = i * fixedDt;
        const shouldRedrawGpuHud = canGpuCompositeHud && (i === 0 || i % hudUpdateStride === 0);
        const stepHudNeed = canGpuCompositeHud ? shouldRedrawGpuHud : this.config.includeHud;
        const hudData = pipelineSession.stepAndRenderFrame(
          fixedDt,
          simTimeSec,
          i,
          stepHudNeed,
          shouldRedrawGpuHud && gpuHudSurface && pipelineSession.setOfflineHudOverlayCanvas
            ? (liveHud) => {
                gpuHudSurface.ctx.clearRect(0, 0, hudTexW, hudTexH);
                if (liveHud) {
                  this.drawOfflineHudOverlay(gpuHudSurface.ctx, hudTexW, hudTexH, liveHud, codecUpper, dim.label);
                }
                pipelineSession!.setOfflineHudOverlayCanvas!(gpuHudSurface.canvas, true);
              }
            : undefined,
        );

        // Exact integer microsecond timestamp & drift-free duration = nextTimestamp - timestamp
        const timestampUs = Math.round((i * 1_000_000) / fps);
        const nextTimestampUs = Math.round(((i + 1) * 1_000_000) / fps);
        const frameDurUs = Math.max(1, nextTimestampUs - timestampUs);

        let frameSource: CanvasImageSource = opts.canvas;
        if (!canZeroCopyGpu && compCtx && compCanvas) {
          const isOneToOne = opts.canvas.width === dim.w && opts.canvas.height === dim.h;
          compCtx.imageSmoothingEnabled = !isOneToOne;
          compCtx.drawImage(opts.canvas, 0, 0, dim.w, dim.h);

          if (this.config.includeHud && hudData) {
            this.drawOfflineHudOverlay(compCtx, dim.w, dim.h, hudData, codecUpper, dim.label);
          }
          frameSource = compCanvas;
        }

        // Direct GPU VideoFrame (zero Canvas 2D copy when canZeroCopyGpu is active)
        const frame = new VideoFrame(frameSource, {
          timestamp: timestampUs,
          duration: frameDurUs,
        });
        videoEncoder.encode(frame, { keyFrame: i === 0 || i % keyFrameInterval === 0 });
        frame.close();

        renderedFrames++;
        this.offlineFramesDone = renderedFrames;
        this.offlineStageProgressPct = 3 + (renderedFrames / Math.max(1, totalFrames)) * 79;

        // Throttle React progress re-renders (~4.5 Hz) so App.tsx never steals main-thread CPU, while yielding macrotask cleanly
        const nowLoop = performance.now();
        if (nowLoop - lastProgressMs >= 220) {
          opts.onProgress?.(this.getStatus(opts.director));
          lastProgressMs = nowLoop;
        }
        if (nowLoop - lastYieldMs >= 48) {
          await yieldZeroDelayMacrotask();
          lastYieldMs = performance.now();
        }
      }

      if (encoderFailure) throw encoderFailure;

      // Detach GPU HUD overlay canvas immediately once video frame pass finishes
      pipelineSession.setOfflineHudOverlayCanvas?.(null);

      // Drain Telemetry Timeline + ALL real game AudioDirector events + Bank samples + fallback cues
      const cues = pipelineSession.drainAudioCues();
      const directorEvents = pipelineSession.drainDirectorAudioEvents?.() ?? [];
      const bankSamples = pipelineSession.drainBankSamples?.() ?? [];
      const telemetry = pipelineSession.drainTelemetryTimeline?.() ?? [];
      const weatherMode = pipelineSession.getWeatherMode?.() ?? 'clear';
      const renderedSec = renderedFrames / fps;

      // Required finalize order step 1: videoEncoder.flush() -> close() (with safety timeout)
      this.offlineStageProgressPct = 83;
      this.offlinePhaseLabel = 'Đang xả bộ đệm GPU VideoEncoder (83%)...';
      opts.onProgress?.(this.getStatus(opts.director));
      await Promise.race([
        videoEncoder.flush(),
        new Promise<void>((resolve) => window.setTimeout(resolve, 12_000)),
      ]);
      videoEncoder.removeEventListener('dequeue', notifyDequeue);
      videoEncoder.close();
      videoEncoder = null;
      this.offlineStageProgressPct = 86;

      // Ensure any real bankSamples triggered during the clip that aren't in RAM yet get decoded from cache before audio mix
      if (bankSamples.length > 0 && needsSfxMusicBank) {
        try {
          const decodeCtx =
            opts.director.mixer.ensureContext() || (typeof AudioContext !== 'undefined' ? new AudioContext() : null);
          if (decodeCtx) {
            await opts.director.mixer.assetBank.preloadSpecificIds(
              decodeCtx,
              bankSamples.map((b) => b.assetId),
              1600,
            );
          }
        } catch {
          // Non-fatal
        }
      }

      // Auto-synthesize timestamped commentary from telemetry with bounded fast cap & hard timeout
      const wantsVoiceCommentary =
        this.config.audioMode === 'full_mix' || this.config.audioMode === 'voice_commentator_only';
      const needsAutoCommentary =
        wantsVoiceCommentary &&
        pipelineSession.buildAutoCommentaryScript &&
        (ttsSegments.length === 0 || (this.ttsConfig.enabled && usingDefaultScript && renderedSec > 16));

      if (needsAutoCommentary && pipelineSession.buildAutoCommentaryScript) {
        const autoScriptRaw = pipelineSession.buildAutoCommentaryScript(telemetry, cues, renderedSec);
        const autoScript =
          ttsSegments.length > 0
            ? autoScriptRaw
                .split('\n')
                .filter((line) => {
                  const parsed = parseTtsScriptLines(line)[0];
                  return parsed && parsed.requestedStartSec !== null && parsed.requestedStartSec >= 10.5;
                })
                .join('\n')
            : autoScriptRaw;

        if (autoScript.trim().length > 0) {
          this.offlineStageProgressPct = 88;
          this.offlinePhaseLabel = `Đang tổng hợp nhanh bình luận TTS (${directorEvents.length} SFX)...`;
          opts.onProgress?.(this.getStatus(opts.director));
          try {
            const useGemini = this.ttsConfig.provider === 'gemini';
            const autoTtsCfg: OfflineTtsConfig = {
              ...this.ttsConfig,
              enabled: true,
              scriptText: autoScript,
              provider: useGemini ? 'gemini' : 'edge',
              voice: useGemini ? this.ttsConfig.voice : this.ttsConfig.voice || 'vi-VN-NamMinhNeural',
              voiceGain: Math.max(0.85, this.ttsConfig.voiceGain),
              duckingStrength: Math.max(0.55, this.ttsConfig.duckingStrength),
            };
            const maxAutoLines = Math.max(2, Math.min(10, Math.ceil(renderedSec / 25)));
            const autoRes = await Promise.race([
              synthesizeTtsSegmentsOffline(
                autoTtsCfg,
                (done, total) => {
                  this.offlineStageProgressPct = 88 + (done / Math.max(1, total)) * 3;
                  this.offlinePhaseLabel = `Đang lồng tiếng bình luận (${done}/${total})...`;
                  opts.onProgress?.(this.getStatus(opts.director));
                },
                { maxLines: maxAutoLines, perLineTimeoutMs: 5500, tolerateErrors: true },
              ),
              new Promise<null>((resolve) =>
                window.setTimeout(() => resolve(null), Math.min(16_000, Math.max(6_000, maxAutoLines * 2200))),
              ),
            ]);
            if (autoRes && autoRes.segments.length > 0) {
              ttsSegments = ttsSegments.length > 0 ? [...ttsSegments, ...autoRes.segments] : autoRes.segments;
            }
          } catch (autoErr) {
            console.warn('[VideoExportEngine] Auto telemetry commentary skipped:', autoErr);
          }
        }
      }

      // Required finalize order step 2: render & encode ALL audio (60s chunks for >90s to cap RAM ~21MB) -> flush -> close
      this.offlineStageProgressPct = 91;
      if (resolvedAudio && renderedFrames > 0) {
        let audioEncoderError: Error | null = null;
        let encodedAudioChunks = 0;
        audioEncoder = new AudioEncoder({
          output: (chunk, meta) => {
            this.byteCount += chunk.byteLength;
            encodedAudioChunks++;
            if (mp4Muxer) mp4Muxer.addAudioChunk(chunk, meta);
            else if (webmMuxer) webmMuxer.addAudioChunk(chunk, meta);
          },
          error: (err) => {
            audioEncoderError = err instanceof Error ? err : new Error(String(err));
            console.warn('[VideoExportEngine] AudioEncoder error:', audioEncoderError);
          },
        });
        audioEncoder.configure({
          codec: resolvedAudio.codecString,
          sampleRate: audioSampleRate,
          numberOfChannels: 2,
          bitrate: 192_000,
        });

        const totalAudioFrames = Math.max(2048, Math.round(renderedSec * audioSampleRate));
        const windowFrameCap = renderedSec > 90 ? Math.round(60 * audioSampleRate) : totalAudioFrames;
        const totalWindows = Math.max(1, Math.ceil(totalAudioFrames / windowFrameCap));
        const chunkFrames = 4096;

        for (let winIdx = 0; winIdx < totalWindows; winIdx++) {
          if (this.offlineStopRequested || audioEncoderError) break;
          const startSample = winIdx * windowFrameCap;
          const winFrames = Math.min(windowFrameCap, totalAudioFrames - startSample);
          const winStartSec = startSample / audioSampleRate;
          const winDurSec = winFrames / audioSampleRate;

          this.offlineStageProgressPct = 91 + (winIdx / Math.max(1, totalWindows)) * 6;
          this.offlinePhaseLabel =
            totalWindows > 1
              ? `Đang kết xuất âm thanh đoạn ${winIdx + 1}/${totalWindows} (${formatClockTime(winStartSec)} – ${formatClockTime(winStartSec + winDurSec)})...`
              : `Đang trộn & nén âm thanh ${audioSampleRate}Hz (${directorEvents.length} SFX · ${ttsSegments.length} thoại)...`;
          opts.onProgress?.(this.getStatus(opts.director));

          const audioBuf = await this.renderSynchronizedOfflineAudioWindow(
            winStartSec,
            winDurSec,
            renderedSec,
            audioSampleRate,
            cues,
            directorEvents,
            bankSamples,
            weatherMode,
            opts.director,
            this.config.audioMode,
            ttsSegments,
            telemetry,
          );

          if (!audioBuf) {
            throw new Error(`Không dựng được bộ đệm âm thanh OfflineAudioContext ở đoạn ${winIdx + 1}/${totalWindows}.`);
          }

          const ch0 = audioBuf.getChannelData(0);
          const ch1 = audioBuf.numberOfChannels > 1 ? audioBuf.getChannelData(1) : ch0;
          const maxEncodeLen = Math.min(winFrames, audioBuf.length);
          for (let offset = 0; offset < maxEncodeLen; offset += chunkFrames) {
            if (audioEncoderError) break;
            if (audioEncoder.encodeQueueSize > 16) {
              await yieldZeroDelayMacrotask();
            }
            const count = Math.min(chunkFrames, maxEncodeLen - offset);
            const planar = new Float32Array(count * 2);
            planar.set(ch0.subarray(offset, offset + count), 0);
            planar.set(ch1.subarray(offset, offset + count), count);
            const audioTsUs = Math.round(((startSample + offset) / audioSampleRate) * 1_000_000);
            const aData = new AudioData({
              format: 'f32-planar',
              sampleRate: audioSampleRate,
              numberOfFrames: count,
              numberOfChannels: 2,
              timestamp: audioTsUs,
              data: planar,
            });
            audioEncoder.encode(aData);
            aData.close();
          }

          if (totalWindows > 1) {
            await yieldZeroDelayMacrotask();
          }
        }

        await Promise.race([
          audioEncoder.flush(),
          new Promise<void>((resolve) => window.setTimeout(resolve, 20_000)),
        ]);
        audioEncoder.close();
        audioEncoder = null;

        if (audioEncoderError) {
          throw audioEncoderError;
        }
        if (encodedAudioChunks === 0) {
          throw new Error('Bộ mã hóa âm thanh không tạo được gói dữ liệu nào.');
        }
      }

      // Required finalize order step 3: muxer.finalize() -> commit OPFS stream if active -> get File/Blob
      this.offlineStageProgressPct = 98;
      this.offlinePhaseLabel = 'Đang đóng gói hoàn tất tệp & kích hoạt tải xuống...';
      opts.onProgress?.(this.getStatus(opts.director));
      if (mp4Muxer && mp4Target) {
        mp4Muxer.finalize();
        if (opfsSession) {
          await opfsSession.writable.close();
          finalizedBlob = await opfsSession.fileHandle.getFile();
          opfsSession = null;
        } else if (mp4Collector) {
          finalizedBlob = mp4Collector.toBlob();
        } else if (mp4Target instanceof Mp4ArrayBufferTarget) {
          finalizedBlob = new Blob([mp4Target.buffer], { type: 'video/mp4' });
        }
      } else if (webmMuxer && webmTarget) {
        webmMuxer.finalize();
        if (opfsSession) {
          await opfsSession.writable.close();
          finalizedBlob = await opfsSession.fileHandle.getFile();
          opfsSession = null;
        } else if (webmCollector) {
          finalizedBlob = webmCollector.toBlob();
        } else if (webmTarget instanceof WebmArrayBufferTarget) {
          finalizedBlob = new Blob([webmTarget.buffer], { type: 'video/webm' });
        }
      }

      if (!finalizedBlob || finalizedBlob.size <= 0) {
        throw new Error('Dữ liệu video sau khi đóng gói rỗng.');
      }

      this.lastDurationSec = Number(renderedSec.toFixed(1));
      this.lastDriftMs = 0;
      this.offlineStageProgressPct = 100;
      const finalStatus = this.getStatus(opts.director);
      finalStatus.estimatedSizeMb = Number((finalizedBlob.size / (1024 * 1024)).toFixed(2));
      finalStatus.progressPct = 100;
      finalStatus.isRecording = false;
      finalStatus.phaseLabel = 'Hoàn tất — Đang tải xuống!';

      this.offlineActive = false;
      this.offlineStageProgressPct = 0;
      pipelineSession.setOfflineHudOverlayCanvas?.(null);
      pipelineSession.restorePipeline();
      pipelineSession = null;
      opts.onFinished(finalizedBlob, filename, finalStatus);
    } catch (err) {
      this.offlineActive = false;
      this.offlineStageProgressPct = 0;
      pipelineSession?.setOfflineHudOverlayCanvas?.(null);
      pipelineSession?.restorePipeline();
      if (opfsSession) {
        try {
          await opfsSession.writable.abort();
        } catch {
          // Ignore OPFS abort errors
        }
        opfsSession = null;
      }
      if (!this.offlineStopRequested) {
        console.warn('[VideoExportEngine] WebCodecs offline export failed, falling back to MediaRecorder:', err);
        this.activeModeUsed = 'mediarecorder_fallback';
        const fallbackOk = this.startMediaRecorderFallback(opts);
        if (!fallbackOk) {
          opts.onError(err instanceof Error ? err.message : 'Lỗi kết xuất video offline WebCodecs.');
        }
      } else {
        opts.onError('Đã hủy quá trình xuất video offline.');
      }
    } finally {
      try {
        if (videoEncoder && videoEncoder.state !== 'closed') videoEncoder.close();
      } catch {
        // Ignore close cleanup errors
      }
      try {
        if (audioEncoder && audioEncoder.state !== 'closed') audioEncoder.close();
      } catch {
        // Ignore close cleanup errors
      }
      if (opfsSession) {
        try {
          await opfsSession.writable.abort();
        } catch {
          // Ignore OPFS cleanup errors
        }
      }
      pipelineSession?.setOfflineHudOverlayCanvas?.(null);
      pipelineSession?.restorePipeline();
      this.offlineActive = false;
      this.offlineStageProgressPct = 0;
    }
  }

  private startMediaRecorderFallback(opts: OfflineExportCallbacks): boolean {
    if (typeof opts.canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      opts.onError('Trình duyệt không hỗ trợ captureStream / MediaRecorder.');
      return false;
    }

    try {
      if (this.config.audioMode !== 'silent') {
        if (opts.director.isMuted()) {
          opts.director.setMuted(false);
        }
        opts.director.unlock();
        opts.director.music.update(0.05);
      }

      const ctx = opts.director.mixer.ensureContext() || opts.director.mixer.ctx;
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume().catch(() => undefined);
      }

      const dim = RESOLUTION_DIMENSIONS[this.config.resolution];
      if (opts.onApplyRenderSize && !opts.isSoftwareGl) {
        this.restoreViewportCb = opts.onApplyRenderSize(dim.w, dim.h);
      }

      this.savedAudioSettings = opts.director.getSettings();
      if (this.config.audioMode === 'sfx_music_only') {
        opts.director.updateSettings({ dialogueVolume: 0 });
      } else if (this.config.audioMode === 'voice_commentator_only') {
        opts.director.updateSettings({ musicVolume: 0, environmentVolume: 0, sfxVolume: 0.15, combatVolume: 0.15 });
      }

      // Live real-time MediaRecorder capture at 4K/8K 60fps can starve Chrome's audio muxer;
      // cap high-res real-time capture to 30fps so audio stays 100% intact across 1h–3h streams.
      const fps = opts.isSoftwareGl || dim.w >= 2560 ? Math.min(30, this.config.fps) : Math.min(60, this.config.fps);
      const videoStream = opts.canvas.captureStream(fps);
      const videoTracks = videoStream.getVideoTracks();
      const tracks: MediaStreamTrack[] = [...videoTracks];
      let capturedAudioCount = 0;

      if (this.config.audioMode !== 'silent') {
        const audioStream = opts.director.mixer.getCaptureStream();
        if (audioStream) {
          audioStream.getAudioTracks().forEach((t) => {
            t.enabled = true;
            tracks.push(t);
            capturedAudioCount++;
          });
        }
        // Keep-alive sub-audible carrier (-53 dB @ 42 Hz, cleanly above the 32 Hz HPF & Chromium Opus DTX cutoff)
        // injected directly into the limiter feed node so MediaRecorder never drops audio frames.
        const activeCtx = opts.director.mixer.ctx;
        const captureFeed = opts.director.mixer.getCaptureFeedNode();
        if (activeCtx && captureFeed) {
          try {
            this.stopKeepAliveAudio();
            const osc = activeCtx.createOscillator();
            const g = activeCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(42, activeCtx.currentTime);
            g.gain.setValueAtTime(0.0022, activeCtx.currentTime);
            osc.connect(g).connect(captureFeed);
            osc.start();
            this.keepAliveOsc = osc;
            this.keepAliveGain = g;
          } catch {
            // Ignore keep-alive error if context is locked
          }
        }
      }

      this.lastVideoTracks = videoTracks.length;
      this.lastAudioTracks = capturedAudioCount;

      const combined = new MediaStream(tracks);
      this.combinedStream = combined;
      this.codecInfo = selectSupportedCodec(this.config.codec);
      this.chunks = [];
      this.byteCount = 0;

      let bps = Math.max(2_000_000, Math.min(60_000_000, this.config.bitrateMbps * 1_000_000));
      if (this.config.clipDurationSec >= 7200) {
        bps = Math.min(bps, 2_500_000);
      } else if (this.config.clipDurationSec >= 3600) {
        bps = Math.min(bps, 3_500_000);
      } else if (this.config.clipDurationSec >= 1800) {
        bps = Math.min(bps, 6_000_000);
      }
      const recorder = new MediaRecorder(combined, {
        mimeType: this.codecInfo.mimeType,
        videoBitsPerSecond: bps,
        audioBitsPerSecond: this.config.clipDurationSec >= 3600 ? 128_000 : 192_000,
      });

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.chunks.push(ev.data);
          this.byteCount += ev.data.size;
        }
      };

      recorder.onstop = async () => {
        this.clearMediaTimers();
        this.stopKeepAliveAudio();
        const wallDurationMs = Math.max(200, performance.now() - this.startedWallMs);
        const rawBlob = new Blob(this.chunks, { type: this.codecInfo.mimeType });
        const blob =
          this.codecInfo.ext === 'webm'
            ? await fixWebmDuration(rawBlob, wallDurationMs)
            : rawBlob;
        const finalStatus = this.getStatus(opts.director);
        finalStatus.isRecording = false;
        finalStatus.progressPct = 100;
        finalStatus.durationSec = Number((wallDurationMs / 1000).toFixed(1));
        finalStatus.phaseLabel = 'Hoàn tất!';
        finalStatus.estimatedSizeMb = Number((blob.size / (1024 * 1024)).toFixed(2));
        this.chunks = [];

        if (this.combinedStream) {
          this.combinedStream.getVideoTracks().forEach((t) => t.stop());
          this.combinedStream = null;
        }
        if (this.savedAudioSettings) {
          opts.director.updateSettings(this.savedAudioSettings);
          this.savedAudioSettings = null;
        }
        if (this.restoreViewportCb) {
          this.restoreViewportCb();
          this.restoreViewportCb = undefined;
        }

        const durTag =
          this.config.clipDurationSec >= 3600
            ? `${Math.round(this.config.clipDurationSec / 3600)}h`
            : this.config.clipDurationSec >= 60
              ? `${Math.round(this.config.clipDurationSec / 60)}m`
              : `${this.config.clipDurationSec}s`;
        const filename = `omega-realm-${this.config.resolution}-${fps}fps-${durTag}-${Date.now()}.${this.codecInfo.ext}`;
        opts.onFinished(blob, filename, finalStatus);
      };

      this.startedWallMs = performance.now();
      this.startedAudioSec = ctx?.currentTime ?? 0;
      this.lastDurationSec = 0;
      this.lastDriftMs = 0;
      this.onLiveProgressCb = opts.onProgress;
      this.mediaDirectorRef = opts.director;
      this.recorder = recorder;

      const beginMediaRecording = () => {
        if (this.recorder !== recorder || recorder.state !== 'inactive') return;
        this.startedWallMs = performance.now();
        this.startedAudioSec = opts.director.mixer.ctx?.currentTime ?? 0;
        // Exact auto-stop timer honoring requested clipDurationSec
        this.clearMediaTimers();
        const targetMs = Math.max(1000, Math.round(this.config.clipDurationSec * 1000));
        this.autoStopTimer = window.setTimeout(() => {
          if (this.recorder && this.recorder.state === 'recording') {
            this.recorder.stop();
          }
        }, targetMs);
        this.mediaProgressTimer = window.setInterval(() => {
          if (this.recorder && this.recorder.state === 'recording' && this.onLiveProgressCb) {
            this.onLiveProgressCb(this.getStatus(this.mediaDirectorRef));
          }
        }, 500);

        recorder.start(1000);
        opts.onProgress?.(this.getStatus(opts.director));
      };

      if (ctx && ctx.state === 'suspended') {
        void Promise.race([
          ctx.resume().catch(() => undefined),
          new Promise<void>((r) => window.setTimeout(r, 450)),
        ]).finally(beginMediaRecording);
      } else {
        beginMediaRecording();
      }
      return true;
    } catch (err) {
      this.clearMediaTimers();
      this.stopKeepAliveAudio();
      opts.onError(err instanceof Error ? err.message : 'Lỗi khởi tạo bộ ghi hình dự phòng.');
      return false;
    }
  }

  private clearMediaTimers() {
    if (this.autoStopTimer !== null) {
      window.clearTimeout(this.autoStopTimer);
      this.autoStopTimer = null;
    }
    if (this.mediaProgressTimer !== null) {
      window.clearInterval(this.mediaProgressTimer);
      this.mediaProgressTimer = null;
    }
  }

  private stopKeepAliveAudio() {
    try {
      this.keepAliveOsc?.stop();
    } catch {
      // Already stopped
    }
    try {
      this.keepAliveOsc?.disconnect();
      this.keepAliveGain?.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    this.keepAliveOsc = null;
    this.keepAliveGain = null;
  }

  public stopRecording() {
    this.clearMediaTimers();
    if (this.offlineActive) {
      this.offlineStopRequested = true;
      return;
    }
    if (this.recorder && this.recorder.state !== 'inactive') {
      this.recorder.stop();
    }
    this.recorder = null;
  }

  public async runAvSyncProbe(
    canvas: HTMLCanvasElement | null,
    director: AudioDirector,
  ): Promise<AvSyncProbeReport> {
    const codec = selectSupportedCodec(this.config.codec);
    const notes: string[] = [];
    const wcSupported = isWebCodecsSupported();

    if (wcSupported) {
      const dim = RESOLUTION_DIMENSIONS[this.config.resolution];
      const probeRes = await resolveBestWebCodecsVideo(
        dim.w,
        dim.h,
        this.config.fps,
        this.config.bitrateMbps * 1_000_000,
        this.config.codec,
        this.config.container,
      );
      if (probeRes) {
        notes.push(
          `WebCodecs Hardware sẵn sàng: ${probeRes.codecString} (${probeRes.hardwareAcceleration}) · Muxer ${probeRes.container.toUpperCase()} (${dim.label} @ ${this.config.fps} FPS).`,
        );
      } else {
        notes.push('WebCodecs có sẵn nhưng codec hiện tại không khớp phần cứng, sẽ tự fallback sang codec khác hoặc MediaRecorder.');
      }
    } else {
      notes.push('Trình duyệt không hỗ trợ WebCodecs — hệ thống sẽ tự động dự phòng sang MediaRecorder.');
    }

    if (!canvas || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      return {
        probeTimestampIso: new Date().toISOString(),
        hasVideoTrack: wcSupported,
        hasAudioTrack: typeof OfflineAudioContext !== 'undefined',
        audioContextState: director.mixer.ctx?.state || 'unavailable',
        sampleRate: director.mixer.ctx?.sampleRate || 48000,
        baseLatencyMs: 0,
        measuredDriftMs: 0,
        frameJitterMs: 0,
        codecSelected: codec.mimeType,
        status: wcSupported ? 'SYNC_OK' : 'UNSUPPORTED',
        notes,
      };
    }

    director.unlock();
    const audioStream = director.mixer.getCaptureStream();
    const vStream = canvas.captureStream(30);
    const hasVideoTrack = vStream.getVideoTracks().length > 0 || wcSupported;
    const hasAudioTrack = Boolean((audioStream && audioStream.getAudioTracks().length > 0) || typeof OfflineAudioContext !== 'undefined');

    const ctx = director.mixer.ctx;
    const baseLatencyMs = ctx && typeof ctx.baseLatency === 'number' ? Number((ctx.baseLatency * 1000).toFixed(2)) : 0;

    const a0 = ctx ? ctx.currentTime : 0;
    const w0 = performance.now();
    const pulseAt = director.mixer.emitSyncTestPulse();
    if (pulseAt > 0) notes.push(`Đã phát xung đồng bộ 1kHz tại audioTime=${pulseAt.toFixed(3)}s.`);

    const frameTs: number[] = [];
    await new Promise<void>((resolve) => {
      let count = 0;
      const step = (ts: number) => {
        frameTs.push(ts);
        count++;
        if (count >= 8 || performance.now() - w0 >= 180) {
          resolve();
        } else {
          requestAnimationFrame(step);
        }
      };
      requestAnimationFrame(step);
    });

    const w1 = performance.now();
    const a1 = ctx ? ctx.currentTime : 0;
    const wallDeltaMs = w1 - w0;
    const audioDeltaMs = ctx && ctx.state === 'running' ? (a1 - a0) * 1000 : wallDeltaMs;
    const measuredDriftMs = wcSupported ? 0 : Number(Math.abs(audioDeltaMs - wallDeltaMs).toFixed(2));

    let maxJitter = 0;
    for (let i = 1; i < frameTs.length; i++) {
      const gap = frameTs[i] - frameTs[i - 1];
      maxJitter = Math.max(maxJitter, Math.abs(gap - 16.67));
    }

    vStream.getTracks().forEach((t) => t.stop());

    const status: AvSyncProbeReport['status'] =
      !hasVideoTrack ? 'UNSUPPORTED' : hasAudioTrack && measuredDriftMs < 45 ? 'SYNC_OK' : 'WARNING';

    return {
      probeTimestampIso: new Date().toISOString(),
      hasVideoTrack,
      hasAudioTrack,
      audioContextState: ctx?.state || 'suspended',
      sampleRate: ctx?.sampleRate || 48000,
      baseLatencyMs,
      measuredDriftMs,
      frameJitterMs: Number(maxJitter.toFixed(2)),
      codecSelected: wcSupported ? `WebCodecs (${this.config.codec.toUpperCase()} -> ${this.config.container.toUpperCase()})` : codec.mimeType,
      status,
      notes,
    };
  }

  public dispose() {
    this.stopKeepAliveAudio();
    this.stopRecording();
    if (this.combinedStream) {
      this.combinedStream.getVideoTracks().forEach((t) => t.stop());
      this.combinedStream = null;
    }
    this.offlineCanvas = null;
    this.offlineCtx = null;
    this.offlineHudCanvas = null;
    this.offlineHudCtx = null;
  }
}
