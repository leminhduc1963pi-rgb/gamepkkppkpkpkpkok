import { AudioSettings, DEFAULT_AUDIO_SETTINGS } from './AudioTypes';
import { OutfitStyleId } from './ClassDatabase';
import { EvolutionTier } from './EvolutionDatabase';
import { BattlefieldMapId } from './MapManager';
import { DEFAULT_MOVEMENT_KEYBINDS, MovementKeybinds } from './MovementCore';
import { GraphicsQuality, TimeOfDay } from '../types/game';

export interface StoryCampaignSaveState {
  currentMissionId: string;
  completedMissionIds: string[];
  missionProgress: Record<string, number>;
}

export interface PersistedInventorySlot {
  id: string;
  equipped: boolean;
  quantity: number;
}

export interface PersistedGameSettings {
  quality: GraphicsQuality;
  timeOfDay: TimeOfDay;
  playerImmortal: boolean;
  autoBattle: boolean;
  audioSettings: AudioSettings;
  movementKeybinds: MovementKeybinds;
}

export interface PlayerRpgSaveState {
  version: number;
  savedAt: number;
  checksum: string;
  activeCharacterId: string;
  unlockedCharacterIds: string[];
  unlockedRegions: BattlefieldMapId[];
  evolutionByCharacter: Record<string, EvolutionTier>;
  level: number;
  xp: number;
  xpToNext: number;
  equippedWeaponId: string;
  equippedOutfitId: OutfitStyleId;
  inventory: PersistedInventorySlot[];
  gold: number;
  essence: number;
  defeatedBossIds: string[];
  completedScenarioIds: string[];
  storyCampaign: StoryCampaignSaveState;
  settings: PersistedGameSettings;
}

const SAVE_KEY = 'omega_god_rpg_save_v2';
const SAVE_BACKUP_KEY = 'omega_god_rpg_save_v2_bak';
const LEGACY_SAVE_KEY = 'omega_god_rpg_save_v1';
const IDB_NAME = 'omega_god_rpg_db';
const IDB_STORE = 'saves';
const IDB_RECORD_KEY = 'primary_profile';

const DEFAULT_UNLOCKED = [
  'hero-0001',
  'hero-0341',
  'hero-0671',
  'hero-1011',
  'hero-1351',
  'hero-1681',
  'hero-2001',
  'hero-2341',
  'hero-2681',
  'hero-3021',
  'hero-3361',
  'hero-3681',
  'hero-4001',
  'hero-4331',
  'hero-4661',
];

const DEFAULT_REGIONS: BattlefieldMapId[] = [
  'ancient_citadel',
  'sword_forest',
  'snow_mountain',
  'fire_hell',
  'sky_island',
  'legend_arena',
  'future_city',
  'monster_warzone',
  'dragon_cave',
  'celestial_realm',
];

export function computeSaveChecksum(payload: Omit<PlayerRpgSaveState, 'checksum'>): string {
  const canonical = JSON.stringify({
    version: payload.version,
    activeCharacterId: payload.activeCharacterId,
    unlockedCharacterIds: payload.unlockedCharacterIds,
    unlockedRegions: payload.unlockedRegions,
    evolutionByCharacter: payload.evolutionByCharacter,
    level: payload.level,
    xp: payload.xp,
    xpToNext: payload.xpToNext,
    equippedWeaponId: payload.equippedWeaponId,
    equippedOutfitId: payload.equippedOutfitId,
    inventory: payload.inventory,
    gold: payload.gold,
    essence: payload.essence,
    defeatedBossIds: payload.defeatedBossIds,
    completedScenarioIds: payload.completedScenarioIds,
    storyCampaign: payload.storyCampaign,
    settings: payload.settings,
  });
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `fnv1a_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function verifySaveChecksum(state: PlayerRpgSaveState): boolean {
  if (!state || typeof state.checksum !== 'string') return false;
  const { checksum: _ignored, ...rest } = state;
  return computeSaveChecksum(rest) === state.checksum;
}

export function createDefaultSaveState(): PlayerRpgSaveState {
  const base: Omit<PlayerRpgSaveState, 'checksum'> = {
    version: 2,
    savedAt: Date.now(),
    activeCharacterId: 'hero-0001',
    unlockedCharacterIds: [...DEFAULT_UNLOCKED],
    unlockedRegions: [...DEFAULT_REGIONS],
    evolutionByCharacter: {
      'hero-0001': 2,
    },
    level: 1,
    xp: 0,
    xpToNext: 120,
    equippedWeaponId: 'eq-wpn-celestial-sword',
    equippedOutfitId: 'than_gioi',
    inventory: [],
    gold: 1200,
    essence: 18,
    defeatedBossIds: [],
    completedScenarioIds: [],
    storyCampaign: {
      currentMissionId: 'SM-001',
      completedMissionIds: [],
      missionProgress: {},
    },
    settings: {
      quality: 'high',
      timeOfDay: 'day',
      playerImmortal: false,
      autoBattle: false,
      audioSettings: { ...DEFAULT_AUDIO_SETTINGS },
      movementKeybinds: {
        ...DEFAULT_MOVEMENT_KEYBINDS,
        sprint: 'ShiftLeft',
      },
    },
  };
  return {
    ...base,
    checksum: computeSaveChecksum(base),
  };
}

function normalizeSaveState(parsed: Partial<PlayerRpgSaveState>): PlayerRpgSaveState {
  const def = createDefaultSaveState();
  const base: Omit<PlayerRpgSaveState, 'checksum'> = {
    version: 2,
    savedAt: typeof parsed.savedAt === 'number' && Number.isFinite(parsed.savedAt) ? parsed.savedAt : Date.now(),
    activeCharacterId:
      typeof parsed.activeCharacterId === 'string' && parsed.activeCharacterId.length > 0
        ? parsed.activeCharacterId
        : def.activeCharacterId,
    unlockedCharacterIds:
      Array.isArray(parsed.unlockedCharacterIds) && parsed.unlockedCharacterIds.length > 0
        ? Array.from(new Set([...def.unlockedCharacterIds, ...parsed.unlockedCharacterIds]))
        : def.unlockedCharacterIds,
    unlockedRegions:
      Array.isArray(parsed.unlockedRegions) && parsed.unlockedRegions.length > 0
        ? Array.from(new Set(['ancient_citadel' as BattlefieldMapId, ...parsed.unlockedRegions]))
        : def.unlockedRegions,
    evolutionByCharacter:
      parsed.evolutionByCharacter && typeof parsed.evolutionByCharacter === 'object'
        ? parsed.evolutionByCharacter
        : def.evolutionByCharacter,
    level: typeof parsed.level === 'number' && parsed.level >= 1 ? Math.floor(parsed.level) : def.level,
    xp: typeof parsed.xp === 'number' && parsed.xp >= 0 ? Math.floor(parsed.xp) : def.xp,
    xpToNext: typeof parsed.xpToNext === 'number' && parsed.xpToNext >= 50 ? Math.floor(parsed.xpToNext) : def.xpToNext,
    equippedWeaponId:
      typeof parsed.equippedWeaponId === 'string' && parsed.equippedWeaponId.length > 0
        ? parsed.equippedWeaponId
        : def.equippedWeaponId,
    equippedOutfitId: parsed.equippedOutfitId || def.equippedOutfitId,
    inventory: Array.isArray(parsed.inventory) ? parsed.inventory : [],
    gold: typeof parsed.gold === 'number' && parsed.gold >= 0 ? Math.floor(parsed.gold) : def.gold,
    essence: typeof parsed.essence === 'number' && parsed.essence >= 0 ? Math.floor(parsed.essence) : def.essence,
    defeatedBossIds: Array.isArray(parsed.defeatedBossIds) ? Array.from(new Set(parsed.defeatedBossIds)) : [],
    completedScenarioIds: Array.isArray(parsed.completedScenarioIds)
      ? Array.from(new Set(parsed.completedScenarioIds))
      : [],
    storyCampaign: {
      currentMissionId:
        parsed.storyCampaign && typeof parsed.storyCampaign.currentMissionId === 'string'
          ? parsed.storyCampaign.currentMissionId
          : 'SM-001',
      completedMissionIds:
        parsed.storyCampaign && Array.isArray(parsed.storyCampaign.completedMissionIds)
          ? Array.from(new Set(parsed.storyCampaign.completedMissionIds))
          : [],
      missionProgress:
        parsed.storyCampaign && parsed.storyCampaign.missionProgress && typeof parsed.storyCampaign.missionProgress === 'object'
          ? parsed.storyCampaign.missionProgress
          : {},
    },
    settings: {
      quality: parsed.settings?.quality || def.settings.quality,
      timeOfDay: parsed.settings?.timeOfDay || def.settings.timeOfDay,
      playerImmortal:
        typeof parsed.settings?.playerImmortal === 'boolean'
          ? parsed.settings.playerImmortal
          : def.settings.playerImmortal,
      autoBattle:
        typeof parsed.settings?.autoBattle === 'boolean'
          ? parsed.settings.autoBattle
          : def.settings.autoBattle,
      audioSettings: parsed.settings?.audioSettings
        ? { ...DEFAULT_AUDIO_SETTINGS, ...parsed.settings.audioSettings }
        : { ...DEFAULT_AUDIO_SETTINGS },
      movementKeybinds: parsed.settings?.movementKeybinds
        ? { ...def.settings.movementKeybinds, ...parsed.settings.movementKeybinds }
        : { ...def.settings.movementKeybinds },
    },
  };
  return {
    ...base,
    checksum: computeSaveChecksum(base),
  };
}

function tryParseChecked(raw: string | null): PlayerRpgSaveState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as PlayerRpgSaveState;
    if (parsed.version === 2) {
      if (verifySaveChecksum(parsed)) {
        return normalizeSaveState(parsed);
      }
      return null;
    }
    // Migrate v1 save cleanly
    return normalizeSaveState(parsed);
  } catch {
    return null;
  }
}

export function loadRpgSaveState(): PlayerRpgSaveState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultSaveState();
    }
    const primary = tryParseChecked(window.localStorage.getItem(SAVE_KEY));
    if (primary) return primary;

    const backup = tryParseChecked(window.localStorage.getItem(SAVE_BACKUP_KEY));
    if (backup) {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(backup));
      return backup;
    }

    const legacy = tryParseChecked(window.localStorage.getItem(LEGACY_SAVE_KEY));
    if (legacy) {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(legacy));
      return legacy;
    }

    return createDefaultSaveState();
  } catch {
    return createDefaultSaveState();
  }
}

let idbQueue: Promise<void> = Promise.resolve();

function writeToIndexedDb(state: PlayerRpgSaveState): Promise<void> {
  if (typeof indexedDB === 'undefined') return Promise.resolve();
  idbQueue = idbQueue
    .then(
      () =>
        new Promise<void>((resolve) => {
          try {
            const req = indexedDB.open(IDB_NAME, 1);
            req.onupgradeneeded = () => {
              const db = req.result;
              if (!db.objectStoreNames.contains(IDB_STORE)) {
                db.createObjectStore(IDB_STORE);
              }
            };
            req.onsuccess = () => {
              try {
                const db = req.result;
                const tx = db.transaction(IDB_STORE, 'readwrite');
                tx.objectStore(IDB_STORE).put(state, IDB_RECORD_KEY);
                tx.oncomplete = () => {
                  db.close();
                  resolve();
                };
                tx.onerror = () => {
                  db.close();
                  resolve();
                };
              } catch {
                resolve();
              }
            };
            req.onerror = () => resolve();
          } catch {
            resolve();
          }
        }),
    )
    .catch(() => {});
  return idbQueue;
}

export function hydrateRpgSaveFromIndexedDb(): Promise<PlayerRpgSaveState | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(IDB_STORE, 'readonly');
          const getReq = tx.objectStore(IDB_STORE).get(IDB_RECORD_KEY);
          getReq.onsuccess = () => {
            const res = getReq.result as PlayerRpgSaveState | undefined;
            db.close();
            if (res && verifySaveChecksum(res)) {
              resolve(normalizeSaveState(res));
            } else {
              resolve(null);
            }
          };
          getReq.onerror = () => {
            db.close();
            resolve(null);
          };
        } catch {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function persistRpgSaveState(state: PlayerRpgSaveState): PlayerRpgSaveState {
  const stamped = normalizeSaveState({ ...state, savedAt: Date.now() });
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const prevRaw = window.localStorage.getItem(SAVE_KEY);
      if (prevRaw && tryParseChecked(prevRaw)) {
        window.localStorage.setItem(SAVE_BACKUP_KEY, prevRaw);
      }
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(stamped));
    }
  } catch {
    // Ignore storage quota errors safely
  }
  void writeToIndexedDb(stamped);
  return stamped;
}
