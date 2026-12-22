import { EvolutionTier } from '../engine/EvolutionDatabase';
import { ScenarioHudSnapshot } from '../engine/BattleDirector';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra' | 'cinematic';
export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';
export type BiomeId = 'citadel' | 'forest' | 'river' | 'ruins' | 'arena' | 'highlands';

export type HelmStyle = 'knight' | 'valkyrie' | 'hood' | 'circlet' | 'hair';
export type ArmorStyle = 'vanguard' | 'paladin' | 'reaver' | 'battlemage';
export type WeaponStyle = 'runeblade' | 'halberd' | 'katana' | 'voidstaff';
export type BootStyle = 'plate' | 'strider' | 'arcane';

export interface HeroAppearance {
  helm: HelmStyle;
  armor: ArmorStyle;
  weapon: WeaponStyle;
  weaponId?: string;
  boots: BootStyle;
  capeEnabled: boolean;
  primaryColor: string;
  accentColor: string;
  skinColor: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: 'weapon' | 'armor' | 'helm' | 'consumable' | 'relic';
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  description: string;
  statBonus: string;
  equipped?: boolean;
  quantity: number;
  applyKey?: {
    slot: 'weapon' | 'armor' | 'helm' | 'boots';
    value: string;
    primaryColor?: string;
    accentColor?: string;
  };
}

export interface QuestItem {
  id: string;
  title: string;
  description: string;
  targetType: 'wolf' | 'golem' | 'wraith' | 'boss';
  current: number;
  required: number;
  rewardXp: number;
  rewardGold: number;
  completed: boolean;
  claimed: boolean;
}

export interface FloatingDamage {
  id: number;
  x: number;
  y: number;
  amount: number | string;
  kind: 'normal' | 'crit' | 'magic' | 'heal' | 'playerHit';
  createdAt: number;
}

export interface SkillCooldowns {
  flame: number;
  frost: number;
  storm: number;
  aegis: number;
  dodge: number;
}

export type CameraMode = 'manual' | 'hotspot' | 'character' | 'multistream';

export type CameraAnglePreset =
  | 'thirdPerson'
  | 'wide'
  | 'closeup'
  | 'lowAngle'
  | 'highAngle'
  | 'orbit'
  | 'tracking'
  | 'skill'
  | 'ultimate'
  | 'impact';

export type WeatherMode = 'clear' | 'ash' | 'storm' | 'eclipse';

export type SkillGroupKey = 'core' | 'elemental' | 'spacetime' | 'martial' | 'summon' | 'ultimate';

export type VoiceProfile = 'male' | 'female' | 'elder' | 'assassin' | 'titan';

export interface QuickSkillSnapshot {
  slot: number;
  name: string;
  cd: number;
  maxCd: number;
  mpCost: number;
  group: SkillGroupKey;
  vfxType: string;
}

export interface RadarDot {
  x: number;
  z: number;
  kind: 'ally' | 'rival' | 'monster' | 'boss';
}

export interface TargetFrameInfo {
  name: string;
  subtitle: string;
  hp: number;
  maxHp: number;
  kind: 'rival' | 'monster' | 'boss';
  evolutionTier?: EvolutionTier;
  rankName?: string;
  rankColor?: string;
}

export interface OverheadRankTag {
  id: string;
  name: string;
  team: 'teamA' | 'teamB' | 'boss';
  tier: EvolutionTier;
  rankName: string;
  badgeColor: string;
  x: number;
  y: number;
  isPlayer: boolean;
}

export interface SpeechBubble {
  id: number;
  fighterId: string;
  speaker: string;
  team: 'teamA' | 'teamB';
  text: string;
  x: number;
  y: number;
  createdAt: number;
}

export interface StreamSlotInfo {
  index: number;
  fighterId: string;
  name: string;
  charClass: string;
  team: 'teamA' | 'teamB';
  hpPct: number;
  activeSkill: string;
  heat: number;
  evolutionTier?: EvolutionTier;
  rankName?: string;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  stamina: number;
  maxStamina: number;
  level: number;
  xp: number;
  xpToNext: number;
  gold: number;
  attackPower: number;
  biome: BiomeId;
  biomeLabel: string;
  fps: number;
  frameTimeMs?: number;
  capacityFps?: number;
  low1PctFps?: number;
  frameP99Ms?: number;
  turbo200Fps?: boolean;
  turboRenderScale?: number;
  drawCalls: number;
  triangles: number;
  isSoftwareGl: boolean;
  comboStep: number;
  cooldowns: SkillCooldowns;
  characterId: string;
  characterName: string;
  characterClass: string;
  weaponLabel: string;
  autoBattle: boolean;
  aiState: string;
  activeSkillName: string;
  aliveTeamA: number;
  aliveTeamB: number;
  invasionWave: number;
  aliveMonsters: number;
  mapId: string;
  mapName: string;
  quickSkills: QuickSkillSnapshot[];
  activeSkillGroup: SkillGroupKey;
  activeSkillBanner: {
    name: string;
    group: SkillGroupKey;
    isUltimate: boolean;
  } | null;
  totalSkillsPerHero: number;
  hpScalePercent: number;
  regenPerSec: number;
  berserkOrbs: number;
  berserkActive: boolean;
  berserkRemaining: number;
  targetFrame: TargetFrameInfo | null;
  radarDots: RadarDot[];
  camYaw: number;
  cameraMode: CameraMode;
  cameraAngle: CameraAnglePreset;
  weather: WeatherMode;
  slowMoActive: boolean;
  voiceLineText: string | null;
  camFocusName: string;
  camAngleLabel: string;
  camHotspotHeat: number;
  activeFighterCount: number;
  legionSoldierCount: number;
  streamSlots: StreamSlotInfo[];
  boss: {
    active: boolean;
    id?: string;
    name: string;
    title: string;
    category?: string;
    phaseTitle?: string;
    hp: number;
    maxHp: number;
    phase: 1 | 2 | 3;
    defeated: boolean;
  };
  playerEvolutionTier: EvolutionTier;
  activeScenario: ScenarioHudSnapshot | null;
  rpgEssence: number;
  defeatedBossCount: number;
  completedScenarioCount: number;
  playerPos: { x: number; y: number; z: number };
  playerImmortal: boolean;
  dead: boolean;
  victoryBanner: boolean;
  // ULTRA MOVEMENT GOD SYSTEM Telemetry
  speedKmh: number;
  altitudeMeters: number;
  movementArchetypeId: string;
  movementArchetypeName: string;
  movementStateLabel: string;
  movementSkillName: string;
  movementComboChain: string[];
  movementComboBanner: string | null;
  isFlying: boolean;
  isWaterRunning: boolean;
  pursuitActive: boolean;
  lockedTargetName: string | null;
  motionBlurStrength: number;
  movementCooldowns: number[];
  aerialFlipCooldowns?: [number, number, number, number];
  gamepadConnected: boolean;
  // COMBAT MOVEMENT REVOLUTION Telemetry
  weaponStyleLabel: string;
  combatMoveName: string | null;
  dodgeCounterReady: boolean;
  aerialComboCount: number;
  // ULTRA CINEMATIC AUDIO DIRECTOR Telemetry
  audioStateLabel: string;
  musicMoodLabel: string;
  activeAudioVoices: number;
  audioUnlocked: boolean;
  audioBpm: number;
  audioReverbEnv: string;
  // AAA UPGRADE STUDIO & AI COMMENTATOR Telemetry
  commentatorLine?: {
    id: number;
    speaker: string;
    role: 'main' | 'cohost';
    text: string;
    event: string;
  } | null;
  avSyncActive?: boolean;
  activeParticles?: number;
  crowdCount?: number;
  // MASSIVE PURSUIT WARFARE & 500 UNIQUE WEAPONS Telemetry
  equippedWeaponCode?: string;
  equippedWeaponName?: string;
  equippedWeaponLevel?: number;
  weaponSpecialName?: string;
  weaponSpecialCooldown?: number;
  activeMountId?: string | null;
  activeMountName?: string | null;
  activeMountCategory?: string | null;
  activeMountSkill?: string | null;
  mountedFlying?: boolean;
  battlefieldHazardWarning?: string | null;
  capturedTowersTeamA?: number;
  capturedTowersTeamB?: number;
  destroyedStructuresCount?: number;
  activeTacticName?: string;
  quality?: GraphicsQuality;
  cutscene?: {
    active: boolean;
    kind: 'sky_lineup' | 'high_ground_ambush';
    title: string;
    subtitle: string;
    heroName?: string;
    heroLine?: string;
    remainingSec: number;
  } | null;
  storyMission?: {
    id: string;
    index: number;
    chapter: number;
    chapterTitle: string;
    title: string;
    objectiveText: string;
    progress: number;
    required: number;
    zoneName: string;
    zoneCoords: [number, number];
    bossName: string | null;
    completedCount: number;
  } | null;
  lastFinisherBanner?: string | null;
  overheadTags?: OverheadRankTag[];
}

export interface SceneNodeSummary {
  name: string;
  type: string;
  childrenCount: number;
  trianglesEstimate?: number;
}
