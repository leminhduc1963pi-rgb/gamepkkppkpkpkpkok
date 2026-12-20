import { BiomeId, WeatherMode } from '../types/game';
import { AdaptiveMusicEngine } from './AdaptiveMusicEngine';
import { AudioMixer } from './AudioMixer';
import { AudioBankIndex } from './AudioAssetBank';
import {
  AUDIO_STATE_LABELS_VI,
  AudioDirectorState,
  AudioDirectorTelemetry,
  AudioEventId,
  AudioSettings,
  BossAudioStage,
  MovementAudioAction,
  MUSIC_MOOD_LABELS_VI,
  MusicMood,
  ReverbEnvironment,
  SpatialEmitOptions,
  SurfaceMaterial,
  TargetImpactMaterial,
  UiAudioKind,
  WeaponAudioEvent,
  WeaponAudioFamily,
} from './AudioTypes';
import { SolidObstacle } from './environment';
import { EnvironmentAudioEngine } from './EnvironmentAudioEngine';
import { BattlefieldMapId } from './MapManager';
import { MovementAudioKind } from './MovementCore';
import {
  SkillAudioContextHint,
  SkillAudioEngine,
  SkillSoundSignature,
} from './SkillAudioEngine';
import { SkillDefinition, SkillElement } from './SkillCore';
import { AudioKind } from './types_bridge';
import type { SkillAudioStage } from './audio';

export interface DirectorFrameSnapshot {
  realDt: number;
  elapsed: number;
  listenerPos: { x: number; y: number; z: number };
  listenerFwd: { x: number; y: number; z: number };
  listenerUp: { x: number; y: number; z: number };
  playerPos: { x: number; y: number; z: number };
  playerSpeed: number;
  altitudeMeters: number;
  grounded: boolean;
  isFlying: boolean;
  isWaterRunning: boolean;
  inCombat: boolean;
  nearbyHostiles: number;
  combatHeat: number;
  bossActive: boolean;
  bossPhase: 1 | 2 | 3;
  weather: WeatherMode;
  biome: BiomeId;
  mapId: BattlefieldMapId;
  slowMoActive: boolean;
  playerDead: boolean;
  victoryBannerActive: boolean;
  nearWater: boolean;
}

interface WeaponProfileSpec {
  pitchBase: number;
  metalRingHz: number;
  whooshCutHz: number;
  weight: number;
  hasEnergy: boolean;
}

const WEAPON_PROFILES: Record<WeaponAudioFamily, WeaponProfileSpec> = {
  greatsword: { pitchBase: 92, metalRingHz: 940, whooshCutHz: 560, weight: 1.45, hasEnergy: true },
  sword: { pitchBase: 195, metalRingHz: 1580, whooshCutHz: 1250, weight: 1.0, hasEnergy: true },
  katana: { pitchBase: 270, metalRingHz: 2250, whooshCutHz: 2100, weight: 0.85, hasEnergy: true },
  daggers: { pitchBase: 390, metalRingHz: 2650, whooshCutHz: 2650, weight: 0.65, hasEnergy: false },
  halberd: { pitchBase: 120, metalRingHz: 1180, whooshCutHz: 820, weight: 1.32, hasEnergy: true },
  hammer: { pitchBase: 74, metalRingHz: 680, whooshCutHz: 420, weight: 1.6, hasEnergy: false },
  staff: { pitchBase: 340, metalRingHz: 1760, whooshCutHz: 1650, weight: 0.9, hasEnergy: true },
  bow: { pitchBase: 460, metalRingHz: 2400, whooshCutHz: 2800, weight: 0.72, hasEnergy: false },
  rifle: { pitchBase: 150, metalRingHz: 1920, whooshCutHz: 1450, weight: 1.15, hasEnergy: true },
  legendary: { pitchBase: 240, metalRingHz: 2050, whooshCutHz: 1850, weight: 1.35, hasEnergy: true },
};

export function resolveWeaponFamily(weaponStyle?: string, charClass?: string): WeaponAudioFamily {
  const w = (weaponStyle || '').toLowerCase();
  const c = (charClass || '').toLowerCase();
  if (w === 'katana') return 'katana';
  if (w === 'halberd') return 'halberd';
  if (w === 'voidstaff') return 'staff';
  if (w === 'bow') return 'bow';
  if (w === 'rifle') return 'rifle';
  if (w === 'daggers') return 'daggers';
  if (w === 'greatsword') return 'greatsword';
  if (w === 'gauntlets') return 'hammer';
  if (c.includes('hắc ám') || c.includes('độc')) return 'daggers';
  if (c.includes('cuồng thú') || c.includes('địa thạch') || c.includes('thánh quang')) return 'hammer';
  if (c.includes('hỏa long') || c.includes('huyết ma')) return 'greatsword';
  if (c.includes('hỗn mang') || c.includes('thiên kiếm')) return 'legendary';
  if (c.includes('băng thần') || c.includes('không gian') || c.includes('linh hồn')) return 'staff';
  if (c.includes('phong thần')) return 'bow';
  if (c.includes('cơ giới')) return 'rifle';
  return 'sword';
}

export interface RecordedDirectorAudioEvent {
  timeSec: number;
  domain: 'weapon' | 'movement' | 'boss' | 'legion' | 'ui' | 'skill';
  action: string;
  variant?: string;
  element?: string;
  skillId?: string;
  slot?: number;
  pattern?: string;
  category9?: string;
  pitchScale?: number;
  bassGain?: number;
  skillName?: string;
  intensity: number;
  isBoss?: boolean;
  isUltimate?: boolean;
  worldPos?: { x: number; y: number; z: number };
}

export class AudioDirector {
  public readonly mixer: AudioMixer;
  public readonly music: AdaptiveMusicEngine;
  public readonly environment: EnvironmentAudioEngine;
  public readonly skills: SkillAudioEngine;

  private state: AudioDirectorState = 'EXPLORATION';
  private reverbEnv: ReverbEnvironment = 'outdoor';
  private surfaceMat: SurfaceMaterial = 'grass';

  private recentCombatTimer = 0;
  private bossPhaseTransitionTimer = 0;
  private cinematicTimer = 0;
  private footstepAccum = 0;
  private musicEnvAccum = 0;
  private prevBossPhase: 1 | 2 | 3 = 1;
  private prevVictoryBanner = false;

  // Offline export event recorder (captures every sound the game triggers during offline stepping)
  private offlineClockFn: (() => number) | null = null;
  private offlineEvents: RecordedDirectorAudioEvent[] = [];
  private offlineLastEventByKey = new Map<string, number>();

  public beginOfflineAudioCapture(getTimeSec: () => number) {
    this.offlineClockFn = getTimeSec;
    this.offlineEvents = [];
    this.offlineLastEventByKey.clear();
    this.mixer.assetBank.beginOfflineCapture(getTimeSec);
  }

  public drainOfflineAudioEvents(): RecordedDirectorAudioEvent[] {
    const out = this.offlineEvents.slice();
    this.offlineEvents.length = 0;
    this.offlineLastEventByKey.clear();
    return out;
  }

  public endOfflineAudioCapture() {
    const events = this.drainOfflineAudioEvents();
    const samples = this.mixer.assetBank.endOfflineCapture();
    this.offlineClockFn = null;
    return { events, samples };
  }

  public isOfflineCapturing(): boolean {
    return this.offlineClockFn !== null;
  }

  public recordOfflineCustomEvent(ev: Omit<RecordedDirectorAudioEvent, 'timeSec'>) {
    this.recordOfflineEvent(ev);
  }

  public drainOfflineBankSamples() {
    return this.mixer.assetBank.drainOfflineSamples();
  }

  private recordOfflineEvent(ev: Omit<RecordedDirectorAudioEvent, 'timeSec'>) {
    if (!this.offlineClockFn || this.offlineEvents.length >= 180000) return;
    const tSec = Math.max(0, this.offlineClockFn());
    const key = `${ev.domain}:${ev.action}:${ev.skillId || ev.slot || ev.variant || ''}`;
    const prevT = this.offlineLastEventByKey.get(key) ?? -1;
    const minGap = ev.domain === 'skill' || ev.domain === 'boss' ? 0.015 : 0.028;
    if (tSec - prevT < minGap) return;
    this.offlineLastEventByKey.set(key, tSec);
    this.offlineEvents.push({
      timeSec: tSec,
      ...ev,
      ...(ev.worldPos ? { worldPos: { x: ev.worldPos.x, y: ev.worldPos.y, z: ev.worldPos.z } } : {}),
    });
  }
  private prevPlayerDead = false;
  private combatAudioGraceSec = 2.2;

  constructor(initialSettings?: Partial<AudioSettings>) {
    this.mixer = new AudioMixer(initialSettings);
    this.music = new AdaptiveMusicEngine(this.mixer);
    this.environment = new EnvironmentAudioEngine(this.mixer);
    this.skills = new SkillAudioEngine(this.mixer);
  }

  public unlock(): boolean {
    return this.mixer.unlock();
  }

  public isAudioUnlocked(): boolean {
    return this.mixer.isUnlocked();
  }

  public setMuted(muted: boolean) {
    this.mixer.setMuted(muted);
  }

  public isMuted(): boolean {
    return this.mixer.muted;
  }

  public getSettings(): AudioSettings {
    return { ...this.mixer.settings };
  }

  public updateSettings(patch: Partial<AudioSettings>) {
    this.mixer.updateSettings(patch);
  }

  public setWorldGeometry(obstacles: SolidObstacle[], terrainHeightFn: (x: number, z: number) => number) {
    this.mixer.setWorldGeometry(obstacles, terrainHeightFn);
  }

  public getState(): AudioDirectorState {
    return this.state;
  }

  public getStateLabelVi(): string {
    return AUDIO_STATE_LABELS_VI[this.state];
  }

  public getMusicMoodLabelVi(): string {
    return MUSIC_MOOD_LABELS_VI[this.music.getMood()];
  }

  public triggerCinematicMoment(duration = 1.6) {
    this.cinematicTimer = Math.max(this.cinematicTimer, duration);
  }

  public triggerBossPhaseTransition(worldPos?: { x: number; y: number; z: number }) {
    this.bossPhaseTransitionTimer = 2.8;
    this.music.setMood('final_boss', 1.0, true);
    this.music.triggerStinger('boss_phase');
    this.mixer.triggerDucking(0.32, 1.4);
    this.playBossAudio('phase_transition', 'boss', true, worldPos);
  }

  public markCombatActivity(duration = 3.5) {
    this.recentCombatTimer = Math.max(this.recentCombatTimer, duration);
  }

  public scheduleThunderFromFlash(x: number, y: number, z: number) {
    this.environment.scheduleThunderFromFlash(x, y, z, this.mixer.listenerPos);
  }

  // =========================================================================
  // MAIN FRAME UPDATE: Listener, State Machine, Footsteps, Music, Environment
  // =========================================================================
  public update(snap: DirectorFrameSnapshot) {
    const dt = Number.isFinite(snap.realDt) ? Math.max(0.001, Math.min(0.1, snap.realDt)) : 0.016;

    if (this.recentCombatTimer > 0) this.recentCombatTimer = Math.max(0, this.recentCombatTimer - dt);
    if (this.bossPhaseTransitionTimer > 0) this.bossPhaseTransitionTimer = Math.max(0, this.bossPhaseTransitionTimer - dt);
    if (this.cinematicTimer > 0) this.cinematicTimer = Math.max(0, this.cinematicTimer - dt);
    if (this.combatAudioGraceSec > 0) this.combatAudioGraceSec = Math.max(0, this.combatAudioGraceSec - dt);

    // 1. Sync Real 3D AudioListener every frame
    this.mixer.updateListener(snap.listenerPos, snap.listenerFwd, snap.listenerUp);
    this.mixer.stepFrame(dt);

    // 2. Determine Environmental Reverb & Surface Material
    const nextReverb = this.resolveReverbEnvironment(snap.biome, snap.mapId);
    if (nextReverb !== this.reverbEnv) {
      this.reverbEnv = nextReverb;
      this.mixer.setEnvironmentReverb(nextReverb);
    }
    this.surfaceMat = this.resolveSurfaceMaterial(snap.biome, snap.mapId, snap.isWaterRunning || snap.nearWater);

    // 3. Detect Boss Phase Transition / Victory / Defeat events
    if (snap.bossActive && snap.bossPhase > this.prevBossPhase) {
      this.triggerBossPhaseTransition(snap.playerPos);
    }
    this.prevBossPhase = snap.bossPhase;

    if (snap.victoryBannerActive && !this.prevVictoryBanner) {
      this.music.triggerStinger('victory');
      this.playCinematicImpact('victory', snap.playerPos, 1.2);
    }
    this.prevVictoryBanner = snap.victoryBannerActive;

    if (snap.playerDead && !this.prevPlayerDead) {
      this.music.triggerStinger('defeat');
    }
    this.prevPlayerDead = snap.playerDead;

    // 4. Evaluate 13-State Audio Director Machine & Adaptive Music Mood
    const inAnyCombat = snap.inCombat || this.recentCombatTimer > 0 || snap.nearbyHostiles > 0;
    const isAerial = !snap.grounded || snap.isFlying || snap.altitudeMeters > 2.2;

    let nextState: AudioDirectorState = 'EXPLORATION';
    let nextMood: MusicMood = 'exploration';
    let intensity = 0.2;

    if (snap.victoryBannerActive) {
      nextState = 'VICTORY';
      nextMood = 'victory';
      intensity = 0.85;
    } else if (snap.playerDead) {
      nextState = 'DEFEAT';
      nextMood = 'defeat';
      intensity = 0.25;
    } else if (this.bossPhaseTransitionTimer > 0) {
      nextState = 'BOSS_PHASE_CHANGE';
      nextMood = 'final_boss';
      intensity = 1.0;
    } else if (this.cinematicTimer > 0 || snap.slowMoActive) {
      nextState = 'CINEMATIC';
      nextMood = 'cinematic';
      intensity = 0.92;
    } else if (snap.bossActive) {
      nextState = 'BOSS_BATTLE';
      nextMood = snap.bossPhase >= 2 ? 'final_boss' : 'boss';
      intensity = snap.bossPhase === 3 ? 1.0 : snap.bossPhase === 2 ? 0.94 : 0.84;
    } else if (isAerial && inAnyCombat) {
      nextState = 'AERIAL_COMBAT';
      nextMood = 'aerial_combat';
      intensity = Math.min(0.95, 0.65 + snap.nearbyHostiles * 0.06);
    } else if (snap.nearbyHostiles >= 4 || snap.combatHeat >= 42) {
      nextState = 'INTENSE_COMBAT';
      nextMood = 'intense_combat';
      intensity = Math.min(0.95, 0.72 + snap.nearbyHostiles * 0.04);
    } else if (inAnyCombat) {
      nextState = 'GROUND_COMBAT';
      nextMood = 'combat';
      intensity = Math.min(0.75, 0.48 + snap.nearbyHostiles * 0.06);
    } else if (snap.isFlying) {
      nextState = 'FLIGHT';
      nextMood = snap.playerSpeed >= 22 ? 'aerial_combat' : 'adventure';
      intensity = Math.min(0.68, 0.35 + snap.playerSpeed / 60);
    } else if (snap.playerSpeed >= 18) {
      nextState = 'HIGH_SPEED_MOVEMENT';
      nextMood = 'chase';
      intensity = Math.min(0.75, 0.45 + snap.playerSpeed / 70);
    } else if (snap.weather === 'storm' || snap.weather === 'eclipse') {
      nextState = 'ENVIRONMENTAL_HAZARD';
      nextMood = 'adventure';
      intensity = 0.42;
    } else if (snap.playerSpeed >= 2.2) {
      nextState = 'NORMAL_MOVEMENT';
      nextMood = 'adventure';
      intensity = 0.32;
    } else {
      nextState = 'EXPLORATION';
      nextMood = 'exploration';
      intensity = 0.18;
    }

    this.state = nextState;
    this.music.setMood(nextMood, intensity);

    // 5. Continuous Ground Footsteps Synced to Speed & Surface Material
    if (snap.grounded && !snap.isFlying && snap.playerSpeed > 1.8 && !snap.playerDead) {
      const cadence = Math.max(0.16, Math.min(0.46, 0.44 - snap.playerSpeed * 0.011));
      this.footstepAccum -= dt;
      if (this.footstepAccum <= 0) {
        this.footstepAccum = cadence;
        this.playFootstep(this.surfaceMat, snap.playerSpeed, snap.playerPos);
      }
    } else {
      this.footstepAccum = Math.min(this.footstepAccum, 0.08);
    }

    // 6. Step Adaptive Music & Environmental Audio at 20 Hz (saves main-thread budget at 100+ FPS)
    this.musicEnvAccum += dt;
    if (this.musicEnvAccum >= 0.05) {
      const envDt = this.musicEnvAccum;
      this.musicEnvAccum = 0;
      this.music.update(envDt);
      this.environment.update(envDt, snap.elapsed, {
        biome: snap.biome,
        mapId: snap.mapId,
        weather: snap.weather,
        reverbEnv: this.reverbEnv,
        playerSpeed: snap.playerSpeed,
        altitudeMeters: snap.altitudeMeters,
        nearWater: snap.nearWater || snap.isWaterRunning,
        listenerPos: snap.listenerPos,
      });
    }
  }

  private resolveReverbEnvironment(biome: BiomeId, mapId: BattlefieldMapId): ReverbEnvironment {
    if (mapId === 'dragon_cave') return 'cave';
    if (biome === 'arena' || mapId === 'legend_arena' || mapId === 'monster_warzone') return 'coliseum';
    if (biome === 'ruins' || biome === 'citadel') return 'temple';
    if (biome === 'forest' || mapId === 'sword_forest') return 'forest';
    if (biome === 'highlands' || mapId === 'snow_mountain') return 'mountain';
    return 'outdoor';
  }

  private resolveSurfaceMaterial(biome: BiomeId, mapId: BattlefieldMapId, onWater: boolean): SurfaceMaterial {
    if (onWater) return 'water';
    if (mapId === 'snow_mountain') return 'snow';
    if (biome === 'citadel' || biome === 'ruins' || biome === 'arena' || mapId === 'fire_hell' || mapId === 'dragon_cave') {
      return 'stone';
    }
    if (biome === 'river') return 'sand';
    if (mapId === 'future_city') return 'metal';
    return 'grass';
  }

  // =========================================================================
  // PART 3: AAA WEAPON AUDIO SYSTEM (10 Families × 20 Events)
  // =========================================================================
  public playWeaponEvent(
    event: WeaponAudioEvent,
    family: WeaponAudioFamily,
    opts?: SpatialEmitOptions & {
      comboStep?: number;
      swingSpeed?: number;
      material?: TargetImpactMaterial;
      impactForce?: number;
    },
  ) {
    // Suppress crude metallic draw/idle/sheathe clanks & initial startup clash burst
    if (event === 'draw' || event === 'sheathe' || event === 'idle') return;
    if (
      this.combatAudioGraceSec > 0 &&
      (event === 'weapon_clash' || event === 'metal_clash' || event === 'parry_clang' || event === 'shield_block')
    ) {
      return;
    }

    if (this.offlineClockFn) {
      const isHeavy =
        event === 'critical_hit' ||
        event === 'ultimate_attack' ||
        event === 'heavy_attack' ||
        event === 'ground_slash' ||
        event === 'midair_collision' ||
        event === 'shockwave';
      this.recordOfflineEvent({
        domain: 'weapon',
        action: event,
        variant: family,
        intensity: isHeavy ? 0.92 : event === 'perfect_parry' || event === 'weapon_clash' ? 0.8 : 0.58,
        worldPos: opts?.worldPos,
      });
    }

    const bx = opts?.worldPos ? Math.round(opts.worldPos.x / 18) : 0;
    const bz = opts?.worldPos ? Math.round(opts.worldPos.z / 18) : 0;
    const key = `wp_${family}_${event}_${bx}_${bz}`;
    const cooldown =
      event === 'weapon_hit' || event === 'punch_flesh' || event === 'kick_flesh' || event === 'sword_slash_hit'
        ? 52
        : event === 'weapon_clash' || event === 'metal_clash' || event === 'parry_clang'
          ? 85
          : event === 'midair_collision' || event === 'shockwave'
            ? 80
            : 58;

    this.markCombatActivity(3.0);
    const spec = WEAPON_PROFILES[family];
    const combo = opts?.comboStep ?? 1;
    const speedMult = opts?.swingSpeed ?? 1.0;
    const forceScale = Math.max(0.55, Math.min(1.65, opts?.impactForce ?? 1.0));
    const pitchJitter = (0.94 + Math.random() * 0.12) * (1 + (combo - 1) * 0.06) * speedMult;

    const isCritOrUlt =
      event === 'critical_hit' ||
      event === 'ultimate_attack' ||
      event === 'boss_ultimate' ||
      event === 'perfect_parry' ||
      event === 'parry_clang' ||
      event === 'metal_clash' ||
      event === 'midair_collision' ||
      event === 'shockwave' ||
      event === 'weapon_clash';
    const bus = event === 'ultimate_attack' || event === 'boss_ultimate' ? 'skills' : isCritOrUlt || event.includes('hit') || event.includes('flesh') || event.includes('fall') ? 'combat' : 'weapons';
    const dur =
      event === 'ultimate_attack' || event === 'boss_ultimate'
        ? 0.78
        : event === 'midair_collision' || event === 'shockwave'
          ? 0.56
          : event === 'weapon_charge'
            ? 0.45
            : event === 'weapon_clash' || event === 'metal_clash'
              ? 0.38
              : 0.28;

    const route = this.mixer.allocateRoute(bus, dur, {
      priority: event === 'ultimate_attack' || event === 'boss_ultimate' || event === 'midair_collision' ? 9 : isCritOrUlt ? 8 : 6,
      throttleKey: key,
      throttleMs: cooldown,
      reverbSend: event === 'weapon_clash' || event === 'perfect_parry' || event === 'metal_clash' || event === 'midair_collision' ? 0.45 : undefined,
      ...opts,
    });
    if (!route) return;

    const { ctx, now, input, dopplerScale, lod } = route;
    const pitch = pitchJitter * dopplerScale;
    const baseHz = spec.pitchBase * pitch;

    // 0. Specialized High-Realism Impact, Collision & Rush Events (Sample-layered AAA weight, zero bow/stick swish)
    if (event === 'punch_flesh' || event === 'kick_flesh') {
      const isKick = event === 'kick_flesh';
      // Layer 1: Real heavy impact recording (IMPACTS instead of bow/swish pool)
      this.mixer.assetBank.playCategorySample(ctx, input, 'IMPACTS', undefined, {
        gain: (isKick ? 0.8 : 0.68) * forceScale,
        pitchMin: isKick ? 0.74 : 0.84,
        pitchMax: isKick ? 0.96 : 1.04,
        filterCutoffHz: 2400,
        groupKey: isKick ? 'hit_kick_smp' : 'hit_punch_smp',
        maxGroupPolyphony: 5,
      });
      // Layer 2: Chest-thump sub-kick layer
      this.mixer.assetBank.playCategorySample(ctx, input, 'KICK', isKick ? 'hard_techno' : 'punchy_club', {
        gain: (isKick ? 0.56 : 0.42) * forceScale,
        pitchMin: 0.76,
        pitchMax: 0.94,
        filterCutoffHz: 520,
        groupKey: 'hit_sub_kick',
        maxGroupPolyphony: 4,
      });
      // Layer 3: Visceral sub sweep + warm chest crunch
      this.spawnToneSweep(ctx, input, now, isKick ? 115 : 138, isKick ? 30 : 38, isKick ? 0.24 : 0.18, 'sine', (isKick ? 0.34 : 0.26) * forceScale);
      this.spawnFilteredNoise(ctx, input, now, isKick ? 0.18 : 0.14, 'bandpass', isKick ? 580 : 820, 140, 0.22 * forceScale);
      return;
    }
    if (event === 'sword_slash_hit') {
      // Real heavy steel/armor impact + crisp blade air shear (no wooden unsheathe/swing sticks)
      this.mixer.assetBank.playCategorySample(ctx, input, 'IMPACTS', undefined, {
        gain: 0.68 * forceScale,
        pitchMin: 0.88,
        pitchMax: 1.14,
        groupKey: 'hit_blade_imp',
        maxGroupPolyphony: 5,
      });
      this.mixer.assetBank.playCategorySample(ctx, input, 'KICK', 'punchy_club', {
        gain: 0.4 * forceScale,
        pitchMin: 0.78,
        pitchMax: 0.96,
        filterCutoffHz: 520,
        groupKey: 'hit_blade_sub',
        maxGroupPolyphony: 4,
      });
      this.spawnFilteredNoise(ctx, input, now, 0.17, 'bandpass', 1800 * pitch, 420, 0.2 * forceScale);
      this.spawnToneSweep(ctx, input, now, 138 * pitch, 36, 0.21, 'sine', 0.24 * forceScale);
      this.spawnMetallicShimmer(ctx, input, now, spec.metalRingHz * pitch * 1.1, 0.28, 0.14 * forceScale);
      return;
    }
    if (event === 'midair_collision') {
      // Heavy 3D sky collision boom + real explosion sample + metallic shockwave ring
      this.mixer.triggerDucking(0.32, 0.55);
      this.mixer.assetBank.playCategorySample(ctx, input, 'EXPLOSIONS', undefined, {
        gain: 0.8 * forceScale,
        pitchMin: 0.8,
        pitchMax: 1.05,
        groupKey: 'midair_exp_smp',
        maxGroupPolyphony: 3,
      });
      this.mixer.assetBank.playCategorySample(ctx, input, 'KICK', 'massive_boss', {
        gain: 0.68 * forceScale,
        pitchMin: 0.82,
        pitchMax: 0.98,
        groupKey: 'midair_kick_smp',
        maxGroupPolyphony: 3,
      });
      this.spawnToneSweep(ctx, input, now, 165, 28, 0.48, 'sawtooth', 0.32 * forceScale);
      this.spawnToneSweep(ctx, input, now, 88, 22, 0.56, 'sine', 0.32 * forceScale);
      this.spawnFilteredNoise(ctx, input, now, 0.42, 'bandpass', 2100, 220, 0.28 * forceScale);
      this.spawnMetallicShimmer(ctx, input, now, 2420 * pitch, 0.44, 0.2 * forceScale);
      return;
    }
    if (event === 'ground_fall' || event === 'shockwave') {
      const isWave = event === 'shockwave';
      this.mixer.assetBank.playCategorySample(ctx, input, 'KICK', isWave ? 'cinematic_impact' : 'epic_war', {
        gain: (isWave ? 0.64 : 0.52) * forceScale,
        pitchMin: 0.78,
        pitchMax: 0.98,
        groupKey: 'ground_slam_smp',
        maxGroupPolyphony: 3,
      });
      this.spawnToneSweep(ctx, input, now, isWave ? 125 : 92, 24, isWave ? 0.44 : 0.32, 'sine', (isWave ? 0.3 : 0.24) * forceScale);
      this.spawnFilteredNoise(ctx, input, now, isWave ? 0.36 : 0.24, 'lowpass', 880, 90, 0.24 * forceScale);
      return;
    }
    if (event === 'highspeed_rush') {
      this.spawnFilteredNoise(ctx, input, now, 0.28, 'bandpass', 720 * pitch, 2800 * pitch, 0.16 * forceScale);
      this.spawnToneSweep(ctx, input, now, 180 * pitch, 540 * pitch, 0.22, 'sine', 0.11 * forceScale);
      return;
    }
    if (event === 'boss_ultimate') {
      this.mixer.triggerDucking(0.42, 0.85);
      this.mixer.assetBank.playCategorySample(ctx, input, 'EXPLOSIONS', undefined, {
        gain: 0.85,
        pitchMin: 0.75,
        pitchMax: 0.95,
        groupKey: 'boss_ult_exp',
        maxGroupPolyphony: 2,
      });
      this.spawnToneSweep(ctx, input, now, 155, 22, 0.76, 'sawtooth', 0.34);
      this.spawnFilteredNoise(ctx, input, now, 0.58, 'bandpass', 1500, 160, 0.28);
      this.spawnMetallicShimmer(ctx, input, now, 1180 * pitch, 0.56, 0.18);
      return;
    }

    // 2. Charge / Release
    if (event === 'weapon_charge') {
      this.spawnToneSweep(ctx, input, now, baseHz * 0.8, baseHz * 2.2, 0.42, 'sine', 0.12);
      if (lod !== 'far') this.spawnMetallicShimmer(ctx, input, now, spec.metalRingHz, 0.4, 0.07);
      return;
    }
    if (event === 'weapon_release' || event === 'ultimate_attack') {
      const isUlt = event === 'ultimate_attack';
      if (isUlt) {
        this.mixer.triggerDucking(0.45, 0.85);
        this.playCinematicImpact('ultimate', opts?.worldPos, 1.15);
      }
      this.spawnFilteredNoise(ctx, input, now, isUlt ? 0.45 : 0.24, 'bandpass', spec.whooshCutHz * 1.5, spec.whooshCutHz * 0.35, 0.18);
      this.spawnToneSweep(ctx, input, now, baseHz * 2.1, baseHz * 0.42, isUlt ? 0.45 : 0.22, 'sawtooth', 0.16);
      if (spec.hasEnergy) {
        this.spawnMetallicShimmer(ctx, input, now, spec.metalRingHz * 1.35, isUlt ? 0.48 : 0.24, 0.1);
      }
      return;
    }

    // 3. Shield Block / Perfect Parry / Parry Clang / Weapon Clash / Metal Clash / Weapon Break
    // True steel harmonics + heavy sub punch + blade air shear (ZERO hollow wooden stick knocks)
    if (
      event === 'shield_block' ||
      event === 'perfect_parry' ||
      event === 'parry_clang' ||
      event === 'weapon_clash' ||
      event === 'metal_clash' ||
      event === 'weapon_break'
    ) {
      const isParry = event === 'perfect_parry' || event === 'parry_clang';
      const isClash = event === 'weapon_clash' || event === 'metal_clash';
      if (isParry) this.music.triggerStinger('parry');
      this.mixer.assetBank.playCategorySample(ctx, input, 'IMPACTS', undefined, {
        gain: (isParry ? 0.82 : isClash ? 0.72 : 0.6) * forceScale,
        pitchMin: isParry ? 1.0 : 0.86,
        pitchMax: isParry ? 1.24 : 1.16,
        groupKey: isParry ? 'parry_imp_smp' : 'clash_imp_smp',
        maxGroupPolyphony: 5,
      });
      const ringHz = (isParry ? 1980 : isClash ? 1560 : 620) * pitch;
      this.spawnToneSweep(ctx, input, now, isParry ? 112 : 94, 28, 0.22, 'sine', (isParry ? 0.24 : 0.19) * forceScale);
      this.spawnMetallicShimmer(ctx, input, now, ringHz, isParry ? 0.34 : 0.24, (isParry ? 0.14 : 0.1) * forceScale);
      this.spawnMetallicShimmer(ctx, input, now + 0.008, ringHz * 1.49, isParry ? 0.3 : 0.21, (isParry ? 0.09 : 0.07) * forceScale);
      if (lod === 'near') {
        this.spawnMetallicShimmer(ctx, input, now + 0.015, ringHz * 2.18, 0.18, 0.05 * forceScale);
      }
      this.spawnFilteredNoise(ctx, input, now, 0.15, 'bandpass', 2400, 640, (isClash ? 0.14 : 0.11) * forceScale);
      return;
    }

    // 4. Hit Events (weapon_hit, armor_hit, critical_hit) — Heavy multi-layer AAA punch + blade/armor texture
    if (event === 'weapon_hit' || event === 'armor_hit' || event === 'critical_hit') {
      const mat: TargetImpactMaterial = opts?.material || (event === 'armor_hit' ? 'armor' : 'flesh');
      const isCrit = event === 'critical_hit';

      // Layer A: Real heavy explosion / steel impact audio (no bow/swish stick samples)
      this.mixer.assetBank.playCategorySample(
        ctx,
        input,
        isCrit ? 'EXPLOSIONS' : 'IMPACTS',
        undefined,
        {
          gain: (isCrit ? 0.78 : 0.66) * Math.min(1.35, spec.weight) * forceScale,
          pitchMin: isCrit ? 0.85 : 0.84,
          pitchMax: isCrit ? 1.12 : 1.08,
          filterCutoffHz: mat === 'armor' || mat === 'shield' ? 9500 : 3200,
          groupKey: isCrit ? 'hit_crit_smp' : `hit_${mat}_smp`,
          maxGroupPolyphony: 5,
        },
      );
      // Layer B: Tight sub-kick chest impact for cinematic punch
      this.mixer.assetBank.playCategorySample(ctx, input, 'KICK', isCrit ? 'massive_boss' : 'punchy_club', {
        gain: (isCrit ? 0.58 : 0.38) * forceScale,
        pitchMin: 0.74,
        pitchMax: 0.94,
        filterCutoffHz: isCrit ? 900 : 480,
        groupKey: 'hit_wp_sub',
        maxGroupPolyphony: 4,
      });

      const subVol = (isCrit ? 0.34 : 0.24) * Math.min(1.35, spec.weight) * forceScale;
      this.spawnToneSweep(ctx, input, now, isCrit ? 175 : 122, 30, isCrit ? 0.28 : 0.19, isCrit ? 'sawtooth' : 'sine', subVol);

      if (mat === 'armor' || mat === 'shield' || mat === 'stone') {
        this.spawnMetallicShimmer(ctx, input, now, (mat === 'stone' ? 540 : 1840) * pitch, 0.26, 0.16 * forceScale);
        this.spawnFilteredNoise(ctx, input, now, 0.16, 'bandpass', 2200, 620, 0.18 * forceScale);
      } else {
        // Sharp blade/impact snap + meaty low-mid body instead of flat stick click
        this.spawnFilteredNoise(ctx, input, now, 0.09, 'highpass', 2400, 900, 0.13 * forceScale);
        this.spawnFilteredNoise(ctx, input, now, 0.16, 'bandpass', 1050, 160, 0.2 * forceScale);
        if (family !== 'hammer') {
          this.spawnMetallicShimmer(ctx, input, now, spec.metalRingHz * pitch, 0.16, 0.085 * forceScale);
        }
      }

      if (isCrit && lod !== 'far') {
        this.spawnMetallicShimmer(ctx, input, now, 1620 * pitch, 0.34, 0.15);
      }
      return;
    }

    // 5. All Swing Events (light_attack, heavy_attack, fast_swing, powerful_swing, air_slash, ground_slash, weapon_spin)
    const heavy = event === 'heavy_attack' || event === 'powerful_swing' || event === 'ground_slash';
    const spin = event === 'weapon_spin';
    const swingDur = spin ? 0.36 : heavy ? 0.28 : 0.19;

    if (family === 'bow') {
      // Resonant deep bowstring thrum + silky air arrow glide
      this.spawnToneSweep(ctx, input, now, 280 * pitch, 110, 0.16, 'sine', 0.1);
      this.spawnFilteredNoise(ctx, input, now, 0.16, 'bandpass', 1650, 640, 0.1);
    } else if (family === 'rifle') {
      // Sharp gunpowder transient + low pressure blast
      this.spawnToneSweep(ctx, input, now, 220 * pitch, 42, 0.18, 'sawtooth', 0.18);
      this.spawnFilteredNoise(ctx, input, now, 0.18, 'bandpass', 2200, 380, 0.17);
    } else {
      // Silky aerodynamic wind sweep + gentle warm sub body (NO thin stick-whipping chirps!)
      const startCut = Math.max(360, Math.min(1350, spec.whooshCutHz * (heavy ? 0.65 : 0.82) * pitch));
      const endCut = Math.max(160, startCut * (event === 'air_slash' ? 1.35 : 0.36));
      this.spawnFilteredNoise(ctx, input, now, swingDur, 'bandpass', startCut, endCut, heavy ? 0.15 : 0.1);
      this.spawnToneSweep(
        ctx,
        input,
        now,
        heavy ? 118 : 104,
        38,
        swingDur * 0.85,
        'sine',
        (heavy ? 0.11 : 0.065) * Math.min(1.25, spec.weight),
      );
      if (lod === 'near' && (spec.hasEnergy || heavy || spin)) {
        this.spawnMetallicShimmer(ctx, input, now, spec.metalRingHz * pitch, swingDur * 0.78, 0.055);
      }
      if (event === 'ground_slash') {
        this.spawnToneSweep(ctx, input, now + 0.04, 108, 34, 0.24, 'sine', 0.18);
      }
    }
  }

  // =========================================================================
  // PART 4: ULTRA MOVEMENT & FLIGHT AUDIO (28+ Actions + Surface Footsteps)
  // =========================================================================
  public playFootstep(surface: SurfaceMaterial, speed: number, worldPos?: { x: number; y: number; z: number }) {
    if (!this.mixer.canTrigger('footstep', 240)) return;
    const route = this.mixer.allocateRoute('movement', 0.15, {
      worldPos,
      priority: 3,
      maxDistance: 36,
      reverbSend: 0.08,
    });
    if (!route) return;
    const { ctx, now, input } = route;
    const vScale = Math.min(1.1, 0.4 + speed / 30);
    const jitter = 0.92 + Math.random() * 0.16;

    // Only play soft grass/leaves/snow/carpet samples (wood/concrete/stone blocked in AudioAssetBank)
    const sampled = this.mixer.assetBank.playCategorySample(ctx, input, 'FOOTSTEPS', undefined, {
      gain: Math.min(0.42, 0.22 * vScale),
      pitchMin: 0.86,
      pitchMax: 1.04,
      filterCutoffHz: 1100,
      groupKey: `foot_${surface}`,
      maxGroupPolyphony: 3,
    });
    if (sampled) return;

    if (surface === 'water') {
      this.spawnFilteredNoise(ctx, input, now, 0.13, 'bandpass', 1100 * jitter, 380, 0.08 * vScale);
      this.spawnToneSweep(ctx, input, now, 220 * jitter, 96, 0.08, 'sine', 0.04 * vScale);
    } else {
      // Soft muffled boot weight + warm grass brush (zero dry stick/tap clicking)
      this.spawnToneSweep(ctx, input, now, 76 * jitter, 30, 0.075, 'sine', 0.05 * vScale);
      this.spawnFilteredNoise(ctx, input, now, 0.065, 'lowpass', 440, 180, 0.03 * vScale);
    }
  }

  public playMovementAction(
    action: MovementAudioAction,
    surface: SurfaceMaterial = this.surfaceMat,
    opts?: SpatialEmitOptions,
  ) {
    if (this.offlineClockFn) {
      const isStrong =
        action === 'meteor_landing' ||
        action === 'heavy_landing' ||
        action === 'teleport' ||
        action === 'dash' ||
        action === 'god_movement' ||
        action === 'triple_sky_flip' ||
        action === 'barrel_roll_slash' ||
        action === 'backflip_kick';
      this.recordOfflineEvent({
        domain: 'movement',
        action,
        variant: surface,
        intensity: isStrong ? 0.88 : 0.65,
        worldPos: opts?.worldPos,
      });
    }
    if (!this.mixer.canTrigger(`mv_${action}`, 45)) return;
    const isHigh =
      action === 'meteor_landing' ||
      action === 'heavy_landing' ||
      action === 'teleport' ||
      action === 'god_movement' ||
      action === 'triple_sky_flip';
    const route = this.mixer.allocateRoute('character', isHigh ? 0.62 : 0.34, {
      priority: isHigh ? 8 : 6,
      ...opts,
    });
    if (!route) return;
    const { ctx, now, input, dopplerScale } = route;

    switch (action) {
      case 'normal_run':
      case 'sprint':
      case 'extreme_sprint': {
        this.playFootstep(surface, action === 'extreme_sprint' ? 28 : 14, opts?.worldPos);
        if (action !== 'normal_run') {
          this.spawnFilteredNoise(ctx, input, now, 0.28, 'bandpass', 1900, 480, action === 'extreme_sprint' ? 0.17 : 0.1);
          this.spawnToneSweep(ctx, input, now, 220 * dopplerScale, 520 * dopplerScale, 0.2, 'sine', action === 'extreme_sprint' ? 0.12 : 0.07);
        }
        break;
      }
      case 'super_jump':
      case 'double_jump':
      case 'triple_jump':
      case 'wall_jump': {
        const tier = action === 'triple_jump' ? 1.45 : action === 'double_jump' ? 1.2 : action === 'wall_jump' ? 1.12 : 1.0;
        this.spawnFilteredNoise(ctx, input, now, 0.28, 'bandpass', 540 * tier, 2500 * tier, 0.14);
        this.spawnToneSweep(ctx, input, now, 155 * tier * dopplerScale, 620 * tier, 0.25, 'sine', 0.13);
        if (tier >= 1.2) {
          this.spawnMetallicShimmer(ctx, input, now + 0.03, 980 * tier, 0.18, 0.06);
        }
        break;
      }
      case 'parkour_vault': {
        // Vault crisp cloth whip + nimble upward launch
        this.spawnFilteredNoise(ctx, input, now, 0.18, 'bandpass', 920, 2600, 0.13);
        this.spawnToneSweep(ctx, input, now, 240 * dopplerScale, 680 * dopplerScale, 0.16, 'triangle', 0.1);
        this.spawnToneSweep(ctx, input, now + 0.04, 110, 48, 0.12, 'sine', 0.09);
        break;
      }
      case 'frontflip': {
        // Forward 360° Somersault: crisp ascending wind arc + harmonic air shimmer
        this.spawnFilteredNoise(ctx, input, now, 0.34, 'bandpass', 520, 2600, 0.16);
        this.spawnToneSweep(ctx, input, now, 220 * dopplerScale, 760 * dopplerScale, 0.22, 'sine', 0.12);
        this.spawnToneSweep(ctx, input, now + 0.16, 480 * dopplerScale, 210, 0.18, 'triangle', 0.08);
        break;
      }
      case 'backflip':
      case 'backflip_kick': {
        // Backflip Corkscrew Kick: inverted wind-whip + high-velocity crescent kick crack
        this.spawnFilteredNoise(ctx, input, now, 0.36, 'bandpass', 1950, 560, 0.16);
        this.spawnToneSweep(ctx, input, now, 640 * dopplerScale, 260 * dopplerScale, 0.18, 'triangle', 0.11);
        this.spawnToneSweep(ctx, input, now + 0.14, 142, 42, 0.22, 'sine', 0.17);
        this.spawnMetallicShimmer(ctx, input, now + 0.12, 1640 * dopplerScale, 0.24, 0.09);
        break;
      }
      case 'barrel_roll_slash': {
        // 720° Barrel Roll Vortex Slash: dual spinning rotor gusts + twin razor blade edges
        [0, 0.14].forEach((off, idx) => {
          this.spawnFilteredNoise(ctx, input, now + off, 0.24, 'bandpass', 880 + idx * 420, 3200, 0.17);
          this.spawnToneSweep(ctx, input, now + off, (340 + idx * 140) * dopplerScale, 920 * dopplerScale, 0.18, 'sawtooth', 0.1);
          this.spawnMetallicShimmer(ctx, input, now + off + 0.03, (1750 + idx * 350) * dopplerScale, 0.2, 0.085);
        });
        break;
      }
      case 'triple_sky_flip': {
        // Triple Somersault Meteor: 3 rising harmonic flip pulses + sky-drop shockwave slam
        [0, 0.15, 0.3].forEach((off, idx) => {
          const mul = 1 + idx * 0.28;
          this.spawnFilteredNoise(ctx, input, now + off, 0.18, 'bandpass', 650 * mul, 2800 * mul, 0.14);
          this.spawnToneSweep(ctx, input, now + off, 280 * mul * dopplerScale, 740 * mul * dopplerScale, 0.15, 'sine', 0.11);
        });
        this.spawnToneSweep(ctx, input, now + 0.44, 132, 30, 0.42, 'sine', 0.24);
        this.spawnFilteredNoise(ctx, input, now + 0.44, 0.36, 'lowpass', 1200, 95, 0.19);
        break;
      }
      case 'aerial_spin': {
        // Cyclone aerial spin slash
        this.spawnFilteredNoise(ctx, input, now, 0.36, 'bandpass', 960, 2900, 0.16);
        this.spawnToneSweep(ctx, input, now, 310 * dopplerScale, 780 * dopplerScale, 0.28, 'sine', 0.12);
        this.spawnMetallicShimmer(ctx, input, now + 0.05, 1860 * dopplerScale, 0.26, 0.08);
        break;
      }
      case 'spiral_flight': {
        // Vortex corkscrew jet climb
        this.spawnFilteredNoise(ctx, input, now, 0.42, 'bandpass', 680, 2600, 0.15);
        this.spawnToneSweep(ctx, input, now, 240 * dopplerScale, 820 * dopplerScale, 0.36, 'triangle', 0.11);
        this.spawnToneSweep(ctx, input, now + 0.08, 360 * dopplerScale, 960 * dopplerScale, 0.3, 'sine', 0.09);
        break;
      }
      case 'wall_run': {
        this.spawnFilteredNoise(ctx, input, now, 0.22, 'bandpass', 1350, 620, 0.12);
        this.spawnToneSweep(ctx, input, now, 128, 64, 0.14, 'sine', 0.09);
        break;
      }
      case 'slide': {
        // High-speed jet slide friction + turbine hiss
        this.spawnFilteredNoise(ctx, input, now, 0.34, 'bandpass', 2400, 640, 0.16);
        this.spawnToneSweep(ctx, input, now, 320 * dopplerScale, 110, 0.26, 'sine', 0.11);
        break;
      }
      case 'dash':
      case 'high_speed_dash': {
        const boost = action === 'high_speed_dash' ? 1.38 : 1.0;
        this.spawnFilteredNoise(ctx, input, now, 0.26, 'bandpass', 2600 * boost, 340, 0.17 * boost);
        this.spawnToneSweep(ctx, input, now, 360 * boost * dopplerScale, 68, 0.22, 'sawtooth', 0.13);
        this.spawnMetallicShimmer(ctx, input, now, 1950 * dopplerScale, 0.18, 0.07);
        break;
      }
      case 'teleport': {
        // Sonic Wing Blitz Dash (Thuấn Di Tia Chớp): supersonic boom crack + high-energy wing rush
        this.spawnToneSweep(ctx, input, now, 1240 * dopplerScale, 190, 0.26, 'sine', 0.17);
        this.spawnToneSweep(ctx, input, now, 95, 34, 0.24, 'sine', 0.16);
        this.spawnFilteredNoise(ctx, input, now, 0.22, 'bandpass', 3200, 580, 0.15);
        this.spawnMetallicShimmer(ctx, input, now + 0.03, 2120 * dopplerScale, 0.22, 0.08);
        break;
      }
      case 'grappling_hook': {
        // Electromagnetic grapple cable launch + metallic latch + zip reel
        this.spawnFilteredNoise(ctx, input, now, 0.16, 'highpass', 1800, 3800, 0.12);
        this.spawnToneSweep(ctx, input, now, 480 * dopplerScale, 1460 * dopplerScale, 0.16, 'triangle', 0.11);
        this.spawnMetallicShimmer(ctx, input, now + 0.09, 2280, 0.16, 0.08);
        break;
      }
      case 'free_flight':
      case 'high_speed_flight':
      case 'hovering':
      case 'aerial_chase':
      case 'pursuit_lock':
      case 'world_travel': {
        const hi = action === 'high_speed_flight' || action === 'aerial_chase' || action === 'world_travel';
        const isHover = action === 'hovering';
        const isLock = action === 'pursuit_lock';
        this.spawnFilteredNoise(ctx, input, now, isHover ? 0.36 : 0.38, 'bandpass', hi ? 1600 : 720, hi ? 620 : 380, hi ? 0.15 : 0.09);
        this.spawnToneSweep(ctx, input, now, (hi ? 310 : isHover ? 165 : 220) * dopplerScale, (hi ? 680 : isHover ? 220 : 480) * dopplerScale, 0.3, 'sine', hi ? 0.11 : 0.09);
        if (isLock || action === 'aerial_chase') {
          this.spawnMetallicShimmer(ctx, input, now, 1320 * dopplerScale, 0.22, 0.08);
        }
        break;
      }
      case 'shadow_step': {
        // Dark phantom blur swoosh + low void phase
        this.spawnFilteredNoise(ctx, input, now, 0.28, 'bandpass', 1400, 280, 0.14);
        this.spawnToneSweep(ctx, input, now, 180 * dopplerScale, 58, 0.24, 'sawtooth', 0.11);
        break;
      }
      case 'god_movement': {
        // Golden Aura Godspeed Surge: heroic brass harmonic swell + sonic shockwave
        this.spawnToneSweep(ctx, input, now, 110, 36, 0.44, 'sine', 0.22);
        this.spawnToneSweep(ctx, input, now, 261.6 * dopplerScale, 523.2 * dopplerScale, 0.42, 'triangle', 0.14);
        this.spawnMetallicShimmer(ctx, input, now + 0.05, 1568, 0.45, 0.11);
        this.spawnFilteredNoise(ctx, input, now, 0.46, 'bandpass', 920, 3100, 0.16);
        break;
      }
      case 'water_running': {
        this.playFootstep('water', 20, opts?.worldPos);
        this.spawnFilteredNoise(ctx, input, now, 0.22, 'bandpass', 1800, 540, 0.11);
        break;
      }
      case 'meteor_descent': {
        this.spawnFilteredNoise(ctx, input, now, 0.4, 'bandpass', 2000, 320, 0.18);
        this.spawnToneSweep(ctx, input, now, 460 * dopplerScale, 95, 0.36, 'sawtooth', 0.14);
        break;
      }
      case 'meteor_landing':
      case 'heavy_landing':
      case 'landing': {
        const isMeteor = action === 'meteor_landing';
        const isHeavy = action === 'heavy_landing' || isMeteor;
        if (isMeteor) {
          this.playCinematicImpact('meteor', opts?.worldPos, 1.15);
        }
        this.spawnToneSweep(ctx, input, now, isMeteor ? 145 : isHeavy ? 115 : 88, 30, isHeavy ? 0.36 : 0.16, 'sine', isHeavy ? 0.22 : 0.11);
        this.spawnFilteredNoise(ctx, input, now, isHeavy ? 0.34 : 0.14, 'lowpass', isHeavy ? 1100 : 520, 85, isHeavy ? 0.17 : 0.08);
        break;
      }
    }
  }

  public mapLegacyMovementKind(kind: MovementAudioKind): MovementAudioAction {
    switch (kind) {
      case 'sonic': return 'high_speed_dash';
      case 'takeoff': return 'super_jump';
      case 'flight': return 'free_flight';
      case 'land': return 'heavy_landing';
      case 'slide': return 'slide';
      case 'grapple': return 'grappling_hook';
      case 'teleport': return 'teleport';
      case 'water': return 'water_running';
      case 'spin': return 'spiral_flight';
      case 'pursuit': return 'aerial_chase';
      case 'meteor': return 'meteor_landing';
      case 'god': return 'high_speed_flight';
    }
  }

  // =========================================================================
  // PART 7: BOSS, SPECIES MONSTER & SKY-DROP AUDIO DIRECTOR
  // =========================================================================
  public playBossAudio(
    stage: BossAudioStage,
    creatureKind: string = 'boss',
    isBoss = true,
    worldPos?: { x: number; y: number; z: number },
  ) {
    if (this.offlineClockFn) {
      this.recordOfflineEvent({
        domain: 'boss',
        action: stage,
        variant: creatureKind,
        isBoss,
        intensity: isBoss ? 0.98 : 0.68,
        worldPos,
      });
    }
    if (stage === 'sky_drop') {
      const route = this.mixer.allocateRoute('combat', 0.42, {
        worldPos,
        priority: isBoss ? 8 : 5,
        maxDistance: isBoss ? 180 : 95,
        reverbSend: 0.25,
        throttleKey: `sky_drop_${isBoss ? 'boss' : 'mob'}`,
        throttleMs: isBoss ? 180 : 280,
      });
      if (!route) return;
      const { ctx, now, input } = route;
      this.spawnToneSweep(ctx, input, now, isBoss ? 860 : 1240, isBoss ? 140 : 220, 0.36, 'triangle', isBoss ? 0.14 : 0.09);
      this.spawnFilteredNoise(ctx, input, now, 0.38, 'bandpass', 1800, 320, isBoss ? 0.14 : 0.09);
      return;
    }

    const dur = stage === 'roar' || stage === 'enrage' || stage === 'phase_transition' || stage === 'ultimate' ? 0.85 : 0.38;
    const route = this.mixer.allocateRoute(stage === 'ultimate' ? 'cinematic' : isBoss ? 'boss' : 'combat', dur, {
      worldPos,
      priority: isBoss ? 9 : 6,
      maxDistance: isBoss ? 220 : 105,
      reverbSend: 0.36,
      throttleKey: `boss_${creatureKind}_${stage}`,
      throttleMs: isBoss ? 140 : 190,
    });
    if (!route) return;
    const { ctx, now, input } = route;

    const scaleWeight = isBoss || creatureKind === 'ancient_boss'
      ? 1.45
      : creatureKind === 'golem' || creatureKind === 'stone_golem' || creatureKind === 'dragon'
        ? 1.2
        : 0.85;
    const pitchBase = isBoss ? 68 : creatureKind === 'wolf' ? 165 : creatureKind === 'wraith' || creatureKind === 'shadow_beast' ? 320 : creatureKind === 'goblin' ? 240 : 94;

    if (stage === 'roar' || stage === 'awakening' || stage === 'enrage' || stage === 'phase_transition' || stage === 'intro') {
      if (isBoss) this.mixer.triggerDucking(0.38, 1.0);
      // Layer multi-layer synthesized boss roar / monster CC0 sample underneath procedural sub punch
      const subCat = stage === 'awakening' || stage === 'intro' ? 'boss_awake' : stage === 'enrage' ? 'boss_enrage' : 'boss_roar';
      this.mixer.assetBank.playCategorySample(ctx, input, isBoss ? 'BOSSES' : 'MONSTERS', isBoss ? subCat : undefined, {
        gain: isBoss ? 0.72 : 0.52,
        pitchMin: isBoss ? 0.9 : 0.86,
        pitchMax: isBoss ? 1.08 : 1.16,
        groupKey: isBoss ? 'boss_roar_smp' : 'monster_roar_smp',
        maxGroupPolyphony: 3,
      });
      this.spawnToneSweep(ctx, input, now, pitchBase * 1.25, pitchBase * 0.58, 0.72, 'sawtooth', 0.22 * scaleWeight);
      this.spawnToneSweep(ctx, input, now, pitchBase * 0.65, 34, 0.75, 'sine', 0.2 * scaleWeight);
      this.spawnFilteredNoise(ctx, input, now, 0.68, 'bandpass', 520, 140, 0.16 * scaleWeight);
    } else if (stage === 'charge' || stage === 'special' || stage === 'ultimate') {
      this.mixer.assetBank.playCategorySample(ctx, input, 'KICK', isBoss ? 'massive_boss' : 'industrial', {
        gain: 0.56,
        pitchMin: 0.92,
        pitchMax: 1.04,
        groupKey: 'boss_charge_kick',
        maxGroupPolyphony: 2,
      });
      this.spawnToneSweep(ctx, input, now, pitchBase * 1.1, pitchBase * 3.1, 0.45, 'sawtooth', 0.16 * scaleWeight);
      this.spawnFilteredNoise(ctx, input, now, 0.4, 'bandpass', 700, 2100, 0.13);
      if (stage === 'ultimate') {
        this.playCinematicImpact('boss_roar', worldPos, 1.3);
      }
    } else if (stage === 'movement') {
      if (isBoss) {
        this.mixer.assetBank.playCategorySample(ctx, input, 'BOSSES', 'boss_stomp', {
          gain: 0.55,
          pitchMin: 0.9,
          pitchMax: 1.08,
          groupKey: 'boss_stomp_smp',
          maxGroupPolyphony: 3,
        });
      }
      this.spawnToneSweep(ctx, input, now, 72, 30, 0.2, 'sine', 0.14 * scaleWeight);
      this.spawnFilteredNoise(ctx, input, now, 0.16, 'lowpass', 360, 80, 0.1);
    } else if (stage === 'defeat') {
      this.spawnToneSweep(ctx, input, now, pitchBase * 1.4, 28, 0.9, 'sawtooth', 0.24);
      this.spawnFilteredNoise(ctx, input, now, 0.85, 'lowpass', 950, 75, 0.18);
    } else {
      // Species-distinct attack / damage signatures
      if (creatureKind === 'wolf') {
        // Resonant wolf howl + bite snap
        this.spawnToneSweep(ctx, input, now, 210, 460, 0.14, 'triangle', 0.12);
        this.spawnToneSweep(ctx, input, now + 0.14, 460, 240, 0.24, 'triangle', 0.11);
        this.spawnFilteredNoise(ctx, input, now, 0.08, 'highpass', 1800, 750, 0.1);
      } else if (creatureKind === 'golem' || creatureKind === 'stone_golem') {
        // Heavy granite rock crush + deep thud
        this.spawnToneSweep(ctx, input, now, 84, 32, 0.3, 'sine', 0.2);
        this.spawnFilteredNoise(ctx, input, now, 0.26, 'lowpass', 620, 95, 0.17);
      } else if (creatureKind === 'wraith' || creatureKind === 'shadow_beast') {
        // Eerie dual-detuned spectral screech
        this.spawnToneSweep(ctx, input, now, 560, 940, 0.16, 'sine', 0.11);
        this.spawnToneSweep(ctx, input, now + 0.04, 595, 380, 0.28, 'sine', 0.1);
        this.spawnFilteredNoise(ctx, input, now, 0.26, 'bandpass', 2400, 900, 0.1);
      } else if (creatureKind === 'dragon' || creatureKind === 'fire_monster') {
        // Wing rush + blazing dragon snarl
        this.spawnToneSweep(ctx, input, now, 130, 52, 0.34, 'sawtooth', 0.18);
        this.spawnFilteredNoise(ctx, input, now, 0.32, 'bandpass', 1100, 280, 0.16);
      } else if (creatureKind === 'ice_monster') {
        // Crystalline ice shatter slash
        this.spawnMetallicShimmer(ctx, input, now, 2100, 0.24, 0.11);
        this.spawnFilteredNoise(ctx, input, now, 0.2, 'highpass', 2800, 1200, 0.13);
      } else if (creatureKind === 'goblin' || creatureKind === 'skeleton') {
        // Low bone/blade air swipe + muffled growl (zero stick clatter)
        this.spawnFilteredNoise(ctx, input, now, 0.16, 'bandpass', 920, 320, 0.1);
        this.spawnToneSweep(ctx, input, now, 130, 48, 0.16, 'sine', 0.1);
      } else {
        this.spawnToneSweep(ctx, input, now, pitchBase * 1.6, 46, 0.22, 'sawtooth', 0.15 * scaleWeight);
        this.spawnFilteredNoise(ctx, input, now, 0.18, 'lowpass', 850, 140, 0.12);
      }
    }
  }

  public playLegionClash(worldPos: { x: number; y: number; z: number }) {
    if (this.offlineClockFn) {
      this.recordOfflineEvent({
        domain: 'legion',
        action: 'clash',
        intensity: 0.34,
        worldPos,
      });
    }
    const route = this.mixer.allocateRoute('weapons', 0.42, {
      worldPos,
      priority: 2,
      maxDistance: 54,
      reverbSend: 0.28,
      throttleKey: 'legion_clash',
      throttleMs: 2200,
    });
    if (!route) return;
    const { ctx, now, input } = route;
    // Rare warm distant war-drum swell (zero dry stick clacking)
    this.spawnToneSweep(ctx, input, now, 62, 28, 0.38, 'sine', 0.055);
    this.spawnFilteredNoise(ctx, input, now, 0.32, 'lowpass', 380, 120, 0.038);
  }

  public playUiSfx(kind: UiAudioKind) {
    if (this.offlineClockFn) {
      this.recordOfflineEvent({
        domain: 'ui',
        action: kind,
        intensity: kind === 'level_up' || kind === 'immortal' || kind === 'berserk' ? 0.85 : 0.45,
      });
    }
    const isHeroic = kind === 'level_up' || kind === 'berserk' || kind === 'immortal' || kind === 'upgrade';
    const route = this.mixer.allocateRoute(isHeroic ? 'cinematic' : 'ui', isHeroic ? 0.72 : 0.28, {
      priority: 9,
      bypassCulling: true,
      reverbSend: isHeroic ? 0.3 : 0.1,
      throttleKey: `ui_${kind}`,
      throttleMs: 45,
    });
    if (!route) return;
    const { ctx, now, input } = route;

    switch (kind) {
      case 'level_up': {
        [523.25, 659.25, 783.99, 1046.5].forEach((hz, idx) => {
          this.spawnToneSweep(ctx, input, now + idx * 0.075, hz, hz * 1.01, 0.34, 'triangle', 0.11);
        });
        this.spawnMetallicShimmer(ctx, input, now + 0.18, 1567.98, 0.45, 0.08);
        break;
      }
      case 'berserk': {
        this.mixer.triggerDucking(0.45, 0.75);
        this.spawnToneSweep(ctx, input, now, 95, 36, 0.55, 'sawtooth', 0.2);
        this.spawnToneSweep(ctx, input, now, 220, 440, 0.42, 'triangle', 0.12);
        this.spawnFilteredNoise(ctx, input, now, 0.5, 'bandpass', 580, 1800, 0.15);
        break;
      }
      case 'immortal': {
        this.spawnToneSweep(ctx, input, now, 392, 784, 0.32, 'sine', 0.12);
        this.spawnMetallicShimmer(ctx, input, now + 0.04, 1568, 0.42, 0.09);
        break;
      }
      case 'potion_hp': {
        this.spawnToneSweep(ctx, input, now, 440, 880, 0.24, 'sine', 0.1);
        this.spawnToneSweep(ctx, input, now + 0.08, 659, 987, 0.22, 'triangle', 0.08);
        break;
      }
      case 'potion_mp': {
        this.spawnToneSweep(ctx, input, now, 620, 1240, 0.24, 'sine', 0.1);
        this.spawnMetallicShimmer(ctx, input, now + 0.06, 1760, 0.26, 0.07);
        break;
      }
      case 'upgrade':
      case 'quest_claim': {
        this.spawnMetallicShimmer(ctx, input, now, 1318, 0.24, 0.1);
        this.spawnMetallicShimmer(ctx, input, now + 0.09, 1760, 0.3, 0.11);
        break;
      }
      case 'equip': {
        this.spawnMetallicShimmer(ctx, input, now, 1420, 0.16, 0.085);
        this.spawnToneSweep(ctx, input, now, 220, 95, 0.1, 'triangle', 0.08);
        break;
      }
      case 'camera': {
        this.spawnFilteredNoise(ctx, input, now, 0.09, 'bandpass', 1800, 900, 0.07);
        this.spawnToneSweep(ctx, input, now, 740, 520, 0.08, 'sine', 0.06);
        break;
      }
      case 'weather': {
        this.spawnFilteredNoise(ctx, input, now, 0.24, 'bandpass', 520, 1600, 0.09);
        break;
      }
      case 'tab': {
        this.spawnToneSweep(ctx, input, now, 540, 720, 0.07, 'sine', 0.07);
        break;
      }
      case 'click':
      default: {
        this.spawnToneSweep(ctx, input, now, 680, 860, 0.055, 'sine', 0.06);
        break;
      }
    }
  }

  // =========================================================================
  // PART 9: CINEMATIC IMPACT & 8-STAGE SKILL SYNTHESIS
  // =========================================================================
  public playCinematicImpact(
    kind: 'slash' | 'explosion' | 'beam' | 'lightning' | 'ground_break' | 'meteor' | 'boss_roar' | 'ultimate' | 'crit' | 'parry' | 'finisher' | 'victory',
    worldPos?: { x: number; y: number; z: number },
    powerScale = 1.0,
  ) {
    if (!this.mixer.canTrigger(`cin_${kind}`, 70)) return;
    const isVictory = kind === 'victory';
    const route = this.mixer.allocateRoute('cinematic', isVictory ? 1.1 : 0.72, {
      worldPos,
      priority: 9,
      maxDistance: 200,
      reverbSend: 0.42,
    });
    if (!route) return;
    const { ctx, now, input } = route;
    const amp = Math.min(1.4, powerScale);

    if (isVictory) {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        this.spawnToneSweep(ctx, input, now + idx * 0.09, freq, freq * 1.005, 0.36, 'triangle', 0.12);
      });
      return;
    }

    // Layer 1: Transient Snap
    this.spawnFilteredNoise(ctx, input, now, 0.06, 'highpass', 2800, 1200, 0.15 * amp);
    // Layer 2: Controlled Sub-Bass Punch (40-85 Hz)
    this.spawnToneSweep(ctx, input, now, 92, 34, 0.42, 'sine', 0.24 * amp);
    // Layer 3: Mid Body Slam
    this.spawnToneSweep(ctx, input, now, kind === 'lightning' ? 420 : 175, 48, 0.32, 'sawtooth', 0.16 * amp);
    // Layer 4 & 5: Energy Texture + High Crisp Detail
    this.spawnFilteredNoise(ctx, input, now, 0.44, 'lowpass', kind === 'lightning' ? 3200 : 1350, 95, 0.18 * amp);
    if (kind === 'ultimate' || kind === 'parry' || kind === 'finisher' || kind === 'crit') {
      this.spawnMetallicShimmer(ctx, input, now, kind === 'parry' ? 2300 : 1480, 0.38, 0.11 * amp);
    }
  }

  public playSkillStage(
    stage: SkillAudioStage,
    elementOrHint: SkillElement | SkillAudioContextHint,
    posOrDist: { x: number; y: number; z: number } | number = 0,
    pitchScale = 1.0,
    isUltimate = false,
  ) {
    const hint: SkillAudioContextHint =
      typeof elementOrHint === 'string'
        ? { element: elementOrHint, pitchScale, isUltimate }
        : elementOrHint;
    if (this.offlineClockFn) {
      this.recordOfflineEvent({
        domain: 'skill',
        action: stage,
        element: hint.element || 'cosmic',
        skillId: hint.skillId,
        slot: hint.slot,
        pattern: hint.pattern,
        category9: hint.category9,
        pitchScale: hint.pitchScale,
        bassGain: hint.bassGain,
        skillName: hint.skillName,
        isUltimate: Boolean(hint.isUltimate || isUltimate),
        intensity: stage === 'explosion' || stage === 'impact' || stage === 'shockwave' ? 0.96 : 0.68,
        worldPos: typeof posOrDist === 'object' ? posOrDist : undefined,
      });
    }
    this.skills.playSkillStage(stage, hint, posOrDist);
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

  public previewSkillSignature(sig: SkillSoundSignature, worldPos?: { x: number; y: number; z: number }) {
    this.skills.previewSignature(sig, worldPos);
  }

  public async getAudioBankIndex(): Promise<AudioBankIndex | null> {
    return this.mixer.assetBank.ensureIndex();
  }

  public async previewLibraryAsset(assetId: string): Promise<boolean> {
    const ctx = this.mixer.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const asset = this.mixer.assetBank.getAsset(assetId);
    const busName =
      asset?.category === 'KICK'
        ? 'kick'
        : asset?.category === 'BASS'
          ? 'bass'
          : asset?.category === 'BOSSES' || asset?.category === 'MONSTERS'
            ? 'boss'
            : asset?.category === 'WEATHER'
              ? 'weather'
              : asset?.category === 'UI'
                ? 'ui'
                : 'master';
    const dest = this.mixer.getBusNode(busName) || ctx.destination;
    return this.mixer.assetBank.previewAsset(ctx, dest, assetId, 0.85);
  }

  /** Unified event-driven audio director dispatcher mapped cleanly to real sample layers & synth fallbacks. */
  public emitEvent(eventId: AudioEventId, opts?: SpatialEmitOptions) {
    const ctx = this.mixer.ensureContext();
    const wp = opts?.worldPos;
    switch (eventId) {
      case 'CHARACTER_RUN_START': return this.playMovementAction('sprint', this.surfaceMat, opts);
      case 'CHARACTER_FOOTSTEP': return this.playFootstep(this.surfaceMat, 14, wp);
      case 'CHARACTER_JUMP': return this.playMovementAction('super_jump', this.surfaceMat, opts);
      case 'CHARACTER_DOUBLE_JUMP': return this.playMovementAction('double_jump', this.surfaceMat, opts);
      case 'CHARACTER_LAND': return this.playMovementAction('landing', this.surfaceMat, opts);
      case 'CHARACTER_HEAVY_LAND': return this.playMovementAction('heavy_landing', this.surfaceMat, opts);
      case 'CHARACTER_DASH': return this.playMovementAction('dash', this.surfaceMat, opts);
      case 'CHARACTER_TELEPORT': return this.playMovementAction('teleport', this.surfaceMat, opts);
      case 'CHARACTER_FLIGHT_START': return this.playMovementAction('free_flight', this.surfaceMat, opts);
      case 'CHARACTER_FLIGHT_DIVE': return this.playMovementAction('meteor_descent', this.surfaceMat, opts);
      case 'CHARACTER_FLIGHT_SPIRAL': return this.playMovementAction('spiral_flight', this.surfaceMat, opts);
      case 'CHARACTER_ATTACK_LIGHT': return this.playWeaponEvent('light_attack', 'sword', opts);
      case 'CHARACTER_ATTACK_HEAVY': return this.playWeaponEvent('heavy_attack', 'greatsword', opts);
      case 'CHARACTER_PARRY': return this.playWeaponEvent('perfect_parry', 'sword', opts);
      case 'CHARACTER_CRIT': return this.playWeaponEvent('critical_hit', 'legendary', opts);
      case 'WEAPON_CLASH': return this.playWeaponEvent('weapon_clash', 'sword', opts);
      case 'BOSS_SPAWN': return this.playBossAudio('awakening', 'boss', true, wp);
      case 'BOSS_ROAR': return this.playBossAudio('roar', 'boss', true, wp);
      case 'BOSS_STOMP': return this.playBossAudio('movement', 'boss', true, wp);
      case 'BOSS_ENRAGE': return this.playBossAudio('enrage', 'boss', true, wp);
      case 'BOSS_ULTIMATE': return this.playBossAudio('ultimate', 'boss', true, wp);
      case 'BOSS_DEFEAT': return this.playBossAudio('defeat', 'boss', true, wp);
      case 'SKILL_EXPLOSION': return this.playCinematicImpact('explosion', wp, 1.15);
      case 'SKILL_MAGIC_FIRE': return this.skills.playSkillStage('impact', { element: 'fire', pattern: 'fire_tornado' }, wp || 0);
      case 'SKILL_MAGIC_ICE': return this.skills.playSkillStage('impact', { element: 'ice', pattern: 'ice_storm' }, wp || 0);
      case 'SKILL_MAGIC_LIGHTNING': return this.skills.playSkillStage('impact', { element: 'lightning', pattern: 'lightning_spear' }, wp || 0);
      case 'SKILL_MAGIC_VOID': return this.skills.playSkillStage('impact', { element: 'void', pattern: 'black_hole_devour' }, wp || 0);
      case 'WEATHER_THUNDER': {
        const p = wp || this.mixer.listenerPos;
        return this.scheduleThunderFromFlash(p.x + 20, p.y + 18, p.z - 16);
      }
      case 'WEATHER_STORM_PULSE': {
        if (!ctx) return;
        const wBus = this.mixer.getBusNode('weather');
        if (wBus) this.mixer.assetBank.playCategorySample(ctx, wBus, 'WEATHER', 'weather_thunder', { gain: 0.55, groupKey: 'weather_pulse', maxGroupPolyphony: 2 });
        return;
      }
      case 'CINEMATIC_DROP': {
        if (ctx) {
          const cBus = this.mixer.getBusNode('cinematic');
          if (cBus) this.mixer.assetBank.playCategorySample(ctx, cBus, 'CINEMATIC', 'cinematic_drop', { gain: 0.72, groupKey: 'cine_drop', maxGroupPolyphony: 2 });
        }
        return this.playCinematicImpact('ultimate', wp, 1.15);
      }
      case 'CINEMATIC_RISER': {
        if (ctx) {
          const cBus = this.mixer.getBusNode('cinematic');
          if (cBus) this.mixer.assetBank.playCategorySample(ctx, cBus, 'CINEMATIC', 'cinematic_riser', { gain: 0.65, groupKey: 'cine_riser', maxGroupPolyphony: 2 });
        }
        return;
      }
    }
  }

  public playEffect(kind: AudioKind, worldPos?: { x: number; y: number; z: number }) {
    if (kind === 'swing') return this.playWeaponEvent('light_attack', 'sword', { worldPos });
    if (kind === 'hit') return this.playWeaponEvent('weapon_hit', 'sword', { worldPos });
    if (kind === 'crit') return this.playWeaponEvent('critical_hit', 'sword', { worldPos });
    if (kind === 'roar') return this.playBossAudio('roar', 'boss', true, worldPos);
    if (kind === 'victory') return this.playCinematicImpact('victory', worldPos);
    if (kind === 'thunder') {
      const p = worldPos || this.mixer.listenerPos;
      return this.scheduleThunderFromFlash(p.x + 24, p.y + 22, p.z - 18);
    }
    if (kind === 'explosion') return this.playCinematicImpact('explosion', worldPos, 1.1);
    if (kind === 'teleport') return this.playMovementAction('teleport', this.surfaceMat, { worldPos });
    if (kind === 'fly') return this.playMovementAction('free_flight', this.surfaceMat, { worldPos });
    if (kind === 'slide') return this.playMovementAction('slide', this.surfaceMat, { worldPos });
    if (kind === 'dive') return this.playMovementAction('meteor_landing', this.surfaceMat, { worldPos });
    if (kind === 'pillar') return this.playCinematicImpact('ground_break', worldPos, 1.0);
    if (kind === 'charge') return this.playWeaponEvent('weapon_charge', 'legendary', { worldPos });
    if (kind === 'timeFreeze') return this.skills.playSkillStage('impact', { element: 'cosmic', effect: 'timeFreeze' }, worldPos || 0);
    if (kind === 'flame') return this.skills.playSkillStage('impact', { element: 'fire', pattern: 'fire_tornado' }, worldPos || 0);
    if (kind === 'frost') return this.skills.playSkillStage('impact', { element: 'ice', pattern: 'ice_storm' }, worldPos || 0);
    if (kind === 'storm') return this.skills.playSkillStage('impact', { element: 'lightning', pattern: 'lightning_spear' }, worldPos || 0);
    if (kind === 'aegis') return this.skills.playSkillStage('impact', { element: 'holy', pattern: 'energy_dome' }, worldPos || 0);
  }

  public getTelemetry(): AudioDirectorTelemetry {
    return {
      state: this.state,
      musicMood: this.music.getMood(),
      musicBpm: this.music.getBpm(),
      musicIntensity: Number(this.music.getIntensity().toFixed(2)),
      reverbEnv: this.reverbEnv,
      surfaceMaterial: this.surfaceMat,
      activeVoices: this.mixer.getActiveVoiceCount(),
      maxVoices: this.mixer.getMaxVoices(),
      culledCount: this.mixer.culledCount,
      throttledCount: this.mixer.throttledCount,
      stolenCount: this.mixer.stolenCount,
      occludedCount: this.mixer.occludedCount,
      duckLevel: Number(this.mixer.getDuckLevel().toFixed(2)),
      sampleRate: this.mixer.ctx?.sampleRate || 44100,
    };
  }

  // =========================================================================
  // LOW-LEVEL SYNTHESIS HELPERS (Routed cleanly into AllocatedRoute)
  // =========================================================================
  private spawnToneSweep(
    ctx: AudioContext,
    dest: AudioNode,
    now: number,
    fStart: number,
    fEnd: number,
    dur: number,
    type: OscillatorType,
    peakGain: number,
  ) {
    if (!Number.isFinite(now) || !Number.isFinite(fStart) || !Number.isFinite(fEnd) || !Number.isFinite(dur) || !Number.isFinite(peakGain)) {
      return;
    }
    const safeNow = Math.max(ctx.currentTime, now);
    const safeDur = Math.max(0.035, Math.min(4.0, dur));
    const safeF0 = Math.max(24, Math.min(18000, fStart));
    const safeF1 = Math.max(24, Math.min(18000, fEnd));
    const safePeak = Math.max(0.001, Math.min(0.85, peakGain));
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(safeF0, safeNow);
    osc.frequency.exponentialRampToValueAtTime(safeF1, safeNow + safeDur);
    g.gain.setValueAtTime(0.0008, safeNow);
    g.gain.linearRampToValueAtTime(safePeak, safeNow + Math.min(0.025, safeDur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0005, safeNow + safeDur);
    osc.connect(g).connect(dest);
    osc.start(safeNow);
    osc.stop(safeNow + safeDur + 0.03);
  }

  private spawnMetallicShimmer(
    ctx: AudioContext,
    dest: AudioNode,
    now: number,
    hz: number,
    dur: number,
    peakGain: number,
  ) {
    if (!Number.isFinite(now) || !Number.isFinite(hz) || !Number.isFinite(dur) || !Number.isFinite(peakGain)) {
      return;
    }
    const safeNow = Math.max(ctx.currentTime, now);
    const safeDur = Math.max(0.035, Math.min(4.0, dur));
    const safeHz0 = Math.max(120, Math.min(2600, hz));
    const safeHz1 = Math.max(100, Math.min(2800, safeHz0 * 1.1));
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const safePeak = Math.max(0.001, Math.min(0.09, peakGain * 0.45));
    osc.frequency.setValueAtTime(safeHz0, safeNow);
    osc.frequency.exponentialRampToValueAtTime(safeHz1, safeNow + safeDur);
    g.gain.setValueAtTime(0.0008, safeNow);
    g.gain.linearRampToValueAtTime(safePeak, safeNow + Math.min(0.015, safeDur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0004, safeNow + safeDur);
    osc.connect(g).connect(dest);
    osc.start(safeNow);
    osc.stop(safeNow + safeDur + 0.03);
  }

  private spawnFilteredNoise(
    ctx: AudioContext,
    dest: AudioNode,
    now: number,
    dur: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    peakGain: number,
  ) {
    const buf = this.mixer.noisePink || this.mixer.noiseWhite;
    if (!buf) return;
    if (!Number.isFinite(now) || !Number.isFinite(dur) || !Number.isFinite(freqStart) || !Number.isFinite(freqEnd) || !Number.isFinite(peakGain)) {
      return;
    }
    const safeNow = Math.max(ctx.currentTime, now);
    const safeDur = Math.max(0.035, Math.min(4.0, dur));
    const safeF0 = Math.max(40, Math.min(18000, freqStart));
    const safeF1 = Math.max(40, Math.min(18000, freqEnd));
    const safePeak = Math.max(0.001, Math.min(0.85, peakGain));
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(safeF0, safeNow);
    f.frequency.exponentialRampToValueAtTime(safeF1, safeNow + safeDur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0008, safeNow);
    g.gain.linearRampToValueAtTime(safePeak, safeNow + Math.min(0.02, safeDur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0005, safeNow + safeDur);
    src.connect(f).connect(g).connect(dest);
    src.start(safeNow);
    src.stop(safeNow + safeDur + 0.03);
  }

  public dispose() {
    this.music.dispose();
    this.environment.dispose();
    this.mixer.dispose();
  }
}
