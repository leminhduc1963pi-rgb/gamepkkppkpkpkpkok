import * as THREE from 'three';

export type AudioDirectorState =
  | 'EXPLORATION'
  | 'NORMAL_MOVEMENT'
  | 'HIGH_SPEED_MOVEMENT'
  | 'FLIGHT'
  | 'AERIAL_COMBAT'
  | 'GROUND_COMBAT'
  | 'INTENSE_COMBAT'
  | 'BOSS_BATTLE'
  | 'BOSS_PHASE_CHANGE'
  | 'ENVIRONMENTAL_HAZARD'
  | 'VICTORY'
  | 'DEFEAT'
  | 'CINEMATIC';

export type AudioBusName =
  | 'master'
  | 'music'
  | 'bass'
  | 'kick'
  | 'dialogue'
  | 'player_voice'
  | 'ally_voice'
  | 'enemy_voice'
  | 'boss_voice'
  | 'crowd_voice'
  | 'character'
  | 'boss'
  | 'movement'
  | 'weapons'
  | 'combat'
  | 'skills'
  | 'environment'
  | 'weather'
  | 'ui'
  | 'cinematic';

export type SoundQuality = 'low' | 'medium' | 'high' | 'ultra';
export type AudioOutputMode = 'stereo' | 'binaural' | 'cinema';

export interface AudioSettings {
  masterVolume: number;
  musicVolume: number;
  bassVolume: number;
  kickVolume: number;
  sfxVolume: number;
  bossVolume: number;
  dialogueVolume: number;
  playerVoiceVolume?: number;
  allyVoiceVolume?: number;
  enemyVoiceVolume?: number;
  bossVoiceVolume?: number;
  crowdVoiceVolume?: number;
  environmentVolume: number;
  weatherVolume: number;
  combatVolume: number;
  spatialAudio: boolean;
  dynamicMusic: boolean;
  soundQuality: SoundQuality;
  outputMode: AudioOutputMode;
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  masterVolume: 0.85,
  musicVolume: 0.62,
  bassVolume: 0.78,
  kickVolume: 0.82,
  sfxVolume: 0.85,
  bossVolume: 0.92,
  dialogueVolume: 0.9,
  playerVoiceVolume: 0.92,
  allyVoiceVolume: 0.82,
  enemyVoiceVolume: 0.78,
  bossVoiceVolume: 0.95,
  crowdVoiceVolume: 0.64,
  environmentVolume: 0.68,
  weatherVolume: 0.72,
  combatVolume: 0.88,
  spatialAudio: true,
  dynamicMusic: true,
  soundQuality: 'high',
  outputMode: 'binaural',
};

export type AudioEventId =
  | 'CHARACTER_RUN_START'
  | 'CHARACTER_FOOTSTEP'
  | 'CHARACTER_JUMP'
  | 'CHARACTER_DOUBLE_JUMP'
  | 'CHARACTER_LAND'
  | 'CHARACTER_HEAVY_LAND'
  | 'CHARACTER_DASH'
  | 'CHARACTER_TELEPORT'
  | 'CHARACTER_FLIGHT_START'
  | 'CHARACTER_FLIGHT_DIVE'
  | 'CHARACTER_FLIGHT_SPIRAL'
  | 'CHARACTER_ATTACK_LIGHT'
  | 'CHARACTER_ATTACK_HEAVY'
  | 'CHARACTER_PARRY'
  | 'CHARACTER_CRIT'
  | 'WEAPON_CLASH'
  | 'BOSS_SPAWN'
  | 'BOSS_ROAR'
  | 'BOSS_STOMP'
  | 'BOSS_ENRAGE'
  | 'BOSS_ULTIMATE'
  | 'BOSS_DEFEAT'
  | 'SKILL_EXPLOSION'
  | 'SKILL_MAGIC_FIRE'
  | 'SKILL_MAGIC_ICE'
  | 'SKILL_MAGIC_LIGHTNING'
  | 'SKILL_MAGIC_VOID'
  | 'WEATHER_THUNDER'
  | 'WEATHER_STORM_PULSE'
  | 'CINEMATIC_DROP'
  | 'CINEMATIC_RISER';

export type WeaponAudioEvent =
  | 'draw'
  | 'sheathe'
  | 'idle'
  | 'light_attack'
  | 'heavy_attack'
  | 'fast_swing'
  | 'powerful_swing'
  | 'air_slash'
  | 'ground_slash'
  | 'weapon_spin'
  | 'weapon_charge'
  | 'weapon_release'
  | 'weapon_hit'
  | 'armor_hit'
  | 'shield_block'
  | 'perfect_parry'
  | 'critical_hit'
  | 'weapon_clash'
  | 'weapon_break'
  | 'ultimate_attack'
  | 'punch_flesh'
  | 'kick_flesh'
  | 'sword_slash_hit'
  | 'parry_clang'
  | 'metal_clash'
  | 'highspeed_rush'
  | 'midair_collision'
  | 'ground_fall'
  | 'shockwave'
  | 'boss_ultimate';

export type WeaponAudioFamily =
  | 'greatsword'
  | 'sword'
  | 'katana'
  | 'daggers'
  | 'halberd'
  | 'hammer'
  | 'staff'
  | 'bow'
  | 'rifle'
  | 'legendary';

export type TargetImpactMaterial = 'flesh' | 'armor' | 'stone' | 'shield' | 'wood' | 'void';

export type MovementAudioAction =
  | 'normal_run'
  | 'sprint'
  | 'extreme_sprint'
  | 'super_jump'
  | 'double_jump'
  | 'triple_jump'
  | 'backflip'
  | 'frontflip'
  | 'backflip_kick'
  | 'barrel_roll_slash'
  | 'triple_sky_flip'
  | 'parkour_vault'
  | 'aerial_spin'
  | 'wall_run'
  | 'wall_jump'
  | 'slide'
  | 'dash'
  | 'high_speed_dash'
  | 'teleport'
  | 'grappling_hook'
  | 'free_flight'
  | 'high_speed_flight'
  | 'spiral_flight'
  | 'pursuit_lock'
  | 'aerial_chase'
  | 'shadow_step'
  | 'world_travel'
  | 'god_movement'
  | 'water_running'
  | 'meteor_descent'
  | 'meteor_landing'
  | 'hovering'
  | 'landing'
  | 'heavy_landing';

export type SurfaceMaterial = 'grass' | 'stone' | 'water' | 'snow' | 'sand' | 'wood' | 'metal';

export type ReverbEnvironment =
  | 'outdoor'
  | 'forest'
  | 'mountain'
  | 'cave'
  | 'temple'
  | 'arena'
  | 'coliseum'
  | 'fortress'
  | 'structure'
  | 'enclosed';

export type SpatialSoundCategory =
  | 'footstep'
  | 'weapon'
  | 'combat'
  | 'projectile'
  | 'boss'
  | 'monster'
  | 'explosion'
  | 'skill'
  | 'movement'
  | 'dialogue'
  | 'ambient';

export type DistanceBand = 'near' | 'mid' | 'far' | 'very_far' | 'out_of_range';

export type MusicMood =
  | 'exploration'
  | 'adventure'
  | 'combat'
  | 'intense_combat'
  | 'chase'
  | 'aerial_combat'
  | 'boss'
  | 'final_boss'
  | 'victory'
  | 'defeat'
  | 'cinematic';

export type BossAudioStage =
  | 'intro'
  | 'awakening'
  | 'roar'
  | 'movement'
  | 'attack'
  | 'charge'
  | 'special'
  | 'ultimate'
  | 'damage'
  | 'enrage'
  | 'phase_transition'
  | 'defeat'
  | 'sky_drop';

export type UiAudioKind =
  | 'click'
  | 'tab'
  | 'equip'
  | 'potion_hp'
  | 'potion_mp'
  | 'level_up'
  | 'berserk'
  | 'immortal'
  | 'camera'
  | 'weather'
  | 'quest_claim'
  | 'upgrade';

export type AudioLodLevel = 'near' | 'mid' | 'far';

export interface AudioDiagnosticEntry {
  timestampMs: number;
  sourceId: string;
  eventId: string;
  bufferStatus: 'ready' | 'loading' | 'missing' | 'failed' | 'procedural' | 'n/a';
  contextState: AudioContextState | 'uninitialized';
  playbackState: 'blocked' | 'dropped' | 'culled' | 'error' | 'recovered';
  reason: string;
}

export type AudioDirectionLabel = 'FRONT' | 'BACK' | 'LEFT' | 'RIGHT' | 'ABOVE' | 'BELOW' | 'CENTER';

export interface SpatialDebugSourceSnapshot {
  id: number;
  sourceId: string;
  eventId: string;
  category: SpatialSoundCategory;
  worldPos: { x: number; y: number; z: number };
  distance: number;
  state: 'playing' | 'releasing' | 'stopped';
  gain: number;
  pan: number;
  direction: AudioDirectionLabel;
  band: DistanceBand;
  occlusion: number;
}

export interface AudioDebugSnapshot {
  enabled: boolean;
  contextState: AudioContextState | 'uninitialized';
  muted: boolean;
  unlocked: boolean;
  cameraPos: { x: number; y: number; z: number };
  cameraFwd: { x: number; y: number; z: number };
  cameraUp: { x: number; y: number; z: number };
  listenerPos: { x: number; y: number; z: number };
  listenerFwd: { x: number; y: number; z: number };
  listenerUp: { x: number; y: number; z: number };
  listenerPositionDelta: number;
  listenerForwardDot: number;
  activeVoices: number;
  maxVoices: number;
  pooledPannersInUse: number;
  pooledPannersTotal: number;
  activeSources: SpatialDebugSourceSnapshot[];
  errorLogs: AudioDiagnosticEntry[];
  totalErrors: number;
}

export interface SpatialEmitOptions {
  worldPos?: THREE.Vector3 | { x: number; y: number; z: number };
  velocity?: { x: number; y: number; z: number };
  category?: SpatialSoundCategory;
  priority?: number; // 1 (lowest ambient) .. 10 (boss roar / ultimate / player UI)
  maxDistance?: number;
  bypassCulling?: boolean;
  reverbSend?: number; // 0..1
  pitchScale?: number;
  throttleKey?: string;
  throttleMs?: number;
  sourceId?: string;
  eventId?: string;
}

export interface AudioDirectorTelemetry {
  state: AudioDirectorState;
  musicMood: MusicMood;
  musicBpm: number;
  musicIntensity: number;
  reverbEnv: ReverbEnvironment;
  surfaceMaterial: SurfaceMaterial;
  activeVoices: number;
  maxVoices: number;
  culledCount: number;
  throttledCount: number;
  stolenCount: number;
  occludedCount: number;
  duckLevel: number;
  sampleRate: number;
  pooledPannersInUse?: number;
  pooledPannersTotal?: number;
  hrtfVoicesActive?: number;
  positionalAnchorsActive?: number;
  crowdAggregatedCount?: number;
  diagnosticErrorCount?: number;
}

export const AUDIO_STATE_LABELS_VI: Record<AudioDirectorState, string> = {
  EXPLORATION: 'Thám Hiểm',
  NORMAL_MOVEMENT: 'Di Chuyển',
  HIGH_SPEED_MOVEMENT: 'Siêu Tốc Độ',
  FLIGHT: 'Bay Tự Do',
  AERIAL_COMBAT: 'Không Chiến',
  GROUND_COMBAT: 'Giao Chiến',
  INTENSE_COMBAT: 'Hỗn Chiến Ác Liệt',
  BOSS_BATTLE: 'Boss Chiến',
  BOSS_PHASE_CHANGE: 'Boss Chuyển Giai Đoạn',
  ENVIRONMENTAL_HAZARD: 'Thiên Tai Thời Tiết',
  VICTORY: 'Chiến Thắng',
  DEFEAT: 'Thất Bại',
  CINEMATIC: 'Điện Ảnh',
};

export const MUSIC_MOOD_LABELS_VI: Record<MusicMood, string> = {
  exploration: 'Thanh Bình Cổ Đại',
  adventure: 'Hành Trình Lục Địa',
  combat: 'Xung Trận',
  intense_combat: 'Cuồng Chiến Huyền Thoại',
  chase: 'Truy Kích Tốc Độ',
  aerial_combat: 'Chiến Trường Trên Không',
  boss: 'Áp Lực Ma Vương',
  final_boss: 'Tử Chiến Tối Thượng',
  victory: 'Khải Hoàn Ca',
  defeat: 'Bi Ca Chiến Trường',
  cinematic: 'Cao Trào Điện Ảnh',
};
