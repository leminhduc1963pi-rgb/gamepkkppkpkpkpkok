import { AudioAssetBank } from './AudioAssetBank';
import {
  AudioBusName,
  AudioLodLevel,
  AudioSettings,
  DEFAULT_AUDIO_SETTINGS,
  ReverbEnvironment,
  SoundQuality,
  SpatialEmitOptions,
} from './AudioTypes';
import { SolidObstacle } from './environment';

const SETTINGS_STORAGE_KEY = 'omega_audio_settings_v1';

const finiteOr = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

const clampFinite = (v: number, min: number, max: number, fallback: number): number =>
  Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;

const isFiniteVec3 = (v: { x: number; y: number; z: number } | undefined | null): v is { x: number; y: number; z: number } =>
  Boolean(v && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z));

const QUALITY_VOICE_CAPS: Record<SoundQuality, number> = {
  low: 18,
  medium: 28,
  high: 40,
  ultra: 52,
};

const QUALITY_MAX_DIST: Record<SoundQuality, number> = {
  low: 75,
  medium: 95,
  high: 118,
  ultra: 140,
};

export interface ActiveVoice {
  id: number;
  bus: AudioBusName;
  priority: number;
  startedAt: number;
  expiresAt: number;
  cleanup: () => void;
}

export interface AllocatedRoute {
  ctx: AudioContext;
  now: number;
  input: AudioNode;
  lod: AudioLodLevel;
  distance: number;
  dopplerScale: number;
  occlusion: number;
  voiceId: number;
  release: () => void;
}

export class AudioMixer {
  public ctx: AudioContext | null = null;
  public muted = false;
  public settings: AudioSettings;

  public readonly assetBank = new AudioAssetBank();
  private masterBus: GainNode | null = null;
  private lowEndGuard: BiquadFilterNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private mediaDest: MediaStreamAudioDestinationNode | null = null;
  private buses: Partial<Record<AudioBusName, GainNode>> = {};
  private musicDuckGain: GainNode | null = null;
  private bassDuckGain: GainNode | null = null;
  private envDuckGain: GainNode | null = null;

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
  private cachedObstacles: SolidObstacle[] = [];
  private terrainHeightFn: ((x: number, z: number) => number) | null = null;

  // Voice Budget, Throttling & Telemetry
  private voiceSeq = 1;
  private activeVoices: ActiveVoice[] = [];
  private cooldownMap = new Map<string, number>();
  private duckTarget = 1.0;
  private duckCurrent = 1.0;
  private duckHoldTimer = 0;

  // Stability, Auto-Resume & Self-Healing Master Guard
  private userInteracted = false;
  private masterAnalyser: AnalyserNode | null = null;
  private analyserProbeBuf: Float32Array | null = null;
  private healthCheckAccum = 0;
  private lastRecoveryAt = 0;
  private lifecycleBound = false;

  public culledCount = 0;
  public throttledCount = 0;
  public stolenCount = 0;
  public occludedCount = 0;

  constructor(initialSettings?: Partial<AudioSettings>) {
    this.settings = this.sanitizeSettings({ ...this.loadSettings(), ...initialSettings });
    this.bindLifecycleListeners();
  }

  private sanitizeSettings(raw: Partial<AudioSettings>): AudioSettings {
    const d = DEFAULT_AUDIO_SETTINGS;
    return {
      ...d,
      ...raw,
      masterVolume: clampFinite(finiteOr(raw.masterVolume, d.masterVolume), 0, 1, d.masterVolume),
      musicVolume: clampFinite(finiteOr(raw.musicVolume, d.musicVolume), 0, 1, d.musicVolume),
      bassVolume: clampFinite(finiteOr(raw.bassVolume, d.bassVolume), 0, 1, d.bassVolume),
      kickVolume: clampFinite(finiteOr(raw.kickVolume, d.kickVolume), 0, 1, d.kickVolume),
      sfxVolume: clampFinite(finiteOr(raw.sfxVolume, d.sfxVolume), 0, 1, d.sfxVolume),
      bossVolume: clampFinite(finiteOr(raw.bossVolume, d.bossVolume), 0, 1, d.bossVolume),
      dialogueVolume: clampFinite(finiteOr(raw.dialogueVolume, d.dialogueVolume), 0, 1, d.dialogueVolume),
      playerVoiceVolume: clampFinite(finiteOr(raw.playerVoiceVolume, d.playerVoiceVolume ?? 0.92), 0, 1, 0.92),
      allyVoiceVolume: clampFinite(finiteOr(raw.allyVoiceVolume, d.allyVoiceVolume ?? 0.82), 0, 1, 0.82),
      enemyVoiceVolume: clampFinite(finiteOr(raw.enemyVoiceVolume, d.enemyVoiceVolume ?? 0.78), 0, 1, 0.78),
      bossVoiceVolume: clampFinite(finiteOr(raw.bossVoiceVolume, d.bossVoiceVolume ?? 0.95), 0, 1, 0.95),
      crowdVoiceVolume: clampFinite(finiteOr(raw.crowdVoiceVolume, d.crowdVoiceVolume ?? 0.64), 0, 1, 0.64),
      environmentVolume: clampFinite(finiteOr(raw.environmentVolume, d.environmentVolume), 0, 1, d.environmentVolume),
      weatherVolume: clampFinite(finiteOr(raw.weatherVolume, d.weatherVolume), 0, 1, d.weatherVolume),
      combatVolume: clampFinite(finiteOr(raw.combatVolume, d.combatVolume), 0, 1, d.combatVolume),
    };
  }

  private onLifecycleResume = () => {
    if (this.muted || !this.userInteracted || !this.ctx) return;
    const state = this.ctx.state as string;
    if (state === 'suspended' || state === 'interrupted') {
      this.ctx.resume().catch(() => {});
    }
  };

  private bindLifecycleListeners() {
    if (this.lifecycleBound || typeof window === 'undefined') return;
    this.lifecycleBound = true;
    window.addEventListener('focus', this.onLifecycleResume);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onLifecycleResume);
    }
  }

  private unbindLifecycleListeners() {
    if (!this.lifecycleBound || typeof window === 'undefined') return;
    this.lifecycleBound = false;
    window.removeEventListener('focus', this.onLifecycleResume);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onLifecycleResume);
    }
  }

  private loadSettings(): AudioSettings {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_AUDIO_SETTINGS };
    }
    try {
      const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_AUDIO_SETTINGS };
      const parsed = JSON.parse(raw) as Partial<AudioSettings>;
      return this.sanitizeSettings(parsed);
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
    this.settings = this.sanitizeSettings({ ...this.settings, ...patch });
    this.saveSettings();
    this.applyBusGains();
  }

  public setMuted(muted: boolean) {
    this.muted = Boolean(muted);
    if (!this.muted && this.ctx) {
      const state = this.ctx.state as string;
      if (state === 'suspended' || state === 'interrupted') {
        this.ctx.resume().catch(() => {});
      }
    }
    this.applyBusGains();
  }

  public ensureContext(): AudioContext | null {
    if (this.muted && !this.ctx) return null;
    if (!this.ctx && typeof globalThis !== 'undefined') {
      const g = globalThis as unknown as {
        AudioContext?: typeof AudioContext;
        webkitAudioContext?: typeof AudioContext;
      };
      const AudioCtx = g.AudioContext || g.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.ctx.onstatechange = () => {
          if (!this.ctx) return;
          if (this.ctx.state === 'running') {
            this.userInteracted = true;
            this.applyBusGains();
          } else if (!this.muted && this.userInteracted && ((this.ctx.state as string) === 'suspended' || (this.ctx.state as string) === 'interrupted')) {
            this.ctx.resume().catch(() => {});
          }
        };
        this.buildMixerGraph(this.ctx);
      }
    }
    if (this.ctx && !this.muted) {
      const state = this.ctx.state as string;
      if (state === 'running') {
        this.userInteracted = true;
      } else if (state === 'suspended' || state === 'interrupted') {
        this.ctx.resume().catch(() => {});
      }
    }
    return this.ctx;
  }

  public unlock(): boolean {
    this.userInteracted = true;
    if (this.muted) return false;
    const ctx = this.ensureContext();
    if (!ctx) return false;
    const state = ctx.state as string;
    if (state === 'suspended' || state === 'interrupted') {
      ctx.resume().catch(() => {});
    }
    return ctx.state === 'running';
  }

  public isUnlocked(): boolean {
    return Boolean(!this.muted && this.ctx && this.ctx.state === 'running');
  }

  private buildMixerGraph(ctx: AudioContext) {
    const now = ctx.currentTime;

    // Two-stage clean mastering chain: glue compressor + true brickwall limiter
    // Prevents crackling/distortion when 40+ voices, explosions, music, and TTS layer together
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.setValueAtTime(-2.5, now);
    limiter.knee.setValueAtTime(0, now);
    limiter.ratio.setValueAtTime(20, now);
    limiter.attack.setValueAtTime(0.002, now);
    limiter.release.setValueAtTime(0.11, now);
    limiter.connect(ctx.destination);
    if (typeof ctx.createMediaStreamDestination === 'function') {
      try {
        const mDest = this.mediaDest || ctx.createMediaStreamDestination();
        limiter.connect(mDest);
        this.mediaDest = mDest;
      } catch {
        // Ignore MediaStreamDestination unavailability
      }
    }
    if (typeof ctx.createAnalyser === 'function') {
      try {
        const an = ctx.createAnalyser();
        an.fftSize = 32;
        limiter.connect(an);
        this.masterAnalyser = an;
        this.analyserProbeBuf = new Float32Array(an.fftSize);
      } catch {
        this.masterAnalyser = null;
      }
    }
    this.limiter = limiter;

    const glueComp = ctx.createDynamicsCompressor();
    glueComp.threshold.setValueAtTime(-16, now);
    glueComp.knee.setValueAtTime(16, now);
    glueComp.ratio.setValueAtTime(3.2, now);
    glueComp.attack.setValueAtTime(0.008, now);
    glueComp.release.setValueAtTime(0.16, now);
    glueComp.connect(limiter);

    const masterBus = ctx.createGain();
    // Low-end sub-rumble protection (32 Hz HPF) keeps mixes tight on laptops & headphones
    if (typeof ctx.createBiquadFilter === 'function') {
      const hpf = ctx.createBiquadFilter();
      hpf.type = 'highpass';
      hpf.frequency.setValueAtTime(32, now);
      hpf.Q.setValueAtTime(0.7, now);
      masterBus.connect(hpf);
      hpf.connect(glueComp);
      this.lowEndGuard = hpf;
    } else {
      masterBus.connect(glueComp);
    }
    this.masterBus = masterBus;
    this.buses.master = masterBus;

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
    envDuck.connect(masterBus);
    this.envDuckGain = envDuck;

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
      } else {
        node.connect(masterBus);
      }
      this.buses[name] = node;
    }

    // Build Procedural Noise Banks, Reverb Send & warm core OGG samples
    this.initNoiseBuffers(ctx);
    this.initReverbSend(ctx, masterBus);
    this.applyBusGains();
    this.assetBank.warmCoreSamples(ctx);
  }

  /**
   * Emergency self-healing recovery if any IIR filter or dynamics node in the master chain
   * latches NaN/Infinity due to a browser/audio driver hiccup. Keeps permanent bus nodes intact.
   */
  private rebuildMasteringChain(ctx: AudioContext) {
    const now = ctx.currentTime;
    try {
      this.lowEndGuard?.disconnect();
    } catch {}
    try {
      this.limiter?.disconnect();
    } catch {}
    try {
      this.reverbConvolver?.disconnect();
    } catch {}
    try {
      this.reverbDelay?.disconnect();
      this.reverbFeedback?.disconnect();
      this.reverbWetGain?.disconnect();
    } catch {}

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.setValueAtTime(-2.5, now);
    limiter.knee.setValueAtTime(0, now);
    limiter.ratio.setValueAtTime(20, now);
    limiter.attack.setValueAtTime(0.002, now);
    limiter.release.setValueAtTime(0.11, now);
    limiter.connect(ctx.destination);
    if (this.mediaDest) {
      try {
        limiter.connect(this.mediaDest);
      } catch {}
    }
    if (typeof ctx.createAnalyser === 'function') {
      try {
        const an = ctx.createAnalyser();
        an.fftSize = 32;
        limiter.connect(an);
        this.masterAnalyser = an;
        this.analyserProbeBuf = new Float32Array(an.fftSize);
      } catch {
        this.masterAnalyser = null;
      }
    }
    this.limiter = limiter;

    const glueComp = ctx.createDynamicsCompressor();
    glueComp.threshold.setValueAtTime(-16, now);
    glueComp.knee.setValueAtTime(16, now);
    glueComp.ratio.setValueAtTime(3.2, now);
    glueComp.attack.setValueAtTime(0.008, now);
    glueComp.release.setValueAtTime(0.16, now);
    glueComp.connect(limiter);

    if (this.masterBus) {
      try {
        this.masterBus.disconnect();
      } catch {}
      if (typeof ctx.createBiquadFilter === 'function') {
        const hpf = ctx.createBiquadFilter();
        hpf.type = 'highpass';
        hpf.frequency.setValueAtTime(32, now);
        hpf.Q.setValueAtTime(0.7, now);
        this.masterBus.connect(hpf);
        hpf.connect(glueComp);
        this.lowEndGuard = hpf;
      } else {
        this.masterBus.connect(glueComp);
      }
      this.initReverbSend(ctx, this.masterBus);
    }

    this.duckCurrent = 1.0;
    this.duckTarget = 1.0;
    this.duckHoldTimer = 0;
    if (this.musicDuckGain) this.musicDuckGain.gain.setValueAtTime(1, now);
    if (this.bassDuckGain) this.bassDuckGain.gain.setValueAtTime(1, now);
    if (this.envDuckGain) this.envDuckGain.gain.setValueAtTime(1, now);
    this.applyBusGains();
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

    // Paul Kellet Pink Noise approximation for natural wind/rain/foley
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

    // Brown noise for deep rumble, thunder & sub wind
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

    // Early-reflection feedback delay for huge outdoor canyon / mountain echoes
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

    const spec: Record<ReverbEnvironment, { sec: number; decay: number; brightness: number }> = {
      outdoor: { sec: 0.45, decay: 4.5, brightness: 0.65 },
      forest: { sec: 0.95, decay: 3.2, brightness: 0.48 },
      mountain: { sec: 1.55, decay: 2.4, brightness: 0.58 },
      cave: { sec: 2.15, decay: 1.85, brightness: 0.38 },
      temple: { sec: 2.35, decay: 1.75, brightness: 0.62 },
      arena: { sec: 1.35, decay: 2.6, brightness: 0.72 },
      coliseum: { sec: 1.65, decay: 2.2, brightness: 0.68 },
    };
    const cfg = spec[env];
    const sr = Math.max(8000, ctx.sampleRate || 44100);
    const len = Math.floor(sr * cfg.sec);
    const buf = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const envShape = Math.pow(1 - t, cfg.decay);
        const raw = (Math.random() * 2 - 1) * envShape;
        lp = lp + (raw - lp) * cfg.brightness;
        d[i] = lp * 0.45;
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

    const wetLevels: Record<ReverbEnvironment, number> = {
      outdoor: 0.08,
      forest: 0.14,
      mountain: 0.22,
      cave: 0.42,
      temple: 0.36,
      arena: 0.24,
      coliseum: 0.28,
    };
    const delayTimes: Record<ReverbEnvironment, number> = {
      outdoor: 0.06,
      forest: 0.08,
      mountain: 0.16,
      cave: 0.055,
      temple: 0.075,
      arena: 0.09,
      coliseum: 0.11,
    };
    const now = this.ctx.currentTime;
    const buf = this.buildImpulseResponse(this.ctx, env);
    if (this.reverbConvolver.buffer !== buf) {
      this.reverbConvolver.buffer = buf;
    }
    const modeBoost = this.settings.outputMode === 'cinema' ? 1.28 : 1.0;
    this.reverbWetGain.gain.setTargetAtTime(wetLevels[env] * modeBoost, now, 0.25);
    if (this.reverbDelay && this.reverbFeedback) {
      this.reverbDelay.delayTime.setTargetAtTime(delayTimes[env], now, 0.25);
      this.reverbFeedback.gain.setTargetAtTime(env === 'mountain' || env === 'cave' ? 0.28 : 0.14, now, 0.25);
    }
  }

  public getEnvironmentReverb(): ReverbEnvironment {
    return this.currentReverbEnv;
  }

  public applyBusGains() {
    if (!this.ctx || !this.masterBus) return;
    const now = this.ctx.currentTime;
    if (!Number.isFinite(now)) return;
    const s = this.settings;
    const safeMaster = clampFinite(s.masterVolume, 0, 1, DEFAULT_AUDIO_SETTINGS.masterVolume);
    const masterVal = this.muted ? 0 : safeMaster * 0.62;
    this.masterBus.gain.setTargetAtTime(masterVal, now, 0.04);

    const setBus = (name: AudioBusName, val: number) => {
      const node = this.buses[name];
      if (node) {
        const clean = clampFinite(val, 0, 1.05, 0.5);
        node.gain.setTargetAtTime(clean, now, 0.05);
      }
    };

    setBus('music', s.dynamicMusic ? s.musicVolume * 0.48 : 0);
    setBus('bass', s.dynamicMusic ? (s.bassVolume ?? 0.78) * Math.max(0.2, s.musicVolume) * 0.55 : 0);
    setBus('kick', s.dynamicMusic ? (s.kickVolume ?? 0.82) * Math.max(0.25, s.musicVolume) * 0.58 : 0);
    setBus('dialogue', Math.min(1.0, s.dialogueVolume * 0.98));
    setBus('player_voice', (s.playerVoiceVolume ?? 0.92) * Math.max(0.35, s.dialogueVolume) * 0.92);
    setBus('ally_voice', (s.allyVoiceVolume ?? 0.82) * Math.max(0.35, s.dialogueVolume) * 0.86);
    setBus('enemy_voice', (s.enemyVoiceVolume ?? 0.78) * Math.max(0.35, s.dialogueVolume) * 0.84);
    setBus('boss_voice', (s.bossVoiceVolume ?? 0.95) * Math.max(0.4, s.bossVolume ?? 0.92) * 0.88);
    setBus('crowd_voice', (s.crowdVoiceVolume ?? 0.64) * Math.max(0.2, s.combatVolume) * 0.52);
    setBus('environment', s.environmentVolume * 0.48);
    setBus('weather', (s.weatherVolume ?? 0.72) * s.environmentVolume * 0.45);
    setBus('character', s.sfxVolume * 0.62);
    setBus('movement', s.sfxVolume * 0.58);
    setBus('boss', (s.bossVolume ?? 0.92) * Math.max(0.35, s.combatVolume) * 0.62);
    setBus('weapons', (s.sfxVolume * 0.5 + s.combatVolume * 0.5) * 0.5);
    setBus('combat', s.combatVolume * 0.58);
    setBus('skills', (s.sfxVolume * 0.45 + s.combatVolume * 0.55) * 0.62);
    setBus('ui', s.sfxVolume * 0.55);
    setBus('cinematic', Math.max(s.sfxVolume, s.combatVolume) * 0.62);
  }

  public getBusNode(bus: AudioBusName): AudioNode | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    return this.buses[bus] || this.masterBus || ctx.destination;
  }

  public getCaptureStream(): MediaStream | null {
    this.ensureContext();
    return this.mediaDest ? this.mediaDest.stream : null;
  }

  public getCaptureFeedNode(): AudioNode | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    return this.limiter || this.masterBus || null;
  }

  public emitSyncTestPulse(): number {
    const ctx = this.ensureContext();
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

  public triggerDucking(level = 0.42, holdSec = 0.9) {
    const safeLevel = clampFinite(level, 0.25, 1.0, 0.42);
    const safeHold = clampFinite(holdSec, 0, 6.0, 0.9);
    this.duckTarget = Math.min(this.duckTarget, safeLevel);
    this.duckHoldTimer = Math.max(this.duckHoldTimer, safeHold);
  }

  /** Fast sidechain pump triggered by Kick hits so Bass & Music breathe cleanly without mud. */
  public triggerKickSidechain(depth = 0.38, releaseSec = 0.14) {
    if (!this.ctx || !this.bassDuckGain) return;
    const now = this.ctx.currentTime;
    if (!Number.isFinite(now)) return;
    const safeDepth = clampFinite(depth, 0.05, 0.72, 0.35);
    const safeRel = clampFinite(releaseSec, 0.05, 0.9, 0.14);
    const dip = clampFinite(1 - safeDepth, 0.22, 0.95, 0.65);
    this.bassDuckGain.gain.cancelScheduledValues(now);
    this.bassDuckGain.gain.setValueAtTime(dip, now);
    this.bassDuckGain.gain.exponentialRampToValueAtTime(1.0, now + safeRel);
    if (this.musicDuckGain) {
      const curDuck = clampFinite(this.duckCurrent, 0.25, 1.0, 1.0);
      const startDuck = clampFinite(Math.min(curDuck, 0.72 + 0.28 * dip), 0.25, 1.0, 0.9);
      this.musicDuckGain.gain.cancelScheduledValues(now);
      this.musicDuckGain.gain.setValueAtTime(startDuck, now);
      this.musicDuckGain.gain.setTargetAtTime(curDuck, now + 0.02, safeRel * 0.45);
    }
  }

  public setWorldGeometry(obstacles: SolidObstacle[], terrainHeightFn: (x: number, z: number) => number) {
    this.cachedObstacles = obstacles;
    this.terrainHeightFn = terrainHeightFn;
  }

  public updateListener(
    pos: { x: number; y: number; z: number },
    forward: { x: number; y: number; z: number },
    up: { x: number; y: number; z: number },
    velocity?: { x: number; y: number; z: number },
  ) {
    if (!isFiniteVec3(pos)) return;
    let fx = isFiniteVec3(forward) ? forward.x : 0;
    let fy = isFiniteVec3(forward) ? forward.y : 0;
    let fz = isFiniteVec3(forward) ? forward.z : -1;
    const fLen = Math.hypot(fx, fy, fz);
    if (fLen < 1e-4) {
      fx = 0; fy = 0; fz = -1;
    } else {
      fx /= fLen; fy /= fLen; fz /= fLen;
    }

    let ux = isFiniteVec3(up) ? up.x : 0;
    let uy = isFiniteVec3(up) ? up.y : 1;
    let uz = isFiniteVec3(up) ? up.z : 0;
    const uLen = Math.hypot(ux, uy, uz);
    if (uLen < 1e-4) {
      ux = 0; uy = 1; uz = 0;
    } else {
      ux /= uLen; uy /= uLen; uz /= uLen;
    }

    this.listenerPos.x = pos.x;
    this.listenerPos.y = pos.y;
    this.listenerPos.z = pos.z;
    this.listenerFwd.x = fx;
    this.listenerFwd.y = fy;
    this.listenerFwd.z = fz;
    this.listenerUp.x = ux;
    this.listenerUp.y = uy;
    this.listenerUp.z = uz;
    if (velocity && isFiniteVec3(velocity)) {
      this.listenerVel.x = clampFinite(velocity.x, -250, 250, 0);
      this.listenerVel.y = clampFinite(velocity.y, -250, 250, 0);
      this.listenerVel.z = clampFinite(velocity.z, -250, 250, 0);
    }

    if (!this.ctx) return;
    const l = this.ctx.listener;
    const now = this.ctx.currentTime;
    if (!Number.isFinite(now)) return;
    if ('positionX' in l && l.positionX) {
      l.positionX.setValueAtTime(pos.x, now);
      l.positionY.setValueAtTime(pos.y, now);
      l.positionZ.setValueAtTime(pos.z, now);
      l.forwardX.setValueAtTime(fx, now);
      l.forwardY.setValueAtTime(fy, now);
      l.forwardZ.setValueAtTime(fz, now);
      l.upX.setValueAtTime(ux, now);
      l.upY.setValueAtTime(uy, now);
      l.upZ.setValueAtTime(uz, now);
    } else if (typeof (l as unknown as { setPosition?: (...args: number[]) => void }).setPosition === 'function') {
      (l as unknown as { setPosition: (...args: number[]) => void }).setPosition(pos.x, pos.y, pos.z);
      (l as unknown as { setOrientation?: (...args: number[]) => void }).setOrientation?.(fx, fy, fz, ux, uy, uz);
    }
  }

  public stepFrame(realDt: number) {
    const dt = Number.isFinite(realDt) ? Math.max(0.0005, Math.min(0.1, realDt)) : 0.016;

    // 0. Keep AudioContext running once unlocked, and self-heal if mastering chain ever latches NaN
    if (this.ctx && !this.muted) {
      const state = this.ctx.state as string;
      if (state === 'running') {
        this.userInteracted = true;
      } else if (this.userInteracted && (state === 'suspended' || state === 'interrupted')) {
        this.ctx.resume().catch(() => {});
      }

      if (this.masterAnalyser && this.analyserProbeBuf) {
        this.healthCheckAccum += dt;
        if (this.healthCheckAccum >= 0.4) {
          this.healthCheckAccum = 0;
          try {
            this.masterAnalyser.getFloatTimeDomainData(this.analyserProbeBuf);
            let poisoned = false;
            for (let i = 0; i < this.analyserProbeBuf.length; i++) {
              if (!Number.isFinite(this.analyserProbeBuf[i])) {
                poisoned = true;
                break;
              }
            }
            if (poisoned && (typeof performance === 'undefined' || performance.now() - this.lastRecoveryAt > 1000)) {
              this.lastRecoveryAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
              this.rebuildMasteringChain(this.ctx);
            }
          } catch {
            // Ignore analyser read failures
          }
        }
      }
    }

    // 1. Prune expired voices
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    for (let i = this.activeVoices.length - 1; i >= 0; i--) {
      if (nowPerf >= this.activeVoices[i].expiresAt) {
        try {
          this.activeVoices[i].cleanup();
        } catch {
          // Ignore already disconnected node errors
        }
        this.activeVoices.splice(i, 1);
      }
    }

    // 2. Smooth sidechain / dialogue / boss-roar ducking recovery
    if (!Number.isFinite(this.duckCurrent)) this.duckCurrent = 1.0;
    if (!Number.isFinite(this.duckTarget)) this.duckTarget = 1.0;
    if (!Number.isFinite(this.duckHoldTimer)) this.duckHoldTimer = 0;

    if (this.duckHoldTimer > 0) {
      this.duckHoldTimer -= dt;
      if (this.duckHoldTimer <= 0) {
        this.duckHoldTimer = 0;
        this.duckTarget = 1.0;
      }
    }
    this.duckCurrent = clampFinite(
      this.duckCurrent + (this.duckTarget - this.duckCurrent) * Math.min(1, dt * 8.5),
      0.22,
      1.0,
      1.0,
    );
    if (this.ctx && this.musicDuckGain && this.envDuckGain) {
      const t = this.ctx.currentTime;
      if (Number.isFinite(t)) {
        this.musicDuckGain.gain.setTargetAtTime(this.duckCurrent, t, 0.06);
        this.envDuckGain.gain.setTargetAtTime(0.45 + this.duckCurrent * 0.55, t, 0.06);
      }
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
    if (distance < 4 || this.settings.soundQuality === 'low') return 0;
    let occ = 0;

    // Check SolidObstacles line-of-sight
    const lx = this.listenerPos.x;
    const ly = this.listenerPos.y;
    const lz = this.listenerPos.z;
    const dx = worldPos.x - lx;
    const dz = worldPos.z - lz;
    const segLenSq = dx * dx + dz * dz;
    if (segLenSq > 1) {
      for (let i = 0; i < this.cachedObstacles.length; i++) {
        const ob = this.cachedObstacles[i];
        // Quick bounding distance skip
        if (Math.abs(ob.x - lx) > distance + ob.radius && Math.abs(ob.z - lz) > distance + ob.radius) {
          continue;
        }
        const t = Math.max(0, Math.min(1, ((ob.x - lx) * dx + (ob.z - lz) * dz) / segLenSq));
        if (t <= 0.05 || t >= 0.95) continue;
        const px = lx + dx * t;
        const pz = lz + dz * t;
        const perp = Math.hypot(ob.x - px, ob.z - pz);
        if (perp < ob.radius * 0.95) {
          const rayY = ly + (worldPos.y - ly) * t;
          const baseTerrainY = this.terrainHeightFn ? this.terrainHeightFn(ob.x, ob.z) : 0;
          if (rayY < baseTerrainY + ob.height) {
            occ = Math.max(occ, 0.58);
          }
        }
      }
    }

    // Check Terrain ridge midpoint obstruction
    if (this.terrainHeightFn && distance > 14) {
      const mx = (lx + worldPos.x) * 0.5;
      const mz = (lz + worldPos.z) * 0.5;
      const midTerrainY = this.terrainHeightFn(mx, mz);
      const midRayY = (ly + worldPos.y) * 0.5 + 1.2;
      if (midTerrainY > midRayY + 1.5) {
        occ = Math.max(occ, Math.min(0.82, (midTerrainY - midRayY) * 0.14));
      }
    }

    if (occ > 0.15) this.occludedCount++;
    return occ;
  }

  public allocateRoute(
    bus: AudioBusName,
    durationSec: number,
    opts?: SpatialEmitOptions,
  ): AllocatedRoute | null {
    if (this.muted) return null;
    const ctx = this.ensureContext();
    const busNode = this.getBusNode(bus);
    if (!ctx || !busNode) return null;

    const priority = opts?.priority ?? 5;
    const maxDist = clampFinite(opts?.maxDistance ?? QUALITY_MAX_DIST[this.settings.soundQuality], 10, 1200, 118);

    let distance = 0;
    let dopplerScale = clampFinite(opts?.pitchScale ?? 1.0, 0.4, 2.5, 1.0);
    let occlusion = 0;
    const validWorldPos = isFiniteVec3(opts?.worldPos) ? opts!.worldPos : undefined;
    if (opts?.worldPos && !validWorldPos) {
      // Never allow NaN coordinates to bypass culling or poison PannerNode
      this.culledCount++;
      return null;
    }

    if (validWorldPos) {
      const dx = validWorldPos.x - this.listenerPos.x;
      const dy = validWorldPos.y - this.listenerPos.y;
      const dz = validWorldPos.z - this.listenerPos.z;
      distance = Math.hypot(dx, dy, dz);
      if (!Number.isFinite(distance) || (!opts?.bypassCulling && distance > maxDist)) {
        this.culledCount++;
        return null;
      }

      if (opts?.velocity && isFiniteVec3(opts.velocity) && distance > 1.5) {
        const inv = 1 / distance;
        const radialVel =
          (opts.velocity.x - this.listenerVel.x) * (dx * inv) +
          (opts.velocity.y - this.listenerVel.y) * (dy * inv) +
          (opts.velocity.z - this.listenerVel.z) * (dz * inv);
        // Subtle cinematic Doppler effect (speed of sound = 343 m/s)
        if (Number.isFinite(radialVel)) {
          dopplerScale *= clampFinite(1 - radialVel / 343, 0.86, 1.16, 1.0);
        }
      }

      occlusion = clampFinite(this.computeOcclusion(validWorldPos, distance), 0, 0.85, 0);
    }

    if (opts?.throttleKey && !this.canTrigger(opts.throttleKey, opts.throttleMs ?? 45)) {
      return null;
    }

    // Voice Budget & Stealing
    const maxVoices = this.getMaxVoices();
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (this.activeVoices.length >= maxVoices) {
      let victimIdx = -1;
      let lowestScore = Infinity;
      for (let i = 0; i < this.activeVoices.length; i++) {
        const v = this.activeVoices[i];
        const agePenalty = (nowPerf - v.startedAt) * 0.001;
        const score = v.priority - agePenalty;
        if (score < lowestScore) {
          lowestScore = score;
          victimIdx = i;
        }
      }
      if (victimIdx >= 0 && priority >= this.activeVoices[victimIdx].priority) {
        const victim = this.activeVoices[victimIdx];
        try {
          victim.cleanup();
        } catch {
          // Ignore cleanup errors
        }
        this.activeVoices.splice(victimIdx, 1);
        this.stolenCount++;
      } else {
        this.culledCount++;
        return null;
      }
    }

    const lod: AudioLodLevel = distance < 24 ? 'near' : distance < 64 ? 'mid' : 'far';
    const now = ctx.currentTime;
    if (!Number.isFinite(now)) return null;
    const safeDur = clampFinite(durationSec, 0.05, 10, 0.35);
    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(1.0, now);

    const extraNodes: AudioNode[] = [voiceGain];
    let chainTail: AudioNode = voiceGain;

    // Occlusion Low-Pass Filter when sound is behind cliffs/walls/mountains
    if (occlusion > 0.08 && typeof ctx.createBiquadFilter === 'function') {
      const occFilter = ctx.createBiquadFilter();
      occFilter.type = 'lowpass';
      const cutoff = clampFinite(18000 * Math.pow(1 - occlusion, 2.2), 680, 18000, 12000);
      occFilter.frequency.setValueAtTime(cutoff, now);
      chainTail.connect(occFilter);
      chainTail = occFilter;
      extraNodes.push(occFilter);
      const occAtten = clampFinite(1 - occlusion * 0.42, 0.2, 1.0, 1.0);
      voiceGain.gain.setValueAtTime(occAtten, now);
    }

    // Real 3D Spatial PannerNode (HRTF or Equalpower)
    if (this.settings.spatialAudio && validWorldPos && typeof ctx.createPanner === 'function') {
      const panner = ctx.createPanner();
      panner.panningModel =
        this.settings.outputMode === 'binaural' && lod === 'near' && this.settings.soundQuality !== 'low'
          ? 'HRTF'
          : 'equalpower';
      panner.distanceModel = 'inverse';
      panner.refDistance = 5.5;
      panner.maxDistance = Math.max(10, maxDist);
      panner.rolloffFactor = this.settings.outputMode === 'cinema' ? 0.85 : 1.05;
      panner.coneInnerAngle = 360;
      panner.coneOuterAngle = 360;
      if ('positionX' in panner && panner.positionX) {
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
      chainTail.connect(panner);
      chainTail = panner;
      extraNodes.push(panner);
    } else if (distance > 0) {
      // Fallback scalar distance attenuation if spatial audio disabled
      const atten = clampFinite(1 / (1 + distance * 0.05), 0.02, 1.0, 1.0);
      voiceGain.gain.setValueAtTime(voiceGain.gain.value * atten, now);
    }

    chainTail.connect(busNode);

    // Send proportional signal to Environmental Reverb & Canyon Delay
    const sendAmt = clampFinite(opts?.reverbSend ?? (lod === 'far' ? 0.05 : 0.22), 0, 0.75, 0.18);
    if (sendAmt > 0.02 && this.reverbConvolver && this.settings.soundQuality !== 'low') {
      const sendGain = ctx.createGain();
      sendGain.gain.setValueAtTime(sendAmt, now);
      chainTail.connect(sendGain);
      sendGain.connect(this.reverbConvolver);
      if (this.reverbDelay && (this.currentReverbEnv === 'mountain' || this.currentReverbEnv === 'coliseum')) {
        sendGain.connect(this.reverbDelay);
      }
      extraNodes.push(sendGain);
    }

    const voiceId = this.voiceSeq++;
    const release = () => {
      for (let i = 0; i < extraNodes.length; i++) {
        try {
          extraNodes[i].disconnect();
        } catch {
          // Ignore already disconnected node
        }
      }
      const idx = this.activeVoices.findIndex((v) => v.id === voiceId);
      if (idx >= 0) this.activeVoices.splice(idx, 1);
    };

    this.activeVoices.push({
      id: voiceId,
      bus,
      priority,
      startedAt: nowPerf,
      expiresAt: nowPerf + Math.max(0.08, safeDur) * 1000 + 80,
      cleanup: release,
    });

    return {
      ctx,
      now,
      input: voiceGain,
      lod,
      distance,
      dopplerScale,
      occlusion,
      voiceId,
      release,
    };
  }

  public dispose() {
    this.unbindLifecycleListeners();
    for (let i = 0; i < this.activeVoices.length; i++) {
      try {
        this.activeVoices[i].cleanup();
      } catch {
        // Ignore cleanup errors
      }
    }
    this.activeVoices.length = 0;
    this.cooldownMap.clear();
    this.reverbBuffers.clear();
    this.noiseWhite = null;
    this.noisePink = null;
    this.noiseBrown = null;

    if (this.ctx) {
      this.ctx.onstatechange = null;
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.assetBank.dispose();
    this.masterBus = null;
    this.lowEndGuard = null;
    this.limiter = null;
    this.masterAnalyser = null;
    this.analyserProbeBuf = null;
    this.mediaDest = null;
    this.bassDuckGain = null;
    this.buses = {};
  }
}
