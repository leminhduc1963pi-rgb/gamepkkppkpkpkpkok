import { BOSS_DATABASE } from './BossDatabase';
import { BattlefieldMapId } from './MapManager';
import { WeatherMode } from '../types/game';

export type ScenarioCategoryKey =
  | 'ffa_chaos'
  | 'all_vs_boss'
  | 'two_faction_relic'
  | 'three_faction_triad'
  | 'siege_assault'
  | 'escort_convoy'
  | 'wave_defense'
  | 'arena_tournament'
  | 'alliance_betrayal'
  | 'zone_domination';

export interface ScenarioTerrainSpec {
  id: string;
  nameVi: string;
  mapId: BattlefieldMapId;
  center: [number, number];
  weather: WeatherMode;
  envInteractionVi: string;
}

export interface OrganizationModeSpec {
  id: ScenarioCategoryKey;
  labelVi: string;
  playerScaleVi: string;
  factionsRuleVi: string;
  betrayalTimerSec: number | null;
}

export interface MovementModeSpec {
  id: string;
  labelVi: string;
  locomotionRuleVi: string;
}

export interface ObjectiveModeSpec {
  id: string;
  kind: 'capture_pillars' | 'slay_boss' | 'siege_cores' | 'escort_core' | 'hunt_waves' | 'relic_capture';
  labelVi: string;
  winConditionVi: string;
  targetCount: number;
}

export interface TwistEventSpec {
  id: string;
  labelVi: string;
  effectVi: string;
  triggerAtPct: number;
}

export interface ScenarioMissionStep {
  missionNumber: number; // 1..200
  stageLabel: string;
  titleVi: string;
  objectiveVi: string;
  targetCount: number;
}

export interface ScenarioDefinition {
  id: string; // SCN-0001 .. SCN-1000
  index: number; // 1 .. 1000
  title: string;
  category: ScenarioCategoryKey;
  categoryLabel: string;
  terrain: ScenarioTerrainSpec;
  organization: OrganizationModeSpec;
  movementMode: MovementModeSpec;
  objective: ObjectiveModeSpec;
  twistEvent: TwistEventSpec;
  featuredBossId: string;
  featuredBossName: string;
  secondBossId: string;
  secondBossName: string;
  playerCountLabel: string;
  durationSec: number;
  rewardGold: number;
  rewardEssence: number;
  missionsCount: number;
  wallFirstSiege: boolean;
  gameplaySignature: string;
  flowSummaryVi: string[];
}

export const MISSIONS_PER_SCENARIO = 200;

export const SCENARIO_TERRAINS: ScenarioTerrainSpec[] = [
  { id: 'ter-01', nameVi: 'Thành Cổ Omega Tường Đôi', mapId: 'ancient_citadel', center: [0, 120], weather: 'clear', envInteractionVi: 'Cổng thành có thể phá hủy & máy bắn đá trên tường thành' },
  { id: 'ter-02', nameVi: 'Cầu Pha Lê Đại Giang', mapId: 'ancient_citadel', center: [0, -260], weather: 'storm', envInteractionVi: 'Mặt sông rộng chiến đấu đạp sóng & cầu nối dễ vỡ' },
  { id: 'ter-03', nameVi: 'Kiếm Đàn Phương Đông', mapId: 'ancient_citadel', center: [680, -140], weather: 'clear', envInteractionVi: 'Trận pháp kiếm cổ phóng kiếm khí khi kích hoạt trụ' },
  { id: 'ter-04', nameVi: 'Pháo Đài Tây Vực', mapId: 'ancient_citadel', center: [-680, -160], weather: 'ash', envInteractionVi: 'Lô cốt phòng thủ và tháp hỏa pháo xoay 360°' },
  { id: 'ter-05', nameVi: 'Đấu Trường Hắc Diện', mapId: 'ancient_citadel', center: [0, -680], weather: 'eclipse', envInteractionVi: 'Vòng tròn lửa khép dần & cột năng lượng tăng cuồng nộ' },
  { id: 'ter-06', nameVi: 'Rừng Trúc Ngàn Dặm', mapId: 'sword_forest', center: [0, 100], weather: 'clear', envInteractionVi: 'Đu dây vượt ngọn trúc & ẩn thân trong màn sương rừng' },
  { id: 'ter-07', nameVi: 'Thác Nước Cổ Kiếm', mapId: 'sword_forest', center: [40, -220], weather: 'storm', envInteractionVi: 'Đạp mặt nước đánh không chiến xuyên màn thác đổ' },
  { id: 'ter-08', nameVi: 'Mật Cốc Ám Sát', mapId: 'sword_forest', center: [-360, -120], weather: 'eclipse', envInteractionVi: 'Tầm nhìn thu hẹp kích thích phục kích từ không trung' },
  { id: 'ter-09', nameVi: 'Đỉnh Tuyết Sơn Hàn Băng', mapId: 'snow_mountain', center: [0, 110], weather: 'storm', envInteractionVi: 'Băng trơn trượt tăng tốc & trận tuyết lở làm lệch hướng' },
  { id: 'ter-10', nameVi: 'Hồ Băng Kính Thần', mapId: 'snow_mountain', center: [0, -240], weather: 'clear', envInteractionVi: 'Mặt băng nứt vỡ tạo hố nước hàn băng giữa trận' },
  { id: 'ter-11', nameVi: 'Vách Đá Phong Bão', mapId: 'snow_mountain', center: [580, -150], weather: 'storm', envInteractionVi: 'Luồng gió nâng người chơi nhảy cao gấp 3 lần' },
  { id: 'ter-12', nameVi: 'Hỏa Ngục Dung Nham', mapId: 'fire_hell', center: [0, 120], weather: 'ash', envInteractionVi: 'Dòng dung nham phun trào buộc phải bay hoặc nhảy qua bệ đá' },
  { id: 'ter-13', nameVi: 'Cầu Sắt Đứt Đoạn', mapId: 'fire_hell', center: [0, -250], weather: 'ash', envInteractionVi: 'Cầu treo bắc qua vực lửa với móc kéo cứu sinh' },
  { id: 'ter-14', nameVi: 'Miệng Núi Lửa Cổ Thần', mapId: 'fire_hell', center: [0, -640], weather: 'eclipse', envInteractionVi: 'Thiên thạch lửa rơi ngẫu nhiên phá hủy chỗ ẩn nấp' },
  { id: 'ter-15', nameVi: 'Quần Đảo Bay Không Trung', mapId: 'sky_island', center: [0, 120], weather: 'clear', envInteractionVi: 'Cầu gió nối các đảo bay cao hàng trăm mét' },
  { id: 'ter-16', nameVi: 'Tháp Mây Bất Tận', mapId: 'sky_island', center: [0, -260], weather: 'storm', envInteractionVi: 'Chiến đấu leo tầng thẳng đứng với luồng nâng thần tốc' },
  { id: 'ter-17', nameVi: 'Vực Không Gian Vỡ Vụn', mapId: 'sky_island', center: [620, -140], weather: 'eclipse', envInteractionVi: 'Cổng dịch chuyển tự động đưa tướng qua đảo đối diện' },
  { id: 'ter-18', nameVi: 'Đấu Trường Huyền Thoại', mapId: 'legend_arena', center: [0, 120], weather: 'clear', envInteractionVi: 'Sàn đấu đa tầng nâng hạ theo giai đoạn trận đấu' },
  { id: 'ter-19', nameVi: 'Bãi Kiếm Trăm Năm', mapId: 'legend_arena', center: [0, -250], weather: 'ash', envInteractionVi: 'Thanh thần kiếm cắm giữa đấu trường có thể nhặt buff' },
  { id: 'ter-20', nameVi: 'Thành Phố Tương Lai Tầng Cao', mapId: 'future_city', center: [0, 120], weather: 'storm', envInteractionVi: 'Chạy tường trên các tòa nhà chọc trời & bệ phóng laser' },
  { id: 'ter-21', nameVi: 'Đại Lộ Cao Tốc Cyber', mapId: 'future_city', center: [0, -260], weather: 'clear', envInteractionVi: 'Trượt tốc độ siêu thanh & chiến đấu trên xe thiết giáp' },
  { id: 'ter-22', nameVi: 'Lõi Lò Phản Ứng Plasma', mapId: 'future_city', center: [0, -650], weather: 'eclipse', envInteractionVi: 'Trọng lực đảo ngược mỗi 30 giây đẩy mọi tướng lên cao' },
  { id: 'ter-23', nameVi: 'Chiến Trường Quái Vật', mapId: 'monster_warzone', center: [0, 120], weather: 'ash', envInteractionVi: 'Động quái mở cổng liên tục sinh ra bầy quái vật mới' },
  { id: 'ter-24', nameVi: 'Đầm Lầy Độc Dược', mapId: 'monster_warzone', center: [-520, -160], weather: 'ash', envInteractionVi: 'Bào tử độc lan rộng buộc phải chiếm bệ lọc khí' },
  { id: 'ter-25', nameVi: 'Hang Rồng Cổ Đại', mapId: 'dragon_cave', center: [0, 120], weather: 'ash', envInteractionVi: 'Mạch nham thạch phát sáng & nhũ đá rơi gây choáng' },
  { id: 'ter-26', nameVi: 'Tổ Rồng Tam Đầu', mapId: 'dragon_cave', center: [0, -280], weather: 'eclipse', envInteractionVi: 'Trứng rồng nở thêm tiểu long bảo vệ khi bị tấn công' },
  { id: 'ter-27', nameVi: 'Vùng Đất Thần Linh', mapId: 'celestial_realm', center: [0, 120], weather: 'clear', envInteractionVi: 'Thánh đàn ánh sáng hồi phục liên tục cho phe chiếm giữ' },
  { id: 'ter-28', nameVi: 'Thiên Cung Cửu Tầng', mapId: 'celestial_realm', center: [0, -260], weather: 'clear', envInteractionVi: 'Hành lang mây vàng kết nối trực tiếp bằng dịch chuyển' },
  { id: 'ter-29', nameVi: 'Biển Sao Vô Tận', mapId: 'celestial_realm', center: [600, -140], weather: 'eclipse', envInteractionVi: 'Đi bộ trên mặt nước tinh tú phát sáng theo bước chân' },
  { id: 'ter-30', nameVi: 'Hành Lang Hỗn Mang', mapId: 'celestial_realm', center: [0, -680], weather: 'eclipse', envInteractionVi: 'Các quy tắc vật lý hoán đổi ngẫu nhiên giữa đất, nước và không' },
];

export const SCENARIO_ORGANIZATIONS: OrganizationModeSpec[] = [
  { id: 'ffa_chaos', labelVi: 'Hỗn Chiến Song Phe', playerScaleVi: '15 vs 15 Tướng Chủ Lực + 2 Boss Khổng Lồ', factionsRuleVi: 'Hai phe đối kháng trực diện trong khi 2 Boss Khổng Lồ tự do càn quét cả chiến trường', betrayalTimerSec: 60 },
  { id: 'all_vs_boss', labelVi: 'Song Phe Đại Chiến Song Boss', playerScaleVi: '15 vs 15 Tướng Chủ Lực + 2 Boss Khổng Lồ', factionsRuleVi: 'Hai phe 15 vs 15 vừa giao tranh tranh điểm vừa dồn hỏa lực hạ cặp 2 Boss Khổng Lồ', betrayalTimerSec: null },
  { id: 'two_faction_relic', labelVi: 'Song Phe Tranh Đoạt Thần Vật', playerScaleVi: '15 vs 15 Tướng Chủ Lực + 2 Boss Khổng Lồ', factionsRuleVi: 'Hai phe 15 vs 15 chạy đua chiếm Bảo Vật giữa vòng vây của 2 Boss Khổng Lồ', betrayalTimerSec: null },
  { id: 'three_faction_triad', labelVi: 'Song Phe & Thế Lực Boss', playerScaleVi: '15 vs 15 Tướng Chủ Lực + 2 Boss Khổng Lồ', factionsRuleVi: 'Thế chân vạc giữa 2 phe Tướng (15 vs 15) cùng cặp 2 Boss Khổng Lồ trấn giữ trung tâm', betrayalTimerSec: 75 },
  { id: 'siege_assault', labelVi: 'Công Thành Phá Cửa Quy Mô Lớn', playerScaleVi: '15 Công vs 15 Thủ + 2 Boss Khổng Lồ', factionsRuleVi: 'Phe công phá tường & lõi thành, phe thủ phản kích ngay giữa giao tranh với 2 Boss Khổng Lồ', betrayalTimerSec: null },
  { id: 'escort_convoy', labelVi: 'Hộ Tống Chiến Xa & Phục Kích', playerScaleVi: '15 Hộ Tống vs 15 Đánh Chặn + 2 Boss', factionsRuleVi: 'Một phe hộ tống Chiến Xa Ngọc Thần qua 3 chặng, phe kia chặn đường giữa 2 Boss Khổng Lồ', betrayalTimerSec: null },
  { id: 'wave_defense', labelVi: 'Phòng Thủ Làn Sóng Xâm Lăng', playerScaleVi: '15 vs 15 Tướng Chủ Lực + 2 Boss Khổng Lồ', factionsRuleVi: 'Hai phe giành quyền kiểm soát giữa các đợt quái xâm lăng và 2 Boss Khổng Lồ hồi sinh mỗi 30 giây', betrayalTimerSec: null },
  { id: 'arena_tournament', labelVi: 'Đại Hội Võ Lâm Song Phe', playerScaleVi: '15 vs 15 Võ Sĩ + 2 Boss Khổng Lồ', factionsRuleVi: 'Song phe 15 vs 15 quyết đấu liên hoàn dưới áp lực của 2 Boss Khổng Lồ xuất trận ngay từ đầu', betrayalTimerSec: null },
  { id: 'alliance_betrayal', labelVi: 'Liên Minh Phản Bội Nửa Trận', playerScaleVi: '15 vs 15 Tướng Chủ Lực + 2 Boss Khổng Lồ', factionsRuleVi: 'Nửa đầu tranh giành Boss, giữa trận kích hoạt biến cố xoay chuyển cục diện 2 phe', betrayalTimerSec: 55 },
  { id: 'zone_domination', labelVi: 'Chiến Tranh Đa Trụ & Mạch Năng Lượng', playerScaleVi: '15 vs 15 Tướng Chủ Lực + 2 Boss Khổng Lồ', factionsRuleVi: 'Chiếm giữ đồng thời các Trụ Cổ Ngữ trong khi 2 Boss Khổng Lồ liên tục càn quét bản đồ', betrayalTimerSec: null },
];

export const SCENARIO_MOVEMENTS: MovementModeSpec[] = [
  { id: 'mov-aerial', labelVi: 'Không Chiến Toàn Phần', locomotionRuleVi: 'Ưu tiên bay lượn, không chiến tầng cao & lao bổ kích nổ (Phím Z / Ctrl)' },
  { id: 'mov-water', labelVi: 'Đạp Sóng Lướt Nước', locomotionRuleVi: 'Di chuyển siêu tốc trên mặt nước, lướt sóng né đòn và tung chiêu trên mặt hồ' },
  { id: 'mov-wallrun', labelVi: 'Chạy Tường Công Thành', locomotionRuleVi: 'Leo chạy dọc tường thành và vách đá để đánh úp cung thủ từ trên cao' },
  { id: 'mov-teleport', labelVi: 'Dịch Chuyển Phục Kích', locomotionRuleVi: 'Giảm 50% hồi chiêu Dịch Chuyển (Phím G), luồn ra sau lưng đội hình địch' },
  { id: 'mov-lowgrav', labelVi: 'Khinh Công Trọng Lực Thấp', locomotionRuleVi: 'Nhảy ba tầng siêu cao & treo mình trên không thi triển liên hoàn chiêu' },
  { id: 'mov-pursuit', labelVi: 'Truy Đuổi Siêu Tốc', locomotionRuleVi: 'Tăng +40% tốc độ truy kích mục tiêu mang bảo vật (Phím Y)' },
  { id: 'mov-grapple', labelVi: 'Móc Kéo Vượt Vực', locomotionRuleVi: 'Dùng móc kéo di chuyển xuyên các cột đá & đảo bay với độ linh hoạt tối đa (Phím C)' },
  { id: 'mov-tornado', labelVi: 'Cưỡi Luồng Gió Xoáy', locomotionRuleVi: 'Tận dụng cột gió tự nhiên bứt tốc và xoáy bay lượn giữa chiến trường' },
  { id: 'mov-stealth', labelVi: 'Ẩn Thân Đột Kích', locomotionRuleVi: 'Che giấu tung tích trong sương mù để cướp điểm hoặc ám sát tướng chỉ huy' },
  { id: 'mov-march', labelVi: 'Hành Quân Thiết Giáp', locomotionRuleVi: 'Trượt càn lướt phá vỡ hàng rào vật cản & hất tung đội hình địch (Phím X)' },
  { id: 'mov-portal', labelVi: 'Xuyên Cổng Đa Tuyến', locomotionRuleVi: 'Nhảy qua cổng không gian chuyển nhanh giữa 3 điểm nóng chiến trường' },
  { id: 'mov-meteor', labelVi: 'Đổ Bộ Thiên Thạch', locomotionRuleVi: 'Nhảy vọt lên tầng mây và lao xuống như sao băng mở màn giao tranh (Phím N)' },
];

export const SCENARIO_OBJECTIVES: ObjectiveModeSpec[] = [
  { id: 'obj-pillars', kind: 'capture_pillars', labelVi: 'Chiếm & Giữ 3 Trụ Cổ Ngữ', winConditionVi: 'Đứng trong vùng 3 Trụ Năng Lượng đạt 100% cộng hưởng trước khi hết giờ', targetCount: 3 },
  { id: 'obj-boss', kind: 'slay_boss', labelVi: 'Hạ Gục Boss Huyền Thoại 3 Giai Đoạn', winConditionVi: 'Tiêu diệt hoàn toàn Boss Thức Tỉnh đang hoành hành tại tâm chiến trường', targetCount: 1 },
  { id: 'obj-siege', kind: 'siege_cores', labelVi: 'Phá Hủy 3 Lõi Pháo Đài', winConditionVi: 'Phá vỡ cả 3 Lõi Năng Lượng phòng thủ của thành trì đối phương', targetCount: 3 },
  { id: 'obj-escort', kind: 'escort_core', labelVi: 'Hộ Tống Ngọc Thần Về Đàn Tế', winConditionVi: 'Bảo vệ Hạt Nhân Di Động tiến an toàn tới điểm đích trên bản đồ', targetCount: 1 },
  { id: 'obj-waves', kind: 'hunt_waves', labelVi: 'Tiêu Diệt Quân Đoàn Quái Dị', winConditionVi: 'Đánh bại đủ số lượng quân đoàn xâm lăng & thủ lĩnh quái vật', targetCount: 12 },
  { id: 'obj-relic', kind: 'relic_capture', labelVi: 'Tranh Đoạt Bảo Vật Trung Tâm', winConditionVi: 'Chiếm giữ Thần Vật xuất hiện ngẫu nhiên giữa giao tranh ác liệt', targetCount: 2 },
  { id: 'obj-seals', kind: 'capture_pillars', labelVi: 'Giải Ấn 3 Phong Ấn Cổ Thần', winConditionVi: 'Kích hoạt 3 phong ấn xoay vòng quanh bản đồ để làm suy yếu Boss', targetCount: 3 },
  { id: 'obj-towers', kind: 'siege_cores', labelVi: 'Đánh Sập 4 Tháp Pháo Hạng Nặng', winConditionVi: 'Phá hủy các tháp hỏa lực khống chế chiến trường', targetCount: 4 },
  { id: 'obj-guardian', kind: 'slay_boss', labelVi: 'Thanh Tẩy Thần Thú Bị Tha Hóa', winConditionVi: 'Đánh bại Thần Thú cuồng nộ qua cả 3 giai đoạn biến hình', targetCount: 1 },
  { id: 'obj-crystal', kind: 'relic_capture', labelVi: 'Thu Thập Tinh Thể Hỗn Mang', winConditionVi: 'Thu hồi tinh thể năng lượng rơi ra từ vết nứt không gian', targetCount: 3 },
];

export const SCENARIO_TWISTS: TwistEventSpec[] = [
  { id: 'tw-eclipse', labelVi: 'Nhật Thực Cuồng Nộ', effectVi: 'Mặt trời tối sầm, toàn chiến trường tăng +35% sát thương ở nửa sau trận', triggerAtPct: 50 },
  { id: 'tw-boss-ambush', labelVi: 'Boss Bất Ngờ Đổ Bộ', effectVi: 'Một Cổ Thần thứ cấp xuất hiện giữa điểm nóng tấn công cả hai phe', triggerAtPct: 45 },
  { id: 'tw-storm', labelVi: 'Siêu Bão Sấm Sét', effectVi: 'Sấm sét liên hoàn giáng xuống chiến trường đẩy lùi tướng đứng cụm', triggerAtPct: 55 },
  { id: 'tw-betrayal', labelVi: 'Tan Rã Liên Minh', effectVi: 'Bảo vật xuất hiện khiến đồng minh tạm thời có thể công kích lẫn nhau', triggerAtPct: 60 },
  { id: 'tw-meteor', labelVi: 'Mưa Thiên Thạch Phá Địa Hình', effectVi: 'Thiên thạch rơi liên tiếp tạo sóng xung kích khắp bản đồ', triggerAtPct: 40 },
  { id: 'tw-gravity', labelVi: 'Đảo Ngược Trọng Lực', effectVi: 'Lực hấp dẫn suy giảm cho phép toàn quân nhảy vọt không chiến', triggerAtPct: 50 },
  { id: 'tw-enrage', labelVi: 'Thức Tỉnh Tuyệt Đối', effectVi: 'Boss và quân đoàn tinh nhuệ đồng loạt bước vào trạng thái Cuồng Nộ', triggerAtPct: 65 },
  { id: 'tw-portal', labelVi: 'Vết Nứt Hư Không Mở Rộng', effectVi: 'Cổng không gian mở ra triệu hồi quân tiếp viện tinh nhuệ', triggerAtPct: 35 },
];

function build1000Scenarios(): ScenarioDefinition[] {
  const scenarios: ScenarioDefinition[] = [];
  const usedSignatures = new Set<string>();

  const T = SCENARIO_TERRAINS.length; // 30
  const O = SCENARIO_ORGANIZATIONS.length; // 10
  const M = SCENARIO_MOVEMENTS.length; // 12
  const B = SCENARIO_OBJECTIVES.length; // 10
  const W = SCENARIO_TWISTS.length; // 8

  for (let i = 0; i < 1000; i++) {
    // Bijective mixed-radix walk over 30 x 10 x 12 x 10 ensures 1000 strictly unique gameplay tuples!
    let tIdx = i % T;
    let oIdx = Math.floor(i / T) % O;
    let mIdx = (Math.floor(i / (T * O)) + i * 7) % M;
    let bIdx = (i + oIdx * 3 + Math.floor(i / 36)) % B;
    const wIdx = (i * 5 + mIdx) % W;

    let sig = `${tIdx}|${oIdx}|${mIdx}|${bIdx}`;
    let guard = 0;
    while (usedSignatures.has(sig) && guard < 200) {
      bIdx = (bIdx + 1) % B;
      if (bIdx === 0) mIdx = (mIdx + 1) % M;
      sig = `${tIdx}|${oIdx}|${mIdx}|${bIdx}`;
      guard++;
    }
    usedSignatures.add(sig);

    const terrain = SCENARIO_TERRAINS[tIdx];
    const org = SCENARIO_ORGANIZATIONS[oIdx];
    const mov = SCENARIO_MOVEMENTS[mIdx];
    const obj = SCENARIO_OBJECTIVES[bIdx];
    const twist = SCENARIO_TWISTS[wIdx];
    const boss = BOSS_DATABASE[(i * 11 + oIdx * 3) % BOSS_DATABASE.length];
    let secondBossIdx = (i * 11 + oIdx * 3 + 37) % BOSS_DATABASE.length;
    if (BOSS_DATABASE[secondBossIdx].id === boss.id) {
      secondBossIdx = (secondBossIdx + 1) % BOSS_DATABASE.length;
    }
    const secondBoss = BOSS_DATABASE[secondBossIdx];

    const num = String(i + 1).padStart(4, '0');
    const title = `Chiến Dịch #${i + 1}: ${obj.labelVi} tại ${terrain.nameVi}`;

    const wallFirstSiege =
      org.id === 'siege_assault' ||
      org.id === 'wave_defense' ||
      obj.kind === 'siege_cores' ||
      i % 3 === 0;

    scenarios.push({
      id: `SCN-${num}`,
      index: i + 1,
      title,
      category: org.id,
      categoryLabel: org.labelVi,
      terrain,
      organization: org,
      movementMode: mov,
      objective: obj,
      twistEvent: twist,
      featuredBossId: boss.id,
      featuredBossName: boss.name,
      secondBossId: secondBoss.id,
      secondBossName: secondBoss.name,
      playerCountLabel: org.playerScaleVi,
      durationSec: 600,
      rewardGold: 320 + (i % 10) * 65,
      rewardEssence: 1 + (i % 4),
      missionsCount: MISSIONS_PER_SCENARIO,
      wallFirstSiege,
      gameplaySignature: sig,
      flowSummaryVi: [
        wallFirstSiege
          ? `1. Xuất trận ngay tại ${terrain.nameVi} cùng Tường Thành tiền tuyến & cặp 2 Boss Khổng Lồ (${boss.name} & ${secondBoss.name}).`
          : `1. Khởi chiến ngay tại ${terrain.nameVi} cùng cặp 2 Boss Khổng Lồ (${boss.name} & ${secondBoss.name}).`,
        `2. Áp dụng lối di chuyển ${mov.labelVi}: ${mov.locomotionRuleVi}.`,
        `3. Quy tắc 2 phe (${org.playerScaleVi}): ${org.factionsRuleVi}.`,
        `4. Tự động chuyển sang kịch bản ngẫu nhiên mới sau mỗi 10 phút · Biến cố giữa trận (${twist.triggerAtPct}%): ${twist.labelVi}.`,
      ],
    });
  }

  return scenarios;
}

export const SCENARIO_DATABASE: ScenarioDefinition[] = build1000Scenarios();
export const SCENARIO_BY_ID: Record<string, ScenarioDefinition> = Object.fromEntries(
  SCENARIO_DATABASE.map((s) => [s.id, s]),
);

const MISSION_CACHE = new Map<string, ScenarioMissionStep[]>();

const MISSION_ACT_VERBS: Array<[string, string[]]> = [
  [
    'Hồi I · Khai Chiến Song Phe & Song Boss',
    ['Áp sát trung tâm giao tranh', 'Đánh phá tiền tuyến đối phương', 'Hạ quân tiên phong', 'Gây sát thương lên cặp Boss Khổng Lồ'],
  ],
  [
    'Hồi II · Đoạt Trụ & Truy Kích',
    ['Chiếm giữ Trụ Cổ Ngữ chiến lược', 'Tung đòn hất văng đối thủ hơn 20m', 'Truy đuổi đội hình đối phương', 'Cắt đứt tiếp viện ma thú'],
  ],
  [
    'Hồi III · Càn Quét Chiến Trường',
    ['Xuyên phá vòng vây 2 phe', 'Áp sát tranh đoạt mục tiêu chính', 'Phá vỡ đội hình pháp trận', 'Bảo vệ điểm nóng chiến lược'],
  ],
  [
    'Hồi IV · Áp Sát Lãnh Địa Song Boss',
    ['Đánh bại hộ vệ khổng lồ bảo kê Boss', 'Phá hủy lõi năng lượng hộ thể', 'Giải phong ấn chiến địa', 'Khống chế cặp 2 Boss Khổng Lồ'],
  ],
  [
    'Hồi V · Quyết Chiến Thiên Đỉnh',
    ['Hợp lực vây đánh song Boss', 'Né đòn càn quét & phản công liên hoàn', 'Kích nổ tuyệt kỹ 9 giai đoạn', 'Hạ gục cặp Boss hoàn tất chiến dịch'],
  ],
];

export function getScenarioMissions(scenarioId: string): ScenarioMissionStep[] {
  const cached = MISSION_CACHE.get(scenarioId);
  if (cached) return cached;
  const scn = SCENARIO_BY_ID[scenarioId] || SCENARIO_DATABASE[0];
  const list: ScenarioMissionStep[] = [];
  for (let m = 1; m <= MISSIONS_PER_SCENARIO; m++) {
    const actIdx = Math.min(4, Math.floor((m - 1) / 40));
    const [stageLabel, verbs] = MISSION_ACT_VERBS[actIdx];
    const verb = verbs[(m + scn.index) % verbs.length];
    const targetCount = m % 40 === 0 ? 1 : 3 + ((m + scn.index) % 8);
    list.push({
      missionNumber: m,
      stageLabel,
      titleVi: `Nhiệm vụ ${m}/${MISSIONS_PER_SCENARIO}: ${verb}`,
      objectiveVi:
        m <= 10 && scn.wallFirstSiege
          ? `Phá Tường Thành & giao chiến cặp Boss (${scn.featuredBossName} & ${scn.secondBossName}) tại ${scn.terrain.nameVi}`
          : `${verb} — đối đầu ${scn.featuredBossName} & ${scn.secondBossName} tại ${scn.terrain.nameVi}`,
      targetCount,
    });
  }
  MISSION_CACHE.set(scn.id, list);
  return list;
}
