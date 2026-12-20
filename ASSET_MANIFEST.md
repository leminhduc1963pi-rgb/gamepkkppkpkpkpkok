# ASSET & REPOSITORY AUDIT MANIFEST — OMEGA REALM 3D

## 1. Project Audit (Initial Baseline)
- **Framework**: React `19.0.1` + Vite `8.3.0` + Tailwind CSS `4.3.3` + TypeScript `7.0.2`.
- **3D Engine**: Added `three` + `@types/three` (Three.js WebGL2/PBR + `EffectComposer` + `RoomEnvironment` + `UnrealBloomPass`).
- **Procedural Noise**: Added `simplex-noise` (MIT) for deterministic seeded biome/heightmap generation.
- **Compatibility Decision**:
  - Kept React 19 native imperative Three.js lifecycle (`useRef` canvas mount) rather than `@react-three/fiber` v8 / `@react-three/rapier` to prevent React 19 peer dependency conflicts and WASM bundler stalls, while preserving full PBR, post-processing, instancing, LOD, and deterministic physics.

## 2. User-Requested Roblox Toolchain Repositories Audit
| Repository | URL | License | Language / Stack | Compatibility & Integration |
|---|---|---|---|---|
| **Rojo** | https://github.com/rojo-rbx/rojo | MPL-2.0 | Rust / TypeScript | Desktop sync tool for `.rbxl`/Roblox Studio. Cannot run natively in browser; its declarative scene-tree & workspace inspector pattern is adapted into the web Scene Inspector (`src/components/StudioInspectorModal.tsx`). |
| **Luau** | https://github.com/luau-lang/luau | MIT | C++ | Native C++ VM for Roblox Luau. Cannot compile natively in Node/browser without WASM; typed Luau combat/AI behavior definitions are translated to strict TypeScript modules (`src/engine/enemies.ts`, `src/engine/combat.ts`). |
| **roblox-ts** | https://github.com/roblox-ts/roblox-ts | MIT | TypeScript | Compiler from TypeScript to Luau. Architecture of strongly typed game services/entities is mirrored cleanly in `src/types/game.ts` without importing Roblox APIs. |
| **Creator Docs** | https://github.com/Roblox/creator-docs | CC BY 4.0 (docs) / MIT (code) | Markdown / Luau | Reference patterns for third-person character controllers, hitbox validation, and state machines translated into native TypeScript + Three.js. |

## 3. Recommended & Audited Open Source 3D Web Repositories (Top 10)
| # | Repository | URL | License | Technology | Integration Status |
|---|---|---|---|---|---|
| 1 | **Three.js** | https://github.com/mrdoob/three.js | MIT | WebGL2 / PBR / Addons | **Integrated** (`three` npm package: `WebGLRenderer`, `ACESFilmicToneMapping`, `RoomEnvironment`, `EffectComposer`, `UnrealBloomPass`, `InstancedMesh`, `AnimationMixer`). |
| 2 | **simplex-noise** | https://github.com/jwagner/simplex-noise.js | MIT | TypeScript | **Integrated** (`simplex-noise` npm package for seeded multi-octave terrain, rivers, and biome distribution). |
| 3 | **ProceduralTerrains** | https://github.com/ZyFou/ProceduralTerrains | MIT | React / Three.js | **Adapted Pattern** — Multi-octave heightmap + biome vertex coloring + chunked height queries adapted into `src/engine/terrain.ts`. |
| 4 | **Three.js Postprocessing** | https://github.com/pmndrs/postprocessing | MIT | WebGL / Three.js | **Equivalent Built-in** — Using `three/addons/postprocessing/*` (`EffectComposer`, `UnrealBloomPass`, `OutputPass`) natively for zero-conflict React 19 + Three.js compatibility. |
| 5 | **React Three Fiber** | https://github.com/pmndrs/react-three-fiber | MIT | React / Three.js | **Evaluated (Skipped)** — Imperative `useRef` Three.js loop chosen to avoid React 19 reconciliation overhead inside 60fps physics/combat loops. |
| 6 | **Drei** | https://github.com/pmndrs/drei | MIT | R3F Helpers | **Evaluated (Skipped)** — Replaced by native `three/addons/environments/RoomEnvironment.js` and `OrbitControls` with custom damped chase camera. |
| 7 | **React Three Rapier** | https://github.com/pmndrs/react-three-rapier | MIT | WASM / Rapier3D | **Evaluated (Skipped)** — Replaced by zero-WASM deterministic capsule/AABB + heightmap collision solver (`src/engine/physics.ts`) for instant load and 0-stall browser execution. |
| 8 | **glTF Sample Assets** | https://github.com/KhronosGroup/glTF-Sample-Assets | Per-model (CC-BY-4.0 / CC0) | glTF 2.0 / PBR | **Reference Standard** — PBR metallic-roughness + tangent/normal map calibration standard applied in `src/engine/materials.ts`. |
| 9 | **Shooter Asset Library** | https://github.com/Touhid-HZ/shooter-asset-library | CC0 1.0 | GLB / Low-Poly PBR | **Adapted Spec (Zero-404 Procedural)** — Multi-part composite procedural weapons, crates, and props built locally in `src/engine/characterRig.ts` & `src/engine/environment.ts` so zero external URLs can 404. |
| 10 | **Holokat Game Assets** | https://github.com/holokat/game-assets | MIT | Web 3D / VFX | **Adapted Pattern** — Pooled magic VFX, shockwaves, and ribbon trails implemented in `src/engine/vfx.ts`. |

## 4. Runtime Procedural Assets (Zero-404 Local Generation)
| Asset Name | Module Path | Format | License | Usage in Game |
|---|---|---|---|---|
| Albedo & Bump/Normal Canvas Textures (Grass, Stone, Bark, Armor, Runes) | `src/engine/textures.ts` | Procedural `CanvasTexture` (`SRGBColorSpace` / Linear) | MIT (Original) | Terrain, Citadel walls, trees, hero/boss armor |
| Studio PMREM Environment Map | `src/engine/renderer.ts` | `RoomEnvironment` (`PMREMGenerator`) | MIT (`three`) | Metallic armor, weapons, crystals, water reflections |
| Rigged Hero Character & 4 Armor/Weapon/Helm Sets | `src/engine/characterRig.ts` | Hierarchical `THREE.Group` + `AnimationClip` | MIT (Original) | Playable 3rd-person hero with live equipment swapping |
| Monster Rigs (Dire Wolf, Obsidian Golem, Shadow Wraith) | `src/engine/enemies.ts` | Composite 6–12 part `THREE.Group` | MIT (Original) | Biome patrol enemies & AI combat |
| Giant Boss Rig (Ignis Rex — Obsidian Titan) | `src/engine/enemies.ts` | Composite 12+ part articulated `THREE.Group` | MIT (Original) | Multi-phase Boss Arena encounter |
| Multi-Biome World (Citadel, Forest, River/Lake, Highlands, Arena) | `src/engine/terrain.ts`, `src/engine/environment.ts` | `BufferGeometry` + `InstancedMesh` + GLSL Water | MIT (Original) | Open-world exploration & combat arena |
| Elemental Combat VFX & Weapon Trails | `src/engine/vfx.ts` | Pooled `InstancedMesh` / `ShaderMaterial` | MIT (Original) | Fire, Ice, Lightning, Holy, Void, Hit Sparks, Shockwaves, Camera-Facing Energy Streaks |
| Procedural Web Audio SFX | `src/engine/audio.ts` | Web Audio API Synthesis | MIT (Original) | Sword swings, impacts, spells, footsteps, boss roar |

## 5. Silkroad Browser Remake Architecture Audit
| Repository | URL | License | Technology | Clean-Room Adaptation (Zero Joymax Binary Assets) |
|---|---|---|---|---|
| **Silkroad-Online-FanMade-Remake-Browser** | https://github.com/wonkyfist/Silkroad-Online-FanMade-Remake-Browser | MIT (code) | TypeScript / Babylon.js 9 | Audited `packages/fx`, `packages/world-render`, and `apps/game/src/hud`. Adapted camera-facing additive energy streaks (`src/engine/vfx.ts`), inward chi attraction charge-ups (`spawnChargeInward`), ambient world embers, North-up circular radar minimap with camera look-cone (`src/components/MinimapRadar.tsx`), bronze-gold MMORPG HUD & Target Plate (`src/App.tsx`, `src/index.css`), and 5-orb Berserk (`Cuồng Nộ` / `[Tab]`) combat gauge (`src/engine/CombatSystem.ts`, `src/engine/GameEngine.ts`). No proprietary `.pk2`/`.bsr` retail assets were downloaded or redistributed. |

## 6. Continental 1000x & 5,000-Hero / 10-Stream Upgrade Architecture
- **5,000 Heroes & 150,000 Skills**: Expanded `src/engine/CharacterDatabase.ts` to 5,000 unique characters across 15 classes (`333–334` per class), each with custom `backAccessory` (`wings`, `swords`, `halo`, `none`), per-character `camPreset`, and 30 lazily materialized combat skills (`150,000` total) in `src/engine/SkillDatabase.ts`.
- **1,000x Continental World (`7,000m × 7,000m`)**: Expanded `src/engine/terrain.ts`, `src/engine/MapManager.ts`, and `src/engine/environment.ts` to 49,000,000 m² with 5 warzones (Omega Citadel, 3 Stone Bridges, Eastern Sky-Sword Sanctuary, Western Siege Fortress, Obsidian Boss Coliseum), 950 trees, 340 boulders, 85 crystals, and 6,000 wind grass blades.
- **Painterly Hero Rigs & Clean-Room GLSL Spell VFX**: Sculpted cuirass, winged pauldrons, dual-layer capes, Spirit Wings, Orbiting Spirit Swords, and Celestial Rune Halos in `src/engine/characterRig.ts`. Adapted clean-room GLSL rotating magic sigil circles, crescent sword slash waves (*Kiếm Khí*), plummeting meteors / *Vạn Kiếm Quy Tông*, and Fresnel energy domes in `src/engine/vfx.ts` (conceptual pattern reference: `achrefelouafi/LinearAbiltyCastingThreeJS` & Three.js `webgl_multiple_views` MIT examples — zero proprietary MU/VLTK/Silkroad/LoL binary assets).
- **120-Soldier Instanced Legion, Combat Camera Director, 10-Stream Scissor View, Banter & Video Recorder**: Added `src/engine/LegionSystem.ts`, `src/engine/BanterSystem.ts`, Hotspot Auto-Director (`[C]`), Per-Character Angle Follow (`[` / `]`), single-context 10-stream 5×2 viewport rendering (`[M]` via `setScissorTest(true)` in `src/engine/renderer.ts`), and `canvas.captureStream(60)` + `MediaRecorder` `.webm` export (`src/App.tsx`).

## 7. AAA Supernatural Combat, 60-Skill Architecture, Weather & Voice Director
- **60 Skills per Hero (`300,000` Total) & 5.2× Fighter Toughness**: Expanded `src/engine/SkillDatabase.ts` with 30 supernatural skills (Slots 31–60: Elemental, Space-Time, Martial Arts, Summoning, Ultimate & Transformation) and scaled `src/engine/CharacterDatabase.ts` HP (`×5.2`), defense (`×1.4`), passive HP regeneration, and per-hero `voiceProfile`.
- **AAA 3D Supernatural VFX & Terrain Depth**: Upgraded `src/engine/terrain.ts` & `src/engine/environment.ts` with outer mountain ridges, valleys, and 90 cliff crags; added Volumetric God Rays and 4 weather states (`clear`, `ash`, `storm`, `eclipse`) with lightning flashes in `src/engine/renderer.ts`; added pooled dynamic `PointLight` flashes, GLSL ground cracks & lava fissures, tumbling stone debris, elemental shader pillars, tornado/galaxy vortexes, articulated 3D sky dragons & fire phoenixes, space portals, time-freeze crystal domes, and speed afterimages in `src/engine/vfx.ts`.
- **10-Angle Cinematic Camera Director & Voice System**: Added `src/engine/VoiceSystem.ts` (`vi-VN` Web Speech API synthesis + procedural vocal formant fallback), 10 camera angle presets with terrain/obstacle collision clamping and Ult slow-motion in `src/engine/GameEngine.ts`, and 6-group skill switching + voice subtitles in `src/App.tsx` and `src/components/RosterModal.tsx`.

