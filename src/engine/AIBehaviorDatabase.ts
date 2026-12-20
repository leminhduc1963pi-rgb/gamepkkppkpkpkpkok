import { CharacterClass } from './ClassDatabase';

export type AIPersonalityId =
  | 'duelist_parry'
  | 'berserk_charger'
  | 'aerial_kiter'
  | 'void_ambusher'
  | 'guardian_protector'
  | 'summoner_controller'
  | 'chaos_adaptor';

export interface AIBehaviorProfile {
  id: AIPersonalityId;
  labelVi: string;
  dodgeReactionChance: number;
  blockReactionChance: number;
  counterStrikeChance: number;
  kiteHpThreshold: number;
  burstSkillBias: number;
  allyAssistBias: number;
  aerialEngagementBias: number;
}

export const AI_BEHAVIOR_PROFILES: Record<AIPersonalityId, AIBehaviorProfile> = {
  duelist_parry: {
    id: 'duelist_parry',
    labelVi: 'Kiếm Sư Phản Kích',
    dodgeReactionChance: 0.26,
    blockReactionChance: 0.22,
    counterStrikeChance: 0.72,
    kiteHpThreshold: 0.2,
    burstSkillBias: 0.58,
    allyAssistBias: 0.35,
    aerialEngagementBias: 0.45,
  },
  berserk_charger: {
    id: 'berserk_charger',
    labelVi: 'Cuồng Chiến Xung Phong',
    dodgeReactionChance: 0.14,
    blockReactionChance: 0.1,
    counterStrikeChance: 0.65,
    kiteHpThreshold: 0.1,
    burstSkillBias: 0.82,
    allyAssistBias: 0.2,
    aerialEngagementBias: 0.35,
  },
  aerial_kiter: {
    id: 'aerial_kiter',
    labelVi: 'Không Chiến Du Kích',
    dodgeReactionChance: 0.34,
    blockReactionChance: 0.08,
    counterStrikeChance: 0.42,
    kiteHpThreshold: 0.4,
    burstSkillBias: 0.65,
    allyAssistBias: 0.45,
    aerialEngagementBias: 0.85,
  },
  void_ambusher: {
    id: 'void_ambusher',
    labelVi: 'Ám Sát Thứ Nguyên',
    dodgeReactionChance: 0.38,
    blockReactionChance: 0.06,
    counterStrikeChance: 0.8,
    kiteHpThreshold: 0.32,
    burstSkillBias: 0.78,
    allyAssistBias: 0.22,
    aerialEngagementBias: 0.68,
  },
  guardian_protector: {
    id: 'guardian_protector',
    labelVi: 'Thánh Vệ Hộ Trợ',
    dodgeReactionChance: 0.15,
    blockReactionChance: 0.42,
    counterStrikeChance: 0.55,
    kiteHpThreshold: 0.15,
    burstSkillBias: 0.45,
    allyAssistBias: 0.88,
    aerialEngagementBias: 0.25,
  },
  summoner_controller: {
    id: 'summoner_controller',
    labelVi: 'Pháp Hoàng Khống Chế',
    dodgeReactionChance: 0.28,
    blockReactionChance: 0.16,
    counterStrikeChance: 0.4,
    kiteHpThreshold: 0.45,
    burstSkillBias: 0.7,
    allyAssistBias: 0.65,
    aerialEngagementBias: 0.52,
  },
  chaos_adaptor: {
    id: 'chaos_adaptor',
    labelVi: 'Hỗn Mang Biến Ảo',
    dodgeReactionChance: 0.32,
    blockReactionChance: 0.24,
    counterStrikeChance: 0.76,
    kiteHpThreshold: 0.28,
    burstSkillBias: 0.75,
    allyAssistBias: 0.5,
    aerialEngagementBias: 0.74,
  },
};

export const CLASS_AI_PERSONALITY: Record<CharacterClass, AIPersonalityId> = {
  'THIÊN KIẾM': 'duelist_parry',
  'HỎA LONG': 'berserk_charger',
  'BĂNG THẦN': 'summoner_controller',
  'LÔI ĐẾ': 'void_ambusher',
  'HẮC ÁM': 'void_ambusher',
  'THÁNH QUANG': 'guardian_protector',
  'CUỒNG THÚ': 'berserk_charger',
  'PHONG THẦN': 'aerial_kiter',
  'ĐỊA THẠCH': 'guardian_protector',
  'HUYẾT MA': 'duelist_parry',
  'KHÔNG GIAN': 'summoner_controller',
  'LINH HỒN': 'summoner_controller',
  'CƠ GIỚI': 'aerial_kiter',
  'ĐỘC VƯƠNG': 'void_ambusher',
  'HỖN MANG': 'chaos_adaptor',
};

export type BossAIArchetype =
  | 'apex_predator'
  | 'multihead_artillery'
  | 'calamity_caster'
  | 'frozen_sovereign'
  | 'seismic_juggernaut'
  | 'illusion_trickster'
  | 'seraph_duelist'
  | 'void_ambush_serpent'
  | 'blood_berserker'
  | 'primordial_architect';

export interface BossAIProfile {
  archetype: BossAIArchetype;
  aggression: number; // 0.5..1.0
  strafeTendency: number;
  guardChance: number;
  teleportChance: number;
  cloneChance: number;
  areaFreezeChance: number;
  minSkillIntervalSec: number;
  preferredPhase2Shift: string;
  preferredPhase3Shift: string;
}

export const BOSS_AI_PROFILES: Record<BossAIArchetype, BossAIProfile> = {
  apex_predator: {
    archetype: 'apex_predator',
    aggression: 0.92,
    strafeTendency: 0.65,
    guardChance: 0.12,
    teleportChance: 0.25,
    cloneChance: 0,
    areaFreezeChance: 0,
    minSkillIntervalSec: 3.4,
    preferredPhase2Shift: 'Tăng tốc phong bão & gầm chấn động',
    preferredPhase3Shift: 'Mở Lục Dực Thiên Quang càn quét liên hoàn',
  },
  multihead_artillery: {
    archetype: 'multihead_artillery',
    aggression: 0.88,
    strafeTendency: 0.35,
    guardChance: 0.15,
    teleportChance: 0.08,
    cloneChance: 0,
    areaFreezeChance: 0,
    minSkillIntervalSec: 2.8,
    preferredPhase2Shift: 'Tam đầu đồng loạt phun 3 luồng hỏa cầu khác biệt',
    preferredPhase3Shift: 'Địa ngục hỏa long liên kích toàn đấu trường',
  },
  calamity_caster: {
    archetype: 'calamity_caster',
    aggression: 0.9,
    strafeTendency: 0.48,
    guardChance: 0.18,
    teleportChance: 0.3,
    cloneChance: 0.15,
    areaFreezeChance: 0,
    minSkillIntervalSec: 3.0,
    preferredPhase2Shift: 'Bóng tối bao phủ bầu trời & triệu hồi thiên thạch đen',
    preferredPhase3Shift: 'Hắc Long Diệt Thế bộc phát vùng hủy diệt vĩnh hằng',
  },
  frozen_sovereign: {
    archetype: 'frozen_sovereign',
    aggression: 0.82,
    strafeTendency: 0.72,
    guardChance: 0.22,
    teleportChance: 0.2,
    cloneChance: 0,
    areaFreezeChance: 0.75,
    minSkillIntervalSec: 3.1,
    preferredPhase2Shift: 'Đóng băng mặt đất làm chậm toàn bộ mục tiêu',
    preferredPhase3Shift: 'Hồi sinh Phượng Hoàng Băng & bão tuyết tuyệt đối',
  },
  seismic_juggernaut: {
    archetype: 'seismic_juggernaut',
    aggression: 0.85,
    strafeTendency: 0.2,
    guardChance: 0.4,
    teleportChance: 0,
    cloneChance: 0,
    areaFreezeChance: 0,
    minSkillIntervalSec: 3.8,
    preferredPhase2Shift: 'Khiên thạch sơn phản sát thương & dậm vỡ địa tầng',
    preferredPhase3Shift: 'Núi lửa đá tảng sụp đổ liên hoàn quanh Titan',
  },
  illusion_trickster: {
    archetype: 'illusion_trickster',
    aggression: 0.84,
    strafeTendency: 0.82,
    guardChance: 0.16,
    teleportChance: 0.45,
    cloneChance: 0.85,
    areaFreezeChance: 0,
    minSkillIntervalSec: 2.9,
    preferredPhase2Shift: 'Phân tách 3 phân thân Cửu Vĩ tấn công đa hướng',
    preferredPhase3Shift: 'Mê hồn trận hồ ly & 9 đuôi phóng hỏa cầu mê hoặc',
  },
  seraph_duelist: {
    archetype: 'seraph_duelist',
    aggression: 0.94,
    strafeTendency: 0.68,
    guardChance: 0.3,
    teleportChance: 0.35,
    cloneChance: 0.2,
    areaFreezeChance: 0,
    minSkillIntervalSec: 2.7,
    preferredPhase2Shift: 'Triệu hồi Đại Kiếm Ánh Sáng Đen & phán quyết',
    preferredPhase3Shift: 'Sa ngã toàn diện, 6 cánh đen phóng mưa kiếm hắc ám',
  },
  void_ambush_serpent: {
    archetype: 'void_ambush_serpent',
    aggression: 0.91,
    strafeTendency: 0.78,
    guardChance: 0.1,
    teleportChance: 0.82,
    cloneChance: 0.2,
    areaFreezeChance: 0,
    minSkillIntervalSec: 2.6,
    preferredPhase2Shift: 'Xuyên khe nứt không gian phục kích sau lưng mục tiêu',
    preferredPhase3Shift: 'Vực thẳm hư không kéo toàn bộ chiến binh về tâm điểm',
  },
  blood_berserker: {
    archetype: 'blood_berserker',
    aggression: 0.98,
    strafeTendency: 0.32,
    guardChance: 0.14,
    teleportChance: 0.12,
    cloneChance: 0,
    areaFreezeChance: 0,
    minSkillIntervalSec: 2.5,
    preferredPhase2Shift: 'Cuồng nộ huyết chiến: tăng 45% tốc độ & sát thương',
    preferredPhase3Shift: 'Huyết Ngưu Bất Tử Xung Kích liên hoàn không nghỉ',
  },
  primordial_architect: {
    archetype: 'primordial_architect',
    aggression: 0.95,
    strafeTendency: 0.58,
    guardChance: 0.28,
    teleportChance: 0.45,
    cloneChance: 0.5,
    areaFreezeChance: 0.35,
    minSkillIntervalSec: 2.4,
    preferredPhase2Shift: 'Biến hình lần I: Mở vòng hỗn mang & triệu hồi thiên thạch',
    preferredPhase3Shift: 'Biến hình lần II: Cổ Thần Hỗn Mang thức tỉnh tối thượng',
  },
};

export interface AITacticSpec {
  id: string;
  index: number;
  nameVi: string;
  roleVi: string;
  radialBias: number;
  flankBias: number;
  aerialBias: number;
  sprintBias: number;
}

export const AI_TACTICS_20: AITacticSpec[] = [
  { id: 'direct_pursuit', index: 1, nameVi: 'Truy Đuổi Trực Diện', roleVi: 'Tiên phong áp sát tốc độ tối đa', radialBias: 1.0, flankBias: 0.15, aerialBias: 0.2, sprintBias: 1.0 },
  { id: 'encirclement_4dir', index: 2, nameVi: 'Bao Vây 4 Hướng', roleVi: 'Chia góc 90 độ khóa kín lối thoát mục tiêu', radialBias: 0.65, flankBias: 0.95, aerialBias: 0.25, sprintBias: 0.85 },
  { id: 'intercept_cutoff', index: 3, nameVi: 'Đón Đầu Chặn Đường', roleVi: 'Dự đoán hướng chạy địch để cắt mặt', radialBias: 0.85, flankBias: 0.72, aerialBias: 0.3, sprintBias: 0.95 },
  { id: 'rear_ambush', index: 4, nameVi: 'Đánh Úp Từ Phía Sau', roleVi: 'Vòng sau lưng tung đòn chí mạng', radialBias: 0.55, flankBias: 1.15, aerialBias: 0.45, sprintBias: 0.92 },
  { id: 'canyon_ambush', index: 5, nameVi: 'Phục Kích Khe Núi', roleVi: 'Chờ tại điểm nghẽn và đồng loạt xuất kích', radialBias: 0.45, flankBias: 0.8, aerialBias: 0.35, sprintBias: 0.75 },
  { id: 'highland_ambush', index: 6, nameVi: 'Phục Kích Từ Trên Cao', roleVi: 'Chiếm điểm cao hoặc đài bay để bổ nhào', radialBias: 0.7, flankBias: 0.4, aerialBias: 0.95, sprintBias: 0.82 },
  { id: 'aerial_dive_pursuit', index: 7, nameVi: 'Lao Từ Trên Không Xuống', roleVi: 'Bay cao đuổi theo và giáng kích từ đỉnh đầu', radialBias: 0.92, flankBias: 0.3, aerialBias: 1.0, sprintBias: 1.0 },
  { id: 'squad_pincer', index: 8, nameVi: 'Chia Nhóm Tấn Công', roleVi: 'Tách cánh trái/phải ép kẹp gọng kìm', radialBias: 0.68, flankBias: 0.9, aerialBias: 0.35, sprintBias: 0.88 },
  { id: 'feigned_retreat', index: 9, nameVi: 'Rút Lui Giả Vờ Dẫn Dụ', roleVi: 'Giả thua kéo địch vào vùng phục kích hoặc bẫy', radialBias: -0.75, flankBias: 0.55, aerialBias: 0.2, sprintBias: 0.9 },
  { id: 'counter_ambush', index: 10, nameVi: 'Phản Kích Bất Ngờ', roleVi: 'Quay đầu đột ngột phản đòn khi bị truy đuổi', radialBias: 0.95, flankBias: 0.65, aerialBias: 0.4, sprintBias: 0.95 },
  { id: 'ally_rescue', index: 11, nameVi: 'Giải Vây Đồng Đội', roleVi: 'Lao tới bảo vệ tướng đồng minh còn ít máu', radialBias: 0.9, flankBias: 0.35, aerialBias: 0.5, sprintBias: 1.0 },
  { id: 'leader_assassination', index: 12, nameVi: 'Ám Sát Thủ Lĩnh', roleVi: 'Xuyên qua tuyến đầu nhắm thẳng tướng chủ lực', radialBias: 1.05, flankBias: 0.75, aerialBias: 0.65, sprintBias: 1.0 },
  { id: 'breakthrough_charge', index: 13, nameVi: 'Đột Phá Phá Vây', roleVi: 'Tăng tốc phá vỡ vòng vây dày đặc', radialBias: 1.15, flankBias: 0.25, aerialBias: 0.4, sprintBias: 1.0 },
  { id: 'boss_pack_hunt', index: 14, nameVi: 'Tập Trung Săn Boss', roleVi: 'Hợp lực bao vây Boss khổng lồ đa góc độ', radialBias: 0.72, flankBias: 0.85, aerialBias: 0.55, sprintBias: 0.85 },
  { id: 'mounted_cavalry_flank', index: 15, nameVi: 'Kỵ Binh Đột Kích Cánh', roleVi: 'Cưỡi chiến mã/thần thú đánh tạt sườn tốc độ cao', radialBias: 0.88, flankBias: 0.92, aerialBias: 0.45, sprintBias: 1.0 },
  { id: 'zigzag_evasion', index: 16, nameVi: 'Chạy Zigzag Né Hỏa Lực', roleVi: 'Đổi hướng liên tục né tên bay và đòn Boss', radialBias: 0.62, flankBias: 1.05, aerialBias: 0.35, sprintBias: 0.95 },
  { id: 'trap_breaker_assault', index: 17, nameVi: 'Phá Bẫy Mở Đường', roleVi: 'Phát hiện né bẫy và đánh vỡ bẫy địa hình', radialBias: 0.75, flankBias: 0.7, aerialBias: 0.4, sprintBias: 0.82 },
  { id: 'flying_weapon_kite', index: 18, nameVi: 'Thả Phi Kiếm Bắn Tỉa', roleVi: 'Giữ khoảng cách thả phi kiếm bám đuổi liên tục', radialBias: 0.25, flankBias: 0.85, aerialBias: 0.78, sprintBias: 0.8 },
  { id: 'siege_gate_breach', index: 19, nameVi: 'Công Phá Cổng & Cầu', roleVi: 'Đánh sập công trình phòng thủ và chiếm đài gác', radialBias: 0.95, flankBias: 0.4, aerialBias: 0.2, sprintBias: 0.85 },
  { id: 'last_stand_counter', index: 20, nameVi: 'Cố Thủ Phản Đòn Chí Mạng', roleVi: 'Tạo lá chắn và tung tuyệt kỹ phản công khi bị ép', radialBias: 0.3, flankBias: 0.6, aerialBias: 0.3, sprintBias: 0.72 },
];

