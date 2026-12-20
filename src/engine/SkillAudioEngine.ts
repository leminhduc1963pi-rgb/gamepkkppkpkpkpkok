import { AudioMixer, AllocatedRoute } from './AudioMixer';
import {
  SkillArchetypeVfxPattern,
  SkillDefinition,
  SkillElement,
} from './SkillCore';
import type { SkillAudioStage } from './audio';

export type SkillSoundSignature =
  | 'meteor_drop'
  | 'sword_rain'
  | 'dragon_breath'
  | 'phoenix_rebirth'
  | 'fire_tornado'
  | 'ice_storm'
  | 'lightning_spear'
  | 'black_hole_devour'
  | 'time_crystal'
  | 'reverse_gravity'
  | 'plasma_beam'
  | 'crescent_slash'
  | 'shockwave_nova'
  | 'energy_dome'
  | 'spirit_summon'
  | 'cosmic_explosion';

export interface SkillAudioContextHint {
  element: SkillElement;
  pattern?: SkillArchetypeVfxPattern;
  vfxType?: string;
  effect?: string;
  isUltimate?: boolean;
  pitchScale?: number;
  skillName?: string;
}

export function resolveSkillSignature(hint: SkillAudioContextHint): SkillSoundSignature {
  if (hint.effect === 'timeFreeze' || hint.pattern === 'time_crystal') return 'time_crystal';
  if (hint.effect === 'reverseGravity') return 'reverse_gravity';
  if (hint.isUltimate || hint.pattern === 'cosmic_explosion') return 'cosmic_explosion';
  if (hint.pattern === 'meteor_drop' || hint.vfxType === 'meteor') return 'meteor_drop';
  if (hint.pattern === 'sword_rain' || (hint.skillName && hint.skillName.includes('Vạn Kiếm'))) return 'sword_rain';
  if (hint.pattern === 'phoenix_rebirth') return 'phoenix_rebirth';
  if (hint.pattern === 'dragon_breath' || hint.vfxType === 'dragon' || hint.element === 'dragon') return 'dragon_breath';
  if (hint.pattern === 'black_hole_devour' || hint.pattern === 'void_rift' || hint.vfxType === 'void' || hint.vfxType === 'portal') return 'black_hole_devour';
  if (hint.pattern === 'lightning_spear' || hint.vfxType === 'lightning' || hint.element === 'lightning') return 'lightning_spear';
  if (hint.pattern === 'ice_storm' || hint.vfxType === 'ice' || hint.element === 'ice' || hint.element === 'water') return 'ice_storm';
  if (hint.pattern === 'fire_tornado' || hint.vfxType === 'fire' || hint.vfxType === 'lava' || hint.vfxType === 'tornado' || hint.element === 'fire') return 'fire_tornado';
  if (hint.pattern === 'plasma_beam' || hint.pattern === 'orbital_arcs' || hint.vfxType === 'beam') return 'plasma_beam';
  if (hint.pattern === 'spirit_summon' || hint.pattern === 'avatar_transform' || hint.effect === 'summon' || hint.effect === 'transform') return 'spirit_summon';
  if (hint.pattern === 'energy_dome' || hint.pattern === 'qi_meridian' || hint.vfxType === 'holy' || hint.effect === 'shield' || hint.element === 'holy' || hint.element === 'qi') return 'energy_dome';
  if (hint.pattern === 'shockwave_nova' || hint.vfxType === 'shockwave' || hint.element === 'earth') return 'shockwave_nova';
  return 'crescent_slash';
}

export class SkillAudioEngine {
  constructor(private readonly mixer: AudioMixer) {}

  public playSkillStage(
    stage: SkillAudioStage,
    hint: SkillAudioContextHint,
    posOrDist: { x: number; y: number; z: number } | number = 0,
  ) {
    const sig = resolveSkillSignature(hint);
    const key = `sk2_${sig}_${stage}`;
    if (!this.mixer.canTrigger(key, stage === 'impact' || stage === 'explosion' ? 50 : 65)) return;

    const worldPos = typeof posOrDist === 'number' ? undefined : posOrDist;
    const fallbackDist = typeof posOrDist === 'number' ? posOrDist : 0;
    const isUlt = Boolean(hint.isUltimate || sig === 'cosmic_explosion');

    // Dramatic ducking on ultimate or heavy spatial distortions so skills punch cleanly
    if (
      (isUlt || sig === 'time_crystal' || sig === 'meteor_drop' || sig === 'black_hole_devour') &&
      (stage === 'explosion' || stage === 'impact' || stage === 'charging')
    ) {
      this.mixer.triggerDucking(isUlt ? 0.32 : 0.48, isUlt ? 1.15 : 0.75);
    }

    const dur = isUlt ? 1.05 : stage === 'explosion' || stage === 'shockwave' ? 0.85 : 0.55;
    const route = this.mixer.allocateRoute(isUlt ? 'cinematic' : 'skills', dur, {
      worldPos,
      priority: isUlt ? 10 : stage === 'impact' || stage === 'explosion' ? 8 : 6,
      maxDistance: isUlt ? 240 : 140,
      pitchScale: hint.pitchScale ?? 1.0,
      reverbSend: sig === 'time_crystal' || sig === 'energy_dome' || sig === 'black_hole_devour' ? 0.45 : 0.32,
    });
    if (!route) return;

    const scalarAtten = worldPos ? 1.0 : 1 / (1 + Math.max(0, fallbackDist) * 0.05);
    const amp = Math.min(1.45, (isUlt ? 1.28 : 1.0) * scalarAtten);

    if (stage === 'casting' || stage === 'charging') {
      this.playCastSignature(route, sig, stage === 'charging', amp);
    } else if (stage === 'release' || stage === 'projectile') {
      this.playReleaseSignature(route, sig, amp);
    } else if (stage === 'dissipation') {
      this.playDissipationSignature(route, sig, amp);
    } else {
      // impact / explosion / shockwave
      this.playImpactSignature(route, sig, stage, amp);
    }
  }

  public previewSignature(sig: SkillSoundSignature, worldPos?: { x: number; y: number; z: number }) {
    const route = this.mixer.allocateRoute(sig === 'cosmic_explosion' ? 'cinematic' : 'skills', 1.1, {
      worldPos,
      priority: 10,
      bypassCulling: true,
      reverbSend: 0.35,
    });
    if (!route) return;
    if (sig === 'cosmic_explosion' || sig === 'time_crystal') {
      this.mixer.triggerDucking(0.32, 1.0);
    }
    this.playImpactSignature(route, sig, sig === 'cosmic_explosion' ? 'explosion' : 'impact', 1.15);
  }

  // =========================================================================
  // PHASE 1: CASTING / CHARGING SIGNATURES (Tension & Elemental Build-Up)
  // =========================================================================
  private playCastSignature(route: AllocatedRoute, sig: SkillSoundSignature, isCharging: boolean, amp: number) {
    const { ctx, now, input, dopplerScale } = route;
    const p = dopplerScale;

    switch (sig) {
      case 'time_crystal': {
        // Crystalline clockwork ticks + rising time tension
        [0, 0.1, 0.2].forEach((off, i) => {
          this.tone(ctx, input, now + off, (2100 + i * 240) * p, 1400, 0.06, 'sine', 0.1 * amp);
        });
        this.tone(ctx, input, now, 180 * p, 720 * p, 0.34, 'triangle', 0.11 * amp);
        break;
      }
      case 'black_hole_devour':
      case 'reverse_gravity': {
        // Vacuum reverse-suction swell
        this.noise(ctx, input, now, 0.38, 'bandpass', 240, 2200, 0.13 * amp);
        this.tone(ctx, input, now, 65 * p, 240 * p, 0.38, 'sawtooth', 0.1 * amp);
        break;
      }
      case 'lightning_spear': {
        // Static high-voltage corona crackles
        this.tone(ctx, input, now, 120 * p, 480 * p, 0.3, 'sawtooth', 0.11 * amp);
        this.noise(ctx, input, now, 0.26, 'highpass', 2400, 4800, 0.11 * amp);
        this.tone(ctx, input, now + 0.11, 2200 * p, 840, 0.05, 'square', 0.07 * amp);
        break;
      }
      case 'meteor_drop':
      case 'cosmic_explosion': {
        // Deep orbital rumble + harmonic power gather
        this.tone(ctx, input, now, 58 * p, 155 * p, 0.42, 'sawtooth', 0.15 * amp);
        this.tone(ctx, input, now, 220 * p, 660 * p, 0.4, 'sine', 0.1 * amp);
        this.noise(ctx, input, now, 0.4, 'bandpass', 320, 1400, 0.12 * amp);
        break;
      }
      case 'sword_rain':
      case 'crescent_slash': {
        // Resonant dual-blade steel shimmer
        this.tone(ctx, input, now, 880 * p, 1320 * p, 0.28, 'sine', 0.09 * amp);
        this.tone(ctx, input, now + 0.03, 1318 * p, 1760 * p, 0.26, 'triangle', 0.07 * amp);
        break;
      }
      case 'ice_storm': {
        this.tone(ctx, input, now, 1480 * p, 2240 * p, 0.28, 'sine', 0.09 * amp);
        this.noise(ctx, input, now, 0.26, 'highpass', 2600, 1600, 0.08 * amp);
        break;
      }
      case 'dragon_breath':
      case 'phoenix_rebirth': {
        this.tone(ctx, input, now, 95 * p, 280 * p, 0.34, 'sawtooth', 0.13 * amp);
        this.noise(ctx, input, now, 0.32, 'bandpass', 420, 1550, 0.11 * amp);
        break;
      }
      default: {
        const base = sig === 'plasma_beam' ? 320 : sig === 'energy_dome' ? 440 : 210;
        this.tone(ctx, input, now, base * p, base * (isCharging ? 2.4 : 1.7) * p, 0.32, 'triangle', 0.11 * amp);
        this.noise(ctx, input, now, 0.28, 'bandpass', 550, 1800, 0.09 * amp);
      }
    }
  }

  // =========================================================================
  // PHASE 2: RELEASE / PROJECTILE SIGNATURES
  // =========================================================================
  private playReleaseSignature(route: AllocatedRoute, sig: SkillSoundSignature, amp: number) {
    const { ctx, now, input, dopplerScale } = route;
    const p = dopplerScale;

    if (sig === 'sword_rain' || sig === 'crescent_slash') {
      // Multi-blade whistling steel launch
      [0, 0.05, 0.1].forEach((d, idx) => {
        this.noise(ctx, input, now + d, 0.16, 'highpass', 2200 + idx * 400, 620, 0.11 * amp);
        this.tone(ctx, input, now + d, (920 + idx * 210) * p, 310, 0.16, 'triangle', 0.09 * amp);
      });
    } else if (sig === 'plasma_beam') {
      this.tone(ctx, input, now, 1180 * p, 260, 0.32, 'sawtooth', 0.14 * amp);
      this.noise(ctx, input, now, 0.3, 'bandpass', 3200, 900, 0.14 * amp);
    } else if (sig === 'lightning_spear') {
      this.noise(ctx, input, now, 0.14, 'highpass', 2600, 800, 0.15 * amp);
      this.tone(ctx, input, now, 1650 * p, 190, 0.2, 'square', 0.12 * amp);
    } else {
      this.tone(ctx, input, now, 560 * p, 150, 0.26, 'triangle', 0.13 * amp);
      this.noise(ctx, input, now, 0.24, 'bandpass', 1500, 420, 0.12 * amp);
    }
  }

  // =========================================================================
  // PHASE 3: IMPACT / EXPLOSION / SHOCKWAVE SIGNATURES (The 16 Signatures)
  // =========================================================================
  private playImpactSignature(
    route: AllocatedRoute,
    sig: SkillSoundSignature,
    stage: SkillAudioStage,
    amp: number,
  ) {
    const { ctx, now, input, dopplerScale, lod } = route;
    const p = dopplerScale;
    const isShock = stage === 'shockwave';

    switch (sig) {
      case 'meteor_drop': {
        // 1. Incoming atmospheric scream (falling whistle) -> 2. Tectonic crater boom + rock debris
        this.tone(ctx, input, now, 1480 * p, 130, 0.22, 'triangle', 0.12 * amp);
        this.noise(ctx, input, now, 0.22, 'bandpass', 2400, 260, 0.14 * amp);
        this.tone(ctx, input, now + 0.14, 108, 28, 0.65, 'sine', 0.28 * amp);
        this.tone(ctx, input, now + 0.14, 165, 42, 0.52, 'sawtooth', 0.18 * amp);
        this.noise(ctx, input, now + 0.14, 0.72, 'lowpass', 1450, 75, 0.24 * amp);
        break;
      }

      case 'sword_rain': {
        // Staggered 6-blade celestial sword rain + metallic chorus
        const offsets = lod === 'far' ? [0, 0.09] : [0, 0.05, 0.1, 0.15, 0.2, 0.26];
        offsets.forEach((off, idx) => {
          const ring = (1450 + (idx % 3) * 320) * p;
          this.tone(ctx, input, now + off, ring, ring * 1.12, 0.22, 'sine', 0.09 * amp);
          this.noise(ctx, input, now + off, 0.12, 'highpass', 2400, 750, 0.1 * amp);
          this.tone(ctx, input, now + off, 190, 52, 0.12, 'triangle', 0.1 * amp);
        });
        break;
      }

      case 'dragon_breath': {
        // Deep majestic Dragon Roar + blazing breath torrent
        this.tone(ctx, input, now, 145 * p, 52, 0.74, 'sawtooth', 0.22 * amp);
        this.tone(ctx, input, now, 92 * p, 34, 0.78, 'sine', 0.24 * amp);
        this.tone(ctx, input, now + 0.06, 260 * p, 118, 0.55, 'sawtooth', 0.12 * amp);
        this.noise(ctx, input, now, 0.72, 'bandpass', 980, 220, 0.2 * amp);
        break;
      }

      case 'phoenix_rebirth': {
        // Expressive Phoenix Cry + blazing solar flare wings
        this.tone(ctx, input, now, 1180 * p, 1680 * p, 0.16, 'sawtooth', 0.12 * amp);
        this.tone(ctx, input, now + 0.16, 1680 * p, 740, 0.42, 'sawtooth', 0.14 * amp);
        this.tone(ctx, input, now, 110, 36, 0.5, 'sine', 0.22 * amp);
        this.noise(ctx, input, now, 0.62, 'bandpass', 1800, 380, 0.18 * amp);
        break;
      }

      case 'fire_tornado': {
        // Swirling inferno vortex + low heat rumble + ember pops
        this.tone(ctx, input, now, 130, 42, 0.58, 'sawtooth', 0.18 * amp);
        this.noise(ctx, input, now, 0.68, 'bandpass', 620, 1900, 0.19 * amp);
        this.noise(ctx, input, now + 0.22, 0.45, 'lowpass', 920, 140, 0.16 * amp);
        [0.08, 0.21, 0.35].forEach((d) => {
          this.noise(ctx, input, now + d, 0.05, 'highpass', 3200, 1400, 0.09 * amp);
        });
        break;
      }

      case 'ice_storm': {
        // Shattering glacier crystals + freezing gale
        [0, 0.06, 0.13].forEach((d, idx) => {
          const f = (2200 + idx * 520) * p;
          this.tone(ctx, input, now + d, f, f * 0.78, 0.24, 'sine', 0.11 * amp);
          this.noise(ctx, input, now + d, 0.09, 'highpass', 3400, 1800, 0.13 * amp);
        });
        this.noise(ctx, input, now, 0.55, 'bandpass', 1900, 620, 0.14 * amp);
        this.tone(ctx, input, now, 125, 38, 0.32, 'sine', 0.16 * amp);
        break;
      }

      case 'lightning_spear': {
        // Whip-crack thunderbolt + multi-arc electrical zaps + thunder boom
        this.noise(ctx, input, now, 0.06, 'highpass', 3200, 1100, 0.24 * amp);
        this.tone(ctx, input, now, 118, 32, 0.55, 'sine', 0.25 * amp);
        [0, 0.07, 0.14].forEach((d, i) => {
          this.tone(ctx, input, now + d, (1950 - i * 320) * p, 240, 0.11, 'sawtooth', 0.15 * amp);
        });
        this.noise(ctx, input, now + 0.06, 0.6, 'lowpass', 1600, 95, 0.19 * amp);
        break;
      }

      case 'black_hole_devour': {
        // Singularity implode -> void warp chord + eerie vacuum bass
        this.noise(ctx, input, now, 0.24, 'bandpass', 2200, 180, 0.17 * amp);
        this.tone(ctx, input, now + 0.1, 86, 26, 0.72, 'sine', 0.27 * amp);
        this.tone(ctx, input, now + 0.1, 185 * p, 92, 0.64, 'sawtooth', 0.14 * amp);
        this.tone(ctx, input, now + 0.12, 261 * p, 130, 0.58, 'triangle', 0.1 * amp);
        break;
      }

      case 'time_crystal': {
        // Iconic Time-Stop Bass Dive + crystalline freeze chime
        this.tone(ctx, input, now, 1520 * p, 34, 0.44, 'sawtooth', 0.22 * amp);
        this.tone(ctx, input, now, 110, 28, 0.65, 'sine', 0.26 * amp);
        this.noise(ctx, input, now, 0.18, 'bandpass', 3200, 220, 0.16 * amp);
        this.tone(ctx, input, now + 0.22, 1760 * p, 1756 * p, 0.55, 'sine', 0.09 * amp);
        break;
      }

      case 'reverse_gravity': {
        // Anti-gravity upward magnetic rise -> heavy drop
        this.tone(ctx, input, now, 72 * p, 780 * p, 0.36, 'sawtooth', 0.17 * amp);
        this.noise(ctx, input, now, 0.38, 'bandpass', 280, 2400, 0.15 * amp);
        this.tone(ctx, input, now + 0.34, 135, 34, 0.4, 'sine', 0.22 * amp);
        break;
      }

      case 'plasma_beam': {
        // Sustained high-energy laser beam + sizzling plasma core
        this.tone(ctx, input, now, 340 * p, 145, 0.56, 'sawtooth', 0.18 * amp);
        this.tone(ctx, input, now, 680 * p, 290, 0.52, 'square', 0.09 * amp);
        this.noise(ctx, input, now, 0.58, 'bandpass', 2900, 820, 0.18 * amp);
        break;
      }

      case 'energy_dome': {
        // Celestial major-9th harmonic bell + barrier shimmer
        [440, 554.37, 659.25, 987.77].forEach((hz, idx) => {
          this.tone(ctx, input, now + idx * 0.025, hz * p, hz * 1.004 * p, 0.52, 'sine', 0.08 * amp);
        });
        this.tone(ctx, input, now, 110, 55, 0.35, 'triangle', 0.14 * amp);
        break;
      }

      case 'spirit_summon': {
        // Ancient temple gong + spirit howl + ethereal chime
        this.tone(ctx, input, now, 196 * p, 192 * p, 0.72, 'triangle', 0.18 * amp);
        this.tone(ctx, input, now, 392 * p, 384 * p, 0.65, 'sine', 0.12 * amp);
        this.tone(ctx, input, now + 0.08, 784 * p, 1175 * p, 0.45, 'sine', 0.09 * amp);
        this.noise(ctx, input, now, 0.4, 'bandpass', 520, 1600, 0.13 * amp);
        break;
      }

      case 'shockwave_nova': {
        // Ground quake boom + radial shockwave ring
        this.tone(ctx, input, now, 115, 29, 0.58, 'sine', 0.26 * amp);
        this.tone(ctx, input, now, 165, 44, 0.44, 'sawtooth', 0.16 * amp);
        this.noise(ctx, input, now, 0.52, 'lowpass', 1100, 90, 0.21 * amp);
        break;
      }

      case 'cosmic_explosion': {
        // 4-PHASE ULTIMATE AUDIO DIRECTION!
        // Phase A (0.00s): Cosmic tension horn & snap
        this.noise(ctx, input, now, 0.08, 'highpass', 3200, 1400, 0.18 * amp);
        this.tone(ctx, input, now, 220 * p, 440 * p, 0.1, 'sawtooth', 0.14 * amp);
        // Phase C (0.11s): Cataclysmic 3-octave detonation after 30ms dramatic beat
        this.tone(ctx, input, now + 0.11, 96, 26, 0.85, 'sine', 0.32 * amp);
        this.tone(ctx, input, now + 0.11, 148 * p, 38, 0.72, 'sawtooth', 0.2 * amp);
        this.tone(ctx, input, now + 0.12, 880 * p, 1320 * p, 0.65, 'triangle', 0.11 * amp);
        this.noise(ctx, input, now + 0.11, 0.88, 'lowpass', 2400, 82, 0.25 * amp);
        // Phase D (0.42s): Aftershock echo boom
        this.tone(ctx, input, now + 0.42, 72, 28, 0.5, 'sine', 0.16 * amp);
        break;
      }

      case 'crescent_slash':
      default: {
        // Razor energy slash arc + crisp metallic edge + shock thump
        this.noise(ctx, input, now, isShock ? 0.44 : 0.26, 'bandpass', 2400, 420, 0.17 * amp);
        this.tone(ctx, input, now, 380 * p, 64, 0.24, 'sawtooth', 0.16 * amp);
        this.tone(ctx, input, now, 1680 * p, 2120 * p, 0.22, 'sine', 0.08 * amp);
        break;
      }
    }
  }

  // =========================================================================
  // PHASE 4: DISSIPATION SHIMMER
  // =========================================================================
  private playDissipationSignature(route: AllocatedRoute, sig: SkillSoundSignature, amp: number) {
    const { ctx, now, input, dopplerScale } = route;
    const base = sig === 'time_crystal' || sig === 'ice_storm' ? 1180 : sig === 'black_hole_devour' ? 320 : 660;
    this.tone(ctx, input, now, base * dopplerScale, base * 1.45 * dopplerScale, 0.32, 'sine', 0.08 * amp);
    this.noise(ctx, input, now, 0.28, 'highpass', 1800, 3400, 0.05 * amp);
  }

  public playSkillDefinitionStage(
    stage: SkillAudioStage,
    def: SkillDefinition,
    posOrDist: { x: number; y: number; z: number } | number = 0,
  ) {
    this.playSkillStage(
      stage,
      {
        element: def.element,
        pattern: def.vfx.pattern,
        isUltimate: def.category9 === 'ultimate',
        pitchScale: def.audio.pitchScale,
        skillName: def.name,
      },
      posOrDist,
    );
  }

  private tone(
    ctx: AudioContext,
    dest: AudioNode,
    when: number,
    fStart: number,
    fEnd: number,
    dur: number,
    type: OscillatorType,
    peak: number,
  ) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(24, fStart), when);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, fEnd), when + Math.max(0.03, dur));
    g.gain.setValueAtTime(0.0008, when);
    g.gain.linearRampToValueAtTime(Math.max(0.001, peak), when + Math.min(0.022, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0005, when + Math.max(0.04, dur));
    osc.connect(g).connect(dest);
    osc.start(when);
    osc.stop(when + dur + 0.04);
  }

  private noise(
    ctx: AudioContext,
    dest: AudioNode,
    when: number,
    dur: number,
    filterType: BiquadFilterType,
    fStart: number,
    fEnd: number,
    peak: number,
  ) {
    const buf = this.mixer.noisePink || this.mixer.noiseWhite;
    if (!buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(Math.max(40, fStart), when);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), when + Math.max(0.03, dur));
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0008, when);
    g.gain.linearRampToValueAtTime(Math.max(0.001, peak), when + Math.min(0.02, dur * 0.22));
    g.gain.exponentialRampToValueAtTime(0.0005, when + Math.max(0.04, dur));
    src.connect(f).connect(g).connect(dest);
    src.start(when);
    src.stop(when + dur + 0.04);
  }
}
