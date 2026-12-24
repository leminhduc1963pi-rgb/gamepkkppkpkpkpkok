# AUDIO_SPATIAL_AUDIT.md — Báo cáo Kiểm toán Hệ thống Âm thanh Trước Nâng cấp 3D Spatial Audio

## 1. Tổng quan Kiến trúc Hiện tại
Hệ thống âm thanh của game gồm các module chính trong `src/engine/`:
- `AudioTypes.ts` — định nghĩa bus, chất lượng, chế độ đầu ra, enum sự kiện.
- `AudioMixer.ts` — quản lý `AudioContext`, limiter/glue compressor, 19 bus âm thanh, reverb send toàn cục, `listenerPos/Fwd/Up`, `allocateRoute()` và `computeOcclusion()`.
- `AudioAssetBank.ts` — thư viện 517+ mẫu OGG/WAV (giữ nguyên 100%, không xóa hay thay thế).
- `AudioDirector.ts` — điều phối vũ khí, di chuyển, boss, quái vật, kỹ năng, UI, trạng thái nhạc.
- `AdaptiveMusicEngine.ts` — nhạc nền thích ứng Kick/Bass/Drone/Choir.
- `EnvironmentAudioEngine.ts` — gió, mưa, nước, sấm sét (delay theo tốc độ âm thanh).
- `SkillAudioEngine.ts` — 16 chữ ký âm thanh cho 1.020+ kỹ năng.
- `VoiceSystem.ts` & `BattleDialogueDirector.ts` — thoại nhân vật & Boss.

## 2. Các Vấn đề / Lỗ hổng Định vị 3D Đã Phát hiện

| # | Mức độ | Vị trí | Vấn đề hiện tại | Hậu quả thực tế |
|---|--------|--------|-----------------|-----------------|
| 1 | **Cao** | `GameEngine.ts` & `AudioMixer.ts` | Không có `THREE.AudioListener` gắn trực tiếp vào `this.camera`. `updateListener()` truyền `this.camera.up` cố định `(0, 1, 0)` thay vì vector Up thế giới thật từ quaternion camera, và không truyền vận tốc listener. | Khi camera nhìn thẳng lên/xuống hoặc nghiêng, vector forward trùng với up làm sai phép nhân có hướng trong HRTF → đảo trái/phải hoặc méo định vị khi bay. |
| 2 | **Cao** | `AudioMixer.ts` (`allocateRoute`) | HRTF chỉ bật khi `distance < 24m` (`lod === 'near'`), mọi âm từ `24m` trở đi hạ xuống `equalpower`. | Boss, quái và chiến trường ở `25–120m` mất cảm giác trước/sau và trên/dưới (elevation). |
| 3 | **Cao** | `AudioMixer.ts` (`allocateRoute`) | Dùng **một cấu hình attenuation duy nhất** (`refDistance = 5.5, rolloffFactor = 1.05, inverse`) cho tất cả loại âm thanh và không có lọc mất chi tiết tần số cao theo khoảng cách (air absorption). | Tiếng bước chân, tiếng kiếm, tiếng nổ và tiếng Boss có cùng đường cong giảm âm → không phân biệt rõ gần/trung/xa. |
| 4 | **Cao** | `AudioMixer.ts` (`allocateRoute`) | Tạo mới `PannerNode`, `GainNode`, `BiquadFilterNode` cho mỗi lần phát âm thanh rồi disconnect khi kết thúc — chưa có **PannerNode Pool** hay anchor `THREE.PositionalAudio` tái sử dụng. | Gây áp lực GC và chi phí tạo/hủy AudioNode cao trong giao tranh đông (100–500+ nhân vật). |
| 5 | **Cao** | `BattleDialogueDirector.ts:1080–1086` | Dùng `StereoPannerNode` với **`pan = (Math.random() - 0.5) * 1.1` ngẫu nhiên** thay vì tọa độ 3D của nhân vật đang nói. | Thoại đồng minh/địch phát ngẫu nhiên bên trái/phải, không khớp vị trí nhân vật trên màn hình. |
| 6 | **Trung bình** | `GameEngine.ts:1902`, `GameEngine.ts:2031`, `MonsterInvasion.ts:632` | Phát `playBossRoar()`, `playSpell('aegis')`, `onPlaySfx('roar')` qua kênh global (không truyền `worldPos`). | Tiếng gầm wave và dịch chuyển phát thẳng vào trung tâm đầu người nghe thay vì vị trí thực tế. |
| 7 | **Trung bình** | `AudioMixer.ts` (`computeOcclusion`) | Kiểm tra occlusion tuyến tính qua toàn bộ `cachedObstacles` mỗi lần phát âm thanh (không cache, không throttled, chỉ 1 điểm giữa địa hình). | Tốn CPU khi đông lính và chưa phản ánh chính xác tường/núi/địa hình dốc nhiều lớp. |
| 8 | **Trung bình** | `AudioDirector.ts` (`resolveReverbEnvironment`) | Chỉ có 7 vùng vang theo `biome/mapId`, thiếu phát hiện khu vực `fortress` (pháo đài/thành trì), `structure` (công trình lớn), `enclosed` (khu kín) theo vị trí thực tế của listener. | Không đổi độ vang tự nhiên khi người chơi tiến vào công trình/thành trì/đấu trường. |
| 9 | **Cao** | `AudioDirector.ts`, `AdaptiveMusicEngine.ts`, `EnvironmentAudioEngine.ts`, `SkillAudioEngine.ts` | Thiếu guard `Number.isFinite` và `try/catch` quanh ghi `AudioParam` / `exponentialRampToValueAtTime` và vòng lặp `music.update` / `environment.update`. | Một lỗi `NaN` hoặc `RangeError` có thể làm câm toàn bộ luồng âm thanh giữa trận (tình trạng mất tiếng giữa chừng). |
| 10 | **Trung bình** | `AudioSettingsModal.tsx` | Chưa có công cụ kiểm thử nhanh định vị 3D (Trái / Phải / Trước / Sau / Trên / Xa / Sau vật cản / Stress test 500 nguồn). | Khó xác minh thực tế hướng âm thanh khi kiểm tra trực tiếp trong game. |

## 3. Kế hoạch Nâng cấp Đã Chốt
1. **Giữ nguyên 100% thư viện âm thanh** (`AudioAssetBank.ts`, 517+ file OGG/WAV, nhạc thích ứng, SFX, thoại).
2. **Tạo `src/engine/SpatialAudioEngine.ts`** chứa:
   - Quản lý `THREE.AudioListener` gắn trực tiếp vào camera (kèm đồng bộ orientation & velocity).
   - Pool tái sử dụng `PannerNode` + `BiquadFilterNode` (Occlusion + Air Absorption) + `GainNode` (không cấp phát mới liên tục mỗi frame).
   - Pool anchor `THREE.PositionalAudio` cho nguồn 3D bám theo thực thể (Boss, điểm môi trường).
   - 11 cấu hình Distance Attenuation riêng biệt (`footstep`, `weapon`, `combat`, `projectile`, `boss`, `monster`, `explosion`, `skill`, `movement`, `dialogue`, `ambient`) với 5 ngưỡng (`near`, `mid`, `far`, `very_far`, `out_of_range`).
   - Occlusion Cache phân tầng theo khoảng cách & ray-march địa hình 3 điểm + kiểm tra `SolidObstacle`.
   - Battlefield Audio Priority & Crowd Bed Budget (gom đám đông xa, ưu tiên gần / Boss / người chơi / cảnh báo quan trọng).
3. **Nâng cấp `AudioMixer.ts`** sử dụng `SpatialAudioEngine` + 8 Reverb Zones (`outdoor`, `forest`, `cave`, `fortress`, `arena`, `structure`, `mountain`, `enclosed`).
4. **Sửa toàn bộ nguồn phát global sai chỗ** (`BattleDialogueDirector.ts`, `GameEngine.ts`, `MonsterInvasion.ts`).
5. **Chống mất tiếng giữa chừng** trên `AudioDirector.ts`, `AdaptiveMusicEngine.ts`, `EnvironmentAudioEngine.ts`, `SkillAudioEngine.ts`, `GameEngine.ts`.
6. **Thêm bộ kiểm thử 3D Spatial Audio thực tế** (12 kịch bản + nút kiểm thử trực tiếp Trái/Phải/Trước/Sau/Trên/Xa/Vật cản trong `AudioSettingsModal.tsx`).
