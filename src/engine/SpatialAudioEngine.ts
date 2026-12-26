import * as THREE from 'three';
import {
  AudioBusName,
  AudioDirectionLabel,
  DistanceBand,
  ReverbEnvironment,
  SoundQuality,
  SpatialSoundCategory,
} from './AudioTypes';
import { SolidObstacle } from './environment';

export type CameraPerspectiveId = 'manual' | 'character' | 'hotspot' | 'aerial' | 'multistream';

export interface CameraAcousticPerspective {
  id: CameraPerspectiveId;
  lowpassHz: number;
  lowShelfDb: number;
  highShelfDb: number;
  worldGainScale: number;
  airNearHz: number;
  airFarHz: number;
  dopplerFactor: number;
  labelVi: string;
}

/**
 * Racing-game inspired acoustic perspective profiles per camera angle.
 * Shapes world combat/movement/environment buses while dialogue/music/explosions stay crisp.
 */
export const CAMERA_ACOUSTIC_PERSPECTIVES: Record<CameraPerspectiveId, CameraAcousticPerspective> = {
  manual: {
    id: 'manual',
    lowpassHz: 16500,
    lowShelfDb: 1.5,
    highShelfDb: 0.5,
    worldGainScale: 1.0,
    airNearHz: 7500,
    airFarHz: 420,
    dopplerFactor: 1.0,
    labelVi: 'Góc Hành Động',
  },
  character: {
    id: 'character',
    lowpassHz: 13500,
    lowShelfDb: 2.2,
    highShelfDb: -0.5,
    worldGainScale: 1.04,
    airNearHz: 7500,
    airFarHz: 400,
    dopplerFactor: 1.0,
    labelVi: 'Bám Sát Nhân Vật',
  },
  hotspot: {
    id: 'hotspot',
    lowpassHz: 10500,
    lowShelfDb: 2.6,
    highShelfDb: -1.8,
    worldGainScale: 0.94,
    airNearHz: 6800,
    airFarHz: 400,
    dopplerFactor: 0.85,
    labelVi: 'Toàn Cảnh Chiến Trường',
  },
  aerial: {
    id: 'aerial',
    lowpassHz: 8800,
    lowShelfDb: 1.0,
    highShelfDb: -2.4,
    worldGainScale: 0.9,
    airNearHz: 6200,
    airFarHz: 400,
    dopplerFactor: 0.72,
    labelVi: 'Góc Trên Cao / Không Chiến',
  },
  multistream: {
    id: 'multistream',
    lowpassHz: 12000,
    lowShelfDb: 1.2,
    highShelfDb: -1.0,
    worldGainScale: 0.95,
    airNearHz: 7200,
    airFarHz: 420,
    dopplerFactor: 0.9,
    labelVi: 'Luồng Đang Chọn (Focus)',
  },
};

/** Exact racing-game Inverse Distance Law: 1 / (1 + distance / 22 * 1.35). */
export function computeRacingDistanceGain(distance: number): number {
  const d = Number.isFinite(distance) ? Math.max(0, distance) : 0;
  return Math.max(0.04, Math.min(1.0, 1 / (1 + (d / 22) * 1.35)));
}

/** Exact racing-game Air Absorption Low-pass curve: near ~7500 Hz -> far ~400 Hz. */
export function computeRacingAirCutoffHz(
  distance: number,
  nearHz = 7500,
  farHz = 400,
  occlusion = 0,
): number {
  const d = Number.isFinite(distance) ? Math.max(0, distance) : 0;
  const t = Math.max(0, Math.min(1, d / 95));
  let hz = nearHz + (farHz - nearHz) * Math.pow(t, 0.72);
  if (occlusion > 0.05) {
    const occFactor = Math.pow(Math.max(0.18, 1 - occlusion), 2.0);
    hz = Math.min(hz, nearHz * occFactor);
  }
  return Math.max(380, Math.min(18000, hz));
}

/**
 * Exact racing-game camera-relative stereo pan using Forward x Up -> Right.
 * Never uses naive (entity.x - cam.x).
 */
export function computeRacingStereoPan(
  camPos: { x: number; y: number; z: number },
  camFwd: { x: number; y: number; z: number },
  camUp: { x: number; y: number; z: number },
  targetPos: { x: number; y: number; z: number },
): number {
  const rx = camFwd.y * camUp.z - camFwd.z * camUp.y;
  const ry = camFwd.z * camUp.x - camFwd.x * camUp.z;
  const rz = camFwd.x * camUp.y - camFwd.y * camUp.x;
  const rLen = Math.hypot(rx, ry, rz) || 1;
  const dx = targetPos.x - camPos.x;
  const dy = targetPos.y - camPos.y;
  const dz = targetPos.z - camPos.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 0.2) return 0;
  const dot = (dx * (rx / rLen) + dy * (ry / rLen) + dz * (rz / rLen)) / dist;
  return Math.max(-1, Math.min(1, dot));
}

/**
 * Classifies 3D direction of worldPos relative to active camera basis (Forward x Up -> Right).
 */
export function classifyAudioDirection(
  camPos: { x: number; y: number; z: number },
  camFwd: { x: number; y: number; z: number },
  camUp: { x: number; y: number; z: number },
  targetPos: { x: number; y: number; z: number },
): {
  direction: AudioDirectionLabel;
  dotRight: number;
  dotForward: number;
  dotUp: number;
  pan: number;
} {
  const rx = camFwd.y * camUp.z - camFwd.z * camUp.y;
  const ry = camFwd.z * camUp.x - camFwd.x * camUp.z;
  const rz = camFwd.x * camUp.y - camFwd.y * camUp.x;
  const rLen = Math.hypot(rx, ry, rz) || 1;
  const rightX = rx / rLen;
  const rightY = ry / rLen;
  const rightZ = rz / rLen;

  const dx = targetPos.x - camPos.x;
  const dy = targetPos.y - camPos.y;
  const dz = targetPos.z - camPos.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 0.2) {
    return { direction: 'CENTER', dotRight: 0, dotForward: 1, dotUp: 0, pan: 0 };
  }
  const nx = dx / dist;
  const ny = dy / dist;
  const nz = dz / dist;
  const dotRight = nx * rightX + ny * rightY + nz * rightZ;
  const dotForward = nx * camFwd.x + ny * camFwd.y + nz * camFwd.z;
  const dotUp = nx * camUp.x + ny * camUp.y + nz * camUp.z;

  let direction: AudioDirectionLabel = 'CENTER';
  const aR = Math.abs(dotRight);
  const aF = Math.abs(dotForward);
  const aU = Math.abs(dotUp);
  if (aU >= 0.65 && aU >= aR && aU >= aF) {
    direction = dotUp >= 0 ? 'ABOVE' : 'BELOW';
  } else if (aR >= aF) {
    direction = dotRight >= 0 ? 'RIGHT' : 'LEFT';
  } else {
    direction = dotForward >= 0 ? 'FRONT' : 'BACK';
  }

  return {
    direction,
    dotRight,
    dotForward,
    dotUp,
    pan: Math.max(-1, Math.min(1, dotRight)),
  };
}

/**
 * Exact racing-game Doppler shift: f' = f * c / (c + v_radial), c = 343 m/s (~1235 km/h).
 * Returns 1.0 immediately if suppressed (e.g. camera jump > 14m or mode switch).
 */
export function computeRacingDopplerPitch(
  dx: number,
  dy: number,
  dz: number,
  distance: number,
  relVx: number,
  relVy: number,
  relVz: number,
  suppressed = false,
  factor = 1.0,
): number {
  if (suppressed || distance < 1.5 || factor <= 0) return 1.0;
  const inv = 1 / distance;
  const vRadial = (relVx * dx + relVy * dy + relVz * dz) * inv;
  const c = 343;
  const raw = c / Math.max(120, c + vRadial * factor);
  return Math.max(0.78, Math.min(1.26, Number.isFinite(raw) ? raw : 1.0));
}

/**
 * Subtle studio near-field proximity punch (+12% warmth/presence inside refRadius)
 * so close ground slams, boss roars, and sword clashes feel physically right next to you.
 */
export function computeNearFieldProximityGain(distance: number, refRadius = 12): number {
  if (!Number.isFinite(distance) || distance >= refRadius || refRadius <= 0) return 1.0;
  const t = Math.max(0, 1 - Math.max(0, distance) / refRadius);
  return 1.0 + t * t * 0.12;
}

export interface SpatialAttenuationProfile {
  category: SpatialSoundCategory;
  distanceModel: DistanceModelType;
  refDistance: number;
  maxDistance: number;
  rolloffFactor: number;
  hrtfMaxDist: number;
  airFilterNearHz: number;
  airFilterFarHz: number;
  defaultReverbSend: number;
  defaultPriority: number;
  maxConcurrent: number;
  coneInnerAngle: number;
  coneOuterAngle: number;
  coneOuterGain: number;
}

export const SPATIAL_ATTENUATION_PROFILES: Record<SpatialSoundCategory, SpatialAttenuationProfile> = {
  footstep: {
    category: 'footstep',
    distanceModel: 'inverse',
    refDistance: 2.2,
    maxDistance: 36,
    rolloffFactor: 1.55,
    hrtfMaxDist: 28,
    airFilterNearHz: 14500,
    airFilterFarHz: 2200,
    defaultReverbSend: 0.14,
    defaultPriority: 3,
    maxConcurrent: 6,
    coneInnerAngle: 360,
    coneOuterAngle: 360,
    coneOuterGain: 1,
  },
  weapon: {
    category: 'weapon',
    distanceModel: 'inverse',
    refDistance: 6.5,
    maxDistance: 92,
    rolloffFactor: 1.02,
    hrtfMaxDist: 70,
    airFilterNearHz: 18000,
    airFilterFarHz: 3200,
    defaultReverbSend: 0.2,
    defaultPriority: 7,
    maxConcurrent: 14,
    coneInnerAngle: 360,
    coneOuterAngle: 360,
    coneOuterGain: 1,
  },
  combat: {
    category: 'combat',
    distanceModel: 'inverse',
    refDistance: 8.0,
    maxDistance: 112,
    rolloffFactor: 0.92,
    hrtfMaxDist: 86,
    airFilterNearHz: 18000,
    airFilterFarHz: 2800,
    defaultReverbSend: 0.24,
    defaultPriority: 8,
    maxConcurrent: 22,
    coneInnerAngle: 360,
    coneOuterAngle: 360,
    coneOuterGain: 1,
  },
  projectile: {
    category: 'projectile',
    distanceModel: 'inverse',
    refDistance: 3.5,
    maxDistance: 85,
    rolloffFactor: 1.2,
    hrtfMaxDist: 72,
    airFilterNearHz: 18000,
    airFilterFarHz: 3200,
    defaultReverbSend: 0.18,
    defaultPriority: 6,
    maxConcurrent: 8,
    coneInnerAngle: 240,
    coneOuterAngle: 360,
    coneOuterGain: 0.65,
  },
  monster: {
    category: 'monster',
    distanceModel: 'inverse',
    refDistance: 6.5,
    maxDistance: 120,
    rolloffFactor: 0.98,
    hrtfMaxDist: 88,
    airFilterNearHz: 16500,
    airFilterFarHz: 1900,
    defaultReverbSend: 0.28,
    defaultPriority: 7,
    maxConcurrent: 8,
    coneInnerAngle: 360,
    coneOuterAngle: 360,
    coneOuterGain: 1,
  },
  boss: {
    category: 'boss',
    distanceModel: 'inverse',
    refDistance: 14.0,
    maxDistance: 260,
    rolloffFactor: 0.72,
    hrtfMaxDist: 180,
    airFilterNearHz: 18000,
    airFilterFarHz: 2600,
    defaultReverbSend: 0.36,
    defaultPriority: 9,
    maxConcurrent: 8,
    coneInnerAngle: 360,
    coneOuterAngle: 360,
    coneOuterGain: 1,
  },
  explosion: {
    category: 'explosion',
    distanceModel: 'inverse',
    refDistance: 12.0,
    maxDistance: 240,
    rolloffFactor: 0.76,
    hrtfMaxDist: 160,
    airFilterNearHz: 18000,
    airFilterFarHz: 1550,
    defaultReverbSend: 0.38,
    defaultPriority: 9,
    maxConcurrent: 14,
    coneInnerAngle: 360,
    coneOuterAngle: 360,
    coneOuterGain: 1,
  },
  skill: {
    category: 'skill',
    distanceModel: 'inverse',
    refDistance: 10.5,
    maxDistance: 185,
    rolloffFactor: 0.8,
    hrtfMaxDist: 140,
    airFilterNearHz: 18000,
    airFilterFarHz: 2800,
    defaultReverbSend: 0.3,
    defaultPriority: 8,
    maxConcurrent: 16,
    coneInnerAngle: 360,
    coneOuterAngle: 360,
    coneOuterGain: 1,
  },
  movement: {
    category: 'movement',
    distanceModel: 'inverse',
    refDistance: 4.5,
    maxDistance: 88,
    rolloffFactor: 1.08,
    hrtfMaxDist: 70,
    airFilterNearHz: 18000,
    airFilterFarHz: 2800,
    defaultReverbSend: 0.16,
    defaultPriority: 7,
    maxConcurrent: 10,
    coneInnerAngle: 360,
    coneOuterAngle: 360,
    coneOuterGain: 1,
  },
  dialogue: {
    category: 'dialogue',
    distanceModel: 'inverse',
    refDistance: 7.5,
    maxDistance: 135,
    rolloffFactor: 0.86,
    hrtfMaxDist: 96,
    airFilterNearHz: 16000,
    airFilterFarHz: 3200,
    defaultReverbSend: 0.16,
    defaultPriority: 9,
    maxConcurrent: 4,
    coneInnerAngle: 360,
    coneOuterAngle: 360,
    coneOuterGain: 1,
  },
  ambient: {
    category: 'ambient',
    distanceModel: 'linear',
    refDistance: 6.0,
    maxDistance: 95,
    rolloffFactor: 1.0,
    hrtfMaxDist: 65,
    airFilterNearHz: 12000,
    airFilterFarHz: 1800,
    defaultReverbSend: 0.24,
    defaultPriority: 2,
    maxConcurrent: 6,
    coneInnerAngle: 360,
    coneOuterAngle: 360,
    coneOuterGain: 1,
  },
};

export const REVERB_ZONE_CONFIG: Record<
  ReverbEnvironment,
  {
    sec: number;
    decay: number;
    brightness: number;
    wetLevel: number;
    delayTime: number;
    feedback: number;
    labelVi: string;
  }
> = {
  outdoor: { sec: 0.45, decay: 4.5, brightness: 0.65, wetLevel: 0.08, delayTime: 0.055, feedback: 0.08, labelVi: 'Ngoài Trời' },
  forest: { sec: 0.95, decay: 3.2, brightness: 0.48, wetLevel: 0.15, delayTime: 0.075, feedback: 0.11, labelVi: 'Rừng Rậm' },
  mountain: { sec: 1.65, decay: 2.35, brightness: 0.56, wetLevel: 0.24, delayTime: 0.17, feedback: 0.22, labelVi: 'Vùng Núi' },
  cave: { sec: 2.25, decay: 1.8, brightness: 0.36, wetLevel: 0.44, delayTime: 0.055, feedback: 0.22, labelVi: 'Hang Động' },
  fortress: { sec: 1.4, decay: 2.45, brightness: 0.52, wetLevel: 0.28, delayTime: 0.085, feedback: 0.16, labelVi: 'Thành Trì' },
  structure: { sec: 1.85, decay: 2.05, brightness: 0.5, wetLevel: 0.34, delayTime: 0.07, feedback: 0.18, labelVi: 'Công Trình Lớn' },
  temple: { sec: 2.35, decay: 1.75, brightness: 0.62, wetLevel: 0.38, delayTime: 0.075, feedback: 0.18, labelVi: 'Đền Cổ' },
  arena: { sec: 1.35, decay: 2.6, brightness: 0.72, wetLevel: 0.25, delayTime: 0.09, feedback: 0.14, labelVi: 'Đấu Trường Boss' },
  coliseum: { sec: 1.65, decay: 2.2, brightness: 0.68, wetLevel: 0.3, delayTime: 0.11, feedback: 0.16, labelVi: 'Đại Đấu Trường' },
  enclosed: { sec: 1.15, decay: 2.8, brightness: 0.32, wetLevel: 0.36, delayTime: 0.032, feedback: 0.14, labelVi: 'Không Gian Kín' },
};

export function inferSpatialCategory(bus: AudioBusName): SpatialSoundCategory {
  switch (bus) {
    case 'boss':
    case 'boss_voice':
      return 'boss';
    case 'weapons':
      return 'weapon';
    case 'combat':
      return 'combat';
    case 'skills':
      return 'skill';
    case 'cinematic':
      return 'explosion';
    case 'movement':
    case 'character':
      return 'movement';
    case 'dialogue':
    case 'player_voice':
    case 'ally_voice':
    case 'enemy_voice':
    case 'crowd_voice':
      return 'dialogue';
    case 'environment':
    case 'weather':
      return 'ambient';
    default:
      return 'combat';
  }
}

export function classifyDistanceBand(distance: number, maxDist: number, refDist: number): DistanceBand {
  if (!Number.isFinite(distance) || distance > maxDist) return 'out_of_range';
  const norm = (distance - refDist) / Math.max(1, maxDist - refDist);
  if (norm <= 0.18 || distance <= refDist * 2.2) return 'near';
  if (norm <= 0.45) return 'mid';
  if (norm <= 0.76) return 'far';
  return 'very_far';
}

export function computeAirAbsorptionHz(
  band: DistanceBand,
  distance: number,
  maxDist: number,
  profile: SpatialAttenuationProfile,
  occlusion: number,
): number {
  const distRatio = Math.max(0, Math.min(1, distance / Math.max(1, maxDist)));
  const shaped = Math.pow(distRatio, 0.78);
  let hz = profile.airFilterNearHz + (profile.airFilterFarHz - profile.airFilterNearHz) * shaped;
  if (band === 'very_far') hz = Math.min(hz * 0.78, 950);
  if (occlusion > 0.05) {
    const occFactor = Math.pow(Math.max(0.18, 1 - occlusion), 2.1);
    hz = Math.min(hz, 16000 * occFactor);
  }
  return Math.max(400, Math.min(18500, hz));
}

export interface PooledSpatialChain {
  id: number;
  inUse: boolean;
  isHrtf: boolean;
  category: SpatialSoundCategory;
  input: GainNode;
  filter: BiquadFilterNode | null;
  panner: PannerNode | null;
  stereoPanner: StereoPannerNode | null;
  reverbSendGain: GainNode | null;
  connectedBus: AudioNode | null;
  connectedUsePanner: boolean | null;
  connectedUseStereoPanner: boolean | null;
  connectedReverb: boolean;
  connectedDelay: boolean;
  /** Active node refcount + estimated tail end timestamp so active chains are NEVER stolen or disconnected mid-sound. */
  liveSourceCount: number;
  activePlaybackUntilMs: number;
}

interface OcclusionCacheEntry {
  occ: number;
  timestampMs: number;
  lxCell: number;
  lyCell: number;
  lzCell: number;
}

export interface SpatialDiagnosticResult {
  name: string;
  direction: string;
  worldOffset: { x: number; y: number; z: number };
  distance: number;
  band: DistanceBand;
  expectedPanSign: 'left' | 'right' | 'center';
  computedDotRight: number;
  computedDotForward: number;
  computedDotUp: number;
  occlusion: number;
  filterHz: number;
  panningModel: 'HRTF' | 'equalpower';
  pass: boolean;
}

interface TrackedLandmarkAnchor {
  key: string;
  worldPos: { x: number; y: number; z: number };
  category: SpatialSoundCategory;
}

/**
 * Reusable 3D Spatial Audio Engine & PannerNode Pool + THREE.AudioListener bridge.
 * - Eliminates per-sound AudioNode creation/destruction churn in 500–1,000 unit battles
 * - Protects actively playing PooledSpatialChain slots with liveSourceCount & activePlaybackUntilMs (never disconnects live nodes!)
 * - Keeps THREE.AudioListener synchronized with active camera matrixWorld + real up vector + velocity
 * - Provides per-category distance attenuation, air absorption filtering, cached occlusion, and 6-axis direction classification
 */
export class SpatialAudioPool {
  private pool: PooledSpatialChain[] = [];
  private maxPoolSize = 72;
  private nextId = 1;
  private activeCategoryCounts = new Map<SpatialSoundCategory, number>();
  private occlusionCache = new Map<string, OcclusionCacheEntry>();
  private lastCachePruneMs = 0;

  // THREE.AudioListener bridge attached directly to the active player camera
  public threeListener: THREE.AudioListener | null = null;
  private attachedCamera: THREE.Camera | null = null;
  private landmarkAnchors = new Map<string, TrackedLandmarkAnchor>();

  // Zero-GC reusable math scratch vectors
  private readonly _camPos = new THREE.Vector3();
  private readonly _camQuat = new THREE.Quaternion();
  private readonly _camFwd = new THREE.Vector3();
  private readonly _camUp = new THREE.Vector3();
  private readonly _prevCamPos = new THREE.Vector3();
  private readonly _camVel = new THREE.Vector3();
  private hasPrevCamPos = false;

  // Racing-game Camera-Cut Doppler Suppressor & Flyby Cooldown Gate
  private currentPerspective: CameraPerspectiveId = 'manual';
  private dopplerSuppressFrames = 0;
  private lastFlybyMs = -9999;
  private flybyUsedThisFrame = false;

  public crowdAggregatedCount = 0;

  public setPoolLimit(limit: number) {
    this.maxPoolSize = Math.max(64, Math.min(180, Math.round(limit)));
  }

  public getActiveHrtfCount(): number {
    let hrtf = 0;
    for (let i = 0; i < this.pool.length; i++) {
      if (this.pool[i].inUse && this.pool[i].isHrtf) hrtf++;
    }
    return hrtf;
  }

  public getCameraPerspective(): CameraPerspectiveId {
    return this.currentPerspective;
  }

  public setCameraPerspective(next: CameraPerspectiveId) {
    if (next !== this.currentPerspective) {
      this.currentPerspective = next;
      // Camera mode switched: suppress Doppler for 2 frames to prevent frequency scream
      this.dopplerSuppressFrames = 2;
      this._camVel.set(0, 0, 0);
    }
  }

  public isDopplerSuppressed(): boolean {
    return this.dopplerSuppressFrames > 0;
  }

  public wasJustCut(): boolean {
    return !this.hasPrevCamPos || this.dopplerSuppressFrames > 0;
  }

  public beginFrame() {
    this.flybyUsedThisFrame = false;
    if (this.dopplerSuppressFrames > 0) this.dopplerSuppressFrames--;
  }

  public canTriggerFlyby(minIntervalMs = 1400): boolean {
    if (this.flybyUsedThisFrame) return false;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastFlybyMs < minIntervalMs) return false;
    this.lastFlybyMs = nowMs;
    this.flybyUsedThisFrame = true;
    return true;
  }

  /**
   * Attaches a THREE.AudioListener directly to the active game camera while keeping it cleanly
   * bridged to the game's existing Web Audio AudioContext (via THREE.AudioContext.setContext).
   */
  public attachCameraListener(camera: THREE.Camera, ctx: AudioContext | null): THREE.AudioListener | null {
    if (typeof window === 'undefined') return null;
    try {
      if (ctx && typeof THREE.AudioContext?.setContext === 'function') {
        THREE.AudioContext.setContext(ctx);
      }
      if (!this.threeListener) {
        const listener = new THREE.AudioListener();
        // Keep THREE.AudioListener transform strictly synced with camera.matrixWorld,
        // while AudioMixer.updateListener() remains the SOLE authoritative writer to ctx.listener
        // (avoids AudioParam linearRamp vs setTarget conflicts).
        listener.updateMatrixWorld = function (force?: boolean) {
          THREE.Object3D.prototype.updateMatrixWorld.call(this, force);
        };
        this.threeListener = listener;
      }
      if (this.attachedCamera && this.attachedCamera !== camera) {
        this.attachedCamera.remove(this.threeListener);
      }
      if (this.attachedCamera !== camera) {
        camera.add(this.threeListener);
        this.attachedCamera = camera;
      }
      return this.threeListener;
    } catch {
      return null;
    }
  }

  /**
   * Extracts exact world-space camera position, forward, TRUE rotated up vector (never hardcoded 0,1,0),
   * and smooth listener velocity for Doppler calculations.
   */
  public sampleCameraTransform(
    camera: THREE.Camera,
    realDt: number,
  ): {
    pos: { x: number; y: number; z: number };
    fwd: { x: number; y: number; z: number };
    up: { x: number; y: number; z: number };
    vel: { x: number; y: number; z: number };
  } {
    camera.updateMatrixWorld(true);
    camera.getWorldPosition(this._camPos);
    camera.getWorldQuaternion(this._camQuat);
    this._camFwd.set(0, 0, -1).applyQuaternion(this._camQuat).normalize();
    this._camUp.set(0, 1, 0).applyQuaternion(this._camQuat).normalize();

    if (this.threeListener) {
      (this.threeListener as unknown as { timeDelta: number }).timeDelta = Math.max(
        0.001,
        Math.min(0.15, realDt || 0.016),
      );
      this.threeListener.updateMatrixWorld(true);
    }

    const safeDt = Math.max(0.004, Math.min(0.15, realDt || 0.016));
    if (this.hasPrevCamPos) {
      const jumpDist = this._camPos.distanceTo(this._prevCamPos);
      if (jumpDist > 14) {
        // Camera cut detector: jump > 14m zeroes velocity & suppresses Doppler cleanly
        this.dopplerSuppressFrames = 2;
        this._camVel.set(0, 0, 0);
      } else {
        const vx = (this._camPos.x - this._prevCamPos.x) / safeDt;
        const vy = (this._camPos.y - this._prevCamPos.y) / safeDt;
        const vz = (this._camPos.z - this._prevCamPos.z) / safeDt;
        const mag = Math.hypot(vx, vy, vz);
        const scale = mag > 110 ? 110 / mag : 1;
        this._camVel.x = this._camVel.x * 0.65 + vx * scale * 0.35;
        this._camVel.y = this._camVel.y * 0.65 + vy * scale * 0.35;
        this._camVel.z = this._camVel.z * 0.65 + vz * scale * 0.35;
      }
    } else {
      this._camVel.set(0, 0, 0);
      this.hasPrevCamPos = true;
    }
    this._prevCamPos.copy(this._camPos);

    return {
      pos: { x: this._camPos.x, y: this._camPos.y, z: this._camPos.z },
      fwd: { x: this._camFwd.x, y: this._camFwd.y, z: this._camFwd.z },
      up: { x: this._camUp.x, y: this._camUp.y, z: this._camUp.z },
      vel: { x: this._camVel.x, y: this._camVel.y, z: this._camVel.z },
    };
  }

  /**
   * Registers/updates tracked spatial landmarks (e.g. Boss world head positions) cleanly inside the
   * SpatialAudioPool registry without creating parallel WebAudio anchors that bypass AudioMixer buses.
   */
  public syncPositionalAnchor(
    key: string,
    worldPos: { x: number; y: number; z: number },
    category: SpatialSoundCategory,
    _scene?: THREE.Scene,
  ): TrackedLandmarkAnchor | null {
    let entry = this.landmarkAnchors.get(key);
    if (!entry) {
      if (this.landmarkAnchors.size >= 16) return null;
      entry = {
        key,
        worldPos: { x: worldPos.x, y: worldPos.y, z: worldPos.z },
        category,
      };
      this.landmarkAnchors.set(key, entry);
    } else {
      entry.worldPos.x = worldPos.x;
      entry.worldPos.y = worldPos.y;
      entry.worldPos.z = worldPos.z;
      entry.category = category;
    }
    return entry;
  }

  public removePositionalAnchor(key: string) {
    this.landmarkAnchors.delete(key);
  }

  public getLandmarkAnchors(): TrackedLandmarkAnchor[] {
    return Array.from(this.landmarkAnchors.values());
  }

  public getCategoryCount(category: SpatialSoundCategory): number {
    return this.activeCategoryCounts.get(category) || 0;
  }

  public canAcceptCategory(
    category: SpatialSoundCategory,
    priority: number,
    quality: SoundQuality,
    distance = 0,
  ): boolean {
    const prof = SPATIAL_ATTENUATION_PROFILES[category];
    const qMult = quality === 'low' ? 0.72 : quality === 'medium' ? 0.92 : quality === 'ultra' ? 1.3 : 1.05;
    const nearHeadroom = distance <= 26 ? 2 : 0;
    const cap = Math.max(2, Math.round(prof.maxConcurrent * qMult) + nearHeadroom);
    const cur = this.activeCategoryCounts.get(category) || 0;
    if (cur >= cap && priority < 9) {
      if (category === 'footstep' || category === 'weapon' || category === 'combat' || category === 'ambient') {
        this.crowdAggregatedCount++;
      }
      return false;
    }
    return true;
  }

  public markNodeStarted(slot: PooledSpatialChain, stopAfterSec: number) {
    slot.liveSourceCount++;
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const until = nowPerf + Math.max(50, (Number.isFinite(stopAfterSec) ? stopAfterSec : 0.35) * 1000 + 60);
    if (until > slot.activePlaybackUntilMs) {
      slot.activePlaybackUntilMs = until;
    }
  }

  public markNodeEnded(slot: PooledSpatialChain) {
    if (slot.liveSourceCount > 0) slot.liveSourceCount--;
    if (slot.liveSourceCount === 0) {
      slot.activePlaybackUntilMs = 0;
      if (!slot.inUse && slot.reverbSendGain) {
        try {
          const t = slot.reverbSendGain.context.currentTime;
          slot.reverbSendGain.gain.cancelScheduledValues(t);
          slot.reverbSendGain.gain.setValueAtTime(0, t);
        } catch {
          // Ignore closed context
        }
      }
    }
  }

  private isSlotTrulyIdle(slot: PooledSpatialChain, nowPerf: number): boolean {
    if (slot.inUse) return false;
    // Release lock promptly once nodes pass their stop timestamp (+120ms safety bound)
    if (slot.liveSourceCount > 0 && nowPerf < slot.activePlaybackUntilMs + 120) {
      return false;
    }
    if (slot.liveSourceCount > 0 && nowPerf >= slot.activePlaybackUntilMs + 120) {
      slot.liveSourceCount = 0;
    }
    return nowPerf >= slot.activePlaybackUntilMs;
  }

  public acquireChain(
    ctx: AudioContext,
    category: SpatialSoundCategory,
    usePanner: boolean,
    useHrtf: boolean,
    busNode: AudioNode,
    reverbNode: AudioNode | null,
    delayNode: AudioNode | null,
    useReverb: boolean,
    useDelay: boolean,
    useStereoPannerFallback = false,
    maxHrtfSlots = 8,
  ): PooledSpatialChain | null {
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const wantReverbMatch = Boolean(useReverb && reverbNode);
    const wantDelayMatch = Boolean(wantReverbMatch && useDelay && delayNode);
    const wantStereoMatch = Boolean(!usePanner && useStereoPannerFallback);

    // 1. Prefer genuinely idle slot whose topology already matches (zero disconnect/rewire!)
    let slot: PooledSpatialChain | null = null;
    for (let i = 0; i < this.pool.length; i++) {
      const c = this.pool[i];
      if (
        this.isSlotTrulyIdle(c, nowPerf) &&
        c.connectedBus === busNode &&
        Boolean(c.connectedUsePanner) === usePanner &&
        Boolean(c.connectedUseStereoPanner) === wantStereoMatch &&
        c.connectedReverb === wantReverbMatch &&
        c.connectedDelay === wantDelayMatch
      ) {
        slot = c;
        break;
      }
    }
    if (!slot) {
      for (let i = 0; i < this.pool.length; i++) {
        const c = this.pool[i];
        if (this.isSlotTrulyIdle(c, nowPerf) && Boolean(c.panner) === usePanner) {
          slot = c;
          break;
        }
      }
    }
    if (!slot) {
      for (let i = 0; i < this.pool.length; i++) {
        if (this.isSlotTrulyIdle(this.pool[i], nowPerf)) {
          slot = this.pool[i];
          break;
        }
      }
    }

    // 2. Allocate new reusable chain if pool has capacity, otherwise soft-reclaim oldest released tailing slot
    if (!slot) {
      if (this.pool.length >= this.maxPoolSize) {
        let reclaimCandidate: PooledSpatialChain | null = null;
        let earliestUntil = Infinity;
        for (let i = 0; i < this.pool.length; i++) {
          const c = this.pool[i];
          if (c.inUse) continue;
          if (c.activePlaybackUntilMs < earliestUntil) {
            earliestUntil = c.activePlaybackUntilMs;
            reclaimCandidate = c;
          }
        }
        if (!reclaimCandidate) return null;
        try {
          const t = reclaimCandidate.input.context.currentTime;
          reclaimCandidate.input.gain.cancelScheduledValues(t);
          reclaimCandidate.input.gain.setValueAtTime(0, t);
          if (reclaimCandidate.reverbSendGain) {
            reclaimCandidate.reverbSendGain.gain.cancelScheduledValues(t);
            reclaimCandidate.reverbSendGain.gain.setValueAtTime(0, t);
          }
        } catch {
          // Ignore closed context
        }
        reclaimCandidate.liveSourceCount = 0;
        reclaimCandidate.activePlaybackUntilMs = 0;
        reclaimCandidate.isHrtf = false;
        slot = reclaimCandidate;
      } else {
      const input = ctx.createGain();
      let filter: BiquadFilterNode | null = null;
      try {
        filter = typeof ctx.createBiquadFilter === 'function' ? ctx.createBiquadFilter() : null;
        if (filter) {
          filter.type = 'lowpass';
          filter.Q.setValueAtTime(0.65, ctx.currentTime);
          filter.frequency.setValueAtTime(18000, ctx.currentTime);
        }
      } catch {
        filter = null;
      }
      let panner: PannerNode | null = null;
      try {
        panner = typeof ctx.createPanner === 'function' ? ctx.createPanner() : null;
      } catch {
        panner = null;
      }
      let stereoPanner: StereoPannerNode | null = null;
      try {
        stereoPanner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
      } catch {
        stereoPanner = null;
      }
      let reverbSendGain: GainNode | null = null;
      try {
        reverbSendGain = reverbNode ? ctx.createGain() : null;
        if (reverbSendGain) {
          reverbSendGain.gain.setValueAtTime(0, ctx.currentTime);
        }
      } catch {
        reverbSendGain = null;
      }
      slot = {
        id: this.nextId++,
        inUse: false,
        isHrtf: false,
        category,
        input,
        filter,
        panner,
        stereoPanner,
        reverbSendGain,
        connectedBus: null,
        connectedUsePanner: null,
        connectedUseStereoPanner: null,
        connectedReverb: false,
        connectedDelay: false,
        liveSourceCount: 0,
        activePlaybackUntilMs: 0,
      };
      this.pool.push(slot);
      }
    }

    // 3. Rewire ONLY if topology changed (slot is guaranteed idle so disconnect() never cuts live sound!)
    const wantPanner = Boolean(usePanner && slot.panner);
    const wantStereoPanner = Boolean(!wantPanner && useStereoPannerFallback && slot.stereoPanner);
    const wantReverb = Boolean(useReverb && reverbNode && slot.reverbSendGain);
    const wantDelay = Boolean(wantReverb && useDelay && delayNode);
    const topologyChanged =
      slot.connectedBus !== busNode ||
      slot.connectedUsePanner !== wantPanner ||
      slot.connectedUseStereoPanner !== wantStereoPanner ||
      slot.connectedReverb !== wantReverb ||
      slot.connectedDelay !== wantDelay;

    try {
      const effectiveHrtf = wantPanner && useHrtf && this.getActiveHrtfCount() < maxHrtfSlots;
      if (wantPanner && slot.panner) {
        slot.panner.panningModel = effectiveHrtf ? 'HRTF' : 'equalpower';
        slot.isHrtf = effectiveHrtf;
      } else {
        slot.isHrtf = false;
      }

      if (topologyChanged) {
        slot.input.disconnect();
        slot.filter?.disconnect();
        slot.panner?.disconnect();
        slot.stereoPanner?.disconnect();
        slot.reverbSendGain?.disconnect();

        let tail: AudioNode = slot.input;
        if (slot.filter) {
          tail.connect(slot.filter);
          tail = slot.filter;
        }
        if (wantPanner && slot.panner) {
          tail.connect(slot.panner);
          tail = slot.panner;
        } else if (wantStereoPanner && slot.stereoPanner) {
          tail.connect(slot.stereoPanner);
          tail = slot.stereoPanner;
        }
        tail.connect(busNode);
        slot.connectedBus = busNode;
        slot.connectedUsePanner = wantPanner;
        slot.connectedUseStereoPanner = wantStereoPanner;

        if (wantReverb && reverbNode && slot.reverbSendGain) {
          tail.connect(slot.reverbSendGain);
          slot.reverbSendGain.connect(reverbNode);
          slot.connectedReverb = true;
          if (wantDelay && delayNode) {
            slot.reverbSendGain.connect(delayNode);
            slot.connectedDelay = true;
          } else {
            slot.connectedDelay = false;
          }
        } else {
          slot.connectedReverb = false;
          slot.connectedDelay = false;
        }
      }
    } catch {
      return null;
    }

    slot.inUse = true;
    slot.category = category;
    this.activeCategoryCounts.set(category, (this.activeCategoryCounts.get(category) || 0) + 1);
    return slot;
  }

  public releaseChain(slot: PooledSpatialChain, softFade = false) {
    if (!slot.inUse) return;
    slot.inUse = false;
    slot.isHrtf = false;
    const prev = this.activeCategoryCounts.get(slot.category) || 0;
    this.activeCategoryCounts.set(slot.category, Math.max(0, prev - 1));

    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const stillPlaying = slot.liveSourceCount > 0 && nowPerf < slot.activePlaybackUntilMs;

    if (softFade && stillPlaying) {
      // Explicit steal / teardown: ramp smoothly down instead of popping/disconnecting abruptly
      try {
        const t = slot.input.context.currentTime;
        slot.input.gain.cancelScheduledValues(t);
        slot.input.gain.setTargetAtTime(0.0001, t, 0.005);
        if (slot.reverbSendGain) {
          slot.reverbSendGain.gain.cancelScheduledValues(t);
          slot.reverbSendGain.gain.setTargetAtTime(0, t, 0.008);
        }
        slot.activePlaybackUntilMs = Math.min(slot.activePlaybackUntilMs, nowPerf + 24);
      } catch {
        // Ignore closed context
      }
      return;
    }

    // Normal release: silence reverb send smoothly if silent, preserve dry tail if nodes are finishing naturally
    if (!stillPlaying && slot.reverbSendGain) {
      try {
        const t = slot.reverbSendGain.context.currentTime;
        slot.reverbSendGain.gain.cancelScheduledValues(t);
        slot.reverbSendGain.gain.setValueAtTime(0, t);
      } catch {
        // Ignore closed context
      }
    }
  }

  /**
   * Cached, distance-tiered Occlusion solver:
   * - Near (< 28m): refreshed every 110ms, checks obstacles + 3-sample terrain ridge ray
   * - Mid (28–75m): refreshed every 260ms, checks obstacles + 1-sample midpoint terrain
   * - Far (> 75m): skipped (air absorption naturally handles muffling)
   */
  public computeOcclusionCached(
    listenerPos: { x: number; y: number; z: number },
    worldPos: { x: number; y: number; z: number },
    distance: number,
    obstacles: SolidObstacle[],
    terrainHeightFn: ((x: number, z: number) => number) | null,
    quality: SoundQuality,
  ): number {
    if (distance < 3.5 || quality === 'low' || distance > 95) return 0;

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastCachePruneMs > 2500) {
      this.lastCachePruneMs = nowMs;
      for (const [k, v] of this.occlusionCache.entries()) {
        if (nowMs - v.timestampMs > 1800) this.occlusionCache.delete(k);
      }
    }

    const cellSize = distance < 28 ? 6 : 12;
    const listenerCellSize = distance < 28 ? 12 : 18;
    const sx = Math.round(worldPos.x / cellSize);
    const sy = Math.round(worldPos.y / 6);
    const sz = Math.round(worldPos.z / cellSize);
    const lx = Math.round(listenerPos.x / listenerCellSize);
    const ly = Math.round(listenerPos.y / 8);
    const lz = Math.round(listenerPos.z / listenerCellSize);
    const key = `${sx},${sy},${sz}`;
    const ttlMs = distance < 28 ? 320 : 520;

    const cached = this.occlusionCache.get(key);
    if (
      cached &&
      nowMs - cached.timestampMs < ttlMs &&
      cached.lxCell === lx &&
      cached.lyCell === ly &&
      cached.lzCell === lz
    ) {
      return cached.occ;
    }

    let occ = 0;
    const dx = worldPos.x - listenerPos.x;
    const dy = worldPos.y - listenerPos.y;
    const dz = worldPos.z - listenerPos.z;
    const segLenSq = dx * dx + dz * dz;

    if (segLenSq > 1 && obstacles.length > 0) {
      const invSegLenSq = 1 / segLenSq;
      for (let i = 0; i < obstacles.length; i++) {
        const ob = obstacles[i];
        const maxReach = distance + ob.radius;
        if (Math.abs(ob.x - listenerPos.x) > maxReach || Math.abs(ob.z - listenerPos.z) > maxReach) {
          continue;
        }
        const rawT = ((ob.x - listenerPos.x) * dx + (ob.z - listenerPos.z) * dz) * invSegLenSq;
        if (rawT <= 0.05 || rawT >= 0.95) continue;
        const px = listenerPos.x + dx * rawT;
        const pz = listenerPos.z + dz * rawT;
        const ox = ob.x - px;
        const oz = ob.z - pz;
        const effRad = ob.radius * 1.02;
        const perpSq = ox * ox + oz * oz;
        if (perpSq < effRad * effRad) {
          const rayY = listenerPos.y + dy * rawT;
          const topY =
            ob.topY !== undefined
              ? ob.topY
              : (terrainHeightFn ? terrainHeightFn(ob.x, ob.z) : 0) + ob.height;
          if (rayY < topY) {
            const perp = Math.sqrt(perpSq);
            const depthRatio = Math.min(1, (ob.radius - perp) / Math.max(0.5, ob.radius));
            occ = Math.max(occ, 0.52 + depthRatio * 0.28);
            if (occ >= 0.78) break;
          }
        }
      }
    }

    if (terrainHeightFn && distance > 12) {
      const samples = distance < 42 && quality !== 'medium' ? [0.33, 0.66] : [0.5];
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        const mx = listenerPos.x + dx * s;
        const mz = listenerPos.z + dz * s;
        const midTerrainY = terrainHeightFn(mx, mz);
        const midRayY = listenerPos.y + dy * s + 1.0;
        if (midTerrainY > midRayY + 1.4) {
          occ = Math.max(occ, Math.min(0.84, (midTerrainY - midRayY) * 0.14));
        }
      }
    }

    this.occlusionCache.set(key, {
      occ,
      timestampMs: nowMs,
      lxCell: lx,
      lyCell: ly,
      lzCell: lz,
    });
    return occ;
  }

  public getStats() {
    let inUse = 0;
    let hrtfActive = 0;
    for (let i = 0; i < this.pool.length; i++) {
      if (this.pool[i].inUse) {
        inUse++;
        if (this.pool[i].isHrtf) hrtfActive++;
      }
    }
    return {
      pooledPannersInUse: inUse,
      pooledPannersTotal: this.pool.length,
      maxPoolSize: this.maxPoolSize,
      hrtfVoicesActive: hrtfActive,
      positionalAnchorsActive: this.landmarkAnchors.size,
      crowdAggregatedCount: this.crowdAggregatedCount,
    };
  }

  /**
   * Computes exact spatial verification metrics relative to the active listener camera basis
   * for automated left/right/front/back/above/below/far/occlusion testing.
   */
  public evaluateDiagnosticPoint(
    name: string,
    direction: string,
    listenerPos: { x: number; y: number; z: number },
    listenerFwd: { x: number; y: number; z: number },
    listenerUp: { x: number; y: number; z: number },
    worldPos: { x: number; y: number; z: number },
    category: SpatialSoundCategory,
    expectedPanSign: 'left' | 'right' | 'center',
    occlusion: number,
  ): SpatialDiagnosticResult {
    const cls = classifyAudioDirection(listenerPos, listenerFwd, listenerUp, worldPos);
    const dx = worldPos.x - listenerPos.x;
    const dy = worldPos.y - listenerPos.y;
    const dz = worldPos.z - listenerPos.z;
    const distance = Math.hypot(dx, dy, dz) || 0.001;

    const prof = SPATIAL_ATTENUATION_PROFILES[category];
    const band = classifyDistanceBand(distance, prof.maxDistance, prof.refDistance);
    const filterHz = computeAirAbsorptionHz(band, distance, prof.maxDistance, prof, occlusion);
    const panningModel: 'HRTF' | 'equalpower' = distance <= prof.hrtfMaxDist ? 'HRTF' : 'equalpower';

    const panOk =
      expectedPanSign === 'left'
        ? cls.dotRight < -0.5
        : expectedPanSign === 'right'
          ? cls.dotRight > 0.5
          : Math.abs(cls.dotRight) < 0.35;

    return {
      name,
      direction,
      worldOffset: { x: dx, y: dy, z: dz },
      distance: Math.round(distance * 10) / 10,
      band,
      expectedPanSign,
      computedDotRight: Math.round(cls.dotRight * 100) / 100,
      computedDotForward: Math.round(cls.dotForward * 100) / 100,
      computedDotUp: Math.round(cls.dotUp * 100) / 100,
      occlusion: Math.round(occlusion * 100) / 100,
      filterHz: Math.round(filterHz),
      panningModel,
      pass: panOk,
    };
  }

  public dispose() {
    this.landmarkAnchors.clear();
    if (this.threeListener && this.attachedCamera) {
      try {
        this.attachedCamera.remove(this.threeListener);
      } catch {
        // Ignore removal error
      }
    }
    this.attachedCamera = null;
    this.threeListener = null;

    for (let i = 0; i < this.pool.length; i++) {
      const c = this.pool[i];
      try {
        c.input.disconnect();
        c.filter?.disconnect();
        c.panner?.disconnect();
        c.stereoPanner?.disconnect();
        c.reverbSendGain?.disconnect();
      } catch {
        // Ignore already disconnected node
      }
    }
    this.pool.length = 0;
    this.activeCategoryCounts.clear();
    this.occlusionCache.clear();
    this.hasPrevCamPos = false;
  }
}
