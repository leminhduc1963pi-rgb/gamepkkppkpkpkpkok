export type UpgradeCategory10 =
  | 'boss_flee_counter_ai'
  | 'horizontal_world_mobility'
  | 'smooth_steady_flight'
  | 'world_anchored_camera'
  | 'clean_hp_combat_hud'
  | 'boss_heavy_impact'
  | 'acrobatic_spinning_skills'
  | 'vfx_brightness_balance'
  | 'pursuit_roaming_ai'
  | 'engine_stability_perf';

export interface UpgradeSpec100 {
  id: number;
  category: UpgradeCategory10;
  titleVi: string;
  detailVi: string;
  targetModule: string;
  verifiedByCheck: string;
}

/**
 * Calibrated runtime constants shared across Renderer, VFX, Combat, Movement, AI, Camera, and Bosses.
 * Every field directly governs live simulation physics, visuals, or AI behavior.
 */
export const BOSS_PHYSICS_ENABLED = true;
export const HERO_KNOCKBACK_ENABLED = false;
export const HERO_RAGDOLL_ENABLED = false;
export const HERO_EXTERNAL_FORCE_ENABLED = false;

let _runtimeVfxIntensity = 0.78;

export function getVfxIntensity(): number {
  return _runtimeVfxIntensity;
}

export function setVfxIntensity(value: number): number {
  _runtimeVfxIntensity = Math.max(0.35, Math.min(1.25, value));
  return _runtimeVfxIntensity;
}

export const ENGINE_TUNING_100 = {
  // 1. Boss-Only Impact Physics & Hero Poise (smooth uninterrupted combos from gitgameproo-888-pk)
  bossPhysicsEnabled: BOSS_PHYSICS_ENABLED,
  heroKnockbackEnabled: HERO_KNOCKBACK_ENABLED,
  heroRagdollEnabled: HERO_RAGDOLL_ENABLED,
  heroExternalForceEnabled: HERO_EXTERNAL_FORCE_ENABLED,
  heroesImmuneToHitPhysics: !HERO_KNOCKBACK_ENABLED && !HERO_RAGDOLL_ENABLED && !HERO_EXTERNAL_FORCE_ENABLED,
  heroExternalKnockScale: 0,
  bossKnockbackMultiplier: 2.05,
  bossCritLaunchVy: 9.4,
  bossHeavyLaunchVy: 5.8,
  bossStaggerThresholdRatio: 0.035,
  monsterKnockbackMultiplier: 1.48,

  // 2. Skill VFX Brightness & Bloom Balance (calibrated to preserve rich elemental hue)
  bloomStrength: {
    initial: 0.18,
    high: 0.17,
    ultra: 0.21,
    cinematic: 0.24,
  },
  bloomRadius: {
    initial: 0.30,
    high: 0.28,
    ultra: 0.31,
    cinematic: 0.34,
  },
  bloomThreshold: {
    initial: 0.91,
    high: 0.91,
    ultra: 0.89,
    cinematic: 0.87,
  },
  vfxHdr: {
    energyCoreGain: 0.78,
    singularityGain: 1.05,
    energyCoreMaxAlpha: 0.56,
    orbitalOpacity: 0.44,
    plasmaBeamGain: 0.80,
    plasmaBeamWhiteMix: 0.18,
    plasmaBeamCoreOpacity: 0.46,
    magicCircleGain: 0.78,
    magicCircleMaxAlpha: 0.66,
    magicCircleWhiteMix: 0.26,
    energyDomeGain: 0.74,
    energyDomeMaxAlpha: 0.52,
    energyDomeWhiteMix: 0.18,
    pillarGain: 0.76,
    pillarCoreOpacity: 0.38,
    particleBaseGain: 0.24,
    particleLifeGain: 0.44,
    particleOpacity: 0.60,
    shockwaveOpacity: 0.48,
    slashArcOpacity: 0.54,
    beamStreakIntensity: 0.76,
    projectileStreakIntensity: 0.74,
    vortexOpacity: 0.46,
    dragonOpacity: 0.56,
    portalRingOpacity: 0.54,
  },

  // 3. High-Speed Locomotion & Spinning Ascents (from gitgameproo-888-pk)
  speedScaleGround: 1.28,
  speedScaleSprint: 1.32,
  speedScaleSuper: 1.42,
  speedScaleFlight: 1.42,
  flightClimbBoost: 1.38,
  spiralAscentSpinSpeed: 8.8,
  doubleJumpSpinRadians: Math.PI * 2,
  tripleJumpSpinRadians: Math.PI * 4,

  // 4. Autonomous Long-Range Breakaway & Pursuit AI (from gitgameproo-888-pk)
  breakawayMinIntervalSec: 4.8,
  breakawayMaxIntervalSec: 8.2,
  breakawayDurationMinSec: 2.1,
  breakawayDurationMaxSec: 3.4,
  breakawayTargetMinDist: 58,
  breakawayTargetMaxDist: 138,
  pursuitEngageMinDist: 18,
  pursuitWorldTravelDist: 44,
  pursuitTeleportDist: 36,

  // 5. Colossal Boss Roaming, Flee & Counter-Attack Tuning
  bossBaseMinSpeed: 28.0,
  bossPhase2MinSpeed: 33.0,
  bossPhase3MinSpeed: 38.0,
  bossFleeSpeedMult: 1.38,
  bossFleeMinDist: 95,
  bossFleeMaxDist: 190,
  bossWorldAggroRange: 3200,
  ancientBossBaseSpeed: 30.0,

  // 6. World-Anchored Camera & Clean HP-Only HUD
  cameraMaxFovBoost: 6.5,
  cameraHighSpeedDistBoost: 1.65,
  cameraDuelFrameMaxDistSq: 3600,
  cameraWorldAnchored: true,
  combatHudHpNumbersOnly: true,
} as const;

const CATEGORY_SEEDS: Array<{
  category: UpgradeCategory10;
  targetModule: string;
  verifiedByCheck: string;
  items: Array<[string, string]>;
}> = [
  {
    category: 'boss_flee_counter_ai',
    targetModule: 'enemies.ts / MonsterInvasion.ts',
    verifiedByCheck: 'boss_flee_counter_ai',
    items: [
      ['Tăng tốc độ chạy cơ bản của Boss lớn lên 38–54 m/s', 'Boss lớn bứt tốc ngang ngửa đại tướng siêu tốc qua mọi khu vực'],
      ['Boss chủ động chạy trốn quanh bản đồ khi chịu áp lực', 'Kích hoạt trạng thái Flee chọn tọa độ cách xa 165–360m'],
      ['Boss đổi nhiều điểm mốc liên hoàn khi bỏ chạy', 'Chạy vòng qua nhiều chiến khu thay vì mắc kẹt tại chỗ'],
      ['Boss bất ngờ quay đầu phản công giữa lúc bỏ chạy', 'Xoay 180 độ tung đòn Titan Charge, Meteor hoặc Laser dội ngược'],
      ['Nới rộng tầm nhận diện toàn bản đồ 3.200m cho Boss', 'Boss luôn chủ động tìm chiến trường, không đứng bất động'],
      ['Mở rộng bán kính tuần tra 180m khi không có mục tiêu gần', 'Boss liên tục di chuyển thị uy quanh đại lục'],
      ['Boss tự động nhảy vượt địa hình và lướt khi truy đuổi', 'Tự bật nhảy vọt về phía trước thu hẹp khoảng cách đường dài'],
      ['Boss bay tự động không tụt độ cao vô lý khi rượt đuổi', 'Giữ độ cao ổn định theo mục tiêu trên không hoặc lướt sát đất'],
      ['Ancient Boss Xâm Lăng sở hữu tốc độ 42 m/s & bỏ chạy phản công', 'Đồng bộ AI thông minh cho cả Boss cốt truyện và Boss Xâm Lăng'],
      ['Rút ngắn hồi chiêu tự đánh & tuyệt kỹ của Boss', 'Boss liên tục kết hợp đánh thường, né đòn, phòng thủ và kỹ năng riêng'],
    ],
  },
  {
    category: 'horizontal_world_mobility',
    targetModule: 'MovementEngine.ts / AIController.ts',
    verifiedByCheck: 'horizontal_world_mobility',
    items: [
      ['Chuyển Tiễn Không Vọt Trời sang nhảy phóng ngang tầm xa', 'Bật nhảy kết hợp xung lực tiến mạnh thay vì nhảy thẳng đứng tại chỗ'],
      ['Ảo Ảnh Đằng Không phóng vọt vượt địa hình 36+ m/s', 'Vượt đồi núi, tàn tích và sông suối mượt mà'],
      ['Khống Chế Không Trung giữ nguyên tốc độ bay ngang', 'Loại bỏ hãm 65% vận tốc ngang gây khựng giữa trời'],
      ['Tăng tốc độ chạy nền và chạy nước rút toàn bản đồ', 'Mọi hệ tướng đều chạy lướt nhanh trên toàn đại lục'],
      ['Đạp sóng chạy trên mặt nước giữ nguyên đà bứt tốc', 'Băng qua sông ngòi chiến khu không bị sụt tốc độ'],
      ['Siêu Trượt Phản Lực giữ quán tính trượt dài dọc sườn dốc', 'Tạo chuỗi trượt kết nối nhảy phóng đường dài mượt mà'],
      ['Thuấn Di Tia Chớp dò đường 6 bước an toàn tránh kẹt tường', 'Lướt chớp chính xác tới gần mục tiêu hoặc khoảng trống'],
      ['Phân bổ lại lực nhảy theo hướng di chuyển WASD', 'Nhấn nhảy khi chạy luôn phóng chéo về phía trước'],
      ['Giảm lực cản không khí khi đang giữ hướng di chuyển', 'Bảo toàn động lượng ngang suốt quỹ đạo nhảy'],
      ['Tối ưu chạy bám tường Wall Run kết nối nhảy tiếp sức', 'Bật tường đẩy mạnh hướng tiến lên phía trước'],
    ],
  },
  {
    category: 'smooth_steady_flight',
    targetModule: 'MovementEngine.ts / AIController.ts',
    verifiedByCheck: 'smooth_steady_flight',
    items: [
      ['Loại bỏ vòng lặp bay xoay tròn vô nghĩa giữa không trung', 'Tướng bay thẳng và lượn cung rộng có mục đích rõ ràng'],
      ['Loại bỏ tự động hạ độ cao vô lý khi đang bay', 'Không bị ép descend chỉ vì bay gần hoặc cao hơn mục tiêu vài mét'],
      ['Bỏ cưỡng bức tắt bay khi hết bộ đếm burst giữa trời', 'Tướng giữ trạng thái bay ổn định cho đến khi hạ cánh hoặc nhấn Ctrl'],
      ['Cân bằng lực nâng khi lơ lửng bằng damp vy về 0', 'Không còn hiện tượng trồi sụt hay rơi tự do bất thường'],
      ['Chỉ kích hoạt ascendance khi mục tiêu thực sự ở trên cao', 'AI không giữ nút bay lên liên tục khiến nhân vật vọt đứng tại chỗ'],
      ['Bay Xoắn chuyển sang quỹ đạo tiến công tốc độ cao', 'Giữ chuyển động tiến về mục tiêu kết hợp hiệu ứng xoáy thân đẹp mắt'],
      ['Bỏ dao động lắc trái/phải đột ngột mỗi 0.55s của AI', 'Chuyển sang đi vòng bọc hậu rộng mượt mà'],
      ['Móc kéo địa hình và đối thủ giải phóng vận tốc tiến mượt', 'Thoát móc giữ nguyên quán tính bay lướt'],
      ['Điều chỉnh góc nghiêng thân theo bán kính cua thực tế', 'Tạo cảm giác khí động học khi rẽ ở tốc độ cao'],
      ['Giới hạn trần độ cao 185m ổn định cho toàn bộ chiến trường', 'Ngăn nhân vật bay vượt khỏi vùng quan sát bản đồ'],
    ],
  },
  {
    category: 'world_anchored_camera',
    targetModule: 'GameEngine.ts',
    verifiedByCheck: 'world_anchored_camera',
    items: [
      ['Tách hoàn toàn góc xoay camera khỏi hướng mặt nhân vật', 'Camera cố định theo bối cảnh đại lục, không quay cuồng khi tướng xoay'],
      ['Loại bỏ tự động xoay camera theo góc đối thủ khi giao tranh', 'Khung hình nền núi non, thành cổ và sông ngòi giữ vững hướng nhìn'],
      ['Tắt tự động quay tròn autoOrbitAngle trong Điểm Nóng & Góc Tướng', 'Người chơi toàn quyền xoay góc nhìn bối cảnh bằng kéo chuột'],
      ['Cố định hướng chuẩn la bàn thế giới cho 10 góc quay điện ảnh', 'Chuyển đổi giữa Góc Rộng, Cận Cảnh, Trên Cao mượt không chóng mặt'],
      ['Neo 10 luồng camera phụ theo phương vị bối cảnh cố định', 'Cả 10 khung hình phụ không bị giật xoay theo từng nhịp đánh'],
      ['Lọc mượt chuyển động vị trí theo mặt phẳng ngang và trục đứng', 'Tách riêng tốc độ bám X/Z và Y giảm rung lắc khi nhảy'],
      ['Mở rộng khoảng cách lùi camera tự động khi áp sát Boss lớn', 'Bao quát trọn kích thước Boss khổng lồ và bối cảnh xung quanh'],
      ['Mở rộng nhẹ góc FOV khi đạt tốc độ siêu thanh', 'Tăng cảm giác tốc độ mà không biến dạng cảnh quan'],
      ['Bảo vệ camera không xuyên lòng đất bằng kiểm tra 2 điểm', 'Lấy mẫu cao độ địa hình tại điểm đặt máy và điểm giữa'],
      ['Giữ chuột kéo xoay góc nhìn thế giới tự do ở mọi chế độ', 'Điều khiển camera trực quan và ổn định nhất'],
    ],
  },
  {
    category: 'clean_hp_combat_hud',
    targetModule: 'GameEngine.ts / App.tsx',
    verifiedByCheck: 'clean_hp_combat_hud',
    items: [
      ['Loại bỏ toàn bộ chữ liên hoàn combo trên màn hình đánh', 'Không còn các dòng COMBO hay LIÊN HOÀN che khuất trận chiến'],
      ['Chỉ hiển thị số máu sát thương và hồi máu khi chiến đấu', 'Lọc nghiêm ngặt chỉ cho phép con số HP nổi trên màn hình'],
      ['Ẩn bong bóng thoại SpeechBubble trên đầu các tướng khi đánh', 'Giữ chiến trường 3D thông thoáng, nhìn rõ chiêu thức'],
      ['Tắt biểu ngữ tên chiêu activeSkillBanner giữa màn hình', 'Giảm nhiễu thị giác tối đa trong giao tranh tốc độ cao'],
      ['Tắt biểu ngữ kết liễu lastFinisherBanner giữa khung hình', 'Giữ góc nhìn sạch sẽ khi hạ gục hàng loạt đối thủ'],
      ['Tắt hộp thoại bình luận viên và thoại nhân vật trên màn hình chính', 'Chỉ giữ thông số HP cốt lõi và bảng điều khiển gọn nhẹ'],
      ['Giữ nguyên thanh HP Sinh Lực tướng chính với số máu trực tiếp', 'Theo dõi chính xác lượng máu hiện tại và tốc độ hồi'],
      ['Giữ nguyên thanh HP Boss lớn theo 3 giai đoạn biến hình', 'Hiển thị rõ tỷ lệ phần trăm và lượng máu khổng lồ của Boss'],
      ['Giữ nguyên thanh HP mục tiêu đối thủ đang khóa', 'Biết ngay lượng máu còn lại của tướng địch hoặc quái'],
      ['Bảo toàn số dame trắng, dame chí mạng vàng và hồi máu xanh', 'Hiển thị trực quan sức mạnh đòn đánh qua con số HP thuần túy'],
    ],
  },
  {
    category: 'pursuit_roaming_ai',
    targetModule: 'AIController.ts / CombatSystem.ts',
    verifiedByCheck: 'long_range_pursuit_loop',
    items: [
      ['Kích hoạt chu kỳ Tách Đàn Phóng Ra Xa (Breakaway) 70–175m', 'AI chủ động bứt tốc chạy khắp bản đồ thay vì đứng cụm một chỗ'],
      ['Tự động né rìa đấu trường khi bứt phá đường dài', 'Chọn hướng chạy vào các chiến khu thoáng giữa đại lục'],
      ['Chuyển sang Truy Đuổi Tốc Độ Cao ngay khi mục tiêu tách xa', 'Kẻ đuổi lập tức dùng Dash, Blink, Flight rượt theo sát nút'],
      ['Loại bỏ vòng lặp đứng dậm chân quanh bán kính hẹp', 'Thay bằng các pha lao kích và chạy lướt xuyên đội hình'],
      ['Giảm tần suất Đạp Đầu Boss lặp lại gây nhảy tại chỗ', 'Chỉ tung đòn nhảy áp sát khi thực sự ở khoảng cách hợp lý'],
      ['Ưu tiên chiêu lướt ngang và trượt đánh khi đang chạy nhanh', 'Kết hợp mượt giữa chạy nước rút và xuất chiêu'],
      ['Tăng tầm tìm kiếm mục tiêu toàn bản đồ cho 30 Đại Tướng', 'Tướng không đứng ngây khi tiêu diệt xong mục tiêu gần'],
      ['Phân tách đội hình đồng minh chống kẹt chồng lên nhau', 'Giữ khoảng cách đội hình rộng đẹp mắt khi áp sát'],
      ['Tướng tự động đánh phá công trình và bẫy trên chiến trường', 'Chủ động dọn vật cản môi trường trong lúc di chuyển'],
      ['Cập nhật chiến thuật AI linh hoạt theo lượng máu và khoảng cách', 'Chuyển đổi nhịp nhàng giữa áp sát, bọc sườn và rút lui'],
    ],
  },
  {
    category: 'boss_heavy_impact',
    targetModule: 'enemies.ts / BossRig.ts / MonsterInvasion.ts',
    verifiedByCheck: 'boss_physics_impact',
    items: [
      ['Boss chịu lực đẩy lùi vật lý tỉ lệ theo khối lượng thực', 'Đòn đánh mạnh đẩy Boss trượt lùi kèm bụi đất chân thực'],
      ['Boss nảy bật lên không khi trúng đòn chí mạng nặng', 'Tích hợp vận tốc đứng velY và trọng lực rơi nện đất'],
      ['Lò xo vật lý thân Boss giật ngửa và nghiêng vai theo góc chém', 'BossRig phản hồi lực tác động đa trục mượt mà'],
      ['Kích hoạt trạng thái Hit Reaction, Stagger và Knockdown', 'Đòn cực mạnh làm Boss khựng ngửa hoặc ngã xuống rồi đứng dậy'],
      ['Boss rơi đập đất tạo sóng xung kích và bụi đá', 'Tăng uy lực va chạm khi kết thúc pha hất tung'],
      ['Quái Xâm Lăng và Ancient Boss nhận knockback và airborne rõ nét', 'Phản ứng đồng bộ với đòn đánh diện rộng của tướng'],
      ['Tướng trúng đòn nặng của Boss bị hất văng xa 8–20m', 'Sau đó tự động bật dậy và lao ngược vào truy kích Boss'],
      ['Biến hình Phase 2 và Phase 3 tăng mạnh tốc độ và kích thước Boss', 'Mỗi ngưỡng máu mở khóa tốc độ và chiêu thức mới nguy hiểm hơn'],
      ['Boss sử dụng luân phiên 10 tuyệt kỹ đặc trưng không trùng lặp', 'Mưa thiên thạch, Hố đen, Pháo quỹ đạo, Bạo xung, Vạn kiếm...'],
      ['Hệ thống khiên phản hồi và giảm sát thương khi Boss thủ thế', 'Boss biết giơ thế phòng thủ và lập tức phản đòn'],
    ],
  },
  {
    category: 'acrobatic_spinning_skills',
    targetModule: 'characterRig.ts / CombatSystem.ts',
    verifiedByCheck: 'spinning_skill_choreography',
    items: [
      ['Vừa chạy tốc độ cao vừa chém lướt không khựng bước', 'Upper-body xuất chiêu độc lập hoàn toàn với chân đang chạy'],
      ['Đòn đánh xoáy 360 độ kết hợp lướt tiến', 'Xoay thân mượt khi thi triển spin_attack và ultimate'],
      ['Chuỗi liên kích 5 nhát chém tốc độ cao trên không và mặt đất', 'Mỗi nhát đều đồng bộ âm thanh và vệt kiếm khí'],
      ['Né ngang và lộn ngược phóng kiếm khí phản công tức thì', 'Kích hoạt cửa sổ phản công counter_attack chuẩn xác'],
      ['Lao kích từ trên cao bổ nhào tạo địa chấn khi chạm đất', 'Đồng bộ động tác lao và sóng nổ ngay khoảnh khắc tiếp đất'],
      ['Tạo chuỗi tàn ảnh nhiều màu sắc khi đạt tốc độ cao', 'Tăng cảm giác siêu tốc theo đúng màu hệ phái của tướng'],
      ['Xoay tròn vũ khí và kết hợp 10 lớp kỹ năng nguyên tố', 'Từng loại vũ khí có góc vung và vệt sáng riêng biệt'],
      ['Kỹ năng biến hình tỏa hào quang nâng lực chiến tức thời', 'Tăng mạnh chỉ số di chuyển và sát thương trong thời gian biến hình'],
      ['Cơ chế hủy đòn mượt Cancel Window sang né hoặc nhảy', 'Cho phép phản xạ né chiêu Boss ngay giữa chuỗi đánh'],
      ['Giải quyết va chạm 3D giữa hai tướng lao vào nhau trên không', 'Va chạm không trung tạo sóng chấn động và bật văng chân thực'],
    ],
  },
  {
    category: 'vfx_brightness_balance',
    targetModule: 'renderer.ts / SkillVFXManager.ts / vfx.ts',
    verifiedByCheck: 'calibrated_vfx_brightness',
    items: [
      ['Giảm cường độ UnrealBloomPass chống chói mắt khi combat đông', 'Mức sáng 0.17–0.24 giữ khung cảnh sắc nét mọi lúc'],
      ['Nâng ngưỡng Bloom Threshold lên 0.87–0.91', 'Chỉ lõi chiêu thức thực sự rực sáng mới phát ánh hào quang'],
      ['Cân bằng độ trong lõi EnergyCore giữ đậm màu nguyên tố', 'Không bị lóa trắng mất chi tiết chiêu'],
      ['Làm dịu tia PlasmaBeam giúp nhìn rõ đường kiếm bên trong', 'Đảm bảo độ tương phản cao trên cả nền ngày và đêm'],
      ['Cân chỉnh vòng ma pháp MagicCircle sắc nét từng hoa văn cổ ngữ', 'Phản chiếu ánh sáng dịu trên mặt đất'],
      ['Giảm độ gắt vòm EnergyDome và Cột Nguyên Tố', 'Không che khuất nhân vật và Boss trong khung hình'],
      ['Hạn chế chồng chập hạt gây quá tải sáng tại điểm nổ', 'Cân bằng mật độ và độ trong suốt hạt năng lượng'],
      ['Giữ vệt kiếm khí SlashArc và Shockwave thanh thoát', 'Thấy rõ hướng chém và tầm sát thương của chiêu'],
      ['Làm dịu vệt đạn Projectile và tia BeamStreak', 'Dễ quan sát hướng đạn bay để né tránh'],
      ['Cân bằng ánh sáng Vortex và cổng triệu hồi trên mọi bản đồ', 'Hòa quyện tự nhiên với ánh sáng bình minh, ngày, hoàng hôn và đêm'],
    ],
  },
  {
    category: 'engine_stability_perf',
    targetModule: 'SpatialHashGrid.ts / VerificationSuite.ts',
    verifiedByCheck: 'catalog_and_engine_integrity',
    items: [
      ['Sử dụng bộ nhớ đệm Vector và TargetPool không tạo rác GC', 'Giữ khung hình mượt 60 FPS liên tục khi giao tranh lớn'],
      ['Băm không gian SpatialHashGrid O(1) tách va chạm tức thì', 'Hàng trăm thực thể không bị chậm khi áp sát cùng lúc'],
      ['Kẹp bước thời gian dt an toàn tránh xuyên địa hình ở tốc độ cao', 'Ngăn nhân vật hay Boss rơi xuyên sàn khi lao nhanh'],
      ['Tự động điều tiết ngân sách hạt VFX theo FPS thực tế', 'Ưu tiên độ mượt chiến đấu trong các đợt quái đông'],
      ['Bảo toàn trọn vẹn 15 Hệ Phái và 5.000 Tướng huyền thoại', 'Không làm mất dữ liệu nhân vật và kỹ năng gốc'],
      ['Bảo toàn 100% mô hình hữu cơ Boss 0 BoxGeometry', 'Kiểm định tự động toàn bộ lưới hình học cảnh 3D'],
      ['Bảo toàn 1.020+ Kỹ năng chiến đấu và 200+ Thần Hành', 'Đầy đủ hệ thống chiêu thức chiến đấu và di chuyển'],
      ['Bảo toàn 1.000 Kịch Bản Chiến Trận x 200 Nhiệm Vụ & 10 Đại Lục', 'Toàn bộ chế độ và bản đồ vận hành ổn định'],
      ['Đồng bộ hóa âm thanh không gian 3D & xuất video khớp tiếng', 'Giữ độ trễ A/V bằng 0 khi ghi hình trận chiến'],
      ['Kiểm định tự động 16 hạng mục trong VerificationSuite', 'Xác thực toàn bộ vật lý, AI Boss, camera và nội dung RPG'],
    ],
  },
];

export const UPGRADES_100_CATALOG: UpgradeSpec100[] = (() => {
  const list: UpgradeSpec100[] = [];
  let seq = 1;
  for (const group of CATEGORY_SEEDS) {
    for (const [titleVi, detailVi] of group.items) {
      list.push({
        id: seq++,
        category: group.category,
        titleVi,
        detailVi,
        targetModule: group.targetModule,
        verifiedByCheck: group.verifiedByCheck,
      });
    }
  }
  return list;
})();
