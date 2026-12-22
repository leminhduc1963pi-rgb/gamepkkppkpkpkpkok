import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Award,
  Bug,
  Camera,
  CheckCircle2,
  ClipboardCopy,
  Crown,
  Database,
  Download,
  ExternalLink,
  FileText,
  Flag,
  Gamepad2,
  Gift,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Keyboard,
  LifeBuoy,
  Map as MapIcon,
  Maximize2,
  MessageSquare,
  RotateCcw,
  ScrollText,
  Search,
  Server,
  Share2,
  Shield,
  Sliders,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  User,
  UserCheck,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  Ban,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { PlayerRpgSaveState, verifySaveChecksum } from '../engine/SaveSystem';
import type { GraphicsQuality, HudSnapshot } from '../types/game';
import { WEB_LANG_LABELS, WebLang, WebLocaleText } from '../platform/i18n';
import {
  measureServerPing,
  PortalApi,
  PortalBootstrapData,
  SelfPortalUser,
} from '../platform/onlinePortalClient';
import {
  ACHIEVEMENTS_CATALOG,
  BrowserCapabilitiesReport,
  CareerStatsState,
  checkForServiceWorkerUpdate,
  clearMediaCachesSafely,
  computeFrameStability,
  DEFAULT_WEB_SETTINGS,
  estimateStorageUsage,
  evaluateGoLiveReadiness,
  exportSaveAsJsonFile,
  GameScreenshotItem,
  getJsHeapMetrics,
  GoLiveCheckItem,
  HallOfFameEntry,
  HudThemePreset,
  importSaveFromJsonText,
  ONBOARDING_STEPS,
  PATCH_NOTES,
  probeBrowserCapabilities,
  TouchControlsMode,
  WebPlatformSettings,
} from '../platform/webPlatformStore';
import {
  OnlineCommunityAndWikiView,
  OnlineLeaderboardAndDirectoryView,
  OnlinePortalHomeView,
  OnlineRewardsView,
  SupportFaqAndAdminView,
} from './OnlinePortalViews';
import { PWAInstallButton } from './PWAInstallButton';

export type HubTabId =
  | 'portal_home'
  | 'online_rank'
  | 'community'
  | 'rewards'
  | 'support_admin'
  | 'overview'
  | 'achievements'
  | 'leaderboard'
  | 'gallery'
  | 'customize'
  | 'controls'
  | 'news'
  | 'diagnostics'
  | 'legal';

interface WebGameHubModalProps {
  open: boolean;
  initialTab: HubTabId;
  onClose: () => void;
  hud: HudSnapshot;
  saveState: PlayerRpgSaveState;
  career: CareerStatsState;
  hallOfFame: HallOfFameEntry[];
  screenshots: GameScreenshotItem[];
  settings: WebPlatformSettings;
  quality: GraphicsQuality;
  isFullscreen: boolean;
  muted: boolean;
  currentUser: SelfPortalUser | null;
  bootstrap: PortalBootstrapData | null;
  t: WebLocaleText;
  onUpdateSettings: (patch: Partial<WebPlatformSettings>) => void;
  onApplyQualityPreset: (q: GraphicsQuality) => void;
  onToggleMute: () => void;
  onOpenAuth: (mode: 'register' | 'login' | 'profile') => void;
  onOpenCommandPalette: () => void;
  onRefreshBootstrap: () => void;
  onUserUpdated: (user: SelfPortalUser) => void;
  onCaptureScreenshot: (hideHud: boolean) => void;
  onDeleteScreenshot: (id: string) => void;
  onRecordHallOfFame: () => void;
  onImportSaveSuccess: (newSave: PlayerRpgSaveState) => void;
  onToggleFullscreen: () => void;
  onOpenTitleScreen: () => void;
  onOpenGameDrawer: (
    drawer: 'roster' | 'bosses' | 'scenarios' | 'maps' | 'gear' | 'quests' | 'inspector' | 'studio' | 'audio' | 'dialogue' | 'skills' | 'movement',
  ) => void;
  onToggleOnboardingStep: (stepId: string) => void;
  onToast: (msg: string) => void;
  getCanvas: () => HTMLCanvasElement | null;
  fpsHistoryMs?: number[];
}

const KEYBIND_GROUPS: Array<{ title: string; items: Array<[string, string]> }> = [
  {
    title: 'Di Chuyển & Nhào Lộn',
    items: [
      ['W / A / S / D', 'Di chuyển 4 hướng'],
      ['Space', 'Nhảy / Bật không'],
      ['Shift', 'Né đòn / Tốc biến ngắn'],
      ['V / ; / \' / /', '4 Tuyệt kỹ Nhào Lộn Không Trung'],
      ['- / , / \\', 'Lộn Xoáy / Ảo Ảnh Đằng Không / Bay Xoắn'],
    ],
  },
  {
    title: 'Chiến Đấu & Tuyệt Chiêu',
    items: [
      ['Chuột Trái', 'Đánh liên hoàn / Phản đòn'],
      ['1 – 6', '6 Tuyệt chiêu thanh kỹ năng nhanh'],
      ['Q / E / R / T', 'Thiên Thạch / Hư Không / Thiên Hành / Hủy Diệt'],
      ['Tab', 'Kích hoạt Cuồng Nộ (khi đủ 5 Hồn Nộ)'],
      ['7 / 8 / 9', 'Thú Cưỡi / Chiêu Vũ Khí / Chiêu Cưỡi'],
    ],
  },
  {
    title: 'Camera, Chế Độ & Cổng Web',
    items: [
      ['B / I / G', 'Auto-Battle / Bất Tử / Gọi Quái'],
      ['C / M / N / [ / ]', 'Điểm Nóng / 10 Luồng / 10 Góc / Đổi Tướng'],
      ['K / L / H', 'Kho Kỹ Năng / Thần Hành 200+ / Ẩn HUD'],
      ['F1 / P', 'Mở Cổng Game & Bảng Phím Tắt'],
      ['F9 / F11', 'Chụp Ảnh Màn Hình / Toàn Màn Hình'],
    ],
  },
];

export const WebGameHubModal: React.FC<WebGameHubModalProps> = ({
  open,
  initialTab,
  onClose,
  hud,
  saveState,
  career,
  hallOfFame,
  screenshots,
  settings,
  quality,
  isFullscreen,
  muted,
  currentUser,
  bootstrap,
  t,
  onUpdateSettings,
  onApplyQualityPreset,
  onToggleMute,
  onOpenAuth,
  onOpenCommandPalette,
  onRefreshBootstrap,
  onUserUpdated,
  onCaptureScreenshot,
  onDeleteScreenshot,
  onRecordHallOfFame,
  onImportSaveSuccess,
  onToggleFullscreen,
  onOpenTitleScreen,
  onOpenGameDrawer,
  onToggleOnboardingStep,
  onToast,
  getCanvas,
  fpsHistoryMs = [],
}) => {
  const [tab, setTab] = useState<HubTabId>(initialTab);
  const [previewShot, setPreviewShot] = useState<GameScreenshotItem | null>(null);
  const [caps, setCaps] = useState<BrowserCapabilitiesReport | null>(null);
  const [storageInfo, setStorageInfo] = useState<{
    localStorageKb: number;
    quotaMb: number | null;
    usageMb: number | null;
    cacheCount: number;
  } | null>(null);
  const [patchCategory, setPatchCategory] = useState<'all' | 'security' | 'perf' | 'feature'>('all');
  const [goLiveChecks, setGoLiveChecks] = useState<GoLiveCheckItem[]>([]);
  const [swUpdateMsg, setSwUpdateMsg] = useState<string | null>(null);
  const [jsHeap, setJsHeap] = useState<{ usedMb: number; limitMb: number; percent: number } | null>(null);
  const [bugDesc, setBugDesc] = useState('');
  const [lastPressedKey, setLastPressedKey] = useState<string>('Nhấn phím bất kỳ để kiểm tra...');
  const [gamepadInfo, setGamepadInfo] = useState<{ connected: boolean; id: string; buttonsPressed: number[] }>({
    connected: false,
    id: 'Chưa kết nối tay cầm',
    buttonsPressed: [],
  });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open || tab !== 'news') return;
    if (settings.lastSeenPatchVersion !== PATCH_NOTES[0]?.version) {
      onUpdateSettings({ lastSeenPatchVersion: PATCH_NOTES[0]?.version || '' });
    }
  }, [open, tab, settings.lastSeenPatchVersion, onUpdateSettings]);

  useEffect(() => {
    if (!open || tab !== 'diagnostics') return;
    const probed = probeBrowserCapabilities(getCanvas());
    setCaps(probed);
    setJsHeap(getJsHeapMetrics());
    void estimateStorageUsage().then(setStorageInfo);
    const saveOk = verifySaveChecksum(saveState);
    void measureServerPing()
      .then((pingRes) => {
        setGoLiveChecks(
          evaluateGoLiveReadiness({
            caps: probed,
            serverReachable: Boolean(pingRes.health.ok),
            latencyMs: pingRes.latencyMs,
            hasSecurityHeaders: Boolean(pingRes.health.security?.httpSecurityHeaders),
            compressionGzip: Boolean(pingRes.health.security?.compressionGzip),
            saveChecksumOk: saveOk,
          }),
        );
      })
      .catch(() => {
        setGoLiveChecks(
          evaluateGoLiveReadiness({
            caps: probed,
            serverReachable: false,
            latencyMs: null,
            hasSecurityHeaders: false,
            compressionGzip: false,
            saveChecksumOk: saveOk,
          }),
        );
      });
  }, [open, tab, getCanvas, saveState]);

  useEffect(() => {
    if (!open || tab !== 'controls') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      setLastPressedKey(`${e.code} (${e.key === ' ' ? 'Space' : e.key})`);
    };
    window.addEventListener('keydown', onKeyDown);
    const gpInterval = window.setInterval(() => {
      try {
        const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
        if (pads.length > 0 && pads[0]) {
          const gp = pads[0];
          const pressed: number[] = [];
          gp.buttons.forEach((b, i) => {
            if (b.pressed) pressed.push(i);
          });
          setGamepadInfo({ connected: true, id: gp.id, buttonsPressed: pressed });
        } else {
          setGamepadInfo({ connected: false, id: 'Chưa kết nối tay cầm (cắm USB/Bluetooth rồi bấm nút bất kỳ)', buttonsPressed: [] });
        }
      } catch {
        // Ignore gamepad read error
      }
    }, 120);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearInterval(gpInterval);
    };
  }, [open, tab]);

  if (!open) return null;

  const tabs: Array<{ id: HubTabId; label: string; icon: React.ReactNode }> = [
    { id: 'portal_home', label: t.tabOnlinePortal, icon: <Server className="w-3.5 h-3.5" /> },
    { id: 'online_rank', label: t.tabOnlineRank, icon: <Globe className="w-3.5 h-3.5" /> },
    { id: 'community', label: t.tabCommunity, icon: <Users className="w-3.5 h-3.5" /> },
    {
      id: 'rewards',
      label: currentUser && currentUser.unclaimedMail > 0 ? `${t.tabRewards} (${currentUser.unclaimedMail})` : t.tabRewards,
      icon: <Gift className="w-3.5 h-3.5" />,
    },
    { id: 'support_admin', label: t.tabSupportAdmin, icon: <LifeBuoy className="w-3.5 h-3.5" /> },
    { id: 'overview', label: t.tabOverview, icon: <User className="w-3.5 h-3.5" /> },
    { id: 'achievements', label: `${t.tabAchievements} (${career.unlockedAchievementIds.length}/12)`, icon: <Award className="w-3.5 h-3.5" /> },
    { id: 'leaderboard', label: t.tabLeaderboard, icon: <Trophy className="w-3.5 h-3.5" /> },
    { id: 'gallery', label: `${t.tabGallery} (${screenshots.length})`, icon: <ImageIcon className="w-3.5 h-3.5" /> },
    { id: 'customize', label: t.tabCustomize, icon: <Sliders className="w-3.5 h-3.5" /> },
    { id: 'controls', label: t.tabControls, icon: <Keyboard className="w-3.5 h-3.5" /> },
    {
      id: 'news',
      label:
        settings.lastSeenPatchVersion !== PATCH_NOTES[0]?.version
          ? `${t.tabNews} (${t.newsBadgeNew})`
          : t.tabNews,
      icon: <FileText className="w-3.5 h-3.5" />,
    },
    { id: 'diagnostics', label: t.tabDiagnostics, icon: <Bug className="w-3.5 h-3.5" /> },
    { id: 'legal', label: t.tabLegal, icon: <HelpCircle className="w-3.5 h-3.5" /> },
  ];

  const handleCopyShareLink = async () => {
    const url = new URL(window.location.href);
    url.searchParams.set('map', hud.mapId);
    url.searchParams.set('hero', hud.characterId);
    url.searchParams.set('quality', quality);
    const link = url.toString();
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Omega Realm 3D',
          text: `Tham chiến cùng ${hud.characterName} tại ${hud.mapName} trên Omega Realm 3D!`,
          url: link,
        });
        onToast('Đã chia sẻ liên kết trận đấu!');
        return;
      }
    } catch {
      // Fallback to clipboard
    }
    try {
      await navigator.clipboard.writeText(link);
      onToast('Đã sao chép liên kết chia sẻ Map & Tướng vào bộ nhớ tạm!');
    } catch {
      onToast(link);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const res = importSaveFromJsonText(text);
    if (!res.ok) {
      onToast(res.error);
      return;
    }
    onImportSaveSuccess(res.state);
    onToast('Khôi phục bản lưu JSON thành công (đã xác thực Checksum)!');
  };

  const handleCopyAchievementCard = async () => {
    const summary = [
      '=== OMEGA REALM 3D · HỒ SƠ CHIẾN BINH ===',
      `Tướng: ${hud.characterName} (Lv.${saveState.level})`,
      `Đại lục: ${hud.mapName}`,
      `Boss đã hạ: ${saveState.defeatedBossIds.length} · Quái đã hạ: ${career.killsMonsters}`,
      `Tốc độ cực đại: ${Math.round(career.highestSpeedKmh)} km/h`,
      `Thành tựu mở khóa: ${career.unlockedAchievementIds.length}/12`,
      `Link chơi ngay: ${window.location.origin}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(summary);
      onToast('Đã sao chép Thẻ Thành Tích để chia sẻ!');
    } catch {
      onToast('Không thể truy cập clipboard trình duyệt.');
    }
  };

  const handleCopyBugReport = async () => {
    const report = {
      app: 'Omega Realm 3D',
      generatedAt: new Date().toISOString(),
      userDescription: bugDesc.trim() || '(Không có mô tả thêm)',
      gameState: {
        heroId: hud.characterId,
        heroName: hud.characterName,
        mapId: hud.mapId,
        level: saveState.level,
        quality,
        fps: hud.fps,
        frameTimeMs: hud.frameTimeMs,
        drawCalls: hud.drawCalls,
      },
      browser: caps || probeBrowserCapabilities(getCanvas()),
      userAgent: navigator.userAgent,
    };
    const json = JSON.stringify(report, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      onToast('Đã sao chép Báo Cáo Chẩn Đoán & Thiết Bị (JSON)!');
    } catch {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `omega-bug-report-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onToast('Đã tải xuống file Báo Cáo Chẩn Đoán (.json)!');
    }
  };

  const playMins = Math.floor(career.totalPlaySeconds / 60);
  const playSecs = career.totalPlaySeconds % 60;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Omega Realm 3D Game Hub"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-3 md:p-6 backdrop-blur-sm"
    >
      <div className="sro-panel w-full max-w-6xl h-[88vh] rounded-xl flex flex-col overflow-hidden text-[#efe6cf]">
        {/* Header Bar */}
        <div className="px-5 py-3.5 border-b border-[#8a7243]/40 flex flex-wrap items-center justify-between gap-3 bg-[#120e0a]/90">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="font-display text-lg font-bold text-[#f3d58a] whitespace-nowrap">
              Trung Tâm Cổng Game & Hệ Thống
            </h2>
            <span className="text-xs text-[#9f8f70] hidden sm:inline">
              {hud.characterName} · Lv.{saveState.level} · {hud.mapName}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth(currentUser ? 'profile' : 'register')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-bold whitespace-nowrap ${
                currentUser
                  ? 'border-emerald-400/60 bg-[#0e2219] text-emerald-200'
                  : 'border-[#c8a55b]/80 bg-[#231b11] hover:bg-[#332717] text-[#f3d58a]'
              }`}
            >
              {currentUser ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
              <span>{currentUser ? `@${currentUser.handle}` : t.registerAccount}</span>
            </button>
            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#8a7243]/70 bg-[#1a1510] hover:bg-[#2a2117] text-xs font-semibold whitespace-nowrap"
              title="Tìm nhanh tính năng, tướng, boss [Ctrl+K]"
            >
              <Search className="w-3.5 h-3.5 text-[#f3d58a]" />
              <span className="hidden lg:inline">{t.commandSearch}</span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="p-1.5 rounded-md border border-[#8a7243]/70 bg-[#1a1510] hover:bg-[#2a2117] text-[#efe6cf]"
              title={muted ? 'Bật âm thanh nhanh' : 'Tắt âm thanh nhanh'}
              aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            >
              {muted ? <VolumeX className="w-4 h-4 text-[#9f8f70]" /> : <Volume2 className="w-4 h-4 text-[#f3d58a]" />}
            </button>
            <PWAInstallButton t={t} compact />
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#8a7243]/70 bg-[#1a1510] hover:bg-[#2a2117] text-xs font-semibold whitespace-nowrap"
            >
              <Maximize2 className="w-3.5 h-3.5 text-[#f3d58a]" />
              <span className="hidden sm:inline">{isFullscreen ? t.fullscreenExit : t.fullscreenEnter}</span>
            </button>
            <button
              type="button"
              onClick={() => onCaptureScreenshot(false)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-sky-400/60 bg-[#102030] hover:bg-[#163048] text-xs font-semibold text-sky-200 whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.photoBtn}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md border border-[#8a7243]/60 bg-[#1a1510] hover:bg-[#2c2218] text-[#efe6cf]"
              aria-label="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body Layout: Left Navigation + Scrollable Right Content */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row">
          <aside className="md:w-60 shrink-0 border-b md:border-b-0 md:border-r border-[#8a7243]/35 bg-[#100d09]/80 p-2.5 flex md:flex-col gap-1 overflow-x-auto md:overflow-y-auto">
            {tabs.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 text-left ${
                    active
                      ? 'bg-[#c8a55b] text-[#140f09]'
                      : 'text-[#cbb88f] hover:bg-[#221b13] hover:text-[#f3d58a]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}

            <div className="hidden md:block mt-auto pt-3 border-t border-[#8a7243]/30 space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenTitleScreen();
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#8a7243]/60 bg-[#1a1510] hover:bg-[#2a2117] text-xs font-semibold text-[#f3d58a]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Về Màn Hình Chờ</span>
              </button>
            </div>
          </aside>

          <section className="flex-1 min-w-0 overflow-y-auto p-5 space-y-6">
            {tab === 'portal_home' && (
              <OnlinePortalHomeView
                currentUser={currentUser}
                bootstrap={bootstrap}
                hud={hud}
                saveState={saveState}
                career={career}
                settings={settings}
                quality={quality}
                onRefreshBootstrap={onRefreshBootstrap}
                onUserUpdated={onUserUpdated}
                onUpdateSettings={onUpdateSettings}
                onApplyQualityPreset={onApplyQualityPreset}
                onOpenAuth={onOpenAuth}
                onToast={onToast}
                getCanvas={getCanvas}
              />
            )}

            {tab === 'online_rank' && (
              <OnlineLeaderboardAndDirectoryView
                currentUser={currentUser}
                bootstrap={bootstrap}
                hud={hud}
                saveState={saveState}
                career={career}
                settings={settings}
                quality={quality}
                onRefreshBootstrap={onRefreshBootstrap}
                onUserUpdated={onUserUpdated}
                onUpdateSettings={onUpdateSettings}
                onApplyQualityPreset={onApplyQualityPreset}
                onOpenAuth={onOpenAuth}
                onToast={onToast}
                getCanvas={getCanvas}
              />
            )}

            {tab === 'community' && (
              <OnlineCommunityAndWikiView
                currentUser={currentUser}
                bootstrap={bootstrap}
                hud={hud}
                saveState={saveState}
                career={career}
                settings={settings}
                quality={quality}
                onRefreshBootstrap={onRefreshBootstrap}
                onUserUpdated={onUserUpdated}
                onUpdateSettings={onUpdateSettings}
                onApplyQualityPreset={onApplyQualityPreset}
                onOpenAuth={onOpenAuth}
                onToast={onToast}
                getCanvas={getCanvas}
              />
            )}

            {tab === 'rewards' && (
              <OnlineRewardsView
                currentUser={currentUser}
                bootstrap={bootstrap}
                hud={hud}
                saveState={saveState}
                career={career}
                settings={settings}
                quality={quality}
                onRefreshBootstrap={onRefreshBootstrap}
                onUserUpdated={onUserUpdated}
                onUpdateSettings={onUpdateSettings}
                onApplyQualityPreset={onApplyQualityPreset}
                onOpenAuth={onOpenAuth}
                onToast={onToast}
                getCanvas={getCanvas}
              />
            )}

            {tab === 'support_admin' && (
              <SupportFaqAndAdminView
                currentUser={currentUser}
                bootstrap={bootstrap}
                hud={hud}
                saveState={saveState}
                career={career}
                settings={settings}
                quality={quality}
                onRefreshBootstrap={onRefreshBootstrap}
                onUserUpdated={onUserUpdated}
                onUpdateSettings={onUpdateSettings}
                onApplyQualityPreset={onApplyQualityPreset}
                onOpenAuth={onOpenAuth}
                onToast={onToast}
                getCanvas={getCanvas}
              />
            )}

            {/* TAB 1: PROFILE, LAUNCHER & SAVE BACKUP */}
            {tab === 'overview' && (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <StatBox label="Thời Gian Chơi" value={`${playMins}p ${playSecs}s`} sub={`${career.sessionsCount} phiên đăng nhập`} />
                  <StatBox label="Chiến Tích Quái / Boss" value={`${career.killsMonsters} · ${saveState.defeatedBossIds.length} Boss`} sub={`Kịch bản xong: ${saveState.completedScenarioIds.length}`} />
                  <StatBox label="Tốc Độ & Cấp Cao Nhất" value={`${Math.round(career.highestSpeedKmh)} km/h`} sub={`Lv.${Math.max(career.highestLevel, saveState.level)} · ${saveState.gold.toLocaleString('vi-VN')} Vàng`} />
                  <StatBox label="Khám Phá Thế Giới" value={`${career.mapsVisited.length}/10 Đại Lục`} sub={`${career.heroesPlayed.length} tướng đã xuất trận`} />
                </div>

                {/* Quick Launcher Grid (Organizes secondary drawers cleanly) */}
                <div>
                  <h3 className="text-sm font-bold text-[#f3d58a] mb-2.5">Mở Nhanh Phân Hệ Chiến Trường</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                    {[
                      { id: 'roster' as const, label: '5.000 Tướng', icon: <Users className="w-4 h-4 text-[#f3d58a]" /> },
                      { id: 'bosses' as const, label: '1.000 Boss Titan', icon: <Crown className="w-4 h-4 text-rose-400" /> },
                      { id: 'scenarios' as const, label: '1.000 Kịch Bản', icon: <Flag className="w-4 h-4 text-amber-400" /> },
                      { id: 'maps' as const, label: '10 Đại Lục', icon: <MapIcon className="w-4 h-4 text-sky-400" /> },
                      { id: 'skills' as const, label: 'Kho Kỹ Năng [K]', icon: <Sparkles className="w-4 h-4 text-amber-300" /> },
                      { id: 'movement' as const, label: 'Thần Hành 200+ [L]', icon: <Activity className="w-4 h-4 text-sky-300" /> },
                      { id: 'gear' as const, label: 'Trang Bị & Ngoại Trang', icon: <Shield className="w-4 h-4 text-emerald-400" /> },
                      { id: 'quests' as const, label: 'Nhiệm Vụ Cốt Truyện', icon: <ScrollText className="w-4 h-4 text-amber-200" /> },
                      { id: 'studio' as const, label: 'AAA Studio & Video', icon: <Activity className="w-4 h-4 text-emerald-300" /> },
                      { id: 'audio' as const, label: 'Âm Thanh 3D & Nhạc', icon: <Sliders className="w-4 h-4 text-[#f3d58a]" /> },
                      { id: 'dialogue' as const, label: 'Thoại 21.5K AI', icon: <MessageSquare className="w-4 h-4 text-rose-300" /> },
                      { id: 'inspector' as const, label: 'Kiến Trúc & Seed 3D', icon: <Database className="w-4 h-4 text-cyan-300" /> },
                    ].map((btn) => (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenGameDrawer(btn.id);
                        }}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-[#8a7243]/55 bg-[#18130e] hover:bg-[#261e16] text-xs font-semibold text-[#efe6cf] transition-colors text-left"
                      >
                        {btn.icon}
                        <span className="truncate">{btn.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Save Backup + Match Deep-Link Share */}
                <div className="pt-4 border-t border-[#8a7243]/35 grid md:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-[#8a7243]/45 bg-[#15110c] p-4 space-y-2.5">
                    <h3 className="text-sm font-bold text-[#f3d58a]">Sao Lưu & Khôi Phục Tiến Trình (.JSON)</h3>
                    <p className="text-xs text-[#cbb88f] leading-relaxed">
                      Dữ liệu RPG được tự động lưu song song vào LocalStorage và IndexedDB kèm Checksum FNV-1a. Hãy tải file dự phòng trước khi đổi máy hoặc dọn trình duyệt.
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          exportSaveAsJsonFile(saveState);
                          onToast('Đã tải xuống file Save JSON dự phòng!');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#c8a55b] hover:bg-[#dfba6b] text-[#140f09] text-xs font-bold"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Xuất File Save (.json)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#8a7243]/80 bg-[#1e1812] hover:bg-[#2b231a] text-xs font-semibold text-[#efe6cf]"
                      >
                        <Upload className="w-3.5 h-3.5 text-sky-300" />
                        <span>Nhập / Khôi Phục Save</span>
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="application/json,.json"
                        onChange={(e) => void handleImportFile(e)}
                        className="hidden"
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#8a7243]/45 bg-[#15110c] p-4 space-y-2.5">
                    <h3 className="text-sm font-bold text-[#f3d58a]">Chia Sẻ Trận Đấu & Liên Kết Trực Tiếp</h3>
                    <p className="text-xs text-[#cbb88f] leading-relaxed">
                      Tạo đường dẫn URL chứa sẵn Đại Lục ({hud.mapId}), Tướng ({hud.characterId}) và mức Đồ họa ({quality}) để gửi bạn bè vào cùng cấu hình.
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleCopyShareLink()}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-sky-400/60 bg-[#102030] hover:bg-[#173048] text-xs font-bold text-sky-100"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Sao Chép / Chia Sẻ Link Trận</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopyAchievementCard()}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#8a7243]/70 bg-[#1e1812] hover:bg-[#2b231a] text-xs font-semibold text-[#efe6cf]"
                      >
                        <ClipboardCopy className="w-3.5 h-3.5 text-amber-300" />
                        <span>Chép Thẻ Thành Tích</span>
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* TAB 2: 12 ACHIEVEMENTS & BEGINNER ONBOARDING TOUR */}
            {tab === 'achievements' && (
              <div className="space-y-6">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <h3 className="text-sm font-bold text-[#f3d58a]">
                      Lộ Trình Tân Thủ ({settings.onboardingSteps.length}/{ONBOARDING_STEPS.length} Bước)
                    </h3>
                    {settings.onboardingDone && (
                      <span className="text-xs font-semibold text-emerald-300">Đã hoàn tất hướng dẫn cơ bản</span>
                    )}
                  </div>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2">
                    {ONBOARDING_STEPS.map((st, idx) => {
                      const done = settings.onboardingSteps.includes(st.id);
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => onToggleOnboardingStep(st.id)}
                          className={`p-3 rounded-lg border text-left transition-colors ${
                            done
                              ? 'border-emerald-400/60 bg-[#0e2219]'
                              : 'border-[#8a7243]/45 bg-[#15110c] hover:bg-[#1e1812]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
                            <span className={done ? 'text-emerald-300' : 'text-[#f3d58a]'}>
                              0{idx + 1}. {settings.language === 'en' ? st.titleEn : st.titleVi}
                            </span>
                            {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                          </div>
                          <p className="text-[11px] text-[#cbb88f] mt-1 leading-snug">
                            {settings.language === 'en' ? st.descEn : st.descVi}
                          </p>
                          <div className="mt-1.5 font-mono-tabular text-[10px] text-sky-300">{st.keyHint}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-4 border-t border-[#8a7243]/35">
                  <h3 className="text-sm font-bold text-[#f3d58a] mb-3">
                    12 Thành Tựu & Danh Hiệu Chiến Binh ({career.unlockedAchievementIds.length}/12)
                  </h3>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {ACHIEVEMENTS_CATALOG.map((ach) => {
                      const unlocked = career.unlockedAchievementIds.includes(ach.id);
                      const prog = ach.progress(career, saveState);
                      const pct = Math.min(100, Math.round((prog.cur / Math.max(1, prog.target)) * 100));
                      return (
                        <div
                          key={ach.id}
                          className={`p-3.5 rounded-xl border ${
                            unlocked ? 'border-[#c8a55b]/75 bg-[#1c160f]' : 'border-[#8a7243]/35 bg-[#13100c]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-xs text-[#9f8f70]">
                                {ach.tier} · Danh hiệu: <span className="text-[#f3d58a]">{ach.rewardTitle}</span>
                              </div>
                              <div className="text-sm font-bold text-white mt-0.5">
                                {settings.language === 'en' ? ach.titleEn : ach.titleVi}
                              </div>
                            </div>
                            <span
                              className={`text-[11px] font-bold shrink-0 ${
                                unlocked ? 'text-emerald-300' : 'text-[#9f8f70]'
                              }`}
                            >
                              {unlocked ? 'ĐÃ MỞ' : `${pct}%`}
                            </span>
                          </div>
                          <p className="text-xs text-[#cbb88f] mt-1">
                            {settings.language === 'en' ? ach.descEn : ach.descVi}
                          </p>
                          <div className="mt-2 h-1.5 w-full rounded-sm sro-groove overflow-hidden">
                            <div
                              className={`h-full transition-all ${unlocked ? 'bg-emerald-400' : 'sro-xp-fill'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="mt-1 text-right font-mono-tabular text-[10px] text-[#b9aa8a]">
                            {prog.cur} / {prog.target}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: HALL OF FAME LEADERBOARD */}
            {tab === 'leaderboard' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#f3d58a]">Bảng Danh Vọng & Kỷ Lục Chinh Phục</h3>
                    <p className="text-xs text-[#cbb88f] mt-0.5">
                      Lưu giữ những cột mốc chiến đấu xuất sắc nhất của bạn trên trình duyệt.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyAchievementCard()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#8a7243]/70 bg-[#1a1510] hover:bg-[#2a2117] text-xs font-semibold"
                    >
                      <ClipboardCopy className="w-3.5 h-3.5 text-sky-300" />
                      <span>Sao Chép Thẻ Thành Tích</span>
                    </button>
                    <button
                      type="button"
                      onClick={onRecordHallOfFame}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#c8a55b] hover:bg-[#dfba6b] text-[#140f09] text-xs font-bold"
                    >
                      <Trophy className="w-3.5 h-3.5" />
                      <span>Ghi Danh Kỷ Lục Hiện Tại</span>
                    </button>
                  </div>
                </div>

                {hallOfFame.length === 0 ? (
                  <div className="rounded-xl border border-[#8a7243]/35 bg-[#14100c] p-8 text-center text-xs text-[#9f8f70]">
                    Chưa có bản ghi danh nào. Hãy nhấn &ldquo;Ghi Danh Kỷ Lục Hiện Tại&rdquo; để lưu cột mốc đầu tiên!
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-[#8a7243]/40">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#18130e] text-[#cbb88f] border-b border-[#8a7243]/35">
                        <tr>
                          <th className="px-3 py-2.5">#</th>
                          <th className="px-3 py-2.5">Chiến Tướng</th>
                          <th className="px-3 py-2.5">Cấp</th>
                          <th className="px-3 py-2.5">Boss Hạ</th>
                          <th className="px-3 py-2.5">Tốc Độ Max</th>
                          <th className="px-3 py-2.5">Đại Lục</th>
                          <th className="px-3 py-2.5">Thời Điểm</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 bg-[#120e0a]">
                        {hallOfFame.map((row, idx) => (
                          <tr key={row.id} className="hover:bg-[#1b1510]">
                            <td className="px-3 py-2.5 font-mono-tabular font-bold text-[#f3d58a]">{idx + 1}</td>
                            <td className="px-3 py-2.5 font-semibold text-white">{row.heroName}</td>
                            <td className="px-3 py-2.5 font-mono-tabular">Lv.{row.level}</td>
                            <td className="px-3 py-2.5 font-mono-tabular text-rose-300">{row.defeatedBosses}</td>
                            <td className="px-3 py-2.5 font-mono-tabular text-sky-300">{Math.round(row.highestSpeedKmh)} km/h</td>
                            <td className="px-3 py-2.5 text-[#cbb88f]">{row.mapName}</td>
                            <td className="px-3 py-2.5 font-mono-tabular text-[#9f8f70]">
                              {new Date(row.recordedAt).toLocaleString('vi-VN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: PHOTO MODE & SCREENSHOT GALLERY */}
            {tab === 'gallery' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#f3d58a]">Photo Mode & Thư Viện Ảnh Chiến Trường</h3>
                    <p className="text-xs text-[#cbb88f] mt-0.5">
                      Nhấn [F9] bất kỳ lúc nào để chụp ảnh 3D tức thì và tải về định dạng PNG/JPEG sắc nét.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onCaptureScreenshot(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#c8a55b] hover:bg-[#dfba6b] text-[#140f09] text-xs font-bold"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Chụp Cảnh 3D Sạch (Không HUD)</span>
                    </button>
                  </div>
                </div>

                {screenshots.length === 0 ? (
                  <div className="rounded-xl border border-[#8a7243]/35 bg-[#14100c] p-8 text-center text-xs text-[#9f8f70]">
                    Thư viện chưa có ảnh chụp nào. Hãy bấm nút chụp phía trên hoặc nhấn phím [F9] trong trận đấu.
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {screenshots.map((shot) => (
                      <div key={shot.id} className="rounded-xl border border-[#8a7243]/45 bg-[#14100c] overflow-hidden flex flex-col">
                        <button
                          type="button"
                          onClick={() => setPreviewShot(shot)}
                          className="aspect-video w-full bg-black overflow-hidden"
                        >
                          <img
                            src={shot.dataUrl}
                            alt={`${shot.heroName} — ${shot.mapName}`}
                            className="w-full h-full object-cover hover:scale-[1.02] transition-transform"
                          />
                        </button>
                        <div className="p-2.5 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-bold text-[#f3d58a] truncate">{shot.heroName}</div>
                            <div className="text-[11px] text-[#9f8f70] truncate">
                              {shot.mapName} · {new Date(shot.createdAt).toLocaleTimeString('vi-VN')}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <a
                              href={shot.dataUrl}
                              download={`omega-realm-${shot.id}.png`}
                              className="p-1.5 rounded bg-[#221b13] hover:bg-[#33281d] text-[#f3d58a]"
                              title="Tải ảnh"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() => onDeleteScreenshot(shot.id)}
                              className="p-1.5 rounded bg-[#2a1414] hover:bg-[#3f1c1c] text-rose-300"
                              title="Xóa ảnh"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {previewShot && (
                  <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/90 p-4">
                    <div className="max-w-5xl w-full space-y-3">
                      <div className="flex items-center justify-between text-xs text-[#efe6cf]">
                        <span>{previewShot.heroName} · {previewShot.mapName}</span>
                        <button
                          type="button"
                          onClick={() => setPreviewShot(null)}
                          className="px-3 py-1 rounded bg-white/10 hover:bg-white/20"
                        >
                          Đóng Ảnh
                        </button>
                      </div>
                      <img src={previewShot.dataUrl} alt="Preview" className="w-full max-h-[80vh] object-contain rounded-lg border border-white/15" />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: HUD CUSTOMIZER, ACCESSIBILITY & LANGUAGE */}
            {tab === 'customize' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#f3d58a]">Tùy Chỉnh Giao Diện HUD, Trợ Năng & Ngôn Ngữ</h3>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateSettings(DEFAULT_WEB_SETTINGS);
                      onToast('Đã khôi phục mặc định giao diện HUD Web!');
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#8a7243]/60 text-xs hover:bg-white/5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Đặt Lại Mặc Định
                  </button>
                </div>

                {/* 4 HUD Accent Theme Presets */}
                <div className="rounded-xl border border-[#8a7243]/40 bg-[#15110c] p-4 space-y-3">
                  <div className="text-xs font-bold text-[#efe6cf]">Bảng Màu Khung HUD (Theme Preset)</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {([
                      { id: 'bronze', label: 'Đồng Cổ Kim (Bronze)', swatch: '#c8a55b' },
                      { id: 'frost', label: 'Hàn Băng Lam (Frost)', swatch: '#38bdf8' },
                      { id: 'crimson', label: 'Huyết Nguyệt (Crimson)', swatch: '#f43f5e' },
                      { id: 'jade', label: 'Ngọc Lục Bảo (Jade)', swatch: '#34d399' },
                    ] as Array<{ id: HudThemePreset; label: string; swatch: string }>).map((th) => (
                      <button
                        key={th.id}
                        type="button"
                        onClick={() => onUpdateSettings({ hudTheme: th.id })}
                        className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                          settings.hudTheme === th.id
                            ? 'border-[#f3d58a] bg-[#2a2117] text-white'
                            : 'border-[#8a7243]/40 bg-[#110e0a] text-[#cbb88f] hover:bg-[#1c1610]'
                        }`}
                      >
                        <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: th.swatch }} />
                        <span className="truncate">{th.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sliders: Scale & Opacity */}
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-[#8a7243]/40 bg-[#15110c] p-4 space-y-2">
                    <div className="flex justify-between text-xs font-semibold">
                      <span>Tỷ Lệ Kích Thước HUD</span>
                      <span className="font-mono-tabular text-[#f3d58a]">{Math.round(settings.hudScale * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.85}
                      max={1.15}
                      step={0.05}
                      value={settings.hudScale}
                      onChange={(e) => onUpdateSettings({ hudScale: Number(e.target.value) })}
                      className="w-full accent-[#c8a55b]"
                    />
                  </div>
                  <div className="rounded-xl border border-[#8a7243]/40 bg-[#15110c] p-4 space-y-2">
                    <div className="flex justify-between text-xs font-semibold">
                      <span>Độ Đậm Nền Bảng HUD</span>
                      <span className="font-mono-tabular text-[#f3d58a]">{Math.round(settings.hudOpacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.65}
                      max={1.0}
                      step={0.05}
                      value={settings.hudOpacity}
                      onChange={(e) => onUpdateSettings({ hudOpacity: Number(e.target.value) })}
                      className="w-full accent-[#c8a55b]"
                    />
                  </div>
                </div>

                {/* Toggles: Modules, Accessibility, Language, Touch Controls */}
                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  {[
                    { key: 'showMinimap' as const, label: 'Hiển thị Radar Minimap góc phải' },
                    { key: 'showMovementDock' as const, label: 'Hiển thị Bảng Thần Hành 10 Tuyệt Chiêu góc trái' },
                    { key: 'showPerfGraph' as const, label: 'Hiển thị Biểu Đồ Hiệu Năng FPS Sparkline' },
                    { key: 'highContrast' as const, label: 'Chế Độ Tương Phản Cao (Accessibility)' },
                    { key: 'reducedMotion' as const, label: 'Giảm Chuyển Động Giao Diện (Reduced Motion)' },
                    { key: 'skipTitleScreen' as const, label: 'Bỏ qua Màn Hình Chờ khi mở lại web' },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border border-[#8a7243]/40 bg-[#15110c] cursor-pointer"
                    >
                      <span>{item.label}</span>
                      <input
                        type="checkbox"
                        checked={settings[item.key]}
                        onChange={(e) => onUpdateSettings({ [item.key]: e.target.checked })}
                        className="w-4 h-4 accent-[#c8a55b]"
                      />
                    </label>
                  ))}
                </div>

                <div className="grid sm:grid-cols-2 gap-4 text-xs">
                  <div className="rounded-xl border border-[#8a7243]/40 bg-[#15110c] p-3.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-semibold">
                      <Globe className="w-4 h-4 text-[#f3d58a]" /> Ngôn Ngữ Cổng Web
                    </span>
                    <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0d0a07]">
                      {(['vi', 'en', 'ja', 'ko'] as WebLang[]).map((lng) => (
                        <button
                          key={lng}
                          type="button"
                          onClick={() => onUpdateSettings({ language: lng })}
                          className={`px-2.5 py-1 rounded text-xs font-bold whitespace-nowrap ${
                            settings.language === lng ? 'bg-[#c8a55b] text-[#140f09]' : 'text-[#cbb88f]'
                          }`}
                        >
                          {WEB_LANG_LABELS[lng]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#8a7243]/40 bg-[#15110c] p-3.5 flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 font-semibold">
                      <Gamepad2 className="w-4 h-4 text-sky-300" /> Tay Cầm Ảo Cảm Ứng
                    </span>
                    <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0d0a07]">
                      {(['auto', 'on', 'off'] as TouchControlsMode[]).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => onUpdateSettings({ touchControlsMode: mode })}
                          className={`px-2.5 py-1 rounded text-xs font-bold ${
                            settings.touchControlsMode === mode ? 'bg-sky-500 text-slate-950' : 'text-[#cbb88f]'
                          }`}
                        >
                          {mode === 'auto' ? 'Tự Động' : mode === 'on' ? 'Luôn Bật' : 'Tắt'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* HUD Refresh Cadence, Bandwidth Mode & Blocked Players Manager */}
                <div className="grid sm:grid-cols-2 gap-4 text-xs">
                  <div className="rounded-xl border border-[#8a7243]/40 bg-[#15110c] p-4 space-y-3">
                    <div className="font-bold text-[#f3d58a] flex items-center gap-2">
                      <Wifi className="w-4 h-4 text-sky-300" /> Tối Ưu Tải HUD & Băng Thông
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>Tần số làm mới giao diện HUD:</span>
                      <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0d0a07]">
                        {([15, 30, 60] as const).map((hz) => (
                          <button
                            key={hz}
                            type="button"
                            onClick={() => onUpdateSettings({ hudRefreshHz: hz })}
                            className={`px-2 py-1 rounded font-mono-tabular font-bold ${
                              settings.hudRefreshHz === hz ? 'bg-[#c8a55b] text-[#140f09]' : 'text-[#cbb88f]'
                            }`}
                          >
                            {hz}Hz
                          </button>
                        ))}
                      </div>
                    </div>
                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <span>Chế Độ Tiết Kiệm Dữ Liệu (Low-Bandwidth)</span>
                      <input
                        type="checkbox"
                        checked={settings.lowBandwidthMode}
                        onChange={(e) => onUpdateSettings({ lowBandwidthMode: e.target.checked })}
                        className="w-4 h-4 accent-[#c8a55b]"
                      />
                    </label>
                  </div>

                  <div className="rounded-xl border border-[#8a7243]/40 bg-[#15110c] p-4 space-y-2.5">
                    <div className="font-bold text-[#f3d58a] flex items-center gap-2">
                      <Ban className="w-4 h-4 text-rose-300" /> Danh Sách Đã Chặn / Ẩn Tin Nhắn
                    </div>
                    {(() => {
                      const allBlocked = Array.from(
                        new Set([...(currentUser?.blockedHandles || []), ...(settings.mutedHandles || [])]),
                      );
                      if (allBlocked.length === 0) {
                        return <div className="text-[#9f8f70]">Chưa chặn người chơi nào.</div>;
                      }
                      return (
                        <div className="flex flex-wrap gap-2">
                          {allBlocked.map((handle) => (
                            <button
                              key={handle}
                              type="button"
                              onClick={() => {
                                const nextMuted = settings.mutedHandles.filter(
                                  (h) => h.toLowerCase() !== handle.toLowerCase(),
                                );
                                onUpdateSettings({ mutedHandles: nextMuted });
                                if (currentUser) {
                                  void PortalApi.unblockPlayer(handle)
                                    .then((res) => onUserUpdated(res.user))
                                    .catch(() => undefined);
                                }
                                onToast(`Đã bỏ chặn @${handle}.`);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-rose-400/40 bg-[#251114] text-rose-200 font-semibold"
                            >
                              <span>@{handle}</span>
                              <span className="text-[#f3d58a]">· Bỏ Chặn</span>
                            </button>
                          ))}
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* Streamer Mode, Healthy Playtime Guard, AFK Guard & Notification Center */}
                <div className="grid sm:grid-cols-2 gap-4 text-xs">
                  <div className="rounded-xl border border-[#8a7243]/40 bg-[#15110c] p-4 space-y-3">
                    <div className="font-bold text-[#f3d58a]">Quyền Riêng Tư Phát Sóng & Bảo Vệ Sức Khỏe</div>
                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <span>Chế Độ Streamer (Ẩn Email & thông tin riêng tư)</span>
                      <input
                        type="checkbox"
                        checked={settings.streamerMode}
                        onChange={(e) => onUpdateSettings({ streamerMode: e.target.checked })}
                        className="w-4 h-4 accent-[#c8a55b]"
                      />
                    </label>
                    <div className="flex items-center justify-between gap-2">
                      <span>Nhắc nghỉ ngơi bảo vệ mắt:</span>
                      <select
                        value={settings.playtimeReminderMinutes}
                        onChange={(e) =>
                          onUpdateSettings({
                            playtimeReminderMinutes: Number(e.target.value) as 0 | 45 | 90 | 120,
                          })
                        }
                        className="rounded border border-[#8a7243]/50 bg-[#0d0a07] px-2 py-1 text-white"
                      >
                        <option value={0}>Tắt</option>
                        <option value={45}>45 phút</option>
                        <option value={90}>90 phút</option>
                        <option value={120}>120 phút</option>
                      </select>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>Màn hình chờ khi Treo Máy (AFK):</span>
                      <select
                        value={settings.afkGuardMinutes}
                        onChange={(e) =>
                          onUpdateSettings({ afkGuardMinutes: Number(e.target.value) as 0 | 5 | 10 })
                        }
                        className="rounded border border-[#8a7243]/50 bg-[#0d0a07] px-2 py-1 text-white"
                      >
                        <option value={0}>Tắt</option>
                        <option value={5}>Sau 5 phút</option>
                        <option value={10}>Sau 10 phút</option>
                      </select>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#8a7243]/40 bg-[#15110c] p-4 space-y-2.5">
                    <div className="font-bold text-[#f3d58a]">Trung Tâm Tùy Chọn Thông Báo</div>
                    {[
                      { k: 'events' as const, label: 'Thông báo Sự Kiện & Bảo Trì Server' },
                      { k: 'mail' as const, label: 'Báo số lượng Quà & Thư chưa nhận' },
                      { k: 'chat' as const, label: 'Thông báo Kênh Chat Cộng Đồng' },
                      { k: 'breakReminder' as const, label: 'Nhắc nhở giờ chơi điều độ' },
                    ].map((opt) => (
                      <label key={opt.k} className="flex items-center justify-between gap-2 cursor-pointer">
                        <span>{opt.label}</span>
                        <input
                          type="checkbox"
                          checked={settings.notifications[opt.k]}
                          onChange={(e) =>
                            onUpdateSettings({
                              notifications: { ...settings.notifications, [opt.k]: e.target.checked },
                            })
                          }
                          className="w-4 h-4 accent-[#c8a55b]"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 6: CONTROLS CHEATSHEET & LIVE INPUT TESTER */}
            {tab === 'controls' && (
              <div className="space-y-5">
                <div className="grid lg:grid-cols-3 gap-4">
                  {KEYBIND_GROUPS.map((grp) => (
                    <div key={grp.title} className="rounded-xl border border-[#8a7243]/40 bg-[#15110c] p-4 space-y-2.5">
                      <h4 className="text-xs font-bold text-[#f3d58a] pb-1.5 border-b border-[#8a7243]/30">
                        {grp.title}
                      </h4>
                      <div className="space-y-2 text-xs">
                        {grp.items.map(([k, desc]) => (
                          <div key={k} className="flex items-start justify-between gap-2">
                            <kbd className="px-1.5 py-0.5 rounded bg-[#0c0a08] border border-[#8a7243]/60 font-mono-tabular text-[11px] text-[#f3d58a] shrink-0">
                              {k}
                            </kbd>
                            <span className="text-[#cbb88f] text-right">{desc}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Live Keyboard & Gamepad Tester */}
                <div className="rounded-xl border border-[#8a7243]/45 bg-[#15110c] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
                      <Gamepad2 className="w-4 h-4 text-sky-300" /> Bộ Kiểm Tra Bàn Phím & Tay Cầm Trực Tiếp
                    </h4>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenGameDrawer('movement');
                      }}
                      className="text-xs font-semibold text-sky-300 hover:underline"
                    >
                      Đổi Phím Thần Hành trong Thần Hành 200+ →
                    </button>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-lg bg-[#0d0a08] border border-white/10">
                      <div className="text-[#9f8f70]">Phím vừa nhấn (KeyboardEvent):</div>
                      <div className="font-mono-tabular font-bold text-[#f3d58a] mt-1">{lastPressedKey}</div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#0d0a08] border border-white/10">
                      <div className="text-[#9f8f70]">Trạng thái Gamepad API:</div>
                      <div className="font-semibold text-emerald-300 mt-1 truncate">
                        {gamepadInfo.connected ? `Đã kết nối: ${gamepadInfo.id}` : gamepadInfo.id}
                      </div>
                      {gamepadInfo.connected && (
                        <div className="font-mono-tabular text-[11px] text-sky-300 mt-0.5">
                          Nút đang giữ: {gamepadInfo.buttonsPressed.length > 0 ? gamepadInfo.buttonsPressed.join(', ') : 'Không'}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 7: PATCH NOTES / NEWS */}
            {tab === 'news' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#f3d58a]">Nhật Ký Cập Nhật & Phiên Bản Mới</h3>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {([
                      { id: 'all', label: 'Tất Cả' },
                      { id: 'security', label: 'Bảo Mật' },
                      { id: 'perf', label: 'Hiệu Năng' },
                      { id: 'feature', label: 'Tính Năng' },
                    ] as const).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setPatchCategory(cat.id)}
                        className={`px-2.5 py-1 rounded font-semibold whitespace-nowrap ${
                          patchCategory === cat.id
                            ? 'bg-[#c8a55b] text-[#140f09]'
                            : 'bg-[#1a1510] text-[#cbb88f] hover:text-[#f3d58a]'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>
                {PATCH_NOTES.filter((note) => patchCategory === 'all' || note.category === patchCategory).map((note, idx) => (
                  <article key={note.version} className="rounded-xl border border-[#8a7243]/40 bg-[#15110c] p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#f3d58a]">
                        {note.version} · {settings.language === 'en' ? note.titleEn : note.titleVi}
                        {idx === 0 && patchCategory === 'all' && (
                          <span className="ml-2 text-[10px] font-extrabold text-emerald-300">{t.newsBadgeNew}</span>
                        )}
                      </span>
                      <span className="font-mono-tabular text-xs text-[#9f8f70]">{note.date}</span>
                    </div>
                    <ul className="list-disc list-inside space-y-1 text-xs text-[#d9ccb2]">
                      {(settings.language === 'en' ? note.highlightsEn : note.highlightsVi).map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            )}

            {/* TAB 8: DIAGNOSTICS, CACHE MANAGER & BUG REPORT */}
            {tab === 'diagnostics' && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-bold text-[#f3d58a] mb-2.5">Kiểm Tra Tương Thích Phần Cứng & Trình Duyệt</h3>
                  {caps && (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                      <CapRow label="WebGL2 3D" ok={caps.webgl2} detail={caps.webglRenderer} />
                      <CapRow label="WebCodecs Video (H.264/VP9)" ok={caps.webCodecs} detail={caps.h264HardwareHint ? 'Sẵn sàng VideoFrame Zero-Copy' : 'Dùng MediaRecorder'} />
                      <CapRow label="WebAudio API 3D" ok={caps.webAudio} detail="HRTF Spatial Audio" />
                      <CapRow label="IndexedDB + Save Local" ok={caps.indexedDb} detail="Tự động lưu có Checksum" />
                      <CapRow label="Fullscreen & Gamepad" ok={caps.fullscreenApi && caps.gamepadApi} detail={`${caps.hardwareThreads} luồng CPU · ${caps.viewport}`} />
                      <CapRow label="WebGPU Probe" ok={caps.webgpu} detail={caps.webgpu ? 'Trình duyệt hỗ trợ WebGPU' : 'Dùng WebGL2 tối ưu'} />
                    </div>
                  )}
                </div>

                {/* Live Frame-Time P95 & JS Heap Memory Telemetry */}
                {(() => {
                  const stability = computeFrameStability(fpsHistoryMs);
                  return (
                    <div className="grid md:grid-cols-2 gap-4 text-xs">
                      <div className="rounded-xl border border-[#8a7243]/40 bg-[#15110c] p-4 space-y-2">
                        <div className="font-bold text-[#f3d58a] flex items-center justify-between">
                          <span>Độ Ổn Định Khung Hình (Frame-Time P95)</span>
                          <span className="font-mono-tabular text-emerald-300">{stability.avgFps} FPS TB</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 font-mono-tabular">
                          <div className="rounded bg-[#100d09] p-2">
                            <div className="text-[10px] text-[#9f8f70]">P95 Frame</div>
                            <div className="font-bold text-white">{stability.p95Ms} ms</div>
                          </div>
                          <div className="rounded bg-[#100d09] p-2">
                            <div className="text-[10px] text-[#9f8f70]">Biến Động</div>
                            <div className="font-bold text-sky-300">{stability.jitterMs} ms</div>
                          </div>
                          <div className="rounded bg-[#100d09] p-2">
                            <div className="text-[10px] text-[#9f8f70]">Rớt &gt;33ms</div>
                            <div className="font-bold text-amber-300">{stability.droppedCount} khung</div>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#8a7243]/40 bg-[#15110c] p-4 space-y-2">
                        <div className="font-bold text-[#f3d58a] flex items-center justify-between">
                          <span>Bộ Nhớ JS Heap & Cập Nhật PWA</span>
                          <button
                            type="button"
                            onClick={() => {
                              void checkForServiceWorkerUpdate().then((res) => {
                                setSwUpdateMsg(res.detail);
                                onToast(res.detail);
                              });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-sky-400/50 bg-[#102030] text-sky-200 font-semibold whitespace-nowrap"
                          >
                            <RefreshCw className="w-3 h-3" /> Kiểm Tra Bản Mới
                          </button>
                        </div>
                        {jsHeap ? (
                          <div className="space-y-1">
                            <div className="flex justify-between font-mono-tabular text-[#cbb88f]">
                              <span>JS Heap đang dùng</span>
                              <span>{jsHeap.usedMb} MB / {jsHeap.limitMb} MB ({jsHeap.percent}%)</span>
                            </div>
                            <div className="h-2 w-full rounded-sm bg-[#0c0a08] overflow-hidden">
                              <div className="h-full bg-emerald-400" style={{ width: `${jsHeap.percent}%` }} />
                            </div>
                          </div>
                        ) : (
                          <div className="text-[#9f8f70]">Trình duyệt ẩn thống kê JS Heap chi tiết để bảo mật bộ nhớ.</div>
                        )}
                        {swUpdateMsg && <div className="text-[11px] text-sky-200">{swUpdateMsg}</div>}
                      </div>
                    </div>
                  );
                })()}

                {/* Automated Go-Live Readiness Inspector */}
                {goLiveChecks.length > 0 && (
                  <div className="rounded-xl border border-[#8a7243]/40 bg-[#15110c] p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-[#f3d58a] flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-emerald-400" /> Trình Kiểm Định Go-Live Xuất Bản Trực Tuyến
                      </h4>
                      <span className="font-mono-tabular font-bold text-emerald-300">
                        {goLiveChecks.filter((c) => c.passed).length}/{goLiveChecks.length} Đạt Chuẩn
                      </span>
                    </div>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {goLiveChecks.map((chk) => (
                        <div key={chk.id} className="rounded-lg border border-white/10 bg-[#100d09] p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-white">{chk.labelVi}</span>
                            <span className={chk.passed ? 'font-bold text-emerald-300' : 'font-bold text-amber-300'}>
                              {chk.passed ? 'ĐẠT' : 'LƯU Ý'}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#9f8f70] mt-0.5 truncate" title={chk.detail}>{chk.detail}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Browser Storage & Safe Cache Cleaner */}
                <div className="rounded-xl border border-[#8a7243]/40 bg-[#15110c] p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1 text-xs">
                    <div className="font-bold text-[#f3d58a]">Bộ Nhớ Trình Duyệt & Cache Âm Thanh</div>
                    <div className="text-[#cbb88f] font-mono-tabular">
                      LocalStorage: {storageInfo?.localStorageKb ?? 0} KB
                      {storageInfo?.usageMb !== null ? ` · Origin Usage: ${storageInfo?.usageMb} MB / ${storageInfo?.quotaMb} MB` : ''}
                      {` · CacheStorage buckets: ${storageInfo?.cacheCount ?? 0}`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const count = await clearMediaCachesSafely();
                      const updated = await estimateStorageUsage();
                      setStorageInfo(updated);
                      onToast(`Đã dọn ${count} kho cache tài nguyên an toàn (giữ nguyên toàn bộ Save RPG)!`);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-amber-400/60 bg-[#2a1d0f] hover:bg-[#3a2815] text-xs font-bold text-amber-200"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Dọn Cache Media (Giữ Save)</span>
                  </button>
                </div>

                {/* Bug Report Exporter */}
                <div className="rounded-xl border border-[#8a7243]/40 bg-[#15110c] p-4 space-y-2.5">
                  <h4 className="text-sm font-bold text-[#f3d58a]">Gửi Phản Hồi / Xuất Báo Cáo Lỗi Kèm Chẩn Đoán</h4>
                  <textarea
                    value={bugDesc}
                    onChange={(e) => setBugDesc(e.target.value)}
                    rows={3}
                    placeholder="Mô tả hiện tượng gặp phải hoặc góp ý tính năng..."
                    className="w-full rounded-lg border border-[#8a7243]/55 bg-[#0c0a08] p-2.5 text-xs text-white placeholder:text-[#7e7056]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopyBugReport()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#c8a55b] hover:bg-[#dfba6b] text-[#140f09] text-xs font-bold"
                  >
                    <Bug className="w-3.5 h-3.5" />
                    <span>Tạo & Sao Chép Báo Cáo Chẩn Đoán</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 9: ABOUT, LEGAL, PRIVACY & ATTRIBUTIONS */}
            {tab === 'legal' && (
              <div className="space-y-4 text-xs text-[#d9ccb2] leading-relaxed">
                <div className="rounded-xl border border-[#8a7243]/40 bg-[#15110c] p-4 space-y-2">
                  <h3 className="text-sm font-bold text-[#f3d58a]">Giới Thiệu Omega Realm 3D</h3>
                  <p>
                    Omega Realm 3D là trò chơi nhập vai hành động thế giới mở chạy trực tiếp trên nền tảng WebGL2 hiện đại, không cần cài đặt nặng, hỗ trợ từ trình duyệt máy tính đến chế độ PWA trên thiết bị di động.
                  </p>
                </div>
                <div className="rounded-xl border border-[#8a7243]/40 bg-[#15110c] p-4 space-y-2">
                  <h3 className="text-sm font-bold text-[#f3d58a]">Chính Sách Quyền Riêng Tư & Dữ Liệu Cục Bộ</h3>
                  <p>
                    Mọi dữ liệu nhân vật, trang bị, ảnh chụp và thành tựu của bạn được lưu cục bộ ngay trên trình duyệt (LocalStorage, IndexedDB, CacheStorage). Ứng dụng không bán hoặc chia sẻ dữ liệu cá nhân cho bên thứ ba. Các yêu cầu tổng hợp giọng nói AI đi qua API máy chủ bảo mật không lưu nội dung lâu dài.
                  </p>
                </div>
                <div className="rounded-xl border border-[#8a7243]/40 bg-[#15110c] p-4 space-y-2">
                  <h3 className="text-sm font-bold text-[#f3d58a]">Điều Khoản Sử Dụng & Ghi Công Tài Nguyên</h3>
                  <p>
                    Hệ thống âm thanh chiến trường sử dụng thư viện hiệu ứng CC0 tổng hợp và WebAudio HRTF; đồ họa 3D dựng bằng Three.js; đóng gói video bằng WebCodecs MP4/WebM Muxer; phông chữ hiển thị Oxanium, Plus Jakarta Sans và JetBrains Mono.
                  </p>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

function StatBox({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-xl border border-[#8a7243]/45 bg-[#15110c] p-3.5">
      <div className="text-[11px] text-[#9f8f70]">{label}</div>
      <div className="font-mono-tabular text-base font-bold text-[#f3d58a] mt-1 truncate">{value}</div>
      <div className="text-[11px] text-[#cbb88f] mt-0.5 truncate">{sub}</div>
    </div>
  );
}

function CapRow({ label, ok, detail }: { label: string; ok: boolean; detail: string }) {
  return (
    <div className="rounded-lg border border-[#8a7243]/40 bg-[#15110c] p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold text-white">{label}</span>
        <span className={`font-bold ${ok ? 'text-emerald-300' : 'text-amber-300'}`}>
          {ok ? 'HỖ TRỢ' : 'DỰ PHÒNG'}
        </span>
      </div>
      <div className="text-[11px] text-[#9f8f70] mt-1 truncate" title={detail}>
        {detail}
      </div>
    </div>
  );
}
