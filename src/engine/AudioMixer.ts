import * as THREE from 'three';
import {
  createLiveTruePeakGuardNode,
  LIVE_CEILING,
  TRANSPARENT_KNEE,
} from './AudioAntiClipGuard';
import { AudioAssetBank } from './AudioAssetBank';
import { AudioDspStudio } from './AudioDspStudio';
import {
  AudioBusName,
  AudioDebugSnapshot,
  AudioDiagnosticEntry,
  AudioLodLevel,
  AudioSettings,
  DEFAULT_AUDIO_SETTINGS,
  DistanceBand,
  ReverbEnvironment,
  SoundQuality,
  SpatialDebugSourceSnapshot,
  SpatialEmitOptions,
  SpatialSoundCategory,
} from './AudioTypes';
import { SolidObstacle } from './environment';
import {
  CAMERA_ACOUSTIC_PERSPECTIVES,
  CameraPerspectiveId,
  classifyAudioDirection,
  classifyDistanceBand,
  computeNearFieldProximityGain,
  computeRacingAirCutoffHz,
  computeRacingDistanceGain,
  computeRacingDopplerPitch,
  computeRacingStereoPan,
  inferSpatialCategory,
  PooledSpatialChain,
  REVERB_ZONE_CONFIG,
  SPATIAL_ATTENUATION_PROFILES,
  SpatialAudioPool,
} from './SpatialAudioEngine';

const SETTINGS_STORAGE_KEY = 'omega_audio_settings_v1';

const QUALITY_VOICE_CAPS: Record<SoundQuality, number> = {
  low: 24,
  medium: 36,
  high: 52,
  ultra: 68,
};

function safeNum(val: unknown, fallback: number, min?: number, max?: number): number {
  const n = typeof val === 'number' ? val : Number.NaN;
  let v = Number.isFinite(n) ? n : fallback;
  if (min !== undefined && v < min) v = min;
  if (max !== undefined && v > max) v = max;
  return v;
}

const VALID_QUALITIES = new Set<SoundQuality>(['low', 'medium', 'high', 'ultra']);
const VALID_OUTPUT_MODES = new Set<AudioSettings['outputMode']>(['stereo', 'binaural', 'cinema']);

function sanitizeSettings(raw: Partial<AudioSettings> | null | undefined): AudioSettings {
  const d = DEFAULT_AUDIO_SETTINGS;
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<AudioSettings>;
  const soundQuality = r.soundQuality && VALID_QUALITIES.has(r.soundQuality) ? r.soundQuality : d.soundQuality;
  const outputMode = r.outputMode && VALID_OUTPUT_MODES.has(r.outputMode) ? r.outputMode : d.outputMode;
  return {
    masterVolume: safeNum(r.masterVolume, d.masterVolume, 0, 1),
    musicVolume: safeNum(r.musicVolume, d.musicVolume, 0, 1),
    bassVolume: safeNum(r.bassVolume, d.bassVolume, 0, 1),
    kickVolume: safeNum(r.kickVolume, d.kickVolume, 0, 1),
    sfxVolume: safeNum(r.sfxVolume, d.sfxVolume, 0, 1),
    bossVolume: safeNum(r.bossVolume, d.bossVolume, 0, 1),
    dialogueVolume: safeNum(r.dialogueVolume, d.dialogueVolume, 0, 1),
    playerVoiceVolume: safeNum(r.playerVoiceVolume, d.playerVoiceVolume ?? 0.92, 0, 1),
    allyVoiceVolume: safeNum(r.allyVoiceVolume, d.allyVoiceVolume ?? 0.82, 0, 1),
    enemyVoiceVolume: safeNum(r.enemyVoiceVolume, d.enemyVoiceVolume ?? 0.78, 0, 1),
    bossVoiceVolume: safeNum(r.bossVoiceVolume, d.bossVoiceVolume ?? 0.95, 0, 1),
    crowdVoiceVolume: safeNum(r.crowdVoiceVolume, d.crowdVoiceVolume ?? 0.64, 0, 1),
    environmentVolume: safeNum(r.environmentVolume, d.environmentVolume, 0, 1),
    weatherVolume: safeNum(r.weatherVolume, d.weatherVolume, 0, 1),
    combatVolume: safeNum(r.combatVolume, d.combatVolume, 0, 1),
    spatialAudio: typeof r.spatialAudio === 'boolean' ? r.spatialAudio : d.spatialAudio,
    dynamicMusic: typeof r.dynamicMusic === 'boolean' ? r.dynamicMusic : d.dynamicMusic,
    soundQuality,
    outputMode,
  };
}

export interface AudioHealthSnapshot {
  contextState: AudioContextState | 'uninitialized';
  muted: boolean;
  unlocked: boolean;
  sampleRate: number;
  livePeakDb: number;
  liveRmsDb: number;
  activeVoices: number;
  maxVoices: number;
  masterVolume: number;
  cameraPerspective: CameraPerspectiveId;
  hasAnalyser: boolean;
  hasMediaDest: boolean;
  hasLimiter: boolean;
  diagnosticErrorCount: number;
}

const QUALITY_MAX_DIST: Record<SoundQuality, number> = {
  low: 75,
  medium: 95,
  high: 118,
  ultra: 140,
};

export interface ActiveVoice {
  id: number;
  bus: AudioBusName;
  category: SpatialSoundCategory;
  sourceId: string;
  eventId: string;
  priority: number;
  startedAt: number;
  expiresAt: number;
  maxStopPerfMs: number;
  liveNodes: Set<AudioScheduledSourceNode>;
  worldPos?: { x: number; y: number; z: number };
  gainEstimate: number;
  distance: number;
  band: DistanceBand;
  occlusion: number;
  pooled: PooledSpatialChain;
  releasing: boolean;
  cleanup: (softFade?: boolean) => void;
}

export interface AllocatedRoute {
  ctx: AudioContext;
  now: number;
  input: AudioNode;
  lod: AudioLodLevel;
  band: DistanceBand;
  category: SpatialSoundCategory;
  distance: number;
  dopplerScale: number;
  occlusion: number;
  voiceId: number;
  trackNode: (node: AudioScheduledSourceNode, stopAfterSec?: number) => void;
  updateWorldPos: (pos: { x: number; y: number; z: number }) => void;
  release: (softFade?: boolean) => void;
}

export class AudioMixer {
  public ctx: AudioContext | null = null;
  public muted = false;
  public settings: AudioSettings;

  public readonly assetBank = new AudioAssetBank();
  public readonly dspStudio = new AudioDspStudio();
  public readonly spatial = new SpatialAudioPool();
  private attachedCamera: THREE.Camera | null = null;
  private masterBus: GainNode | null = null;
  private lowEndGuard: BiquadFilterNode | null = null;
  private masterPresenceEq: BiquadFilterNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private analyserData: Float32Array | null = null;
  private mediaDest: MediaStreamAudioDestinationNode | null = null;
  private buses: Partial<Record<AudioBusName, GainNode>> = {};
  private musicDuckGain: GainNode | null = null;
  private bassDuckGain: GainNode | null = null;
  private envDuckGain: GainNode | null = null;

  // Racing-game Camera Acoustic Perspective filter chain
  private worldAntiMudEq: BiquadFilterNode | null = null;
  private camLowpass: BiquadFilterNode | null = null;
  private camLowShelf: BiquadFilterNode | null = null;
  private camHighShelf: BiquadFilterNode | null = null;
  private worldBusGain: GainNode | null = null;
  private appliedPerspective: CameraPerspectiveId | null = null;

  // Environmental Reverb Send
  private reverbConvolver: ConvolverNode | null = null;
  private reverbWetGain: GainNode | null = null;
  private reverbDelay: DelayNode | null = null;
  private reverbFeedback: GainNode | null = null;
  private currentReverbEnv: ReverbEnvironment = 'outdoor';
  private reverbBuffers = new Map<ReverbEnvironment, AudioBuffer>();

  // Shared Reusable Procedural Noise Buffers (zero runtime allocation)
  public noiseWhite: AudioBuffer | null = null;
  public noisePink: AudioBuffer | null = null;
  public noiseBrown: AudioBuffer | null = null;

  // Listener Spatial State (cached every frame)
  public listenerPos = { x: 0, y: 2, z: 120 };
  public listenerFwd = { x: 0, y: 0, z: -1 };
  public listenerUp = { x: 0, y: 1, z: 0 };
  public listenerVel = { x: 0, y: 0, z: 0 };
  private listenerInitialized = false;
  private cachedObstacles: SolidObstacle[] = [];
  private terrainHeightFn: ((x: number, z: number) => number) | null = null;

  // Voice Budget, Throttling & Diagnostics
  private voiceSeq = 1;
  private activeVoices: ActiveVoice[] = [];
  private cooldownMap = new Map<string, number>();
  private duckTarget = 1.0;
  private duckCurrent = 1.0;
  private duckHoldTimer = 0;
  private kickSidechainDip = 0;
  private bassSidechainDip = 0;
  private lastResumeAttemptMs = 0;
  private userHasInteracted = false;
  private unlockRecoveryTimer: number | null = null;
  private lastHealthCheckPeakDb = -100;
  private lastHealthCheckRmsDb = -100;
  private boundVisHandler: (() => void) | null = null;
  private boundPageShowHandler: (() => void) | null = null;

  // Opt-in Audio Debug Mode (STRICTLY OFF by default in production)
  public debugAudioEnabled = false;
  private diagnosticLogs: AudioDiagnosticEntry[] = [];
  private totalDiagnosticErrors = 0;
  private lastDiagThrottleByKey = new Map<string, number>();
  private readonly _debugCamPos = new THREE.Vector3();
  private readonly _debugCamQuat = new THREE.Quaternion();
  private readonly _debugCamFwd = new THREE.Vector3();
  private readonly _debugCamUp = new THREE.Vector3();
  private lastVoiceSpatialRefreshMs = 0;

  public culledCount = 0;
  public throttledCount = 0;
  public stolenCount = 0;
  public occludedCount = 0;

  constructor(initialSettings?: Partial<AudioSettings>) {
    this.settings = sanitizeSettings({ ...this.loadSettings(), ...initialSettings });
    this.assetBank.setDiagnosticReporter((entry) => {
      this.logDiagnostic(entry);
    });
  }

  public setDebugAudioEnabled(enabled: boolean): boolean {
    this.debugAudioEnabled = Boolean(enabled);
    return this.debugAudioEnabled;
  }

  public isDebugAudioEnabled(): boolean {
    return this.debugAudioEnabled;
  }

  public logDiagnostic(entry: Omit<AudioDiagnosticEntry, 'timestampMs'>, throttleKey?: string, throttleMs = 1500) {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (throttleKey) {
      const prev = this.lastDiagThrottleByKey.get(throttleKey) ?? -99999;
      if (nowMs - prev < throttleMs) return;
      this.lastDiagThrottleByKey.set(throttleKey, nowMs);
    }
    const full: AudioDiagnosticEntry = {
      timestampMs: nowMs,
      ...entry,
    };
    if (entry.playbackState === 'error' || entry.playbackState === 'blocked') {
      this.totalDiagnosticErrors++;
    }
    this.diagnosticLogs.push(full);
    if (this.diagnosticLogs.length > 120) {
      this.diagnosticLogs.shift();
    }
    if (this.debugAudioEnabled && typeof console !== 'undefined' && typeof console.warn === 'function') {
      console.warn(
        `[AudioDiagnostic] source=${full.sourceId} event=${full.eventId} buf=${full.bufferStatus} ctx=${full.contextState} play=${full.playbackState} reason=${full.reason}`,
      );
    }
  }

  public getDiagnosticLogs(): AudioDiagnosticEntry[] {
    return this.diagnosticLogs.slice();
  }

  public clearDiagnosticLogs() {
    this.diagnosticLogs.length = 0;
    this.totalDiagnosticErrors = 0;
  }

  private loadSettings(): AudioSettings {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_AUDIO_SETTINGS };
    }
    try {
      const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_AUDIO_SETTINGS };
      const parsed = JSON.parse(raw) as Partial<AudioSettings>;
      return sanitizeSettings(parsed);
    } catch {
      return { ...DEFAULT_AUDIO_SETTINGS };
    }
  }

  public saveSettings() {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore storage quota errors
    }
  }

  public updateSettings(patch: Partial<AudioSettings>) {
    const prevQuality = this.settings.soundQuality;
    const prevOutput = this.settings.outputMode;
    this.settings = sanitizeSettings({ ...this.settings, ...patch });
    this.saveSettings();
    this.spatial.setPoolLimit(Math.max(84, this.getMaxVoices() * 2 + 36));
    if (this.userHasInteracted && !this.muted) {
      this.ensureContext(true);
      this.resumeIfInteracted();
    }
    this.applyBusGains();
    if (prevQuality !== this.settings.soundQuality || prevOutput !== this.settings.outputMode) {
      this.setEnvironmentReverb(this.currentReverbEnv);
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    this.applyBusGains();
  }

  public ensureContext(allowPreGesture = false): AudioContext | null {
    if (this.muted && !this.ctx && !allowPreGesture) return null;
    if (!this.ctx && !this.userHasInteracted && !allowPreGesture) {
      // Wait for first real user gesture so Chromium creates AudioContext cleanly in 'running' state
      return null;
    }
    if (this.ctx && this.ctx.state === 'closed') {
      this.clearUnlockRecoveryTimer();
      this.ctx = null;
      this.masterBus = null;
      this.lowEndGuard = null;
      this.masterPresenceEq = null;
      this.limiter = null;
      this.analyserNode = null;
      this.analyserData = null;
      this.mediaDest = null;
      this.musicDuckGain = null;
      this.bassDuckGain = null;
      this.envDuckGain = null;
      this.worldAntiMudEq = null;
      this.camLowpass = null;
      this.camLowShelf = null;
      this.camHighShelf = null;
      this.worldBusGain = null;
      this.reverbConvolver = null;
      this.reverbWetGain = null;
      this.reverbDelay = null;
      this.reverbFeedback = null;
      this.reverbBuffers.clear();
      this.noiseWhite = null;
      this.noisePink = null;
      this.noiseBrown = null;
      this.appliedPerspective = null;
      this.listenerInitialized = false;
      this.buses = {};
      this.spatial.dispose();
    }
    if (!this.ctx && typeof globalThis !== 'undefined') {
      const g = globalThis as unknown as {
        AudioContext?: typeof AudioContext;
        webkitAudioContext?: typeof AudioContext;
      };
      const AudioCtx = g.AudioContext || g.webkitAudioContext;
      if (AudioCtx) {
        try {
          const created = new AudioCtx();
          this.ctx = created;
          this.assetBank.resetTransientFailures();
          this.buildMixerGraph(created);
        } catch (err) {
          this.ctx = null;
          this.logDiagnostic(
            {
              sourceId: 'AudioContext',
              eventId: 'ensureContext',
              bufferStatus: 'n/a',
              contextState: 'uninitialized',
              playbackState: 'error',
              reason: err instanceof Error ? err.message : String(err),
            },
            'ctx_create_fail',
            2000,
          );
          return null;
        }
      }
    }
    if (
      this.ctx &&
      (this.userHasInteracted || allowPreGesture) &&
      this.ctx.state !== 'running' &&
      this.ctx.state !== 'closed'
    ) {
      this.tryResumeContext();
    }
    if (this.ctx && this.attachedCamera && !this.spatial.threeListener) {
      this.spatial.attachCameraListener(this.attachedCamera, this.ctx);
    }
    return this.ctx;
  }

  public attachCameraListener(camera: THREE.Camera) {
    this.attachedCamera = camera;
    if (this.ctx) {
      this.spatial.attachCameraListener(camera, this.ctx);
    }
  }

  public updateListenerFromCamera(camera: THREE.Camera, realDt: number) {
    this.attachedCamera = camera;
    if (this.ctx && !this.spatial.threeListener) {
      this.spatial.attachCameraListener(camera, this.ctx);
    }
    const xf = this.spatial.sampleCameraTransform(camera, realDt);
    this.updateListener(xf.pos, xf.fwd, xf.up, xf.vel);
  }

  public setCameraPerspective(id: CameraPerspectiveId) {
    this.spatial.setCameraPerspective(id);
    if (!this.ctx || this.ctx.state === 'closed') return;
    if (this.appliedPerspective === id && this.ctx.state === 'running') return;
    this.appliedPerspective = id;
    const p = CAMERA_ACOUSTIC_PERSPECTIVES[id] || CAMERA_ACOUSTIC_PERSPECTIVES.manual;
    const now = this.ctx.currentTime;
    try {
      if (this.camLowpass) {
        this.camLowpass.frequency.cancelScheduledValues(now);
        this.camLowpass.frequency.setTargetAtTime(p.lowpassHz, now, 0.06);
      }
      if (this.camLowShelf) {
        this.camLowShelf.gain.cancelScheduledValues(now);
        this.camLowShelf.gain.setTargetAtTime(p.lowShelfDb, now, 0.06);
      }
      if (this.camHighShelf) {
        this.camHighShelf.gain.cancelScheduledValues(now);
        this.camHighShelf.gain.setTargetAtTime(p.highShelfDb, now, 0.06);
      }
      if (this.worldBusGain) {
        this.worldBusGain.gain.cancelScheduledValues(now);
        this.worldBusGain.gain.setTargetAtTime(p.worldGainScale, now, 0.06);
      }
    } catch (err) {
      this.logDiagnostic(
        {
          sourceId: 'camera_perspective_eq',
          eventId: `setCameraPerspective:${id}`,
          bufferStatus: 'n/a',
          contextState: this.ctx.state,
          playbackState: 'error',
          reason: err instanceof Error ? err.message : String(err),
        },
        'cam_persp_err',
        2000,
      );
    }
  }

  private clearUnlockRecoveryTimer() {
    if (this.unlockRecoveryTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.unlockRecoveryTimer);
      this.unlockRecoveryTimer = null;
    }
  }

  private tryResumeContext(): Promise<void> | void {
    if (!this.ctx || this.muted || this.ctx.state === 'running' || this.ctx.state === 'closed') return;
    if (!this.userHasInteracted) return;
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowPerf - this.lastResumeAttemptMs < 300) return;
    this.lastResumeAttemptMs = nowPerf;
    const targetCtx = this.ctx;
    try {
      return targetCtx
        .resume()
        .then(() => {
          if (this.ctx === targetCtx && targetCtx.state === 'running') {
            this.playSilentUnlockPulse(targetCtx);
            this.applyBusGains();
            this.appliedPerspective = null;
            this.setCameraPerspective(this.spatial.getCameraPerspective());
            this.assetBank.resetTransientFailures();
            this.logDiagnostic(
              {
                sourceId: 'AudioContext',
                eventId: 'resume',
                bufferStatus: 'n/a',
                contextState: 'running',
                playbackState: 'recovered',
                reason: 'AudioContext resumed cleanly',
              },
              'ctx_recovered',
              1500,
            );
          }
        })
        .catch((err) => {
          this.logDiagnostic(
            {
              sourceId: 'AudioContext',
              eventId: 'resume',
              bufferStatus: 'n/a',
              contextState: targetCtx.state,
              playbackState: 'blocked',
              reason: err instanceof Error ? err.message : String(err),
            },
            'ctx_resume_fail',
            2000,
          );
        });
    } catch (err) {
      this.logDiagnostic(
        {
          sourceId: 'AudioContext',
          eventId: 'resume_sync',
          bufferStatus: 'n/a',
          contextState: targetCtx.state,
          playbackState: 'blocked',
          reason: err instanceof Error ? err.message : String(err),
        },
        'ctx_resume_sync_fail',
        2000,
      );
    }
  }

  public resumeIfInteracted(): boolean {
    if (!this.userHasInteracted || this.muted) return false;
    if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed') {
      this.lastResumeAttemptMs = 0;
      void this.tryResumeContext();
    }
    return this.isUnlocked();
  }

  private playSilentUnlockPulse(ctx: AudioContext) {
    try {
      const sr = Math.max(8000, ctx.sampleRate || 44100);
      const buf = ctx.createBuffer(1, 1, sr);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // Non-fatal in minimal mocks
    }
  }

  public unlock(): boolean {
    this.userHasInteracted = true;
    if (this.muted) return false;
    const ctx = this.ensureContext(true);
    if (!ctx) return false;
    if (ctx.state !== 'closed') {
      this.playSilentUnlockPulse(ctx);
    }
    if (ctx.state === 'running') {
      this.clearUnlockRecoveryTimer();
      this.applyBusGains();
      this.appliedPerspective = null;
      this.setCameraPerspective(this.spatial.getCameraPerspective());
      return true;
    }
    if (ctx.state !== 'closed') {
      this.clearUnlockRecoveryTimer();
      this.lastResumeAttemptMs = 0;
      void this.tryResumeContext();
    }
    return false;
  }

  public emitUnlockConfirmationChime(): boolean {
    if (this.muted) return false;
    this.userHasInteracted = true;
    const ctx = this.ensureContext(true);
    if (!ctx || ctx.state === 'closed') return false;
    const dest = this.buses.ui || this.masterBus || ctx.destination;
    const now = ctx.currentTime;
    try {
      const freqs = [523.25, 659.25];
      for (let i = 0; i < freqs.length; i++) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        const t0 = now + i * 0.065;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freqs[i], t0);
        g.gain.setValueAtTime(0.0005, t0);
        g.gain.linearRampToValueAtTime(0.11, t0 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.16);
        osc.connect(g).connect(dest);
        osc.onended = () => {
          try {
            osc.disconnect();
            g.disconnect();
          } catch {}
        };
        osc.start(t0);
        osc.stop(t0 + 0.18);
      }
      return true;
    } catch (err) {
      this.logDiagnostic({
        sourceId: 'unlock_chime',
        eventId: 'emitUnlockConfirmationChime',
        bufferStatus: 'procedural',
        contextState: ctx.state,
        playbackState: 'error',
        reason: err instanceof Error ? err.message : String(err),
      });
      return false;
    }
  }

  public isUnlocked(): boolean {
    return Boolean(!this.muted && this.ctx && this.ctx.state === 'running');
  }

  public forceResetContext(): boolean {
    try {
      this.clearUnlockRecoveryTimer();
      this.userHasInteracted = true;
      while (this.activeVoices.length > 0) {
        const v = this.activeVoices.pop();
        if (!v) continue;
        try {
          v.cleanup(true);
        } catch {
          // Ignore stale cleanup
        }
      }
      if (this.ctx) {
        this.ctx.close().catch(() => {});
        this.ctx = null;
      }
      this.spatial.dispose();
      this.dspStudio.dispose();
      this.masterBus = null;
      this.lowEndGuard = null;
      this.masterPresenceEq = null;
      this.limiter = null;
      this.analyserNode = null;
      this.analyserData = null;
      this.mediaDest = null;
      this.musicDuckGain = null;
      this.bassDuckGain = null;
      this.envDuckGain = null;
      this.worldAntiMudEq = null;
      this.camLowpass = null;
      this.camLowShelf = null;
      this.camHighShelf = null;
      this.worldBusGain = null;
      this.reverbConvolver = null;
      this.reverbWetGain = null;
      this.reverbDelay = null;
      this.reverbFeedback = null;
      this.reverbBuffers.clear();
      this.noiseWhite = null;
      this.noisePink = null;
      this.noiseBrown = null;
      this.appliedPerspective = null;
      this.listenerInitialized = false;
      this.buses = {};
      this.assetBank.resetTransientFailures();
      const unlocked = this.unlock();
      const activeCtx = this.ctx as AudioContext | null;
      return unlocked || Boolean(activeCtx && activeCtx.state !== 'closed');
    } catch (err) {
      this.logDiagnostic({
        sourceId: 'AudioContext',
        eventId: 'forceResetContext',
        bufferStatus: 'n/a',
        contextState: this.ctx ? this.ctx.state : 'uninitialized',
        playbackState: 'error',
        reason: err instanceof Error ? err.message : String(err),
      });
      return false;
    }
  }

  private buildMixerGraph(ctx: AudioContext) {
    const now = ctx.currentTime;

    const masterBus = ctx.createGain();
    this.masterBus = masterBus;
    this.buses.master = masterBus;

    let masterTail: AudioNode = masterBus;

    if (typeof ctx.createBiquadFilter === 'function') {
      try {
        const hpf = ctx.createBiquadFilter();
        hpf.type = 'highpass';
        hpf.frequency.setValueAtTime(32, now);
        hpf.Q.setValueAtTime(0.7, now);
        masterTail.connect(hpf);
        masterTail = hpf;
        this.lowEndGuard = hpf;
      } catch {
        this.lowEndGuard = null;
      }
    }

    if (typeof ctx.createBiquadFilter === 'function') {
      try {
        const airEq = ctx.createBiquadFilter();
        airEq.type = 'highshelf';
        airEq.frequency.setValueAtTime(4200, now);
        airEq.gain.setValueAtTime(1.2, now);
        masterTail.connect(airEq);
        masterTail = airEq;
        this.masterPresenceEq = airEq;
      } catch {
        this.masterPresenceEq = null;
      }
    }

    if (typeof ctx.createDynamicsCompressor === 'function') {
      try {
        const glueComp = ctx.createDynamicsCompressor();
        glueComp.threshold.setValueAtTime(-10, now);
        glueComp.knee.setValueAtTime(10, now);
        glueComp.ratio.setValueAtTime(2.0, now);
        glueComp.attack.setValueAtTime(0.012, now);
        glueComp.release.setValueAtTime(0.14, now);
        masterTail.connect(glueComp);
        masterTail = glueComp;
      } catch {
        // Optional stage
      }
    }

    // Attach DAW Studio DSP (starts in Reference Pure transparent mode unless user enables effects!)
    try {
      const dspIn = ctx.createGain();
      const dspOut = ctx.createGain();
      masterTail.connect(dspIn);
      this.dspStudio.attachGraph(ctx, dspIn, dspOut);
      masterTail = dspOut;
    } catch {
      // Optional stage
    }

    if (typeof ctx.createDynamicsCompressor === 'function') {
      try {
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.setValueAtTime(-1.2, now);
        limiter.knee.setValueAtTime(0, now);
        limiter.ratio.setValueAtTime(20, now);
        limiter.attack.setValueAtTime(0.0015, now);
        limiter.release.setValueAtTime(0.095, now);
        masterTail.connect(limiter);
        masterTail = limiter;
        this.limiter = limiter;
      } catch {
        this.limiter = null;
      }
    }

    // 4x-oversampled transparent true-peak guard (y === x below -1.94 dBFS; catches >0 dBFS attack spikes!)
    const truePeakGuard = createLiveTruePeakGuardNode(ctx, TRANSPARENT_KNEE, LIVE_CEILING);
    if (truePeakGuard) {
      try {
        masterTail.connect(truePeakGuard);
        masterTail = truePeakGuard;
      } catch {
        // Non-fatal fallback
      }
    }

    masterTail.connect(ctx.destination);

    if (typeof ctx.createAnalyser === 'function') {
      try {
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.35;
        masterTail.connect(analyser);
        this.analyserNode = analyser;
        this.analyserData = new Float32Array(analyser.fftSize);
      } catch {
        this.analyserNode = null;
        this.analyserData = null;
      }
    }

    if (typeof ctx.createMediaStreamDestination === 'function') {
      try {
        const mDest = ctx.createMediaStreamDestination();
        masterTail.connect(mDest);
        this.mediaDest = mDest;
      } catch {
        this.mediaDest = null;
      }
    }

    const musicDuck = ctx.createGain();
    musicDuck.gain.setValueAtTime(1, now);
    musicDuck.connect(masterBus);
    this.musicDuckGain = musicDuck;

    const bassDuck = ctx.createGain();
    bassDuck.gain.setValueAtTime(1, now);
    bassDuck.connect(masterBus);
    this.bassDuckGain = bassDuck;

    const envDuck = ctx.createGain();
    envDuck.gain.setValueAtTime(1, now);
    this.envDuckGain = envDuck;

    let worldDest: AudioNode = masterBus;
    if (typeof ctx.createBiquadFilter === 'function') {
      try {
        const wGain = ctx.createGain();
        wGain.gain.setValueAtTime(1.0, now);
        const antiMud = ctx.createBiquadFilter();
        antiMud.type = 'peaking';
        antiMud.frequency.setValueAtTime(220, now);
        antiMud.Q.setValueAtTime(1.0, now);
        antiMud.gain.setValueAtTime(-0.8, now);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(16500, now);
        lp.Q.setValueAtTime(0.65, now);
        const ls = ctx.createBiquadFilter();
        ls.type = 'lowshelf';
        ls.frequency.setValueAtTime(180, now);
        ls.gain.setValueAtTime(1.5, now);
        const hs = ctx.createBiquadFilter();
        hs.type = 'highshelf';
        hs.frequency.setValueAtTime(4200, now);
        hs.gain.setValueAtTime(0.5, now);
        wGain.connect(antiMud).connect(lp).connect(ls).connect(hs).connect(masterBus);
        this.worldBusGain = wGain;
        this.worldAntiMudEq = antiMud;
        this.camLowpass = lp;
        this.camLowShelf = ls;
        this.camHighShelf = hs;
        worldDest = wGain;
      } catch {
        this.worldBusGain = null;
        this.worldAntiMudEq = null;
        this.camLowpass = null;
        this.camLowShelf = null;
        this.camHighShelf = null;
        worldDest = masterBus;
      }
    }
    envDuck.connect(worldDest);

    const busNames: AudioBusName[] = [
      'music',
      'bass',
      'kick',
      'dialogue',
      'player_voice',
      'ally_voice',
      'enemy_voice',
      'boss_voice',
      'crowd_voice',
      'character',
      'boss',
      'movement',
      'weapons',
      'combat',
      'skills',
      'environment',
      'weather',
      'ui',
      'cinematic',
    ];
    for (const name of busNames) {
      const node = ctx.createGain();
      if (name === 'music') {
        node.connect(musicDuck);
      } else if (name === 'bass') {
        node.connect(bassDuck);
      } else if (name === 'environment' || name === 'weather') {
        node.connect(envDuck);
      } else if (name === 'weapons' || name === 'combat' || name === 'movement' || name === 'character') {
        node.connect(worldDest);
      } else {
        node.connect(masterBus);
      }
      this.buses[name] = node;
    }

    if (typeof ctx.addEventListener === 'function') {
      ctx.addEventListener('statechange', () => {
        if (ctx.state === 'running') {
          this.applyBusGains();
          this.appliedPerspective = null;
          this.setCameraPerspective(this.spatial.getCameraPerspective());
          this.assetBank.resetTransientFailures();
        } else if (!this.muted && ctx.state !== 'closed') {
          this.logDiagnostic(
            {
              sourceId: 'AudioContext',
              eventId: 'statechange',
              bufferStatus: 'n/a',
              contextState: ctx.state,
              playbackState: 'blocked',
              reason: `Context entered state '${ctx.state}' unexpectedly; attempting auto-resume`,
            },
            'ctx_statechange',
            1000,
          );
          this.tryResumeContext();
        }
      });
    }
    if (typeof document !== 'undefined' && !this.boundVisHandler) {
      this.boundVisHandler = () => {
        if (!document.hidden && !this.muted) {
          this.lastResumeAttemptMs = 0;
          this.tryResumeContext();
        }
      };
      document.addEventListener('visibilitychange', this.boundVisHandler);
    }
    if (typeof window !== 'undefined' && !this.boundPageShowHandler) {
      this.boundPageShowHandler = () => {
        if (!this.muted) {
          this.lastResumeAttemptMs = 0;
          this.tryResumeContext();
        }
      };
      window.addEventListener('pageshow', this.boundPageShowHandler);
    }

    try {
      this.initNoiseBuffers(ctx);
    } catch {
      // Non-fatal
    }
    try {
      this.initReverbSend(ctx, masterBus);
    } catch {
      this.reverbConvolver = null;
      this.reverbWetGain = null;
      this.reverbDelay = null;
      this.reverbFeedback = null;
    }
    this.applyBusGains();
    this.appliedPerspective = null;
    this.setCameraPerspective(this.spatial.getCameraPerspective());
    this.assetBank.warmCoreSamples(ctx);
  }

  private initNoiseBuffers(ctx: AudioContext) {
    const sr = Math.max(8000, ctx.sampleRate || 44100);
    const len = Math.floor(sr * 1.6);

    const white = ctx.createBuffer(1, len, sr);
    const wData = white.getChannelData(0);
    for (let i = 0; i < len; i++) {
      wData[i] = Math.random() * 2 - 1;
    }
    this.noiseWhite = white;

    const pink = ctx.createBuffer(1, len, sr);
    const pData = pink.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = wData[i];
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      pData[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11));
      b6 = w * 0.115926;
    }
    this.noisePink = pink;

    const brown = ctx.createBuffer(1, len, sr);
    const brData = brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * wData[i]) / 1.02;
      brData[i] = Math.max(-1, Math.min(1, last * 3.4));
    }
    this.noiseBrown = brown;
  }

  private initReverbSend(ctx: AudioContext, dest: AudioNode) {
    if (typeof ctx.createConvolver !== 'function') return;
    const conv = ctx.createConvolver();
    const wet = ctx.createGain();
    wet.gain.setValueAtTime(0.16, ctx.currentTime);
    conv.connect(wet).connect(dest);
    this.reverbConvolver = conv;
    this.reverbWetGain = wet;

    if (typeof ctx.createDelay === 'function') {
      const delay = ctx.createDelay(0.5);
      delay.delayTime.setValueAtTime(0.085, ctx.currentTime);
      const fb = ctx.createGain();
      fb.gain.setValueAtTime(0.18, ctx.currentTime);
      delay.connect(fb).connect(delay);
      delay.connect(wet);
      this.reverbDelay = delay;
      this.reverbFeedback = fb;
    }

    this.setEnvironmentReverb('outdoor');
  }

  private buildImpulseResponse(ctx: AudioContext, env: ReverbEnvironment): AudioBuffer {
    const existing = this.reverbBuffers.get(env);
    if (existing) return existing;

    const cfg = REVERB_ZONE_CONFIG[env] || REVERB_ZONE_CONFIG.outdoor;
    const sr = Math.max(8000, ctx.sampleRate || 44100);
    const len = Math.max(64, Math.floor(sr * Math.min(1.45, cfg.sec)));
    const buf = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const envShape = Math.pow(1 - t, cfg.decay);
        const raw = (Math.random() * 2 - 1) * envShape;
        lp = lp + (raw - lp) * cfg.brightness;
        d[i] = lp * 0.42;
      }
    }
    this.reverbBuffers.set(env, buf);
    return buf;
  }

  public setEnvironmentReverb(env: ReverbEnvironment) {
    this.currentReverbEnv = env;
    if (!this.ctx || !this.reverbConvolver || !this.reverbWetGain) return;
    if (this.settings.soundQuality === 'low') {
      this.reverbWetGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
      return;
    }

    const cfg = REVERB_ZONE_CONFIG[env] || REVERB_ZONE_CONFIG.outdoor;
    const now = this.ctx.currentTime;
    const buf = this.buildImpulseResponse(this.ctx, env);
    if (this.reverbConvolver.buffer !== buf) {
      this.reverbConvolver.buffer = buf;
    }
    const modeBoost = this.settings.outputMode === 'cinema' ? 1.2 : 1.0;
    this.reverbWetGain.gain.setTargetAtTime(safeNum(cfg.wetLevel * modeBoost, 0.14, 0, 0.48), now, 0.25);
    if (this.reverbDelay && this.reverbFeedback) {
      this.reverbDelay.delayTime.setTargetAtTime(safeNum(cfg.delayTime, 0.08, 0.01, 0.45), now, 0.25);
      this.reverbFeedback.gain.setTargetAtTime(safeNum(cfg.feedback, 0.12, 0, 0.18), now, 0.25);
    }
  }

  public getEnvironmentReverb(): ReverbEnvironment {
    return this.currentReverbEnv;
  }

  public applyBusGains() {
    if (!this.ctx || !this.masterBus) return;
    const now = this.ctx.currentTime;
    const s = this.settings;
    const masterVal = this.muted ? 0 : safeNum(s.masterVolume, 0.85, 0, 1) * 0.86;
    this.masterBus.gain.setTargetAtTime(masterVal, now, 0.035);

    const setBus = (name: AudioBusName, val: number) => {
      const node = this.buses[name];
      if (node) node.gain.setTargetAtTime(safeNum(val, 0.5, 0, 1.15), now, 0.05);
    };

    setBus('music', s.dynamicMusic ? s.musicVolume * 0.48 : 0);
    setBus('bass', s.dynamicMusic ? (s.bassVolume ?? 0.78) * Math.max(0.2, s.musicVolume) * 0.55 : 0);
    setBus('kick', s.dynamicMusic ? (s.kickVolume ?? 0.82) * Math.max(0.25, s.musicVolume) * 0.62 : 0);
    setBus('dialogue', Math.min(1.05, s.dialogueVolume * 0.98));
    setBus('player_voice', (s.playerVoiceVolume ?? 0.92) * Math.max(0.35, s.dialogueVolume) * 0.94);
    setBus('ally_voice', (s.allyVoiceVolume ?? 0.82) * Math.max(0.35, s.dialogueVolume) * 0.88);
    setBus('enemy_voice', (s.enemyVoiceVolume ?? 0.78) * Math.max(0.35, s.dialogueVolume) * 0.86);
    setBus('boss_voice', (s.bossVoiceVolume ?? 0.95) * Math.max(0.4, s.bossVolume ?? 0.92) * 0.92);
    setBus('crowd_voice', (s.crowdVoiceVolume ?? 0.64) * Math.max(0.2, s.combatVolume) * 0.58);
    setBus('environment', s.environmentVolume * 0.56);
    setBus('weather', (s.weatherVolume ?? 0.72) * s.environmentVolume * 0.48);
    setBus('character', s.sfxVolume * 0.74);
    setBus('movement', s.sfxVolume * 0.88);
    setBus('boss', (s.bossVolume ?? 0.92) * Math.max(0.35, s.combatVolume) * 0.9);
    setBus('weapons', (s.sfxVolume * 0.5 + s.combatVolume * 0.5) * 0.82);
    setBus('combat', s.combatVolume * 0.92);
    setBus('skills', (s.sfxVolume * 0.45 + s.combatVolume * 0.55) * 0.88);
    setBus('ui', s.sfxVolume * 0.58);
    setBus('cinematic', Math.max(s.sfxVolume, s.combatVolume) * 0.92);
  }

  public getBusNode(bus: AudioBusName): AudioNode | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    return this.buses[bus] || this.masterBus || ctx.destination;
  }

  public getCaptureStream(): MediaStream | null {
    this.ensureContext(true);
    return this.mediaDest ? this.mediaDest.stream : null;
  }

  public getCaptureFeedNode(): AudioNode | null {
    const ctx = this.ensureContext(true);
    if (!ctx) return null;
    return this.limiter || this.masterBus || null;
  }

  public emitSyncTestPulse(): number {
    const ctx = this.ensureContext(true);
    if (!ctx || !this.limiter) return 0;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1000, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);
    osc.connect(g).connect(this.limiter);
    osc.start(now);
    osc.stop(now + 0.06);
    return now;
  }

  public triggerDucking(level = 0.48, holdSec = 0.85) {
    const safeLevel = safeNum(level, 0.5, 0.42, 1.0);
    const safeHold = safeNum(holdSec, 0.75, 0.1, 1.25);
    this.duckTarget = Math.min(this.duckTarget, safeLevel);
    this.duckHoldTimer = Math.min(1.35, Math.max(this.duckHoldTimer, safeHold));
  }

  public triggerKickSidechain(depth = 0.32, _releaseSec = 0.14) {
    if (!this.ctx) return;
    const safeDepth = safeNum(depth, 0.25, 0, 0.52);
    this.bassSidechainDip = Math.max(this.bassSidechainDip, safeDepth);
    this.kickSidechainDip = Math.max(this.kickSidechainDip, safeDepth * 0.35);
  }

  public setWorldGeometry(obstacles: SolidObstacle[], terrainHeightFn: (x: number, z: number) => number) {
    this.cachedObstacles = obstacles;
    this.terrainHeightFn = terrainHeightFn;
  }

  private refreshActiveVoiceSpatialParameters() {
    if (!this.ctx || this.ctx.state === 'closed' || this.activeVoices.length === 0) return;
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowPerf - this.lastVoiceSpatialRefreshMs < 33) return;
    this.lastVoiceSpatialRefreshMs = nowPerf;
    const now = this.ctx.currentTime;
    for (let i = 0; i < this.activeVoices.length; i++) {
      const v = this.activeVoices[i];
      if (!v.worldPos) continue;
      v.distance = Math.hypot(
        v.worldPos.x - this.listenerPos.x,
        v.worldPos.y - this.listenerPos.y,
        v.worldPos.z - this.listenerPos.z,
      );
      // Dynamically update StereoPannerNode fallback slots as the camera turns 360 degrees
      if (v.pooled.stereoPanner && v.pooled.connectedUseStereoPanner) {
        const pan = computeRacingStereoPan(this.listenerPos, this.listenerFwd, this.listenerUp, v.worldPos);
        try {
          v.pooled.stereoPanner.pan.setTargetAtTime(safeNum(pan, 0, -1, 1), now, 0.025);
        } catch {
          // Ignore closed context
        }
      }
    }
  }

  public updateListener(
    pos: { x: number; y: number; z: number },
    forward: { x: number; y: number; z: number },
    up: { x: number; y: number; z: number },
    velocity?: { x: number; y: number; z: number },
  ) {
    const px = safeNum(pos.x, this.listenerPos.x);
    const py = safeNum(pos.y, this.listenerPos.y);
    const pz = safeNum(pos.z, this.listenerPos.z);
    const fx = safeNum(forward.x, this.listenerFwd.x);
    const fy = safeNum(forward.y, this.listenerFwd.y);
    const fz = safeNum(forward.z, this.listenerFwd.z);
    const ux = safeNum(up.x, this.listenerUp.x);
    const uy = safeNum(up.y, this.listenerUp.y);
    const uz = safeNum(up.z, this.listenerUp.z);
    const fLen = Math.hypot(fx, fy, fz);
    const uLen = Math.hypot(ux, uy, uz);
    if (fLen < 1e-4 || uLen < 1e-4) return;

    this.listenerPos.x = px;
    this.listenerPos.y = py;
    this.listenerPos.z = pz;
    this.listenerFwd.x = fx / fLen;
    this.listenerFwd.y = fy / fLen;
    this.listenerFwd.z = fz / fLen;
    this.listenerUp.x = ux / uLen;
    this.listenerUp.y = uy / uLen;
    this.listenerUp.z = uz / uLen;
    if (velocity) {
      this.listenerVel.x = safeNum(velocity.x, 0);
      this.listenerVel.y = safeNum(velocity.y, 0);
      this.listenerVel.z = safeNum(velocity.z, 0);
    }

    if (!this.ctx || this.ctx.state === 'closed') return;
    const l = this.ctx.listener;
    const now = this.ctx.currentTime;
    const snapImmediate = !this.listenerInitialized || this.spatial.wasJustCut();
    this.listenerInitialized = true;
    try {
      if ('positionX' in l && l.positionX) {
        if (snapImmediate) {
          l.positionX.cancelScheduledValues(now);
          l.positionY.cancelScheduledValues(now);
          l.positionZ.cancelScheduledValues(now);
          l.forwardX.cancelScheduledValues(now);
          l.forwardY.cancelScheduledValues(now);
          l.forwardZ.cancelScheduledValues(now);
          l.upX.cancelScheduledValues(now);
          l.upY.cancelScheduledValues(now);
          l.upZ.cancelScheduledValues(now);
          l.positionX.setValueAtTime(px, now);
          l.positionY.setValueAtTime(py, now);
          l.positionZ.setValueAtTime(pz, now);
          l.forwardX.setValueAtTime(this.listenerFwd.x, now);
          l.forwardY.setValueAtTime(this.listenerFwd.y, now);
          l.forwardZ.setValueAtTime(this.listenerFwd.z, now);
          l.upX.setValueAtTime(this.listenerUp.x, now);
          l.upY.setValueAtTime(this.listenerUp.y, now);
          l.upZ.setValueAtTime(this.listenerUp.z, now);
        } else {
          l.positionX.setTargetAtTime(px, now, 0.015);
          l.positionY.setTargetAtTime(py, now, 0.015);
          l.positionZ.setTargetAtTime(pz, now, 0.015);
          l.forwardX.setTargetAtTime(this.listenerFwd.x, now, 0.015);
          l.forwardY.setTargetAtTime(this.listenerFwd.y, now, 0.015);
          l.forwardZ.setTargetAtTime(this.listenerFwd.z, now, 0.015);
          l.upX.setTargetAtTime(this.listenerUp.x, now, 0.015);
          l.upY.setTargetAtTime(this.listenerUp.y, now, 0.015);
          l.upZ.setTargetAtTime(this.listenerUp.z, now, 0.015);
        }
      } else if (typeof (l as unknown as { setPosition?: (...args: number[]) => void }).setPosition === 'function') {
        (l as unknown as { setPosition: (...args: number[]) => void }).setPosition(px, py, pz);
        (l as unknown as { setOrientation?: (...args: number[]) => void }).setOrientation?.(
          this.listenerFwd.x,
          this.listenerFwd.y,
          this.listenerFwd.z,
          this.listenerUp.x,
          this.listenerUp.y,
          this.listenerUp.z,
        );
      }
      this.refreshActiveVoiceSpatialParameters();
    } catch (err) {
      this.logDiagnostic(
        {
          sourceId: 'AudioListener',
          eventId: 'updateListener',
          bufferStatus: 'n/a',
          contextState: this.ctx.state,
          playbackState: 'error',
          reason: err instanceof Error ? err.message : String(err),
        },
        'listener_err',
        2000,
      );
    }
  }

  public getLivePeakDb(): number {
    if (!this.analyserNode || !this.analyserData) return this.lastHealthCheckPeakDb;
    try {
      this.analyserNode.getFloatTimeDomainData(this.analyserData as Float32Array<ArrayBuffer>);
      let peak = 0;
      let sumSq = 0;
      for (let i = 0; i < this.analyserData.length; i++) {
        const s = this.analyserData[i];
        const a = Math.abs(s);
        if (a > peak) peak = a;
        sumSq += s * s;
      }
      const rms = Math.sqrt(sumSq / Math.max(1, this.analyserData.length));
      this.lastHealthCheckPeakDb = peak > 1e-6 ? Math.max(-100, 20 * Math.log10(peak)) : -100;
      this.lastHealthCheckRmsDb = rms > 1e-6 ? Math.max(-100, 20 * Math.log10(rms)) : -100;
    } catch {
      // Ignore analyser errors in minimal environments
    }
    return this.lastHealthCheckPeakDb;
  }

  public getAudioHealth(): AudioHealthSnapshot {
    this.getLivePeakDb();
    return {
      contextState: this.ctx ? this.ctx.state : 'uninitialized',
      muted: this.muted,
      unlocked: this.isUnlocked(),
      sampleRate: this.ctx?.sampleRate || 44100,
      livePeakDb: Math.round(this.lastHealthCheckPeakDb * 10) / 10,
      liveRmsDb: Math.round(this.lastHealthCheckRmsDb * 10) / 10,
      activeVoices: this.activeVoices.length,
      maxVoices: this.getMaxVoices(),
      masterVolume: this.settings.masterVolume,
      cameraPerspective: this.spatial.getCameraPerspective(),
      hasAnalyser: Boolean(this.analyserNode),
      hasMediaDest: Boolean(this.mediaDest),
      hasLimiter: Boolean(this.limiter),
      diagnosticErrorCount: this.totalDiagnosticErrors,
    };
  }

  public getDebugSnapshot(camera?: THREE.Camera): AudioDebugSnapshot {
    const camPos = { x: this.listenerPos.x, y: this.listenerPos.y, z: this.listenerPos.z };
    const camFwd = { x: this.listenerFwd.x, y: this.listenerFwd.y, z: this.listenerFwd.z };
    const camUp = { x: this.listenerUp.x, y: this.listenerUp.y, z: this.listenerUp.z };

    if (camera) {
      camera.updateMatrixWorld(true);
      camera.getWorldPosition(this._debugCamPos);
      camera.getWorldQuaternion(this._debugCamQuat);
      this._debugCamFwd.set(0, 0, -1).applyQuaternion(this._debugCamQuat).normalize();
      this._debugCamUp.set(0, 1, 0).applyQuaternion(this._debugCamQuat).normalize();
      camPos.x = this._debugCamPos.x;
      camPos.y = this._debugCamPos.y;
      camPos.z = this._debugCamPos.z;
      camFwd.x = this._debugCamFwd.x;
      camFwd.y = this._debugCamFwd.y;
      camFwd.z = this._debugCamFwd.z;
      camUp.x = this._debugCamUp.x;
      camUp.y = this._debugCamUp.y;
      camUp.z = this._debugCamUp.z;
    }

    const posDelta = Math.hypot(
      camPos.x - this.listenerPos.x,
      camPos.y - this.listenerPos.y,
      camPos.z - this.listenerPos.z,
    );
    const fwdDot =
      camFwd.x * this.listenerFwd.x + camFwd.y * this.listenerFwd.y + camFwd.z * this.listenerFwd.z;

    const sources: SpatialDebugSourceSnapshot[] = [];
    for (let i = 0; i < this.activeVoices.length; i++) {
      const v = this.activeVoices[i];
      if (!v.worldPos) continue;
      const cls = classifyAudioDirection(this.listenerPos, this.listenerFwd, this.listenerUp, v.worldPos);
      const dist = Math.hypot(
        v.worldPos.x - this.listenerPos.x,
        v.worldPos.y - this.listenerPos.y,
        v.worldPos.z - this.listenerPos.z,
      );
      sources.push({
        id: v.id,
        sourceId: v.sourceId,
        eventId: v.eventId,
        category: v.category,
        worldPos: { x: v.worldPos.x, y: v.worldPos.y, z: v.worldPos.z },
        distance: Math.round(dist * 10) / 10,
        state: v.releasing ? 'releasing' : v.liveNodes.size > 0 ? 'playing' : 'playing',
        gain: Math.round(v.gainEstimate * 100) / 100,
        pan: Math.round(cls.pan * 100) / 100,
        direction: cls.direction,
        band: v.band,
        occlusion: Math.round(v.occlusion * 100) / 100,
      });
    }

    const spStats = this.spatial.getStats();
    return {
      enabled: this.debugAudioEnabled,
      contextState: this.ctx ? this.ctx.state : 'uninitialized',
      muted: this.muted,
      unlocked: this.isUnlocked(),
      cameraPos: camPos,
      cameraFwd: camFwd,
      cameraUp: camUp,
      listenerPos: { ...this.listenerPos },
      listenerFwd: { ...this.listenerFwd },
      listenerUp: { ...this.listenerUp },
      listenerPositionDelta: Math.round(posDelta * 1000) / 1000,
      listenerForwardDot: Math.round(fwdDot * 10000) / 10000,
      activeVoices: this.activeVoices.length,
      maxVoices: this.getMaxVoices(),
      pooledPannersInUse: spStats.pooledPannersInUse,
      pooledPannersTotal: spStats.pooledPannersTotal,
      activeSources: sources,
      errorLogs: this.diagnosticLogs.slice(-24).reverse(),
      totalErrors: this.totalDiagnosticErrors,
    };
  }

  public stepFrame(realDt: number, hints?: { speechActive?: boolean; intenseCombat?: boolean }) {
    const dt = safeNum(realDt, 0.016, 0.001, 0.15);
    this.spatial.beginFrame();

    if (
      this.userHasInteracted &&
      this.ctx &&
      !this.muted &&
      this.ctx.state !== 'running' &&
      this.ctx.state !== 'closed'
    ) {
      this.tryResumeContext();
    }

    // 1. Prune expired voices cleanly WITHOUT ever interrupting voices whose tracked AudioNodes are still playing!
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let expired: ActiveVoice[] | null = null;
    for (let i = 0; i < this.activeVoices.length; i++) {
      const v = this.activeVoices[i];
      const timerDone = nowPerf >= v.expiresAt;
      const nodesDone = v.liveNodes.size === 0 || nowPerf >= v.maxStopPerfMs;
      if (timerDone && nodesDone) {
        if (!expired) expired = [];
        expired.push(v);
      }
    }
    if (expired) {
      for (let i = 0; i < expired.length; i++) {
        try {
          expired[i].cleanup(false);
        } catch {
          const remIdx = this.activeVoices.indexOf(expired[i]);
          if (remIdx >= 0) this.activeVoices.splice(remIdx, 1);
        }
      }
    }

    // 2. Smooth sidechain / dialogue / boss-roar ducking recovery
    if (this.duckHoldTimer > 0) {
      this.duckHoldTimer -= dt;
      if (this.duckHoldTimer <= 0) {
        this.duckHoldTimer = 0;
        this.duckTarget = 1.0;
      }
    }
    this.duckCurrent += (this.duckTarget - this.duckCurrent) * Math.min(1, dt * 8.5);
    this.duckCurrent = safeNum(this.duckCurrent, 1.0, 0.42, 1.0);
    this.kickSidechainDip = Math.max(0, this.kickSidechainDip - dt * 3.8);
    this.bassSidechainDip = Math.max(0, this.bassSidechainDip - dt * 5.2);

    if (this.ctx && this.ctx.state === 'running') {
      const t = this.ctx.currentTime;
      const musicVal = safeNum(this.duckCurrent * (1 - this.kickSidechainDip), 1.0, 0.35, 1.0);
      const bassVal = safeNum(1 - this.bassSidechainDip, 1.0, 0.38, 1.0);
      const envVal = safeNum(0.5 + this.duckCurrent * 0.5, 1.0, 0.55, 1.0);
      if (this.musicDuckGain) this.musicDuckGain.gain.setTargetAtTime(musicVal, t, 0.045);
      if (this.bassDuckGain) this.bassDuckGain.gain.setTargetAtTime(bassVal, t, 0.035);
      if (this.envDuckGain) this.envDuckGain.gain.setTargetAtTime(envVal, t, 0.06);
      this.dspStudio.update(dt, {
        speechActive: hints?.speechActive ?? this.duckCurrent < 0.92,
        intenseCombat: hints?.intenseCombat ?? this.activeVoices.length >= 10,
      });
    }
  }

  public canTrigger(throttleKey: string, minIntervalMs: number): boolean {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.cooldownMap.get(throttleKey) || 0;
    if (now - prev < minIntervalMs) {
      this.throttledCount++;
      return false;
    }
    this.cooldownMap.set(throttleKey, now);
    return true;
  }

  public getMaxVoices(): number {
    return QUALITY_VOICE_CAPS[this.settings.soundQuality] || 40;
  }

  public getActiveVoiceCount(): number {
    return this.activeVoices.length;
  }

  public getDuckLevel(): number {
    return this.duckCurrent;
  }

  private computeOcclusion(worldPos: { x: number; y: number; z: number }, distance: number): number {
    const occ = this.spatial.computeOcclusionCached(
      this.listenerPos,
      worldPos,
      distance,
      this.cachedObstacles,
      this.terrainHeightFn,
      this.settings.soundQuality,
    );
    if (occ > 0.15) this.occludedCount++;
    return occ;
  }

  public allocateRoute(
    bus: AudioBusName,
    durationSec: number,
    opts?: SpatialEmitOptions,
  ): AllocatedRoute | null {
    const sourceId = opts?.sourceId || bus;
    const eventId = opts?.eventId || opts?.throttleKey || bus;
    if (this.muted) return null;

    const ctx = this.ensureContext();
    if (!ctx) {
      if (this.userHasInteracted) {
        this.logDiagnostic(
          {
            sourceId,
            eventId,
            bufferStatus: 'n/a',
            contextState: 'uninitialized',
            playbackState: 'blocked',
            reason: 'AudioContext unavailable during allocateRoute',
          },
          `noctx_${bus}`,
          2000,
        );
      }
      return null;
    }

    if (ctx.state !== 'running') {
      if (this.userHasInteracted && ctx.state !== 'closed') {
        void this.tryResumeContext();
        this.logDiagnostic(
          {
            sourceId,
            eventId,
            bufferStatus: 'n/a',
            contextState: ctx.state,
            playbackState: 'blocked',
            reason: `AudioContext state is '${ctx.state}'`,
          },
          `ctxnotrun_${ctx.state}`,
          2000,
        );
      }
    }

    if (ctx.state === 'closed') {
      this.logDiagnostic(
        {
          sourceId,
          eventId,
          bufferStatus: 'n/a',
          contextState: 'closed',
          playbackState: 'dropped',
          reason: 'AudioContext closed before route allocation',
        },
        'ctx_closed',
        1500,
      );
      return null;
    }

    const busNode = this.getBusNode(bus);
    if (!busNode) return null;

    const category: SpatialSoundCategory = opts?.category || inferSpatialCategory(bus);
    const profile = SPATIAL_ATTENUATION_PROFILES[category];
    const qualityMaxDist = QUALITY_MAX_DIST[this.settings.soundQuality] || 118;
    const maxDist = Math.max(
      profile.refDistance + 4,
      opts?.maxDistance ?? Math.max(profile.maxDistance, bus === 'boss' ? 220 : Math.min(profile.maxDistance, qualityMaxDist * 1.35)),
    );

    let distance = 0;
    let dopplerScale = safeNum(opts?.pitchScale ?? 1.0, 1.0, 0.5, 2.0);
    let occlusion = 0;
    let band: DistanceBand = 'near';
    const validWorldPos =
      opts?.worldPos &&
      Number.isFinite(opts.worldPos.x) &&
      Number.isFinite(opts.worldPos.y) &&
      Number.isFinite(opts.worldPos.z)
        ? { x: opts.worldPos.x, y: opts.worldPos.y, z: opts.worldPos.z }
        : undefined;

    if (validWorldPos) {
      const dx = validWorldPos.x - this.listenerPos.x;
      const dy = validWorldPos.y - this.listenerPos.y;
      const dz = validWorldPos.z - this.listenerPos.z;
      distance = safeNum(Math.hypot(dx, dy, dz), 0, 0, 2000);
      band = classifyDistanceBand(distance, maxDist, profile.refDistance);
      if (!opts?.bypassCulling && band === 'out_of_range') {
        this.culledCount++;
        return null;
      }

      if (opts?.velocity && distance > 1.5) {
        const vx = safeNum(opts.velocity.x, 0);
        const vy = safeNum(opts.velocity.y, 0);
        const vz = safeNum(opts.velocity.z, 0);
        const persp = CAMERA_ACOUSTIC_PERSPECTIVES[this.spatial.getCameraPerspective()] || CAMERA_ACOUSTIC_PERSPECTIVES.manual;
        dopplerScale *= computeRacingDopplerPitch(
          dx,
          dy,
          dz,
          distance,
          vx - this.listenerVel.x,
          vy - this.listenerVel.y,
          vz - this.listenerVel.z,
          this.spatial.isDopplerSuppressed(),
          persp.dopplerFactor,
        );
      }

      occlusion = safeNum(this.computeOcclusion(validWorldPos, distance), 0, 0, 0.85);
    }

    const rawPriority = opts?.priority ?? profile.defaultPriority;
    let priority = rawPriority;
    if (validWorldPos && !opts?.bypassCulling) {
      if (distance <= 22) {
        priority = Math.min(10, rawPriority + 1);
      } else if (distance > 155) {
        priority = Math.max(1, rawPriority - (category === 'boss' ? 2 : 5));
      } else if (distance > 105) {
        priority = Math.max(1, rawPriority - (category === 'boss' ? 2 : 4));
      } else if (distance > 65) {
        priority = Math.max(1, rawPriority - (category === 'boss' ? 1 : 2));
      }
    }

    if (opts?.throttleKey && !this.canTrigger(opts.throttleKey, opts.throttleMs ?? 45)) {
      return null;
    }

    // Battlefield Audio Priority: per-category concurrency cap (near-field combat gets reserved headroom)
    if (!opts?.bypassCulling && !this.spatial.canAcceptCategory(category, priority, this.settings.soundQuality, distance)) {
      this.culledCount++;
      return null;
    }

    // Active Playback Protection & Smart Distance-Weighted Voice Stealing
    const maxVoices = this.getMaxVoices();
    this.spatial.setPoolLimit(Math.max(84, maxVoices * 2 + 36));
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (this.activeVoices.length >= maxVoices) {
      let victimIdx = -1;
      let lowestScore = Infinity;
      for (let i = 0; i < this.activeVoices.length; i++) {
        const v = this.activeVoices[i];
        const ageMs = nowPerf - v.startedAt;
        // Protect fresh attack transients (<95ms) and close-range voices, penalize far background voices
        const freshBonus = ageMs < 95 ? 4.5 : 0;
        const nearBonus = v.distance < 22 ? 3.5 : 0;
        const farPenalty = Math.min(9.0, v.distance * 0.065);
        const score = v.priority * 2.5 + freshBonus + nearBonus - farPenalty - ageMs * 0.0015;
        if (score < lowestScore) {
          lowestScore = score;
          victimIdx = i;
        }
      }
      const victim = victimIdx >= 0 ? this.activeVoices[victimIdx] : null;
      const victimAgeMs = victim ? nowPerf - victim.startedAt : 0;
      const nearOverFarSteal = Boolean(victim && validWorldPos && distance < 36 && victim.distance > 68);
      const canSteal =
        victim &&
        (nearOverFarSteal ||
          priority > victim.priority ||
          (priority === victim.priority && victimAgeMs >= 95 && victim.priority < 9));
      if (victim && (canSteal || opts?.bypassCulling)) {
        try {
          victim.cleanup(true);
        } catch {
          const remIdx = this.activeVoices.indexOf(victim);
          if (remIdx >= 0) this.activeVoices.splice(remIdx, 1);
        }
        this.stolenCount++;
      } else {
        this.culledCount++;
        return null;
      }
    }

    const lod: AudioLodLevel =
      band === 'near' ? 'near' : band === 'mid' ? 'mid' : 'far';
    const now = ctx.currentTime;

    const useSpatialPanner = Boolean(this.settings.spatialAudio && validWorldPos && typeof ctx.createPanner === 'function');
    const useStereoPannerFallback = Boolean(!useSpatialPanner && this.settings.spatialAudio && validWorldPos && typeof ctx.createStereoPanner === 'function');
    const maxHrtfSlots =
      this.settings.soundQuality === 'low' || this.settings.outputMode === 'stereo'
        ? 0
        : this.settings.soundQuality === 'medium'
          ? 6
          : this.settings.soundQuality === 'high'
            ? 8
            : 10;
    const useHrtf =
      useSpatialPanner &&
      maxHrtfSlots > 0 &&
      distance <= 34 &&
      (priority >= 6 || category === 'boss' || category === 'explosion' || category === 'skill' || category === 'weapon');

    const sendAmt = safeNum(
      opts?.reverbSend ?? (band === 'very_far' ? profile.defaultReverbSend * 0.45 : profile.defaultReverbSend),
      0.16,
      0,
      0.55,
    );
    const useReverb = Boolean(sendAmt > 0.02 && this.reverbConvolver && this.settings.soundQuality !== 'low');
    const useDelay = Boolean(
      useReverb &&
      this.reverbDelay &&
      (this.currentReverbEnv === 'mountain' ||
        this.currentReverbEnv === 'coliseum' ||
        this.currentReverbEnv === 'fortress' ||
        this.currentReverbEnv === 'cave' ||
        this.currentReverbEnv === 'temple'),
    );

    const pooled = this.spatial.acquireChain(
      ctx,
      category,
      useSpatialPanner,
      useHrtf,
      busNode,
      this.reverbConvolver,
      this.reverbDelay,
      useReverb,
      useDelay,
      useStereoPannerFallback,
      maxHrtfSlots,
    );
    if (!pooled) {
      this.culledCount++;
      this.logDiagnostic(
        {
          sourceId,
          eventId,
          bufferStatus: 'n/a',
          contextState: ctx.state,
          playbackState: 'culled',
          reason: 'All pooled spatial chains currently active (protected from mid-playback overwrite)',
        },
        'pool_saturated',
        1200,
      );
      return null;
    }

    const baseGain =
      occlusion > 0.08
        ? safeNum(1 - occlusion * 0.44, 0.85, 0.34, 1.0)
        : 1.0;

    const proximityBoost =
      validWorldPos &&
      (category === 'explosion' || category === 'boss' || category === 'combat' || category === 'skill')
        ? computeNearFieldProximityGain(distance, 12)
        : 1.0;

    const appliedInputGain = !useSpatialPanner && distance > 0
      ? safeNum(baseGain * computeRacingDistanceGain(distance) * proximityBoost, 0.5, 0.05, 1.15)
      : safeNum(baseGain * proximityBoost, baseGain, 0.25, 1.15);

    pooled.input.gain.cancelScheduledValues(now);
    pooled.input.gain.setValueAtTime(appliedInputGain, now);

    if (pooled.filter) {
      const persp = CAMERA_ACOUSTIC_PERSPECTIVES[this.spatial.getCameraPerspective()] || CAMERA_ACOUSTIC_PERSPECTIVES.manual;
      const nearHz =
        category === 'boss' || category === 'explosion' || category === 'skill'
          ? Math.max(10500, persp.airNearHz)
          : persp.airNearHz;
      const cutoffHz = validWorldPos
        ? computeRacingAirCutoffHz(distance, nearHz, persp.airFarHz, occlusion)
        : nearHz;
      pooled.filter.frequency.cancelScheduledValues(now);
      pooled.filter.frequency.setValueAtTime(safeNum(cutoffHz, 7500, 380, 18000), now);
    }

    if (useSpatialPanner && pooled.panner && validWorldPos) {
      const panner = pooled.panner;
      panner.distanceModel = profile.distanceModel;
      panner.refDistance = safeNum(profile.refDistance, 6.5, 1, 50);
      panner.maxDistance = safeNum(maxDist, 120, 12, 600);
      const modeRolloff = this.settings.outputMode === 'cinema' ? 0.86 : 1.0;
      panner.rolloffFactor = safeNum(profile.rolloffFactor * modeRolloff, 1.0, 0.25, 3.0);
      panner.coneInnerAngle = profile.coneInnerAngle;
      panner.coneOuterAngle = profile.coneOuterAngle;
      panner.coneOuterGain = profile.coneOuterGain;
      if ('positionX' in panner && panner.positionX) {
        panner.positionX.cancelScheduledValues(now);
        panner.positionY.cancelScheduledValues(now);
        panner.positionZ.cancelScheduledValues(now);
        panner.positionX.setValueAtTime(validWorldPos.x, now);
        panner.positionY.setValueAtTime(validWorldPos.y, now);
        panner.positionZ.setValueAtTime(validWorldPos.z, now);
      } else if (typeof (panner as unknown as { setPosition?: (...args: number[]) => void }).setPosition === 'function') {
        (panner as unknown as { setPosition: (...args: number[]) => void }).setPosition(
          validWorldPos.x,
          validWorldPos.y,
          validWorldPos.z,
        );
      }
    } else if (useStereoPannerFallback && pooled.stereoPanner && validWorldPos) {
      const pan = computeRacingStereoPan(this.listenerPos, this.listenerFwd, this.listenerUp, validWorldPos);
      pooled.stereoPanner.pan.cancelScheduledValues(now);
      pooled.stereoPanner.pan.setValueAtTime(safeNum(pan, 0, -1, 1), now);
    }

    if (useReverb && pooled.reverbSendGain) {
      pooled.reverbSendGain.gain.cancelScheduledValues(now);
      pooled.reverbSendGain.gain.setValueAtTime(sendAmt, now);
    }

    const voiceId = this.voiceSeq++;
    const safeDurSec = safeNum(durationSec, 0.5, 0.12, 8.0);
    const tailMarginMs =
      bus === 'movement' || bus === 'character'
        ? 480
        : bus === 'skills' || bus === 'cinematic'
          ? 460
          : 380;
    const baseExpiry = nowPerf + Math.max(0.45, safeDurSec) * 1000 + tailMarginMs;

    const voiceRecord: ActiveVoice = {
      id: voiceId,
      bus,
      category,
      sourceId,
      eventId,
      priority,
      startedAt: nowPerf,
      expiresAt: baseExpiry,
      maxStopPerfMs: baseExpiry,
      liveNodes: new Set(),
      worldPos: validWorldPos,
      gainEstimate: appliedInputGain * (validWorldPos ? computeRacingDistanceGain(distance) : 1.0),
      distance,
      band,
      occlusion,
      pooled,
      releasing: false,
      cleanup: () => {},
    };

    let released = false;
    const release = (softFade = false) => {
      if (released) return;
      released = true;
      voiceRecord.releasing = true;
      this.spatial.releaseChain(pooled, softFade);
      const idx = this.activeVoices.findIndex((v) => v.id === voiceId);
      if (idx >= 0) this.activeVoices.splice(idx, 1);
    };
    voiceRecord.cleanup = release;
    this.activeVoices.push(voiceRecord);

    const trackNode = (node: AudioScheduledSourceNode, stopAfterSec = safeDurSec) => {
      if (released) return;
      const curNow = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const safeStop = Math.max(0.05, Math.min(12.0, Number.isFinite(stopAfterSec) ? stopAfterSec : safeDurSec));
      const nodeEndMs = curNow + safeStop * 1000 + 120;
      if (nodeEndMs > voiceRecord.maxStopPerfMs) {
        voiceRecord.maxStopPerfMs = nodeEndMs;
      }
      if (nodeEndMs > voiceRecord.expiresAt) {
        voiceRecord.expiresAt = nodeEndMs;
      }
      voiceRecord.liveNodes.add(node);
      this.spatial.markNodeStarted(pooled, safeStop);

      const prevOnEnded = node.onended;
      let handled = false;
      node.onended = (ev: Event) => {
        if (handled) return;
        handled = true;
        voiceRecord.liveNodes.delete(node);
        this.spatial.markNodeEnded(pooled);
        if (typeof prevOnEnded === 'function') {
          try {
            prevOnEnded.call(node, ev);
          } catch {
            // Preserve pooled lifecycle even if user callback throws
          }
        }
        // Release voice promptly once all active sources inside it finish naturally
        if (voiceRecord.liveNodes.size === 0 && !released) {
          release(false);
        }
      };
    };

    const updateWorldPos = (pos: { x: number; y: number; z: number }) => {
      if (released || !pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y) || !Number.isFinite(pos.z)) return;
      voiceRecord.worldPos = { x: pos.x, y: pos.y, z: pos.z };
      if (!this.ctx || this.ctx.state === 'closed') return;
      const t = this.ctx.currentTime;
      if (useSpatialPanner && pooled.panner) {
        if ('positionX' in pooled.panner && pooled.panner.positionX) {
          pooled.panner.positionX.setTargetAtTime(pos.x, t, 0.02);
          pooled.panner.positionY.setTargetAtTime(pos.y, t, 0.02);
          pooled.panner.positionZ.setTargetAtTime(pos.z, t, 0.02);
        } else if (typeof (pooled.panner as unknown as { setPosition?: (...args: number[]) => void }).setPosition === 'function') {
          (pooled.panner as unknown as { setPosition: (...args: number[]) => void }).setPosition(pos.x, pos.y, pos.z);
        }
      } else if (useStereoPannerFallback && pooled.stereoPanner) {
        const pan = computeRacingStereoPan(this.listenerPos, this.listenerFwd, this.listenerUp, pos);
        pooled.stereoPanner.pan.setTargetAtTime(safeNum(pan, 0, -1, 1), t, 0.02);
      }
    };

    return {
      ctx,
      now,
      input: pooled.input,
      lod,
      band,
      category,
      distance,
      dopplerScale,
      occlusion,
      voiceId,
      trackNode,
      updateWorldPos,
      release,
    };
  }

  public dispose() {
    this.clearUnlockRecoveryTimer();
    while (this.activeVoices.length > 0) {
      const v = this.activeVoices.pop();
      if (!v) continue;
      try {
        v.cleanup(true);
      } catch {
        // Ignore cleanup errors
      }
    }
    this.cooldownMap.clear();
    this.reverbBuffers.clear();
    this.noiseWhite = null;
    this.noisePink = null;
    this.noiseBrown = null;

    if (this.boundVisHandler && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.boundVisHandler);
      this.boundVisHandler = null;
    }
    if (this.boundPageShowHandler && typeof window !== 'undefined') {
      window.removeEventListener('pageshow', this.boundPageShowHandler);
      this.boundPageShowHandler = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.spatial.dispose();
    this.dspStudio.dispose();
    this.attachedCamera = null;
    this.assetBank.dispose();
    this.masterBus = null;
    this.lowEndGuard = null;
    this.masterPresenceEq = null;
    this.limiter = null;
    this.analyserNode = null;
    this.analyserData = null;
    this.mediaDest = null;
    this.musicDuckGain = null;
    this.bassDuckGain = null;
    this.envDuckGain = null;
    this.worldAntiMudEq = null;
    this.camLowpass = null;
    this.camLowShelf = null;
    this.camHighShelf = null;
    this.worldBusGain = null;
    this.reverbConvolver = null;
    this.reverbWetGain = null;
    this.reverbDelay = null;
    this.reverbFeedback = null;
    this.appliedPerspective = null;
    this.listenerInitialized = false;
    this.buses = {};
  }
}
