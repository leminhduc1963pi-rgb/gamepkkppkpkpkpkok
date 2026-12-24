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
  bassGain?: number;
  skillName?: string;
  skillId?: string;
  slot?: number;
  category9?: string;
  isPlayerCaster?: boolean;
}

export interface SkillAudioFingerprint {
  signature: SkillSoundSignature;
  keyTag: string;
  pitchFactor: number;
  intervalRatio: number;
  chordThirdRatio: number;
  timbreA: OscillatorType;
  timbreB: OscillatorType;
  noiseBandHz: number;
  noiseEndHz: number;
  subDropHz: number;
  pulseCount: 1 | 2 | 3;
  arpStepSec: number;
  bassBoost: number;
  brightBoost: number;
}

const FINGERPRINT_INTERVALS = [1.189, 1.25, 1.335, 1.498, 1.667, 1.782, 2.0, 2.245, 2.497, 2.667];
const FINGERPRINT_THIRDS = [1.122, 1.189, 1.25, 1.335, 1.414, 1.498];

function hashStringDeterministic(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function computeSkillAudioFingerprint(hint: SkillAudioContextHint): SkillAudioFingerprint {
  const sig = resolveSkillSignature(hint);
  const slotNum = Number.isFinite(hint.slot) ? Math.max(0, Number(hint.slot)) : 0;
  const seedStr = `${hint.skillId || ''}|${hint.slot ?? ''}|${hint.element}|${hint.pattern || ''}|${hint.skillName || sig}`;
  const h1 = hashStringDeterministic(seedStr);
  const h2 = hashStringDeterministic(`${seedStr}#v2`);

  // Chromatic pitch offset mapped cleanly from slot + hash so every one of 1020+ skills shifts noticeably
  const semiOffset = ((slotNum * 7 + (h1 % 13)) % 15) - 7; // -7 .. +7 semitones
  const fineDetune = 0.96 + ((h2 % 100) / 100) * 0.08;
  const rawPitch = Math.pow(2, semiOffset / 12) * fineDetune * (hint.pitchScale ?? 1.0);
  const pitchFactor = Math.max(0.62, Math.min(1.65, rawPitch));

  const intervalRatio = FINGERPRINT_INTERVALS[(h1 >>> 4) % FINGERPRINT_INTERVALS.length];
  const chordThirdRatio = FINGERPRINT_THIRDS[(h2 >>> 3) % FINGERPRINT_THIRDS.length];

  const elem = hint.element || 'cosmic';
  const timbrePoolA: OscillatorType[] =
    elem === 'holy' || elem === 'ice' || elem === 'water' || elem === 'wind'
      ? ['sine', 'triangle', 'sine']
      : elem === 'lightning' || elem === 'fire' || elem === 'dragon' || elem === 'void' || elem === 'shadow'
        ? ['sawtooth', 'triangle', 'sawtooth']
        : ['triangle', 'sawtooth', 'sine'];
  const timbreA = timbrePoolA[(h1 >>> 8) % timbrePoolA.length];
  const timbreB: OscillatorType = (h2 & 1) === 0 ? 'sine' : 'triangle';

  const baseNoise =
    elem === 'ice' || elem === 'wind' || elem === 'lightning'
      ? 1900
      : elem === 'earth' || elem === 'void' || elem === 'shadow'
        ? 620
        : 1150;
  const noiseBandHz = Math.max(320, Math.min(4400, baseNoise * (0.68 + ((h1 >>> 12) % 90) / 100)));
  const noiseEndHz = Math.max(120, Math.min(4200, noiseBandHz * (0.28 + ((h2 >>> 10) % 130) / 100)));
  const subDropHz = Math.max(46, Math.min(155, 62 + ((h1 >>> 16) % 75)));
  const pulseCount = (((h1 >>> 20) % 3) + 1) as 1 | 2 | 3;
  const arpStepSec = 0.032 + ((h2 >>> 14) % 45) / 1000;
  const bassBoost = Math.max(0.75, Math.min(1.45, hint.bassGain ?? (0.9 + ((h1 >>> 22) % 40) / 100)));
  const brightBoost = 0.8 + ((h2 >>> 18) % 50) / 100;
  const keyTag = hint.skillId || (slotNum > 0 ? `slot_${slotNum}` : sig);

  return {
    signature: sig,
    keyTag,
    pitchFactor,
    intervalRatio,
    chordThirdRatio,
    timbreA,
    timbreB,
    noiseBandHz,
    noiseEndHz,
    subDropHz,
    pulseCount,
    arpStepSec,
    bassBoost,
    brightBoost,
  };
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
  private activeRoute: AllocatedRoute | null = null;

  constructor(private readonly mixer: AudioMixer) {}

  public playSkillStage(
    stage: SkillAudioStage,
    hint: SkillAudioContextHint,
    posOrDist: { x: number; y: number; z: number } | number = 0,
  ) {
    const fp = computeSkillAudioFingerprint(hint);
    const sig = fp.signature;
    const worldPos = typeof posOrDist === 'number' ? undefined : posOrDist;
    const fallbackDist = typeof posOrDist === 'number' ? posOrDist : 0;
    const distEstimate = worldPos
      ? Math.hypot(
          worldPos.x - this.mixer.listenerPos.x,
          worldPos.y - this.mixer.listenerPos.y,
          worldPos.z - this.mixer.listenerPos.z,
        )
      : fallbackDist;

    // Cull extremely distant non-player skills early so offscreen AI heroes don't flood the mixer
    if (!hint.isPlayerCaster && distEstimate > 145) return;

    const key = `sk2_${fp.keyTag}_${stage}`;
    const minIntervalMs =
      !hint.isPlayerCaster && distEstimate > 65
        ? 165
        : stage === 'impact' || stage === 'explosion'
          ? 34
          : 42;
    if (!this.mixer.canTrigger(key, minIntervalMs)) return;

    const isUlt = Boolean(hint.isUltimate || sig === 'cosmic_explosion');

    // Only duck mix when ultimate/distortion occurs near enough to matter to the listener
    if (
      distEstimate <= 65 &&
      (isUlt || sig === 'time_crystal' || sig === 'meteor_drop' || sig === 'black_hole_devour') &&
      (stage === 'explosion' || stage === 'impact' || stage === 'charging')
    ) {
      this.mixer.triggerDucking(isUlt ? 0.34 : 0.5, isUlt ? 1.1 : 0.72);
    }

    const dur = isUlt ? 1.05 : stage === 'explosion' || stage === 'shockwave' ? 0.85 : 0.55;
    const skillPriority = isUlt
      ? (hint.isPlayerCaster || distEstimate < 50 ? 10 : 7)
      : stage === 'impact' || stage === 'explosion'
        ? 8
        : 6;
    const route = this.mixer.allocateRoute(isUlt ? 'cinematic' : 'skills', dur, {
      worldPos,
      priority: skillPriority,
      maxDistance: isUlt ? (hint.isPlayerCaster ? 185 : 145) : (hint.isPlayerCaster ? 140 : 110),
      pitchScale: fp.pitchFactor,
      reverbSend: sig === 'time_crystal' || sig === 'energy_dome' || sig === 'black_hole_devour' ? 0.45 : 0.32,
      sourceId: `skill_${hint.skillId || sig}`,
      eventId: `${sig}:${stage}`,
    });
    if (!route) return;

    const scalarAtten = worldPos ? 1.0 : 1 / (1 + Math.max(0, fallbackDist) * 0.05);
    const amp = Math.min(1.45, (isUlt ? 1.28 : 1.0) * scalarAtten);

    const prevRoute = this.activeRoute;
    this.activeRoute = route;
    try {
      if (stage === 'casting' || stage === 'charging') {
        this.playCastSignature(route, fp, stage === 'charging', amp);
      } else if (stage === 'release' || stage === 'projectile') {
        this.playReleaseSignature(route, fp, amp);
      } else if (stage === 'dissipation') {
        this.playDissipationSignature(route, fp, amp);
      } else {
        // impact / explosion / shockwave
        this.playImpactSignature(route, fp, stage, amp);
      }
    } finally {
      this.activeRoute = prevRoute;
    }
  }

  public previewSignature(sig: SkillSoundSignature, worldPos?: { x: number; y: number; z: number }) {
    const route = this.mixer.allocateRoute(sig === 'cosmic_explosion' ? 'cinematic' : 'skills', 1.1, {
      worldPos,
      priority: 10,
      bypassCulling: true,
      reverbSend: 0.35,
      sourceId: `skill_preview_${sig}`,
      eventId: `preview_${sig}`,
    });
    if (!route) return;
    if (sig === 'cosmic_explosion' || sig === 'time_crystal') {
      this.mixer.triggerDucking(0.32, 1.0);
    }
    const fp = computeSkillAudioFingerprint({
      element: 'cosmic',
      pattern: sig === 'reverse_gravity' ? undefined : sig,
      effect: sig === 'reverse_gravity' ? 'reverseGravity' : undefined,
    });
    const prevRoute = this.activeRoute;
    this.activeRoute = route;
    try {
      this.playImpactSignature(route, fp, sig === 'cosmic_explosion' ? 'explosion' : 'impact', 1.15);
    } finally {
      this.activeRoute = prevRoute;
    }
  }

  // =========================================================================
  // PHASE 1: CASTING / CHARGING SIGNATURES (Per-Skill Pitch & Harmonic Build)
  // =========================================================================
  private playCastSignature(route: AllocatedRoute, fp: SkillAudioFingerprint, isCharging: boolean, amp: number) {
    const { ctx, now, input, dopplerScale } = route;
    const p = dopplerScale;
    const sig = fp.signature;

    // Harmonic overtone voice unique to each skillId/slot
    this.tone(ctx, input, now + 0.015, 290 * p * fp.chordThirdRatio, 540 * p * fp.intervalRatio, 0.24, fp.timbreB, 0.055 * amp * fp.brightBoost);

    switch (sig) {
      case 'time_crystal': {
        for (let i = 0; i < fp.pulseCount + 1; i++) {
          const off = i * (fp.arpStepSec + 0.045);
          this.tone(ctx, input, now + off, (1750 + i * 260) * p, 1280 * p, 0.07, 'sine', 0.095 * amp);
        }
        this.tone(ctx, input, now, 180 * p, 720 * p, 0.34, fp.timbreA, 0.1 * amp);
        break;
      }
      case 'black_hole_devour':
      case 'reverse_gravity': {
        this.noise(ctx, input, now, 0.38, 'bandpass', Math.max(180, fp.noiseEndHz * 0.4), Math.max(900, fp.noiseBandHz * 1.4), 0.13 * amp);
        this.tone(ctx, input, now, fp.subDropHz * p, 240 * p * fp.chordThirdRatio, 0.38, fp.timbreA, 0.1 * amp);
        break;
      }
      case 'lightning_spear': {
        this.tone(ctx, input, now, 120 * p, 480 * p * fp.intervalRatio, 0.3, fp.timbreA, 0.11 * amp);
        this.noise(ctx, input, now, 0.26, 'highpass', Math.max(1600, fp.noiseBandHz), 4200, 0.1 * amp);
        this.tone(ctx, input, now + fp.arpStepSec, 1950 * p, 840 * p, 0.06, 'triangle', 0.07 * amp);
        break;
      }
      case 'meteor_drop':
      case 'cosmic_explosion': {
        this.tone(ctx, input, now, fp.subDropHz * 0.75 * p, 165 * p, 0.42, 'sawtooth', 0.14 * amp * fp.bassBoost);
        this.tone(ctx, input, now, 220 * p * fp.chordThirdRatio, 660 * p * fp.intervalRatio, 0.4, 'sine', 0.095 * amp);
        this.noise(ctx, input, now, 0.4, 'bandpass', 320, fp.noiseBandHz, 0.12 * amp);
        break;
      }
      case 'sword_rain':
      case 'crescent_slash': {
        for (let i = 0; i < fp.pulseCount; i++) {
          const off = i * fp.arpStepSec;
          const hz = (760 + i * 240) * p;
          this.tone(ctx, input, now + off, hz, hz * fp.intervalRatio, 0.22, i % 2 === 0 ? 'sine' : fp.timbreB, 0.075 * amp);
        }
        break;
      }
      case 'ice_storm': {
        this.tone(ctx, input, now, 1380 * p, 1980 * p * fp.chordThirdRatio, 0.28, 'sine', 0.09 * amp);
        this.noise(ctx, input, now, 0.26, 'highpass', 2400, 1400, 0.08 * amp);
        break;
      }
      case 'dragon_breath':
      case 'phoenix_rebirth': {
        this.tone(ctx, input, now, fp.subDropHz * 1.15 * p, 290 * p, 0.34, 'sawtooth', 0.12 * amp);
        this.noise(ctx, input, now, 0.32, 'bandpass', 420, fp.noiseBandHz, 0.11 * amp);
        break;
      }
      default: {
        const base = (sig === 'plasma_beam' ? 320 : sig === 'energy_dome' ? 440 : 210) * p;
        this.tone(ctx, input, now, base, base * (isCharging ? 2.4 : 1.7) * fp.chordThirdRatio, 0.32, fp.timbreA, 0.11 * amp);
        this.noise(ctx, input, now, 0.28, 'bandpass', fp.noiseBandHz * 0.6, fp.noiseBandHz * 1.5, 0.09 * amp);
      }
    }
  }

  // =========================================================================
  // PHASE 2: RELEASE / PROJECTILE SIGNATURES
  // =========================================================================
  private playReleaseSignature(route: AllocatedRoute, fp: SkillAudioFingerprint, amp: number) {
    const { ctx, now, input, dopplerScale } = route;
    const p = dopplerScale;
    const sig = fp.signature;

    if (sig === 'sword_rain' || sig === 'crescent_slash') {
      for (let idx = 0; idx < Math.max(2, fp.pulseCount + 1); idx++) {
        const d = idx * fp.arpStepSec;
        this.noise(ctx, input, now + d, 0.16, 'highpass', fp.noiseBandHz + idx * 320, 620, 0.1 * amp);
        this.tone(ctx, input, now + d, (820 + idx * 210) * p, 310 * fp.chordThirdRatio, 0.16, fp.timbreB, 0.085 * amp);
      }
    } else if (sig === 'plasma_beam') {
      this.tone(ctx, input, now, 1080 * p, 240, 0.32, 'sawtooth', 0.13 * amp);
      this.tone(ctx, input, now, 1080 * p * fp.intervalRatio, 320, 0.28, fp.timbreB, 0.08 * amp);
      this.noise(ctx, input, now, 0.3, 'bandpass', fp.noiseBandHz * 1.4, 780, 0.13 * amp);
    } else if (sig === 'lightning_spear') {
      this.noise(ctx, input, now, 0.15, 'highpass', fp.noiseBandHz, 720, 0.14 * amp);
      this.tone(ctx, input, now, 1520 * p, 190, 0.2, 'sawtooth', 0.12 * amp);
      this.tone(ctx, input, now + fp.arpStepSec * 0.5, 1520 * p * fp.intervalRatio, 290, 0.16, 'triangle', 0.08 * amp);
    } else {
      this.tone(ctx, input, now, 520 * p, 150, 0.26, fp.timbreA, 0.12 * amp);
      this.tone(ctx, input, now + 0.02, 520 * p * fp.chordThirdRatio, 220, 0.22, fp.timbreB, 0.08 * amp);
      this.noise(ctx, input, now, 0.24, 'bandpass', fp.noiseBandHz, fp.noiseEndHz, 0.12 * amp);
    }
  }

  // =========================================================================
  // PHASE 3: IMPACT / EXPLOSION / SHOCKWAVE SIGNATURES (Distinct per 1020+ Skills)
  // =========================================================================
  private playImpactSignature(
    route: AllocatedRoute,
    fp: SkillAudioFingerprint,
    stage: SkillAudioStage,
    amp: number,
  ) {
    const { ctx, now, input, dopplerScale, lod } = route;
    const p = dopplerScale;
    const sig = fp.signature;
    const isShock = stage === 'shockwave';

    // Unique per-skill harmonic resonance partial so no two skills sound identical
    const signatureChordHz = 320 * p * fp.chordThirdRatio;
    this.tone(ctx, input, now + 0.015, signatureChordHz * fp.intervalRatio, signatureChordHz * 0.65, 0.28, fp.timbreB, 0.08 * amp * fp.brightBoost);
    if (fp.pulseCount >= 2 && lod !== 'far') {
      for (let k = 1; k < fp.pulseCount; k++) {
        this.tone(
          ctx,
          input,
          now + k * fp.arpStepSec,
          signatureChordHz * (1 + k * 0.35) * fp.intervalRatio,
          signatureChordHz * 0.72,
          0.18,
          'sine',
          0.065 * amp,
        );
      }
    }

    switch (sig) {
      case 'meteor_drop': {
        this.tone(ctx, input, now, 1380 * p, 130, 0.22, fp.timbreB, 0.11 * amp);
        this.noise(ctx, input, now, 0.22, 'bandpass', fp.noiseBandHz * 1.4, 240, 0.14 * amp);
        this.tone(ctx, input, now + 0.13, fp.subDropHz * 1.15, 28, 0.65, 'sine', 0.27 * amp * fp.bassBoost);
        this.tone(ctx, input, now + 0.13, 165 * fp.chordThirdRatio, 42, 0.52, 'sawtooth', 0.17 * amp);
        this.noise(ctx, input, now + 0.13, 0.72, 'lowpass', 1450, 75, 0.23 * amp);
        break;
      }

      case 'sword_rain': {
        const count = lod === 'far' ? 2 : 3 + fp.pulseCount;
        for (let idx = 0; idx < count; idx++) {
          const off = idx * (fp.arpStepSec * 0.9);
          const ring = (1280 + (idx % 4) * 280) * p;
          this.tone(ctx, input, now + off, ring, ring * fp.chordThirdRatio, 0.22, 'sine', 0.085 * amp);
          this.noise(ctx, input, now + off, 0.13, 'bandpass', fp.noiseBandHz * 1.5, 650, 0.095 * amp);
          this.tone(ctx, input, now + off, fp.subDropHz * 1.6, 48, 0.13, 'sine', 0.09 * amp);
        }
        break;
      }

      case 'dragon_breath': {
        this.tone(ctx, input, now, 145 * p, 52, 0.74, 'sawtooth', 0.21 * amp);
        this.tone(ctx, input, now, fp.subDropHz * 1.1 * p, 34, 0.78, 'sine', 0.23 * amp * fp.bassBoost);
        this.tone(ctx, input, now + 0.05, 240 * p * fp.intervalRatio, 118, 0.55, 'sawtooth', 0.12 * amp);
        this.noise(ctx, input, now, 0.72, 'bandpass', fp.noiseBandHz, 210, 0.2 * amp);
        break;
      }

      case 'phoenix_rebirth': {
        this.tone(ctx, input, now, 1120 * p, 1620 * p * fp.chordThirdRatio, 0.16, 'sawtooth', 0.11 * amp);
        this.tone(ctx, input, now + 0.15, 1620 * p, 720, 0.42, 'sawtooth', 0.13 * amp);
        this.tone(ctx, input, now, fp.subDropHz * 1.2, 36, 0.5, 'sine', 0.21 * amp * fp.bassBoost);
        this.noise(ctx, input, now, 0.62, 'bandpass', fp.noiseBandHz * 1.3, 380, 0.17 * amp);
        break;
      }

      case 'fire_tornado': {
        this.tone(ctx, input, now, fp.subDropHz * 1.3, 40, 0.58, 'sawtooth', 0.18 * amp);
        this.noise(ctx, input, now, 0.68, 'bandpass', 560, fp.noiseBandHz * 1.3, 0.19 * amp);
        this.noise(ctx, input, now + 0.2, 0.45, 'lowpass', 920, 140, 0.16 * amp);
        break;
      }

      case 'ice_storm': {
        for (let idx = 0; idx < fp.pulseCount + 1; idx++) {
          const d = idx * fp.arpStepSec;
          const f = (1950 + idx * 460) * p;
          this.tone(ctx, input, now + d, f, f * 0.76, 0.24, 'sine', 0.1 * amp);
          this.noise(ctx, input, now + d, 0.1, 'highpass', 3000, 1600, 0.11 * amp);
        }
        this.noise(ctx, input, now, 0.55, 'bandpass', fp.noiseBandHz, 620, 0.14 * amp);
        this.tone(ctx, input, now, fp.subDropHz * 1.3, 38, 0.32, 'sine', 0.16 * amp);
        break;
      }

      case 'lightning_spear': {
        this.noise(ctx, input, now, 0.07, 'highpass', 3000, 1100, 0.21 * amp);
        this.tone(ctx, input, now, fp.subDropHz * 1.25, 32, 0.55, 'sine', 0.25 * amp * fp.bassBoost);
        for (let i = 0; i < fp.pulseCount + 1; i++) {
          this.tone(ctx, input, now + i * fp.arpStepSec, (1850 - i * 280) * p, 240, 0.12, 'sawtooth', 0.13 * amp);
        }
        this.noise(ctx, input, now + 0.05, 0.58, 'lowpass', fp.noiseBandHz * 1.3, 95, 0.18 * amp);
        break;
      }

      case 'black_hole_devour': {
        this.noise(ctx, input, now, 0.24, 'bandpass', fp.noiseBandHz * 1.5, 180, 0.16 * amp);
        this.tone(ctx, input, now + 0.09, fp.subDropHz * 0.9, 26, 0.72, 'sine', 0.26 * amp * fp.bassBoost);
        this.tone(ctx, input, now + 0.09, 185 * p * fp.chordThirdRatio, 92, 0.64, 'sawtooth', 0.13 * amp);
        this.tone(ctx, input, now + 0.11, 261 * p * fp.intervalRatio, 130, 0.58, 'triangle', 0.1 * amp);
        break;
      }

      case 'time_crystal': {
        this.tone(ctx, input, now, 1480 * p, 34, 0.44, 'sawtooth', 0.21 * amp);
        this.tone(ctx, input, now, fp.subDropHz * 1.1, 28, 0.65, 'sine', 0.25 * amp * fp.bassBoost);
        this.noise(ctx, input, now, 0.18, 'bandpass', 3000, 220, 0.15 * amp);
        this.tone(ctx, input, now + 0.2, 1620 * p * fp.chordThirdRatio, 1615 * p, 0.55, 'sine', 0.09 * amp);
        break;
      }

      case 'reverse_gravity': {
        this.tone(ctx, input, now, 72 * p, 780 * p * fp.chordThirdRatio, 0.36, 'sawtooth', 0.16 * amp);
        this.noise(ctx, input, now, 0.38, 'bandpass', 280, fp.noiseBandHz * 1.6, 0.15 * amp);
        this.tone(ctx, input, now + 0.34, fp.subDropHz * 1.3, 34, 0.4, 'sine', 0.21 * amp * fp.bassBoost);
        break;
      }

      case 'plasma_beam': {
        this.tone(ctx, input, now, 340 * p, 145, 0.56, 'sawtooth', 0.17 * amp);
        this.tone(ctx, input, now, 340 * p * fp.intervalRatio, 220, 0.52, 'triangle', 0.1 * amp);
        this.noise(ctx, input, now, 0.58, 'bandpass', fp.noiseBandHz * 1.8, 720, 0.17 * amp);
        break;
      }

      case 'energy_dome': {
        const root = 392 * p;
        [1, fp.chordThirdRatio, fp.intervalRatio, fp.intervalRatio * 1.33].forEach((ratio, idx) => {
          this.tone(ctx, input, now + idx * (fp.arpStepSec * 0.65), root * ratio, root * ratio * 1.005, 0.52, 'sine', 0.08 * amp);
        });
        this.tone(ctx, input, now, fp.subDropHz * 1.2, 52, 0.35, 'triangle', 0.14 * amp);
        break;
      }

      case 'spirit_summon': {
        const gong = 185 * p;
        this.tone(ctx, input, now, gong, gong * 0.98, 0.72, 'triangle', 0.17 * amp);
        this.tone(ctx, input, now, gong * fp.intervalRatio, gong * fp.intervalRatio * 0.98, 0.65, 'sine', 0.12 * amp);
        this.tone(ctx, input, now + 0.08, gong * 4, gong * 5.2, 0.45, 'sine', 0.09 * amp);
        this.noise(ctx, input, now, 0.4, 'bandpass', fp.noiseBandHz, 1600, 0.13 * amp);
        break;
      }

      case 'shockwave_nova': {
        this.tone(ctx, input, now, fp.subDropHz * 1.2, 29, 0.58, 'sine', 0.25 * amp * fp.bassBoost);
        this.tone(ctx, input, now, 165 * fp.chordThirdRatio, 44, 0.44, 'sawtooth', 0.16 * amp);
        this.noise(ctx, input, now, 0.52, 'lowpass', fp.noiseBandHz, 90, 0.21 * amp);
        break;
      }

      case 'cosmic_explosion': {
        this.noise(ctx, input, now, 0.09, 'highpass', 3000, 1200, 0.17 * amp);
        this.tone(ctx, input, now, 220 * p, 440 * p * fp.chordThirdRatio, 0.1, 'sawtooth', 0.13 * amp);
        this.tone(ctx, input, now + 0.1, fp.subDropHz, 26, 0.85, 'sine', 0.31 * amp * fp.bassBoost);
        this.tone(ctx, input, now + 0.1, 148 * p * fp.chordThirdRatio, 38, 0.72, 'sawtooth', 0.19 * amp);
        this.tone(ctx, input, now + 0.11, 780 * p * fp.intervalRatio, 1220 * p, 0.65, 'triangle', 0.11 * amp);
        this.noise(ctx, input, now + 0.1, 0.88, 'lowpass', 2400, 82, 0.24 * amp);
        this.tone(ctx, input, now + 0.4, 72, 28, 0.5, 'sine', 0.16 * amp);
        break;
      }

      case 'crescent_slash':
      default: {
        this.noise(ctx, input, now, isShock ? 0.44 : 0.26, 'bandpass', fp.noiseBandHz * 1.4, 420, 0.17 * amp);
        this.tone(ctx, input, now, 340 * p, 58, 0.24, fp.timbreA, 0.15 * amp);
        this.tone(ctx, input, now, 1380 * p * fp.chordThirdRatio, 1840 * p, 0.22, 'sine', 0.08 * amp);
        break;
      }
    }
  }

  // =========================================================================
  // PHASE 4: DISSIPATION SHIMMER
  // =========================================================================
  private playDissipationSignature(route: AllocatedRoute, fp: SkillAudioFingerprint, amp: number) {
    const { ctx, now, input, dopplerScale } = route;
    const sig = fp.signature;
    const base = (sig === 'time_crystal' || sig === 'ice_storm' ? 1120 : sig === 'black_hole_devour' ? 320 : 620) * dopplerScale;
    this.tone(ctx, input, now, base, base * fp.intervalRatio, 0.32, 'sine', 0.075 * amp);
    this.noise(ctx, input, now, 0.28, 'highpass', Math.max(1200, fp.noiseBandHz), 3200, 0.05 * amp);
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
        bassGain: def.audio.bassGain,
        skillName: def.name,
        skillId: def.skillId,
        slot: def.slot,
        category9: def.category9,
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
    if (ctx.state === 'closed') return;
    if (!Number.isFinite(when) || !Number.isFinite(fStart) || !Number.isFinite(fEnd) || !Number.isFinite(dur) || !Number.isFinite(peak)) return;
    const safeDur = Math.max(0.04, Math.min(3.5, dur));
    try {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(24, Math.min(18000, fStart)), when);
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, Math.min(18000, fEnd)), when + safeDur);
      g.gain.setValueAtTime(0.0008, when);
      g.gain.linearRampToValueAtTime(Math.max(0.001, Math.min(0.6, peak)), when + Math.min(0.022, safeDur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0005, when + safeDur);
      osc.connect(g).connect(dest);
      const offsetSec = Math.max(0, when - ctx.currentTime);
      this.activeRoute?.trackNode(osc, offsetSec + safeDur + 0.05);
      osc.start(when);
      osc.stop(when + safeDur + 0.04);
    } catch (err) {
      this.mixer.logDiagnostic(
        {
          sourceId: 'SkillAudioEngine',
          eventId: 'tone',
          bufferStatus: 'procedural',
          contextState: ctx.state,
          playbackState: 'error',
          reason: err instanceof Error ? err.message : String(err),
        },
        'skill_tone_err',
        2000,
      );
    }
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
    if (ctx.state === 'closed') return;
    const buf = this.mixer.noisePink || this.mixer.noiseWhite;
    if (!buf) return;
    if (!Number.isFinite(when) || !Number.isFinite(dur) || !Number.isFinite(fStart) || !Number.isFinite(fEnd) || !Number.isFinite(peak)) return;
    const safeDur = Math.max(0.04, Math.min(3.5, dur));
    try {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const f = ctx.createBiquadFilter();
      f.type = filterType;
      f.frequency.setValueAtTime(Math.max(40, Math.min(18000, fStart)), when);
      f.frequency.exponentialRampToValueAtTime(Math.max(40, Math.min(18000, fEnd)), when + safeDur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0008, when);
      g.gain.linearRampToValueAtTime(Math.max(0.001, Math.min(0.6, peak)), when + Math.min(0.02, safeDur * 0.22));
      g.gain.exponentialRampToValueAtTime(0.0005, when + safeDur);
      src.connect(f).connect(g).connect(dest);
      const offsetSec = Math.max(0, when - ctx.currentTime);
      this.activeRoute?.trackNode(src, offsetSec + safeDur + 0.05);
      src.start(when);
      src.stop(when + safeDur + 0.04);
    } catch (err) {
      this.mixer.logDiagnostic(
        {
          sourceId: 'SkillAudioEngine',
          eventId: 'noise',
          bufferStatus: 'procedural',
          contextState: ctx.state,
          playbackState: 'error',
          reason: err instanceof Error ? err.message : String(err),
        },
        'skill_noise_err',
        2000,
      );
    }
  }
}
