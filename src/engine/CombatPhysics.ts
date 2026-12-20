import * as THREE from 'three';
import { ExtendedWeaponStyle } from './CharacterDatabase';
import { HeroAnimState } from './characterRig';
import { SolidObstacle } from './environment';
import { SkillEffectType } from './SkillDatabase';
import { SpatialEntry, SpatialHashGrid } from './SpatialHashGrid';
import { TerrainSystem } from './terrain';
import { HERO_EXTERNAL_FORCE_ENABLED } from './UpgradeCatalog100';

export type HitZone = 'head' | 'chest' | 'legs' | 'back' | 'overhead' | 'aoe';

export type HitSeverity = 'light' | 'medium' | 'heavy' | 'launch' | 'knockdown' | 'stun';

export type ForceType =
  | 'knockback'
  | 'knockdown'
  | 'launch'
  | 'air_juggle'
  | 'stagger'
  | 'stun'
  | 'pushback'
  | 'ground_slam'
  | 'wall_impact'
  | 'collision_reaction'
  | 'recovery';

export type PhysicsElement = 'physical' | 'fire' | 'ice' | 'lightning' | 'wind' | 'earth' | 'void';

export interface RagdollPoseOffset {
  pitch: number;
  roll: number;
  yaw: number;
  spineTwist: number;
  headSnap: number;
  kneeBuckle: number;
  hipDrop: number;
  armFlail: number;
  freezeStiff: number;
  shockJitter: number;
  knockdownFactor: number;
  getUpBlend: number;
}

export interface FootIKPose {
  leftFootY: number;
  rightFootY: number;
  bodyTiltX: number;
  bodyTiltZ: number;
  pelvisDrop: number;
}

export interface RagdollPhysicsState {
  pitch: number;
  roll: number;
  yaw: number;
  spineTwist: number;
  headSnap: number;
  kneeBuckle: number;
  hipDrop: number;
  armFlail: number;

  velPitch: number;
  velRoll: number;
  velYaw: number;
  velSpineTwist: number;
  velHeadSnap: number;
  velKneeBuckle: number;

  knockdownTimer: number;
  getUpTimer: number;
  airJuggleCount: number;
  wallImpactCooldown: number;
  freezeStiffTimer: number;
  shockJitterTimer: number;
  lastForceType: ForceType;
  lastHitZone: HitZone;
  lastSeverity: HitSeverity;
  wasLaunched: boolean;
  recoveryPending: boolean;
}

export interface HitPhysicsInput {
  attackerPos: THREE.Vector3 | null;
  attackerWeapon?: ExtendedWeaponStyle;
  victimPos: THREE.Vector3;
  victimYaw: number;
  victimGrounded: boolean;
  victimVelY: number;
  victimRadius: number;
  knockDir: THREE.Vector3;
  rawKnockForce: number;
  effect: SkillEffectType;
  element?: PhysicsElement;
  isCrit: boolean;
  isHeavySkill?: boolean;
  isAoe?: boolean;
  immortalScale?: number;
  hasPoise?: boolean;
}

export interface HitPhysicsResult {
  zone: HitZone;
  severity: HitSeverity;
  forceType: ForceType;
  impulseX: number;
  impulseY: number;
  impulseZ: number;
  hitStunDuration: number;
  animOverride: HeroAnimState | null;
  voidPull: boolean;
}

export const ZERO_RAGDOLL_POSE: RagdollPoseOffset = Object.freeze({
  pitch: 0,
  roll: 0,
  yaw: 0,
  spineTwist: 0,
  headSnap: 0,
  kneeBuckle: 0,
  hipDrop: 0,
  armFlail: 0,
  freezeStiff: 0,
  shockJitter: 0,
  knockdownFactor: 0,
  getUpBlend: 0,
});

export function resetRagdollState(r: RagdollPhysicsState): void {
  r.pitch = 0;
  r.roll = 0;
  r.yaw = 0;
  r.spineTwist = 0;
  r.headSnap = 0;
  r.kneeBuckle = 0;
  r.hipDrop = 0;
  r.armFlail = 0;
  r.velPitch = 0;
  r.velRoll = 0;
  r.velYaw = 0;
  r.velSpineTwist = 0;
  r.velHeadSnap = 0;
  r.velKneeBuckle = 0;
  r.knockdownTimer = 0;
  r.getUpTimer = 0;
  r.airJuggleCount = 0;
  r.wallImpactCooldown = 0;
  r.freezeStiffTimer = 0;
  r.shockJitterTimer = 0;
  r.wasLaunched = false;
  r.recoveryPending = false;
}

export interface WallImpactEvent {
  x: number;
  y: number;
  z: number;
  speed: number;
}

export interface GroundSlamEvent {
  x: number;
  y: number;
  z: number;
  impactSpeed: number;
}

const _queryOut: SpatialEntry<unknown>[] = [];

export function createRagdollState(): RagdollPhysicsState {
  return {
    pitch: 0,
    roll: 0,
    yaw: 0,
    spineTwist: 0,
    headSnap: 0,
    kneeBuckle: 0,
    hipDrop: 0,
    armFlail: 0,
    velPitch: 0,
    velRoll: 0,
    velYaw: 0,
    velSpineTwist: 0,
    velHeadSnap: 0,
    velKneeBuckle: 0,
    knockdownTimer: 0,
    getUpTimer: 0,
    airJuggleCount: 0,
    wallImpactCooldown: 0,
    freezeStiffTimer: 0,
    shockJitterTimer: 0,
    lastForceType: 'recovery',
    lastHitZone: 'chest',
    lastSeverity: 'light',
    wasLaunched: false,
    recoveryPending: false,
  };
}

export function mapSkillElementToPhysics(el?: string): PhysicsElement {
  switch (el) {
    case 'fire':
      return 'fire';
    case 'ice':
      return 'ice';
    case 'lightning':
      return 'lightning';
    case 'wind':
      return 'wind';
    case 'earth':
      return 'earth';
    case 'void':
    case 'shadow':
      return 'void';
    default:
      return 'physical';
  }
}

export function resolveHitZone(
  attackerPos: THREE.Vector3 | null,
  victimPos: THREE.Vector3,
  victimYaw: number,
  effect: SkillEffectType,
  isAoe: boolean,
): HitZone {
  if (isAoe || effect === 'reverseGravity') return 'aoe';
  if (!attackerPos) return 'chest';

  const dy = attackerPos.y - victimPos.y;
  if (dy > 1.75) return 'overhead';
  if (dy < -0.75) return 'legs';

  const toAttackerX = attackerPos.x - victimPos.x;
  const toAttackerZ = attackerPos.z - victimPos.z;
  const len = Math.hypot(toAttackerX, toAttackerZ);
  if (len > 0.05) {
    const fwdX = Math.sin(victimYaw);
    const fwdZ = Math.cos(victimYaw);
    const dot = (toAttackerX / len) * fwdX + (toAttackerZ / len) * fwdZ;
    if (dot < -0.38) return 'back';
  }

  // Upper strike bias for tall leaps or head-high projectiles
  if (dy > 0.55) return 'head';
  if (dy < -0.25) return 'legs';
  return Math.random() < 0.18 ? 'head' : 'chest';
}

export function applyHitPhysics(
  state: RagdollPhysicsState,
  input: HitPhysicsInput,
): HitPhysicsResult {
  const scale = input.immortalScale ?? 1.0;
  const element = input.element ?? 'physical';
  const zone = resolveHitZone(
    input.attackerPos,
    input.victimPos,
    input.victimYaw,
    input.effect,
    Boolean(input.isAoe),
  );

  // Weapon force profile
  let forceMult = 1.0;
  let launchBias = 0;
  let twistBias = 1.0;
  let pushBias = 1.0;
  switch (input.attackerWeapon) {
    case 'greatsword':
      forceMult = 1.45;
      launchBias = 4.2;
      twistBias = 1.35;
      break;
    case 'halberd':
      forceMult = 1.32;
      pushBias = 1.35;
      launchBias = 2.5;
      break;
    case 'gauntlets':
      forceMult = 1.25;
      launchBias = 3.2;
      break;
    case 'katana':
    case 'daggers':
      forceMult = 0.88;
      twistBias = 1.65;
      break;
    case 'bow':
    case 'rifle':
      forceMult = 0.72;
      pushBias = 0.9;
      break;
    case 'voidstaff':
      forceMult = 1.12;
      break;
    default:
      forceMult = 1.1;
      break;
  }

  const effectiveForce = Math.max(0.5, input.rawKnockForce * forceMult * scale);

  // Relative hit direction in victim local space (localZ > 0 means hit from front)
  const fwdX = Math.sin(input.victimYaw);
  const fwdZ = Math.cos(input.victimYaw);
  const rightX = Math.cos(input.victimYaw);
  const rightZ = -Math.sin(input.victimYaw);

  let dirX = input.knockDir.x;
  let dirZ = input.knockDir.z;
  const dLen = Math.hypot(dirX, dirZ);
  if (dLen > 0.001) {
    dirX /= dLen;
    dirZ /= dLen;
  } else {
    dirX = -fwdX;
    dirZ = -fwdZ;
  }

  // Note: knockDir points from attacker -> victim (direction victim is pushed)
  const pushFwdDot = dirX * fwdX + dirZ * fwdZ; // negative if hit from front pushing backward
  const pushRightDot = dirX * rightX + dirZ * rightZ;

  // Determine Severity & ForceType
  let severity: HitSeverity = 'light';
  let forceType: ForceType = 'stagger';
  let animOverride: HeroAnimState | null = 'hit_reaction';
  let impulseY = 0;
  let voidPull = false;

  const isAirborne = !input.victimGrounded || input.victimVelY > 0.8;

  if (input.hasPoise) {
    severity = 'light';
    forceType = 'stagger';
    animOverride = null;
    impulseY = 0;
  } else if (input.effect === 'stun' || input.effect === 'timeFreeze') {
    severity = 'stun';
    forceType = 'stun';
    animOverride = 'stun';
  } else if (input.effect === 'reverseGravity' || (input.effect === 'airborne' && !isAirborne)) {
    severity = 'launch';
    forceType = 'launch';
    impulseY = (input.effect === 'reverseGravity' ? 16.5 : 11.8) * scale;
    animOverride = 'airborne';
  } else if (isAirborne && effectiveForce >= 3.2) {
    severity = 'launch';
    forceType = 'air_juggle';
    state.airJuggleCount = Math.min(6, state.airJuggleCount + 1);
    impulseY = Math.max(6.2, 7.8 - state.airJuggleCount * 0.45) * scale;
    animOverride = 'airborne';
  } else if ((effectiveForce >= 14.5 || (input.isHeavySkill && effectiveForce >= 11.0)) && scale >= 0.6) {
    severity = 'knockdown';
    forceType = 'knockdown';
    impulseY = Math.max(3.8, launchBias * 0.7) * scale;
    state.knockdownTimer = Math.max(state.knockdownTimer, 0.52 * scale);
    state.recoveryPending = true;
    animOverride = 'knockdown';
  } else if (effectiveForce >= 8.2 || (input.isCrit && effectiveForce >= 6.0)) {
    severity = 'heavy';
    forceType = 'knockback';
    impulseY = (2.6 + launchBias * 0.35) * scale;
    animOverride = 'knockback';
  } else if (effectiveForce >= 4.2) {
    severity = 'medium';
    forceType = zone === 'chest' || pushBias > 1.15 ? 'pushback' : 'stagger';
    animOverride = 'stagger';
  } else {
    severity = 'light';
    forceType = 'stagger';
    animOverride = 'hit_reaction';
  }

  // Element Force Modifiers
  let horizMult = pushBias;
  if (element === 'fire') {
    horizMult *= 1.32;
    impulseY += 2.2 * scale;
  } else if (element === 'ice') {
    horizMult *= 0.65;
    state.freezeStiffTimer = Math.max(state.freezeStiffTimer, 1.35 * scale);
  } else if (element === 'lightning') {
    state.shockJitterTimer = Math.max(state.shockJitterTimer, 0.75);
  } else if (element === 'wind') {
    horizMult *= 1.4;
    impulseY += 3.4 * scale;
  } else if (element === 'earth') {
    impulseY += 4.2 * scale;
    if (severity === 'heavy') {
      severity = 'knockdown';
      forceType = 'knockdown';
      state.knockdownTimer = Math.max(state.knockdownTimer, 0.85 * scale);
      state.recoveryPending = true;
      animOverride = 'knockdown';
    }
  } else if (element === 'void') {
    // Singularity inward pull!
    voidPull = true;
    dirX = -dirX;
    dirZ = -dirZ;
    horizMult *= 0.85;
  }

  // Zone-specific Active Ragdoll Spring Impulses
  const impStrength = THREE.MathUtils.clamp(effectiveForce * 0.95, 2.0, 18.0) * scale;
  if (zone === 'head') {
    state.velHeadSnap -= impStrength * 2.8;
    state.velPitch -= impStrength * 1.4;
    state.velSpineTwist += pushRightDot * impStrength * 1.4;
  } else if (zone === 'back') {
    // Hit from behind -> lurch forward!
    state.velPitch += impStrength * 2.1;
    state.velHeadSnap += impStrength * 1.6;
    state.velKneeBuckle += impStrength * 0.9;
  } else if (zone === 'legs') {
    // Leg sweep -> buckle knees & drop hips
    state.velKneeBuckle += impStrength * 2.8;
    state.hipDrop = Math.max(state.hipDrop, 0.28 * scale);
    state.velPitch += impStrength * 0.7;
  } else if (zone === 'overhead') {
    state.hipDrop = Math.max(state.hipDrop, 0.34 * scale);
    state.velKneeBuckle += impStrength * 2.2;
    state.velPitch += impStrength * 1.5;
  } else if (zone === 'aoe') {
    state.velPitch += pushFwdDot * impStrength * 1.8;
    state.velRoll += pushRightDot * impStrength * 1.8;
    state.armFlail = Math.max(state.armFlail, 0.85);
  } else {
    // Chest / side torso impact
    state.velPitch += pushFwdDot * impStrength * 1.7;
    state.velRoll += pushRightDot * impStrength * 1.35;
    state.velSpineTwist += pushRightDot * impStrength * 2.3 * twistBias;
    state.velHeadSnap += pushFwdDot * impStrength * 1.3;
  }

  if (!input.hasPoise && (severity === 'launch' || forceType === 'air_juggle')) {
    state.wasLaunched = true;
    state.recoveryPending = true;
    state.armFlail = 1.0;
    state.velPitch -= 11 * scale;
    state.velYaw += (Math.random() > 0.5 ? 1 : -1) * 7.5 * scale;
  } else if (!input.hasPoise && severity === 'knockdown') {
    state.armFlail = 0.9;
  }

  state.lastForceType = forceType;
  state.lastHitZone = zone;
  state.lastSeverity = severity;

  const poiseMult = input.hasPoise ? 0.22 : 1.0;
  const impulseSpeed = effectiveForce * horizMult * 0.85 * poiseMult;
  const hitStunDuration = input.hasPoise
    ? 0
    : severity === 'knockdown'
      ? 0.55 * scale
      : severity === 'launch'
        ? 0.45 * scale
        : severity === 'heavy'
          ? 0.26 * scale
          : severity === 'medium'
            ? 0.16 * scale
            : 0.1 * scale;

  return {
    zone,
    severity,
    forceType,
    impulseX: dirX * impulseSpeed,
    impulseY,
    impulseZ: dirZ * impulseSpeed,
    hitStunDuration,
    animOverride,
    voidPull,
  };
}

const _ragdollObsOut: SpatialEntry<SolidObstacle>[] = [];

export function stepRagdollSolver(
  state: RagdollPhysicsState,
  pos: THREE.Vector3,
  vel: THREE.Vector3,
  velY: number,
  grounded: boolean,
  radius: number,
  dt: number,
  terrainHeight: number,
  obstacles: SolidObstacle[],
  arenaRadius: number,
  onWallImpact?: (ev: WallImpactEvent) => void,
  onGroundSlam?: (ev: GroundSlamEvent) => void,
  isAcrobaticActive = false,
  obstacleGrid?: SpatialHashGrid<SolidObstacle> | null,
): { newVelY: number; newGrounded: boolean; pose: RagdollPoseOffset; activeAnimOverride: HeroAnimState | null } {
  if (state.wallImpactCooldown > 0) state.wallImpactCooldown = Math.max(0, state.wallImpactCooldown - dt);
  if (state.freezeStiffTimer > 0) state.freezeStiffTimer = Math.max(0, state.freezeStiffTimer - dt);
  if (state.shockJitterTimer > 0) state.shockJitterTimer = Math.max(0, state.shockJitterTimer - dt);

  let nextVelY = velY;
  let nextGrounded = grounded;

  // 1. Ground Slam & Bounce when slammed downward or falling from launch
  if (pos.y <= terrainHeight + 0.04) {
    if (state.wasLaunched && !isAcrobaticActive && velY < -9.5) {
      onGroundSlam?.({ x: pos.x, y: terrainHeight, z: pos.z, impactSpeed: Math.abs(velY) });
      // Elastic ground bounce before brief knockdown rest
      if (Math.abs(velY) > 15.5) {
        nextVelY = Math.abs(velY) * 0.34;
        nextGrounded = false;
        state.lastForceType = 'ground_slam';
        state.knockdownTimer = Math.max(state.knockdownTimer, 0.48);
        state.velPitch += 5.5;
      } else {
        nextVelY = 0;
        nextGrounded = true;
        state.knockdownTimer = Math.max(state.knockdownTimer, 0.45);
        state.lastForceType = 'ground_slam';
      }
      state.wasLaunched = false;
      state.airJuggleCount = 0;
      state.recoveryPending = true;
    } else if (grounded) {
      state.airJuggleCount = 0;
      state.wasLaunched = false;
    }
    pos.y = Math.max(pos.y, terrainHeight);
  }

  // 2. Wall & Obstacle Impact Bounce when pushed back fast from knockback
  const horizSpeed = Math.hypot(vel.x, vel.z);
  if (!isAcrobaticActive && horizSpeed > 8.5 && state.wallImpactCooldown <= 0) {
    // Check arena boundary wall
    const distCenter = Math.hypot(pos.x, pos.z);
    if (distCenter >= arenaRadius - radius - 1.2) {
      const nx = -pos.x / Math.max(0.01, distCenter);
      const nz = -pos.z / Math.max(0.01, distCenter);
      const intoWall = -(vel.x * nx + vel.z * nz);
      if (intoWall > 7.5) {
        vel.x = nx * intoWall * 0.55;
        vel.z = nz * intoWall * 0.55;
        state.velPitch -= 8.0;
        state.knockdownTimer = Math.max(state.knockdownTimer, 0.42);
        state.recoveryPending = true;
        state.wallImpactCooldown = 0.75;
        state.lastForceType = 'wall_impact';
        onWallImpact?.({ x: pos.x, y: pos.y + 1.1, z: pos.z, speed: intoWall });
      }
    } else {
      // Check nearby solid pillars/rocks/walls using O(1) SpatialHashGrid when available
      let obsLen = obstacles.length;
      if (obstacleGrid) {
        obstacleGrid.queryRadius(pos.x, pos.z, radius + 3.5, _ragdollObsOut);
        obsLen = _ragdollObsOut.length;
      }
      for (let i = 0; i < obsLen; i++) {
        const ob = obstacleGrid ? _ragdollObsOut[i].item : obstacles[i];
        const dx = pos.x - ob.x;
        const dz = pos.z - ob.z;
        const minR = ob.radius + radius + 0.35;
        const dSq = dx * dx + dz * dz;
        if (dSq < minR * minR && dSq > 0.001) {
          const d = Math.sqrt(dSq);
          const nx = dx / d;
          const nz = dz / d;
          const intoWall = -(vel.x * nx + vel.z * nz);
          if (intoWall > 7.5) {
            vel.x = nx * intoWall * 0.55;
            vel.z = nz * intoWall * 0.55;
            state.velPitch -= 7.5;
            state.knockdownTimer = Math.max(state.knockdownTimer, 0.42);
            state.recoveryPending = true;
            state.wallImpactCooldown = 0.75;
            state.lastForceType = 'wall_impact';
            onWallImpact?.({ x: pos.x, y: pos.y + 1.1, z: pos.z, speed: intoWall });
            break;
          }
        }
      }
    }
  }

  // 3. Knockdown -> Smooth Get-Up Recovery State Machine
  let activeAnimOverride: HeroAnimState | null = null;
  let knockdownFactor = 0;
  let getUpBlend = 0;

  if (state.knockdownTimer > 0 && nextGrounded && !isAcrobaticActive) {
    state.knockdownTimer = Math.max(0, state.knockdownTimer - dt);
    knockdownFactor = 1.0;
    activeAnimOverride = 'knockdown';
    if (state.knockdownTimer <= 0 && state.recoveryPending) {
      state.getUpTimer = 0.26;
      state.recoveryPending = false;
      state.lastForceType = 'recovery';
    }
  } else if (state.getUpTimer > 0 && !isAcrobaticActive) {
    state.getUpTimer = Math.max(0, state.getUpTimer - dt);
    getUpBlend = state.getUpTimer / 0.26;
    activeAnimOverride = 'get_up';
  } else if (!nextGrounded && state.wasLaunched && !isAcrobaticActive) {
    activeAnimOverride = 'airborne';
  }

  // 4. Damped Spring Solver for Body Segment Offsets
  const stiffness = state.freezeStiffTimer > 0 ? 42 : 95;
  const damping = state.freezeStiffTimer > 0 ? 18 : 11.5;

  const stepSpring = (val: number, v: number): [number, number] => {
    const accel = -stiffness * val - damping * v;
    const nv = v + accel * dt;
    const nVal = THREE.MathUtils.clamp(val + nv * dt, -1.35, 1.35);
    return [nVal, nv];
  };

  [state.pitch, state.velPitch] = stepSpring(state.pitch, state.velPitch);
  [state.roll, state.velRoll] = stepSpring(state.roll, state.velRoll);
  [state.yaw, state.velYaw] = stepSpring(state.yaw, state.velYaw);
  [state.spineTwist, state.velSpineTwist] = stepSpring(state.spineTwist, state.velSpineTwist);
  [state.headSnap, state.velHeadSnap] = stepSpring(state.headSnap, state.velHeadSnap);
  [state.kneeBuckle, state.velKneeBuckle] = stepSpring(state.kneeBuckle, state.velKneeBuckle);

  state.hipDrop = THREE.MathUtils.damp(state.hipDrop, 0, 9, dt);
  state.armFlail = THREE.MathUtils.damp(state.armFlail, 0, 7, dt);

  const shockJitter =
    state.shockJitterTimer > 0 ? Math.sin(performance.now() * 0.095) * 0.14 : 0;

  return {
    newVelY: nextVelY,
    newGrounded: nextGrounded,
    activeAnimOverride,
    pose: {
      pitch: state.pitch,
      roll: state.roll + shockJitter * 0.5,
      yaw: state.yaw,
      spineTwist: state.spineTwist + shockJitter,
      headSnap: state.headSnap + shockJitter * 0.8,
      kneeBuckle: Math.max(0, state.kneeBuckle),
      hipDrop: state.hipDrop,
      armFlail: state.armFlail,
      freezeStiff: state.freezeStiffTimer > 0 ? 1 : 0,
      shockJitter,
      knockdownFactor,
      getUpBlend,
    },
  };
}

/**
 * Queries terrain heights under both left & right boots to eliminate slope clipping/floating.
 */
export function computeFootPlacementIK(
  pos: THREE.Vector3,
  yaw: number,
  speedHoriz: number,
  grounded: boolean,
  terrain: TerrainSystem,
): FootIKPose {
  if (!grounded) {
    return { leftFootY: 0, rightFootY: 0, bodyTiltX: 0, bodyTiltZ: 0, pelvisDrop: 0 };
  }
  const fwdX = Math.sin(yaw);
  const fwdZ = Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);

  const centerH = pos.y;
  const leftH = terrain.getHeightAt(pos.x - rightX * 0.18, pos.z - rightZ * 0.18);
  const rightH = terrain.getHeightAt(pos.x + rightX * 0.18, pos.z + rightZ * 0.18);
  const frontH = terrain.getHeightAt(pos.x + fwdX * 0.45, pos.z + fwdZ * 0.45);
  const backH = terrain.getHeightAt(pos.x - fwdX * 0.45, pos.z - fwdZ * 0.45);

  const leftDelta = THREE.MathUtils.clamp(leftH - centerH, -0.32, 0.32);
  const rightDelta = THREE.MathUtils.clamp(rightH - centerH, -0.32, 0.32);
  const lowerFoot = Math.min(leftDelta, rightDelta);
  const pelvisDrop = THREE.MathUtils.clamp(-lowerFoot * 0.55, 0, 0.24);

  const speedScale = speedHoriz > 1 ? 0.45 : 0.75;
  const bodyTiltX = THREE.MathUtils.clamp(Math.atan2(frontH - backH, 0.9) * speedScale * -0.45, -0.25, 0.25);
  const bodyTiltZ = THREE.MathUtils.clamp(Math.atan2(rightH - leftH, 0.36) * 0.35, -0.22, 0.22);

  return {
    leftFootY: leftDelta,
    rightFootY: rightDelta,
    bodyTiltX,
    bodyTiltZ,
    pelvisDrop,
  };
}

export interface CollidableFighter {
  id: string;
  dead: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  radius: number;
  ragdoll?: RagdollPhysicsState;
}

/**
 * O(1) per-unit Fighter-to-Fighter elastic push & ragdoll collision transfer using SpatialHashGrid.
 */
export function resolveFighterCollisions<T extends CollidableFighter>(
  fighters: T[],
  grid: SpatialHashGrid<T>,
  skipMomentumTransfer = !HERO_EXTERNAL_FORCE_ENABLED,
): number {
  grid.clear();
  for (let i = 0; i < fighters.length; i++) {
    const f = fighters[i];
    if (f.dead) continue;
    grid.insert(f.id, f.pos.x, f.pos.z, f.radius, f);
  }

  let collisionPairs = 0;
  for (let i = 0; i < fighters.length; i++) {
    const a = fighters[i];
    if (a.dead) continue;
    const neighbors = grid.queryRadius(a.pos.x, a.pos.z, a.radius * 2.2, _queryOut as SpatialEntry<T>[]);
    for (let j = 0; j < neighbors.length; j++) {
      const b = neighbors[j].item;
      if (b.id <= a.id || b.dead) continue;
      const dy = Math.abs(a.pos.y - b.pos.y);
      if (dy > 2.2) continue;
      const dx = b.pos.x - a.pos.x;
      const dz = b.pos.z - a.pos.z;
      const minD = a.radius + b.radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 0.0001) {
        collisionPairs++;
        const d = Math.sqrt(dSq);
        const nx = dx / d;
        const nz = dz / d;
        const overlap = (minD - d) * 0.5;
        a.pos.x -= nx * overlap;
        a.pos.z -= nz * overlap;
        b.pos.x += nx * overlap;
        b.pos.z += nz * overlap;

        // Transfer kinetic knockback only when external Hero collision momentum is enabled
        if (!skipMomentumTransfer) {
          const relVx = a.vel.x - b.vel.x;
          const relVz = a.vel.z - b.vel.z;
          const impact = relVx * nx + relVz * nz;
          if (impact > 4.2) {
            b.vel.x += nx * impact * 0.48;
            b.vel.z += nz * impact * 0.48;
            a.vel.x -= nx * impact * 0.28;
            a.vel.z -= nz * impact * 0.28;
            if (b.ragdoll) {
              b.ragdoll.velPitch -= impact * 0.8;
              b.ragdoll.lastForceType = 'collision_reaction';
            }
            if (a.ragdoll) {
              a.ragdoll.velPitch += impact * 0.5;
              a.ragdoll.lastForceType = 'collision_reaction';
            }
          }
        }
      }
    }
  }
  return collisionPairs;
}
