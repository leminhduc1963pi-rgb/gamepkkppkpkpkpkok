import { VoiceProfile } from '../types/game';
import { AudioDirector } from './AudioDirector';
import { BossDefinition } from './BossDatabase';
import { CharacterDefinition } from './CharacterDatabase';
import {
  BossVoiceArchetypeSpec,
  BossVoiceEvent,
  CHARACTER_VOICE_GROUPS,
  HeroVoiceEvent,
  resolveBossVoiceArchetype,
  resolveCharacterVoiceSpec,
  ResolvedHeroVoiceSpec,
} from './VoiceCatalog';

const PROFILE_PARAMS: Record<VoiceProfile, { pitch: number; rate: number; baseFreq: number }> = {
  male: { pitch: 0.95, rate: 1.08, baseFreq: 165 },
  female: { pitch: 1.28, rate: 1.12, baseFreq: 255 },
  elder: { pitch: 0.78, rate: 0.94, baseFreq: 130 },
  assassin: { pitch: 1.05, rate: 1.2, baseFreq: 195 },
  titan: { pitch: 0.62, rate: 0.88, baseFreq: 105 },
};

const MAX_LRU_BUFFERS = 96;

export interface VoiceTelemetry {
  cacheSize: number;
  cacheHits: number;
  cacheMisses: number;
  voiceGroups: number;
  bossArchetypes: number;
  muted: boolean;
  characterVoicesEnabled: boolean;
  bossVoicesEnabled: boolean;
}

export interface FormantSynthParams {
  pitchHz: number;
  formant1Hz: number;
  formant2Hz: number;
  rate: number;
  timbre: 'bright' | 'warm' | 'dark' | 'raspy' | 'ethereal';
  subBassHz?: number;
  iceShimmer?: boolean;
  mechVocoder?: boolean;
}

/**
 * Generates an expressive syllable-formant AudioBuffer directly in WebAudio so all hero & commentator
 * dialogue routes cleanly into AudioMixer -> MediaStreamAudioDestinationNode during video export.
 */
export function buildFormantSpeechBuffer(
  ctx: AudioContext,
  text: string,
  params: FormantSynthParams,
): AudioBuffer {
  const sr = Math.max(8000, ctx.sampleRate || 44100);
  const words = Math.max(2, Math.min(18, text.trim().split(/\s+/).length));
  const totalSec = Math.max(0.45, Math.min(2.6, (words * 0.14) / Math.max(0.65, params.rate)));
  const len = Math.floor(sr * totalSec);
  const buf = ctx.createBuffer(1, len, sr);
  const data = buf.getChannelData(0);

  let phase = 0;
  let subPhase = 0;
  let f1State = 0;
  let f2State = 0;
  const syllRate = 4.8 * params.rate;

  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const progress = i / len;
    const syllEnv = Math.pow(Math.max(0, Math.sin(t * Math.PI * syllRate)), 0.7);
    const wordFade =
      (progress < 0.08 ? progress / 0.08 : 1) * (progress > 0.85 ? (1 - progress) / 0.15 : 1);
    const pitchMod = 1 + 0.09 * Math.sin(t * 7.2) - progress * 0.12;
    const hz = Math.max(36, params.pitchHz * pitchMod);

    phase += (hz * Math.PI * 2) / sr;
    // Glottal pulse harmonics
    const rawSaw = ((phase / (Math.PI * 2)) % 1) * 2 - 1;
    const sinMain = Math.sin(phase);
    let sig = params.timbre === 'bright' ? rawSaw * 0.45 + sinMain * 0.55 : sinMain * 0.65 + rawSaw * 0.35;

    if (params.timbre === 'raspy') {
      sig += Math.sin(phase * 2.03) * 0.25 + (Math.random() * 2 - 1) * 0.08;
    } else if (params.timbre === 'ethereal') {
      sig += Math.sin(phase * 1.5) * 0.22 + Math.sin(phase * 3.0) * 0.12;
    }

    // Two lightweight resonant vowel formants
    const f1Coeff = Math.min(0.45, (params.formant1Hz / sr) * 2);
    const f2Coeff = Math.min(0.55, (params.formant2Hz / sr) * 2);
    f1State += (sig - f1State) * f1Coeff;
    f2State += (sig - f2State) * f2Coeff;
    let shaped = f1State * 0.65 + (f2State - f1State) * 0.45;

    if (params.subBassHz) {
      subPhase += (params.subBassHz * Math.PI * 2) / sr;
      shaped += Math.sin(subPhase) * 0.42;
    }
    if (params.iceShimmer) {
      shaped += Math.sin(phase * 5.2) * 0.12 * syllEnv;
    }
    if (params.mechVocoder) {
      shaped *= 0.72 + 0.28 * Math.sign(Math.sin(t * 240));
    }

    data[i] = Math.max(-0.92, Math.min(0.92, shaped * (0.28 + syllEnv * 0.72) * wordFade * 0.55));
  }

  return buf;
}

export class VoiceSystem {
  private muted = false;
  private characterVoicesEnabled = true;
  private bossVoicesEnabled = true;
  private lastSpokeTime = 0;
  private lastPriority = 0;
  private clearTimer: number | null = null;
  private viVoice: SpeechSynthesisVoice | null = null;
  private voicesLoaded = false;
  private director: AudioDirector | null = null;

  private readonly lruCache = new Map<string, AudioBuffer>();
  private cacheHits = 0;
  private cacheMisses = 0;

  public attachDirector(director: AudioDirector) {
    this.director = director;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser TTS cancellation issues
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setCharacterVoicesEnabled(enabled: boolean) {
    this.characterVoicesEnabled = enabled;
  }

  public setBossVoicesEnabled(enabled: boolean) {
    this.bossVoicesEnabled = enabled;
  }

  public isCharacterVoicesEnabled(): boolean {
    return this.characterVoicesEnabled;
  }

  public isBossVoicesEnabled(): boolean {
    return this.bossVoicesEnabled;
  }

  public getTelemetry(): VoiceTelemetry {
    return {
      cacheSize: this.lruCache.size,
      cacheHits: this.cacheHits,
      cacheMisses: this.cacheMisses,
      voiceGroups: Object.keys(CHARACTER_VOICE_GROUPS).length,
      bossArchetypes: 6,
      muted: this.muted,
      characterVoicesEnabled: this.characterVoicesEnabled,
      bossVoicesEnabled: this.bossVoicesEnabled,
    };
  }

  private getOrBuildBuffer(ctx: AudioContext, cacheKey: string, text: string, params: FormantSynthParams): AudioBuffer {
    const existing = this.lruCache.get(cacheKey);
    if (existing && existing.sampleRate === ctx.sampleRate) {
      // Refresh LRU position
      this.lruCache.delete(cacheKey);
      this.lruCache.set(cacheKey, existing);
      this.cacheHits++;
      return existing;
    }

    this.cacheMisses++;
    const buf = buildFormantSpeechBuffer(ctx, text, params);
    if (this.lruCache.size >= MAX_LRU_BUFFERS) {
      const oldestKey = this.lruCache.keys().next().value;
      if (oldestKey !== undefined) this.lruCache.delete(oldestKey);
    }
    this.lruCache.set(cacheKey, buf);
    return buf;
  }

  private resolveVietnameseVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    if (this.voicesLoaded && this.viVoice) return this.viVoice;
    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      this.voicesLoaded = true;
      this.viVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('vi')) ||
        voices.find((v) => v.lang.toLowerCase().includes('vn')) ||
        null;
    }
    return this.viVoice;
  }

  private emitFormantClip(
    cacheKey: string,
    text: string,
    params: FormantSynthParams,
    priority: number,
    worldPos?: { x: number; y: number; z: number },
    reverbSend = 0.16,
    gainLevel = 0.34,
    maxDistance = 120,
  ) {
    if (this.muted || !this.director) return;
    const route = this.director.mixer.allocateRoute('dialogue', 1.6, {
      worldPos,
      priority: Math.max(5, Math.min(10, priority + 4)),
      reverbSend,
      maxDistance,
      sourceId: `voice_${cacheKey.split(':')[0] || 'npc'}`,
      eventId: cacheKey,
    });
    if (!route) return;

    const { ctx, now, input, dopplerScale } = route;
    const buf = this.getOrBuildBuffer(ctx, cacheKey, text, params);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(Math.max(0.75, Math.min(1.35, dopplerScale)), now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(gainLevel, now);
    src.connect(g).connect(input);
    const durSec = buf.duration / Math.max(0.75, Math.min(1.35, dopplerScale));
    route.trackNode(src, durSec + 0.05);
    src.start(now);
  }

  public playEffortGrunt(
    profile: VoiceProfile,
    kind: 'attack' | 'heavy' | 'hurt' | 'jump' | 'shout',
    worldPos?: { x: number; y: number; z: number },
  ) {
    if (this.muted || !this.characterVoicesEnabled || !this.director) return;
    if (!this.director.mixer.canTrigger(`effort_${profile}_${kind}`, 280)) return;
    const prio = kind === 'shout' ? 7 : 5;
    const route = this.director.mixer.allocateRoute('dialogue', 0.18, {
      worldPos,
      priority: prio,
      reverbSend: 0.1,
      sourceId: `grunt_${profile}`,
      eventId: `effort_${kind}`,
    });
    if (!route) return;
    const { ctx, now, input } = route;
    const cfg = PROFILE_PARAMS[profile];

    const osc = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    const startHz = cfg.baseFreq * (kind === 'hurt' ? 0.9 : kind === 'shout' ? 1.28 : 1.08);
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(startHz * 0.72, now + 0.14);

    f.type = 'bandpass';
    f.frequency.setValueAtTime(cfg.baseFreq * 2.8, now);
    f.Q.setValueAtTime(2.6, now);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(kind === 'shout' ? 0.08 : 0.045, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.16);
    osc.connect(f).connect(g).connect(input);
    route.trackNode(osc, 0.2);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public speakHeroEvent(
    charDef: CharacterDefinition,
    event: HeroVoiceEvent,
    priority = 3,
    onLineActive?: (line: string | null) => void,
    worldPos?: { x: number; y: number; z: number },
  ): string | null {
    if (!this.characterVoicesEnabled) return null;
    const spec: ResolvedHeroVoiceSpec = resolveCharacterVoiceSpec(charDef);
    const pool = spec.groupSpec.lines[event];
    const line = pool[Math.floor(Math.random() * pool.length)];

    this.speakWithResolvedParams(
      line,
      `${spec.voiceId}:${event}`,
      {
        pitchHz: spec.pitchHz,
        formant1Hz: spec.groupSpec.formant1Hz * spec.formantScale,
        formant2Hz: spec.groupSpec.formant2Hz * spec.formantScale,
        rate: spec.rate,
        timbre: spec.groupSpec.timbre,
      },
      spec.legacyProfile,
      priority,
      onLineActive,
      worldPos,
      0.16,
      0.34,
    );
    return line;
  }

  public speakBossEvent(
    bossDef: BossDefinition,
    event: BossVoiceEvent,
    onLineActive?: (line: string | null) => void,
    worldPos?: { x: number; y: number; z: number },
  ): string | null {
    if (!this.bossVoicesEnabled) return null;
    const arch: BossVoiceArchetypeSpec = resolveBossVoiceArchetype(bossDef);
    const pool = arch.lines[event];
    const line = pool[Math.floor(Math.random() * pool.length)];
    const priority = event === 'spawn' || event === 'phase_change' || event === 'defeat' ? 5 : 4;

    if (onLineActive) {
      onLineActive(`${bossDef.name}: "${line}"`);
      if (this.clearTimer !== null) window.clearTimeout(this.clearTimer);
      this.clearTimer = window.setTimeout(() => {
        onLineActive(null);
        this.clearTimer = null;
      }, 3100);
    }

    if (this.muted) return line;
    this.director?.mixer.triggerDucking(0.36, 1.8);

    // Boss audio routed directly through AudioMixer dialogue bus with cavern echo & sub-bass
    this.emitFormantClip(
      `boss:${arch.id}:${event}`,
      line,
      {
        pitchHz: arch.growlHz,
        formant1Hz: arch.formantHz,
        formant2Hz: arch.formantHz * 2.4,
        rate: 0.82,
        timbre: arch.mechVocoder ? 'raspy' : 'dark',
        subBassHz: arch.subBassHz,
        iceShimmer: arch.iceShimmer,
        mechVocoder: arch.mechVocoder,
      },
      priority,
      worldPos,
      arch.cavernWet,
      0.46,
      210,
    );

    return line;
  }

  public speak(
    text: string,
    profile: VoiceProfile,
    priority: number,
    onLineActive?: (line: string | null) => void,
    worldPos?: { x: number; y: number; z: number },
  ) {
    const cfg = PROFILE_PARAMS[profile];
    this.speakWithResolvedParams(
      text,
      `legacy:${profile}:${text.slice(0, 24)}`,
      {
        pitchHz: cfg.baseFreq,
        formant1Hz: cfg.baseFreq * 3.1,
        formant2Hz: cfg.baseFreq * 8.4,
        rate: cfg.rate,
        timbre: profile === 'female' ? 'bright' : profile === 'titan' ? 'dark' : 'warm',
      },
      profile,
      priority,
      onLineActive,
      worldPos,
      0.16,
      0.32,
    );
  }

  private speakWithResolvedParams(
    text: string,
    cacheKey: string,
    params: FormantSynthParams,
    legacyProfile: VoiceProfile,
    priority: number,
    onLineActive?: (line: string | null) => void,
    worldPos?: { x: number; y: number; z: number },
    reverbSend = 0.16,
    gainLevel = 0.34,
  ) {
    const now = performance.now();
    const elapsedMs = now - this.lastSpokeTime;
    if (elapsedMs < 1300 && priority <= this.lastPriority && priority < 4) {
      return;
    }

    this.lastSpokeTime = now;
    this.lastPriority = priority;

    if (onLineActive) {
      onLineActive(text);
      if (this.clearTimer !== null) {
        window.clearTimeout(this.clearTimer);
      }
      this.clearTimer = window.setTimeout(() => {
        onLineActive(null);
        this.clearTimer = null;
      }, 2600);
    }

    if (this.muted) return;

    this.director?.mixer.triggerDucking(0.42, 1.4);

    // Always emit WebAudio formant speech into AudioMixer so exported video always has full voice track
    this.emitFormantClip(cacheKey, text, params, priority, worldPos, reverbSend, gainLevel, 120);

    // Live Vietnamese browser SpeechSynthesis overlay
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const synth = window.speechSynthesis;
        const vi = this.resolveVietnameseVoice();
        if (vi || priority >= 4) {
          if (priority >= 4) synth.cancel();
          const utter = new SpeechSynthesisUtterance(text);
          if (vi) {
            utter.voice = vi;
            utter.lang = vi.lang || 'vi-VN';
          } else {
            utter.lang = 'vi-VN';
          }
          const cfg = PROFILE_PARAMS[legacyProfile];
          const dlgVol = this.director
            ? this.director.mixer.settings.masterVolume * this.director.mixer.settings.dialogueVolume
            : 0.72;
          utter.pitch = cfg.pitch;
          utter.rate = params.rate;
          utter.volume = Math.max(0.08, Math.min(0.9, dlgVol * 0.85));
          synth.speak(utter);
        }
      } catch {
        // Ignore TTS restrictions inside iframe/headless environments
      }
    }
  }

  public dispose() {
    if (this.clearTimer !== null) {
      window.clearTimeout(this.clearTimer);
      this.clearTimer = null;
    }
    this.lruCache.clear();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cleanup errors
      }
    }
    this.director = null;
  }
}
