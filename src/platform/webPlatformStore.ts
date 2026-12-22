import {
  createDefaultSaveState,
  persistRpgSaveState,
  PlayerRpgSaveState,
  verifySaveChecksum,
} from '../engine/SaveSystem';

import type { WebLang } from './i18n';

export type HudThemePreset = 'bronze' | 'frost' | 'crimson' | 'jade';
export type TouchControlsMode = 'auto' | 'on' | 'off';

export interface WebPlatformSettings {
  language: WebLang;
  skipTitleScreen: boolean;
  hudScale: number;
  hudOpacity: number;
  hudTheme: HudThemePreset;
  hudRefreshHz: 15 | 30 | 60;
  lowBandwidthMode: boolean;
  lastSeenPatchVersion: string;
  showMinimap: boolean;
  showPerfGraph: boolean;
  showMovementDock: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  touchControlsMode: TouchControlsMode;
  onboardingDone: boolean;
  onboardingSteps: string[];
  streamerMode: boolean;
  playtimeReminderMinutes: 0 | 45 | 90 | 120;
  afkGuardMinutes: 0 | 5 | 10;
  cookieConsentAccepted: boolean;
  dismissedAnnouncementIds: string[];
  mutedHandles: string[];
  pendingCloudSync: boolean;
  notifications: {
    events: boolean;
    chat: boolean;
    mail: boolean;
    sound: boolean;
    breakReminder: boolean;
  };
}

export interface CareerStatsState {
  totalPlaySeconds: number;
  sessionsCount: number;
  killsMonsters: number;
  killsBosses: number;
  highestLevel: number;
  highestSpeedKmh: number;
  screenshotsTaken: number;
  videosExported: number;
  mapsVisited: string[];
  heroesPlayed: string[];
  unlockedAchievementIds: string[];
}

export interface AchievementDef {
  id: string;
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
  tier: 'Đồng' | 'Bạc' | 'Vàng' | 'Truyền Thuyết';
  rewardTitle: string;
  progress: (s: CareerStatsState, save: PlayerRpgSaveState) => { cur: number; target: number };
}

export interface HallOfFameEntry {
  id: string;
  recordedAt: number;
  heroName: string;
  level: number;
  defeatedBosses: number;
  completedScenarios: number;
  mapName: string;
  highestSpeedKmh: number;
  gold: number;
}

export interface GameScreenshotItem {
  id: string;
  createdAt: number;
  dataUrl: string;
  heroName: string;
  mapName: string;
  withoutHud: boolean;
}

export interface ActivityLogEntry {
  id: string;
  at: number;
  kind: 'combat' | 'reward' | 'media' | 'system';
  message: string;
}

export interface PatchNoteItem {
  version: string;
  date: string;
  category: 'security' | 'perf' | 'feature';
  titleVi: string;
  titleEn: string;
  highlightsVi: string[];
  highlightsEn: string[];
}

export interface BrowserCapabilitiesReport {
  webgl2: boolean;
  webglRenderer: string;
  webgpu: boolean;
  webCodecs: boolean;
  h264HardwareHint: boolean;
  webAudio: boolean;
  indexedDb: boolean;
  fullscreenApi: boolean;
  gamepadApi: boolean;
  touchDevice: boolean;
  hardwareThreads: number;
  deviceMemoryGb: number | null;
  viewport: string;
}

const SETTINGS_KEY = 'omega_web_platform_settings_v1';
const CAREER_KEY = 'omega_web_career_stats_v1';
const HOF_KEY = 'omega_web_hall_of_fame_v1';
const GALLERY_KEY = 'omega_web_screenshots_v1';

export function detectSaveDataHint(): boolean {
  try {
    const conn = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    return Boolean(conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g');
  } catch {
    return false;
  }
}

export const DEFAULT_WEB_SETTINGS: WebPlatformSettings = {
  language: 'vi',
  skipTitleScreen: false,
  hudScale: 1,
  hudOpacity: 1,
  hudTheme: 'bronze',
  hudRefreshHz: 60,
  lowBandwidthMode: detectSaveDataHint(),
  lastSeenPatchVersion: '',
  showMinimap: true,
  showPerfGraph: false,
  showMovementDock: true,
  highContrast: false,
  reducedMotion: false,
  touchControlsMode: 'auto',
  onboardingDone: false,
  onboardingSteps: [],
  streamerMode: false,
  playtimeReminderMinutes: 45,
  afkGuardMinutes: 0,
  cookieConsentAccepted: false,
  dismissedAnnouncementIds: [],
  mutedHandles: [],
  pendingCloudSync: false,
  notifications: {
    events: true,
    chat: true,
    mail: true,
    sound: true,
    breakReminder: true,
  },
};

export const DEFAULT_CAREER_STATS: CareerStatsState = {
  totalPlaySeconds: 0,
  sessionsCount: 1,
  killsMonsters: 0,
  killsBosses: 0,
  highestLevel: 1,
  highestSpeedKmh: 0,
  screenshotsTaken: 0,
  videosExported: 0,
  mapsVisited: ['ancient_citadel'],
  heroesPlayed: ['hero-0001'],
  unlockedAchievementIds: ['ach_first_step'],
};

export const ONBOARDING_STEPS: Array<{ id: string; titleVi: string; titleEn: string; descVi: string; descEn: string; keyHint: string }> = [
  {
    id: 'move',
    titleVi: 'Di Chuyển & Khinh Công',
    titleEn: 'Movement & Aerial Mobility',
    descVi: 'Dùng phím W/A/S/D để di chuyển, Space để nhảy và Shift để né đòn.',
    descEn: 'Use W/A/S/D to move, Space to jump, and Shift to dodge.',
    keyHint: 'WASD · Space · Shift',
  },
  {
    id: 'combat',
    titleVi: 'Tấn Công & Tuyệt Chiêu',
    titleEn: 'Combat & Signature Skills',
    descVi: 'Nhấp chuột trái để đánh thường, nhấn 1–6 hoặc Q/E/R/T để tung chiêu.',
    descEn: 'Left-click for basic combo; press 1–6 or Q/E/R/T for skills.',
    keyHint: 'LMB · 1-6 · Q/E/R/T',
  },
  {
    id: 'acrobatics',
    titleVi: 'Nhào Lộn & Siêu Tốc',
    titleEn: 'Acrobatic Flips & Burst Speed',
    descVi: 'Thử bộ chiêu lộn V / ; / \' / / và 10 tuyệt chiêu Thần Hành [L].',
    descEn: 'Try aerial flips (V / ; / \' / /) and 200+ movement skills [L].',
    keyHint: 'V / ; / \' / / · [L]',
  },
  {
    id: 'camera',
    titleVi: 'Đạo Diễn Góc Quay & Auto',
    titleEn: 'Camera Director & Auto-Battle',
    descVi: 'Nhấn [B] bật Auto-Battle, [C] theo dõi Điểm Nóng hoặc [M] xem 10 luồng.',
    descEn: 'Press [B] for Auto-Battle, [C] for Hotspot cam, [M] for 10-Stream.',
    keyHint: 'B · C · N · M',
  },
  {
    id: 'portal',
    titleVi: 'Chụp Ảnh & Sao Lưu Tiến Trình',
    titleEn: 'Photo Mode & Save Backup',
    descVi: 'Nhấn [F9] để chụp ảnh đẹp và mở Cổng Game để xuất file Save dự phòng.',
    descEn: 'Press [F9] for instant screenshots and export JSON save backups in Hub.',
    keyHint: 'F9 · F11 · P',
  },
];

export const ACHIEVEMENTS_CATALOG: AchievementDef[] = [
  {
    id: 'ach_first_step',
    titleVi: 'Khởi Hành Đại Lục',
    titleEn: 'First Footstep',
    descVi: 'Đặt chân vào thế giới mở Omega Realm 3D.',
    descEn: 'Enter the open world of Omega Realm 3D.',
    tier: 'Đồng',
    rewardTitle: 'Tân Binh Đại Lục',
    progress: () => ({ cur: 1, target: 1 }),
  },
  {
    id: 'ach_slayer_25',
    titleVi: 'Kẻ Diệt Quái Thực Thụ',
    titleEn: 'Monster Hunter',
    descVi: 'Hạ gục 25 quái vật hoặc đối thủ trên chiến trường.',
    descEn: 'Defeat 25 monsters or rivals in battle.',
    tier: 'Đồng',
    rewardTitle: 'Thợ Săn Chiến Khu',
    progress: (s) => ({ cur: Math.min(25, s.killsMonsters), target: 25 }),
  },
  {
    id: 'ach_slayer_150',
    titleVi: 'Bá Chủ Chiến Trường',
    titleEn: 'Battlefield Overlord',
    descVi: 'Hạ gục tổng cộng 150 kẻ địch.',
    descEn: 'Defeat a total of 150 enemies.',
    tier: 'Vàng',
    rewardTitle: 'Chiến Thần Bách Thắng',
    progress: (s) => ({ cur: Math.min(150, s.killsMonsters), target: 150 }),
  },
  {
    id: 'ach_boss_1',
    titleVi: 'Kẻ Thách Thức Titan',
    titleEn: 'Titan Challenger',
    descVi: 'Đánh bại ít nhất 1 Boss Titan.',
    descEn: 'Defeat at least 1 Titan Boss.',
    tier: 'Bạc',
    rewardTitle: 'Dũng Sĩ Săn Trùm',
    progress: (_s, save) => ({ cur: Math.min(1, Math.max(_s.killsBosses, save.defeatedBossIds.length)), target: 1 }),
  },
  {
    id: 'ach_boss_10',
    titleVi: 'Đồ Long Tôn Giả',
    titleEn: 'Grand Titan Slayer',
    descVi: 'Chinh phục 10 Boss trong Bách Khoa Boss.',
    descEn: 'Defeat 10 Bosses in the Boss Codex.',
    tier: 'Truyền Thuyết',
    rewardTitle: 'Đồ Long Chí Tôn',
    progress: (s, save) => ({ cur: Math.min(10, Math.max(s.killsBosses, save.defeatedBossIds.length)), target: 10 }),
  },
  {
    id: 'ach_speed_180',
    titleVi: 'Tia Chớp Siêu Thanh',
    titleEn: 'Supersonic Flash',
    descVi: 'Đạt tốc độ di chuyển từ 180 km/h trở lên.',
    descEn: 'Reach a movement speed of 180 km/h or higher.',
    tier: 'Bạc',
    rewardTitle: 'Thần Hành Vô Ảnh',
    progress: (s) => ({ cur: Math.min(180, Math.round(s.highestSpeedKmh)), target: 180 }),
  },
  {
    id: 'ach_explorer_3',
    titleVi: 'Lữ Khách Đa Đại Lục',
    titleEn: 'Realm Explorer',
    descVi: 'Đặt chân tới 3 đại lục khác nhau.',
    descEn: 'Visit 3 different continents.',
    tier: 'Bạc',
    rewardTitle: 'Hành Giả Bát Phương',
    progress: (s) => ({ cur: Math.min(3, s.mapsVisited.length), target: 3 }),
  },
  {
    id: 'ach_heroes_3',
    titleVi: 'Chỉ Huy Quân Đoàn',
    titleEn: 'Legion Commander',
    descVi: 'Trải nghiệm xuất trận với 3 đại tướng khác nhau.',
    descEn: 'Enter battle with 3 different heroes.',
    tier: 'Bạc',
    rewardTitle: 'Soái Ca Bách Tướng',
    progress: (s) => ({ cur: Math.min(3, s.heroesPlayed.length), target: 3 }),
  },
  {
    id: 'ach_level_5',
    titleVi: 'Thăng Hoa Cảnh Giới',
    titleEn: 'Ascendant Warrior',
    descVi: 'Đạt cấp độ nhân vật Lv.5 trở lên.',
    descEn: 'Reach character level 5 or higher.',
    tier: 'Vàng',
    rewardTitle: 'Tông Sư Cảnh Giới',
    progress: (s, save) => ({ cur: Math.min(5, Math.max(s.highestLevel, save.level)), target: 5 }),
  },
  {
    id: 'ach_photo_3',
    titleVi: 'Nhiếp Ảnh Gia Chiến Trường',
    titleEn: 'Combat Photographer',
    descVi: 'Chụp 3 bức ảnh khoảnh khắc bằng Photo Mode [F9].',
    descEn: 'Capture 3 battle moments using Photo Mode [F9].',
    tier: 'Đồng',
    rewardTitle: 'Ký Giả Điện Ảnh',
    progress: (s) => ({ cur: Math.min(3, s.screenshotsTaken), target: 3 }),
  },
  {
    id: 'ach_video_1',
    titleVi: 'Đạo Diễn WebCodecs',
    titleEn: 'Cinema Director',
    descVi: 'Xuất thành công ít nhất 1 video gameplay.',
    descEn: 'Successfully export at least 1 gameplay video.',
    tier: 'Vàng',
    rewardTitle: 'Đạo Diễn 60FPS',
    progress: (s) => ({ cur: Math.min(1, s.videosExported), target: 1 }),
  },
  {
    id: 'ach_veteran_15m',
    titleVi: 'Chiến Binh Bền Bỉ',
    titleEn: 'Dedicated Veteran',
    descVi: 'Tích lũy 15 phút thời gian chinh chiến trên web.',
    descEn: 'Accumulate 15 minutes of active playtime.',
    tier: 'Vàng',
    rewardTitle: 'Hộ Vệ Vĩnh Hằng',
    progress: (s) => ({ cur: Math.min(900, s.totalPlaySeconds), target: 900 }),
  },
];

export const PATCH_NOTES: PatchNoteItem[] = [
  {
    version: 'v3.8 Security & Global Edition',
    date: '2026-12-21',
    category: 'security',
    titleVi: 'Bảo Mật Doanh Nghiệp, Tối Ưu Hệ Thống & Phát Hành Quốc Tế (50 Nâng Cấp Mới)',
    titleEn: 'Enterprise Security, Performance Tuning & Global Publishing (+50 Upgrades)',
    highlightsVi: [
      'Gia cố bảo mật đa tầng: HTTP Security Headers, Rate-Limit chống brute-force đăng nhập, thu hồi phiên mọi thiết bị, Nhật ký bảo mật, Khóa xung đột Cloud Save (#rev) kèm Khôi phục bản trước, xuất/xóa dữ liệu GDPR và lọc liên kết lừa đảo.',
      'Tối ưu mượt mà: Nén Gzip API, ETag 304 cache, ghi đĩa bất đồng bộ, tùy chỉnh tần số cập nhật HUD (15/30/60Hz), đo Frame-Time P95 trực tiếp, bộ tiết kiệm nền & chế độ Tiết Kiệm Dữ Liệu.',
      'Phát hành toàn cầu: Hỗ trợ 4 ngôn ngữ (VI/EN/JA/KO), quy đổi giờ sự kiện theo múi giờ địa phương, Lộ Trình Công Khai, Bảng Chiêu Mộ LFG, Bình Chọn Trực Tiếp, Nhiệm Vụ Web hàng ngày, Thẻ PNG 16:9 & 9:16 cùng Mã QR mời bạn ngoại tuyến.',
    ],
    highlightsEn: [
      'Multi-layer Security: HTTP security headers, login brute-force lockout, global session revocation, Security Audit Log, Cloud Save optimistic revision locking + rollback, GDPR export/delete & chat safety filters.',
      'System Smoothness: Zero-dep Gzip API compression, ETag 304 cache, non-blocking async DB queue, HUD refresh cadence selector (15/30/60Hz), live Frame-Time P95 telemetry & background power saver.',
      'International Live-Ops: 4-language UI (VI/EN/JA/KO), local timezone conversion, Public Roadmap, LFG Party Board, Live Community Polls, Daily Web Missions, 16:9 & 9:16 PNG Cards & offline SVG QR invites.',
    ],
  },
  {
    version: 'v3.7 Online Portal',
    date: '2026-12-21',
    category: 'feature',
    titleVi: 'Phát Hành Online · Đăng Ký Tài Khoản & 50 Nâng Cấp Cổng Web',
    titleEn: 'Online Publishing · Account Registration & 50 Web Portal Upgrades',
    highlightsVi: [
      'Cơ chế Đăng Ký Tài Khoản Game hoàn chỉnh (@handle duy nhất, Chọn Cụm Máy Chủ S1/S2/S3, Tam Đại Phe Phái, Mã Giới Thiệu & Đồng Bộ Cloud Server).',
      'Bảng Xếp Hạng Toàn Cầu theo Chiến Lực/Cấp/Boss, Bang Hội, Kênh Chat Thế Giới, Diễn Đàn Cẩm Nang, Hòm Thư & Giftcode.',
      'Điểm Danh 7 Ngày, Cửa Hàng Ngoại Trang Web, Thẻ PNG Thành Tích, Tìm Nhanh [Ctrl+K], Wiki WebPedia, Hỗ Trợ CSKH & Bảng Điều Hành Admin.',
    ],
    highlightsEn: [
      'Full Online Game Registration (@handle uniqueness check, S1/S2/S3 Shards, Three Factions, Referrals & Server Cloud Sync).',
      'Real-time Global Leaderboard, Clans/Guilds, World Tavern Chat, Strategy Guides, System Mail Inbox & Giftcodes.',
      '7-Day Daily Check-in, Web Cosmetic Shop, Canvas-to-PNG Flex Cards, [Ctrl+K] Command Palette, WebPedia Wiki, Support Tickets & Admin Console.',
    ],
  },
  {
    version: 'v3.6 Web Portal',
    date: '2026-12-21',
    category: 'feature',
    titleVi: 'Nâng Cấp Nền Tảng Web Game Chuyên Nghiệp (30 Tính Năng)',
    titleEn: 'Professional Web Game Platform Upgrade (30 Features)',
    highlightsVi: [
      'Cổng Khởi Động Điện Ảnh (Title Screen), Trung Tâm Game Hub gọn gàng & Menu Hệ Thống [F1].',
      'Hỗ trợ cài đặt PWA (Progressive Web App), Offline banner, SEO Schema VideoGame & Fullscreen [F11].',
      'Hồ sơ chiến binh, 12 Thành Tựu, Bảng Danh Vọng, Sao lưu/Khôi phục file Save .json an toàn.',
      'Chụp ảnh Photo Mode [F9] kèm Thư viện ảnh, Tùy chỉnh HUD (4 tông màu, tỷ lệ, độ mờ), Trợ năng & Tay cầm ảo cho di động.',
    ],
    highlightsEn: [
      'Cinematic Title Screen launch portal, streamlined Game Hub, and System Menu [F1].',
      'Full PWA installability, offline indicator, VideoGame JSON-LD SEO, and Fullscreen toggle [F11].',
      'Career profile, 12 unlockable achievements, Hall of Fame records, and checksum-verified JSON Save Export/Import.',
      'Instant Photo Mode [F9] gallery, HUD Customizer (4 themes, scale/opacity), Accessibility toggles, and virtual touch controls.',
    ],
  },
  {
    version: 'v3.5 Combat & Mobility',
    date: '2026-12-20',
    category: 'feature',
    titleVi: 'Tối Ưu Khinh Công, Nhào Lộn & Tầm Đánh Chưởng',
    titleEn: 'Aerial Acrobatic Flips & +30% Movement Burst',
    highlightsVi: [
      'Tăng +30% tốc độ bứt tốc cho toàn bộ 200+ kỹ năng di chuyển và bộ 4 chiêu nhào lộn.',
      'Auto-Battle & AI tự động phối hợp Lộn Ngược Đá Xoáy, Toàn Phong Thiểm Né và Tam Liên Hoàn Không.',
      'Mở rộng tầm đánh kỹ năng chưởng tầm xa thêm +50 mét và kéo dài Thần Tốc Bộc Phát.',
    ],
    highlightsEn: [
      'Boosted burst speed by +30% across all 200+ movement skills and aerial flip moves.',
      'Auto-Battle & AI now weave aerial flips and backflip evasion attacks naturally.',
      'Extended ranged projectile skill reach by +50m and lengthened God Speed Burst.',
    ],
  },
  {
    version: 'v3.4 Zero-Copy Studio',
    date: '2026-12-19',
    category: 'perf',
    titleVi: 'Kết Xuất Video Zero-Copy GPU & Audio Cache',
    titleEn: 'Zero-Copy WebCodecs H.264 Export & Audio Caching',
    highlightsVi: [
      'Đẩy thẳng VideoFrame từ WebGL canvas sang WebCodecs H.264 phần cứng GPU khi quay không HUD.',
      'Cache thông minh dữ liệu âm thanh & giọng thoại Edge/Gemini vào RAM và CacheStorage.',
    ],
    highlightsEn: [
      'Zero-copy VideoFrame capture directly from the WebGL canvas into hardware-accelerated H.264 encoding.',
      'RAM & CacheStorage caching for synthesized TTS dialogue and CC0 battle audio.',
    ],
  },
];

export function loadWebSettings(): WebPlatformSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_WEB_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<WebPlatformSettings>;
    return {
      ...DEFAULT_WEB_SETTINGS,
      ...parsed,
      onboardingSteps: Array.isArray(parsed.onboardingSteps) ? parsed.onboardingSteps : DEFAULT_WEB_SETTINGS.onboardingSteps,
      dismissedAnnouncementIds: Array.isArray(parsed.dismissedAnnouncementIds)
        ? parsed.dismissedAnnouncementIds
        : DEFAULT_WEB_SETTINGS.dismissedAnnouncementIds,
      mutedHandles: Array.isArray(parsed.mutedHandles) ? parsed.mutedHandles : DEFAULT_WEB_SETTINGS.mutedHandles,
      notifications: {
        ...DEFAULT_WEB_SETTINGS.notifications,
        ...(parsed.notifications && typeof parsed.notifications === 'object' ? parsed.notifications : {}),
      },
    };
  } catch {
    return DEFAULT_WEB_SETTINGS;
  }
}

export function saveWebSettings(settings: WebPlatformSettings) {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function applyWebThemeToDom(settings: WebPlatformSettings) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-hud-theme', settings.hudTheme);
  root.setAttribute('data-high-contrast', settings.highContrast ? 'true' : 'false');
  root.setAttribute('data-reduced-motion', settings.reducedMotion ? 'true' : 'false');
  root.style.setProperty('--hud-opacity', String(settings.hudOpacity));
  root.style.setProperty('--hud-scale', String(settings.hudScale));
}

export function loadCareerStats(): CareerStatsState {
  try {
    const raw = window.localStorage.getItem(CAREER_KEY);
    if (!raw) return { ...DEFAULT_CAREER_STATS };
    const parsed = JSON.parse(raw) as Partial<CareerStatsState>;
    return {
      ...DEFAULT_CAREER_STATS,
      ...parsed,
      mapsVisited: Array.isArray(parsed.mapsVisited) ? parsed.mapsVisited : DEFAULT_CAREER_STATS.mapsVisited,
      heroesPlayed: Array.isArray(parsed.heroesPlayed) ? parsed.heroesPlayed : DEFAULT_CAREER_STATS.heroesPlayed,
      unlockedAchievementIds: Array.isArray(parsed.unlockedAchievementIds)
        ? parsed.unlockedAchievementIds
        : DEFAULT_CAREER_STATS.unlockedAchievementIds,
    };
  } catch {
    return { ...DEFAULT_CAREER_STATS };
  }
}

export function saveCareerStats(stats: CareerStatsState) {
  try {
    window.localStorage.setItem(CAREER_KEY, JSON.stringify(stats));
  } catch {
    // Ignore quota errors
  }
}

export function loadHallOfFame(): HallOfFameEntry[] {
  try {
    const raw = window.localStorage.getItem(HOF_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? (arr as HallOfFameEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveHallOfFame(entries: HallOfFameEntry[]) {
  try {
    window.localStorage.setItem(HOF_KEY, JSON.stringify(entries.slice(0, 20)));
  } catch {
    // Ignore quota errors
  }
}

export function loadScreenshots(): GameScreenshotItem[] {
  try {
    const raw = window.localStorage.getItem(GALLERY_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? (arr as GameScreenshotItem[]) : [];
  } catch {
    return [];
  }
}

export function saveScreenshots(items: GameScreenshotItem[]) {
  try {
    window.localStorage.setItem(GALLERY_KEY, JSON.stringify(items.slice(0, 12)));
  } catch {
    // If quota exceeded, keep latest 4 items
    try {
      window.localStorage.setItem(GALLERY_KEY, JSON.stringify(items.slice(0, 4)));
    } catch {
      // Ignore
    }
  }
}

export function exportSaveAsJsonFile(save: PlayerRpgSaveState) {
  const payload = {
    app: 'Omega Realm 3D',
    exportedAt: new Date().toISOString(),
    save,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `omega-realm-save-lv${save.level}-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    if (a.parentNode) a.parentNode.removeChild(a);
    URL.revokeObjectURL(url);
  }, 1000);
}

export function importSaveFromJsonText(rawText: string): { ok: true; state: PlayerRpgSaveState } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawText) as { save?: PlayerRpgSaveState } & Partial<PlayerRpgSaveState>;
    const candidate = (parsed.save && typeof parsed.save === 'object' ? parsed.save : parsed) as PlayerRpgSaveState;
    if (!candidate || typeof candidate !== 'object' || typeof candidate.activeCharacterId !== 'string') {
      return { ok: false, error: 'File JSON không đúng định dạng dữ liệu Omega Realm 3D.' };
    }
    if (candidate.version === 2 && !verifySaveChecksum(candidate)) {
      return { ok: false, error: 'Checksum bảo toàn dữ liệu không khớp (file có thể đã bị sửa hoặc lỗi).' };
    }
    const base = createDefaultSaveState();
    const merged = persistRpgSaveState({ ...base, ...candidate });
    return { ok: true, state: merged };
  } catch {
    return { ok: false, error: 'Không thể đọc nội dung JSON hợp lệ.' };
  }
}

export function probeBrowserCapabilities(canvas?: HTMLCanvasElement | null): BrowserCapabilitiesReport {
  let webgl2 = false;
  let webglRenderer = 'Không xác định';
  try {
    const gl =
      (canvas?.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (document.createElement('canvas').getContext('webgl2') as WebGL2RenderingContext | null);
    if (gl) {
      webgl2 = true;
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      webglRenderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    }
  } catch {
    // Ignore
  }

  const nav = typeof navigator !== 'undefined' ? navigator : null;
  const deviceMem = nav && 'deviceMemory' in nav ? Number((nav as unknown as { deviceMemory?: number }).deviceMemory) : null;

  return {
    webgl2,
    webglRenderer,
    webgpu: typeof navigator !== 'undefined' && 'gpu' in navigator,
    webCodecs: typeof window !== 'undefined' && 'VideoEncoder' in window,
    h264HardwareHint: typeof window !== 'undefined' && 'VideoEncoder' in window && 'VideoFrame' in window,
    webAudio: typeof window !== 'undefined' && ('AudioContext' in window || 'webkitAudioContext' in window),
    indexedDb: typeof indexedDB !== 'undefined',
    fullscreenApi: typeof document !== 'undefined' && Boolean(document.fullscreenEnabled),
    gamepadApi: typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function',
    touchDevice:
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || (navigator?.maxTouchPoints ?? 0) > 0),
    hardwareThreads: nav?.hardwareConcurrency ?? 4,
    deviceMemoryGb: Number.isFinite(deviceMem) ? deviceMem : null,
    viewport: typeof window !== 'undefined' ? `${window.innerWidth}×${window.innerHeight}` : '1440×900',
  };
}

export async function estimateStorageUsage(): Promise<{
  localStorageKb: number;
  quotaMb: number | null;
  usageMb: number | null;
  cacheCount: number;
}> {
  let lsBytes = 0;
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k) continue;
      lsBytes += k.length + (window.localStorage.getItem(k)?.length || 0);
    }
  } catch {
    // Ignore
  }

  let quotaMb: number | null = null;
  let usageMb: number | null = null;
  try {
    if (navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      if (typeof est.quota === 'number') quotaMb = Math.round(est.quota / (1024 * 1024));
      if (typeof est.usage === 'number') usageMb = Number((est.usage / (1024 * 1024)).toFixed(2));
    }
  } catch {
    // Ignore
  }

  let cacheCount = 0;
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      cacheCount = keys.length;
    }
  } catch {
    // Ignore
  }

  return {
    localStorageKb: Math.round((lsBytes * 2) / 1024),
    quotaMb,
    usageMb,
    cacheCount,
  };
}

export async function clearMediaCachesSafely(): Promise<number> {
  let cleared = 0;
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      for (const k of keys) {
        if (await caches.delete(k)) cleared++;
      }
    }
  } catch {
    // Ignore
  }
  return cleared;
}

export function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function computeFrameStability(frameTimesMs: number[]): {
  p95Ms: number;
  avgFps: number;
  droppedCount: number;
  jitterMs: number;
} {
  if (!frameTimesMs || frameTimesMs.length === 0) {
    return { p95Ms: 16.7, avgFps: 60, droppedCount: 0, jitterMs: 0.4 };
  }
  const sorted = [...frameTimesMs].sort((a, b) => a - b);
  const p95Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  const p95Ms = Number(sorted[p95Idx].toFixed(1));
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const avgMs = sum / sorted.length;
  const avgFps = avgMs > 0 ? Math.min(240, Math.round(1000 / avgMs)) : 60;
  const droppedCount = sorted.filter((ms) => ms > 33.4).length;
  const jitterMs = Number(Math.max(0, p95Ms - sorted[Math.floor(sorted.length * 0.5)]).toFixed(1));
  return { p95Ms, avgFps, droppedCount, jitterMs };
}

export function getJsHeapMetrics(): { usedMb: number; limitMb: number; percent: number } | null {
  try {
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory;
    if (!mem || !mem.jsHeapSizeLimit) return null;
    const usedMb = Number((mem.usedJSHeapSize / (1024 * 1024)).toFixed(1));
    const limitMb = Math.round(mem.jsHeapSizeLimit / (1024 * 1024));
    const percent = Math.min(100, Math.round((mem.usedJSHeapSize / mem.jsHeapSizeLimit) * 100));
    return { usedMb, limitMb, percent };
  } catch {
    return null;
  }
}

export async function checkForServiceWorkerUpdate(): Promise<{
  supported: boolean;
  updated: boolean;
  detail: string;
}> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return { supported: false, updated: false, detail: 'Trình duyệt hiện tại không bật Service Worker.' };
  }
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) {
      return {
        supported: true,
        updated: false,
        detail: 'Chế độ Dev Server đang dùng cache trực tiếp — PWA Worker sẽ tự kích hoạt ở bản Production build.',
      };
    }
    await reg.update();
    if (reg.waiting) {
      reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      return { supported: true, updated: true, detail: 'Đã phát hiện và kích hoạt bản cập nhật Service Worker mới!' };
    }
    return { supported: true, updated: false, detail: 'Ứng dụng đã đang chạy phiên bản mới nhất.' };
  } catch {
    return { supported: true, updated: false, detail: 'Không thể kiểm tra cập nhật khi ngoại tuyến.' };
  }
}

export interface GoLiveCheckItem {
  id: string;
  labelVi: string;
  passed: boolean;
  detail: string;
}

export function evaluateGoLiveReadiness(params: {
  caps: BrowserCapabilitiesReport;
  serverReachable: boolean;
  latencyMs: number | null;
  hasSecurityHeaders: boolean;
  compressionGzip: boolean;
  saveChecksumOk: boolean;
}): GoLiveCheckItem[] {
  const { caps, serverReachable, latencyMs, hasSecurityHeaders, compressionGzip, saveChecksumOk } = params;
  const manifestLink = typeof document !== 'undefined' ? Boolean(document.querySelector('link[rel="manifest"]')) : false;
  const jsonLd = typeof document !== 'undefined' ? Boolean(document.querySelector('script[type="application/ld+json"]')) : false;
  return [
    {
      id: 'gl_webgl2',
      labelVi: 'WebGL2 Hardware Rendering',
      passed: caps.webgl2,
      detail: caps.webgl2 ? caps.webglRenderer : 'Không phát hiện WebGL2',
    },
    {
      id: 'gl_save',
      labelVi: 'Save Checksum Integrity (Anti-Corrupt)',
      passed: saveChecksumOk,
      detail: saveChecksumOk ? 'Hợp lệ · IndexedDB + localStorage' : 'Cảnh báo lệch Checksum',
    },
    {
      id: 'gl_seo',
      labelVi: 'PWA Manifest & Schema.org VideoGame JSON-LD',
      passed: manifestLink || jsonLd,
      detail: jsonLd ? 'Đã khai báo SEO & OpenGraph' : 'Kiểm tra thẻ Meta',
    },
    {
      id: 'gl_api',
      labelVi: 'Online API Gateway & Ping Latency',
      passed: serverReachable,
      detail: serverReachable ? `Online (${latencyMs ?? '?'} ms)` : 'Chế độ Offline / Local',
    },
    {
      id: 'gl_sec',
      labelVi: 'HTTP Security Headers & Gzip Compression',
      passed: hasSecurityHeaders && compressionGzip,
      detail: hasSecurityHeaders ? 'CSP/Nosniff/Rate-Limit + Gzip OK' : 'Chưa đo được từ server',
    },
    {
      id: 'gl_webaudio',
      labelVi: 'WebAudio & Fullscreen Support',
      passed: caps.webAudio && caps.fullscreenApi,
      detail: `Audio: ${caps.webAudio ? 'OK' : 'Off'} · Fullscreen: ${caps.fullscreenApi ? 'OK' : 'Off'}`,
    },
  ];
}

