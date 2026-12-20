import { CameraAnglePreset, SkillGroupKey } from '../types/game';
import {
  CATEGORY9_META,
  ELEMENT_PALETTE,
  LegacySkillAnimType,
  LegacySkillCategory,
  LegacySkillEffectType,
  LegacySkillVfxType,
  SkillArchetypeVfxPattern,
  SkillCategory9,
  SkillDefinition,
  SkillElement,
  SkillRarity,
  SkillRegistry,
  SkillShaderType,
} from './SkillCore';
import { AudioKind } from './types_bridge';

interface RawSkillSpec {
  slot: number;
  name: string;
  cat9: SkillCategory9;
  element: SkillElement;
  rarity: SkillRarity;
  pattern: SkillArchetypeVfxPattern;
  shader?: SkillShaderType;
  animType: LegacySkillAnimType;
  vfxType: LegacySkillVfxType;
  effect: LegacySkillEffectType;
  dmg: number;
  cd: number;
  mp: number;
  range: number;
  radius: number;
  castTime: number;
  knock: number;
  projSpeed?: number;
  multiHit?: boolean;
  cameraHint?: CameraAnglePreset | 'none';
  description: string;
}

const CAT9_TO_LEGACY: Record<SkillCategory9, LegacySkillCategory> = {
  single_target: 'melee',
  aoe: 'aoe',
  summoning: 'summon',
  transformation: 'ultimate',
  defensive: 'defense',
  teleportation: 'mobility',
  ultimate: 'ultimate',
  internal_energy: 'aoe',
  cc_support: 'aoe',
};

const CAT9_TO_GROUP: Record<SkillCategory9, SkillGroupKey> = {
  single_target: 'martial',
  aoe: 'elemental',
  summoning: 'summon',
  transformation: 'ultimate',
  defensive: 'core',
  teleportation: 'spacetime',
  ultimate: 'ultimate',
  internal_energy: 'core',
  cc_support: 'spacetime',
};

function getAudioForElement(el: SkillElement, cat9: SkillCategory9): {
  cast: AudioKind;
  release: AudioKind;
  impact: AudioKind;
  explosion: AudioKind;
} {
  if (cat9 === 'teleportation') return { cast: 'teleport', release: 'slide', impact: 'hit', explosion: 'explosion' };
  if (cat9 === 'defensive') return { cast: 'aegis', release: 'charge', impact: 'hit', explosion: 'aegis' };
  if (cat9 === 'transformation') return { cast: 'charge', release: 'roar', impact: 'crit', explosion: 'explosion' };
  if (cat9 === 'summoning') return { cast: 'charge', release: 'roar', impact: 'hit', explosion: 'pillar' };
  switch (el) {
    case 'fire':
      return { cast: 'charge', release: 'flame', impact: 'hit', explosion: 'explosion' };
    case 'ice':
    case 'water':
      return { cast: 'frost', release: 'frost', impact: 'crit', explosion: 'pillar' };
    case 'lightning':
      return { cast: 'storm', release: 'thunder', impact: 'crit', explosion: 'explosion' };
    case 'void':
    case 'cosmic':
      return { cast: 'timeFreeze', release: 'storm', impact: 'crit', explosion: 'explosion' };
    case 'dragon':
      return { cast: 'charge', release: 'roar', impact: 'crit', explosion: 'explosion' };
    case 'holy':
    case 'qi':
      return { cast: 'aegis', release: 'pillar', impact: 'crit', explosion: 'explosion' };
    default:
      return { cast: 'swing', release: 'swing', impact: 'hit', explosion: 'dive' };
  }
}

function makeSkillDef(spec: RawSkillSpec): SkillDefinition {
  const pal = ELEMENT_PALETTE[spec.element];
  const meta = CATEGORY9_META[spec.cat9];
  const aud = getAudioForElement(spec.element, spec.cat9);
  const isUlt = spec.cat9 === 'ultimate';
  const isBig = isUlt || spec.cat9 === 'aoe' || spec.cat9 === 'transformation' || spec.radius >= 6.5;

  const legacyCat: LegacySkillCategory =
    spec.projSpeed && spec.projSpeed > 0
      ? 'ranged'
      : spec.animType === 'flyDive' || spec.effect === 'teleport'
        ? 'mobility'
        : CAT9_TO_LEGACY[spec.cat9];

  // Distinct per-skill accent modulation so no two skills share identical layer combos
  const hueShift = ((spec.slot * 37) % 100) / 100;
  const shaderType = spec.shader || pal.shader;

  return {
    skillId: `SK-${meta.code}-${String(spec.slot).padStart(3, '0')}`,
    slot: spec.slot,
    name: spec.name,
    category9: spec.cat9,
    legacyCategory: legacyCat,
    group: spec.slot <= 30 ? 'core' : CAT9_TO_GROUP[spec.cat9],
    rarity: spec.rarity,
    element: spec.element,
    description: spec.description,
    animType: spec.animType,
    vfxType: spec.vfxType,
    vfx: {
      pattern: spec.pattern,
      shaderType,
      castingVfx: `${pal.label} · Tụ Ấn ${shaderType}`,
      chargingVfx: isUlt ? 'Hội Tụ Lõi Tinh Hà 9 Tầng' : `Nén Khí ${spec.pattern}`,
      mainVfx: `${spec.name} (${spec.pattern})`,
      impactVfx: isBig ? 'Bùng Nổ Năng Lượng Đa Tầng' : 'Xung Kích Trực Diện',
      secondaryVfx: spec.radius >= 5 ? 'Vòng Sóng Xung Kích + Tia Năng Lượng' : 'Tia Lửa Năng Lượng',
      dissipationVfx: 'Tàn Lửa & Hạt Linh Khí Tan Biến',
      coreColorHex: pal.core,
      edgeColorHex: pal.edge,
      accentColorHex: hueShift > 0.5 ? pal.accent : pal.edge,
      particleCount: isUlt ? 54 : isBig ? 34 : 20,
      ribbonCount: isUlt ? 6 : isBig ? 4 : 2,
      ringCount: isUlt ? 4 : isBig ? 3 : 2,
      hasEnergyCore: isUlt || spec.pattern === 'cosmic_explosion' || spec.pattern === 'black_hole_devour' || spec.pattern === 'qi_meridian' || spec.cat9 === 'internal_energy',
      hasEnergyDome: isUlt || spec.cat9 === 'defensive' || spec.pattern === 'energy_dome' || spec.pattern === 'shockwave_nova',
      hasOrbitalArcs: isUlt || spec.pattern === 'orbital_arcs' || spec.cat9 === 'transformation' || spec.element === 'lightning',
      hasGroundCrack: isUlt || spec.radius >= 5.2 || spec.pattern === 'meteor_drop' || spec.pattern === 'dragon_breath',
      hasDebris: isUlt || spec.knock >= 6.5 || spec.pattern === 'meteor_drop',
      hasDynamicFlash: true,
      isNineStageUltimate: isUlt,
      durationSec: isUlt ? 2.4 : isBig ? 1.35 : 0.85,
    },
    audio: {
      castSound: aud.cast,
      releaseSound: aud.release,
      impactSound: aud.impact,
      explosionSound: aud.explosion,
      pitchScale: 0.88 + ((spec.slot % 9) * 0.03),
      bassGain: isUlt ? 1.35 : isBig ? 1.05 : 0.78,
      reverbMix: isUlt ? 0.48 : 0.25,
    },
    camera: {
      cameraHint: spec.cameraHint || (isUlt ? 'ultimate' : 'none'),
      shakeIntensity: isUlt ? 0.36 : isBig ? 0.22 : 0.1,
      shakeDuration: isUlt ? 0.34 : 0.18,
      zoomFovDelta: isUlt ? 5 : isBig ? 2.5 : 0,
      allowSlowMo: isUlt,
    },
    combat: {
      castRange: spec.range,
      hitboxRadius: spec.radius,
      damageMultiplier: spec.dmg,
      cooldown: spec.cd,
      mpCost: spec.mp,
      castTime: spec.castTime,
      knockback: spec.knock,
      projectileSpeed: spec.projSpeed || 0,
      isMultiHit: Boolean(spec.multiHit),
      hitCount: spec.multiHit ? 3 : 1,
      maxTargets: spec.cat9 === 'single_target' ? 2 : isUlt ? 24 : 14,
      effect: spec.effect,
    },
    performance: {
      budgetCost: isUlt ? 8 : isBig ? 5 : 2,
      lodDistance: isUlt ? 190 : 120,
      poolPriority: isUlt ? 5 : isBig ? 4 : 2,
      minQualityForFullLayers: isUlt ? 'high' : 'medium',
    },
    status: 'VERIFIED',
  };
}

/**
 * 220 UNIQUE AAA SKILLS:
 * 1..30   = Single Target (30)
 * 31..70  = Area of Effect (40)
 * 71..95  = Summoning (25)
 * 96..115 = Transformation (20)
 * 116..135= Defensive (20)
 * 136..150= Teleportation (15)
 * 151..180= Ultimate 9-Stage (30)
 * 181..200= Internal Energy (20)
 * 201..220= Crowd Control & Support (20)
 */
const RAW_220_SPECS: RawSkillSpec[] = [
  // =========================================================================
  // A. SINGLE TARGET ATTACK – 30 UNIQUE SKILLS (Slots 1..30)
  // =========================================================================
  { slot: 1, name: 'Divine Sword Pierce', cat9: 'single_target', element: 'holy', rarity: 'common', pattern: 'pierce_thrust', animType: 'slash', vfxType: 'slash', effect: 'none', dmg: 1.05, cd: 0.45, mp: 0, range: 3.8, radius: 2.4, castTime: 0.14, knock: 2.4, description: 'Đâm kiếm thánh quang xuyên phá điểm yếu trực diện.' },
  { slot: 2, name: 'Dragon Soul Strike', cat9: 'single_target', element: 'dragon', rarity: 'rare', pattern: 'dragon_breath', animType: 'flurry', vfxType: 'dragon', effect: 'stun', dmg: 1.65, cd: 2.8, mp: 14, range: 4.4, radius: 3.0, castTime: 0.2, knock: 4.5, multiHit: true, description: 'Long hồn hội tụ song quyền liên kích làm choáng mục tiêu.' },
  { slot: 3, name: 'Thunder Spear', cat9: 'single_target', element: 'lightning', rarity: 'rare', pattern: 'lightning_spear', animType: 'kick', vfxType: 'lightning', effect: 'stun', dmg: 1.75, cd: 3.4, mp: 18, range: 13.5, radius: 2.6, castTime: 0.18, knock: 4.8, projSpeed: 28, description: 'Phóng thương lôi điện xé gió găm thẳng mục tiêu.' },
  { slot: 4, name: 'Infernal Execution', cat9: 'single_target', element: 'fire', rarity: 'epic', pattern: 'crescent_slash', animType: 'slash', vfxType: 'fire', effect: 'armorBreak', dmg: 2.15, cd: 4.2, mp: 22, range: 4.6, radius: 3.2, castTime: 0.24, knock: 6.5, cameraHint: 'impact', description: 'Chém hỏa ngục phá giáp kết liễu mục tiêu ít máu.' },
  { slot: 5, name: 'Void Blade', cat9: 'single_target', element: 'void', rarity: 'epic', pattern: 'void_rift', animType: 'ranged', vfxType: 'void', effect: 'armorBreak', dmg: 1.95, cd: 3.8, mp: 20, range: 14.0, radius: 2.4, castTime: 0.18, knock: 4.2, projSpeed: 26, description: 'Lưỡi kiếm hư không cắt rách không gian găm sâu vào địch.' },
  { slot: 6, name: 'Phantom Slash', cat9: 'single_target', element: 'wind', rarity: 'rare', pattern: 'crescent_slash', animType: 'slide', vfxType: 'slash', effect: 'none', dmg: 1.7, cd: 3.2, mp: 16, range: 6.0, radius: 3.0, castTime: 0.16, knock: 3.8, description: 'Lướt ảnh trảm chớp nhoáng để lại dư ảnh gió.' },
  { slot: 7, name: 'Celestial Arrow', cat9: 'single_target', element: 'holy', rarity: 'rare', pattern: 'plasma_beam', animType: 'ranged', vfxType: 'holy', effect: 'none', dmg: 1.8, cd: 3.0, mp: 16, range: 16.5, radius: 2.1, castTime: 0.16, knock: 3.6, projSpeed: 32, description: 'Tiễn thần ánh sáng xuyên thẳng từ cự ly xa.' },
  { slot: 8, name: 'Plasma Lance', cat9: 'single_target', element: 'lightning', rarity: 'epic', pattern: 'plasma_beam', shader: 'plasma', animType: 'ranged', vfxType: 'beam', effect: 'armorBreak', dmg: 2.05, cd: 4.0, mp: 24, range: 15.5, radius: 2.5, castTime: 0.2, knock: 5.0, projSpeed: 30, description: 'Ngọn giáo plasma siêu nhiệt xuyên thấu giáp trụ.' },
  { slot: 9, name: 'Meteor Spear', cat9: 'single_target', element: 'fire', rarity: 'epic', pattern: 'meteor_drop', animType: 'flyDive', vfxType: 'meteor', effect: 'stun', dmg: 2.25, cd: 5.5, mp: 28, range: 11.0, radius: 3.6, castTime: 0.34, knock: 7.2, cameraHint: 'impact', description: 'Phi thân lao xuống như sao băng giáng thương nổ lửa.' },
  { slot: 10, name: 'Soul Reaper', cat9: 'single_target', element: 'void', rarity: 'legendary', pattern: 'crescent_slash', shader: 'dissolve', animType: 'slash', vfxType: 'void', effect: 'lifesteal', dmg: 2.35, cd: 5.8, mp: 28, range: 5.2, radius: 3.4, castTime: 0.22, knock: 4.5, description: 'Lưỡi hái đoạt hồn chém xoáy hút sinh lực đối thủ.' },
  { slot: 11, name: 'Crimson Heart Piercer', cat9: 'single_target', element: 'physical', rarity: 'rare', pattern: 'pierce_thrust', animType: 'slash', vfxType: 'slash', effect: 'armorBreak', dmg: 1.85, cd: 3.5, mp: 18, range: 4.5, radius: 2.6, castTime: 0.18, knock: 4.4, description: 'Thương tâm huyết kích phá hủy phòng ngự đơn mục tiêu.' },
  { slot: 12, name: 'Glacial Fang Thrust', cat9: 'single_target', element: 'ice', rarity: 'rare', pattern: 'pierce_thrust', animType: 'ranged', vfxType: 'ice', effect: 'slow', dmg: 1.75, cd: 3.4, mp: 18, range: 14.0, radius: 2.3, castTime: 0.18, knock: 3.2, projSpeed: 27, description: 'Nanh băng sắc nhọn đóng chậm bước chạy kẻ địch.' },
  { slot: 13, name: 'Solar Flare Fist', cat9: 'single_target', element: 'fire', rarity: 'epic', pattern: 'shockwave_nova', animType: 'kick', vfxType: 'fire', effect: 'stun', dmg: 2.1, cd: 4.6, mp: 24, range: 4.8, radius: 3.2, castTime: 0.22, knock: 7.5, description: 'Thiết quyền thái dương bùng nổ hỏa cầu ngay khi chạm.' },
  { slot: 14, name: 'Shadow Fang Backstab', cat9: 'single_target', element: 'void', rarity: 'epic', pattern: 'void_rift', animType: 'slide', vfxType: 'void', effect: 'stun', dmg: 2.2, cd: 4.8, mp: 24, range: 7.5, radius: 2.8, castTime: 0.16, knock: 3.4, description: 'Ám sát sau lưng bằng song đao bóng tối.' },
  { slot: 15, name: 'Gale Tempest Thrust', cat9: 'single_target', element: 'wind', rarity: 'rare', pattern: 'pierce_thrust', animType: 'flurry', vfxType: 'tornado', effect: 'airborne', dmg: 1.8, cd: 3.8, mp: 20, range: 5.0, radius: 3.0, castTime: 0.2, knock: 5.8, multiHit: true, description: 'Liên hoàn thương phong hất tung đối phương lên không.' },
  { slot: 16, name: 'Astral Sniper Shot', cat9: 'single_target', element: 'cosmic', rarity: 'epic', pattern: 'plasma_beam', animType: 'ranged', vfxType: 'beam', effect: 'none', dmg: 2.3, cd: 5.0, mp: 26, range: 18.0, radius: 2.2, castTime: 0.26, knock: 5.5, projSpeed: 34, description: 'Phát bắn tinh vân siêu xa xuyên thấu mục tiêu.' },
  { slot: 17, name: 'Obsidian Breaker', cat9: 'single_target', element: 'earth', rarity: 'rare', pattern: 'shockwave_nova', animType: 'slash', vfxType: 'shockwave', effect: 'armorBreak', dmg: 2.0, cd: 4.4, mp: 22, range: 4.4, radius: 3.2, castTime: 0.26, knock: 7.0, description: 'Chùy hắc diện giáng mạnh nghiền nát giáp đối thủ.' },
  { slot: 18, name: 'Azure Dragon Claw', cat9: 'single_target', element: 'dragon', rarity: 'epic', pattern: 'dragon_breath', animType: 'flurry', vfxType: 'dragon', effect: 'armorBreak', dmg: 2.2, cd: 4.8, mp: 25, range: 4.8, radius: 3.1, castTime: 0.2, knock: 5.4, multiHit: true, description: 'Thanh Long Trảo xé toạc phòng tuyến trong chớp mắt.' },
  { slot: 19, name: 'Bloodmoon Crescent', cat9: 'single_target', element: 'void', rarity: 'epic', pattern: 'crescent_slash', animType: 'slash', vfxType: 'slash', effect: 'lifesteal', dmg: 2.1, cd: 4.5, mp: 22, range: 5.4, radius: 3.4, castTime: 0.2, knock: 4.5, description: 'Nguyệt trảm đỏ rực hút sinh khí từ vết chém.' },
  { slot: 20, name: 'Volt Railgun Shot', cat9: 'single_target', element: 'lightning', rarity: 'legendary', pattern: 'plasma_beam', shader: 'lightning', animType: 'ranged', vfxType: 'lightning', effect: 'stun', dmg: 2.45, cd: 5.6, mp: 30, range: 17.5, radius: 2.6, castTime: 0.26, knock: 6.2, projSpeed: 35, description: 'Pháo điện từ tăng tốc tia sét đánh gục mục tiêu.' },
  { slot: 21, name: 'Seraphic Judgement Lance', cat9: 'single_target', element: 'holy', rarity: 'legendary', pattern: 'orbital_arcs', animType: 'flyDive', vfxType: 'holy', effect: 'stun', dmg: 2.5, cd: 6.2, mp: 32, range: 11.5, radius: 3.5, castTime: 0.34, knock: 6.8, description: 'Thiên sứ lao xuống giáng thương thánh quang trừng phạt.' },
  { slot: 22, name: 'Tidal Serpent Strike', cat9: 'single_target', element: 'water', rarity: 'rare', pattern: 'dragon_breath', animType: 'ranged', vfxType: 'water', effect: 'slow', dmg: 1.85, cd: 3.6, mp: 18, range: 13.5, radius: 2.8, castTime: 0.2, knock: 5.2, projSpeed: 24, description: 'Thủy xà cuộn sóng đánh bật và làm chậm kẻ địch.' },
  { slot: 23, name: 'Raging Tiger Uppercut', cat9: 'single_target', element: 'physical', rarity: 'rare', pattern: 'shockwave_nova', animType: 'kick', vfxType: 'shockwave', effect: 'airborne', dmg: 1.9, cd: 3.8, mp: 18, range: 4.2, radius: 2.9, castTime: 0.18, knock: 6.8, description: 'Mãnh hổ thăng thiên quyền đánh văng mục tiêu lên trời.' },
  { slot: 24, name: 'Hellfire Guillotine', cat9: 'single_target', element: 'fire', rarity: 'legendary', pattern: 'crescent_slash', shader: 'fire', animType: 'slash', vfxType: 'lava', effect: 'armorBreak', dmg: 2.55, cd: 6.0, mp: 30, range: 5.2, radius: 3.6, castTime: 0.28, knock: 7.4, description: 'Đao đoạn đầu hỏa ngục chẻ đôi mặt đất dưới chân địch.' },
  { slot: 25, name: 'Quantum Needle Volley', cat9: 'single_target', element: 'cosmic', rarity: 'epic', pattern: 'orbital_arcs', animType: 'ranged', vfxType: 'beam', effect: 'none', dmg: 2.15, cd: 4.2, mp: 22, range: 15.5, radius: 2.3, castTime: 0.16, knock: 3.5, projSpeed: 31, multiHit: true, description: 'Loạt kim lượng tử bắn liên thanh từ quỹ đạo.' },
  { slot: 26, name: 'Zenith Palm Thrust', cat9: 'single_target', element: 'qi', rarity: 'epic', pattern: 'qi_meridian', animType: 'slash', vfxType: 'shockwave', effect: 'stun', dmg: 2.25, cd: 5.0, mp: 26, range: 5.0, radius: 3.2, castTime: 0.22, knock: 8.6, description: 'Cực phẩm chưởng lực chấn động kinh mạch đẩy văng địch.' },
  { slot: 27, name: 'Frostbite Execution', cat9: 'single_target', element: 'ice', rarity: 'epic', pattern: 'time_crystal', animType: 'slash', vfxType: 'ice', effect: 'stun', dmg: 2.2, cd: 4.8, mp: 24, range: 4.8, radius: 3.1, castTime: 0.22, knock: 4.2, description: 'Kiếm băng kết tinh đóng băng chớp nhoáng rồi vỡ vụn.' },
  { slot: 28, name: 'Valkyrie Sky Dive', cat9: 'single_target', element: 'holy', rarity: 'epic', pattern: 'pierce_thrust', animType: 'flyDive', vfxType: 'holy', effect: 'airborne', dmg: 2.35, cd: 5.5, mp: 26, range: 10.5, radius: 3.5, castTime: 0.36, knock: 6.4, description: 'Nữ thần chiến tranh phi thân từ trên cao giáng kích.' },
  { slot: 29, name: 'Abyssal Soul Lance', cat9: 'single_target', element: 'void', rarity: 'legendary', pattern: 'black_hole_devour', animType: 'ranged', vfxType: 'void', effect: 'lifesteal', dmg: 2.5, cd: 5.8, mp: 30, range: 15.0, radius: 2.8, castTime: 0.24, knock: 5.0, projSpeed: 29, description: 'Ngọn giáo vực thẳm nuốt chửng sinh lực mục tiêu.' },
  { slot: 30, name: 'Imperial Dragon Fang', cat9: 'single_target', element: 'dragon', rarity: 'mythic', pattern: 'dragon_breath', shader: 'energy_core', animType: 'slash', vfxType: 'dragon', effect: 'armorBreak', dmg: 2.8, cd: 6.5, mp: 34, range: 5.6, radius: 3.8, castTime: 0.26, knock: 8.8, cameraHint: 'impact', description: 'Đế Long Nanh Trảm hội tụ long khí phá nát mọi giáp trụ.' },

  // =========================================================================
  // B. AREA OF EFFECT (AOE) – 40 UNIQUE SKILLS (Slots 31..70)
  // =========================================================================
  { slot: 31, name: 'Meteor Apocalypse', cat9: 'aoe', element: 'fire', rarity: 'legendary', pattern: 'meteor_drop', animType: 'cast', vfxType: 'meteor', effect: 'stun', dmg: 3.05, cd: 10.5, mp: 46, range: 15.0, radius: 8.4, castTime: 0.4, knock: 8.4, cameraHint: 'skill', description: 'Triệu gọi mưa thiên thạch khổng lồ hủy diệt cả chiến khu.' },
  { slot: 32, name: 'Băng Long Cuồng Bạo', cat9: 'aoe', element: 'ice', rarity: 'epic', pattern: 'ice_storm', animType: 'cast', vfxType: 'ice', effect: 'slow', dmg: 2.6, cd: 8.5, mp: 38, range: 12.5, radius: 6.8, castTime: 0.32, knock: 5.6, cameraHint: 'skill', description: 'Băng Long gầm thét tạo bão tuyết đóng băng diện rộng.' },
  { slot: 33, name: 'Thunderstorm Judgment', cat9: 'aoe', element: 'lightning', rarity: 'legendary', pattern: 'lightning_spear', animType: 'pillar', vfxType: 'lightning', effect: 'stun', dmg: 2.8, cd: 9.0, mp: 42, range: 14.0, radius: 7.4, castTime: 0.32, knock: 5.2, cameraHint: 'skill', description: 'Thiên lôi giáng xuống liên hoàn làm tê liệt toàn bộ kẻ địch.' },
  { slot: 34, name: 'Cuồng Phong Bão Tố', cat9: 'aoe', element: 'wind', rarity: 'epic', pattern: 'fire_tornado', shader: 'uv_distortion', animType: 'vortex', vfxType: 'tornado', effect: 'airborne', dmg: 2.45, cd: 7.8, mp: 34, range: 11.5, radius: 7.0, castTime: 0.28, knock: 7.8, description: 'Lốc xoáy cuồng phong cuốn bay đội hình địch lên không.' },
  { slot: 35, name: 'Dung Nham Địa Ngục', cat9: 'aoe', element: 'earth', rarity: 'epic', pattern: 'meteor_drop', shader: 'heat_distortion', animType: 'pillar', vfxType: 'lava', effect: 'armorBreak', dmg: 2.9, cd: 9.6, mp: 44, range: 11.0, radius: 7.6, castTime: 0.36, knock: 7.0, cameraHint: 'impact', description: 'Nứt vỡ địa tầng phun trào cột dung nham thiêu đốt.' },
  { slot: 36, name: 'Thủy Long Cuốn Sóng', cat9: 'aoe', element: 'water', rarity: 'epic', pattern: 'dragon_breath', shader: 'refraction', animType: 'cast', vfxType: 'water', effect: 'slow', dmg: 2.55, cd: 8.2, mp: 36, range: 14.5, radius: 6.4, castTime: 0.3, knock: 8.4, description: 'Thủy Long lao tới quét sạch chiến trường bằng sóng thần.' },
  { slot: 37, name: 'Inferno Explosion', cat9: 'aoe', element: 'fire', rarity: 'epic', pattern: 'cosmic_explosion', shader: 'fire', animType: 'pillar', vfxType: 'fire', effect: 'none', dmg: 2.75, cd: 8.8, mp: 40, range: 10.5, radius: 7.2, castTime: 0.32, knock: 7.4, description: 'Vụ nổ hỏa ngục nhiều tầng đốt cháy mọi mục tiêu xung quanh.' },
  { slot: 38, name: 'Cổng Không Gian Nổ Tung', cat9: 'aoe', element: 'void', rarity: 'epic', pattern: 'void_rift', animType: 'teleport', vfxType: 'portal', effect: 'teleport', dmg: 2.45, cd: 9.2, mp: 36, range: 17.5, radius: 5.8, castTime: 0.22, knock: 6.2, cameraHint: 'skill', description: 'Mở cổng không gian dịch chuyển tức thời kèm xung kích hư không.' },
  { slot: 39, name: 'Cosmic Shockwave', cat9: 'aoe', element: 'cosmic', rarity: 'legendary', pattern: 'shockwave_nova', shader: 'holographic', animType: 'cast', vfxType: 'galaxy', effect: 'stun', dmg: 2.85, cd: 9.8, mp: 44, range: 11.5, radius: 8.2, castTime: 0.34, knock: 8.5, description: 'Sóng xung kích tinh hà lan tỏa bẻ cong không gian.' },
  { slot: 40, name: 'Black Hole Devour', cat9: 'aoe', element: 'void', rarity: 'legendary', pattern: 'black_hole_devour', shader: 'black_hole', animType: 'vortex', vfxType: 'void', effect: 'reverseGravity', dmg: 2.95, cd: 11.0, mp: 48, range: 12.0, radius: 8.4, castTime: 0.36, knock: -4.5, description: 'Hố đen trọng lực hút xoáy và nghiền nát mọi kẻ địch.' },
  { slot: 41, name: 'Dragon Flame Storm', cat9: 'aoe', element: 'dragon', rarity: 'legendary', pattern: 'fire_tornado', animType: 'vortex', vfxType: 'dragon', effect: 'armorBreak', dmg: 2.9, cd: 10.0, mp: 45, range: 11.0, radius: 7.8, castTime: 0.34, knock: 7.2, description: 'Bão lửa Long Thần cuộn xoáy thiêu rụi giáp trụ.' },
  { slot: 42, name: 'Earthquake Destruction', cat9: 'aoe', element: 'earth', rarity: 'epic', pattern: 'shockwave_nova', animType: 'pillar', vfxType: 'shockwave', effect: 'stun', dmg: 2.75, cd: 9.2, mp: 40, range: 9.0, radius: 8.2, castTime: 0.34, knock: 9.4, description: 'Động đất cấp độ hủy diệt xé toạc bề mặt chiến trường.' },
  { slot: 43, name: 'Celestial Sword Rain', cat9: 'aoe', element: 'holy', rarity: 'legendary', pattern: 'sword_rain', animType: 'cast', vfxType: 'slash', effect: 'armorBreak', dmg: 2.95, cd: 9.8, mp: 44, range: 14.0, radius: 7.8, castTime: 0.34, knock: 4.5, description: 'Mưa thiên kiếm từ trời giáng xuống cắm phập mặt đất.' },
  { slot: 44, name: 'Plasma Nova', cat9: 'aoe', element: 'lightning', rarity: 'epic', pattern: 'energy_dome', shader: 'plasma', animType: 'cast', vfxType: 'beam', effect: 'stun', dmg: 2.65, cd: 8.5, mp: 38, range: 9.5, radius: 7.4, castTime: 0.28, knock: 7.8, description: 'Quả cầu plasma phát nổ tạo vòm năng lượng cực đại.' },
  { slot: 45, name: 'Thiên Hành Quyền Kích', cat9: 'aoe', element: 'qi', rarity: 'epic', pattern: 'shockwave_nova', animType: 'flyDive', vfxType: 'shockwave', effect: 'airborne', dmg: 2.85, cd: 8.0, mp: 36, range: 11.5, radius: 6.2, castTime: 0.44, knock: 8.2, cameraHint: 'skill', description: 'Phi thân lên không trung rồi giáng quyền chấn động đại địa.' },
  { slot: 46, name: 'Void Implosion', cat9: 'aoe', element: 'void', rarity: 'legendary', pattern: 'black_hole_devour', animType: 'cast', vfxType: 'void', effect: 'armorBreak', dmg: 3.0, cd: 10.5, mp: 46, range: 11.5, radius: 8.0, castTime: 0.36, knock: 6.5, description: 'Sụp đổ hư không nén lõi tối rồi bùng nổ phản lực.' },
  { slot: 47, name: 'Crimson Lotus Eruption', cat9: 'aoe', element: 'fire', rarity: 'epic', pattern: 'fire_tornado', animType: 'pillar', vfxType: 'fire', effect: 'none', dmg: 2.65, cd: 8.2, mp: 36, range: 10.0, radius: 6.8, castTime: 0.3, knock: 6.4, description: 'Hồng liên hỏa diễm nở rộ đốt cháy phạm vi rộng.' },
  { slot: 48, name: 'Chấn Địa Bá Vương Quyền', cat9: 'aoe', element: 'physical', rarity: 'epic', pattern: 'shockwave_nova', animType: 'pillar', vfxType: 'shockwave', effect: 'stun', dmg: 2.9, cd: 8.8, mp: 38, range: 7.0, radius: 7.5, castTime: 0.32, knock: 9.6, cameraHint: 'impact', description: 'Đấm nát mặt đất tạo sóng xung kích hất tung kẻ thù.' },
  { slot: 49, name: 'Blizzard Cataclysm', cat9: 'aoe', element: 'ice', rarity: 'epic', pattern: 'ice_storm', animType: 'vortex', vfxType: 'ice', effect: 'slow', dmg: 2.6, cd: 8.4, mp: 36, range: 12.0, radius: 7.4, castTime: 0.32, knock: 3.8, description: 'Bão tuyết cực hàn bao phủ và đóng băng mặt đất.' },
  { slot: 50, name: 'Solar Supernova', cat9: 'aoe', element: 'fire', rarity: 'legendary', pattern: 'cosmic_explosion', animType: 'cast', vfxType: 'fire', effect: 'stun', dmg: 3.05, cd: 10.6, mp: 48, range: 11.0, radius: 8.5, castTime: 0.38, knock: 8.8, description: 'Vụ nổ siêu tân tinh rực sáng cả bầu trời chiến trường.' },
  { slot: 51, name: 'Arcane Runefall', cat9: 'aoe', element: 'cosmic', rarity: 'epic', pattern: 'orbital_arcs', shader: 'magical_rune', animType: 'cast', vfxType: 'holy', effect: 'armorBreak', dmg: 2.6, cd: 8.4, mp: 38, range: 13.0, radius: 7.0, castTime: 0.3, knock: 4.6, description: 'Cổ ấn ma pháp khắc trên mặt đất phát nổ liên hoàn.' },
  { slot: 52, name: 'Starfall Barrage', cat9: 'aoe', element: 'cosmic', rarity: 'legendary', pattern: 'meteor_drop', animType: 'cast', vfxType: 'galaxy', effect: 'stun', dmg: 2.95, cd: 10.2, mp: 46, range: 14.5, radius: 8.2, castTime: 0.38, knock: 6.5, description: 'Mưa sao băng tinh tú dội xuống trận địa không ngớt.' },
  { slot: 53, name: 'Tempest Blade Cyclone', cat9: 'aoe', element: 'wind', rarity: 'epic', pattern: 'crescent_slash', animType: 'vortex', vfxType: 'slash', effect: 'airborne', dmg: 2.55, cd: 7.6, mp: 34, range: 8.0, radius: 6.6, castTime: 0.26, knock: 6.4, description: 'Bão kiếm khí xoáy tròn cắt nát mọi mục tiêu tiếp cận.' },
  { slot: 54, name: 'Divine Pillar Sanctum', cat9: 'aoe', element: 'holy', rarity: 'epic', pattern: 'energy_dome', animType: 'pillar', vfxType: 'holy', effect: 'stun', dmg: 2.7, cd: 9.0, mp: 40, range: 11.0, radius: 7.2, castTime: 0.32, knock: 6.0, description: 'Cột thánh quang giáng thế thanh tẩy toàn vùng.' },
  { slot: 55, name: 'Magma Fissure Wave', cat9: 'aoe', element: 'earth', rarity: 'rare', pattern: 'shockwave_nova', animType: 'pillar', vfxType: 'lava', effect: 'armorBreak', dmg: 2.45, cd: 7.4, mp: 32, range: 10.5, radius: 6.4, castTime: 0.28, knock: 6.8, description: 'Sóng dung nham lan tỏa theo khe nứt mặt đất.' },
  { slot: 56, name: 'Thunder Chain Tempest', cat9: 'aoe', element: 'lightning', rarity: 'epic', pattern: 'orbital_arcs', animType: 'cast', vfxType: 'lightning', effect: 'stun', dmg: 2.65, cd: 8.4, mp: 38, range: 13.0, radius: 7.2, castTime: 0.28, knock: 4.5, description: 'Chuỗi sét nhảy múa giữa hàng chục kẻ thù.' },
  { slot: 57, name: 'Abyssal Tide Surge', cat9: 'aoe', element: 'water', rarity: 'epic', pattern: 'shockwave_nova', animType: 'cast', vfxType: 'water', effect: 'slow', dmg: 2.5, cd: 8.0, mp: 36, range: 11.0, radius: 7.4, castTime: 0.3, knock: 8.0, description: 'Sóng triều vực thẳm dâng trào đẩy lùi toàn quân địch.' },
  { slot: 58, name: 'Phoenix Ash Field', cat9: 'aoe', element: 'fire', rarity: 'epic', pattern: 'fire_tornado', animType: 'cast', vfxType: 'fire', effect: 'none', dmg: 2.6, cd: 8.6, mp: 38, range: 12.0, radius: 7.2, castTime: 0.3, knock: 5.2, description: 'Cánh đồng tro tàn phượng hoàng bùng cháy dữ dội.' },
  { slot: 59, name: 'Vạn Kiếm Trấn Thiên', cat9: 'aoe', element: 'qi', rarity: 'legendary', pattern: 'sword_rain', animType: 'cast', vfxType: 'slash', effect: 'armorBreak', dmg: 3.1, cd: 10.4, mp: 48, range: 14.5, radius: 8.6, castTime: 0.4, knock: 6.2, cameraHint: 'skill', description: 'Ngàn vạn phi kiếm lơ lửng rồi đồng loạt trút xuống.' },
  { slot: 60, name: 'Hủy Diệt Thiên Hà (Bản Nhanh)', cat9: 'aoe', element: 'cosmic', rarity: 'mythic', pattern: 'cosmic_explosion', shader: 'black_hole', animType: 'cast', vfxType: 'galaxy', effect: 'stun', dmg: 3.4, cd: 12.0, mp: 58, range: 15.0, radius: 9.5, castTime: 0.48, knock: 10.5, cameraHint: 'ultimate', description: 'Chiêu thức thiên hà hủy diệt diện rộng kết hợp lõi vũ trụ.' },
  { slot: 61, name: 'Sandstorm Ravager', cat9: 'aoe', element: 'earth', rarity: 'rare', pattern: 'fire_tornado', animType: 'vortex', vfxType: 'tornado', effect: 'slow', dmg: 2.3, cd: 7.2, mp: 30, range: 11.0, radius: 6.8, castTime: 0.26, knock: 5.0, description: 'Bão cát sa mạc mù mịt bào mòn sinh lực địch.' },
  { slot: 62, name: 'Glacial Shatter Nova', cat9: 'aoe', element: 'ice', rarity: 'epic', pattern: 'time_crystal', animType: 'cast', vfxType: 'ice', effect: 'stun', dmg: 2.7, cd: 8.8, mp: 38, range: 9.5, radius: 7.2, castTime: 0.3, knock: 6.2, description: 'Tinh thể băng khổng lồ vỡ tung phóng mảnh băng sắc.' },
  { slot: 63, name: 'Electromagnetic Pulse', cat9: 'aoe', element: 'lightning', rarity: 'epic', pattern: 'energy_dome', animType: 'cast', vfxType: 'lightning', effect: 'armorBreak', dmg: 2.5, cd: 8.2, mp: 36, range: 10.0, radius: 8.0, castTime: 0.24, knock: 5.5, description: 'Xung điện từ quét ngang vô hiệu hóa giáp năng lượng.' },
  { slot: 64, name: 'Solaris Ring Annihilation', cat9: 'aoe', element: 'holy', rarity: 'legendary', pattern: 'orbital_arcs', animType: 'cast', vfxType: 'holy', effect: 'stun', dmg: 2.95, cd: 9.8, mp: 44, range: 12.5, radius: 7.8, castTime: 0.34, knock: 7.0, description: 'Vòng nhật luân xoay tròn phóng tia sáng thiêu rụi.' },
  { slot: 65, name: 'Netherworld Rift Burst', cat9: 'aoe', element: 'void', rarity: 'epic', pattern: 'void_rift', animType: 'cast', vfxType: 'void', effect: 'lifesteal', dmg: 2.65, cd: 8.8, mp: 40, range: 11.5, radius: 7.0, castTime: 0.3, knock: 5.2, description: 'Vết nứt âm giới hút hồn phách kẻ địch xung quanh.' },
  { slot: 66, name: 'Tectonic Slam', cat9: 'aoe', element: 'physical', rarity: 'rare', pattern: 'shockwave_nova', animType: 'flyDive', vfxType: 'shockwave', effect: 'stun', dmg: 2.5, cd: 7.6, mp: 32, range: 9.0, radius: 6.8, castTime: 0.34, knock: 8.4, description: 'Cú dậm kiến tạo làm rung chuyển cả vùng đồi núi.' },
  { slot: 67, name: 'Vortex of Thousand Winds', cat9: 'aoe', element: 'wind', rarity: 'epic', pattern: 'fire_tornado', animType: 'vortex', vfxType: 'tornado', effect: 'airborne', dmg: 2.65, cd: 8.4, mp: 36, range: 12.0, radius: 7.4, castTime: 0.3, knock: 7.4, description: 'Cơn lốc ngàn gió xoắn ốc nhấc bổng quân đoàn địch.' },
  { slot: 68, name: 'Celestial Resonance Field', cat9: 'aoe', element: 'qi', rarity: 'epic', pattern: 'qi_meridian', animType: 'cast', vfxType: 'holy', effect: 'armorBreak', dmg: 2.7, cd: 8.8, mp: 38, range: 10.5, radius: 7.6, castTime: 0.3, knock: 6.4, description: 'Trận đồ cộng hưởng chân khí nổ sóng rung động.' },
  { slot: 69, name: 'Hellhound Flame Ring', cat9: 'aoe', element: 'fire', rarity: 'epic', pattern: 'energy_dome', animType: 'pillar', vfxType: 'fire', effect: 'none', dmg: 2.6, cd: 8.0, mp: 36, range: 9.5, radius: 7.0, castTime: 0.28, knock: 6.6, description: 'Vòng lửa địa ngục khép kín thiêu đốt toàn khu vực.' },
  { slot: 70, name: 'Astral Nebula Collapse', cat9: 'aoe', element: 'cosmic', rarity: 'legendary', pattern: 'black_hole_devour', animType: 'cast', vfxType: 'galaxy', effect: 'reverseGravity', dmg: 3.1, cd: 11.2, mp: 50, range: 13.0, radius: 8.6, castTime: 0.4, knock: 8.2, description: 'Tinh vân sụp đổ tạo lực hấp dẫn rồi bùng phát.' },

  // =========================================================================
  // C. SUMMONING – 25 UNIQUE SKILLS (Slots 71..95)
  // =========================================================================
  { slot: 71, name: 'Ancient Dragon', cat9: 'summoning', element: 'dragon', rarity: 'legendary', pattern: 'dragon_breath', animType: 'cast', vfxType: 'dragon', effect: 'summon', dmg: 2.85, cd: 13.5, mp: 52, range: 13.0, radius: 6.5, castTime: 0.38, knock: 6.4, cameraHint: 'skill', description: 'Triệu hồi Cổ Long thái cổ giáng thế phun long tức.' },
  { slot: 72, name: 'Phoenix Rebirth', cat9: 'summoning', element: 'fire', rarity: 'legendary', pattern: 'phoenix_rebirth', animType: 'cast', vfxType: 'fire', effect: 'summon', dmg: 2.95, cd: 13.0, mp: 48, range: 14.0, radius: 6.8, castTime: 0.36, knock: 6.8, description: 'Phượng Hoàng Lửa tái sinh bay lượn thiêu đốt quân địch.' },
  { slot: 73, name: 'Divine Guardian', cat9: 'summoning', element: 'holy', rarity: 'epic', pattern: 'spirit_summon', animType: 'cast', vfxType: 'holy', effect: 'shield', dmg: 2.25, cd: 12.0, mp: 44, range: 10.5, radius: 5.4, castTime: 0.32, knock: 4.8, description: 'Triệu gọi Hộ Vệ Thánh Quang che chở và truy kích địch.' },
  { slot: 74, name: 'Shadow Demon', cat9: 'summoning', element: 'void', rarity: 'epic', pattern: 'void_rift', animType: 'cast', vfxType: 'void', effect: 'summon', dmg: 2.65, cd: 12.5, mp: 46, range: 11.5, radius: 6.2, castTime: 0.34, knock: 5.0, description: 'Mở khe nứt bóng tối triệu hồi Ác Ma Hắc Ám.' },
  { slot: 75, name: 'Celestial Angel', cat9: 'summoning', element: 'holy', rarity: 'legendary', pattern: 'orbital_arcs', animType: 'cast', vfxType: 'holy', effect: 'summon', dmg: 2.75, cd: 13.0, mp: 48, range: 12.5, radius: 6.4, castTime: 0.36, knock: 5.6, description: 'Thiên Sứ Giáng Lâm vung cánh ánh sáng thanh trừng.' },
  { slot: 76, name: 'Elemental Titan', cat9: 'summoning', element: 'earth', rarity: 'epic', pattern: 'spirit_summon', animType: 'pillar', vfxType: 'lava', effect: 'summon', dmg: 2.7, cd: 13.0, mp: 48, range: 11.0, radius: 6.5, castTime: 0.36, knock: 7.5, description: 'Người Khổng Lồ Nguyên Tố trồi lên từ lòng đất.' },
  { slot: 77, name: 'Spirit Beast', cat9: 'summoning', element: 'qi', rarity: 'rare', pattern: 'spirit_summon', animType: 'cast', vfxType: 'holy', effect: 'summon', dmg: 2.1, cd: 11.0, mp: 40, range: 10.5, radius: 5.0, castTime: 0.3, knock: 4.0, description: 'Triệu hồi Linh Thú hộ thể tấn công tự động.' },
  { slot: 78, name: 'Thunder God Avatar', cat9: 'summoning', element: 'lightning', rarity: 'legendary', pattern: 'lightning_spear', animType: 'pillar', vfxType: 'lightning', effect: 'summon', dmg: 2.9, cd: 13.5, mp: 50, range: 13.0, radius: 6.8, castTime: 0.36, knock: 6.2, description: 'Triệu thỉnh Lôi Thần giáng sét liên hồi trên chiến trường.' },
  { slot: 79, name: 'Fire Dragon', cat9: 'summoning', element: 'fire', rarity: 'epic', pattern: 'dragon_breath', animType: 'cast', vfxType: 'fire', effect: 'summon', dmg: 2.8, cd: 12.8, mp: 48, range: 13.5, radius: 6.4, castTime: 0.34, knock: 6.5, description: 'Hỏa Long lao xuống từ tầng mây tạo biển lửa.' },
  { slot: 80, name: 'Cosmic Entity', cat9: 'summoning', element: 'cosmic', rarity: 'mythic', pattern: 'black_hole_devour', animType: 'cast', vfxType: 'galaxy', effect: 'summon', dmg: 3.15, cd: 14.5, mp: 56, range: 14.0, radius: 7.4, castTime: 0.4, knock: 7.2, description: 'Triệu hồi Thực Thể Vũ Trụ bẻ cong trọng lực.' },
  { slot: 81, name: 'Frost Wyrm', cat9: 'summoning', element: 'ice', rarity: 'epic', pattern: 'ice_storm', animType: 'cast', vfxType: 'ice', effect: 'summon', dmg: 2.65, cd: 12.2, mp: 44, range: 12.5, radius: 6.0, castTime: 0.32, knock: 5.2, description: 'Băng Giao Long sải cánh đóng băng cả một góc trời.' },
  { slot: 82, name: 'Phantom Wolf Pack', cat9: 'summoning', element: 'void', rarity: 'rare', pattern: 'spirit_summon', animType: 'cast', vfxType: 'void', effect: 'summon', dmg: 2.35, cd: 11.2, mp: 40, range: 11.0, radius: 5.4, castTime: 0.28, knock: 4.2, description: 'Bầy Sói Ảo Ảnh vây bắt và cắn xé đối thủ.' },
  { slot: 83, name: 'Solar Golem', cat9: 'summoning', element: 'fire', rarity: 'epic', pattern: 'spirit_summon', animType: 'pillar', vfxType: 'lava', effect: 'summon', dmg: 2.6, cd: 12.4, mp: 44, range: 10.5, radius: 6.0, castTime: 0.34, knock: 6.8, description: 'Golem Thái Dương rực cháy trấn giữ tuyến đầu.' },
  { slot: 84, name: 'Abyssal Leviathan', cat9: 'summoning', element: 'water', rarity: 'legendary', pattern: 'dragon_breath', animType: 'cast', vfxType: 'water', effect: 'summon', dmg: 2.85, cd: 13.2, mp: 50, range: 13.5, radius: 6.6, castTime: 0.36, knock: 7.6, description: 'Thủy Quái Leviathan triệu hồi sóng thần càn quét.' },
  { slot: 85, name: 'Jade Kirin', cat9: 'summoning', element: 'wind', rarity: 'epic', pattern: 'spirit_summon', animType: 'cast', vfxType: 'holy', effect: 'summon', dmg: 2.45, cd: 11.8, mp: 42, range: 11.5, radius: 5.8, castTime: 0.3, knock: 5.4, description: 'Kỳ Lân Bích Ngọc giẫm mây xanh trợ chiến.' },
  { slot: 86, name: 'Orbital Energy Satellites', cat9: 'summoning', element: 'lightning', rarity: 'epic', pattern: 'orbital_arcs', animType: 'cast', vfxType: 'beam', effect: 'summon', dmg: 2.4, cd: 11.0, mp: 40, range: 13.5, radius: 5.2, castTime: 0.25, knock: 3.4, description: 'Vệ tinh năng lượng xoay quanh tự động bắn tia plasma.' },
  { slot: 87, name: 'Shadow Legion', cat9: 'summoning', element: 'void', rarity: 'legendary', pattern: 'void_rift', animType: 'cast', vfxType: 'void', effect: 'summon', dmg: 2.8, cd: 13.5, mp: 50, range: 12.0, radius: 6.8, castTime: 0.36, knock: 5.0, description: 'Đội Quân Bóng Tối xuất kích từ không gian khác.' },
  { slot: 88, name: 'Valkyrie Warspirit', cat9: 'summoning', element: 'holy', rarity: 'epic', pattern: 'orbital_arcs', animType: 'cast', vfxType: 'holy', effect: 'summon', dmg: 2.55, cd: 12.0, mp: 44, range: 11.0, radius: 5.8, castTime: 0.3, knock: 5.4, description: 'Chiến hồn Valkyrie mang giáo ánh sáng xung phong.' },
  { slot: 89, name: 'Mirage Clones', cat9: 'summoning', element: 'wind', rarity: 'rare', pattern: 'spirit_summon', animType: 'teleport', vfxType: 'void', effect: 'summon', dmg: 2.25, cd: 11.2, mp: 40, range: 10.0, radius: 5.0, castTime: 0.22, knock: 3.6, description: 'Phân thân ảo ảnh đánh lạc hướng và tấn công cùng lúc.' },
  { slot: 90, name: 'Storm Eagle', cat9: 'summoning', element: 'wind', rarity: 'rare', pattern: 'phoenix_rebirth', animType: 'cast', vfxType: 'tornado', effect: 'summon', dmg: 2.4, cd: 11.5, mp: 42, range: 13.0, radius: 5.6, castTime: 0.28, knock: 5.8, description: 'Đại Bàng Bão Tố bổ nhào tạo lốc xoáy gió.' },
  { slot: 91, name: 'Obsidian Gargoyle', cat9: 'summoning', element: 'earth', rarity: 'rare', pattern: 'spirit_summon', animType: 'cast', vfxType: 'shockwave', effect: 'summon', dmg: 2.35, cd: 11.5, mp: 40, range: 10.5, radius: 5.4, castTime: 0.3, knock: 5.6, description: 'Thạch Quỷ Hắc Diện lao xuống bảo vệ chủ nhân.' },
  { slot: 92, name: 'Golden Sword Spirits', cat9: 'summoning', element: 'qi', rarity: 'epic', pattern: 'sword_rain', animType: 'cast', vfxType: 'slash', effect: 'summon', dmg: 2.6, cd: 12.0, mp: 44, range: 12.0, radius: 5.8, castTime: 0.3, knock: 4.4, description: 'Tam Đại Kiếm Linh hộ vệ trảm kích liên tục.' },
  { slot: 93, name: 'Infernal Cerberus', cat9: 'summoning', element: 'fire', rarity: 'legendary', pattern: 'dragon_breath', animType: 'cast', vfxType: 'lava', effect: 'summon', dmg: 2.8, cd: 13.0, mp: 48, range: 12.0, radius: 6.2, castTime: 0.34, knock: 6.4, description: 'Chó Ba Đầu Địa Ngục khạc lửa cắn xé đội hình địch.' },
  { slot: 94, name: 'Nebula Seraph', cat9: 'summoning', element: 'cosmic', rarity: 'legendary', pattern: 'orbital_arcs', animType: 'cast', vfxType: 'galaxy', effect: 'summon', dmg: 2.9, cd: 13.5, mp: 52, range: 13.0, radius: 6.5, castTime: 0.36, knock: 5.8, description: 'Thiên Thần Tinh Hà giáng xuống ban ánh sáng hủy diệt.' },
  { slot: 95, name: 'Primordial Azure Dragon', cat9: 'summoning', element: 'dragon', rarity: 'mythic', pattern: 'dragon_breath', shader: 'energy_core', animType: 'cast', vfxType: 'dragon', effect: 'summon', dmg: 3.25, cd: 15.0, mp: 58, range: 14.5, radius: 7.4, castTime: 0.42, knock: 8.0, cameraHint: 'skill', description: 'Thái Cổ Thanh Long giáng thế thống lĩnh chiến trường.' },

  // =========================================================================
  // D. TRANSFORMATION – 20 UNIQUE SKILLS (Slots 96..115)
  // =========================================================================
  { slot: 96, name: 'Dragon God Awakening', cat9: 'transformation', element: 'dragon', rarity: 'legendary', pattern: 'avatar_transform', animType: 'transform', vfxType: 'dragon', effect: 'transform', dmg: 3.1, cd: 17.0, mp: 58, range: 9.5, radius: 7.5, castTime: 0.42, knock: 8.5, cameraHint: 'ultimate', description: 'Long Thần Thức Tỉnh bùng nổ hào quang rồng vàng bất khả xâm phạm.' },
  { slot: 97, name: 'Demon King Transformation', cat9: 'transformation', element: 'void', rarity: 'legendary', pattern: 'avatar_transform', shader: 'dissolve', animType: 'transform', vfxType: 'void', effect: 'transform', dmg: 3.15, cd: 17.5, mp: 60, range: 9.5, radius: 7.8, castTime: 0.44, knock: 8.8, description: 'Ma Vương Biến Thân giải phóng ma khí đen tím bao phủ.' },
  { slot: 98, name: 'Celestial Ascension', cat9: 'transformation', element: 'holy', rarity: 'legendary', pattern: 'avatar_transform', animType: 'transform', vfxType: 'holy', effect: 'transform', dmg: 3.05, cd: 17.0, mp: 56, range: 10.0, radius: 7.6, castTime: 0.42, knock: 8.2, description: 'Thần Hóa Thăng Hoa mở cánh thiên thần tăng toàn bộ thuộc tính.' },
  { slot: 99, name: 'Infernal Form', cat9: 'transformation', element: 'fire', rarity: 'epic', pattern: 'avatar_transform', shader: 'fire', animType: 'transform', vfxType: 'lava', effect: 'transform', dmg: 2.95, cd: 16.0, mp: 54, range: 9.0, radius: 7.2, castTime: 0.4, knock: 8.0, description: 'Hóa Thân Hỏa Ngục rực cháy cuồng nộ bất diệt.' },
  { slot: 100, name: 'Thunder God Mode', cat9: 'transformation', element: 'lightning', rarity: 'legendary', pattern: 'orbital_arcs', shader: 'lightning', animType: 'transform', vfxType: 'lightning', effect: 'transform', dmg: 3.05, cd: 16.8, mp: 56, range: 9.5, radius: 7.6, castTime: 0.4, knock: 7.8, description: 'Lôi Thần Giáng Thể bao bọc bởi vòng cung sấm sét.' },
  { slot: 101, name: 'Cosmic Warrior', cat9: 'transformation', element: 'cosmic', rarity: 'mythic', pattern: 'avatar_transform', shader: 'holographic', animType: 'transform', vfxType: 'galaxy', effect: 'transform', dmg: 3.25, cd: 18.0, mp: 62, range: 10.5, radius: 8.2, castTime: 0.46, knock: 9.0, description: 'Chiến Binh Vũ Trụ hấp thụ tinh vân tăng sát thương cực đại.' },
  { slot: 102, name: 'Divine Armor Form', cat9: 'transformation', element: 'holy', rarity: 'epic', pattern: 'energy_dome', animType: 'transform', vfxType: 'holy', effect: 'transform', dmg: 2.75, cd: 15.5, mp: 50, range: 8.5, radius: 6.8, castTime: 0.38, knock: 7.2, description: 'Khoác Thánh Giáp Hoàng Kim tăng giáp và hồi sinh lực.' },
  { slot: 103, name: 'Void Avatar', cat9: 'transformation', element: 'void', rarity: 'legendary', pattern: 'black_hole_devour', animType: 'transform', vfxType: 'void', effect: 'transform', dmg: 3.1, cd: 17.2, mp: 58, range: 10.0, radius: 7.8, castTime: 0.44, knock: 8.0, description: 'Hóa Thân Hư Không xé rách thực tại xung quanh.' },
  { slot: 104, name: 'Glacial Sovereign', cat9: 'transformation', element: 'ice', rarity: 'epic', pattern: 'time_crystal', animType: 'transform', vfxType: 'ice', effect: 'transform', dmg: 2.85, cd: 16.0, mp: 52, range: 9.0, radius: 7.0, castTime: 0.38, knock: 6.8, description: 'Băng Hoàng Đăng Cơ hóa băng tinh thể bất khuất.' },
  { slot: 105, name: 'Asura Six-Arm Wrath', cat9: 'transformation', element: 'physical', rarity: 'legendary', pattern: 'avatar_transform', animType: 'transform', vfxType: 'fire', effect: 'transform', dmg: 3.15, cd: 17.5, mp: 58, range: 9.5, radius: 7.6, castTime: 0.42, knock: 8.8, description: 'Tu La Cuồng Nộ bộc phát sát khí rực trời.' },
  { slot: 106, name: 'Phoenix Nirvana Form', cat9: 'transformation', element: 'fire', rarity: 'legendary', pattern: 'phoenix_rebirth', animType: 'transform', vfxType: 'fire', effect: 'transform', dmg: 3.0, cd: 16.5, mp: 56, range: 9.5, radius: 7.4, castTime: 0.42, knock: 7.6, description: 'Niết Bàn Phượng Hoàng hồi phục máu và thiêu đốt địch.' },
  { slot: 107, name: 'Immortal Sword Saint', cat9: 'transformation', element: 'qi', rarity: 'legendary', pattern: 'sword_rain', animType: 'transform', vfxType: 'slash', effect: 'transform', dmg: 3.1, cd: 17.0, mp: 58, range: 10.0, radius: 7.8, castTime: 0.42, knock: 7.4, description: 'Kiếm Tiên Nhập Đạo triệu vạn kiếm khí hộ thân.' },
  { slot: 108, name: 'Abyssal Titan Shape', cat9: 'transformation', element: 'earth', rarity: 'epic', pattern: 'shockwave_nova', animType: 'transform', vfxType: 'lava', effect: 'transform', dmg: 2.9, cd: 16.0, mp: 54, range: 9.0, radius: 7.4, castTime: 0.4, knock: 9.2, description: 'Hóa Thân Cự Nhân Nham Thạch chấn động đại địa.' },
  { slot: 109, name: 'Gale Emperor Ascension', cat9: 'transformation', element: 'wind', rarity: 'epic', pattern: 'fire_tornado', animType: 'transform', vfxType: 'tornado', effect: 'transform', dmg: 2.85, cd: 15.8, mp: 52, range: 9.5, radius: 7.2, castTime: 0.38, knock: 7.8, description: 'Phong Đế Giáng Thế tăng tốc độ di chuyển và xuất chiêu.' },
  { slot: 110, name: 'Ocean Sovereign Form', cat9: 'transformation', element: 'water', rarity: 'epic', pattern: 'energy_dome', animType: 'transform', vfxType: 'water', effect: 'transform', dmg: 2.8, cd: 15.8, mp: 52, range: 9.5, radius: 7.2, castTime: 0.38, knock: 7.4, description: 'Hải Vương Biến Thân bao bọc bởi thủy triều linh khí.' },
  { slot: 111, name: 'Shadow Assassin Sovereign', cat9: 'transformation', element: 'void', rarity: 'epic', pattern: 'void_rift', animType: 'transform', vfxType: 'void', effect: 'transform', dmg: 2.95, cd: 16.0, mp: 52, range: 9.0, radius: 7.0, castTime: 0.36, knock: 6.5, description: 'Ảnh Đế Nhập Hồn tăng bạo kích và tốc độ ám sát.' },
  { slot: 112, name: 'Solar Emperor Embodiment', cat9: 'transformation', element: 'holy', rarity: 'legendary', pattern: 'orbital_arcs', animType: 'transform', vfxType: 'holy', effect: 'transform', dmg: 3.15, cd: 17.5, mp: 60, range: 10.5, radius: 8.0, castTime: 0.44, knock: 8.2, description: 'Thái Dương Đế Quân tỏa hào quang chói lọi.' },
  { slot: 113, name: 'Primordial Chaos Body', cat9: 'transformation', element: 'cosmic', rarity: 'mythic', pattern: 'qi_meridian', animType: 'transform', vfxType: 'galaxy', effect: 'transform', dmg: 3.3, cd: 18.2, mp: 64, range: 10.5, radius: 8.4, castTime: 0.46, knock: 8.8, description: 'Hỗn Độn Đạo Thể hợp nhất ngũ hành và tinh hà.' },
  { slot: 114, name: 'Blood Berserker Awakening', cat9: 'transformation', element: 'physical', rarity: 'epic', pattern: 'avatar_transform', animType: 'transform', vfxType: 'lava', effect: 'transform', dmg: 3.0, cd: 16.2, mp: 54, range: 8.5, radius: 7.2, castTime: 0.38, knock: 8.4, description: 'Cuồng Chiến Huyết Ma đánh đổi phòng thủ lấy sức mạnh.' },
  { slot: 115, name: 'Supreme Celestial Dragon', cat9: 'transformation', element: 'dragon', rarity: 'mythic', pattern: 'dragon_breath', shader: 'energy_core', animType: 'transform', vfxType: 'dragon', effect: 'transform', dmg: 3.35, cd: 18.5, mp: 64, range: 11.0, radius: 8.5, castTime: 0.46, knock: 9.4, cameraHint: 'ultimate', description: 'Chí Tôn Thiên Long Biến Thân uy chấn tam giới.' },

  // =========================================================================
  // E. DEFENSIVE – 20 UNIQUE SKILLS (Slots 116..135)
  // =========================================================================
  { slot: 116, name: 'Divine Barrier', cat9: 'defensive', element: 'holy', rarity: 'rare', pattern: 'energy_dome', shader: 'energy_shield', animType: 'counter', vfxType: 'holy', effect: 'shield', dmg: 0.85, cd: 8.5, mp: 24, range: 6.0, radius: 4.0, castTime: 0.14, knock: 4.0, description: 'Dựng kết giới thánh quang hấp thụ sát thương và hồi máu.' },
  { slot: 117, name: 'Energy Dome', cat9: 'defensive', element: 'qi', rarity: 'epic', pattern: 'energy_dome', shader: 'fresnel', animType: 'counter', vfxType: 'holy', effect: 'shield', dmg: 1.0, cd: 9.0, mp: 28, range: 7.0, radius: 5.2, castTime: 0.16, knock: 5.0, description: 'Vòm năng lượng hình cầu 3 lớp bảo vệ toàn diện.' },
  { slot: 118, name: 'Celestial Shield', cat9: 'defensive', element: 'holy', rarity: 'epic', pattern: 'orbital_arcs', shader: 'energy_shield', animType: 'counter', vfxType: 'holy', effect: 'shield', dmg: 0.9, cd: 8.8, mp: 26, range: 6.0, radius: 4.2, castTime: 0.14, knock: 4.5, description: 'Khiên Thiên Giới xoay vòng hóa giải đòn chí mạng.' },
  { slot: 119, name: 'Reflective Barrier', cat9: 'defensive', element: 'lightning', rarity: 'epic', pattern: 'energy_dome', shader: 'refraction', animType: 'counter', vfxType: 'beam', effect: 'counter', dmg: 2.2, cd: 7.5, mp: 26, range: 5.5, radius: 5.0, castTime: 0.12, knock: 7.8, cameraHint: 'impact', description: 'Màn chắn phản đòn bật ngược 70% sát thương vào kẻ đánh.' },
  { slot: 120, name: 'Temporal Protection', cat9: 'defensive', element: 'cosmic', rarity: 'legendary', pattern: 'time_crystal', animType: 'counter', vfxType: 'portal', effect: 'shield', dmg: 1.1, cd: 10.5, mp: 32, range: 6.5, radius: 4.8, castTime: 0.15, knock: 4.2, description: 'Khiên thời gian làm chậm đòn tấn công chạm vào bản thể.' },
  { slot: 121, name: 'Plasma Armor', cat9: 'defensive', element: 'lightning', rarity: 'epic', pattern: 'orbital_arcs', shader: 'plasma', animType: 'counter', vfxType: 'lightning', effect: 'shield', dmg: 1.15, cd: 9.2, mp: 28, range: 6.0, radius: 4.4, castTime: 0.15, knock: 5.2, description: 'Giáp plasma phóng điện giật lùi bất kỳ ai áp sát.' },
  { slot: 122, name: 'Dragon Scale Aegis', cat9: 'defensive', element: 'dragon', rarity: 'legendary', pattern: 'energy_dome', animType: 'counter', vfxType: 'dragon', effect: 'shield', dmg: 1.25, cd: 9.8, mp: 30, range: 6.5, radius: 4.8, castTime: 0.16, knock: 5.6, description: 'Lân giáp Chân Long hóa giải phần lớn sát thương.' },
  { slot: 123, name: 'Void Protection', cat9: 'defensive', element: 'void', rarity: 'epic', pattern: 'void_rift', animType: 'counter', vfxType: 'void', effect: 'shield', dmg: 1.05, cd: 9.5, mp: 28, range: 6.0, radius: 4.6, castTime: 0.15, knock: 4.4, description: 'Hư không hộ thể nuốt chửng đòn đánh tầm xa.' },
  { slot: 124, name: 'Crystal Ice Fortress', cat9: 'defensive', element: 'ice', rarity: 'rare', pattern: 'time_crystal', animType: 'counter', vfxType: 'ice', effect: 'shield', dmg: 1.0, cd: 8.8, mp: 26, range: 6.0, radius: 4.5, castTime: 0.15, knock: 4.6, description: 'Pháo đài pha lê băng bao bọc cơ thể và làm chậm địch.' },
  { slot: 125, name: 'Phản Đòn Hoàn Hảo', cat9: 'defensive', element: 'physical', rarity: 'epic', pattern: 'shockwave_nova', animType: 'counter', vfxType: 'holy', effect: 'counter', dmg: 2.75, cd: 7.5, mp: 26, range: 5.5, radius: 5.2, castTime: 0.12, knock: 8.6, cameraHint: 'impact', description: 'Tư thế phản kích hoàn mỹ hất văng đối phương ngay lập tức.' },
  { slot: 126, name: 'Sacred Lotus Ward', cat9: 'defensive', element: 'holy', rarity: 'rare', pattern: 'orbital_arcs', animType: 'counter', vfxType: 'holy', effect: 'shield', dmg: 0.85, cd: 8.4, mp: 24, range: 6.0, radius: 4.2, castTime: 0.15, knock: 3.8, description: 'Liên Hoa Thánh Ấn hồi phục sinh lực liên tục.' },
  { slot: 127, name: 'Adamant Iron Body', cat9: 'defensive', element: 'earth', rarity: 'rare', pattern: 'shockwave_nova', animType: 'counter', vfxType: 'shockwave', effect: 'shield', dmg: 1.1, cd: 8.5, mp: 24, range: 5.5, radius: 4.2, castTime: 0.14, knock: 5.5, description: 'Kim Cương Bất Hoại cường hóa thân thể cứng như thép.' },
  { slot: 128, name: 'Mirror Mirage Guard', cat9: 'defensive', element: 'water', rarity: 'epic', pattern: 'energy_dome', shader: 'refraction', animType: 'counter', vfxType: 'water', effect: 'counter', dmg: 2.1, cd: 8.2, mp: 26, range: 6.0, radius: 4.8, castTime: 0.14, knock: 6.2, description: 'Thủy kính phản chiếu làm chệch hướng mọi đòn đánh.' },
  { slot: 129, name: 'Flame Cloak Sanctuary', cat9: 'defensive', element: 'fire', rarity: 'rare', pattern: 'fire_tornado', animType: 'counter', vfxType: 'fire', effect: 'shield', dmg: 1.25, cd: 8.6, mp: 26, range: 6.0, radius: 4.6, castTime: 0.15, knock: 5.0, description: 'Áo choàng hỏa diễm thiêu đốt kẻ thù lại gần.' },
  { slot: 130, name: 'Wind Wall Curtain', cat9: 'defensive', element: 'wind', rarity: 'rare', pattern: 'orbital_arcs', animType: 'counter', vfxType: 'tornado', effect: 'shield', dmg: 0.95, cd: 8.2, mp: 24, range: 6.5, radius: 4.8, castTime: 0.14, knock: 6.4, description: 'Bức tường gió thổi bay chưởng lực và tên bắn.' },
  { slot: 131, name: 'Runic Bastion Shell', cat9: 'defensive', element: 'qi', rarity: 'epic', pattern: 'qi_meridian', shader: 'magical_rune', animType: 'counter', vfxType: 'holy', effect: 'shield', dmg: 1.15, cd: 9.2, mp: 28, range: 6.5, radius: 4.8, castTime: 0.16, knock: 5.0, description: 'Mai rùa cổ tự phát sáng chắn mọi sát thương phép.' },
  { slot: 132, name: 'Aegis Counter Shock', cat9: 'defensive', element: 'lightning', rarity: 'epic', pattern: 'shockwave_nova', animType: 'counter', vfxType: 'lightning', effect: 'counter', dmg: 2.35, cd: 8.0, mp: 28, range: 5.8, radius: 5.2, castTime: 0.12, knock: 7.6, description: 'Chạm vào khiên là lập tức bị sét phản kích.' },
  { slot: 133, name: 'Astral Veil Shroud', cat9: 'defensive', element: 'cosmic', rarity: 'epic', pattern: 'energy_dome', shader: 'holographic', animType: 'counter', vfxType: 'galaxy', effect: 'shield', dmg: 1.1, cd: 9.4, mp: 30, range: 6.5, radius: 4.8, castTime: 0.15, knock: 4.6, description: 'Màn sương tinh hà giảm thiểu 60% mọi sát thương nhận.' },
  { slot: 134, name: 'Phoenix Wing Shield', cat9: 'defensive', element: 'fire', rarity: 'legendary', pattern: 'phoenix_rebirth', animType: 'counter', vfxType: 'fire', effect: 'shield', dmg: 1.35, cd: 10.0, mp: 32, range: 6.5, radius: 5.0, castTime: 0.16, knock: 6.0, description: 'Đôi cánh phượng hoàng khép lại bảo hộ và hồi sinh lực.' },
  { slot: 135, name: 'Sovereign Immortal Dome', cat9: 'defensive', element: 'holy', rarity: 'mythic', pattern: 'energy_dome', shader: 'energy_shield', animType: 'counter', vfxType: 'holy', effect: 'shield', dmg: 1.5, cd: 11.0, mp: 36, range: 7.5, radius: 5.8, castTime: 0.18, knock: 7.2, description: 'Kết giới bất tử hoàng kim tối thượng bảo vệ đồng minh.' },

  // =========================================================================
  // F. TELEPORTATION & MOBILITY – 15 UNIQUE SKILLS (Slots 136..150)
  // =========================================================================
  { slot: 136, name: 'Dimensional Gale Rush', cat9: 'teleportation', element: 'void', rarity: 'epic', pattern: 'crescent_slash', animType: 'slide', vfxType: 'void', effect: 'armorBreak', dmg: 2.15, cd: 7.0, mp: 26, range: 16.5, radius: 4.6, castTime: 0.14, knock: 5.2, description: 'Bứt tốc hư không lao thẳng tới sau sườn địch và chém phá giáp.' },
  { slot: 137, name: 'Phantom Dash', cat9: 'teleportation', element: 'wind', rarity: 'rare', pattern: 'crescent_slash', animType: 'slide', vfxType: 'void', effect: 'slow', dmg: 1.85, cd: 5.8, mp: 20, range: 13.5, radius: 3.8, castTime: 0.12, knock: 4.4, description: 'Lướt ảnh thần tốc để lại chuỗi dư ảnh liên hoàn.' },
  { slot: 138, name: 'Shadow Wing Step', cat9: 'teleportation', element: 'void', rarity: 'rare', pattern: 'crescent_slash', animType: 'slide', vfxType: 'void', effect: 'armorBreak', dmg: 1.75, cd: 6.0, mp: 22, range: 14.5, radius: 3.6, castTime: 0.12, knock: 3.6, description: 'Sải cánh bóng tối lướt vòng tạt sườn mục tiêu.' },
  { slot: 139, name: 'Quantum Wing Blitz', cat9: 'teleportation', element: 'cosmic', rarity: 'epic', pattern: 'orbital_arcs', shader: 'holographic', animType: 'flyDive', vfxType: 'galaxy', effect: 'stun', dmg: 2.1, cd: 6.8, mp: 24, range: 17.0, radius: 4.4, castTime: 0.12, knock: 4.8, description: 'Sải cánh lượng tử lao vút để lại sóng quang phổ.' },
  { slot: 140, name: 'Celestial Wing Charge', cat9: 'teleportation', element: 'holy', rarity: 'legendary', pattern: 'orbital_arcs', animType: 'flyDive', vfxType: 'holy', effect: 'armorBreak', dmg: 2.35, cd: 8.0, mp: 30, range: 18.0, radius: 5.2, castTime: 0.18, knock: 6.0, description: 'Thiên Dực xung kích giáng tia thánh quang nơi điểm chạm.' },
  { slot: 141, name: 'Gravity Vortex Pull', cat9: 'teleportation', element: 'cosmic', rarity: 'epic', pattern: 'black_hole_devour', animType: 'vortex', vfxType: 'void', effect: 'slow', dmg: 2.25, cd: 7.5, mp: 28, range: 17.5, radius: 5.0, castTime: 0.16, knock: 5.8, description: 'Xoáy trọng lực hút kẻ thù về phía đường lao kích.' },
  { slot: 142, name: 'Chrono Wing Surge', cat9: 'teleportation', element: 'cosmic', rarity: 'legendary', pattern: 'time_crystal', animType: 'slide', vfxType: 'galaxy', effect: 'slow', dmg: 2.3, cd: 8.2, mp: 30, range: 16.0, radius: 5.0, castTime: 0.16, knock: 5.2, description: 'Gia tốc dòng khí thời gian lao vút càn quét đội hình địch.' },
  { slot: 143, name: 'Lightning Flash Step', cat9: 'teleportation', element: 'lightning', rarity: 'epic', pattern: 'lightning_spear', animType: 'slide', vfxType: 'lightning', effect: 'stun', dmg: 2.2, cd: 6.4, mp: 24, range: 15.5, radius: 4.5, castTime: 0.12, knock: 5.0, description: 'Biến thành tia chớp lướt xẹt qua đội hình đối phương.' },
  { slot: 144, name: 'Crimson Flame Dash', cat9: 'teleportation', element: 'fire', rarity: 'rare', pattern: 'fire_tornado', animType: 'slide', vfxType: 'fire', effect: 'armorBreak', dmg: 2.0, cd: 6.0, mp: 22, range: 13.0, radius: 4.2, castTime: 0.12, knock: 5.2, description: 'Lao đi như sao chổi rực lửa để lại vệt cháy.' },
  { slot: 145, name: 'Frost Wing Glide', cat9: 'teleportation', element: 'ice', rarity: 'rare', pattern: 'time_crystal', animType: 'slide', vfxType: 'ice', effect: 'slow', dmg: 1.9, cd: 6.4, mp: 22, range: 14.0, radius: 4.2, castTime: 0.14, knock: 3.8, description: 'Lướt trên dải băng sương tốc độ cao đóng băng đối thủ.' },
  { slot: 146, name: 'Dragon Soar Leap', cat9: 'teleportation', element: 'dragon', rarity: 'epic', pattern: 'dragon_breath', animType: 'flyDive', vfxType: 'dragon', effect: 'airborne', dmg: 2.4, cd: 7.4, mp: 28, range: 13.5, radius: 5.2, castTime: 0.36, knock: 7.2, description: 'Đạp long khí bay vút lên trời rồi lao xuống địch.' },
  { slot: 147, name: 'Invisible Veil Ambush', cat9: 'teleportation', element: 'void', rarity: 'epic', pattern: 'void_rift', animType: 'slide', vfxType: 'void', effect: 'stealth', dmg: 1.6, cd: 8.5, mp: 24, range: 11.0, radius: 3.6, castTime: 0.12, knock: 2.4, description: 'Tàng hình ẩn sát giảm phát hiện trong lúc bứt tốc.' },
  { slot: 148, name: 'Windwalker Gale Rush', cat9: 'teleportation', element: 'wind', rarity: 'rare', pattern: 'crescent_slash', animType: 'slide', vfxType: 'tornado', effect: 'airborne', dmg: 1.95, cd: 5.8, mp: 20, range: 14.0, radius: 4.0, castTime: 0.12, knock: 4.8, description: 'Đạp cuồng phong lướt nhanh qua hàng ngũ địch.' },
  { slot: 149, name: 'Starlight Wing Strike', cat9: 'teleportation', element: 'cosmic', rarity: 'legendary', pattern: 'orbital_arcs', animType: 'flyDive', vfxType: 'galaxy', effect: 'stun', dmg: 2.5, cd: 7.8, mp: 30, range: 17.5, radius: 5.0, castTime: 0.16, knock: 5.8, description: 'Vỗ cánh ánh sao lao vút giáng đòn từ không trung.' },
  { slot: 150, name: 'Voidwalker Winged Blitz', cat9: 'teleportation', element: 'void', rarity: 'mythic', pattern: 'orbital_arcs', shader: 'black_hole', animType: 'flyDive', vfxType: 'void', effect: 'armorBreak', dmg: 2.65, cd: 7.2, mp: 32, range: 18.5, radius: 5.6, castTime: 0.14, knock: 6.4, description: 'Vô Cực Đột Kích sải cánh xé gió càn lướt đội hình địch.' },

  // =========================================================================
  // G. ULTIMATE (9-STAGE CINEMATIC SEQUENCE) – 30 UNIQUE SKILLS (Slots 151..180)
  // =========================================================================
  { slot: 151, name: 'Universe Annihilation', cat9: 'ultimate', element: 'cosmic', rarity: 'mythic', pattern: 'cosmic_explosion', shader: 'black_hole', animType: 'cast', vfxType: 'galaxy', effect: 'stun', dmg: 4.45, cd: 20.0, mp: 82, range: 16.0, radius: 12.0, castTime: 0.62, knock: 12.5, cameraHint: 'ultimate', description: '9 Giai Đoạn: Hội tụ lõi vũ trụ, hình thành tinh cầu, nổ tung hủy diệt thiên hà.' },
  { slot: 152, name: 'Dragon God Apocalypse', cat9: 'ultimate', element: 'dragon', rarity: 'mythic', pattern: 'dragon_breath', shader: 'energy_core', animType: 'cast', vfxType: 'dragon', effect: 'armorBreak', dmg: 4.3, cd: 19.5, mp: 78, range: 15.0, radius: 11.2, castTime: 0.58, knock: 11.4, cameraHint: 'ultimate', description: '9 Giai Đoạn: Triệu gọi Cửu Long giáng thế tận diệt toàn bộ chiến trường.' },
  { slot: 153, name: 'Celestial Judgment', cat9: 'ultimate', element: 'holy', rarity: 'mythic', pattern: 'orbital_arcs', shader: 'emissive', animType: 'pillar', vfxType: 'holy', effect: 'stun', dmg: 4.2, cd: 19.0, mp: 75, range: 15.0, radius: 10.8, castTime: 0.56, knock: 10.8, cameraHint: 'ultimate', description: '9 Giai Đoạn: Thiên Giới mở cổng giáng cột thánh quang phán xét.' },
  { slot: 154, name: 'Divine Meteor', cat9: 'ultimate', element: 'fire', rarity: 'legendary', pattern: 'meteor_drop', shader: 'fire', animType: 'cast', vfxType: 'meteor', effect: 'stun', dmg: 4.1, cd: 18.5, mp: 74, range: 16.0, radius: 10.6, castTime: 0.56, knock: 11.2, cameraHint: 'ultimate', description: '9 Giai Đoạn: Thần Thạch Khổng Lồ xé mây lao xuống san phẳng mặt đất.' },
  { slot: 155, name: 'Black Hole Cataclysm', cat9: 'ultimate', element: 'void', rarity: 'mythic', pattern: 'black_hole_devour', shader: 'black_hole', animType: 'vortex', vfxType: 'void', effect: 'reverseGravity', dmg: 4.35, cd: 20.0, mp: 80, range: 15.5, radius: 11.5, castTime: 0.6, knock: 11.0, cameraHint: 'ultimate', description: '9 Giai Đoạn: Hố Đen Hủy Diệt hút cả chiến trường rồi phát nổ sụp đổ.' },
  { slot: 156, name: 'Infinite Thunder', cat9: 'ultimate', element: 'lightning', rarity: 'legendary', pattern: 'lightning_spear', shader: 'lightning', animType: 'pillar', vfxType: 'lightning', effect: 'stun', dmg: 4.05, cd: 18.5, mp: 74, range: 15.0, radius: 10.5, castTime: 0.54, knock: 9.8, cameraHint: 'ultimate', description: '9 Giai Đoạn: Cửu Tiêu Vô Cực Lôi giáng xuống liên hoàn bất tận.' },
  { slot: 157, name: 'Eternal Flame', cat9: 'ultimate', element: 'fire', rarity: 'legendary', pattern: 'fire_tornado', shader: 'fire', animType: 'pillar', vfxType: 'fire', effect: 'armorBreak', dmg: 4.0, cd: 18.0, mp: 72, range: 14.0, radius: 10.4, castTime: 0.52, knock: 10.2, cameraHint: 'ultimate', description: '9 Giai Đoạn: Bão Hỏa Ngục Vĩnh Cửu đốt cháy không gian 9 tầng.' },
  { slot: 158, name: 'Cosmic Dragon', cat9: 'ultimate', element: 'cosmic', rarity: 'mythic', pattern: 'dragon_breath', shader: 'holographic', animType: 'cast', vfxType: 'galaxy', effect: 'stun', dmg: 4.4, cd: 20.5, mp: 82, range: 16.0, radius: 11.6, castTime: 0.6, knock: 11.8, cameraHint: 'ultimate', description: '9 Giai Đoạn: Tinh Hà Thần Long xé toạc vũ trụ càn quét đối thủ.' },
  { slot: 159, name: 'World Ender', cat9: 'ultimate', element: 'void', rarity: 'mythic', pattern: 'cosmic_explosion', shader: 'dissolve', animType: 'cast', vfxType: 'lava', effect: 'armorBreak', dmg: 4.5, cd: 21.0, mp: 84, range: 15.5, radius: 12.2, castTime: 0.64, knock: 12.8, cameraHint: 'ultimate', description: '9 Giai Đoạn: Tận Thế Diệt Giới làm nứt gãy toàn bộ địa hình.' },
  { slot: 160, name: 'Heavenly Swordfall', cat9: 'ultimate', element: 'qi', rarity: 'mythic', pattern: 'sword_rain', shader: 'plasma', animType: 'cast', vfxType: 'slash', effect: 'armorBreak', dmg: 4.25, cd: 19.0, mp: 76, range: 15.5, radius: 11.0, castTime: 0.56, knock: 10.4, cameraHint: 'ultimate', description: '9 Giai Đoạn: Vạn Kiếm Quy Tông Tối Thượng giáng thiên kiếm khổng lồ.' },
  { slot: 161, name: 'Absolute Zero Cataclysm', cat9: 'ultimate', element: 'ice', rarity: 'legendary', pattern: 'ice_storm', shader: 'ice', animType: 'cast', vfxType: 'ice', effect: 'timeFreeze', dmg: 3.95, cd: 18.5, mp: 72, range: 14.5, radius: 10.6, castTime: 0.54, knock: 8.5, cameraHint: 'ultimate', description: '9 Giai Đoạn: Đóng băng tuyệt đối cả vùng rồi kích nổ tinh thể băng.' },
  { slot: 162, name: 'Supernova Genesis', cat9: 'ultimate', element: 'fire', rarity: 'mythic', pattern: 'cosmic_explosion', animType: 'cast', vfxType: 'fire', effect: 'stun', dmg: 4.3, cd: 19.5, mp: 78, range: 15.0, radius: 11.4, castTime: 0.58, knock: 11.5, cameraHint: 'ultimate', description: '9 Giai Đoạn: Sáng Thế Siêu Tân Tinh nén lõi mặt trời phát nổ.' },
  { slot: 163, name: 'Abyssal Leviathan Tsunami', cat9: 'ultimate', element: 'water', rarity: 'legendary', pattern: 'shockwave_nova', shader: 'refraction', animType: 'cast', vfxType: 'water', effect: 'slow', dmg: 3.95, cd: 18.2, mp: 72, range: 15.0, radius: 10.8, castTime: 0.54, knock: 11.2, cameraHint: 'ultimate', description: '9 Giai Đoạn: Đại Hồng Thủy dâng cao cuốn trôi cả binh đoàn.' },
  { slot: 164, name: 'Nine Heavens Divine Lightning', cat9: 'ultimate', element: 'lightning', rarity: 'mythic', pattern: 'orbital_arcs', animType: 'pillar', vfxType: 'lightning', effect: 'stun', dmg: 4.25, cd: 19.2, mp: 78, range: 15.5, radius: 11.2, castTime: 0.56, knock: 10.6, cameraHint: 'ultimate', description: '9 Giai Đoạn: Cửu Thiên Thần Lôi giáng xuống tạo cầu vồng điện từ.' },
  { slot: 165, name: 'Tempest Sovereign Tornado', cat9: 'ultimate', element: 'wind', rarity: 'legendary', pattern: 'fire_tornado', animType: 'vortex', vfxType: 'tornado', effect: 'airborne', dmg: 3.9, cd: 18.0, mp: 70, range: 14.5, radius: 10.6, castTime: 0.52, knock: 11.0, cameraHint: 'ultimate', description: '9 Giai Đoạn: Siêu Bão Phong Đế hút bay và xé nát đội hình địch.' },
  { slot: 166, name: 'Continental Rupture', cat9: 'ultimate', element: 'earth', rarity: 'legendary', pattern: 'shockwave_nova', shader: 'heat_distortion', animType: 'pillar', vfxType: 'lava', effect: 'stun', dmg: 4.15, cd: 18.8, mp: 74, range: 14.0, radius: 11.0, castTime: 0.56, knock: 12.0, cameraHint: 'ultimate', description: '9 Giai Đoạn: Đại Địa Phân Ly nứt toác phun trào dung nham.' },
  { slot: 167, name: 'Seraphim Symphony', cat9: 'ultimate', element: 'holy', rarity: 'legendary', pattern: 'energy_dome', animType: 'cast', vfxType: 'holy', effect: 'armorBreak', dmg: 4.1, cd: 18.8, mp: 74, range: 15.0, radius: 10.8, castTime: 0.56, knock: 9.8, cameraHint: 'ultimate', description: '9 Giai Đoạn: Giao Hưởng Thiên Thần tỏa vòng sáng thanh trừng.' },
  { slot: 168, name: 'Void Singularity Collapse', cat9: 'ultimate', element: 'void', rarity: 'mythic', pattern: 'black_hole_devour', animType: 'cast', vfxType: 'void', effect: 'reverseGravity', dmg: 4.35, cd: 20.0, mp: 80, range: 15.5, radius: 11.5, castTime: 0.6, knock: 11.4, cameraHint: 'ultimate', description: '9 Giai Đoạn: Điểm Kỳ Dị Hư Không đảo lộn trọng lực toàn vùng.' },
  { slot: 169, name: 'Primordial Qi Explosion', cat9: 'ultimate', element: 'qi', rarity: 'mythic', pattern: 'qi_meridian', shader: 'energy_core', animType: 'cast', vfxType: 'holy', effect: 'stun', dmg: 4.25, cd: 19.2, mp: 78, range: 14.5, radius: 11.0, castTime: 0.56, knock: 11.8, cameraHint: 'ultimate', description: '9 Giai Đoạn: Hỗn Nguyên Chân Khí Bùng Nổ thổi bay mọi vật cản.' },
  { slot: 170, name: 'Asura Crimson Apocalypse', cat9: 'ultimate', element: 'physical', rarity: 'legendary', pattern: 'crescent_slash', animType: 'flurry', vfxType: 'fire', effect: 'armorBreak', dmg: 4.15, cd: 18.6, mp: 74, range: 13.5, radius: 10.2, castTime: 0.52, knock: 10.8, cameraHint: 'ultimate', description: '9 Giai Đoạn: Huyết Ma Tu La Trảm chém nát bầu trời.' },
  { slot: 171, name: 'Phoenix Nirvana Cataclysm', cat9: 'ultimate', element: 'fire', rarity: 'mythic', pattern: 'phoenix_rebirth', animType: 'cast', vfxType: 'fire', effect: 'stun', dmg: 4.3, cd: 19.6, mp: 78, range: 15.5, radius: 11.2, castTime: 0.58, knock: 10.6, cameraHint: 'ultimate', description: '9 Giai Đoạn: Phượng Hoàng Tối Thượng sải cánh thiêu rụi lục địa.' },
  { slot: 172, name: 'Starlight Genesis Beam', cat9: 'ultimate', element: 'cosmic', rarity: 'mythic', pattern: 'plasma_beam', animType: 'cast', vfxType: 'galaxy', effect: 'armorBreak', dmg: 4.35, cd: 19.8, mp: 80, range: 18.0, radius: 10.8, castTime: 0.58, knock: 11.2, cameraHint: 'ultimate', description: '9 Giai Đoạn: Đại Pháo Tinh Tú bắn tia năng lượng xuyên thấu.' },
  { slot: 173, name: 'Chronos Dimension Shatter', cat9: 'ultimate', element: 'cosmic', rarity: 'mythic', pattern: 'time_crystal', animType: 'cast', vfxType: 'portal', effect: 'timeFreeze', dmg: 4.2, cd: 19.5, mp: 78, range: 15.0, radius: 11.2, castTime: 0.56, knock: 9.6, cameraHint: 'ultimate', description: '9 Giai Đoạn: Đóng băng thời gian toàn bản đồ rồi đập vỡ không gian.' },
  { slot: 174, name: 'Bloodmoon Eclipse Descent', cat9: 'ultimate', element: 'void', rarity: 'legendary', pattern: 'energy_dome', animType: 'cast', vfxType: 'void', effect: 'lifesteal', dmg: 4.05, cd: 18.6, mp: 74, range: 14.5, radius: 10.6, castTime: 0.54, knock: 9.8, cameraHint: 'ultimate', description: '9 Giai Đoạn: Huyết Nguyệt Giáng Lâm hút sinh khí toàn bộ kẻ địch.' },
  { slot: 175, name: 'Grand Azure Dragon Seal', cat9: 'ultimate', element: 'dragon', rarity: 'mythic', pattern: 'dragon_breath', animType: 'cast', vfxType: 'dragon', effect: 'stun', dmg: 4.35, cd: 19.8, mp: 80, range: 15.5, radius: 11.4, castTime: 0.58, knock: 11.6, cameraHint: 'ultimate', description: '9 Giai Đoạn: Thanh Long Đại Ấn trấn áp vạn quân.' },
  { slot: 176, name: 'Valkyrie Valhalla Strike', cat9: 'ultimate', element: 'holy', rarity: 'legendary', pattern: 'sword_rain', animType: 'flyDive', vfxType: 'holy', effect: 'stun', dmg: 4.1, cd: 18.8, mp: 74, range: 15.0, radius: 10.6, castTime: 0.56, knock: 10.8, cameraHint: 'ultimate', description: '9 Giai Đoạn: Mở cổng Valhalla trút mưa giáo thánh quang.' },
  { slot: 177, name: 'Solar Flare Obliteration', cat9: 'ultimate', element: 'fire', rarity: 'legendary', pattern: 'energy_dome', animType: 'pillar', vfxType: 'fire', effect: 'armorBreak', dmg: 4.15, cd: 18.8, mp: 75, range: 14.5, radius: 10.8, castTime: 0.56, knock: 11.0, cameraHint: 'ultimate', description: '9 Giai Đoạn: Nhật Thực Bùng Nổ thiêu hủy mọi phòng tuyến.' },
  { slot: 178, name: 'Plasma Storm Overdrive', cat9: 'ultimate', element: 'lightning', rarity: 'legendary', pattern: 'orbital_arcs', shader: 'plasma', animType: 'cast', vfxType: 'beam', effect: 'stun', dmg: 4.1, cd: 18.6, mp: 74, range: 15.0, radius: 10.8, castTime: 0.54, knock: 10.2, cameraHint: 'ultimate', description: '9 Giai Đoạn: Bão Plasma Quá Tải phóng tia sét vòng cung 3D.' },
  { slot: 179, name: 'Immortal Realm Collapse', cat9: 'ultimate', element: 'qi', rarity: 'mythic', pattern: 'cosmic_explosion', animType: 'cast', vfxType: 'holy', effect: 'armorBreak', dmg: 4.4, cd: 20.2, mp: 82, range: 15.5, radius: 11.6, castTime: 0.6, knock: 11.8, cameraHint: 'ultimate', description: '9 Giai Đoạn: Tiên Giới Sụp Đổ phóng thích vạn đạo linh quang.' },
  { slot: 180, name: 'Omega Genesis Finality', cat9: 'ultimate', element: 'cosmic', rarity: 'mythic', pattern: 'cosmic_explosion', shader: 'energy_core', animType: 'cast', vfxType: 'galaxy', effect: 'stun', dmg: 4.65, cd: 22.0, mp: 88, range: 16.5, radius: 12.5, castTime: 0.65, knock: 13.0, cameraHint: 'ultimate', description: '9 Giai Đoạn Tối Thượng: Tuyệt Kỹ Khởi Nguyên Omega quét sạch tinh cầu.' },

  // =========================================================================
  // H. INTERNAL ENERGY (NỘI CÔNG) – 20 UNIQUE SKILLS (Slots 181..200)
  // =========================================================================
  { slot: 181, name: 'Primordial Energy', cat9: 'internal_energy', element: 'qi', rarity: 'legendary', pattern: 'qi_meridian', animType: 'transform', vfxType: 'holy', effect: 'shield', dmg: 2.2, cd: 12.0, mp: 36, range: 8.0, radius: 6.4, castTime: 0.28, knock: 6.8, description: 'Hỗn Nguyên Nội Công bộc phát xung quanh hồi phục sinh lực.' },
  { slot: 182, name: 'Dragon Qi Awakening', cat9: 'internal_energy', element: 'dragon', rarity: 'legendary', pattern: 'dragon_breath', animType: 'transform', vfxType: 'dragon', effect: 'transform', dmg: 2.5, cd: 13.0, mp: 42, range: 8.5, radius: 6.8, castTime: 0.3, knock: 7.4, description: 'Long Khí Thức Tỉnh đánh thức huyệt đạo tăng công lực.' },
  { slot: 183, name: 'Supreme Aura', cat9: 'internal_energy', element: 'holy', rarity: 'epic', pattern: 'energy_dome', animType: 'cast', vfxType: 'holy', effect: 'shield', dmg: 2.0, cd: 11.0, mp: 34, range: 8.0, radius: 6.2, castTime: 0.24, knock: 6.0, description: 'Chí Tôn Hào Quang đẩy lùi kẻ thù và cường hóa bản thân.' },
  { slot: 184, name: 'Inner Power Explosion', cat9: 'internal_energy', element: 'qi', rarity: 'epic', pattern: 'shockwave_nova', animType: 'pillar', vfxType: 'shockwave', effect: 'stun', dmg: 2.65, cd: 9.8, mp: 38, range: 8.0, radius: 7.2, castTime: 0.28, knock: 9.2, description: 'Bạo Phát Nội Lực tạo sóng khí cực mạnh hất văng địch.' },
  { slot: 185, name: 'Divine Qi Armor', cat9: 'internal_energy', element: 'holy', rarity: 'epic', pattern: 'orbital_arcs', animType: 'counter', vfxType: 'holy', effect: 'shield', dmg: 1.4, cd: 10.0, mp: 30, range: 6.5, radius: 5.0, castTime: 0.18, knock: 5.4, description: 'Chân Khí Hộ Thể hình thành áo giáp năng lượng nội công.' },
  { slot: 186, name: 'Celestial Energy Flow', cat9: 'internal_energy', element: 'qi', rarity: 'rare', pattern: 'qi_meridian', animType: 'cast', vfxType: 'beam', effect: 'lifesteal', dmg: 1.9, cd: 8.5, mp: 26, range: 9.0, radius: 5.2, castTime: 0.22, knock: 4.4, description: 'Tuần Hoàn Chu Thiên hút nguyên khí chiến trường hồi máu.' },
  { slot: 187, name: 'Spirit Awakening', cat9: 'internal_energy', element: 'cosmic', rarity: 'epic', pattern: 'qi_meridian', animType: 'transform', vfxType: 'galaxy', effect: 'transform', dmg: 2.35, cd: 12.5, mp: 40, range: 8.5, radius: 6.4, castTime: 0.28, knock: 6.6, description: 'Linh Hồn Thức Tỉnh khai mở toàn bộ tiềm năng nguyên tố.' },
  { slot: 188, name: 'Nine Yang Meridian', cat9: 'internal_energy', element: 'fire', rarity: 'legendary', pattern: 'fire_tornado', animType: 'pillar', vfxType: 'fire', effect: 'armorBreak', dmg: 2.6, cd: 11.0, mp: 40, range: 8.5, radius: 6.8, castTime: 0.3, knock: 7.6, description: 'Cửu Dương Thần Công đốt cháy mọi hàn khí và phá giáp.' },
  { slot: 189, name: 'Nine Yin Frost Pulse', cat9: 'internal_energy', element: 'ice', rarity: 'legendary', pattern: 'time_crystal', animType: 'cast', vfxType: 'ice', effect: 'slow', dmg: 2.45, cd: 10.5, mp: 38, range: 9.0, radius: 6.8, castTime: 0.26, knock: 5.2, description: 'Cửu Âm Chân Kinh tỏa hàn khí đóng chậm toàn quân địch.' },
  { slot: 190, name: 'Taiji Yin-Yang Sphere', cat9: 'internal_energy', element: 'qi', rarity: 'legendary', pattern: 'orbital_arcs', shader: 'magical_rune', animType: 'cast', vfxType: 'holy', effect: 'counter', dmg: 2.4, cd: 10.8, mp: 38, range: 8.0, radius: 6.6, castTime: 0.24, knock: 7.4, description: 'Thái Cực Âm Dương Trận phản chấn lực đánh của kẻ địch.' },
  { slot: 191, name: 'Dantian Core Surge', cat9: 'internal_energy', element: 'qi', rarity: 'rare', pattern: 'qi_meridian', animType: 'cast', vfxType: 'shockwave', effect: 'none', dmg: 2.15, cd: 8.0, mp: 28, range: 7.5, radius: 5.8, castTime: 0.22, knock: 6.8, description: 'Đan Điền Bùng Nổ phóng thích luồng chân khí xung quanh.' },
  { slot: 192, name: 'Golden Bell Invincibility', cat9: 'internal_energy', element: 'holy', rarity: 'epic', pattern: 'energy_dome', animType: 'counter', vfxType: 'holy', effect: 'shield', dmg: 1.5, cd: 9.6, mp: 30, range: 6.5, radius: 5.2, castTime: 0.16, knock: 6.2, description: 'Kim Chung Tráo hộ thân ngân vang đánh bật công kích.' },
  { slot: 193, name: 'Blood Boiling Surge', cat9: 'internal_energy', element: 'physical', rarity: 'rare', pattern: 'shockwave_nova', animType: 'transform', vfxType: 'fire', effect: 'transform', dmg: 2.2, cd: 11.5, mp: 32, range: 7.5, radius: 5.8, castTime: 0.24, knock: 6.4, description: 'Kích Huyết Sôi Trào tăng mạnh tốc độ đánh và lực đấm.' },
  { slot: 194, name: 'Lotus Heart Purification', cat9: 'internal_energy', element: 'water', rarity: 'rare', pattern: 'energy_dome', animType: 'cast', vfxType: 'water', effect: 'shield', dmg: 1.35, cd: 9.2, mp: 28, range: 7.0, radius: 5.4, castTime: 0.2, knock: 4.6, description: 'Thanh Tâm Liên Hoa tẩy sạch trạng thái xấu và hồi máu.' },
  { slot: 195, name: 'Thunder Dantian Burst', cat9: 'internal_energy', element: 'lightning', rarity: 'epic', pattern: 'orbital_arcs', animType: 'cast', vfxType: 'lightning', effect: 'stun', dmg: 2.5, cd: 9.5, mp: 36, range: 8.5, radius: 6.4, castTime: 0.24, knock: 6.8, description: 'Nội công Lôi Minh chấn động làm tê liệt đối thủ.' },
  { slot: 196, name: 'Void Soul Absorption', cat9: 'internal_energy', element: 'void', rarity: 'epic', pattern: 'black_hole_devour', animType: 'vortex', vfxType: 'void', effect: 'lifesteal', dmg: 2.35, cd: 9.8, mp: 34, range: 10.5, radius: 6.2, castTime: 0.26, knock: -3.2, description: 'Hấp Tinh Đại Pháp hút nội lực và sinh lực kẻ địch.' },
  { slot: 197, name: 'Vajra Palm Resonance', cat9: 'internal_energy', element: 'holy', rarity: 'epic', pattern: 'shockwave_nova', animType: 'cast', vfxType: 'holy', effect: 'stun', dmg: 2.45, cd: 9.2, mp: 34, range: 7.5, radius: 6.2, castTime: 0.24, knock: 8.0, description: 'Kim Cương Chưởng Nội Lực đánh rúng động kinh mạch địch.' },
  { slot: 198, name: 'Jade Spirit Breath', cat9: 'internal_energy', element: 'wind', rarity: 'rare', pattern: 'qi_meridian', animType: 'cast', vfxType: 'tornado', effect: 'shield', dmg: 1.65, cd: 8.8, mp: 26, range: 7.5, radius: 5.4, castTime: 0.2, knock: 5.2, description: 'Hô Hấp Thanh Phong phục hồi thể lực và nội lực nhanh.' },
  { slot: 199, name: 'Celestial Meridian Halo', cat9: 'internal_energy', element: 'cosmic', rarity: 'legendary', pattern: 'orbital_arcs', animType: 'transform', vfxType: 'galaxy', effect: 'transform', dmg: 2.75, cd: 13.5, mp: 44, range: 9.0, radius: 7.0, castTime: 0.3, knock: 7.4, description: 'Thiên Mạch Thần Quang mở vòng hào quang sau lưng.' },
  { slot: 200, name: 'Immortal Nirvana Pulse', cat9: 'internal_energy', element: 'qi', rarity: 'mythic', pattern: 'qi_meridian', shader: 'energy_core', animType: 'transform', vfxType: 'holy', effect: 'shield', dmg: 2.9, cd: 14.0, mp: 48, range: 9.5, radius: 7.6, castTime: 0.32, knock: 8.4, description: 'Bất Tử Niết Bàn Chân Khí hồi phục mạnh mẽ và chấn nổ.' },

  // =========================================================================
  // I. CROWD CONTROL & SUPPORT – 20 UNIQUE SKILLS (Slots 201..220)
  // =========================================================================
  { slot: 201, name: 'Time Freeze', cat9: 'cc_support', element: 'cosmic', rarity: 'legendary', pattern: 'time_crystal', animType: 'cast', vfxType: 'portal', effect: 'timeFreeze', dmg: 2.25, cd: 13.5, mp: 50, range: 11.0, radius: 9.5, castTime: 0.3, knock: 1.2, cameraHint: 'wide', description: 'Đóng băng hoàn toàn thời gian trong vùng tinh thể.' },
  { slot: 202, name: 'Gravity Crush', cat9: 'cc_support', element: 'void', rarity: 'epic', pattern: 'black_hole_devour', animType: 'cast', vfxType: 'void', effect: 'reverseGravity', dmg: 2.65, cd: 11.0, mp: 44, range: 11.0, radius: 8.2, castTime: 0.32, knock: 3.5, cameraHint: 'lowAngle', description: 'Đảo chiều trọng lực nhấc bổng rồi nghiền ép kẻ địch.' },
  { slot: 203, name: 'Frozen Prison', cat9: 'cc_support', element: 'ice', rarity: 'epic', pattern: 'time_crystal', animType: 'cast', vfxType: 'ice', effect: 'stun', dmg: 2.15, cd: 9.5, mp: 36, range: 11.5, radius: 6.8, castTime: 0.24, knock: 1.6, description: 'Ngục Băng Phong Ấn giam cầm mục tiêu tại chỗ.' },
  { slot: 204, name: 'Energy Binding', cat9: 'cc_support', element: 'lightning', rarity: 'rare', pattern: 'orbital_arcs', animType: 'cast', vfxType: 'lightning', effect: 'stun', dmg: 1.95, cd: 8.5, mp: 32, range: 12.0, radius: 6.0, castTime: 0.22, knock: 1.0, description: 'Xích Năng Lượng trói chặt đối phương không thể cử động.' },
  { slot: 205, name: 'Temporal Slow', cat9: 'cc_support', element: 'cosmic', rarity: 'rare', pattern: 'time_crystal', animType: 'cast', vfxType: 'portal', effect: 'slow', dmg: 1.85, cd: 8.2, mp: 30, range: 12.5, radius: 7.4, castTime: 0.22, knock: 2.0, description: 'Làm chậm dòng chảy thời gian khiến địch di chuyển rùa bò.' },
  { slot: 206, name: 'Divine Healing', cat9: 'cc_support', element: 'holy', rarity: 'epic', pattern: 'energy_dome', animType: 'cast', vfxType: 'holy', effect: 'shield', dmg: 1.2, cd: 9.5, mp: 34, range: 9.0, radius: 6.8, castTime: 0.22, knock: 3.6, description: 'Thánh Quang Trị Liệu hồi phục mạnh mẽ sinh lực bản thân.' },
  { slot: 207, name: 'Celestial Blessing', cat9: 'cc_support', element: 'holy', rarity: 'epic', pattern: 'orbital_arcs', animType: 'cast', vfxType: 'holy', effect: 'shield', dmg: 1.4, cd: 10.5, mp: 36, range: 9.5, radius: 7.0, castTime: 0.24, knock: 4.0, description: 'Chúc Phúc Thiên Giới gia tăng phòng thủ và hồi nội lực.' },
  { slot: 208, name: 'Group Protection', cat9: 'cc_support', element: 'qi', rarity: 'epic', pattern: 'energy_dome', shader: 'energy_shield', animType: 'counter', vfxType: 'holy', effect: 'shield', dmg: 1.3, cd: 11.0, mp: 38, range: 9.0, radius: 7.4, castTime: 0.22, knock: 5.2, description: 'Kết giới bảo hộ đại đội giảm sát thương diện rộng.' },
  { slot: 209, name: 'Spirit Recovery', cat9: 'cc_support', element: 'water', rarity: 'rare', pattern: 'qi_meridian', animType: 'cast', vfxType: 'water', effect: 'lifesteal', dmg: 1.65, cd: 8.8, mp: 26, range: 10.0, radius: 6.0, castTime: 0.2, knock: 3.0, description: 'Khôi Phục Tinh Thần chuyển hóa linh khí thành sinh lực.' },
  { slot: 210, name: 'Magnetic Vortex Pull', cat9: 'cc_support', element: 'lightning', rarity: 'epic', pattern: 'black_hole_devour', animType: 'vortex', vfxType: 'lightning', effect: 'stun', dmg: 2.25, cd: 9.6, mp: 36, range: 12.0, radius: 7.8, castTime: 0.26, knock: -5.5, description: 'Từ trường hút gom toàn bộ quái vật về một điểm.' },
  { slot: 211, name: 'Earth Shatter Snare', cat9: 'cc_support', element: 'earth', rarity: 'rare', pattern: 'shockwave_nova', animType: 'pillar', vfxType: 'shockwave', effect: 'stun', dmg: 2.1, cd: 8.6, mp: 32, range: 10.0, radius: 6.4, castTime: 0.26, knock: 4.0, description: 'Trồi gai đá giữ chân và làm choáng quân địch.' },
  { slot: 212, name: 'Void Silence Seal', cat9: 'cc_support', element: 'void', rarity: 'epic', pattern: 'void_rift', shader: 'magical_rune', animType: 'cast', vfxType: 'void', effect: 'armorBreak', dmg: 2.2, cd: 9.4, mp: 34, range: 11.5, radius: 6.8, castTime: 0.24, knock: 3.4, description: 'Phong Ấn Hư Không phá giáp và triệt tiêu sức kháng cự.' },
  { slot: 213, name: 'Whirlwind Knockup', cat9: 'cc_support', element: 'wind', rarity: 'rare', pattern: 'fire_tornado', animType: 'vortex', vfxType: 'tornado', effect: 'airborne', dmg: 2.05, cd: 8.2, mp: 30, range: 11.0, radius: 6.2, castTime: 0.24, knock: 6.2, description: 'Lốc gió nhỏ hất tung nhóm địch lên không trung.' },
  { slot: 214, name: 'Solar Blind Pulse', cat9: 'cc_support', element: 'holy', rarity: 'rare', pattern: 'shockwave_nova', animType: 'cast', vfxType: 'holy', effect: 'stun', dmg: 1.9, cd: 8.4, mp: 30, range: 10.0, radius: 6.8, castTime: 0.2, knock: 4.8, description: 'Ánh sáng chói lòa làm choáng váng toàn bộ mục tiêu.' },
  { slot: 215, name: 'Crimson Chains of Doom', cat9: 'cc_support', element: 'fire', rarity: 'epic', pattern: 'orbital_arcs', animType: 'cast', vfxType: 'fire', effect: 'armorBreak', dmg: 2.3, cd: 9.2, mp: 36, range: 11.5, radius: 6.6, castTime: 0.26, knock: -3.0, description: 'Xiềng xích lửa trói kéo và làm suy yếu giáp địch.' },
  { slot: 216, name: 'Frost Mist Domain', cat9: 'cc_support', element: 'ice', rarity: 'rare', pattern: 'ice_storm', animType: 'cast', vfxType: 'ice', effect: 'slow', dmg: 1.85, cd: 8.4, mp: 30, range: 11.0, radius: 7.4, castTime: 0.22, knock: 2.2, description: 'Màn sương băng giá bao phủ làm chậm tốc độ đánh địch.' },
  { slot: 217, name: 'Dragon Roar Intimidation', cat9: 'cc_support', element: 'dragon', rarity: 'epic', pattern: 'dragon_breath', animType: 'cast', vfxType: 'dragon', effect: 'stun', dmg: 2.2, cd: 9.8, mp: 36, range: 10.5, radius: 7.6, castTime: 0.26, knock: 7.6, description: 'Tiếng gầm Chân Long làm khiếp sợ và choáng diện rộng.' },
  { slot: 218, name: 'Astral Stasis Field', cat9: 'cc_support', element: 'cosmic', rarity: 'legendary', pattern: 'time_crystal', animType: 'cast', vfxType: 'galaxy', effect: 'timeFreeze', dmg: 2.4, cd: 12.8, mp: 46, range: 12.0, radius: 8.6, castTime: 0.28, knock: 1.5, description: 'Trường ngưng đọng tinh tú khóa chặt mọi kẻ thù.' },
  { slot: 219, name: 'Sanctuary of Dawn', cat9: 'cc_support', element: 'holy', rarity: 'legendary', pattern: 'energy_dome', animType: 'cast', vfxType: 'holy', effect: 'shield', dmg: 1.8, cd: 11.5, mp: 40, range: 10.0, radius: 7.8, castTime: 0.26, knock: 5.5, description: 'Thánh Điện Bình Minh bảo hộ và hồi phục liên tục.' },
  { slot: 220, name: 'Sovereign Gravity Domain', cat9: 'cc_support', element: 'cosmic', rarity: 'mythic', pattern: 'black_hole_devour', shader: 'holographic', animType: 'cast', vfxType: 'galaxy', effect: 'reverseGravity', dmg: 2.85, cd: 13.0, mp: 50, range: 16.5, radius: 9.0, castTime: 0.34, knock: 6.5, description: 'Lãnh Địa Trọng Lực Chí Tôn khống chế tuyệt đối chiến trường.' },
];

const RANGED_CHUONG_ELEMENTS: SkillElement[] = [
  'fire', 'ice', 'lightning', 'void', 'holy', 'dragon', 'wind', 'earth', 'water', 'cosmic', 'qi', 'light', 'shadow',
];
const RANGED_CHUONG_PREFIXES = [
  'Chưởng Khí Phá Không',
  'Sóng Kiếm Hoành Thiên',
  'Long Hồn Xung Kích',
  'Thiên Lôi Pháo Kích',
  'Băng Phách Lưu Quang',
  'Hỏa Diễm Cuồng Ba',
  'Hư Không Xuyên Phá',
  'Thánh Quang Xạ Tuyến',
  'Tinh Hà Chưởng Pháp',
  'Thanh Phong Đoạn Nhai',
  'Thủy Long Xuyên Tâm',
  'Hỗn Nguyên Đại Chưởng',
  'Ma Quang Xuyên Tĩnh',
  'Cửu Thiên Khí Ba',
  'Diệt Thế Quang Cầu',
  'Linh Lực Pháo Đạn',
];
const RANGED_CHUONG_SUFFIXES = [
  'Tầm Xa',
  'Xuyên Vân',
  'Đoạn Sơn',
  'Liên Hoàn',
  'Truy Kích',
  'Phá Giáp',
  'Bạo Nổ',
  'Vô Cực',
];
const RANGED_PATTERNS: SkillArchetypeVfxPattern[] = [
  'plasma_beam',
  'lightning_spear',
  'crescent_slash',
  'dragon_breath',
  'fire_tornado',
  'ice_storm',
  'cosmic_explosion',
  'orbital_arcs',
  'void_rift',
  'qi_meridian',
];
const RANGED_VFX_TYPES: LegacySkillVfxType[] = [
  'beam',
  'lightning',
  'slash',
  'dragon',
  'fire',
  'ice',
  'galaxy',
  'holy',
  'void',
  'water',
];
const RANGED_EFFECTS: LegacySkillEffectType[] = [
  'none',
  'armorBreak',
  'stun',
  'slow',
  'airborne',
  'lifesteal',
];

function buildRanged800Expansion(): RawSkillSpec[] {
  const out: RawSkillSpec[] = [];
  for (let i = 0; i < 800; i++) {
    const slot = 221 + i;
    const el = RANGED_CHUONG_ELEMENTS[i % RANGED_CHUONG_ELEMENTS.length];
    const pName = RANGED_CHUONG_PREFIXES[i % RANGED_CHUONG_PREFIXES.length];
    const sName = RANGED_CHUONG_SUFFIXES[Math.floor(i / RANGED_CHUONG_PREFIXES.length) % RANGED_CHUONG_SUFFIXES.length];
    const tier = Math.floor(i / (RANGED_CHUONG_PREFIXES.length * RANGED_CHUONG_SUFFIXES.length)) + 1;
    const patIdx = (i + tier) % RANGED_PATTERNS.length;
    const catCycle = i % 10;
    const cat9: SkillCategory9 =
      catCycle === 9
        ? 'ultimate'
        : catCycle === 7
          ? 'cc_support'
          : catCycle === 5
            ? 'internal_energy'
            : catCycle % 2 === 0
              ? 'aoe'
              : 'single_target';
    const rarity: SkillRarity =
      i % 25 === 0 ? 'mythic' : i % 10 === 0 ? 'legendary' : i % 4 === 0 ? 'epic' : 'rare';

    const range = Number((13.5 + (i % 9) * 1.1).toFixed(1)); // 13.5m .. 22.3m forward ranged chưởng!
    const projSpeed = 28 + (i % 7) * 2.4;
    const dmg = Number((1.75 + (i % 8) * 0.22 + (cat9 === 'ultimate' ? 1.4 : 0)).toFixed(2));
    const cd = Number((2.2 + (i % 6) * 0.55 + (cat9 === 'ultimate' ? 4.0 : 0)).toFixed(1));

    out.push({
      slot,
      name: `${pName} · ${sName} Tầng ${tier}`,
      cat9,
      element: el,
      rarity,
      pattern: RANGED_PATTERNS[patIdx],
      animType: 'ranged',
      vfxType: RANGED_VFX_TYPES[patIdx],
      effect: RANGED_EFFECTS[i % RANGED_EFFECTS.length],
      dmg,
      cd,
      mp: 14 + (i % 6) * 4,
      range,
      radius: 3.4 + (i % 4) * 0.9,
      castTime: 0.16,
      knock: 4.5 + (i % 5) * 1.1,
      projSpeed,
      multiHit: i % 3 === 0,
      cameraHint: cat9 === 'ultimate' ? 'ultimate' : i % 12 === 0 ? 'skill' : 'none',
      description: `Phóng chưởng lực ${el} tầm xa ${range}m về phía trước, xuyên phá mục tiêu & Boss trên không lẫn mặt đất.`,
    });
  }
  return out;
}

let catalogInitialized = false;

export function ensureSkillCatalog220(): SkillDefinition[] {
  if (!catalogInitialized) {
    catalogInitialized = true;
    const fullSpecs = [...RAW_220_SPECS, ...buildRanged800Expansion()];
    const defs = fullSpecs.map(makeSkillDef);
    SkillRegistry.registerBatch(defs);
  }
  return SkillRegistry.getAll();
}

