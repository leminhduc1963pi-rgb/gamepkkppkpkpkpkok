import { ArmorStyle, BootStyle, HelmStyle } from '../types/game';
import { ExtendedWeaponStyle, OutfitStyleId, OUTFIT_STYLE_LABELS } from './ClassDatabase';

import { buildWeaponCatalog500, WEAPON_FAMILY_CATEGORIES } from './WeaponCatalog500';

export type WeaponFamilyCategory =
  | 'A. Kiếm & Vũ Khí Lưỡi Sắc'
  | 'B. Thương & Vũ Khí Đâm'
  | 'C. Rìu & Búa Chiến'
  | 'D. Cung & Vũ Khí Tầm Xa'
  | 'E. Trượng & Vũ Khí Phép Thuật'
  | 'F. Song Vũ Khí & Biến Hình'
  | 'G. Vũ Khí Dây Xích & Khống Chế'
  | 'H. Vũ Khí Triệu Hồi & Phi Hành'
  | 'I. Vũ Khí Linh Thú & Nguyên Sinh'
  | 'J. Vũ Khí Thần Thoại & Đặc Biệt';

export type WeaponGroupCode = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J';
export type WeaponGuardStyle = 'winged' | 'halo' | 'dragon' | 'prism' | 'crescent';
export type WeaponCoreStyle = 'crystal' | 'singularity' | 'flame' | 'star';

export interface WeaponDamageProfile {
  baseDamage: number;
  critBonus: number;
  armorPenetration: number;
  staggerPower: number;
}

export interface WeaponCatalogItem {
  id: string;
  weaponCode: string; // WEAPON_001 .. WEAPON_500
  weaponGroup: WeaponGroupCode;
  weaponSubTypeVi: string;
  nameVi: string;
  categoryVi: WeaponFamilyCategory;
  weaponStyle: ExtendedWeaponStyle;
  rarity: 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
  atkBonus: number;
  critBonus: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  scaleMultiplier: number;
  lengthMeters: number;
  weightKg: number;
  attackRange: number;
  attackSpeed: number;
  damageProfile: WeaponDamageProfile;
  combatStyleLabelVi: string;
  modelAsset: string;
  animationSet: string;
  movementSkill: string;
  specialSkill: string;
  vfxProfile: string;
  audioProfile: string;
  upgradeLevel: number;
  compatibleClasses: string[];
  performanceLod: 'high' | 'medium' | 'low';
  strengthsVi: string;
  weaknessesVi: string;
  movementSynergyVi: string;
  isFlyingWeapon: boolean;
  orbitBladeCount: number;
  silhouetteVariant: 0 | 1 | 2 | 3 | 4;
  guardStyle: WeaponGuardStyle;
  coreStyle: WeaponCoreStyle;
  orbitalHaloCount: 0 | 1 | 2 | 3;
  floatingRuneCount: 0 | 2 | 3 | 4 | 6;
  rangeBonus: number;
  descriptionVi: string;
}

export interface OutfitCatalogItem {
  id: string;
  styleId: OutfitStyleId;
  nameVi: string;
  armorStyle: ArmorStyle;
  helmStyle: HelmStyle;
  bootStyle: BootStyle;
  primaryColor: string;
  accentColor: string;
  hpBonus: number;
  defBonus: number;
  capeEnabled: boolean;
  descriptionVi: string;
}

export { WEAPON_FAMILY_CATEGORIES };

export const WEAPON_CATALOG: WeaponCatalogItem[] = buildWeaponCatalog500();

export const WEAPON_BY_ID: Map<string, WeaponCatalogItem> = (() => {
  const m = new Map<string, WeaponCatalogItem>();
  for (const w of WEAPON_CATALOG) {
    m.set(w.id, w);
    m.set(w.weaponCode, w);
  }
  return m;
})();

export function getWeaponById(id?: string): WeaponCatalogItem {
  if (id) {
    const found = WEAPON_BY_ID.get(id);
    if (found) return found;
  }
  return WEAPON_CATALOG[0];
}

export const OUTFIT_CATALOG: OutfitCatalogItem[] = [
  {
    id: 'outfit-than-gioi',
    styleId: 'than_gioi',
    nameVi: OUTFIT_STYLE_LABELS.than_gioi,
    armorStyle: 'paladin',
    helmStyle: 'valkyrie',
    bootStyle: 'plate',
    primaryColor: '#f8fafc',
    accentColor: '#facc15',
    hpBonus: 180,
    defBonus: 14,
    capeEnabled: true,
    descriptionVi: 'Giáp thiên giới mạ vàng tinh khiết với đôi cánh nhỏ trên vương miện.',
  },
  {
    id: 'outfit-ma-gioi',
    styleId: 'ma_gioi',
    nameVi: OUTFIT_STYLE_LABELS.ma_gioi,
    armorStyle: 'reaver',
    helmStyle: 'hood',
    bootStyle: 'strider',
    primaryColor: '#1e1b4b',
    accentColor: '#a855f7',
    hpBonus: 150,
    defBonus: 12,
    capeEnabled: true,
    descriptionVi: 'Chiến bào ma giới gai góc tẩm hắc khí cùng mũ trùm u minh.',
  },
  {
    id: 'outfit-long-toc',
    styleId: 'long_toc',
    nameVi: OUTFIT_STYLE_LABELS.long_toc,
    armorStyle: 'reaver',
    helmStyle: 'knight',
    bootStyle: 'plate',
    primaryColor: '#991b1b',
    accentColor: '#f59e0b',
    hpBonus: 210,
    defBonus: 16,
    capeEnabled: true,
    descriptionVi: 'Giáp vảy rồng đỏ rực kết hợp mũ trụ sừng rồng uy nghiêm.',
  },
  {
    id: 'outfit-co-dai',
    styleId: 'chien_binh_co_dai',
    nameVi: OUTFIT_STYLE_LABELS.chien_binh_co_dai,
    armorStyle: 'vanguard',
    helmStyle: 'knight',
    bootStyle: 'plate',
    primaryColor: '#57534e',
    accentColor: '#eab308',
    hpBonus: 220,
    defBonus: 18,
    capeEnabled: false,
    descriptionVi: 'Bộ giáp đồng thép cổ đại vững chắc như thành trì bất khả chiến bại.',
  },
  {
    id: 'outfit-tuong-lai',
    styleId: 'cong_nghe_tuong_lai',
    nameVi: OUTFIT_STYLE_LABELS.cong_nghe_tuong_lai,
    armorStyle: 'vanguard',
    helmStyle: 'knight',
    bootStyle: 'arcane',
    primaryColor: '#334155',
    accentColor: '#06b6d4',
    hpBonus: 170,
    defBonus: 15,
    capeEnabled: false,
    descriptionVi: 'Chiến giáp nano phản lực tích hợp lõi năng lượng lượng tử phát sáng.',
  },
  {
    id: 'outfit-sinh-hoc',
    styleId: 'giap_sinh_hoc',
    nameVi: OUTFIT_STYLE_LABELS.giap_sinh_hoc,
    armorStyle: 'reaver',
    helmStyle: 'hair',
    bootStyle: 'strider',
    primaryColor: '#14532d',
    accentColor: '#a3e635',
    hpBonus: 165,
    defBonus: 13,
    capeEnabled: true,
    descriptionVi: 'Lớp vỏ sinh học cộng sinh tự tái tạo và tỏa phát quang sinh học.',
  },
  {
    id: 'outfit-huyen-thoai',
    styleId: 'huyen_thoai',
    nameVi: OUTFIT_STYLE_LABELS.huyen_thoai,
    armorStyle: 'battlemage',
    helmStyle: 'circlet',
    bootStyle: 'arcane',
    primaryColor: '#0284c7',
    accentColor: '#38bdf8',
    hpBonus: 190,
    defBonus: 14,
    capeEnabled: true,
    descriptionVi: 'Chiến bào huyền thoại thanh thoát với vòng ngọc hoàng gia.',
  },
  {
    id: 'outfit-di-gioi',
    styleId: 'di_gioi',
    nameVi: OUTFIT_STYLE_LABELS.di_gioi,
    armorStyle: 'battlemage',
    helmStyle: 'valkyrie',
    bootStyle: 'arcane',
    primaryColor: '#4c1d95',
    accentColor: '#e879f9',
    hpBonus: 200,
    defBonus: 15,
    capeEnabled: true,
    descriptionVi: 'Trang phục từ chiều không gian khác với cổ ngữ tím hồng rực rỡ.',
  },
];
