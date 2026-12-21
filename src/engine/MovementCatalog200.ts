import { HeroAnimState } from './characterRig';
import {
  ARCHETYPE_BY_ID,
  MOVEMENT_ARCHETYPES,
  MOVEMENT_CATEGORIES,
  MovementArchetypeId,
  MovementAudioKind,
  MovementBehaviorKind,
  MovementCategoryId,
  MovementRegistry,
  MovementSkillDefinition,
} from './MovementCore';

interface ArchetypeSkillFlavor {
  prefix: string;
  colors: [number, number, number];
  categoryNames: Record<MovementCategoryId, string>;
  categoryNotes: Record<MovementCategoryId, string>;
  speedBias: number;
  jumpBias: number;
  flightBias: number;
  impulseBias: number;
  cooldownBias: number;
}

const ARCHETYPE_FLAVORS: Record<MovementArchetypeId, ArchetypeSkillFlavor> = {
  SonicFlash: {
    prefix: 'Lôi Tốc',
    colors: [0x38bdf8, 0x0ea5e9, 0x7dd3fc],
    speedBias: 1.32,
    jumpBias: 1.05,
    flightBias: 1.0,
    impulseBias: 1.28,
    cooldownBias: 0.85,
    categoryNames: {
      super_speed: 'Âm Tốc Phá Giới',
      free_flight: 'Điện Quang Ngự Không',
      super_jump: 'Bộc Phá Thần Dược',
      parkour_master: 'Tia Chớp Vượt Chướng',
      teleport_dash: 'Lôi Ảnh Tức Biến',
      hyper_slide: 'Ma Sát Siêu Thanh',
      aerial_spin: 'Lốc Xoáy Tốc Độ',
      grappling_hook: 'Xích Lôi Kéo Bứt',
      lightning_dash: 'Thiên Lôi Nhất Thiểm',
      wall_run: 'Bích Hổ Điện Chạy',
      meteor_drop: 'Lôi Chùy Giáng Thế',
      hover_control: 'Từ Trường Tĩnh Lập',
      multi_jump: 'Tam Liên Lôi Bộ',
      water_run: 'Thủy Diện Siêu Thanh',
      spiral_flight: 'Đường Xoắn Ánh Sáng',
      hunter_pursuit: 'Truy Ảnh Bất Ly',
      aerial_chase: 'Không Trung Truy Kích',
      shadow_movement: 'Tàn Ảnh Đa Tầng',
      world_travel: 'Hành Tinh Lôi Đạo',
      god_movement: 'Cực Quang Thần Tốc',
    },
    categoryNotes: {
      super_speed: 'Bứt tốc gấp 2.4x kèm sóng âm đẩy lùi bụi và tạo 8 tàn ảnh liên hoàn',
      free_flight: 'Bay phản lực điện quang tốc độ cao, rẽ khí quyển cực gắt',
      super_jump: 'Bật chân dồn lực âm thanh vọt cao 18m trong chớp mắt',
      parkour_master: 'Nhảy qua chướng ngại vật không mất đà, tăng +35% tốc độ sau khi vượt',
      teleport_dash: 'Lướt cánh siêu thanh 28m với chuỗi tàn ảnh điện quang bám sát mục tiêu',
      hyper_slide: 'Trượt gầm thấp tốc độ cực đại, để lại vệt tia lửa xanh dài',
      aerial_spin: 'Xoay vòng trên không cắt gió đẩy thêm 10m tầm bay',
      grappling_hook: 'Bắn dây sét móc vào tháp hoặc mục tiêu rồi kéo vọt siêu nhanh',
      lightning_dash: 'Lướt sấm 3 đoạn liên tiếp bỏ qua lực cản không khí',
      wall_run: 'Chạy ngang & leo dọc vách đá/thành lũy với độ bám từ trường',
      meteor_drop: 'Lao thẳng từ không trung xuống gây chấn động sét bán kính 9m',
      hover_control: 'Đứng lơ lửng giữa trời bằng đệm từ trường, xoay 360° tự do',
      multi_jump: 'Kích hoạt chuỗi nhảy 3 tầng với sóng xung kích dưới đế giày',
      water_run: 'Lướt mặt nước ở vận tốc siêu thanh tạo bọt sóng hình chữ V',
      spiral_flight: 'Bay theo quỹ đạo xoắn ốc áp sát hoặc tránh đạn tầm xa',
      hunter_pursuit: 'Tự động khóa và dự đoán quỹ đạo mục tiêu ở vận tốc cực đại',
      aerial_chase: 'Truy đuổi đối thủ đang bay với cú tăng tốc trên không',
      shadow_movement: 'Bứt tốc tạt sườn kèm 4 dư ảnh điện quang đánh lạc hướng',
      world_travel: 'Mở tuyến siêu tốc vượt qua địa hình đồng bằng và sông suối',
      god_movement: 'Hóa thân Thần Tốc 14.5 giây (+6s): miễn giảm tốc, bay + lướt nước + tàn ảnh vô hạn',
    },
  },
  SkySeraph: {
    prefix: 'Thiên Dực',
    colors: [0xfef08a, 0xfacc15, 0xe0f2fe],
    speedBias: 1.05,
    jumpBias: 1.18,
    flightBias: 1.38,
    impulseBias: 1.08,
    cooldownBias: 0.92,
    categoryNames: {
      super_speed: 'Thánh Phong Tật Hành',
      free_flight: 'Lục Dực Thiên Tường',
      super_jump: 'Phượng Vũ Thăng Thiên',
      parkour_master: 'Linh Vũ Vượt Thành',
      teleport_dash: 'Quang Dực Thuấn Di',
      hyper_slide: 'Lướt Cánh Hào Quang',
      aerial_spin: 'Thiên Luân Phi Vũ',
      grappling_hook: 'Thánh Quang Liên Tỏa',
      lightning_dash: 'Bạch Quang Phá Không',
      wall_run: 'Ngự Khí Đạp Tường',
      meteor_drop: 'Thánh Kiếm Thiên Giáng',
      hover_control: 'Thiên Sứ Huyền Phù',
      multi_jump: 'Tam Điệp Linh Dực',
      water_run: 'Lăng Ba Thánh Bộ',
      spiral_flight: 'Thiên Long Bàn Toàn',
      hunter_pursuit: 'Thần Ưng Tỏa Định',
      aerial_chase: 'Chế Ngự Bầu Trời',
      shadow_movement: 'Quang Ảnh Hóa Thân',
      world_travel: 'Thiên Đạo Viễn Du',
      god_movement: 'Vĩnh Hằng Thiên Sứ',
    },
    categoryNotes: {
      super_speed: 'Lướt gió nhẹ bẫng với quầng hào quang vàng sau lưng',
      free_flight: 'Chế độ bay nhanh nhất game, leo cao cực nhanh và giảm tiêu hao lực cản',
      super_jump: 'Vỗ 6 cánh ánh sáng bật thẳng lên tầng mây',
      parkour_master: 'Đạp gió vượt tường thành với trọng lực giảm một nửa',
      teleport_dash: 'Vỗ cánh vàng lao vút đi 24m để lại mưa lông vũ hào quang',
      hyper_slide: 'Hạ thấp thân mình lướt trên đệm ánh sáng hoàng kim',
      aerial_spin: 'Xoay cánh tạo lốc ánh sáng nâng độ cao thêm 6m',
      grappling_hook: 'Phóng xích thánh quang kéo thân mình lên đỉnh tháp cao',
      lightning_dash: 'Lướt tia sáng xuyên qua chướng ngại vật',
      wall_run: 'Đạp nhẹ mặt tường như đi trên không khí',
      meteor_drop: 'Đâm thẳng từ độ cao 30m với quầng sáng thánh kiếm 10m',
      hover_control: 'Lơ lửng ổn định tuyệt đối để thi triển phép tầm xa trên không',
      multi_jump: 'Mỗi lần nhảy tạo vòng ma pháp vàng dưới chân',
      water_run: 'Lướt nhẹ trên mặt nước phát sáng từng bước chân',
      spiral_flight: 'Bay xoắn ốc 2 vòng rộng quanh bầu trời với vệt lông vũ',
      hunter_pursuit: 'Tự động sải cánh bám đuổi mục tiêu qua đồi núi',
      aerial_chase: 'Đánh chặn đối thủ trên cao với tốc độ khí động tối ưu',
      shadow_movement: 'Phân tách quang ảnh đánh lừa kẻ truy đuổi',
      world_travel: 'Lướt tầng khí quyển di chuyển giữa các đại chiến khu',
      god_movement: 'Kích hoạt Hào Quang Lục Dực: bay 1.5x, lơ lửng hoàn hảo, bước chân phát sáng',
    },
  },
  NinjaShinobi: {
    prefix: 'Ảnh Nhẫn',
    colors: [0xa855f7, 0x6366f1, 0xc084fc],
    speedBias: 1.24,
    jumpBias: 1.16,
    flightBias: 0.96,
    impulseBias: 1.18,
    cooldownBias: 0.82,
    categoryNames: {
      super_speed: 'Nhẫn Pháp Thuấn Bộ',
      free_flight: 'Phong Độn Khinh Công',
      super_jump: 'Hạc Đỉnh Đằng Không',
      parkour_master: 'Vô Ảnh Độn Tường',
      teleport_dash: 'Thế Thân Thuấn Ảnh',
      hyper_slide: 'Hạ Thân Đoạt Mệnh',
      aerial_spin: 'Liên Hoa Không Toàn',
      grappling_hook: 'Kunai Phi Tỏa',
      lightning_dash: 'Tử Lôi Ảnh Thiểm',
      wall_run: 'Bích Thượng Hành Tẩu',
      meteor_drop: 'Thiên Địa Liệt Trảm',
      hover_control: 'Vô Trọng Ám Độn',
      multi_jump: 'Tam Tầng Không Đạp',
      water_run: 'Thủy Thượng Phiêu',
      spiral_flight: 'Nhẫn Phong Toàn Lưu',
      hunter_pursuit: 'Ám Sát Truy Tung',
      aerial_chase: 'Phi Thiên Truy Sát',
      shadow_movement: 'Ảnh Phân Thân Hoán Vị',
      world_travel: 'Độn Thổ Thiên Lý',
      god_movement: 'Quỷ Thần Vô Hình',
    },
    categoryNotes: {
      super_speed: 'Chạy gập người kiểu Nhẫn Giả tốc độ cao với vệt khói tím',
      free_flight: 'Khinh công lướt gió giữ độ cao linh hoạt',
      super_jump: 'Bật nhảy cao nhẹ nhàng, dễ nối chuỗi chạy tường',
      parkour_master: 'Chuyên gia vượt vật cản — tự động leo & lộn nhào qua chướng ngại',
      teleport_dash: 'Lao vút tạt sườn ra sau lưng mục tiêu kèm bóng ảnh khói tím',
      hyper_slide: 'Trượt thấp né đòn tầm cao kèm phản lực chân',
      aerial_spin: 'Lộn nhào 360° liên tiếp giữa không trung để đổi hướng gắt',
      grappling_hook: 'Phóng dây móc Kunai kéo cực nhanh vào pháo đài hoặc kẻ địch',
      lightning_dash: 'Chớp tím cắt ngang đội hình địch trong 0.2 giây',
      wall_run: 'Chạy trên tường nhanh nhất và dài nhất, bật tường nhảy xa',
      meteor_drop: 'Lao cắm đầu xoáy lưỡi kiếm xuống đất làm văng mảnh đá',
      hover_control: 'Treo mình giữa không trung bằng dây tơ vô hình',
      multi_jump: 'Nhảy 3 tầng liên tiếp kết hợp lộn nhào mỗi nhịp',
      water_run: 'Thủy Thượng Phiêu chính tông — chạy trên sông không chìm',
      spiral_flight: 'Lao theo đường xoắn ốc nhiễu loạn tầm ngắm',
      hunter_pursuit: 'Bám sát mục tiêu bằng chạy tường, nhảy và lướt cánh tự động',
      aerial_chase: 'Đuổi theo trên không và chém xoáy ngang thân',
      shadow_movement: 'Tách 3 bóng ảnh sườn trái phải làm nhiễu hướng truy đuổi',
      world_travel: 'Lướt nhanh xuyên rừng rậm và di tích cổ đại',
      god_movement: 'Ẩn thân siêu tốc: di chuyển không ma sát, phân thân dày đặc',
    },
  },
  TitanColossus: {
    prefix: 'Cự Thần',
    colors: [0xf97316, 0xef4444, 0xfbbf24],
    speedBias: 0.94,
    jumpBias: 1.24,
    flightBias: 0.88,
    impulseBias: 1.35,
    cooldownBias: 1.05,
    categoryNames: {
      super_speed: 'Man Ngưu Xung Kích',
      free_flight: 'Nham Tương Phản Lực',
      super_jump: 'Sơn Băng Địa Liệt',
      parkour_master: 'Thiết Giáp Phá Chướng',
      teleport_dash: 'Chấn Địa Thuấn Xung',
      hyper_slide: 'Thiết Thân Trượt Bão',
      aerial_spin: 'Búa Tạ Không Toàn',
      grappling_hook: 'Thiết Xích Kéo Núi',
      lightning_dash: 'Nham Viêm Đột Phá',
      wall_run: 'Cự Lực Đạp Vách',
      meteor_drop: 'Thiên Thạch Hủy Diệt',
      hover_control: 'Trọng Lực Áp Đỉnh',
      multi_jump: 'Nhị Đoạn Chấn Không',
      water_run: 'Thiết Bộ Đạp Sóng',
      spiral_flight: 'Hỏa Long Toàn Kích',
      hunter_pursuit: 'Bất Khả Cản Phá',
      aerial_chase: 'Phi Thiên Nghiền Nát',
      shadow_movement: 'Chiến Hồn Phân Ảnh',
      world_travel: 'Đại Địa Bôn Đằng',
      god_movement: 'Bất Bại Chiến Thần',
    },
    categoryNotes: {
      super_speed: 'Húc tới như xe bọc thép với quán tính cực lớn và bụi đất mù mịt',
      free_flight: 'Đẩy lực nhiệt hạch bay lượn với giáp nặng',
      super_jump: 'Dậm nứt mặt đất bật nhảy cao 16m, tiếp đất tạo sóng chấn động',
      parkour_master: 'Lao vọt qua đá tảng và hàng rào kèm chấn lực',
      teleport_dash: 'Dậm chân tăng xung lực húc thẳng vào trước mặt kẻ thù',
      hyper_slide: 'Trượt bằng khiên/giáp vai gây nứt đất dọc đường trượt',
      aerial_spin: 'Xoay tròn thân thể như cơn lốc lửa khổng lồ',
      grappling_hook: 'Bắn xích sắt nặng kéo cả khối cơ thể lao tới như quả cầu phá thành',
      lightning_dash: 'Xung kích rực lửa hất văng kẻ cản đường',
      wall_run: 'Bám móng thép chạy dọc vách đá với âm thanh nứt vỡ',
      meteor_drop: 'Cú rơi mạnh nhất game — nổ tung bán kính 12m, rung lắc màn hình',
      hover_control: 'Giữ thăng bằng bằng luồng nhiệt bốc cháy dưới gót',
      multi_jump: 'Nhảy 2 tầng lực mạnh, mỗi bước đạp không khí nổ vang',
      water_run: 'Đập sóng nước tung bọt trắng xóa khi lao qua sông',
      spiral_flight: 'Xoắn ốc hỏa diễm lao vào trung tâm giao tranh',
      hunter_pursuit: 'Bám đuổi lì lợm không thể bị cản bởi địa hình dốc',
      aerial_chase: 'Phóng lên trời áp sát mục tiêu để giáng đòn rơi',
      shadow_movement: 'Triệu hồi bóng chiến hồn đỏ rực đánh lạc hướng',
      world_travel: 'Chạy đường dài với quán tính ổn định vượt qua mọi sườn đồi',
      god_movement: 'Thần Lực Bất Hoại: tăng tốc cực đại, miễn đẩy lùi, bước chân rạn đất',
    },
  },
  VoidWraith: {
    prefix: 'Hư Không',
    colors: [0xc084fc, 0x9333ea, 0x38bdf8],
    speedBias: 1.16,
    jumpBias: 1.1,
    flightBias: 1.15,
    impulseBias: 1.15,
    cooldownBias: 0.88,
    categoryNames: {
      super_speed: 'Ám Ảnh Xuyên Lưu',
      free_flight: 'Hư Vô Lơ Lửng',
      super_jump: 'Không Gian Bật Nhảy',
      parkour_master: 'Xuyên Thấu Vật Cản',
      teleport_dash: 'Vết Nứt Thứ Nguyên',
      hyper_slide: 'U Minh Trượt Ảnh',
      aerial_spin: 'Hắc Động Toàn Chuyển',
      grappling_hook: 'Xúc Tu Hư Không',
      lightning_dash: 'Tử Vong Thuấn Thiểm',
      wall_run: 'Ám Tường Bò Ngang',
      meteor_drop: 'Hắc Tinh Giáng Lâm',
      hover_control: 'Vô Trọng Tĩnh Tọa',
      multi_jump: 'Tam Trọng Không Giới',
      water_run: 'Hàn Băng Đạp Thủy',
      spiral_flight: 'Hư Không Mê Cung',
      hunter_pursuit: 'Săn Mồi Thứ Nguyên',
      aerial_chase: 'Ảo Ảnh Truy Không',
      shadow_movement: 'Vô Tận Ma Ảnh',
      world_travel: 'Cổng Hư Vô Viễn Hành',
      god_movement: 'Chúa Tể Hư Không',
    },
    categoryNotes: {
      super_speed: 'Lướt đi như làn sương tím, lực ma sát gần như bằng 0',
      free_flight: 'Trôi nổi tự do giữa không trung với quỹ đạo mượt như ma thuật',
      super_jump: 'Mở cổng nhỏ dưới chân đẩy thẳng lên trời cao',
      parkour_master: 'Nhảy lướt nhẹ qua chướng ngại với hiệu ứng mờ ảo',
      teleport_dash: 'Lướt cánh bóng tối tốc độ cao áp sát sườn địch 26m',
      hyper_slide: 'Hạ thấp thân trượt biến thành vệt khói đen tím',
      aerial_spin: 'Xoay vòng tạo lốc xoáy tím hút nhẹ bụi quanh thân',
      grappling_hook: 'Phóng sợi dây ám ảnh kéo bản thân bay xuyên thung lũng',
      lightning_dash: 'Lao thành 2 đường ziczac tím chớp nhoáng',
      wall_run: 'Chạy ngang trên thành lũy với bước chân nhẹ bẫng',
      meteor_drop: 'Rơi xuống như ngôi sao đen phát nổ sóng trọng lực tím',
      hover_control: 'Treo mình giữa trời giảm lực rơi xuống gần 0',
      multi_jump: 'Bước qua 3 bậc thang khí động trên bầu trời',
      water_run: 'Mặt nước đóng băng tím nhẹ dưới mỗi bước chạy',
      spiral_flight: 'Bay xoắn ốc uốn lượn khó nắm bắt',
      hunter_pursuit: 'Truy đuổi bằng chuỗi lướt cánh tốc độ cao nối tiếp nhau',
      aerial_chase: 'Áp sát trên không rồi tạt cánh vòng ra sau đối phương',
      shadow_movement: 'Lướt tạt sườn tốc độ cao kèm 3 bóng ảnh đánh lạc hướng',
      world_travel: 'Phi hành siêu tốc lướt dọc bản đồ chiến trường',
      god_movement: 'Hư Vô Đế Vương: lực nâng cánh tối đa, tốc độ ảo ảnh, né tránh tự động',
    },
  },
  DragonSovereign: {
    prefix: 'Long Thần',
    colors: [0xef4444, 0xf97316, 0xfacc15],
    speedBias: 1.12,
    jumpBias: 1.2,
    flightBias: 1.32,
    impulseBias: 1.25,
    cooldownBias: 0.95,
    categoryNames: {
      super_speed: 'Hỏa Long Tật Hành',
      free_flight: 'Cửu Tiêu Long Dực',
      super_jump: 'Long Đằng Hải Khiếu',
      parkour_master: 'Long Trảo Vượt Đỉnh',
      teleport_dash: 'Long Ảnh Xuyên Vân',
      hyper_slide: 'Xích Long Lướt Lửa',
      aerial_spin: 'Thần Long Bãi Vĩ',
      grappling_hook: 'Long Đuôi Kéo Không',
      lightning_dash: 'Viêm Long Nhất Kích',
      wall_run: 'Long Trảo Bám Tường',
      meteor_drop: 'Long Viêm Thiên Giáng',
      hover_control: 'Long Uy Ngự Khí',
      multi_jump: 'Long Bộ Liên Hoàn',
      water_run: 'Đạp Sóng Giao Long',
      spiral_flight: 'Thanh Long Bàn Toàn',
      hunter_pursuit: 'Long Hồn Tầm Địch',
      aerial_chase: 'Long Khiếu Không Chiến',
      shadow_movement: 'Long Ảnh Hóa Thân',
      world_travel: 'Du Long Khắp Cõi',
      god_movement: 'Chí Tôn Chân Long',
    },
    categoryNotes: {
      super_speed: 'Lướt nhanh để lại đường lửa rồng cháy rực sau lưng',
      free_flight: 'Cánh rồng tung bay tốc độ 33m/s cực kỳ uy lực',
      super_jump: 'Cú bật mạnh mẽ như rồng vút khỏi mặt biển',
      parkour_master: 'Bật tường và vượt đá với vệt lửa đỏ rực',
      teleport_dash: 'Hóa tia lửa rồng lao vụt qua khoảng cách 20m',
      hyper_slide: 'Trượt thấp bùng cháy mặt đất phía sau',
      aerial_spin: 'Xoay vòng trên không tạo vòng lửa bảo vệ',
      grappling_hook: 'Móc xích rồng kéo thân vọt thẳng lên pháo đài',
      lightning_dash: 'Lướt chớp lửa cực nhanh xuyên đội hình địch',
      wall_run: 'Cào lửa lên vách tường khi chạy ngang',
      meteor_drop: 'Lao xuống như thiên thạch rồng gây nứt đất dung nham',
      hover_control: 'Lơ lửng oai vệ trên không giữa luồng khí nóng',
      multi_jump: '3 tầng nhảy bùng nổ vòng lửa dưới chân',
      water_run: 'Chạy qua sông hồ làm bốc hơi nước thành sương trắng',
      spiral_flight: 'Bay xoắn ốc đặc trưng của Long Thần từ đất lên trời',
      hunter_pursuit: 'Đánh hơi truy đuổi kẻ thù xuyên lục địa',
      aerial_chase: 'Cuộc rượt đuổi trên không với vệt rồng đỏ rực',
      shadow_movement: 'Tách ra tàn ảnh rồng vàng đánh lạc hướng',
      world_travel: 'Bay hành trình đường dài tốc độ cao giữa 5 chiến khu',
      god_movement: 'Chân Long Thức Tỉnh: toàn bộ chiêu di chuyển tăng +40% lực đẩy',
    },
  },
  AetherMage: {
    prefix: 'Huyền Quang',
    colors: [0x22d3ee, 0x38bdf8, 0xe879f9],
    speedBias: 1.04,
    jumpBias: 1.08,
    flightBias: 1.22,
    impulseBias: 1.05,
    cooldownBias: 0.9,
    categoryNames: {
      super_speed: 'Phong Trận Gia Tốc',
      free_flight: 'Ngự Khí Phi Hành',
      super_jump: 'Phản Trọng Lực Trận',
      parkour_master: 'Linh Phù Vượt Địa',
      teleport_dash: 'Tinh Tú Thuấn Di',
      hyper_slide: 'Băng Tinh Trượt Tuyến',
      aerial_spin: 'Bát Quái Toàn Không',
      grappling_hook: 'Niệm Lực Dẫn Thân',
      lightning_dash: 'Quang Lôi Phù Bộ',
      wall_run: 'Trọng Lực Đảo Ngược',
      meteor_drop: 'Tinh Vẫn Trụy Địa',
      hover_control: 'Thiền Định Huyền Phù',
      multi_jump: 'Tam Tài Linh Bộ',
      water_run: 'Ngự Thủy Liên Hoa',
      spiral_flight: 'Thiên Cơ Loạn Vũ',
      hunter_pursuit: 'Truy Tung Pháp Trận',
      aerial_chase: 'Linh Hồn Đuổi Không',
      shadow_movement: 'Huyễn Ảnh Ma Pháp',
      world_travel: 'Truyền Tống Đại Địa',
      god_movement: 'Thần Thông Vô Ngại',
    },
    categoryNotes: {
      super_speed: 'Chân lướt trên mặt đất bằng vòng tròn ma pháp gia tốc',
      free_flight: 'Ngự kiếm / ngự khí bay lơ lửng không tiếng động',
      super_jump: 'Đảo ngược trọng lực tạm thời để bay vọt lên cao',
      parkour_master: 'Bậc thềm rune tự hiện dưới chân giúp vượt vật cản',
      teleport_dash: 'Lướt cánh linh quang bứt tốc 22m kèm vòng tròn ma pháp rực sáng',
      hyper_slide: 'Tạo đường băng tinh thể trượt siêu mượt',
      aerial_spin: 'Xoay vòng trên không phát sáng trận đồ bát quái',
      grappling_hook: 'Niệm lực kéo bản thân tới điểm định vị trên cao',
      lightning_dash: 'Hóa tia sáng xanh lướt xuyên trận địa',
      wall_run: 'Xoay trục trọng lực để chạy ngang trên vách tường',
      meteor_drop: 'Rơi từ trên trời kèm hào quang tinh tú nổ vòng tròn phép',
      hover_control: 'Lơ lửng cực kỳ lâu với độ trôi tối thiểu',
      multi_jump: 'Mỗi bước nhảy dẫm lên một phù văn xanh lơ',
      water_run: 'Hoa sen năng lượng nở dưới chân khi chạy qua sông',
      spiral_flight: 'Bay xoắn ốc vẽ quỹ đạo tinh tú trên bầu trời',
      hunter_pursuit: 'Pháp trận dẫn đường tự động bám đuổi mục tiêu',
      aerial_chase: 'Đuổi theo trên không bằng luồng khí huyền quang',
      shadow_movement: 'Lướt ngang phóng đại tàn ảnh ma pháp làm nhiễu địch',
      world_travel: 'Mở mạch phong lực phi hành tốc độ cao qua các vùng đất',
      god_movement: 'Pháp Thần Vô Cực: bay tự do + lơ lửng + lướt cánh hồi nhanh 50%',
    },
  },
  TempestRanger: {
    prefix: 'Phong Hành',
    colors: [0x34d399, 0x10b981, 0xa7f3d0],
    speedBias: 1.2,
    jumpBias: 1.18,
    flightBias: 1.12,
    impulseBias: 1.14,
    cooldownBias: 0.88,
    categoryNames: {
      super_speed: 'Cuồng Phong Tật Tẩu',
      free_flight: 'Dực Phong Tường Lượn',
      super_jump: 'Phong Tuyền Đẩy Cao',
      parkour_master: 'Sơn Lâm Kinh Tẩu',
      teleport_dash: 'Tật Phong Thuấn Ảnh',
      hyper_slide: 'Trượt Cỏ Thần Tốc',
      aerial_spin: 'Lốc Xoáy Nhào Lộn',
      grappling_hook: 'Tiễn Thừng Móc Kéo',
      lightning_dash: 'Thanh Phong Phá Trận',
      wall_run: 'Lâm Tùng Đạp Bích',
      meteor_drop: 'Ưng Kích Trường Không',
      hover_control: 'Cưỡi Gió Lơ Lửng',
      multi_jump: 'Tam Phong Liên Dược',
      water_run: 'Lướt Sóng Bích Lục',
      spiral_flight: 'Bão Tố Toàn Không',
      hunter_pursuit: 'Thợ Săn Bám Đuổi',
      aerial_chase: 'Ưng Nhãn Không Truy',
      shadow_movement: 'Lục Ảnh Mê Tông',
      world_travel: 'Vạn Dặm Phong Hành',
      god_movement: 'Phong Thần Tự Tại',
    },
    categoryNotes: {
      super_speed: 'Gió xoáy nâng gót chân tăng tốc độ chạy xuyên rừng',
      free_flight: 'Lướt gió linh hoạt, giữ đà cao khi rẽ góc rộng',
      super_jump: 'Lốc xoáy nhỏ dưới chân thổi bổng người lên 16m',
      parkour_master: 'Vượt thân cây, đá tảng và tường thành cực kỳ điêu luyện',
      teleport_dash: 'Lao theo tia gió cắt ngang 19m',
      hyper_slide: 'Trượt cỏ dài và bật dậy tốc độ cao ngay lập tức',
      aerial_spin: 'Nhào lộn bắn gió đổi hướng giữa không trung',
      grappling_hook: 'Bắn mũi tên buộc dây móc vào cành cao hoặc tháp canh',
      lightning_dash: 'Lướt ngang né đòn cận chiến với luồng gió xanh',
      wall_run: 'Đạp tường liên tiếp để đổi góc ngắm từ trên cao',
      meteor_drop: 'Bổ nhào từ không trung như chim ưng săn mồi',
      hover_control: 'Treo trên luồng khí đối lưu ổn định',
      multi_jump: '3 lần đạp gió liên tiếp trên không',
      water_run: 'Lướt nhanh trên mặt hồ nhờ đệm khí động học',
      spiral_flight: 'Xoay vòng theo luồng bão khi di chuyển trên cao',
      hunter_pursuit: 'Theo dấu con mồi qua địa hình rừng núi phức tạp',
      aerial_chase: 'Lượn vòng bám sát mục tiêu trên trời',
      shadow_movement: 'Tạo dư ảnh xanh lục đánh lạc hướng khi lộn né',
      world_travel: 'Lướt theo dòng gió mậu dịch vượt cả bản đồ',
      god_movement: 'Hóa thân Ngọn Gió Tự Do: tốc độ cực đại, nhảy không giới hạn đà',
    },
  },
  CyberGunner: {
    prefix: 'Phản Lực',
    colors: [0x60a5fa, 0x3b82f6, 0x38bdf8],
    speedBias: 1.15,
    jumpBias: 1.12,
    flightBias: 1.24,
    impulseBias: 1.2,
    cooldownBias: 0.9,
    categoryNames: {
      super_speed: 'Turbo Tăng Áp',
      free_flight: 'Jetpack Xung Lực',
      super_jump: 'Đẩy Thẳng Đứng Mk.V',
      parkour_master: 'Cơ Giáp Vượt Tường',
      teleport_dash: 'Dịch Chuyển Lượng Tử',
      hyper_slide: 'Trượt Ray Plasma',
      aerial_spin: 'Thùng Lăn Phản Lực',
      grappling_hook: 'Cáp Từ Kéo Siêu Tốc',
      lightning_dash: 'Xung Điện Đột Kích',
      wall_run: 'Giày Từ Chạy Tường',
      meteor_drop: 'Đầu Đạn Rơi Tự Do',
      hover_control: 'Ổn Định Đệm Đẩy',
      multi_jump: 'Phản Lực Đa Tầng',
      water_run: 'Đệm Khí Lướt Nước',
      spiral_flight: 'Tên Lửa Xoắn Ốc',
      hunter_pursuit: 'Radar Khóa Truy Kích',
      aerial_chase: 'Không Chiến Siêu Thanh',
      shadow_movement: 'Ảo Ảnh Hologram',
      world_travel: 'Siêu Thanh Hành Trình',
      god_movement: 'Overdrive Cơ Giáp Thần',
    },
    categoryNotes: {
      super_speed: 'Kích hoạt buồng đốt phụ ở giày, phóng vọt với luồng lửa xanh',
      free_flight: 'Jetpack 2 ống xả điều hướng 3 trục cực chuẩn xác',
      super_jump: 'Phóng tên lửa đẩy thẳng đứng lên nóc thành cổ',
      parkour_master: 'Hệ thống hỗ trợ tự bật qua vật cản không cần giảm tốc',
      teleport_dash: 'Đẩy phản lực cánh tăng tốc cực đại kèm nhiễu sóng điện từ xanh',
      hyper_slide: 'Bật trượt điện từ phát tia lửa xanh dọc mặt đất',
      aerial_spin: 'Barrel-roll trên không tránh đạn và tăng tốc ngang',
      grappling_hook: 'Móc cáp thép từ tính kéo với lực gia tốc 2.5G',
      lightning_dash: 'Bùng nổ xung điện đẩy ngang 18m tức thời',
      wall_run: 'Giày từ tính bám chặt mặt tường đứng để chạy ngang',
      meteor_drop: 'Chúi mũi tăng tốc động cơ lao xuống nổ sóng xung kích',
      hover_control: 'Phản lực hãm đứng yên giữa trời như trực thăng chiến đấu',
      multi_jump: '3 lần kích nổ phản lực đế giày giữa không trung',
      water_run: 'Thổi luồng khí phản lực nâng người lướt trên mặt sông',
      spiral_flight: 'Bay xoắn né tên lửa với vệt khói plasma xanh',
      hunter_pursuit: 'Radar tự động tính góc đón đầu mục tiêu đang chạy',
      aerial_chase: 'Đuổi bắt trên không bằng động cơ đốt sau',
      shadow_movement: 'Phát 3 ảnh hologram nhiễu loạn tầm nhìn đối phương',
      world_travel: 'Bật chế độ bay hành trình tốc độ cao xuyên đại lục',
      god_movement: 'Overdrive Tối Thượng: năng lượng vô hạn, tốc độ phản lực tối đa',
    },
  },
  GodEmperor: {
    prefix: 'Thần Đế',
    colors: [0xfacc15, 0xf59e0b, 0xfffbeb],
    speedBias: 1.26,
    jumpBias: 1.22,
    flightBias: 1.35,
    impulseBias: 1.3,
    cooldownBias: 0.86,
    categoryNames: {
      super_speed: 'Hoàng Kim Thần Bộ',
      free_flight: 'Ngự Thiên Đế Tọa',
      super_jump: 'Đăng Thiên Nhất Dược',
      parkour_master: 'Vô Ngại Thiên Hành',
      teleport_dash: 'Thần Ý Thuấn Biến',
      hyper_slide: 'Kim Quang Trượt Ảnh',
      aerial_spin: 'Nhật Luân Hộ Thể',
      grappling_hook: 'Thiên La Kim Tỏa',
      lightning_dash: 'Thiên Phạt Lôi Thiểm',
      wall_run: 'Đạp Tường Như Bình',
      meteor_drop: 'Đế Đô Thiên Giáng',
      hover_control: 'Chí Tôn Ngự Không',
      multi_jump: 'Cửu Thiên Đạp Bộ',
      water_run: 'Kim Liên Đạp Hải',
      spiral_flight: 'Thái Cực Long Toàn',
      hunter_pursuit: 'Thiên Nhãn Truy Sát',
      aerial_chase: 'Thiên Quân Không Truy',
      shadow_movement: 'Phân Thân Kim Quang',
      world_travel: 'Nhất Niệm Vạn Lý',
      god_movement: 'Thần Hành Vô Cực',
    },
    categoryNotes: {
      super_speed: 'Sải bước thần hành màu vàng rực, tốc độ tiệm cận ánh sáng',
      free_flight: 'Ngự không toàn năng cân bằng giữa tốc độ, leo cao và độ êm',
      super_jump: 'Nhảy vọt tầng mây để lại vòng pháp trận vàng dưới đất',
      parkour_master: 'Mọi chướng ngại đều trở thành bàn đạp bật lên cao',
      teleport_dash: 'Sải cánh hoàng kim bứt tốc 26m để lại hào quang vàng chói',
      hyper_slide: 'Trượt ánh kim đẩy văng sóng năng lượng hai bên',
      aerial_spin: 'Xoay vòng nhật luân vàng tạo xung lực bay tiếp',
      grappling_hook: 'Phóng dây xích ánh kim móc và kéo cả người tới mục tiêu',
      lightning_dash: 'Lướt sấm vàng rực chém tan màn sương chiến trường',
      wall_run: 'Bước đi thản nhiên trên mặt tường thẳng đứng',
      meteor_drop: 'Thiên Đế giáng lâm — chấn động vàng rực lan tỏa 11m',
      hover_control: 'Lơ lửng uy nghiêm như thần linh quan sát chiến địa',
      multi_jump: '3 lần bước trên đài sen vàng giữa không trung',
      water_run: 'Mỗi bước chân trên sông nở một vòng sóng vàng rực',
      spiral_flight: 'Bay xoắn ốc Thái Cực đẩy luồng khí vàng rực rỡ',
      hunter_pursuit: 'Thiên nhãn khóa chặt mục tiêu không thoát khỏi tầm đuổi',
      aerial_chase: 'Đuổi theo trên không kèm xoay vòng áp sát hoàn mỹ',
      shadow_movement: 'Lướt ngang tạo phân thân kim quang áp đảo tầm nhìn địch',
      world_travel: 'Phi hành siêu tốc qua khắp 5 chiến khu đại lục 7km',
      god_movement: 'Thần Hành Vô Cực: tối đa hóa mọi chỉ số vật lý trong 10 giây!',
    },
  },
};

const CATEGORY_TO_BEHAVIOR: Record<MovementCategoryId, MovementBehaviorKind> = {
  super_speed: 'speed_burst',
  free_flight: 'flight_toggle',
  super_jump: 'super_jump',
  parkour_master: 'parkour_vault',
  teleport_dash: 'teleport',
  hyper_slide: 'slide',
  aerial_spin: 'aerial_spin',
  grappling_hook: 'grapple',
  lightning_dash: 'lightning_dash',
  wall_run: 'wall_run',
  meteor_drop: 'meteor_drop',
  hover_control: 'hover',
  multi_jump: 'multi_jump',
  water_run: 'water_run',
  spiral_flight: 'spiral_flight',
  hunter_pursuit: 'pursuit_lock',
  aerial_chase: 'aerial_chase',
  shadow_movement: 'shadow_step',
  world_travel: 'world_travel',
  god_movement: 'god_mode',
};

const CATEGORY_TO_ANIM: Record<MovementCategoryId, HeroAnimState> = {
  super_speed: 'super_sprint',
  free_flight: 'fly',
  super_jump: 'takeoff',
  parkour_master: 'jump',
  teleport_dash: 'teleport',
  hyper_slide: 'slide',
  aerial_spin: 'aerial_spin',
  grappling_hook: 'grapple',
  lightning_dash: 'direction_cut',
  wall_run: 'wall_run',
  meteor_drop: 'dive',
  hover_control: 'hover',
  multi_jump: 'double_jump',
  water_run: 'water_run',
  spiral_flight: 'spiral_flight',
  hunter_pursuit: 'pursuit',
  aerial_chase: 'fly',
  shadow_movement: 'evasive',
  world_travel: 'super_sprint',
  god_movement: 'transform',
};

const CATEGORY_TO_AUDIO: Record<MovementCategoryId, MovementAudioKind> = {
  super_speed: 'sonic',
  free_flight: 'takeoff',
  super_jump: 'takeoff',
  parkour_master: 'land',
  teleport_dash: 'teleport',
  hyper_slide: 'slide',
  aerial_spin: 'spin',
  grappling_hook: 'grapple',
  lightning_dash: 'sonic',
  wall_run: 'land',
  meteor_drop: 'meteor',
  hover_control: 'flight',
  multi_jump: 'takeoff',
  water_run: 'water',
  spiral_flight: 'spin',
  hunter_pursuit: 'pursuit',
  aerial_chase: 'flight',
  shadow_movement: 'teleport',
  world_travel: 'sonic',
  god_movement: 'god',
};

const CATEGORY_COMBO_LINKS: Record<MovementCategoryId, { next: MovementCategoryId[]; label: string }> = {
  super_speed: { next: ['super_jump', 'hyper_slide', 'lightning_dash'], label: 'Sprint → Jump / Slide / Dash' },
  free_flight: { next: ['spiral_flight', 'lightning_dash', 'meteor_drop'], label: 'Flight → Spiral / Dash / Meteor' },
  super_jump: { next: ['multi_jump', 'free_flight', 'aerial_spin'], label: 'Jump → Multi Jump / Flight' },
  parkour_master: { next: ['wall_run', 'super_jump', 'hyper_slide'], label: 'Parkour → Wall Run / Jump' },
  teleport_dash: { next: ['aerial_spin', 'hunter_pursuit', 'meteor_drop'], label: 'Wing Dash → Aerial Attack / Chase' },
  hyper_slide: { next: ['super_speed', 'super_jump', 'lightning_dash'], label: 'Slide → Super Speed / Jump' },
  aerial_spin: { next: ['free_flight', 'meteor_drop', 'lightning_dash'], label: 'Spin → Flight / Meteor' },
  grappling_hook: { next: ['super_jump', 'free_flight', 'aerial_spin'], label: 'Grapple → Vault Jump / Flight' },
  lightning_dash: { next: ['super_speed', 'aerial_spin', 'teleport_dash'], label: 'Dash → Super Speed / Spin' },
  wall_run: { next: ['super_jump', 'free_flight', 'parkour_master'], label: 'Wall Run → Wall Jump / Flight' },
  meteor_drop: { next: ['super_speed', 'hyper_slide', 'super_jump'], label: 'Landing → Immediate Sprint' },
  hover_control: { next: ['lightning_dash', 'spiral_flight', 'meteor_drop'], label: 'Hover → Dash / Spiral' },
  multi_jump: { next: ['free_flight', 'aerial_spin', 'meteor_drop'], label: 'Triple Jump → Flight' },
  water_run: { next: ['super_jump', 'lightning_dash', 'free_flight'], label: 'Water Run → Jump / Dash' },
  spiral_flight: { next: ['meteor_drop', 'lightning_dash', 'aerial_chase'], label: 'Spiral → Meteor / Dash' },
  hunter_pursuit: { next: ['free_flight', 'teleport_dash', 'aerial_chase'], label: 'Pursuit → Flight / Wing Dash' },
  aerial_chase: { next: ['aerial_spin', 'meteor_drop', 'lightning_dash'], label: 'Aerial Chase → Spin / Dive' },
  shadow_movement: { next: ['teleport_dash', 'hunter_pursuit', 'hyper_slide'], label: 'Shadow → Wing Flank' },
  world_travel: { next: ['free_flight', 'meteor_drop', 'super_speed'], label: 'Continental Flight → Impact' },
  god_movement: { next: ['spiral_flight', 'meteor_drop', 'teleport_dash'], label: 'God Mode → Omni Combo' },
};

function buildMovementCatalog200(): MovementSkillDefinition[] {
  const list: MovementSkillDefinition[] = [];

  for (let aIdx = 0; aIdx < MOVEMENT_ARCHETYPES.length; aIdx++) {
    const arch = MOVEMENT_ARCHETYPES[aIdx];
    const flavor = ARCHETYPE_FLAVORS[arch.archetypeId];
    const archNum = String(aIdx + 1).padStart(2, '0');

    for (let cIdx = 0; cIdx < MOVEMENT_CATEGORIES.length; cIdx++) {
      const cat = MOVEMENT_CATEGORIES[cIdx];
      const catNum = String(cIdx + 1).padStart(2, '0');
      const behavior = CATEGORY_TO_BEHAVIOR[cat.id];

      // Tune genuine, distinct physics & timing numbers per category × archetype
      let speedMultiplier = 1.0;
      let impulseForward = 0;
      let impulseUp = 0;
      let duration = 2.4;
      let range = 18;
      let gravityOverride: number | null = null;
      let aoeImpactRadius = 0;
      let aoeDamageMult = 0;
      let cloneCount = 0;
      let spiralRadius = 0;
      let spiralRpm = 0;
      let afterimageInterval = 0.14;
      let cooldown = 3.0;
      let staminaCost = 14;

      switch (behavior) {
        case 'speed_burst':
          speedMultiplier = 1.95 * flavor.speedBias;
          impulseForward = 18 * flavor.impulseBias;
          duration = 4.6;
          afterimageInterval = 0.08;
          cooldown = 3.4 * flavor.cooldownBias;
          staminaCost = 16;
          break;
        case 'flight_toggle':
          speedMultiplier = 1.55 * flavor.flightBias;
          impulseUp = 15.5 * flavor.jumpBias;
          duration = 14.0;
          gravityOverride = 0;
          cooldown = 0.9;
          staminaCost = 6;
          break;
        case 'super_jump':
          speedMultiplier = 1.25;
          impulseForward = 13 * flavor.impulseBias;
          impulseUp = 26.0 * flavor.jumpBias;
          duration = 1.35;
          aoeImpactRadius = 4.8;
          aoeDamageMult = 0.45;
          cooldown = 2.4 * flavor.cooldownBias;
          staminaCost = 14;
          break;
        case 'parkour_vault':
          speedMultiplier = 1.48 * flavor.speedBias;
          impulseForward = 18 * flavor.impulseBias;
          impulseUp = 15.5 * flavor.jumpBias;
          duration = 3.5;
          gravityOverride = 0.6;
          cooldown = 2.2 * flavor.cooldownBias;
          staminaCost = 10;
          break;
        case 'teleport':
          speedMultiplier = 1.35;
          range = Math.round(38 * flavor.impulseBias);
          impulseForward = range;
          duration = 0.45;
          cloneCount = 3;
          aoeImpactRadius = 4.2;
          aoeDamageMult = 0.65;
          cooldown = 2.8 * flavor.cooldownBias;
          staminaCost = 18;
          break;
        case 'slide':
          speedMultiplier = 1.85 * flavor.speedBias;
          impulseForward = 26 * flavor.impulseBias;
          duration = 1.05;
          afterimageInterval = 0.07;
          cooldown = 1.9 * flavor.cooldownBias;
          staminaCost = 10;
          break;
        case 'aerial_spin':
          speedMultiplier = 1.45 * flavor.flightBias;
          impulseForward = 20 * flavor.impulseBias;
          impulseUp = 13.5 * flavor.jumpBias;
          duration = 1.25;
          spiralRadius = 3.2;
          spiralRpm = 3.4;
          aoeImpactRadius = 5.0;
          aoeDamageMult = 0.72;
          cooldown = 2.5 * flavor.cooldownBias;
          staminaCost = 14;
          break;
        case 'grapple':
          speedMultiplier = 1.85 * flavor.impulseBias;
          range = 75;
          impulseUp = 11.5 * flavor.jumpBias;
          duration = 1.0;
          cooldown = 2.8 * flavor.cooldownBias;
          staminaCost = 12;
          break;
        case 'lightning_dash':
          speedMultiplier = 2.35 * flavor.speedBias;
          impulseForward = 38 * flavor.impulseBias;
          duration = 0.48;
          afterimageInterval = 0.05;
          aoeImpactRadius = 3.6;
          aoeDamageMult = 0.55;
          cooldown = 1.75 * flavor.cooldownBias;
          staminaCost = 12;
          break;
        case 'wall_run':
          speedMultiplier = 1.62 * flavor.speedBias;
          impulseForward = 16;
          impulseUp = 6.5;
          duration = 4.2;
          gravityOverride = 0.14;
          cooldown = 2.1 * flavor.cooldownBias;
          staminaCost = 10;
          break;
        case 'meteor_drop':
          speedMultiplier = 1.3;
          impulseUp = 18.5;
          duration = 1.65;
          gravityOverride = 2.25;
          aoeImpactRadius = Math.round(10.0 * flavor.impulseBias);
          aoeDamageMult = 1.55;
          cooldown = 4.5 * flavor.cooldownBias;
          staminaCost = 22;
          break;
        case 'hover':
          speedMultiplier = 1.25 * flavor.flightBias;
          impulseUp = 6.5;
          duration = 5.5;
          gravityOverride = 0.04;
          cooldown = 2.4 * flavor.cooldownBias;
          staminaCost = 8;
          break;
        case 'multi_jump':
          speedMultiplier = 1.32 * flavor.jumpBias;
          impulseForward = 12;
          impulseUp = 18.5 * flavor.jumpBias;
          duration = 1.25;
          cooldown = 1.4 * flavor.cooldownBias;
          staminaCost = 8;
          break;
        case 'water_run':
          speedMultiplier = 1.82 * flavor.speedBias;
          impulseForward = 18;
          duration = 6.5;
          cooldown = 2.5 * flavor.cooldownBias;
          staminaCost = 10;
          break;
        case 'spiral_flight':
          speedMultiplier = 1.78 * flavor.flightBias;
          impulseForward = 24;
          impulseUp = 15.5 * flavor.flightBias;
          duration = 3.8;
          gravityOverride = 0;
          spiralRadius = 4.8 + (aIdx % 3) * 0.9;
          spiralRpm = 2.35 + (aIdx % 4) * 0.3;
          cooldown = 3.2 * flavor.cooldownBias;
          staminaCost = 16;
          break;
        case 'pursuit_lock':
          speedMultiplier = 1.85 * flavor.speedBias;
          range = 160;
          duration = 7.5;
          cooldown = 1.6;
          staminaCost = 8;
          break;
        case 'aerial_chase':
          speedMultiplier = 1.95 * flavor.flightBias;
          impulseUp = 15.5 * flavor.jumpBias;
          range = 160;
          duration = 5.5;
          gravityOverride = 0;
          cooldown = 2.6 * flavor.cooldownBias;
          staminaCost = 14;
          break;
        case 'shadow_step':
          speedMultiplier = 1.68 * flavor.speedBias;
          range = 36;
          duration = 5.0;
          cloneCount = 3 + (aIdx % 3);
          afterimageInterval = 0.06;
          cooldown = 3.0 * flavor.cooldownBias;
          staminaCost = 15;
          break;
        case 'world_travel':
          speedMultiplier = 2.65 * flavor.speedBias;
          impulseForward = 52;
          impulseUp = 18;
          range = 260;
          duration = 5.2;
          gravityOverride = 0.06;
          cooldown = 3.8 * flavor.cooldownBias;
          staminaCost = 18;
          break;
        case 'god_mode':
          speedMultiplier = 2.35 * Math.max(flavor.speedBias, flavor.flightBias);
          impulseForward = 28;
          impulseUp = 16;
          duration = 14.5;
          gravityOverride = 0;
          aoeImpactRadius = 7.5;
          aoeDamageMult = 1.1;
          cloneCount = 4;
          afterimageInterval = 0.05;
          cooldown = 8.0 * flavor.cooldownBias;
          staminaCost = 24;
          break;
      }

      const colorHex = flavor.colors[(cIdx + aIdx) % flavor.colors.length];
      const comboInfo = CATEGORY_COMBO_LINKS[cat.id];

      list.push({
        id: `MV-${archNum}-${catNum}`,
        archetypeId: arch.archetypeId,
        categoryId: cat.id,
        categoryIndex: cIdx,
        name: flavor.categoryNames[cat.id],
        description: `${flavor.prefix}: ${flavor.categoryNotes[cat.id]}`,
        behavior,
        animState: CATEGORY_TO_ANIM[cat.id],
        audioKind: CATEGORY_TO_AUDIO[cat.id],
        trailStyle: arch.trailStyle,
        vfxColorHex: colorHex,
        speedMultiplier: Number((speedMultiplier * 1.3).toFixed(2)),
        impulseForward: Math.round(impulseForward * 1.3 * 10) / 10,
        impulseUp: Math.round(impulseUp * 10) / 10,
        duration: Number(duration.toFixed(2)),
        range,
        gravityOverride,
        aoeImpactRadius,
        aoeDamageMult,
        cloneCount,
        spiralRadius: Number(spiralRadius.toFixed(2)),
        spiralRpm: Number(spiralRpm.toFixed(2)),
        afterimageInterval,
        cooldown: Math.max(0.3, Number((cooldown * 0.4).toFixed(2))),
        staminaCost,
        comboNext: comboInfo.next,
        comboLabel: comboInfo.label,
      });
    }
  }

  return list;
}

export const MOVEMENT_SKILLS_200: MovementSkillDefinition[] = buildMovementCatalog200();

export const MOVEMENT_SKILL_BY_ID: Record<string, MovementSkillDefinition> = Object.fromEntries(
  MOVEMENT_SKILLS_200.map((s) => [s.id, s]),
);

const SKILLS_BY_ARCHETYPE: Record<MovementArchetypeId, MovementSkillDefinition[]> = (() => {
  const map = {} as Record<MovementArchetypeId, MovementSkillDefinition[]>;
  for (const arch of MOVEMENT_ARCHETYPES) {
    map[arch.archetypeId] = MOVEMENT_SKILLS_200.filter((s) => s.archetypeId === arch.archetypeId);
  }
  return map;
})();

export function getMovementSkillsForArchetype(archetypeId: MovementArchetypeId): MovementSkillDefinition[] {
  const custom = MovementRegistry.getCustomSkills().filter((s) => s.archetypeId === archetypeId);
  const base = SKILLS_BY_ARCHETYPE[archetypeId] || SKILLS_BY_ARCHETYPE.SonicFlash;
  return custom.length > 0 ? [...base, ...custom] : base;
}

export function getMovementSkill(
  archetypeId: MovementArchetypeId,
  categoryIdOrIndex: MovementCategoryId | number,
): MovementSkillDefinition {
  const list = SKILLS_BY_ARCHETYPE[archetypeId] || SKILLS_BY_ARCHETYPE.SonicFlash;
  if (typeof categoryIdOrIndex === 'number') {
    return list[Math.max(0, Math.min(list.length - 1, categoryIdOrIndex))];
  }
  return list.find((s) => s.categoryId === categoryIdOrIndex) || list[0];
}

export function getAllMovementSkills(): MovementSkillDefinition[] {
  const custom = MovementRegistry.getCustomSkills();
  return custom.length > 0 ? [...MOVEMENT_SKILLS_200, ...custom] : MOVEMENT_SKILLS_200;
}

export function getArchetypeProfile(archetypeId: MovementArchetypeId) {
  return ARCHETYPE_BY_ID[archetypeId] || ARCHETYPE_BY_ID.SonicFlash;
}
