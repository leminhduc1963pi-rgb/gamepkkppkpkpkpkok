import { CLASS_DATABASE, ExtendedWeaponStyle } from './ClassDatabase';
import type {
  WeaponCatalogItem,
  WeaponCoreStyle,
  WeaponFamilyCategory,
  WeaponGroupCode,
  WeaponGuardStyle,
} from './EquipmentDatabase';

export const WEAPON_FAMILY_CATEGORIES: WeaponFamilyCategory[] = [
  'A. Kiếm & Vũ Khí Lưỡi Sắc',
  'B. Thương & Vũ Khí Đâm',
  'C. Rìu & Búa Chiến',
  'D. Cung & Vũ Khí Tầm Xa',
  'E. Trượng & Vũ Khí Phép Thuật',
  'F. Song Vũ Khí & Biến Hình',
  'G. Vũ Khí Dây Xích & Khống Chế',
  'H. Vũ Khí Triệu Hồi & Phi Hành',
  'I. Vũ Khí Linh Thú & Nguyên Sinh',
  'J. Vũ Khí Thần Thoại & Đặc Biệt',
];

interface GroupBlueprint {
  group: WeaponGroupCode;
  category: WeaponFamilyCategory;
  countTarget: number;
  styles: ExtendedWeaponStyle[];
  subTypes: string[];
  nouns: string[];
  baseLength: number;
  baseScale: number;
  baseWeight: number;
  baseRange: number;
  baseSpeed: number;
  armorPen: number;
  stagger: number;
  combatStyleVi: string;
  animationSet: string;
  movementSkills: string[];
  specialSkills: string[];
  vfxProfiles: string[];
  audioProfiles: string[];
  strengthsVi: string;
  weaknessesVi: string;
  movementSynergyVi: string;
  isFlyingWeapon: boolean;
  descTheme: string;
}

const GROUP_BLUEPRINTS: GroupBlueprint[] = [
  {
    group: 'A',
    category: 'A. Kiếm & Vũ Khí Lưỡi Sắc',
    countTarget: 55,
    styles: ['runeblade', 'katana', 'greatsword'],
    subTypes: ['Kiếm Một Tay', 'Kiếm Hai Tay', 'Đại Kiếm', 'Kiếm Cong', 'Kiếm Ánh Sáng', 'Kiếm Tách Lưỡi'],
    nouns: ['Thiên Kiếm', 'Đại Kiếm', 'Thái Đao', 'Kiếm Quang', 'Trảm Long Đao', 'Huyền Kiếm', 'Cổ Ngữ Kiếm', 'Phá Thiên Kiếm'],
    baseLength: 3.5,
    baseScale: 1.98,
    baseWeight: 14,
    baseRange: 4.2,
    baseSpeed: 1.24,
    armorPen: 0.24,
    stagger: 1.15,
    combatStyleVi: 'Liên Trảm Tốc Độ & Kiếm Khí Xoay Vòng',
    animationSet: 'sword_aerial_combo_set',
    movementSkills: ['Tật Phong Trảm', 'Không Trung Liên Trảm', 'Đạp Gió Rút Kiếm'],
    specialSkills: ['Kiếm Khí Nguyệt Trảm', 'Vạn Kiếm Quy Tâm', 'Hỏa Băng Giao Trảm'],
    vfxProfiles: ['crescent_sword_wave', 'aurora_blade_arc', 'spiral_petal_slash'],
    audioProfiles: ['steel_blade_sing', 'resonant_katana_ring', 'heavy_claymore_cleave'],
    strengthsVi: 'Ra đòn mượt, giữ trọn tốc độ chạy khi chém liên hoàn',
    weaknessesVi: 'Tầm với trung bình so với trường thương hoặc cung tầm xa',
    movementSynergyVi: '+18% tốc độ nối đòn khi nhảy, trượt và bay xoắn ốc',
    isFlyingWeapon: false,
    descTheme: 'lưỡi kiếm rèn cổ ngữ sắc bén có thể phóng kiếm khí tầm xa và xoay vòng theo thân pháp',
  },
  {
    group: 'B',
    category: 'B. Thương & Vũ Khí Đâm',
    countTarget: 50,
    styles: ['halberd'],
    subTypes: ['Trường Thương', 'Song Thương', 'Đại Thương', 'Thương Phóng Xa', 'Thương Xoay Vòng', 'Thương Biến Hình'],
    nouns: ['Long Thương', 'Thiên Kích', 'Phá Trận Thương', 'Trường Thương', 'Bá Vương Thương', 'Lôi Đình Thương', 'Truy Phong Kích'],
    baseLength: 4.5,
    baseScale: 2.08,
    baseWeight: 19,
    baseRange: 5.4,
    baseSpeed: 1.12,
    armorPen: 0.38,
    stagger: 1.35,
    combatStyleVi: 'Đâm Xuyên Phá Giáp & Lao Thẳng Truy Sát',
    animationSet: 'spear_thrust_spin_set',
    movementSkills: ['Long Thương Xung Kích', 'Phi Thương Bám Đuổi', 'Xoay Thương Phá Vây'],
    specialSkills: ['Bách Điểu Triều Phụng', 'Lôi Thương Đoạn Không', 'Phóng Thương Hồi Thủ'],
    vfxProfiles: ['piercing_spiral_lance', 'thunder_spear_trail', 'flame_drill_thrust'],
    audioProfiles: ['spear_wind_pierce', 'heavy_halberd_impact', 'lightning_lance_crack'],
    strengthsVi: 'Xuyên giáp cực mạnh, tầm đâm dài áp đảo kỵ binh và Boss',
    weaknessesVi: 'Góc quét ngang hẹp hơn rìu hoặc đại kiếm khi bị bao vây sát thân',
    movementSynergyVi: 'Tăng +28% tầm lao tới và lực hất Boss khi vừa chạy nước rút vừa đâm',
    isFlyingWeapon: false,
    descTheme: 'mũi thương xoắn ốc xuyên thấu mọi lớp giáp và có thể phóng đi truy đuổi mục tiêu',
  },
  {
    group: 'C',
    category: 'C. Rìu & Búa Chiến',
    countTarget: 50,
    styles: ['greatsword', 'halberd'],
    subTypes: ['Đại Phủ', 'Song Rìu', 'Búa Chiến Khổng Lồ', 'Búa Sấm Sét', 'Búa Nham Thạch', 'Rìu Xoay Địa Chấn'],
    nouns: ['Cuồng Phủ', 'Lôi Búa', 'Bàn Cổ Phủ', 'Nham Thạch Chùy', 'Chiến Rìu', 'Chấn Thiên Búa', 'Huyết Phủ'],
    baseLength: 3.9,
    baseScale: 2.22,
    baseWeight: 32,
    baseRange: 4.6,
    baseSpeed: 0.88,
    armorPen: 0.44,
    stagger: 1.85,
    combatStyleVi: 'Bổ Nứt Địa Hình & Đánh Văng Boss Hạng Nặng',
    animationSet: 'heavy_cleave_slam_set',
    movementSkills: ['Nhảy Bổ Thiên Địa', 'Búa Xoay Lốc Xoáy', 'Trụy Địa Sóng Xung Kích'],
    specialSkills: ['Địa Liệt Sơn Băng', 'Sấm Sét Bổ Trời', 'Dung Nham Nộ Chùy'],
    vfxProfiles: ['lava_fissure_slam', 'thunder_shockwave_crater', 'seismic_axe_vortex'],
    audioProfiles: ['colossal_hammer_boom', 'twin_axe_whirl', 'stone_shatter_impact'],
    strengthsVi: 'Sát thương phá giáp và lực đánh văng Boss cao nhất toàn game',
    weaknessesVi: 'Trọng lượng lớn nên nhịp vung chậm hơn song kiếm và cung nhẹ',
    movementSynergyVi: 'Cú rơi từ trên không tạo sóng chấn động làm nứt đất gấp 1.6 lần bán kính',
    isFlyingWeapon: false,
    descTheme: 'đầu rìu và búa chiến đồ sộ ngưng tụ lôi điện và dung nham đập vỡ mọi công trình',
  },
  {
    group: 'D',
    category: 'D. Cung & Vũ Khí Tầm Xa',
    countTarget: 50,
    styles: ['bow', 'rifle'],
    subTypes: ['Cung Ánh Sáng', 'Đại Nỏ Liên Thanh', 'Cung Mưa Tên', 'Cung Tên Truy Đuổi', 'Pháo Năng Lượng', 'Nỏ Không Chiến'],
    nouns: ['Thần Cung', 'Tinh Vân Cung', 'Liệt Dương Nỏ', 'Truy Phong Cung', 'Ngân Hà Pháo', 'Thiên Xạ Cung', 'Quang Minh Nỏ'],
    baseLength: 3.3,
    baseScale: 2.0,
    baseWeight: 9,
    baseRange: 24.0,
    baseSpeed: 1.32,
    armorPen: 0.28,
    stagger: 0.9,
    combatStyleVi: 'Bắn Đạn Truy Đuổi Tự Động & Không Chiến Tầm Xa',
    animationSet: 'aerial_bow_kite_set',
    movementSkills: ['Hậu Không Phiên Bắn Tỉa', 'Xạ Kích Trên Không', 'Lướt Ngang Liên Xạ'],
    specialSkills: ['Vạn Tiễn Truy Tâm', 'Mưa Tên Lượng Tử', 'Pháo Quang Tử Dẫn Đường'],
    vfxProfiles: ['homing_star_arrows', 'neon_beam_volley', 'phoenix_sky_rain'],
    audioProfiles: ['crystal_bow_release', 'plasma_rifle_pulse', 'rapid_crossbow_burst'],
    strengthsVi: 'Bắn mượt trong lúc chạy nhảy bay lượn, mũi tên tự bẻ lái đuổi mục tiêu',
    weaknessesVi: 'Phòng thủ cận chiến thấp hơn khi áp sát nhiều tướng giáp lá cà',
    movementSynergyVi: 'Giữ 100% tốc độ bay và trượt trong khi liên tục khai hỏa không giật khựng',
    isFlyingWeapon: true,
    descTheme: 'cánh cung quang học và nòng pháo từ trường phóng tiễn dẫn đường xuyên chiến trường',
  },
  {
    group: 'E',
    category: 'E. Trượng & Vũ Khí Phép Thuật',
    countTarget: 50,
    styles: ['voidstaff'],
    subTypes: ['Quyền Trượng Nguyên Tố', 'Pháp Trượng Cổ Ngữ', 'Sách Phép Hư Không', 'Trượng Triệu Hồi Thiên Thạch', 'Quả Cầu Năng Lượng'],
    nouns: ['Thái Hư Trượng', 'Cửu Thiên Pháp Trượng', 'Tinh Tú Quyền Trượng', 'Hỗn Mang Thư', 'Thánh Quang Trượng', 'Lôi Thần Trượng'],
    baseLength: 4.3,
    baseScale: 2.06,
    baseWeight: 12,
    baseRange: 19.5,
    baseSpeed: 1.1,
    armorPen: 0.34,
    stagger: 1.22,
    combatStyleVi: 'Khống Chế Vòng Ma Pháp & Triệu Hồi Nguyên Tố',
    animationSet: 'arcane_orbital_cast_set',
    movementSkills: ['Ngự Trượng Phi Thiên', 'Xoay Trượng Bão Tố', 'Thiên Thạch Truy Kích'],
    specialSkills: ['Tinh Vân Pháp Trận', 'Cột Sét Thiên Phạt', 'Hố Đen Trọng Lực'],
    vfxProfiles: ['arcane_runic_mandala', 'elemental_pillar_storm', 'meteor_nova_cast'],
    audioProfiles: ['arcane_chime_pulse', 'cosmic_resonance_hum', 'elemental_surge_blast'],
    strengthsVi: 'Khống chế diện rộng và gọi kỹ năng đa tầng quanh mục tiêu ở khoảng cách xa',
    weaknessesVi: 'Chiêu thức lớn tốn nhiều nội lực nếu spam liên tục',
    movementSynergyVi: 'Tạo vòng ma pháp quay theo người khi bay giúp tăng sức mạnh kỹ năng 25%',
    isFlyingWeapon: true,
    descTheme: 'quyền trượng kết tinh tinh cầu xoay nghịch chiều gọi thiên thạch và pháp trận cổ đại',
  },
  {
    group: 'F',
    category: 'F. Song Vũ Khí & Biến Hình',
    countTarget: 50,
    styles: ['daggers', 'gauntlets', 'katana'],
    subTypes: ['Song Kiếm', 'Song Đao', 'Song Trảo', 'Kiếm Biến Hình Đại Phủ', 'Thương Gấp Đao', 'Quyền Giáp Biến Hình'],
    nouns: ['Song Nhận', 'Ảnh Sát Đao', 'Biến Hình Nhận', 'Hoán Ảnh Quyền', 'Huyết Nguyệt Song Kiếm', 'Linh Biến Trảo'],
    baseLength: 3.1,
    baseScale: 2.02,
    baseWeight: 13,
    baseRange: 4.0,
    baseSpeed: 1.48,
    armorPen: 0.29,
    stagger: 1.12,
    combatStyleVi: 'Liên Kích Siêu Tốc & Biến Hình Hai Hình Thái',
    animationSet: 'dual_transform_flurry_set',
    movementSkills: ['Ảnh Dực Bôn Kích', 'Hoành Bộ Tích Kích', 'Đao Vũ Xoay Tròn'],
    specialSkills: ['Song Hình Hoán Chuyển', 'Liên Hoàn Bách Trảm', 'Bão Trảo Xé Gió'],
    vfxProfiles: ['twin_ribbon_flurry', 'prism_morph_flash', 'crimson_claw_cross'],
    audioProfiles: ['twin_dagger_zip', 'mechanical_morph_click', 'rapid_gauntlet_impact'],
    strengthsVi: 'Tốc độ đánh nhanh nhất, linh hoạt chuyển đổi thế công khi né đòn và phản kích',
    weaknessesVi: 'Tầm sát thương cơ bản ngắn cần liên tục áp sát tốc độ cao',
    movementSynergyVi: 'Giảm 25% hồi chiêu né tránh, phản đòn và liên kích không trung',
    isFlyingWeapon: false,
    descTheme: 'vũ khí đôi biến đổi hình thái theo nhịp combo liên hoàn chớp nhoáng',
  },
  {
    group: 'G',
    category: 'G. Vũ Khí Dây Xích & Khống Chế',
    countTarget: 50,
    styles: ['halberd', 'daggers'],
    subTypes: ['Xích Kiếm', 'Roi Năng Lượng', 'Liềm Xích', 'Móc Kéo Truy Đuổi', 'Dây Thừng Quang Học', 'Chùy Xích Xoay'],
    nouns: ['Huyết Xích Kiếm', 'Lôi Tiên', 'Tử Thần Liềm Xích', 'Truy Mệnh Móc', 'Quang Xích', 'Càn Khôn Xích'],
    baseLength: 4.8,
    baseScale: 2.05,
    baseWeight: 15,
    baseRange: 14.5,
    baseSpeed: 1.18,
    armorPen: 0.3,
    stagger: 1.4,
    combatStyleVi: 'Kéo Rút Khoảng Cách & Quất Vòng Khống Chế',
    animationSet: 'chain_whip_grapple_set',
    movementSkills: ['Huyết Xích Áp Sát Kích', 'Quăng Xích Đu Gió', 'Vòng Xích Bắt Mục Tiêu'],
    specialSkills: ['Thiên La Địa Võng', 'Liềm Xích Hồi Lưu', 'Xích Trói Cự Thú'],
    vfxProfiles: ['chain_link_arc', 'plasma_whip_spiral', 'grapple_anchor_burst'],
    audioProfiles: ['metal_chain_rattle', 'energy_whip_crack', 'hook_latch_snap'],
    strengthsVi: 'Khóa chặt mục tiêu bỏ chạy tầm trung và kéo lao thẳng tới cận chiến',
    weaknessesVi: 'Đòi hỏi định hướng tốt khi mục tiêu né ngang tốc độ cao',
    movementSynergyVi: 'Phóng dây móc bám mục tiêu hoặc địa hình nhanh hơn 35% khi truy đuổi',
    isFlyingWeapon: true,
    descTheme: 'mắt xích năng lượng vươn xa hàng chục mét quấn trói Boss và kéo tướng lao vọt tới',
  },
  {
    group: 'H',
    category: 'H. Vũ Khí Triệu Hồi & Phi Hành',
    countTarget: 55,
    styles: ['runeblade', 'katana', 'voidstaff'],
    subTypes: ['Phi Kiếm Quay Quanh', 'Vòng Vũ Khí Tự Động', 'Cánh Kiếm Sau Lưng', 'Đao Bay Truy Đuổi', 'Tâm Kiếm Boomerang', 'Lưỡi Hái Tự Chủ'],
    nouns: ['Vạn Kiếm Phi Luân', 'Ngự Kiếm Phi Đao', 'Tinh Hà Kiếm Trận', 'Cánh Kiếm Thiên Sứ', 'Phi Hồn Đao', 'Thái Cực Luân'],
    baseLength: 3.6,
    baseScale: 2.1,
    baseWeight: 8,
    baseRange: 22.0,
    baseSpeed: 1.36,
    armorPen: 0.35,
    stagger: 1.18,
    combatStyleVi: 'Phi Kiếm Bay Quanh & Tự Động Truy Đuổi Kẻ Địch',
    animationSet: 'orbit_flying_weapon_set',
    movementSkills: ['Ngự Kiếm Phi Hành', 'Phi Binh Đoạt Mệnh', 'Đạn Đạo Hồi Quy'],
    specialSkills: ['Bầy Phi Kiếm Truy Sát', 'Kiếm Vũ Hồi Chuyển', 'Phong Bạo Luân Đao'],
    vfxProfiles: ['orbiting_sword_flock', 'boomerang_blade_trail', 'autonomous_drone_slash'],
    audioProfiles: ['hovering_blade_hum', 'multi_sword_whoosh', 'sonic_return_catch'],
    strengthsVi: 'Vũ khí tự bay quanh người, phóng ra bẻ lái truy đuổi Boss và quay lại tay',
    weaknessesVi: 'Lực đánh trực diện từng nhát nhỏ hơn đại búa nếu phi kiếm chưa gom đủ vòng',
    movementSynergyVi: 'Khi nhân vật bay tốc độ cao, các phi kiếm quay càng nhanh và tự động bắn tỉa',
    isFlyingWeapon: true,
    descTheme: 'đoàn phi kiếm và luân đao tự hành quay quanh chủ nhân rồi lao xé gió đuổi theo mục tiêu',
  },
  {
    group: 'I',
    category: 'I. Vũ Khí Linh Thú & Nguyên Sinh',
    countTarget: 45,
    styles: ['gauntlets', 'daggers', 'halberd'],
    subTypes: ['Nanh Long Thú', 'Trảo Phượng Hoàng', 'Sừng Kỳ Lân', 'Xúc Tu Sinh Học', 'Giáp Cánh Linh Thú', 'Móng Vuốt Ma Sói'],
    nouns: ['Long Nha Kích', 'Phượng Vũ Trảo', 'Kỳ Lân Giác', 'Thiên Lang Trảo', 'Huyền Vũ Giáp Quyền', 'Huyết Long Nha'],
    baseLength: 3.4,
    baseScale: 2.08,
    baseWeight: 16,
    baseRange: 4.5,
    baseSpeed: 1.34,
    armorPen: 0.33,
    stagger: 1.42,
    combatStyleVi: 'Hợp Thể Linh Thú & Cào Xé Hồi Huyết',
    animationSet: 'beast_fang_pounce_set',
    movementSkills: ['Mãnh Thú Vồ Mồi', 'Cánh Phượng Lao Xuống', 'Xé Gió Hút Sinh Lực'],
    specialSkills: ['Linh Thú Gầm Thét', 'Long Hồn Thức Tỉnh', 'Nanh Độc Cộng Sinh'],
    vfxProfiles: ['bioluminescent_fang_slash', 'beast_spirit_roar', 'phoenix_claw_ember'],
    audioProfiles: ['beast_claw_rip', 'dragon_scale_chime', 'venom_fang_snap'],
    strengthsVi: 'Tạo cộng hưởng sát thương sinh lực và kích hoạt linh khí khi cưỡi thú chiến',
    weaknessesVi: 'Thiên về đánh gần & tầm trung, phụ thuộc nhịp áp sát liên tục',
    movementSynergyVi: '+20% tốc độ thú cưỡi và tăng sát thương khi tấn công lúc đang cưỡi linh thú',
    isFlyingWeapon: false,
    descTheme: 'chế tác từ nanh rồng, lông phượng và tinh thể sống cộng sinh phát quang sinh học',
  },
  {
    group: 'J',
    category: 'J. Vũ Khí Thần Thoại & Đặc Biệt',
    countTarget: 45,
    styles: ['runeblade', 'greatsword', 'voidstaff', 'halberd'],
    subTypes: ['Thần Khí Thái Cổ', 'Kiếm Nhật Nguyệt', 'Thương Càn Khôn', 'Pháo Tinh Vân Tối Thượng', 'Ngọc Tỷ Vũ Trụ', 'Thần Kích Bất Diệt'],
    nouns: ['Khai Thiên Thần Kiếm', 'Càn Khôn Trọng Kích', 'Nhật Nguyệt Thần Luân', 'Vĩnh Hằng Thần Thương', 'Thái Cực Đạo Kiếm', 'Hỗn Nguyên Thánh Khí'],
    baseLength: 4.9,
    baseScale: 2.38,
    baseWeight: 22,
    baseRange: 18.0,
    baseSpeed: 1.28,
    armorPen: 0.45,
    stagger: 1.68,
    combatStyleVi: 'Đa Chế Độ Công Thủ Toàn Diện Cấp Thần Thoại',
    animationSet: 'mythic_sovereign_master_set',
    movementSkills: ['Thần Hành Bát Phương', 'Phi Thiên Phán Quyết', 'Toàn Phong Thần Uy'],
    specialSkills: ['Khai Thiên Tịch Địa', 'Tinh Tú Giáng Lâm', 'Vạn Pháp Quy Tông'],
    vfxProfiles: ['mythic_sun_eclipse', 'cosmic_halo_overload', 'celestial_judgment_beam'],
    audioProfiles: ['mythic_bell_resonator', 'celestial_choir_blade', 'cosmic_titan_strike'],
    strengthsVi: 'Chỉ số toàn diện cao nhất, kết hợp cả đánh gần bùng nổ và phi kiếm truy đuổi',
    weaknessesVi: 'Phải rèn nâng cấp hoặc chinh phục Boss để khai mở toàn bộ tầng hào quang',
    movementSynergyVi: 'Mở 3 vòng hào quang thần thánh khi bay và cộng +30% sát thương truy đuổi',
    isFlyingWeapon: true,
    descTheme: 'tuyệt thế thần binh hội tụ sức mạnh thái cổ mang 3 vòng hào quang quay bất diệt',
  },
];

const MYTHIC_TITLES: string[] = [
  'Thái Bạch', 'Viêm Long', 'Hư Không', 'Nhật Quang', 'Bão Tố', 'Bá Vương', 'Thái Hư', 'Lượng Tử',
  'Siêu Tần', 'Vạn Độc', 'Hỗn Mang', 'Cửu Tiêu', 'Bàn Cổ', 'Vô Cực', 'Thanh Long', 'Chu Tước',
  'Bạch Hổ', 'Huyền Vũ', 'Kỳ Lân', 'Thiên Đế', 'Ma Tôn', 'Thần Hoàng', 'Tinh Tú', 'Ngân Hà',
  'Hồng Hoang', 'Thiên Phạt', 'Phá Quân', 'Thất Sát', 'Tham Lang', 'Tử Vi', 'Thái Dương', 'Nguyệt Thực',
  'Sấm Sét', 'Băng Phách', 'Địa Ngục', 'Vĩnh Hằng', 'Thiên Mệnh', 'Khai Thiên', 'Tịch Diệt', 'Chấn Thiên',
  'Long Uyên', 'Phượng Hoàng', 'Thần Phong', 'Minh Vương', 'Quang Minh', 'Hắc Ám', 'Tinh Vân', 'Tối Thượng',
  'Thượng Cổ', 'Truyền Thuyết', 'Càn Khôn', 'Lục Đạo', 'Luân Hồi', 'Vạn Kiếp', 'Bất Diệt', 'Thần Uy',
  'Vương Giả', 'Huyết Nguyệt', 'Linh Hồn', 'Bí Ẩn',
];

const SECONDARY_TAGS: string[] = [
  '', 'II', 'III', 'IV', 'V', 'Thức Tỉnh', 'Thiên Giới', 'Cực Hạn', 'Chân Nguyên', 'Siêu Việt',
];

const COLOR_TRIADS: Array<{ primary: string; secondary: string; accent: string }> = [
  { primary: '#e2e8f0', secondary: '#ca8a04', accent: '#38bdf8' },
  { primary: '#1e293b', secondary: '#b45309', accent: '#ff5722' },
  { primary: '#312e81', secondary: '#7c3aed', accent: '#e879f9' },
  { primary: '#fef3c7', secondary: '#d97706', accent: '#fbbf24' },
  { primary: '#0f172a', secondary: '#0284c7', accent: '#22d3ee' },
  { primary: '#14532d', secondary: '#15803d', accent: '#a3e635' },
  { primary: '#450a0a', secondary: '#dc2626', accent: '#fb7185' },
  { primary: '#0c4a6e', secondary: '#38bdf8', accent: '#7dd3fc' },
  { primary: '#27272a', secondary: '#f59e0b', accent: '#fde047' },
  { primary: '#4c1d95', secondary: '#be185d', accent: '#f472b6' },
  { primary: '#334155', secondary: '#14b8a6', accent: '#2dd4bf' },
  { primary: '#1c1917', secondary: '#eab308', accent: '#f97316' },
];

const GUARD_STYLES: WeaponGuardStyle[] = ['winged', 'halo', 'dragon', 'prism', 'crescent'];
const CORE_STYLES: WeaponCoreStyle[] = ['crystal', 'singularity', 'flame', 'star'];

const LEGACY_11_SEEDS: Array<{
  id: string;
  nameVi: string;
  group: WeaponGroupCode;
  style: ExtendedWeaponStyle;
  rarity: WeaponCatalogItem['rarity'];
  atkBonus: number;
  critBonus: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  scaleMultiplier: number;
  lengthMeters: number;
  silhouetteVariant: 0 | 1 | 2 | 3 | 4;
  guardStyle: WeaponGuardStyle;
  coreStyle: WeaponCoreStyle;
  orbitalHaloCount: 0 | 1 | 2 | 3;
  floatingRuneCount: 0 | 2 | 3 | 4 | 6;
  rangeBonus: number;
  subTypeVi: string;
  descriptionVi: string;
}> = [
  {
    id: 'eq-wpn-celestial-sword',
    nameVi: 'Thiên Kiếm Thái Bạch',
    group: 'A',
    style: 'runeblade',
    rarity: 'legendary',
    atkBonus: 42,
    critBonus: 0.08,
    primaryColor: '#e2e8f0',
    secondaryColor: '#facc15',
    accentColor: '#38bdf8',
    scaleMultiplier: 2.15,
    lengthMeters: 3.6,
    silhouetteVariant: 0,
    guardStyle: 'winged',
    coreStyle: 'crystal',
    orbitalHaloCount: 2,
    floatingRuneCount: 4,
    rangeBonus: 1.8,
    subTypeVi: 'Kiếm Ánh Sáng',
    descriptionVi: 'Thần kiếm khổng lồ rèn từ tinh thạch thiên giới, tỏa hào quang kiếm khí chém rách bầu trời.',
  },
  {
    id: 'eq-wpn-inferno-greatsword',
    nameVi: 'Đại Kiếm Viêm Long',
    group: 'A',
    style: 'greatsword',
    rarity: 'mythic',
    atkBonus: 68,
    critBonus: 0.09,
    primaryColor: '#1f2937',
    secondaryColor: '#d97706',
    accentColor: '#ff5722',
    scaleMultiplier: 2.48,
    lengthMeters: 4.5,
    silhouetteVariant: 2,
    guardStyle: 'dragon',
    coreStyle: 'flame',
    orbitalHaloCount: 2,
    floatingRuneCount: 6,
    rangeBonus: 2.6,
    subTypeVi: 'Đại Kiếm',
    descriptionVi: 'Cự kiếm khổng lồ mang lõi dung nham Long Tộc và vòng hỏa ấn xoay tròn.',
  },
  {
    id: 'eq-wpn-dual-void-blades',
    nameVi: 'Song Kiếm Hư Không',
    group: 'F',
    style: 'daggers',
    rarity: 'epic',
    atkBonus: 46,
    critBonus: 0.14,
    primaryColor: '#312e81',
    secondaryColor: '#7e22ce',
    accentColor: '#a855f7',
    scaleMultiplier: 1.98,
    lengthMeters: 2.9,
    silhouetteVariant: 1,
    guardStyle: 'crescent',
    coreStyle: 'singularity',
    orbitalHaloCount: 1,
    floatingRuneCount: 3,
    rangeBonus: 1.5,
    subTypeVi: 'Song Kiếm',
    descriptionVi: 'Cặp song kiếm bản lớn khảm hư vô tinh thạch chuyên tung đòn liên hoàn tốc độ siêu thanh.',
  },
  {
    id: 'eq-wpn-solar-halberd',
    nameVi: 'Long Thương Nhật Quang',
    group: 'B',
    style: 'halberd',
    rarity: 'legendary',
    atkBonus: 54,
    critBonus: 0.1,
    primaryColor: '#fef3c7',
    secondaryColor: '#b45309',
    accentColor: '#f59e0b',
    scaleMultiplier: 2.28,
    lengthMeters: 4.8,
    silhouetteVariant: 3,
    guardStyle: 'halo',
    coreStyle: 'star',
    orbitalHaloCount: 2,
    floatingRuneCount: 4,
    rangeBonus: 2.8,
    subTypeVi: 'Đại Thương',
    descriptionVi: 'Chiến kích dài gần 5 mét gắn vòng nhật quang xoay nghịch chiều ở đầu thương.',
  },
  {
    id: 'eq-wpn-tempest-bow',
    nameVi: 'Thần Cung Bão Tố',
    group: 'D',
    style: 'bow',
    rarity: 'epic',
    atkBonus: 44,
    critBonus: 0.15,
    primaryColor: '#134e4a',
    secondaryColor: '#14b8a6',
    accentColor: '#2dd4bf',
    scaleMultiplier: 2.15,
    lengthMeters: 3.4,
    silhouetteVariant: 1,
    guardStyle: 'winged',
    coreStyle: 'crystal',
    orbitalHaloCount: 1,
    floatingRuneCount: 4,
    rangeBonus: 2.4,
    subTypeVi: 'Cung Tên Truy Đuổi',
    descriptionVi: 'Đại cung năng lượng bão tố mở rộng đôi cánh quang học bắn mưa tiễn đuổi mục tiêu.',
  },
  {
    id: 'eq-wpn-titan-gauntlets',
    nameVi: 'Găng Tay Bá Vương',
    group: 'I',
    style: 'gauntlets',
    rarity: 'legendary',
    atkBonus: 52,
    critBonus: 0.11,
    primaryColor: '#27272a',
    secondaryColor: '#ea580c',
    accentColor: '#f97316',
    scaleMultiplier: 2.12,
    lengthMeters: 2.7,
    silhouetteVariant: 2,
    guardStyle: 'prism',
    coreStyle: 'flame',
    orbitalHaloCount: 2,
    floatingRuneCount: 2,
    rangeBonus: 1.4,
    subTypeVi: 'Móng Vuốt Chiến Thú',
    descriptionVi: 'Cặp chiến quyền khổng lồ bọc giáp rồng và lõi năng lượng chấn động địa cầu.',
  },
  {
    id: 'eq-wpn-astral-staff',
    nameVi: 'Quyền Trượng Thái Hư',
    group: 'E',
    style: 'voidstaff',
    rarity: 'mythic',
    atkBonus: 62,
    critBonus: 0.12,
    primaryColor: '#1e1b4b',
    secondaryColor: '#eab308',
    accentColor: '#c084fc',
    scaleMultiplier: 2.32,
    lengthMeters: 4.6,
    silhouetteVariant: 4,
    guardStyle: 'halo',
    coreStyle: 'singularity',
    orbitalHaloCount: 3,
    floatingRuneCount: 6,
    rangeBonus: 2.7,
    subTypeVi: 'Pháp Trượng Cổ Ngữ',
    descriptionVi: 'Pháp trượng uy nghiêm với 3 vòng quỹ đạo thái cực và tinh cầu hố đen xoay liên tục.',
  },
  {
    id: 'eq-wpn-quantum-rifle',
    nameVi: 'Pháo Năng Lượng Lượng Tử',
    group: 'D',
    style: 'rifle',
    rarity: 'legendary',
    atkBonus: 56,
    critBonus: 0.13,
    primaryColor: '#0f172a',
    secondaryColor: '#0284c7',
    accentColor: '#06b6d4',
    scaleMultiplier: 2.2,
    lengthMeters: 3.9,
    silhouetteVariant: 2,
    guardStyle: 'prism',
    coreStyle: 'star',
    orbitalHaloCount: 2,
    floatingRuneCount: 3,
    rangeBonus: 3.0,
    subTypeVi: 'Pháo Năng Lượng',
    descriptionVi: 'Đại pháo lượng tử nòng dài tích hợp các vòng gia tốc plasma bắn đạn truy đuổi.',
  },
  {
    id: 'eq-wpn-mech-katana',
    nameVi: 'Đao Cơ Giới Siêu Tần',
    group: 'H',
    style: 'katana',
    rarity: 'epic',
    atkBonus: 49,
    critBonus: 0.13,
    primaryColor: '#334155',
    secondaryColor: '#0891b2',
    accentColor: '#22d3ee',
    scaleMultiplier: 2.18,
    lengthMeters: 3.8,
    silhouetteVariant: 3,
    guardStyle: 'prism',
    coreStyle: 'crystal',
    orbitalHaloCount: 1,
    floatingRuneCount: 3,
    rangeBonus: 2.0,
    subTypeVi: 'Đao Bay Truy Đuổi',
    descriptionVi: 'Trường đao cơ giới rung siêu âm kèm cặp phi đao bay quanh hỗ trợ truy kích.',
  },
  {
    id: 'eq-wpn-bio-venom-claw',
    nameVi: 'Trảo Sinh Học Vạn Độc',
    group: 'I',
    style: 'daggers',
    rarity: 'epic',
    atkBonus: 47,
    critBonus: 0.14,
    primaryColor: '#14532d',
    secondaryColor: '#4d7c0f',
    accentColor: '#84cc16',
    scaleMultiplier: 2.06,
    lengthMeters: 3.1,
    silhouetteVariant: 4,
    guardStyle: 'dragon',
    coreStyle: 'flame',
    orbitalHaloCount: 1,
    floatingRuneCount: 4,
    rangeBonus: 1.7,
    subTypeVi: 'Xúc Tu Sinh Học',
    descriptionVi: 'Song trảo sinh học khổng lồ phát quang lục bảo ăn mòn sinh lực mục tiêu.',
  },
  {
    id: 'eq-wpn-chaos-runeblade',
    nameVi: 'Thần Kiếm Nguyên Tố Hỗn Mang',
    group: 'J',
    style: 'runeblade',
    rarity: 'mythic',
    atkBonus: 74,
    critBonus: 0.12,
    primaryColor: '#3b0764',
    secondaryColor: '#f59e0b',
    accentColor: '#e879f9',
    scaleMultiplier: 2.55,
    lengthMeters: 4.7,
    silhouetteVariant: 4,
    guardStyle: 'winged',
    coreStyle: 'singularity',
    orbitalHaloCount: 3,
    floatingRuneCount: 6,
    rangeBonus: 2.9,
    subTypeVi: 'Thần Khí Thái Cổ',
    descriptionVi: 'Tuyệt thế thần kiếm hội tụ ngũ hành nguyên tố và hỗn mang cổ đại.',
  },
];

function buildCompatibleClasses(idx: number): string[] {
  const classes = CLASS_DATABASE;
  const a = classes[idx % classes.length].id;
  const b = classes[(idx + 4) % classes.length].id;
  const c = classes[(idx + 9) % classes.length].id;
  return [a, b, c];
}

export function buildWeaponCatalog500(): WeaponCatalogItem[] {
  const list: WeaponCatalogItem[] = [];
  const usedNames = new Set<string>();

  const bpByGroup = new Map<WeaponGroupCode, GroupBlueprint>();
  for (const bp of GROUP_BLUEPRINTS) bpByGroup.set(bp.group, bp);

  // 1. Add the 11 backward-compatible legacy weapons as WEAPON_001..WEAPON_011
  for (let i = 0; i < LEGACY_11_SEEDS.length; i++) {
    const seed = LEGACY_11_SEEDS[i];
    const bp = bpByGroup.get(seed.group)!;
    const weaponCode = `WEAPON_${String(i + 1).padStart(3, '0')}`;
    usedNames.add(seed.nameVi);
    const atkSpeed = Number((bp.baseSpeed + (seed.rarity === 'mythic' ? 0.12 : 0.04)).toFixed(2));
    const orbitCount = bp.isFlyingWeapon ? (seed.rarity === 'mythic' ? 4 : 2) : 0;

    list.push({
      id: seed.id,
      weaponCode,
      weaponGroup: seed.group,
      weaponSubTypeVi: seed.subTypeVi,
      nameVi: seed.nameVi,
      categoryVi: bp.category,
      weaponStyle: seed.style,
      rarity: seed.rarity,
      atkBonus: seed.atkBonus,
      critBonus: seed.critBonus,
      primaryColor: seed.primaryColor,
      secondaryColor: seed.secondaryColor,
      accentColor: seed.accentColor,
      scaleMultiplier: seed.scaleMultiplier,
      lengthMeters: seed.lengthMeters,
      weightKg: bp.baseWeight + (i % 6),
      attackRange: Number((bp.baseRange + seed.rangeBonus).toFixed(1)),
      attackSpeed: atkSpeed,
      damageProfile: {
        baseDamage: seed.atkBonus,
        critBonus: seed.critBonus,
        armorPenetration: bp.armorPen,
        staggerPower: bp.stagger,
      },
      combatStyleLabelVi: bp.combatStyleVi,
      modelAsset: `procedural:${seed.style}:${seed.group}:v${seed.silhouetteVariant}`,
      animationSet: bp.animationSet,
      movementSkill: bp.movementSkills[i % bp.movementSkills.length],
      specialSkill: bp.specialSkills[i % bp.specialSkills.length],
      vfxProfile: bp.vfxProfiles[i % bp.vfxProfiles.length],
      audioProfile: bp.audioProfiles[i % bp.audioProfiles.length],
      upgradeLevel: 1,
      compatibleClasses: buildCompatibleClasses(i),
      performanceLod: seed.rarity === 'mythic' || seed.rarity === 'legendary' ? 'high' : 'medium',
      strengthsVi: bp.strengthsVi,
      weaknessesVi: bp.weaknessesVi,
      movementSynergyVi: bp.movementSynergyVi,
      isFlyingWeapon: bp.isFlyingWeapon,
      orbitBladeCount: orbitCount,
      silhouetteVariant: seed.silhouetteVariant,
      guardStyle: seed.guardStyle,
      coreStyle: seed.coreStyle,
      orbitalHaloCount: seed.orbitalHaloCount,
      floatingRuneCount: seed.floatingRuneCount,
      rangeBonus: seed.rangeBonus,
      descriptionVi: seed.descriptionVi,
    });
  }

  // Track group quotas across 500 weapons so every group A..J meets its exact countTarget
  const groupCounts = new Map<WeaponGroupCode, number>();
  for (const w of list) {
    groupCounts.set(w.weaponGroup, (groupCounts.get(w.weaponGroup) ?? 0) + 1);
  }
  const groupSlots: GroupBlueprint[] = [];
  for (const bp of GROUP_BLUEPRINTS) {
    const existing = groupCounts.get(bp.group) ?? 0;
    const needed = Math.max(0, bp.countTarget - existing);
    for (let k = 0; k < needed; k++) groupSlots.push(bp);
  }

  const rarityTable: Array<WeaponCatalogItem['rarity']> = [
    'common', 'rare', 'rare', 'epic', 'epic', 'legendary', 'legendary', 'mythic',
  ];
  const rarityScaleMult: Record<WeaponCatalogItem['rarity'], number> = {
    common: 1.0,
    rare: 1.08,
    epic: 1.16,
    legendary: 1.26,
    mythic: 1.38,
  };

  for (let i = 11; i < 500; i++) {
    const bp = groupSlots[i - 11] || GROUP_BLUEPRINTS[i % GROUP_BLUEPRINTS.length];
    const familyIndex = Math.floor((i - 11) / GROUP_BLUEPRINTS.length);
    const style = bp.styles[(familyIndex + i) % bp.styles.length];
    const subTypeVi = bp.subTypes[(familyIndex + i) % bp.subTypes.length];
    const noun = bp.nouns[(familyIndex * 3 + i) % bp.nouns.length];
    const title = MYTHIC_TITLES[(familyIndex * 7 + (i % 13) * 5) % MYTHIC_TITLES.length];
    const tagIdx = Math.floor(familyIndex / bp.nouns.length) % SECONDARY_TAGS.length;
    const tag = SECONDARY_TAGS[tagIdx];

    let nameVi = tag ? `${noun} ${title} ${tag}` : `${noun} ${title}`;
    let bump = 1;
    while (usedNames.has(nameVi)) {
      bump++;
      nameVi = `${noun} ${title} #${bump}`;
    }
    usedNames.add(nameVi);

    const rarity = rarityTable[(i * 3 + familyIndex) % rarityTable.length];
    const triad = COLOR_TRIADS[(i + familyIndex * 2) % COLOR_TRIADS.length];
    const guardStyle = GUARD_STYLES[(i + familyIndex) % GUARD_STYLES.length];
    const coreStyle = CORE_STYLES[(i * 2 + familyIndex) % CORE_STYLES.length];
    const silhouetteVariant = ((i + familyIndex) % 5) as 0 | 1 | 2 | 3 | 4;

    const rMult = rarityScaleMult[rarity];
    const scaleMultiplier = Number(
      Math.min(2.85, Math.max(1.75, bp.baseScale * rMult * (0.94 + ((i % 7) * 0.025)))).toFixed(2),
    );
    const lengthMeters = Number((bp.baseLength * (scaleMultiplier / 1.9)).toFixed(1));
    const orbitalHaloCount = (rarity === 'mythic' ? 3 : rarity === 'legendary' ? 2 : rarity === 'epic' ? 1 : i % 2) as
      | 0 | 1 | 2 | 3;
    const floatingRuneCount = (rarity === 'mythic' ? 6 : rarity === 'legendary' ? 4 : rarity === 'epic' ? 3 : 2) as
      | 0 | 2 | 3 | 4 | 6;

    const atkBase =
      rarity === 'mythic' ? 74 : rarity === 'legendary' ? 58 : rarity === 'epic' ? 44 : rarity === 'rare' ? 32 : 24;
    const atkBonus = atkBase + ((i * 11 + familyIndex * 7) % 38);
    const critBonus = Number(
      (0.04 + (rarity === 'mythic' ? 0.11 : rarity === 'legendary' ? 0.07 : 0.04) + ((i % 9) * 0.01)).toFixed(2),
    );
    const rangeBonus = Number((1.1 + (lengthMeters - 2.4) * 0.65).toFixed(2));
    const attackRange = Number((bp.baseRange + rangeBonus * 0.8 + (i % 5) * 0.4).toFixed(1));
    const attackSpeed = Number((bp.baseSpeed * (0.92 + (i % 7) * 0.03)).toFixed(2));
    const orbitBladeCount = bp.isFlyingWeapon
      ? rarity === 'mythic'
        ? 4
        : rarity === 'legendary' || rarity === 'epic'
          ? 3
          : 2
      : 0;

    const numStr = String(i + 1).padStart(3, '0');
    const weaponCode = `WEAPON_${numStr}`;

    list.push({
      id: `eq-wpn-500-${numStr}`,
      weaponCode,
      weaponGroup: bp.group,
      weaponSubTypeVi: subTypeVi,
      nameVi,
      categoryVi: bp.category,
      weaponStyle: style,
      rarity,
      atkBonus,
      critBonus,
      primaryColor: triad.primary,
      secondaryColor: triad.secondary,
      accentColor: triad.accent,
      scaleMultiplier,
      lengthMeters,
      weightKg: Math.max(4, Math.round(bp.baseWeight * (0.85 + (i % 5) * 0.08))),
      attackRange,
      attackSpeed,
      damageProfile: {
        baseDamage: atkBonus,
        critBonus,
        armorPenetration: Number(Math.min(0.75, bp.armorPen + (rarity === 'mythic' ? 0.12 : 0.04)).toFixed(2)),
        staggerPower: Number((bp.stagger * (0.9 + (i % 4) * 0.08)).toFixed(2)),
      },
      combatStyleLabelVi: bp.combatStyleVi,
      modelAsset: `procedural:${style}:${bp.group}:v${silhouetteVariant}`,
      animationSet: bp.animationSet,
      movementSkill: bp.movementSkills[(i + familyIndex) % bp.movementSkills.length],
      specialSkill: bp.specialSkills[(i * 2 + familyIndex) % bp.specialSkills.length],
      vfxProfile: bp.vfxProfiles[(i + familyIndex) % bp.vfxProfiles.length],
      audioProfile: bp.audioProfiles[(i + familyIndex) % bp.audioProfiles.length],
      upgradeLevel: 1,
      compatibleClasses: buildCompatibleClasses(i),
      performanceLod: rarity === 'mythic' || rarity === 'legendary' ? 'high' : 'medium',
      strengthsVi: bp.strengthsVi,
      weaknessesVi: bp.weaknessesVi,
      movementSynergyVi: bp.movementSynergyVi,
      isFlyingWeapon: bp.isFlyingWeapon,
      orbitBladeCount,
      silhouetteVariant,
      guardStyle,
      coreStyle,
      orbitalHaloCount,
      floatingRuneCount,
      rangeBonus,
      descriptionVi: `[${weaponCode} · ${subTypeVi}] Thần binh bậc ${rarity.toUpperCase()} dài ${lengthMeters}m với ${bp.descTheme}.`,
    });
  }

  return list;
}
