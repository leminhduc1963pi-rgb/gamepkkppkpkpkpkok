import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  Bot,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleDot,
  Clock,
  Cloud,
  Cpu,
  Crown,
  Download,
  Flag,
  Flame,
  Grid,
  Heart,
  Map as MapIcon,
  Maximize2,
  Megaphone,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  RotateCcw,
  ScrollText,
  Search,
  Shield,
  Skull,
  Sliders,
  Sparkles,
  Square,
  Sun,
  Sword,
  UserCheck,
  UserPlus,
  Users,
  Video,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { AudioSettingsModal } from './components/AudioSettingsModal';
import { AuthRegistrationModal } from './components/AuthRegistrationModal';
import { BossCodexModal } from './components/BossCodexModal';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { DialogueDirectorModal } from './components/DialogueDirectorModal';
import { EquipmentDrawer } from './components/EquipmentDrawer';
import { GameLoadingOverlay } from './components/GameLoadingOverlay';
import { MinimapRadar } from './components/MinimapRadar';
import { MovementGodModal } from './components/MovementGodModal';
import { PlayerDeepLinkProfileModal } from './components/OnlinePortalProWidgets';
import { ActivityFeedPopover, PerformanceSparklineWidget } from './components/PerformanceSparklineWidget';
import { PortalTitleScreen } from './components/PortalTitleScreen';
import { OfflineStatusBanner, PWAInstallButton } from './components/PWAInstallButton';
import { QuestDrawer } from './components/QuestDrawer';
import { RosterModal } from './components/RosterModal';
import { ScenarioModal } from './components/ScenarioModal';
import { SkillLibraryModal } from './components/SkillLibraryModal';
import { StudioInspectorModal } from './components/StudioInspectorModal';
import { BatchExportProgress, UpgradeStudioModal } from './components/UpgradeStudioModal';
import { VirtualTouchOverlay } from './components/VirtualTouchOverlay';
import { MinecraftReflexOverlay } from './components/MinecraftReflexOverlay';
import { HubTabId, WebGameHubModal } from './components/WebGameHubModal';
import { DEFAULT_APPEARANCE, INITIAL_INVENTORY, INITIAL_QUESTS } from './data/gameData';
import { AudioDebugSnapshot, AudioSettings, DEFAULT_AUDIO_SETTINGS } from './engine/AudioTypes';
import { backgroundRuntime } from './engine/BackgroundRuntimeEngine';
import type { DialogueSubtitleItem } from './engine/BattleDialogueDirector';
import { CHARACTER_DATABASE } from './engine/CharacterDatabase';
import { getEvolutionTier } from './engine/EvolutionDatabase';
import { loadRpgSaveState, persistRpgSaveState, PlayerRpgSaveState } from './engine/SaveSystem';
import { GameEngine } from './engine/GameEngine';
import { BattlefieldMapId } from './engine/MapManager';
import type { VideoExportStatus } from './engine/VideoExportEngine';
import { WEB_LOCALE, WebLang } from './platform/i18n';
import {
  CloudSaveSlotClient,
  CloudSyncConflictError,
  PortalApi,
  PortalBootstrapData,
  PublicPlayerProfile,
  SelfPortalUser,
  setMemorySessionToken,
} from './platform/onlinePortalClient';
import { useFullscreenState } from './platform/usePwaAndNetwork';
import {
  ACHIEVEMENTS_CATALOG,
  ActivityLogEntry,
  applyWebThemeToDom,
  CareerStatsState,
  HallOfFameEntry,
  loadCareerStats,
  loadHallOfFame,
  loadWebSettings,
  PATCH_NOTES,
  saveCareerStats,
  saveHallOfFame,
  saveWebSettings,
  WebPlatformSettings,
} from './platform/webPlatformStore';
import {
  DEFAULT_MOVEMENT_KEYBINDS,
  MOVEMENT_CATEGORIES,
  MovementActionKey,
  MovementArchetypeId,
  MovementKeybinds,
  MovementSkillDefinition,
} from './engine/MovementCore';
import { SUPERMAN_10_SKILLS } from './engine/MovementEngine';
import { SKILL_GROUPS, SKILLS_PER_CHARACTER } from './engine/SkillDatabase';
import {
  CameraAnglePreset,
  CameraMode,
  FloatingDamage,
  GraphicsQuality,
  HeroAppearance,
  HudSnapshot,
  InventoryItem,
  QuestItem,
  SceneNodeSummary,
  SkillGroupKey,
  SpeechBubble,
  TimeOfDay,
  WeatherMode,
} from './types/game';

const CAMERA_ANGLE_OPTIONS: Array<{ id: CameraAnglePreset; label: string }> = [
  { id: 'thirdPerson', label: 'TPS Chuẩn' },
  { id: 'wide', label: 'Toàn Cảnh' },
  { id: 'closeup', label: 'Cận Cảnh' },
  { id: 'lowAngle', label: 'Góc Thấp' },
  { id: 'highAngle', label: 'Trên Cao' },
  { id: 'orbit', label: 'Quỹ Đạo' },
  { id: 'tracking', label: 'Bám Đuổi' },
  { id: 'skill', label: 'Chiêu Thức' },
  { id: 'ultimate', label: 'Tối Thượng' },
  { id: 'impact', label: 'Va Chạm' },
];

const WEATHER_LABELS: Record<WeatherMode, string> = {
  clear: 'Quang Đãng',
  ash: 'Bão Tro',
  storm: 'Sấm Chớp',
  eclipse: 'Huyết Nguyệt',
};

function formatCombatStat(value: number): string {
  const n = Math.round(value);
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)} Tỷ`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} Tr`;
  if (n >= 1_000) return n.toLocaleString('vi-VN');
  return String(n);
}

const INITIAL_CHAR = CHARACTER_DATABASE[0];

const INITIAL_HUD: HudSnapshot = {
  hp: INITIAL_CHAR.maxHp,
  maxHp: INITIAL_CHAR.maxHp,
  mp: INITIAL_CHAR.maxMp,
  maxMp: INITIAL_CHAR.maxMp,
  stamina: 100,
  maxStamina: 100,
  level: 1,
  xp: 0,
  xpToNext: 120,
  gold: 120,
  attackPower: INITIAL_CHAR.attackPower,
  biome: 'citadel',
  biomeLabel: 'Thành Trì Cổ Đại · CITADEL',
  fps: 60,
  frameTimeMs: 3.5,
  capacityFps: 285,
  low1PctFps: 60,
  frameP99Ms: 4.0,
  turbo200Fps: false,
  turboRenderScale: 1.0,
  drawCalls: 0,
  triangles: 0,
  isSoftwareGl: false,
  comboStep: 0,
  cooldowns: { flame: 0, frost: 0, storm: 0, aegis: 0, dodge: 0 },
  characterId: INITIAL_CHAR.id,
  characterName: INITIAL_CHAR.name,
  characterClass: INITIAL_CHAR.charClass,
  weaponLabel: INITIAL_CHAR.weapon,
  autoBattle: false,
  aiState: 'MANUAL',
  activeSkillName: 'Sẵn sàng chiến đấu',
  aliveTeamA: 15,
  aliveTeamB: 15,
  invasionWave: 1,
  aliveMonsters: 16,
  mapId: 'ancient_citadel',
  mapName: 'Thành Trì Cổ Đại',
  quickSkills: [],
  activeSkillGroup: 'core',
  activeSkillBanner: null,
  totalSkillsPerHero: SKILLS_PER_CHARACTER,
  hpScalePercent: 520,
  regenPerSec: INITIAL_CHAR.regenRate,
  berserkOrbs: 2,
  berserkActive: false,
  berserkRemaining: 0,
  targetFrame: null,
  radarDots: [],
  camYaw: Math.PI,
  cameraMode: 'manual',
  cameraAngle: 'thirdPerson',
  weather: 'clear',
  slowMoActive: false,
  voiceLineText: null,
  camFocusName: INITIAL_CHAR.name,
  camAngleLabel: 'Vai Nhân Vật (TPS)',
  camHotspotHeat: 0,
  activeFighterCount: 30,
  legionSoldierCount: 72,
  streamSlots: [],
  boss: {
    active: false,
    id: 'boss-012',
    name: 'Tam Đầu Hỏa Long',
    title: 'Rồng Lửa Ba Đầu Tối Cổ',
    category: 'Rồng Hủy Diệt',
    phaseTitle: 'Giai Đoạn I · Khởi Đầu',
    hp: 1680000,
    maxHp: 1680000,
    phase: 1,
    defeated: false,
  },
  playerEvolutionTier: INITIAL_CHAR.defaultEvolutionTier,
  activeScenario: null,
  rpgEssence: 18,
  defeatedBossCount: 0,
  completedScenarioCount: 0,
  playerPos: { x: 0, y: 2, z: 120 },
  playerImmortal: false,
  dead: false,
  victoryBanner: false,
  speedKmh: 0,
  altitudeMeters: 0,
  movementArchetypeId: 'NinjaShinobi',
  movementArchetypeName: 'Ảnh Nhẫn Vô Hình',
  movementStateLabel: 'ĐI BỘ',
  movementSkillName: 'Sẵn sàng',
  movementComboChain: [],
  movementComboBanner: null,
  isFlying: false,
  isWaterRunning: false,
  pursuitActive: false,
  lockedTargetName: null,
  motionBlurStrength: 0,
  movementCooldowns: [],
  aerialFlipCooldowns: [0, 0, 0, 0],
  gamepadConnected: false,
  weaponStyleLabel: 'Thần Kiếm Cổ Ngữ',
  combatMoveName: null,
  dodgeCounterReady: false,
  aerialComboCount: 0,
  audioStateLabel: 'Thám Hiểm',
  musicMoodLabel: 'Thanh Bình Cổ Đại',
  activeAudioVoices: 0,
  audioUnlocked: false,
  audioBpm: 88,
  audioReverbEnv: 'outdoor',
  commentatorLine: null,
  avSyncActive: false,
  activeParticles: 0,
  crowdCount: 0,
  equippedWeaponCode: 'WEAPON_001',
  equippedWeaponName: 'Thiên Kiếm Cổ Ngữ',
  equippedWeaponLevel: 1,
  weaponSpecialName: 'Kiếm Khí Xoắn Ốc',
  weaponSpecialCooldown: 0,
  activeMountId: null,
  activeMountName: null,
  activeMountCategory: null,
  activeMountSkill: null,
  mountedFlying: false,
  battlefieldHazardWarning: null,
  capturedTowersTeamA: 0,
  capturedTowersTeamB: 0,
  destroyedStructuresCount: 0,
  activeTacticName: 'Bao Vây Tứ Hướng',
  overheadTags: [],
};

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMsg: string;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, errorMsg: '' };

  static getDerivedStateFromError(err: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      errorMsg: err instanceof Error ? err.message : String(err),
    };
  }

  componentDidCatch(err: unknown) {
    console.error('[AppErrorBoundary] UI error caught safely:', err);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0b0e14] p-6 text-center text-[#efe6cf]">
          <h2 className="font-display text-2xl font-bold text-[#f3d58a]">Khôi Phục Giao Diện An Toàn</h2>
          <p className="text-xs text-[#b9aa8a] mt-2 max-w-md">
            Tiến trình chiến đấu và dữ liệu lưu của bạn được bảo toàn nguyên vẹn ({this.state.errorMsg}).
          </p>
          <button
            onClick={() => this.setState({ hasError: false, errorMsg: '' })}
            className="mt-4 px-5 py-2.5 rounded-lg bg-[#c8a55b] text-[#140f09] text-sm font-bold"
          >
            Tiếp Tục Chơi Ngay
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <GameAppInner />
    </AppErrorBoundary>
  );
}

function GameAppInner() {
  const initialSave = useMemo(() => loadRpgSaveState(), []);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    ...INITIAL_HUD,
    level: initialSave.level,
    xp: initialSave.xp,
    xpToNext: initialSave.xpToNext,
    gold: initialSave.gold,
    rpgEssence: initialSave.essence,
    playerImmortal: initialSave.settings.playerImmortal,
    autoBattle: initialSave.settings.autoBattle,
  }));
  const [floatingDmgs, setFloatingDmgs] = useState<FloatingDamage[]>([]);
  const pendingFloatingDmgsRef = useRef<FloatingDamage[]>([]);
  const [speechBubbles, setSpeechBubbles] = useState<SpeechBubble[]>([]);
  const [appearance, setAppearance] = useState<HeroAppearance>(DEFAULT_APPEARANCE);
  const [inventory, setInventory] = useState<InventoryItem[]>(() => {
    if (!initialSave.inventory || initialSave.inventory.length === 0) return INITIAL_INVENTORY;
    const byId = new Map(initialSave.inventory.map((s) => [s.id, s]));
    return INITIAL_INVENTORY.map((item) => {
      const saved = byId.get(item.id);
      return saved ? { ...item, equipped: saved.equipped, quantity: saved.quantity } : item;
    });
  });
  const [quests, setQuests] = useState<QuestItem[]>(INITIAL_QUESTS);

  const [quality, setQuality] = useState<GraphicsQuality>(initialSave.settings.quality || 'high');
  const [qualityMenuOpen, setQualityMenuOpen] = useState(false);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(initialSave.settings.timeOfDay || 'day');
  const [muted, setMuted] = useState(false);
  const [commentatorEnabled, setCommentatorEnabled] = useState<boolean>(() => {
    try {
      const raw = window.localStorage.getItem('omega_commentator_settings_v1');
      if (!raw) return true;
      const parsed = JSON.parse(raw) as { enabled?: boolean };
      return parsed.enabled !== false;
    } catch {
      return true;
    }
  });
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [turbo200Fps, setTurbo200Fps] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('omega_turbo_200fps_v1') === '1';
    } catch {
      return false;
    }
  });
  const [webglLost, setWebglLost] = useState(false);

  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [videoProgress, setVideoProgress] = useState<VideoExportStatus | null>(null);
  const [exportedVideo, setExportedVideo] = useState<{
    url: string;
    filename: string;
    sizeMb: number;
    detail: string;
  } | null>(null);
  const exportedUrlTimerRef = useRef<number | null>(null);
  const [batchProgress, setBatchProgress] = useState<BatchExportProgress | null>(null);
  const batchRunningRef = useRef(false);
  const batchPausedRef = useRef(false);
  const batchStopRef = useRef(false);
  const batchTimerRef = useRef<(() => void) | null>(null);
  const batchStatsRef = useRef<{ total: number; currentIndex: number; completed: number; failed: number }>({
    total: 0,
    currentIndex: 0,
    completed: 0,
    failed: 0,
  });
  const [reflexOpen, setReflexOpen] = useState(false);

  const [openModal, setOpenModal] = useState<
    | 'none'
    | 'gear'
    | 'quests'
    | 'inspector'
    | 'roster'
    | 'maps'
    | 'skills'
    | 'movement'
    | 'audio'
    | 'dialogue'
    | 'bosses'
    | 'scenarios'
    | 'studio'
    | 'hub'
  >('none');
  const [webSettings, setWebSettings] = useState<WebPlatformSettings>(() => loadWebSettings());
  const [titleScreenOpen, setTitleScreenOpen] = useState<boolean>(true);
  const [engineBootState, setEngineBootState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [bootProgress, setBootProgress] = useState<{ pct: number; stage: string }>({ pct: 0, stage: '' });
  const [bootError, setBootError] = useState<string | null>(null);
  const bootCancelRef = useRef(false);
  const pendingHubTabRef = useRef<HubTabId | null>(null);
  const [hubInitialTab, setHubInitialTab] = useState<HubTabId>('overview');
  const [career, setCareer] = useState<CareerStatsState>(() => {
    const loaded = loadCareerStats();
    const bumped = { ...loaded, sessionsCount: loaded.sessionsCount + 1 };
    saveCareerStats(bumped);
    return bumped;
  });
  const [hallOfFame, setHallOfFame] = useState<HallOfFameEntry[]>(() => loadHallOfFame());
  const [activityLog, setActivityLog] = useState<ActivityLogEntry[]>([]);
  const [activityFeedOpen, setActivityFeedOpen] = useState(false);
  const [fpsHistory, setFpsHistory] = useState<number[]>([]);
  const [fpsHistoryMs, setFpsHistoryMs] = useState<number[]>([]);
  const [ariaAnnouncement, setAriaAnnouncement] = useState('');
  const { isFullscreen, toggleFullscreen } = useFullscreenState();
  const webT = WEB_LOCALE[webSettings.language];

  const [battleSub, setBattleSub] = useState<DialogueSubtitleItem | null>(null);
  const [rpgSave, setRpgSave] = useState<PlayerRpgSaveState>(() => initialSave);
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(
    initialSave.settings.audioSettings || DEFAULT_AUDIO_SETTINGS,
  );
  const [audioDebugEnabled, setAudioDebugEnabled] = useState(false);
  const [audioDebugSnap, setAudioDebugSnap] = useState<AudioDebugSnapshot | null>(null);
  const [movementKeybinds, setMovementKeybinds] = useState<MovementKeybinds>(
    initialSave.settings.movementKeybinds || {
      ...DEFAULT_MOVEMENT_KEYBINDS,
      sprint: 'ShiftLeft',
    },
  );
  const [sceneNodes, setSceneNodes] = useState<SceneNodeSummary[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Online Portal, Auth, Cloud Save Queue, Command Palette & Safety States
  const [currentUser, setCurrentUser] = useState<SelfPortalUser | null>(null);
  const [cloudSaveSlot, setCloudSaveSlot] = useState<CloudSaveSlotClient | null>(null);
  const [portalBootstrap, setPortalBootstrap] = useState<PortalBootstrapData | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'register' | 'login' | 'profile'>('register');
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [deepLinkProfile, setDeepLinkProfile] = useState<PublicPlayerProfile | null>(null);
  const [pageVisible, setPageVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : !document.hidden,
  );
  const [referralFromUrl] = useState<string>(() => {
    try {
      const ref = new URLSearchParams(window.location.search).get('ref') || '';
      return /^[a-zA-Z0-9_]{3,20}$/.test(ref) ? ref : '';
    } catch {
      return '';
    }
  });
  const [playtimeBannerMinutes, setPlaytimeBannerMinutes] = useState<number | null>(null);
  const [afkOverlayVisible, setAfkOverlayVisible] = useState(false);
  const lastInteractionRef = useRef<number>(Date.now());
  const sessionStartRef = useRef<number>(Date.now());
  const lastBreakPromptRef = useRef<number>(0);
  const lastAutoCloudSyncRef = useRef<number>(0);
  const frameTimeSamplesRef = useRef<number[]>([]);
  const hudRefreshHzRef = useRef<number>(webSettings.hudRefreshHz);
  const lastHudUiCommitRef = useRef<number>(0);
  const showPerfGraphRef = useRef<boolean>(webSettings.showPerfGraph);
  const hudRef = useRef(hud);
  const rpgSaveRef = useRef(rpgSave);
  const pendingPlaySecondsRef = useRef<number>(0);
  hudRef.current = hud;
  rpgSaveRef.current = rpgSave;
  showPerfGraphRef.current = webSettings.showPerfGraph;

  const pushActivity = useCallback((kind: ActivityLogEntry['kind'], message: string) => {
    setActivityLog((prev) => [
      { id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, at: Date.now(), kind, message },
      ...prev.slice(0, 24),
    ]);
  }, []);

  const showToast = useCallback(
    (msg: string) => {
      setToastMsg(msg);
      setAriaAnnouncement(msg);
      pushActivity('system', msg);
    },
    [pushActivity],
  );

  const updateWebSettings = useCallback((patch: Partial<WebPlatformSettings>) => {
    setWebSettings((prev) => {
      const next = { ...prev, ...patch };
      saveWebSettings(next);
      applyWebThemeToDom(next);
      return next;
    });
  }, []);

  useEffect(() => {
    applyWebThemeToDom(webSettings);
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', window.location.origin + window.location.pathname);
  }, [webSettings]);

  const refreshPortalBootstrap = useCallback(async () => {
    try {
      const boot = await PortalApi.getBootstrap();
      setPortalBootstrap(boot);
    } catch {
      // Offline or local-only mode gracefully skips
    }
  }, []);

  const openAuthModal = useCallback((mode: 'register' | 'login' | 'profile') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const applyCloudSaveToClient = useCallback(
    (slot: CloudSaveSlotClient) => {
      try {
        const persisted = persistRpgSaveState(slot.rpgSave as unknown as PlayerRpgSaveState);
        setRpgSave(persisted);
        engineRef.current?.switchCharacter(persisted.activeCharacterId);
        engineRef.current?.setGraphicsQuality(persisted.settings.quality);
        engineRef.current?.setTimeOfDay(persisted.settings.timeOfDay);
        engineRef.current?.setAutoBattle(persisted.settings.autoBattle);
        engineRef.current?.setPlayerImmortal(persisted.settings.playerImmortal);
        setQuality(persisted.settings.quality);
        setTimeOfDay(persisted.settings.timeOfDay);
        showToast('Đã đồng bộ & áp dụng Cloud Save mới nhất vào game!');
      } catch {
        showToast('Không thể áp dụng gói Cloud Save này.');
      }
    },
    [showToast],
  );

  const handleToggleTurbo200 = useCallback(() => {
    const next = !turbo200Fps;
    setTurbo200Fps(next);
    try {
      window.localStorage.setItem('omega_turbo_200fps_v1', next ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
    engineRef.current?.setTurbo200Fps(next);
    showToast(
      next
        ? 'Đã bật Turbo 200 FPS: Render trực tiếp + bộ điều tốc khung hình <5ms!'
        : 'Đã tắt Turbo 200 FPS: Khôi phục đầy đủ hiệu ứng Bloom & bóng gốc.',
    );
  }, [turbo200Fps, showToast]);

  useEffect(() => {
    hudRefreshHzRef.current = webSettings.hudRefreshHz;
  }, [webSettings.hudRefreshHz]);

  // Smart Background Power Saver (Reduces React UI churn & playtime counter while tab hidden)
  useEffect(() => {
    const onVis = () => {
      setPageVisible(!document.hidden);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Poll 3D Audio Debug Snapshot strictly ONLY when Audio Debug Mode is opted into (0 overhead in default play)
  useEffect(() => {
    if (!audioDebugEnabled) {
      setAudioDebugSnap(null);
      return;
    }
    const updateSnap = () => {
      const eng = engineRef.current;
      if (eng && eng.isAudioDebugEnabled()) {
        setAudioDebugSnap(eng.getAudioDebugSnapshot());
      }
    };
    updateSnap();
    const timer = window.setInterval(updateSnap, 250);
    return () => window.clearInterval(timer);
  }, [audioDebugEnabled]);

  // Hydrate Online Portal Bootstrap, Existing Session & ?player=@handle Deep Link on Mount
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const playerParam = new URLSearchParams(window.location.search).get('player')?.replace(/^@/, '') || '';
        const [boot, me, linked] = await Promise.all([
          PortalApi.getBootstrap().catch(() => null),
          PortalApi.getMe().catch(() => null),
          /^[a-zA-Z0-9_]{3,20}$/.test(playerParam)
            ? PortalApi.getPlayerByHandle(playerParam).catch(() => null)
            : Promise.resolve(null),
        ]);
        if (!alive) return;
        if (boot) setPortalBootstrap(boot);
        if (me?.user) {
          setCurrentUser(me.user);
          setCloudSaveSlot(me.saveSlot);
        }
        if (linked?.player) {
          setTitleScreenOpen(false);
          setDeepLinkProfile(linked.player);
        }
      } catch {
        // Ignore offline boot
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Offline-to-Online Auto Sync Queue & Optimistic Revision Cloud Backup
  useEffect(() => {
    if (!currentUser || !pageVisible) return;
    const now = Date.now();
    if (now - lastAutoCloudSyncRef.current < 25_000) return;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      if (!webSettings.pendingCloudSync) {
        updateWebSettings({ pendingCloudSync: true });
      }
      return;
    }

    lastAutoCloudSyncRef.current = now;
    void PortalApi.syncSave(rpgSave, career, { expectedRevision: cloudSaveSlot?.revision })
      .then((res) => {
        setCloudSaveSlot(res.saveSlot);
        if (webSettings.pendingCloudSync) {
          updateWebSettings({ pendingCloudSync: false });
        }
      })
      .catch((err) => {
        if (err instanceof CloudSyncConflictError) {
          setCloudSaveSlot(err.serverSlot);
          showToast(
            `Cloud Save có phiên bản mới hơn (#${err.serverRevision}) từ thiết bị khác — mở Hồ Sơ để xử lý!`,
          );
          return;
        }
        if (!webSettings.pendingCloudSync) {
          updateWebSettings({ pendingCloudSync: true });
        }
      });
  }, [
    currentUser,
    pageVisible,
    cloudSaveSlot?.revision,
    rpgSave,
    career,
    webSettings.pendingCloudSync,
    updateWebSettings,
    showToast,
  ]);

  useEffect(() => {
    const onOnline = () => {
      if (!currentUser) return;
      void refreshPortalBootstrap();
      if (!webSettings.pendingCloudSync) return;
      void PortalApi.syncSave(rpgSave, career, { expectedRevision: cloudSaveSlot?.revision })
        .then((res) => {
          setCloudSaveSlot(res.saveSlot);
          updateWebSettings({ pendingCloudSync: false });
          showToast('Đã có mạng trở lại — tự động đồng bộ Cloud Save thành công!');
        })
        .catch((err) => {
          if (err instanceof CloudSyncConflictError) {
            setCloudSaveSlot(err.serverSlot);
          }
        });
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [
    currentUser,
    cloudSaveSlot?.revision,
    rpgSave,
    career,
    hud.characterName,
    hud.mapName,
    hud.speedKmh,
    webSettings.pendingCloudSync,
    updateWebSettings,
    refreshPortalBootstrap,
    showToast,
  ]);

  // Healthy Playtime Reminder & AFK Screen-Saver Guard
  useEffect(() => {
    const bumpInteraction = () => {
      lastInteractionRef.current = Date.now();
    };
    window.addEventListener('mousemove', bumpInteraction, { passive: true });
    window.addEventListener('keydown', bumpInteraction, { passive: true });
    window.addEventListener('pointerdown', bumpInteraction, { passive: true });
    const id = window.setInterval(() => {
      const now = Date.now();
      if (
        !titleScreenOpen &&
        webSettings.playtimeReminderMinutes > 0 &&
        webSettings.notifications.breakReminder
      ) {
        const elapsedMin = Math.floor((now - sessionStartRef.current) / 60_000);
        if (
          elapsedMin >= webSettings.playtimeReminderMinutes &&
          elapsedMin - lastBreakPromptRef.current >= webSettings.playtimeReminderMinutes
        ) {
          lastBreakPromptRef.current = elapsedMin;
          setPlaytimeBannerMinutes(elapsedMin);
        }
      }
      if (
        !titleScreenOpen &&
        openModal === 'none' &&
        !authModalOpen &&
        !commandPaletteOpen &&
        webSettings.afkGuardMinutes > 0
      ) {
        const idleMs = now - lastInteractionRef.current;
        if (idleMs >= webSettings.afkGuardMinutes * 60_000) {
          setAfkOverlayVisible(true);
        }
      }
    }, 15_000);
    return () => {
      window.removeEventListener('mousemove', bumpInteraction);
      window.removeEventListener('keydown', bumpInteraction);
      window.removeEventListener('pointerdown', bumpInteraction);
      window.clearInterval(id);
    };
  }, [
    titleScreenOpen,
    openModal,
    authModalOpen,
    commandPaletteOpen,
    webSettings.playtimeReminderMinutes,
    webSettings.afkGuardMinutes,
    webSettings.notifications.breakReminder,
  ]);

  // Live Browser Document Title Updater
  useEffect(() => {
    if (engineBootState === 'loading') {
      document.title = `[Đang tải ${Math.round(bootProgress.pct)}%] Omega Realm 3D`;
    } else if (recording) {
      document.title = `[REC ${recordSeconds}s] ${hud.characterName} — Omega Realm 3D`;
    } else if (titleScreenOpen || engineBootState !== 'ready') {
      document.title = 'Omega Realm 3D — Đại Chiến Thần Thoại 3D WebGL';
    } else {
      document.title = `${hud.characterName} Lv.${hud.level} · ${hud.mapName} — Omega Realm 3D`;
    }
  }, [engineBootState, bootProgress.pct, recording, recordSeconds, titleScreenOpen, hud.characterName, hud.level, hud.mapName]);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  const startGameBoot = useCallback(
    async (afterTab?: HubTabId) => {
      if (engineBootState === 'ready' && engineRef.current) {
        engineRef.current.unlockAudio();
        setTitleScreenOpen(false);
        if (afterTab) {
          setHubInitialTab(afterTab);
          setOpenModal('hub');
        }
        return;
      }
      if (engineBootState === 'loading') {
        pendingHubTabRef.current = afterTab ?? null;
        return;
      }

      const mount = mountRef.current;
      if (!mount) return;

      pendingHubTabRef.current = afterTab ?? null;
      bootCancelRef.current = false;
      setTitleScreenOpen(false);
      setBootError(null);
      setBootProgress({ pct: 2, stage: 'Đang chuẩn bị khởi tạo chiến trường...' });
      setEngineBootState('loading');

      if (engineRef.current) {
        engineRef.current.dispose();
        engineRef.current = null;
      }

      const engine = new GameEngine(
        mount,
        DEFAULT_APPEARANCE,
        {
          onHudUpdate: (snapshot) => {
            if (showPerfGraphRef.current) {
              const ft =
                typeof snapshot.frameTimeMs === 'number' && snapshot.frameTimeMs > 0
                  ? snapshot.frameTimeMs
                  : snapshot.fps > 0
                    ? 1000 / snapshot.fps
                    : 16.7;
              const samples = frameTimeSamplesRef.current;
              samples.push(ft);
              if (samples.length > 120) {
                samples.shift();
              }
            }
            const nowMs = performance.now();
            const targetHz = document.hidden ? 4 : hudRefreshHzRef.current;
            const minIntervalMs = targetHz >= 60 ? 0 : 1000 / targetHz;
            if (minIntervalMs > 0 && nowMs - lastHudUiCommitRef.current < minIntervalMs) {
              return;
            }
            lastHudUiCommitRef.current = nowMs;
            setHud(snapshot);
            if (snapshot.quality) {
              setQuality((prev) => (prev === snapshot.quality ? prev : snapshot.quality!));
            }
          },
          onFloatingDamage: (dmg) => {
            if (!/^[+-]?[\d.,]+$/.test(String(dmg.amount).trim())) return;
            const q = pendingFloatingDmgsRef.current;
            if (q.length >= 28) q.shift();
            q.push(dmg);
          },
          onSpeechBubbles: () => setSpeechBubbles([]),
          onEnemyDefeated: (kind, xp, gold, name) => {
            showToast(`Đã hạ ${name} (+${xp} XP · +${gold} Vàng)`);
            setRpgSave({ ...engine.getRpgSaveState() });
            setCareer((prev) => ({
              ...prev,
              killsMonsters: prev.killsMonsters + 1,
              killsBosses: kind === 'boss' ? prev.killsBosses + 1 : prev.killsBosses,
            }));
            setQuests((prev) =>
              prev.map((q) => {
                if (q.completed || q.targetType !== kind) return q;
                const nextCur = Math.min(q.required, q.current + 1);
                return {
                  ...q,
                  current: nextCur,
                  completed: nextCur >= q.required,
                };
              }),
            );
          },
          onToast: (msg) => showToast(msg),
          onWebGLContextLost: (lost) => setWebglLost(lost),
          onAudioDebugChange: (enabled) => setAudioDebugEnabled(enabled),
        },
        { deferInit: true },
      );

      engineRef.current = engine;
      engine.setOnBattleDialogueSubtitle((sub) => setBattleSub(sub));
      // Unlock WebAudio synchronously inside the Start button click gesture BEFORE any await!
      if (!muted) {
        try {
          engine.unlockAudio();
        } catch {
          // Non-fatal fallback; will retry after boot and on next interaction
        }
      }

      try {
        const ok = await engine.bootAsync(
          (progress) => {
            if (!bootCancelRef.current) {
              setBootProgress(progress);
            }
          },
          () => bootCancelRef.current,
        );

        if (!ok || bootCancelRef.current) {
          if (engineRef.current === engine) {
            engine.dispose();
            engineRef.current = null;
          }
          return;
        }

        if (!muted) {
          engine.unlockAudio();
        }

        // Hydrate Deep-Link URL parameters (?map=...&hero=...&seed=...&quality=...&turbo=1) safely
        try {
          const params = new URLSearchParams(window.location.search);
          const qParam = params.get('quality') as GraphicsQuality | null;
          if (qParam && ['low', 'medium', 'high', 'ultra', 'cinematic'].includes(qParam)) {
            engine.setGraphicsQuality(qParam);
            setQuality(qParam);
          }
          const turboParam = params.get('turbo');
          const savedTurbo = window.localStorage.getItem('omega_turbo_200fps_v1') === '1';
          if (turboParam === '1' || (turboParam !== '0' && savedTurbo)) {
            engine.setTurbo200Fps(true);
            setTurbo200Fps(true);
          }
          const mapParam = params.get('map') as BattlefieldMapId | null;
          if (mapParam) {
            engine.switchMap(mapParam);
          }
          const heroParam = params.get('hero');
          if (heroParam && CHARACTER_DATABASE.some((c) => c.id === heroParam)) {
            engine.switchCharacter(heroParam);
          }
          const seedParam = Number(params.get('seed'));
          if (Number.isFinite(seedParam) && seedParam > 0) {
            engine.regenerateWorld(seedParam);
          }
        } catch {
          // Ignore malformed deep-link params
        }

        setRpgSave({ ...engine.getRpgSaveState() });
        setSceneNodes(engine.getSceneSummary());
        setBootProgress({ pct: 100, stage: 'Sẵn sàng vào chiến trường!' });

        await new Promise<void>((resolve) => {
          window.setTimeout(resolve, 220);
        });
        if (bootCancelRef.current) return;

        setEngineBootState('ready');
        const nextTab = pendingHubTabRef.current;
        pendingHubTabRef.current = null;
        if (nextTab) {
          setHubInitialTab(nextTab);
          setOpenModal('hub');
        }
      } catch (err) {
        console.error('[GameEngine] Deferred boot failed:', err);
        if (engineRef.current === engine) {
          engine.dispose();
          engineRef.current = null;
        }
        setBootError(
          err instanceof Error
            ? err.message
            : 'Trình duyệt không thể khởi tạo ngữ cảnh WebGL2.',
        );
        setEngineBootState('error');
      }
    },
    [engineBootState, muted, showToast],
  );

  // Dispose WebGL engine only on unmount — never auto-boot on initial F5 load
  useEffect(() => {
    return () => {
      bootCancelRef.current = true;
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  // Career stats playtime, FPS sparkline & achievement unlock watcher (ref-backed, zero per-second churn)
  useEffect(() => {
    const flushCareer = (forceSave: boolean) => {
      const snap = hudRef.current;
      const saveSnap = rpgSaveRef.current;
      const addSec = pendingPlaySecondsRef.current;
      pendingPlaySecondsRef.current = 0;
      setCareer((prev) => {
        const hasNewMap = !prev.mapsVisited.includes(snap.mapId);
        const hasNewHero = !prev.heroesPlayed.includes(snap.characterId);
        const hasNewLvl = snap.level > prev.highestLevel;
        const hasNewSpeed = snap.speedKmh > prev.highestSpeedKmh;
        if (!forceSave && addSec === 0 && !hasNewMap && !hasNewHero && !hasNewLvl && !hasNewSpeed) {
          return prev;
        }
        const next: CareerStatsState = {
          ...prev,
          totalPlaySeconds: prev.totalPlaySeconds + addSec,
          highestLevel: Math.max(prev.highestLevel, snap.level),
          highestSpeedKmh: Math.max(prev.highestSpeedKmh, snap.speedKmh),
          mapsVisited: hasNewMap ? [...prev.mapsVisited, snap.mapId] : prev.mapsVisited,
          heroesPlayed: hasNewHero ? [...prev.heroesPlayed, snap.characterId] : prev.heroesPlayed,
        };
        const newlyUnlocked: string[] = [];
        for (const ach of ACHIEVEMENTS_CATALOG) {
          if (next.unlockedAchievementIds.includes(ach.id)) continue;
          const p = ach.progress(next, saveSnap);
          if (p.cur >= p.target) newlyUnlocked.push(ach.id);
        }
        if (newlyUnlocked.length > 0) {
          next.unlockedAchievementIds = [...next.unlockedAchievementIds, ...newlyUnlocked];
          const first = ACHIEVEMENTS_CATALOG.find((a) => a.id === newlyUnlocked[0]);
          if (first) showToast(`Mở khóa Thành Tựu: ${first.titleVi} (${first.rewardTitle})!`);
        }
        if (forceSave || newlyUnlocked.length > 0 || hasNewMap || hasNewHero) {
          saveCareerStats(next);
        }
        return next;
      });
    };

    const id = window.setInterval(() => {
      if (!pageVisible) return;
      if (showPerfGraphRef.current) {
        setFpsHistory((prev) => [...prev.slice(-31), hudRef.current.fps]);
        if (frameTimeSamplesRef.current.length > 0) {
          setFpsHistoryMs([...frameTimeSamplesRef.current]);
        }
      }
      if (titleScreenOpen || engineBootState !== 'ready') return;
      pendingPlaySecondsRef.current += 1;
      if (pendingPlaySecondsRef.current >= 15) {
        flushCareer(true);
      }
    }, 1000);
    const onUnload = () => {
      if (pendingPlaySecondsRef.current > 0) flushCareer(true);
    };
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [pageVisible, showToast, titleScreenOpen, engineBootState]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const pending = pendingFloatingDmgsRef.current;
      const now = performance.now();
      if (pending.length > 0) {
        const batch = pending.splice(0, pending.length);
        setFloatingDmgs((prev) => {
          const alive = prev.filter((d) => now - d.createdAt < 900);
          const merged = alive.concat(batch);
          return merged.length > 28 ? merged.slice(merged.length - 28) : merged;
        });
      } else {
        setFloatingDmgs((prev) => {
          if (prev.length === 0) return prev;
          const next = prev.filter((d) => now - d.createdAt < 900);
          return next.length === prev.length ? prev : next;
        });
      }
    }, 55);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!recording) return;
    setRecordSeconds(0);
    const id = window.setInterval(() => {
      setRecordSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [recording]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') {
        e.preventDefault();
        setCommandPaletteOpen((v) => !v);
        return;
      }
      if (e.code === 'Escape') {
        if (afkOverlayVisible) {
          setAfkOverlayVisible(false);
          return;
        }
        if (commandPaletteOpen) {
          setCommandPaletteOpen(false);
          return;
        }
        if (authModalOpen) {
          setAuthModalOpen(false);
          return;
        }
        if (openModal !== 'none') {
          setOpenModal('none');
          return;
        }
        setActivityFeedOpen(false);
        return;
      }
      if (commandPaletteOpen || authModalOpen) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.code === 'KeyH') {
        setDockCollapsed((prev) => !prev);
      } else if (e.code === 'KeyK') {
        setOpenModal((m) => (m === 'skills' ? 'none' : 'skills'));
      } else if (e.code === 'KeyL') {
        setOpenModal((m) => (m === 'movement' ? 'none' : 'movement'));
      } else if (e.code === 'F1' || e.code === 'F2') {
        e.preventDefault();
        setHubInitialTab(e.code === 'F1' ? 'controls' : 'overview');
        setOpenModal((m) => (m === 'hub' ? 'none' : 'hub'));
      } else if (e.code === 'F11') {
        e.preventDefault();
        void toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleFullscreen, afkOverlayVisible, commandPaletteOpen, authModalOpen, openModal]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    let bonusAtk = 0;
    let bonusHp = 0;
    inventory.forEach((item) => {
      if (!item.equipped) return;
      if (item.id === 'wpn-runeblade') bonusAtk += 14;
      if (item.id === 'wpn-halberd') bonusAtk += 22;
      if (item.id === 'wpn-katana') bonusAtk += 11;
      if (item.id === 'wpn-voidstaff') bonusAtk += 18;
      if (item.id === 'arm-vanguard') bonusHp += 40;
      if (item.id === 'arm-paladin') bonusHp += 85;
      if (item.id === 'arm-reaver') bonusHp += 120;
      if (item.id === 'arm-battlemage') bonusHp += 55;
    });
    engine.setEquipmentStats(bonusAtk, bonusHp);
  }, [inventory]);

  const triggerAutoDownloadBlob = useCallback((blob: Blob, filename: string, promptRevoke: boolean) => {
    const url = URL.createObjectURL(blob);
    try {
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = filename;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      backgroundRuntime.scheduleTimeout(() => {
        if (a.parentNode) a.parentNode.removeChild(a);
      }, 1500);
    } catch {
      // Manual download banner remains available for single-clip mode
    }
    if (promptRevoke) {
      backgroundRuntime.scheduleTimeout(() => URL.revokeObjectURL(url), 2500);
    }
    return url;
  }, []);

  const saveBlobDirectOrDownload = useCallback(
    async (blob: Blob, filename: string, promptRevoke: boolean): Promise<{ savedDirect: boolean; url: string | null }> => {
      if (backgroundRuntime.hasOutputDirectory()) {
        const wrote = await backgroundRuntime.tryWriteBlobToDirectory(blob, filename);
        if (wrote) {
          return { savedDirect: true, url: null };
        }
      }
      const url = triggerAutoDownloadBlob(blob, filename, promptRevoke);
      backgroundRuntime.notifyFallbackDownload();
      return { savedDirect: false, url };
    },
    [triggerAutoDownloadBlob],
  );

  const handleStopBatch = useCallback(() => {
    batchStopRef.current = true;
    batchPausedRef.current = false;
    batchRunningRef.current = false;
    if (batchTimerRef.current) {
      batchTimerRef.current();
      batchTimerRef.current = null;
    }
    engineRef.current?.getUpgradeStudioApi().stopSyncedRecording();
    backgroundRuntime.setExportActive(false);
    setRecording(false);
    setVideoProgress(null);
    setBatchProgress(null);
    showToast('Đã dừng hàng đợi kết xuất hàng loạt!');
  }, [showToast]);

  const handlePauseResumeBatch = useCallback(() => {
    if (!batchRunningRef.current) return;
    batchPausedRef.current = !batchPausedRef.current;
    const paused = batchPausedRef.current;
    setBatchProgress((prev) => (prev ? { ...prev, paused } : prev));
    showToast(paused ? 'Sẽ tạm dừng sau khi clip hiện tại hoàn tất...' : 'Đã tiếp tục hàng đợi kết xuất!');
  }, [showToast]);

  const handleToggleRecord = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const api = engine.getUpgradeStudioApi();
    backgroundRuntime.unlockKeepAliveFromGesture();

    if (recording || batchRunningRef.current) {
      if (batchRunningRef.current) {
        handleStopBatch();
      } else {
        api.stopSyncedRecording();
        backgroundRuntime.setExportActive(false);
        setRecording(false);
        setVideoProgress(null);
      }
      return;
    }

    const cfg = api.getVideoConfig();
    const totalBatch = Math.min(10000, Math.max(1, Math.round(cfg.batchCount || 1)));
    const isBatch = totalBatch > 1;

    if (!isBatch) {
      const started = api.startSyncedRecording({
        batchClipIndex: 1,
        batchTotal: 1,
        onProgress: (status) => setVideoProgress(status),
        onFinished: (blob, filename, status) => {
          setRecording(false);
          setVideoProgress(null);
          if (blob.size > 0) {
            void (async () => {
              if (exportedUrlTimerRef.current !== null) {
                window.clearTimeout(exportedUrlTimerRef.current);
                exportedUrlTimerRef.current = null;
              }
              setExportedVideo((prev) => {
                if (prev?.url) URL.revokeObjectURL(prev.url);
                return null;
              });
              const { savedDirect, url } = await saveBlobDirectOrDownload(blob, filename, false);
              const modeNote = `${status.framesEncoded} frames · ${status.targetFps} FPS`;
              if (url) {
                setExportedVideo({
                  url,
                  filename,
                  sizeMb: status.estimatedSizeMb,
                  detail: modeNote,
                });
                exportedUrlTimerRef.current = window.setTimeout(() => {
                  URL.revokeObjectURL(url);
                  setExportedVideo((prev) => (prev?.url === url ? null : prev));
                  exportedUrlTimerRef.current = null;
                }, 180_000);
              }
              setCareer((prev) => {
                const next = { ...prev, videosExported: prev.videosExported + 1 };
                saveCareerStats(next);
                return next;
              });
              showToast(
                savedDirect
                  ? `Đã ghi thẳng ${filename} (${status.estimatedSizeMb} MB) vào thư mục máy tính!`
                  : `Đã xuất ${filename} (${status.estimatedSizeMb} MB · ${modeNote})! Nếu chưa tự tải, bấm nút "Tải xuống ngay"!`,
              );
            })();
          }
        },
        onError: (msg) => {
          setRecording(false);
          setVideoProgress(null);
          showToast(msg);
        },
      });
      if (started) {
        setRecording(true);
        const st = api.getVideoStatus();
        setVideoProgress(st);
        showToast(
          `Đang kết xuất Offline (${st.resolutionLabel} · ${st.targetFps}fps · WebCodecs) — Vẫn chạy nền khi chuyển tab!`,
        );
      }
      return;
    }

    // Continuous batch auto-export queue (10 .. 10,000 clips) with unthrottled Worker clock
    batchStopRef.current = false;
    batchPausedRef.current = false;
    batchRunningRef.current = true;
    backgroundRuntime.setExportActive(true);
    batchStatsRef.current = { total: totalBatch, currentIndex: 0, completed: 0, failed: 0 };

    const scheduleNextClip = () => {
      batchTimerRef.current = null;
      if (batchStopRef.current || !batchRunningRef.current) {
        batchRunningRef.current = false;
        backgroundRuntime.setExportActive(false);
        setRecording(false);
        setVideoProgress(null);
        setBatchProgress(null);
        return;
      }
      if (batchPausedRef.current) {
        batchTimerRef.current = backgroundRuntime.scheduleTimeout(scheduleNextClip, 450);
        return;
      }
      const stats = batchStatsRef.current;
      if (stats.currentIndex >= stats.total) {
        batchRunningRef.current = false;
        backgroundRuntime.setExportActive(false);
        setRecording(false);
        setVideoProgress(null);
        setBatchProgress(null);
        showToast(
          `Hoàn tất hàng đợi! Đã xuất ${stats.completed.toLocaleString('vi-VN')}/${stats.total.toLocaleString('vi-VN')} clip (Lỗi: ${stats.failed}).`,
        );
        return;
      }

      const nextIdx = stats.currentIndex + 1;
      stats.currentIndex = nextIdx;
      const curEngine = engineRef.current;
      if (!curEngine) {
        batchRunningRef.current = false;
        backgroundRuntime.setExportActive(false);
        setRecording(false);
        setBatchProgress(null);
        return;
      }
      const curApi = curEngine.getUpgradeStudioApi();
      const autoDl = curApi.getVideoConfig().autoDownloadBatch;
      setBatchProgress({
        active: true,
        paused: false,
        currentIndex: nextIdx,
        total: stats.total,
        completed: stats.completed,
        failed: stats.failed,
      });

      const started = curApi.startSyncedRecording({
        batchClipIndex: nextIdx,
        batchTotal: stats.total,
        onProgress: (status) => setVideoProgress(status),
        onFinished: (blob, filename) => {
          setRecording(false);
          setVideoProgress(null);
          void (async () => {
            if (blob.size > 0) {
              stats.completed++;
              if (autoDl) {
                await saveBlobDirectOrDownload(blob, filename, true);
              }
              setCareer((prev) => {
                const next = { ...prev, videosExported: prev.videosExported + 1 };
                saveCareerStats(next);
                return next;
              });
            } else {
              stats.failed++;
            }
            setBatchProgress({
              active: !batchStopRef.current && stats.currentIndex < stats.total,
              paused: batchPausedRef.current,
              currentIndex: stats.currentIndex,
              total: stats.total,
              completed: stats.completed,
              failed: stats.failed,
              lastFilename: filename,
            });
            if (!batchStopRef.current) {
              // Unthrottled Worker cooldown between clips so 1K–10K runs reliably in background
              batchTimerRef.current = backgroundRuntime.scheduleTimeout(scheduleNextClip, 650);
            } else {
              backgroundRuntime.setExportActive(false);
            }
          })();
        },
        onError: (msg) => {
          setRecording(false);
          setVideoProgress(null);
          if (batchStopRef.current) return;
          stats.failed++;
          showToast(`Clip #${nextIdx} lỗi: ${msg} — tiếp tục clip kế...`);
          setBatchProgress({
            active: true,
            paused: batchPausedRef.current,
            currentIndex: stats.currentIndex,
            total: stats.total,
            completed: stats.completed,
            failed: stats.failed,
          });
          batchTimerRef.current = backgroundRuntime.scheduleTimeout(scheduleNextClip, 900);
        },
      });
      if (started) {
        setRecording(true);
        setVideoProgress(curApi.getVideoStatus());
      } else {
        stats.failed++;
        batchTimerRef.current = backgroundRuntime.scheduleTimeout(scheduleNextClip, 800);
      }
    };

    showToast(
      `Bắt đầu hàng đợi chạy nền ${totalBatch.toLocaleString('vi-VN')} clip${backgroundRuntime.hasOutputDirectory() ? ' (ghi thẳng thư mục máy tính)' : ''}!`,
    );
    scheduleNextClip();
  }, [recording, handleStopBatch, saveBlobDirectOrDownload, showToast]);

  const handleSetCameraMode = useCallback(
    (mode: CameraMode) => {
      engineRef.current?.setCameraMode(mode);
      const labels: Record<CameraMode, string> = {
        manual: 'Góc Quay Tự Do (Kéo chuột)',
        hotspot: 'Đạo Diễn Điểm Nóng — Tự nhảy tới nơi đánh khốc liệt nhất',
        character: 'Góc Quay Theo Từng Nhân Vật — Nhấn [ hoặc ] để đổi tướng',
        multistream: 'Chế Độ 10 Luồng Song Song (5×2) — Sẵn sàng quay video!',
      };
      showToast(labels[mode]);
    },
    [showToast],
  );

  const handleUpdateAppearance = useCallback((patch: Partial<HeroAppearance>) => {
    setAppearance((prev) => {
      const next = { ...prev, ...patch };
      engineRef.current?.setHeroAppearance(next);
      return next;
    });
  }, []);

  const handleEquipItem = useCallback(
    (item: InventoryItem) => {
      if (!item.applyKey) return;
      const { slot, value, primaryColor, accentColor } = item.applyKey;
      setInventory((prev) => {
        const next = prev.map((it) => {
          if (it.category === item.category) {
            return { ...it, equipped: it.id === item.id };
          }
          return it;
        });
        engineRef.current?.syncExternalInventoryToSave(next);
        if (engineRef.current) setRpgSave({ ...engineRef.current.getRpgSaveState() });
        return next;
      });
      handleUpdateAppearance({
        [slot]: value,
        ...(primaryColor ? { primaryColor } : {}),
        ...(accentColor ? { accentColor } : {}),
      } as Partial<HeroAppearance>);
      showToast(`Đã trang bị: ${item.name}`);
    },
    [handleUpdateAppearance, showToast],
  );

  const handleUseConsumable = useCallback(
    (item: InventoryItem) => {
      if (item.quantity <= 0) return;
      const kind = item.id === 'pot-hp' ? 'hp' : 'mp';
      const used = engineRef.current?.usePotion(kind);
      if (!used) {
        showToast(kind === 'hp' ? 'Sinh lực đã đầy' : 'Năng lượng đã đầy');
        return;
      }
      setInventory((prev) => {
        const next = prev.map((it) =>
          it.id === item.id ? { ...it, quantity: Math.max(0, it.quantity - 1) } : it,
        );
        engineRef.current?.syncExternalInventoryToSave(next);
        if (engineRef.current) setRpgSave({ ...engineRef.current.getRpgSaveState() });
        return next;
      });
    },
    [showToast],
  );

  const handleClaimQuest = useCallback(
    (questId: string) => {
      const q = quests.find((item) => item.id === questId);
      if (!q || !q.completed || q.claimed) return;
      setQuests((prev) => prev.map((item) => (item.id === questId ? { ...item, claimed: true } : item)));
      engineRef.current?.audio.playUiSfx('quest_claim');
      showToast(`Hoàn thành nhiệm vụ "${q.title}" (+${q.rewardXp} XP · +${q.rewardGold} Vàng)`);
    },
    [quests, showToast],
  );

  const handleSelectCharacter = useCallback(
    (charId: string) => {
      engineRef.current?.switchCharacter(charId);
      const found = CHARACTER_DATABASE.find((c) => c.id === charId);
      if (found) showToast(`Đã xuất trận với ${found.name} (${found.charClass})`);
    },
    [showToast],
  );

  const handleSelectMap = useCallback(
    (mapId: BattlefieldMapId) => {
      engineRef.current?.switchMap(mapId);
      if (engineRef.current) setSceneNodes(engineRef.current.getSceneSummary());
      showToast(`Đã chuyển đại lục chiến trường mới`);
    },
    [showToast],
  );

  const activeQuestCount = useMemo(() => quests.filter((q) => !q.claimed).length, [quests]);
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const mpPct = Math.max(0, Math.min(100, (hud.mp / Math.max(1, hud.maxMp)) * 100));
  const stamPct = Math.max(0, Math.min(100, (hud.stamina / Math.max(1, hud.maxStamina)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));
  const bossPct = Math.max(0, Math.min(100, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100));
  const targetPct = hud.targetFrame
    ? Math.max(0, Math.min(100, (hud.targetFrame.hp / Math.max(1, hud.targetFrame.maxHp)) * 100))
    : 0;
  const playerEvo = getEvolutionTier(hud.playerEvolutionTier ?? 1);

  const hpPotCount = inventory.find((i) => i.id === 'pot-hp')?.quantity ?? 0;
  const mpPotCount = inventory.find((i) => i.id === 'pot-mp')?.quantity ?? 0;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b0e14]">
      <div className="sr-only" aria-live="polite">
        {ariaAnnouncement}
      </div>
      <div ref={mountRef} className="w-full h-full cursor-crosshair" />

      {/* Subtle High-Speed Peripheral Motion Vignette */}
      {hud.motionBlurStrength > 0.06 && hud.cameraMode !== 'multistream' && (
        <div
          className="pointer-events-none fixed inset-0 z-10 transition-opacity duration-150"
          style={{
            opacity: hud.motionBlurStrength * 0.34,
            background:
              'radial-gradient(ellipse at center, transparent 54%, rgba(56, 189, 248, 0.22) 86%, rgba(14, 165, 233, 0.45) 100%)',
          }}
        />
      )}

      {webglLost && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0b0e14] p-6 text-center">
          <h2 className="font-display text-2xl font-bold text-[#f3d58a]">Kết nối đồ họa WebGL tạm gián đoạn</h2>
          <p className="text-sm text-[#b9aa8a] mt-2 max-w-md">
            Trình duyệt đã tạm dừng ngữ cảnh GPU. Hãy tải lại trang để khôi phục thế giới 3D.
          </p>
        </div>
      )}

      {/* 10-Stream Split-Screen Grid (5 columns x 2 rows) */}
      {engineBootState === 'ready' && !titleScreenOpen && hud.cameraMode === 'multistream' && (
        <div className="pointer-events-none fixed inset-0 z-10 grid grid-cols-5 grid-rows-2">
          {hud.streamSlots.map((slot) => (
            <div
              key={slot.fighterId}
              className="relative border border-[#c8a55b]/55 flex flex-col justify-between p-2"
            >
              <div className="flex items-start justify-between gap-1">
                <div className="bg-[#0e0b08]/85 border border-[#8a7243]/60 rounded px-1.5 py-0.5 max-w-[78%]">
                  <div className="flex items-center gap-1">
                    <span
                      className={`text-[9px] font-bold px-1 rounded ${
                        slot.team === 'teamA' ? 'bg-sky-500/30 text-sky-200' : 'bg-rose-500/30 text-rose-200'
                      }`}
                    >
                      #{slot.index}
                    </span>
                    <span className="text-[11px] font-bold text-[#f3d58a] truncate">{slot.name}</span>
                  </div>
                  <div className="text-[9px] text-[#cbb88f] truncate">
                    {slot.charClass}
                    {slot.evolutionTier ? ` · Bậc ${slot.evolutionTier} ${slot.rankName || ''}` : ''}
                  </div>
                </div>

                <button
                  onClick={() => engineRef.current?.focusFighterById(slot.fighterId)}
                  className="pointer-events-auto px-1.5 py-0.5 rounded bg-[#1d1710]/90 hover:bg-[#312619] border border-[#c8a55b]/70 text-[9px] font-bold text-[#f3d58a]"
                  title="Phóng to góc quay nhân vật này"
                >
                  Zoom
                </button>
              </div>

              <div className="flex items-center justify-between gap-1.5 bg-[#0e0b08]/85 border border-[#8a7243]/50 rounded px-1.5 py-1">
                <div className="w-16 h-1.5 rounded-sm bg-[#1f1712] overflow-hidden shrink-0">
                  <div
                    className={`h-full ${slot.team === 'teamA' ? 'bg-sky-400' : 'bg-rose-500'}`}
                    style={{ width: `${slot.hpPct}%` }}
                  />
                </div>
                <span className="text-[9px] text-[#efe6cf] truncate">{slot.activeSkill}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Projected 3D Overhead Rank Tags & Floating Damage Numbers */}
      {engineBootState === 'ready' && !titleScreenOpen && hud.cameraMode !== 'multistream' && (
        <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
          {hud.overheadTags?.map((tag) => (
            <div
              key={tag.id}
              className="absolute -translate-x-1/2 -translate-y-full flex flex-col items-center select-none whitespace-nowrap"
              style={{ left: tag.x, top: tag.y }}
            >
              <div
                className="flex items-center gap-1 px-1.5 py-[1px] rounded bg-[#0c0a08]/85 border text-[9px] leading-tight shadow"
                style={{ borderColor: tag.isPlayer ? '#fde047' : tag.badgeColor }}
              >
                <span className="font-bold uppercase tracking-tight" style={{ color: tag.badgeColor }}>
                  Bậc {tag.tier} · {tag.rankName}
                </span>
                <span
                  className={`font-semibold max-w-[92px] truncate ${
                    tag.isPlayer ? 'text-[#fef08a]' : tag.team === 'teamA' ? 'text-sky-200' : 'text-rose-200'
                  }`}
                >
                  {tag.name}
                </span>
              </div>
            </div>
          ))}
          {floatingDmgs.map((d) => {
            const bloodCls =
              d.kind === 'crit'
                ? 'dmg-blood-crit'
                : d.kind === 'magic'
                  ? 'dmg-blood-magic'
                  : d.kind === 'heal'
                    ? 'dmg-blood-heal'
                    : d.kind === 'playerHit'
                      ? 'dmg-blood-boss'
                      : 'dmg-blood-normal';
            return (
              <div
                key={d.id}
                className={`absolute dmg-pop-blood select-none ${bloodCls}`}
                style={{ left: d.x, top: d.y - 34 }}
              >
                {d.amount}
              </div>
            );
          })}
        </div>
      )}

      {/* Main HUD (Hidden cleanly in Zen mode [H] for clean video recording) */}
      {!dockCollapsed && (
        <>
          {/* Top-Left Silkroad Bronze-Gold Player Frame & 5-Orb Berserk Gauge */}
          <div
            className="pointer-events-none fixed top-3.5 left-3.5 z-20 w-[336px] sro-panel rounded-lg p-3"
            style={{ transform: `scale(${webSettings.hudScale})`, transformOrigin: 'top left' }}
          >
            <div className="flex items-start gap-2.5">
              <div className="shrink-0 w-10 h-10 rounded-full border-2 border-[#c8a55b] bg-[#1a140d] flex flex-col items-center justify-center shadow-inner">
                <span className="text-[9px] leading-none text-[#b9aa8a]">Cấp</span>
                <span className="font-mono-tabular text-sm font-bold leading-tight text-[#f3d58a]">{hud.level}</span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-display font-bold text-sm text-[#f3d58a] truncate">{hud.characterName}</span>
                    <span
                      className="px-1.5 py-0.5 rounded bg-[#14100b]/90 border text-[9px] font-bold shrink-0"
                      style={{ borderColor: playerEvo.badgeColor, color: playerEvo.badgeColor }}
                    >
                      Bậc {playerEvo.tier} · {playerEvo.nameVi}
                    </span>
                    {hud.playerImmortal && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-300/70 text-[9px] font-extrabold text-amber-200 shrink-0">
                        BẤT TỬ
                      </span>
                    )}
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[#efe6cf] shrink-0">
                    {hud.gold}V · {hud.rpgEssence}TH
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#cbb88f] mt-0.5">
                  <span className="truncate">
                    {hud.characterClass} · {hud.mapName}
                  </span>
                  <span className="font-mono-tabular text-[10px] text-amber-200/90 shrink-0">{hud.aiState}</span>
                </div>
              </div>
            </div>

            {/* 5-Orb Silkroad Berserk (Hwan) Gauge */}
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5" aria-label={`Nộ khí ${hud.berserkOrbs}/5`}>
                <span className="text-[10px] font-semibold text-[#d5c39c] mr-0.5">Hồn Nộ</span>
                {[0, 1, 2, 3, 4].map((orbIdx) => {
                  const lit = hud.berserkActive || orbIdx < hud.berserkOrbs;
                  return (
                    <span
                      key={orbIdx}
                      className={`inline-block w-3.5 h-3.5 rounded-full border transition-colors ${
                        lit ? 'sro-orb-lit' : 'bg-[#0f0c09] border-[#6b5835]'
                      }`}
                    />
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  const ok = engineRef.current?.activateBerserk();
                  if (ok) {
                    showToast('CUỒNG NỘ BÙNG NỔ! Sát thương +35% · Tốc độ +22% trong 12s');
                  } else if (!hud.berserkActive) {
                    showToast(`Cần đủ 5 ngọc Hồn Nộ để kích hoạt [Tab] (hiện có ${hud.berserkOrbs}/5)`);
                  }
                }}
                className={`pointer-events-auto inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold transition-colors whitespace-nowrap ${
                  hud.berserkActive
                    ? 'border-amber-300 bg-amber-600 text-white'
                    : hud.berserkOrbs >= 5
                      ? 'border-[#f3d58a] bg-[#8f291c] hover:bg-[#b23222] text-[#fff2cc]'
                      : 'border-[#6b5835]/70 bg-[#1a1510] text-[#9f8f70] hover:text-[#d5c39c]'
                }`}
              >
                <Flame className="w-3 h-3" />
                {hud.berserkActive
                  ? `Cuồng Nộ ${hud.berserkRemaining}s`
                  : hud.berserkOrbs >= 5
                    ? 'Kích Cuồng Nộ [Tab]'
                    : 'Cuồng Nộ [Tab]'}
              </button>
            </div>

            {/* Silkroad Crimson HP / Sapphire MP / Stamina Grooves */}
            <div className="mt-2.5 space-y-1.5">
              <div>
                <div className="flex justify-between text-[11px] font-mono-tabular text-[#efe6cf] mb-0.5">
                  <span>Sinh lực (+{formatCombatStat(hud.regenPerSec)}/s)</span>
                  <span>
                    {formatCombatStat(hud.hp)} / {formatCombatStat(hud.maxHp)}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-sm sro-groove overflow-hidden">
                  <div className="h-full sro-hp-fill transition-all duration-150" style={{ width: `${hpPct}%` }} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="flex justify-between text-[10px] font-mono-tabular text-[#c8d8ef] mb-0.5">
                    <span>Nội lực</span>
                    <span>
                      {hud.mp}/{hud.maxMp}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-sm sro-groove overflow-hidden">
                    <div className="h-full sro-mp-fill transition-all duration-150" style={{ width: `${mpPct}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[10px] font-mono-tabular text-[#e5cf9b] mb-0.5">
                    <span>Thể lực</span>
                    <span>{hud.stamina}</span>
                  </div>
                  <div className="h-2 w-full rounded-sm sro-groove overflow-hidden">
                    <div className="h-full sro-stam-fill transition-all duration-150" style={{ width: `${stamPct}%` }} />
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-2 pt-2 border-t border-[#8a7243]/35 space-y-1 text-[11px]">
              <div className="flex items-center justify-between text-[#cbb88f]">
                <span>Tuyệt chiêu ({hud.totalSkillsPerHero} kỹ năng):</span>
                <span className="font-semibold text-[#f3d58a] truncate max-w-[165px]">{hud.activeSkillName}</span>
              </div>
              <div className="flex items-center justify-between font-mono-tabular text-[#d9ccb2]">
                <span>
                  {hud.activeFighterCount} Tướng ({hud.aliveTeamA}v{hud.aliveTeamB}) · {hud.legionSoldierCount} Quân Đoàn
                </span>
                <span className="text-rose-300">
                  Đợt {hud.invasionWave} · {hud.aliveMonsters} Quái
                </span>
              </div>
              <div className="flex items-center justify-between font-mono-tabular text-[#a99a7c]">
                <span>ATK {formatCombatStat(hud.attackPower)} · Đại lục 7km</span>
                <span
                  className={`font-bold ${
                    (hud.capacityFps ?? 285) >= 200
                      ? 'text-emerald-300'
                      : (hud.capacityFps ?? 285) >= 120
                        ? 'text-amber-300'
                        : 'text-rose-300'
                  }`}
                  title="Display FPS thực từ trình duyệt · Engine Cap FPS đo từ CPU+GL frame time · 1% Low thực tế"
                >
                  {hud.fps} FPS · ~{hud.capacityFps ?? 285} cap ({hud.frameTimeMs ?? 3.5}ms)
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-0.5 font-mono-tabular text-[10px]">
                <span className="text-[#9e8f72]">
                  1% Low <span className="text-[#e8dcc0] font-semibold">{hud.low1PctFps ?? hud.fps}</span> · P99{' '}
                  <span className="text-[#e8dcc0] font-semibold">{hud.frameP99Ms ?? hud.frameTimeMs ?? 3.5}ms</span>
                  {turbo200Fps && (hud.turboRenderScale ?? 1) < 0.99
                    ? ` · Scale ${Math.round((hud.turboRenderScale ?? 1) * 100)}%`
                    : ''}
                </span>
                <button
                  type="button"
                  onClick={handleToggleTurbo200}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-bold transition-colors ${
                    turbo200Fps
                      ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200 hover:bg-emerald-500/30'
                      : 'bg-[#1c1610] border-[#8a7243]/50 text-[#e8d5ab] hover:border-amber-400/60 hover:text-amber-200'
                  }`}
                  title="Bật chế độ Turbo 200 FPS: bỏ qua đa lớp EffectComposer/Bloom, bật bộ điều tốc động <5ms/frame, tối ưu bóng & nước, giữ nguyên toàn bộ cơ chế đánh/di chuyển"
                >
                  <Zap className={`w-2.5 h-2.5 ${turbo200Fps ? 'text-emerald-300' : 'text-amber-300'}`} />
                  {turbo200Fps ? 'Turbo 200: BẬT' : 'Turbo 200'}
                </button>
              </div>
            </div>
          </div>

          {/* Top-Center: Combat Camera Director + Video Recorder + Target/Boss Plate */}
          <div className="pointer-events-none fixed top-3.5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 max-w-[46vw]">
            <div className="pointer-events-auto sro-panel rounded-lg px-2 py-1.5 flex flex-wrap items-center justify-center gap-1">
              <button
                onClick={() => handleSetCameraMode('manual')}
                className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                  hud.cameraMode === 'manual'
                    ? 'bg-[#c8a55b] text-[#140f09]'
                    : 'bg-[#1c1610] text-[#d5c39c] hover:bg-[#2a2117]'
                }`}
              >
                Tự Do
              </button>
              <button
                onClick={() => handleSetCameraMode('hotspot')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                  hud.cameraMode === 'hotspot'
                    ? 'bg-orange-500 text-slate-950'
                    : 'bg-[#1c1610] text-[#d5c39c] hover:bg-[#2a2117]'
                }`}
              >
                <Flame className="w-3 h-3" /> Điểm Nóng [C]
              </button>

              <div className="inline-flex items-center rounded bg-[#1c1610] border border-[#8a7243]/50 overflow-hidden">
                <button
                  onClick={() => engineRef.current?.cycleCameraTarget(-1)}
                  className="px-1.5 py-1 hover:bg-[#2a2117] text-[#f3d58a]"
                  title="Tướng trước ["
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleSetCameraMode('character')}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold transition-colors ${
                    hud.cameraMode === 'character'
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-[#d5c39c] hover:bg-[#2a2117]'
                  }`}
                >
                  <Camera className="w-3 h-3" /> Góc Tướng
                </button>
                <button
                  onClick={() => engineRef.current?.cycleCameraTarget(1)}
                  className="px-1.5 py-1 hover:bg-[#2a2117] text-[#f3d58a]"
                  title="Tướng tiếp ]"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                onClick={() => handleSetCameraMode(hud.cameraMode === 'multistream' ? 'manual' : 'multistream')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-bold transition-colors ${
                  hud.cameraMode === 'multistream'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-[#1c1610] text-[#f3d58a] hover:bg-[#2a2117]'
                }`}
              >
                <Grid className="w-3 h-3" /> 10 Luồng [M]
              </button>

              <button
                onClick={handleToggleRecord}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold transition-colors ${
                  recording
                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                    : 'bg-[#2a1513] hover:bg-[#3f1e1a] border border-rose-500/50 text-rose-200'
                }`}
              >
                {recording ? (
                  <>
                    <Square className="w-3 h-3 fill-current" />
                    <span className="font-mono-tabular">
                      {`Xuất ${videoProgress?.progressPct ?? 0}%`}
                    </span>
                  </>
                ) : (
                  <>
                    <Video className="w-3 h-3" /> Xuất Video
                  </>
                )}
              </button>
            </div>

            {/* 10-Angle Camera Selector & Weather Switcher */}
            <div className="pointer-events-auto sro-panel rounded-lg px-2 py-1 flex flex-wrap items-center justify-center gap-1">
              <span className="text-[10px] font-semibold text-[#cbb88f] mr-0.5">Góc [N]:</span>
              {CAMERA_ANGLE_OPTIONS.map((ang) => (
                <button
                  key={ang.id}
                  onClick={() => engineRef.current?.setCameraAngle(ang.id)}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                    hud.cameraAngle === ang.id
                      ? 'bg-[#c8a55b] text-[#140f09]'
                      : 'bg-[#1a1510] text-[#b9aa8a] hover:bg-[#2a2117] hover:text-[#f3d58a]'
                  }`}
                >
                  {ang.label}
                </button>
              ))}
              <button
                onClick={() => engineRef.current?.cycleWeather()}
                className="ml-1 px-2 py-0.5 rounded bg-[#182232] hover:bg-[#223047] border border-sky-400/40 text-[10px] font-semibold text-sky-200"
                title="Đổi thời tiết [V]"
              >
                Thời tiết [V]: {WEATHER_LABELS[hud.weather]}
              </button>
              {hud.slowMoActive && (
                <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-extrabold">
                  SLOW-MO
                </span>
              )}
              <button
                onClick={() => engineRef.current?.triggerSkyLineupCutscene()}
                className="px-2 py-0.5 rounded bg-[#182232] hover:bg-[#223047] border border-amber-400/50 text-[10px] font-bold text-amber-200"
                title="Dàn đội hình 2 hàng trên không 30m trước khi giao chiến"
              >
                Dàn Hàng 30m
              </button>
              <button
                onClick={() => engineRef.current?.triggerHighGroundAmbushCutscene()}
                className="px-2 py-0.5 rounded bg-[#2a1522] hover:bg-[#3e1e32] border border-rose-400/50 text-[10px] font-bold text-rose-200"
                title="Đứng trên cao quan sát & thoại điện ảnh trước khi lao xuống"
              >
                Đứng Cao Phục Kích
              </button>
            </div>

            {hud.battlefieldHazardWarning && (
              <div className="sro-panel rounded-md px-3.5 py-1 border border-rose-400/80 bg-[#321014]/95 text-xs font-extrabold text-rose-200">
                {hud.battlefieldHazardWarning}
              </div>
            )}

            {(hud.cameraMode === 'hotspot' || hud.cameraMode === 'character') && (
              <div className="sro-panel rounded px-3 py-1 flex items-center gap-2 text-[11px]">
                <CircleDot className="w-3 h-3 text-amber-400 shrink-0" />
                <span className="font-bold text-[#f3d58a] truncate max-w-[160px]">{hud.camFocusName}</span>
                <span className="text-[#cbb88f] truncate max-w-[200px]">· {hud.camAngleLabel}</span>
                {hud.cameraMode === 'hotspot' && (
                  <span className="font-mono-tabular text-[10px] text-orange-300 shrink-0">
                    Nhiệt {hud.camHotspotHeat}
                  </span>
                )}
              </div>
            )}

            {hud.storyMission && !hud.activeScenario && (
              <div className="pointer-events-auto w-[min(450px,86vw)] sro-panel rounded-lg px-3.5 py-2 border border-sky-400/55">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-sky-300 truncate">
                    {hud.storyMission.id} · {hud.storyMission.title}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono-tabular text-[10px] text-amber-300">
                      {hud.storyMission.completedCount}/200
                    </span>
                    <button
                      onClick={() => engineRef.current?.startStoryMission(hud.storyMission!.id)}
                      className="px-2 py-0.5 rounded bg-sky-500/85 hover:bg-sky-400 text-slate-950 text-[10px] font-bold"
                    >
                      Tới Mục Tiêu
                    </button>
                  </div>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-200 truncate">
                  {hud.storyMission.objectiveText} ({hud.storyMission.progress}/{hud.storyMission.required})
                </div>
              </div>
            )}

            {hud.activeScenario && (
              <div className="pointer-events-auto w-[min(450px,86vw)] sro-panel rounded-lg px-3.5 py-2 border border-amber-400/60">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-amber-300 truncate">
                    {hud.activeScenario.id} · {hud.activeScenario.objectiveLabel}
                  </span>
                  <div className="flex items-center gap-2 shrink-0 font-mono-tabular text-[11px] text-slate-200">
                    <span>{hud.activeScenario.progressPct}%</span>
                    <span>{hud.activeScenario.timeRemainingSec}s</span>
                    <button
                      onClick={() => engineRef.current?.stopScenario()}
                      className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-rose-500/30 text-[10px]"
                    >
                      Rời
                    </button>
                  </div>
                </div>
                <div className="mt-1 text-[11px] font-semibold text-sky-200 truncate">
                  Nhiệm vụ {hud.activeScenario.missionIndex ?? 1}/{hud.activeScenario.missionsTotal ?? 200}:{' '}
                  {hud.activeScenario.missionTitle || hud.activeScenario.objectiveLabel}
                </div>
                <div className="mt-1 h-1.5 w-full rounded-sm bg-[#161c28] overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all duration-150"
                    style={{ width: `${hud.activeScenario.progressPct}%` }}
                  />
                </div>
                {hud.activeScenario.wallActive && (
                  <div className="mt-1.5 rounded bg-[#241214]/90 border border-rose-400/55 px-2 py-1">
                    <div className="flex items-center justify-between text-[10px] font-bold text-rose-200">
                      <span>{hud.activeScenario.wallName || 'Tường Thành Cổ'} — Phá để gọi Boss!</span>
                      <span className="font-mono-tabular">
                        {Math.round(hud.activeScenario.wallHp).toLocaleString('vi-VN')} /{' '}
                        {Math.round(hud.activeScenario.wallMaxHp).toLocaleString('vi-VN')}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full rounded-sm bg-[#110a0b] overflow-hidden">
                      <div
                        className="h-full bg-rose-500 transition-all duration-150"
                        style={{
                          width: `${Math.max(0, Math.min(100, (hud.activeScenario.wallHp / Math.max(1, hud.activeScenario.wallMaxHp)) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
                <div className="mt-1 flex items-center justify-between text-[10px] text-slate-300">
                  <span>Di chuyển: {hud.activeScenario.movementModeLabel}</span>
                  <span className={hud.activeScenario.twistTriggered ? 'text-rose-300 font-bold' : 'text-slate-400'}>
                    {hud.activeScenario.twistTriggered
                      ? `Đang kích hoạt: ${hud.activeScenario.twistLabel}`
                      : `Biến cố: ${hud.activeScenario.twistLabel}`}
                  </span>
                </div>
              </div>
            )}

            {hud.boss.active ? (
              <div className="w-[min(440px,86vw)] sro-panel rounded-lg px-4 py-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="px-1.5 py-0.5 rounded bg-[#7c1d13] border border-[#f3d58a]/60 text-[10px] font-bold text-[#f3d58a] shrink-0">
                      PHASE {hud.boss.phase}/3
                    </span>
                    <span className="font-display text-sm font-bold text-[#f3d58a] truncate">{hud.boss.name}</span>
                  </div>
                  <span className="text-[11px] text-[#cbb88f] truncate max-w-[190px]">
                    {hud.boss.phaseTitle || hud.boss.title}
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 w-full rounded-sm sro-groove overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${
                      hud.boss.phase === 3
                        ? 'bg-fuchsia-500'
                        : hud.boss.phase === 2
                          ? 'bg-red-500'
                          : 'sro-hp-fill'
                    }`}
                    style={{ width: `${bossPct}%` }}
                  />
                </div>
                <div className="mt-1 flex justify-between text-[11px] font-mono-tabular text-[#cbb88f]">
                  <span>
                    {formatCombatStat(hud.boss.hp)} / {formatCombatStat(hud.boss.maxHp)}
                  </span>
                  <span>
                    {hud.boss.category ? `${hud.boss.category} · ` : ''}
                    {Math.round(bossPct)}%
                  </span>
                </div>
              </div>
            ) : (
              hud.targetFrame && (
                <div className="w-[min(320px,78vw)] sro-panel rounded-lg px-3.5 py-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[10px] font-bold shrink-0 ${
                          hud.targetFrame.kind === 'boss'
                            ? 'bg-[#7c1d13] border-[#f3d58a]/70 text-[#f3d58a]'
                            : hud.targetFrame.kind === 'rival'
                              ? 'bg-[#5c1623] border-rose-400/50 text-rose-200'
                              : 'bg-[#4f2810] border-amber-400/50 text-amber-200'
                        }`}
                      >
                        {hud.targetFrame.kind === 'boss'
                          ? 'TRÙM'
                          : hud.targetFrame.kind === 'rival'
                            ? 'ĐỐI THỦ'
                            : 'QUÁI'}
                      </span>
                      <span className="font-display text-xs font-bold text-[#f3d58a] truncate">
                        {hud.targetFrame.name}
                      </span>
                      {hud.targetFrame.evolutionTier && (
                        <span
                          className="px-1 py-0.5 rounded bg-[#14100b]/90 border text-[9px] font-bold shrink-0"
                          style={{
                            borderColor: hud.targetFrame.rankColor || '#c8a55b',
                            color: hud.targetFrame.rankColor || '#f3d58a',
                          }}
                        >
                          Bậc {hud.targetFrame.evolutionTier} · {hud.targetFrame.rankName}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-[#b9aa8a] shrink-0">{hud.targetFrame.subtitle}</span>
                  </div>
                  <div className="mt-1 h-2 w-full rounded-sm sro-groove overflow-hidden">
                    <div className="h-full sro-hp-fill transition-all duration-150" style={{ width: `${targetPct}%` }} />
                  </div>
                  <div className="mt-0.5 flex justify-between text-[10px] font-mono-tabular text-[#cbb88f]">
                    <span>
                      {formatCombatStat(hud.targetFrame.hp)} / {formatCombatStat(hud.targetFrame.maxHp)}
                    </span>
                    <span>{Math.round(targetPct)}%</span>
                  </div>
                </div>
              )
            )}
          </div>

          {/* Top-Right Bronze Utility Bar + Circular Radar Minimap */}
          <div className="pointer-events-none fixed top-3.5 right-3.5 z-20 flex flex-col items-end gap-2.5 max-w-[30vw]">
            <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
              <button
                onClick={() => {
                  const next = !hud.autoBattle;
                  engineRef.current?.setAutoBattle(next);
                  showToast(next ? 'Auto Battle: ĐÃ BẬT — Nhân vật tự chiến đấu!' : 'Auto Battle: ĐÃ TẮT — Điều khiển thủ công');
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-bold transition-colors whitespace-nowrap ${
                  hud.autoBattle
                    ? 'border-emerald-300 bg-emerald-600 text-white'
                    : 'border-[#8a7243] bg-[#181410]/95 hover:bg-[#272018] text-[#efe6cf]'
                }`}
              >
                <Bot className="w-3.5 h-3.5" /> Auto [B]: {hud.autoBattle ? 'BẬT' : 'TẮT'}
              </button>

              <button
                onClick={() => {
                  const next = !hud.playerImmortal;
                  engineRef.current?.setPlayerImmortal(next);
                  showToast(
                    next
                      ? 'Bất Tử: ĐÃ BẬT — Nhân vật chính không thể gục ngã!'
                      : 'Bất Tử: ĐÃ TẮT — Chế độ sinh tử bình thường',
                  );
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-bold transition-colors whitespace-nowrap ${
                  hud.playerImmortal
                    ? 'border-amber-300 bg-[#6e4611] hover:bg-[#825416] text-amber-100'
                    : 'border-[#8a7243] bg-[#181410]/95 hover:bg-[#272018] text-[#efe6cf]'
                }`}
              >
                <Shield className="w-3.5 h-3.5" /> Bất Tử [I]: {hud.playerImmortal ? 'BẬT' : 'TẮT'}
              </button>

              <button
                onClick={() => setOpenModal((m) => (m === 'skills' ? 'none' : 'skills'))}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-amber-400/70 bg-[#2a1d0f]/95 hover:bg-[#3a2815] text-xs font-bold text-[#f3d58a] transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" /> Kỹ Năng ({hud.totalSkillsPerHero}+) [K]
              </button>

              <button
                onClick={() => setOpenModal((m) => (m === 'movement' ? 'none' : 'movement'))}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-sky-400/70 bg-[#0f1f2e]/95 hover:bg-[#173047] text-xs font-bold text-sky-200 transition-colors whitespace-nowrap"
              >
                <Wind className="w-3.5 h-3.5 text-sky-300" /> Thần Hành 200+ [L]
              </button>

              <button
                onClick={() => setOpenModal((m) => (m === 'roster' ? 'none' : 'roster'))}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#8a7243] bg-[#181410]/95 hover:bg-[#272018] text-xs font-semibold text-[#f3d58a] transition-colors whitespace-nowrap"
              >
                <Users className="w-3.5 h-3.5 text-[#f3d58a]" /> 5.000 Tướng
              </button>

              <button
                onClick={() => setOpenModal((m) => (m === 'bosses' ? 'none' : 'bosses'))}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-rose-500/70 bg-[#2a1216]/95 hover:bg-[#3f1920] text-xs font-bold text-rose-200 transition-colors whitespace-nowrap"
              >
                <Crown className="w-3.5 h-3.5 text-rose-400" /> 1.000 Boss ({hud.defeatedBossCount})
              </button>

              <button
                onClick={() => setOpenModal((m) => (m === 'scenarios' ? 'none' : 'scenarios'))}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-amber-400/70 bg-[#2a2010]/95 hover:bg-[#3d2e17] text-xs font-bold text-amber-200 transition-colors whitespace-nowrap"
              >
                <Flag className="w-3.5 h-3.5 text-amber-400" /> 1.000 Kịch Bản ({hud.completedScenarioCount})
              </button>

              <button
                onClick={() => setOpenModal((m) => (m === 'maps' ? 'none' : 'maps'))}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#8a7243] bg-[#181410]/95 hover:bg-[#272018] text-xs font-semibold text-[#efe6cf] transition-colors whitespace-nowrap"
              >
                <MapIcon className="w-3.5 h-3.5 text-amber-300" /> 10 Đại Lục
              </button>

              <button
                onClick={() => {
                  engineRef.current?.triggerInvasionWave();
                  showToast('Cảnh báo: Đợt Quái Vật Mới đang đổ bộ khắp 5 chiến khu!');
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-rose-500/60 bg-[#2a1210]/95 hover:bg-[#3f1916] text-xs font-semibold text-rose-200 transition-colors whitespace-nowrap"
              >
                <Skull className="w-3.5 h-3.5 text-rose-400" /> Gọi Quái [G]
              </button>

              <button
                onClick={() => setOpenModal((m) => (m === 'gear' ? 'none' : 'gear'))}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#8a7243]/80 bg-[#181410]/95 hover:bg-[#272018] text-xs font-semibold text-[#efe6cf] transition-colors whitespace-nowrap"
              >
                <Shield className="w-3.5 h-3.5 text-sky-400" /> Trang Bị
              </button>
              <button
                onClick={() => setOpenModal((m) => (m === 'quests' ? 'none' : 'quests'))}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#8a7243]/80 bg-[#181410]/95 hover:bg-[#272018] text-xs font-semibold text-[#efe6cf] transition-colors whitespace-nowrap"
              >
                <ScrollText className="w-3.5 h-3.5 text-amber-300" /> Nhiệm Vụ ({activeQuestCount})
              </button>
              <button
                onClick={() => {
                  if (engineRef.current) setSceneNodes(engineRef.current.getSceneSummary());
                  setOpenModal((m) => (m === 'inspector' ? 'none' : 'inspector'));
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#8a7243]/80 bg-[#181410]/95 hover:bg-[#272018] text-xs font-semibold text-[#efe6cf] transition-colors whitespace-nowrap"
              >
                <Cpu className="w-3.5 h-3.5 text-emerald-400" /> Kiến Trúc
              </button>
              <button
                onClick={() => {
                  engineRef.current?.unlockAudio();
                  setOpenModal((m) => (m === 'studio' ? 'none' : 'studio'));
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-emerald-400/70 bg-[#10261c]/95 hover:bg-[#173628] text-xs font-bold text-emerald-200 transition-colors whitespace-nowrap"
              >
                <Activity className="w-3.5 h-3.5 text-emerald-300" /> AAA Studio
              </button>
              <button
                onClick={() => {
                  engineRef.current?.unlockAudio();
                  engineRef.current?.audio.playUiSfx('tab');
                  if (engineRef.current) setAudioSettings(engineRef.current.getAudioSettings());
                  setOpenModal((m) => (m === 'audio' ? 'none' : 'audio'));
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#8a7243]/80 bg-[#181410]/95 hover:bg-[#272018] text-xs font-semibold text-[#efe6cf] transition-colors whitespace-nowrap"
                title={`Âm thanh: ${hud.audioStateLabel} · ${hud.musicMoodLabel}`}
              >
                <Sliders className="w-3.5 h-3.5 text-[#f3d58a]" /> Âm Thanh
              </button>
              <button
                onClick={() => {
                  const next = !muted;
                  setMuted(next);
                  if (engineRef.current) {
                    engineRef.current.audio.muted = next;
                    engineRef.current.voice.setMuted(next);
                    if (!next) engineRef.current.unlockAudio();
                  }
                }}
                className="p-1.5 rounded-md border border-[#8a7243]/80 bg-[#181410]/95 hover:bg-[#272018] text-[#efe6cf] transition-colors"
                aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              >
                {muted ? <VolumeX className="w-4 h-4 text-[#9f8f70]" /> : <Volume2 className="w-4 h-4 text-[#f3d58a]" />}
              </button>
              <button
                onClick={() => {
                  const next = !commentatorEnabled;
                  setCommentatorEnabled(next);
                  engineRef.current?.setCommentatorEnabled(next);
                  if (next) engineRef.current?.unlockAudio();
                }}
                className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-md border text-[11px] font-bold transition-colors ${
                  commentatorEnabled
                    ? 'border-amber-400/70 bg-[#2a1f10]/95 text-amber-200 hover:bg-[#3a2a14]'
                    : 'border-[#8a7243]/60 bg-[#181410]/95 text-[#9f8f70] hover:bg-[#272018]'
                }`}
                aria-label={commentatorEnabled ? 'Tắt bình luận viên' : 'Bật bình luận viên'}
                title={commentatorEnabled ? 'Bình luận viên Tiếng Việt đang BẬT (nhấn để tắt)' : 'Bình luận viên đang TẮT (nhấn để bật)'}
              >
                {commentatorEnabled ? <Mic className="w-3.5 h-3.5 text-amber-300" /> : <MicOff className="w-3.5 h-3.5 text-[#9f8f70]" />}
                <span>BLV: {commentatorEnabled ? 'BẬT' : 'TẮT'}</span>
              </button>
              <button
                onClick={() => {
                  engineRef.current?.unlockAudio();
                  if (engineRef.current) setAudioSettings(engineRef.current.getAudioSettings());
                  setOpenModal((m) => (m === 'dialogue' ? 'none' : 'dialogue'));
                }}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md border border-rose-500/60 bg-[#2a1216]/95 hover:bg-[#3c1920] text-[11px] font-bold text-rose-200 transition-colors whitespace-nowrap"
                title="Đạo Diễn Hội Thoại Chiến Trường AI (21.500+ câu · 50 giọng Nam/Nữ · TEST 01–12)"
              >
                <MessageSquare className="w-3.5 h-3.5 text-rose-300" />
                <span>Thoại 21.5K</span>
              </button>

              <button
                onClick={() => {
                  setHubInitialTab('portal_home');
                  setOpenModal((m) => (m === 'hub' ? 'none' : 'hub'));
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#c8a55b]/80 bg-[#2a2012]/95 hover:bg-[#3d2e18] text-xs font-bold text-[#f3d58a] transition-colors whitespace-nowrap"
                title="Trung tâm Cổng Game, Online, BXH, Sao lưu & Cài đặt [F1/F2]"
              >
                <Crown className="w-3.5 h-3.5 text-[#f3d58a]" />
                <span>{webT.gameHubBtn} [F1]</span>
              </button>
              <button
                onClick={() => openAuthModal(currentUser ? 'profile' : 'register')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-bold transition-colors whitespace-nowrap ${
                  currentUser
                    ? 'border-emerald-400/70 bg-[#10261b]/95 hover:bg-[#173626] text-emerald-200'
                    : 'border-[#c8a55b] bg-[#c8a55b] hover:bg-[#d8b467] text-[#140f09]'
                }`}
                title={currentUser ? `Tài khoản @${currentUser.handle} · Cloud Save` : 'Đăng ký / Đăng nhập tài khoản Online'}
              >
                {currentUser ? (
                  <>
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>@{webSettings.streamerMode ? '***' : currentUser.handle}</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Đăng Ký</span>
                  </>
                )}
              </button>
              {webSettings.pendingCloudSync && (
                <span
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-amber-400/70 bg-[#2a1d0f]/95 text-[10px] font-bold text-amber-200 whitespace-nowrap"
                  title="Đang chờ mạng để đẩy Cloud Save"
                >
                  <Cloud className="w-3 h-3" /> Chờ Sync
                </span>
              )}
              <button
                onClick={() => setCommandPaletteOpen(true)}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md border border-[#8a7243]/80 bg-[#181410]/95 hover:bg-[#272018] text-xs font-semibold text-[#f3d58a] transition-colors whitespace-nowrap"
                title="Tìm nhanh Tướng, Boss, Đại lục, Cổng Web [Ctrl+K]"
                aria-label="Tìm nhanh [Ctrl+K]"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Ctrl+K</span>
              </button>
              <button
                onClick={() => setActivityFeedOpen((v) => !v)}
                className={`p-1.5 rounded-md border transition-colors ${
                  activityFeedOpen
                    ? 'border-[#f3d58a] bg-[#332717] text-[#f3d58a]'
                    : 'border-[#8a7243]/80 bg-[#181410]/95 hover:bg-[#272018] text-[#efe6cf]'
                }`}
                title="Nhật ký chiến trường"
                aria-label="Nhật ký chiến trường"
              >
                <Bell className="w-4 h-4" />
              </button>
              <button
                onClick={() => void toggleFullscreen()}
                className="p-1.5 rounded-md border border-[#8a7243]/80 bg-[#181410]/95 hover:bg-[#272018] text-[#efe6cf] transition-colors"
                title={isFullscreen ? webT.fullscreenExit : webT.fullscreenEnter}
                aria-label={isFullscreen ? webT.fullscreenExit : webT.fullscreenEnter}
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4 text-amber-300" /> : <Maximize2 className="w-4 h-4 text-[#f3d58a]" />}
              </button>
              <PWAInstallButton t={webT} compact />
              <button
                onClick={() => setReflexOpen(true)}
                className="px-2.5 py-1.5 rounded-md border border-emerald-500/80 bg-[#122218]/95 hover:bg-[#1a3825] text-emerald-300 text-xs font-bold transition-colors flex items-center gap-1.5 shadow-lg shadow-emerald-950/40"
                title="Minecraft-Reflex AntiLag & Frame Warp Setup"
              >
                <Zap className="w-3.5 h-3.5 text-emerald-400" />
                <span>Reflex</span>
              </button>
            </div>

            {/* Compact Live Audio Director Readout */}
            <button
              onClick={() => {
                const eng = engineRef.current;
                if (eng) {
                  let ok = eng.unlockAudio();
                  const state = eng.getAudioHealth().contextState;
                  if (!ok && !muted && (state === 'closed' || state === 'uninitialized')) {
                    ok = eng.forceResetAudio();
                  }
                  eng.playAudioCheckChime();
                  setAudioSettings(eng.getAudioSettings());
                  if ((ok || state === 'suspended') && !muted) {
                    showToast('Âm Thanh 3D đang kích hoạt!');
                  }
                }
                setOpenModal('audio');
              }}
              className={`sro-panel rounded-md px-2.5 py-1 text-right border transition-colors ${
                !hud.audioUnlocked && !muted
                  ? 'border-amber-400/80 bg-[#2a1d0f]/95 text-amber-200'
                  : 'border-[#8a7243]/60 bg-[#14100b]/90 text-[#d5c39c] hover:border-[#c8a55b]'
              }`}
            >
              <div className="text-[10px] font-semibold tracking-wide flex items-center justify-end gap-1.5">
                <Volume2 className="w-3 h-3 text-[#f3d58a]" />
                {!hud.audioUnlocked && !muted ? (
                  <span>Nhấn để Bật Âm Thanh 3D + Bảng Thử 12 Skill</span>
                ) : (
                  <span className="font-mono-tabular">
                    Âm Thanh: {hud.audioStateLabel} · {hud.musicMoodLabel} ({hud.audioBpm} BPM) · {hud.activeAudioVoices} kênh
                  </span>
                )}
              </div>
            </button>

            {webSettings.showPerfGraph && (
              <PerformanceSparklineWidget
                visible
                fpsHistory={fpsHistory}
                fps={hud.fps}
                frameTimeMs={hud.frameTimeMs ?? 3.5}
                drawCalls={hud.drawCalls}
                triangles={hud.triangles}
              />
            )}

            {activityFeedOpen && (
              <ActivityFeedPopover
                open
                entries={activityLog}
                onClose={() => setActivityFeedOpen(false)}
              />
            )}

            {hud.cameraMode !== 'multistream' && webSettings.showMinimap && (
              <MinimapRadar
                playerPos={hud.playerPos}
                camYaw={hud.camYaw}
                radarDots={hud.radarDots}
                mapName={hud.mapName}
              />
            )}

            {toastMsg && (
              <div className="sro-panel rounded-md px-3 py-1.5 text-xs font-medium text-[#f3d58a] max-w-xs text-right">
                {toastMsg}
              </div>
            )}
          </div>
        </>
      )}

      {hud.cutscene?.active && (
        <div className="pointer-events-none fixed inset-x-0 bottom-28 z-30 flex flex-col items-center px-4">
          <div className="sro-panel rounded-xl px-6 py-3.5 border-2 border-amber-300/80 bg-[#0b0f18]/92 max-w-2xl text-center shadow-2xl">
            <div className="flex items-center justify-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
              <span>{hud.cutscene.title}</span>
              <span className="font-mono-tabular text-sky-300">· {hud.cutscene.remainingSec}s</span>
            </div>
            <div className="text-xs text-slate-300 mt-1">{hud.cutscene.subtitle}</div>
            {hud.cutscene.heroLine && (
              <div className="mt-2 rounded-lg bg-rose-950/55 border border-rose-400/50 px-4 py-2">
                <div className="text-[11px] font-bold text-amber-300">{hud.cutscene.heroName}</div>
                <div className="font-display text-lg font-extrabold text-white mt-0.5">
                  &ldquo;{hud.cutscene.heroLine}&rdquo;
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {hud.victoryBanner && (
        <div className="pointer-events-none fixed top-28 left-1/2 -translate-x-1/2 z-20 sro-panel rounded-lg px-6 py-3 text-center">
          <div className="font-display text-lg font-bold text-[#f3d58a]">CHIẾN THẮNG IGNIS REX</div>
          <div className="text-xs text-[#efe6cf] mt-0.5">
            Chúa Tể Hắc Diện đã bị hạ gục · Kiểm tra Nhiệm Vụ để nhận thưởng
          </div>
        </div>
      )}

      {hud.dead && (
        <div className="fixed inset-0 z-25 flex items-center justify-center bg-black/65">
          <div className="sro-panel rounded-xl p-6 text-center max-w-sm">
            <h2 className="font-display text-2xl font-bold text-rose-400">Chiến Binh Đã Ngã Xuống</h2>
            <p className="text-xs text-[#cbb88f] mt-2">
              Hồi sinh tại đại lục để tiếp tục chỉ huy 30 đại tướng và 72 quân đoàn.
            </p>
            <button
              onClick={() => engineRef.current?.respawnPlayer()}
              className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#9c1e16] hover:bg-[#bd261c] border border-[#f3d58a]/60 text-sm font-semibold text-[#fff4d6] transition-colors"
            >
              <RotateCcw className="w-4 h-4" /> Hồi Sinh Ngay
            </button>
          </div>
        </div>
      )}

      {/* Movement Telemetry & Quick Controls (Bottom-Left) */}
      {!dockCollapsed && hud.cameraMode !== 'multistream' && webSettings.showMovementDock && (
        <div
          className="pointer-events-none fixed bottom-3.5 left-3.5 z-20 flex flex-col gap-1.5 max-w-[348px]"
          style={{ transform: `scale(${webSettings.hudScale})`, transformOrigin: 'bottom left' }}
        >
          <div className="pointer-events-auto sro-panel rounded-lg p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] text-[#b9aa8a] truncate">
                  {hud.movementArchetypeName} · {hud.weaponStyleLabel}
                </div>
                <div className="text-xs font-bold text-sky-300 truncate">
                  {hud.combatMoveName || hud.movementStateLabel}
                  {hud.aerialComboCount > 0 ? ` · Không Kích x${hud.aerialComboCount}` : ''}
                </div>
              </div>
              <div className="text-right font-mono-tabular shrink-0">
                <div className="text-base font-extrabold leading-none text-[#f3d58a]">{hud.speedKmh} km/h</div>
                <div className="text-[10px] text-[#cbb88f] mt-0.5">Cao {hud.altitudeMeters}m</div>
              </div>
            </div>

            {hud.lockedTargetName && (
              <div className="text-[10px] font-semibold text-amber-300 truncate">
                Đang truy đuổi: {hud.lockedTargetName}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-bold text-sky-300">
                <span>10 TUYỆT CHIÊU SIÊU NHÂN</span>
                <button
                  onClick={() => setOpenModal('movement')}
                  className="px-1.5 py-0.5 rounded bg-[#112438] hover:bg-[#193654] border border-sky-400/60 text-[10px] font-bold text-sky-200"
                >
                  200+ Chiêu [L]
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1">
                {SUPERMAN_10_SKILLS.map((sk, idx) => {
                  const catIdx = MOVEMENT_CATEGORIES.findIndex((c) => c.id === sk.category);
                  const cd = catIdx >= 0 ? hud.movementCooldowns[catIdx] || 0 : 0;
                  const isActive =
                    (sk.id === 'HYPER_FLIGHT' && hud.isFlying) ||
                    (sk.id === 'SUPER_DASH' && hud.speedKmh > 65);
                  return (
                    <button
                      key={sk.id}
                      onClick={() => engineRef.current?.executeSupermanMovement(sk.id)}
                      title={`${sk.nameVi} (${sk.hotkey}) — ${sk.descriptionVi}`}
                      className={`px-1.5 py-1 rounded text-[10px] font-bold border text-left transition-colors flex items-center justify-between gap-1 ${
                        isActive
                          ? 'bg-sky-500 text-slate-950 border-sky-300'
                          : cd > 0
                            ? 'bg-[#13100d] text-[#8d7d60] border-[#8a7243]/35'
                            : 'bg-[#1a1510] hover:bg-[#2a2117] text-[#efe6cf] border-[#8a7243]/60'
                      }`}
                    >
                      <span className="truncate">
                        {idx + 1}. {sk.nameVi}
                      </span>
                      <span className="font-mono-tabular shrink-0 text-[9px] text-amber-300">
                        {cd > 0 ? `${cd.toFixed(1)}s` : `[${sk.hotkey}]`}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                <button
                  onClick={() => engineRef.current?.triggerMovementCategory('hunter_pursuit')}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                    hud.pursuitActive
                      ? 'bg-amber-500 text-slate-950 border-amber-300'
                      : 'bg-[#1a1510] hover:bg-[#2a2117] text-[#efe6cf] border-[#8a7243]/60'
                  }`}
                >
                  Truy Đuổi [Y]
                </button>
                <button
                  onClick={() => engineRef.current?.triggerMovementCategory('grappling_hook')}
                  className="px-2 py-0.5 rounded bg-[#1a1510] hover:bg-[#2a2117] border border-[#8a7243]/60 text-[10px] font-bold text-[#efe6cf]"
                >
                  Móc [U]
                </button>
                <button
                  onClick={() => engineRef.current?.triggerMovementCategory('aerial_spin')}
                  className="px-2 py-0.5 rounded bg-[#1a1510] hover:bg-[#2a2117] border border-[#8a7243]/60 text-[10px] font-bold text-[#efe6cf]"
                >
                  Xoay Không [-]
                </button>
                <button
                  onClick={() => engineRef.current?.triggerMovementCategory('spiral_flight')}
                  className="px-2 py-0.5 rounded bg-[#1a1510] hover:bg-[#2a2117] border border-[#8a7243]/60 text-[10px] font-bold text-[#efe6cf]"
                >
                  Bay Xoắn [\]
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1 pt-0.5">
                {([
                  { kind: 'forward' as const, idx: 0, label: 'Lộn Tiến', hotkey: 'V', cls: 'bg-sky-950/85 hover:bg-sky-800/80 border-sky-400/70 text-sky-200' },
                  { kind: 'backflip_kick' as const, idx: 1, label: 'Đá Xoáy Ngược', hotkey: ';', cls: 'bg-rose-950/85 hover:bg-rose-800/80 border-rose-400/70 text-rose-200' },
                  { kind: 'barrel_roll_slash' as const, idx: 2, label: 'Lăn Xoắn Chém', hotkey: "'", cls: 'bg-purple-950/85 hover:bg-purple-800/80 border-purple-400/70 text-purple-200' },
                  { kind: 'triple_sky_flip' as const, idx: 3, label: 'Tam Liên Không', hotkey: '/', cls: 'bg-amber-950/85 hover:bg-amber-800/80 border-amber-400/70 text-amber-200' },
                ]).map((fl) => {
                  const cd = hud.aerialFlipCooldowns?.[fl.idx] ?? 0;
                  return (
                    <button
                      key={fl.kind}
                      onClick={() => engineRef.current?.triggerAerialFlip(fl.kind)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold border transition-colors flex items-center justify-between gap-1 ${
                        cd > 0 ? 'bg-[#13100d] text-[#8d7d60] border-[#8a7243]/35' : fl.cls
                      }`}
                    >
                      <span className="truncate">{fl.label}</span>
                      <span className="font-mono-tabular shrink-0 text-[9px] opacity-90">
                        {cd > 0 ? `${cd.toFixed(1)}s` : `[${fl.hotkey}]`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-1.5 border-t border-[#8a7243]/35 space-y-1">
              <div className="flex items-center justify-between gap-1 text-[10px]">
                <span className="text-amber-300 font-bold truncate">
                  {hud.equippedWeaponCode} Lv.{hud.equippedWeaponLevel ?? 1} · {hud.equippedWeaponName}
                </span>
                <span className="text-slate-300 shrink-0">
                  Tháp {hud.capturedTowersTeamA ?? 0}/{hud.capturedTowersTeamB ?? 0}
                </span>
              </div>
              <div className="flex items-center justify-between gap-1 text-[10px] text-[#cbb88f]">
                <span className="truncate">Chiến thuật: {hud.activeTacticName}</span>
                {hud.activeMountName && (
                  <span className="text-cyan-300 font-semibold truncate">{hud.activeMountName}</span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                <button
                  onClick={() => engineRef.current?.cyclePlayerMount()}
                  className={`px-2 py-1 rounded text-[10px] font-bold border transition-colors ${
                    hud.activeMountId
                      ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                      : 'bg-[#1a1510] hover:bg-[#2a2117] text-emerald-200 border-emerald-500/45'
                  }`}
                >
                  {hud.activeMountId ? 'Đổi 12 Thú/Xe [7]' : 'Thú Cưỡi [7]'}
                </button>
                <button
                  onClick={() => engineRef.current?.triggerWeaponSpecial()}
                  disabled={(hud.weaponSpecialCooldown ?? 0) > 0}
                  className="px-2 py-1 rounded bg-[#271d10] hover:bg-[#3a2b17] disabled:opacity-45 border border-amber-400/60 text-[10px] font-bold text-amber-200"
                  title={hud.weaponSpecialName}
                >
                  {(hud.weaponSpecialCooldown ?? 0) > 0
                    ? `Vũ Khí ${(hud.weaponSpecialCooldown ?? 0).toFixed(1)}s`
                    : 'Chiêu Vũ Khí [8]'}
                </button>
                {hud.activeMountId && (
                  <button
                    onClick={() => engineRef.current?.triggerMountSkill()}
                    className="px-2 py-1 rounded bg-[#10262a] hover:bg-[#16383e] border border-cyan-400/60 text-[10px] font-bold text-cyan-200"
                    title={hud.activeMountSkill || 'Kỹ năng thú cưỡi'}
                  >
                    Chiêu Cưỡi [9]
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Silkroad Bronze-Gold Action Underbar & EXP Strip */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[96vw]">
        <button
          onClick={() => setDockCollapsed((c) => !c)}
          className="mb-1 inline-flex items-center gap-1.5 px-3 py-0.5 rounded border border-[#8a7243]/80 bg-[#16120e]/95 text-[11px] font-medium text-[#d5c39c] hover:text-[#f3d58a] transition-colors"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          {dockCollapsed ? 'Hiện Giao Diện [H]' : 'Ẩn Giao Diện Quay Video [H]'}
        </button>

        {!dockCollapsed && (
          <div className="sro-panel rounded-lg px-3 pt-2 pb-1.5 flex flex-col gap-1.5">
            {/* 6-Group Skill Switcher Row + Q/E/R/T Supernatural Quick Shortcuts */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1 border-b border-[#8a7243]/35">
              <div className="flex flex-wrap items-center gap-1">
                {SKILL_GROUPS.map((grp) => (
                  <button
                    key={grp.key}
                    onClick={() => engineRef.current?.setActiveSkillGroup(grp.key as SkillGroupKey)}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                      hud.activeSkillGroup === grp.key
                        ? 'bg-[#c8a55b] text-[#140f09]'
                        : 'bg-[#1c1610] text-[#cbb88f] hover:bg-[#2a2117]'
                    }`}
                  >
                    {grp.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 text-[10px] text-[#cbb88f]">
                <button
                  onClick={() => engineRef.current?.triggerSkillSlot(31)}
                  className="px-1.5 py-0.5 rounded bg-[#271811] hover:bg-[#3a2319] border border-orange-400/50 text-orange-200 font-semibold"
                >
                  [Q] Thiên Thạch
                </button>
                <button
                  onClick={() => engineRef.current?.triggerSkillSlot(38)}
                  className="px-1.5 py-0.5 rounded bg-[#18172b] hover:bg-[#252444] border border-purple-400/50 text-purple-200 font-semibold"
                >
                  [E] Hư Không Trảm
                </button>
                <button
                  onClick={() => engineRef.current?.triggerSkillSlot(45)}
                  className="px-1.5 py-0.5 rounded bg-[#112233] hover:bg-[#1a344d] border border-sky-400/50 text-sky-200 font-semibold"
                >
                  [R] Thiên Hành
                </button>
                <button
                  onClick={() => engineRef.current?.triggerSkillSlot(151)}
                  className="px-1.5 py-0.5 rounded bg-[#331a12] hover:bg-[#4d271b] border border-amber-300/60 text-amber-200 font-bold"
                >
                  [T] Hủy Diệt Vũ Trụ
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => engineRef.current?.triggerPrimaryAttack()}
                  className={`px-2.5 py-1.5 rounded border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                    hud.dodgeCounterReady
                      ? 'bg-amber-500 text-slate-950 border-amber-200'
                      : 'bg-[#231d16] hover:bg-[#332a20] border-[#8a7243]/80 text-[#f3d58a]'
                  }`}
                  title={`Vũ khí: ${hud.weaponStyleLabel}`}
                >
                  <Sword className="w-3.5 h-3.5" />
                  {hud.dodgeCounterReady ? 'PHẢN ĐÒN! [LMB]' : 'Đánh [LMB]'}
                </button>
                <button
                  onClick={() => engineRef.current?.tryDodge()}
                  disabled={hud.cooldowns.dodge > 0}
                  className="px-2.5 py-1.5 rounded bg-[#231d16] hover:bg-[#332a20] disabled:opacity-45 border border-[#8a7243]/60 text-xs font-medium text-[#efe6cf] whitespace-nowrap"
                >
                  Né [Shift]
                </button>
                <button
                  onClick={() => engineRef.current?.triggerCombatMove('dash_slash')}
                  className="px-2 py-1.5 rounded bg-[#142333] hover:bg-[#1c334a] border border-sky-400/50 text-[11px] font-semibold text-sky-200 whitespace-nowrap"
                  title="Tật Phong Trảm — Lao vụt tốc độ cao chém xuyên đối thủ"
                >
                  Lao Chém
                </button>
                <button
                  onClick={() => engineRef.current?.triggerCombatMove('spin_attack')}
                  className="px-2 py-1.5 rounded bg-[#2b1a12] hover:bg-[#3f2519] border border-orange-400/50 text-[11px] font-semibold text-orange-200 whitespace-nowrap"
                  title="Toàn Phong Trảm 360° — Xoay người đánh quét"
                >
                  Xoay 360°
                </button>
                <button
                  onClick={() => engineRef.current?.triggerCombatMove('weapon_throw')}
                  className="px-2 py-1.5 rounded bg-[#282012] hover:bg-[#3a2e19] border border-amber-400/50 text-[11px] font-semibold text-amber-200 whitespace-nowrap"
                  title="Phi Binh Đoạt Mệnh — Ném vũ khí tầm xa"
                >
                  Ném Vũ Khí
                </button>
                <button
                  onClick={() => engineRef.current?.triggerCombatMove('ground_slam')}
                  className="px-2 py-1.5 rounded bg-[#2d1614] hover:bg-[#44201d] border border-rose-400/50 text-[11px] font-semibold text-rose-200 whitespace-nowrap"
                  title="Liệt Địa Chấn Kích — Đập đất nứt địa hình"
                >
                  Đập Đất
                </button>

                {hud.quickSkills.map((sk, idx) => (
                  <SkillBtn
                    key={sk.slot}
                    label={`${idx + 1}. ${sk.name}`}
                    mpCost={sk.mpCost}
                    cd={sk.cd}
                    icon={
                      idx === 5 ? (
                        <Sparkles className="w-3.5 h-3.5 text-[#f3d58a]" />
                      ) : idx % 2 === 0 ? (
                        <Flame className="w-3.5 h-3.5 text-orange-400" />
                      ) : (
                        <Zap className="w-3.5 h-3.5 text-sky-400" />
                      )
                    }
                    onClick={() => engineRef.current?.triggerSkillSlot(sk.slot)}
                  />
                ))}
              </div>

              <div className="h-6 w-px bg-[#8a7243]/40 hidden md:block" />

              <div className="flex items-center gap-1.5">
                <button
                  disabled={hpPotCount <= 0}
                  onClick={() => {
                    const item = inventory.find((i) => i.id === 'pot-hp');
                    if (item) handleUseConsumable(item);
                  }}
                  className="px-2 py-1.5 rounded bg-[#361614] hover:bg-[#4d1e1b] disabled:opacity-40 border border-rose-500/45 text-xs font-medium text-rose-200 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Heart className="w-3 h-3 text-rose-400" /> HP ({hpPotCount})
                </button>
                <button
                  disabled={mpPotCount <= 0}
                  onClick={() => {
                    const item = inventory.find((i) => i.id === 'pot-mp');
                    if (item) handleUseConsumable(item);
                  }}
                  className="px-2 py-1.5 rounded bg-[#13233b] hover:bg-[#1b3254] disabled:opacity-40 border border-sky-500/45 text-xs font-medium text-sky-200 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  MP ({mpPotCount})
                </button>
              </div>

              <div className="h-6 w-px bg-[#8a7243]/40 hidden md:block" />

              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <button
                  onClick={() => engineRef.current?.teleportTo('citadel')}
                  className="px-2 py-1 rounded bg-[#211b14] hover:bg-[#31281d] border border-[#8a7243]/50 text-[#efe6cf] whitespace-nowrap"
                >
                  Hoàng Thành
                </button>
                <button
                  onClick={() => engineRef.current?.teleportTo('east')}
                  className="px-2 py-1 rounded bg-[#211b14] hover:bg-[#31281d] border border-[#8a7243]/50 text-[#efe6cf] whitespace-nowrap"
                >
                  Đông Kiếm Đàn
                </button>
                <button
                  onClick={() => engineRef.current?.teleportTo('west')}
                  className="px-2 py-1 rounded bg-[#211b14] hover:bg-[#31281d] border border-[#8a7243]/50 text-[#efe6cf] whitespace-nowrap"
                >
                  Tây Pháo Đài
                </button>
                <button
                  onClick={() => engineRef.current?.teleportTo('arena')}
                  className="px-2 py-1 rounded bg-[#3a2612] hover:bg-[#4f3418] border border-[#c8a55b]/60 text-[#f3d58a] font-semibold whitespace-nowrap"
                >
                  Đấu Trường Boss
                </button>
                <button
                  onClick={() => {
                    const order: TimeOfDay[] = ['dawn', 'day', 'dusk', 'night'];
                    const next = order[(order.indexOf(timeOfDay) + 1) % order.length];
                    setTimeOfDay(next);
                    engineRef.current?.setTimeOfDay(next);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#211b14] hover:bg-[#31281d] border border-[#8a7243]/50 text-[#efe6cf] whitespace-nowrap"
                >
                  <Sun className="w-3 h-3 text-[#f3d58a]" />
                  {timeOfDay === 'dawn'
                    ? 'Bình Minh'
                    : timeOfDay === 'day'
                      ? 'Ban Ngày'
                      : timeOfDay === 'dusk'
                        ? 'Hoàng Hôn'
                        : 'Ban Đêm'}
                </button>
                <div className="relative">
                  <button
                    onClick={() => setQualityMenuOpen((v) => !v)}
                    className="px-2 py-1 rounded bg-[#211b14] hover:bg-[#31281d] border border-[#c8a55b]/60 text-[#f3d58a] font-semibold whitespace-nowrap"
                  >
                    Đồ họa:{' '}
                    {quality === 'cinematic'
                      ? 'Điện Ảnh'
                      : quality === 'ultra'
                        ? 'Ultra'
                        : quality === 'high'
                          ? 'Cao'
                          : quality === 'medium'
                            ? 'Trung Bình'
                            : 'Thấp'}
                  </button>
                  {qualityMenuOpen && (
                    <div className="absolute bottom-full right-0 mb-1.5 w-48 rounded-lg border border-[#c8a55b]/75 bg-[#15110c]/95 shadow-2xl p-1.5 z-50 space-y-1">
                      <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#b9aa8a] border-b border-[#8a7243]/35">
                        Chọn Mức Đồ Họa (Cố Định)
                      </div>
                      {(
                        [
                          { id: 'low', label: 'Thấp (Low)', desc: 'Nhẹ nhất · Tắt bóng đổ & sương' },
                          { id: 'medium', label: 'Trung Bình', desc: 'Cân bằng · Bóng cơ bản & mây' },
                          { id: 'high', label: 'Cao (Khuyên Dùng)', desc: 'Bloom dịu · Bóng 1024px & IBL' },
                          { id: 'ultra', label: 'Siêu Cao (Ultra)', desc: 'Sắc nét · Bóng 1536px & 30 Rig' },
                          { id: 'cinematic', label: 'Điện Ảnh (4K)', desc: 'Cực đại · Bóng 2048px & HDR' },
                        ] as const
                      ).map((opt) => {
                        const active = quality === opt.id;
                        return (
                          <button
                            key={opt.id}
                            onClick={() => {
                              setQuality(opt.id);
                              engineRef.current?.setGraphicsQuality(opt.id);
                              setQualityMenuOpen(false);
                            }}
                            className={`w-full text-left px-2 py-1.5 rounded transition-colors ${
                              active
                                ? 'bg-[#6b4d1b]/70 border border-[#f3d58a] text-[#fff2cc]'
                                : 'hover:bg-[#2a2117] text-[#efe6cf] border border-transparent'
                            }`}
                          >
                            <div className="text-[11px] font-bold flex items-center justify-between">
                              <span>{opt.label}</span>
                              {active && <span className="text-[9px] text-[#f3d58a]">ĐANG DÙNG</span>}
                            </div>
                            <div className="text-[9.5px] text-[#b9aa8a]">{opt.desc}</div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Silkroad EXP Strip along Underbar bottom */}
            <div className="flex items-center gap-2 pt-0.5">
              <span className="font-mono-tabular text-[10px] text-[#f3d58a] shrink-0">EXP {Math.round(xpPct)}%</span>
              <div className="flex-1 h-1.5 rounded-sm sro-groove overflow-hidden">
                <div className="h-full sro-xp-fill transition-all duration-200" style={{ width: `${xpPct}%` }} />
              </div>
              <span className="font-mono-tabular text-[10px] text-[#b9aa8a] shrink-0">
                {hud.xp}/{hud.xpToNext}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Drawers & Modals */}
      <RosterModal
        open={openModal === 'roster' || openModal === 'maps'}
        initialTab={openModal === 'maps' ? 'maps' : 'heroes'}
        activeCharacterId={hud.characterId}
        activeMapId={hud.mapId}
        playerEvolutionTier={hud.playerEvolutionTier}
        rpgEssence={hud.rpgEssence}
        gold={hud.gold}
        onClose={() => setOpenModal('none')}
        onSelectCharacter={handleSelectCharacter}
        onUpgradeEvolution={() => {
          const res = engineRef.current?.upgradePlayerEvolution();
          if (res && engineRef.current) {
            setRpgSave({ ...engineRef.current.getRpgSaveState() });
          }
        }}
        onCastSkill={(slot) => engineRef.current?.triggerSkillSlot(slot)}
        onSelectMap={handleSelectMap}
      />

      <BossCodexModal
        open={openModal === 'bosses'}
        defeatedBossIds={rpgSave.defeatedBossIds}
        activeBossId={hud.boss.id}
        onClose={() => setOpenModal('none')}
        onSpawnBoss={(bossId) => {
          engineRef.current?.spawnBossById(bossId);
        }}
      />

      <ScenarioModal
        open={openModal === 'scenarios'}
        activeScenarioId={hud.activeScenario?.id}
        completedScenarioIds={rpgSave.completedScenarioIds}
        onClose={() => setOpenModal('none')}
        onStartScenario={(scenarioId) => {
          engineRef.current?.startScenarioById(scenarioId);
        }}
      />

      <EquipmentDrawer
        open={openModal === 'gear'}
        onClose={() => setOpenModal('none')}
        appearance={appearance}
        inventory={inventory}
        equippedWeaponId={rpgSave.equippedWeaponId}
        equippedWeaponLevel={hud.equippedWeaponLevel ?? 1}
        equippedOutfitId={rpgSave.equippedOutfitId}
        playerEvolutionTier={hud.playerEvolutionTier}
        gold={hud.gold}
        rpgEssence={hud.rpgEssence}
        onEquipItem={handleEquipItem}
        onUseConsumable={handleUseConsumable}
        onUpdateAppearance={handleUpdateAppearance}
        onEquipVisualWeapon={(w) => {
          engineRef.current?.equipVisualWeapon(w.id);
          if (engineRef.current) setRpgSave({ ...engineRef.current.getRpgSaveState() });
        }}
        onUpgradeEquippedWeapon={() => {
          engineRef.current?.upgradeEquippedWeapon();
        }}
        onEquipVisualOutfit={(o) => {
          engineRef.current?.equipVisualOutfit(o.styleId);
          if (engineRef.current) setRpgSave({ ...engineRef.current.getRpgSaveState() });
        }}
        onUpgradeEvolution={() => {
          const res = engineRef.current?.upgradePlayerEvolution();
          if (res && engineRef.current) setRpgSave({ ...engineRef.current.getRpgSaveState() });
        }}
      />

      <QuestDrawer
        open={openModal === 'quests'}
        onClose={() => setOpenModal('none')}
        quests={quests}
        onClaimReward={handleClaimQuest}
        activeScenario={hud.activeScenario}
        onStartScenario={(scenarioId) => engineRef.current?.startScenarioById(scenarioId)}
        storyCampaign={rpgSave.storyCampaign}
        onStartStoryMission={(missionId) => {
          engineRef.current?.startStoryMission(missionId);
          if (engineRef.current) setRpgSave({ ...engineRef.current.getRpgSaveState() });
        }}
      />

      <SkillLibraryModal
        open={openModal === 'skills'}
        activeCharacterId={hud.characterId}
        activeSkillGroup={hud.activeSkillGroup}
        playerGold={hud.gold}
        onClose={() => setOpenModal('none')}
        onCastSkill={(slot) => engineRef.current?.triggerSkillSlot(slot)}
        onUpgradeSkill={(skillId) => {
          const res = engineRef.current?.upgradeSkill(skillId);
          if (!res) return;
          if (res.ok) {
            showToast(`Đã nâng kỹ năng lên Cấp ${res.level} (-${res.cost} Vàng)`);
          } else if (res.level >= 10) {
            showToast('Kỹ năng đã đạt cấp tối đa (Lv.10)');
          } else {
            showToast(`Cần ${res.cost} Vàng để nâng cấp kỹ năng`);
          }
        }}
        onEquipQuickSlot={(groupKey, quickIndex, skillSlot) => {
          engineRef.current?.equipSkillToQuickSlot(groupKey, quickIndex, skillSlot);
          showToast(`Đã gán Kỹ năng #${skillSlot} vào phím [${quickIndex + 1}]`);
        }}
      />

      <StudioInspectorModal
        open={openModal === 'inspector'}
        onClose={() => setOpenModal('none')}
        hud={hud}
        sceneNodes={sceneNodes}
        onRegenerateSeed={(seed) => {
          engineRef.current?.regenerateWorld(seed);
          if (engineRef.current) setSceneNodes(engineRef.current.getSceneSummary());
          showToast(`Đã tái tạo thế giới theo Seed #${seed}`);
        }}
      />

      <MovementGodModal
        open={openModal === 'movement'}
        activeArchetypeId={hud.movementArchetypeId as MovementArchetypeId}
        cooldowns={hud.movementCooldowns}
        keybinds={movementKeybinds}
        gamepadConnected={hud.gamepadConnected}
        onClose={() => setOpenModal('none')}
        onTriggerSkill={(skill: MovementSkillDefinition) => {
          const ok = engineRef.current?.triggerMovementCategory(skill.id, true);
          if (ok) {
            showToast(`Kích hoạt: ${skill.name} (${skill.archetypeId})`);
          }
        }}
        onTriggerSupermanSkill={(id) => {
          const ok = engineRef.current?.executeSupermanMovement(id, true);
          if (ok) {
            showToast(`Kích hoạt Tuyệt Chiêu Siêu Nhân: ${id}`);
          }
        }}
        onSwitchArchetype={(archId) => {
          engineRef.current?.setPlayerMovementArchetype(archId);
          showToast(`Đã chuyển Hệ Phái Di Chuyển: ${archId}`);
        }}
        onChangeKeybind={(action: MovementActionKey, code: string) => {
          engineRef.current?.setMovementKeybind(action, code);
          if (engineRef.current) setMovementKeybinds(engineRef.current.getMovementKeybinds());
          showToast(`Đã đổi phím ${action} -> ${code}`);
        }}
        onResetKeybinds={() => {
          engineRef.current?.resetMovementKeybinds();
          if (engineRef.current) setMovementKeybinds(engineRef.current.getMovementKeybinds());
          showToast('Đã khôi phục phím tắt Thần Hành mặc định');
        }}
      />

      <AudioSettingsModal
        open={openModal === 'audio'}
        settings={audioSettings}
        audioStateLabel={hud.audioStateLabel}
        musicMoodLabel={hud.musicMoodLabel}
        activeVoices={hud.activeAudioVoices}
        audioUnlocked={hud.audioUnlocked}
        audioBpm={hud.audioBpm}
        audioReverbEnv={hud.audioReverbEnv}
        onClose={() => setOpenModal('none')}
        onUpdateSettings={(patch) => {
          engineRef.current?.updateAudioSettings(patch);
          if (engineRef.current) setAudioSettings(engineRef.current.getAudioSettings());
        }}
        onPreviewTest={(kind) => engineRef.current?.previewAudioTest(kind)}
        onPreviewSpatialDirection={(dir) => engineRef.current?.previewSpatialDirection(dir)}
        audioDebugEnabled={audioDebugEnabled}
        onToggleAudioDebug={(enabled) => {
          const next = engineRef.current?.setAudioDebugEnabled(enabled) ?? false;
          setAudioDebugEnabled(next);
        }}
        getSpatialStats={() => engineRef.current?.getSpatialAudioStats() ?? null}
        getAudioHealth={() => engineRef.current?.getAudioHealth() ?? null}
        onResetAudio={() => {
          const eng = engineRef.current;
          if (!eng) return false;
          if (muted) {
            setMuted(false);
            eng.audio.muted = false;
            eng.voice.setMuted(false);
          }
          const ok = eng.forceResetAudio();
          showToast(ok ? 'Đã khởi động lại bộ phát âm thanh 3D!' : 'Không thể khởi tạo WebAudio trên trình duyệt');
          return ok;
        }}
        onPreviewSkill={(sig) => engineRef.current?.previewSkillSignature(sig)}
        onLoadLibraryIndex={() =>
          engineRef.current ? engineRef.current.getAudioBankIndex() : Promise.resolve(null)
        }
        onPreviewAsset={(id) =>
          engineRef.current ? engineRef.current.previewLibraryAsset(id) : Promise.resolve(false)
        }
        getDspSettings={() => engineRef.current?.getDspSettings() ?? null}
        onUpdateDspSettings={(patch) => engineRef.current?.updateDspSettings(patch) ?? null}
        onApplyDspPreset={(presetId) => {
          const next = engineRef.current?.applyDspPreset(presetId) ?? null;
          if (next) showToast(`Đã áp dụng Mastering Preset: ${presetId}`);
          return next;
        }}
        getDspTelemetry={() => engineRef.current?.getDspTelemetry() ?? null}
        readDspVisualizer={(freqOut, waveOut) =>
          engineRef.current ? engineRef.current.readDspVisualizer(freqOut, waveOut) : false
        }
      />

      {audioDebugEnabled && audioDebugSnap && (
        <div className="fixed top-20 left-3 z-40 w-[340px] max-w-[calc(100vw-24px)] rounded-xl border border-cyan-400/60 bg-[#081018]/92 p-3 text-[11px] text-slate-100 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-cyan-500/30 pb-1.5 mb-2">
            <span className="font-bold text-cyan-300">AUDIO DEBUG 3D (F8)</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => engineRef.current?.clearAudioDiagnosticLogs()}
                className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300"
              >
                Xóa Log
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.setAudioDebugEnabled(false);
                  setAudioDebugEnabled(false);
                }}
                className="px-1.5 py-0.5 rounded bg-rose-900/70 hover:bg-rose-800 text-[10px] text-rose-200"
              >
                Tắt
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 font-mono text-[10px] mb-2 text-slate-300">
            <div>
              Context:{' '}
              <span className={audioDebugSnap.contextState === 'running' ? 'text-emerald-300 font-bold' : 'text-rose-400 font-bold'}>
                {audioDebugSnap.contextState}
              </span>
            </div>
            <div>
              Voices: <span className="text-amber-300 font-bold">{audioDebugSnap.activeVoices}/{audioDebugSnap.maxVoices}</span>
            </div>
            <div className="col-span-2 truncate">
              Cam Pos: ({audioDebugSnap.cameraPos.x}, {audioDebugSnap.cameraPos.y}, {audioDebugSnap.cameraPos.z})
            </div>
            <div className="col-span-2 truncate">
              List Pos: ({audioDebugSnap.listenerPos.x}, {audioDebugSnap.listenerPos.y}, {audioDebugSnap.listenerPos.z})
            </div>
            <div className="col-span-2 truncate">
              Cam Fwd: ({audioDebugSnap.cameraFwd.x}, {audioDebugSnap.cameraFwd.y}, {audioDebugSnap.cameraFwd.z})
            </div>
            <div className="col-span-2 truncate">
              List Fwd: ({audioDebugSnap.listenerFwd.x}, {audioDebugSnap.listenerFwd.y}, {audioDebugSnap.listenerFwd.z})
            </div>
          </div>

          <div className="grid grid-cols-6 gap-1 mb-2">
            {(
              [
                ['left', 'Trái'],
                ['right', 'Phải'],
                ['front', 'Trước'],
                ['back', 'Sau'],
                ['above', 'Trên'],
                ['below', 'Dưới'],
              ] as const
            ).map(([d, lbl]) => (
              <button
                key={d}
                type="button"
                onClick={() => engineRef.current?.previewSpatialDirection(d)}
                className="px-1 py-1 rounded border border-cyan-500/40 bg-cyan-950/50 hover:bg-cyan-900/70 text-[10px] font-semibold text-cyan-100"
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="text-[10px] font-semibold text-cyan-300 mb-1">
            Nguồn 3D Đang Hoạt Động ({audioDebugSnap.activeSources.length})
          </div>
          <div className="max-h-28 overflow-y-auto space-y-1 font-mono text-[10px] mb-2">
            {audioDebugSnap.activeSources.length === 0 ? (
              <div className="text-slate-400">Chưa có nguồn phát 3D đang chạy</div>
            ) : (
              audioDebugSnap.activeSources.slice(0, 8).map((s) => (
                <div
                  key={`${s.id}-${s.sourceId}`}
                  className="flex items-center justify-between gap-1 px-1.5 py-0.5 rounded bg-slate-900/80 border border-slate-700/60"
                >
                  <span className="truncate text-slate-200 max-w-[115px]">{s.sourceId}</span>
                  <span className="text-amber-300">{s.direction}</span>
                  <span className="text-sky-300">{s.distance}m</span>
                  <span className="text-emerald-300">p:{s.pan}</span>
                  <span className={s.occlusion > 0.08 ? 'text-orange-400' : 'text-slate-400'}>
                    {s.occlusion > 0.08 ? 'OCC' : s.state}
                  </span>
                </div>
              ))
            )}
          </div>

          <div className="text-[10px] font-semibold text-rose-300 mb-1">
            Nhật Ký Lỗi Âm Thanh ({audioDebugSnap.errorLogs.length})
          </div>
          <div className="max-h-20 overflow-y-auto space-y-0.5 font-mono text-[9px] text-rose-200/90">
            {audioDebugSnap.errorLogs.length === 0 ? (
              <div className="text-emerald-300/80">Không ghi nhận lỗi phát âm</div>
            ) : (
              audioDebugSnap.errorLogs.slice(0, 6).map((err, i) => (
                <div key={`${err.timestampMs}-${i}`} className="truncate">
                  [{err.contextState}] {err.sourceId}: {err.reason}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <DialogueDirectorModal
        open={openModal === 'dialogue'}
        director={engineRef.current?.dialogueDirector ?? null}
        audioSettings={audioSettings}
        onUpdateAudioSettings={(patch) => {
          engineRef.current?.updateAudioSettings(patch);
          if (engineRef.current) setAudioSettings(engineRef.current.getAudioSettings());
        }}
        onClose={() => setOpenModal('none')}
      />

      {battleSub && (
        <div className="pointer-events-none fixed bottom-24 left-1/2 z-40 max-w-xl -translate-x-1/2 rounded-xl border border-rose-500/45 bg-[#120c10]/88 px-4 py-2 text-center shadow-2xl backdrop-blur-sm">
          <div className="flex items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-wider">
            <span
              className={
                battleSub.role === 'boss'
                  ? 'text-rose-400'
                  : battleSub.role === 'player'
                    ? 'text-amber-300'
                    : battleSub.role === 'ally'
                      ? 'text-sky-300'
                      : 'text-orange-300'
              }
            >
              {battleSub.speaker}
            </span>
            <span className="text-slate-400">· {battleSub.gender === 'female' ? 'Nữ' : 'Nam'} · {battleSub.personalityLabel}</span>
            <span className="text-rose-300/90">[{battleSub.intensity}]</span>
          </div>
          <p className="mt-0.5 text-sm font-semibold text-white">&ldquo;{battleSub.text}&rdquo;</p>
        </div>
      )}

      {exportedVideo && !recording && (
        <div className="pointer-events-auto fixed top-16 left-1/2 z-50 -translate-x-1/2 flex items-center gap-3 rounded-xl border border-emerald-400/70 bg-[#0d1f18]/95 px-4 py-2.5 shadow-2xl backdrop-blur-md">
          <div className="text-xs text-emerald-100">
            <div className="font-bold text-emerald-300">Video đã sẵn sàng ({exportedVideo.sizeMb} MB)</div>
            <div className="text-[11px] text-emerald-100/80 max-w-[260px] truncate">
              {exportedVideo.detail} · {exportedVideo.filename}
            </div>
          </div>
          <a
            href={exportedVideo.url}
            download={exportedVideo.filename}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-3 py-1.5 text-xs font-bold text-slate-950 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" /> Tải xuống ngay
          </a>
          <button
            onClick={() => {
              if (exportedUrlTimerRef.current !== null) {
                window.clearTimeout(exportedUrlTimerRef.current);
                exportedUrlTimerRef.current = null;
              }
              URL.revokeObjectURL(exportedVideo.url);
              setExportedVideo(null);
            }}
            className="px-2 py-1 rounded text-[11px] text-emerald-200/80 hover:text-white hover:bg-white/10"
            aria-label="Đóng"
          >
            Đóng
          </button>
        </div>
      )}

      <UpgradeStudioModal
        open={openModal === 'studio'}
        onClose={() => setOpenModal('none')}
        engine={engineRef.current}
        recording={recording}
        onToggleSyncedRecord={handleToggleRecord}
        onQualityChange={(q) => setQuality(q)}
        onToast={showToast}
        batchProgress={batchProgress}
        onPauseResumeBatch={handlePauseResumeBatch}
        onStopBatch={handleStopBatch}
      />

      <MinecraftReflexOverlay
        isOpen={reflexOpen}
        onClose={() => setReflexOpen(false)}
      />

      {engineBootState === 'ready' &&
        !dockCollapsed &&
        !titleScreenOpen &&
        openModal === 'none' &&
        (webSettings.touchControlsMode === 'on' ||
          (webSettings.touchControlsMode === 'auto' &&
            typeof window !== 'undefined' &&
            Boolean(window.matchMedia?.('(pointer: coarse)').matches))) && (
          <VirtualTouchOverlay visible engine={engineRef.current} />
        )}

      <OfflineStatusBanner message={webT.offlineBanner} />

      {/* Global Maintenance / Live Server Operations Banner inside HUD */}
      {engineBootState === 'ready' && !titleScreenOpen && !dockCollapsed && portalBootstrap?.maintenance?.active && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-30 max-w-lg sro-panel rounded-lg px-4 py-2 border border-amber-400/70 bg-[#251a0b]/95 shadow-xl flex items-center gap-2 text-xs text-amber-100">
          <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
          <span>
            <strong className="text-amber-300">{webT.maintenanceNotice}:</strong>{' '}
            {portalBootstrap.maintenance.message}
          </span>
        </div>
      )}

      {/* Pinned Server Broadcast Ticker */}
      {engineBootState === 'ready' &&
        !titleScreenOpen &&
        !dockCollapsed &&
        webSettings.notifications.events &&
        (() => {
          const pinned = portalBootstrap?.announcements.find(
            (a) => a.pinned && !webSettings.dismissedAnnouncementIds.includes(a.id),
          );
          if (!pinned) return null;
          return (
            <div className="fixed bottom-24 right-3.5 z-30 max-w-sm sro-panel rounded-lg px-3 py-2 border border-amber-400/60 bg-[#1c150c]/95 shadow-xl flex items-start gap-2.5 text-xs">
              <Megaphone className="w-4 h-4 text-[#f3d58a] shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <div className="font-bold text-[#f3d58a] truncate">{pinned.title}</div>
                <div className="text-[11px] text-[#efe6cf]/90 line-clamp-2 mt-0.5">{pinned.body}</div>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateWebSettings({
                    dismissedAnnouncementIds: [...webSettings.dismissedAnnouncementIds, pinned.id],
                  })
                }
                className="text-[10px] font-semibold text-[#cbb88f] hover:text-white px-1.5 py-0.5 rounded bg-white/5 shrink-0"
              >
                Ẩn
              </button>
            </div>
          );
        })()}

      {/* Healthy Playtime Break Reminder */}
      {playtimeBannerMinutes !== null && (
        <div className="fixed top-16 right-3.5 z-40 max-w-xs sro-panel rounded-xl px-3.5 py-3 border border-emerald-400/70 bg-[#0d1d18]/95 shadow-2xl text-xs">
          <div className="flex items-center gap-2 font-bold text-emerald-300">
            <Clock className="w-4 h-4" />
            Nhắc Nghỉ Ngơi ({playtimeBannerMinutes} phút)
          </div>
          <p className="text-[11px] text-[#efe6cf]/90 mt-1">
            Bạn đã chiến đấu liên tục {playtimeBannerMinutes} phút. Hãy đứng dậy thư giãn mắt 2 phút để giữ phong độ tốt nhất!
          </p>
          <div className="mt-2 flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setPlaytimeBannerMinutes(null)}
              className="px-2.5 py-1 rounded bg-emerald-500 text-slate-950 font-bold text-[11px]"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      )}

      {/* First-Visit Storage / Cookie Consent Banner */}
      {!webSettings.cookieConsentAccepted && (
        <div className="fixed bottom-3.5 right-3.5 z-[85] max-w-sm sro-panel rounded-xl p-3.5 border border-[#c8a55b]/70 bg-[#120e0a]/96 shadow-2xl text-xs">
          <div className="font-bold text-[#f3d58a]">Quyền Lưu Trữ & Đồng Bộ Omega Realm 3D</div>
          <p className="text-[11px] text-[#cbb88f] mt-1 leading-relaxed">
            Website sử dụng bộ nhớ trình duyệt (LocalStorage / IndexedDB) để lưu tiến trình RPG và cookie phiên bảo mật HttpOnly khi bạn đăng nhập Online.
          </p>
          <div className="mt-2.5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                void startGameBoot('legal');
              }}
              className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-[11px] text-[#d5c39c]"
            >
              Chính Sách
            </button>
            <button
              type="button"
              onClick={() => updateWebSettings({ cookieConsentAccepted: true })}
              className="px-3 py-1 rounded bg-[#c8a55b] hover:bg-[#d8b467] text-[#140f09] font-bold text-[11px] whitespace-nowrap"
            >
              Đồng Ý & Tiếp Tục
            </button>
          </div>
        </div>
      )}

      {/* AFK Screen-Saver Guard Overlay */}
      {afkOverlayVisible && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => {
            lastInteractionRef.current = Date.now();
            setAfkOverlayVisible(false);
          }}
          className="fixed inset-0 z-[95] bg-[#07090e]/88 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center cursor-pointer"
        >
          <div className="sro-panel rounded-2xl border border-[#c8a55b]/70 p-6 max-w-md space-y-2">
            <div className="font-display text-2xl font-bold text-[#f3d58a]">Chế Độ Bảo Vệ Màn Hình (AFK Guard)</div>
            <p className="text-xs text-[#cbb88f]">
              {hud.characterName} Lv.{hud.level} · {hud.mapName} — Tự động kích hoạt sau {webSettings.afkGuardMinutes} phút không thao tác.
            </p>
            <div className="pt-2">
              <span className="inline-block px-4 py-2 rounded-lg bg-[#c8a55b] text-[#140f09] text-xs font-bold">
                Nhấn bất kỳ vị trí nào hoặc [Esc] để quay lại chiến trường
              </span>
            </div>
          </div>
        </div>
      )}

      {(engineBootState === 'loading' || engineBootState === 'error') && (
        <GameLoadingOverlay
          pct={bootProgress.pct}
          stage={bootProgress.stage}
          heroName={hud.characterName}
          heroLevel={hud.level}
          mapName={hud.mapName}
          error={bootError}
          onRetry={() => {
            setEngineBootState('idle');
            setBootError(null);
            void startGameBoot(pendingHubTabRef.current ?? undefined);
          }}
          onBackToStart={() => {
            bootCancelRef.current = true;
            engineRef.current?.dispose();
            engineRef.current = null;
            setEngineBootState('idle');
            setBootError(null);
            setTitleScreenOpen(true);
          }}
        />
      )}

      {titleScreenOpen && engineBootState === 'idle' && (
        <PortalTitleScreen
          open
          saveState={rpgSave}
          career={career}
          heroName={hud.characterName}
          mapName={hud.mapName}
          language={webSettings.language}
          hasUnreadPatch={webSettings.lastSeenPatchVersion !== PATCH_NOTES[0]?.version}
          currentUser={currentUser}
          bootstrap={portalBootstrap}
          t={webT}
          onEnterGame={() => {
            void startGameBoot();
          }}
          onOpenQuickTour={() => {
            void startGameBoot('achievements');
          }}
          onOpenPatchNotes={() => {
            void startGameBoot('news');
          }}
          onOpenOnlinePortal={() => {
            void startGameBoot('portal_home');
          }}
          onOpenAuth={(mode) => openAuthModal(mode)}
          onToggleLanguage={(lng: WebLang) => updateWebSettings({ language: lng })}
        />
      )}

      {openModal === 'hub' && (
        <WebGameHubModal
          open
          initialTab={hubInitialTab}
          onClose={() => setOpenModal('none')}
          hud={hud}
          saveState={rpgSave}
          career={career}
          hallOfFame={hallOfFame}
          settings={webSettings}
          quality={quality}
          isFullscreen={isFullscreen}
          muted={muted}
          currentUser={currentUser}
          bootstrap={portalBootstrap}
          t={webT}
          fpsHistoryMs={fpsHistoryMs}
          onUpdateSettings={updateWebSettings}
          onApplyQualityPreset={(q) => {
            setQuality(q);
            engineRef.current?.setGraphicsQuality(q);
            showToast(`Đã đổi mức đồ họa: ${q.toUpperCase()}`);
          }}
          onToggleMute={() => {
            const next = !muted;
            setMuted(next);
            if (engineRef.current) {
              engineRef.current.audio.muted = next;
              engineRef.current.voice.setMuted(next);
              if (!next) engineRef.current.unlockAudio();
            }
          }}
          onOpenAuth={openAuthModal}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          onRefreshBootstrap={() => void refreshPortalBootstrap()}
          onUserUpdated={(user) => setCurrentUser(user)}
          onRecordHallOfFame={() => {
            const entry: HallOfFameEntry = {
              id: `${Date.now()}`,
              recordedAt: Date.now(),
              heroName: hud.characterName,
              level: rpgSave.level,
              defeatedBosses: rpgSave.defeatedBossIds.length,
              completedScenarios: rpgSave.completedScenarioIds.length,
              mapName: hud.mapName,
              highestSpeedKmh: Math.max(career.highestSpeedKmh, hud.speedKmh),
              gold: rpgSave.gold,
            };
            setHallOfFame((prev) => {
              const next = [entry, ...prev].sort((a, b) => b.level - a.level || b.defeatedBosses - a.defeatedBosses);
              saveHallOfFame(next);
              return next;
            });
            showToast('Đã ghi danh kỷ lục chiến binh vào Bảng Danh Vọng!');
          }}
          onImportSaveSuccess={(newSave) => {
            setRpgSave(newSave);
            engineRef.current?.switchCharacter(newSave.activeCharacterId);
            engineRef.current?.setGraphicsQuality(newSave.settings.quality);
            setQuality(newSave.settings.quality);
          }}
          onToggleFullscreen={() => void toggleFullscreen()}
          onOpenTitleScreen={() => setTitleScreenOpen(true)}
          onOpenGameDrawer={(drawer) => {
            if (drawer === 'inspector' && engineRef.current) {
              setSceneNodes(engineRef.current.getSceneSummary());
            }
            if (drawer === 'audio' && engineRef.current) {
              engineRef.current.unlockAudio();
              setAudioSettings(engineRef.current.getAudioSettings());
            }
            setOpenModal(drawer);
          }}
          onToggleOnboardingStep={(stepId) => {
            const cur = webSettings.onboardingSteps;
            const nextSteps = cur.includes(stepId) ? cur.filter((x) => x !== stepId) : [...cur, stepId];
            updateWebSettings({
              onboardingSteps: nextSteps,
              onboardingDone: nextSteps.length >= 5,
            });
          }}
          onToast={showToast}
          getCanvas={() => engineRef.current?.getCanvasElement() ?? null}
        />
      )}

      {authModalOpen && (
        <AuthRegistrationModal
          open
          initialMode={authModalMode}
          currentUser={currentUser}
          cloudSaveSlot={cloudSaveSlot}
          rpgSave={rpgSave}
          career={career}
          streamerMode={webSettings.streamerMode}
          initialReferralHandle={referralFromUrl}
          onClose={() => setAuthModalOpen(false)}
          onAuthSuccess={(user, saveSlot) => {
            setCurrentUser(user);
            if (saveSlot) setCloudSaveSlot(saveSlot);
            void refreshPortalBootstrap();
          }}
          onPullCloudSave={applyCloudSaveToClient}
          onLogout={() => {
            setMemorySessionToken(null);
            setCurrentUser(null);
            setCloudSaveSlot(null);
            setAuthModalOpen(false);
            showToast('Đã đăng xuất tài khoản.');
          }}
          onToast={showToast}
        />
      )}

      {commandPaletteOpen && (
        <CommandPaletteModal
          open
          onClose={() => setCommandPaletteOpen(false)}
          onOpenHubTab={(tab) => {
            setTitleScreenOpen(false);
            setHubInitialTab(tab);
            setOpenModal('hub');
          }}
          onOpenGameDrawer={(drawer) => {
            setTitleScreenOpen(false);
            if (drawer === 'inspector' && engineRef.current) {
              setSceneNodes(engineRef.current.getSceneSummary());
            }
            if (drawer === 'audio' && engineRef.current) {
              engineRef.current.unlockAudio();
              setAudioSettings(engineRef.current.getAudioSettings());
            }
            setOpenModal(drawer);
          }}
          onOpenAuth={(mode) => openAuthModal(mode)}
          onSelectHero={(heroId) => {
            setTitleScreenOpen(false);
            handleSelectCharacter(heroId);
          }}
          onSelectMap={(mapId) => {
            setTitleScreenOpen(false);
            handleSelectMap(mapId);
          }}
        />
      )}

      {deepLinkProfile && (
        <PlayerDeepLinkProfileModal
          profile={deepLinkProfile}
          myPowerScore={
            currentUser?.powerScore ??
            rpgSave.level * 1200 +
              rpgSave.defeatedBossIds.length * 450 +
              rpgSave.completedScenarioIds.length * 180
          }
          currentUser={currentUser}
          onClose={() => setDeepLinkProfile(null)}
          onUserUpdated={(user) => setCurrentUser(user)}
          onToast={showToast}
        />
      )}
    </div>
  );
}

function SkillBtn({
  label,
  mpCost,
  cd,
  icon,
  onClick,
}: {
  label: string;
  mpCost: number;
  cd: number;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      disabled={cd > 0}
      className="relative px-2.5 py-1.5 rounded bg-[#1b1610] hover:bg-[#2a2117] disabled:opacity-55 border border-[#8a7243]/75 text-xs font-medium text-[#efe6cf] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
    >
      {icon}
      <span>{cd > 0 ? `${cd.toFixed(1)}s` : label}</span>
      {cd <= 0 && mpCost > 0 && (
        <span className="font-mono-tabular text-[10px] text-sky-300">{mpCost}</span>
      )}
    </button>
  );
}
