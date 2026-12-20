import { ArmorStyle, BootStyle, HelmStyle, VoiceProfile } from '../types/game';
import { AIPersonalityId, CLASS_AI_PERSONALITY } from './AIBehaviorDatabase';
import {
  ALL_CHARACTER_CLASSES,
  ALL_OUTFIT_STYLES,
  BackAccessoryStyle,
  CharacterClass,
  CLASS_BY_ID,
  CLASS_DATABASE,
  CombatStyle,
  ExtendedWeaponStyle,
  OutfitStyleId,
  RaceId,
} from './ClassDatabase';
import { EvolutionTier, getEvolutionTier } from './EvolutionDatabase';
import { MOVEMENT_CATEGORIES, MovementArchetypeId, getMovementArchetypeForCharacter } from './MovementCore';

export type {
  BackAccessoryStyle,
  CharacterClass,
  CombatStyle,
  ExtendedWeaponStyle,
  OutfitStyleId,
  RaceId,
};
export { ALL_CHARACTER_CLASSES };

export interface CharacterCameraPreset {
  yawOffset: number;
  pitch: number;
  dist: number;
  fov: number;
  orbitSpeed: number;
  label: string;
}

export interface CharacterBodyMorph {
  height: number; // 0.88 .. 1.24
  shoulderWidth: number; // 0.86 .. 1.26
  chestDepth: number; // 0.85 .. 1.2
  limbThickness: number; // 0.85 .. 1.22
  headShape: 'angular' | 'slender' | 'broad' | 'armored';
  hasHorns: boolean;
  hasBeastEars: boolean;
  hasTail: boolean;
}

export type CharacterGender = 'Nam' | 'Nữ' | 'Phi Giới';

export interface CharacterDefinition {
  id: string;
  index: number;
  name: string;
  title: string;
  charClass: CharacterClass;
  sect: string;
  race: RaceId;
  gender: CharacterGender;
  outfitStyle: OutfitStyleId;
  combatStyle: CombatStyle;
  preferredRange: number;
  maxHp: number;
  maxMp: number;
  attackPower: number;
  defense: number;
  moveSpeed: number;
  critChance: number;
  scale: number;
  helm: HelmStyle;
  armor: ArmorStyle;
  weapon: ExtendedWeaponStyle;
  boots: BootStyle;
  capeEnabled: boolean;
  backAccessory: BackAccessoryStyle;
  primaryColor: string;
  accentColor: string;
  auraColor: string;
  skinColor: string;
  signatureTag: string;
  voiceProfile: VoiceProfile;
  regenRate: number;
  bodyMorph: CharacterBodyMorph;
  aiPersonality: AIPersonalityId;
  movementArchetypeId: MovementArchetypeId;
  movementSkillIds: string[]; // Curated 20 movement skills matching class & race
  defaultEvolutionTier: EvolutionTier;
  camPreset: CharacterCameraPreset;
}

const CAMERA_STYLE_LABELS = [
  'Góc Thấp Uy Nghi',
  'Xoay Ngang Điện Ảnh',
  'Cận Cảnh Vai Chiến',
  'Toàn Cảnh Chiến Thuật',
  'Góc Chếch Huyền Ảo',
  'Quét Vòng Tốc Độ',
];

const RACES_BY_CLASS: Record<CharacterClass, RaceId[]> = {
  'THIÊN KIẾM': ['Nhân Tộc', 'Thiên Sứ', 'Linh Thể'],
  'HỎA LONG': ['Long Tộc', 'Nhân Tộc', 'Ác Ma'],
  'BĂNG THẦN': ['Linh Thể', 'Nhân Tộc', 'Thiên Sứ'],
  'LÔI ĐẾ': ['Nhân Tộc', 'Thiên Sứ', 'Long Tộc'],
  'HẮC ÁM': ['Ác Ma', 'Hư Không', 'Nhân Tộc'],
  'THÁNH QUANG': ['Thiên Sứ', 'Nhân Tộc', 'Linh Thể'],
  'CUỒNG THÚ': ['Thú Nhân', 'Ác Ma', 'Long Tộc'],
  'PHONG THẦN': ['Linh Thể', 'Thú Nhân', 'Nhân Tộc'],
  'ĐỊA THẠCH': ['Thú Nhân', 'Long Tộc', 'Cơ Giới'],
  'HUYẾT MA': ['Ác Ma', 'Nhân Tộc', 'Hư Không'],
  'KHÔNG GIAN': ['Hư Không', 'Linh Thể', 'Thiên Sứ'],
  'LINH HỒN': ['Linh Thể', 'Hư Không', 'Nhân Tộc'],
  'CƠ GIỚI': ['Cơ Giới', 'Nhân Tộc', 'Hư Không'],
  'ĐỘC VƯƠNG': ['Thú Nhân', 'Ác Ma', 'Nhân Tộc'],
  'HỖN MANG': ['Hư Không', 'Ác Ma', 'Long Tộc', 'Thiên Sứ'],
};

const SKIN_BY_RACE: Record<RaceId, string[]> = {
  'Nhân Tộc': ['#e8be9e', '#f3d2b8', '#d9a480'],
  'Long Tộc': ['#d6a688', '#c88d6b', '#b87654'],
  'Thú Nhân': ['#b68964', '#8b684c', '#d1a37a'],
  'Thiên Sứ': ['#f7e1d0', '#fde8d7', '#f0d4bf'],
  'Ác Ma': ['#948ca8', '#7c6f89', '#a67b87'],
  'Hư Không': ['#7d8aa8', '#687696', '#9aa6c4'],
  'Cơ Giới': ['#b8c4d4', '#94a3b8', '#cbd5e1'],
  'Linh Thể': ['#cce7f5', '#d8e4ff', '#d0f5e8'],
};

// Total across 15 classes = exactly 5,000 characters
const CLASS_QUOTAS: number[] = [
  340, // THIÊN KIẾM
  340, // HỎA LONG
  330, // BĂNG THẦN
  340, // LÔI ĐẾ
  330, // HẮC ÁM
  330, // THÁNH QUANG
  330, // CUỒNG THÚ
  330, // PHONG THẦN
  330, // ĐỊA THẠCH
  340, // HUYẾT MA
  330, // KHÔNG GIAN
  330, // LINH HỒN
  330, // CƠ GIỚI
  330, // ĐỘC VƯƠNG
  340, // HỖN MANG
]; // Sum = 5,000

const SECONDARY_ARCHETYPES: MovementArchetypeId[] = [
  'SonicFlash',
  'SkySeraph',
  'NinjaShinobi',
  'TitanColossus',
  'VoidWraith',
  'DragonSovereign',
  'AetherMage',
  'TempestRanger',
  'CyberGunner',
  'GodEmperor',
];

function buildCurated20MovementSkillIds(primaryArch: MovementArchetypeId, index: number): string[] {
  const secondaryArch = SECONDARY_ARCHETYPES[(index + 3) % SECONDARY_ARCHETYPES.length];
  const ids: string[] = [];
  for (let c = 0; c < MOVEMENT_CATEGORIES.length; c++) {
    const cat = MOVEMENT_CATEGORIES[c];
    // Blend 16 primary class movement skills + 4 cross-discipline movement skills for diversity across 5,000 heroes
    const chosenArch = c % 5 === (index % 5) && c > 2 ? secondaryArch : primaryArch;
    ids.push(`mov-${chosenArch}-${cat.id}`);
  }
  return ids;
}

function build5000Characters(): CharacterDefinition[] {
  const list: CharacterDefinition[] = [];
  const usedNames = new Set<string>();
  let globalIndex = 1;

  CLASS_DATABASE.forEach((clsDef, tIdx) => {
    const quota = CLASS_QUOTAS[tIdx];
    const races = RACES_BY_CLASS[clsDef.id];
    const primaryArch = getMovementArchetypeForCharacter(clsDef.id, tIdx);

    for (let i = 0; i < quota; i++) {
      const pName = clsDef.prefixes[i % clsDef.prefixes.length];
      const mName = clsDef.middles[Math.floor(i / clsDef.prefixes.length) % clsDef.middles.length];
      const rName = clsDef.roots[(i * 3 + Math.floor(i / 40) + tIdx) % clsDef.roots.length];

      let candidateName = `${pName} ${mName} ${rName}`;
      if (usedNames.has(candidateName) || i >= 80) {
        const rankNum = Math.floor(i / 35) + 1;
        candidateName = `${pName} ${mName} ${rName} · Đệ ${rankNum}-${(i % 35) + 1}`;
      }
      usedNames.add(candidateName);

      const pal = clsDef.palettes[(i + Math.floor(i / 17) + tIdx) % clsDef.palettes.length];
      const race = races[(i + tIdx) % races.length];
      const gender: CharacterGender = (i + tIdx) % 7 === 0 ? 'Phi Giới' : (i + tIdx) % 2 === 0 ? 'Nam' : 'Nữ';
      const outfitStyle = i % 3 === 0 ? clsDef.outfitStyle : ALL_OUTFIT_STYLES[(i + tIdx) % ALL_OUTFIT_STYLES.length];

      const variance = 0.9 + ((i * 13 + tIdx * 7) % 25) * 0.011;
      const angleMode = (i + tIdx * 2) % CAMERA_STYLE_LABELS.length;
      const yawSpread = [0.42, -0.42, 0.68, -0.68, 0.28, -0.28][angleMode];
      const pitchJitter = ((i % 5) - 2) * 0.025;
      const distJitter = ((i % 5) - 2) * 0.45;
      const orbitDir = i % 2 === 0 ? 1 : -1;
      const orbitSpeed = angleMode === 5 || angleMode === 1 ? orbitDir * 0.05 : 0;

      const hpScaleMult = 13_500_000;
      const voiceProfile: VoiceProfile =
        gender === 'Nữ' && clsDef.combatStyle !== 'juggernaut'
          ? 'female'
          : race === 'Ác Ma' || clsDef.combatStyle === 'assassin'
            ? 'assassin'
            : race === 'Long Tộc' || clsDef.combatStyle === 'juggernaut'
              ? 'titan'
              : clsDef.voiceProfile;

      const headShapes: CharacterBodyMorph['headShape'][] = ['angular', 'slender', 'broad', 'armored'];
      const bodyMorph: CharacterBodyMorph = {
        height: Number((0.93 + ((i * 5 + tIdx) % 19) * 0.015).toFixed(2)),
        shoulderWidth: Number((gender === 'Nữ' ? 0.9 : 1.0 + ((i * 3) % 15) * 0.015).toFixed(2)),
        chestDepth: Number((0.92 + ((i * 7) % 13) * 0.015).toFixed(2)),
        limbThickness: Number((0.9 + ((i * 11) % 17) * 0.014).toFixed(2)),
        headShape: headShapes[(i + tIdx) % headShapes.length],
        hasHorns: race === 'Long Tộc' || race === 'Ác Ma' || clsDef.id === 'HỖN MANG',
        hasBeastEars: race === 'Thú Nhân',
        hasTail: race === 'Long Tộc' || race === 'Thú Nhân' || race === 'Ác Ma',
      };

      const skinPool = SKIN_BY_RACE[race];
      const skinColor = skinPool[(i + tIdx) % skinPool.length];
      const movArch = getMovementArchetypeForCharacter(clsDef.id, globalIndex);

      const rankSpread: EvolutionTier[] = [1, 2, 3, 2, 4, 3, 5, 2, 6, 4, 3, 7, 2, 5, 3];
      const defaultEvolutionTier: EvolutionTier = rankSpread[(globalIndex - 1) % rankSpread.length];

      list.push({
        id: `hero-${String(globalIndex).padStart(4, '0')}`,
        index: globalIndex,
        name: candidateName,
        title: `${clsDef.id} · ${race} · ${clsDef.sect}`,
        charClass: clsDef.id,
        sect: clsDef.sect,
        race,
        gender,
        outfitStyle,
        combatStyle: clsDef.combatStyle,
        preferredRange: clsDef.preferredRange,
        maxHp: Math.round(clsDef.baseHp * variance * hpScaleMult),
        maxMp: Math.round(clsDef.baseMp * variance * 1.65),
        attackPower: Math.round(clsDef.baseAtk * 720_000 * (0.94 + (i % 9) * 0.032)),
        defense: Math.round(clsDef.baseDef * variance * 1.4),
        moveSpeed: Number((clsDef.baseSpeed + ((i % 5) - 2) * 0.24).toFixed(2)),
        critChance: Number(Math.min(0.5, clsDef.baseCrit + (i % 5) * 0.02).toFixed(2)),
        scale: Number((clsDef.baseScale + ((i % 4) - 1) * 0.02).toFixed(2)),
        helm: clsDef.signatureHelms[(i + Math.floor(i / 5)) % clsDef.signatureHelms.length],
        armor: clsDef.signatureArmors[(i + Math.floor(i / 7)) % clsDef.signatureArmors.length],
        weapon: clsDef.signatureWeapons[(i + Math.floor(i / 3)) % clsDef.signatureWeapons.length],
        boots: clsDef.signatureBoots[i % clsDef.signatureBoots.length],
        capeEnabled: clsDef.capeEnabled && i % 6 !== 5,
        backAccessory: clsDef.backStyles[(i + Math.floor(i / 4)) % clsDef.backStyles.length],
        primaryColor: pal[0],
        accentColor: pal[1],
        auraColor: pal[2],
        skinColor,
        signatureTag: `${clsDef.code}-${String(globalIndex).padStart(4, '0')}`,
        voiceProfile,
        regenRate: Math.round(2_400_000 + clsDef.baseDef * 68_000),
        bodyMorph,
        aiPersonality: CLASS_AI_PERSONALITY[clsDef.id],
        movementArchetypeId: movArch,
        movementSkillIds: buildCurated20MovementSkillIds(primaryArch, globalIndex),
        defaultEvolutionTier,
        camPreset: {
          yawOffset: yawSpread,
          pitch: Math.max(0.16, Math.min(0.88, clsDef.camBasePitch + pitchJitter)),
          dist: Math.max(6.8, Math.min(16.5, clsDef.camBaseDist + distJitter)),
          fov: clsDef.camBaseFov + ((i % 5) - 2) * 2,
          orbitSpeed,
          label: CAMERA_STYLE_LABELS[angleMode],
        },
      });
      globalIndex++;
    }
  });

  return list;
}

export const CHARACTER_DATABASE: CharacterDefinition[] = build5000Characters();

export const CHARACTER_BY_ID: Record<string, CharacterDefinition> = Object.fromEntries(
  CHARACTER_DATABASE.map((c) => [c.id, c]),
);

export function getEffectiveCharacterStats(
  char: CharacterDefinition,
  evolutionTier: EvolutionTier = char.defaultEvolutionTier,
) {
  const evo = getEvolutionTier(evolutionTier);
  const cls = CLASS_BY_ID[char.charClass];
  return {
    maxHp: Math.round(char.maxHp * evo.statMultiplier),
    maxMp: Math.round(char.maxMp * evo.statMultiplier),
    attackPower: Math.round(char.attackPower * evo.statMultiplier),
    defense: Math.round(char.defense * evo.statMultiplier),
    moveSpeed: Number((char.moveSpeed * evo.speedMultiplier).toFixed(2)),
    critChance: Number(Math.min(0.85, char.critChance + evo.critBonus).toFixed(2)),
    skillPowerMult: 1 + evo.skillPowerBonus,
    evolutionName: evo.nameVi,
    element: cls?.element || 'light',
  };
}
