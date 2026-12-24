# PROJECT AUDIT REPORT — OMEGA REALM 3D

**Ngày thực hiện Audit:** 2026-12-21  
**Phạm vi:** Toàn bộ mã nguồn Client (React + TypeScript + Three.js), Backend hiện hữu (`server.ts`, `serverPortal.ts`), cấu hình build/deploy và tài sản âm thanh/hội thoại.  
**Nguyên tắc bảo toàn:** Báo cáo hoàn toàn phản ánh hiện trạng thực tế; chưa chỉnh sửa bất kỳ file gameplay (`src/engine/*`) hoặc logic chiến đấu nào trong Giai đoạn 1.

---

## 1. Cấu Trúc Thư Mục Hiện Tại

Dự án sử dụng cấu trúc phẳng tại thư mục gốc kết hợp `src/` cho frontend:

| Thư mục / Tệp | Vai trò thực tế | Ghi chú quy mô |
| --- | --- | --- |
| `/` (root) | Cấu hình Vite, TypeScript, Express entry | `server.ts` (1.202 dòng), `serverPortal.ts` (2.588 dòng), `vite.config.ts`, `package.json`, `index.html` |
| `/src/App.tsx` | Vỏ điều khiển UI React & kết nối `GameEngine` | 3.195 dòng (HUD, modals, Cloud Save sync, hotkeys) |
| `/src/main.tsx` | Điểm gắn React root + đăng ký PWA Service Worker | 15 dòng (`virtual:pwa-register`) |
| `/src/engine/` | **Toàn bộ lõi Three.js 3D Engine & Gameplay** | **64 tệp TypeScript** (~2.0 MB mã nguồn) |
| `/src/components/` | Giao diện HUD, Title Screen, Portal, Auth, Modals | **21 component TSX** |
| `/src/platform/` | Lớp dịch vụ web client (API client, i18n, QR SVG, PWA, telemetry) | **5 tệp TS** |
| `/src/types/game.ts` | Kiểu dữ liệu HUD, Camera, Equipment, Quests, GraphicsQuality | 328 dòng |
| `/src/data/gameData.ts` | Trang bị/nhiệm vụ khởi tạo phía UI | 1 tệp |
| `/public/`, `/AUDIO/`, `/DIALOGUE/`, `/scripts/` | Tài sản PWA icons, thư viện âm thanh CC0, script kiểm chứng | Tạo/kiểm tra audio & dialogue offline |

---

## 2. File Khởi Chạy Game & Chuỗi Nạp

1. **Máy chủ HTTP (Dev & Production):** `server.ts`
   - Dev (`npm run dev`): chạy `tsx server.ts` trên cổng `3000`, gắn `vite.middlewares` trực tiếp ở `middlewareMode`, kèm các route `/api/health`, `/api/tts`, `/api/portal/*` (từ `serverPortal.ts`).
   - Production (`npm run start`): chạy `node server.ts` (Node.js native TypeScript type-stripping — yêu cầu code server không dùng TS `enum` hay parameter properties), phục vụ `dist/` tĩnh + SPA fallback.
2. **HTML Entry:** `index.html` -> nạp `/src/main.tsx`.
3. **Frontend Root:** `src/main.tsx` -> đăng ký PWA SW -> render `<App />` (`src/App.tsx`).
4. **3D Engine Boot:** `GameAppInner` trong `src/App.tsx` khởi tạo `new GameEngine(mountRef.current, DEFAULT_APPEARANCE, callbacks)` bên trong `useEffect`, gắn vào `<div ref={mountRef} />` và điều phối vòng lặp `requestAnimationFrame`.

---

## 3. Thư Viện & Phiên Bản (`package.json`)

| Nhóm | Thư viện | Phiên bản |
| --- | --- | --- |
| **3D Engine** | `three` & `@types/three` | `^0.187.0` |
| **Frontend UI** | `react`, `react-dom`, `lucide-react`, `motion` | React `^19.0.1` |
| **Build & Styling** | `vite` (`^8.3.0`), `@tailwindcss/vite` (`^4.3.3`), `vite-plugin-pwa` (`^2.0.0`) | PWA Workbox + Tailwind v4 |
| **Backend Web** | `express` (`^4.21.2`), `dotenv` (`^17.2.3`), `tsx` (`^4.21.0`) | HTTP REST API |
| **AI & Media** | `@google/genai` (`^2.4.0`), `msedge-tts` (`^2.1.1`), `mp4-muxer`, `webm-muxer`, `simplex-noise` | TTS & Video Export |
| **Ngôn ngữ** | `typescript` (`^7.0.2`), `ES2022`, `moduleResolution: bundler` | **100% TypeScript** |

**Chưa có trong `package.json` hiện tại:** `colyseus`, `@colyseus/core`, `@colyseus/ws-transport`, `colyseus.js`, `pg` / `drizzle-orm` (PostgreSQL), `ioredis` / `redis`.

---

## 4. Renderer & Cấu Hình Đồ Họa (`src/engine/renderer.ts`)

- **API Đồ họa:** `THREE.WebGLRenderer` (WebGL2 mặc định trên trình duyệt hiện đại), `powerPreference: 'high-performance'`, `SRGBColorSpace`, `ACESFilmicToneMapping`.
- **Hậu kỳ (Post-Processing):** `EffectComposer` + `RenderPass` + `UnrealBloomPass` + `OutputPass`.
- **Cơ chế tự nhận diện phần cứng (`detectSoftwareWebGL`)**: Tự phát hiện SwiftShader/llvmpipe để giảm tải và tránh tụt FPS.
- **5 Mức chất lượng (`GraphicsQuality`):** `low` (DPR 0.85, tắt shadow), `medium` (DPR 1.0), `high` (DPR ≤ 1.35, shadow 1024px), `ultra` (DPR ≤ 1.6), `cinematic` (DPR ≤ 2.0).
- **Chế độ Multi-Stream & Video:** Hỗ trợ chia 10 luồng camera (`renderMultiStreamViews`) và `prepareOfflineSize` cho `VideoExportEngine` (WebCodecs H.264/VP9).
- **Lưu ý tích hợp Online / Mobile:** Khi chạy trên di động hoặc khi có nhiều người chơi trong phòng, renderer cần giữ nguyên pipeline hiện tại nhưng kiểm soát số lượng High-Rig heroes (`AdaptivePerfBudget`) và impostors (`HeroImpostorBatch`).

---

## 5. Hệ Thống Nhân Vật (`CharacterDatabase.ts`, `ClassDatabase.ts`, `EvolutionDatabase.ts`, `characterRig.ts`)

- **Quy mô:** `CHARACTER_DATABASE.length === 5000` (đã xác minh qua `VerificationSuite.ts`), phân bổ qua 15 Hệ phái (`ALL_CHARACTER_CLASSES`), nhiều chủng tộc (`RaceId`), hình thể (`CharacterBodyMorph`), vũ khí (`ExtendedWeaponStyle`), trang phục (`OutfitStyleId`), và 7 Bậc Tiến Hóa (`EvolutionTier`).
- **Tạo dữ liệu thủ tục theo hạt giống (Procedural Deterministic):** 5.000 định nghĩa nhân vật được sinh ổn định từ định nghĩa hệ phái + chỉ số gốc; không cần lưu bản sao 5.000 nhân vật vào tài khoản từng người chơi (chỉ cần lưu `characterId`, `unlockedCharacterIds`, `evolutionByCharacter`, cấp độ và trang bị).

---

## 6. Hệ Thống Movement, Combat, Damage, HP & Cooldown

- **Vận động & Thần Hành (`MovementCore.ts`, `MovementEngine.ts`, `MovementCatalog200.ts`):**
  - 20 nhóm kỹ năng di chuyển, 10 Archetype (`MovementArchetypeId`), hơn 200 kỹ năng di chuyển + 10 tuyệt chiêu Siêu Nhân (`SUPERMAN_10_SKILLS`), cùng 4 tuyệt chiêu nhào lộn không trung (`triggerAerialFlip`) và trượt/né/bay tự do/chạy trên mặt nước.
  - Hỗ trợ bàn phím tùy chỉnh (`MovementKeybinds`), Gamepad (`readGamepadMovementInput`), và Tay cầm ảo Mobile (`VirtualTouchOverlay.tsx`).
- **Chiến đấu & Sát thương (`CombatSystem.ts`, `CombatPhysics.ts`, `SkillDatabase.ts`, `SkillCatalog220.ts`):**
  - Hơn 1.020 kỹ năng mỗi tướng (`SKILLS_PER_CHARACTER`), 6 nhóm kỹ năng (`SKILL_GROUPS`), hệ số khắc chế hệ (`getClassCounterMultiplier`), Nộ khí 5 ngọc (`berserkOrbs` / `activateBerserk`), và vật lý va chạm / ragdoll / hất tung (`CombatPhysics.ts`, `SpatialHashGrid.ts`).
  - **Quan trọng:** Hiện tại toàn bộ tính toán HP, sát thương, cooldown (`Float32Array`), và trạng thái thắng/thua đều chạy **100% cục bộ ở client** bên trong vòng lặp của `GameEngine.ts`. Đây là phần phải tách lớp đồng bộ (Server-Authoritative Combat Validation) ở Giai đoạn 3–4 đối với PvP/Co-op Boss.

---

## 7. Boss, NPC & AI (`BossDatabase.ts`, `enemies.ts`, `AIController.ts`, `LegionSystem.ts`, `MonsterInvasion.ts`)

- **Boss (`BossDatabase.ts`, `BossRig.ts`):** 1.000 Boss Titan (`BOSS_DATABASE.length === 1000`), kiến trúc 3 Giai đoạn (`phase: 1 | 2 | 3` tại ngưỡng HP 100%, 65%, 30%), nhiều vùng trúng đòn (`head`, `body`, `legs`, `armor`), hiệu ứng đấu trường (`arenaEffect`) và bộ chiêu thức đa dạng.
- **Quái & Quân đoàn (`enemies.ts`, `LegionSystem.ts`, `MonsterInvasion.ts`, `CrowdInstancer.ts`):** Quái đợt xâm lăng (`wolf`, `golem`, `wraith`), 30 đại tướng AI cùng lúc + 72 binh lính quân đoàn sử dụng `CrowdInstancer` + `HeroImpostorBatch` + `SpatialHashGrid`.
- **AI (`AIController.ts`):** Dùng spatial hash `O(1)` mỗi khung hình, chiến thuật 20 mẫu (`AI_TACTICS_20`), tự đánh (`autoBattle`), tự né, tự chọn hitbox đầu Boss khi bay/tầm xa.
- **Định hướng Online:** Không đồng bộ 72 binh lính hay quái trang trí ở từng khung hình qua mạng; chỉ đồng bộ **Người chơi thật + Boss phòng + Quái Elite gần người chơi** theo Interest Management.

---

## 8. Hệ Thống Save / Load Hiện Tại (`SaveSystem.ts` & `serverPortal.ts`)

1. **Client Local Persistence (`src/engine/SaveSystem.ts`):**
   - Lưu song song vào `localStorage` (`omega_god_rpg_save_v2` + backup `_bak`) và `IndexedDB` (`omega_god_rpg_db`).
   - Có chữ ký toàn vẹn dữ liệu `FNV-1a` (`computeSaveChecksum` / `verifySaveChecksum`), lưu `activeCharacterId`, `unlockedCharacterIds`, `evolutionByCharacter`, `level`, `xp`, `gold`, `essence`, `defeatedBossIds`, `completedScenarioIds`, `storyCampaign`, và `settings`.
2. **Portal Server Persistence hiện có (`serverPortal.ts`):**
   - Đã có sẵn các REST API đăng ký/đăng nhập (`scrypt` hash + cookie `HttpOnly` + Bearer memory token), rate limit, chống brute-force, thu hồi token mọi thiết bị, Cloud Save với khóa xung đột `revision` (`#409`) và rollback (`prevRpgSave`), Bảng Xếp Hạng, Bang Hội, Chat Thế Giới, Hòm Thư, Điểm Danh, Cửa hàng Điểm Web (không phải tiền thật), LFG Board, Roadmap, Polls, Support Tickets, và Admin Console.
   - **Hạn chế hiện tại:** Dữ liệu của `serverPortal.ts` lưu vào tệp JSON cục bộ (`.portal_db.json`) thay vì PostgreSQL/Redis, **chưa có phòng chơi WebSocket/Colyseus thời gian thực** để hai máy tính nhìn thấy nhau và đánh chung, và **chưa có Ledger tiền tệ / Order / Payment Sandbox**.

---

## 9. Cách Build & Chạy Trên PC

- **Phát triển (Dev):** `npm run dev` → chạy `tsx server.ts` trên cổng `3000` (tích hợp Vite middlewareMode với `DISABLE_HMR=true` để phù hợp môi trường AI Studio/container).
- **Kiểm tra kiểu (`lint`):** `npm run lint` → `tsc --noEmit`.
- **Build Production:** `npm run build` → `vite build` (kết xuất thư mục `dist/` + copy `src/assets` + Workbox PWA manifest).
- **Chạy Production:** `npm run start` → `node server.ts` phục vụ API + `dist/`.

---

## 10. Thành Phần Có Thể Tái Sử Dụng Ngay (Zero Rewrite)

1. **Toàn bộ `src/engine/*` (64 tệp):** Giữ nguyên 100% đồ họa Three.js, `renderPipeline`, `CharacterRig`, `BossRig`, `SkillVFXManager`, `MovementEngine`, `AudioDirector`, `VideoExportEngine`.
2. **Giao thức gắn kết `GameEngine` ↔ React (`EngineCallbacks` + Public API):** `App.tsx` đã giao tiếp với engine qua các hàm sạch (`switchCharacter`, `switchMap`, `spawnBossById`, `triggerSkillSlot`, `onHudUpdate`, `onEnemyDefeated`), rất thuận lợi để gắn thêm `MultiplayerBridge` (tạo avatar tướng của người chơi khác bằng `createHeroRig` sẵn có và nội suy vị trí theo snapshot server).
3. **Nền tảng Web Portal & Bảo mật HTTP (`server.ts`, `serverPortal.ts`, `src/platform/onlinePortalClient.ts`):** Đã có sẵn HTTP security headers, Gzip, ETag 304, rate-limiter, scrypt password hashing, token revocation, và giao diện Auth/Profile/Hub. Có thể nâng cấp dần lớp lưu trữ sang PostgreSQL hoặc giữ song song cho tới khi PostgreSQL sẵn sàng.

---

## 11. Kế Hoạch Tích Hợp Backend & Multiplayer Theo Đúng Cấu Trúc Hiện Tại

Để **không phá hỏng bản PC hiện tại**, quá trình tích hợp đi theo mô hình **tách lớp cộng thêm (Additive Modular Integration)** ngay trong cấu trúc hiện hữu thay vì đập bỏ hay di chuyển hàng loạt tệp:

```
┌─────────────────────────────────────────────────────────────────────────┐
│                       CLIENT (Three.js + React)                         │
│  src/App.tsx  ──▶  src/engine/GameEngine.ts (Giữ nguyên bản Offline/PC) │
│       │                   ▲                                             │
│       ▼                   │ (Additive Hooks: RemoteAvatar + InputIntent)│
│  src/platform/            └────▶ src/multiplayer/ (MỚI - Giai đoạn C)   │
│  (Auth, Shop, Wallet UI)         Colyseus SDK + Interpolation + Predict   │
└──────────────┬────────────────────────────────┬─────────────────────────┘
               │ REST (HTTPS / JSON)            │ WebSocket (Colyseus Room)
               ▼                                ▼
┌──────────────────────────────┐  ┌───────────────────────────────────────┐
│   BACKEND API (Node + TS)    │  │   GAME SERVER (Colyseus / Node + TS)  │
│ server.ts + serverPortal.ts  │  │ server/rooms/ (MỚI - Giai đoạn B/C)   │
│ ──▶ server/modules/ (MỚI):   │  │ - BattleTestRoom (2..16 CCU trước)    │
│ • accounts, profiles         │  │ - BossCoopRoom (Authoritative HP)     │
│ • catalog, orders, ledger    │  │ - CombatValidator (Speed/CD/Range)    │
│ • payment sandbox adapters   │  │ - Spatial Interest Management         │
└──────────────┬───────────────┘  └──────────────────┬────────────────────┘
               │                                     │
               ▼                                     ▼
     ┌───────────────────┐                ┌─────────────────────┐
     │    PostgreSQL     │                │   Redis (Pub/Sub &  │
     │  (Users, Wallets, │                │   Session / Match)  │
     │   Orders, Audit)  │                │  (Khi mở rộng CCU)  │
     └───────────────────┘                └─────────────────────┘
```

### Quy tắc bảo vệ code hiện tại:
1. **Không sửa trực tiếp logic chiến đấu nội bộ** (`CombatSystem.ts`, `MovementEngine.ts`, `AIController.ts`, `SkillDatabase.ts`).
2. **Mọi tính năng Multiplayer đều đi qua lớp cầu nối (`MultiplayerSyncHook`)** nằm tách biệt: khi ở chế độ Offline/Single-player, `GameEngine` chạy 100% nguyên bản; khi vào phòng Online (`BattleRoom`), client chỉ dựng `HeroRig` cho người chơi từ xa thông qua dữ liệu snapshot từ server và gửi input dự định (`move`, `attack`, `dodge`, `skill`) thay vì để client tự quyết định HP/sát thương PvP.
3. **Không nhét secret DB, Redis, hay khóa thanh toán vào `src/`**: mọi cấu hình kết nối giữ trong biến môi trường server (`process.env`).

### Lộ trình triển khai tiếp theo (Chỉ thực hiện sau khi xác nhận):
- **Giai đoạn B (Nền móng Server & Database):**
  - Cài đặt và cấu hình Colyseus server chạy cùng Express/HTTP server trên Node.js + TypeScript (tương thích cổng `3000` và môi trường Docker/PostgreSQL), bổ sung schema dữ liệu chuẩn cho `users`, `player_profiles`, `character_progress`, `inventory_items`, `wallet_accounts`, `wallet_ledger`, `products`, `orders`, `payment_transactions`, `refunds`, `subscriptions`, `battle_pass_progress`, `audit_logs`.
- **Giai đoạn C (Multiplayer tối thiểu hoạt động thật — Cột mốc 1):**
  - Tạo phòng `BattleRoom` (2–16 người chơi): 2 trình duyệt/PC đăng nhập, vào cùng phòng, nhìn thấy mô hình `HeroRig` của nhau, đồng bộ vị trí/góc quay/tấn công/né/HP theo kiểm chứng server, hỗ trợ rời phòng & kết nối lại và lưu kết quả trận đấu lên server.
- **Giai đoạn D → H (Mở rộng & Thương mại hóa an toàn):**
  - Sau khi benchmark ổn định phòng 2–16 người chơi + Boss Co-op đồng bộ HP từ server, mới mở rộng Shop Catalog + Wallet Ledger giao dịch ACID + Payment Sandbox + Admin Dashboard phân quyền + đóng gói Mobile.
