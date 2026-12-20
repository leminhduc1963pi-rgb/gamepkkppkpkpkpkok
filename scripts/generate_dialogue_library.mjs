import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'DIALOGUE');
const CAT_DIR = path.join(OUT_DIR, 'categories');

fs.mkdirSync(CAT_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// 1. 50 DISTINCT VOICE PROFILES (28 Male + 22 Female)
// ---------------------------------------------------------------------------
const VOICE_PROFILES = [
  // MALE (28)
  { voiceId: 'vm_01', gender: 'male', name: 'Hải Trẻ Trâu', personalityGroup: 'tre_trau', labelVi: 'Trẻ trâu nói nhiều', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Puck', pitchShiftCents: 180, rate: 1.24, formantLowDb: -1.5, formantPresenceDb: 3.5, emotionBias: 'excited', profanityAffinity: 0.9, signatureSlang: 'ối dồi ôi, gáy lên', laughStyle: 'cười ha hả chói tai', screamStyle: 'hét the thé phấn khích', hurtStyle: 'la oai oái', victoryStyle: 'cà khịa ầm ĩ' },
  { voiceId: 'vm_02', gender: 'male', name: 'Long Giang Hồ', personalityGroup: 'giang_ho', labelVi: 'Giang hồ nóng tính', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Fenrir', pitchShiftCents: -120, rate: 1.08, formantLowDb: 4.0, formantPresenceDb: 2.2, emotionBias: 'anger', profanityAffinity: 0.95, signatureSlang: 'bố mày, tính sổ', laughStyle: 'cười khẩy khàn đặc', screamStyle: 'gầm khàn dữ tợn', hurtStyle: 'chửi nghiến răng', victoryStyle: 'ngạo mạn thách thức' },
  { voiceId: 'vm_03', gender: 'male', name: 'Khoa Cà Khịa', personalityGroup: 'ca_khia', labelVi: 'Cà khịa liên tục', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Puck', pitchShiftCents: 90, rate: 1.16, formantLowDb: 0.0, formantPresenceDb: 3.8, emotionBias: 'sarcastic', profanityAffinity: 0.72, signatureSlang: 'non thế, múa đẹp đấy', laughStyle: 'cười đểu kéo dài', screamStyle: 'la châm biếm', hurtStyle: 'giả vờ kêu đau', victoryStyle: 'trêu chọc không ngừng' },
  { voiceId: 'vm_04', gender: 'male', name: 'Bình Hài Hước', personalityGroup: 'hai_huoc', labelVi: 'Hài hước lầy lội', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Puck', pitchShiftCents: 60, rate: 1.12, formantLowDb: 1.0, formantPresenceDb: 2.8, emotionBias: 'teasing', profanityAffinity: 0.6, signatureSlang: 'chưa ăn sáng à', laughStyle: 'cười sặc sụa', screamStyle: 'hét hoảng hốt hài', hurtStyle: 'than vãn lầy lội', victoryStyle: 'đùa cợt tưng tửng' },
  { voiceId: 'vm_05', gender: 'male', name: 'Sơn Lạnh Lùng', personalityGroup: 'lanh_lung', labelVi: 'Lạnh lùng sát thủ', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Charon', pitchShiftCents: -210, rate: 0.94, formantLowDb: 3.2, formantPresenceDb: 1.2, emotionBias: 'confident', profanityAffinity: 0.48, signatureSlang: 'ngắn gọn thôi, xong', laughStyle: 'nhếch mép cười lạnh', screamStyle: 'gằn giọng trầm', hurtStyle: 'thở dốc nén đau', victoryStyle: 'điềm tĩnh chết chóc' },
  { voiceId: 'vm_06', gender: 'male', name: 'Hùng Cục Súc', personalityGroup: 'cuc_suc', labelVi: 'Cục súc hổ báo', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Fenrir', pitchShiftCents: -260, rate: 1.02, formantLowDb: 5.5, formantPresenceDb: 2.5, emotionBias: 'rage', profanityAffinity: 0.96, signatureSlang: 'đập nát, xéo đi', laughStyle: 'cười ồ ồ', screamStyle: 'rống như thú', hurtStyle: 'tức điên chửi bới', victoryStyle: 'đập ngực gào thét' },
  { voiceId: 'vm_07', gender: 'male', name: 'Đức Ảo Tưởng', personalityGroup: 'tu_tin', labelVi: 'Tự tin thái quá', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Puck', pitchShiftCents: 40, rate: 1.15, formantLowDb: 0.5, formantPresenceDb: 3.4, emotionBias: 'confident', profanityAffinity: 0.78, signatureSlang: 'top 1 server, chấp hết', laughStyle: 'cười ngạo nghễ', screamStyle: 'hô hào phô trương', hurtStyle: 'chối không chịu nhận', victoryStyle: 'tự phong thần thánh' },
  { voiceId: 'vm_08', gender: 'male', name: 'Tuấn Gây Sự', personalityGroup: 'gay_su', labelVi: 'Thích gây sự kiếm chuyện', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Fenrir', pitchShiftCents: 20, rate: 1.14, formantLowDb: 1.8, formantPresenceDb: 3.2, emotionBias: 'defiant', profanityAffinity: 0.92, signatureSlang: 'nhìn đểu à, ra đây', laughStyle: 'cười khinh khỉnh', screamStyle: 'chửi xối xả', hurtStyle: 'cay cú đòi trả thù', victoryStyle: 'cà khịa cả đối thủ lẫn bồ' },
  { voiceId: 'vm_09', gender: 'male', name: 'Tùng Hoảng Loạn', personalityGroup: 'hoang_loan', labelVi: 'Hay hoảng loạn kêu cứu', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Puck', pitchShiftCents: 240, rate: 1.28, formantLowDb: -2.0, formantPresenceDb: 4.0, emotionBias: 'panic', profanityAffinity: 0.82, signatureSlang: 'cứu tao với, đông quá', laughStyle: 'cười run rẩy', screamStyle: 'hét vỡ giọng', hurtStyle: 'khóc thét kêu trời', victoryStyle: 'thở phào phấn khích' },
  { voiceId: 'vm_10', gender: 'male', name: 'Vũ Trầm Nguy Hiểm', personalityGroup: 'tram_nguy_hiem', labelVi: 'Trầm và nguy hiểm', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Charon', pitchShiftCents: -310, rate: 0.88, formantLowDb: 6.0, formantPresenceDb: 1.8, emotionBias: 'hatred', profanityAffinity: 0.65, signatureSlang: 'trả giá đi, hết đường', laughStyle: 'cười rợn người', screamStyle: 'gầm sâu như sấm', hurtStyle: 'gằn giọng căm thù', victoryStyle: 'tuyên án tử' },
  { voiceId: 'vm_11', gender: 'male', name: 'Minh Tranh Công', personalityGroup: 'tranh_cong', labelVi: 'Thích cướp mạng tranh công', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Puck', pitchShiftCents: 110, rate: 1.2, formantLowDb: -0.5, formantPresenceDb: 3.6, emotionBias: 'excited', profanityAffinity: 0.85, signatureSlang: 'của tao, né ra', laughStyle: 'cười khoái chí gian', screamStyle: 'hét giành công', hurtStyle: 'đổ lỗi cho đồng đội', victoryStyle: 'nhận hết công lao' },
  { voiceId: 'vm_12', gender: 'male', name: 'Nam Trêu Đồng Đội', personalityGroup: 'treu_bo', labelVi: 'Chuyên trêu đồng đội', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Puck', pitchShiftCents: 75, rate: 1.13, formantLowDb: 0.8, formantPresenceDb: 2.9, emotionBias: 'teasing', profanityAffinity: 0.68, signatureSlang: 'bồ ngu thế, đợi tao', laughStyle: 'cười khành khạch', screamStyle: 'hú gọi ầm ĩ', hurtStyle: 'mắng bồ đứng nhìn', victoryStyle: 'chọc quê cả đội' },
  { voiceId: 'vm_13', gender: 'male', name: 'Đại Lão Tướng', personalityGroup: 'day_dan', labelVi: 'Chiến binh dày dạn', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Charon', pitchShiftCents: -160, rate: 0.98, formantLowDb: 3.8, formantPresenceDb: 2.0, emotionBias: 'confident', profanityAffinity: 0.55, signatureSlang: 'giữ đội hình, đừng loạn', laughStyle: 'cười vang hào sảng', screamStyle: 'hô xung trận dày', hurtStyle: 'rên ngắn rồi đứng dậy', victoryStyle: 'gầm chiến thắng trầm' },
  { voiceId: 'vm_14', gender: 'male', name: 'Khôi Hung Hăng', personalityGroup: 'hung_hang', labelVi: 'Hung hăng lao thẳng', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Fenrir', pitchShiftCents: -85, rate: 1.18, formantLowDb: 3.5, formantPresenceDb: 3.1, emotionBias: 'rage', profanityAffinity: 0.94, signatureSlang: 'xông lên, sợ đéo gì', laughStyle: 'cười man rợ', screamStyle: 'gào thét không ngừng', hurtStyle: 'máu càng chảy càng điên', victoryStyle: 'kêu gọi đánh tiếp' },
  { voiceId: 'vm_15', gender: 'male', name: 'Phong Ít Nói Cực Độc', personalityGroup: 'it_noi_doc', labelVi: 'Ít nói nhưng chửi cực mạnh', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Charon', pitchShiftCents: -190, rate: 0.92, formantLowDb: 3.0, formantPresenceDb: 2.4, emotionBias: 'anger', profanityAffinity: 0.88, signatureSlang: 'rác, cút', laughStyle: 'khịt mũi cười lạnh', screamStyle: 'một tiếng gắt', hurtStyle: 'một câu chửi gọn', victoryStyle: 'buông một câu chí mạng' },
  { voiceId: 'vm_16', gender: 'male', name: 'Cường Đường Phố', personalityGroup: 'giang_ho', labelVi: 'Dân chơi chợ lớn', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Fenrir', pitchShiftCents: -40, rate: 1.1, formantLowDb: 2.2, formantPresenceDb: 2.9, emotionBias: 'defiant', profanityAffinity: 0.91, signatureSlang: 'tính sổ, đừng nhờn', laughStyle: 'cười nửa miệng', screamStyle: 'hét xé họng', hurtStyle: 'hứa hẹn trả thù', victoryStyle: 'nâng cúp cà khịa' },
  { voiceId: 'vm_17', gender: 'male', name: 'Hoàng Bão Táp', personalityGroup: 'hung_hang', labelVi: 'Cuồng chiến sĩ bão tố', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Fenrir', pitchShiftCents: -145, rate: 1.11, formantLowDb: 4.5, formantPresenceDb: 2.6, emotionBias: 'excited', profanityAffinity: 0.83, signatureSlang: 'quét sạch, nghiền nát', laughStyle: 'cười sấm rền', screamStyle: 'hét rung đất', hurtStyle: 'phẫn nộ đáp trả', victoryStyle: 'gào vang bầu trời' },
  { voiceId: 'vm_18', gender: 'male', name: 'Kiên Khô Khốc', personalityGroup: 'ca_khia', labelVi: 'Khô khan châm chọc', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Charon', pitchShiftCents: -60, rate: 1.0, formantLowDb: 1.2, formantPresenceDb: 2.0, emotionBias: 'sarcastic', profanityAffinity: 0.62, signatureSlang: 'chán quá, gà thật', laughStyle: 'cười nhạt tênh', screamStyle: 'kêu bất lực', hurtStyle: 'chế giễu người đánh', victoryStyle: 'lạnh lùng chê bai' },
  { voiceId: 'vm_19', gender: 'male', name: 'Thắng Phóng Khoáng', personalityGroup: 'hai_huoc', labelVi: 'Đại ca lầy lội', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Puck', pitchShiftCents: -25, rate: 1.09, formantLowDb: 2.0, formantPresenceDb: 2.5, emotionBias: 'celebration', profanityAffinity: 0.74, signatureSlang: 'quá đã anh em', laughStyle: 'cười sảng khoái', screamStyle: 'hô hào khí thế', hurtStyle: 'kêu oai oái xong cười', victoryStyle: 'mở tiệc ngay' },
  { voiceId: 'vm_20', gender: 'male', name: 'Lâm Thích Đuổi', personalityGroup: 'tre_trau', labelVi: 'Thợ săn dai như đỉa', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Puck', pitchShiftCents: 135, rate: 1.22, formantLowDb: -1.0, formantPresenceDb: 3.7, emotionBias: 'excited', profanityAffinity: 0.86, signatureSlang: 'đứng lại, chạy đi đâu', laughStyle: 'cười khoái trá', screamStyle: 'hét truy sát', hurtStyle: 'tức vì bị thoát', victoryStyle: 'cười đắc thắng' },
  { voiceId: 'vm_21', gender: 'male', name: 'Tài Trùm Săn Boss', personalityGroup: 'tranh_cong', labelVi: 'Chuyên gia ks Boss', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Fenrir', pitchShiftCents: 15, rate: 1.15, formantLowDb: 1.5, formantPresenceDb: 3.3, emotionBias: 'defiant', profanityAffinity: 0.87, signatureSlang: 'Boss của tao', laughStyle: 'cười ranh mãnh', screamStyle: 'hét lao vào ks', hurtStyle: 'cay khi mất last hit', victoryStyle: 'khoe mạng Boss' },
  { voiceId: 'vm_22', gender: 'male', name: 'Dũng Bộc Trực', personalityGroup: 'day_dan', labelVi: 'Đao phủ thẳng tính', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Fenrir', pitchShiftCents: -175, rate: 1.03, formantLowDb: 4.8, formantPresenceDb: 2.1, emotionBias: 'anger', profanityAffinity: 0.77, signatureSlang: 'thẳng mặt, không hèn', laughStyle: 'cười khảng khái', screamStyle: 'gào thét xung phong', hurtStyle: 'gầm lên chịu đòn', victoryStyle: 'kính nể trận đấu' },
  { voiceId: 'vm_23', gender: 'male', name: 'Bảo Công Nghệ', personalityGroup: 'tu_tin', labelVi: 'Xạ thủ tự mãn EN/VI', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Puck', pitchShiftCents: 55, rate: 1.17, formantLowDb: 0.2, formantPresenceDb: 3.5, emotionBias: 'confident', profanityAffinity: 0.7, signatureSlang: 'ez game, too slow', laughStyle: 'cười khẩy hiện đại', screamStyle: 'la phấn khích', hurtStyle: 'đổ tại lag', victoryStyle: 'flex đỉnh cao' },
  { voiceId: 'vm_24', gender: 'male', name: 'Việt Nổi Điên', personalityGroup: 'cuc_suc', labelVi: 'Đấu sĩ mất bình tĩnh', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Fenrir', pitchShiftCents: -95, rate: 1.2, formantLowDb: 3.6, formantPresenceDb: 3.9, emotionBias: 'rage', profanityAffinity: 0.97, signatureSlang: 'địt mẹ, tất tay', laughStyle: 'cười điên loạn', screamStyle: 'rống đứt hơi', hurtStyle: 'bùng nổ tức giận', victoryStyle: 'hét rát họng' },
  { voiceId: 'vm_25', gender: 'male', name: 'Huy Tám Chuyện', personalityGroup: 'treu_bo', labelVi: 'Tình báo hay buôn dưa', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Puck', pitchShiftCents: 150, rate: 1.19, formantLowDb: -0.8, formantPresenceDb: 3.4, emotionBias: 'teasing', profanityAffinity: 0.66, signatureSlang: 'nghe nói chưa, toang rồi', laughStyle: 'cười hí hí', screamStyle: 'hét báo động ầm ĩ', hurtStyle: 'kêu trời kể khổ', victoryStyle: 'tán gẫu không dứt' },
  { voiceId: 'vm_26', gender: 'male', name: 'Trọng Hắc Ám', personalityGroup: 'tram_nguy_hiem', labelVi: 'Pháp sư hắc ám cay độc', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Charon', pitchShiftCents: -275, rate: 0.91, formantLowDb: 5.2, formantPresenceDb: 2.3, emotionBias: 'hatred', profanityAffinity: 0.8, signatureSlang: 'tro bụi, tuyệt vọng', laughStyle: 'cười trầm u ám', screamStyle: 'gầm nguyền rủa', hurtStyle: 'căm phẫn thề diệt', victoryStyle: 'khinh miệt kẻ bại' },
  { voiceId: 'vm_27', gender: 'male', name: 'Quân Quạu Cọ', personalityGroup: 'gay_su', labelVi: 'Sát thủ hay cáu bẳn', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Charon', pitchShiftCents: -10, rate: 1.11, formantLowDb: 1.4, formantPresenceDb: 3.2, emotionBias: 'anger', profanityAffinity: 0.89, signatureSlang: 'phiền vãi, tránh ra', laughStyle: 'cười gằn bực bội', screamStyle: 'quát lớn khó chịu', hurtStyle: 'cáu gắt tột độ', victoryStyle: 'chửi xong bỏ đi' },
  { voiceId: 'vm_28', gender: 'male', name: 'Titan Đế Vương (Boss)', personalityGroup: 'tram_nguy_hiem', labelVi: 'Boss nam trầm hủy diệt', baseVoiceVi: 'vi-VN-NamMinhNeural', baseVoiceEn: 'en-US-GuyNeural', geminiVoice: 'Charon', pitchShiftCents: -420, rate: 0.82, formantLowDb: 7.5, formantPresenceDb: 2.0, emotionBias: 'rage', profanityAffinity: 0.86, signatureSlang: 'lũ sâu kiến, quỳ xuống', laughStyle: 'gầm cười rung trời', screamStyle: 'rống địa chấn', hurtStyle: 'gầm nổi điên', victoryStyle: 'nghiền nát tất cả' },

  // FEMALE (22)
  { voiceId: 'vf_01', gender: 'female', name: 'Linh Giang Hồ', personalityGroup: 'nu_giang_ho', labelVi: 'Nữ giang hồ gắt gỏng', baseVoiceVi: 'vi-VN-HoaiMyNeural', baseVoiceEn: 'en-US-AriaNeural', geminiVoice: 'Kore', pitchShiftCents: -90, rate: 1.1, formantLowDb: 2.4, formantPresenceDb: 3.4, emotionBias: 'anger', profanityAffinity: 0.92, signatureSlang: 'bà đập chết, láo à', laughStyle: 'cười khẩy sắc lẹm', screamStyle: 'quát đanh đá dữ dội', hurtStyle: 'chửi ngược ngay lập tức', victoryStyle: 'chống nạnh cà khịa' },
  { voiceId: 'vf_02', gender: 'female', name: 'Vy Trẻ Trâu', personalityGroup: 'nu_tre_trau', labelVi: 'Nữ trẻ trâu tăng động', baseVoiceVi: 'vi-VN-HoaiMyNeural', baseVoiceEn: 'en-US-AriaNeural', geminiVoice: 'Zephyr', pitchShiftCents: 190, rate: 1.24, formantLowDb: -1.5, formantPresenceDb: 4.0, emotionBias: 'excited', profanityAffinity: 0.86, signatureSlang: 'ảo ma quá, tuổi gì', laughStyle: 'cười giòn tan châm chọc', screamStyle: 'hét phấn khích cực độ', hurtStyle: 'giãy nảy chửi bậy', victoryStyle: 'khoe khoang ồn ào' },
  { voiceId: 'vf_03', gender: 'female', name: 'Mai Tinh Nghịch', personalityGroup: 'nu_tinh_nghich', labelVi: 'Nữ tinh nghịch lanh lợi', baseVoiceVi: 'vi-VN-HoaiMyNeural', baseVoiceEn: 'en-US-AriaNeural', geminiVoice: 'Zephyr', pitchShiftCents: 130, rate: 1.16, formantLowDb: -0.5, formantPresenceDb: 3.2, emotionBias: 'teasing', profanityAffinity: 0.58, signatureSlang: 'hụt rồi nha, chậm quá', laughStyle: 'cười khúc khích', screamStyle: 'reo vui nhí nhảnh', hurtStyle: 'phồng má dỗi chửi nhẹ', victoryStyle: 'nháy mắt chọc quê' },
  { voiceId: 'vf_04', gender: 'female', name: 'Trang Cà Khịa', personalityGroup: 'nu_ca_khia', labelVi: 'Nữ cà khịa độc miệng', baseVoiceVi: 'vi-VN-HoaiMyNeural', baseVoiceEn: 'en-US-AriaNeural', geminiVoice: 'Kore', pitchShiftCents: 35, rate: 1.14, formantLowDb: 0.0, formantPresenceDb: 3.9, emotionBias: 'sarcastic', profanityAffinity: 0.78, signatureSlang: 'múa đẹp phết, non lắm', laughStyle: 'cười mỉa nhẹ nhàng', screamStyle: 'gắt sắc như dao', hurtStyle: 'đáp trả cay độc', victoryStyle: 'xỉa xói đến cùng' },
  { voiceId: 'vf_05', gender: 'female', name: 'Hà Nóng Tính', personalityGroup: 'nu_nong_tinh', labelVi: 'Nữ nóng tính bùng nổ', baseVoiceVi: 'vi-VN-HoaiMyNeural', baseVoiceEn: 'en-US-AriaNeural', geminiVoice: 'Kore', pitchShiftCents: 15, rate: 1.19, formantLowDb: 1.5, formantPresenceDb: 3.7, emotionBias: 'rage', profanityAffinity: 0.94, signatureSlang: 'địt mẹ, điên à', laughStyle: 'cười gằn nguy hiểm', screamStyle: 'thét xé gió', hurtStyle: 'nổi đóa xả cả tràng', victoryStyle: 'hét hả hê' },
  { voiceId: 'vf_06', gender: 'female', name: 'Băng Lạnh Lùng', personalityGroup: 'nu_lanh_lung', labelVi: 'Nữ sát thủ băng giá', baseVoiceVi: 'vi-VN-HoaiMyNeural', baseVoiceEn: 'en-US-AriaNeural', geminiVoice: 'Kore', pitchShiftCents: -130, rate: 0.95, formantLowDb: 1.8, formantPresenceDb: 1.8, emotionBias: 'confident', profanityAffinity: 0.45, signatureSlang: 'im lặng, biến mất', laughStyle: 'cười lạnh thoáng qua', screamStyle: 'lệnh ngắn sắc bén', hurtStyle: 'nén đau lạnh lùng', victoryStyle: 'quay lưng bước đi' },
  { voiceId: 'vf_07', gender: 'female', name: 'Ngọc Tự Tin', personalityGroup: 'nu_tu_tin', labelVi: 'Nữ chiến binh kiêu hãnh', baseVoiceVi: 'vi-VN-HoaiMyNeural', baseVoiceEn: 'en-US-AriaNeural', geminiVoice: 'Kore', pitchShiftCents: -30, rate: 1.07, formantLowDb: 1.2, formantPresenceDb: 3.0, emotionBias: 'confident', profanityAffinity: 0.65, signatureSlang: 'không đủ trình', laughStyle: 'cười vang tự tin', screamStyle: 'hô xung phong mạnh', hurtStyle: 'thách thức lại ngay', victoryStyle: 'tự hào tỏa sáng' },
  { voiceId: 'vf_08', gender: 'female', name: 'Thư Hài Hước', personalityGroup: 'nu_hai_huoc', labelVi: 'Nữ hài hước bá đạo', baseVoiceVi: 'vi-VN-HoaiMyNeural', baseVoiceEn: 'en-US-AriaNeural', geminiVoice: 'Zephyr', pitchShiftCents: 95, rate: 1.15, formantLowDb: 0.4, formantPresenceDb: 3.1, emotionBias: 'teasing', profanityAffinity: 0.62, signatureSlang: 'ối giời ơi, hài vãi', laughStyle: 'cười ha ha không phanh', screamStyle: 'kêu trời buồn cười', hurtStyle: 'kêu đau kiểu diễn viên', victoryStyle: 'kể chuyện cười trên xác địch' },
  { voiceId: 'vf_09', gender: 'female', name: 'Yến Gây Sự', personalityGroup: 'nu_gay_su', labelVi: 'Nữ đại tỷ thích gây chiến', baseVoiceVi: 'vi-VN-HoaiMyNeural', baseVoiceEn: 'en-US-AriaNeural', geminiVoice: 'Kore', pitchShiftCents: -55, rate: 1.13, formantLowDb: 2.0, formantPresenceDb: 3.5, emotionBias: 'defiant', profanityAffinity: 0.9, signatureSlang: 'ngon nhào vô, thích gì', laughStyle: 'cười khinh bỉ', screamStyle: 'gọi solo 1-1', hurtStyle: 'ghim thù ngay lập tức', victoryStyle: 'chà đạp cái tôi đối thủ' },
  { voiceId: 'vf_10', gender: 'female', name: 'Nữ Hoàng Kiêu Ngạo (Boss)', personalityGroup: 'nu_boss', labelVi: 'Nữ Boss kiêu ngạo uy quyền', baseVoiceVi: 'vi-VN-HoaiMyNeural', baseVoiceEn: 'en-US-AriaNeural', geminiVoice: 'Kore', pitchShiftCents: -230, rate: 0.88, formantLowDb: 4.5, formantPresenceDb: 2.6, emotionBias: 'hatred', profanityAffinity: 0.72, signatureSlang: 'phàm nhân ngu xuẩn', laughStyle: 'cười vang quyền uy', screamStyle: 'quát rung chiến trường', hurtStyle: 'phẫn nộ vì bị trầy xước', victoryStyle: 'hạ lệnh tiêu diệt hết' },
  { voiceId: 'vf_11', gender: 'female', name: 'Chi Lanh Chanh', personalityGroup: 'nu_tre_trau', labelVi: 'Nữ cung thủ nói như bắn súng', baseVoiceVi: 'vi-VN-HoaiMyNeural', baseVoiceEn: 'en-US-AriaNeural', geminiVoice: 'Zephyr', pitchShiftCents: 165, rate: 1.26, formantLowDb: -1.0, formantPresenceDb: 3.8, emotionBias: 'excited', profanityAffinity: 0.8, signatureSlang: 'nhanh lên nào', laughStyle: 'cười nhanh giòn', screamStyle: 'hét ré lên', hurtStyle: 'chửi tốc độ cao', victoryStyle: 'bắn liên thanh lời khen' },
  { voiceId: 'vf_12', gender: 'female', name: 'Phương Đanh Đá', personalityGroup: 'nu_giang_ho', labelVi: 'Nữ thương binh chợ búa', baseVoiceVi: 'vi-VN-HoaiMyNeural', baseVoiceEn: 'en-US-AriaNeural', geminiVoice: 'Kore', pitchShiftCents: -10, rate: 1.18, formantLowDb: 1.2, formantPresenceDb: 4.1, emotionBias: 'anger', profanityAffinity: 0.93, signatureSlang: 'mày điên à, tao vả', laughStyle: 'cười thách thức', screamStyle: 'la át cả chiến trường', hurtStyle: 'chửi dài không lấy hơi', victoryStyle: 'tự hào số một' },
  { voiceId: 'vf_13', gender: 'female', name: 'Nhung Ma Mị', personalityGroup: 'nu_lanh_lung', labelVi: 'Nữ pháp sư bóng tối', baseVoiceVi: 'vi-VN-HoaiMyNeural', baseVoiceEn: 'en-US-AriaNeural', geminiVoice: 'Kore', pitchShiftCents: -155, rate: 0.92, formantLowDb: 3.0, formantPresenceDb: 2.0, emotionBias: 'hatred', profanityAffinity: 0.56, signatureSlang: 'ngủ ngon đi', laughStyle: 'cười rùng rợn', screamStyle: 'thét chú thuật', hurtStyle: 'thì thầm nguyền rủa', victoryStyle: 'lạnh lùng tiễn biệt' },
  { voiceId: 'vf_14', gender: 'female', name: 'Thảo Hoảng Hốt', personalityGroup: 'nu_hai_huoc', labelVi: 'Nữ hỗ trợ hay kêu cứu', baseVoiceVi: 'vi-VN-HoaiMyNeural', baseVoiceEn: 'en-US-AriaNeural', geminiVoice: 'Zephyr', pitchShiftCents: 225, rate: 1.22, formantLowDb: -1.8, formantPresenceDb: 3.6, emotionBias: 'panic', profanityAffinity: 0.75, signatureSlang: 'cứu tao với trời ơi', laughStyle: 'cười thót tim', screamStyle: 'hét gọi đồng đội', hurtStyle: 'hoảng loạn mắng bồ', victoryStyle: 'thở phào sung sướng' },
  { voiceId: 'vf_15', gender: 'female', name: 'Lan Cứng Đầu', personalityGroup: 'nu_tu_tin', labelVi: 'Nữ hiệp sĩ không biết lùi', baseVoiceVi: 'vi-VN-HoaiMyNeural', baseVoiceEn: 'en-US-AriaNeural', geminiVoice: 'Kore', pitchShiftCents: -70, rate: 1.05, formantLowDb: 2.0, formantPresenceDb: 2.8, emotionBias: 'defiant', profanityAffinity: 0.7, signatureSlang: 'tao chấp hết', laughStyle: 'cười bản lĩnh', screamStyle: 'hô hào bất khuất', hurtStyle: 'nghiến răng đánh tiếp', victoryStyle: 'kiên cường vang dội' },
  { voiceId: 'vf_16', gender: 'female', name: 'Quỳnh Bắt Mạng', personalityGroup: 'nu_ca_khia', labelVi: 'Nữ sát thủ thích ks', baseVoiceVi: 'vi-VN-HoaiMyNeural', baseVoiceEn: 'en-US-AriaNeural', geminiVoice: 'Zephyr', pitchShiftCents: 70, rate: 1.17, formantLowDb: -0.2, formantPresenceDb: 3.7, emotionBias: 'sarcastic', profanityAffinity: 0.82, signatureSlang: 'cảm ơn nhé mạng tao', laughStyle: 'cười tinh quái', screamStyle: 'reo khi cướp mạng', hurtStyle: 'tức vì hụt last hit', victoryStyle: 'chọc đồng đội nổ đom đóm' },
  { voiceId: 'vf_17', gender: 'female', name: 'Tâm Điên Cuồng', personalityGroup: 'nu_nong_tinh', labelVi: 'Nữ cuồng chiến khát máu', baseVoiceVi: 'vi-VN-HoaiMyNeural', baseVoiceEn: 'en-US-AriaNeural', geminiVoice: 'Kore', pitchShiftCents: -115, rate: 1.14, formantLowDb: 2.8, formantPresenceDb: 3.5, emotionBias: 'rage', profanityAffinity: 0.95, signatureSlang: 'chết sạch đi, xé nát', laughStyle: 'cười điên rợn', screamStyle: 'gào thét phấn khích', hurtStyle: 'càng đau càng hăng', victoryStyle: 'đòi đánh trận nữa' },
  { voiceId: 'vf_18', gender: 'female', name: 'Mỹ Mỉa Mai', personalityGroup: 'nu_ca_khia', labelVi: 'Nữ tiểu thư mỏ hỗn', baseVoiceVi: 'vi-VN-HoaiMyNeural', baseVoiceEn: 'en-US-AriaNeural', geminiVoice: 'Zephyr', pitchShiftCents: 115, rate: 1.09, formantLowDb: 0.2, formantPresenceDb: 3.5, emotionBias: 'sarcastic', profanityAffinity: 0.76, signatureSlang: 'nhục quá cưng ơi', laughStyle: 'cười thanh lịch độc địa', screamStyle: 'chỉ trích chói tai', hurtStyle: 'bĩu môi chửi sang', victoryStyle: 'giễu cợt quý tộc' },
  { voiceId: 'vf_19', gender: 'female', name: 'Ánh Tốc Độ', personalityGroup: 'nu_tinh_nghich', labelVi: 'Nữ phong thần EN/VI', baseVoiceVi: 'vi-VN-HoaiMyNeural', baseVoiceEn: 'en-US-AriaNeural', geminiVoice: 'Zephyr', pitchShiftCents: 145, rate: 1.21, formantLowDb: -0.6, formantPresenceDb: 3.3, emotionBias: 'excited', profanityAffinity: 0.68, signatureSlang: 'catch me if you can', laughStyle: 'cười gió bay', screamStyle: 'hét phấn khích trên trời', hurtStyle: 'bực vì bị túm', victoryStyle: 'trêu tốc độ rùa bò' },
  { voiceId: 'vf_20', gender: 'female', name: 'Huyền Chị Đại', personalityGroup: 'nu_giang_ho', labelVi: 'Nữ thủ lĩnh cầm đầu', baseVoiceVi: 'vi-VN-HoaiMyNeural', baseVoiceEn: 'en-US-AriaNeural', geminiVoice: 'Kore', pitchShiftCents: -140, rate: 1.01, formantLowDb: 3.2, formantPresenceDb: 2.9, emotionBias: 'confident', profanityAffinity: 0.84, signatureSlang: 'nghe lệnh chị đi', laughStyle: 'cười quyền lực', screamStyle: 'hét tổng tấn công', hurtStyle: 'chửi cứng rắn', victoryStyle: 'khen đàn em hào phóng' },
  { voiceId: 'vf_21', gender: 'female', name: 'Kiều Phản Đòn', personalityGroup: 'nu_gay_su', labelVi: 'Nữ kiếm khách ghim thù', baseVoiceVi: 'vi-VN-HoaiMyNeural', baseVoiceEn: 'en-US-AriaNeural', geminiVoice: 'Kore', pitchShiftCents: -20, rate: 1.12, formantLowDb: 1.0, formantPresenceDb: 3.4, emotionBias: 'hatred', profanityAffinity: 0.88, signatureSlang: 'trả nợ máu đi', laughStyle: 'cười cay cú', screamStyle: 'quát gọi tên đối thủ', hurtStyle: 'hận đến xương tủy', victoryStyle: 'tuyên bố thanh toán xong' },
  { voiceId: 'vf_22', gender: 'female', name: 'Nữ Thần Hủy Diệt (Boss)', personalityGroup: 'nu_boss', labelVi: 'Nữ Boss hủy diệt giọng vang', baseVoiceVi: 'vi-VN-HoaiMyNeural', baseVoiceEn: 'en-US-AriaNeural', geminiVoice: 'Kore', pitchShiftCents: -290, rate: 0.84, formantLowDb: 5.5, formantPresenceDb: 2.8, emotionBias: 'rage', profanityAffinity: 0.85, signatureSlang: 'quỳ xuống lũ rác rưởi', laughStyle: 'cười vang chấn động', screamStyle: 'thét tận thế', hurtStyle: 'gầm cuồng nộ', victoryStyle: 'tuyên án diệt vong' },
];

const MALE_VOICES = VOICE_PROFILES.filter((v) => v.gender === 'male');
const FEMALE_VOICES = VOICE_PROFILES.filter((v) => v.gender === 'female');

// Deterministic PRNG for reproducible library generation
let rngState = 0x20261219;
function rand() {
  rngState = (rngState * 1664525 + 1013904223) >>> 0;
  return rngState / 0xffffffff;
}
function pick(arr) {
  return arr[Math.floor(rand() * arr.length)];
}

// ---------------------------------------------------------------------------
// 2. CATEGORY DEFINITIONS (TOTAL = 21,500 UNIQUE LINES)
// ---------------------------------------------------------------------------
const CATEGORY_SPECS = [
  {
    id: 'taunt_insult',
    labelVi: 'Khiêu khích, chửi đối thủ',
    targetCount: 2000,
    events: ['PLAYER_SEE_ENEMY', 'PLAYER_ATTACK_START', 'ALLY_ARGUMENT'],
    priority: 4,
    cooldown: 3.2,
    emotions: ['anger', 'defiant', 'sarcastic', 'confident', 'hatred', 'teasing'],
    viOpeners: [
      'Địt mẹ mày,', 'Ê con chó,', 'Thằng khốn kia,', 'Con mẹ nó,', 'Địt,',
      'Này đồ rác rưởi,', 'Thằng ranh con,', 'Địt cụ mày,', 'Ê lũ chó săn,',
      'Cái đéo gì thế,', 'Mày bị điên à,', 'Lũ khốn kiếp kia,', 'Nào thằng hèn,',
      'Bố mày hỏi thật,', 'Này mặt dày,', 'Đứng đó gáy à,', 'Nghe rõ chưa,',
      'Nhìn đểu bố à,', 'Sủa to lên,', 'Tưởng ngon lắm à,', 'Đừng giả vờ nữa,',
      'Thấy bố mày chưa,', 'Gặp tao là tắt điện,', 'Bớt ảo tưởng đi,',
      'Ê cả lũ kia,', 'Mày tưởng mày là ai,', 'Bước ra đây ngay,',
      'Hết hơi rồi à,', 'Trình còi mà gáy,', 'Địt mẹ cả đám,'
    ],
    viCores: [
      'ngon thì nhào vô đây solo 1-1',
      'mày đánh được tao phát nào không đấy',
      'bố mày chấp cả đám tụi bay một lúc',
      'hôm nay tao đập chết mẹ mày luôn',
      'lại đây xem thằng nào nằm sấp trước',
      'mày chỉ giỏi đứng sau lưng đồng đội sủa bậy',
      'một tay tao bóp nát cả cái đội hình tụi bay',
      'ra khỏi chỗ nấp xem tao vả cho rụng hàm',
      'mặt dày thế mà vẫn dám bước vào chiến trường à',
      'đừng để tao bắt được kẻo không còn đường về',
      'cái kiểu đánh yếu ớt đó làm tao ngáp dài rồi',
      'tưởng cầm hàng khủng là hù được bố mày sao',
      'giọng to thế sao chân cứ run lẩy bẩy thế kia',
      'tao đứng yên ba giây cho mày chém thử đấy',
      'chơi bẩn cũng đéo thắng nổi tao đâu con chó',
      'tụi bay hợp lại cũng chẳng đủ cho tao khởi động',
      'để tao dạy mày cách cầm vũ khí cho đàng hoàng',
      'mày sắp được bay thẳng về thành dưỡng sức rồi',
      'tao đang tìm đứa nào đủ sức gãi ngứa cho tao',
      'đánh đấm kiểu gì mà chậm như rùa bò thế hả',
      'gọi thêm chục thằng nữa ra đây đi tao tiếp hết',
      'cứ ở đó mà run sợ nhìn tao quét sạch đội bay',
      'lưỡi kiếm tao đang khát máu lắm rồi đây này',
      'mày đứng sai chỗ rồi thằng ngu xuẩn kia ơi',
      'trông cái mặt mày là biết sắp ăn hành ngập mồm',
      'hôm nay tao biến tụi bay thành trò cười cả server',
      'né nữa đi tao xem mày chạy được bao lâu nữa',
      'còn bao nhiêu tuyệt kỹ bung hết ra đây tao đỡ'
    ],
    viClosers: [
      'nhìn phát ngứa mắt!', 'đừng có khóc nhé!', 'rác rưởi vãi!', 'non lắm em ơi!',
      'bố đéo ngán đâu!', 'thử đi biết ngay!', 'xong phim rồi con!', 'sủa tiếp tao nghe!',
      'tắt điện sớm thôi!', 'tao chờ cả ngày!', 'đỡ nổi không hả?', 'run rồi kìa!',
      'về nhà ngủ đi!', 'hết thuốc chữa rồi!', 'ngu thì chịu nhé!', 'tao bẻ cổ luôn!',
      'chán vãi chưởng!', 'gặp đúng khắc tinh!', 'đừng trách tao ác!', 'lũ hèn hạ!'
    ],
    enLines: [
      ['Fuck you,', 'Motherfucker,', 'Listen here, bitch,', 'Hey asshole,', 'You piece of shit,', 'What the fuck,', 'Son of a bitch,', 'Damn coward,', 'Hey clown,', 'Come here, dumbass,'],
      ['step right up and fight me like a real warrior', 'you talk big shit for someone about to get flattened', 'I will wreck your entire squad without breaking a sweat', 'drop that fake bravado and catch these blades', 'your swings are so pathetic I am falling asleep', 'bring ten more idiots and I will still bury you', 'stop hiding behind your allies and face me', 'you really thought you could touch me with that trash', 'say goodbye to your dignity in front of everyone', 'one clean combo is all it takes to wipe you out'],
      ['you absolute joke!', 'come get wrecked!', 'stop crying already!', 'don’t run now!', 'too slow, loser!', 'eat dirt!', 'try harder!', 'I own this field!', 'wake the hell up!', 'zero chance!']
    ],
    profanityHints: [1, 2, 3, 2, 3]
  },
  {
    id: 'chase_flee',
    labelVi: 'Truy đuổi, chạy trốn',
    targetCount: 1500,
    events: ['PLAYER_START_CHASE', 'PLAYER_TARGET_ESCAPES', 'PLAYER_CATCH_TARGET', 'PLAYER_LOW_HEALTH'],
    priority: 3,
    cooldown: 2.8,
    emotions: ['panic', 'excited', 'anger', 'rage', 'defiant', 'despair'],
    viOpeners: [
      'Ê con chó,', 'Đứng lại ngay,', 'Địt mẹ,', 'Fuck,', 'Con mẹ nó,',
      'Cứu tao với,', 'Chạy đi anh em,', 'Mày đi đâu thế,', 'Khoan đã,',
      'Địt cụ nó,', 'Đừng hòng thoát,', 'Bắt lấy nó,', 'Chết tiệt,',
      'Tao bảo đứng lại,', 'Quay lại đây,', 'Trời ơi,', 'Toang rồi,',
      'Nhanh chân lên,', 'Đợi tao với,', 'Lì đòn thế,', 'Ôi mẹ ơi,',
      'Không xong rồi,', 'Đuổi sát đít,', 'Bám theo nó,'
    ],
    viCores: [
      'chạy cái đéo gì mà nhanh như chó dại thế',
      'mày tưởng trốn qua ngọn đồi này là thoát được à',
      'chúng nó kéo tới đông quá không chạy là chết sạch',
      'tao chưa đánh xong mà mày dám quay đầu bỏ chạy sao',
      'chạy đi đừng đứng ngây ra đó làm bia thịt nữa',
      'tao sắp bị tụi nó dồn vào góc chết rồi anh em ơi',
      'một bước nữa thôi là tao tóm gọn cái cổ mày rồi',
      'cái chân mày lắp động cơ phản lực hay sao mà phóng ác thế',
      'bám sát phía sau đừng để nó lủi vào bụi rậm mất dạng',
      'hút sạch máu tao rồi mau mở đường cho tao rút lui',
      'đừng có chạy vòng vòng nữa đứng lại đánh một trận cho ra hồn',
      'vừa nãy còn gáy to lắm sao giờ chạy mất cả dép thế',
      'máu tao còn một giọt thôi đứa nào chặn giùm tao đi',
      'mày có bay lên tận mây xanh tao cũng đuổi tới cùng',
      'cả đám quay đầu rút ngay bọn nó đông gấp ba lần mình',
      'tao bắt kịp lưng mày rồi lần này hết đường lẩn trốn',
      'địt mẹ mày rẽ trái rẽ phải làm tao chóng mặt quá',
      'đừng bỏ rơi tao ở đây một mình giữa bầy sói này',
      'chạy thẳng về phía cầu đá đi tao yểm trợ sau lưng',
      'nhảy qua vách đá là cắt đuôi được lũ điên đó rồi',
      'vừa thấy mặt tao đã cụp đuôi chạy dài thế à',
      'tao khóa mục tiêu rồi mày chạy đằng trời cũng chết',
      'chân tao mỏi nhừ rồi mà con chó này vẫn chạy tiếp',
      'tụt máu không phanh rồi lùi lại hồi sức gấp đi'
    ],
    viClosers: [
      'đừng có hòng thoát!', 'cứu gấp đi!', 'bắt sống nó!', 'chết cả lũ bây giờ!',
      'quay lại solo đi!', 'tao tới ngay sau!', 'đồ nhát cáy!', 'nhanh hơn nữa!',
      'không còn đường lui!', 'hết chạy nhé!', 'vào tròng rồi!', 'cắt đuôi nó!',
      'đứng lại mau!', 'sắp gục rồi!', 'máu cạn sạch!', 'bỏ dép mà chạy!'
    ],
    enLines: [
      ['Don’t fucking run away,', 'Get the fuck back here,', 'Fuck, fuck, fuck,', 'Run for your lives,', 'Holy shit,', 'Oh god no,', 'Stop right there,', 'After that bastard,'],
      ['where the hell do you think you are going', 'there are way too many of them closing in fast', 'I am not finished kicking your ass yet', 'I am literally one hit from dying cover me', 'you talked so much trash and now you sprint like a coward', 'cut them off before they reach the ridge', 'my lungs are burning and they are still chasing me', 'I finally caught up to your sorry ass'],
      ['turn around!', 'save my ass!', 'keep moving!', 'no escape!', 'too damn fast!', 'run now!', 'got you!', 'move it!']
    ],
    profanityHints: [1, 2, 3, 3, 2]
  },
  {
    id: 'mass_brawl',
    labelVi: 'Hỗn chiến đông người',
    targetCount: 2000,
    events: ['MASS_BATTLE_START', 'MASS_BATTLE_CHAOS', 'ARMY_CHARGE'],
    priority: 4,
    cooldown: 3.0,
    emotions: ['rage', 'excited', 'panic', 'anger', 'defiant', 'confident'],
    viOpeners: [
      'Địt mẹ,', 'Anh em ơi,', 'Loạn hết cả rồi,', 'Holy shit,', 'Trời đất ơi,',
      'Cái đéo gì thế,', 'Xông lên tất cả,', 'Đánh hội đồng đi,', 'Vây kín rồi,',
      'Địt cụ,', 'Này cả phe,', 'Cả đám chú ý,', 'Bật hết kỹ năng,',
      'Giết sạch đi,', 'Phá vòng vây,', 'Không lùi bước,', 'Lao thẳng vào,',
      'Con mẹ nó,', 'Đông như kiến,', 'Chiến trường nổ tung,', 'Tập trung hỏa lực,',
      'Đừng đứng nhìn,', 'Càn quét hết,', 'Chặt chém tới bến,', 'Sát khí ngút trời,'
    ],
    viCores: [
      'trăm thằng lao vào cùng một lúc nhìn điên vãi cả chưởng',
      'dồn toàn bộ sát thương vào cái đám giữa sân cho tao',
      'máu me tung tóe khói lửa mù trời chẳng thấy đường luôn',
      'đánh hội đồng thằng cầm kiếm sáng kia trước đừng cho nó thở',
      'chúng nó bao vây cả bốn hướng rồi đánh mở đường ra đi',
      'bên trái sập rồi bên phải gồng lên giữ chặt phòng tuyến',
      'quét ngang một đường dọn sạch lũ lính quái đứng chặn mặt',
      'không phân biệt được ai với ai nữa cứ thấy đỏ là chém',
      'chiến trường này sắp biến thành chảo lửa địa ngục thật rồi',
      'giữ chặt đội hình đừng để chúng nó chia cắt phe mình ra',
      'ai còn máu thì lao lên tuyến đầu đỡ đạn cho pháp sư sau',
      'một pha hỗn chiến điên rồ nhất từ đầu mùa tới giờ luôn',
      'chặt chân mấy thằng tiên phong để tụi phía sau dồn đòn kết liễu',
      'sóng xung kích nổ liên tục hất văng cả chục người lên trời',
      'tiếng thép va chạm inh tai nhức óc mà đánh sướng điên người',
      'đừng có tách lẻ ra đi một mình là bị nuốt chửng ngay đấy',
      'càn qua giữa đội hình địch xé toạc hàng phòng ngự của chúng',
      'kẻ nào ngã xuống thì bước qua mà tiến lên chém tiếp đi',
      'toàn quân tổng lực xung kích quét bay sạch mặt trận này',
      'một trăm tướng đang chửi nhau ầm trời giữa cơn mưa kỹ năng',
      'tụi nó tràn vào như thác lũ chặn ngay cổng giữa đi',
      'ai có chiêu diện rộng ném thẳng xuống giữa bầy địch ngay',
      'tuyệt đối không để một thằng địch nào lọt qua phía sau',
      'tay tao mỏi rã rời rồi mà vẫn phải chém điên cuồng',
      'sức ép nghẹt thở vãi nhưng đéo đứa nào được phép chùn bước',
      'hôm nay nhuộm đỏ cả vùng đất này bằng máu quân địch'
    ],
    viClosers: [
      'xông lên hết đi!', 'sợ cái đéo gì!', 'loạn quá trời ơi!', 'giữ vững tuyến!',
      'dồn sát thương ngay!', 'đánh bay nó!', 'không khoan nhượng!', 'chết sạch đi!',
      'càn quét toàn bộ!', 'điên thật rồi!', 'quá đã anh em!', 'phá vòng vây!',
      'chặt sạch!', 'bung hết chiêu!', 'tràn lên!', 'tất tay luôn!'
    ],
    enLines: [
      ['What the fuck,', 'Holy shit,', 'All hands in,', 'Charge, you bastards,', 'Total chaos,', 'Hold the damn line,', 'Break their formation,', 'Push forward,'],
      ['there are a hundred fighters slamming into each other right here', 'hit them with every single AoE skill you have left', 'I cannot tell friend from foe just keep swinging', 'we are completely surrounded so cut a bloody path out', 'this entire battlefield just turned into pure hellfire', 'focus down their frontline before they split our team', 'push straight through the center and crush everyone', 'it is raining steel and explosions across the whole map'],
      ['tear them apart!', 'no mercy!', 'hold nothing back!', 'keep pushing!', 'pure madness!', 'crush them all!', 'let’s go!', 'survive!']
    ],
    profanityHints: [1, 2, 3, 3, 2]
  },
  {
    id: 'boss_fight',
    labelVi: 'Đánh Boss',
    targetCount: 2000,
    events: ['BOSS_SPAWN', 'BOSS_ROAR', 'BOSS_ATTACK', 'BOSS_RAGE', 'BOSS_LOW_HEALTH', 'BOSS_DEFEATED'],
    priority: 2,
    cooldown: 2.5,
    emotions: ['panic', 'rage', 'excited', 'defiant', 'anger', 'celebration'],
    viOpeners: [
      'Đù má,', 'Địt mẹ,', 'Tránh ra ngay,', 'Fuck!', 'Coi chừng,',
      'Con Boss kia,', 'Đánh vào đầu nó,', 'Đừng đứng gần,', 'Nó nổi điên rồi,',
      'Chết tiệt,', 'Con rồng đó,', 'Anh em dồn Boss,', 'Báo động đỏ,',
      'Máu nó tụt rồi,', 'Kết liễu nó đi,', 'Cái đéo gì to thế,',
      'Xong đời con Boss,', 'Quái vật khổng lồ,', 'Nó sắp nộ rồi,',
      'Tản ra hai bên,', 'Nhắm thẳng cánh nó,', 'Bình tĩnh đánh,',
      'Địt cụ nó,', 'Chịu hết nổi rồi,'
    ],
    viCores: [
      'con quái vật này to bằng cả quả núi nhìn khiếp vãi chưởng',
      'nó chuẩn bị tung đòn diện rộng toàn bộ né khỏi vòng đỏ gấp',
      'nhắm thẳng vào đầu con Boss mà giã đừng chém dưới chân vô ích',
      'máu nó chuyển đỏ rực rồi sắp bước sang giai đoạn cuồng nộ',
      'tránh luồng lửa khổng lồ nó vừa hít hơi chuẩn bị phun ra',
      'một cú giậm chân của nó thôi làm cả chục thằng bay mất xác',
      'đừng để nó có thời gian hồi máu đánh dồn liên tục vào đi',
      'con Boss thứ hai sắp đáp xuống nữa rồi chuẩn bị tinh thần đi',
      'cuối cùng cũng bẻ gãy được lớp giáp cứng như kim cương của nó',
      'chỉ còn vài phần trăm máu nữa thôi dồn hết tuyệt kỹ đập chết nó',
      'tao chưa bao giờ thấy con Boss nào đánh nhanh và ác đến thế',
      'chém vào khớp cánh để kéo con rồng khổng lồ đó rơi xuống đất',
      'to xác thì sao chứ đứng trước trăm tướng tụi tao vẫn phải nằm',
      'ai đang bị nó khóa mục tiêu thì chạy vòng quanh câu giờ cho đội',
      'địt mẹ nó quay lại vung đuôi quét bay nguyên cả hàng phòng ngự',
      'nó vừa gầm một tiếng mà muốn vỡ tan cả màng nhĩ rồi đây',
      'cuối cùng con quái vật chết tiệt đó cũng gục xuống dưới chân mình',
      'trận đánh Boss này vắt kiệt từng giọt sức lực của cả chiến trường',
      'sao đợt này lắm Boss xuất hiện cùng lúc đến thế hả trời',
      'chia làm hai cánh đánh kèm sườn đừng đứng túm tụm một chỗ',
      'sát thương nó vả một phát bay nửa cây máu sợ vãi đái luôn',
      'giữ khoảng cách an toàn khi nó sạc đầy thanh năng lượng hủy diệt',
      'hạ xong con này tao phải nằm nghỉ ba ngày mới lại sức mất',
      'thằng nào cầm khiên lao lên giữ chân cho tụi tao dồn sát thương'
    ],
    viClosers: [
      'chạy khỏi vùng đỏ!', 'đánh dồn lên!', 'nó sắp gục rồi!', 'quá khốc liệt!',
      'không được sẩy chân!', 'đầu nó hở rồi!', 'xong một đại Boss!', 'giữ mạng đi!',
      'dập tắt nó!', 'nổ tung bầu trời!', 'thật điên rồ!', 'kết thúc nhanh!',
      'bắn hết vào!', 'né lửa gấp!', 'cuồng nộ rồi!', 'hạ gục hoàn toàn!'
    ],
    enLines: [
      ['Fuck, watch out!', 'Holy shit, look at that size,', 'Boss is raging,', 'Aim for the head,', 'Back the fuck up,', 'Finish this monster,', 'Incoming AoE,', 'It is almost dead,'],
      ['that giant freak is about to unleash an arena-wide blast', 'stop hitting its toes and strike straight at its weak spot', 'one stomp from this titan just launched half the squad sky-high', 'keep up the pressure do not let it recover health', 'we have two giant bosses tearing up the battlefield at once', 'scatter immediately before that dragon breath fries everyone', 'it is finally staggering drop every ultimate right now', 'that beast is down and my hands are still shaking'],
      ['dodge now!', 'burn it down!', 'keep hitting!', 'no backing out!', 'pure nightmare!', 'finally dead!', 'scatter!', 'hit harder!']
    ],
    profanityHints: [1, 2, 3, 3, 2]
  },
  {
    id: 'ally_call',
    labelVi: 'Đồng đội gọi nhau',
    targetCount: 1500,
    events: ['ALLY_CALL_HELP', 'ALLY_RESCUE', 'ALLY_ABANDONED'],
    priority: 1,
    cooldown: 2.6,
    emotions: ['panic', 'anger', 'excited', 'confident', 'despair', 'defiant'],
    viOpeners: [
      'Ê thằng kia,', 'Đồng đội ơi,', 'Cứu tao gấp,', 'Mày ở đâu rồi,',
      'Địt mẹ,', 'Quay lại đây,', 'Sang bên này,', 'Tao tới đây,',
      'Đừng chết đấy,', 'Nghe rõ không,', 'Bồ ơi bồ,', 'Hỗ trợ nhanh,',
      'Con mẹ nó,', 'Chạy nhanh lên,', 'Giữ chặt đi,', 'Chị em ơi,',
      'Đợi tao với,', 'Bỏ tao lại à,', 'Tập hợp gấp,', 'Bơm máu đi,'
    ],
    viCores: [
      'bên cánh trái đang bị dồn nặng sang phụ tao giữ chân tụi nó đi',
      'mày đánh trước mặt còn tao vòng ra sau lưng cắt đứt đường rút của nó',
      'tao lao thẳng vào giữa đám địch kéo mày ra khỏi vòng vây đây',
      'đừng có gục xuống lúc này nhé con chó đứng dậy đánh tiếp đi',
      'bỏ tao đứng lại một mình giữa bầy quái mà mày dám cắm đầu chạy à',
      'mau quăng cho tao cái khiên chắn chứ sắp bị đánh sấp mặt rồi',
      'đi sát vào nhau đừng tách ra kẻo từng đứa bị bắt lẻ đấy',
      'tao giữ con Boss ở đây rồi mày tranh thủ hồi máu rồi quay lại',
      'cần hai người sang góc phải dọn sạch đám cung thủ bắn tỉa kia ngay',
      'chờ tao hồi xong tuyệt kỹ rồi hai đứa cùng úp sọt thằng đó',
      'tao thấy mày sắp toang nên mới phi thân từ xa tới cứu đấy',
      'chạy chậm lại một tí đợi tao theo kịp còn phối hợp combo chứ',
      'nếu không có mày chặn đòn vừa rồi chắc tao nằm xuống đất rồi',
      'hợp kích ngay lúc này đi tao đã làm choáng được cả ba thằng',
      'quay đầu lại đánh tiếp đi có tao đứng bọc lót phía sau rồi',
      'lũ địch đang dồn thẳng vào pháp sư nhà mình bảo vệ ngay lập tức',
      'nhìn tín hiệu trên bản đồ rồi tập trung về điểm nóng giữa sân',
      'một mình tao cân không nổi bốn thằng đâu kéo người tới đây nhanh',
      'cảm ơn đã cứu mạng lát tao trả lại gấp đôi ân tình này',
      'đừng có hoảng loạn hít sâu vào rồi bám theo đội hình của tao'
    ],
    viClosers: [
      'nhanh tay lên!', 'tao bọc hậu cho!', 'đừng bỏ cuộc!', 'vào việc ngay!',
      'không được buông!', 'cùng sống cùng chết!', 'sang gấp!', 'tới ngay đây!',
      'giữ vững nhé!', 'bám sát tao!', 'cảm ơn bồ!', 'đừng hèn thế!',
      'đánh tiếp nào!', 'chốt hạ luôn!', 'hợp sức nào!', 'cứu nguy kịp lúc!'
    ],
    enLines: [
      ['Hey, over here!', 'Cover my back,', 'I am coming for you,', 'Don’t you dare die,', 'Get back here, asshole,', 'Need backup now,', 'Watch my flank,', 'On my mark,'],
      ['I am getting gang-banged on the left ridge get over here', 'you take the front while I swing behind their line', 'I just jumped into hell to pull your sorry ass out', 'did you seriously just ditch me to save your own skin', 'hold on two more seconds my heal is almost ready', 'stick together or they are going to pick us off one by one', 'thanks for the save I owe you a big one after this', 'we hit them together on three and wipe them clean'],
      ['hurry up!', 'right behind you!', 'hold steady!', 'move now!', 'you owe me!', 'push together!', 'stay alive!', 'got your back!']
    ],
    profanityHints: [0, 1, 2, 2, 3]
  },
  {
    id: 'revenge_provoke',
    labelVi: 'Trả thù, gây sự',
    targetCount: 1500,
    events: ['PLAYER_SEE_ENEMY', 'ALLY_ARGUMENT', 'PLAYER_KILL_ENEMY'],
    priority: 4,
    cooldown: 3.4,
    emotions: ['hatred', 'rage', 'anger', 'defiant', 'sarcastic', 'confident'],
    viOpeners: [
      'Tao tìm mày mãi,', 'Nhớ mặt tao không,', 'Địt mẹ thằng bẩn,', 'Hôm nay tính sổ,',
      'Đứng lại đi,', 'Nợ máu trả máu,', 'Đồ đâm sau lưng,', 'Đợi tao lâu rồi,',
      'Mày chơi bẩn à,', 'Gặp lại rồi nhé,', 'Lần trước tao trượt,', 'Ngon thì đứng đó,',
      'Địt cụ mày,', 'Cái thằng đánh lén,', 'Trốn kỹ phết nhỉ,', 'Giờ hết chạy rồi,',
      'Mối thù này,', 'Thằng mặt dày,', 'Bớt giả ngu đi,', 'Đếm ngày đi,'
    ],
    viCores: [
      'vừa nãy mày đánh lén từ sau lưng giờ dám nhìn thẳng vào mắt tao không',
      'món nợ trận trước tao ghi sổ kỹ lắm hôm nay tao thu cả vốn lẫn lãi',
      'chơi trò đánh hội đồng úp sọt tao tưởng tao quên được mặt mày à',
      'vào ngay đây tao cho mày biết cảm giác bị nghiền nát không kịp ngáp',
      'cả chiến trường này có thể đổi chủ nhưng riêng mày hôm nay phải nằm',
      'mày vừa chọc đúng tổ ong vò vẽ rồi đấy chuẩn bị đón cơn mưa đòn đi',
      'hôm trước cướp đồ của anh em tao hôm nay tao lột sạch lại từng món',
      'chạy đâu cũng vô ích thôi tao ngửi được mùi của mày từ nửa bản đồ',
      'đừng có cầu xin tha mạng lúc nãy tao ngã mày còn cười khẩy cơ mà',
      'nhát chém này tao tặng riêng cho thằng thích chơi trò tiểu nhân như mày',
      'mười lần tao chết thì mày cũng phải nằm xuống đúng mười lần để trả đủ',
      'tìm mãi giữa đám đông hóa ra mày đang nấp ở góc khuất kia à',
      'người yêu mày còn cười khi tao hạ mày đấy có cay cú không hả',
      'bọn tao ghi thù dai lắm đừng tưởng đổi giáp là thoát được đâu',
      'mày dám đạp lên danh dự phe tao thì đừng hòng rời khỏi đây lành lặn',
      'chuẩn bị tinh thần chịu trận đi tao không nương tay thêm một giây nào',
      'lúc mày thắng nhờ ăn may thì to mồm lắm giờ đối mặt thật xem sao',
      'đây là quả báo dành cho thằng chuyên đi phá trận của người khác'
    ],
    viClosers: [
      'trả đủ luôn!', 'hết đường xin!', 'đợi ngày này lâu rồi!', 'chết chưa con!',
      'xong món nợ!', 'chơi bẩn thì chịu!', 'lần này không tha!', 'nếm mùi đi!',
      'nhớ đời chưa?', 'cay lắm đúng không!', 'tới lượt tao!', 'tính sổ xong!',
      'khóc đi em!', 'không quên đâu!', 'đáp lễ đây!', 'hối hận muộn rồi!'
    ],
    enLines: [
      ['Remember my face?', 'I found your ass,', 'Payback time, bitch,', 'You cheap bastard,', 'Finally caught you,', 'Time to settle this,', 'Thought you got away?', 'Remember me?'],
      ['you stabbed me in the back five minutes ago now face me head on', 'I have been hunting you across this entire damn map', 'no more cheap shots and hiding behind teammates today', 'every single drop of blood you stole gets paid back double', 'you laughed when I went down let us see who laughs now', 'this blade has your fucking name carved straight into it'],
      ['taste that!', 'we are even now!', 'no mercy!', 'pay up!', 'regret it yet?', 'burn in hell!', 'got my revenge!', 'sleep tight!']
    ],
    profanityHints: [1, 2, 3, 2, 3]
  },
  {
    id: 'hurt_pain',
    labelVi: 'Bị đánh, phản ứng đau đớn',
    targetCount: 1200,
    events: ['PLAYER_GET_HIT', 'PLAYER_LOW_HEALTH'],
    priority: 4,
    cooldown: 2.2,
    emotions: ['pain', 'anger', 'panic', 'rage', 'despair', 'defiant'],
    viOpeners: [
      'Á đau vãi,', 'Địt mẹ,', 'Ối trời ơi,', 'Fuck, đau thế,',
      'Con mẹ nó,', 'Đánh gì rát thế,', 'Hự... cứng đấy,', 'Chết tiệt,',
      'Máu phun rồi,', 'Ái chà,', 'Đau điếng người,', 'Địt cụ,',
      'Gãy xương mất,', 'Gắt phết đấy,', 'Đỡ không kịp,', 'Bỏng rát quá,'
    ],
    viCores: [
      'cú chém đó mạnh đến mức tay tao tê dại mất cả cảm giác rồi',
      'đánh lén đúng lúc tao đang né chiêu khác chơi bẩn vãi cả ra',
      'gãi ngứa cũng chưa thấm đâu nhưng tao bắt đầu nóng máu thật rồi đấy',
      'vừa lãnh trọn một combo suýt bay luôn nửa thanh máu trong nháy mắt',
      'cái vũ khí đó nặng như tạ sắt đập thẳng vào sườn tao đau thấu trời',
      'chẳng ai thèm chặn đòn cho tao cả để tao ăn hết sát thương thế này',
      'còn sống là may lắm rồi chậm nửa giây nữa chắc tan xác tại chỗ',
      'hơi choáng nhưng đừng mừng vội tao đứng vững lại được ngay đây',
      'mắt hoa cả lên rồi nhưng đôi tay vẫn cầm chắc vũ khí sẵn sàng chém',
      'lũ khốn này đánh toàn nhắm thẳng chỗ hiểm đau đến chảy nước mắt',
      'lớp giáp vừa nứt toác sau đòn chí mạng đó phải lùi ra chút thôi',
      'mày tưởng một cú như vậy là khuất phục được tao rồi hay sao',
      'nóng rát như bị lửa thiêu vậy nhưng cơn giận còn nóng gấp mười',
      'chịu đòn này xong tao phải trả lại mày gấp ba lần đau đớn hơn',
      'gió rít qua vết thương buốt tận xương nhưng tao chưa gục đâu',
      'thằng này lực tay kinh dị thật chạm nhẹ một phát muốn gãy cổ'
    ],
    viClosers: [
      'đợi đấy tao trả!', 'gắt quá đi!', 'suýt nữa thì chết!', 'đau thấu xương!',
      'tức muốn điên!', 'chưa gục đâu!', 'lùi lại tí!', 'máu chảy ròng ròng!',
      'đánh tiếp đi!', 'tao ghim rồi!', 'không ổn rồi!', 'đỡ đòn tiếp!'
    ],
    enLines: [
      ['Ow, fuck!', 'Shit, that hurt!', 'God damn it,', 'Argh, you bastard,', 'Holy crap,', 'Fuck my ribs,', 'Ugh, cheap hit,', 'Damn, that stings,'],
      ['that strike almost shattered my entire armor set', 'you caught me wide open while I was dodging', 'barely took a scratch but now I am pissed off', 'my health bar just evaporated in one second flat', 'hits like a freight train I need to back off', 'I am bleeding everywhere and still standing tall'],
      ['you will pay!', 'not down yet!', 'cheap bastard!', 'hit me again!', 'damn you!', 'ouch!', 'bring it!', 'fight back!']
    ],
    profanityHints: [1, 2, 3, 2, 1]
  },
  {
    id: 'death_revive',
    labelVi: 'Chết, thất bại, hồi sinh',
    targetCount: 800,
    events: ['PLAYER_DEATH', 'PLAYER_REVIVE', 'DEFEAT'],
    priority: 3,
    cooldown: 3.5,
    emotions: ['despair', 'rage', 'anger', 'hatred', 'defiant', 'excited'],
    viOpeners: [
      'Tao quay lại rồi,', 'Địt, thua thật à,', 'Con mẹ nó,', 'Đứa nào giết tao,',
      'Chết cay thế,', 'Không thể tin được,', 'Hồi sinh xong,', 'Cay vãi chưởng,',
      'Lần này không tha,', 'Sập thật rồi,', 'Máu nóng sôi lại,', 'Trở về từ cõi chết,'
    ],
    viCores: [
      'gục xuống ngay khi kẻ địch chỉ còn đúng một giọt máu tức điên người',
      'hôm nay tao thua ván này nhưng đừng mơ tao bỏ cuộc dễ dàng thế',
      'cánh cửa hồi sinh mở ra rồi lũ vừa cười trên xác tao hãy coi chừng',
      'thằng nào vừa kết liễu tao lúc nãy bước ra đây tao xin cái mạng lại',
      'chẳng qua bị đánh hội đồng nên tao mới nằm xuống chứ solo thì chưa chắc',
      'thất bại đau đớn thật nhưng nó chỉ làm ngọn lửa chiến đấu cháy mạnh hơn',
      'bọn tao quay lại đông đủ hơn và lần này sẽ không còn sai sót nào',
      'cú ngã này coi như nhắc nhở tao đừng bao giờ chủ quan giữa trận',
      'đứng dậy rũ bụi cầm lại vũ khí tao vào quét sạch lại từ đầu đây',
      'một mạng đi rồi đổi lại mười mạng của tụi bay tao thề chắc chắn luôn',
      'tụt tay rồi nhưng trận sau tao nhất định kéo cả đội lật kèo đẹp',
      'cảm giác hồi sinh giữa tiếng hò reo thật sự đã đời không tả nổi'
    ],
    viClosers: [
      'lần này chết chắc!', 'trả giá đi!', 'hẹn trận sau!', 'tao nhớ hết!',
      'không xong đâu!', 'lật kèo thôi!', 'quay lại cực gắt!', 'cay quá trời!',
      'đừng mừng sớm!', 'hết đường chạy!', 'báo thù ngay!', 'sống lại rồi!'
    ],
    enLines: [
      ['I am back, bitches!', 'Fuck, seriously?', 'Who the hell killed me?', 'Not over yet,', 'Back from the dead,', 'That was bullshit,'],
      ['I died with literally one pixel of enemy health left', 'round two starts right now and nobody survives', 'you got lucky jumping me five on one enjoy it while it lasts', 'shaking off the dust and coming straight for your throat', 'defeat stings like hell but we come back twice as nasty'],
      ['round two!', 'run now!', 'payback time!', 'damn it!', 'next time!', 'I am furious!']
    ],
    profanityHints: [1, 2, 3, 2, 2]
  },
  {
    id: 'kill_steal',
    labelVi: 'Cướp mạng, tranh công',
    targetCount: 1000,
    events: ['ALLY_STEAL_KILL', 'PLAYER_KILL_ENEMY', 'ALLY_ARGUMENT'],
    priority: 4,
    cooldown: 3.0,
    emotions: ['anger', 'sarcastic', 'excited', 'teasing', 'defiant', 'rage'],
    viOpeners: [
      'Địt mẹ mày,', 'Thằng chó kia,', 'Mạng của tao,', 'Cảm ơn nhé,',
      'Ê giành công à,', 'Tránh ra mau,', 'Để tao phát cuối,', 'Nhanh tay thế,',
      'Vô duyên vãi,', 'Mặt dày thật,', 'Boss của tao,', 'Bó tay luôn,'
    ],
    viCores: [
      'tao đánh nó từ đầy máu xuống còn một giọt mà mày nhảy vào ăn gọn à',
      'lần sau còn dám thò tay cướp mạng trước mặt tao là tao kệ mẹ mày luôn',
      'một hit cuối cùng của tao rõ ràng sắc nét sao bảng điểm lại ghi tên mày',
      'ai đánh trước thì ăn sau chứ làm gì có kiểu núp bụi chờ vét máng thế',
      'cảm ơn đã làm mềm mục tiêu hộ tao phát kết liễu đẹp như mơ luôn',
      'mày tranh công nhanh hơn cả tốc độ ánh sáng thế này ai mà chơi lại',
      'nhìn lại sát thương tổng đi tao gánh cả team mà mày cứ khoe số mạng',
      'đừng có đứng đó cười khẩy nữa trả lại pha ăn mạng đỉnh cao cho tao',
      'nếu không có tao chém nát giáp nó thì mày còn lâu mới chạm tới được',
      'trận này tao nhường cho một lần thôi lần sau cứ đứng nhìn tao xử lý',
      'chiến công của con Boss khổng lồ này thuộc về tao đừng hòng ai nhận vơ',
      'cú vung kiếm đó tao căn chuẩn từng mili giây mà mày chen ngang vào'
    ],
    viClosers: [
      'ăn hôi quá đỉnh!', 'lần sau biết tay!', 'đồ cướp mạng!', 'đừng có mơ!',
      'tính sổ sau trận!', 'của tao nhé!', 'vét máng tài ghê!', 'cay không bồ?',
      'chia công cho đều!', 'nhận vơ vừa thôi!', 'quá vô liêm sỉ!', 'im miệng lại!'
    ],
    enLines: [
      ['Hey, you stole my kill!', 'Fuck off, that was mine,', 'Thanks for the free kill,', 'Stop ks-ing, asshole,', 'Hands off my prey,'],
      ['I did ninety-nine percent of the damage and you swoop in last second', 'pull that cheap vulture move again and you are on your own', 'look at the damage chart before flexing that stolen badge', 'stay back and let me land the finishing blow myself', 'fastest kill steal in the history of this entire war'],
      ['unbelievable!', 'my frag!', 'cheap vulture!', 'stay back!', 'nice try!', 'no shame!']
    ],
    profanityHints: [1, 2, 3, 2, 3]
  },
  {
    id: 'skills_ultimate',
    labelVi: 'Kỹ năng, tuyệt kỹ',
    targetCount: 1200,
    events: ['PLAYER_ATTACK_START', 'PLAYER_SPIN_ATTACK', 'PLAYER_ATTACK_HIT'],
    priority: 3,
    cooldown: 2.8,
    emotions: ['excited', 'confident', 'rage', 'defiant', 'anger'],
    viOpeners: [
      'Tránh hết ra,', 'Địt, mạnh thế,', 'Ăn trọn chiêu này,', 'Tuyệt kỹ tối thượng,',
      'Nếm mùi đi,', 'Khai mở toàn lực,', 'Hủy diệt tất cả,', 'Đỡ nổi không,',
      'Bùng nổ nào,', 'Sấm sét giáng xuống,', 'Không ai thoát được,', 'Tao tung chiêu cuối,'
    ],
    viCores: [
      'đòn xoáy ba trăm sáu mươi độ này quét bay sạch mọi thứ đứng xung quanh',
      'dồn hết năng lượng vào một nhát chém xé toạc cả bầu trời trước mặt',
      'ngọn lửa cuồng nộ thiêu rụi toàn bộ lớp giáp phòng thủ của chúng nó',
      'luồng sét đánh thẳng xuống giữa đội hình khiến cả đám cứng đờ tại chỗ',
      'chẳng có nơi nào đủ xa để né khỏi bán kính nổ kinh thiên động địa này',
      'cú chưởng kết hợp với tốc độ lao đi làm mặt đất nứt toác từng mảng',
      'hố đen năng lượng đang hút sạch tất cả tụi bay vào trung tâm tâm chấn',
      'bão kiếm giáng xuống như mưa rào cắt nát từng mảnh ý chí đối thủ',
      'chiêu thức này tao tập suốt mấy mùa chỉ chờ đúng khoảnh khắc hôm nay',
      'tăng tốc tối đa kích hoạt trạng thái cuồng chiến nghiền nát cả bản đồ',
      'đòn đánh chuẩn xác xuyên thẳng hàng ngũ quét sạch không chừa một tên',
      'cả màn hình rung chuyển dữ dội sau cú va chạm chấn động khủng khiếp'
    ],
    viClosers: [
      'tan xác đi!', 'cháy rụi nào!', 'đẹp mắt chưa!', 'nổ tung bầu trời!',
      'không còn đường né!', 'quét sạch luôn!', 'hủy diệt!', 'chết sạch đi!',
      'mạnh vãi chưởng!', 'gục ngay!', 'một hit bay màu!', 'vô song!'
    ],
    enLines: [
      ['Clear the fucking way!', 'Eat my ultimate!', 'Watch this shit!', 'Full power unleashed!', 'Feel the wrath!', 'Incoming wipeout!'],
      ['this spinning blade storm is about to shred everyone in range', 'one devastating strike right through the center of your squad', 'lightning and fire crashing down straight on top of your heads', 'say goodbye to your armor this technique breaks everything', 'charging up to max output brace for the shockwave'],
      ['boom!', 'shattered!', 'dodge that!', 'obliterated!', 'lights out!', 'total ruin!']
    ],
    profanityHints: [0, 1, 2, 2, 3]
  },
  {
    id: 'fly_jump_dash',
    labelVi: 'Bay, nhảy, dash',
    targetCount: 1000,
    events: ['PLAYER_JUMP', 'PLAYER_FLY', 'PLAYER_DASH', 'PLAYER_DODGE'],
    priority: 5,
    cooldown: 3.1,
    emotions: ['excited', 'confident', 'teasing', 'sarcastic', 'anger'],
    viOpeners: [
      'Đuổi trên trời đi,', 'Hụt rồi nhé,', 'Nhanh như gió,', 'Địt mẹ,',
      'Bật nhảy cực cao,', 'Tao bổ xuống đây,', 'Lướt như tia chớp,', 'Chậm quá em ơi,',
      'Né mượt chưa,', 'Bay lượn tự do,', 'Chớp mắt mất dạng,', 'Tốc độ tối đa,'
    ],
    viCores: [
      'mới chớp mắt một cái tao đã lướt sang tận sau lưng mày rồi đấy',
      'nó bay nhanh thế kia không bật phản lực đuổi theo là mất dấu ngay',
      'từ trên cao lao thẳng xuống đầu con Boss như một viên thiên thạch nóng',
      'vừa lộn một vòng trên không né trọn năm đòn đánh liền quá đẳng cấp',
      'nhảy vọt lên ngọn núi đá rồi xoay người phản công bất ngờ khiến nó choáng',
      'cú trượt dài né chiêu sát nút làm tia lửa tóe sáng cả mặt đường',
      'không chiến trên tầng mây mới là sân chơi thực thụ của tao đấy con chó',
      'vung kiếm xoay tròn giữa không trung chặt đứt đường bay của đối thủ',
      'đạp gió vượt vực thẳm chỉ trong đúng một nhịp thở không kịp chớp mắt',
      'tao vừa biến mất khỏi tầm mắt mày và hiện ra ngay sát bên tai rồi'
    ],
    viClosers: [
      'đuổi kịp không?', 'bay lên nào!', 'chóng mặt chưa!', 'mượt vãi!',
      'không chạm được đâu!', 'đáp đất giáng đòn!', 'quá nhanh!', 'rơi xuống đi!',
      'hụt sạch nhé!', 'bắt sao được!', 'đỉnh cao tốc độ!', 'xé gió!'
    ],
    enLines: [
      ['Catch me in the sky!', 'Too slow, bitch!', 'Coming in hot!', 'Missed by a mile!', 'Watch me fly!', 'Blink and you lose!'],
      ['taking this fight straight above the clouds let us see you fly', 'just dashed clean through your entire combo without a scratch', 'diving straight down from orbit to smash your skull in', 'you are swinging at pure air while I circle above you', 'high-speed dash straight behind your spine good luck reacting'],
      ['whew!', 'missed me!', 'speed demon!', 'up top!', 'touchdown!', 'nope!']
    ],
    profanityHints: [0, 1, 1, 2, 2]
  },
  {
    id: 'siege_war',
    labelVi: 'Công thành, chiến tranh',
    targetCount: 1000,
    events: ['SIEGE_GATE_BREAK', 'ARMY_CHARGE', 'MASS_BATTLE_START'],
    priority: 2,
    cooldown: 3.0,
    emotions: ['rage', 'excited', 'confident', 'anger', 'defiant'],
    viOpeners: [
      'Đập cổng đi,', 'Phá thành ngay,', 'Địt mẹ,', 'Xông vào trong,',
      'Toàn quân tiến công,', 'Thủ chắc tường thành,', 'Pháo binh khai hỏa,', 'Đổ bộ đi,',
      'Nó sập rồi,', 'Giữ chặt cửa ải,', 'Chiếm cứ điểm,', 'Phản kích thôi,'
    ],
    viCores: [
      'cánh cổng sắt dày cộp cuối cùng cũng nứt toác sau đợt công kích tổng lực',
      'chúng nó cố thủ bên trong đông như kiến dồn đội hình phá tung hàng rào',
      'đưa hết quân chủ lực tràn qua khe vỡ chiếm ngay khu vực trung tâm thành',
      'mưa tên và đá lửa dội xuống đầu liên tục giơ cao khiên mà tiến lên',
      'phá sập tháp canh phía bắc để cắt đứt hỏa lực tầm xa của quân địch',
      'không để một tên địch nào kịp chạy về đóng kín cổng trong lại nữa',
      'lá cờ chiến thắng sắp tung bay trên đỉnh pháo đài kiên cố này rồi',
      'tường thành lung lay dữ dội rồi thêm một đợt công phá nữa là sụp đổ',
      'bọn phòng thủ bắt đầu hoảng loạn bỏ chạy dồn lên quét sạch hết luôn',
      'ai giữ được cứ điểm này đến hết giờ sẽ thống trị toàn bộ chiến trường'
    ],
    viClosers: [
      'cổng vỡ rồi!', 'tràn vào!', 'chiếm pháo đài!', 'không dừng lại!',
      'phá tan tất cả!', 'tiến quân!', 'giữ lấy thành!', 'thắng chắc rồi!',
      'đạp đổ tường!', 'tổng tiến công!'
    ],
    enLines: [
      ['Break that fucking gate!', 'Storm the fortress!', 'Hold the damn wall!', 'The gate is down!', 'Breach, breach, breach!'],
      ['smash through the iron doors before their reinforcements arrive', 'pour every single unit through the breach and seize the courtyard', 'they are turtling hard behind those walls blow them sky high', 'protect the siege front and drown their archers in steel', 'the stronghold is cracking one more massive push finishes it'],
      ['move in!', 'take the keep!', 'forward!', 'crush the defense!', 'victory awaits!']
    ],
    profanityHints: [1, 2, 2, 3, 1]
  },
  {
    id: 'victory_celebrate',
    labelVi: 'Chiến thắng, ăn mừng',
    targetCount: 800,
    events: ['VICTORY', 'BOSS_DEFEATED'],
    priority: 2,
    cooldown: 3.5,
    emotions: ['celebration', 'excited', 'confident', 'sarcastic', 'teasing'],
    viOpeners: [
      'Địt mẹ, thắng rồi!', 'Quá đã luôn,', 'Xong phim rồi,', 'Thấy tao nói chưa,',
      'Vô địch rồi,', 'Anh em đỉnh quá,', 'Quét sạch bản đồ,', 'Hạ màn đẹp,',
      'GG dễ vãi,', 'Nâng ly ăn mừng,', 'Hết đối thủ rồi,', 'Chiến thắng vang dội,'
    ],
    viCores: [
      'một trận đại chiến điên rồ và cuối cùng tụi mình vẫn đứng trên đỉnh cao',
      'cả bọn địch gáy vang trời lúc đầu giờ nằm rạp hết dưới đất im thin thít',
      'ai còn nghi ngờ sức mạnh của đội mình thì mở to mắt ra mà nhìn bảng điểm',
      'phối hợp nhịp nhàng từ đầu tới cuối đánh không có một điểm chê nào luôn',
      'đánh xong con Boss cuối cùng cảm giác nhẹ nhõm sung sướng đến nổi da gà',
      'lưu lại trận này làm tư liệu để đời cho đám đàn em học hỏi dần đi',
      'chiến trường rộng lớn thế này mà không ai cản nổi bước tiến của phe mình',
      'hôm nay tất cả anh em đều đánh quá cháy xứng đáng nhận trọn vinh quang'
    ],
    viClosers: [
      'quá xuất sắc!', 'dễ như ăn kẹo!', 'huyền thoại luôn!', 'bất bại!',
      'tắt điện hết!', 'đỉnh cao!', 'về mở tiệc thôi!', 'cảm ơn anh em!',
      'không ai cản nổi!', 'tuyệt vời!'
    ],
    enLines: [
      ['Fuck yeah, we won!', 'Easy fucking game!', 'Victory is ours!', 'What a slaughter!', 'Total domination!'],
      ['told you from the start nobody could stop our squad today', 'every single boss and rival dropped flat right at our feet', 'pure teamwork, insane skill, and zero mercy from start to finish', 'that was the wildest battle of my entire life and we crushed it'],
      ['GGs!', 'unstoppable!', 'champions!', 'party time!', 'legendary!']
    ],
    profanityHints: [0, 1, 2, 2, 1]
  },
  {
    id: 'comedy_roast',
    labelVi: 'Cà khịa hài hước',
    targetCount: 1500,
    events: ['PLAYER_ATTACK_MISS', 'PLAYER_DODGE', 'ALLY_ARGUMENT'],
    priority: 5,
    cooldown: 3.4,
    emotions: ['sarcastic', 'teasing', 'excited', 'confident'],
    viOpeners: [
      'Địt, buồn cười quá,', 'Ê hỏi thật,', 'Mày bị mù à,', 'Chưa ăn sáng à,',
      'Đùa tao à,', 'Ảo ma thật đấy,', 'Nhìn mà phát khóc,', 'Tập lại đi em,',
      'Cứu cánh hộ,', 'Hài vãi chưởng,', 'Gà quá đi,', 'Thôi nghỉ đi,'
    ],
    viCores: [
      'mày đang đánh nhau thật hay đang múa quạt biểu diễn văn nghệ thế kia',
      'chém mười phát trượt cả chín phát rưỡi chắc đến con quái cũng thương hại',
      'con Boss kia vừa đi vừa ngáp chắc tại chưa kịp ăn sáng nên yếu xìu',
      'cái cách mày né chiêu y hệt người lần đầu sờ vào bàn phím máy tính vậy',
      'cây kiếm to gấp đôi người mà vung lên nhẹ hơn cả cái chổi lông gà',
      'bạn ơi mạng lag hay não lag mà đứng ngơ ngác nhìn tao đánh thế',
      'mày lăn lộn một hồi xong tự vấp ngã ngay trước mặt đối thủ hài điên',
      'xây đồ cho ngầu vào xong chạy ra chiến trường ba giây đã nằm ngắm mây',
      'tao tưởng mày là tướng chủ lực ai dè chuyên gia tạo tiếng cười cho cả đội',
      'cái đòn đó đánh trúng không khí cực mạnh chắc làm đám ruồi sợ phát khiếp',
      'mày mà đánh trượt thêm lần nữa tao xin phép tắt màn hình cười cho đỡ mệt',
      'cầm cung bắn gần sát mặt mà vẫn bay trượt qua đầu cả ba mét chịu thua'
    ],
    viClosers: [
      'cười xỉu mất!', 'gà thế không biết!', 'về luyện thêm đi!', 'quê quá đi!',
      'tắt mic đi ngủ!', 'diễn hài à?', 'chán chả buồn nói!', 'múa đẹp đấy!',
      'ai tuyển ông vậy?', 'đau bụng vì cười!', 'hết cứu nổi!', 'não để đâu?'
    ],
    enLines: [
      ['Haha, what the fuck?', 'Are you blind, bro?', 'Nice air swing!', 'Did you forget breakfast?', 'Comedy gold right here,'],
      ['are we actually fighting or did you sign up for a dance recital', 'ten swings and not a single hit even the boss feels bad for you', 'that dodge looked like you slammed your face onto the keyboard', 'all that shiny armor just to trip and eat dirt in three seconds', 'you just intimidated a whole flock of invisible flies with that swing'],
      ['hilarious!', 'uninstall please!', 'embarrassing!', 'keep dancing!', 'so bad!', 'classic!']
    ],
    profanityHints: [0, 1, 1, 2, 2]
  },
  {
    id: 'free_banter',
    labelVi: 'Hội thoại tự do',
    targetCount: 1500,
    events: ['PLAYER_SEE_ENEMY', 'ALLY_CALL_HELP', 'ALLY_ARGUMENT', 'MASS_BATTLE_START'],
    priority: 5,
    cooldown: 3.8,
    emotions: ['confident', 'teasing', 'excited', 'sarcastic', 'anger', 'celebration'],
    viOpeners: [
      'Này ông bạn,', 'Nghe tao nói này,', 'Nói thật nhé,', 'Trận này căng đấy,',
      'Để ý chút đi,', 'Lần trước tao thấy,', 'Ê có ai để ý,', 'Chiến trường hôm nay,',
      'Nhớ dặn đấy,', 'Đừng coi thường,', 'Khoan đã nào,', 'Hỏi nhỏ một câu,'
    ],
    viCores: [
      'vũ khí mới tao rèn hồi sáng chém vào giáp nặng nghe sướng tay thật sự',
      'đám bên phe kia dạo này di chuyển khôn hơn trước nhiều phải cẩn thận góc mù',
      'hồi nãy tao suýt bị con rồng phun lửa nướng chín may kịp lộn sang khe đá',
      'mỗi lần đánh trận đông người thế này tim đập thình thịch đã hơn cả uống cà phê',
      'mày có cảm giác hôm nay hai con Boss phối hợp với nhau như có đầu óc không',
      'nhìn lại vết sẹo trên giáp tao đi toàn kỷ niệm trận thua đau đớn mùa trước',
      'đứa nào đứng gần tao cứ bám sát mà đánh lát còn chia nhau chiến lợi phẩm',
      'nếu hôm nay sống sót qua đợt càn quét này tao đãi cả đội một chầu linh đình',
      'mấy thằng thích gáy lúc mở màn thường là mấy thằng nằm đầu tiên lúc giao tranh',
      'chịu khó nhìn bản đồ nhỏ thường xuyên để khỏi bị tụi nó đánh úp sau lưng',
      'cái thời tiết sấm sét mù mịt thế này đánh giáp lá cà nhìn ngầu điện ảnh vãi',
      'tao để dành đúng chiêu cuối từ đầu trận tới giờ chờ có cơ hội đẹp là bung'
    ],
    viClosers: [
      'chuẩn bị nhé!', 'hiểu ý chưa?', 'tính trước cho chắc!', 'đi cùng tao!',
      'thế mới vui!', 'nhớ kỹ đấy!', 'đừng chủ quan!', 'sắp nóng rồi!',
      'xong trận nói tiếp!', 'cháy lên nào!'
    ],
    enLines: [
      ['Hey, quick thought,', 'Real talk,', 'Not gonna lie,', 'Between us,', 'Heads up,'],
      ['this new blade slices through heavy armor like warm butter', 'the enemy squad is rotating way smarter than last match', 'this thunderstorm makes the whole battlefield look like a movie', 'keep one eye on the minimap so nobody jumps us from behind', 'if we survive this wave drinks are totally on me tonight'],
      ['stay sharp!', 'just saying!', 'you got it?', 'good luck!', 'let’s roll!']
    ],
    profanityHints: [0, 0, 1, 1, 2]
  },
  {
    id: 'special_situation',
    labelVi: 'Bình luận tình huống đặc biệt',
    targetCount: 1000,
    events: ['BOSS_SPAWN', 'BOSS_RAGE', 'SIEGE_GATE_BREAK', 'MASS_BATTLE_CHAOS', 'VICTORY'],
    priority: 2,
    cooldown: 3.6,
    emotions: ['excited', 'panic', 'celebration', 'defiant', 'rage'],
    viOpeners: [
      'Tình huống cực căng!', 'Cảnh tượng điên rồ!', 'Chuyển biến bất ngờ!', 'Khoảnh khắc lịch sử!',
      'Bùng nổ toàn diện!', 'Nguy cấp tột độ!', 'Bước ngoặt trận đấu!', 'Định mệnh điểm danh!',
      'Sấm sét nổi dậy!', 'Hào quang xuất hiện!'
    ],
    viCores: [
      'hai đại Boss khổng lồ vừa xuất hiện cùng lúc khiến cả bầu trời như sụp đổ xuống',
      'giữa cơn mưa sấm sét cả trăm chiến binh vẫn lao vào nhau không hề chùn bước',
      'một pha lật kèo ngoạn mục khi đội hình chỉ còn vài người trụ vững giữa tâm bão',
      'luồng năng lượng va chạm giữa hai phe tạo ra sóng chấn động hất tung cả mặt đất',
      'khoảnh khắc cổng thành sụp đổ toàn bộ binh đoàn tràn vào như thác lũ không cản nổi',
      'chỉ còn đúng ba giây cuối cùng một nhát chém chí mạng đã thay đổi toàn bộ cục diện',
      'con rồng nổi giận vươn cánh che kín cả vầng mặt trời gieo bóng tối xuống chiến trường',
      'chiến binh trẻ bất ngờ bật nộ đánh gục ba đối thủ liền giữa tiếng hò reo vang dội'
    ],
    viClosers: [
      'quá kịch tính!', 'không thể rời mắt!', 'đỉnh cao cảm xúc!', 'nhớ mãi trận này!',
      'nổi hết da gà!', 'cực kỳ mãn nhãn!', 'thật phi thường!', 'bùng cháy!'
    ],
    enLines: [
      ['Insane turning point!', 'Pure cinema right now!', 'Unbelievable chaos!', 'Historic moment!', 'Red alert!'],
      ['two colossal bosses are tearing the sky apart right in the middle of the war', 'the entire battlefield just erupted in a chain reaction of shockwaves', 'one miraculous comeback strike just flipped the whole fight upside down', 'thunder cracks overhead as a hundred warriors collide at full throttle'],
      ['unforgettable!', 'sheer insanity!', 'what a clash!', 'legendary!']
    ],
    profanityHints: [0, 1, 2, 1, 2]
  },
];

// Additional Vietnamese authentic nuance modifiers to avoid robotic repetition while staying 100% unique
const CONTEXT_TAGS_BY_CAT = {
  taunt_insult: ['taunt', 'pvp', 'insult', 'aggro'],
  chase_flee: ['chase', 'flee', 'movement', 'survival'],
  mass_brawl: ['mass_battle', 'chaos', 'squad', 'frontline'],
  boss_fight: ['boss', 'raid', 'danger', 'headshot'],
  ally_call: ['ally', 'teamwork', 'rescue', 'callout'],
  revenge_provoke: ['revenge', 'grudge', 'duel', 'payback'],
  hurt_pain: ['hurt', 'damage', 'reaction', 'low_hp'],
  death_revive: ['death', 'revive', 'respawn', 'defeat'],
  kill_steal: ['kill_steal', 'credit', 'argument', 'last_hit'],
  skills_ultimate: ['skill', 'ultimate', 'spin', 'burst'],
  fly_jump_dash: ['flight', 'jump', 'dash', 'aerial'],
  siege_war: ['siege', 'gate', 'war', 'objective'],
  victory_celebrate: ['victory', 'celebrate', 'gg', 'hype'],
  comedy_roast: ['comedy', 'roast', 'sarcasm', 'funny'],
  free_banter: ['banter', 'social', 'ambient', 'lore'],
  special_situation: ['event', 'special', 'climax', 'dramatic'],
};

// Signature hand-authored anchor lines included verbatim inside exact matching categories
const AUTHORED_SIGNATURES = {
  taunt_insult: [
    ['Ê con chó, đợi tao với!', 'vi', 'PLAYER_START_CHASE', 'defiant', 2],
    ['Ngon thì vào đây!', 'vi', 'PLAYER_SEE_ENEMY', 'defiant', 1],
    ['Mày đánh được tao không?', 'vi', 'PLAYER_SEE_ENEMY', 'sarcastic', 0],
    ['Con chó, làm gì được tao?', 'vi', 'PLAYER_SEE_ENEMY', 'sarcastic', 2],
    ['Địt mẹ, tao chấp cả đám!', 'vi', 'PLAYER_SEE_ENEMY', 'confident', 3],
    ['Địt mẹ mày, đánh tiếp đi!', 'vi', 'PLAYER_ATTACK_START', 'rage', 3],
    ['Mày bị điên à?', 'vi', 'ALLY_ARGUMENT', 'anger', 1],
    ['Bố đập chết mày!', 'vi', 'PLAYER_ATTACK_START', 'rage', 2],
    ['Fuck you!', 'en', 'PLAYER_SEE_ENEMY', 'anger', 3],
    ['What the fuck!', 'en', 'PLAYER_GET_HIT', 'panic', 3],
    ['Son of a bitch!', 'en', 'PLAYER_GET_HIT', 'rage', 3],
    ['Motherfucker!', 'en', 'PLAYER_ATTACK_START', 'rage', 3],
  ],
  chase_flee: [
    ['Đứng lại cho tao!', 'vi', 'PLAYER_START_CHASE', 'anger', 0],
    ['Địt mẹ, chạy nhanh thế!', 'vi', 'PLAYER_START_CHASE', 'excited', 3],
    ['Mày tưởng thoát được à?', 'vi', 'PLAYER_START_CHASE', 'confident', 0],
    ['Quay lại đây, tao chưa đánh xong!', 'vi', 'PLAYER_TARGET_ESCAPES', 'anger', 0],
    ['Địt mẹ, chúng nó đông quá!', 'vi', 'PLAYER_LOW_HEALTH', 'panic', 3],
    ['Cứu tao với, con mẹ nó!', 'vi', 'ALLY_CALL_HELP', 'panic', 2],
    ['Chạy đi! Đừng đứng đó!', 'vi', 'PLAYER_LOW_HEALTH', 'panic', 0],
    ['Fuck, tao sắp bị bắt rồi!', 'vi', 'PLAYER_LOW_HEALTH', 'panic', 3],
    ['Get the fuck over here!', 'en', 'PLAYER_START_CHASE', 'rage', 3],
    ["Don't fucking run away!", 'en', 'PLAYER_TARGET_ESCAPES', 'rage', 3],
  ],
  boss_fight: [
    ['Đù, con gì to thế?', 'vi', 'BOSS_SPAWN', 'excited', 1],
    ['Địt, Boss xuất hiện rồi!', 'vi', 'BOSS_SPAWN', 'panic', 2],
    ['Anh em chuẩn bị, con này không dễ chơi đâu!', 'vi', 'BOSS_SPAWN', 'confident', 0],
    ['Mày to xác thì tao cũng không sợ!', 'vi', 'BOSS_SPAWN', 'defiant', 0],
    ['Địt mẹ, nó điên thật rồi!', 'vi', 'BOSS_RAGE', 'panic', 3],
    ['Tránh ra! Nó sắp tung kỹ năng!', 'vi', 'BOSS_ATTACK', 'panic', 0],
    ['Fuck! Chạy khỏi vùng đó!', 'vi', 'BOSS_ATTACK', 'panic', 3],
    ['Nó sắp gục rồi!', 'vi', 'BOSS_LOW_HEALTH', 'excited', 0],
    ['Đánh tiếp, đừng để nó hồi máu!', 'vi', 'BOSS_LOW_HEALTH', 'confident', 0],
    ['Địt, kết thúc nó đi!', 'vi', 'BOSS_LOW_HEALTH', 'excited', 2],
    ['Địt mẹ, cuối cùng cũng hạ được!', 'vi', 'BOSS_DEFEATED', 'celebration', 3],
    ['To xác thế mà cũng nằm à?', 'vi', 'BOSS_DEFEATED', 'sarcastic', 0],
    ['Con Boss này làm tao mệt vãi!', 'vi', 'BOSS_DEFEATED', 'celebration', 1],
    ['Địt mẹ, sao lắm Boss thế?', 'vi', 'BOSS_SPAWN', 'panic', 3],
    ['Tránh lửa! Nó phun lửa!', 'vi', 'BOSS_ATTACK', 'panic', 0],
    ['Đánh vào cánh nó!', 'vi', 'BOSS_ATTACK', 'confident', 0],
    ['Holy shit!', 'en', 'BOSS_RAGE', 'panic', 3],
  ],
  ally_call: [
    ['Ê thằng kia, sang đây!', 'vi', 'ALLY_CALL_HELP', 'anger', 1],
    ['Mày đánh bên trái, tao vòng sau!', 'vi', 'ALLY_CALL_HELP', 'confident', 0],
    ['Địt, hỗ trợ tao nhanh lên!', 'vi', 'ALLY_CALL_HELP', 'panic', 2],
    ['Ê con chó, bỏ tao lại à?', 'vi', 'ALLY_ABANDONED', 'anger', 2],
    ['Địt mẹ, quay lại cứu tao!', 'vi', 'ALLY_ABANDONED', 'panic', 3],
    ['Tao tới cứu mày đây!', 'vi', 'ALLY_RESCUE', 'confident', 0],
    ['Đừng chết đấy, con chó!', 'vi', 'ALLY_RESCUE', 'teasing', 2],
    ['Đứng dậy, còn phải đánh tiếp!', 'vi', 'ALLY_RESCUE', 'confident', 0],
  ],
  revenge_provoke: [
    ['Địt mẹ, thằng nào đánh lén tao?', 'vi', 'PLAYER_GET_HIT', 'rage', 3],
    ['Mày chơi bẩn à?', 'vi', 'PLAYER_GET_HIT', 'anger', 0],
    ['Đợi đấy, tao quay lại xử mày!', 'vi', 'PLAYER_GET_HIT', 'hatred', 0],
    ['Tao tìm mày mãi rồi!', 'vi', 'PLAYER_SEE_ENEMY', 'hatred', 0],
    ['Mày nhớ tao không? Hôm nay trả đủ!', 'vi', 'PLAYER_SEE_ENEMY', 'hatred', 0],
    ['Địt mẹ, tao tin nhầm người rồi!', 'vi', 'ALLY_ARGUMENT', 'anger', 3],
  ],
  kill_steal: [
    ['Địt mẹ, Boss của tao!', 'vi', 'ALLY_STEAL_KILL', 'rage', 3],
    ['Mày tránh ra, để tao kết liễu!', 'vi', 'ALLY_STEAL_KILL', 'anger', 0],
    ['Thằng chó, đừng cướp mạng của tao!', 'vi', 'ALLY_STEAL_KILL', 'rage', 2],
    ['Địt mẹ, tao đánh gần chết rồi!', 'vi', 'ALLY_STEAL_KILL', 'rage', 3],
    ['Thằng chó, mày cướp mạng của tao!', 'vi', 'ALLY_STEAL_KILL', 'anger', 2],
    ['Lần sau đừng hòng tranh với tao!', 'vi', 'ALLY_STEAL_KILL', 'defiant', 0],
  ],
  comedy_roast: [
    ['Đánh kiểu gì mà trượt hết thế?', 'vi', 'PLAYER_ATTACK_MISS', 'sarcastic', 0],
    ['Mày đang đánh nhau hay đang múa đấy?', 'vi', 'PLAYER_ATTACK_MISS', 'teasing', 0],
    ['Địt, nhìn mày đánh tao buồn cười quá!', 'vi', 'PLAYER_ATTACK_MISS', 'sarcastic', 2],
    ['Con Boss kia chắc chưa ăn sáng!', 'vi', 'BOSS_LOW_HEALTH', 'teasing', 0],
  ],
  mass_brawl: [
    ['Anh em, dồn vào nó!', 'vi', 'MASS_BATTLE_START', 'excited', 0],
    ['Địt mẹ, đánh hội đồng nó!', 'vi', 'MASS_BATTLE_CHAOS', 'rage', 3],
    ['Địt mẹ, chúng nó vây kín rồi!', 'vi', 'MASS_BATTLE_CHAOS', 'panic', 3],
    ['Fuck, không còn đường chạy!', 'vi', 'MASS_BATTLE_CHAOS', 'panic', 3],
  ],
  siege_war: [
    ['Đập cổng đi, nhanh lên!', 'vi', 'SIEGE_GATE_BREAK', 'excited', 0],
    ['Địt mẹ, chúng nó thủ đông thế!', 'vi', 'SIEGE_GATE_BREAK', 'anger', 3],
    ['Phá cái cổng chết tiệt này!', 'vi', 'SIEGE_GATE_BREAK', 'rage', 1],
    ['Anh em xông lên!', 'vi', 'ARMY_CHARGE', 'excited', 0],
  ],
  victory_celebrate: [
    ['Địt mẹ, thắng rồi!', 'vi', 'VICTORY', 'celebration', 3],
    ['Quá đã!', 'vi', 'VICTORY', 'celebration', 0],
    ['Thấy chưa, tao bảo mà!', 'vi', 'VICTORY', 'confident', 0],
    ['Anh em hôm nay đánh đẹp đấy!', 'vi', 'VICTORY', 'celebration', 0],
  ],
  death_revive: [
    ['Địt, thua thật rồi à?', 'vi', 'DEFEAT', 'despair', 2],
    ['Con mẹ nó, cay thế!', 'vi', 'PLAYER_DEATH', 'anger', 2],
    ['Lần sau tao quay lại!', 'vi', 'DEFEAT', 'defiant', 0],
    ['Tao quay lại rồi đây!', 'vi', 'PLAYER_REVIVE', 'excited', 0],
    ['Đứa nào vừa giết tao?', 'vi', 'PLAYER_REVIVE', 'anger', 0],
    ['Địt, lần này không tha!', 'vi', 'PLAYER_REVIVE', 'rage', 2],
  ],
  fly_jump_dash: [
    ['Đuổi theo nó trên trời!', 'vi', 'PLAYER_FLY', 'excited', 0],
    ['Địt mẹ, nó bay nhanh thế!', 'vi', 'PLAYER_FLY', 'panic', 3],
    ['Tao bổ xuống đây!', 'vi', 'PLAYER_FLY', 'confident', 0],
    ['Fuck, nó vừa biến đi đâu rồi?', 'vi', 'PLAYER_DASH', 'panic', 3],
    ['Tao bắt kịp mày rồi!', 'vi', 'PLAYER_CATCH_TARGET', 'confident', 0],
  ],
};

function normalizeText(s) {
  return s.toLowerCase().replace(/\s+/g, ' ').trim();
}

function estimateProfanity(text) {
  const lower = text.toLowerCase();
  if (/(địt mẹ|địt cụ|đéo|motherfucker|fuck you|son of a bitch|don't fucking|get the fuck|fucking)/i.test(lower)) return 3;
  if (/(địt|con mẹ nó|chó|khốn|fuck|holy shit|bastard|asshole|bitch|shit)/i.test(lower)) return 2;
  if (/(đù|cay|ngu|điên|rác|cút|damn|hell|crap|idiot|loser)/i.test(lower)) return 1;
  return 0;
}

function buildCategoryLines(spec, globalSeen, globalSeqRef) {
  const lines = [];
  const localSeen = new Set();

  const tryAdd = (text, language, event, emotion, explicitProf, voiceObj, extraTag) => {
    const clean = text.replace(/\s+/g, ' ').trim();
    const norm = normalizeText(clean);
    if (!clean || norm.length < 4) return false;
    if (localSeen.has(norm) || globalSeen.has(norm)) return false;
    localSeen.add(norm);
    globalSeen.add(norm);

    const idNum = globalSeqRef.value++;
    const voice = voiceObj || (idNum % 10 < 6 ? MALE_VOICES[idNum % MALE_VOICES.length] : FEMALE_VOICES[idNum % FEMALE_VOICES.length]);
    const prof = explicitProf !== undefined ? explicitProf : estimateProfanity(clean);
    const urgency = prof >= 3 || emotion === 'panic' || emotion === 'rage' ? 5 : emotion === 'anger' || emotion === 'excited' ? 4 : 3;
    const tags = [...CONTEXT_TAGS_BY_CAT[spec.id]];
    if (extraTag) tags.push(extraTag);
    if (language === 'en') tags.push('english');

    lines.push({
      id: `DLG_${spec.id.toUpperCase().slice(0, 6)}_${String(idNum).padStart(5, '0')}`,
      text: clean,
      language,
      voiceId: voice.voiceId,
      gender: voice.gender,
      personality: voice.personalityGroup,
      triggerEvent: event,
      category: spec.id,
      emotion,
      profanityLevel: prof,
      urgency,
      priority: spec.priority,
      cooldownSec: spec.cooldown,
      subtitle: clean,
      audioAsset: {
        provider: 'auto',
        voiceVi: voice.baseVoiceVi,
        voiceEn: voice.baseVoiceEn,
        geminiVoice: voice.geminiVoice,
        rate: voice.rate,
        pitchShiftCents: voice.pitchShiftCents,
      },
      contextTags: tags,
      variationGroup: `${spec.id}_${emotion}_${language}`,
    });
    return true;
  };

  // 1. Hand-authored signature lines first
  const authored = AUTHORED_SIGNATURES[spec.id] || [];
  for (const [text, lang, ev, em, prof] of authored) {
    tryAdd(text, lang, ev, em, prof, undefined, 'signature');
  }

  // Extra situational tails to create deeply distinct phrasing combinations across 20k+ lines without trivial word swaps
  const viMidTags = [
    '', ' giữa trận hỗn loạn này', ' ngay trước mặt cả hai phe', ' lúc máu đang sôi sục',
    ' khi tiếng nổ rền vang khắp nơi', ' không kịp chớp mắt luôn', ' ngay tại điểm nóng này',
    ' giữa lúc đội hình đang xé toạc', ' trong tích tắc sinh tử', ' khi cả bầu trời rực lửa',
    ' mà chẳng cần suy nghĩ nhiều', ' với tốc độ điên cuồng', ' trước khi trời sập xuống',
    ' giữa cơn bão kỹ năng', ' lúc anh em đang chờ lệnh', ' không một chút do dự',
    ' đúng kiểu chiến trường thực thụ', ' khiến ai nấy đều phát run', ' nghe xong muốn lao vào ngay',
    ' làm rung chuyển cả bản đồ', ' khi lửa đạn phủ kín xung quanh', ' không ai dám lùi một bước'
  ];

  const enMidTags = [
    '', ' right in the middle of this madness', ' while the whole map is burning',
    ' before your squad even blinks', ' with zero hesitation', ' while explosions rattle the sky',
    ' right in front of both armies', ' at full fucking throttle', ' in this absolute bloodbath'
  ];

  const viPersonaFlavors = [
    '', ' — tao nói là làm!', ' — nghe cho rõ vào!', ' — đừng tưởng tao đùa!',
    ' — cả đám nhìn kỹ đây!', ' — quá rõ ràng rồi!', ' — đéo ai cản nổi đâu!',
    ' — ghi nhớ câu này nhé!', ' — chịu hết nổi rồi!', ' — đã tay vãi chưởng!'
  ];

  const targetEn = Math.floor(spec.targetCount * 0.2);
  let enAdded = lines.filter((l) => l.language === 'en').length;

  // 2. Build English diverse combinations (~20%)
  const [enOpen, enCore, enClose] = spec.enLines;
  let guard = 0;
  while (enAdded < targetEn && guard < targetEn * 25) {
    guard++;
    const o = pick(enOpen);
    const c = pick(enCore);
    const m = rand() < 0.58 ? pick(enMidTags) : '';
    const cl = rand() < 0.85 ? ` — ${pick(enClose)}` : '!';
    const full = `${o} ${c}${m}${cl}`;
    const ev = pick(spec.events);
    const em = pick(spec.emotions);
    if (tryAdd(full, 'en', ev, em)) enAdded++;
  }

  // 3. Build Vietnamese rich multi-clause combinations (~80%)
  guard = 0;
  const maxGuard = spec.targetCount * 35;
  while (lines.length < spec.targetCount && guard < maxGuard) {
    guard++;
    const o = pick(spec.viOpeners);
    const c = pick(spec.viCores);
    const m = rand() < 0.65 ? pick(viMidTags) : '';
    const cl = pick(spec.viClosers);
    const pf = rand() < 0.42 ? pick(viPersonaFlavors) : '';
    const style = guard % 4;
    let full = '';
    if (style === 0) full = `${o} ${c}${m}, ${cl}`;
    else if (style === 1) full = `${o} ${c}${m}! ${cl.charAt(0).toUpperCase()}${cl.slice(1)}${pf}`;
    else if (style === 2) full = `${c.charAt(0).toUpperCase()}${c.slice(1)}${m} — ${o.replace(/,$/, '')} ${cl}`;
    else full = `${o} ${c}${pf} ${cl}`;

    const ev = pick(spec.events);
    const em = pick(spec.emotions);
    tryAdd(full, 'vi', ev, em);
  }

  // 4. Deterministic top-up if random sampling hit slight collisions
  if (lines.length < spec.targetCount) {
    outer: for (let i = 0; i < spec.viOpeners.length; i++) {
      for (let j = 0; j < spec.viCores.length; j++) {
        for (let k = 0; k < viMidTags.length; k++) {
          for (let l = 0; l < spec.viClosers.length; l++) {
            const full = `${spec.viOpeners[i]} ${spec.viCores[j]}${viMidTags[k]} (${spec.viClosers[l]})`;
            tryAdd(full, 'vi', spec.events[(i + j) % spec.events.length], spec.emotions[(k + l) % spec.emotions.length]);
            if (lines.length >= spec.targetCount) break outer;
          }
        }
      }
    }
  }

  return lines;
}

// ---------------------------------------------------------------------------
// 3. MULTI-TURN CALL-AND-RESPONSE CONVERSATIONS (300+ A -> B -> C CHAINS)
// ---------------------------------------------------------------------------
function buildConversations() {
  const seedChains = [
    {
      group: 'chase_banter',
      triggerEvent: 'PLAYER_START_CHASE',
      minProfanity: 1,
      turns: [
        { role: 'A', gender: 'male', personality: 'giang_ho', text: 'Ê con chó, đợi tao với!' },
        { role: 'B', gender: 'male', personality: 'hoang_loan', text: 'Địt mẹ, chạy nhanh lên! Chúng nó tới rồi!' },
        { role: 'C', gender: 'female', personality: 'nu_giang_ho', text: 'Đánh đi! Sợ cái đéo gì!' },
      ],
    },
    {
      group: 'boss_chaos',
      triggerEvent: 'BOSS_RAGE',
      minProfanity: 2,
      turns: [
        { role: 'A', gender: 'male', personality: 'tre_trau', text: 'Đù, đông thế này!' },
        { role: 'B', gender: 'female', personality: 'nu_tu_tin', text: 'Giữ chân con Boss! Tao vòng ra sau!' },
        { role: 'C', gender: 'male', personality: 'hoang_loan', text: 'Fuck! Nó chuẩn bị tung tuyệt kỹ!' },
      ],
    },
    {
      group: 'kill_steal_fight',
      triggerEvent: 'ALLY_STEAL_KILL',
      minProfanity: 2,
      turns: [
        { role: 'A', gender: 'male', personality: 'tranh_cong', text: 'Địt mẹ, tao đánh gần chết rồi!' },
        { role: 'B', gender: 'female', personality: 'nu_ca_khia', text: 'Chậm tay thì mất thôi cưng ơi, cảm ơn mạng nha!' },
        { role: 'C', gender: 'male', personality: 'hai_huoc', text: 'Hai đứa bớt cãi đi con Boss sắp đập cả đôi đấy!' },
      ],
    },
    {
      group: 'boss_spawn_shock',
      triggerEvent: 'BOSS_SPAWN',
      minProfanity: 1,
      turns: [
        { role: 'A', gender: 'male', personality: 'tre_trau', text: 'Địt, con gì to bằng quả núi thế?' },
        { role: 'B', gender: 'male', personality: 'day_dan', text: 'Tập trung đánh thẳng vào đầu nó, đừng chém dưới chân!' },
        { role: 'C', gender: 'female', personality: 'nu_nong_tinh', text: 'Ngon thì xuống đây solo với bà!' },
      ],
    },
    {
      group: 'ally_abandoned',
      triggerEvent: 'ALLY_ABANDONED',
      minProfanity: 2,
      turns: [
        { role: 'A', gender: 'male', personality: 'hoang_loan', text: 'Ê con chó, bỏ tao lại à?' },
        { role: 'B', gender: 'male', personality: 'ca_khia', text: 'Ai bảo mày đi chậm như rùa thế?' },
        { role: 'A', gender: 'male', personality: 'giang_ho', text: 'Địt mẹ, quay lại cứu tao nhanh lên!' },
      ],
    },
    {
      group: 'siege_push',
      triggerEvent: 'SIEGE_GATE_BREAK',
      minProfanity: 1,
      turns: [
        { role: 'A', gender: 'female', personality: 'nu_giang_ho', text: 'Đập cổng đi, nhanh lên!' },
        { role: 'B', gender: 'male', personality: 'cuc_suc', text: 'Địt mẹ, chúng nó thủ đông thế!' },
        { role: 'C', gender: 'male', personality: 'hung_hang', text: 'Phá cái cổng chết tiệt này xong tràn vào giết sạch!' },
      ],
    },
    {
      group: 'roast_miss',
      triggerEvent: 'PLAYER_ATTACK_MISS',
      minProfanity: 0,
      turns: [
        { role: 'A', gender: 'female', personality: 'nu_ca_khia', text: 'Mày đang đánh nhau hay đang múa đấy?' },
        { role: 'B', gender: 'male', personality: 'tre_trau', text: 'Địt, tại gió to quá nó thổi lệch đường kiếm thôi!' },
        { role: 'C', gender: 'male', personality: 'hai_huoc', text: 'Cả con Boss cũng đứng nhìn cười sặc rồi kìa!' },
      ],
    },
    {
      group: 'aerial_dogfight',
      triggerEvent: 'PLAYER_FLY',
      minProfanity: 1,
      turns: [
        { role: 'A', gender: 'male', personality: 'tre_trau', text: 'Đuổi theo nó trên trời!' },
        { role: 'B', gender: 'female', personality: 'nu_tinh_nghich', text: 'Địt mẹ, nó bay nhanh thế bắt sao kịp!' },
        { role: 'A', gender: 'male', personality: 'tu_tin', text: 'Nhìn tao bổ thẳng từ trên mây xuống đây!' },
      ],
    },
    {
      group: 'surrounded_rescue',
      triggerEvent: 'ALLY_RESCUE',
      minProfanity: 2,
      turns: [
        { role: 'A', gender: 'female', personality: 'nu_hai_huoc', text: 'Địt mẹ, chúng nó vây kín rồi!' },
        { role: 'B', gender: 'male', personality: 'day_dan', text: 'Tao tới cứu mày đây! Đừng chết đấy, con chó!' },
        { role: 'A', gender: 'female', personality: 'nu_giang_ho', text: 'Đứng dậy, lát tao trả ơn gấp đôi!' },
      ],
    },
    {
      group: 'victory_flex',
      triggerEvent: 'VICTORY',
      minProfanity: 1,
      turns: [
        { role: 'A', gender: 'male', personality: 'hung_hang', text: 'Địt mẹ, thắng rồi!' },
        { role: 'B', gender: 'female', personality: 'nu_tu_tin', text: 'Thấy chưa, tao bảo mà!' },
        { role: 'C', gender: 'male', personality: 'hai_huoc', text: 'Hôm nay anh em đánh đẹp vãi, về mở tiệc thôi!' },
      ],
    },
    {
      group: 'double_boss',
      triggerEvent: 'BOSS_SPAWN',
      minProfanity: 2,
      turns: [
        { role: 'A', gender: 'male', personality: 'hoang_loan', text: 'Địt mẹ, sao lắm Boss thế?' },
        { role: 'B', gender: 'female', personality: 'nu_lanh_lung', text: 'Chia nhau xử từng con, đừng đứng túm tụm.' },
        { role: 'C', gender: 'male', personality: 'giang_ho', text: 'Holy shit, nó phun lửa cả hai bên luôn!' },
      ],
    },
    {
      group: 'revenge_clash',
      triggerEvent: 'PLAYER_SEE_ENEMY',
      minProfanity: 2,
      turns: [
        { role: 'A', gender: 'male', personality: 'giang_ho', text: 'Mày nhớ tao không? Hôm nay trả đủ!' },
        { role: 'B', gender: 'male', personality: 'ca_khia', text: 'Ai thế? Lần trước mày quỳ nhanh quá tao không kịp nhớ mặt!' },
        { role: 'A', gender: 'male', personality: 'cuc_suc', text: 'Địt mẹ mày, vào đây tao nhắc lại cho nhớ!' },
      ],
    },
  ];

  // Expand cleanly to 320 contextual multi-turn chains
  const chains = [];
  let seq = 1;
  for (const s of seedChains) {
    chains.push({ id: `CONV_${String(seq++).padStart(4, '0')}`, ...s });
  }
  const openersA = [
    'Địt mẹ, tụi nó kéo sang kìa!', 'Ê đồng đội, dồn vào thằng này đi!', 'Fuck, giáp tao vỡ mất rồi!',
    'Con Boss quay đầu nhìn tao rồi kìa!', 'Mày có thấy thằng hồi nãy trốn đâu không?',
    'Đứng yên ba giây tao bắn tuyệt kỹ!', 'Bên phải sập rồi giữ chặt tuyến đi!',
    'Trời ơi, thằng kia gáy to mà chạy nhanh vãi!', 'Tao sắp kết liễu được nó rồi!'
  ];
  const repliesB = [
    'Yên tâm tao vòng sau lưng khóa chân nó rồi!', 'Tránh sang một bên đừng chắn đường chém của tao!',
    'Địt cụ nó đánh đau thật đấy, bật nộ luôn đi!', 'Ngon thì đánh đi tao đứng sau bơm máu cho!',
    'Nó lủi qua đồi kia rồi đuổi theo mau!', 'Nhắm thẳng vào đầu con quái mà xả chiêu!',
    'Kệ mẹ nó, phá xong cánh cổng này là thắng!', 'Non thế, để tao chỉ cho cách kết thúc nhanh!'
  ];
  const closersC = [
    'Xong phim rồi anh em ơi!', 'Đừng cho nó thoát dù chỉ một bước!',
    'Holy shit, sát thương nổ to điên người!', 'Đánh tiếp, sợ cái đéo gì!',
    'Cú đó đẹp nhất trận luôn rồi đấy!', 'Chạy nhanh ra khỏi vùng đỏ mau!'
  ];
  const events = ['MASS_BATTLE_CHAOS', 'BOSS_RAGE', 'BOSS_ATTACK', 'PLAYER_START_CHASE', 'ALLY_CALL_HELP', 'ALLY_STEAL_KILL', 'SIEGE_GATE_BREAK', 'VICTORY'];

  for (let i = 0; i < openersA.length; i++) {
    for (let j = 0; j < repliesB.length; j++) {
      for (let k = 0; k < 4; k++) {
        if (chains.length >= 320) break;
        const cText = closersC[(i + j + k) % closersC.length];
        chains.push({
          id: `CONV_${String(seq++).padStart(4, '0')}`,
          group: `auto_chain_${i % 6}`,
          triggerEvent: events[(i + j + k) % events.length],
          minProfanity: (i + k) % 3,
          turns: [
            { role: 'A', gender: i % 2 === 0 ? 'male' : 'female', personality: i % 2 === 0 ? 'giang_ho' : 'nu_giang_ho', text: openersA[i] },
            { role: 'B', gender: j % 2 === 0 ? 'female' : 'male', personality: j % 2 === 0 ? 'nu_tu_tin' : 'day_dan', text: repliesB[j] },
            { role: 'C', gender: k % 2 === 0 ? 'male' : 'female', personality: k % 2 === 0 ? 'tre_trau' : 'nu_ca_khia', text: cText },
          ],
        });
      }
    }
  }
  return chains;
}

// ---------------------------------------------------------------------------
// 4. EXECUTE GENERATION & WRITE PARTITIONED JSON
// ---------------------------------------------------------------------------
const globalSeen = new Set();
const globalSeqRef = { value: 1 };
const categoryStats = [];
const allEmotionCounts = {};
const allProfCounts = { 0: 0, 1: 0, 2: 0, 3: 0 };
let totalVi = 0;
let totalEn = 0;
let totalMale = 0;
let totalFemale = 0;
let totalLines = 0;

for (const spec of CATEGORY_SPECS) {
  const lines = buildCategoryLines(spec, globalSeen, globalSeqRef);
  const fileName = `${spec.id}.json`;
  const filePath = path.join(CAT_DIR, fileName);
  const payload = JSON.stringify(lines);
  fs.writeFileSync(filePath, payload, 'utf8');
  const sha256 = crypto.createHash('sha256').update(payload).digest('hex').slice(0, 16);

  let vi = 0, en = 0, male = 0, female = 0;
  for (const line of lines) {
    if (line.language === 'vi') vi++; else en++;
    if (line.gender === 'male') male++; else female++;
    allEmotionCounts[line.emotion] = (allEmotionCounts[line.emotion] || 0) + 1;
    allProfCounts[line.profanityLevel] = (allProfCounts[line.profanityLevel] || 0) + 1;
  }

  totalLines += lines.length;
  totalVi += vi;
  totalEn += en;
  totalMale += male;
  totalFemale += female;

  categoryStats.push({
    id: spec.id,
    labelVi: spec.labelVi,
    file: `/DIALOGUE/categories/${fileName}`,
    targetCount: spec.targetCount,
    actualCount: lines.length,
    viCount: vi,
    enCount: en,
    maleCount: male,
    femaleCount: female,
    sizeBytes: Buffer.byteLength(payload, 'utf8'),
    sha256,
    events: spec.events,
    priority: spec.priority,
  });
}

fs.writeFileSync(path.join(OUT_DIR, 'voice_profiles.json'), JSON.stringify(VOICE_PROFILES, null, 2), 'utf8');
const conversations = buildConversations();
fs.writeFileSync(path.join(OUT_DIR, 'conversations.json'), JSON.stringify(conversations, null, 2), 'utf8');

const manifest = {
  version: '2.0.0',
  generatedAt: new Date().toISOString(),
  totalLines,
  uniqueTexts: globalSeen.size,
  languages: { vi: totalVi, en: totalEn },
  genders: { male: totalMale, female: totalFemale },
  voiceProfilesCount: VOICE_PROFILES.length,
  maleVoicesCount: MALE_VOICES.length,
  femaleVoicesCount: FEMALE_VOICES.length,
  conversationChainsCount: conversations.length,
  emotionCounts: allEmotionCounts,
  profanityCounts: allProfCounts,
  categories: categoryStats,
};

fs.writeFileSync(path.join(OUT_DIR, 'dialogue_manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

console.log(`Generated ${totalLines} unique lines across ${categoryStats.length} categories, ${VOICE_PROFILES.length} voices (${MALE_VOICES.length}M/${FEMALE_VOICES.length}F), ${conversations.length} conversation chains.`);
console.log(`Languages: VI=${totalVi}, EN=${totalEn} | Profanity:`, allProfCounts);
