import { AudioMixer } from './AudioMixer';
import { MusicMood } from './AudioTypes';

interface MoodConfig {
  bpm: number;
  rootMidi: number;
  scale: number[];
  layers: {
    drone: number;
    strings: number;
    percussion: number;
    lead: number;
    choir: number;
  };
  patternAccent: 'calm' | 'march' | 'battle' | 'boss' | 'fanfare' | 'lament';
}

const MOOD_TABLE: Record<MusicMood, MoodConfig> = {
  exploration: {
    bpm: 80,
    rootMidi: 50, // D3
    scale: [0, 2, 4, 7, 9, 12],
    layers: { drone: 0.24, strings: 0.22, percussion: 0.0, lead: 0.14, choir: 0.0 },
    patternAccent: 'calm',
  },
  adventure: {
    bpm: 102,
    rootMidi: 50,
    scale: [0, 2, 3, 7, 9, 10, 12],
    layers: { drone: 0.26, strings: 0.26, percussion: 0.14, lead: 0.2, choir: 0.05 },
    patternAccent: 'march',
  },
  combat: {
    bpm: 126,
    rootMidi: 48, // C3
    scale: [0, 2, 3, 5, 7, 8, 10, 12],
    layers: { drone: 0.28, strings: 0.24, percussion: 0.34, lead: 0.24, choir: 0.1 },
    patternAccent: 'battle',
  },
  intense_combat: {
    bpm: 142,
    rootMidi: 48,
    scale: [0, 1, 3, 5, 7, 8, 11, 12],
    layers: { drone: 0.3, strings: 0.28, percussion: 0.42, lead: 0.3, choir: 0.24 },
    patternAccent: 'battle',
  },
  chase: {
    bpm: 138,
    rootMidi: 52, // E3
    scale: [0, 2, 3, 7, 9, 11, 12],
    layers: { drone: 0.24, strings: 0.22, percussion: 0.4, lead: 0.28, choir: 0.14 },
    patternAccent: 'march',
  },
  aerial_combat: {
    bpm: 136,
    rootMidi: 55, // G3
    scale: [0, 2, 4, 7, 9, 11, 12],
    layers: { drone: 0.22, strings: 0.34, percussion: 0.34, lead: 0.3, choir: 0.24 },
    patternAccent: 'march',
  },
  boss: {
    bpm: 148,
    rootMidi: 45, // A2
    scale: [0, 1, 4, 5, 7, 8, 10, 12],
    layers: { drone: 0.34, strings: 0.3, percussion: 0.46, lead: 0.32, choir: 0.3 },
    patternAccent: 'boss',
  },
  final_boss: {
    bpm: 158,
    rootMidi: 43, // G2
    scale: [0, 1, 4, 6, 7, 8, 11, 12],
    layers: { drone: 0.38, strings: 0.34, percussion: 0.52, lead: 0.36, choir: 0.36 },
    patternAccent: 'boss',
  },
  victory: {
    bpm: 114,
    rootMidi: 55, // G3
    scale: [0, 2, 4, 7, 9, 12],
    layers: { drone: 0.22, strings: 0.34, percussion: 0.22, lead: 0.34, choir: 0.3 },
    patternAccent: 'fanfare',
  },
  defeat: {
    bpm: 72,
    rootMidi: 45, // A2
    scale: [0, 2, 3, 5, 7, 8, 12],
    layers: { drone: 0.3, strings: 0.28, percussion: 0.08, lead: 0.16, choir: 0.18 },
    patternAccent: 'lament',
  },
  cinematic: {
    bpm: 122,
    rootMidi: 50,
    scale: [0, 2, 4, 7, 9, 11, 12],
    layers: { drone: 0.3, strings: 0.36, percussion: 0.3, lead: 0.32, choir: 0.34 },
    patternAccent: 'fanfare',
  },
};

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class AdaptiveMusicEngine {
  private mood: MusicMood = 'exploration';
  private pendingMood: MusicMood | null = null;
  private intensity = 0.2;
  private targetIntensity = 0.2;
  private bpm = 80;

  private stepAccum = 0;
  private beatStep = 0;
  private started = false;
  private boundCtx: AudioContext | null = null;

  // Continuous Stem Gains for Smooth Crossfading
  private droneGain: GainNode | null = null;
  private droneOscA: OscillatorNode | null = null;
  private droneOscB: OscillatorNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;

  private choirGain: GainNode | null = null;
  private choirOsc: OscillatorNode | null = null;
  private choirFilter: BiquadFilterNode | null = null;

  constructor(private readonly mixer: AudioMixer) {}

  public getMood(): MusicMood {
    return this.mood;
  }

  public getBpm(): number {
    return Math.round(this.bpm);
  }

  public getIntensity(): number {
    return this.intensity;
  }

  public setMood(nextMood: MusicMood, intensityHint?: number, immediate = false) {
    if (intensityHint !== undefined) {
      this.targetIntensity = Math.max(0, Math.min(1, intensityHint));
    }
    if (nextMood === this.mood && !this.pendingMood) return;
    if (immediate || nextMood === 'boss' || nextMood === 'final_boss' || nextMood === 'victory' || nextMood === 'defeat') {
      this.mood = nextMood;
      this.pendingMood = null;
    } else {
      // Quantize calmer state transitions cleanly to the next bar downbeat
      this.pendingMood = nextMood;
    }
  }

  private ensureContinuousStems(ctx: AudioContext, musicBus: AudioNode) {
    if (this.started && this.boundCtx === ctx) return;
    if (this.started && this.boundCtx !== ctx) {
      this.dispose();
    }
    this.boundCtx = ctx;
    this.started = true;
    const now = ctx.currentTime;

    // 1. Sub / Atmospheric Drone Stem
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.setValueAtTime(240, now);
    const droneGain = ctx.createGain();
    droneGain.gain.setValueAtTime(0.001, now);
    droneFilter.connect(droneGain).connect(musicBus);

    const dA = ctx.createOscillator();
    dA.type = 'sawtooth';
    dA.frequency.setValueAtTime(midiToHz(38), now);
    const dB = ctx.createOscillator();
    dB.type = 'triangle';
    dB.frequency.setValueAtTime(midiToHz(45), now);
    dA.connect(droneFilter);
    dB.connect(droneFilter);
    dA.start(now);
    dB.start(now);

    this.droneFilter = droneFilter;
    this.droneGain = droneGain;
    this.droneOscA = dA;
    this.droneOscB = dB;

    // 2. Ethereal Formant Choir Stem
    const choirFilter = ctx.createBiquadFilter();
    choirFilter.type = 'bandpass';
    choirFilter.frequency.setValueAtTime(620, now);
    choirFilter.Q.setValueAtTime(2.4, now);
    const choirGain = ctx.createGain();
    choirGain.gain.setValueAtTime(0.0005, now);
    choirFilter.connect(choirGain).connect(musicBus);

    const chOsc = ctx.createOscillator();
    chOsc.type = 'sawtooth';
    chOsc.frequency.setValueAtTime(midiToHz(62), now);
    chOsc.connect(choirFilter);
    chOsc.start(now);

    this.choirFilter = choirFilter;
    this.choirGain = choirGain;
    this.choirOsc = chOsc;
  }

  public update(realDt: number) {
    const settings = this.mixer.settings;
    if (this.mixer.muted || !settings.dynamicMusic) {
      if (this.mixer.ctx && this.droneGain && this.choirGain) {
        const now = this.mixer.ctx.currentTime;
        this.droneGain.gain.setTargetAtTime(0.0001, now, 0.08);
        this.choirGain.gain.setTargetAtTime(0.0001, now, 0.08);
      }
      return;
    }

    const ctx = this.mixer.ensureContext();
    const musicBus = this.mixer.getBusNode('music');
    if (!ctx || !musicBus || ctx.state === 'closed') return;

    try {
      this.ensureContinuousStems(ctx, musicBus);
    } catch {
      return;
    }

    const safeDt = Number.isFinite(realDt) ? Math.max(0.001, Math.min(0.25, realDt)) : 0.016;
    // Smooth intensity & BPM ramping
    this.intensity += (this.targetIntensity - this.intensity) * Math.min(1, safeDt * 2.2);
    this.intensity = Number.isFinite(this.intensity) ? Math.max(0, Math.min(1, this.intensity)) : 0.2;
    const cfg = MOOD_TABLE[this.mood];
    this.bpm += (cfg.bpm - this.bpm) * Math.min(1, safeDt * 1.8);
    this.bpm = Number.isFinite(this.bpm) ? Math.max(60, Math.min(200, this.bpm)) : 100;

    // Update continuous Drone & Choir stems smoothly
    const now = ctx.currentTime;
    const rootHz = midiToHz(cfg.rootMidi - 12);
    const fifthHz = midiToHz(cfg.rootMidi - 5);
    try {
      if (this.droneOscA && this.droneOscB && this.droneFilter && this.droneGain) {
        if (Number.isFinite(rootHz) && Number.isFinite(fifthHz)) {
          this.droneOscA.frequency.setTargetAtTime(Math.max(24, rootHz), now, 0.25);
          this.droneOscB.frequency.setTargetAtTime(Math.max(24, fifthHz), now, 0.25);
        }
        this.droneFilter.frequency.setTargetAtTime(Math.max(80, 180 + this.intensity * 320), now, 0.2);
        const droneTarget = Math.max(0.0001, cfg.layers.drone * (0.45 + this.intensity * 0.55) * 0.14);
        this.droneGain.gain.setTargetAtTime(droneTarget, now, 0.25);
      }

      if (this.choirOsc && this.choirFilter && this.choirGain) {
        const choirTarget =
          settings.soundQuality === 'low'
            ? 0.0001
            : Math.max(0.0001, cfg.layers.choir * Math.max(0.15, this.intensity) * 0.11);
        const chordInterval = this.beatStep % 16 < 8 ? 7 : 12;
        const chHz = midiToHz(cfg.rootMidi + chordInterval);
        if (Number.isFinite(chHz)) {
          this.choirOsc.frequency.setTargetAtTime(Math.max(40, chHz), now, 0.25);
        }
        this.choirFilter.frequency.setTargetAtTime(Math.max(120, 520 + this.intensity * 420), now, 0.25);
        this.choirGain.gain.setTargetAtTime(choirTarget, now, 0.35);
      }
    } catch {
      // Ignore transient stem automation errors
    }

    // Quantized 16th-note / 8th-note Sequencer (8th-note grid = 2 steps per beat)
    const stepSec = 60 / Math.max(60, this.bpm) / 2;
    this.stepAccum += safeDt;
    if (this.stepAccum > stepSec * 4) this.stepAccum = stepSec;
    if (this.stepAccum >= stepSec) {
      this.stepAccum -= stepSec;
      this.beatStep = (this.beatStep + 1) % 32;

      // Apply pending mood change cleanly on bar downbeat (every 8 steps = 4 beats)
      if (this.pendingMood && this.beatStep % 8 === 0) {
        this.mood = this.pendingMood;
        this.pendingMood = null;
      }

      try {
        this.triggerSequencerStep(ctx, musicBus, MOOD_TABLE[this.mood], this.beatStep);
      } catch {
        // Never allow a sequencer hiccup to stop music or SFX
      }
    }
  }

  private triggerSequencerStep(ctx: AudioContext, musicBus: AudioNode, cfg: MoodConfig, step: number) {
    const now = ctx.currentTime;
    const isDownbeat = step % 8 === 0;
    const isBeat = step % 2 === 0;
    const isOffbeat = step % 2 === 1;
    const q = this.mixer.settings.soundQuality;

    // 1. Real Sampled Kick & War Percussion Layer (from 150-Kick library + sidechain pump)
    const kickBus = this.mixer.getBusNode('kick') || musicBus;
    const bassBus = this.mixer.getBusNode('bass') || musicBus;
    const kickCatByMood: Record<MusicMood, string> = {
      exploration: 'sub_bass',
      adventure: 'epic_war',
      combat: 'deep_techno',
      intense_combat: 'hard_techno',
      chase: 'punchy_club',
      aerial_combat: 'hybrid_electronic',
      boss: 'massive_boss',
      final_boss: 'explosive_trailer',
      victory: 'epic_war',
      defeat: 'dark_ritual',
      cinematic: 'cinematic_impact',
    };
    const bassCatByMood: Record<MusicMood, string> = {
      exploration: 'deep_sub',
      adventure: 'hybrid_orchestral',
      combat: 'techno_rolling',
      intense_combat: 'industrial',
      chase: 'acid',
      aerial_combat: 'reece',
      boss: 'monster',
      final_boss: 'dragon',
      victory: 'cinematic_dark',
      defeat: 'cinematic_dark',
      cinematic: 'massive_impact',
    };

    const percLevel = cfg.layers.percussion * (0.45 + this.intensity * 0.65);
    if (percLevel > 0.05) {
      const hitKick =
        isDownbeat ||
        (cfg.patternAccent === 'boss' && (step % 4 === 0 || step % 8 === 3 || step % 8 === 6)) ||
        (cfg.patternAccent === 'battle' && (step % 4 === 0 || step % 8 === 5)) ||
        (cfg.patternAccent === 'march' && step % 4 === 0);

      if (hitKick) {
        const kickVol = Math.min(0.68, percLevel * (isDownbeat ? 0.85 : 0.62));
        const playedSample = this.mixer.assetBank.playCategorySample(
          ctx,
          kickBus,
          'KICK',
          kickCatByMood[this.mood],
          {
            gain: kickVol * 0.42,
            pitchMin: isDownbeat ? 0.96 : 1.0,
            pitchMax: isDownbeat ? 1.03 : 1.08,
            groupKey: 'music_kick',
            maxGroupPolyphony: 3,
          },
        );
        if (playedSample) {
          this.mixer.triggerKickSidechain(isDownbeat ? 0.36 : 0.22, isDownbeat ? 0.16 : 0.11);
        } else {
          // Instant zero-latency procedural fallback while OGG buffers finish warming
          this.playDrumHit(ctx, kickBus, now, isDownbeat ? 96 : 122, isDownbeat ? 0.24 : 0.16, percLevel * 0.16);
        }
      }
    }

    // 1b. Real Sampled Bass Layer (from 150-Bass library, ducked cleanly under Kick)
    const bassHit =
      (cfg.patternAccent === 'boss' && (step % 4 === 2 || step % 8 === 7)) ||
      (cfg.patternAccent === 'battle' && (step % 4 === 2 || step % 8 === 6)) ||
      (cfg.patternAccent === 'march' && step % 8 === 4) ||
      (cfg.patternAccent === 'fanfare' && isDownbeat);
    if (bassHit && percLevel > 0.06 && q !== 'low') {
      this.mixer.assetBank.playCategorySample(
        ctx,
        bassBus,
        'BASS',
        bassCatByMood[this.mood],
        {
          gain: Math.min(0.42, percLevel * 0.44),
          pitchMin: 0.96,
          pitchMax: 1.04,
          groupKey: 'music_bass',
          maxGroupPolyphony: 2,
        },
      );
    }

    // 2. Strings Harmony Arpeggio / Ostinato
    const strLevel = cfg.layers.strings * (0.55 + this.intensity * 0.55);
    if (strLevel > 0.08 && (isBeat || (cfg.patternAccent === 'boss' && q !== 'low'))) {
      const degree = cfg.scale[(step * 2) % cfg.scale.length];
      const hz = midiToHz(cfg.rootMidi + degree);
      this.playWarmNote(ctx, musicBus, now, hz, stepSecDuration(this.bpm, 0.55), strLevel * 0.12, 'triangle', 950);
    }

    // 3. Heroic Brass / Lead Motif (sparse melodic phrases so it stays musical, not chaotic)
    const leadLevel = cfg.layers.lead * (0.4 + this.intensity * 0.65);
    const motifMask =
      cfg.patternAccent === 'calm'
        ? step === 0 || step === 6 || step === 16 || step === 20
        : cfg.patternAccent === 'fanfare'
          ? step % 4 === 0 || step === 10 || step === 26
          : step % 4 === 0 || step === 14 || step === 30;
    if (leadLevel > 0.08 && motifMask && q !== 'low') {
      const melodyPattern = [0, 4, 3, 2, 5, 4, 2, 1];
      const scaleIdx = melodyPattern[Math.floor(step / 4) % melodyPattern.length] % cfg.scale.length;
      const hz = midiToHz(cfg.rootMidi + 12 + cfg.scale[scaleIdx]);
      this.playWarmNote(
        ctx,
        musicBus,
        now,
        hz,
        stepSecDuration(this.bpm, cfg.patternAccent === 'calm' ? 1.1 : 0.68),
        leadLevel * 0.13,
        cfg.patternAccent === 'boss' ? 'sawtooth' : 'triangle',
        1650,
      );
    }
  }

  public triggerStinger(kind: 'boss_phase' | 'victory' | 'defeat' | 'ultimate' | 'parry') {
    if (this.mixer.muted || !this.mixer.settings.dynamicMusic) return;
    const ctx = this.mixer.ensureContext();
    const musicBus = this.mixer.getBusNode('music');
    if (!ctx || !musicBus) return;
    const now = ctx.currentTime;

    if (kind === 'boss_phase') {
      // Dramatic brass drop + sub boom
      this.playDrumHit(ctx, musicBus, now, 78, 0.55, 0.24);
      [0, 3, 6].forEach((semi, idx) => {
        this.playWarmNote(ctx, musicBus, now + idx * 0.09, midiToHz(45 + semi), 0.7, 0.14, 'sawtooth', 1400);
      });
    } else if (kind === 'victory') {
      [55, 59, 62, 67].forEach((m, i) => {
        this.playWarmNote(ctx, musicBus, now + i * 0.11, midiToHz(m), 0.55, 0.15, 'triangle', 2200);
      });
    } else if (kind === 'defeat') {
      [52, 50, 48, 45].forEach((m, i) => {
        this.playWarmNote(ctx, musicBus, now + i * 0.22, midiToHz(m), 0.75, 0.14, 'triangle', 900);
      });
    } else if (kind === 'ultimate') {
      this.playDrumHit(ctx, musicBus, now, 88, 0.4, 0.2);
      this.playWarmNote(ctx, musicBus, now, midiToHz(62), 0.45, 0.11, 'sawtooth', 2400);
    } else {
      this.playWarmNote(ctx, musicBus, now, midiToHz(74), 0.2, 0.11, 'triangle', 2800);
    }
  }

  private playDrumHit(ctx: AudioContext, dest: AudioNode, now: number, startHz: number, dur: number, vol: number) {
    if (ctx.state === 'closed') return;
    if (!Number.isFinite(now) || !Number.isFinite(startHz) || !Number.isFinite(dur) || !Number.isFinite(vol)) return;
    const safeDur = Math.max(0.05, Math.min(2.0, dur));
    const safeHz = Math.max(35, Math.min(800, startHz));
    const safeVol = Math.max(0.001, Math.min(0.6, vol));
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(safeHz, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + safeDur);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(safeVol, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + safeDur);
      osc.connect(gain).connect(dest);
      osc.start(now);
      osc.stop(now + safeDur + 0.03);
    } catch {
      // Ignore transient audio errors
    }
  }

  private playPercTick(ctx: AudioContext, dest: AudioNode, now: number, vol: number) {
    if (ctx.state === 'closed' || !this.mixer.noiseWhite) return;
    if (!Number.isFinite(now) || !Number.isFinite(vol)) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = this.mixer.noiseWhite;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(4200, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(Math.max(0.001, Math.min(0.4, vol)), now);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.055);
      src.connect(hp).connect(g).connect(dest);
      src.start(now);
      src.stop(now + 0.065);
    } catch {
      // Ignore transient audio errors
    }
  }

  private playWarmNote(
    ctx: AudioContext,
    dest: AudioNode,
    now: number,
    hz: number,
    dur: number,
    vol: number,
    type: OscillatorType,
    cutoff: number,
  ) {
    if (ctx.state === 'closed') return;
    if (!Number.isFinite(now) || !Number.isFinite(hz) || !Number.isFinite(dur) || !Number.isFinite(vol) || !Number.isFinite(cutoff)) return;
    const safeDur = Math.max(0.06, Math.min(3.5, dur));
    const safeHz = Math.max(30, Math.min(8000, hz));
    const safeVol = Math.max(0.001, Math.min(0.4, vol));
    const safeCut = Math.max(80, Math.min(18000, cutoff));
    try {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(safeHz, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(safeCut, now);
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(safeVol, now + Math.min(0.045, safeDur * 0.35));
      gain.gain.exponentialRampToValueAtTime(0.0005, now + safeDur);
      osc.connect(filter).connect(gain).connect(dest);
      osc.start(now);
      osc.stop(now + safeDur + 0.03);
    } catch {
      // Ignore transient audio errors
    }
  }

  public dispose() {
    if (this.droneOscA) {
      try {
        this.droneOscA.stop();
        this.droneOscA.disconnect();
      } catch {}
    }
    if (this.droneOscB) {
      try {
        this.droneOscB.stop();
        this.droneOscB.disconnect();
      } catch {}
    }
    if (this.choirOsc) {
      try {
        this.choirOsc.stop();
        this.choirOsc.disconnect();
      } catch {}
    }
    this.droneOscA = null;
    this.droneOscB = null;
    this.choirOsc = null;
    this.droneGain = null;
    this.choirGain = null;
    this.boundCtx = null;
    this.started = false;
  }
}

function stepSecDuration(bpm: number, beats: number): number {
  return (60 / Math.max(60, bpm)) * beats;
}
