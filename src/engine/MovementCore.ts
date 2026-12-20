import { CharacterClass } from './CharacterDatabase';
import { HeroAnimState } from './characterRig';
import { ENGINE_TUNING_100 } from './UpgradeCatalog100';

export type MovementCategoryId =
  | 'super_speed'
  | 'free_flight'
  | 'super_jump'
  | 'parkour_master'
  | 'teleport_dash'
  | 'hyper_slide'
  | 'aerial_spin'
  | 'grappling_hook'
  | 'lightning_dash'
  | 'wall_run'
  | 'meteor_drop'
  | 'hover_control'
  | 'multi_jump'
  | 'water_run'
  | 'spiral_flight'
  | 'hunter_pursuit'
  | 'aerial_chase'
  | 'shadow_movement'
  | 'world_travel'
  | 'god_movement';

export type MovementArchetypeId =
  | 'SonicFlash'
  | 'SkySeraph'
  | 'NinjaShinobi'
  | 'TitanColossus'
  | 'VoidWraith'
  | 'DragonSovereign'
  | 'AetherMage'
  | 'TempestRanger'
  | 'CyberGunner'
  | 'GodEmperor';

export type MovementBehaviorKind =
  | 'speed_burst'
  | 'flight_toggle'
  | 'super_jump'
  | 'parkour_vault'
  | 'teleport'
  | 'slide'
  | 'aerial_spin'
  | 'grapple'
  | 'lightning_dash'
  | 'wall_run'
  | 'meteor_drop'
  | 'hover'
  | 'multi_jump'
  | 'water_run'
  | 'spiral_flight'
  | 'pursuit_lock'
  | 'aerial_chase'
  | 'shadow_step'
  | 'world_travel'
  | 'god_mode';

export type MovementAudioKind =
  | 'sonic'
  | 'takeoff'
  | 'flight'
  | 'land'
  | 'slide'
  | 'grapple'
  | 'teleport'
  | 'water'
  | 'spin'
  | 'pursuit'
  | 'meteor'
  | 'god';

export type MovementTrailStyle =
  | 'sonic_ribbon'
  | 'feather_plume'
  | 'shadow_mist'
  | 'seismic_dust'
  | 'void_rift'
  | 'dragon_flame'
  | 'arcane_rune'
  | 'wind_gale'
  | 'plasma_jet'
  | 'celestial_gold';

export interface MovementCategoryMeta {
  index: number;
  id: MovementCategoryId;
  nameVi: string;
  nameEn: string;
  shortTag: string;
  defaultHotkeyHint: string;
  comboExamples: string[];
}

export interface MovementPhysicsProfile {
  archetypeId: MovementArchetypeId;
  nameVi: string;
  titleVi: string;
  mappedClasses: CharacterClass[];
  accentColorHex: number;
  trailStyle: MovementTrailStyle;
  baseWalkSpeed: number;
  sprintSpeed: number;
  superSpeed: number;
  groundAccel: number;
  groundDecel: number;
  groundFriction: number;
  airAccel: number;
  airDrag: number;
  gravityScale: number;
  jumpVelocity: number;
  maxJumps: number;
  flightSpeed: number;
  flightClimbSpeed: number;
  hoverDrag: number;
  wallRunSpeed: number;
  slideSpeed: number;
  waterSpeed: number;
  waterRunAlways: boolean;
  turnResponsiveness: number;
  leanMultiplier: number;
}

export interface MovementSkillDefinition {
  id: string;
  archetypeId: MovementArchetypeId;
  categoryId: MovementCategoryId;
  categoryIndex: number;
  name: string;
  description: string;
  behavior: MovementBehaviorKind;
  animState: HeroAnimState;
  audioKind: MovementAudioKind;
  trailStyle: MovementTrailStyle;
  vfxColorHex: number;
  speedMultiplier: number;
  impulseForward: number;
  impulseUp: number;
  duration: number;
  range: number;
  gravityOverride: number | null;
  aoeImpactRadius: number;
  aoeDamageMult: number;
  cloneCount: number;
  spiralRadius: number;
  spiralRpm: number;
  afterimageInterval: number;
  cooldown: number;
  staminaCost: number;
  comboNext: MovementCategoryId[];
  comboLabel: string;
}

export type MovementActionKey =
  | 'sprint'
  | 'jump'
  | 'flight'
  | 'dash'
  | 'slide'
  | 'grapple'
  | 'pursuit'
  | 'teleport'
  | 'meteor'
  | 'godMove';

export type MovementKeybinds = Record<MovementActionKey, string>;

export const DEFAULT_MOVEMENT_KEYBINDS: MovementKeybinds = {
  sprint: 'Equal', // ShiftLeft handles dodge/sprint hold; Equal triggers Siêu Bứt Tốc without conflicting with Nhào Lộn [V]
  jump: 'Space',
  flight: 'KeyX',
  dash: 'ShiftLeft',
  slide: 'KeyZ',
  grapple: 'KeyU',
  pursuit: 'KeyY',
  teleport: 'KeyP',
  meteor: 'KeyO',
  godMove: 'KeyL',
};

export const MOVEMENT_ACTION_LABELS: Record<MovementActionKey, string> = {
  sprint: 'Siêu Tốc / Chạy Nhanh',
  jump: 'Nhảy / Đa Tầng',
  flight: 'Bật / Tắt Bay Tự Do',
  dash: 'Lướt Tức Thời / Né',
  slide: 'Trượt Siêu Tốc',
  grapple: 'Móc Kéo Địa Hình',
  pursuit: 'Khóa Truy Đuổi Mục Tiêu',
  teleport: 'Lướt Cánh Siêu Thanh',
  meteor: 'Rơi Thiên Thạch',
  godMove: 'Mở Bảng Thần Hành 200+',
};

export const MOVEMENT_CATEGORIES: MovementCategoryMeta[] = [
  { index: 0, id: 'super_speed', nameVi: 'Siêu Tốc Độ', nameEn: 'Super Speed', shortTag: 'TỐC', defaultHotkeyHint: 'Shift/=', comboExamples: ['Sprint + Jump', 'Slide + Super Speed'] },
  { index: 1, id: 'free_flight', nameVi: 'Bay Tự Do', nameEn: 'Free Flight', shortTag: 'PHI', defaultHotkeyHint: 'X', comboExamples: ['Jump + Flight', 'Flight + Spiral'] },
  { index: 2, id: 'super_jump', nameVi: 'Siêu Nhảy', nameEn: 'Super Jump', shortTag: 'DƯỢC', defaultHotkeyHint: 'Space', comboExamples: ['Sprint + Jump', 'Jump + Flight'] },
  { index: 3, id: 'parkour_master', nameVi: 'Bậc Thầy Parkour', nameEn: 'Parkour Master', shortTag: 'VƯỢT', defaultHotkeyHint: 'Space/Wall', comboExamples: ['Wall Run + Jump', 'Parkour + Slide'] },
  { index: 4, id: 'teleport_dash', nameVi: 'Lướt Cánh Siêu Thanh', nameEn: 'Sonic Wing Dash', shortTag: 'LƯỚT', defaultHotkeyHint: 'P', comboExamples: ['Wing Dash + Aerial Attack', 'Flight + Dash'] },
  { index: 5, id: 'hyper_slide', nameVi: 'Trượt Siêu Tốc', nameEn: 'Hyper Slide', shortTag: 'TRƯỢT', defaultHotkeyHint: 'Z', comboExamples: ['Slide + Super Speed', 'Landing + Sprint'] },
  { index: 6, id: 'aerial_spin', nameVi: 'Xoay Trên Không', nameEn: 'Aerial Spin', shortTag: 'XOÁY', defaultHotkeyHint: 'Skill', comboExamples: ['Jump + Aerial Spin', 'Flight + Spin'] },
  { index: 7, id: 'grappling_hook', nameVi: 'Móc Kéo Tốc Độ', nameEn: 'Grappling Hook', shortTag: 'MÓC', defaultHotkeyHint: 'U', comboExamples: ['Grapple + Super Jump', 'Grapple + Flight'] },
  { index: 8, id: 'lightning_dash', nameVi: 'Lướt Sét Siêu Tốc', nameEn: 'Lightning Dash', shortTag: 'LÔI', defaultHotkeyHint: 'Shift', comboExamples: ['Flight + Dash', 'Sprint + Dash'] },
  { index: 9, id: 'wall_run', nameVi: 'Chạy Trên Tường', nameEn: 'Wall Run', shortTag: 'BÍCH', defaultHotkeyHint: 'Wall', comboExamples: ['Wall Run + Jump', 'Wall Run + Flight'] },
  { index: 10, id: 'meteor_drop', nameVi: 'Rơi Thiên Thạch', nameEn: 'Meteor Drop', shortTag: 'VẪN', defaultHotkeyHint: 'O', comboExamples: ['Flight + Meteor Drop', 'Landing + Sprint'] },
  { index: 11, id: 'hover_control', nameVi: 'Lơ Lửng Trên Không', nameEn: 'Hover Control', shortTag: 'HUYỀN', defaultHotkeyHint: 'X+Ctrl', comboExamples: ['Hover + Ranged', 'Hover + Dash'] },
  { index: 12, id: 'multi_jump', nameVi: 'Nhảy 2–3 Lần', nameEn: 'Double/Triple Jump', shortTag: 'LIÊN', defaultHotkeyHint: '2x/3x Space', comboExamples: ['Jump + Double Jump', 'Triple Jump + Flight'] },
  { index: 13, id: 'water_run', nameVi: 'Chạy Trên Mặt Nước', nameEn: 'Water Run', shortTag: 'THỦY', defaultHotkeyHint: 'Auto/River', comboExamples: ['Water Run + Jump', 'Water Run + Dash'] },
  { index: 14, id: 'spiral_flight', nameVi: 'Bay Xoắn Ốc', nameEn: 'Spiral Flight', shortTag: 'LOA', defaultHotkeyHint: 'Skill', comboExamples: ['Flight + Spiral', 'Spiral + Meteor'] },
  { index: 15, id: 'hunter_pursuit', nameVi: 'Truy Đuổi Kẻ Địch', nameEn: 'Hunter Pursuit', shortTag: 'TRUY', defaultHotkeyHint: 'Y', comboExamples: ['Pursuit + Flight', 'Pursuit + Wing Dash'] },
  { index: 16, id: 'aerial_chase', nameVi: 'Đuổi Theo Trên Không', nameEn: 'Aerial Chase', shortTag: 'KHÔNG', defaultHotkeyHint: 'Y (Air)', comboExamples: ['Aerial Chase + Spin', 'Pursuit + Flight'] },
  { index: 17, id: 'shadow_movement', nameVi: 'Di Chuyển Bóng Ảnh', nameEn: 'Shadow Sprint', shortTag: 'ẢNH', defaultHotkeyHint: 'Skill', comboExamples: ['Shadow Sprint + Pursuit', 'Shadow + Slide'] },
  { index: 18, id: 'world_travel', nameVi: 'Phi Hành Lục Địa', nameEn: 'Continental Flight', shortTag: 'PHI', defaultHotkeyHint: 'Skill', comboExamples: ['Continental Flight + Landing', 'Travel + Flight'] },
  { index: 19, id: 'god_movement', nameVi: 'Di Chuyển Thần Thánh', nameEn: 'God Movement', shortTag: 'THẦN', defaultHotkeyHint: 'Skill', comboExamples: ['God Mode + Omni Chain'] },
];

export const MOVEMENT_ARCHETYPES: MovementPhysicsProfile[] = [
  {
    archetypeId: 'SonicFlash',
    nameVi: 'Lôi Tốc Tướng Quân',
    titleVi: 'Thần Tốc Mặt Đất & Đột Kích Sấm Sét',
    mappedClasses: ['LÔI ĐẾ', 'HẮC ÁM'],
    accentColorHex: 0x38bdf8,
    trailStyle: 'sonic_ribbon',
    baseWalkSpeed: 8.5,
    sprintSpeed: 18.0,
    superSpeed: 34.0,
    groundAccel: 95.0,
    groundDecel: 48.0,
    groundFriction: 11.0,
    airAccel: 34.0,
    airDrag: 0.45,
    gravityScale: 1.0,
    jumpVelocity: 12.2,
    maxJumps: 3,
    flightSpeed: 26.0,
    flightClimbSpeed: 15.0,
    hoverDrag: 5.5,
    wallRunSpeed: 22.0,
    slideSpeed: 28.0,
    waterSpeed: 27.0,
    waterRunAlways: true,
    turnResponsiveness: 20.0,
    leanMultiplier: 1.35,
  },
  {
    archetypeId: 'SkySeraph',
    nameVi: 'Thiên Dực Thần Sứ',
    titleVi: 'Chúa Tể Bầu Trời & Khí Động Học',
    mappedClasses: ['THIÊN KIẾM'],
    accentColorHex: 0xfef08a,
    trailStyle: 'feather_plume',
    baseWalkSpeed: 7.4,
    sprintSpeed: 14.5,
    superSpeed: 24.5,
    groundAccel: 62.0,
    groundDecel: 38.0,
    groundFriction: 9.0,
    airAccel: 52.0,
    airDrag: 0.2,
    gravityScale: 0.72,
    jumpVelocity: 13.4,
    maxJumps: 3,
    flightSpeed: 36.0,
    flightClimbSpeed: 22.0,
    hoverDrag: 9.0,
    wallRunSpeed: 18.0,
    slideSpeed: 21.0,
    waterSpeed: 20.0,
    waterRunAlways: false,
    turnResponsiveness: 16.0,
    leanMultiplier: 1.25,
  },
  {
    archetypeId: 'NinjaShinobi',
    nameVi: 'Ảnh Nhẫn Vô Hình',
    titleVi: 'Bậc Thầy Parkour, Chạy Tường & Phân Thân',
    mappedClasses: ['ĐỘC VƯƠNG', 'HẮC ÁM'],
    accentColorHex: 0xa855f7,
    trailStyle: 'shadow_mist',
    baseWalkSpeed: 8.2,
    sprintSpeed: 16.8,
    superSpeed: 29.0,
    groundAccel: 86.0,
    groundDecel: 54.0,
    groundFriction: 12.0,
    airAccel: 42.0,
    airDrag: 0.35,
    gravityScale: 0.92,
    jumpVelocity: 13.0,
    maxJumps: 3,
    flightSpeed: 24.0,
    flightClimbSpeed: 14.0,
    hoverDrag: 5.0,
    wallRunSpeed: 25.0,
    slideSpeed: 26.5,
    waterSpeed: 24.0,
    waterRunAlways: true,
    turnResponsiveness: 22.0,
    leanMultiplier: 1.4,
  },
  {
    archetypeId: 'TitanColossus',
    nameVi: 'Cự Thần Chấn Địa',
    titleVi: 'Quán Tính Hạng Nặng & Va Chạm Thiên Thạch',
    mappedClasses: ['ĐỊA THẠCH', 'CUỒNG THÚ'],
    accentColorHex: 0xf97316,
    trailStyle: 'seismic_dust',
    baseWalkSpeed: 6.8,
    sprintSpeed: 13.8,
    superSpeed: 23.0,
    groundAccel: 44.0,
    groundDecel: 24.0,
    groundFriction: 7.2,
    airAccel: 22.0,
    airDrag: 0.55,
    gravityScale: 1.22,
    jumpVelocity: 14.5,
    maxJumps: 2,
    flightSpeed: 21.0,
    flightClimbSpeed: 12.5,
    hoverDrag: 4.5,
    wallRunSpeed: 15.5,
    slideSpeed: 23.5,
    waterSpeed: 16.5,
    waterRunAlways: false,
    turnResponsiveness: 11.0,
    leanMultiplier: 0.9,
  },
  {
    archetypeId: 'VoidWraith',
    nameVi: 'Hư Không Quỷ Ảnh',
    titleVi: 'Dịch Chuyển Không Gian & Biến Ảnh Trọng Lực',
    mappedClasses: ['HUYẾT MA', 'KHÔNG GIAN'],
    accentColorHex: 0xc084fc,
    trailStyle: 'void_rift',
    baseWalkSpeed: 7.8,
    sprintSpeed: 15.8,
    superSpeed: 28.0,
    groundAccel: 76.0,
    groundDecel: 46.0,
    groundFriction: 10.0,
    airAccel: 44.0,
    airDrag: 0.25,
    gravityScale: 0.82,
    jumpVelocity: 12.6,
    maxJumps: 3,
    flightSpeed: 28.5,
    flightClimbSpeed: 17.0,
    hoverDrag: 7.5,
    wallRunSpeed: 20.5,
    slideSpeed: 24.0,
    waterSpeed: 22.0,
    waterRunAlways: true,
    turnResponsiveness: 19.0,
    leanMultiplier: 1.2,
  },
  {
    archetypeId: 'DragonSovereign',
    nameVi: 'Long Thần Ngự Không',
    titleVi: 'Bay Xoắn Ốc Hỏa Long & Xung Kích Bầu Trời',
    mappedClasses: ['HỎA LONG', 'HỖN MANG'],
    accentColorHex: 0xef4444,
    trailStyle: 'dragon_flame',
    baseWalkSpeed: 7.5,
    sprintSpeed: 15.2,
    superSpeed: 27.5,
    groundAccel: 66.0,
    groundDecel: 34.0,
    groundFriction: 8.8,
    airAccel: 46.0,
    airDrag: 0.24,
    gravityScale: 0.88,
    jumpVelocity: 13.8,
    maxJumps: 3,
    flightSpeed: 33.0,
    flightClimbSpeed: 20.0,
    hoverDrag: 7.2,
    wallRunSpeed: 19.5,
    slideSpeed: 24.5,
    waterSpeed: 23.0,
    waterRunAlways: false,
    turnResponsiveness: 15.0,
    leanMultiplier: 1.3,
  },
  {
    archetypeId: 'AetherMage',
    nameVi: 'Huyền Quang Pháp Sư',
    titleVi: 'Khống Chế Trọng Lực, Lơ Lửng & Dịch Chuyển Trận Đồ',
    mappedClasses: ['BĂNG THẦN', 'LINH HỒN'],
    accentColorHex: 0x22d3ee,
    trailStyle: 'arcane_rune',
    baseWalkSpeed: 7.2,
    sprintSpeed: 14.0,
    superSpeed: 24.0,
    groundAccel: 58.0,
    groundDecel: 40.0,
    groundFriction: 9.2,
    airAccel: 45.0,
    airDrag: 0.18,
    gravityScale: 0.68,
    jumpVelocity: 12.0,
    maxJumps: 3,
    flightSpeed: 29.0,
    flightClimbSpeed: 18.0,
    hoverDrag: 10.5,
    wallRunSpeed: 17.5,
    slideSpeed: 20.5,
    waterSpeed: 21.5,
    waterRunAlways: true,
    turnResponsiveness: 16.5,
    leanMultiplier: 1.05,
  },
  {
    archetypeId: 'TempestRanger',
    nameVi: 'Phong Hành Thần Tiễn',
    titleVi: 'Ngự Phong Truy Kích & Xoay Đảo Trên Không',
    mappedClasses: ['PHONG THẦN'],
    accentColorHex: 0x34d399,
    trailStyle: 'wind_gale',
    baseWalkSpeed: 8.0,
    sprintSpeed: 16.5,
    superSpeed: 28.5,
    groundAccel: 80.0,
    groundDecel: 48.0,
    groundFriction: 10.5,
    airAccel: 44.0,
    airDrag: 0.28,
    gravityScale: 0.85,
    jumpVelocity: 13.2,
    maxJumps: 3,
    flightSpeed: 27.5,
    flightClimbSpeed: 16.0,
    hoverDrag: 6.8,
    wallRunSpeed: 22.5,
    slideSpeed: 25.0,
    waterSpeed: 23.0,
    waterRunAlways: false,
    turnResponsiveness: 19.5,
    leanMultiplier: 1.25,
  },
  {
    archetypeId: 'CyberGunner',
    nameVi: 'Cơ Giáp Phản Lực',
    titleVi: 'Đẩy Phản Lực Jetpack, Trượt Điện & Móc Cáp Plasma',
    mappedClasses: ['CƠ GIỚI'],
    accentColorHex: 0x60a5fa,
    trailStyle: 'plasma_jet',
    baseWalkSpeed: 7.6,
    sprintSpeed: 15.6,
    superSpeed: 27.0,
    groundAccel: 72.0,
    groundDecel: 44.0,
    groundFriction: 9.8,
    airAccel: 40.0,
    airDrag: 0.32,
    gravityScale: 0.9,
    jumpVelocity: 12.8,
    maxJumps: 3,
    flightSpeed: 30.0,
    flightClimbSpeed: 19.5,
    hoverDrag: 8.2,
    wallRunSpeed: 20.0,
    slideSpeed: 27.5,
    waterSpeed: 22.0,
    waterRunAlways: false,
    turnResponsiveness: 17.5,
    leanMultiplier: 1.2,
  },
  {
    archetypeId: 'GodEmperor',
    nameVi: 'Vĩnh Hằng Thần Đế',
    titleVi: 'Toàn Năng Thần Hành — Lục Địa, Đại Dương & Tinh Không',
    mappedClasses: ['THÁNH QUANG', 'HỖN MANG'],
    accentColorHex: 0xfacc15,
    trailStyle: 'celestial_gold',
    baseWalkSpeed: 8.4,
    sprintSpeed: 17.4,
    superSpeed: 32.0,
    groundAccel: 88.0,
    groundDecel: 50.0,
    groundFriction: 11.2,
    airAccel: 50.0,
    airDrag: 0.2,
    gravityScale: 0.78,
    jumpVelocity: 13.8,
    maxJumps: 3,
    flightSpeed: 34.5,
    flightClimbSpeed: 21.0,
    hoverDrag: 9.5,
    wallRunSpeed: 23.5,
    slideSpeed: 27.0,
    waterSpeed: 28.0,
    waterRunAlways: true,
    turnResponsiveness: 20.5,
    leanMultiplier: 1.32,
  },
];

for (let i = 0; i < MOVEMENT_ARCHETYPES.length; i++) {
  const a = MOVEMENT_ARCHETYPES[i];
  a.baseWalkSpeed = Number((a.baseWalkSpeed * ENGINE_TUNING_100.speedScaleGround).toFixed(2));
  a.sprintSpeed = Number((a.sprintSpeed * ENGINE_TUNING_100.speedScaleSprint).toFixed(2));
  a.superSpeed = Number((a.superSpeed * ENGINE_TUNING_100.speedScaleSuper).toFixed(2));
  a.flightSpeed = Number((a.flightSpeed * ENGINE_TUNING_100.speedScaleFlight).toFixed(2));
  a.flightClimbSpeed = Number((a.flightClimbSpeed * ENGINE_TUNING_100.flightClimbBoost).toFixed(2));
  a.jumpVelocity = Number((a.jumpVelocity * 1.18).toFixed(2));
  a.groundAccel = Number((a.groundAccel * 1.24).toFixed(2));
  a.airAccel = Number((a.airAccel * 1.3).toFixed(2));
  a.wallRunSpeed = Number((a.wallRunSpeed * 1.28).toFixed(2));
  a.slideSpeed = Number((a.slideSpeed * 1.28).toFixed(2));
  a.waterSpeed = Number((a.waterSpeed * 1.28).toFixed(2));
}

export const ARCHETYPE_BY_ID: Record<MovementArchetypeId, MovementPhysicsProfile> = Object.fromEntries(
  MOVEMENT_ARCHETYPES.map((a) => [a.archetypeId, a]),
) as Record<MovementArchetypeId, MovementPhysicsProfile>;

const CLASS_TO_ARCHETYPE: Record<CharacterClass, MovementArchetypeId> = {
  'THIÊN KIẾM': 'SkySeraph',
  'HỎA LONG': 'DragonSovereign',
  'BĂNG THẦN': 'AetherMage',
  'LÔI ĐẾ': 'SonicFlash',
  'HẮC ÁM': 'NinjaShinobi',
  'THÁNH QUANG': 'GodEmperor',
  'CUỒNG THÚ': 'TitanColossus',
  'PHONG THẦN': 'TempestRanger',
  'ĐỊA THẠCH': 'TitanColossus',
  'HUYẾT MA': 'VoidWraith',
  'KHÔNG GIAN': 'VoidWraith',
  'LINH HỒN': 'AetherMage',
  'CƠ GIỚI': 'CyberGunner',
  'ĐỘC VƯƠNG': 'NinjaShinobi',
  'HỖN MANG': 'GodEmperor',
};

export function getMovementArchetypeForCharacter(charClass: CharacterClass, index = 0): MovementArchetypeId {
  const base = CLASS_TO_ARCHETYPE[charClass];
  if (charClass === 'HẮC ÁM' && index % 2 === 1) return 'VoidWraith';
  if (charClass === 'THIÊN KIẾM' && index % 3 === 2) return 'NinjaShinobi';
  if (charClass === 'HỖN MANG' && index % 2 === 1) return 'DragonSovereign';
  return base || MOVEMENT_ARCHETYPES[index % MOVEMENT_ARCHETYPES.length].archetypeId;
}

export class MovementRegistry {
  private static customSkills: MovementSkillDefinition[] = [];

  public static registerCustomSkill(skill: MovementSkillDefinition) {
    const idx = this.customSkills.findIndex((s) => s.id === skill.id);
    if (idx >= 0) this.customSkills[idx] = skill;
    else this.customSkills.push(skill);
  }

  public static getCustomSkills(): readonly MovementSkillDefinition[] {
    return this.customSkills;
  }
}

export interface GamepadMovementSample {
  connected: boolean;
  moveX: number;
  moveY: number;
  sprint: boolean;
  jumpPressed: boolean;
  dashPressed: boolean;
  flightPressed: boolean;
  pursuitPressed: boolean;
  grapplePressed: boolean;
}

const DEADZONE = 0.18;
let prevPadButtons = 0;

export function readGamepadMovementInput(): GamepadMovementSample {
  const empty: GamepadMovementSample = {
    connected: false,
    moveX: 0,
    moveY: 0,
    sprint: false,
    jumpPressed: false,
    dashPressed: false,
    flightPressed: false,
    pursuitPressed: false,
    grapplePressed: false,
  };
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return empty;
  const pads = navigator.getGamepads();
  const pad = pads?.[0];
  if (!pad) {
    prevPadButtons = 0;
    return empty;
  }

  const rawX = pad.axes[0] || 0;
  const rawY = pad.axes[1] || 0;
  const moveX = Math.abs(rawX) > DEADZONE ? rawX : 0;
  const moveY = Math.abs(rawY) > DEADZONE ? rawY : 0;

  let mask = 0;
  for (let b = 0; b < Math.min(16, pad.buttons.length); b++) {
    if (pad.buttons[b]?.pressed) mask |= 1 << b;
  }
  const justPressed = (btnIdx: number) => Boolean((mask & (1 << btnIdx)) !== 0 && (prevPadButtons & (1 << btnIdx)) === 0);

  const sample: GamepadMovementSample = {
    connected: true,
    moveX,
    moveY,
    sprint: Boolean(pad.buttons[6]?.pressed || pad.buttons[10]?.pressed), // LT or L3
    jumpPressed: justPressed(0), // A / Cross
    dashPressed: justPressed(1), // B / Circle
    flightPressed: justPressed(3), // Y / Triangle
    pursuitPressed: justPressed(5), // RB / R1
    grapplePressed: justPressed(4), // LB / L1
  };
  prevPadButtons = mask;
  return sample;
}
