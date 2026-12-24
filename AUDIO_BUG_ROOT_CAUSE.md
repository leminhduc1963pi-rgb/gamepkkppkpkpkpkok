# BÁO CÁO PHÂN TÍCH NGUYÊN NHÂN GỐC LỖI ÂM THANH 3D, ĐỒNG BỘ CAMERA & PHÁT ÂM THANH

> **Phạm vi kiểm tra (Phase 1 Audit):** Toàn bộ pipeline âm thanh và điều khiển trong `src/engine/` (`AudioTypes.ts`, `AudioAssetBank.ts`, `AudioMixer.ts`, `SpatialAudioEngine.ts`, `AudioDirector.ts`, `SkillAudioEngine.ts`, `audio.ts`, `VoiceSystem.ts`, `GameEngine.ts`, `MovementEngine.ts`, `CombatSystem.ts`, `CombatPhysics.ts`, `characterRig.ts`, `BossRig.ts`, `enemies.ts`, `MonsterInvasion.ts`, `SkillVFXManager.ts`) và UI (`src/components/AudioSettingsModal.tsx`, `src/App.tsx`).
>
> Báo cáo này ghi nhận nguyên nhân gốc đã kiểm chứng trực tiếp trên mã nguồn trước khi sửa bất kỳ dòng code nào ở Phase 2–8.

---

## Tóm tắt ánh xạ 3 lỗi nghiêm trọng

| Nhóm lỗi người dùng gặp | Nguyên nhân gốc chính được phát hiện |
|---|---|
| **1. Âm thanh bị mất, câm giữa chừng hoặc thiếu nhiều tiếng chiến đấu / skill** | (A) `AudioAssetBank` đưa vĩnh viễn ID vào `failedIds` khi decode lỗi tạm thời (do `AudioContext` suspended/closed) + LRU cache 400 buffer có thể loại bỏ khi không kiểm tra nguồn đang phát; (B) `AudioMixer.allocateRoute` / `SpatialAudioPool.acquireChain` dùng thời hạn `expiresAt` cố định tối đa ~4.5s mà **không gắn refcount theo node âm thanh thực tế (`onended`)**, rồi ngắt kết nối (`disconnect()`) và ghi đè tham số lên node đang phát khi thu hồi/steal voice; (C) Toàn bộ `catch {}` nuốt lỗi âm thầm không log ngữ cảnh; (D) Nhiều điểm phát âm (Boss footstep callback trong `enemies.ts:1733`, dive/meteor impact, weapon swings thứ cấp) bị thiếu hoặc đặt sai điều kiện. |
| **2. Âm thanh không khớp với hình ảnh & hoạt ảnh** | (A) Trong `GameEngine.stepSimulation()`, mọi âm thanh di chuyển/chiến đấu/Boss/Skill được kích hoạt ở dòng `4354–5175` **trước** `updateCameraDirector()` (`5177`) và `audio.director.update()` (`5325`), nên `listenerPos/Fwd/Up` bị trễ **1 frame**; (B) Tiếng bước chân ở `AudioDirector.ts:403–412` dùng bộ đếm thời gian tuyến tính `footstepAccum` rời rạc thay vì chu kỳ pha bước chân trái/phải của `characterRig.ts:1161` và không có tiếng bước chân Boss dù `BossRig.updateAnimation` đã gọi `onFootstep`; (C) `CombatSystem.ts:1821,1841` phát tiếng vung vũ khí **sau** `executeCombatMoveImpact()`, và `CombatSystem.ts:947–1025` đọc `getWeaponTipWorld()` / `f.pos` trước khi `rig.root.updateMatrixWorld()` cập nhật cho frame hiện tại. |
| **3. Âm thanh phát sai hướng so với góc camera & vị trí nguồn thực tế** | (A) Ở chế độ `cameraMode === 'multistream'` (`GameEngine.ts:3946–4041`), vòng lặp chỉ cập nhật `this.streamCameras[0..9]` mà **không đồng bộ `this.camera`** -> `AudioListener` đứng yên ở góc camera cũ trước khi bật multistream; (B) Sai lệch tọa độ 1-frame giữa thời điểm phát SFX và thời điểm `updateListenerFromCamera` chạy; (C) Âm thanh Boss (`enemies.ts:1180,1234,1347,1377,1476` & `MonsterInvasion.ts:679,860,865,993`) đều phát tại tọa độ gốc chân đất `e.pos` (`y = terrain`) thay vì vị trí đầu/miệng Boss (`bossRig.getHeadWorldPos`) hay mũi vũ khí/tâm va chạm (`_hitZonePos`, `getWeaponTipWorld()`); (D) `SpatialAudioEngine.ts:575` ghi đè `THREE.AudioListener.updateMatrixWorld` làm `timeDelta = 0` trong khi `GameEngine.ts:5311` vẫn tạo 4 `THREE.PositionalAudio` anchors bypass qua `AudioMixer`. |

---

## Chi tiết từng nguyên nhân gốc (Phase 1 Audit Findings)

### Bug #1 — `AudioAssetBank` đưa vĩnh viễn sample vào danh sách đen (`failedIds`) & nuốt lỗi decode
- **Vị trí:** `src/engine/AudioAssetBank.ts:209, 229–232, 289, 360–363, 424, 529, 536`
- **Cơ chế lỗi:**
  1. Khi `loadBuffer(ctx, id)` gặp lỗi (ví dụ `ctx.state === 'closed'` sau khi reset context, tab vừa background, hoặc race condition khi `unlock`), khối `.catch(() => { this.failedIds.add(id); ... })` đánh dấu ID thất bại **vĩnh viễn** cho cả phiên chơi (`if (this.failedIds.has(id)) return null;`). Asset đó không bao giờ được tải lại.
  2. Cache LRU `bufferCache` (`size >= 400` ở dòng `221–224`) xóa key cũ nhất theo thứ tự insert mà không ghi dấu thời điểm/refcount phát đang dùng, và không tách biệt buffer cache theo trạng thái context mới hoặc log lý do thất bại.
  3. Mọi lỗi tải/decode bị nuốt hoàn toàn (`catch(() => null)` / `catch(() => {})`).

### Bug #2 — Không ghi nhận & không báo cáo lỗi phát âm thanh (Silent Error Swallowing)
- **Vị trí:**
  - `src/engine/GameEngine.ts:5352` (`catch {}` quanh `audio.director.update`)
  - `src/engine/AudioDirector.ts:421, 435, 1713, 1743, 1780`
  - `src/engine/AudioMixer.ts:306, 336, 340, 361, 422, 1002, 1236`
  - `src/engine/SkillAudioEngine.ts:546, 580`
  - `src/engine/SpatialAudioEngine.ts:588, 670, 868`
- **Cơ chế lỗi:** Khi một nguồn phát rớt do `ctx.state !== 'running'`, voice budget đầy, buffer chưa tải, node chưa kết nối hoặc lỗi Web Audio API, không có nhật ký chẩn đoán (`sourceId, eventId, bufferStatus, contextState, playbackState, reason`). Việc tìm nguồn mất tiếng trong lúc chiến đấu 30–1000 đơn vị trở nên mù hoàn toàn.

### Bug #3 — Voice Pool thu hồi sớm giữa lúc đang phát, `disconnect()` và ghi đè `PannerNode`/`GainNode` đang kêu
- **Vị trí:**
  - `src/engine/AudioMixer.ts:101–122, 1063–1079, 1219–1246, 1372–1396` (tail file)
  - `src/engine/SpatialAudioEngine.ts:705–894`
- **Cơ chế lỗi:**
  1. `allocateRoute()` chỉ lưu `expiresAt = nowPerf + Math.max(0.45, safeDurSec) * 1000 + tailMarginMs` với `safeDurSec` bị kẹp tối đa `4.0s`. Nó **không theo dõi `AudioBufferSourceNode` / `OscillatorNode` thực tế đang phát trên voice đó** (`onended` hoặc `maxStopTimeMs`). Bất kỳ hiệu ứng dài hoặc sample > 4.5s bị `stepFrame()` thu hồi sớm và gọi `releaseChain()`.
  2. Khi `acquireChain()` lấy lại slot (hoặc khi voice stealing xảy ra ở `activeVoices.length >= maxVoices`), nó có thể gọi `slot.input.disconnect()` + disconnect filter/panner (`SpatialAudioEngine.ts:830–835`) hoặc ghi đè `gain` / `panner.positionX/Y/Z` (lines `1295–1345`) ngay lên node đang có sóng âm chưa kết thúc -> gây mất tiếng đột ngột ("cắt đuôi"), tiếng lách tách hoặc nhảy vị trí 3D giữa chừng.
  3. Ngoài ra, voice stealing ưu tiên theo `priority - agePenalty` không bảo vệ voice còn đang phát rất mới/gần người chơi khi `priority` bằng nhau (`priority >= activeVoices[victimIdx].priority`).

### Bug #4 — Lệch thứ tự cập nhật Camera / `AudioListener` theo frame (Trễ 1 frame & Đơ hướng khi bật `multistream`)
- **Vị trí:** `src/engine/GameEngine.ts:3946–4041, 4448, 5177, 5306–5354`; `src/engine/SpatialAudioEngine.ts:575, 647–673`
- **Cơ chế lỗi:**
  1. Trong `stepSimulation()`: dòng `4448` chỉ gọi `this.camera.updateMatrixWorld()` trên vị trí camera của **frame trước**. Từ dòng `4354` đến `5175`, toàn bộ `CombatSystem`, `MovementEngine`, `MonsterInvasionManager`, `EnemyManager`, `WeaponManager`, `LegionSystem` phát âm thanh 3D và đọc `this.camera.position` / `mixer.listenerPos` dựa trên **transform của frame N-1**! Mãi đến dòng `5177` mới chạy `updateCameraDirector()` và dòng `5325` mới gọi `audio.director.update()`. Khi người chơi xoay camera nhanh, lộn nhào trên không, hoặc chuyển mục tiêu, các tiếng phát ra trong frame N bị định vị theo góc nhìn cũ của frame N-1.
  2. Khi `cameraMode === 'multistream'` (`GameEngine.ts:3946–4041`), `updateCameraDirector()` chỉ ghi vào `this.streamCameras[0..9]` mà **không cập nhật `this.camera`** về luồng chính (`streamCameras[0]`). Trong khi đó dòng `5328` vẫn truyền `camera: this.camera` vào `audio.director.update()`. Hệ quả: khi người chơi đang ở chế độ chia ô hoặc focus luồng 1, âm thanh không gian 3D bị kẹt cứng tại hướng/vị trí camera trước khi đổi mode.
  3. `GameEngine.ts:3939–3940` cộng trực tiếp rung màn hình (`shakeTimer`) vào `this.camera.position` trước khi cập nhật listener, khiến phương vị trái/phải của âm thanh rất gần camera bị dao động giả theo nhịp rung chấn.
  4. `SpatialAudioEngine.ts:575` ghi đè `THREE.AudioListener.updateMatrixWorld` (bỏ qua cập nhật `timeDelta` / `ctx.listener` của Three.js), nhưng `GameEngine.ts:5311` vẫn giữ 4 `THREE.PositionalAudio` anchor (`boss_slot_0..3`) gắn vào `scene` — 4 anchor này đi thẳng qua `this.threeListener` và bỏ qua toàn bộ hệ thống Bus/Compressor/Mute/`MediaDest` của `AudioMixer`.

### Bug #5 — Sai hệ quy chiếu tọa độ nguồn phát 3D (Local vs World, Chân đất vs Đầu Boss / Mũi Vũ Khí, Thứ tự Transform)
- **Vị trí:**
  - `src/engine/enemies.ts:1180, 1234, 1347, 1377, 1452, 1476`
  - `src/engine/MonsterInvasion.ts:679, 805, 860, 865, 993`
  - `src/engine/CombatSystem.ts:633, 675, 947–1034, 1813–1845`
  - `src/engine/characterRig.ts:2043–2044`
- **Cơ chế lỗi:**
  1. **Boss cao 16–34m nhưng gầm/phun lửa/đòn đánh đặt tại `y = 0` (`e.pos`):** `enemies.ts` và `MonsterInvasion.ts` truyền `e.pos` (gốc chân chạm đất) cho `roar`, `awakening`, `charge`, `special`, `attack`, thay vì dùng vị trí đầu thực sự `e.bossRig?.getHeadWorldPos(...)` cho tiếng gầm/thở rồng, hoặc vị trí ngực/tâm đánh cho đòn chém quét. Khi đứng sát chân Boss và ngước nhìn lên, tiếng gầm phát ra từ dưới đất thay vì phía trên đầu.
  2. **Mũi vũ khí đọc ma trận cũ (`getWeaponTipWorld`):** `CombatSystem.ts:675` chủ động tránh gọi `updateMatrixWorld()` nên `rig` chỉ được cập nhật matrix lúc render cuối frame. Nếu gọi `getWeaponTipWorld()` trong lúc xử lý hit/swing của frame hiện tại (hoặc dùng `f.pos` ở sát mặt đất), nguồn âm lệch vị trí mũi kiếm thực tế.
  3. **Thứ tự sự kiện vung kiếm vs va chạm:** Trong `CombatSystem.ts:1813–1845` (`overhead_flurry_5` và `dual_side_sweep`), `this.callbacks.onWeaponAudio?.(f, ...)` cho tiếng **vung** bị gọi **sau** `this.executeCombatMoveImpact(...)` (tiếng **trúng đòn**). Âm thanh trúng đích lại kích trước âm thanh vung vũ khí trên cùng frame hoặc lệch cadence thị giác.

### Bug #6 — Bước chân (Footsteps) & Boss Footstep mất đồng bộ với chu kỳ hoạt ảnh chân & tiếp đất
- **Vị trí:**
  - `src/engine/AudioDirector.ts:402–412, 834–869`
  - `src/engine/characterRig.ts:1158–1175`
  - `src/engine/enemies.ts:1733–1737`
  - `src/engine/BossRig.ts:1490`
- **Cơ chế lỗi:**
  1. `AudioDirector.update()` kích bước chân theo biến đếm vô hướng `this.footstepAccum` chỉ dựa vào `playerSpeed`, không bám theo pha dao động thật của hai chân trong `characterRig.ts` (`Math.sin(elapsed * freq)`), không phân biệt chân Trái/Phải về tọa độ không gian 3D, và có thể trễ pha so với hoạt ảnh chạy/chạy nhanh/lướt nước.
  2. `enemies.ts:1733` truyền callback `onFootstep` vào `e.bossRig.updateAnimation(...)` nhưng chỉ gọi `spawnDebrisDust(...)` mà **không hề phát âm thanh bước chân Boss khổng lồ** (`playBossAudio('movement', ...)`). Boss đi/chạy trên đất có bụi nổ nhưng hoàn toàn im lặng phần bước chân.
  3. Một số pha va chạm lao xuống đất tốc độ cao / hạ cánh (`GameEngine` / `CombatSystem` / `MonsterInvasion`) hoặc trạng thái chuyển tiếp trên không cần đồng bộ chặt giữa khung hình chạm mặt đất (`grounded` transition / `meteor_landing`) với vị trí tiếp đất thực tế.

### Bug #7 — Hướng trái/phải/trên/dưới (`PannerNode` vs `StereoPannerNode`) & Vùng kiểm tra Debug
- **Vị trí:** `src/engine/AudioMixer.ts:1252–1356`, `src/engine/SpatialAudioEngine.ts:110–131`
- **Cơ chế lỗi:**
  1. Hệ thống chưa tracking danh sách nguồn âm thanh 3D đang sống để kiểm tra độ khớp theo thời gian thực khi camera xoay 0°→90°→180°→270°→360° hoặc ngước lên/cúi xuống (trên/dưới).
  2. Thiếu hoàn toàn **AUDIO DEBUG MODE** (mặc định `false` khi production, bật/tắt an toàn khi debug) để hiển thị trong không gian 3D: vị trí `AudioListener`, vector hướng camera, tia listener → source, nhãn ID/khoảng cách/trạng thái/gain/hướng, bộ đếm voice/context và 6 nút kiểm tra hướng chuẩn (`Left`, `Right`, `Front`, `Back`, `Above`, `Below`).

---

## Kế hoạch sửa chữa theo đúng Phase 2–9
1. **Phase 2 (`AudioAssetBank`, `AudioMixer`, `AudioDirector`):** Log lỗi phát/tải có cấu trúc (`sourceId, eventId, bufferStatus, contextState, playbackState, reason`), tách lỗi tải tạm thời vs lỗi 404 vĩnh viễn để tự hồi phục, quản lý 1 vòng đời `AudioContext` + tự resume khi quay lại tab/focus, không disconnect/dispose buffer/node đang phát.
2. **Phase 3 (`GameEngine`, `SpatialAudioEngine`, `AudioMixer`):** Sửa thứ tự đồng bộ camera + `AudioListener` trong cùng frame, đồng bộ `this.camera` ở chế độ `multistream` (`streamCameras[0]`), tách rung chấn màn hình khỏi tọa độ listener, làm `SpatialAudioPool` / `THREE.AudioListener` nhất quán 100% và loại bỏ anchor bypass.
3. **Phase 4–5 (`characterRig`, `BossRig`, `CombatSystem`, `enemies`, `MonsterInvasion`, `AudioDirector`, `GameEngine`):** Chuẩn hóa tọa độ world (đầu Boss khi gầm, mũi vũ khí sau `updateMatrixWorld(true)` cho thực thể gần/player, chân Trái/Phải), sửa thứ tự swing -> impact trong `CombatSystem`, nối callback bước chân theo đúng chu kỳ chân + bước chân Boss + tiếng nổ tiếp đất chuẩn khung hình.
4. **Phase 6 (`SpatialAudioEngine`, `AudioMixer`):** Kiểm định HRTF `PannerNode` & `Forward × Up` pan cho đủ 6 hướng (`Left`, `Right`, `Front`, `Back`, `Above`, `Below`) + xoay camera 360° + 4 mức khoảng cách + occlusion vật cản.
5. **Phase 7 (`AudioMixer`, `SpatialAudioEngine`, `AudioAssetBank`, `AudioDirector`):** Gắn tracking node đang phát thực tế (`onended` + `stopTimeMs`) vào `ActiveVoice` & `PooledSpatialChain`, bảo vệ voice đang phát khỏi `disconnect()` hoặc bị ghi đè đột ngột, fade-out sạch khi buộc phải thu hồi.
6. **Phase 8 (`AudioDebugOverlay` / `AudioSettingsModal` / `GameEngine`):** Thêm `AUDIO DEBUG MODE` mặc định `false` (tắt hoàn toàn overhead trong production), trực quan hóa marker 3D, tia listener→source, thông số camera/listener/context/voice/error log và 6 nút test hướng.
7. **Phase 9:** Viết bộ test tự động kiểm chứng đủ Scenario A/B/C/D, đo Before vs After, chạy `compile_applet` + `lint_applet` và lập báo cáo bàn giao tiếng Việt trung thực.
