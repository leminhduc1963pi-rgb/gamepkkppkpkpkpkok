import * as THREE from 'three';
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
import { SpatialDiagnosticResult } from './SpatialAudioEngine';
import { AudioKind } from './types_bridge';
import type { SkillAudioStage } from './audio';

export interface DirectorFrameSnapshot {
  realDt: number;
  elapsed: number;
  camera?: THREE.Camera;
  cameraMode?: 'manual' | 'character' | 'hotspot' | 'aerial' | 'multistream';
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
  externallyDrivenFootsteps?: boolean;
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
    this.mixer.ensureContext(true);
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
  private combatAudioGraceSec = 0.6;

  constructor(initialSettings?: Partial<AudioSettings>) {
    this.mixer = new AudioMixer(initialSettings);
    this.music = new AdaptiveMusicEngine(this.mixer);
    this.environment = new EnvironmentAudioEngine(this.mixer);
    this.skills = new SkillAudioEngine(this.mixer);
  }

  public unlock(): boolean {
    return this.mixer.unlock();
  }

  public forceResetContext(): boolean {
    return this.mixer.forceResetContext();
  }

  public playAudioCheckChime(): boolean {
    return this.mixer.emitUnlockConfirmationChime();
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

  public syncListenerFromCamera(camera: THREE.Camera, realDt: number) {
    const dt = Math.max(0.001, Math.min(0.1, realDt));
    this.mixer.updateListenerFromCamera(camera, dt);
  }

  // =========================================================================
  // MAIN FRAME UPDATE: Listener, State Machine, Footsteps, Music, Environment
  // =========================================================================
  public update(snap: DirectorFrameSnapshot) {
    const dt = Math.max(0.001, Math.min(0.1, snap.realDt));

    if (this.recentCombatTimer > 0) this.recentCombatTimer = Math.max(0, this.recentCombatTimer - dt);
    if (this.bossPhaseTransitionTimer > 0) this.bossPhaseTransitionTimer = Math.max(0, this.bossPhaseTransitionTimer - dt);
    if (this.cinematicTimer > 0) this.cinematicTimer = Math.max(0, this.cinematicTimer - dt);
    if (this.combatAudioGraceSec > 0) this.combatAudioGraceSec = Math.max(0, this.combatAudioGraceSec - dt);

    // 1. Sync Real 3D AudioListener every frame (THREE.AudioListener + rotated world up + velocity)
    if (snap.camera) {
      this.mixer.updateListenerFromCamera(snap.camera, dt);
    } else {
      this.mixer.updateListener(snap.listenerPos, snap.listenerFwd, snap.listenerUp);
    }
    const camIsAerial = snap.altitudeMeters > 10 || (snap.camera ? snap.camera.position.y - snap.playerPos.y > 11 : false);
    const nextPerspective =
      snap.cameraMode === 'multistream'
        ? 'multistream'
        : snap.cameraMode === 'hotspot'
          ? 'hotspot'
          : snap.cameraMode === 'character'
            ? 'character'
            : camIsAerial
              ? 'aerial'
              : 'manual';
    this.mixer.setCameraPerspective(nextPerspective);
    this.mixer.stepFrame(dt, {
      speechActive: this.mixer.getDuckLevel() < 0.93,
      intenseCombat: snap.inCombat || snap.nearbyHostiles >= 3 || snap.bossActive,
    });

    // 2. Determine Environmental Reverb Zone (10 distinct spaces) & Surface Material
    const nextReverb = this.resolveReverbEnvironment(
      snap.biome,
      snap.mapId,
      this.mixer.listenerPos,
      snap.altitudeMeters,
    );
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

    // 5. Fallback Footsteps when animation stride driver is not driving footsteps externally
    if (!snap.externallyDrivenFootsteps) {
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
    }

    // 6. Step Adaptive Music & Environmental Audio at 20 Hz (isolated try/catch with diagnostics so errors never mute SFX)
    this.musicEnvAccum += dt;
    if (this.musicEnvAccum >= 0.05) {
      const envDt = this.musicEnvAccum;
      this.musicEnvAccum = 0;
      try {
        this.music.update(envDt);
      } catch (err) {
        this.mixer.logDiagnostic(
          {
            sourceId: 'AdaptiveMusicEngine',
            eventId: 'music.update',
            bufferStatus: 'procedural',
            contextState: this.mixer.ctx ? this.mixer.ctx.state : 'uninitialized',
            playbackState: 'error',
            reason: err instanceof Error ? err.message : String(err),
          },
          'music_err',
          3000,
        );
      }
      try {
        this.environment.update(envDt, snap.elapsed, {
          biome: snap.biome,
          mapId: snap.mapId,
          weather: snap.weather,
          reverbEnv: this.reverbEnv,
          playerSpeed: snap.playerSpeed,
          altitudeMeters: snap.altitudeMeters,
          nearWater: snap.nearWater || snap.isWaterRunning,
          listenerPos: this.mixer.listenerPos,
        });
      } catch (err) {
        this.mixer.logDiagnostic(
          {
            sourceId: 'EnvironmentAudioEngine',
            eventId: 'environment.update',
            bufferStatus: 'procedural',
            contextState: this.mixer.ctx ? this.mixer.ctx.state : 'uninitialized',
            playbackState: 'error',
            reason: err instanceof Error ? err.message : String(err),
          },
          'env_err',
          3000,
        );
      }
    }
  }

  private resolveReverbEnvironment(
    biome: BiomeId,
    mapId: BattlefieldMapId,
    listenerPos?: { x: number; y: number; z: number },
    altitudeMeters = 0,
  ): ReverbEnvironment {
    if (mapId === 'dragon_cave') return 'cave';
    if (altitudeMeters > 26) return 'outdoor';
    if (listenerPos) {
      // Check major interior/structure zones near fortress / citadel keeps
      const keepDist = Math.hypot(listenerPos.x, listenerPos.z - 62);
      if (keepDist < 22 && altitudeMeters < 18) return 'enclosed';
      if (keepDist < 48 && altitudeMeters < 24) return 'fortress';
    }
    if (biome === 'arena' || mapId === 'legend_arena') return 'arena';
    if (mapId === 'monster_warzone') return 'coliseum';
    if (biome === 'citadel') return 'fortress';
    if (biome === 'ruins') return 'structure';
    if (biome === 'forest' || mapId === 'sword_forest') return 'forest';
    if (biome === 'highlands' || mapId === 'snow_mountain') return 'mountain';
    return 'outdoor';
  }

  public resolveSurfaceMaterial(biome: BiomeId, mapId: BattlefieldMapId, onWater: boolean): SurfaceMaterial {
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

    const bx = opts?.worldPos ? Math.round(opts.worldPos.x / 10) : 0;
    const bz = opts?.worldPos ? Math.round(opts.worldPos.z / 10) : 0;
    const key = `wp_${family}_${event}_${bx}_${bz}`;
    const cooldown =
      event === 'weapon_hit' || event === 'punch_flesh' || event === 'kick_flesh' || event === 'sword_slash_hit'
        ? 95
        : event === 'weapon_clash' || event === 'metal_clash' || event === 'parry_clang'
          ? 125
          : event === 'midair_collision' || event === 'shockwave'
            ? 120
            : 105;

    this.markCombatActivity(3.0);
    const spec = WEAPON_PROFILES[family];
    const combo = opts?.comboStep ?? 1;
    const speedMult = opts?.swingSpeed ?? 1.0;
    const forceScale = Math.max(0.75, Math.min(1.25, opts?.impactForce ?? 1.0));
    const pitchJitter = (0.94 + Math.random() * 0.12) * (1 + (combo - 1) * 0.06) * speedMult;

    const isHitEvent =
      event === 'weapon_hit' ||
      event === 'armor_hit' ||
      event === 'critical_hit' ||
      event === 'sword_slash_hit' ||
      event === 'punch_flesh' ||
      event === 'kick_flesh';
    const isHeavySwing =
      event === 'heavy_attack' ||
      event === 'powerful_swing' ||
      event === 'ground_slash' ||
      event === 'weapon_spin';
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
    const bus = event === 'ultimate_attack' || event === 'boss_ultimate' ? 'skills' : isCritOrUlt || isHitEvent || event === 'highspeed_rush' || event.includes('fall') ? 'combat' : 'weapons';
    const dur =
      event === 'ultimate_attack' || event === 'boss_ultimate'
        ? 0.86
        : event === 'midair_collision' || event === 'shockwave'
          ? 0.62
          : isHitEvent || isHeavySwing
            ? 0.48
            : event === 'weapon_clash' ||
                event === 'metal_clash' ||
                event === 'perfect_parry' ||
                event === 'parry_clang' ||
                event === 'shield_block' ||
                event === 'weapon_break'
              ? 0.56
              : event === 'weapon_charge'
                ? 0.45
                : 0.36;

    const route = this.mixer.allocateRoute(bus, dur, {
      ...opts,
      category:
        isHitEvent ||
        isHeavySwing ||
        event === 'midair_collision' ||
        event === 'boss_ultimate' ||
        event === 'weapon_clash' ||
        event === 'metal_clash' ||
        event === 'perfect_parry' ||
        event === 'parry_clang' ||
        event === 'shield_block' ||
        event === 'weapon_break'
          ? 'explosion'
          : bus === 'skills'
            ? 'skill'
            : bus === 'combat'
              ? 'combat'
              : 'weapon',
      priority:
        opts?.priority ??
        (event === 'ultimate_attack' || event === 'boss_ultimate' || event === 'midair_collision'
          ? 10
          : isCritOrUlt || isHitEvent
            ? 8
            : isHeavySwing
              ? 7
              : 6),
      bypassCulling: Boolean(opts?.bypassCulling),
      maxDistance: isHitEvent || isCritOrUlt ? 140 : 105,
      throttleKey: key,
      throttleMs: opts?.throttleMs ?? cooldown,
      sourceId: opts?.sourceId || `weapon_${family}`,
      eventId: opts?.eventId || event,
      reverbSend: event === 'weapon_clash' || event === 'perfect_parry' || event === 'metal_clash' || event === 'midair_collision' || isHitEvent ? 0.28 : opts?.reverbSend,
    });
    if (!route) return;

    const { ctx, now, input, dopplerScale, lod } = route;
    const pitch = pitchJitter * dopplerScale;
    const baseHz = spec.pitchBase * pitch;
    const trackSample = (node: AudioScheduledSourceNode, sDur: number) => route.trackNode(node, sDur);

    // 0. Specialized High-Realism Impact, Collision & Rush Events (Sample-layered AAA weight)
    if (event === 'punch_flesh' || event === 'kick_flesh') {
      const isKick = event === 'kick_flesh';
      // Layer 1: Real CC0 punch/heavy impact recording
      this.mixer.assetBank.playCategorySample(ctx, input, 'COMBAT', undefined, {
        gain: Math.min(1.05, (isKick ? 0.98 : 0.86) * forceScale),
        pitchMin: isKick ? 0.78 : 0.88,
        pitchMax: isKick ? 1.02 : 1.14,
        groupKey: isKick ? 'hit_kick_smp' : 'hit_punch_smp',
        maxGroupPolyphony: 6,
        onNodeSpawned: trackSample,
      });
      // Layer 1B: Punchy explosion shockwave layer so melee rushes feel explosive
      this.mixer.assetBank.playCategorySample(ctx, input, 'EXPLOSIONS', undefined, {
        gain: Math.min(0.85, (isKick ? 0.68 : 0.56) * forceScale),
        pitchMin: isKick ? 0.82 : 0.9,
        pitchMax: isKick ? 1.06 : 1.14,
        filterCutoffHz: isKick ? 1500 : 1250,
        groupKey: 'hit_melee_exp',
        maxGroupPolyphony: 4,
        onNodeSpawned: trackSample,
      });
      // Layer 2: Chest-thump sub-kick layer (crisp & punchy, not muffled mud!)
      this.mixer.assetBank.playCategorySample(ctx, input, 'KICK', isKick ? 'hard_techno' : 'punchy_club', {
        gain: Math.min(0.95, (isKick ? 0.76 : 0.62) * forceScale),
        pitchMin: 0.76,
        pitchMax: 0.94,
        filterCutoffHz: 600,
        groupKey: 'hit_sub_kick',
        maxGroupPolyphony: 5,
        onNodeSpawned: trackSample,
      });
      // Layer 3: Visceral sub sweep + crisp crack transient
      this.spawnToneSweep(ctx, input, now, isKick ? 122 : 142, isKick ? 28 : 34, isKick ? 0.28 : 0.22, 'sine', Math.min(0.46, (isKick ? 0.4 : 0.32) * forceScale), route);
      this.spawnFilteredNoise(ctx, input, now, 0.08, 'highpass', 1800, 750, 0.16 * forceScale, route);
      this.spawnFilteredNoise(ctx, input, now, isKick ? 0.22 : 0.16, 'bandpass', isKick ? 680 : 920, 140, 0.26 * forceScale, route);
      return;
    }
    if (event === 'sword_slash_hit') {
      // Crisp explosive blade burst (bright real explosion + punchy kick + snappy sawtooth)
      this.mixer.assetBank.playCategorySample(ctx, input, 'EXPLOSIONS', undefined, {
        gain: Math.min(1.05, 0.88 * forceScale),
        pitchMin: 0.82,
        pitchMax: 1.06,
        groupKey: 'hit_sword_exp',
        maxGroupPolyphony: 6,
        onNodeSpawned: trackSample,
      });
      this.mixer.assetBank.playCategorySample(ctx, input, 'KICK', 'punchy_club', {
        gain: Math.min(0.95, 0.72 * forceScale),
        pitchMin: 0.76,
        pitchMax: 0.96,
        filterCutoffHz: 680,
        groupKey: 'hit_blade_kick',
        maxGroupPolyphony: 5,
        onNodeSpawned: trackSample,
      });
      this.spawnToneSweep(ctx, input, now, 146 * pitch, 25, 0.32, 'sine', Math.min(0.48, 0.4 * forceScale), route);
      this.spawnToneSweep(ctx, input, now, 174 * pitch, 34, 0.24, 'sawtooth', Math.min(0.32, 0.25 * forceScale), route);
      this.spawnFilteredNoise(ctx, input, now, 0.3, 'lowpass', 1480 * pitch, 115, 0.28 * forceScale, route);
      return;
    }
    if (event === 'midair_collision') {
      // Heavy 3D sky collision boom + real explosion sample + metallic shockwave ring
      this.mixer.triggerDucking(0.32, 0.55);
      this.mixer.assetBank.playCategorySample(ctx, input, 'EXPLOSIONS', undefined, {
        gain: Math.min(1.1, 0.98 * forceScale),
        pitchMin: 0.78,
        pitchMax: 1.02,
        groupKey: 'midair_exp_smp',
        maxGroupPolyphony: 5,
        onNodeSpawned: trackSample,
      });
      this.mixer.assetBank.playCategorySample(ctx, input, 'KICK', 'massive_boss', {
        gain: Math.min(1.0, 0.86 * forceScale),
        pitchMin: 0.78,
        pitchMax: 0.96,
        groupKey: 'midair_kick_smp',
        maxGroupPolyphony: 4,
        onNodeSpawned: trackSample,
      });
      this.spawnToneSweep(ctx, input, now, 168, 26, 0.52, 'sawtooth', Math.min(0.46, 0.38 * forceScale), route);
      this.spawnToneSweep(ctx, input, now, 92, 22, 0.6, 'sine', Math.min(0.48, 0.4 * forceScale), route);
      this.spawnFilteredNoise(ctx, input, now, 0.46, 'bandpass', 2100, 200, 0.32 * forceScale, route);
      this.spawnMetallicShimmer(ctx, input, now, 2420 * pitch, 0.46, 0.2 * forceScale, route);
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
        onNodeSpawned: trackSample,
      });
      this.spawnToneSweep(ctx, input, now, isWave ? 125 : 92, 24, isWave ? 0.44 : 0.32, 'sine', (isWave ? 0.3 : 0.24) * forceScale, route);
      this.spawnFilteredNoise(ctx, input, now, isWave ? 0.36 : 0.24, 'lowpass', 880, 90, 0.24 * forceScale, route);
      return;
    }
    if (event === 'highspeed_rush') {
      this.mixer.assetBank.playCategorySample(ctx, input, 'EXPLOSIONS', undefined, {
        gain: Math.min(1.05, 0.86 * forceScale),
        pitchMin: 0.84,
        pitchMax: 1.06,
        groupKey: 'highspeed_rush_exp',
        maxGroupPolyphony: 5,
        onNodeSpawned: trackSample,
      });
      this.mixer.assetBank.playCategorySample(ctx, input, 'KICK', 'massive_boss', {
        gain: Math.min(0.95, 0.76 * forceScale),
        pitchMin: 0.8,
        pitchMax: 1.0,
        groupKey: 'highspeed_rush_kick',
        maxGroupPolyphony: 4,
        onNodeSpawned: trackSample,
      });
      this.spawnToneSweep(ctx, input, now, 138 * pitch, 28, 0.28, 'sine', Math.min(0.46, 0.4 * forceScale), route);
      this.spawnFilteredNoise(ctx, input, now, 0.24, 'lowpass', 780, 110, 0.26 * forceScale, route);
      return;
    }
    if (event === 'boss_ultimate') {
      this.mixer.triggerDucking(0.42, 0.85);
      this.mixer.assetBank.playCategorySample(ctx, input, 'EXPLOSIONS', undefined, {
        gain: 0.82,
        pitchMin: 0.75,
        pitchMax: 0.95,
        groupKey: 'boss_ult_exp',
        maxGroupPolyphony: 2,
        onNodeSpawned: trackSample,
      });
      this.spawnToneSweep(ctx, input, now, 155, 22, 0.76, 'sawtooth', 0.32, route);
      this.spawnFilteredNoise(ctx, input, now, 0.58, 'bandpass', 1500, 160, 0.26, route);
      this.spawnMetallicShimmer(ctx, input, now, 1180 * pitch, 0.56, 0.16, route);
      return;
    }

    // 2. Charge / Release
    if (event === 'weapon_charge') {
      this.spawnToneSweep(ctx, input, now, baseHz * 0.8, baseHz * 2.2, 0.42, 'sine', 0.12, route);
      if (lod !== 'far') this.spawnMetallicShimmer(ctx, input, now, spec.metalRingHz, 0.4, 0.07, route);
      return;
    }
    if (event === 'weapon_release' || event === 'ultimate_attack') {
      const isUlt = event === 'ultimate_attack';
      if (isUlt) {
        this.mixer.triggerDucking(0.45, 0.85);
        this.playCinematicImpact('ultimate', opts?.worldPos, 1.15);
      }
      this.spawnFilteredNoise(ctx, input, now, isUlt ? 0.45 : 0.24, 'bandpass', spec.whooshCutHz * 1.5, spec.whooshCutHz * 0.35, 0.18, route);
      this.spawnToneSweep(ctx, input, now, baseHz * 2.1, baseHz * 0.42, isUlt ? 0.45 : 0.22, 'sawtooth', 0.16, route);
      if (spec.hasEnergy) {
        this.spawnMetallicShimmer(ctx, input, now, spec.metalRingHz * 1.35, isUlt ? 0.48 : 0.24, 0.1, route);
      }
      return;
    }

    // 3. Shield Block / Perfect Parry / Parry Clang / Weapon Clash / Metal Clash / Weapon Break
    // Crisp cinematic explosion booms with clear mid/high definition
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
      const isBreak = event === 'weapon_break';
      const boomPower = isParry || isBreak ? 1.18 : isClash ? 1.05 : 0.85;
      if (isParry) this.music.triggerStinger('parry');
      this.mixer.assetBank.playCategorySample(ctx, input, 'EXPLOSIONS', undefined, {
        gain: Math.min(1.1, (isParry ? 0.98 : isClash ? 0.92 : 0.78) * forceScale),
        pitchMin: isParry ? 0.82 : 0.76,
        pitchMax: isParry ? 1.06 : 0.98,
        groupKey: isParry ? 'parry_exp_smp' : 'clash_exp_smp',
        maxGroupPolyphony: 5,
        onNodeSpawned: trackSample,
      });
      this.mixer.assetBank.playCategorySample(ctx, input, 'KICK', isParry || isClash ? 'massive_boss' : 'cinematic_impact', {
        gain: Math.min(1.0, (isParry ? 0.84 : isClash ? 0.76 : 0.64) * forceScale),
        pitchMin: 0.76,
        pitchMax: 0.96,
        filterCutoffHz: 720,
        groupKey: 'clash_exp_kick',
        maxGroupPolyphony: 4,
        onNodeSpawned: trackSample,
      });
      // Sub-bass explosion boom + crisp mid-low shockwave blast + bandpass crack
      this.spawnToneSweep(ctx, input, now, (isParry ? 142 : 128) * pitch, 24, isParry ? 0.5 : 0.42, 'sine', Math.min(0.48, 0.4 * boomPower * forceScale), route);
      this.spawnToneSweep(ctx, input, now, (isParry ? 188 : 166) * pitch, 28, isParry ? 0.38 : 0.3, 'sawtooth', Math.min(0.36, 0.28 * boomPower * forceScale), route);
      this.spawnFilteredNoise(ctx, input, now, isParry ? 0.48 : 0.38, 'lowpass', isParry ? 1650 : 1380, 100, Math.min(0.36, 0.3 * boomPower * forceScale), route);
      this.spawnFilteredNoise(ctx, input, now, 0.18, 'bandpass', 960, 160, 0.22 * boomPower * forceScale, route);
      return;
    }

    // 4. Hit Events (weapon_hit, armor_hit, critical_hit) — Clear layered combat & explosion impacts
    if (event === 'weapon_hit' || event === 'armor_hit' || event === 'critical_hit') {
      const mat: TargetImpactMaterial = opts?.material || (event === 'armor_hit' ? 'armor' : 'flesh');
      const isCrit = event === 'critical_hit';
      const isHard = mat === 'armor' || mat === 'shield' || mat === 'stone';

      // Layer A: Real CC0 explosion for crits/armor, crisp combat impact for normal hits
      this.mixer.assetBank.playCategorySample(
        ctx,
        input,
        isCrit || isHard ? 'EXPLOSIONS' : 'COMBAT',
        undefined,
        {
          gain: Math.min(1.1, (isCrit ? 0.98 : isHard ? 0.9 : 0.82) * Math.min(1.3, spec.weight) * forceScale),
          pitchMin: isCrit ? 0.78 : 0.82,
          pitchMax: isCrit ? 1.02 : 1.08,
          groupKey: isCrit ? 'hit_crit_smp' : `hit_${mat}_smp`,
          maxGroupPolyphony: 6,
          onNodeSpawned: trackSample,
        },
      );
      // Layer B: Tight sub-kick chest impact for cinematic punch
      this.mixer.assetBank.playCategorySample(
        ctx,
        input,
        'KICK',
        isCrit || isHard ? 'massive_boss' : 'punchy_club',
        {
          gain: Math.min(1.0, (isCrit ? 0.8 : isHard ? 0.7 : 0.58) * forceScale),
          pitchMin: 0.74,
          pitchMax: 0.94,
          filterCutoffHz: isCrit ? 980 : 620,
          groupKey: 'hit_wp_sub',
          maxGroupPolyphony: 5,
          onNodeSpawned: trackSample,
        },
      );

      const subVol = Math.min(0.48, (isCrit ? 0.42 : isHard ? 0.35 : 0.3) * Math.min(1.3, spec.weight) * forceScale);
      this.spawnToneSweep(ctx, input, now, isCrit ? 168 : isHard ? 136 : 126, 25, isCrit ? 0.38 : 0.28, isCrit ? 'sawtooth' : 'sine', subVol, route);
      this.spawnToneSweep(ctx, input, now, isCrit ? 116 : 100, 22, isCrit ? 0.4 : 0.3, 'sine', Math.min(0.44, (isCrit ? 0.38 : 0.26) * forceScale), route);
      this.spawnFilteredNoise(
        ctx,
        input,
        now,
        isCrit ? 0.36 : isHard ? 0.3 : 0.22,
        'lowpass',
        isCrit ? 1560 : isHard ? 1280 : 1060,
        100,
        Math.min(0.34, (isCrit ? 0.3 : isHard ? 0.26 : 0.22) * forceScale),
        route,
      );
      return;
    }

    // 5. All Swing Events — Clean aerodynamic air whoosh (NO boom/explosion mud on swings!)
    const heavy = event === 'heavy_attack' || event === 'powerful_swing' || event === 'ground_slash';
    const spin = event === 'weapon_spin';
    const swingDur = spin ? 0.34 : heavy ? 0.26 : 0.15;

    if (family === 'bow') {
      this.spawnToneSweep(ctx, input, now, 460 * pitch, 175, 0.14, 'sine', 0.13, route);
      this.spawnFilteredNoise(ctx, input, now, 0.15, 'highpass', 2400, 1100, 0.12, route);
    } else if (family === 'rifle') {
      this.spawnToneSweep(ctx, input, now, 260 * pitch, 44, 0.16, 'sawtooth', 0.2, route);
      this.spawnFilteredNoise(ctx, input, now, 0.18, 'bandpass', 2600, 420, 0.19, route);
    } else {
      const startCut = spec.whooshCutHz * (heavy ? 0.78 : 1.18) * pitch;
      const endCut = startCut * (event === 'air_slash' ? 1.45 : 0.35);
      this.spawnFilteredNoise(ctx, input, now, swingDur, 'bandpass', startCut, endCut, heavy ? 0.18 : 0.14, route);
      this.spawnToneSweep(
        ctx,
        input,
        now,
        baseHz * (heavy ? 0.85 : 1.15),
        Math.max(42, baseHz * 0.32),
        swingDur * 0.9,
        heavy ? 'sawtooth' : 'sine',
        0.11 * Math.min(1.3, spec.weight),
        route,
      );
      if (lod === 'near' && (spec.hasEnergy || heavy || spin)) {
        this.spawnMetallicShimmer(ctx, input, now, spec.metalRingHz * pitch, swingDur * 0.8, 0.065, route);
      }
      if (event === 'ground_slash') {
        this.spawnToneSweep(ctx, input, now + 0.04, 108, 34, 0.24, 'sine', 0.18, route);
      }
    }
  }

  // =========================================================================
  // PART 4: ULTRA MOVEMENT & FLIGHT AUDIO (28+ Actions + Surface Footsteps)
  // =========================================================================
  public playFootstep(
    surface: SurfaceMaterial,
    speed: number,
    worldPos?: { x: number; y: number; z: number },
    footSide?: 'left' | 'right',
    sourceId = 'footstep_gait',
  ) {
    const key = footSide ? `footstep_${footSide}` : 'footstep';
    const minGap = speed > 18 ? 115 : 155;
    if (!this.mixer.canTrigger(key, minGap)) return;
    const route = this.mixer.allocateRoute('movement', 0.16, {
      worldPos,
      category: 'footstep',
      priority: 3,
      reverbSend: 0.12,
      sourceId,
      eventId: footSide ? `footstep_${footSide}_${surface}` : `footstep_${surface}`,
    });
    if (!route) return;
    const { ctx, now, input } = route;
    const vScale = Math.min(1.25, 0.45 + speed / 26);
    const sideSkew = footSide === 'left' ? 1.03 : footSide === 'right' ? 0.97 : 1.0;
    const jitter = (0.93 + Math.random() * 0.14) * sideSkew;

    const sampled = this.mixer.assetBank.playCategorySample(ctx, input, 'FOOTSTEPS', undefined, {
      gain: Math.min(0.65, 0.34 * vScale),
      pitchMin: 0.9 * sideSkew,
      pitchMax: 1.12 * sideSkew,
      groupKey: `foot_${surface}`,
      maxGroupPolyphony: 4,
      onNodeSpawned: (node, sDur) => route.trackNode(node, sDur),
    });
    if (sampled) return;

    if (surface === 'water') {
      this.spawnFilteredNoise(ctx, input, now, 0.14, 'bandpass', 1400 * jitter, 420, 0.1 * vScale, route);
      this.spawnToneSweep(ctx, input, now, 280 * jitter, 120, 0.09, 'sine', 0.05 * vScale, route);
    } else if (surface === 'stone' || surface === 'metal') {
      // Soft muffled boot thump + quiet grit brush (never rapid dry triangle tapping)
      this.spawnToneSweep(ctx, input, now, (surface === 'metal' ? 112 : 84) * jitter, 32, 0.075, 'sine', 0.065 * vScale, route);
      this.spawnFilteredNoise(ctx, input, now, 0.06, 'bandpass', 680, 260, 0.038 * vScale, route);
    } else if (surface === 'snow' || surface === 'sand') {
      this.spawnFilteredNoise(ctx, input, now, 0.1, 'bandpass', 1600 * jitter, 720, 0.065 * vScale, route);
    } else {
      this.spawnFilteredNoise(ctx, input, now, 0.08, 'bandpass', 780 * jitter, 310, 0.06 * vScale, route);
      this.spawnToneSweep(ctx, input, now, 86 * jitter, 36, 0.06, 'sine', 0.045 * vScale, route);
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
        action === 'high_speed_dash' ||
        action === 'free_flight' ||
        action === 'high_speed_flight' ||
        action === 'spiral_flight' ||
        action === 'aerial_chase' ||
        action === 'world_travel' ||
        action === 'meteor_descent' ||
        action === 'god_movement' ||
        action === 'triple_sky_flip' ||
        action === 'barrel_roll_slash' ||
        action === 'backflip_kick';
      this.recordOfflineEvent({
        domain: 'movement',
        action,
        variant: surface,
        intensity: isStrong ? 0.92 : 0.72,
        worldPos: opts?.worldPos,
      });
    }
    const isGroundSlam = action === 'meteor_landing' || action === 'heavy_landing';
    // Never drop ground-slam explosions on throttle; keep rapid movement booms cleanly spaced
    if (!isGroundSlam && !this.mixer.canTrigger(`mv_${action}`, action === 'landing' ? 95 : 140)) return;
    if (!isGroundSlam && (action === 'free_flight' || action === 'hovering' || action === 'world_travel')) {
      if (!this.mixer.spatial.canTriggerFlyby(1400)) return;
    }

    const isHigh =
      isGroundSlam ||
      action === 'teleport' ||
      action === 'high_speed_dash' ||
      action === 'free_flight' ||
      action === 'high_speed_flight' ||
      action === 'spiral_flight' ||
      action === 'meteor_descent' ||
      action === 'god_movement' ||
      action === 'triple_sky_flip';
    const route = this.mixer.allocateRoute(isGroundSlam ? 'cinematic' : 'movement', isGroundSlam ? 0.92 : isHigh ? 0.62 : 0.42, {
      category: isGroundSlam ? 'explosion' : 'movement',
      priority: isGroundSlam ? 10 : isHigh ? 8 : 7,
      bypassCulling: isGroundSlam || Boolean(opts?.bypassCulling),
      reverbSend: isGroundSlam ? 0.44 : 0.18,
      sourceId: opts?.sourceId || 'movement_controller',
      eventId: opts?.eventId || action,
      ...opts,
    });
    if (!route) return;
    const { ctx, now, input, dopplerScale } = route;
    const trackSample = (node: AudioScheduledSourceNode, sDur: number) => route.trackNode(node, sDur);

    // Shared punchy low-end explosion builder (ZERO harsh sèo sèo hiss — tight sub-drop + warm lowpass crunch!)
    const fireBoom = (
      power: number,
      startHz = 135,
      endHz = 28,
      dur = 0.34,
      withExpSample = true,
      sampleGroup = 'mv_boom_exp',
    ) => {
      const pwr = Math.max(0.35, Math.min(1.6, power));
      if (withExpSample) {
        this.mixer.assetBank.playCategorySample(ctx, input, 'EXPLOSIONS', undefined, {
          gain: Math.min(0.85, 0.56 * pwr),
          pitchMin: 0.78,
          pitchMax: 1.04,
          filterCutoffHz: Math.min(1450, 620 + pwr * 420),
          groupKey: sampleGroup,
          maxGroupPolyphony: 4,
          onNodeSpawned: trackSample,
        });
      }
      this.mixer.assetBank.playCategorySample(ctx, input, 'KICK', pwr >= 1.0 ? 'massive_boss' : 'epic_war', {
        gain: Math.min(0.92, 0.62 * pwr),
        pitchMin: 0.74,
        pitchMax: 0.94,
        filterCutoffHz: 540,
        groupKey: 'mv_boom_kick',
        maxGroupPolyphony: 4,
        onNodeSpawned: trackSample,
      });
      if (pwr >= 0.85) {
        this.mixer.assetBank.playCached(ctx, input, 'land_heavy_01', {
          gain: Math.min(0.88, 0.64 * pwr),
          pitchMin: pwr >= 1.35 ? 0.76 : 0.86,
          pitchMax: pwr >= 1.35 ? 0.94 : 1.04,
          groupKey: 'mv_boom_stomp',
          maxGroupPolyphony: 4,
          onNodeSpawned: trackSample,
        });
      }
      this.spawnToneSweep(ctx, input, now, startHz, endHz, dur, 'sine', Math.min(0.42, 0.28 * pwr), route);
      this.spawnToneSweep(ctx, input, now, Math.min(260, startHz * 1.45), Math.max(26, endHz * 1.15), dur * 0.76, 'triangle', Math.min(0.28, 0.16 * pwr), route);
      this.spawnFilteredNoise(ctx, input, now, Math.min(0.38, dur * 0.85), 'lowpass', Math.min(980, 440 + pwr * 280), 70, Math.min(0.3, 0.19 * pwr), route);
    };

    switch (action) {
      case 'normal_run':
      case 'sprint':
      case 'extreme_sprint': {
        this.playFootstep(surface, action === 'extreme_sprint' ? 28 : 14, opts?.worldPos);
        if (action === 'extreme_sprint') {
          fireBoom(0.68, 128, 34, 0.24, true, 'mv_sprint_boom');
        } else if (action === 'sprint') {
          fireBoom(0.42, 110, 36, 0.18, false, 'mv_sprint_kick');
        }
        break;
      }
      case 'super_jump':
      case 'double_jump':
      case 'triple_jump':
      case 'wall_jump': {
        const tier = action === 'triple_jump' ? 1.28 : action === 'double_jump' ? 1.05 : action === 'wall_jump' ? 0.96 : 0.9;
        fireBoom(tier, 145 * tier * 0.85, 32, 0.28 * tier, true, 'mv_jump_boom');
        if (tier >= 1.05) {
          this.spawnToneSweep(ctx, input, now + 0.02, 260 * dopplerScale, 68 * dopplerScale, 0.2, 'triangle', 0.14, route);
        }
        break;
      }
      case 'parkour_vault': {
        fireBoom(0.75, 132, 36, 0.22, true, 'mv_vault_boom');
        break;
      }
      case 'frontflip':
      case 'backflip':
      case 'backflip_kick': {
        const isKick = action === 'backflip_kick';
        fireBoom(isKick ? 1.15 : 0.9, isKick ? 158 : 138, 28, isKick ? 0.34 : 0.28, true, 'mv_flip_boom');
        if (isKick) {
          this.spawnMetallicShimmer(ctx, input, now + 0.06, 980 * dopplerScale, 0.2, 0.08, route);
        }
        break;
      }
      case 'barrel_roll_slash': {
        fireBoom(1.12, 150, 30, 0.32, true, 'mv_roll_boom');
        this.spawnToneSweep(ctx, input, now + 0.1, 180 * dopplerScale, 36, 0.26, 'sawtooth', 0.14, route);
        this.spawnMetallicShimmer(ctx, input, now + 0.04, 1480 * dopplerScale, 0.22, 0.09, route);
        break;
      }
      case 'triple_sky_flip': {
        fireBoom(1.32, 165, 26, 0.42, true, 'mv_triple_boom');
        this.spawnToneSweep(ctx, input, now + 0.14, 148, 28, 0.34, 'sine', 0.24, route);
        this.spawnToneSweep(ctx, input, now + 0.28, 175, 24, 0.4, 'sine', 0.28, route);
        break;
      }
      case 'aerial_spin':
      case 'spiral_flight': {
        fireBoom(action === 'spiral_flight' ? 1.08 : 0.92, 142, 32, 0.32, true, 'mv_spiral_boom');
        break;
      }
      case 'wall_run': {
        fireBoom(0.6, 118, 36, 0.2, false, 'mv_wall_boom');
        break;
      }
      case 'slide': {
        fireBoom(0.78, 122, 30, 0.26, true, 'mv_slide_boom');
        break;
      }
      case 'dash':
      case 'high_speed_dash': {
        const boost = action === 'high_speed_dash' ? 1.28 : 0.96;
        // Sonic-boom blast instead of harsh wind hiss!
        fireBoom(boost, 160 * (boost > 1 ? 1.05 : 0.95), 26, 0.34, true, 'mv_dash_boom');
        this.spawnToneSweep(ctx, input, now, 280 * dopplerScale, 44, 0.24, 'sawtooth', 0.14 * boost, route);
        break;
      }
      case 'teleport':
      case 'shadow_step': {
        const isShadow = action === 'shadow_step';
        fireBoom(isShadow ? 0.95 : 1.18, isShadow ? 132 : 168, 24, 0.36, true, 'mv_tp_boom');
        this.spawnToneSweep(ctx, input, now, (isShadow ? 260 : 520) * dopplerScale, 64, 0.26, 'sine', 0.18, route);
        break;
      }
      case 'grappling_hook': {
        fireBoom(0.78, 148, 38, 0.24, false, 'mv_grapple_boom');
        this.spawnToneSweep(ctx, input, now, 420 * dopplerScale, 120 * dopplerScale, 0.18, 'triangle', 0.12, route);
        this.spawnMetallicShimmer(ctx, input, now + 0.05, 1680, 0.16, 0.08, route);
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
        // Punchy sonic takeoff/boost pulse instead of continuous sèo sèo hiss
        fireBoom(hi ? 1.14 : isHover ? 0.45 : 0.85, hi ? 148 : 112, 28, hi ? 0.36 : 0.26, !isHover, 'mv_flight_boom');
        if (action === 'pursuit_lock' || action === 'aerial_chase') {
          this.spawnToneSweep(ctx, input, now, 310 * dopplerScale, 82 * dopplerScale, 0.2, 'triangle', 0.12, route);
        }
        break;
      }
      case 'god_movement': {
        this.mixer.triggerDucking(0.48, 0.55);
        fireBoom(1.42, 165, 22, 0.52, true, 'mv_god_boom');
        this.spawnToneSweep(ctx, input, now, 220 * dopplerScale, 55 * dopplerScale, 0.4, 'sawtooth', 0.18, route);
        this.spawnMetallicShimmer(ctx, input, now + 0.04, 1320, 0.38, 0.11, route);
        break;
      }
      case 'water_running': {
        this.playFootstep('water', 20, opts?.worldPos);
        fireBoom(0.48, 98, 34, 0.18, false, 'mv_water_boom');
        break;
      }
      case 'meteor_descent': {
        fireBoom(1.18, 172, 32, 0.4, true, 'mv_dive_boom');
        this.spawnToneSweep(ctx, input, now, 360 * dopplerScale, 48, 0.38, 'sawtooth', 0.2, route);
        break;
      }
      case 'meteor_landing':
      case 'heavy_landing':
      case 'landing': {
        const isMeteor = action === 'meteor_landing';
        const isHeavy = action === 'heavy_landing' || isMeteor;
        if (isMeteor) {
          this.mixer.triggerDucking(0.42, 0.65);
          this.playCinematicImpact('meteor', opts?.worldPos, 1.35, true);
        } else if (isHeavy) {
          this.playCinematicImpact('ground_break', opts?.worldPos, 1.12, true);
        }
        fireBoom(
          isMeteor ? 1.55 : isHeavy ? 1.24 : 0.62,
          isMeteor ? 175 : isHeavy ? 142 : 102,
          isMeteor ? 20 : isHeavy ? 24 : 32,
          isMeteor ? 0.62 : isHeavy ? 0.46 : 0.2,
          isHeavy,
          'mv_land_exp',
        );
        if (isHeavy) {
          // Ground-shatter secondary rumble layer
          this.spawnToneSweep(ctx, input, now + 0.03, isMeteor ? 98 : 82, 20, isMeteor ? 0.68 : 0.48, 'sine', isMeteor ? 0.36 : 0.26, route);
          this.spawnFilteredNoise(ctx, input, now + 0.02, isMeteor ? 0.56 : 0.38, 'lowpass', isMeteor ? 980 : 760, 70, isMeteor ? 0.28 : 0.2, route);
        }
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
        sourceId: `${isBoss ? 'boss' : 'monster'}_${creatureKind}`,
        eventId: 'sky_drop',
      });
      if (!route) return;
      const { ctx, now, input } = route;
      this.spawnToneSweep(ctx, input, now, isBoss ? 860 : 1240, isBoss ? 140 : 220, 0.36, 'triangle', isBoss ? 0.14 : 0.09, route);
      this.spawnFilteredNoise(ctx, input, now, 0.38, 'bandpass', 1800, 320, isBoss ? 0.14 : 0.09, route);
      return;
    }

    const dur = stage === 'roar' || stage === 'enrage' || stage === 'phase_transition' || stage === 'ultimate' ? 0.85 : 0.38;
    const route = this.mixer.allocateRoute(stage === 'ultimate' ? 'cinematic' : isBoss ? 'boss' : 'combat', dur, {
      worldPos,
      category: stage === 'ultimate' ? 'explosion' : isBoss ? 'boss' : 'monster',
      priority: isBoss ? 9 : 6,
      maxDistance: isBoss ? 260 : 120,
      reverbSend: isBoss ? 0.38 : 0.28,
      throttleKey: `boss_${creatureKind}_${stage}`,
      throttleMs: isBoss ? 140 : 190,
      sourceId: `${isBoss ? 'boss' : 'monster'}_${creatureKind}`,
      eventId: stage,
    });
    if (!route) return;
    const { ctx, now, input } = route;
    const trackSample = (node: AudioScheduledSourceNode, sDur: number) => route.trackNode(node, sDur);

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
        onNodeSpawned: trackSample,
      });
      this.spawnToneSweep(ctx, input, now, pitchBase * 1.25, pitchBase * 0.58, 0.72, 'sawtooth', 0.22 * scaleWeight, route);
      this.spawnToneSweep(ctx, input, now, pitchBase * 0.65, 34, 0.75, 'sine', 0.2 * scaleWeight, route);
      this.spawnFilteredNoise(ctx, input, now, 0.68, 'bandpass', 520, 140, 0.16 * scaleWeight, route);
    } else if (stage === 'charge' || stage === 'special' || stage === 'ultimate') {
      this.mixer.assetBank.playCategorySample(ctx, input, 'EXPLOSIONS', undefined, {
        gain: isBoss ? 0.74 : 0.56,
        pitchMin: 0.76,
        pitchMax: 0.98,
        filterCutoffHz: isBoss ? 1420 : 1120,
        groupKey: 'boss_charge_exp',
        maxGroupPolyphony: 3,
        onNodeSpawned: trackSample,
      });
      this.mixer.assetBank.playCategorySample(ctx, input, 'KICK', isBoss ? 'massive_boss' : 'industrial', {
        gain: isBoss ? 0.8 : 0.62,
        pitchMin: 0.74,
        pitchMax: 0.96,
        filterCutoffHz: 560,
        groupKey: 'boss_charge_kick',
        maxGroupPolyphony: 3,
        onNodeSpawned: trackSample,
      });
      if (isBoss) {
        this.mixer.assetBank.playCategorySample(ctx, input, 'BOSSES', 'boss_stomp', {
          gain: 0.76,
          pitchMin: 0.82,
          pitchMax: 1.02,
          groupKey: 'boss_charge_stomp',
          maxGroupPolyphony: 3,
          onNodeSpawned: trackSample,
        });
      }
      this.spawnToneSweep(ctx, input, now, isBoss ? 116 : 98, 24, 0.42, 'sine', Math.min(0.4, 0.28 * scaleWeight), route);
      this.spawnToneSweep(ctx, input, now, pitchBase * 1.1, pitchBase * 3.1, 0.45, 'sawtooth', 0.16 * scaleWeight, route);
      this.spawnFilteredNoise(ctx, input, now, 0.36, 'lowpass', 720, 75, Math.min(0.28, 0.18 * scaleWeight), route);
      this.spawnFilteredNoise(ctx, input, now, 0.4, 'bandpass', 700, 2100, 0.13, route);
      if (stage === 'ultimate') {
        this.playCinematicImpact('boss_roar', worldPos, 1.3);
      }
    } else if (stage === 'movement') {
      if (isBoss) {
        this.mixer.assetBank.playCategorySample(ctx, input, 'BOSSES', 'boss_stomp', {
          gain: 0.72,
          pitchMin: 0.86,
          pitchMax: 1.04,
          groupKey: 'boss_stomp_smp',
          maxGroupPolyphony: 3,
          onNodeSpawned: trackSample,
        });
        this.mixer.assetBank.playCategorySample(ctx, input, 'KICK', 'massive_boss', {
          gain: 0.58,
          pitchMin: 0.76,
          pitchMax: 0.94,
          filterCutoffHz: 540,
          groupKey: 'boss_stomp_kick',
          maxGroupPolyphony: 3,
          onNodeSpawned: trackSample,
        });
      }
      this.spawnToneSweep(ctx, input, now, isBoss ? 96 : 78, 26, isBoss ? 0.34 : 0.22, 'sine', Math.min(0.4, 0.22 * scaleWeight), route);
      this.spawnFilteredNoise(ctx, input, now, isBoss ? 0.28 : 0.16, 'lowpass', isBoss ? 480 : 360, 75, Math.min(0.28, 0.14 * scaleWeight), route);
    } else if (stage === 'defeat') {
      if (isBoss) {
        this.mixer.triggerDucking(0.45, 0.9);
        this.mixer.assetBank.playCategorySample(ctx, input, 'EXPLOSIONS', undefined, {
          gain: 0.6,
          pitchMin: 0.72,
          pitchMax: 0.92,
          filterCutoffHz: 1580,
          groupKey: 'boss_defeat_exp',
          maxGroupPolyphony: 2,
          onNodeSpawned: trackSample,
        });
        this.mixer.assetBank.playCategorySample(ctx, input, 'KICK', 'massive_boss', {
          gain: 0.56,
          pitchMin: 0.72,
          pitchMax: 0.9,
          filterCutoffHz: 520,
          groupKey: 'boss_defeat_kick',
          maxGroupPolyphony: 2,
          onNodeSpawned: trackSample,
        });
      }
      this.spawnToneSweep(ctx, input, now, pitchBase * 1.35, 26, 0.78, 'triangle', 0.18, route);
      this.spawnToneSweep(ctx, input, now, 118, 24, 0.76, 'sine', 0.24, route);
      this.spawnFilteredNoise(ctx, input, now, 0.7, 'lowpass', 980, 85, 0.16, route);
    } else {
      // Species-distinct attack / damage signatures
      if (creatureKind === 'wolf') {
        // Resonant wolf howl + bite snap
        this.spawnToneSweep(ctx, input, now, 210, 460, 0.14, 'triangle', 0.12, route);
        this.spawnToneSweep(ctx, input, now + 0.14, 460, 240, 0.24, 'triangle', 0.11, route);
        this.spawnFilteredNoise(ctx, input, now, 0.08, 'highpass', 1800, 750, 0.1, route);
      } else if (creatureKind === 'golem' || creatureKind === 'stone_golem') {
        // Heavy granite rock crush + deep thud
        this.spawnToneSweep(ctx, input, now, 84, 32, 0.3, 'sine', 0.2, route);
        this.spawnFilteredNoise(ctx, input, now, 0.26, 'lowpass', 620, 95, 0.17, route);
      } else if (creatureKind === 'wraith' || creatureKind === 'shadow_beast') {
        // Eerie dual-detuned spectral screech
        this.spawnToneSweep(ctx, input, now, 560, 940, 0.16, 'sine', 0.11, route);
        this.spawnToneSweep(ctx, input, now + 0.04, 595, 380, 0.28, 'sine', 0.1, route);
        this.spawnFilteredNoise(ctx, input, now, 0.26, 'bandpass', 2400, 900, 0.1, route);
      } else if (creatureKind === 'dragon' || creatureKind === 'fire_monster') {
        // Wing rush + blazing dragon snarl
        this.spawnToneSweep(ctx, input, now, 130, 52, 0.34, 'sawtooth', 0.18, route);
        this.spawnFilteredNoise(ctx, input, now, 0.32, 'bandpass', 1100, 280, 0.16, route);
      } else if (creatureKind === 'ice_monster') {
        // Crystalline ice shatter slash
        this.spawnMetallicShimmer(ctx, input, now, 2100, 0.24, 0.11, route);
        this.spawnFilteredNoise(ctx, input, now, 0.2, 'highpass', 2800, 1200, 0.13, route);
      } else if (creatureKind === 'goblin' || creatureKind === 'skeleton') {
        // Crisp clatter / rapid metallic swipe
        this.spawnMetallicShimmer(ctx, input, now, 1680, 0.14, 0.09, route);
        this.spawnToneSweep(ctx, input, now, 260, 95, 0.14, 'triangle', 0.12, route);
      } else {
        // Boss / Monster attack & impact ALWAYS layers real explosion + massive kick
        this.mixer.assetBank.playCategorySample(ctx, input, 'EXPLOSIONS', undefined, {
          gain: isBoss ? 0.56 : 0.38,
          pitchMin: 0.76,
          pitchMax: 0.98,
          filterCutoffHz: isBoss ? 1650 : 1280,
          groupKey: isBoss ? 'boss_hit_exp' : 'mob_hit_exp',
          maxGroupPolyphony: 2,
          onNodeSpawned: trackSample,
        });
        this.mixer.assetBank.playCategorySample(ctx, input, 'KICK', isBoss ? 'massive_boss' : 'hard_techno', {
          gain: isBoss ? 0.52 : 0.34,
          pitchMin: 0.74,
          pitchMax: 0.92,
          filterCutoffHz: 520,
          groupKey: 'boss_hit_kick',
          maxGroupPolyphony: 2,
          onNodeSpawned: trackSample,
        });
        this.spawnToneSweep(ctx, input, now, isBoss ? 126 : Math.max(92, pitchBase * 1.3), 26, isBoss ? 0.34 : 0.24, 'triangle', Math.min(0.16, 0.12 * scaleWeight), route);
        this.spawnToneSweep(ctx, input, now, isBoss ? 92 : 80, 22, isBoss ? 0.38 : 0.26, 'sine', Math.min(0.24, 0.18 * scaleWeight), route);
        this.spawnFilteredNoise(ctx, input, now, isBoss ? 0.3 : 0.2, 'lowpass', isBoss ? 1240 : 920, 95, Math.min(0.18, 0.13 * scaleWeight), route);
      }
    }
  }

  public playLegionClash(worldPos: { x: number; y: number; z: number }) {
    if (this.offlineClockFn) {
      this.recordOfflineEvent({
        domain: 'legion',
        action: 'clash',
        intensity: 0.55,
        worldPos,
      });
    }
    const route = this.mixer.allocateRoute('combat', 0.44, {
      worldPos,
      category: 'explosion',
      priority: 6,
      maxDistance: 120,
      reverbSend: 0.24,
      throttleKey: 'legion_clash',
      throttleMs: 260,
      sourceId: 'legion_battlefield',
      eventId: 'legion_clash',
    });
    if (!route) return;
    const { ctx, now, input } = route;
    this.mixer.assetBank.playCategorySample(ctx, input, 'EXPLOSIONS', undefined, {
      gain: 0.68,
      pitchMin: 0.74,
      pitchMax: 0.96,
      filterCutoffHz: 1280,
      groupKey: 'legion_exp_smp',
      maxGroupPolyphony: 3,
      onNodeSpawned: (node, sDur) => route.trackNode(node, sDur),
    });
    this.mixer.assetBank.playCategorySample(ctx, input, 'KICK', 'epic_war', {
      gain: 0.56,
      pitchMin: 0.76,
      pitchMax: 0.96,
      filterCutoffHz: 620,
      groupKey: 'legion_kick_smp',
      maxGroupPolyphony: 2,
      onNodeSpawned: (node, sDur) => route.trackNode(node, sDur),
    });
    this.spawnToneSweep(ctx, input, now, 108, 26, 0.3, 'sine', 0.22, route);
    this.spawnFilteredNoise(ctx, input, now, 0.28, 'lowpass', 920, 95, 0.16, route);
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
      sourceId: 'ui_system',
      eventId: `ui_${kind}`,
    });
    if (!route) return;
    const { ctx, now, input } = route;

    switch (kind) {
      case 'level_up': {
        [523.25, 659.25, 783.99, 1046.5].forEach((hz, idx) => {
          this.spawnToneSweep(ctx, input, now + idx * 0.075, hz, hz * 1.01, 0.34, 'triangle', 0.11, route);
        });
        this.spawnMetallicShimmer(ctx, input, now + 0.18, 1567.98, 0.45, 0.08, route);
        break;
      }
      case 'berserk': {
        this.mixer.triggerDucking(0.45, 0.75);
        this.spawnToneSweep(ctx, input, now, 95, 36, 0.55, 'sawtooth', 0.2, route);
        this.spawnToneSweep(ctx, input, now, 220, 440, 0.42, 'triangle', 0.12, route);
        this.spawnFilteredNoise(ctx, input, now, 0.5, 'bandpass', 580, 1800, 0.15, route);
        break;
      }
      case 'immortal': {
        this.spawnToneSweep(ctx, input, now, 392, 784, 0.32, 'sine', 0.12, route);
        this.spawnMetallicShimmer(ctx, input, now + 0.04, 1568, 0.42, 0.09, route);
        break;
      }
      case 'potion_hp': {
        this.spawnToneSweep(ctx, input, now, 440, 880, 0.24, 'sine', 0.1, route);
        this.spawnToneSweep(ctx, input, now + 0.08, 659, 987, 0.22, 'triangle', 0.08, route);
        break;
      }
      case 'potion_mp': {
        this.spawnToneSweep(ctx, input, now, 620, 1240, 0.24, 'sine', 0.1, route);
        this.spawnMetallicShimmer(ctx, input, now + 0.06, 1760, 0.26, 0.07, route);
        break;
      }
      case 'upgrade':
      case 'quest_claim': {
        this.spawnMetallicShimmer(ctx, input, now, 1318, 0.24, 0.1, route);
        this.spawnMetallicShimmer(ctx, input, now + 0.09, 1760, 0.3, 0.11, route);
        break;
      }
      case 'equip': {
        this.spawnMetallicShimmer(ctx, input, now, 1420, 0.16, 0.085, route);
        this.spawnToneSweep(ctx, input, now, 220, 95, 0.1, 'triangle', 0.08, route);
        break;
      }
      case 'camera': {
        this.spawnFilteredNoise(ctx, input, now, 0.09, 'bandpass', 1800, 900, 0.07, route);
        this.spawnToneSweep(ctx, input, now, 740, 520, 0.08, 'sine', 0.06, route);
        break;
      }
      case 'weather': {
        this.spawnFilteredNoise(ctx, input, now, 0.24, 'bandpass', 520, 1600, 0.09, route);
        break;
      }
      case 'tab': {
        this.spawnToneSweep(ctx, input, now, 540, 720, 0.07, 'sine', 0.07, route);
        break;
      }
      case 'click':
      default: {
        this.spawnToneSweep(ctx, input, now, 680, 860, 0.055, 'sine', 0.06, route);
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
    skipBankSamples = false,
  ) {
    const isVictory = kind === 'victory';
    const isBoomKind =
      kind === 'explosion' ||
      kind === 'ground_break' ||
      kind === 'meteor' ||
      kind === 'ultimate' ||
      kind === 'finisher';
    if (this.offlineClockFn && isBoomKind && !skipBankSamples) {
      this.recordOfflineEvent({
        domain: 'skill',
        action: kind === 'ground_break' ? 'impact' : 'explosion',
        element: 'earth',
        isUltimate: kind === 'ultimate' || kind === 'meteor',
        intensity: Math.min(1, 0.78 * powerScale),
        worldPos,
      });
    }

    const lp = this.mixer.listenerPos;
    const dist = worldPos
      ? Math.hypot(worldPos.x - lp.x, worldPos.y - lp.y, worldPos.z - lp.z)
      : 0;
    const isNear = !worldPos || dist <= 58;
    const bucket = worldPos && !isNear
      ? `${Math.round(worldPos.x / 24)}_${Math.round(worldPos.z / 24)}`
      : 'near';
    if (!this.mixer.canTrigger(`cin_${kind}_${bucket}`, isNear ? 95 : 160)) return;
    const route = this.mixer.allocateRoute('cinematic', isVictory ? 1.1 : 0.78, {
      worldPos,
      category: 'explosion',
      priority: isVictory ? 10 : isNear ? 9 : 7,
      bypassCulling: isVictory,
      maxDistance: 185,
      reverbSend: 0.3,
      sourceId: `cinematic_${kind}`,
      eventId: kind,
    });
    if (!route) return;
    const { ctx, now, input } = route;
    const trackSample = (node: AudioScheduledSourceNode, sDur: number) => route.trackNode(node, sDur);
    const amp = Math.min(1.22, powerScale);

    if (isVictory) {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        this.spawnToneSweep(ctx, input, now + idx * 0.09, freq, freq * 1.005, 0.36, 'triangle', 0.12, route);
      });
      return;
    }

    if (!skipBankSamples && isBoomKind) {
      this.mixer.assetBank.playCategorySample(ctx, input, 'EXPLOSIONS', undefined, {
        gain: Math.min(0.95, 0.8 * amp),
        pitchMin: kind === 'meteor' ? 0.72 : 0.78,
        pitchMax: kind === 'meteor' ? 0.92 : 1.0,
        filterCutoffHz: Math.min(2000, 1280 + amp * 420),
        groupKey: `cin_exp_${kind}`,
        maxGroupPolyphony: 4,
        onNodeSpawned: trackSample,
      });
      this.mixer.assetBank.playCategorySample(
        ctx,
        input,
        'KICK',
        'massive_boss',
        {
          gain: Math.min(0.86, 0.72 * amp),
          pitchMin: 0.72,
          pitchMax: 0.92,
          filterCutoffHz: 620,
          groupKey: `cin_kick_${kind}`,
          maxGroupPolyphony: 4,
          onNodeSpawned: trackSample,
        },
      );
      if (kind === 'ground_break' || kind === 'meteor') {
        this.mixer.assetBank.playCached(ctx, input, 'land_heavy_01', {
          gain: Math.min(0.56, 0.48 * amp),
          pitchMin: kind === 'meteor' ? 0.76 : 0.84,
          pitchMax: kind === 'meteor' ? 0.94 : 1.02,
          groupKey: 'cin_land_heavy',
          maxGroupPolyphony: 2,
          onNodeSpawned: trackSample,
        });
      }
    }

    // Layer 1: Crisp Transient Snap (exactly like reference repo!)
    this.spawnFilteredNoise(ctx, input, now, 0.06, 'highpass', 2800, 1200, 0.15 * amp, route);
    // Layer 2: Controlled Sub-Bass Punch (40-85 Hz)
    this.spawnToneSweep(ctx, input, now, 92, 34, 0.42, 'sine', 0.24 * amp, route);
    // Layer 3: Mid Body Slam
    this.spawnToneSweep(ctx, input, now, kind === 'lightning' ? 420 : 175, 48, 0.32, 'sawtooth', 0.16 * amp, route);
    // Layer 4 & 5: Energy Texture + High Crisp Detail
    this.spawnFilteredNoise(ctx, input, now, 0.44, 'lowpass', kind === 'lightning' ? 3200 : 1350, 95, 0.18 * amp, route);
    if (kind === 'ultimate' || kind === 'finisher' || kind === 'crit') {
      this.spawnMetallicShimmer(ctx, input, now, 1480, 0.38, 0.08 * amp, route);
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
    if (kind === 'explosion') return this.playCinematicImpact('explosion', worldPos, 1.25);
    if (kind === 'teleport') return this.playMovementAction('teleport', this.surfaceMat, { worldPos });
    if (kind === 'fly') return this.playMovementAction('free_flight', this.surfaceMat, { worldPos });
    if (kind === 'slide') return this.playMovementAction('slide', this.surfaceMat, { worldPos });
    if (kind === 'dive') return this.playMovementAction('meteor_landing', this.surfaceMat, { worldPos, bypassCulling: true });
    if (kind === 'pillar') return this.playCinematicImpact('ground_break', worldPos, 1.22);
    if (kind === 'charge') return this.playWeaponEvent('weapon_charge', 'legendary', { worldPos });
    if (kind === 'timeFreeze') return this.skills.playSkillStage('impact', { element: 'cosmic', effect: 'timeFreeze' }, worldPos || 0);
    if (kind === 'flame') return this.skills.playSkillStage('impact', { element: 'fire', pattern: 'fire_tornado' }, worldPos || 0);
    if (kind === 'frost') return this.skills.playSkillStage('impact', { element: 'ice', pattern: 'ice_storm' }, worldPos || 0);
    if (kind === 'storm') return this.skills.playSkillStage('impact', { element: 'lightning', pattern: 'lightning_spear' }, worldPos || 0);
    if (kind === 'aegis') return this.skills.playSkillStage('impact', { element: 'holy', pattern: 'energy_dome' }, worldPos || 0);
  }

  public previewSpatialDirection(dir: 'left' | 'right' | 'front' | 'back' | 'above' | 'below' | 'far' | 'occluded') {
    const lp = this.mixer.listenerPos;
    const fwd = this.mixer.listenerFwd;
    const up = this.mixer.listenerUp;
    // Right = Forward x Up
    const rx = fwd.y * up.z - fwd.z * up.y;
    const ry = fwd.z * up.x - fwd.x * up.z;
    const rz = fwd.x * up.y - fwd.y * up.x;
    const rLen = Math.hypot(rx, ry, rz) || 1;
    const right = { x: rx / rLen, y: ry / rLen, z: rz / rLen };

    let tx = lp.x;
    let ty = lp.y;
    let tz = lp.z;
    let isBoss = true;
    let forcedOcc = 0;

    if (dir === 'left') {
      tx -= right.x * 16; ty -= right.y * 16; tz -= right.z * 16;
    } else if (dir === 'right') {
      tx += right.x * 16; ty += right.y * 16; tz += right.z * 16;
    } else if (dir === 'front') {
      tx += fwd.x * 14; ty += fwd.y * 14; tz += fwd.z * 14;
    } else if (dir === 'back') {
      tx -= fwd.x * 14; ty -= fwd.y * 14; tz -= fwd.z * 14;
    } else if (dir === 'above') {
      tx += up.x * 16; ty += up.y * 16; tz += up.z * 16;
      isBoss = false;
    } else if (dir === 'below') {
      tx -= up.x * 16; ty -= up.y * 16; tz -= up.z * 16;
      isBoss = false;
    } else if (dir === 'far') {
      tx += right.x * 45 + fwd.x * 48; ty += 4; tz += right.z * 45 + fwd.z * 48;
      isBoss = false;
    } else if (dir === 'occluded') {
      tx += fwd.x * 20; ty += fwd.y * 20; tz += fwd.z * 20;
      forcedOcc = 0.72;
    }

    const route = this.mixer.allocateRoute(isBoss ? 'boss' : 'weapons', 0.68, {
      worldPos: { x: tx, y: ty, z: tz },
      category: isBoss ? 'boss' : 'weapon',
      priority: 10,
      bypassCulling: true,
      reverbSend: dir === 'far' ? 0.35 : 0.22,
      sourceId: `spatial_test_${dir}`,
      eventId: `preview_${dir}`,
    });
    if (!route) return;
    const { ctx, now, input } = route;
    if (forcedOcc > 0 && typeof ctx.createBiquadFilter === 'function') {
      const muffle = ctx.createBiquadFilter();
      muffle.type = 'lowpass';
      muffle.frequency.setValueAtTime(980, now);
      muffle.connect(input);
      this.spawnToneSweep(ctx, muffle, now, 110, 42, 0.55, 'sawtooth', 0.22, route);
      this.spawnFilteredNoise(ctx, muffle, now, 0.45, 'bandpass', 620, 180, 0.18, route);
      return;
    }
    this.spawnToneSweep(ctx, input, now, isBoss ? 120 : dir === 'below' ? 220 : 520, isBoss ? 44 : dir === 'below' ? 92 : 240, 0.45, isBoss ? 'sawtooth' : 'triangle', 0.28, route);
    this.spawnMetallicShimmer(ctx, input, now, dir === 'above' ? 1680 : dir === 'below' ? 680 : 1240, 0.38, 0.14, route);
    this.spawnFilteredNoise(ctx, input, now, 0.32, 'bandpass', dir === 'far' ? 780 : 1600, 320, 0.18, route);
  }

  public runSpatialAudioDiagnostics(): SpatialDiagnosticResult[] {
    const lp = this.mixer.listenerPos;
    const fwd = this.mixer.listenerFwd;
    const up = this.mixer.listenerUp;
    const rx = fwd.y * up.z - fwd.z * up.y;
    const ry = fwd.z * up.x - fwd.x * up.z;
    const rz = fwd.x * up.y - fwd.y * up.x;
    const rLen = Math.hypot(rx, ry, rz) || 1;
    const right = { x: rx / rLen, y: ry / rLen, z: rz / rLen };

    const pt = (r: number, f: number, u: number) => ({
      x: lp.x + right.x * r + fwd.x * f + up.x * u,
      y: lp.y + right.y * r + fwd.y * f + up.y * u,
      z: lp.z + right.z * r + fwd.z * f + up.z * u,
    });

    return [
      this.mixer.spatial.evaluateDiagnosticPoint('Boss gầm bên trái', 'LEFT', lp, fwd, up, pt(-18, 0, 0), 'boss', 'left', 0),
      this.mixer.spatial.evaluateDiagnosticPoint('Vũ khí bên phải', 'RIGHT', lp, fwd, up, pt(18, 0, 0), 'weapon', 'right', 0),
      this.mixer.spatial.evaluateDiagnosticPoint('Bước chân phía sau', 'BACK', lp, fwd, up, pt(0, -10, 0), 'footstep', 'center', 0),
      this.mixer.spatial.evaluateDiagnosticPoint('Đối thủ phía trước', 'FRONT', lp, fwd, up, pt(0, 12, 0), 'combat', 'center', 0),
      this.mixer.spatial.evaluateDiagnosticPoint('Nhân vật bay trên đầu', 'ABOVE', lp, fwd, up, pt(0, 2, 18), 'movement', 'center', 0),
      this.mixer.spatial.evaluateDiagnosticPoint('Chấn động dưới chân', 'BELOW', lp, fwd, up, pt(0, 2, -16), 'explosion', 'center', 0),
      this.mixer.spatial.evaluateDiagnosticPoint('Kiếm va chạm ở xa', 'FAR', lp, fwd, up, pt(0, 58, 0), 'weapon', 'center', 0),
      this.mixer.spatial.evaluateDiagnosticPoint('Boss sau tường cản', 'OCCLUDED', lp, fwd, up, pt(0, 22, 0), 'boss', 'center', 0.68),
    ];
  }

  public getTelemetry(): AudioDirectorTelemetry {
    const spStats = this.mixer.spatial.getStats();
    const health = this.mixer.getAudioHealth();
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
      pooledPannersInUse: spStats.pooledPannersInUse,
      pooledPannersTotal: spStats.pooledPannersTotal,
      hrtfVoicesActive: spStats.hrtfVoicesActive,
      positionalAnchorsActive: spStats.positionalAnchorsActive,
      crowdAggregatedCount: spStats.crowdAggregatedCount,
      diagnosticErrorCount: health.diagnosticErrorCount,
    };
  }

  public getAudioHealth() {
    return this.mixer.getAudioHealth();
  }

  // =========================================================================
  // LOW-LEVEL SYNTHESIS HELPERS (Routed cleanly into AllocatedRoute + NaN-safe)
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
    route?: { trackNode: (node: AudioScheduledSourceNode, stopAfterSec?: number) => void },
  ) {
    if (ctx.state === 'closed') return;
    if (!Number.isFinite(now) || !Number.isFinite(fStart) || !Number.isFinite(fEnd) || !Number.isFinite(dur) || !Number.isFinite(peakGain)) return;
    const safeDur = Math.max(0.04, Math.min(4.0, dur));
    const safeStart = Math.max(24, Math.min(18000, fStart));
    const safeEnd = Math.max(24, Math.min(18000, fEnd));
    const safePeak = Math.max(0.001, Math.min(0.6, peakGain));
    try {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(safeStart, now);
      osc.frequency.exponentialRampToValueAtTime(safeEnd, now + safeDur);
      g.gain.setValueAtTime(0.0008, now);
      g.gain.linearRampToValueAtTime(safePeak, now + Math.min(0.025, safeDur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0005, now + safeDur);
      osc.connect(g).connect(dest);
      route?.trackNode(osc, safeDur + 0.04);
      osc.start(now);
      osc.stop(now + safeDur + 0.03);
    } catch (err) {
      this.mixer.logDiagnostic(
        {
          sourceId: 'AudioDirector',
          eventId: 'spawnToneSweep',
          bufferStatus: 'procedural',
          contextState: ctx.state,
          playbackState: 'error',
          reason: err instanceof Error ? err.message : String(err),
        },
        'synth_tone_err',
        2000,
      );
    }
  }

  private spawnMetallicShimmer(
    ctx: AudioContext,
    dest: AudioNode,
    now: number,
    hz: number,
    dur: number,
    peakGain: number,
    route?: { trackNode: (node: AudioScheduledSourceNode, stopAfterSec?: number) => void },
  ) {
    if (ctx.state === 'closed') return;
    if (!Number.isFinite(now) || !Number.isFinite(hz) || !Number.isFinite(dur) || !Number.isFinite(peakGain)) return;
    const safeDur = Math.max(0.04, Math.min(3.5, dur));
    const safeHz = Math.max(120, Math.min(2600, hz));
    const safePeak = Math.max(0.001, Math.min(0.09, peakGain * 0.45));
    try {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(safeHz, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(100, Math.min(2800, safeHz * 1.1)), now + safeDur);
      g.gain.setValueAtTime(0.0008, now);
      g.gain.linearRampToValueAtTime(safePeak, now + Math.min(0.015, safeDur * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0004, now + safeDur);
      osc.connect(g).connect(dest);
      route?.trackNode(osc, safeDur + 0.04);
      osc.start(now);
      osc.stop(now + safeDur + 0.03);
    } catch (err) {
      this.mixer.logDiagnostic(
        {
          sourceId: 'AudioDirector',
          eventId: 'spawnMetallicShimmer',
          bufferStatus: 'procedural',
          contextState: ctx.state,
          playbackState: 'error',
          reason: err instanceof Error ? err.message : String(err),
        },
        'synth_metal_err',
        2000,
      );
    }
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
    route?: { trackNode: (node: AudioScheduledSourceNode, stopAfterSec?: number) => void },
  ) {
    if (ctx.state === 'closed') return;
    const buf = this.mixer.noisePink || this.mixer.noiseWhite;
    if (!buf) return;
    if (!Number.isFinite(now) || !Number.isFinite(dur) || !Number.isFinite(freqStart) || !Number.isFinite(freqEnd) || !Number.isFinite(peakGain)) return;
    const safeDur = Math.max(0.04, Math.min(4.0, dur));
    const safeStart = Math.max(40, Math.min(18000, freqStart));
    const safeEnd = Math.max(40, Math.min(18000, freqEnd));
    const safePeak = Math.max(0.001, Math.min(0.6, peakGain));
    try {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const f = ctx.createBiquadFilter();
      f.type = filterType;
      f.frequency.setValueAtTime(safeStart, now);
      f.frequency.exponentialRampToValueAtTime(safeEnd, now + safeDur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0008, now);
      g.gain.linearRampToValueAtTime(safePeak, now + Math.min(0.02, safeDur * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0005, now + safeDur);
      src.connect(f).connect(g).connect(dest);
      route?.trackNode(src, safeDur + 0.04);
      src.start(now);
      src.stop(now + safeDur + 0.03);
    } catch (err) {
      this.mixer.logDiagnostic(
        {
          sourceId: 'AudioDirector',
          eventId: 'spawnFilteredNoise',
          bufferStatus: 'procedural',
          contextState: ctx.state,
          playbackState: 'error',
          reason: err instanceof Error ? err.message : String(err),
        },
        'synth_noise_err',
        2000,
      );
    }
  }

  public dispose() {
    this.music.dispose();
    this.environment.dispose();
    this.mixer.dispose();
  }
}
