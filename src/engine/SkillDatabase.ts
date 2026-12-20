import { CameraAnglePreset, SkillGroupKey } from '../types/game';
import { CHARACTER_BY_ID, CHARACTER_DATABASE, CharacterClass, CharacterDefinition } from './CharacterDatabase';
import { ensureSkillCatalog220 } from './SkillCatalog220';
import {
  LegacySkillAnimType,
  LegacySkillCategory,
  LegacySkillEffectType,
  LegacySkillVfxType,
  SkillCategory9,
  SkillDefinition,
  SkillElement,
  SkillRarity,
  SkillRegistry,
} from './SkillCore';

export type SkillCategory = LegacySkillCategory;
export type SkillEffectType = LegacySkillEffectType;
export type SkillVfxType = LegacySkillVfxType;
export type SkillAnimType = LegacySkillAnimType;

export interface SkillArchetype {
  slot: number; // 1..220+
  skillId: string;
  archetypeName: string;
  category9: SkillCategory9;
  element: SkillElement;
  rarity: SkillRarity;
  group: SkillGroupKey;
  category: SkillCategory;
  castRange: number;
  hitboxRadius: number;
  damageMultiplier: number;
  cooldown: number;
  mpCost: number;
  castTime: number;
  knockback: number;
  effect: SkillEffectType;
  vfxType: SkillVfxType;
  projectileSpeed: number;
  isMultiHit?: boolean;
  animType?: SkillAnimType;
  cameraHint?: CameraAnglePreset | 'none';
  supernaturalKey?: string;
  definition: SkillDefinition;
}

export interface SkillConfig extends SkillArchetype {
  id: string;
  characterId: string;
  name: string;
  colorHex: number;
}

const CATALOG_220 = ensureSkillCatalog220();

export const SKILLS_PER_CHARACTER = CATALOG_220.length; // 1020+ unique skills per hero (including 800+ forward ranged Chuong skills)
export const TOTAL_SKILLS_COUNT = CHARACTER_DATABASE.length * SKILLS_PER_CHARACTER;

// Preserves original quickbar slots 1..60 while exposing 9-stage Ultimates and 220+ skills
export const SKILL_GROUPS: Array<{ key: SkillGroupKey; label: string; slots: number[] }> = [
  { key: 'core', label: 'Đơn & Cận Chiến (1–30)', slots: [2, 8, 14, 18, 25, 30] },
  { key: 'elemental', label: 'Nguyên Tố AOE (31–70)', slots: [31, 32, 33, 34, 35, 36] },
  { key: 'spacetime', label: 'Thân Pháp & Khống Chế', slots: [136, 142, 201, 202, 119, 125] },
  { key: 'martial', label: 'Nội Công & Hộ Thể', slots: [181, 184, 190, 117, 122, 200] },
  { key: 'summon', label: 'Triệu Hồi & Biến Thân', slots: [71, 72, 75, 86, 96, 97] },
  { key: 'ultimate', label: 'Tối Thượng 9 Giai Đoạn', slots: [151, 152, 154, 155, 160, 180] },
];

export const SKILL_ARCHETYPES_ALL: SkillArchetype[] = CATALOG_220.map((def) => ({
  slot: def.slot,
  skillId: def.skillId,
  archetypeName: def.name,
  category9: def.category9,
  element: def.element,
  rarity: def.rarity,
  group: def.group,
  category: def.legacyCategory,
  castRange: def.combat.castRange,
  hitboxRadius: def.combat.hitboxRadius,
  damageMultiplier: def.combat.damageMultiplier,
  cooldown: def.combat.cooldown,
  mpCost: def.combat.mpCost,
  castTime: def.combat.castTime,
  knockback: def.combat.knockback,
  effect: def.combat.effect,
  vfxType: def.vfxType,
  projectileSpeed: def.combat.projectileSpeed,
  isMultiHit: def.combat.isMultiHit,
  animType: def.animType,
  cameraHint: def.camera.cameraHint,
  supernaturalKey: def.vfx.pattern,
  definition: def,
}));

export const SKILL_ARCHETYPES_30 = SKILL_ARCHETYPES_ALL.slice(0, 30);
export const SKILL_ARCHETYPES_60 = SKILL_ARCHETYPES_ALL.slice(0, 60);

const CLASS_SKILL_PREFIX: Record<CharacterClass, string> = {
  'THIÊN KIẾM': 'Cửu Thiên Kiếm',
  'HỎA LONG': 'Viêm Long',
  'BĂNG THẦN': 'Cực Băng',
  'LÔI ĐẾ': 'Cửu Tiêu Lôi',
  'HẮC ÁM': 'U Minh Hắc Ám',
  'THÁNH QUANG': 'Thánh Quang',
  'CUỒNG THÚ': 'Cuồng Thú',
  'PHONG THẦN': 'Thanh Phong',
  'ĐỊA THẠCH': 'Bàn Thạch',
  'HUYẾT MA': 'Huyết Ma',
  'KHÔNG GIAN': 'Thái Hư',
  'LINH HỒN': 'Thần Hồn',
  'CƠ GIỚI': 'Quỹ Đạo',
  'ĐỘC VƯƠNG': 'Vạn Độc',
  'HỖN MANG': 'Thái Sơ Hỗn Mang',
};

const SKILL_CACHE = new Map<string, SkillConfig[]>();

function buildSkillsForCharacter(char: CharacterDefinition): SkillConfig[] {
  const classPrefix = CLASS_SKILL_PREFIX[char.charClass];
  const colorNum = parseInt(char.auraColor.replace('#', ''), 16) || 0x38bdf8;

  // Support infinite expansion if more skills are registered at runtime
  const currentDefs = SkillRegistry.getAll();
  return currentDefs.map((def) => {
    const useHeroTint = def.slot <= 30 || def.category9 === 'single_target';
    const baseDmg = def.combat.damageMultiplier * (0.96 + (char.index % 7) * 0.024);

    return {
      slot: def.slot,
      skillId: def.skillId,
      archetypeName: def.name,
      category9: def.category9,
      element: def.element,
      rarity: def.rarity,
      group: def.group,
      category: def.legacyCategory,
      castRange: def.combat.castRange,
      hitboxRadius: def.combat.hitboxRadius,
      damageMultiplier: Number(baseDmg.toFixed(2)),
      cooldown: def.combat.cooldown,
      mpCost: def.combat.mpCost,
      castTime: def.combat.castTime,
      knockback: def.combat.knockback,
      effect: def.combat.effect,
      vfxType: def.vfxType,
      projectileSpeed: def.combat.projectileSpeed,
      isMultiHit: def.combat.isMultiHit,
      animType: def.animType,
      cameraHint: def.camera.cameraHint,
      supernaturalKey: def.vfx.pattern,
      definition: def,
      id: `${char.id}-sk-${String(def.slot).padStart(3, '0')}`,
      characterId: char.id,
      name:
        def.slot === 1
          ? `${classPrefix} Trảm`
          : def.category9 === 'ultimate'
            ? `${def.name} · ${classPrefix}`
            : `${classPrefix} · ${def.name}`,
      colorHex: useHeroTint ? colorNum : def.vfx.edgeColorHex,
    };
  });
}

export function getCharacterSkills(characterId: string): SkillConfig[] {
  const cached = SKILL_CACHE.get(characterId);
  if (cached && cached.length === SkillRegistry.getCount()) return cached;
  const char = CHARACTER_BY_ID[characterId] || CHARACTER_DATABASE[0];
  const built = buildSkillsForCharacter(char);
  SKILL_CACHE.set(char.id, built);
  return built;
}

export function clearCharacterSkillCache() {
  SKILL_CACHE.clear();
}
