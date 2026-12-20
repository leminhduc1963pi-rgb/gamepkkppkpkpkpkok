import { CameraAnglePreset, SkillGroupKey } from '../types/game';
import { AudioKind } from './types_bridge';

/**
 * 9 canonical AAA MMORPG Skill Categories (1,020+ unique skills total)
 */
export type SkillCategory9 =
  | 'single_target'
  | 'aoe'
  | 'summoning'
  | 'transformation'
  | 'defensive'
  | 'teleportation'
  | 'ultimate'
  | 'internal_energy'
  | 'cc_support';

export type SkillElement =
  | 'fire'
  | 'ice'
  | 'lightning'
  | 'void'
  | 'holy'
  | 'dragon'
  | 'wind'
  | 'earth'
  | 'water'
  | 'cosmic'
  | 'qi'
  | 'physical'
  | 'light'
  | 'shadow'
  | 'nature';

export type SkillRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type SkillShaderType =
  | 'energy_core'
  | 'plasma'
  | 'fire'
  | 'ice'
  | 'lightning'
  | 'magical_rune'
  | 'energy_shield'
  | 'dissolve'
  | 'fresnel'
  | 'emissive'
  | 'shockwave'
  | 'refraction'
  | 'uv_distortion'
  | 'heat_distortion'
  | 'holographic'
  | 'black_hole';

export type SkillArchetypeVfxPattern =
  | 'pierce_thrust'
  | 'crescent_slash'
  | 'plasma_beam'
  | 'lightning_spear'
  | 'meteor_drop'
  | 'fire_tornado'
  | 'ice_storm'
  | 'dragon_breath'
  | 'cosmic_explosion'
  | 'black_hole_devour'
  | 'sword_rain'
  | 'shockwave_nova'
  | 'energy_dome'
  | 'orbital_arcs'
  | 'spirit_summon'
  | 'phoenix_rebirth'
  | 'avatar_transform'
  | 'void_rift'
  | 'time_crystal'
  | 'qi_meridian';

export type SkillVfxQualityTier = 'low' | 'medium' | 'high' | 'ultra' | 'cinematic';

export type SkillValidationStatus =
  | 'NOT_IMPLEMENTED'
  | 'IMPLEMENTED'
  | 'INTEGRATED'
  | 'TESTED'
  | 'VERIFIED';

export type LegacySkillCategory =
  | 'melee'
  | 'ranged'
  | 'aoe'
  | 'mobility'
  | 'defense'
  | 'summon'
  | 'ultimate';

export type LegacySkillEffectType =
  | 'none'
  | 'stun'
  | 'slow'
  | 'armorBreak'
  | 'shield'
  | 'counter'
  | 'stealth'
  | 'teleport'
  | 'lifesteal'
  | 'summon'
  | 'airborne'
  | 'timeFreeze'
  | 'reverseGravity'
  | 'transform';

export type LegacySkillVfxType =
  | 'slash'
  | 'beam'
  | 'fire'
  | 'ice'
  | 'lightning'
  | 'meteor'
  | 'shockwave'
  | 'dragon'
  | 'void'
  | 'holy'
  | 'tornado'
  | 'lava'
  | 'water'
  | 'portal'
  | 'galaxy';

export type LegacySkillAnimType =
  | 'auto'
  | 'flyDive'
  | 'slide'
  | 'teleport'
  | 'pillar'
  | 'vortex'
  | 'kick'
  | 'flurry'
  | 'counter'
  | 'cast'
  | 'transform'
  | 'slash'
  | 'ranged';

export interface SkillVFXProfile {
  pattern: SkillArchetypeVfxPattern;
  shaderType: SkillShaderType;
  castingVfx: string;
  chargingVfx: string;
  mainVfx: string;
  impactVfx: string;
  secondaryVfx: string;
  dissipationVfx: string;
  coreColorHex: number;
  edgeColorHex: number;
  accentColorHex: number;
  particleCount: number;
  ribbonCount: number;
  ringCount: number;
  hasEnergyCore: boolean;
  hasEnergyDome: boolean;
  hasOrbitalArcs: boolean;
  hasGroundCrack: boolean;
  hasDebris: boolean;
  hasDynamicFlash: boolean;
  isNineStageUltimate: boolean;
  durationSec: number;
}

export interface SkillAudioProfile {
  castSound: AudioKind;
  releaseSound: AudioKind;
  impactSound: AudioKind;
  explosionSound: AudioKind;
  pitchScale: number;
  bassGain: number;
  reverbMix: number;
}

export interface SkillCameraProfile {
  cameraHint: CameraAnglePreset | 'none';
  shakeIntensity: number;
  shakeDuration: number;
  zoomFovDelta: number;
  allowSlowMo: boolean;
}

export interface SkillCombatProfile {
  castRange: number;
  hitboxRadius: number;
  damageMultiplier: number;
  cooldown: number;
  mpCost: number;
  castTime: number;
  knockback: number;
  projectileSpeed: number;
  isMultiHit: boolean;
  hitCount: number;
  maxTargets: number;
  effect: LegacySkillEffectType;
}

export interface SkillPerformanceProfile {
  budgetCost: number; // 1..10
  lodDistance: number;
  poolPriority: number; // 1..5
  minQualityForFullLayers: SkillVfxQualityTier;
}

export interface SkillDefinition {
  // 23-field AAA Unique Visual & Gameplay Identity
  skillId: string; // e.g. SK-ST-001
  slot: number; // 1..220+
  name: string;
  category9: SkillCategory9;
  legacyCategory: LegacySkillCategory;
  group: SkillGroupKey;
  rarity: SkillRarity;
  element: SkillElement;
  description: string;
  animType: LegacySkillAnimType;
  vfxType: LegacySkillVfxType;
  vfx: SkillVFXProfile;
  audio: SkillAudioProfile;
  camera: SkillCameraProfile;
  combat: SkillCombatProfile;
  performance: SkillPerformanceProfile;
  status: SkillValidationStatus;
}

export interface SkillUpgradeState {
  level: number; // 1..10
  unlocked: boolean;
}

export const CATEGORY9_META: Record<
  SkillCategory9,
  { label: string; shortLabel: string; code: string; targetCount: number }
> = {
  single_target: { label: 'Đơn Mục Tiêu', shortLabel: 'Đơn Mục Tiêu', code: 'ST', targetCount: 30 },
  aoe: { label: 'Diện Rộng (AOE)', shortLabel: 'Diện Rộng', code: 'AOE', targetCount: 40 },
  summoning: { label: 'Triệu Hồi Thần Thú', shortLabel: 'Triệu Hồi', code: 'SUM', targetCount: 25 },
  transformation: { label: 'Biến Thân Thần Ma', shortLabel: 'Biến Thân', code: 'TRF', targetCount: 20 },
  defensive: { label: 'Phòng Thủ & Khiên', shortLabel: 'Phòng Thủ', code: 'DEF', targetCount: 20 },
  teleportation: { label: 'Thân Pháp & Đột Kích', shortLabel: 'Đột Kích', code: 'TEL', targetCount: 15 },
  ultimate: { label: 'Tối Thượng 9 Giai Đoạn', shortLabel: 'Tối Thượng', code: 'ULT', targetCount: 30 },
  internal_energy: { label: 'Nội Công & Khí Công', shortLabel: 'Nội Công', code: 'QI', targetCount: 20 },
  cc_support: { label: 'Khống Chế & Hỗ Trợ', shortLabel: 'Khống Chế', code: 'CC', targetCount: 20 },
};

export const ELEMENT_PALETTE: Record<
  SkillElement,
  { label: string; core: number; edge: number; accent: number; shader: SkillShaderType }
> = {
  fire: { label: 'Hỏa', core: 0xfff3b0, edge: 0xff5a1f, accent: 0xdc2626, shader: 'fire' },
  ice: { label: 'Băng', core: 0xe0f2fe, edge: 0x38bdf8, accent: 0x0284c7, shader: 'ice' },
  lightning: { label: 'Lôi', core: 0xfef9c3, edge: 0x60a5fa, accent: 0x818cf8, shader: 'lightning' },
  void: { label: 'Hư Không', core: 0xf5d0fe, edge: 0xa855f7, accent: 0x4c1d95, shader: 'black_hole' },
  holy: { label: 'Thánh Quang', core: 0xffffff, edge: 0xfacc15, accent: 0xf59e0b, shader: 'emissive' },
  dragon: { label: 'Long Khí', core: 0xfef08a, edge: 0x0ea5e9, accent: 0xf97316, shader: 'plasma' },
  wind: { label: 'Phong', core: 0xd1fae5, edge: 0x34d399, accent: 0x059669, shader: 'uv_distortion' },
  earth: { label: 'Địa Chấn', core: 0xfde68a, edge: 0xd97706, accent: 0x78350f, shader: 'heat_distortion' },
  water: { label: 'Thủy', core: 0xcffafe, edge: 0x06b6d4, accent: 0x0369a1, shader: 'refraction' },
  cosmic: { label: 'Tinh Hà', core: 0xe9d5ff, edge: 0xc084fc, accent: 0x38bdf8, shader: 'holographic' },
  qi: { label: 'Chân Khí', core: 0xffffff, edge: 0x22d3ee, accent: 0xfacc15, shader: 'energy_core' },
  physical: { label: 'Võ Đạo', core: 0xfef2f2, edge: 0xfb7185, accent: 0xf59e0b, shader: 'shockwave' },
  light: { label: 'Quang Minh', core: 0xffffff, edge: 0xfde047, accent: 0x38bdf8, shader: 'emissive' },
  shadow: { label: 'Bóng Tối', core: 0xd8b4fe, edge: 0x6b21a8, accent: 0x1e1b4b, shader: 'dissolve' },
  nature: { label: 'Độc & Sinh', core: 0xd9f99d, edge: 0x65a30d, accent: 0x14532d, shader: 'fresnel' },
};

/**
 * Infinite-Expansion SkillRegistry: manages 220+ unique skills and allows runtime registration
 * up to 500, 1000+ skills without touching core combat/VFX code.
 */
class SkillRegistryImpl {
  private readonly byId = new Map<string, SkillDefinition>();
  private readonly bySlot = new Map<number, SkillDefinition>();
  private readonly ordered: SkillDefinition[] = [];
  private readonly upgrades = new Map<string, SkillUpgradeState>();

  public registerSkill(def: SkillDefinition): void {
    if (this.byId.has(def.skillId)) {
      const idx = this.ordered.findIndex((s) => s.skillId === def.skillId);
      if (idx >= 0) this.ordered[idx] = def;
    } else {
      this.ordered.push(def);
    }
    this.byId.set(def.skillId, def);
    this.bySlot.set(def.slot, def);
    if (!this.upgrades.has(def.skillId)) {
      this.upgrades.set(def.skillId, { level: 1, unlocked: true });
    }
  }

  public registerBatch(defs: SkillDefinition[]): void {
    for (let i = 0; i < defs.length; i++) {
      this.registerSkill(defs[i]);
    }
  }

  public getById(skillId: string): SkillDefinition | undefined {
    return this.byId.get(skillId);
  }

  public getBySlot(slot: number): SkillDefinition | undefined {
    return this.bySlot.get(slot);
  }

  public getAll(): SkillDefinition[] {
    return this.ordered;
  }

  public getCount(): number {
    return this.ordered.length;
  }

  public getUpgradeState(skillId: string): SkillUpgradeState {
    return this.upgrades.get(skillId) || { level: 1, unlocked: true };
  }

  public upgradeSkill(skillId: string): SkillUpgradeState {
    const cur = this.getUpgradeState(skillId);
    const next: SkillUpgradeState = {
      unlocked: true,
      level: Math.min(10, cur.level + 1),
    };
    this.upgrades.set(skillId, next);
    return next;
  }

  public getLevelDamageScale(skillId: string): number {
    const st = this.getUpgradeState(skillId);
    return 1 + (st.level - 1) * 0.12;
  }

  public getLevelRadiusScale(skillId: string): number {
    const st = this.getUpgradeState(skillId);
    return 1 + (st.level - 1) * 0.04;
  }

  public getLevelCooldownScale(skillId: string): number {
    const st = this.getUpgradeState(skillId);
    return Math.max(0.68, 1 - (st.level - 1) * 0.03);
  }

  public getCountsByCategory(): Record<SkillCategory9, number> {
    const out: Record<SkillCategory9, number> = {
      single_target: 0,
      aoe: 0,
      summoning: 0,
      transformation: 0,
      defensive: 0,
      teleportation: 0,
      ultimate: 0,
      internal_energy: 0,
      cc_support: 0,
    };
    for (let i = 0; i < this.ordered.length; i++) {
      out[this.ordered[i].category9]++;
    }
    return out;
  }
}

export const SkillRegistry = new SkillRegistryImpl();
