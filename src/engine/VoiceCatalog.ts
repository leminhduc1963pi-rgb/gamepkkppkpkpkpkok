import { VoiceProfile } from '../types/game';
import { BossDefinition } from './BossDatabase';
import { CharacterDefinition } from './CharacterDatabase';

export type CharacterVoiceGroupId =
  | 'young_male'
  | 'mature_male'
  | 'deep_male'
  | 'young_female'
  | 'mature_female'
  | 'warrior'
  | 'mage'
  | 'commander'
  | 'mysterious'
  | 'villain';

export type HeroVoiceEvent = 'spawn' | 'attack' | 'skill' | 'hit' | 'victory' | 'defeat';

export type BossVoiceArchetypeId =
  | 'fire_dragon'
  | 'ice_dragon'
  | 'titan'
  | 'sea_monster'
  | 'mech'
  | 'void_chaos';

export type BossVoiceEvent =
  | 'spawn'
  | 'detect'
  | 'engage'
  | 'skill'
  | 'heavy_hurt'
  | 'phase_change'
  | 'summon'
  | 'low_hp'
  | 'defeat';

export interface CharacterVoiceGroupSpec {
  id: CharacterVoiceGroupId;
  labelVi: string;
  basePitchHz: number;
  formant1Hz: number;
  formant2Hz: number;
  rate: number;
  timbre: 'bright' | 'warm' | 'dark' | 'raspy' | 'ethereal';
  legacyProfile: VoiceProfile;
  lines: Record<HeroVoiceEvent, string[]>;
}

export interface ResolvedHeroVoiceSpec {
  voiceId: string;
  group: CharacterVoiceGroupId;
  groupSpec: CharacterVoiceGroupSpec;
  pitchHz: number;
  formantScale: number;
  rate: number;
  legacyProfile: VoiceProfile;
}

export interface BossVoiceArchetypeSpec {
  id: BossVoiceArchetypeId;
  labelVi: string;
  subBassHz: number;
  growlHz: number;
  formantHz: number;
  cavernWet: number;
  iceShimmer: boolean;
  mechVocoder: boolean;
  lines: Record<BossVoiceEvent, string[]>;
}

export const CHARACTER_VOICE_GROUPS: Record<CharacterVoiceGroupId, CharacterVoiceGroupSpec> = {
  young_male: {
    id: 'young_male',
    labelVi: 'Nam Trẻ Nhiệt Huyết',
    basePitchHz: 182,
    formant1Hz: 620,
    formant2Hz: 1750,
    rate: 1.12,
    timbre: 'bright',
    legacyProfile: 'male',
    lines: {
      spawn: ['Thanh kiếm đã sẵn sàng! Xông lên!', 'Không lùi bước trước bất kỳ kẻ địch nào!'],
      attack: ['Đón chiêu này!', 'Chém phá phòng tuyến!'],
      skill: ['Khai phóng chân nguyên!', 'Tuyệt kỹ tốc chiến!'],
      hit: ['Ư... chưa đủ để hạ ta đâu!', 'Cứng đấy, nhưng ta vẫn đứng vững!'],
      victory: ['Chiến thắng thuộc về ý chí bất khuất!', 'Toàn quân tiến bước!'],
      defeat: ['Ta... sẽ trở lại mạnh hơn...'],
    },
  },
  mature_male: {
    id: 'mature_male',
    labelVi: 'Nam Trưởng Thành',
    basePitchHz: 146,
    formant1Hz: 540,
    formant2Hz: 1480,
    rate: 1.0,
    timbre: 'warm',
    legacyProfile: 'male',
    lines: {
      spawn: ['Giữ vững đội hình, trận chiến bắt đầu!', 'Ta nhận lệnh trấn giữ chiến trường này.'],
      attack: ['Nhát chém chuẩn xác!', 'Phá trận!'],
      skill: ['Khai mở linh lực cổ đại!', 'Một đòn định càn khôn!'],
      hit: ['Khá lắm... nhưng ngươi sơ hở rồi!', 'Lùi lại!'],
      victory: ['Đại cục đã định!', 'Vinh quang cho đồng đội!'],
      defeat: ['Hãy... giữ vững phòng tuyến...'],
    },
  },
  deep_male: {
    id: 'deep_male',
    labelVi: 'Nam Trầm Uy Nghi',
    basePitchHz: 108,
    formant1Hz: 430,
    formant2Hz: 1180,
    rate: 0.9,
    timbre: 'dark',
    legacyProfile: 'titan',
    lines: {
      spawn: ['Sấm rền đất chuyển — ta đã xuất thế!', 'Quỳ xuống trước uy thế của ta!'],
      attack: ['Nghiền nát!', 'Chịu đựng sức nặng của sơn hà đi!'],
      skill: ['Thiên địa cộng hưởng!', 'Bão tố hủy diệt giáng lâm!'],
      hit: ['Chỉ là vết xước!', 'Ngươi dám thách thức núi cao ư?'],
      victory: ['Kẻ cản đường đều đã hóa tro bụi.', 'Thiên hạ thái bình.'],
      defeat: ['Sức mạnh... dần tan biến...'],
    },
  },
  young_female: {
    id: 'young_female',
    labelVi: 'Nữ Trẻ Thanh Thoát',
    basePitchHz: 268,
    formant1Hz: 760,
    formant2Hz: 2150,
    rate: 1.14,
    timbre: 'bright',
    legacyProfile: 'female',
    lines: {
      spawn: ['Theo gió mà đi, chớp mắt đoạt hồn!', 'Đừng rời mắt, ta tới đây!'],
      attack: ['Xoẹt! Quá chậm rồi!', 'Vũ điệu lưỡi kiếm!'],
      skill: ['Ánh sao giáng thế!', 'Linh phong cuồng vũ!'],
      hit: ['Á! Ngươi sẽ phải trả giá!', 'May đấy, suýt trúng tim rồi!'],
      victory: ['Nhẹ nhàng và gọn gàng!', 'Không một vết xước!'],
      defeat: ['Không thể nào... tốc độ của ta...'],
    },
  },
  mature_female: {
    id: 'mature_female',
    labelVi: 'Nữ Trưởng Thành Cao Quý',
    basePitchHz: 226,
    formant1Hz: 680,
    formant2Hz: 1880,
    rate: 1.0,
    timbre: 'warm',
    legacyProfile: 'female',
    lines: {
      spawn: ['Vinh quang và danh dự dẫn lối cho ta.', 'Hãy chứng kiến kiếm ý của nữ tướng!'],
      attack: ['Chính xác tuyệt đối!', 'Thu kiếm!'],
      skill: ['Thánh quang trừng phạt!', 'Huyền băng kết giới mở ra!'],
      hit: ['Tưởng vậy là ngăn được ta sao?', 'Chuyển thế phản công!'],
      victory: ['Chiến trường đã yên bình trở lại.', 'Hãy ghi nhớ cái tên này.'],
      defeat: ['Xin lỗi... đồng đội...'],
    },
  },
  warrior: {
    id: 'warrior',
    labelVi: 'Chiến Binh Cuồng Nộ',
    basePitchHz: 124,
    formant1Hz: 490,
    formant2Hz: 1340,
    rate: 1.06,
    timbre: 'raspy',
    legacyProfile: 'titan',
    lines: {
      spawn: ['Máu sôi lên rồi! Kẻ nào muốn thử sức trước?', 'Chiến trường là nhà của ta!'],
      attack: ['Hú! Chém nát!', 'Xông thẳng vào trung tâm!'],
      skill: ['CUỒNG CHIẾN BÙNG NỔ!', 'Liệt địa trảm!'],
      hit: ['Haha! Càng đau càng hăng!', 'Đánh mạnh hơn nữa đi!'],
      victory: ['Còn ai đứng vững nữa không?!', 'Một trận đã đời!'],
      defeat: ['Hừ... trận đấu tuyệt vời...'],
    },
  },
  mage: {
    id: 'mage',
    labelVi: 'Pháp Sư Nguyên Tố',
    basePitchHz: 196,
    formant1Hz: 610,
    formant2Hz: 1790,
    rate: 0.96,
    timbre: 'ethereal',
    legacyProfile: 'elder',
    lines: {
      spawn: ['Các nguyên tố đang lắng nghe lời triệu hồi.', 'Ma lực đã tụ hội quanh chiến trường.'],
      attack: ['Phóng thích ma lực!', 'Ấn chú bùng phát!'],
      skill: ['Tinh tú hạ phàm, hủy diệt tất cả!', 'Pháp trận tối thượng khai mở!'],
      hit: ['Kết giới hộ thể hơi rung chuyển...', 'Đừng ngắt lời niệm chú của ta!'],
      victory: ['Trí tuệ và ma pháp luôn chiến thắng.', 'Thu hồi pháp trận.'],
      defeat: ['Ma lực... đã cạn kiệt...'],
    },
  },
  commander: {
    id: 'commander',
    labelVi: 'Đại Tướng Chỉ Huy',
    basePitchHz: 136,
    formant1Hz: 510,
    formant2Hz: 1420,
    rate: 1.02,
    timbre: 'warm',
    legacyProfile: 'male',
    lines: {
      spawn: ['Toàn quân nghe lệnh! Tổng tiến công!', 'Giữ chặt cánh trái, ta dẫn đầu mũi nhọn!'],
      attack: ['Phá vỡ phòng tuyến địch!', 'Tiến lên!'],
      skill: ['Hiệu lệnh thiên quân!', 'Hợp kích toàn lực!'],
      hit: ['Không được hoảng loạn! Giữ vị trí!', 'Chỉ huy không bao giờ gục ngã!'],
      victory: ['Chiến công hiển hách! Toàn quân khải hoàn!', 'Nhiệm vụ hoàn thành xuất sắc!'],
      defeat: ['Rút lui có trật tự... bảo toàn lực lượng...'],
    },
  },
  mysterious: {
    id: 'mysterious',
    labelVi: 'Bí Ẩn Hư Không',
    basePitchHz: 172,
    formant1Hz: 560,
    formant2Hz: 1620,
    rate: 0.92,
    timbre: 'ethereal',
    legacyProfile: 'assassin',
    lines: {
      spawn: ['Từ khe nứt thời không, ta bước ra...', 'Số mệnh của các ngươi đã được viết sẵn.'],
      attack: ['Bóng ảnh cắt ngang không gian!', 'Vô hình vô ảnh!'],
      skill: ['Thời gian ngưng đọng!', 'Hư vô thôn phệ!'],
      hit: ['Chỉ là ảo ảnh mà thôi...', 'Ngươi chạm vào hư không rồi.'],
      victory: ['Mọi âm thanh đều tan vào tĩnh lặng.', 'Kết cục tất yếu.'],
      defeat: ['Ta lại tan vào bóng tối...'],
    },
  },
  villain: {
    id: 'villain',
    labelVi: 'Ma Đạo Phản Diện',
    basePitchHz: 118,
    formant1Hz: 460,
    formant2Hz: 1290,
    rate: 0.94,
    timbre: 'raspy',
    legacyProfile: 'assassin',
    lines: {
      spawn: ['Hahaha! Thế giới này sắp chìm trong bóng tối!', 'Hãy run sợ trước sức mạnh hắc ám!'],
      attack: ['Chết đi!', 'Tuyệt vọng chưa?!'],
      skill: ['Ác mộng giáng trần!', 'Huyết tế hắc ám!'],
      hit: ['Kẻ hèn mọn dám đả thương ta?!', 'Ngươi sẽ hối hận!'],
      victory: ['Kẻ yếu chỉ đáng làm tro tàn!', 'Bóng tối thống trị tất cả!'],
      defeat: ['Không... ngọn lửa ánh sáng... sao có thể...'],
    },
  },
};

export const BOSS_VOICE_ARCHETYPES: Record<BossVoiceArchetypeId, BossVoiceArchetypeSpec> = {
  fire_dragon: {
    id: 'fire_dragon',
    labelVi: 'Long Thần Hủy Diệt (Gầm Rung Bass)',
    subBassHz: 48,
    growlHz: 86,
    formantHz: 340,
    cavernWet: 0.42,
    iceShimmer: false,
    mechVocoder: false,
    lines: {
      spawn: ['GÀOOOOO! Ngọn lửa vĩnh cửu thiêu rụi bầu trời!', 'Cổ Long đã thức giấc — lũ sâu kiến hãy quỳ xuống!'],
      detect: ['Mùi máu chiến binh... kẻ nào dám bước vào lãnh địa của ta?!'],
      engage: ['Đón nhận cơn thịnh nộ của Long Tộc!'],
      skill: ['LONG TỨC PHẦN THIÊN! Hóa tro hết đi!'],
      heavy_hurt: ['GRRRRAAHH!! Lũ phàm nhân đáng ghét!'],
      phase_change: ['TA THỨC TỈNH HUYẾT MẠCH THÁI CỔ! HỦY DIỆT TOÀN BỘ!'],
      summon: ['Hỡi các long hồn hãy trỗi dậy!'],
      low_hp: ['Ngọn lửa của ta... không thể tắt...!'],
      defeat: ['KHÔNGGGG... vương triều long tộc... sụp đổ...'],
    },
  },
  ice_dragon: {
    id: 'ice_dragon',
    labelVi: 'Băng Thú & Băng Long (Rít Pha Lê Lạnh)',
    subBassHz: 56,
    growlHz: 112,
    formantHz: 520,
    cavernWet: 0.48,
    iceShimmer: true,
    mechVocoder: false,
    lines: {
      spawn: ['Kỷ băng hà vĩnh cửu bắt đầu tại đây...', 'Mọi hơi ấm sẽ bị đóng băng mãi mãi.'],
      detect: ['Nhịp tim nóng hổi... ta sẽ làm nó ngừng đập.'],
      engage: ['Chào mừng tới vực thẳm tuyết trắng!'],
      skill: ['BÃO BĂNG VĨNH CỬU — ĐÓNG BĂNG KHÔNG GIAN!'],
      heavy_hurt: ['KRRRACK! Lớp giáp băng đang nứt...'],
      phase_change: ['TUYỆT ĐỐI KHÔNG ĐỘ KHAI MỞ! CẤM ĐỊA BĂNG GIÁ!'],
      summon: ['Trỗi dậy đi, những tinh linh băng tuyết!'],
      low_hp: ['Hơi lạnh... đang tan rã...'],
      defeat: ['Băng giá... tan thành sương mù...'],
    },
  },
  titan: {
    id: 'titan',
    labelVi: 'Titan Khổng Lồ (Vang Trầm Động Đất)',
    subBassHz: 38,
    growlHz: 68,
    formantHz: 260,
    cavernWet: 0.52,
    iceShimmer: false,
    mechVocoder: false,
    lines: {
      spawn: ['MẶT ĐẤT RUNG CHUYỂN! TITAN THÁI CỔ XUẤT TRẬN!', 'BƯỚC CHÂN CỦA TA LÀ ĐỊA CHẤN!'],
      detect: ['Những sinh linh bé nhỏ... ta đã thấy các ngươi.'],
      engage: ['Nếm thử nắm đấm dời non lấp biển!'],
      skill: ['THIÊN THẠCH SƠN HÀ — NGHIỀN NÁT ĐẠI ĐỊA!'],
      heavy_hurt: ['HƯỪỪ... CÚ ĐÁNH CŨNG CÓ LỰC ĐẤY!'],
      phase_change: ['LÕI TITAN BÙNG CHÁY! KHÔNG GÌ CÓ THỂ NGĂN CẢN!'],
      summon: ['Các hộ vệ nham thạch, đứng lên!'],
      low_hp: ['Núi cao... cũng sắp đổ... sao...'],
      defeat: ['ĐẠI ĐỊA... HÃY ĐÓN TA TRỞ VỀ...'],
    },
  },
  sea_monster: {
    id: 'sea_monster',
    labelVi: 'Thủy Quái & Thần Thú Biển Sâu',
    subBassHz: 44,
    growlHz: 94,
    formantHz: 390,
    cavernWet: 0.6,
    iceShimmer: true,
    mechVocoder: false,
    lines: {
      spawn: ['Biển sâu nổi giận! Vực thẳm trỗi dậy!', 'Sóng thần nuốt chửng mọi sinh linh!'],
      detect: ['Kẻ xâm phạm đại dương... đừng hòng thoát!'],
      engage: ['Cuốn vào xoáy nước tử thần đi!'],
      skill: ['ĐẠI HỒNG THỦY THÔN PHỆ!'],
      heavy_hurt: ['GROAAAR! Máu nhuộm đỏ sóng biển!'],
      phase_change: ['CƠN CUỒNG NỘ CỦA VỰC THẲM SÂU NHẤT!'],
      summon: ['Hải thú dưới đáy biển, nghe lệnh triệu hồi!'],
      low_hp: ['Thủy triều đang rút xuống...'],
      defeat: ['Trở về... lòng đại dương sâu thẳm...'],
    },
  },
  mech: {
    id: 'mech',
    labelVi: 'Cơ Giới Pháo Đài (Giọng Kim Loại Vocoder)',
    subBassHz: 60,
    growlHz: 135,
    formantHz: 620,
    cavernWet: 0.28,
    iceShimmer: false,
    mechVocoder: true,
    lines: {
      spawn: ['HỆ THỐNG CHIẾN ĐẤU TỐI THƯỢNG ĐÃ KÍCH HOẠT.', 'MỤC TIÊU: QUÉT SẠCH TOÀN BỘ CHIẾN TRƯỜNG.'],
      detect: ['ĐÃ KHÓA MỤC TIÊU. BẮT ĐẦU TÍNH TOÁN QUỸ ĐẠO TIÊU DIỆT.'],
      engage: ['KHAI HỎA TOÀN LỰC.'],
      skill: ['PHÁO QUỸ ĐẠO PLASMA — NẠP NĂNG LƯỢNG 100%!'],
      heavy_hurt: ['CẢNH BÁO: LỚP GIÁP CHÍNH BỊ TỔN THƯƠNG!'],
      phase_change: ['VƯỢT NGƯỠNG LÕI PHẢN ỨNG — CHẾ ĐỘ HỦY DIỆT CẤP S!'],
      summon: ['TRIỂN KHAI ĐỘI BAY CHIẾN ĐẤU TỰ ĐỘNG.'],
      low_hp: ['LỖI NGHIÊM TRỌNG... LÕI NĂNG LƯỢNG SẮP QUÁ TẢI...'],
      defeat: ['HỆ THỐNG... NGỪNG HOẠT ĐỘNG...'],
    },
  },
  void_chaos: {
    id: 'void_chaos',
    labelVi: 'Cổ Thần Hỗn Mang & Dị Giới (Vang Đa Tầng)',
    subBassHz: 42,
    growlHz: 102,
    formantHz: 440,
    cavernWet: 0.65,
    iceShimmer: false,
    mechVocoder: true,
    lines: {
      spawn: ['Thực tại đang nứt vỡ... Ta là khởi nguyên và tận thế.', 'Mọi chiều không gian đều quy phục trước Hỗn Mang!'],
      detect: ['Ta nghe thấy tiếng tim đập mong manh của các ngươi...'],
      engage: ['Bước vào màn đêm vĩnh hằng đi!'],
      skill: ['HỐ ĐEN HỖN MANG — XÉ TOẠC KHÔNG GIAN!'],
      heavy_hurt: ['Kẻ phàm trần chạm được tới bản thể Cổ Thần ư?!'],
      phase_change: ['XÓA SỔ LUẬT LỆ VŨ TRỤ! CHÂN THỂ HỖN MANG HIỆN HÌNH!'],
      summon: ['Ảo ảnh dị giới, hãy giáng lâm!'],
      low_hp: ['Khe nứt hư không... đang khép lại...'],
      defeat: ['Hỗn Mang không bao giờ chết... chỉ ngủ yên...'],
    },
  },
};

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function resolveCharacterVoiceSpec(
  charDef: Pick<CharacterDefinition, 'id' | 'index' | 'charClass' | 'gender' | 'race' | 'voiceProfile'>,
): ResolvedHeroVoiceSpec {
  const cls = charDef.charClass;
  const h = hashSeed(charDef.id);
  let group: CharacterVoiceGroupId = 'mature_male';

  if (charDef.gender === 'Nữ') {
    if (cls === 'BĂNG THẦN' || cls === 'KHÔNG GIAN' || cls === 'LINH HỒN') {
      group = h % 3 === 0 ? 'mysterious' : h % 2 === 0 ? 'young_female' : 'mature_female';
    } else if (cls === 'HẮC ÁM' || cls === 'HUYẾT MA' || cls === 'ĐỘC VƯƠNG') {
      group = h % 3 === 0 ? 'villain' : 'mature_female';
    } else if (cls === 'PHONG THẦN' || cls === 'THIÊN KIẾM') {
      group = h % 2 === 0 ? 'young_female' : 'mature_female';
    } else {
      group = charDef.index % 2 === 0 ? 'mature_female' : 'young_female';
    }
  } else if (charDef.gender === 'Phi Giới') {
    group = cls === 'HỖN MANG' || cls === 'HẮC ÁM' ? 'villain' : 'mysterious';
  } else {
    // Nam
    if (cls === 'CUỒNG THÚ' || cls === 'HỎA LONG') {
      group = h % 3 === 0 ? 'deep_male' : 'warrior';
    } else if (cls === 'ĐỊA THẠCH' || cls === 'LÔI ĐẾ') {
      group = h % 2 === 0 ? 'deep_male' : 'commander';
    } else if (cls === 'HẮC ÁM' || cls === 'HUYẾT MA' || cls === 'ĐỘC VƯƠNG' || cls === 'HỖN MANG') {
      group = h % 2 === 0 ? 'villain' : 'mysterious';
    } else if (cls === 'BĂNG THẦN' || cls === 'LINH HỒN' || cls === 'KHÔNG GIAN' || cls === 'CƠ GIỚI') {
      group = h % 2 === 0 ? 'mage' : 'mysterious';
    } else if (cls === 'THÁNH QUANG') {
      group = h % 2 === 0 ? 'commander' : 'mature_male';
    } else {
      group = charDef.index % 3 === 0 ? 'young_male' : charDef.index % 3 === 1 ? 'mature_male' : 'commander';
    }
  }

  const groupSpec = CHARACTER_VOICE_GROUPS[group];
  // Individual deterministic nuance across 5,000 heroes
  const pitchOffset = 0.90 + ((h % 23) / 22) * 0.22; // 0.90 .. 1.12
  const formantScale = 0.92 + (((h >>> 8) % 17) / 16) * 0.16; // 0.92 .. 1.08
  const rateOffset = 0.93 + (((h >>> 16) % 16) / 15) * 0.15; // 0.93 .. 1.08

  return {
    voiceId: `V-${group}-${charDef.index}`,
    group,
    groupSpec,
    pitchHz: Math.round(groupSpec.basePitchHz * pitchOffset),
    formantScale,
    rate: Number((groupSpec.rate * rateOffset).toFixed(2)),
    legacyProfile: charDef.voiceProfile || groupSpec.legacyProfile,
  };
}

export function resolveBossVoiceArchetype(
  boss: Pick<BossDefinition, 'id' | 'category' | 'element' | 'anatomy'>,
): BossVoiceArchetypeSpec {
  const arch = boss.anatomy.archetype;
  const cat = boss.category;
  const el = boss.element;

  if (arch === 'mech_dreadnought' || cat === 'Boss Dị Giới Huyền Thoại' && el === 'lightning') {
    return BOSS_VOICE_ARCHETYPES.mech;
  }
  if (arch === 'astral_kraken' || (arch === 'void_serpent' && el === 'water')) {
    return BOSS_VOICE_ARCHETYPES.sea_monster;
  }
  if (el === 'water' || el === 'wind') {
    return BOSS_VOICE_ARCHETYPES.ice_dragon;
  }
  if (cat === 'Rồng Hủy Diệt' || arch === 'three_headed_dragon' || arch === 'calamity_dragon' || arch === 'phoenix') {
    return BOSS_VOICE_ARCHETYPES.fire_dragon;
  }
  if (cat === 'Titan Khổng Lồ' || arch === 'titan_colossus' || arch === 'berserk_minotaur' || arch === 'elemental_monolith') {
    return BOSS_VOICE_ARCHETYPES.titan;
  }
  return BOSS_VOICE_ARCHETYPES.void_chaos;
}
