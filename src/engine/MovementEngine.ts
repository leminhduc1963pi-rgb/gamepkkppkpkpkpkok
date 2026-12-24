import * as THREE from 'three';
import { HeroAnimState } from './characterRig';
import { SolidObstacle } from './environment';
import { getMovementSkillsForArchetype, getArchetypeProfile } from './MovementCatalog200';
import {
  MOVEMENT_CATEGORIES,
  MovementArchetypeId,
  MovementAudioKind,
  MovementCategoryId,
  MovementPhysicsProfile,
  MovementSkillDefinition,
} from './MovementCore';
import type { MovementAudioAction } from './AudioTypes';
import { TerrainSystem, WATER_LEVEL } from './terrain';
import { SpatialEntry, SpatialHashGrid } from './SpatialHashGrid';
import { ENGINE_TUNING_100 } from './UpgradeCatalog100';
import { VfxSystem } from './vfx';

export interface FighterMovementState {
  archetypeId: MovementArchetypeId;
  profile: MovementPhysicsProfile;
  skills: MovementSkillDefinition[];
  cooldowns: Float32Array;

  // 3D Velocity & Momentum
  vx: number;
  vy: number;
  vz: number;
  speedHoriz: number;
  turnLean: number;
  slopePitch: number;
  prevYaw: number;

  // Ground / Air / Multi-jump
  grounded: boolean;
  wasAirborne: boolean;
  jumpCount: number;
  coyoteTimer: number;
  landingTimer: number;

  // Active Movement Mode Timers
  isFlying: boolean;
  flightBurstTimer: number;
  hoverTimer: number;
  superSpeedTimer: number;
  slideTimer: number;
  wallRunTimer: number;
  wallNormalX: number;
  wallNormalZ: number;
  parkourTimer: number;
  aerialSpinTimer: number;
  spiralTimer: number;
  spiralRadius: number;
  spiralRpm: number;
  spiralPhase: number;
  waterRunTimer: number;
  isWaterRunning: boolean;
  waterStepAccum: number;
  worldTravelTimer: number;
  godModeTimer: number;

  // Meteor Drop State
  meteorPhase: 'none' | 'ascend' | 'dive';
  meteorTimer: number;
  meteorImpactRadius: number;
  meteorDamageMult: number;
  meteorColor: number;

  // Grappling Hook State
  grappleActive: boolean;
  grappleTimer: number;
  grappleTarget: THREE.Vector3;
  grappleColor: number;

  // Shadow Movement Anchor
  shadowAnchorSet: boolean;
  shadowAnchorPos: THREE.Vector3;
  shadowTimer: number;

  // Pursuit Chase System
  pursuitActive: boolean;
  pursuitTimer: number;
  pursuitOrbitAngle: number;
  pursuitModeLabel: string;
  lockedTargetId: string | null;

  // Combo Engine
  comboChain: MovementCategoryId[];
  comboTimer: number;
  comboBanner: string | null;
  comboBannerTimer: number;
  lastCategory: MovementCategoryId | null;

  // Active Feedback
  activeSkillId: string | null;
  activeSkillName: string;
  activeSkillColor: number;
  activeAnimOverride: HeroAnimState | null;
  activeAnimOverrideTimer: number;
  afterimageAccum: number;
  flightTrailAccum: number;
  flightAudioAccum: number;
  speedAudioAccum: number;
}

export type SupermanSkillId =
  | 'SUPER_DASH'
  | 'SKY_ROCKET'
  | 'HYPER_FLIGHT'
  | 'FLASH_BLINK'
  | 'METEOR_DIVE'
  | 'PHANTOM_LEAP'
  | 'SONIC_EVADE'
  | 'TURBO_SLIDE'
  | 'AERIAL_CONTROL'
  | 'GODSPEED_CHARGE';

export interface SupermanSkillSpec {
  id: SupermanSkillId;
  nameVi: string;
  hotkey: string;
  category: MovementCategoryId;
  cooldownSec: number;
  descriptionVi: string;
}

export const SUPERMAN_10_SKILLS: SupermanSkillSpec[] = [
  { id: 'SUPER_DASH', nameVi: 'Siêu Bứt Tốc', hotkey: '=', category: 'super_speed', cooldownSec: 0.4, descriptionVi: 'Bứt tốc siêu thanh mặt đất & không trung' },
  { id: 'SKY_ROCKET', nameVi: 'Tiễn Không Vọt Trời', hotkey: 'Space', category: 'super_jump', cooldownSec: 0.35, descriptionVi: 'Phóng vọt thẳng lên tầng mây với sóng xung kích' },
  { id: 'HYPER_FLIGHT', nameVi: 'Siêu Phi Hành', hotkey: 'X', category: 'free_flight', cooldownSec: 0.2, descriptionVi: 'Bay tự do tốc độ cao định hướng chuẩn xác' },
  { id: 'FLASH_BLINK', nameVi: 'Thuấn Di Tia Chớp', hotkey: 'P', category: 'teleport_dash', cooldownSec: 0.45, descriptionVi: 'Dịch chuyển lướt chớp 32m không xuyên tường' },
  { id: 'METEOR_DIVE', nameVi: 'Thiên Thạch Giáng', hotkey: 'O', category: 'meteor_drop', cooldownSec: 0.7, descriptionVi: 'Bổ nhào từ trên cao nổ địa chấn diện rộng' },
  { id: 'PHANTOM_LEAP', nameVi: 'Ảo Ảnh Đằng Không', hotkey: ',', category: 'parkour_master', cooldownSec: 0.35, descriptionVi: 'Bật nhảy vượt địa hình + vọt không trung' },
  { id: 'SONIC_EVADE', nameVi: 'Siêu Âm Né Đòn', hotkey: 'Shift', category: 'lightning_dash', cooldownSec: 0.35, descriptionVi: 'Lướt sấm sét né đòn kèm tàn ảnh tốc độ' },
  { id: 'TURBO_SLIDE', nameVi: 'Siêu Trượt Phản Lực', hotkey: 'Z', category: 'hyper_slide', cooldownSec: 0.3, descriptionVi: 'Trượt tốc độ cao xuyên địa hình dốc' },
  { id: 'AERIAL_CONTROL', nameVi: 'Khống Chế Không Trung', hotkey: '.', category: 'hover_control', cooldownSec: 0.3, descriptionVi: 'Lơ lửng ổn định, đảo góc 3D & không chiến' },
  { id: 'GODSPEED_CHARGE', nameVi: 'Thần Tốc Bộc Phát', hotkey: '0', category: 'god_movement', cooldownSec: 1.25, descriptionVi: 'Kích hoạt cực hạn thần tốc + hào quang vàng' },
];

export interface MovementTargetHint {
  id: string;
  name: string;
  pos: THREE.Vector3;
  velX?: number;
  velZ?: number;
  radius: number;
}

export interface MovementStepInput {
  moveX: number; // normalized desired world X direction
  moveZ: number; // normalized desired world Z direction
  hasInput: boolean;
  sprintHeld: boolean;
  ascendHeld: boolean;
  descendHeld: boolean;
  faceTargetYaw?: number; // optional facing lock during combat strafe (prevents yaw fighting)
}

export interface MovementHooks {
  onPlaySfx?: (kind: MovementAudioKind, pos: THREE.Vector3) => void;
  onPlayMovementAction?: (action: MovementAudioAction, pos: THREE.Vector3) => void;
  onCameraShake?: (intensity: number, duration: number) => void;
  onComboTrigger?: (label: string, colorHex: number, pos: THREE.Vector3) => void;
  onAoeImpact?: (pos: THREE.Vector3, radius: number, damageMult: number, colorHex: number) => void;
  onTeleportEffect?: (from: THREE.Vector3, to: THREE.Vector3, colorHex: number) => void;
}

export class MovementEngine {
  private readonly _tmpPos = new THREE.Vector3();
  private readonly _tmpTo = new THREE.Vector3();
  private readonly _prevTargetPos = new Map<string, { x: number; y: number; z: number }>();
  private readonly _obsQueryOut: SpatialEntry<SolidObstacle>[] = [];
  private obstacleGrid: SpatialHashGrid<SolidObstacle> | null = null;

  constructor(
    private readonly terrain: TerrainSystem,
    private readonly vfx: VfxSystem,
    private readonly hooks: MovementHooks = {},
  ) {}

  public setObstacleGrid(grid: SpatialHashGrid<SolidObstacle> | null) {
    this.obstacleGrid = grid;
  }

  public createState(archetypeId: MovementArchetypeId): FighterMovementState {
    const profile = getArchetypeProfile(archetypeId);
    const skills = getMovementSkillsForArchetype(archetypeId);
    return {
      archetypeId,
      profile,
      skills,
      cooldowns: new Float32Array(skills.length),
      vx: 0,
      vy: 0,
      vz: 0,
      speedHoriz: 0,
      turnLean: 0,
      slopePitch: 0,
      prevYaw: 0,
      grounded: true,
      wasAirborne: false,
      jumpCount: 0,
      coyoteTimer: 0,
      landingTimer: 0,
      isFlying: false,
      flightBurstTimer: 0,
      hoverTimer: 0,
      superSpeedTimer: 0,
      slideTimer: 0,
      wallRunTimer: 0,
      wallNormalX: 0,
      wallNormalZ: 1,
      parkourTimer: 0,
      aerialSpinTimer: 0,
      spiralTimer: 0,
      spiralRadius: 3.5,
      spiralRpm: 1.8,
      spiralPhase: 0,
      waterRunTimer: 0,
      isWaterRunning: false,
      waterStepAccum: 0,
      worldTravelTimer: 0,
      godModeTimer: 0,
      meteorPhase: 'none',
      meteorTimer: 0,
      meteorImpactRadius: 8,
      meteorDamageMult: 1.2,
      meteorColor: profile.accentColorHex,
      grappleActive: false,
      grappleTimer: 0,
      grappleTarget: new THREE.Vector3(),
      grappleColor: profile.accentColorHex,
      shadowAnchorSet: false,
      shadowAnchorPos: new THREE.Vector3(),
      shadowTimer: 0,
      pursuitActive: false,
      pursuitTimer: 0,
      pursuitOrbitAngle: 0,
      pursuitModeLabel: 'Sẵn sàng',
      lockedTargetId: null,
      comboChain: [],
      comboTimer: 0,
      comboBanner: null,
      comboBannerTimer: 0,
      lastCategory: null,
      activeSkillId: null,
      activeSkillName: 'Sẵn sàng',
      activeSkillColor: profile.accentColorHex,
      activeAnimOverride: null,
      activeAnimOverrideTimer: 0,
      afterimageAccum: 0,
      flightTrailAccum: 0,
      flightAudioAccum: 0,
      speedAudioAccum: 0,
    };
  }

  public switchArchetype(state: FighterMovementState, archetypeId: MovementArchetypeId) {
    state.archetypeId = archetypeId;
    state.profile = getArchetypeProfile(archetypeId);
    state.skills = getMovementSkillsForArchetype(archetypeId);
    state.cooldowns = new Float32Array(state.skills.length);
    state.activeSkillColor = state.profile.accentColorHex;
  }

  private registerComboStep(state: FighterMovementState, category: MovementCategoryId, pos: THREE.Vector3, colorHex: number) {
    const prev = state.lastCategory;
    let comboText: string | null = null;

    if (state.comboTimer > 0 && prev && prev !== category) {
      if ((prev === 'super_speed' || prev === 'hyper_slide') && (category === 'super_jump' || category === 'multi_jump')) {
        comboText = 'COMBO: SIÊU BẬT NHẢY!';
        state.vy += 4.2;
      } else if ((prev === 'super_jump' || prev === 'multi_jump') && category === 'free_flight') {
        comboText = 'COMBO: PHI THIÊN LIÊN HOÀN!';
        state.superSpeedTimer = Math.max(state.superSpeedTimer, 2.0);
      } else if (prev === 'free_flight' && category === 'spiral_flight') {
        comboText = 'COMBO: BÃO XOẮN KHÔNG TRUNG!';
      } else if (prev === 'free_flight' && (category === 'lightning_dash' || category === 'teleport_dash')) {
        comboText = 'COMBO: KHÔNG TRUNG THUẤN THIỂM!';
      } else if (prev === 'wall_run' && (category === 'super_jump' || category === 'multi_jump')) {
        comboText = 'COMBO: BÍCH HỔ ĐẰNG KHÔNG!';
        state.vx += state.wallNormalX * 11;
        state.vz += state.wallNormalZ * 11;
      } else if (prev === 'hyper_slide' && category === 'super_speed') {
        comboText = 'COMBO: TRƯỢT PHÁ ÂM THANH!';
      } else if (prev === 'teleport_dash' && (category === 'aerial_spin' || category === 'meteor_drop')) {
        comboText = 'COMBO: THUẤN DI KHÔNG KÍCH!';
      } else if ((prev === 'hunter_pursuit' || prev === 'aerial_chase') && category === 'free_flight') {
        comboText = 'COMBO: TRUY SÁT TRÊN MÂY!';
      } else if (prev === 'meteor_drop' && category === 'super_speed') {
        comboText = 'COMBO: TIẾP ĐẤT BỨT PHÁ!';
      } else if (prev === 'grappling_hook' && (category === 'super_jump' || category === 'free_flight')) {
        comboText = 'COMBO: MÓC KÉO VƯỢT THÀNH!';
      } else {
        const meta = MOVEMENT_CATEGORIES.find((m) => m.id === category);
        if (meta) comboText = `LIÊN HOÀN: ${meta.nameVi.toUpperCase()}!`;
      }

      // Reduce cooldowns by 18% on valid movement combo without cluttering screen text
      for (let i = 0; i < state.cooldowns.length; i++) {
        state.cooldowns[i] *= 0.82;
      }
      void comboText;
      state.comboBanner = null;
      state.comboBannerTimer = 0;
    }

    state.lastCategory = category;
    state.comboTimer = 3.2;
    state.comboChain = [...state.comboChain.slice(-4), category];
  }

  public executeMovementSkill(
    state: FighterMovementState,
    categoryOrId: MovementCategoryId | number | string,
    pos: THREE.Vector3,
    yawRef: { yaw: number },
    obstacles: SolidObstacle[],
    targetHint: MovementTargetHint | null = null,
    ignoreCooldown = false,
  ): MovementSkillDefinition | null {
    let skill: MovementSkillDefinition | undefined;
    if (typeof categoryOrId === 'number') {
      skill = state.skills[Math.max(0, Math.min(state.skills.length - 1, categoryOrId))];
    } else if (categoryOrId.startsWith('MV-')) {
      skill = state.skills.find((s) => s.id === categoryOrId);
    } else {
      skill = state.skills.find((s) => s.categoryId === categoryOrId);
    }
    if (!skill) return null;

    const cdIdx = skill.categoryIndex;
    if (!ignoreCooldown && state.cooldowns[cdIdx] > 0) return null;

    const cdMult = state.godModeTimer > 0 ? 0.35 : 0.65;
    state.cooldowns[cdIdx] = skill.cooldown * cdMult;
    state.activeSkillId = skill.id;
    state.activeSkillName = skill.name;
    state.activeSkillColor = skill.vfxColorHex;
    state.activeAnimOverride = skill.animState;
    state.activeAnimOverrideTimer = Math.min(1.4, Math.max(0.38, skill.duration * 0.45));

    const fwdX = Math.sin(yawRef.yaw);
    const fwdZ = Math.cos(yawRef.yaw);

    if (targetHint && (skill.behavior === 'pursuit_lock' || skill.behavior === 'aerial_chase' || skill.behavior === 'grapple')) {
      const dx = targetHint.pos.x - pos.x;
      const dz = targetHint.pos.z - pos.z;
      if (dx * dx + dz * dz > 0.04) {
        const tYaw = Math.atan2(dx, dz);
        let dYaw = tYaw - yawRef.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        yawRef.yaw += dYaw * 0.3;
      }
    }

    const dirX = Math.sin(yawRef.yaw);
    const dirZ = Math.cos(yawRef.yaw);

    switch (skill.behavior) {
      case 'speed_burst': {
        state.superSpeedTimer = Math.max(state.superSpeedTimer, skill.duration);
        state.vx += dirX * skill.impulseForward;
        state.vz += dirZ * skill.impulseForward;
        this.vfx.spawnShockwave(pos.x, pos.y + 0.2, pos.z, skill.vfxColorHex, 0.4, 4.8, 0.36);
        this.vfx.spawnBurst(pos.x, pos.y + 0.8, pos.z, skill.vfxColorHex, 14, 7.5, 0.8);
        break;
      }
      case 'flight_toggle': {
        state.isFlying = !state.isFlying;
        state.flightBurstTimer = 0;
        if (state.isFlying) {
          state.grounded = false;
          state.vy = Math.max(state.vy, skill.impulseUp * 1.28);
          state.vx += dirX * 13;
          state.vz += dirZ * 13;
          state.spiralTimer = Math.max(state.spiralTimer, 0.72);
          state.spiralRadius = Math.max(state.spiralRadius, 2.8);
          state.spiralRpm = 0.75;
          state.activeAnimOverride = 'spiral_flight';
          state.activeAnimOverrideTimer = 0.72;
          this.vfx.spawnMagicCircle(pos.x, pos.y, pos.z, skill.vfxColorHex, 3.6, 0.75);
          this.vfx.spawnShockwave(pos.x, pos.y + 0.2, pos.z, skill.vfxColorHex, 0.3, 4.5, 0.4);
          this.vfx.spawnVortex(pos.x, pos.y, pos.z, skill.vfxColorHex, 2.6, 7.5, 0.7);
        } else {
          state.activeAnimOverride = 'landing';
          state.activeAnimOverrideTimer = 0.28;
        }
        break;
      }
      case 'super_jump': {
        state.isFlying = false;
        state.flightBurstTimer = 0;
        state.grounded = false;
        state.vy = skill.impulseUp;
        state.vx += dirX * skill.impulseForward;
        state.vz += dirZ * skill.impulseForward;
        state.jumpCount = 1;
        this.vfx.spawnShockwave(pos.x, pos.y + 0.08, pos.z, skill.vfxColorHex, 0.5, 5.4, 0.42);
        this.vfx.spawnDebrisDust(pos.x, pos.y, pos.z, 3.2, 8);
        break;
      }
      case 'multi_jump': {
        if (state.jumpCount < state.profile.maxJumps || ignoreCooldown) {
          state.grounded = false;
          state.isFlying = false;
          state.jumpCount = Math.min(state.profile.maxJumps, state.jumpCount + 1);
          state.vy = skill.impulseUp * (0.94 + state.jumpCount * 0.06);
          state.vx += dirX * skill.impulseForward;
          state.vz += dirZ * skill.impulseForward;
          state.activeAnimOverride = state.jumpCount >= 3 ? 'triple_jump' : 'double_jump';
          state.activeAnimOverrideTimer = 0.48;
          this.vfx.spawnShockwave(pos.x, pos.y + 0.1, pos.z, skill.vfxColorHex, 0.3, 3.2, 0.32);
          this.vfx.spawnMagicCircle(pos.x, pos.y, pos.z, skill.vfxColorHex, 2.2, 0.5);
        }
        break;
      }
      case 'parkour_vault': {
        state.parkourTimer = skill.duration;
        state.grounded = false;
        state.vy = skill.impulseUp;
        state.vx += dirX * skill.impulseForward;
        state.vz += dirZ * skill.impulseForward;
        this.vfx.spawnBurst(pos.x, pos.y + 0.7, pos.z, skill.vfxColorHex, 10, 6.2, 0.7);
        break;
      }
      case 'teleport': {
        // Continuous high-speed winged blitz dash (NO Xuyên Không / NO instant warp)
        let dashDirX = dirX;
        let dashDirZ = dirZ;
        if (targetHint && Math.hypot(targetHint.pos.x - pos.x, targetHint.pos.z - pos.z) <= skill.range * 1.45) {
          const tDirX = targetHint.pos.x - pos.x;
          const tDirZ = targetHint.pos.z - pos.z;
          const tLen = Math.max(0.1, Math.hypot(tDirX, tDirZ));
          dashDirX = tDirX / tLen;
          dashDirZ = tDirZ / tLen;
          const tYaw = Math.atan2(dashDirX, dashDirZ);
          let dYaw = tYaw - yawRef.yaw;
          while (dYaw > Math.PI) dYaw -= Math.PI * 2;
          while (dYaw < -Math.PI) dYaw += Math.PI * 2;
          yawRef.yaw += dYaw * 0.3;
        }
        state.superSpeedTimer = Math.max(state.superSpeedTimer, 0.85);
        state.flightBurstTimer = Math.max(state.flightBurstTimer, 0.65);
        const burstSpd = Math.max(50, skill.impulseForward * 1.15);
        state.vx = dashDirX * burstSpd;
        state.vz = dashDirZ * burstSpd;
        state.vy = Math.max(state.vy, 5.2);
        this.vfx.spawnAfterimage(pos.x, pos.y, pos.z, yawRef.yaw, skill.vfxColorHex);
        this.vfx.spawnBeamStreak(
          pos.x,
          pos.y + 1.1,
          pos.z,
          pos.x + dashDirX * 16,
          pos.y + 1.3,
          pos.z + dashDirZ * 16,
          skill.vfxColorHex,
          1.35,
          0.3,
        );
        this.vfx.spawnShockwave(pos.x, pos.y + 0.15, pos.z, skill.vfxColorHex, 0.35, 4.4, 0.36);
        break;
      }
      case 'slide': {
        state.slideTimer = skill.duration;
        state.vx = dirX * Math.max(state.profile.slideSpeed * 1.3, skill.impulseForward);
        state.vz = dirZ * Math.max(state.profile.slideSpeed * 1.3, skill.impulseForward);
        this.vfx.spawnAfterimage(pos.x, pos.y, pos.z, yawRef.yaw, skill.vfxColorHex);
        this.vfx.spawnDebrisDust(pos.x, pos.y, pos.z, 2.6, 6);
        break;
      }
      case 'aerial_spin': {
        state.aerialSpinTimer = skill.duration;
        state.grounded = false;
        state.vy = Math.max(state.vy, skill.impulseUp);
        state.vx += dirX * skill.impulseForward;
        state.vz += dirZ * skill.impulseForward;
        this.vfx.spawnSlashArc(pos.x, pos.y + 1.0, pos.z, yawRef.yaw, 0, skill.vfxColorHex, 1.4, 4.4, 18, 0.38);
        if (skill.aoeImpactRadius > 0) {
          this.hooks.onAoeImpact?.(pos, skill.aoeImpactRadius, skill.aoeDamageMult, skill.vfxColorHex);
        }
        break;
      }
      case 'grapple': {
        // Search tall obstacle or enemy target within range
        let bestScore = -Infinity;
        let gx = pos.x + dirX * (skill.range * 0.65);
        let gz = pos.z + dirZ * (skill.range * 0.65);
        let gy = this.terrain.getHeightAt(gx, gz) + 9.0;

        if (targetHint) {
          const d = Math.hypot(targetHint.pos.x - pos.x, targetHint.pos.z - pos.z);
          if (d <= skill.range && d > 3) {
            gx = targetHint.pos.x;
            gy = targetHint.pos.y + 2.4;
            gz = targetHint.pos.z;
            bestScore = 1000;
          }
        }
        if (this.obstacleGrid) {
          this.obstacleGrid.queryRadius(pos.x, pos.z, skill.range, this._obsQueryOut);
          for (let i = 0; i < this._obsQueryOut.length; i++) {
            const ob = this._obsQueryOut[i].item;
            const dx = ob.x - pos.x;
            const dz = ob.z - pos.z;
            const d = Math.hypot(dx, dz);
            if (d < 5 || d > skill.range || ob.height < 3.0) continue;
            const align = (dx * fwdX + dz * fwdZ) / d;
            const score = align * 40 + ob.height * 2 - d * 0.35;
            if (score > bestScore) {
              bestScore = score;
              gx = ob.x;
              gz = ob.z;
              const obTop = ob.topY ?? (ob.topY = this.terrain.getHeightAt(ob.x, ob.z) + ob.height);
              gy = obTop - ob.height * 0.15;
            }
          }
        } else {
          for (let i = 0; i < obstacles.length; i++) {
            const ob = obstacles[i];
            const dx = ob.x - pos.x;
            const dz = ob.z - pos.z;
            const dSq = dx * dx + dz * dz;
            if (dSq < 25 || dSq > skill.range * skill.range || ob.height < 3.0) continue;
            const d = Math.sqrt(dSq);
            const align = (dx * fwdX + dz * fwdZ) / d;
            const score = align * 40 + ob.height * 2 - d * 0.35;
            if (score > bestScore) {
              bestScore = score;
              gx = ob.x;
              gz = ob.z;
              const obTop = ob.topY ?? (ob.topY = this.terrain.getHeightAt(ob.x, ob.z) + ob.height);
              gy = obTop - ob.height * 0.15;
            }
          }
        }
        state.grappleActive = true;
        state.grappleTimer = skill.duration;
        state.grappleTarget.set(gx, gy, gz);
        state.grappleColor = skill.vfxColorHex;
        state.grounded = false;
        this.vfx.spawnBeamStreak(pos.x, pos.y + 1.3, pos.z, gx, gy, gz, skill.vfxColorHex, 0.75, 0.38);
        this.vfx.spawnBurst(gx, gy, gz, skill.vfxColorHex, 10, 5.5, 0.55);
        break;
      }
      case 'lightning_dash': {
        state.superSpeedTimer = Math.max(state.superSpeedTimer, 1.4);
        state.vx = dirX * skill.impulseForward * 1.45;
        state.vz = dirZ * skill.impulseForward * 1.45;
        state.vy = Math.max(state.vy, 3.2);
        this.vfx.spawnAfterimage(pos.x, pos.y, pos.z, yawRef.yaw, skill.vfxColorHex);
        this.vfx.spawnBeamStreak(
          pos.x,
          pos.y + 1.1,
          pos.z,
          pos.x + dirX * 14,
          pos.y + 1.2,
          pos.z + dirZ * 14,
          skill.vfxColorHex,
          1.4,
          0.32,
        );
        this.vfx.spawnLightningBolt(pos.x + dirX * 4, pos.y, pos.z + dirZ * 4, skill.vfxColorHex);
        break;
      }
      case 'wall_run': {
        state.wallRunTimer = skill.duration;
        state.grounded = false;
        state.vy = Math.max(state.vy, skill.impulseUp);
        state.vx += dirX * skill.impulseForward;
        state.vz += dirZ * skill.impulseForward;
        this.vfx.spawnBurst(pos.x, pos.y + 0.6, pos.z, skill.vfxColorHex, 10, 5.0, 0.7);
        break;
      }
      case 'meteor_drop': {
        state.isFlying = false;
        state.grounded = false;
        state.meteorPhase = 'ascend';
        state.meteorTimer = 0.28;
        state.meteorImpactRadius = skill.aoeImpactRadius || 9;
        state.meteorDamageMult = skill.aoeDamageMult || 1.4;
        state.meteorColor = skill.vfxColorHex;
        state.vy = Math.max(state.vy, skill.impulseUp);
        state.vx += dirX * 6;
        state.vz += dirZ * 6;
        this.vfx.spawnShockwave(pos.x, pos.y + 0.2, pos.z, skill.vfxColorHex, 0.3, 4.0, 0.35);
        break;
      }
      case 'hover': {
        state.isFlying = true;
        state.hoverTimer = skill.duration;
        state.grounded = false;
        state.vy = Math.max(2.5, skill.impulseUp);
        state.vx *= 0.35;
        state.vz *= 0.35;
        this.vfx.spawnMagicCircle(pos.x, pos.y - 0.1, pos.z, skill.vfxColorHex, 2.8, 0.9);
        break;
      }
      case 'water_run': {
        state.waterRunTimer = skill.duration;
        state.superSpeedTimer = Math.max(state.superSpeedTimer, skill.duration * 0.65);
        state.vx += dirX * skill.impulseForward;
        state.vz += dirZ * skill.impulseForward;
        this.vfx.spawnShockwave(pos.x, Math.max(pos.y, WATER_LEVEL) + 0.06, pos.z, 0x38bdf8, 0.3, 4.2, 0.38);
        break;
      }
      case 'spiral_flight': {
        state.isFlying = true;
        state.flightBurstTimer = Math.max(state.flightBurstTimer, Math.min(3.2, skill.duration * 0.7));
        state.grounded = false;
        state.spiralTimer = Math.min(2.6, skill.duration * 0.65);
        state.spiralRadius = Math.min(3.6, skill.spiralRadius || 3.2);
        state.spiralRpm = Math.min(0.85, (skill.spiralRpm || 1.6) * 0.45);
        state.vy = Math.max(state.vy, skill.impulseUp * 1.1);
        state.vx += dirX * skill.impulseForward;
        state.vz += dirZ * skill.impulseForward;
        state.activeAnimOverride = 'spiral_flight';
        state.activeAnimOverrideTimer = Math.min(1.6, skill.duration * 0.5);
        this.vfx.spawnVortex(pos.x, pos.y, pos.z, skill.vfxColorHex, state.spiralRadius, 12, 1.0);
        break;
      }
      case 'pursuit_lock': {
        state.pursuitActive = !state.pursuitActive || Boolean(targetHint && state.lockedTargetId !== targetHint.id);
        state.pursuitTimer = state.pursuitActive ? skill.duration : 0;
        if (state.pursuitActive) {
          state.lockedTargetId = targetHint?.id || state.lockedTargetId;
          state.superSpeedTimer = Math.max(state.superSpeedTimer, 3.0);
          this.vfx.spawnShockwave(pos.x, pos.y + 0.2, pos.z, skill.vfxColorHex, 0.3, 4.2, 0.36);
        }
        break;
      }
      case 'aerial_chase': {
        state.isFlying = true;
        state.flightBurstTimer = Math.max(state.flightBurstTimer, Math.min(3.2, skill.duration * 0.75));
        state.grounded = false;
        state.pursuitActive = true;
        state.pursuitTimer = skill.duration;
        state.lockedTargetId = targetHint?.id || state.lockedTargetId;
        state.vy = Math.max(state.vy, skill.impulseUp);
        state.vx += dirX * 18.2;
        state.vz += dirZ * 18.2;
        this.vfx.spawnShockwave(pos.x, pos.y + 0.2, pos.z, skill.vfxColorHex, 0.4, 5.2, 0.42);
        break;
      }
      case 'shadow_step': {
        // Continuous physical shadow-sprint flank lunge (no Xuyên Không / no anchor snap-back)
        state.superSpeedTimer = Math.max(state.superSpeedTimer, 1.1);
        for (let c = 0; c < Math.max(2, skill.cloneCount); c++) {
          const ang = yawRef.yaw + (c - 1) * 0.6;
          this.vfx.spawnAfterimage(
            pos.x + Math.sin(ang) * (1.1 + c * 0.6),
            pos.y,
            pos.z + Math.cos(ang) * (1.1 + c * 0.6),
            yawRef.yaw,
            skill.vfxColorHex,
          );
        }
        const sideSign = Math.random() < 0.5 ? 1 : -1;
        state.vx += dirX * 31.2 + -dirZ * sideSign * 11.7;
        state.vz += dirZ * 31.2 + dirX * sideSign * 11.7;
        state.vy = Math.max(state.vy, 3.8);
        this.vfx.spawnShockwave(pos.x, pos.y + 0.12, pos.z, skill.vfxColorHex, 0.3, 3.6, 0.32);
        break;
      }
      case 'world_travel': {
        state.worldTravelTimer = Math.min(3.0, skill.duration * 0.65);
        state.superSpeedTimer = Math.max(state.superSpeedTimer, skill.duration);
        state.isFlying = true;
        state.flightBurstTimer = Math.max(state.flightBurstTimer, 2.8);
        state.grounded = false;
        state.vy = Math.max(state.vy, skill.impulseUp);
        state.vx = dirX * skill.impulseForward;
        state.vz = dirZ * skill.impulseForward;
        this.vfx.spawnEnergyDome(pos.x, pos.y, pos.z, skill.vfxColorHex, 6.2, 0.65);
        this.vfx.spawnBeamStreak(pos.x, pos.y + 1, pos.z, pos.x + dirX * 26, pos.y + 8, pos.z + dirZ * 26, skill.vfxColorHex, 1.8, 0.45);
        break;
      }
      case 'god_mode': {
        state.godModeTimer = skill.duration;
        state.superSpeedTimer = Math.max(state.superSpeedTimer, skill.duration);
        state.waterRunTimer = Math.max(state.waterRunTimer, skill.duration);
        state.wallRunTimer = Math.max(state.wallRunTimer, skill.duration);
        const gy = this.terrain.getHeightAt(pos.x, pos.z);
        if (pos.y > gy + 2.2) {
          state.isFlying = true;
          state.flightBurstTimer = Math.max(state.flightBurstTimer, 6.0);
          state.grounded = false;
          state.vy = Math.max(state.vy, Math.min(skill.impulseUp, 9.5));
        } else {
          // Keep God Speed grounded by default so heroes blaze across land and water
          state.isFlying = false;
          state.flightBurstTimer = 0;
          state.vx += dirX * 18.2;
          state.vz += dirZ * 18.2;
        }
        this.vfx.spawnElementalPillar(pos.x, pos.y, pos.z, skill.vfxColorHex, 2.2, 18, 0.9);
        this.vfx.spawnEnergyDome(pos.x, pos.y, pos.z, skill.vfxColorHex, 7.2, 0.75);
        this.vfx.spawnShockwave(pos.x, pos.y + 0.2, pos.z, skill.vfxColorHex, 0.5, 8.0, 0.52);
        this.hooks.onCameraShake?.(0.18, 0.22);
        if (skill.aoeImpactRadius > 0) {
          this.hooks.onAoeImpact?.(pos, skill.aoeImpactRadius, skill.aoeDamageMult, skill.vfxColorHex);
        }
        break;
      }
    }

    if (this.hooks.onPlayMovementAction) {
      let mvAction: MovementAudioAction = 'high_speed_dash';
      switch (skill.behavior) {
        case 'speed_burst':
          mvAction = 'extreme_sprint';
          break;
        case 'flight_toggle':
          mvAction = 'free_flight';
          break;
        case 'super_jump':
          mvAction = 'super_jump';
          break;
        case 'parkour_vault':
          mvAction = 'parkour_vault';
          break;
        case 'teleport':
          mvAction = 'teleport';
          break;
        case 'slide':
          mvAction = 'slide';
          break;
        case 'aerial_spin':
          mvAction = 'aerial_spin';
          break;
        case 'grapple':
          mvAction = 'grappling_hook';
          break;
        case 'lightning_dash':
          mvAction = 'high_speed_dash';
          break;
        case 'wall_run':
          mvAction = 'wall_run';
          break;
        case 'meteor_drop':
          mvAction = 'meteor_descent';
          break;
        case 'hover':
          mvAction = 'hovering';
          break;
        case 'multi_jump':
          mvAction = state.jumpCount >= 3 ? 'triple_jump' : 'double_jump';
          break;
        case 'water_run':
          mvAction = 'water_running';
          break;
        case 'spiral_flight':
          mvAction = 'spiral_flight';
          break;
        case 'pursuit_lock':
          mvAction = 'pursuit_lock';
          break;
        case 'aerial_chase':
          mvAction = 'aerial_chase';
          break;
        case 'shadow_step':
          mvAction = 'shadow_step';
          break;
        case 'world_travel':
          mvAction = 'world_travel';
          break;
        case 'god_mode':
          mvAction = 'god_movement';
          break;
      }
      this.hooks.onPlayMovementAction(mvAction, pos);
    } else {
      this.hooks.onPlaySfx?.(skill.audioKind, pos);
    }
    this.registerComboStep(state, skill.categoryId, pos, skill.vfxColorHex);
    return skill;
  }

  public executeSupermanSkill(
    state: FighterMovementState,
    supermanId: SupermanSkillId,
    pos: THREE.Vector3,
    yawRef: { yaw: number },
    obstacles: SolidObstacle[],
    targetHint: MovementTargetHint | null = null,
    ignoreCooldown = false,
  ): MovementSkillDefinition | null {
    const spec = SUPERMAN_10_SKILLS.find((s) => s.id === supermanId);
    if (!spec) return null;
    const res = this.executeMovementSkill(state, spec.category, pos, yawRef, obstacles, targetHint, ignoreCooldown);
    if (res) {
      state.activeSkillName = spec.nameVi;
    }
    return res;
  }

  /** Explicitly engage aerial flight without accidentally toggling it off mid-air */
  public engageFlight(
    state: FighterMovementState,
    pos: THREE.Vector3,
    yawRef: { yaw: number },
    durationSec = 4.5,
  ): void {
    const wasFlying = state.isFlying;
    state.isFlying = true;
    state.flightBurstTimer = Math.max(state.flightBurstTimer, durationSec);
    state.grounded = false;
    state.spiralTimer = 0;
    const dirX = Math.sin(yawRef.yaw);
    const dirZ = Math.cos(yawRef.yaw);
    if (!wasFlying) {
      state.vy = Math.max(state.vy, 11.5);
      state.vx += dirX * 28.6;
      state.vz += dirZ * 28.6;
      state.activeAnimOverride = 'fly';
      state.activeAnimOverrideTimer = 0.45;
      state.flightAudioAccum = 0.42;
      this.vfx.spawnShockwave(pos.x, pos.y + 0.2, pos.z, state.profile.accentColorHex, 0.3, 4.2, 0.34);
      if (this.hooks.onPlayMovementAction) {
        this.hooks.onPlayMovementAction('free_flight', pos);
      } else {
        this.hooks.onPlaySfx?.('flight', pos);
      }
    } else if (state.vy < 4.5) {
      state.vy = 6.5;
      if (state.flightAudioAccum <= 0) {
        state.flightAudioAccum = 0.46;
        if (this.hooks.onPlayMovementAction) {
          this.hooks.onPlayMovementAction('high_speed_flight', pos);
        } else {
          this.hooks.onPlaySfx?.('flight', pos);
        }
      }
    }
  }

  /**
   * Smart Chase AI & Predictive Intercept + Obstacle Avoidance + Dynamic Mode Switching
   */
  public computePursuitSteering(
    state: FighterMovementState,
    pos: THREE.Vector3,
    yawRef: { yaw: number },
    target: MovementTargetHint,
    obstacles: SolidObstacle[],
    dt: number,
    allowAutoSkills: boolean,
  ): MovementStepInput {
    // Estimate target horizontal velocity safely using previous frame position cache
    const prev = this._prevTargetPos.get(target.id);
    let tvx = target.velX ?? 0;
    let tvz = target.velZ ?? 0;
    if (prev && dt > 0.001) {
      if (tvx === 0 && tvz === 0) {
        tvx = THREE.MathUtils.clamp((target.pos.x - prev.x) / dt, -40, 40);
        tvz = THREE.MathUtils.clamp((target.pos.z - prev.z) / dt, -40, 40);
      }
      prev.x = target.pos.x;
      prev.y = target.pos.y;
      prev.z = target.pos.z;
    } else {
      this._prevTargetPos.set(target.id, { x: target.pos.x, y: target.pos.y, z: target.pos.z });
    }

    const dxRaw = target.pos.x - pos.x;
    const dzRaw = target.pos.z - pos.z;
    const dyRaw = target.pos.y - pos.y;
    const dist = Math.hypot(dxRaw, dzRaw);

    // Predictive lead intercept
    const leadTime = THREE.MathUtils.clamp(dist / Math.max(12, state.profile.superSpeed), 0, 0.85);
    const predX = target.pos.x + tvx * leadTime;
    const predZ = target.pos.z + tvz * leadTime;

    let aimX = predX - pos.x;
    let aimZ = predZ - pos.z;
    const aimLen = Math.max(0.01, Math.hypot(aimX, aimZ));
    aimX /= aimLen;
    aimZ /= aimLen;

    // Smooth curved flight swoop when distant, steady approach when running on ground
    if (state.isFlying && dist > 16) {
      state.pursuitOrbitAngle += dt * 0.75;
      const swoop = Math.sin(state.pursuitOrbitAngle) * Math.min(0.18, (dist - 16) * 0.004);
      const rx = -aimZ;
      const rz = aimX;
      aimX += rx * swoop;
      aimZ += rz * swoop;
      const nl = Math.max(0.01, Math.hypot(aimX, aimZ));
      aimX /= nl;
      aimZ /= nl;
    }

    // Obstacle Avoidance Steering Feelers (O(1) SpatialHashGrid query)
    let obstacleAhead = false;
    if (this.obstacleGrid) {
      this.obstacleGrid.queryRadius(pos.x, pos.z, 9.5, this._obsQueryOut);
      for (let i = 0; i < this._obsQueryOut.length; i++) {
        const ob = this._obsQueryOut[i].item;
        const ox = ob.x - pos.x;
        const oz = ob.z - pos.z;
        const safeR = ob.radius + 7.7;
        const dSq = ox * ox + oz * oz;
        if (dSq < safeR * safeR && dSq > 0.01) {
          const d = Math.sqrt(dSq);
          const dotFwd = (ox / d) * aimX + (oz / d) * aimZ;
          if (dotFwd > 0.45) {
            obstacleAhead = true;
            const cross = aimX * (oz / d) - aimZ * (ox / d);
            const pushSign = cross >= 0 ? -1 : 1;
            aimX += -aimZ * pushSign * 0.85;
            aimZ += aimX * pushSign * 0.85;
          }
        }
      }
    } else {
      for (let i = 0; i < obstacles.length; i++) {
        const ob = obstacles[i];
        const ox = ob.x - pos.x;
        const oz = ob.z - pos.z;
        const safeR = ob.radius + 7.7;
        const dSq = ox * ox + oz * oz;
        if (dSq < safeR * safeR && dSq > 0.01) {
          const d = Math.sqrt(dSq);
          const dotFwd = (ox / d) * aimX + (oz / d) * aimZ;
          if (dotFwd > 0.45) {
            obstacleAhead = true;
            const cross = aimX * (oz / d) - aimZ * (ox / d);
            const pushSign = cross >= 0 ? -1 : 1;
            aimX += -aimZ * pushSign * 0.85;
            aimZ += aimX * pushSign * 0.85;
          }
        }
      }
    }
    const finalLen = Math.max(0.01, Math.hypot(aimX, aimZ));
    aimX /= finalLen;
    aimZ /= finalLen;

    // Dynamic Mode Switching: ground-first running + full 20-technique acrobatics & timed aerial chases
    let ascend = false;
    let descend = false;
    const terrainHere = this.terrain.getHeightAt(pos.x, pos.z);
    const overWater = terrainHere <= WATER_LEVEL + 0.35;

    if (dyRaw > 3.6) {
      if (!state.isFlying && state.grounded && state.cooldowns[2] <= 0) {
        state.pursuitModeLabel = 'Siêu Nhảy Vượt Cao';
        this.executeMovementSkill(state, 'super_jump', pos, yawRef, obstacles, target);
      } else if (!state.isFlying && !state.grounded && state.jumpCount < state.profile.maxJumps && state.vy < 2.5) {
        state.pursuitModeLabel = 'Nhảy Tầng Không Trung';
        this.executeMovementSkill(state, 'multi_jump', pos, yawRef, obstacles, target);
      } else if (allowAutoSkills && dyRaw > 8.0 && !state.isFlying && state.cooldowns[16] <= 0) {
        state.pursuitModeLabel = 'Đuổi Trên Không';
        ascend = true;
        this.executeMovementSkill(state, 'aerial_chase', pos, yawRef, obstacles, target);
      } else if (allowAutoSkills && !state.isFlying && state.cooldowns[7] <= 0 && dist < 46 && dyRaw > 6.0) {
        state.pursuitModeLabel = 'Móc Kéo Vượt Không';
        this.executeMovementSkill(state, 'grappling_hook', pos, yawRef, obstacles, target);
      } else if (state.isFlying) {
        ascend = true;
        state.pursuitModeLabel = 'Đuổi Trên Không';
      }
    } else if (dyRaw < -3.0 && state.isFlying) {
      if (allowAutoSkills && state.cooldowns[13] <= 0 && dist < 24 && pos.y - terrainHere > 8) {
        state.pursuitModeLabel = 'Thiên Thạch Giáng Bổ Nhào';
        this.executeMovementSkill(state, 'meteor_drop', pos, yawRef, obstacles, target);
      } else {
        descend = true;
        state.pursuitModeLabel = 'Hạ Cánh Áp Sát';
      }
    } else if (overWater && state.grounded && allowAutoSkills && state.cooldowns[5] <= 0) {
      state.pursuitModeLabel = 'Đạp Sóng Lướt Nước';
      this.executeMovementSkill(state, 'water_run', pos, yawRef, obstacles, target);
    } else if (obstacleAhead && state.grounded && allowAutoSkills) {
      state.pursuitModeLabel = 'Parkour Vượt Cản';
      if (state.cooldowns[3] <= 0) {
        this.executeMovementSkill(state, 'parkour_master', pos, yawRef, obstacles, target);
      } else if (state.cooldowns[9] <= 0) {
        this.executeMovementSkill(state, 'wall_run', pos, yawRef, obstacles, target);
      }
    } else if (dist > ENGINE_TUNING_100.pursuitWorldTravelDist && allowAutoSkills) {
      const roll = Math.random();
      if (state.grounded && state.cooldowns[0] <= 0 && roll < 0.42) {
        state.pursuitModeLabel = 'Chạy Siêu Tốc Truy Đuổi';
        this.executeMovementSkill(state, 'super_speed', pos, yawRef, obstacles, target);
      } else if (state.grounded && state.cooldowns[10] <= 0 && roll < 0.62) {
        state.pursuitModeLabel = 'Trượt Phản Lực Truy Đuổi';
        this.executeMovementSkill(state, 'hyper_slide', pos, yawRef, obstacles, target);
      } else if (state.grounded && state.cooldowns[17] <= 0 && roll < 0.78) {
        state.pursuitModeLabel = 'Ảnh Bộ Truy Sát';
        this.executeMovementSkill(state, 'shadow_movement', pos, yawRef, obstacles, target);
      } else if (state.grounded && state.cooldowns[2] <= 0 && roll < 0.88) {
        state.pursuitModeLabel = 'Phi Nhảy Đường Dài';
        this.executeMovementSkill(state, 'super_jump', pos, yawRef, obstacles, target);
      } else if (state.cooldowns[19] <= 0 && roll < 0.94) {
        state.pursuitModeLabel = 'Đột Phá Thần Hành';
        this.executeMovementSkill(state, 'god_movement', pos, yawRef, obstacles, target);
      } else if (state.cooldowns[18] <= 0) {
        state.pursuitModeLabel = 'Du Hành Truy Sát';
        this.executeMovementSkill(state, 'world_travel', pos, yawRef, obstacles, target);
      } else if (state.cooldowns[14] <= 0) {
        state.pursuitModeLabel = 'Bay Xoắn Áp Sát';
        this.executeMovementSkill(state, 'spiral_flight', pos, yawRef, obstacles, target);
      }
    } else if (dist > ENGINE_TUNING_100.pursuitTeleportDist && allowAutoSkills) {
      const roll = Math.random();
      if (state.grounded && state.cooldowns[0] <= 0 && roll < 0.42) {
        state.pursuitModeLabel = 'Siêu Tốc Truy Đuổi';
        this.executeMovementSkill(state, 'super_speed', pos, yawRef, obstacles, target);
      } else if (state.grounded && state.cooldowns[10] <= 0 && roll < 0.62) {
        state.pursuitModeLabel = 'Trượt Tốc Độ Cao';
        this.executeMovementSkill(state, 'hyper_slide', pos, yawRef, obstacles, target);
      } else if (state.grounded && state.cooldowns[2] <= 0 && roll < 0.78) {
        state.pursuitModeLabel = 'Bật Nhảy Áp Sát';
        this.executeMovementSkill(state, 'super_jump', pos, yawRef, obstacles, target);
      } else if (state.cooldowns[4] <= 0 && roll < 0.88) {
        state.pursuitModeLabel = 'Lướt Cánh Truy Kích';
        this.executeMovementSkill(state, 'teleport_dash', pos, yawRef, obstacles, target);
      } else if (state.cooldowns[7] <= 0 && dist < 44) {
        state.pursuitModeLabel = 'Móc Kéo Truy Kích';
        this.executeMovementSkill(state, 'grappling_hook', pos, yawRef, obstacles, target);
      } else if (state.cooldowns[16] <= 0 && Math.random() < 0.25) {
        state.pursuitModeLabel = 'Đuổi Theo Trên Không';
        this.executeMovementSkill(state, 'aerial_chase', pos, yawRef, obstacles, target);
      }
    } else if (dist > 14 && allowAutoSkills) {
      if (state.grounded && state.cooldowns[8] <= 0 && Math.random() < 0.08) {
        state.pursuitModeLabel = 'Lướt Sét Đón Đầu';
        this.executeMovementSkill(state, 'lightning_dash', pos, yawRef, obstacles, target);
      } else if (!state.grounded && state.cooldowns[12] <= 0 && Math.random() < 0.06) {
        state.pursuitModeLabel = 'Xoáy Không Bổ Nhào';
        this.executeMovementSkill(state, 'aerial_spin', pos, yawRef, obstacles, target);
      } else if (state.grounded && state.cooldowns[10] <= 0 && Math.random() < 0.05) {
        state.pursuitModeLabel = 'Trượt Áp Sát';
        this.executeMovementSkill(state, 'hyper_slide', pos, yawRef, obstacles, target);
      } else {
        state.pursuitModeLabel = state.isFlying ? 'Ngự Không Bám Sát' : 'Chạy Bộ Truy Kích';
      }
    } else {
      state.pursuitModeLabel = state.isFlying ? 'Ngự Không Bám Sát' : 'Chạy Bám Đuổi';
    }

    if (
      state.isFlying &&
      dist < 14 &&
      dyRaw < 2.4 &&
      state.spiralTimer <= 0 &&
      state.worldTravelTimer <= 0 &&
      state.flightBurstTimer <= 0
    ) {
      state.isFlying = false;
    }
    if (state.isFlying && pos.y < target.pos.y + 1.5) ascend = true;
    if (state.isFlying && (pos.y > target.pos.y + 4.5 || (dist < 10 && dyRaw < 2.0))) descend = true;
    if (state.pursuitActive && dist > 26 && state.superSpeedTimer < 0.25) {
      state.superSpeedTimer = 0.45;
    }

    return {
      moveX: aimX,
      moveZ: aimZ,
      hasInput: dist > Math.max(1.2, target.radius + 0.35),
      sprintHeld: dist > 7.5,
      ascendHeld: ascend,
      descendHeld: descend,
    };
  }

  /**
   * Core 3D Movement Physics Step (Acceleration, Deceleration, Momentum, Dynamic Gravity,
   * Air Resistance, Ground Friction, Slope Adaptation, Water Run, Wall Run, Grapple, Spiral, Meteor)
   */
  public stepFighterMovementPhysics(
    state: FighterMovementState,
    pos: THREE.Vector3,
    yawRef: { yaw: number },
    input: MovementStepInput,
    dt: number,
    elapsed: number,
    arenaRadius: number,
    obstacles: SolidObstacle[],
    externalKnockVel: THREE.Vector3,
    statusFlags: { dead: boolean; stunned: boolean; slowed: boolean; berserk: boolean; speedScale: number },
    quietMode = false,
  ): { animState: HeroAnimState; moveNorm: number; terrainY: number } {
    // Tick cooldowns & timers
    for (let i = 0; i < state.cooldowns.length; i++) {
      if (state.cooldowns[i] > 0) state.cooldowns[i] = Math.max(0, state.cooldowns[i] - dt);
    }
    if (state.superSpeedTimer > 0) state.superSpeedTimer = Math.max(0, state.superSpeedTimer - dt);
    if (state.slideTimer > 0) state.slideTimer = Math.max(0, state.slideTimer - dt);
    if (state.wallRunTimer > 0) state.wallRunTimer = Math.max(0, state.wallRunTimer - dt);
    if (state.parkourTimer > 0) state.parkourTimer = Math.max(0, state.parkourTimer - dt);
    if (state.hoverTimer > 0) state.hoverTimer = Math.max(0, state.hoverTimer - dt);
    if (state.aerialSpinTimer > 0) state.aerialSpinTimer = Math.max(0, state.aerialSpinTimer - dt);
    if (state.spiralTimer > 0) state.spiralTimer = Math.max(0, state.spiralTimer - dt);
    if (state.waterRunTimer > 0) state.waterRunTimer = Math.max(0, state.waterRunTimer - dt);
    if (state.shadowTimer > 0) {
      state.shadowTimer = Math.max(0, state.shadowTimer - dt);
      if (state.shadowTimer <= 0) state.shadowAnchorSet = false;
    }
    if (state.worldTravelTimer > 0) state.worldTravelTimer = Math.max(0, state.worldTravelTimer - dt);
    if (state.godModeTimer > 0) state.godModeTimer = Math.max(0, state.godModeTimer - dt);
    if (state.pursuitTimer > 0) {
      state.pursuitTimer = Math.max(0, state.pursuitTimer - dt);
      if (state.pursuitTimer <= 0) state.pursuitActive = false;
    }
    if (state.comboTimer > 0) {
      state.comboTimer = Math.max(0, state.comboTimer - dt);
      if (state.comboTimer <= 0) state.comboChain = [];
    }
    if (state.comboBannerTimer > 0) {
      state.comboBannerTimer = Math.max(0, state.comboBannerTimer - dt);
      if (state.comboBannerTimer <= 0) state.comboBanner = null;
    }
    if (state.flightBurstTimer > 0) {
      state.flightBurstTimer = Math.max(0, state.flightBurstTimer - dt);
      if (
        state.flightBurstTimer <= 0 &&
        state.hoverTimer <= 0 &&
        state.worldTravelTimer <= 0 &&
        state.godModeTimer <= 0
      ) {
        state.isFlying = false;
      }
    }
    if (state.landingTimer > 0) state.landingTimer = Math.max(0, state.landingTimer - dt);
    if (state.activeAnimOverrideTimer > 0) {
      state.activeAnimOverrideTimer = Math.max(0, state.activeAnimOverrideTimer - dt);
      if (state.activeAnimOverrideTimer <= 0) state.activeAnimOverride = null;
    }

    const prof = state.profile;
    const isGod = state.godModeTimer > 0;
    const slowFactor = statusFlags.slowed && !isGod ? 0.56 : 1.0;
    const berserkBoost = (statusFlags.berserk ? 1.22 : 1.0) * (isGod ? 1.38 : 1.0);
    const skillScale = Math.max(0.75, statusFlags.speedScale);

    // 1. Slope Measurement under Fighter (skipped when airborne/idle/distant to save terrain evals)
    const fwdX = Math.sin(yawRef.yaw);
    const fwdZ = Math.cos(yawRef.yaw);
    let slopeDelta = 0;
    if (!quietMode && state.grounded && !state.isFlying && (input.hasInput || state.speedHoriz >= 0.8)) {
      const hCenter = this.terrain.getHeightAt(pos.x, pos.z);
      const sampleStep = 0.85;
      const hAhead = this.terrain.getHeightAt(pos.x + fwdX * sampleStep, pos.z + fwdZ * sampleStep);
      slopeDelta = THREE.MathUtils.clamp((hAhead - hCenter) / sampleStep, -1.0, 1.0);
    }
    state.slopePitch = THREE.MathUtils.damp(state.slopePitch, -slopeDelta * 0.7, 10, dt);

    // Slope speed modifier: uphill slows slightly, downhill accelerates!
    const slopeSpeedFactor = state.isFlying ? 1.0 : 1.0 - slopeDelta * 0.22;

    if (statusFlags.dead || statusFlags.stunned) {
      state.vx *= Math.exp(-10 * dt);
      state.vz *= Math.exp(-10 * dt);
    } else if (state.grappleActive) {
      // 2. Grappling Hook Real Pull Physics
      state.grappleTimer -= dt;
      this._tmpTo.subVectors(state.grappleTarget, pos);
      const distToHook = this._tmpTo.length();
      if (distToHook < 2.6 || state.grappleTimer <= 0) {
        state.grappleActive = false;
        state.vy = Math.max(state.vy, 9.5); // Release vault arc at hook top!
        this.vfx.spawnBurst(pos.x, pos.y + 0.9, pos.z, state.grappleColor, 10, 6.0, 0.6);
      } else {
        this._tmpTo.divideScalar(distToHook);
        const pullSpeed = Math.max(36, prof.superSpeed * 1.45);
        state.vx = this._tmpTo.x * pullSpeed;
        state.vy = this._tmpTo.y * pullSpeed;
        state.vz = this._tmpTo.z * pullSpeed;
        const gYaw = Math.atan2(this._tmpTo.x, this._tmpTo.z);
        let dYaw = gYaw - yawRef.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        yawRef.yaw += dYaw * (1 - Math.exp(-10 * dt));
        if (!quietMode && Math.random() < 0.55) {
          this.vfx.spawnBeamStreak(
            pos.x,
            pos.y + 1.2,
            pos.z,
            state.grappleTarget.x,
            state.grappleTarget.y,
            state.grappleTarget.z,
            state.grappleColor,
            0.35,
            0.09,
          );
        }
      }
    } else if (state.meteorPhase !== 'none') {
      // 3. Meteor Drop Two-Stage Physics
      if (state.meteorPhase === 'ascend') {
        state.meteorTimer -= dt;
        state.vy -= 14 * dt;
        if (state.meteorTimer <= 0) {
          state.meteorPhase = 'dive';
          state.vy = -48.0;
          state.vx += fwdX * 14;
          state.vz += fwdZ * 14;
        }
      } else {
        state.vy = Math.min(state.vy - 42 * dt, -46);
      }
    } else {
      // 4. Standard + Supernatural Acceleration / Deceleration / Friction / Air Resistance
      let targetSpeed = 0;
      if (input.hasInput) {
        const pursuitBoost = state.pursuitActive ? (input.sprintHeld ? 1.24 : 1.12) : 1.0;
        const moveSkillActive =
          state.worldTravelTimer > 0 ||
          state.superSpeedTimer > 0 ||
          isGod ||
          state.isFlying ||
          state.flightBurstTimer > 0 ||
          state.spiralTimer > 0 ||
          state.waterRunTimer > 0 ||
          state.wallRunTimer > 0 ||
          state.slideTimer > 0 ||
          state.pursuitActive;
        const moveSkillSpeedBoost = moveSkillActive ? 1.3 : 1.0;
        if (state.worldTravelTimer > 0) targetSpeed = prof.superSpeed * 1.42;
        else if (state.isFlying) targetSpeed = prof.flightSpeed * (input.sprintHeld || state.superSpeedTimer > 0 ? 1.32 : 1.06);
        else if (state.superSpeedTimer > 0 || isGod) targetSpeed = prof.superSpeed * 1.08;
        else if (state.waterRunTimer > 0 || (state.isWaterRunning && prof.waterRunAlways)) targetSpeed = prof.waterSpeed;
        else if (input.sprintHeld) targetSpeed = prof.sprintSpeed;
        else targetSpeed = prof.baseWalkSpeed;
        targetSpeed *=
          slowFactor * berserkBoost * slopeSpeedFactor * pursuitBoost * moveSkillSpeedBoost * (skillScale * 0.25 + 0.75);
      }

      const desiredVx = input.hasInput ? input.moveX * targetSpeed : 0;
      const desiredVz = input.hasInput ? input.moveZ * targetSpeed : 0;

      // Smooth Curved Spiral Flight Arc (graceful curve, zero high-frequency lateral shaking)
      let spiralAddX = 0;
      let spiralAddZ = 0;
      if (state.spiralTimer > 0 && state.isFlying) {
        const arcRate = Math.min(0.85, state.spiralRpm);
        state.spiralPhase += dt * arcRate * Math.PI * 2;
        const tangentX = -Math.sin(state.spiralPhase);
        const tangentZ = Math.cos(state.spiralPhase);
        const spiralSpd = Math.min(7.5, state.spiralRadius * 1.45);
        spiralAddX = tangentX * spiralSpd;
        spiralAddZ = tangentZ * spiralSpd;
        const desiredSpiralClimb = input.descendHeld
          ? -prof.flightClimbSpeed
          : input.ascendHeld
            ? prof.flightClimbSpeed * 0.85
            : 4.8;
        state.vy = THREE.MathUtils.damp(state.vy, desiredSpiralClimb, 5.5, dt);
      }

      if (state.slideTimer > 0) {
        // Hyper Slide preserves momentum with low sliding friction
        state.vx *= Math.exp(-1.4 * dt);
        state.vz *= Math.exp(-1.4 * dt);
      } else if (state.grounded && !state.isFlying) {
        const accelRate = input.hasInput ? prof.groundAccel : prof.groundDecel;
        const blend = 1 - Math.exp(-(accelRate / Math.max(8, prof.sprintSpeed)) * 6.5 * dt);
        state.vx = THREE.MathUtils.lerp(state.vx, desiredVx, blend);
        state.vz = THREE.MathUtils.lerp(state.vz, desiredVz, blend);
        if (!input.hasInput) {
          state.vx *= Math.exp(-prof.groundFriction * dt);
          state.vz *= Math.exp(-prof.groundFriction * dt);
        }
      } else {
        // Airborne or Free Flight Steering & Air Drag
        const airRate = state.isFlying ? prof.flightSpeed * 1.45 : prof.airAccel;
        if (input.hasInput) {
          state.vx += (desiredVx + spiralAddX - state.vx) * Math.min(1, (airRate / 18) * dt * 2.2);
          state.vz += (desiredVz + spiralAddZ - state.vz) * Math.min(1, (airRate / 18) * dt * 2.2);
        } else if (state.hoverTimer > 0 || state.isFlying) {
          state.vx *= Math.exp(-prof.hoverDrag * dt);
          state.vz *= Math.exp(-prof.hoverDrag * dt);
        } else {
          state.vx *= Math.exp(-prof.airDrag * dt);
          state.vz *= Math.exp(-prof.airDrag * dt);
        }
      }

      // Vertical Physics: Flight / Hover / Wall Run / Dynamic Gravity
      if (state.isFlying) {
        const climbTarget = input.ascendHeld
          ? prof.flightClimbSpeed
          : input.descendHeld
            ? -prof.flightClimbSpeed * 1.15
            : state.hoverTimer > 0
              ? Math.sin(elapsed * 2.4) * 0.3
              : 0;
        state.vy = THREE.MathUtils.damp(state.vy, climbTarget, 7.0, dt);
      } else {
        let gMult = prof.gravityScale;
        if (state.hoverTimer > 0) gMult = 0.06;
        else if (state.wallRunTimer > 0) gMult = 0.16;
        else if (state.parkourTimer > 0 && state.vy < 0) gMult = 0.55;
        else if (state.vy < 0) gMult *= 1.18; // Snappier falling arc
        state.vy -= 26.0 * gMult * dt;
      }

      // Single-Authoritative Smooth Turning & Jitter-Free Banking Lean
      if (input.faceTargetYaw !== undefined) {
        let diff = input.faceTargetYaw - yawRef.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turnBlend = 1 - Math.exp(-Math.min(8.5, prof.turnResponsiveness) * dt);
        yawRef.yaw += diff * turnBlend;
        state.turnLean = THREE.MathUtils.damp(state.turnLean, 0, 9, dt);
      } else if (input.hasInput && state.slideTimer <= 0) {
        const targetYaw = Math.atan2(input.moveX, input.moveZ);
        let diff = targetYaw - yawRef.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turnBlend = 1 - Math.exp(-Math.min(8.8, prof.turnResponsiveness) * dt);
        yawRef.yaw += diff * turnBlend;
        const bankRaw = Math.abs(diff) < 0.05 ? 0 : -diff * 0.32 * prof.leanMultiplier;
        const bankTarget = THREE.MathUtils.clamp(bankRaw, -0.34, 0.34);
        state.turnLean = THREE.MathUtils.damp(state.turnLean, bankTarget, 7.5, dt);
      } else {
        state.turnLean = THREE.MathUtils.damp(state.turnLean, 0, 9, dt);
      }
    }

    // Apply integrated velocity + external combat knockback
    pos.x += (state.vx + externalKnockVel.x) * dt;
    pos.z += (state.vz + externalKnockVel.z) * dt;
    pos.y += state.vy * dt;
    externalKnockVel.multiplyScalar(Math.exp(-8.5 * dt));

    // Arena Boundary Clamp
    const radial = Math.hypot(pos.x, pos.z);
    if (radial > arenaRadius) {
      pos.x = (pos.x / radial) * arenaRadius;
      pos.z = (pos.z / radial) * arenaRadius;
    }

    // 5. Solid Obstacle Collision, Auto Parkour Vault & Wall Run Contact (O(1) SpatialHashGrid)
    let touchingWall = false;
    let obsCount = obstacles.length;
    if (this.obstacleGrid) {
      this.obstacleGrid.queryRadius(pos.x, pos.z, 6.5, this._obsQueryOut);
      obsCount = this._obsQueryOut.length;
    }
    for (let i = 0; i < obsCount; i++) {
      const ob = this.obstacleGrid ? this._obsQueryOut[i].item : obstacles[i];
      const dx = pos.x - ob.x;
      const dz = pos.z - ob.z;
      const minD = ob.radius + 0.65;
      const checkR = minD + 0.45;
      const dSq = dx * dx + dz * dz;
      if (dSq >= checkR * checkR) continue;
      const obTop = ob.topY ?? (ob.topY = this.terrain.getHeightAt(ob.x, ob.z) + ob.height);

      if (pos.y < obTop - 0.3) {
        const d = Math.max(0.01, Math.sqrt(dSq));
        const nx = dx / d;
        const nz = dz / d;

        if (d < minD) {
          // Auto-vault low obstacles if Parkour Master active or moving fast
          if (obTop - pos.y < 2.2 && (state.parkourTimer > 0 || state.speedHoriz > prof.sprintSpeed * 0.85)) {
            state.vy = Math.max(state.vy, 11.2);
            state.grounded = false;
            state.activeAnimOverride = 'jump';
            state.activeAnimOverrideTimer = 0.32;
          } else {
            // Solid pushout
            pos.x = ob.x + nx * minD;
            pos.z = ob.z + nz * minD;

            // Remove inward normal velocity component (preserve sliding along wall tangent!)
            const vn = state.vx * nx + state.vz * nz;
            if (vn < 0) {
              state.vx -= vn * nx;
              state.vz -= vn * nz;
              // Prevent dead-stop when hitting cylindrical pillar head-on while moving
              if (input.hasInput) {
                const tx = -nz;
                const tz = nx;
                const vt = state.vx * tx + state.vz * tz;
                if (Math.abs(vt) < 3.0) {
                  const side = (dx * tz - dz * tx) >= 0 ? 1 : -1;
                  const slideBoost = Math.max(6.5, Math.abs(vn) * 0.72);
                  state.vx += tx * side * slideBoost;
                  state.vz += tz * side * slideBoost;
                  pos.x += tx * side * 0.18;
                  pos.z += tz * side * 0.18;
                }
              }
            }
          }
        }

        // Wall Run Detection against tall structures / cliffs
        if (ob.height >= 3.2 && !state.grounded && (state.wallRunTimer > 0 || state.speedHoriz > prof.sprintSpeed * 0.8)) {
          touchingWall = true;
          state.wallNormalX = nx;
          state.wallNormalZ = nz;
          if (state.wallRunTimer <= 0) state.wallRunTimer = 1.6;
          // Tangential wall boost
          const tx = -nz;
          const tz = nx;
          const sign = tx * state.vx + tz * state.vz >= 0 ? 1 : -1;
          state.vx = THREE.MathUtils.lerp(state.vx, tx * sign * prof.wallRunSpeed, 6 * dt);
          state.vz = THREE.MathUtils.lerp(state.vz, tz * sign * prof.wallRunSpeed, 6 * dt);
          state.vy = Math.max(state.vy, 1.5);
        }
      }
    }
    if (!touchingWall && state.wallRunTimer > 0 && state.wallRunTimer < 1.35) {
      // Decay wall run quickly once away from wall unless freshly activated
    }

    // 6. Terrain Grounding & Water Run Surface Detection
    const terrainY = this.terrain.getHeightAt(pos.x, pos.z);
    const overWater = this.terrain.isWaterAt(pos.x, pos.z);
    const canWaterRun =
      overWater &&
      (state.waterRunTimer > 0 ||
        isGod ||
        (prof.waterRunAlways && state.speedHoriz >= prof.sprintSpeed * 0.72) ||
        state.superSpeedTimer > 0);
    state.isWaterRunning = canWaterRun;

    const surfaceY = canWaterRun
      ? Math.max(terrainY, WATER_LEVEL + 0.08)
      : Math.max(terrainY, WATER_LEVEL - 0.65) + 0.02;

    if (pos.y <= surfaceY && state.vy <= 0.5) {
      pos.y = surfaceY;

      // Landing Impact Physics (shockwaves, dust, meteor crater, camera shake)
      if (state.wasAirborne) {
        if (state.meteorPhase !== 'none') {
          state.meteorPhase = 'none';
          const impactPos = new THREE.Vector3(pos.x, surfaceY, pos.z);
          if (!quietMode) {
            this.vfx.spawnShockwave(pos.x, surfaceY + 0.05, pos.z, state.meteorColor, 0.5, state.meteorImpactRadius, 0.52);
            this.vfx.spawnGroundCrack(pos.x, surfaceY + 0.03, pos.z, state.meteorImpactRadius * 0.8, true);
            this.vfx.spawnDebrisDust(pos.x, surfaceY, pos.z, state.meteorImpactRadius * 0.65, 16);
            this.vfx.spawnChiExplosion(pos.x, surfaceY + 0.5, pos.z, state.meteorColor, state.meteorImpactRadius);
            if (this.hooks.onPlayMovementAction) {
              this.hooks.onPlayMovementAction('meteor_landing', impactPos);
            } else {
              this.hooks.onPlaySfx?.('meteor', impactPos);
            }
            this.hooks.onCameraShake?.(0.18, 0.22);
          }
          this.hooks.onAoeImpact?.(impactPos, state.meteorImpactRadius, state.meteorDamageMult, state.meteorColor);
          state.landingTimer = 0.26;
        } else if (state.vy < -10.5) {
          const impactPos = new THREE.Vector3(pos.x, surfaceY, pos.z);
          if (!quietMode) {
            this.vfx.spawnShockwave(pos.x, surfaceY + 0.05, pos.z, prof.accentColorHex, 0.3, 3.8, 0.32);
            this.vfx.spawnDebrisDust(pos.x, surfaceY, pos.z, 2.8, 8);
            if (this.hooks.onPlayMovementAction) {
              this.hooks.onPlayMovementAction('heavy_landing', impactPos);
            } else {
              this.hooks.onPlaySfx?.('land', impactPos);
            }
            this.hooks.onCameraShake?.(0.12, 0.16);
          }
          state.landingTimer = 0.2;
        } else if (state.vy < -6 && !quietMode) {
          this.vfx.spawnDebrisDust(pos.x, surfaceY, pos.z, 1.8, 4);
        }
      }

      if (state.isFlying && input.descendHeld) {
        state.isFlying = false;
      }

      state.vy = 0;
      state.grounded = true;
      state.wasAirborne = false;
      state.jumpCount = 0;
      state.coyoteTimer = 0.16;
    } else {
      state.grounded = false;
      state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
      if (pos.y - surfaceY > 0.55) {
        state.wasAirborne = true;
      }
    }

    // Clamp ceiling altitude cleanly
    if (pos.y > 185) {
      pos.y = 185;
      state.vy = Math.min(state.vy, 0);
    }

    state.speedHoriz = Math.hypot(state.vx, state.vz);

    // 7. Pooled High-Speed Afterimages, Water Ripples & Flight Plumes (culled for distant units)
    if (!quietMode) {
      if (canWaterRun && state.grounded && state.speedHoriz > 5) {
        state.waterStepAccum -= dt;
        if (state.waterStepAccum <= 0) {
          state.waterStepAccum = 0.16;
          this.vfx.spawnShockwave(pos.x, WATER_LEVEL + 0.05, pos.z, 0x7dd3fc, 0.25, 2.2, 0.35);
          this.vfx.spawnBurst(pos.x, WATER_LEVEL + 0.15, pos.z, 0xe0f2fe, 5, 4.2, 0.45);
          if (this.hooks.onPlayMovementAction) {
            this.hooks.onPlayMovementAction('water_running', pos);
          } else {
            this.hooks.onPlaySfx?.('water', pos);
          }
        }
      }

      if (
        state.superSpeedTimer > 0 ||
        state.slideTimer > 0 ||
        state.godModeTimer > 0 ||
        state.worldTravelTimer > 0 ||
        state.speedHoriz >= prof.superSpeed * 0.82
      ) {
        state.afterimageAccum -= dt;
        if (state.afterimageAccum <= 0) {
          state.afterimageAccum = state.godModeTimer > 0 ? 0.08 : 0.12;
          this.vfx.spawnAfterimage(pos.x, pos.y, pos.z, yawRef.yaw, state.activeSkillColor);
        }
      }

      if (state.isFlying || state.spiralTimer > 0 || state.aerialSpinTimer > 0 || state.superSpeedTimer > 0) {
        state.flightTrailAccum -= dt;
        if (state.flightTrailAccum <= 0 && state.speedHoriz > 5.0) {
          state.flightTrailAccum = 0.075;
          const tailDist = Math.min(3.4, Math.max(1.2, state.speedHoriz * 0.12));
          const vxNorm = state.vx / Math.max(1, state.speedHoriz);
          const vzNorm = state.vz / Math.max(1, state.speedHoriz);
          this.vfx.spawnBeamStreak(
            pos.x - vxNorm * tailDist,
            pos.y + 1.0 - state.vy * 0.05,
            pos.z - vzNorm * tailDist,
            pos.x,
            pos.y + 1.05,
            pos.z,
            state.activeSkillColor,
            state.spiralTimer > 0 || state.godModeTimer > 0 ? 0.92 : 0.56,
            0.22,
          );
          if (state.isFlying || state.spiralTimer > 0) {
            this.vfx.spawnBurst(pos.x, pos.y + 0.65, pos.z, state.activeSkillColor, 2, 2.8, 0.45);
          }
        }
      }

      // Continuous dt-synced audio pulses for flight, soaring, spiral, meteor dive, dash, sprint, slide & grapple
      state.flightAudioAccum = Math.max(0, state.flightAudioAccum - dt);
      state.speedAudioAccum = Math.max(0, state.speedAudioAccum - dt);
      const emitMove = (act: MovementAudioAction, legacy: MovementAudioKind) => {
        if (this.hooks.onPlayMovementAction) {
          this.hooks.onPlayMovementAction(act, pos);
        } else {
          this.hooks.onPlaySfx?.(legacy, pos);
        }
      };

      if (state.meteorPhase === 'dive') {
        if (state.flightAudioAccum <= 0) {
          state.flightAudioAccum = 0.36;
          emitMove('meteor_descent', 'meteor');
        }
      } else if (state.spiralTimer > 0) {
        if (state.flightAudioAccum <= 0) {
          state.flightAudioAccum = 0.42;
          emitMove('spiral_flight', 'spin');
        }
      } else if (state.aerialSpinTimer > 0) {
        if (state.flightAudioAccum <= 0) {
          state.flightAudioAccum = 0.38;
          emitMove('aerial_spin', 'spin');
        }
      } else if (state.isFlying) {
        if (state.flightAudioAccum <= 0) {
          const isFast =
            state.flightBurstTimer > 0 ||
            state.godModeTimer > 0 ||
            state.worldTravelTimer > 0 ||
            state.speedHoriz >= prof.sprintSpeed * 0.95;
          if (isFast) {
            state.flightAudioAccum = state.godModeTimer > 0 ? 0.38 : 0.46;
            emitMove('high_speed_flight', 'flight');
          } else if (state.speedHoriz > 3.5) {
            state.flightAudioAccum = 0.56;
            emitMove('free_flight', 'flight');
          } else {
            state.flightAudioAccum = 0.95;
            emitMove('hovering', 'flight');
          }
        }
      } else if (state.grappleActive) {
        if (state.speedAudioAccum <= 0) {
          state.speedAudioAccum = 0.4;
          emitMove('grappling_hook', 'grapple');
        }
      } else if (state.slideTimer > 0) {
        if (state.speedAudioAccum <= 0) {
          state.speedAudioAccum = 0.34;
          emitMove('slide', 'slide');
        }
      } else if (state.godModeTimer > 0 || state.worldTravelTimer > 0) {
        if (state.speedAudioAccum <= 0) {
          state.speedAudioAccum = 0.4;
          emitMove('god_movement', 'god');
        }
      } else if (state.superSpeedTimer > 0 || state.speedHoriz >= prof.superSpeed * 0.72) {
        if (state.speedAudioAccum <= 0) {
          state.speedAudioAccum = 0.34;
          emitMove(state.superSpeedTimer > 0 ? 'high_speed_dash' : 'extreme_sprint', 'sonic');
        }
      }
    }

    // 8. Resolve Procedural Animation State
    let animState: HeroAnimState = 'idle';
    if (statusFlags.dead) animState = 'death';
    else if (statusFlags.stunned) animState = 'stun';
    else if (state.activeAnimOverride && state.activeAnimOverrideTimer > 0) animState = state.activeAnimOverride;
    else if (state.grappleActive) animState = 'grapple';
    else if (state.meteorPhase === 'dive') animState = 'dive';
    else if (state.spiralTimer > 0) animState = 'spiral_flight';
    else if (state.aerialSpinTimer > 0) animState = 'aerial_spin';
    else if (state.wallRunTimer > 0 && touchingWall) animState = 'wall_run';
    else if (state.slideTimer > 0) animState = 'slide';
    else if (state.isFlying) animState = state.speedHoriz > 4.5 ? 'fly' : 'hover';
    else if (state.landingTimer > 0) animState = 'landing';
    else if (!state.grounded) {
      animState = state.jumpCount >= 3 ? 'triple_jump' : state.jumpCount === 2 ? 'double_jump' : 'jump';
    } else if (canWaterRun && state.speedHoriz > 4) animState = 'water_run';
    else if (state.pursuitActive && state.speedHoriz > 5) animState = 'pursuit';
    else if (state.speedHoriz >= prof.sprintSpeed * 1.08) animState = 'super_sprint';
    else if (state.speedHoriz >= prof.baseWalkSpeed * 0.9) animState = 'run';
    else if (state.speedHoriz > 0.6) animState = 'walk';

    const moveNorm = THREE.MathUtils.clamp(state.speedHoriz / Math.max(1, prof.superSpeed), 0, 1.4);
    return { animState, moveNorm, terrainY };
  }
}
