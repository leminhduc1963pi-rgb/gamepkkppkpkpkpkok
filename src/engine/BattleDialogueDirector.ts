import { AudioDirector } from './AudioDirector';
import { AudioBusName } from './AudioTypes';

export type DialogueLanguage = 'vi' | 'en';
export type DialogueLanguageMode = 'vi' | 'en' | 'both';
export type DialogueGender = 'male' | 'female';
export type DialogueIntensityState =
  | 'NORMAL'
  | 'AGGRESSIVE'
  | 'INTENSE'
  | 'CHAOTIC'
  | 'BOSS_RAGE'
  | 'FINAL_BATTLE'
  | 'VICTORY';

export type DialogueIntensityOverride = 'auto' | 'off' | DialogueIntensityState;

export type DialogueTriggerEvent =
  | 'PLAYER_SEE_ENEMY'
  | 'PLAYER_START_CHASE'
  | 'PLAYER_TARGET_ESCAPES'
  | 'PLAYER_CATCH_TARGET'
  | 'PLAYER_ATTACK_START'
  | 'PLAYER_ATTACK_HIT'
  | 'PLAYER_ATTACK_MISS'
  | 'PLAYER_GET_HIT'
  | 'PLAYER_LOW_HEALTH'
  | 'PLAYER_DODGE'
  | 'PLAYER_JUMP'
  | 'PLAYER_FLY'
  | 'PLAYER_DASH'
  | 'PLAYER_SPIN_ATTACK'
  | 'PLAYER_KILL_ENEMY'
  | 'PLAYER_DEATH'
  | 'PLAYER_REVIVE'
  | 'ALLY_CALL_HELP'
  | 'ALLY_RESCUE'
  | 'ALLY_ABANDONED'
  | 'ALLY_STEAL_KILL'
  | 'ALLY_ARGUMENT'
  | 'BOSS_SPAWN'
  | 'BOSS_ROAR'
  | 'BOSS_ATTACK'
  | 'BOSS_RAGE'
  | 'BOSS_LOW_HEALTH'
  | 'BOSS_DEFEATED'
  | 'ARMY_CHARGE'
  | 'SIEGE_GATE_BREAK'
  | 'MASS_BATTLE_START'
  | 'MASS_BATTLE_CHAOS'
  | 'VICTORY'
  | 'DEFEAT';

export interface VoiceCastProfile {
  voiceId: string;
  gender: DialogueGender;
  name: string;
  personalityGroup: string;
  labelVi: string;
  baseVoiceVi: string;
  baseVoiceEn: string;
  geminiVoice: string;
  pitchShiftCents: number;
  rate: number;
  formantLowDb: number;
  formantPresenceDb: number;
  emotionBias: string;
  profanityAffinity: number;
  signatureSlang: string;
  laughStyle: string;
  screamStyle: string;
  hurtStyle: string;
  victoryStyle: string;
}

export interface DialogueLineItem {
  id: string;
  text: string;
  language: DialogueLanguage;
  voiceId: string;
  gender: DialogueGender;
  personality: string;
  triggerEvent: DialogueTriggerEvent | string;
  category: string;
  emotion: string;
  profanityLevel: number;
  urgency: number;
  priority: number;
  cooldownSec: number;
  subtitle: string;
  audioAsset?: {
    provider?: string;
    voiceVi?: string;
    voiceEn?: string;
    geminiVoice?: string;
    rate?: number;
    pitchShiftCents?: number;
  };
  contextTags?: string[];
  variationGroup?: string;
  isCustom?: boolean;
}

export interface ConversationChain {
  id: string;
  group: string;
  triggerEvent: string;
  minProfanity: number;
  turns: Array<{
    role: 'A' | 'B' | 'C';
    gender: DialogueGender;
    personality: string;
    text: string;
  }>;
}

export interface DialogueSubtitleItem {
  id: string;
  speaker: string;
  role: 'player' | 'ally' | 'enemy' | 'boss';
  gender: DialogueGender;
  personalityLabel: string;
  text: string;
  language: DialogueLanguage;
  emotion: string;
  profanityLevel: number;
  intensity: DialogueIntensityState;
  expiresAt: number;
}

export interface DialogueContextSnapshot {
  nearbyEnemies: number;
  nearbyAllies: number;
  totalCombatants: number;
  playerHpRatio: number;
  bossActive: boolean;
  bossDistance: number;
  bossRaging: boolean;
  bossCount: number;
  playerChasing: boolean;
  playerLowHp: boolean;
  victory: boolean;
  defeat: boolean;
}

export interface DialogueAnalytics {
  totalLinesLoaded: number;
  categoriesLoaded: number;
  voiceProfilesLoaded: number;
  conversationChainsLoaded: number;
  languageMode: DialogueLanguageMode;
  intensityState: DialogueIntensityState;
  intensityOverride: DialogueIntensityOverride;
  linesTriggered: number;
  linesPlayedAudio: number;
  linesBlockedCooldown: number;
  linesBlockedDedup: number;
  linesBlockedPriority: number;
  cacheHits: number;
  cacheMisses: number;
  activeVoices: number;
  crowdLayerLevel: number;
  avgLatencyMs: number;
  subtitlesEnabled: boolean;
  profanityCountByLevel: Record<number, number>;
}

export interface DialogueScenarioTestResult {
  id: string;
  name: string;
  units: number;
  linesTriggered: number;
  uniqueLines: number;
  duplicates: number;
  maleCount: number;
  femaleCount: number;
  profanityPct: number;
  latencyMs: number;
  crowdLevel: number;
  pass: boolean;
}

const SETTINGS_KEY = 'omega_battle_dialogue_settings_v1';
const SEEN_IDS_KEY = 'omega_battle_dialogue_seen_ids_v2';
const SEEN_NORMS_KEY = 'omega_battle_dialogue_seen_norms_v2';
const SEEN_CHAINS_KEY = 'omega_battle_dialogue_seen_chains_v2';
const MAX_PERSISTED_SEEN_IDS = 2500;
const MAX_PERSISTED_SEEN_NORMS = 600;
const MAX_PERSISTED_SEEN_CHAINS = 120;

export const ALL_DIALOGUE_CATEGORIES = [
  'taunt_insult',
  'boss_fight',
  'chase_flee',
  'mass_brawl',
  'ally_call',
  'hurt_pain',
  'kill_steal',
  'fly_jump_dash',
  'revenge_provoke',
  'skills_ultimate',
  'comedy_roast',
  'death_revive',
  'free_banter',
  'siege_war',
  'special_situation',
  'victory_celebrate',
] as const;

function cryptoRandom(): number {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return buf[0] / 0x100000000;
    }
  } catch {
    // Fall through to Math.random
  }
  return Math.random();
}

function shuffleArray<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(cryptoRandom() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

const EVENT_TO_CATEGORY: Record<DialogueTriggerEvent, string[]> = {
  PLAYER_SEE_ENEMY: ['taunt_insult', 'revenge_provoke', 'free_banter'],
  PLAYER_START_CHASE: ['chase_flee', 'taunt_insult'],
  PLAYER_TARGET_ESCAPES: ['chase_flee', 'comedy_roast'],
  PLAYER_CATCH_TARGET: ['chase_flee', 'fly_jump_dash'],
  PLAYER_ATTACK_START: ['taunt_insult', 'skills_ultimate', 'revenge_provoke'],
  PLAYER_ATTACK_HIT: ['skills_ultimate', 'mass_brawl'],
  PLAYER_ATTACK_MISS: ['comedy_roast'],
  PLAYER_GET_HIT: ['hurt_pain', 'revenge_provoke'],
  PLAYER_LOW_HEALTH: ['chase_flee', 'hurt_pain', 'ally_call'],
  PLAYER_DODGE: ['fly_jump_dash', 'comedy_roast'],
  PLAYER_JUMP: ['fly_jump_dash'],
  PLAYER_FLY: ['fly_jump_dash'],
  PLAYER_DASH: ['fly_jump_dash'],
  PLAYER_SPIN_ATTACK: ['skills_ultimate'],
  PLAYER_KILL_ENEMY: ['kill_steal', 'revenge_provoke', 'taunt_insult'],
  PLAYER_DEATH: ['death_revive'],
  PLAYER_REVIVE: ['death_revive'],
  ALLY_CALL_HELP: ['ally_call', 'free_banter'],
  ALLY_RESCUE: ['ally_call'],
  ALLY_ABANDONED: ['ally_call'],
  ALLY_STEAL_KILL: ['kill_steal'],
  ALLY_ARGUMENT: ['taunt_insult', 'revenge_provoke', 'comedy_roast', 'free_banter'],
  BOSS_SPAWN: ['boss_fight', 'special_situation'],
  BOSS_ROAR: ['boss_fight'],
  BOSS_ATTACK: ['boss_fight'],
  BOSS_RAGE: ['boss_fight', 'special_situation'],
  BOSS_LOW_HEALTH: ['boss_fight', 'comedy_roast'],
  BOSS_DEFEATED: ['boss_fight', 'victory_celebrate'],
  ARMY_CHARGE: ['mass_brawl', 'siege_war'],
  SIEGE_GATE_BREAK: ['siege_war', 'special_situation'],
  MASS_BATTLE_START: ['mass_brawl', 'siege_war', 'free_banter'],
  MASS_BATTLE_CHAOS: ['mass_brawl', 'special_situation'],
  VICTORY: ['victory_celebrate', 'special_situation'],
  DEFEAT: ['death_revive'],
};

const EVENT_PRIORITY: Record<DialogueTriggerEvent, number> = {
  ALLY_CALL_HELP: 1,
  BOSS_ATTACK: 1,
  BOSS_RAGE: 1,
  BOSS_SPAWN: 2,
  BOSS_ROAR: 2,
  BOSS_LOW_HEALTH: 2,
  BOSS_DEFEATED: 2,
  SIEGE_GATE_BREAK: 2,
  VICTORY: 2,
  DEFEAT: 2,
  ALLY_RESCUE: 3,
  ALLY_ABANDONED: 3,
  PLAYER_LOW_HEALTH: 3,
  PLAYER_START_CHASE: 3,
  PLAYER_TARGET_ESCAPES: 3,
  PLAYER_DEATH: 3,
  PLAYER_REVIVE: 3,
  PLAYER_SEE_ENEMY: 4,
  PLAYER_ATTACK_START: 4,
  PLAYER_ATTACK_HIT: 4,
  PLAYER_GET_HIT: 4,
  PLAYER_KILL_ENEMY: 4,
  ALLY_STEAL_KILL: 4,
  ALLY_ARGUMENT: 4,
  PLAYER_SPIN_ATTACK: 4,
  MASS_BATTLE_START: 4,
  MASS_BATTLE_CHAOS: 4,
  ARMY_CHARGE: 4,
  PLAYER_CATCH_TARGET: 4,
  PLAYER_ATTACK_MISS: 5,
  PLAYER_DODGE: 5,
  PLAYER_JUMP: 5,
  PLAYER_FLY: 5,
  PLAYER_DASH: 5,
};

function normalizeForDedup(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}\s]+/gu, '').replace(/\s+/g, ' ').trim();
}

function bigramSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  if (a.length < 4 || b.length < 4) return 0;
  const setA = new Set<string>();
  for (let i = 0; i < a.length - 2; i++) setA.add(a.slice(i, i + 3));
  let overlap = 0;
  let totalB = 0;
  for (let i = 0; i < b.length - 2; i++) {
    totalB++;
    if (setA.has(b.slice(i, i + 3))) overlap++;
  }
  return overlap / Math.max(1, Math.min(setA.size, totalB));
}

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export class BattleDialogueDirector {
  private director: AudioDirector | null = null;
  private onSubtitle?: (item: DialogueSubtitleItem | null) => void;
  private isCommentatorSpeaking?: () => boolean;

  private intensityOverride: DialogueIntensityOverride = 'auto';
  private intensityState: DialogueIntensityState = 'NORMAL';
  private languageMode: DialogueLanguageMode = 'vi';
  private subtitlesEnabled = true;
  private voiceAudioEnabled = true;

  // Lazy-loaded data pools
  private voiceProfiles: VoiceCastProfile[] = [];
  private voiceById = new Map<string, VoiceCastProfile>();
  private conversations: ConversationChain[] = [];
  private conversationsEn: ConversationChain[] = [];
  private categoryCache = new Map<string, DialogueLineItem[]>();
  private categoryLoading = new Set<string>();
  private eventIndex = new Map<string, DialogueLineItem[]>();
  private eventIndexEn = new Map<string, DialogueLineItem[]>();
  private initialized = false;

  // TTS playback & budget management
  private readonly ttsBufferCache = new Map<string, AudioBuffer>();
  private readonly maxTtsCache = 64;
  private inFlightTts = false;
  private activeVoiceNodes: Array<{ src: AudioBufferSourceNode; role: string; priority: number }> = [];
  private activePriority = 99;
  private playbackToken = 0;
  private subtitleTimer: number | null = null;
  private conversationTimers: number[] = [];
  private geminiLiteReady: boolean | null = null;
  private geminiFlashReady: boolean | null = null;

  // Cooldown & cross-session repetition control
  private readonly charCooldowns = new Map<string, number>();
  private readonly eventCooldowns = new Map<string, number>();
  private readonly recentHistory: Array<{ id: string; norm: string }> = [];
  private seenIdsRing: string[] = [];
  private seenIdSet = new Set<string>();
  private seenNormsRing: string[] = [];
  private seenNormSet = new Set<string>();
  private seenChainsRing: string[] = [];
  private seenChainSet = new Set<string>();
  private lastPersistMs = 0;
  private lastGlobalTriggerMs = 0;
  private lastConversationMs = 0;

  // Crowd layer state
  private lastCrowdPulseMs = 0;
  private crowdLayerLevel = 0;
  private crowdCombatants = 0;

  // Live analytics
  private linesTriggered = 0;
  private linesPlayedAudio = 0;
  private linesBlockedCooldown = 0;
  private linesBlockedDedup = 0;
  private linesBlockedPriority = 0;
  private cacheHits = 0;
  private cacheMisses = 0;
  private latencySamples: number[] = [];
  private profanityCountByLevel: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };

  private lastContext: DialogueContextSnapshot = {
    nearbyEnemies: 0,
    nearbyAllies: 0,
    totalCombatants: 0,
    playerHpRatio: 1,
    bossActive: false,
    bossDistance: 999,
    bossRaging: false,
    bossCount: 0,
    playerChasing: false,
    playerLowHp: false,
    victory: false,
    defeat: false,
  };

  constructor() {
    this.loadSettings();
    this.loadSeenHistory();
  }

  private loadSeenHistory() {
    try {
      const idsRaw = localStorage.getItem(SEEN_IDS_KEY);
      if (idsRaw) {
        const parsed = JSON.parse(idsRaw);
        if (Array.isArray(parsed)) {
          this.seenIdsRing = parsed.slice(-MAX_PERSISTED_SEEN_IDS).map(String);
          this.seenIdSet = new Set(this.seenIdsRing);
        }
      }
      const normsRaw = localStorage.getItem(SEEN_NORMS_KEY);
      if (normsRaw) {
        const parsed = JSON.parse(normsRaw);
        if (Array.isArray(parsed)) {
          this.seenNormsRing = parsed.slice(-MAX_PERSISTED_SEEN_NORMS).map(String);
          this.seenNormSet = new Set(this.seenNormsRing);
        }
      }
      const chainsRaw = localStorage.getItem(SEEN_CHAINS_KEY);
      if (chainsRaw) {
        const parsed = JSON.parse(chainsRaw);
        if (Array.isArray(parsed)) {
          this.seenChainsRing = parsed.slice(-MAX_PERSISTED_SEEN_CHAINS).map(String);
          this.seenChainSet = new Set(this.seenChainsRing);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  private persistSeenHistory(force = false) {
    const now = Date.now();
    if (!force && now - this.lastPersistMs < 400) return;
    this.lastPersistMs = now;
    try {
      localStorage.setItem(SEEN_IDS_KEY, JSON.stringify(this.seenIdsRing.slice(-MAX_PERSISTED_SEEN_IDS)));
      localStorage.setItem(SEEN_NORMS_KEY, JSON.stringify(this.seenNormsRing.slice(-MAX_PERSISTED_SEEN_NORMS)));
      localStorage.setItem(SEEN_CHAINS_KEY, JSON.stringify(this.seenChainsRing.slice(-MAX_PERSISTED_SEEN_CHAINS)));
    } catch {
      // Ignore storage quota errors
    }
  }

  private recordSeenId(id: string, norm: string) {
    if (id && !this.seenIdSet.has(id)) {
      this.seenIdSet.add(id);
      this.seenIdsRing.push(id);
      if (this.seenIdsRing.length > MAX_PERSISTED_SEEN_IDS) {
        const dropped = this.seenIdsRing.shift();
        if (dropped) this.seenIdSet.delete(dropped);
      }
    }
    if (norm && !this.seenNormSet.has(norm)) {
      this.seenNormSet.add(norm);
      this.seenNormsRing.push(norm);
      if (this.seenNormsRing.length > MAX_PERSISTED_SEEN_NORMS) {
        const dropped = this.seenNormsRing.shift();
        if (dropped) this.seenNormSet.delete(dropped);
      }
    }
    this.persistSeenHistory(false);
  }

  private recordSeenChain(chainId: string) {
    if (!chainId || this.seenChainSet.has(chainId)) return;
    this.seenChainSet.add(chainId);
    this.seenChainsRing.push(chainId);
    if (this.seenChainsRing.length > MAX_PERSISTED_SEEN_CHAINS) {
      const dropped = this.seenChainsRing.shift();
      if (dropped) this.seenChainSet.delete(dropped);
    }
    this.persistSeenHistory(false);
  }

  public getSeenHistoryCount(): number {
    return this.seenIdSet.size;
  }

  public getDeckStats(): {
    loadedLines: number;
    totalLibraryLines: number;
    seenCount: number;
    categoriesLoaded: number;
    totalCategories: number;
    languageMode: DialogueLanguageMode;
  } {
    let loadedLines = 0;
    const targetPrefix = this.languageMode === 'en' ? 'en:' : this.languageMode === 'vi' ? 'vi:' : '';
    let categoriesLoaded = 0;
    for (const [k, rows] of this.categoryCache.entries()) {
      if (!targetPrefix || k.startsWith(targetPrefix)) {
        loadedLines += rows.length;
        categoriesLoaded++;
      }
    }
    const totalLibraryLines = this.languageMode === 'both' ? 43000 : 21500;
    const totalCategories = this.languageMode === 'both' ? ALL_DIALOGUE_CATEGORIES.length * 2 : ALL_DIALOGUE_CATEGORIES.length;
    return {
      loadedLines,
      totalLibraryLines,
      seenCount: this.seenIdSet.size,
      categoriesLoaded,
      totalCategories,
      languageMode: this.languageMode,
    };
  }

  public reshuffleSessionPool(clearPersistedHistory = false) {
    this.charCooldowns.clear();
    this.eventCooldowns.clear();
    this.recentHistory.length = 0;
    if (clearPersistedHistory) {
      this.seenIdsRing = [];
      this.seenIdSet.clear();
      this.seenNormsRing = [];
      this.seenNormSet.clear();
      this.seenChainsRing = [];
      this.seenChainSet.clear();
      this.persistSeenHistory(true);
    }
    shuffleArray(this.conversations);
    shuffleArray(this.conversationsEn);
    for (const arr of this.eventIndex.values()) shuffleArray(arr);
    for (const arr of this.eventIndexEn.values()) shuffleArray(arr);
    for (const rows of this.categoryCache.values()) shuffleArray(rows);
    if (this.languageMode === 'vi' || this.languageMode === 'both') this.prewarmEdition('vi');
    if (this.languageMode === 'en' || this.languageMode === 'both') this.prewarmEdition('en');
  }

  public pickRandomExportLines(
    mode: DialogueLanguageMode = this.languageMode,
    count = 6,
    eventHint?: DialogueTriggerEvent,
  ): DialogueLineItem[] {
    const out: DialogueLineItem[] = [];
    const localIds = new Set<string>();
    const editions: Array<'vi' | 'en'> =
      mode === 'en' ? ['en'] : mode === 'vi' ? ['vi'] : ['vi', 'en'];

    const gatherPool = (ed: 'vi' | 'en'): DialogueLineItem[] => {
      const idx = ed === 'en' ? this.eventIndexEn : this.eventIndex;
      if (eventHint) {
        const hinted = idx.get(eventHint);
        if (hinted && hinted.length >= count) return hinted;
      }
      const all: DialogueLineItem[] = [];
      for (const [k, rows] of this.categoryCache.entries()) {
        if (k.startsWith(`${ed}:`)) {
          for (let i = 0; i < rows.length; i++) all.push(rows[i]);
        }
      }
      return all;
    };

    const viPool = editions.includes('vi') ? gatherPool('vi') : [];
    const enPool = editions.includes('en') ? gatherPool('en') : [];

    for (let slot = 0; slot < count; slot++) {
      const wantEn =
        mode === 'en' ? true : mode === 'vi' ? false : slot % 2 === 1 && enPool.length > 0;
      const pool = wantEn ? (enPool.length > 0 ? enPool : viPool) : viPool.length > 0 ? viPool : enPool;
      if (pool.length === 0) break;

      let picked: DialogueLineItem | null = null;
      const start = Math.floor(cryptoRandom() * pool.length);
      const stride = 17 + Math.floor(cryptoRandom() * 31);
      const attempts = Math.min(80, pool.length);
      for (let a = 0; a < attempts; a++) {
        const cand = pool[(start + a * stride) % pool.length];
        if (!cand || localIds.has(cand.id)) continue;
        const norm = normalizeForDedup(cand.text);
        if ((this.seenIdSet.has(cand.id) || this.seenNormSet.has(norm)) && a < attempts - 8) continue;
        picked = cand;
        break;
      }
      if (!picked) {
        picked = pool[Math.floor(cryptoRandom() * pool.length)];
      }
      if (picked && !localIds.has(picked.id)) {
        localIds.add(picked.id);
        this.recordSeenId(picked.id, normalizeForDedup(picked.text));
        out.push(picked);
      }
    }

    if (out.length > 0) this.persistSeenHistory(true);
    return out;
  }

  private loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return;
      const p = JSON.parse(raw) as Partial<{
        intensityOverride: DialogueIntensityOverride;
        languageMode: DialogueLanguageMode;
        subtitlesEnabled: boolean;
        voiceAudioEnabled: boolean;
      }>;
      if (p.intensityOverride) this.intensityOverride = p.intensityOverride;
      if (p.languageMode === 'vi' || p.languageMode === 'en' || p.languageMode === 'both') {
        this.languageMode = p.languageMode;
      }
      if (typeof p.subtitlesEnabled === 'boolean') this.subtitlesEnabled = p.subtitlesEnabled;
      if (typeof p.voiceAudioEnabled === 'boolean') this.voiceAudioEnabled = p.voiceAudioEnabled;
    } catch {
      // Ignore storage errors
    }
  }

  private saveSettings() {
    try {
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({
          intensityOverride: this.intensityOverride,
          languageMode: this.languageMode,
          subtitlesEnabled: this.subtitlesEnabled,
          voiceAudioEnabled: this.voiceAudioEnabled,
        }),
      );
    } catch {
      // Ignore storage errors
    }
  }

  public attach(
    director: AudioDirector,
    onSubtitle: (item: DialogueSubtitleItem | null) => void,
    isCommentatorSpeaking?: () => boolean,
  ) {
    this.director = director;
    this.onSubtitle = onSubtitle;
    this.isCommentatorSpeaking = isCommentatorSpeaking;
    if (!this.initialized) {
      this.initialized = true;
      void this.bootstrapData();
    }
  }

  public isSpeaking(): boolean {
    return this.activeVoiceNodes.length > 0 || this.inFlightTts;
  }

  private prewarmEdition(edition: 'vi' | 'en') {
    const order = shuffleArray([...ALL_DIALOGUE_CATEGORIES]);
    const wave1 = order.slice(0, 8);
    const wave2 = order.slice(8);
    void Promise.all(wave1.map((cat) => this.ensureCategoryLoaded(cat, edition))).then(() => {
      if (wave2.length > 0) {
        setTimeout(() => {
          void Promise.all(wave2.map((cat) => this.ensureCategoryLoaded(cat, edition)));
        }, 1200);
      }
    });
  }

  private async bootstrapData() {
    try {
      const [vRes, cRes, cEnRes] = await Promise.all([
        fetch('/DIALOGUE/voice_profiles.json'),
        fetch('/DIALOGUE/conversations.json'),
        fetch('/DIALOGUE/conversations_en.json'),
      ]);
      if (vRes.ok) {
        const list = (await vRes.json()) as VoiceCastProfile[];
        if (Array.isArray(list)) {
          this.voiceProfiles = list;
          this.voiceById.clear();
          for (const v of list) this.voiceById.set(v.voiceId, v);
        }
      }
      if (cRes.ok) {
        const chains = (await cRes.json()) as ConversationChain[];
        if (Array.isArray(chains)) this.conversations = shuffleArray(chains);
      }
      if (cEnRes.ok) {
        const chainsEn = (await cEnRes.json()) as ConversationChain[];
        if (Array.isArray(chainsEn)) this.conversationsEn = shuffleArray(chainsEn);
      }
      // Pre-warm the active language edition(s) without blocking startup
      if (this.languageMode === 'vi' || this.languageMode === 'both') {
        this.prewarmEdition('vi');
      }
      if (this.languageMode === 'en' || this.languageMode === 'both') {
        this.prewarmEdition('en');
      }
    } catch {
      // Gracefully operate offline if JSON fetch fails temporarily
    }
  }

  public async ensureCategoryLoaded(
    categoryId: string,
    edition: 'vi' | 'en' = this.languageMode === 'en' ? 'en' : 'vi',
  ): Promise<DialogueLineItem[]> {
    const cacheKey = `${edition}:${categoryId}`;
    const cached = this.categoryCache.get(cacheKey);
    if (cached) return cached;
    if (this.categoryLoading.has(cacheKey)) return [];
    this.categoryLoading.add(cacheKey);
    const url =
      edition === 'en'
        ? `/DIALOGUE/categories_en/${categoryId}.json`
        : `/DIALOGUE/categories/${categoryId}.json`;
    const targetIndex = edition === 'en' ? this.eventIndexEn : this.eventIndex;
    try {
      const res = await fetch(url);
      if (!res.ok) return [];
      const rows = (await res.json()) as DialogueLineItem[];
      if (Array.isArray(rows)) {
        const shuffled = shuffleArray([...rows]);
        this.categoryCache.set(cacheKey, shuffled);
        const touchedEvents = new Set<string>();
        for (const r of shuffled) {
          let arr = targetIndex.get(r.triggerEvent);
          if (!arr) {
            arr = [];
            targetIndex.set(r.triggerEvent, arr);
          }
          arr.push(r);
          touchedEvents.add(r.triggerEvent);
        }
        for (const ev of touchedEvents) {
          const arr = targetIndex.get(ev);
          if (arr) shuffleArray(arr);
        }
        return shuffled;
      }
    } catch {
      // Ignore network hiccup
    } finally {
      this.categoryLoading.delete(cacheKey);
    }
    return [];
  }

  public setLanguageMode(mode: DialogueLanguageMode) {
    this.languageMode = mode;
    this.saveSettings();
    if (mode === 'vi' || mode === 'both') this.prewarmEdition('vi');
    if (mode === 'en' || mode === 'both') this.prewarmEdition('en');
  }

  public getLanguageMode(): DialogueLanguageMode {
    return this.languageMode;
  }

  public getVoiceProfiles(): VoiceCastProfile[] {
    return this.voiceProfiles;
  }

  public setIntensityOverride(mode: DialogueIntensityOverride) {
    this.intensityOverride = mode;
    if (mode === 'off') {
      this.stopImmediately();
    } else if (mode !== 'auto') {
      this.intensityState = mode;
    }
    this.saveSettings();
  }

  public getIntensityOverride(): DialogueIntensityOverride {
    return this.intensityOverride;
  }

  public setSubtitlesEnabled(enabled: boolean) {
    this.subtitlesEnabled = enabled;
    if (!enabled) this.onSubtitle?.(null);
    this.saveSettings();
  }

  public isSubtitlesEnabled(): boolean {
    return this.subtitlesEnabled;
  }

  public setVoiceAudioEnabled(enabled: boolean) {
    this.voiceAudioEnabled = enabled;
    if (!enabled) this.stopImmediately();
    this.saveSettings();
  }

  public isVoiceAudioEnabled(): boolean {
    return this.voiceAudioEnabled;
  }

  public stopImmediately() {
    this.playbackToken++;
    for (const tid of this.conversationTimers) window.clearTimeout(tid);
    this.conversationTimers.length = 0;
    if (this.subtitleTimer !== null) {
      window.clearTimeout(this.subtitleTimer);
      this.subtitleTimer = null;
    }
    for (const entry of this.activeVoiceNodes) {
      try {
        entry.src.stop();
        entry.src.disconnect();
      } catch {
        // Already stopped
      }
    }
    this.activeVoiceNodes = [];
    this.activePriority = 99;
    this.onSubtitle?.(null);
  }

  /** Context Analyzer + Dynamic Profanity Intensity Controller */
  public updateContext(ctx: DialogueContextSnapshot, nowMs = performance.now()) {
    this.lastContext = ctx;
    this.crowdCombatants = ctx.totalCombatants;

    if (this.intensityOverride === 'auto') {
      if (ctx.victory) {
        this.intensityState = 'VICTORY';
      } else if (ctx.bossRaging) {
        this.intensityState = 'BOSS_RAGE';
      } else if (ctx.bossCount >= 2 || (ctx.bossActive && ctx.playerHpRatio < 0.35)) {
        this.intensityState = 'FINAL_BATTLE';
      } else if (ctx.totalCombatants >= 120 || ctx.nearbyEnemies >= 10) {
        this.intensityState = 'CHAOTIC';
      } else if (ctx.nearbyEnemies >= 5 || ctx.bossActive || ctx.playerLowHp) {
        this.intensityState = 'INTENSE';
      } else if (ctx.nearbyEnemies >= 2 || ctx.playerChasing) {
        this.intensityState = 'AGGRESSIVE';
      } else {
        this.intensityState = 'NORMAL';
      }
    } else if (this.intensityOverride !== 'off') {
      this.intensityState = this.intensityOverride;
    }

    // Scale crowd battle voice layer dynamically for 100 / 300 / 500 / 1,000 combatants
    const targetCrowd =
      this.intensityOverride === 'off'
        ? 0
        : Math.min(1, Math.max(0, (ctx.totalCombatants - 18) / 280 + (ctx.bossRaging ? 0.25 : 0)));
    this.crowdLayerLevel += (targetCrowd - this.crowdLayerLevel) * 0.08;

    if (this.voiceAudioEnabled && this.crowdLayerLevel > 0.14 && nowMs - this.lastCrowdPulseMs > (ctx.totalCombatants >= 300 ? 1900 : 3200)) {
      this.lastCrowdPulseMs = nowMs;
      this.emitCrowdBattleLayer(ctx);
    }
  }

  private emitCrowdBattleLayer(ctx: DialogueContextSnapshot) {
    if (!this.director) return;
    const mixer = this.director.mixer;
    const audioCtx = mixer.ctx;
    const crowdBus = mixer.getBusNode('crowd_voice');
    if (!audioCtx || !crowdBus || audioCtx.state !== 'running') return;

    // Duck crowd under live commentator or urgent Boss roars
    const commentDuck = this.isCommentatorSpeaking?.() ? 0.35 : 1.0;
    const vol = Math.min(0.45, this.crowdLayerLevel * 0.28 * commentDuck);
    if (vol < 0.025) return;

    // Layer 1: Wide stereo war-roar / crowd surge bed (synthesized formant chorus so 1,000 units sound massive, never repetitive)
    const now = audioCtx.currentTime;
    const dur = ctx.bossRaging ? 1.8 : 1.35;
    const voicesCount = ctx.totalCombatants >= 500 ? 5 : ctx.totalCombatants >= 150 ? 4 : 3;

    for (let i = 0; i < voicesCount; i++) {
      const noiseBuf = mixer.noisePink;
      if (!noiseBuf) break;
      const src = audioCtx.createBufferSource();
      src.buffer = noiseBuf;
      src.playbackRate.value = 0.72 + Math.random() * 0.56;

      const bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      const baseFormant = ctx.victory ? 760 : ctx.bossRaging ? 440 : 540;
      bp.frequency.setValueAtTime(baseFormant + (Math.random() - 0.5) * 320, now);
      bp.Q.setValueAtTime(2.8 + Math.random() * 2.2, now);

      const g = audioCtx.createGain();
      const offset = Math.random() * 0.22;
      g.gain.setValueAtTime(0.0001, now + offset);
      g.gain.linearRampToValueAtTime(vol / voicesCount, now + offset + 0.16);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur);

      if (typeof audioCtx.createStereoPanner === 'function') {
        const pan = audioCtx.createStereoPanner();
        pan.pan.value = (i / Math.max(1, voicesCount - 1)) * 1.6 - 0.8;
        src.connect(bp).connect(g).connect(pan).connect(crowdBus);
      } else {
        src.connect(bp).connect(g).connect(crowdBus);
      }
      src.start(now + offset, Math.random() * 0.35, dur);
    }

    // Layer 2: Occasional real CC0 war shout asset burst at intense crowd density
    if (ctx.totalCombatants >= 100 && Math.random() < 0.36) {
      const bank = mixer.assetBank;
      const pool = bank.getByCategory('VOICE');
      if (pool.length > 0) {
        const pickAsset = pool[Math.floor(Math.random() * pool.length)];
        const buf = bank.getCachedBuffer(pickAsset.id);
        if (buf) {
          const s = audioCtx.createBufferSource();
          s.buffer = buf;
          s.playbackRate.value = 0.88 + Math.random() * 0.22;
          const sg = audioCtx.createGain();
          sg.gain.value = vol * 0.42;
          s.connect(sg).connect(crowdBus);
          s.start(now);
        }
      }
    }
  }

  /** Deterministic Voice Casting Manager across 50 Male/Female Profiles */
  public resolveVoiceForSpeaker(speakerId: string, preferredGender?: DialogueGender): VoiceCastProfile | null {
    if (this.voiceProfiles.length === 0) return null;
    const pool = preferredGender
      ? this.voiceProfiles.filter((v) => v.gender === preferredGender)
      : this.voiceProfiles;
    const usePool = pool.length > 0 ? pool : this.voiceProfiles;
    return usePool[hashStr(speakerId) % usePool.length];
  }

  private getAllowedProfanityRange(): [number, number] {
    switch (this.intensityState) {
      case 'NORMAL':
        return [1, 3];
      case 'AGGRESSIVE':
        return [1, 3];
      case 'INTENSE':
        return [2, 3];
      case 'CHAOTIC':
      case 'BOSS_RAGE':
      case 'FINAL_BATTLE':
        return [2, 3];
      case 'VICTORY':
        return [1, 3];
      default:
        return [1, 3];
    }
  }

  /** Core Dialogue Event Listener & Selector */
  public triggerEvent(params: {
    event: DialogueTriggerEvent;
    speakerId: string;
    speakerName: string;
    role: 'player' | 'ally' | 'enemy' | 'boss';
    gender?: DialogueGender;
    distanceToCam?: number;
    worldPos?: { x: number; y: number; z: number };
    force?: boolean;
    speakAudio?: boolean;
  }): DialogueLineItem | null {
    if (this.intensityOverride === 'off') return null;

    const nowMs = performance.now();
    const prio = EVENT_PRIORITY[params.event] ?? 4;
    const dist = params.distanceToCam ?? 0;

    // Never let far-away non-boss units spam voice lines
    if (params.role !== 'boss' && params.role !== 'player' && dist > 115 && !params.force) {
      return null;
    }

    // Cooldown Manager tuned for lively multi-character turn-taking
    const charKey = params.speakerId;
    const lastChar = this.charCooldowns.get(charKey) ?? -99999;
    if (!params.force && nowMs - lastChar < (params.role === 'player' ? 2400 : 3200)) {
      this.linesBlockedCooldown++;
      return null;
    }

    const lastEv = this.eventCooldowns.get(params.event) ?? -99999;
    const evGap = params.event.startsWith('BOSS_') ? 1800 : 1200;
    if (!params.force && nowMs - lastEv < evGap) {
      this.linesBlockedCooldown++;
      return null;
    }

    // Strict turn-taking: wait cleanly if commentator or another fighter is speaking
    if (this.isCommentatorSpeaking?.() || this.isSpeaking()) {
      this.linesBlockedPriority++;
      return null;
    }

    const minGlobalGap = prio <= 2 ? 1600 : 2600;
    if (!params.force && nowMs - this.lastGlobalTriggerMs < minGlobalGap) {
      this.linesBlockedPriority++;
      return null;
    }

    // Choose target edition based on languageMode ('vi', 'en', or 50/50 'both')
    const wantEn =
      this.languageMode === 'en'
        ? true
        : this.languageMode === 'vi'
          ? false
          : Math.random() < 0.5;
    const edition: 'vi' | 'en' = wantEn ? 'en' : 'vi';
    const targetIndex = wantEn ? this.eventIndexEn : this.eventIndex;

    // Ensure matching category JSON is loaded asynchronously
    const cats = EVENT_TO_CATEGORY[params.event] || ['taunt_insult'];
    let pool: DialogueLineItem[] = targetIndex.get(params.event) || [];
    if (pool.length === 0) {
      for (const c of cats) void this.ensureCategoryLoaded(c, edition);
      // Merge any already cached category fallback for the active edition
      for (const c of cats) {
        const chunk = this.categoryCache.get(`${edition}:${c}`);
        if (chunk && chunk.length > 0) {
          pool = chunk;
          break;
        }
      }
      // If bilingual mode and chosen edition is still loading, fall back to the other loaded edition
      if (pool.length === 0 && this.languageMode === 'both') {
        const altIndex = wantEn ? this.eventIndex : this.eventIndexEn;
        pool = altIndex.get(params.event) || [];
      }
    }
    if (pool.length === 0) return null;

    // Lazy-warm next category for variety
    if (cats.length > 1 && Math.random() < 0.25) {
      void this.ensureCategoryLoaded(cats[Math.floor(Math.random() * cats.length)], edition);
    }

    const voice = this.resolveVoiceForSpeaker(params.speakerId, params.gender);
    const [minProf, maxProf] = this.getAllowedProfanityRange();

    let finalPool: DialogueLineItem[];
    if (wantEn) {
      const enHighPool = pool.filter(
        (c) => c.language === 'en' && c.profanityLevel >= minProf && c.profanityLevel <= maxProf,
      );
      const enAnyPool = pool.filter((c) => c.language === 'en');
      finalPool = enHighPool.length >= 6 ? enHighPool : enAnyPool.length > 0 ? enAnyPool : pool;
    } else {
      // Strongly prefer Vietnamese high-intensity battle lines from /DIALOGUE/ so fighters never silently drop to polite/English lines
      const viHighPool = pool.filter(
        (c) => c.language === 'vi' && c.profanityLevel >= minProf && c.profanityLevel <= maxProf,
      );
      const activePool = viHighPool.length > 0 ? viHighPool : pool.filter((c) => c.language === 'vi');
      finalPool = activePool.length > 0 ? activePool : pool;
    }

    // Smart selection + cross-session fuzzy repetition prevention across up to 72 attempts
    const startIdx = Math.floor(cryptoRandom() * finalPool.length);
    const stride = 17 + Math.floor(cryptoRandom() * 29);
    let chosen: DialogueLineItem | null = null;
    const maxAttempts = Math.min(72, finalPool.length * 2);
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const cand = finalPool[(startIdx + attempt * stride) % finalPool.length];
      if (params.gender && cand.gender !== params.gender && attempt < 24) continue;

      const norm = normalizeForDedup(cand.text);
      const seenBefore = this.seenIdSet.has(cand.id) || this.seenNormSet.has(norm);
      const repeated =
        seenBefore ||
        this.recentHistory.some(
          (h) => h.id === cand.id || h.norm === norm || bigramSimilarity(h.norm, norm) > 0.72,
        );
      if (repeated && attempt < maxAttempts - 6) {
        this.linesBlockedDedup++;
        continue;
      }
      chosen = cand;
      break;
    }
    if (!chosen) return null;

    this.charCooldowns.set(charKey, nowMs);
    this.eventCooldowns.set(params.event, nowMs);
    this.lastGlobalTriggerMs = nowMs;
    this.linesTriggered++;
    this.profanityCountByLevel[chosen.profanityLevel] = (this.profanityCountByLevel[chosen.profanityLevel] || 0) + 1;

    const chosenNorm = normalizeForDedup(chosen.text);
    this.recentHistory.push({ id: chosen.id, norm: chosenNorm });
    if (this.recentHistory.length > 140) this.recentHistory.shift();
    this.recordSeenId(chosen.id, chosenNorm);

    // Display compact subtitle clearly distinct from commentator
    const personalityLabel = voice?.labelVi || chosen.personality;
    this.showSubtitle({
      id: chosen.id,
      speaker: params.speakerName,
      role: params.role,
      gender: chosen.gender,
      personalityLabel,
      text: chosen.subtitle,
      language: chosen.language,
      emotion: chosen.emotion,
      profanityLevel: chosen.profanityLevel,
      intensity: this.intensityState,
      expiresAt: Date.now() + 3400,
    });

    // Audio playback through dedicated bus with 3D spatial HRTF routing
    if (this.voiceAudioEnabled && params.speakAudio !== false) {
      void this.playLineWithTts(chosen, voice, params.role, prio, dist, false, params.worldPos);
    }

    // Frequent natural multi-character A -> B -> C conversation chains in intense battles
    const activeChainsCount =
      this.languageMode === 'en'
        ? this.conversationsEn.length
        : this.languageMode === 'vi'
          ? this.conversations.length
          : this.conversations.length + this.conversationsEn.length;
    if (
      params.role !== 'boss' &&
      activeChainsCount > 0 &&
      nowMs - this.lastConversationMs > 7500 &&
      (params.event === 'MASS_BATTLE_CHAOS' ||
        params.event === 'BOSS_RAGE' ||
        params.event === 'ALLY_STEAL_KILL' ||
        params.event === 'PLAYER_START_CHASE' ||
        params.event === 'PLAYER_ATTACK_HIT' ||
        params.event === 'PLAYER_KILL_ENEMY' ||
        params.event === 'PLAYER_GET_HIT' ||
        params.event === 'SIEGE_GATE_BREAK')
    ) {
      this.lastConversationMs = nowMs;
      this.triggerConversationChain(params.event, params.speakerName, params.worldPos);
    }

    return chosen;
  }

  /** Multi-Character Call-and-Response Conversation Engine (A -> B -> C) */
  public triggerConversationChain(
    event: DialogueTriggerEvent,
    leadSpeakerName?: string,
    anchorPos?: { x: number; y: number; z: number },
  ) {
    if (this.intensityOverride === 'off') return;
    const useEnChain =
      this.languageMode === 'en'
        ? this.conversationsEn.length > 0
        : this.languageMode === 'vi'
          ? false
          : this.conversationsEn.length > 0 && Math.random() < 0.5;
    const sourceChains = useEnChain ? this.conversationsEn : this.conversations;
    if (sourceChains.length === 0) return;

    const matches = sourceChains.filter((c) => c.triggerEvent === event);
    const pool = matches.length > 0 ? matches : sourceChains;
    const freshChains = pool.filter((c) => !this.seenChainSet.has(c.id));
    const finalChainPool = freshChains.length > 0 ? freshChains : pool;
    const chain = finalChainPool[Math.floor(cryptoRandom() * finalChainPool.length)];
    if (!chain || chain.turns.length === 0) return;
    this.recordSeenChain(chain.id);

    const chainLang: DialogueLanguage = useEnChain ? 'en' : 'vi';
    const namesMale = useEnChain
      ? ['Commander Vance', 'Marcus', 'Blade Cole', 'Titan Rex', 'Hunter Jake']
      : ['Chiến Binh Long', 'Hải Sát Thủ', 'Tuấn Hổ Báo', 'Khoa Cà Khịa', 'Minh Cuồng Đao'];
    const namesFemale = useEnChain
      ? ['Valkyrie Aria', 'Raven', 'Nova', 'Storm Vex', 'Captain Zara']
      : ['Nữ Tướng Linh', 'Vy Phong Thần', 'Trang Độc Miệng', 'Hà Lửa Đỏ', 'Lan Bất Khuất'];

    chain.turns.forEach((turn, idx) => {
      const delayMs = idx * 2400;
      const tid = window.setTimeout(() => {
        if (this.intensityOverride === 'off') return;
        const speakerName =
          idx === 0 && leadSpeakerName
            ? leadSpeakerName
            : turn.gender === 'female'
              ? namesFemale[(idx + hashStr(chain.id)) % namesFemale.length]
              : namesMale[(idx + hashStr(chain.id)) % namesMale.length];
        const voice = this.resolveVoiceForSpeaker(`${chain.id}_${turn.role}`, turn.gender);
        const role: 'ally' | 'enemy' = idx === 1 ? 'ally' : idx === 2 ? 'enemy' : 'ally';

        this.showSubtitle({
          id: `${chain.id}_${turn.role}`,
          speaker: speakerName,
          role,
          gender: turn.gender,
          personalityLabel: useEnChain ? turn.personality.replace(/_/g, ' ') : voice?.labelVi || turn.personality,
          text: turn.text,
          language: chainLang,
          emotion: 'excited',
          profanityLevel: chain.minProfanity,
          intensity: this.intensityState,
          expiresAt: Date.now() + 2600,
        });

        if (this.voiceAudioEnabled && idx < 2) {
          const fakeItem: DialogueLineItem = {
            id: `${chain.id}_${turn.role}`,
            text: turn.text,
            subtitle: turn.text,
            language: chainLang,
            voiceId: voice?.voiceId || 'vm_01',
            gender: turn.gender,
            personality: turn.personality,
            triggerEvent: event,
            category: chain.group,
            emotion: 'excited',
            profanityLevel: chain.minProfanity,
            urgency: 4,
            priority: 4,
            cooldownSec: 2,
          };
          const turnPos = anchorPos
            ? {
                x: anchorPos.x + (idx === 0 ? 0 : idx === 1 ? -5.5 : 5.5),
                y: anchorPos.y,
                z: anchorPos.z + (idx === 0 ? 0 : idx === 1 ? 3.2 : -3.2),
              }
            : undefined;
          void this.playLineWithTts(fakeItem, voice, role, 4, 18, false, turnPos);
        }
      }, delayMs);
      this.conversationTimers.push(tid);
    });
  }

  private showSubtitle(item: DialogueSubtitleItem) {
    if (!this.subtitlesEnabled) return;
    if (this.subtitleTimer !== null) {
      window.clearTimeout(this.subtitleTimer);
      this.subtitleTimer = null;
    }
    this.onSubtitle?.(item);
    this.subtitleTimer = window.setTimeout(() => {
      this.onSubtitle?.(null);
      this.subtitleTimer = null;
    }, Math.max(1800, item.expiresAt - Date.now()));
  }

  /** Play single line directly via real Neural TTS through the dedicated WebAudio bus */
  public async previewLine(item: DialogueLineItem): Promise<boolean> {
    const voice = this.voiceById.get(item.voiceId) || this.resolveVoiceForSpeaker(item.id, item.gender);
    this.showSubtitle({
      id: item.id,
      speaker: voice?.name || item.voiceId,
      role: 'player',
      gender: item.gender,
      personalityLabel: voice?.labelVi || item.personality,
      text: item.subtitle,
      language: item.language,
      emotion: item.emotion,
      profanityLevel: item.profanityLevel,
      intensity: this.intensityState,
      expiresAt: Date.now() + 3600,
    });
    return this.playLineWithTts(item, voice, 'player', 1, 0, true);
  }

  private async playLineWithTts(
    item: DialogueLineItem,
    voice: VoiceCastProfile | null,
    role: 'player' | 'ally' | 'enemy' | 'boss',
    priority: number,
    distanceToCam: number,
    force = false,
    worldPos?: { x: number; y: number; z: number },
  ): Promise<boolean> {
    if (!this.director) return false;
    const ctx = this.director.mixer.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    // Strict single-speaker budget: never allow overlapping voices or talking over commentator
    if (!force && (this.activeVoiceNodes.length >= 1 || this.inFlightTts || this.isCommentatorSpeaking?.())) {
      this.linesBlockedPriority++;
      return false;
    }

    if (this.geminiLiteReady === null || this.geminiFlashReady === null) {
      try {
        const sRes = await fetch('/api/tts/status');
        if (sRes.ok) {
          const st = (await sRes.json()) as { geminiReady?: boolean; geminiFlashReady?: boolean };
          this.geminiLiteReady = Boolean(st.geminiReady);
          this.geminiFlashReady = Boolean(st.geminiFlashReady);
        } else {
          this.geminiLiteReady = false;
          this.geminiFlashReady = false;
        }
      } catch {
        this.geminiLiteReady = false;
        this.geminiFlashReady = false;
      }
    }

    const token = ++this.playbackToken;
    const provider: 'gemini' | 'omnivoice' | 'edge' =
      item.language === 'vi' && this.geminiLiteReady
        ? 'gemini'
        : item.language === 'vi' && this.geminiFlashReady
          ? 'omnivoice'
          : 'edge';
    const cacheKey = `${provider}:${item.language}:${voice?.voiceId || item.gender}:${item.text}`;
    const startMs = performance.now();

    let buf = this.ttsBufferCache.get(cacheKey);
    if (buf) {
      this.cacheHits++;
    } else {
      this.cacheMisses++;
      this.inFlightTts = true;
      try {
        const useVoice =
          provider === 'edge'
            ? item.language === 'en'
              ? voice?.baseVoiceEn || (item.gender === 'female' ? 'en-US-AriaNeural' : 'en-US-GuyNeural')
              : voice?.baseVoiceVi || (item.gender === 'female' ? 'vi-VN-HoaiMyNeural' : 'vi-VN-NamMinhNeural')
            : item.gender === 'female'
              ? 'Kore'
              : role === 'boss'
                ? 'Fenrir'
                : 'Puck';
        const rate = role === 'boss' ? 0.98 : 1.09;
        const pitchPct = role === 'boss' ? -4 : 0;
        const stylePrompt =
          item.language === 'en'
            ? role === 'boss'
              ? 'Deep booming furious fantasy titan boss voice, menacing and thunderous like a real voice actor'
              : item.gender === 'female'
                ? 'High-energy fierce young female esports fighter shouting naturally in the heat of battle'
                : 'Hyper-energetic esports hype commentator and battle warrior shouting punchy lines mid-fight'
            : role === 'boss'
              ? 'Giọng Boss khổng lồ Việt Nam trầm vang, giận dữ đầy uy lực như người thật'
              : item.gender === 'female'
                ? 'Giọng nữ Việt Nam trẻ trung, máu lửa, phản ứng tự nhiên cực kỳ năng lượng và dứt khoát giữa trận chiến'
                : 'YouTuber Việt Nam kiểu MrBeast cực kỳ năng lượng, hào hứng bùng nổ, nói nhanh dứt khoát';

        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: item.text,
            provider,
            voice: useVoice,
            language: item.language === 'en' ? 'en-US' : 'vi-VN',
            rate,
            pitch: pitchPct,
            emotion: role === 'boss' ? 'boss rage' : item.emotion || 'mrbeast hype excited',
            style: stylePrompt,
          }),
        });
        if (!res.ok) return false;
        const usedProvider = res.headers.get('X-TTS-Provider') || '';
        if (provider === 'gemini' && usedProvider.includes('fallback')) {
          this.geminiLiteReady = false;
        }
        if (provider === 'omnivoice' && usedProvider.includes('fallback')) {
          this.geminiFlashReady = false;
        }
        const arr = await res.arrayBuffer();
        if (arr.byteLength < 64) return false;
        buf = await ctx.decodeAudioData(arr.slice(0));

        // Maintain bounded LRU cache
        this.ttsBufferCache.set(cacheKey, buf);
        if (this.ttsBufferCache.size > this.maxTtsCache) {
          const oldest = this.ttsBufferCache.keys().next().value;
          if (oldest) this.ttsBufferCache.delete(oldest);
        }
      } catch {
        return false;
      } finally {
        this.inFlightTts = false;
      }
    }

    if (!buf || (force === false && this.activeVoiceNodes.length >= 2 && token !== this.playbackToken && priority > 2)) {
      return false;
    }

    const latMs = performance.now() - startMs;
    this.latencySamples.push(latMs);
    if (this.latencySamples.length > 30) this.latencySamples.shift();

    const busName: AudioBusName =
      role === 'boss'
        ? 'boss_voice'
        : role === 'player'
          ? 'player_voice'
          : role === 'ally'
            ? 'ally_voice'
            : 'enemy_voice';
    const targetBus = this.director.mixer.getBusNode(busName) || this.director.mixer.getBusNode('dialogue');
    if (!targetBus) return false;

    const src = ctx.createBufferSource();
    src.buffer = buf;

    // Studio broadcast vocal chain matching CommentatorSystem (zero detune, warm & natural)
    src.detune.value = 0;

    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.value = 85;
    hpf.Q.value = 0.7;

    const lowEq = ctx.createBiquadFilter();
    lowEq.type = 'lowshelf';
    lowEq.frequency.value = 175;
    lowEq.gain.value = role === 'boss' ? 2.4 : 1.6;

    const deBox = ctx.createBiquadFilter();
    deBox.type = 'peaking';
    deBox.frequency.value = 420;
    deBox.Q.value = 1.2;
    deBox.gain.value = -1.4;

    const presenceEq = ctx.createBiquadFilter();
    presenceEq.type = 'peaking';
    presenceEq.frequency.value = 3200;
    presenceEq.Q.value = 1.0;
    presenceEq.gain.value = 1.9;

    const airEq = ctx.createBiquadFilter();
    airEq.type = 'highshelf';
    airEq.frequency.value = 9200;
    airEq.gain.value = 1.1;

    const distAtten =
      worldPos || role === 'boss' || role === 'player'
        ? 1.0
        : Math.max(0.32, 1 - Math.min(1, distanceToCam / 115) * 0.68);
    const g = ctx.createGain();
    g.gain.value = distAtten * (role === 'boss' ? 0.84 : 0.75);

    const spatialRoute =
      worldPos && this.director.mixer.settings.spatialAudio && role !== 'player'
        ? this.director.mixer.allocateRoute(busName, Math.min(4.0, Math.max(0.6, buf.duration || 1.4)), {
            worldPos,
            category: role === 'boss' ? 'boss' : 'dialogue',
            priority: role === 'boss' ? 10 : 8,
            bypassCulling: role === 'boss',
            reverbSend: role === 'boss' ? 0.34 : 0.16,
          })
        : null;
    const destNode: AudioNode = spatialRoute ? spatialRoute.input : targetBus;

    src.connect(hpf).connect(lowEq).connect(deBox).connect(presenceEq).connect(airEq).connect(g).connect(destNode);

    if (typeof ctx.createDelay === 'function' && !spatialRoute) {
      const ambDelay = ctx.createDelay(0.1);
      ambDelay.delayTime.value = role === 'boss' ? 0.026 : 0.013;
      const ambGain = ctx.createGain();
      ambGain.gain.value = g.gain.value * (role === 'boss' ? 0.14 : 0.06);
      airEq.connect(ambDelay).connect(ambGain).connect(destNode);
    }

    // Duck crowd/music briefly for urgent Boss lines
    if (role === 'boss') {
      this.director.mixer.triggerDucking(0.42, Math.min(1.25, buf.duration + 0.25));
    }

    this.activePriority = priority;
    const nodeEntry = { src, role, priority };
    this.activeVoiceNodes.push(nodeEntry);
    src.onended = () => {
      spatialRoute?.release();
      const idx = this.activeVoiceNodes.indexOf(nodeEntry);
      if (idx >= 0) this.activeVoiceNodes.splice(idx, 1);
      if (this.activeVoiceNodes.length === 0) this.activePriority = 99;
    };

    try {
      src.start();
      this.linesPlayedAudio++;
      return true;
    } catch {
      return false;
    }
  }

  public getAnalytics(): DialogueAnalytics {
    let totalLoaded = 0;
    for (const arr of this.categoryCache.values()) totalLoaded += arr.length;
    const avgLatency =
      this.latencySamples.length > 0
        ? Math.round(this.latencySamples.reduce((a, b) => a + b, 0) / this.latencySamples.length)
        : 0;
    return {
      totalLinesLoaded: totalLoaded,
      categoriesLoaded: this.categoryCache.size,
      voiceProfilesLoaded: this.voiceProfiles.length,
      conversationChainsLoaded: this.conversations.length + this.conversationsEn.length,
      languageMode: this.languageMode,
      intensityState: this.intensityState,
      intensityOverride: this.intensityOverride,
      linesTriggered: this.linesTriggered,
      linesPlayedAudio: this.linesPlayedAudio,
      linesBlockedCooldown: this.linesBlockedCooldown,
      linesBlockedDedup: this.linesBlockedDedup,
      linesBlockedPriority: this.linesBlockedPriority,
      cacheHits: this.cacheHits,
      cacheMisses: this.cacheMisses,
      activeVoices: this.activeVoiceNodes.length,
      crowdLayerLevel: Number(this.crowdLayerLevel.toFixed(2)),
      avgLatencyMs: avgLatency,
      subtitlesEnabled: this.subtitlesEnabled,
      profanityCountByLevel: { ...this.profanityCountByLevel },
    };
  }

  /** Run live TEST 01 - TEST 12 verification suite against loaded dialogue library */
  public async runScenarioTests(): Promise<DialogueScenarioTestResult[]> {
    const edition: 'vi' | 'en' = this.languageMode === 'en' ? 'en' : 'vi';
    const neededCats = ['taunt_insult', 'chase_flee', 'mass_brawl', 'boss_fight', 'ally_call', 'kill_steal', 'siege_war', 'fly_jump_dash'];
    await Promise.all(neededCats.map((c) => this.ensureCategoryLoaded(c, edition)));
    const activeEventIndex = edition === 'en' ? this.eventIndexEn : this.eventIndex;

    const scenarios: Array<{ id: string; name: string; units: number; events: DialogueTriggerEvent[] }> = [
      { id: 'TEST 01', name: 'Hai nhân vật đuổi bắt và chửi nhau', units: 2, events: ['PLAYER_START_CHASE', 'PLAYER_TARGET_ESCAPES', 'ALLY_ARGUMENT'] },
      { id: 'TEST 02', name: '10 nhân vật hỗn chiến', units: 10, events: ['MASS_BATTLE_START', 'PLAYER_ATTACK_HIT', 'PLAYER_GET_HIT'] },
      { id: 'TEST 03', name: '50 nhân vật vừa chạy vừa đánh', units: 50, events: ['PLAYER_START_CHASE', 'PLAYER_DASH', 'PLAYER_ATTACK_START'] },
      { id: 'TEST 04', name: '100 nhân vật chửi nhau và gọi đồng đội', units: 100, events: ['ALLY_CALL_HELP', 'ALLY_ARGUMENT', 'MASS_BATTLE_CHAOS'] },
      { id: 'TEST 05', name: '300 nhân vật chiến đấu với nhiều Boss', units: 300, events: ['BOSS_SPAWN', 'BOSS_ATTACK', 'BOSS_RAGE'] },
      { id: 'TEST 06', name: '500 nhân vật hỗn chiến nhiều phe', units: 500, events: ['MASS_BATTLE_CHAOS', 'ARMY_CHARGE', 'PLAYER_KILL_ENEMY'] },
      { id: 'TEST 07', name: '1.000 nhân vật chiến đấu cùng lúc', units: 1000, events: ['MASS_BATTLE_CHAOS', 'PLAYER_GET_HIT', 'BOSS_ROAR'] },
      { id: 'TEST 08', name: 'Boss khổng lồ xuất hiện và nổi giận', units: 100, events: ['BOSS_SPAWN', 'BOSS_ROAR', 'BOSS_RAGE'] },
      { id: 'TEST 09', name: 'Đồng đội bị bao vây và gọi cứu viện', units: 60, events: ['ALLY_CALL_HELP', 'ALLY_RESCUE', 'ALLY_ABANDONED'] },
      { id: 'TEST 10', name: 'Nhân vật truy đuổi Boss đang bay', units: 40, events: ['PLAYER_FLY', 'PLAYER_START_CHASE', 'BOSS_ATTACK'] },
      { id: 'TEST 11', name: 'Trận chiến công thành', units: 200, events: ['SIEGE_GATE_BREAK', 'ARMY_CHARGE', 'VICTORY'] },
      { id: 'TEST 12', name: 'Nhiều nhân vật nam nữ tranh kết liễu Boss', units: 80, events: ['ALLY_STEAL_KILL', 'BOSS_LOW_HEALTH', 'BOSS_DEFEATED'] },
    ];

    const results: DialogueScenarioTestResult[] = [];
    const globalSeen = new Set<string>();

    for (const sc of scenarios) {
      const t0 = performance.now();
      let maleCount = 0;
      let femaleCount = 0;
      let profHits = 0;
      let dupes = 0;
      const localUnique = new Set<string>();

      for (let i = 0; i < 24; i++) {
        const ev = sc.events[i % sc.events.length];
        const cats = EVENT_TO_CATEGORY[ev] || ['taunt_insult'];
        const pool = activeEventIndex.get(ev) || this.categoryCache.get(`${edition}:${cats[0]}`) || [];
        if (pool.length === 0) continue;
        let picked: DialogueLineItem | null = null;
        for (let k = 0; k < 10; k++) {
          const cand = pool[(i * 73 + k * 29 + sc.units * 7) % pool.length];
          if (!localUnique.has(cand.id) && !globalSeen.has(cand.id)) {
            picked = cand;
            break;
          }
        }
        if (!picked) {
          picked = pool[i % pool.length];
          dupes++;
        }
        localUnique.add(picked.id);
        globalSeen.add(picked.id);
        if (picked.gender === 'male') maleCount++;
        else femaleCount++;
        if (picked.profanityLevel >= 2) profHits++;
      }

      const latencyMs = Number((performance.now() - t0).toFixed(2));
      const crowdLevel = Number(Math.min(1, Math.max(0, (sc.units - 18) / 280)).toFixed(2));
      results.push({
        id: sc.id,
        name: sc.name,
        units: sc.units,
        linesTriggered: localUnique.size + dupes,
        uniqueLines: localUnique.size,
        duplicates: dupes,
        maleCount,
        femaleCount,
        profanityPct: Math.round((profHits / Math.max(1, localUnique.size + dupes)) * 100),
        latencyMs,
        crowdLevel,
        pass: localUnique.size >= 20 && dupes === 0 && latencyMs < 15,
      });
    }

    return results;
  }

  public dispose() {
    this.stopImmediately();
    this.ttsBufferCache.clear();
    this.categoryCache.clear();
    this.eventIndex.clear();
    this.eventIndexEn.clear();
  }
}
