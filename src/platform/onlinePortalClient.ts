import type { PlayerRpgSaveState } from '../engine/SaveSystem';
import type { CareerStatsState, BrowserCapabilitiesReport } from './webPlatformStore';
import type { GraphicsQuality } from '../types/game';

export type ServerShardId = 'asia-vn-s1' | 'asia-sea-s2' | 'global-s3';
export type FactionId = 'thien_dao' | 'huyet_nguyet' | 'tinh_linh';

export interface PublicPlayerProfile {
  uid: string;
  handle: string;
  displayName: string;
  shardId: ServerShardId;
  faction: FactionId;
  avatarFrame: string;
  webTitle: string;
  bio: string;
  showcaseHeroes: string[];
  level: number;
  bossesDefeated: number;
  monstersKilled: number;
  completedScenarios: number;
  highestSpeedKmh: number;
  powerScore: number;
  clanId: string | null;
  clanTag: string | null;
  fairPlayVerified: boolean;
  lastSyncedAt: number | null;
  createdAt: number;
}

export interface SelfPortalUser extends PublicPlayerProfile {
  email: string;
  referralCode: string;
  referralCount: number;
  loyaltyPoints: number;
  ownedCosmetics: string[];
  checkinStreak: number;
  lastCheckinDate: string | null;
  termsAcceptedAt: number;
  lastLoginAt: number;
  unreadMail: number;
  unclaimedMail: number;
  blockedHandles?: string[];
  securityLogsCount?: number;
}

export interface SecurityLogItem {
  id: string;
  event: string;
  detail: string;
  at: number;
}

export interface MaintenanceStatus {
  active: boolean;
  message: string;
  updatedAt: number;
}

export interface RoadmapItem {
  id: string;
  titleVi: string;
  titleEn: string;
  status: 'shipped' | 'in_progress' | 'planned';
  quarter: string;
  upvotes: number;
}

export interface LfgPostItem {
  id: string;
  uid: string;
  handle: string;
  displayName: string;
  shardId: ServerShardId;
  role: 'dps' | 'tank' | 'mobility';
  goal: string;
  powerScore: number;
  createdAt: number;
}

export interface PollItem {
  id: string;
  questionVi: string;
  questionEn: string;
  options: Array<{ id: string; labelVi: string; labelEn: string; votes: number }>;
  myVote: string | null;
  totalVotes: number;
  createdAt: number;
}

export interface WebMissionItem {
  id: string;
  titleVi: string;
  titleEn: string;
  rewardPoints: number;
  completed: boolean;
  claimed: boolean;
}

export interface ServerShardInfo {
  id: ServerShardId;
  name: string;
  region: string;
  status: 'online' | 'busy';
  recommended: boolean;
  registeredCount: number;
}

export interface PortalAnnouncement {
  id: string;
  title: string;
  body: string;
  severity: 'info' | 'event' | 'maintenance';
  pinned: boolean;
  active: boolean;
  createdAt: number;
}

export interface ShopCosmeticItem {
  id: string;
  kind: 'frame' | 'title';
  nameVi: string;
  nameEn: string;
  cost: number;
  previewValue: string;
}

export interface PortalBootstrapData {
  shards: ServerShardInfo[];
  announcements: PortalAnnouncement[];
  topPlayers: PublicPlayerProfile[];
  factionStandings: Record<FactionId, { members: number; totalPower: number; totalBosses: number }>;
  stats: {
    totalPlayers: number;
    totalClans: number;
    totalGuides: number;
    totalBossKills: number;
  };
  maintenance?: MaintenanceStatus;
  shopCatalog: ShopCosmeticItem[];
}

export interface ClanView {
  id: string;
  name: string;
  tag: string;
  faction: FactionId;
  founderHandle: string;
  notice: string;
  memberHandles: string[];
  totalPower: number;
  memberCount: number;
  members: PublicPlayerProfile[];
  createdAt: number;
}

export interface ChatMsgItem {
  id: string;
  channel: 'world' | 'party' | 'qa';
  handle: string;
  displayName: string;
  webTitle: string;
  avatarFrame: string;
  faction: FactionId;
  clanTag: string | null;
  text: string;
  reactions?: Record<string, number>;
  createdAt: number;
}

export interface GuidePostItem {
  id: string;
  authorHandle: string;
  category: 'boss' | 'hero' | 'movement' | 'gear';
  title: string;
  content: string;
  upvotes: number;
  createdAt: number;
}

export interface MailItem {
  id: string;
  title: string;
  body: string;
  rewardPoints: number;
  rewardCosmeticId: string | null;
  claimed: boolean;
  read: boolean;
  createdAt: number;
}

export interface TicketItem {
  id: string;
  uid: string;
  handle: string;
  category: 'bug' | 'account' | 'report' | 'feedback';
  subject: string;
  message: string;
  status: 'open' | 'reviewing' | 'resolved';
  adminReply: string;
  createdAt: number;
  updatedAt: number;
}

export interface FriendItem {
  handle: string;
  relation: 'friend' | 'rival';
  addedAt: number;
  profile: PublicPlayerProfile | null;
}

export interface CloudSaveSlotClient {
  rpgSave: Record<string, unknown>;
  careerStats: Record<string, unknown>;
  syncedAt: number;
  powerScore: number;
  revision?: number;
  prevSyncedAt?: number | null;
  hasBackup?: boolean;
}

export class CloudSyncConflictError extends Error {
  serverRevision: number;
  serverSlot: CloudSaveSlotClient;
  constructor(message: string, serverRevision: number, serverSlot: CloudSaveSlotClient) {
    super(message);
    this.name = 'CloudSyncConflictError';
    this.serverRevision = serverRevision;
    this.serverSlot = serverSlot;
  }
}

export const FACTION_INFO: Record<FactionId, { nameVi: string; nameEn: string; mottoVi: string; colorHex: string }> = {
  thien_dao: {
    nameVi: 'Thiên Đạo Minh',
    nameEn: 'Celestial Order',
    mottoVi: 'Chính khí lẫm liệt · Bảo hộ thập đại lục',
    colorHex: '#f3d58a',
  },
  huyet_nguyet: {
    nameVi: 'Huyết Nguyệt Tông',
    nameEn: 'Crimson Eclipse',
    mottoVi: 'Sức mạnh tuyệt đối · Săn lùng Titan cổ đại',
    colorHex: '#fb7185',
  },
  tinh_linh: {
    nameVi: 'Tinh Linh Các',
    nameEn: 'Astral Vanguard',
    mottoVi: 'Thần hành vô ảnh · Tinh thông 220+ bí kỹ',
    colorHex: '#38bdf8',
  },
};

export const SERVER_SHARDS: ServerShardInfo[] = [
  { id: 'asia-vn-s1', name: 'S1 · Thần Long Việt Nam', region: 'Đông Nam Á (VN)', status: 'online', recommended: true, registeredCount: 0 },
  { id: 'asia-sea-s2', name: 'S2 · Hỏa Phụng SEA', region: 'Singapore · SEA', status: 'online', recommended: false, registeredCount: 0 },
  { id: 'global-s3', name: 'S3 · Đế Chế Toàn Cầu', region: 'Global Edge', status: 'online', recommended: false, registeredCount: 0 },
];

export const AVATAR_FRAME_STYLES: Record<string, { labelVi: string; borderColor: string; glow: string }> = {
  frame_bronze: { labelVi: 'Đồng Cổ Kim', borderColor: '#c8a55b', glow: 'rgba(200,165,91,0.35)' },
  frame_frost: { labelVi: 'Hàn Băng Lam', borderColor: '#38bdf8', glow: 'rgba(56,189,248,0.4)' },
  frame_crimson: { labelVi: 'Huyết Long Đỏ', borderColor: '#fb7185', glow: 'rgba(251,113,133,0.4)' },
  frame_celestial: { labelVi: 'Chí Tôn Kim Quang', borderColor: '#fde047', glow: 'rgba(253,224,71,0.5)' },
};

export const WEEKLY_EVENTS_SCHEDULE: Array<{
  id: string;
  titleVi: string;
  titleEn: string;
  dayOfWeek: number; // 0=Sun..6=Sat
  hourUtcPlus7: number;
  descVi: string;
  rewardVi: string;
}> = [
  {
    id: 'evt_boss_rush',
    titleVi: 'Đại Chiến Săn Boss Liên Cụm',
    titleEn: 'Cross-Shard Titan Boss Rush',
    dayOfWeek: 6,
    hourUtcPlus7: 20,
    descVi: 'Ghi danh kỷ lục hạ Tam Đầu Hỏa Long và các Boss Bậc 10 để cộng điểm Chiến Lực BXH.',
    rewardVi: 'Danh hiệu Đồ Long & +200 Điểm Web',
  },
  {
    id: 'evt_speed_cup',
    titleVi: 'Giải Đua Thần Hành & Nhào Lộn Không Trung',
    titleEn: 'Supersonic Aerial Mobility Cup',
    dayOfWeek: 0,
    hourUtcPlus7: 19,
    descVi: 'Phối hợp 10 chiêu Siêu Nhân [L] và 4 chiêu Lộn V/;/\'// đạt tốc độ trên 250 km/h.',
    rewardVi: 'Khung Hàn Băng Lam & Ghi danh Hall of Fame',
  },
  {
    id: 'evt_clan_war',
    titleVi: 'Tam Đại Phe Phái Tranh Bá',
    titleEn: 'Three Factions Power Standings',
    dayOfWeek: 3,
    hourUtcPlus7: 21,
    descVi: 'Tổng kết Chiến Lực đóng góp của các Bang Hội thuộc 3 phe Thiên Đạo · Huyết Nguyệt · Tinh Linh.',
    rewardVi: 'Vinh danh Bang Top 1 trên Cổng Chính',
  },
  {
    id: 'evt_cinema',
    titleVi: 'Cuộc Thi Đạo Diễn Video 60FPS H.264',
    titleEn: '60FPS WebCodecs Cinema Showcase',
    dayOfWeek: 5,
    hourUtcPlus7: 20,
    descVi: 'Quay không HUD bằng đường Zero-Copy WebGL trong AAA Studio và chia sẻ Thẻ Thành Tích PNG.',
    rewardVi: 'Huy hiệu Đạo Diễn 60FPS',
  },
];

export const FAQ_KNOWLEDGE_BASE: Array<{ id: string; qVi: string; aVi: string; tags: string[] }> = [
  {
    id: 'faq_register',
    qVi: 'Làm sao để đăng ký tài khoản và giữ nguyên dữ liệu đã chơi thử?',
    aVi: 'Bấm "Đăng Ký Tài Khoản" ở Màn Hình Chờ hoặc Thanh Cổng Game. Đánh dấu chọn "Chuyển toàn bộ tiến trình chơi thử hiện tại lên tài khoản mới" để mang theo Lv, Vàng, Boss đã hạ và Thành tựu lên server.',
    tags: ['đăng ký', 'tài khoản', 'save', 'đồng bộ'],
  },
  {
    id: 'faq_sync',
    qVi: 'Cách đồng bộ bản Save giữa máy tính và điện thoại?',
    aVi: 'Đăng nhập cùng 1 tài khoản (@handle hoặc Email), sau đó mở mục Hồ Sơ Tài Khoản -> bấm "Đẩy Save Lên Server" trên máy cũ và "Tải Save Từ Server" trên máy mới (hoặc dùng nút Xuất File .json dự phòng).',
    tags: ['đồng bộ', 'cloud', 'thiết bị', 'save'],
  },
  {
    id: 'faq_fps',
    qVi: 'Làm thế nào để đạt 60 FPS mượt hơn hoặc quay video không bị giật?',
    aVi: 'Mở Tab Cổng Online -> Bộ Gợi Ý Cấu Hình để chọn mức Medium/High phù hợp GPU, và khi quay video trong AAA Studio hãy bật chế độ "Quay không HUD" để kích hoạt đường Zero-Copy WebGL2 -> WebCodecs H.264 phần cứng.',
    tags: ['fps', 'lag', 'video', 'h264', 'webcodecs'],
  },
  {
    id: 'faq_giftcode',
    qVi: 'Nhập Giftcode tân thủ ở đâu?',
    aVi: 'Đăng nhập tài khoản rồi mở Cổng Game [F1] -> Tab "Quà, Mail & Điểm Danh". Thử ngay các mã tân thủ: OMEGA2026, TANTHU2026 hoặc TITANSLAYER.',
    tags: ['giftcode', 'quà', 'mã thưởng'],
  },
  {
    id: 'faq_controls',
    qVi: 'Quên phím tắt chiêu thức hoặc tìm nhanh tính năng ở đâu?',
    aVi: 'Nhấn [Ctrl+K] bất kỳ lúc nào để mở Thanh Tìm Nhanh Command Palette, hoặc nhấn [F1] / [F2] để xem toàn bộ Bảng Phím Tắt & Kiểm Tra Tay Cầm Gamepad.',
    tags: ['phím tắt', 'ctrl+k', 'tay cầm'],
  },
  {
    id: 'faq_fairplay',
    qVi: 'Điểm Tín Nhiệm Web và Cửa Hàng Ngoại Trang có làm mất cân bằng game không?',
    aVi: 'Không. Cửa hàng điểm thưởng Web chỉ mở khóa Khung Avatar, Danh hiệu và màu sắc Thẻ Hồ Sơ trên cổng cộng đồng; 100% cơ chế chiến đấu, sát thương và chỉ số trong trận đấu vẫn công bằng nguyên bản.',
    tags: ['cửa hàng', 'cân bằng', 'fair-play'],
  },
];

export const VIP_SUPPORTER_TIERS: Array<{
  id: string;
  nameVi: string;
  badge: string;
  requirementVi: string;
  perksVi: string[];
}> = [
  {
    id: 'tier_novice',
    nameVi: 'Hành Giả Tân Thủ',
    badge: 'Bậc I',
    requirementVi: 'Đăng ký tài khoản thành công',
    perksVi: ['Đồng bộ Save Cloud trên Server', 'Nhận thư chào mừng +100 Điểm Web', 'Tham gia Kênh Chat & Bang Hội'],
  },
  {
    id: 'tier_guardian',
    nameVi: 'Hộ Vệ Đại Lục',
    badge: 'Bậc II',
    requirementVi: 'Đạt Lv.5 hoặc tích lũy 300 Điểm Web',
    perksVi: ['Mở khóa Khung Hàn Băng Lam', 'Trưng bày tối đa 3 Tướng Tủ trên Hồ Sơ', 'Quyền tạo Bang Hội riêng'],
  },
  {
    id: 'tier_sovereign',
    nameVi: 'Chí Tôn Sáng Lập',
    badge: 'Bậc III',
    requirementVi: 'Hạ >= 5 Boss Titan hoặc chuỗi 7 ngày Điểm Danh',
    perksVi: ['Mở khóa Khung Chí Tôn Kim Quang', 'Dấu Xác Thực Fair-Play trên BXH Toàn Cầu', 'Ưu tiên xử lý Phiếu Hỗ Trợ'],
  },
];

// Session & Admin tokens kept strictly in JS memory (never written to localStorage/sessionStorage)
let memorySessionToken: string | null = null;
let memoryAdminToken: string | null = null;

export function setMemorySessionToken(token: string | null) {
  memorySessionToken = token;
}

export function getMemorySessionToken(): string | null {
  return memorySessionToken;
}

export function setMemoryAdminToken(token: string | null) {
  memoryAdminToken = token;
}

export function getMemoryAdminToken(): string | null {
  return memoryAdminToken;
}

export function hasMemoryAdminToken(): boolean {
  return Boolean(memoryAdminToken);
}

let cachedBootstrapEtag: string | null = null;
let cachedBootstrapData: PortalBootstrapData | null = null;

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

export async function apiRequest<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers || {});
  headers.set('X-Requested-With', 'OmegaPortal');
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (memorySessionToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${memorySessionToken}`);
  }
  if (memoryAdminToken && !headers.has('X-Admin-Token')) {
    headers.set('X-Admin-Token', memoryAdminToken);
  }

  const method = (init.method || 'GET').toUpperCase();
  let res: Response;
  try {
    res = await fetchWithTimeout(url, { ...init, credentials: 'include', headers });
  } catch (err) {
    if (method === 'GET') {
      res = await fetchWithTimeout(url, { ...init, credentials: 'include', headers }, 9000);
    } else {
      throw err instanceof Error && err.name === 'AbortError'
        ? new Error('Kết nối tới máy chủ quá thời gian chờ (8 giây). Vui lòng thử lại.')
        : err;
    }
  }

  const data = (await res.json().catch(() => ({}))) as T & {
    error?: string;
    serverRevision?: number;
    serverSlot?: CloudSaveSlotClient;
  };
  if (res.status === 409 && typeof data.serverRevision === 'number' && data.serverSlot) {
    throw new CloudSyncConflictError(
      data.error || 'Xung đột phiên bản Cloud Save.',
      data.serverRevision,
      data.serverSlot,
    );
  }
  if (!res.ok) {
    throw new Error(data.error || `Lỗi máy chủ (HTTP ${res.status})`);
  }
  return data;
}

export async function measureServerPing(): Promise<{
  latencyMs: number;
  health: {
    ok: boolean;
    uptimeSec: number;
    totalPlayers: number;
    totalClans: number;
    totalBossKills: number;
    security?: {
      scryptAuth: boolean;
      csrfGuard: boolean;
      rateLimit: boolean;
      compressionGzip: boolean;
      httpSecurityHeaders: boolean;
    };
    maintenance?: MaintenanceStatus;
    tts: Record<string, unknown>;
  };
}> {
  const t0 = performance.now();
  const health = await apiRequest<{
    ok: boolean;
    uptimeSec: number;
    totalPlayers: number;
    totalClans: number;
    totalBossKills: number;
    security?: {
      scryptAuth: boolean;
      csrfGuard: boolean;
      rateLimit: boolean;
      compressionGzip: boolean;
      httpSecurityHeaders: boolean;
    };
    maintenance?: MaintenanceStatus;
    tts: Record<string, unknown>;
  }>('/api/health');
  return {
    latencyMs: Math.max(1, Math.round(performance.now() - t0)),
    health,
  };
}

export const PortalApi = {
  getBootstrap: async (): Promise<PortalBootstrapData> => {
    const headers = new Headers({ 'X-Requested-With': 'OmegaPortal' });
    if (cachedBootstrapEtag && cachedBootstrapData) {
      headers.set('If-None-Match', cachedBootstrapEtag);
    }
    const res = await fetchWithTimeout('/api/portal/bootstrap', {
      method: 'GET',
      credentials: 'include',
      headers,
    });
    if (res.status === 304 && cachedBootstrapData) {
      return cachedBootstrapData;
    }
    if (!res.ok) {
      throw new Error(`Không thể tải cổng thông tin (HTTP ${res.status})`);
    }
    const nextEtag = res.headers.get('ETag');
    const data = (await res.json()) as PortalBootstrapData;
    if (nextEtag) {
      cachedBootstrapEtag = nextEtag;
      cachedBootstrapData = data;
    }
    return data;
  },
  checkHandle: (handle: string) =>
    apiRequest<{ valid: boolean; available: boolean; reason: string }>(
      `/api/portal/handles/check?handle=${encodeURIComponent(handle)}`,
    ),
  register: async (payload: {
    handle: string;
    displayName: string;
    email: string;
    password: string;
    shardId: ServerShardId;
    faction: FactionId;
    promoCode?: string;
    referralHandle?: string;
    acceptedTerms: boolean;
    initialStats?: Record<string, unknown>;
    initialSave?: { rpgSave: PlayerRpgSaveState; careerStats: CareerStatsState } | null;
  }) => {
    const res = await apiRequest<{ user: SelfPortalUser; sessionToken: string; saveSlot: CloudSaveSlotClient | null }>(
      '/api/portal/auth/register',
      { method: 'POST', body: JSON.stringify(payload) },
    );
    setMemorySessionToken(res.sessionToken);
    return res;
  },
  login: async (identifier: string, password: string) => {
    const res = await apiRequest<{ user: SelfPortalUser; sessionToken: string; saveSlot: CloudSaveSlotClient | null }>(
      '/api/portal/auth/login',
      { method: 'POST', body: JSON.stringify({ identifier, password }) },
    );
    setMemorySessionToken(res.sessionToken);
    return res;
  },
  logout: async () => {
    await apiRequest<{ ok: boolean }>('/api/portal/auth/logout', { method: 'POST' });
    setMemorySessionToken(null);
  },
  revokeAllSessions: async () => {
    const res = await apiRequest<{ ok: boolean; sessionToken: string; user: SelfPortalUser }>(
      '/api/portal/auth/revoke-all',
      { method: 'POST' },
    );
    setMemorySessionToken(res.sessionToken);
    return res;
  },
  getSecurityLogs: () => apiRequest<{ items: SecurityLogItem[] }>('/api/portal/security/logs'),
  exportMyData: () => apiRequest<Record<string, unknown>>('/api/portal/account/export'),
  deleteMyAccount: async (password: string) => {
    const res = await apiRequest<{ ok: boolean }>('/api/portal/account/delete', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
    setMemorySessionToken(null);
    return res;
  },
  getMe: () => apiRequest<{ user: SelfPortalUser | null; saveSlot: CloudSaveSlotClient | null }>('/api/portal/auth/me'),
  changePassword: async (currentPassword: string, newPassword: string) => {
    const res = await apiRequest<{ ok: boolean; sessionToken?: string }>('/api/portal/auth/password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    if (res.sessionToken) setMemorySessionToken(res.sessionToken);
    return res;
  },
  updateProfile: (patch: {
    displayName?: string;
    bio?: string;
    shardId?: ServerShardId;
    faction?: FactionId;
    avatarFrame?: string;
    webTitle?: string;
    showcaseHeroes?: string[];
  }) => apiRequest<{ user: SelfPortalUser }>('/api/portal/profile', { method: 'PUT', body: JSON.stringify(patch) }),
  syncSave: (
    rpgSave: PlayerRpgSaveState,
    careerStats: CareerStatsState,
    opts?: { expectedRevision?: number; forceOverwrite?: boolean },
  ) =>
    apiRequest<{ user: SelfPortalUser; saveSlot: CloudSaveSlotClient }>('/api/portal/save/sync', {
      method: 'POST',
      body: JSON.stringify({
        rpgSave,
        careerStats,
        expectedRevision: opts?.expectedRevision,
        forceOverwrite: opts?.forceOverwrite,
      }),
    }),
  rollbackSave: () =>
    apiRequest<{ user: SelfPortalUser; saveSlot: CloudSaveSlotClient }>('/api/portal/save/rollback', {
      method: 'POST',
    }),
  pullSave: () => apiRequest<{ saveSlot: CloudSaveSlotClient | null }>('/api/portal/save'),
  checkin: () =>
    apiRequest<{ rewardPoints: number; streak: number; user: SelfPortalUser }>('/api/portal/checkin', {
      method: 'POST',
    }),
  redeemShopItem: (itemId: string) =>
    apiRequest<{ user: SelfPortalUser; equippedOnly: boolean }>('/api/portal/shop/redeem', {
      method: 'POST',
      body: JSON.stringify({ itemId }),
    }),
  redeemGiftcode: (code: string) =>
    apiRequest<{ code: string; rewardPoints: number; rewardTitle: string; user: SelfPortalUser }>(
      '/api/portal/giftcodes/redeem',
      { method: 'POST', body: JSON.stringify({ code }) },
    ),
  getMail: () => apiRequest<{ items: MailItem[] }>('/api/portal/mail'),
  claimMail: (id: string) =>
    apiRequest<{ addedPoints: number; items: MailItem[]; user: SelfPortalUser }>(
      `/api/portal/mail/${encodeURIComponent(id)}/claim`,
      { method: 'POST' },
    ),
  getLeaderboard: (sort: 'power' | 'level' | 'bosses', shard: string, page = 1) =>
    apiRequest<{
      total: number;
      page: number;
      pageSize: number;
      items: PublicPlayerProfile[];
      factionStandings: Record<FactionId, { members: number; totalPower: number; totalBosses: number }>;
    }>(`/api/portal/leaderboard?sort=${sort}&shard=${encodeURIComponent(shard)}&page=${page}`),
  searchPlayers: (q: string) =>
    apiRequest<{ items: PublicPlayerProfile[] }>(`/api/portal/players?q=${encodeURIComponent(q)}`),
  getPlayerByHandle: (handle: string) =>
    apiRequest<{
      player: PublicPlayerProfile;
      clan: { id: string; name: string; tag: string; memberCount: number } | null;
    }>(`/api/portal/players/${encodeURIComponent(handle)}`),
  getClans: () => apiRequest<{ items: ClanView[] }>('/api/portal/clans'),
  createClan: (name: string, tag: string, notice: string) =>
    apiRequest<{ clan: ClanView; user: SelfPortalUser }>('/api/portal/clans', {
      method: 'POST',
      body: JSON.stringify({ name, tag, notice }),
    }),
  joinClan: (id: string) =>
    apiRequest<{ clan: ClanView; user: SelfPortalUser }>(`/api/portal/clans/${encodeURIComponent(id)}/join`, {
      method: 'POST',
    }),
  leaveClan: () => apiRequest<{ user: SelfPortalUser }>('/api/portal/clans/leave', { method: 'POST' }),
  updateClanNotice: (id: string, notice: string) =>
    apiRequest<{ clan: ClanView }>(`/api/portal/clans/${encodeURIComponent(id)}/notice`, {
      method: 'PUT',
      body: JSON.stringify({ notice }),
    }),
  blockPlayer: (handle: string) =>
    apiRequest<{ blockedHandles: string[]; user: SelfPortalUser }>('/api/portal/blocks', {
      method: 'POST',
      body: JSON.stringify({ handle }),
    }),
  unblockPlayer: (handle: string) =>
    apiRequest<{ blockedHandles: string[]; user: SelfPortalUser }>(
      `/api/portal/blocks/${encodeURIComponent(handle)}`,
      { method: 'DELETE' },
    ),
  getFriends: () => apiRequest<{ items: FriendItem[] }>('/api/portal/friends'),
  addFriend: (handle: string, relation: 'friend' | 'rival') =>
    apiRequest<{ ok: boolean }>('/api/portal/friends', {
      method: 'POST',
      body: JSON.stringify({ handle, relation }),
    }),
  removeFriend: (handle: string) =>
    apiRequest<{ ok: boolean }>(`/api/portal/friends/${encodeURIComponent(handle)}`, { method: 'DELETE' }),
  getChat: (channel: 'all' | 'world' | 'party' | 'qa') =>
    apiRequest<{ items: ChatMsgItem[] }>(`/api/portal/chat?channel=${channel}`),
  sendChat: (channel: 'world' | 'party' | 'qa', text: string) =>
    apiRequest<{ message: ChatMsgItem }>('/api/portal/chat', {
      method: 'POST',
      body: JSON.stringify({ channel, text }),
    }),
  reactToChat: (id: string, kind: 'like' | 'fire' | 'sword' | 'crown') =>
    apiRequest<{ id: string; reactions: Record<string, number> }>(
      `/api/portal/chat/${encodeURIComponent(id)}/react`,
      { method: 'POST', body: JSON.stringify({ kind }) },
    ),
  getGuides: (category: string) =>
    apiRequest<{ items: GuidePostItem[] }>(`/api/portal/guides?category=${encodeURIComponent(category)}`),
  createGuide: (category: GuidePostItem['category'], title: string, content: string) =>
    apiRequest<{ guide: GuidePostItem }>('/api/portal/guides', {
      method: 'POST',
      body: JSON.stringify({ category, title, content }),
    }),
  upvoteGuide: (id: string) =>
    apiRequest<{ upvotes: number }>(`/api/portal/guides/${encodeURIComponent(id)}/upvote`, { method: 'POST' }),
  getRoadmap: () => apiRequest<{ items: RoadmapItem[] }>('/api/portal/roadmap'),
  upvoteRoadmap: (id: string) =>
    apiRequest<{ id: string; upvotes: number }>(`/api/portal/roadmap/${encodeURIComponent(id)}/upvote`, {
      method: 'POST',
    }),
  getLfg: () => apiRequest<{ items: LfgPostItem[] }>('/api/portal/lfg'),
  postLfg: (role: LfgPostItem['role'], goal: string, shardId: ServerShardId) =>
    apiRequest<{ post: LfgPostItem }>('/api/portal/lfg', {
      method: 'POST',
      body: JSON.stringify({ role, goal, shardId }),
    }),
  deleteLfg: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/portal/lfg/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getPolls: () => apiRequest<{ items: PollItem[] }>('/api/portal/polls'),
  votePoll: (id: string, optionId: string) =>
    apiRequest<{ ok: boolean; pollId: string; options: PollItem['options']; myVote: string }>(
      `/api/portal/polls/${encodeURIComponent(id)}/vote`,
      { method: 'POST', body: JSON.stringify({ optionId }) },
    ),
  getWebMissions: () => apiRequest<{ date: string; items: WebMissionItem[] }>('/api/portal/web-missions'),
  claimWebMission: (id: string) =>
    apiRequest<{ rewardPoints: number; user: SelfPortalUser }>(
      `/api/portal/web-missions/${encodeURIComponent(id)}/claim`,
      { method: 'POST' },
    ),
  getTickets: () => apiRequest<{ items: TicketItem[] }>('/api/portal/tickets'),
  createTicket: (category: TicketItem['category'], subject: string, message: string) =>
    apiRequest<{ ticket: TicketItem }>('/api/portal/tickets', {
      method: 'POST',
      body: JSON.stringify({ category, subject, message }),
    }),
  submitReport: (targetHandle: string, reason: string, detail: string) =>
    apiRequest<{ ok: boolean }>('/api/portal/reports', {
      method: 'POST',
      body: JSON.stringify({ targetHandle, reason, detail }),
    }),
  getAdminStatus: () =>
    apiRequest<{ envConfigured: boolean; claimed: boolean; authenticated: boolean }>('/api/portal/admin/status'),
  claimAdmin: async (passcode: string) => {
    const res = await apiRequest<{ ok: boolean; adminToken: string }>('/api/portal/admin/claim', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    });
    setMemoryAdminToken(res.adminToken);
    return res;
  },
  verifyAdmin: async (passcode: string) => {
    const res = await apiRequest<{ ok: boolean; adminToken: string }>('/api/portal/admin/verify', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    });
    setMemoryAdminToken(res.adminToken);
    return res;
  },
  getAdminOverview: () =>
    apiRequest<{
      announcements: PortalAnnouncement[];
      giftcodes: Array<{ code: string; rewardPoints: number; rewardTitle: string; maxUses: number; usedByUids: string[]; active: boolean }>;
      tickets: TicketItem[];
      reports: Array<{ id: string; reporterHandle: string; targetHandle: string; reason: string; detail: string; status: string; createdAt: number }>;
      maintenance?: MaintenanceStatus;
      liveStats?: {
        usersCount: number;
        cloudSavesCount: number;
        clansCount: number;
        chatCount: number;
        openTicketsCount: number;
        pendingReportsCount: number;
      };
    }>('/api/portal/admin/overview'),
  adminToggleMaintenance: (active: boolean, message: string) =>
    apiRequest<{ maintenance: MaintenanceStatus }>('/api/portal/admin/maintenance', {
      method: 'PUT',
      body: JSON.stringify({ active, message }),
    }),
  adminBroadcastMail: (title: string, body: string, rewardPoints: number) =>
    apiRequest<{ sentCount: number }>('/api/portal/admin/broadcast-mail', {
      method: 'POST',
      body: JSON.stringify({ title, body, rewardPoints }),
    }),
  adminDeleteChat: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/portal/admin/chat/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  adminDeleteGuide: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/portal/admin/guides/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  adminExportDb: () => apiRequest<Record<string, unknown>>('/api/portal/admin/export'),
  createAnnouncement: (title: string, body: string, severity: PortalAnnouncement['severity'], pinned: boolean) =>
    apiRequest<{ item: PortalAnnouncement }>('/api/portal/admin/announcements', {
      method: 'POST',
      body: JSON.stringify({ title, body, severity, pinned }),
    }),
  deleteAnnouncement: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/portal/admin/announcements/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  createGiftcode: (code: string, rewardPoints: number, rewardTitle: string, maxUses: number) =>
    apiRequest<{ giftcode: { code: string } }>('/api/portal/admin/giftcodes', {
      method: 'POST',
      body: JSON.stringify({ code, rewardPoints, rewardTitle, maxUses }),
    }),
  updateTicket: (id: string, status: TicketItem['status'], adminReply: string) =>
    apiRequest<{ ticket: TicketItem }>(`/api/portal/admin/tickets/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify({ status, adminReply }),
    }),
  updateReport: (id: string, status: 'pending' | 'reviewed' | 'dismissed') =>
    apiRequest<{ ok: boolean }>(`/api/portal/admin/reports/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    }),
};

export function recommendQualityPreset(caps: BrowserCapabilitiesReport): {
  quality: GraphicsQuality;
  score: number;
  reasonVi: string;
} {
  const threads = caps.hardwareThreads || 4;
  const mem = caps.deviceMemoryGb ?? 8;
  const gpuLow = /swiftshader|llvmpipe|software/i.test(caps.webglRenderer);
  const gpuHigh = /rtx|radeon rx|apple m|adreno 7|geforce/i.test(caps.webglRenderer);
  let score = 50;
  if (caps.webgl2) score += 20;
  if (threads >= 8) score += 15;
  else if (threads <= 2) score -= 15;
  if (mem >= 8) score += 10;
  else if (mem <= 4) score -= 15;
  if (gpuHigh) score += 15;
  if (gpuLow) score -= 35;

  const clamped = Math.max(20, Math.min(100, score));
  if (clamped >= 88) {
    return { quality: 'cinematic', score: clamped, reasonVi: 'Phần cứng WebGL2 mạnh — chạy tốt đồ họa Điện Ảnh (Cinematic) & quay H.264 60FPS.' };
  }
  if (clamped >= 72) {
    return { quality: 'ultra', score: clamped, reasonVi: 'CPU/GPU cân bằng tốt — khuyến nghị mức Ultra sắc nét.' };
  }
  if (clamped >= 55) {
    return { quality: 'high', score: clamped, reasonVi: 'Phù hợp thiết bị tầm trung — giữ 60 FPS ổn định ở mức High.' };
  }
  if (clamped >= 38) {
    return { quality: 'medium', score: clamped, reasonVi: 'Khuyến nghị mức Medium để tối ưu tốc độ khung hình.' };
  }
  return { quality: 'low', score: clamped, reasonVi: 'Đồ họa phần mềm hoặc RAM thấp — nên chọn Low để chiến đấu mượt.' };
}

export function getNextEventCountdownText(dayOfWeek: number, hourUtcPlus7: number): string {
  const now = new Date();
  const target = new Date(now);
  target.setHours(hourUtcPlus7, 0, 0, 0);
  let diffDays = (dayOfWeek - now.getDay() + 7) % 7;
  if (diffDays === 0 && target.getTime() <= now.getTime()) {
    diffDays = 7;
  }
  target.setDate(now.getDate() + diffDays);
  const diffMs = target.getTime() - now.getTime();
  const totalMins = Math.max(1, Math.floor(diffMs / 60000));
  const d = Math.floor(totalMins / (60 * 24));
  const h = Math.floor((totalMins % (60 * 24)) / 60);
  const m = totalMins % 60;
  return d > 0 ? `${d} ngày ${h}g ${m}p` : `${h} giờ ${m} phút`;
}

export function generateFlexCardPngDataUrl(params: {
  handle: string;
  displayName: string;
  faction: FactionId;
  clanTag: string | null;
  webTitle: string;
  heroName: string;
  mapName: string;
  level: number;
  bossesDefeated: number;
  highestSpeedKmh: number;
  powerScore: number;
  achievementsUnlocked: number;
}): string {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 520;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const fac = FACTION_INFO[params.faction];
  const bg = ctx.createLinearGradient(0, 0, 960, 520);
  bg.addColorStop(0, '#0a0d14');
  bg.addColorStop(0.55, '#16110c');
  bg.addColorStop(1, '#090b10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 960, 520);

  // Subtle decorative border
  ctx.strokeStyle = '#c8a55b';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, 920, 480);
  ctx.strokeStyle = 'rgba(243,213,138,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(30, 30, 900, 460);

  ctx.fillStyle = '#f3d58a';
  ctx.font = 'bold 20px Oxanium, sans-serif';
  ctx.fillText('OMEGA REALM 3D · THẺ CHIẾN BINH ONLINE', 56, 74);

  ctx.fillStyle = fac.colorHex;
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(`${fac.nameVi}${params.clanTag ? ` · [${params.clanTag}]` : ''}`, 56, 108);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px Oxanium, sans-serif';
  ctx.fillText(params.displayName, 56, 168);

  ctx.fillStyle = '#cbb88f';
  ctx.font = '20px monospace';
  ctx.fillText(`@${params.handle} · ${params.webTitle}`, 56, 202);

  ctx.fillStyle = 'rgba(24,19,14,0.9)';
  ctx.fillRect(56, 236, 848, 178);
  ctx.strokeStyle = 'rgba(200,165,91,0.5)';
  ctx.strokeRect(56, 236, 848, 178);

  const stats: Array<[string, string]> = [
    ['CHIẾN TƯỚNG ĐẠI DIỆN', `${params.heroName} (Lv.${params.level})`],
    ['ĐẠI LỤC HIỆN TẠI', params.mapName],
    ['CHIẾN LỰC BXH', params.powerScore.toLocaleString('vi-VN')],
    ['BOSS TITAN ĐÃ HẠ', `${params.bossesDefeated} Boss`],
    ['TỐC ĐỘ CỰC ĐẠI', `${Math.round(params.highestSpeedKmh)} km/h`],
    ['THÀNH TỰU MỞ KHÓA', `${params.achievementsUnlocked}/12 Huy hiệu`],
  ];

  stats.forEach(([k, v], i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 84 + col * 276;
    const y = 278 + row * 74;
    ctx.fillStyle = '#9f8f70';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(k, x, y);
    ctx.fillStyle = '#f3d58a';
    ctx.font = 'bold 21px Oxanium, sans-serif';
    ctx.fillText(v, x, y + 28);
  });

  ctx.fillStyle = '#9f8f70';
  ctx.font = '15px sans-serif';
  ctx.fillText(`Xuất bản tại ${window.location.origin} · Fair-Play Verified`, 56, 462);

  return canvas.toDataURL('image/png');
}

export function exportCareerDossierMarkdown(params: {
  user: SelfPortalUser | null;
  heroName: string;
  mapName: string;
  save: PlayerRpgSaveState;
  career: CareerStatsState;
}) {
  const { user, heroName, mapName, save, career } = params;
  const lines = [
    '# OMEGA REALM 3D — HỒ SƠ SỰ NGHIỆP CHIẾN BINH',
    '',
    `- Thời điểm xuất: ${new Date().toLocaleString('vi-VN')}`,
    `- Tài khoản: ${user ? `${user.displayName} (@${user.handle})` : 'Chơi thử Cục bộ (Guest)'}`,
    user ? `- Cụm máy chủ: ${user.shardId} · Phe: ${FACTION_INFO[user.faction].nameVi}` : '- Chế độ: Offline / Local Save',
    user?.clanTag ? `- Bang hội: [${user.clanTag}]` : '- Bang hội: Chưa gia nhập',
    '',
    '## Thông Số Chiến Trường',
    `- Tướng đang chọn: ${heroName} (Lv.${save.level})`,
    `- Đại lục: ${mapName}`,
    `- Vàng tích lũy: ${save.gold.toLocaleString('vi-VN')}`,
    `- Boss Titan đã hạ: ${save.defeatedBossIds.length}`,
    `- Kịch bản hoàn thành: ${save.completedScenarioIds.length}`,
    `- Tổng quái đã hạ: ${career.killsMonsters}`,
    `- Tốc độ cực đại: ${Math.round(career.highestSpeedKmh)} km/h`,
    `- Thành tựu đã mở: ${career.unlockedAchievementIds.length}/12`,
    `- Thời gian chinh chiến: ${Math.floor(career.totalPlaySeconds / 60)} phút`,
    '',
    `Cổng Web chính thức: ${window.location.origin}`,
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `omega-dossier-${user ? user.handle : 'guest'}.md`;
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    if (a.parentNode) a.parentNode.removeChild(a);
    URL.revokeObjectURL(url);
  }, 800);
}

export function evaluatePasswordStrength(
  pw: string,
  handleLower = '',
  email = '',
): { score: 0 | 1 | 2 | 3 | 4; labelVi: string; hintVi: string; color: string } {
  if (!pw) {
    return { score: 0, labelVi: 'Chưa nhập', hintVi: 'Tối thiểu 6 ký tự', color: '#64748b' };
  }
  const lower = pw.toLowerCase();
  if (pw.length < 6 || lower === handleLower || (email && lower === email.split('@')[0]?.toLowerCase())) {
    return {
      score: 1,
      labelVi: 'Yếu — Không đạt chuẩn',
      hintVi: 'Không trùng tên tài khoản/email và dài ít nhất 6 ký tự',
      color: '#f43f5e',
    };
  }
  let pts = 1;
  if (pw.length >= 9) pts++;
  if (/[0-9]/.test(pw) && /[a-zA-Z]/.test(pw)) pts++;
  if (/[^a-zA-Z0-9]/.test(pw) || pw.length >= 13) pts++;
  if (pts === 1) return { score: 1, labelVi: 'Trung Bình Thấp', hintVi: 'Thêm chữ số hoặc ký tự đặc biệt để an toàn hơn', color: '#fb923c' };
  if (pts === 2) return { score: 2, labelVi: 'Khá', hintVi: 'Tốt — Thêm 1 ký tự đặc biệt hoặc tăng lên 9+ ký tự', color: '#facc15' };
  if (pts === 3) return { score: 3, labelVi: 'Mạnh', hintVi: 'Đạt chuẩn bảo mật tài khoản online', color: '#38bdf8' };
  return { score: 4, labelVi: 'Rất Mạnh (Quốc Tế)', hintVi: 'Bảo mật tối đa cho Cloud Save đa thiết bị', color: '#34d399' };
}

export function formatEventLocalTime(dayOfWeek: number, hourUtcPlus7: number): { localStr: string; tzName: string } {
  const now = new Date();
  // Create a UTC reference matching next occurrence of dayOfWeek at hourUtcPlus7 in UTC+7
  const utcHour = (hourUtcPlus7 - 7 + 24) % 24;
  const target = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), utcHour, 0, 0, 0));
  if (hourUtcPlus7 < 7) target.setUTCDate(target.getUTCDate() - 1);
  let diffDays = (dayOfWeek - target.getUTCDay() + 7) % 7;
  if (diffDays === 0 && target.getTime() <= now.getTime()) diffDays = 7;
  target.setUTCDate(target.getUTCDate() + diffDays);
  const tzName = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local';
  const localStr = target.toLocaleString(undefined, {
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  return { localStr, tzName };
}

export const DROP_RATES_TRANSPARENCY: Array<{ categoryVi: string; formulaOrRateVi: string; noteVi: string }> = [
  {
    categoryVi: 'Điểm Chiến Lực BXH Toàn Cầu',
    formulaOrRateVi: 'Lv×1.200 + Boss×850 + Kịch bản×420 + Quái×25 + MaxSpeed×4',
    noteVi: 'Tính toán 100% server-side từ dữ liệu Save đã xác minh giới hạn trần.',
  },
  {
    categoryVi: 'Điểm Danh Hằng Ngày 7 Ngày',
    formulaOrRateVi: '40 + (Ngày chuỗi × 15) Điểm Web / ngày',
    noteVi: 'Tối đa +145 Điểm Web ở Ngày 7, tự xoay vòng sang chu kỳ mới.',
  },
  {
    categoryVi: 'Nhiệm Vụ Web Hằng Ngày (UTC+7)',
    formulaOrRateVi: '4 nhiệm vụ/ngày = 150 Điểm Web cố định (100% đảm bảo)',
    noteVi: 'Đăng nhập (+30) · Cloud Sync (+45) · Chat/LFG (+40) · Cẩm nang/Lộ trình (+35).',
  },
  {
    categoryVi: 'Cửa Hàng Ngoại Trang Web',
    formulaOrRateVi: '0% Pay-to-Win · 100% Thẩm mỹ cộng đồng',
    noteVi: 'Khung Avatar & Danh hiệu chỉ hiển thị trên BXH, Chat & Thẻ PNG, không thay đổi sát thương trận đấu.',
  },
];

export const FAIR_PLAY_CHARTER: string[] = [
  'Nghiêm cấm tuyệt đối can thiệp chỉ số bộ nhớ, giả mạo gói đồng bộ Save vượt trần cấp độ/tài nguyên.',
  'Không phát tán liên kết lừa đảo, rút gọn độc hại, spam quảng cáo trên Kênh Chat Thế Giới & Bảng Tổ Đội LFG.',
  'Dữ liệu người chơi được bảo vệ theo chuẩn tối thiểu hóa: lưu scrypt salted hash mật khẩu, hỗ trợ xuất & tự xóa vĩnh viễn.',
  'Mọi báo cáo vi phạm đều được xem xét công khai qua Phiếu Hỗ Trợ & Bảng Điều Hành Admin minh bạch.',
];

export function generateDualFormatBattleCardPng(
  params: {
    handle: string;
    displayName: string;
    faction: FactionId;
    clanTag: string | null;
    webTitle: string;
    heroName: string;
    mapName: string;
    level: number;
    bossesDefeated: number;
    highestSpeedKmh: number;
    powerScore: number;
    achievementsUnlocked: number;
  },
  format: '16:9' | '9:16',
): string {
  const isPortrait = format === '9:16';
  const W = isPortrait ? 720 : 1200;
  const H = isPortrait ? 1280 : 630;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const fac = FACTION_INFO[params.faction];
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#090c12');
  bg.addColorStop(0.5, '#19130c');
  bg.addColorStop(1, '#07090e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#c8a55b';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, W - 48, H - 48);
  ctx.strokeStyle = 'rgba(243,213,138,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  ctx.fillStyle = '#f3d58a';
  ctx.font = 'bold 22px Oxanium, sans-serif';
  ctx.fillText(`OMEGA REALM 3D · ${format} SHARE CARD`, 64, 92);

  ctx.fillStyle = fac.colorHex;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`${fac.nameVi}${params.clanTag ? ` · [${params.clanTag}]` : ''}`, 64, 130);

  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${isPortrait ? 48 : 54}px Oxanium, sans-serif`;
  ctx.fillText(params.displayName, 64, 200);

  ctx.fillStyle = '#cbb88f';
  ctx.font = '22px monospace';
  ctx.fillText(`@${params.handle} · ${params.webTitle}`, 64, 240);

  const stats: Array<[string, string]> = [
    ['CHIẾN TƯỚNG', `${params.heroName} (Lv.${params.level})`],
    ['ĐẠI LỤC', params.mapName],
    ['CHIẾN LỰC BXH', params.powerScore.toLocaleString('vi-VN')],
    ['BOSS TITAN', `${params.bossesDefeated} Boss`],
    ['TỐC ĐỘ MAX', `${Math.round(params.highestSpeedKmh)} km/h`],
    ['THÀNH TỰU', `${params.achievementsUnlocked}/12 Huy hiệu`],
  ];

  const boxX = 64;
  const boxY = 285;
  const boxW = W - 128;
  const boxH = isPortrait ? 680 : 225;
  ctx.fillStyle = 'rgba(24,19,14,0.92)';
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeStyle = 'rgba(200,165,91,0.5)';
  ctx.strokeRect(boxX, boxY, boxW, boxH);

  stats.forEach(([k, v], i) => {
    const cols = isPortrait ? 1 : 3;
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = boxX + 34 + col * Math.floor((boxW - 40) / cols);
    const y = boxY + 52 + row * (isPortrait ? 105 : 96);
    ctx.fillStyle = '#9f8f70';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(k, x, y);
    ctx.fillStyle = '#f3d58a';
    ctx.font = 'bold 24px Oxanium, sans-serif';
    ctx.fillText(v, x, y + 32);
  });

  ctx.fillStyle = '#9f8f70';
  ctx.font = '16px sans-serif';
  ctx.fillText(`${window.location.origin} · Fair-Play Verified · Cross-Device Cloud`, 64, H - 56);
  return canvas.toDataURL('image/png');
}

export function downloadPressKitAssets() {
  const logoSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
  <rect width="256" height="256" rx="36" fill="#0d0a07"/>
  <rect x="14" y="14" width="228" height="228" rx="26" fill="none" stroke="#c8a55b" stroke-width="6"/>
  <circle cx="128" cy="120" r="62" fill="none" stroke="#f3d58a" stroke-width="8"/>
  <path d="M90 184h76l-10-22H100z" fill="#c8a55b"/>
  <text x="128" y="132" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="38" fill="#f3d58a">Ω</text>
  <text x="128" y="218" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="18" fill="#cbb88f">OMEGA REALM 3D</text>
</svg>`;
  const pressFactSheet = `# OMEGA REALM 3D — INTERNATIONAL PRESS KIT & FACT SHEET

- Title: Omega Realm 3D (WebGL2 Open-World Action RPG)
- Engine: Three.js WebGL2 + WebCodecs H.264 60FPS Zero-Copy Studio
- Scale: 7km Open World · 5,000 Unique Heroes · 1,000 Titan Bosses · 220+ Mobility & Combat Skills
- Server Architecture: 100% Free Self-Hosted Node/Express + Gzip Compression + Scrypt Auth + Optimistic Cloud Save
- Official Web Portal: ${window.location.origin}
- Contact: Support Portal tab -> Submit Inquiry
`;
  const triggerDl = (name: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      if (a.parentNode) a.parentNode.removeChild(a);
      URL.revokeObjectURL(url);
    }, 900);
  };
  triggerDl('omega-realm-crest.svg', logoSvg, 'image/svg+xml;charset=utf-8');
  triggerDl('omega-realm-press-factsheet.md', pressFactSheet, 'text/markdown;charset=utf-8');
}

