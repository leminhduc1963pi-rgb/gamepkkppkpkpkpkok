import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Express, Request, Response } from 'express';

export type ServerShardId = 'asia-vn-s1' | 'asia-sea-s2' | 'global-s3';
export type FactionId = 'thien_dao' | 'huyet_nguyet' | 'tinh_linh';

export interface PortalUserPrivate {
  uid: string;
  handle: string;
  handleLower: string;
  displayName: string;
  email: string;
  passwordSalt: string;
  passwordHash: string;
  shardId: ServerShardId;
  faction: FactionId;
  avatarFrame: string;
  webTitle: string;
  bio: string;
  showcaseHeroes: string[];
  referralCode: string;
  referredBy: string | null;
  referralCount: number;
  loyaltyPoints: number;
  ownedCosmetics: string[];
  checkinStreak: number;
  lastCheckinDate: string | null;
  termsAcceptedAt: number;
  createdAt: number;
  lastLoginAt: number;
  level: number;
  gold: number;
  bossesDefeated: number;
  monstersKilled: number;
  completedScenarios: number;
  highestSpeedKmh: number;
  powerScore: number;
  clanId: string | null;
  clanTag: string | null;
  fairPlayVerified: boolean;
  lastSyncedAt: number | null;
  sessionEpoch?: number;
  blockedHandles?: string[];
  ageConfirmedAt?: number;
  securityLogs?: PortalSecurityLogItem[];
  dailyWebMissions?: {
    date: string;
    completedIds: string[];
    claimedIds: string[];
  };
}

export interface PortalSecurityLogItem {
  id: string;
  event: string;
  detail: string;
  at: number;
}

export interface PortalPublicPlayer {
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

export interface CloudSaveSlot {
  rpgSave: Record<string, unknown>;
  careerStats: Record<string, unknown>;
  syncedAt: number;
  powerScore: number;
  revision?: number;
  prevRpgSave?: Record<string, unknown> | null;
  prevSyncedAt?: number | null;
}

export interface PortalClan {
  id: string;
  name: string;
  tag: string;
  faction: FactionId;
  founderHandle: string;
  notice: string;
  memberHandles: string[];
  createdAt: number;
}

export interface PortalChatMessage {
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

export interface PortalGuidePost {
  id: string;
  authorHandle: string;
  category: 'boss' | 'hero' | 'movement' | 'gear';
  title: string;
  content: string;
  upvotedBy: string[];
  createdAt: number;
}

export interface PortalMailItem {
  id: string;
  title: string;
  body: string;
  rewardPoints: number;
  rewardCosmeticId: string | null;
  claimed: boolean;
  read: boolean;
  createdAt: number;
}

export interface PortalGiftcode {
  code: string;
  rewardPoints: number;
  rewardTitle: string;
  maxUses: number;
  usedByUids: string[];
  active: boolean;
  createdAt: number;
}

export interface PortalSupportTicket {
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

export interface PortalReportItem {
  id: string;
  reporterHandle: string;
  targetHandle: string;
  reason: string;
  detail: string;
  status: 'pending' | 'reviewed' | 'dismissed';
  createdAt: number;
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

export interface PortalFriendItem {
  handle: string;
  relation: 'friend' | 'rival';
  addedAt: number;
}

export interface PortalRoadmapItem {
  id: string;
  titleVi: string;
  titleEn: string;
  status: 'shipped' | 'in_progress' | 'planned';
  quarter: string;
  upvotedBy: string[];
}

export interface PortalLfgPost {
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

export interface PortalPollItem {
  id: string;
  questionVi: string;
  questionEn: string;
  active: boolean;
  options: Array<{ id: string; labelVi: string; labelEn: string; votes: number }>;
  votedUids: Record<string, string>;
  createdAt: number;
}

interface PortalDbState {
  users: Record<string, PortalUserPrivate>;
  saves: Record<string, CloudSaveSlot>;
  clans: Record<string, PortalClan>;
  chat: PortalChatMessage[];
  guides: PortalGuidePost[];
  mailByUid: Record<string, PortalMailItem[]>;
  giftcodes: Record<string, PortalGiftcode>;
  tickets: PortalSupportTicket[];
  reports: PortalReportItem[];
  announcements: PortalAnnouncement[];
  friendsByUid: Record<string, PortalFriendItem[]>;
  roadmap?: PortalRoadmapItem[];
  lfgPosts?: PortalLfgPost[];
  polls?: PortalPollItem[];
  maintenance?: {
    active: boolean;
    message: string;
    updatedAt: number;
  };
  adminAuth: {
    claimedSalt: string | null;
    claimedHash: string | null;
    claimedAt: number | null;
  };
}

export const SERVER_SHARDS: Array<{
  id: ServerShardId;
  name: string;
  region: string;
  status: 'online' | 'busy';
  recommended: boolean;
}> = [
  { id: 'asia-vn-s1', name: 'S1 · Hoàng Thành', region: 'Việt Nam · Đông Nam Á', status: 'online', recommended: true },
  { id: 'asia-sea-s2', name: 'S2 · Thiên Giới', region: 'Singapore · Asia Pacific', status: 'online', recommended: false },
  { id: 'global-s3', name: 'S3 · Hắc Long', region: 'Global · Cross-Region', status: 'busy', recommended: false },
];

export const WEB_SHOP_CATALOG: Array<{
  id: string;
  kind: 'frame' | 'title';
  nameVi: string;
  nameEn: string;
  cost: number;
  previewValue: string;
}> = [
  { id: 'frame_bronze', kind: 'frame', nameVi: 'Khung Đồng Cổ Kim', nameEn: 'Ancient Bronze Frame', cost: 0, previewValue: 'frame_bronze' },
  { id: 'frame_frost', kind: 'frame', nameVi: 'Khung Hàn Băng Lam', nameEn: 'Frost Azure Frame', cost: 120, previewValue: 'frame_frost' },
  { id: 'frame_crimson', kind: 'frame', nameVi: 'Khung Huyết Long Đỏ', nameEn: 'Crimson Dragon Frame', cost: 240, previewValue: 'frame_crimson' },
  { id: 'frame_celestial', kind: 'frame', nameVi: 'Khung Chí Tôn Kim Quang', nameEn: 'Celestial Sovereign Frame', cost: 480, previewValue: 'frame_celestial' },
  { id: 'title_pioneer', kind: 'title', nameVi: 'Tân Binh Tiên Phong', nameEn: 'Realm Pioneer', cost: 0, previewValue: 'Tân Binh Tiên Phong' },
  { id: 'title_dragon_hunter', kind: 'title', nameVi: 'Đồ Long Chiến Thần', nameEn: 'Titan Dragon Slayer', cost: 180, previewValue: 'Đồ Long Chiến Thần' },
  { id: 'title_wind_god', kind: 'title', nameVi: 'Thần Hành Độc Bộ', nameEn: 'Supersonic Sovereign', cost: 260, previewValue: 'Thần Hành Độc Bộ' },
  { id: 'title_immortal', kind: 'title', nameVi: 'Bất Diệt Chí Tôn', nameEn: 'Eternal Sovereign', cost: 520, previewValue: 'Bất Diệt Chí Tôn' },
];

const HANDLE_RE = /^[a-zA-Z0-9_]{3,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CLAN_TAG_RE = /^[A-Z0-9]{2,5}$/;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

// In-memory cryptographic key when SESSION_SECRET env var is unset
const PROCESS_SIGNING_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const SESSION_COOKIE_NAME = 'omega_portal_session';
const ADMIN_COOKIE_NAME = 'omega_portal_admin';

function createInitialDb(): PortalDbState {
  const now = Date.now();
  return {
    users: {},
    saves: {},
    clans: {},
    chat: [
      {
        id: `msg_sys_${now}`,
        channel: 'world',
        handle: 'OmegaSystem',
        displayName: 'Thông Báo Cổng Game',
        webTitle: 'Hệ Thống Phát Hành',
        avatarFrame: 'frame_celestial',
        faction: 'thien_dao',
        clanTag: 'SYS',
        text: 'Chào mừng các chiến binh đến với Omega Realm 3D Online! Nhập mã OMEGA2026 hoặc TANTHU2026 trong mục Quà & Giftcode để nhận thưởng Web.',
        createdAt: now,
      },
    ],
    guides: [
      {
        id: `guide_seed_${now}`,
        authorHandle: 'OmegaSystem',
        category: 'movement',
        title: 'Mẹo kết hợp Nhào Lộn V / ; / \' / / và Thần Tốc Bộc Phát',
        content: 'Bấm phím [L] để mở bảng 200+ kỹ năng Thần Hành, sau đó phối hợp phím V (Lộn Tiến) và ; (Đá Xoáy Ngược) để giữ nhịp không kích liên hoàn khi Boss ra chiêu diện rộng.',
        upvotedBy: [],
        createdAt: now,
      },
      {
        id: `guide_seed_boss_${now}`,
        authorHandle: 'OmegaSystem',
        category: 'boss',
        title: 'Chiến thuật phá Phase 2 & Phase 3 của Tam Đầu Hỏa Long',
        content: 'Khi Boss bước vào Phase 2, giữ ống Hồn Nộ để kích hoạt [Tab] Cuồng Nộ hoặc triệu hồi Thú Cưỡi [7] bay né đòn thiên thạch, tận dụng Auto-Battle [B] hỗ trợ né phản đòn.',
        upvotedBy: [],
        createdAt: now,
      },
    ],
    mailByUid: {},
    giftcodes: {
      OMEGA2026: {
        code: 'OMEGA2026',
        rewardPoints: 200,
        rewardTitle: 'Đồ Long Chiến Thần',
        maxUses: 100000,
        usedByUids: [],
        active: true,
        createdAt: now,
      },
      TANTHU2026: {
        code: 'TANTHU2026',
        rewardPoints: 150,
        rewardTitle: 'Tân Binh Tiên Phong',
        maxUses: 100000,
        usedByUids: [],
        active: true,
        createdAt: now,
      },
      TITANSLAYER: {
        code: 'TITANSLAYER',
        rewardPoints: 300,
        rewardTitle: 'Thần Hành Độc Bộ',
        maxUses: 100000,
        usedByUids: [],
        active: true,
        createdAt: now,
      },
    },
    tickets: [],
    reports: [],
    announcements: [
      {
        id: `ann_launch_${now}`,
        title: 'Khai Mở Cổng Đăng Ký Tài Khoản Omega Realm 3D Online',
        body: 'Hỗ trợ đồng bộ lưu trữ đám mây server, Bảng Xếp Hạng Toàn Cầu theo thời gian thực, Bang Hội Tam Giới và Giftcode Tân Thủ OMEGA2026.',
        severity: 'event',
        pinned: true,
        active: true,
        createdAt: now,
      },
      {
        id: `ann_tour_${now + 1}`,
        title: 'Sự Kiện Săn Boss Titan Cuối Tuần · Thứ 7 & Chủ Nhật',
        body: 'Ghi danh kỷ lục hạ Boss và xuất video WebCodecs H.264 60FPS trong Studio để đua Top Danh Vọng liên cụm S1 / S2 / S3.',
        severity: 'info',
        pinned: false,
        active: true,
        createdAt: now,
      },
    ],
    friendsByUid: {},
    roadmap: [
      {
        id: 'rm_cloud_sync_v2',
        titleVi: 'Đồng bộ Cloud Save đa thiết bị & Khôi phục phiên bản cũ',
        titleEn: 'Cross-device Cloud Save with Revision Lock & Rollback',
        status: 'shipped',
        quarter: 'Q4 2026',
        upvotedBy: [],
      },
      {
        id: 'rm_lfg_party',
        titleVi: 'Bảng Chiêu Mộ Tổ Đội Săn Boss & Nhiệm Vụ Web Hàng Ngày',
        titleEn: 'Cross-Shard LFG Party Board & Daily Web Missions',
        status: 'shipped',
        quarter: 'Q4 2026',
        upvotedBy: [],
      },
      {
        id: 'rm_seasonal_league',
        titleVi: 'Mùa Giải BXH Đua Top Tốc Độ & Săn Boss Theo Tháng',
        titleEn: 'Monthly Speedrun & Titan Boss Seasonal Leagues',
        status: 'in_progress',
        quarter: 'Q1 2027',
        upvotedBy: [],
      },
      {
        id: 'rm_clan_hall',
        titleVi: 'Huy Hiệu Bang Hội Tùy Biến & Phòng Trưng Bày Chiến Tướng',
        titleEn: 'Custom Clan Crests & 3D Hero Showcase Hall',
        status: 'planned',
        quarter: 'Q1 2027',
        upvotedBy: [],
      },
    ],
    lfgPosts: [],
    polls: [
      {
        id: 'poll_next_event',
        questionVi: 'Bạn muốn sự kiện cuối tuần tới tập trung vào nội dung nào nhất?',
        questionEn: 'Which weekend community event should we spotlight next?',
        active: true,
        options: [
          { id: 'opt_boss', labelVi: 'Săn Tam Đầu Hỏa Long Liên Cụm', labelEn: 'Cross-Shard Three-Headed Fire Dragon Hunt', votes: 14 },
          { id: 'opt_speed', labelVi: 'Đua Tốc Độ Thần Hành > 280 km/h', labelEn: 'Supersonic Aerial Speed Trial > 280 km/h', votes: 11 },
          { id: 'opt_cinema', labelVi: 'Cuộc Thi Quay Video 60FPS H.264', labelEn: '60FPS H.264 Combat Cinema Contest', votes: 9 },
        ],
        votedUids: {},
        createdAt: now,
      },
    ],
    maintenance: {
      active: false,
      message: '',
      updatedAt: now,
    },
    adminAuth: {
      claimedSalt: null,
      claimedHash: null,
      claimedAt: null,
    },
  };
}

function hashPasswordScrypt(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPasswordScrypt(password: string, salt: string, expectedHex: string): boolean {
  const actual = Buffer.from(hashPasswordScrypt(password, salt), 'hex');
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function signToken(payload: Record<string, unknown>): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', PROCESS_SIGNING_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken<T extends { exp?: number }>(token: string | undefined | null): T | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', PROCESS_SIGNING_SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as T;
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(req: Request): Record<string, string> {
  const raw = req.headers.cookie;
  if (!raw) return {};
  const out: Record<string, string> = {};
  for (const part of raw.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim().toLowerCase() === 'https') return true;
  return false;
}

function setPortalCookie(req: Request, res: Response, name: string, value: string, maxAgeMs: number) {
  const secure = isHttpsRequest(req);
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(maxAgeMs / 1000)}`,
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    parts.push('Secure', 'Partitioned');
  }
  res.append('Set-Cookie', parts.join('; '));
}

function clearPortalCookie(req: Request, res: Response, name: string) {
  const secure = isHttpsRequest(req);
  const parts = [
    `${name}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (secure) {
    parts.push('Secure', 'Partitioned');
  }
  res.append('Set-Cookie', parts.join('; '));
}

function verifyCsrfHeaderOrOrigin(req: Request): boolean {
  const custom = req.headers['x-requested-with'];
  if (custom === 'OmegaPortal') return true;
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  if (typeof origin === 'string' && host) {
    try {
      const parsed = new URL(origin);
      return parsed.host === host;
    } catch {
      return false;
    }
  }
  return false;
}

function computePowerScore(u: {
  level: number;
  bossesDefeated: number;
  monstersKilled: number;
  completedScenarios: number;
  highestSpeedKmh: number;
}): number {
  const lvl = Math.max(1, Math.min(999, Math.round(u.level)));
  const bosses = Math.max(0, Math.min(5000, Math.round(u.bossesDefeated)));
  const kills = Math.max(0, Math.min(500000, Math.round(u.monstersKilled)));
  const scen = Math.max(0, Math.min(5000, Math.round(u.completedScenarios)));
  const spd = Math.max(0, Math.min(2000, Math.round(u.highestSpeedKmh)));
  return lvl * 1200 + bosses * 850 + scen * 420 + kills * 25 + spd * 4;
}

function toPublicPlayer(u: PortalUserPrivate): PortalPublicPlayer {
  return {
    uid: u.uid,
    handle: u.handle,
    displayName: u.displayName,
    shardId: u.shardId,
    faction: u.faction,
    avatarFrame: u.avatarFrame,
    webTitle: u.webTitle,
    bio: u.bio,
    showcaseHeroes: u.showcaseHeroes,
    level: u.level,
    bossesDefeated: u.bossesDefeated,
    monstersKilled: u.monstersKilled,
    completedScenarios: u.completedScenarios,
    highestSpeedKmh: u.highestSpeedKmh,
    powerScore: u.powerScore,
    clanId: u.clanId,
    clanTag: u.clanTag,
    fairPlayVerified: u.fairPlayVerified,
    lastSyncedAt: u.lastSyncedAt,
    createdAt: u.createdAt,
  };
}

function toSelfUser(u: PortalUserPrivate, db: PortalDbState) {
  const mails = db.mailByUid[u.uid] || [];
  const unreadMail = mails.filter((m) => !m.read).length;
  const unclaimedMail = mails.filter((m) => !m.claimed).length;
  return {
    ...toPublicPlayer(u),
    email: u.email,
    referralCode: u.referralCode,
    referralCount: u.referralCount,
    loyaltyPoints: u.loyaltyPoints,
    ownedCosmetics: u.ownedCosmetics,
    checkinStreak: u.checkinStreak,
    lastCheckinDate: u.lastCheckinDate,
    termsAcceptedAt: u.termsAcceptedAt,
    lastLoginAt: u.lastLoginAt,
    unreadMail,
    unclaimedMail,
    blockedHandles: u.blockedHandles || [],
    securityLogsCount: (u.securityLogs || []).length,
  };
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/<[^>]*>?/g, '')
    .trim()
    .slice(0, maxLen);
}

const WEAK_PASSWORDS = new Set([
  '123456',
  '12345678',
  '123456789',
  '111111',
  '000000',
  'password',
  'password123',
  'qwerty',
  'qwerty123',
  'admin123',
  'abc123',
]);

function validatePasswordStrength(password: string, handleLower: string, email: string): string | null {
  if (password.length < 6 || password.length > 72) {
    return 'Mật khẩu phải từ 6 đến 72 ký tự.';
  }
  const lower = password.toLowerCase();
  if (WEAK_PASSWORDS.has(lower)) {
    return 'Mật khẩu quá phổ biến. Vui lòng chọn mật khẩu an toàn hơn (kết hợp chữ và số).';
  }
  if (handleLower && lower === handleLower) {
    return 'Mật khẩu không được trùng với tên tài khoản (@handle).';
  }
  const emailLocal = email.split('@')[0]?.toLowerCase() || '';
  if (emailLocal && emailLocal.length >= 3 && lower === emailLocal) {
    return 'Mật khẩu không được trùng với tên Email.';
  }
  return null;
}

const SCAM_PATTERNS = [/bit\.ly\//i, /tinyurl\.com\//i, /discord\.gg\//i, /free\s*robux/i, /hack\s*kim\s*cuong/i, /<script/i];

function containsUnsafeOrScamText(text: string): boolean {
  return SCAM_PATTERNS.some((re) => re.test(text));
}

function getTodayUtcPlus7(): string {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

function pushSecurityLog(user: PortalUserPrivate, event: string, detail: string) {
  user.securityLogs = user.securityLogs || [];
  user.securityLogs.unshift({
    id: `sec_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    event,
    detail: sanitizeText(detail, 120),
    at: Date.now(),
  });
  if (user.securityLogs.length > 25) {
    user.securityLogs = user.securityLogs.slice(0, 25);
  }
}

function markWebMissionDone(user: PortalUserPrivate, missionId: string) {
  const today = getTodayUtcPlus7();
  if (!user.dailyWebMissions || user.dailyWebMissions.date !== today) {
    user.dailyWebMissions = { date: today, completedIds: ['wm_login'], claimedIds: [] };
  }
  if (!user.dailyWebMissions.completedIds.includes(missionId)) {
    user.dailyWebMissions.completedIds.push(missionId);
  }
}

function isValidShard(val: unknown): val is ServerShardId {
  return val === 'asia-vn-s1' || val === 'asia-sea-s2' || val === 'global-s3';
}

function isValidFaction(val: unknown): val is FactionId {
  return val === 'thien_dao' || val === 'huyet_nguyet' || val === 'tinh_linh';
}

export interface PortalBridgeHandle {
  resolveUserByToken: (token: string | null | undefined) => PortalUserPrivate | null;
  resolveUserFromReq: (req: Request) => PortalUserPrivate | null;
  resolveAdminFromReq: (req: Request) => boolean;
  verifyCsrf: (req: Request) => boolean;
  signToken: (payload: Record<string, unknown>) => string;
  verifyToken: <T extends { exp?: number }>(token: string | null | undefined) => T | null;
  getUserPublicByUid: (uid: string) => PortalPublicPlayer | null;
  listUsersSummary: () => PortalPublicPlayer[];
  recordServerMatchOutcome: (
    uid: string,
    outcome: {
      bossKilled?: number;
      monstersKilled?: number;
      scenarioCompleted?: number;
      loyaltyPoints?: number;
      levelGain?: number;
    },
  ) => PortalPublicPlayer | null;
  grantPortalMailReward: (uid: string, title: string, body: string, rewardPoints?: number) => boolean;
  getPortalStatsSnapshot: () => {
    totalAccounts: number;
    activeLast24h: number;
    activeLast30d: number;
    shardsCount: Record<ServerShardId, number>;
    clansCount: number;
  };
}

export function registerPortalRoutes(
  app: Express,
  baseDir: string,
  getTtsStatus: () => Record<string, unknown>,
): PortalBridgeHandle {
  const dataDir = path.resolve(baseDir, '.portal_data');
  const dbFile = path.join(dataDir, 'portal_db.json');
  const startedAt = Date.now();
  const chatCooldownByUid = new Map<string, number>();
  const revokedJtis = new Map<string, number>();
  const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();
  const loginFailures = new Map<string, { count: number; lockedUntil: number; lastAt: number }>();

  fs.mkdirSync(dataDir, { recursive: true });
  // Prune any orphaned temp files on startup
  try {
    for (const file of fs.readdirSync(dataDir)) {
      if (file.startsWith('portal_db.') && file.endsWith('.tmp')) {
        fs.unlinkSync(path.join(dataDir, file));
      }
    }
  } catch {
    // Ignore cleanup errors
  }

  let dbVersion = 1;
  let bootstrapCache: { version: number; etag: string; payload: Record<string, unknown> } | null = null;
  let writeTimer: ReturnType<typeof setTimeout> | null = null;
  let writeInFlight = false;
  let pendingWrite = false;

  const flushDbAsync = async (state: PortalDbState) => {
    if (writeInFlight) {
      pendingWrite = true;
      return;
    }
    writeInFlight = true;
    try {
      const tmpFile = path.join(dataDir, `portal_db.${process.pid}.tmp`);
      const serialized = JSON.stringify(state, null, 2);
      await fs.promises.writeFile(tmpFile, serialized, 'utf8');
      await fs.promises.rename(tmpFile, dbFile);
    } catch {
      // Preserve last valid file on transient disk error
    } finally {
      writeInFlight = false;
      if (pendingWrite) {
        pendingWrite = false;
        void flushDbAsync(state);
      }
    }
  };

  const saveDb = (state: PortalDbState) => {
    dbVersion += 1;
    bootstrapCache = null;
    if (writeTimer) clearTimeout(writeTimer);
    writeTimer = setTimeout(() => {
      writeTimer = null;
      void flushDbAsync(state);
    }, 60);
  };

  const loadDb = (): PortalDbState => {
    try {
      if (fs.existsSync(dbFile)) {
        const raw = JSON.parse(fs.readFileSync(dbFile, 'utf8')) as Partial<PortalDbState>;
        const base = createInitialDb();
        return {
          users: raw.users && typeof raw.users === 'object' ? raw.users : base.users,
          saves: raw.saves && typeof raw.saves === 'object' ? raw.saves : base.saves,
          clans: raw.clans && typeof raw.clans === 'object' ? raw.clans : base.clans,
          chat: Array.isArray(raw.chat) ? raw.chat : base.chat,
          guides: Array.isArray(raw.guides) ? raw.guides : base.guides,
          mailByUid: raw.mailByUid && typeof raw.mailByUid === 'object' ? raw.mailByUid : base.mailByUid,
          giftcodes: raw.giftcodes && typeof raw.giftcodes === 'object' ? { ...base.giftcodes, ...raw.giftcodes } : base.giftcodes,
          tickets: Array.isArray(raw.tickets) ? raw.tickets : base.tickets,
          reports: Array.isArray(raw.reports) ? raw.reports : base.reports,
          announcements: Array.isArray(raw.announcements) && raw.announcements.length > 0 ? raw.announcements : base.announcements,
          friendsByUid: raw.friendsByUid && typeof raw.friendsByUid === 'object' ? raw.friendsByUid : base.friendsByUid,
          roadmap: Array.isArray(raw.roadmap) && raw.roadmap.length > 0 ? raw.roadmap : base.roadmap,
          lfgPosts: Array.isArray(raw.lfgPosts) ? raw.lfgPosts : base.lfgPosts,
          polls: Array.isArray(raw.polls) && raw.polls.length > 0 ? raw.polls : base.polls,
          maintenance: raw.maintenance && typeof raw.maintenance === 'object' ? raw.maintenance : base.maintenance,
          adminAuth: raw.adminAuth && typeof raw.adminAuth === 'object'
            ? {
                claimedSalt: raw.adminAuth.claimedSalt ?? null,
                claimedHash: raw.adminAuth.claimedHash ?? null,
                claimedAt: raw.adminAuth.claimedAt ?? null,
              }
            : base.adminAuth,
        };
      }
    } catch {
      // Fallback to clean initial state if JSON corrupted
    }
    const fresh = createInitialDb();
    try {
      fs.writeFileSync(dbFile, JSON.stringify(fresh, null, 2), 'utf8');
    } catch {
      // Ignore write error
    }
    return fresh;
  };

  const db: PortalDbState = loadDb();

  // Periodic background prune of expired tokens, rate-limits, and >2h LFG posts
  setInterval(() => {
    const now = Date.now();
    for (const [k, exp] of revokedJtis.entries()) {
      if (exp < now) revokedJtis.delete(k);
    }
    for (const [k, slot] of rateLimitBuckets.entries()) {
      if (slot.resetAt < now) rateLimitBuckets.delete(k);
    }
    for (const [k, fail] of loginFailures.entries()) {
      if (fail.lockedUntil < now && now - fail.lastAt > 15 * 60_000) {
        loginFailures.delete(k);
      }
    }
    if (db.lfgPosts && db.lfgPosts.length > 0) {
      const before = db.lfgPosts.length;
      db.lfgPosts = db.lfgPosts.filter((p) => now - p.createdAt < 2 * 3600_000);
      if (db.lfgPosts.length !== before) saveDb(db);
    }
  }, 60_000).unref();

  const getClientIp = (req: Request): string => {
    const xff = req.headers['x-forwarded-for'];
    if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim();
    return req.ip || req.socket.remoteAddress || 'local';
  };

  const enforceRateLimit = (req: Request, res: Response, bucket: string, maxReq: number, windowMs: number): boolean => {
    const key = `${bucket}:${getClientIp(req)}`;
    const now = Date.now();
    let slot = rateLimitBuckets.get(key);
    if (!slot || slot.resetAt < now) {
      slot = { count: 0, resetAt: now + windowMs };
      rateLimitBuckets.set(key, slot);
    }
    slot.count += 1;
    if (slot.count > maxReq) {
      const retrySec = Math.max(1, Math.ceil((slot.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retrySec));
      res.status(429).json({
        error: `Bạn thao tác quá nhanh (${bucket}). Vui lòng thử lại sau ${retrySec} giây.`,
        retryAfterSec: retrySec,
      });
      return false;
    }
    return true;
  };

  const extractBearerOrCookieToken = (req: Request): string | null => {
    const authHeader = req.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7).trim();
    }
    const cookies = parseCookies(req);
    return cookies[SESSION_COOKIE_NAME] || null;
  };

  const resolveAuthUser = (req: Request): PortalUserPrivate | null => {
    const token = extractBearerOrCookieToken(req);
    const payload = verifyToken<{ kind?: string; uid?: string; jti?: string; epoch?: number; exp?: number }>(token);
    if (!payload || payload.kind !== 'player' || typeof payload.uid !== 'string') return null;
    if (payload.jti && revokedJtis.has(payload.jti)) return null;
    const user = db.users[payload.uid];
    if (!user) return null;
    const currentEpoch = user.sessionEpoch || 1;
    if (typeof payload.epoch === 'number' && payload.epoch !== currentEpoch) return null;
    return user;
  };

  const resolveAdminSession = (req: Request): boolean => {
    const adminHeader = req.headers['x-admin-token'];
    let token: string | null = typeof adminHeader === 'string' ? adminHeader.trim() : null;
    if (!token) {
      const cookies = parseCookies(req);
      token = cookies[ADMIN_COOKIE_NAME] || null;
    }
    const payload = verifyToken<{ kind?: string; exp?: number }>(token);
    return Boolean(payload && payload.kind === 'admin');
  };

  const requirePlayer = (req: Request, res: Response): PortalUserPrivate | null => {
    if (req.method !== 'GET') {
      if (!verifyCsrfHeaderOrOrigin(req)) {
        res.status(403).json({ error: 'Yêu cầu thiếu xác thực nguồn gốc hợp lệ.' });
        return null;
      }
      if (!enforceRateLimit(req, res, 'portal_write', 45, 60_000)) return null;
    }
    const user = resolveAuthUser(req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập tài khoản Omega Realm để thực hiện thao tác này.' });
      return null;
    }
    return user;
  };

  const computeFactionStandings = () => {
    const map: Record<FactionId, { members: number; totalPower: number; totalBosses: number }> = {
      thien_dao: { members: 0, totalPower: 0, totalBosses: 0 },
      huyet_nguyet: { members: 0, totalPower: 0, totalBosses: 0 },
      tinh_linh: { members: 0, totalPower: 0, totalBosses: 0 },
    };
    for (const u of Object.values(db.users)) {
      const slot = map[u.faction];
      if (slot) {
        slot.members += 1;
        slot.totalPower += u.powerScore;
        slot.totalBosses += u.bossesDefeated;
      }
    }
    return map;
  };

  app.get('/api/health', (_req, res) => {
    const users = Object.values(db.users);
    const totalBossKills = users.reduce((acc, u) => acc + u.bossesDefeated, 0);
    res.json({
      ok: true,
      serverTime: Date.now(),
      uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
      totalPlayers: users.length,
      totalClans: Object.keys(db.clans).length,
      totalBossKills,
      shards: SERVER_SHARDS,
      security: {
        scryptAuth: true,
        csrfGuard: true,
        rateLimit: true,
        compressionGzip: true,
        httpSecurityHeaders: true,
      },
      maintenance: db.maintenance || { active: false, message: '', updatedAt: startedAt },
      tts: getTtsStatus(),
    });
  });

  app.get('/api/portal/bootstrap', (req, res) => {
    const etag = `W/"v${dbVersion}"`;
    if (req.headers['if-none-match'] === etag) {
      res.status(304).end();
      return;
    }
    if (!bootstrapCache || bootstrapCache.version !== dbVersion) {
      const users = Object.values(db.users);
      const topPlayers = [...users]
        .sort((a, b) => b.powerScore - a.powerScore || b.level - a.level)
        .slice(0, 10)
        .map(toPublicPlayer);
      const shardCounts: Record<ServerShardId, number> = {
        'asia-vn-s1': 0,
        'asia-sea-s2': 0,
        'global-s3': 0,
      };
      for (const u of users) {
        shardCounts[u.shardId] = (shardCounts[u.shardId] || 0) + 1;
      }
      bootstrapCache = {
        version: dbVersion,
        etag,
        payload: {
          shards: SERVER_SHARDS.map((s) => ({ ...s, registeredCount: shardCounts[s.id] || 0 })),
          announcements: db.announcements.filter((a) => a.active).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt),
          topPlayers,
          factionStandings: computeFactionStandings(),
          stats: {
            totalPlayers: users.length,
            totalClans: Object.keys(db.clans).length,
            totalGuides: db.guides.length,
            totalBossKills: users.reduce((acc, u) => acc + u.bossesDefeated, 0),
          },
          maintenance: db.maintenance || { active: false, message: '', updatedAt: startedAt },
          shopCatalog: WEB_SHOP_CATALOG,
        },
      };
    }
    res.setHeader('ETag', bootstrapCache.etag);
    res.setHeader('Cache-Control', 'no-cache');
    res.json(bootstrapCache.payload);
  });

  app.get('/api/portal/handles/check', (req, res) => {
    const raw = sanitizeText(req.query.handle, 24);
    if (!HANDLE_RE.test(raw)) {
      res.json({
        valid: false,
        available: false,
        reason: 'Tên định danh phải dài 3–20 ký tự, chỉ gồm chữ cái, số và dấu gạch dưới (_).',
      });
      return;
    }
    const lower = raw.toLowerCase();
    const taken = lower === 'omegasystem' || Object.values(db.users).some((u) => u.handleLower === lower);
    res.json({
      valid: true,
      available: !taken,
      reason: taken ? 'Tên định danh này đã có chiến binh khác đăng ký.' : 'Tên định danh hợp lệ và sẵn sàng sử dụng!',
    });
  });

  app.post('/api/portal/auth/register', (req, res) => {
    if (!verifyCsrfHeaderOrOrigin(req)) {
      res.status(403).json({ error: 'Yêu cầu đăng ký không hợp lệ.' });
      return;
    }
    if (!enforceRateLimit(req, res, 'auth_register', 12, 60_000)) return;
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Dữ liệu đăng ký không hợp lệ.' });
      return;
    }

    const handle = sanitizeText(body.handle, 20);
    const displayName = sanitizeText(body.displayName, 28) || handle;
    const email = sanitizeText(body.email, 120).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    const shardId: ServerShardId = isValidShard(body.shardId) ? body.shardId : 'asia-vn-s1';
    const faction: FactionId = isValidFaction(body.faction) ? body.faction : 'thien_dao';
    const promoCode = sanitizeText(body.promoCode, 24).toUpperCase();
    const referralHandle = sanitizeText(body.referralHandle, 20).toLowerCase();
    const acceptedTerms = body.acceptedTerms === true;

    if (!HANDLE_RE.test(handle)) {
      res.status(400).json({ error: 'Tên tài khoản (@handle) phải dài 3–20 ký tự (A-Z, 0-9, _).' });
      return;
    }
    if (!EMAIL_RE.test(email)) {
      res.status(400).json({ error: 'Địa chỉ Email không đúng định dạng.' });
      return;
    }
    const pwErr = validatePasswordStrength(password, handle.toLowerCase(), email);
    if (pwErr) {
      res.status(400).json({ error: pwErr });
      return;
    }
    if (!acceptedTerms) {
      res.status(400).json({ error: 'Vui lòng đồng ý Điều Khoản Dịch Vụ & Cam Kết Fair-Play.' });
      return;
    }

    const handleLower = handle.toLowerCase();
    if (handleLower === 'omegasystem' || Object.values(db.users).some((u) => u.handleLower === handleLower)) {
      res.status(409).json({ error: 'Tên định danh (@handle) này đã tồn tại.' });
      return;
    }
    if (Object.values(db.users).some((u) => u.email === email)) {
      res.status(409).json({ error: 'Email này đã được đăng ký trước đó.' });
      return;
    }

    const now = Date.now();
    const uid = `usr_${crypto.randomBytes(10).toString('hex')}`;
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasswordScrypt(password, salt);

    // Optional Guest Migration snapshot
    const initialStats = (body.initialStats && typeof body.initialStats === 'object' ? body.initialStats : {}) as Record<string, unknown>;
    const level = Math.max(1, Math.min(999, Number(initialStats.level) || 1));
    const gold = Math.max(0, Math.min(999_999_999, Number(initialStats.gold) || 120));
    const bossesDefeated = Math.max(0, Math.min(5000, Number(initialStats.bossesDefeated) || 0));
    const monstersKilled = Math.max(0, Math.min(500000, Number(initialStats.monstersKilled) || 0));
    const completedScenarios = Math.max(0, Math.min(5000, Number(initialStats.completedScenarios) || 0));
    const highestSpeedKmh = Math.max(0, Math.min(2000, Number(initialStats.highestSpeedKmh) || 0));
    const showcaseHeroes = Array.isArray(initialStats.showcaseHeroes)
      ? initialStats.showcaseHeroes.filter((x): x is string => typeof x === 'string').slice(0, 3)
      : ['hero-0001'];

    let startingPoints = 100;
    const ownedCosmetics = ['frame_bronze', 'title_pioneer'];
    let welcomePromoNote = '';

    // Apply promo code during signup if valid
    if (promoCode && db.giftcodes[promoCode]?.active) {
      const gc = db.giftcodes[promoCode];
      if (gc.usedByUids.length < gc.maxUses) {
        gc.usedByUids.push(uid);
        startingPoints += gc.rewardPoints;
        welcomePromoNote = ` Đã kích hoạt mã quà ${promoCode} (+${gc.rewardPoints} Điểm Web).`;
      }
    }

    // Apply referral bonus if inviter exists
    let inviterUid: string | null = null;
    if (referralHandle && referralHandle !== handleLower) {
      const inviter = Object.values(db.users).find((u) => u.handleLower === referralHandle);
      if (inviter) {
        inviterUid = inviter.uid;
        inviter.referralCount += 1;
        inviter.loyaltyPoints += 80;
        db.mailByUid[inviter.uid] = db.mailByUid[inviter.uid] || [];
        db.mailByUid[inviter.uid].unshift({
          id: `mail_ref_${now}_${crypto.randomBytes(3).toString('hex')}`,
          title: `Chiến binh @${handle} vừa gia nhập qua mã mời của bạn!`,
          body: 'Hệ thống đã gửi tặng bạn 80 Điểm Tín Nhiệm Web từ chương trình Tuyển Mộ Đồng Đội.',
          rewardPoints: 0,
          rewardCosmeticId: null,
          claimed: true,
          read: false,
          createdAt: now,
        });
        startingPoints += 50;
      }
    }

    const user: PortalUserPrivate = {
      uid,
      handle,
      handleLower,
      displayName,
      email,
      passwordSalt: salt,
      passwordHash: hash,
      shardId,
      faction,
      avatarFrame: 'frame_bronze',
      webTitle: 'Tân Binh Tiên Phong',
      bio: `Chiến binh gia nhập ${SERVER_SHARDS.find((s) => s.id === shardId)?.name || 'Hoàng Thành'}.`,
      showcaseHeroes: showcaseHeroes.length > 0 ? showcaseHeroes : ['hero-0001'],
      referralCode: handle,
      referredBy: inviterUid,
      referralCount: 0,
      loyaltyPoints: startingPoints,
      ownedCosmetics,
      checkinStreak: 0,
      lastCheckinDate: null,
      termsAcceptedAt: now,
      createdAt: now,
      lastLoginAt: now,
      level,
      gold,
      bossesDefeated,
      monstersKilled,
      completedScenarios,
      highestSpeedKmh,
      powerScore: computePowerScore({ level, bossesDefeated, monstersKilled, completedScenarios, highestSpeedKmh }),
      clanId: null,
      clanTag: null,
      fairPlayVerified: true,
      lastSyncedAt: body.initialSave ? now : null,
      sessionEpoch: 1,
      blockedHandles: [],
      ageConfirmedAt: now,
      securityLogs: [
        {
          id: `sec_reg_${now}`,
          event: 'register',
          detail: `Tạo tài khoản tại ${shardId} (${faction})`,
          at: now,
        },
      ],
    };

    db.users[uid] = user;
    db.mailByUid[uid] = [
      {
        id: `mail_welcome_${now}`,
        title: 'Thư Chào Mừng Tân Binh Omega Realm 3D!',
        body: `Chúc mừng @${handle} đã đăng ký thành công tài khoản trên máy chủ.${welcomePromoNote} Bấm Nhận Quà để lĩnh thêm 100 Điểm Tín Nhiệm Web!`,
        rewardPoints: 100,
        rewardCosmeticId: null,
        claimed: false,
        read: false,
        createdAt: now,
      },
    ];

    if (body.initialSave && typeof body.initialSave === 'object') {
      const saveObj = body.initialSave as { rpgSave?: Record<string, unknown>; careerStats?: Record<string, unknown> };
      db.saves[uid] = {
        rpgSave: saveObj.rpgSave && typeof saveObj.rpgSave === 'object' ? saveObj.rpgSave : {},
        careerStats: saveObj.careerStats && typeof saveObj.careerStats === 'object' ? saveObj.careerStats : {},
        syncedAt: now,
        powerScore: user.powerScore,
        revision: 1,
        prevRpgSave: null,
        prevSyncedAt: null,
      };
    }

    saveDb(db);

    const jti = crypto.randomBytes(8).toString('hex');
    const sessionToken = signToken({
      kind: 'player',
      uid,
      jti,
      epoch: user.sessionEpoch || 1,
      exp: now + SESSION_TTL_MS,
    });
    setPortalCookie(req, res, SESSION_COOKIE_NAME, sessionToken, SESSION_TTL_MS);

    res.status(201).json({
      user: toSelfUser(user, db),
      sessionToken,
      saveSlot: db.saves[uid] || null,
    });
  });

  app.post('/api/portal/auth/login', (req, res) => {
    if (!verifyCsrfHeaderOrOrigin(req)) {
      res.status(403).json({ error: 'Yêu cầu đăng nhập không hợp lệ.' });
      return;
    }
    if (!enforceRateLimit(req, res, 'auth_login', 20, 60_000)) return;
    const body = req.body as Record<string, unknown> | undefined;
    const identifier = sanitizeText(body?.identifier, 120).toLowerCase();
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!identifier || !password) {
      res.status(400).json({ error: 'Vui lòng nhập Tên tài khoản / Email và Mật khẩu.' });
      return;
    }

    const failKey = `${getClientIp(req)}|${identifier}`;
    const failSlot = loginFailures.get(failKey);
    const now = Date.now();
    if (failSlot && failSlot.lockedUntil > now) {
      const retrySec = Math.max(1, Math.ceil((failSlot.lockedUntil - now) / 1000));
      res.setHeader('Retry-After', String(retrySec));
      res.status(429).json({
        error: `Bạn đã nhập sai mật khẩu quá 5 lần. Tài khoản tạm khóa ${retrySec} giây để bảo vệ an toàn.`,
        retryAfterSec: retrySec,
      });
      return;
    }

    const user = Object.values(db.users).find((u) => u.handleLower === identifier || u.email === identifier);
    if (!user || !verifyPasswordScrypt(password, user.passwordSalt, user.passwordHash)) {
      const prevCount = failSlot && now - failSlot.lastAt < 10 * 60_000 ? failSlot.count : 0;
      const nextCount = prevCount + 1;
      loginFailures.set(failKey, {
        count: nextCount,
        lockedUntil: nextCount >= 5 ? now + 5 * 60_000 : 0,
        lastAt: now,
      });
      res.status(401).json({
        error:
          nextCount >= 5
            ? 'Nhập sai quá 5 lần. Đã tạm khóa đăng nhập trong 5 phút để bảo vệ tài khoản.'
            : `Tên tài khoản/Email hoặc mật khẩu chưa chính xác (còn ${Math.max(1, 5 - nextCount)} lần thử).`,
      });
      return;
    }

    loginFailures.delete(failKey);
    user.lastLoginAt = now;
    pushSecurityLog(user, 'login', 'Đăng nhập phiên mới thành công');
    saveDb(db);

    const jti = crypto.randomBytes(8).toString('hex');
    const sessionToken = signToken({
      kind: 'player',
      uid: user.uid,
      jti,
      epoch: user.sessionEpoch || 1,
      exp: now + SESSION_TTL_MS,
    });
    setPortalCookie(req, res, SESSION_COOKIE_NAME, sessionToken, SESSION_TTL_MS);

    res.json({
      user: toSelfUser(user, db),
      sessionToken,
      saveSlot: db.saves[user.uid] || null,
    });
  });

  app.post('/api/portal/auth/logout', (req, res) => {
    const token = extractBearerOrCookieToken(req);
    const payload = verifyToken<{ jti?: string; exp?: number }>(token);
    if (payload?.jti && typeof payload.exp === 'number') {
      revokedJtis.set(payload.jti, payload.exp);
    }
    clearPortalCookie(req, res, SESSION_COOKIE_NAME);
    res.json({ ok: true });
  });

  app.post('/api/portal/auth/revoke-all', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    user.sessionEpoch = (user.sessionEpoch || 1) + 1;
    pushSecurityLog(user, 'revoke_all', 'Đã thu hồi toàn bộ phiên đăng nhập trên thiết bị khác');
    saveDb(db);
    const now = Date.now();
    const sessionToken = signToken({
      kind: 'player',
      uid: user.uid,
      jti: crypto.randomBytes(8).toString('hex'),
      epoch: user.sessionEpoch,
      exp: now + SESSION_TTL_MS,
    });
    setPortalCookie(req, res, SESSION_COOKIE_NAME, sessionToken, SESSION_TTL_MS);
    res.json({ ok: true, sessionToken, user: toSelfUser(user, db) });
  });

  app.get('/api/portal/auth/me', (req, res) => {
    const user = resolveAuthUser(req);
    if (!user) {
      res.json({ user: null, saveSlot: null });
      return;
    }
    res.json({
      user: toSelfUser(user, db),
      saveSlot: db.saves[user.uid] || null,
    });
  });

  app.post('/api/portal/auth/password', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const body = req.body as Record<string, unknown> | undefined;
    const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';
    if (!verifyPasswordScrypt(currentPassword, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Mật khẩu hiện tại chưa chính xác.' });
      return;
    }
    const pwErr = validatePasswordStrength(newPassword, user.handleLower, user.email);
    if (pwErr) {
      res.status(400).json({ error: pwErr });
      return;
    }
    const newSalt = crypto.randomBytes(16).toString('hex');
    user.passwordSalt = newSalt;
    user.passwordHash = hashPasswordScrypt(newPassword, newSalt);
    user.sessionEpoch = (user.sessionEpoch || 1) + 1;
    pushSecurityLog(user, 'password_change', 'Đổi mật khẩu thành công · Tự động vô hiệu hóa token cũ');
    saveDb(db);
    const now = Date.now();
    const sessionToken = signToken({
      kind: 'player',
      uid: user.uid,
      jti: crypto.randomBytes(8).toString('hex'),
      epoch: user.sessionEpoch,
      exp: now + SESSION_TTL_MS,
    });
    setPortalCookie(req, res, SESSION_COOKIE_NAME, sessionToken, SESSION_TTL_MS);
    res.json({ ok: true, sessionToken });
  });

  app.get('/api/portal/security/logs', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    res.json({ items: user.securityLogs || [] });
  });

  app.get('/api/portal/account/export', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    pushSecurityLog(user, 'export_data', 'Xuất toàn bộ dữ liệu cá nhân theo chuẩn GDPR');
    saveDb(db);
    res.json({
      exportedAt: new Date().toISOString(),
      account: toSelfUser(user, db),
      cloudSave: db.saves[user.uid] || null,
      friends: db.friendsByUid[user.uid] || [],
      mail: db.mailByUid[user.uid] || [],
      tickets: db.tickets.filter((t) => t.uid === user.uid),
      securityLogs: user.securityLogs || [],
    });
  });

  app.post('/api/portal/account/delete', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const body = req.body as Record<string, unknown> | undefined;
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!verifyPasswordScrypt(password, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Vui lòng nhập đúng mật khẩu để xác nhận xóa vĩnh viễn tài khoản.' });
      return;
    }
    if (user.clanId && db.clans[user.clanId]) {
      const clan = db.clans[user.clanId];
      clan.memberHandles = clan.memberHandles.filter((h) => h !== user.handle);
      if (clan.memberHandles.length === 0) delete db.clans[clan.id];
    }
    delete db.saves[user.uid];
    delete db.mailByUid[user.uid];
    delete db.friendsByUid[user.uid];
    delete db.users[user.uid];
    saveDb(db);
    clearPortalCookie(req, res, SESSION_COOKIE_NAME);
    res.json({ ok: true });
  });

  app.put('/api/portal/profile', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Dữ liệu cập nhật hồ sơ không hợp lệ.' });
      return;
    }
    if (typeof body.displayName === 'string') {
      const dn = sanitizeText(body.displayName, 28);
      if (dn.length >= 2) user.displayName = dn;
    }
    if (typeof body.bio === 'string') {
      user.bio = sanitizeText(body.bio, 160);
    }
    if (isValidShard(body.shardId)) {
      user.shardId = body.shardId;
    }
    if (isValidFaction(body.faction)) {
      user.faction = body.faction;
    }
    if (typeof body.avatarFrame === 'string' && user.ownedCosmetics.includes(body.avatarFrame)) {
      user.avatarFrame = body.avatarFrame;
    }
    if (typeof body.webTitle === 'string') {
      const item = WEB_SHOP_CATALOG.find((x) => x.kind === 'title' && x.previewValue === body.webTitle);
      if (item && user.ownedCosmetics.includes(item.id)) {
        user.webTitle = item.previewValue;
      }
    }
    if (Array.isArray(body.showcaseHeroes)) {
      user.showcaseHeroes = body.showcaseHeroes
        .filter((x): x is string => typeof x === 'string' && x.length <= 32)
        .slice(0, 3);
    }
    saveDb(db);
    res.json({ user: toSelfUser(user, db) });
  });

  app.get('/api/portal/save', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    res.json({ saveSlot: db.saves[user.uid] || null });
  });

  app.post('/api/portal/save/sync', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Dữ liệu đồng bộ không hợp lệ.' });
      return;
    }
    const rawRpg = body.rpgSave;
    const rawCareer = body.careerStats;
    if (!rawRpg || typeof rawRpg !== 'object') {
      res.status(400).json({ error: 'Thiếu dữ liệu Save RPG hợp lệ.' });
      return;
    }
    const serializedLen = JSON.stringify(rawRpg).length + JSON.stringify(rawCareer || {}).length;
    if (serializedLen > 120_000) {
      res.status(413).json({ error: 'Kích thước bản lưu vượt quá giới hạn 120KB.' });
      return;
    }

    const existing = db.saves[user.uid];
    const currentRev = existing?.revision || 0;
    const expectedRev = typeof body.expectedRevision === 'number' ? body.expectedRevision : undefined;
    const forceOverwrite = body.forceOverwrite === true;
    if (expectedRev !== undefined && currentRev > 0 && expectedRev < currentRev && !forceOverwrite) {
      res.status(409).json({
        error: `Phát hiện bản lưu mới hơn trên thiết bị khác (Phiên bản Server #${currentRev}). Hãy Tải Save Server hoặc bấm Ghi Đè An Toàn.`,
        serverRevision: currentRev,
        serverSlot: existing,
      });
      return;
    }

    const rpg = rawRpg as Record<string, unknown>;
    const career = (rawCareer && typeof rawCareer === 'object' ? rawCareer : {}) as Record<string, unknown>;

    user.level = Math.max(1, Math.min(999, Number(rpg.level) || user.level));
    user.gold = Math.max(0, Math.min(999_999_999, Number(rpg.gold) || user.gold));
    user.bossesDefeated = Math.max(
      0,
      Math.min(
        5000,
        Math.max(
          Array.isArray(rpg.defeatedBossIds) ? rpg.defeatedBossIds.length : 0,
          Number(career.killsBosses) || 0,
        ),
      ),
    );
    user.completedScenarios = Math.max(
      0,
      Math.min(5000, Array.isArray(rpg.completedScenarioIds) ? rpg.completedScenarioIds.length : 0),
    );
    user.monstersKilled = Math.max(0, Math.min(500000, Number(career.killsMonsters) || user.monstersKilled));
    user.highestSpeedKmh = Math.max(0, Math.min(2000, Number(career.highestSpeedKmh) || user.highestSpeedKmh));
    user.powerScore = computePowerScore(user);
    const now = Date.now();
    user.lastSyncedAt = now;

    // Auto-complete daily_sync web mission when active
    const today = getTodayUtcPlus7();
    if (!user.dailyWebMissions || user.dailyWebMissions.date !== today) {
      user.dailyWebMissions = { date: today, completedIds: [], claimedIds: [] };
    }
    if (!user.dailyWebMissions.completedIds.includes('wm_sync')) {
      user.dailyWebMissions.completedIds.push('wm_sync');
    }

    const slot: CloudSaveSlot = {
      rpgSave: rpg,
      careerStats: career,
      syncedAt: now,
      powerScore: user.powerScore,
      revision: currentRev + 1,
      prevRpgSave: existing ? existing.rpgSave : null,
      prevSyncedAt: existing ? existing.syncedAt : null,
    };
    db.saves[user.uid] = slot;
    saveDb(db);

    res.json({
      user: toSelfUser(user, db),
      saveSlot: slot,
    });
  });

  app.post('/api/portal/save/rollback', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const slot = db.saves[user.uid];
    if (!slot || !slot.prevRpgSave) {
      res.status(404).json({ error: 'Chưa có bản sao lưu Cloud Save trước đó để khôi phục.' });
      return;
    }
    const prevRpg = slot.prevRpgSave;
    const currentRpg = slot.rpgSave;
    slot.rpgSave = prevRpg;
    slot.prevRpgSave = currentRpg;
    slot.prevSyncedAt = slot.syncedAt;
    slot.syncedAt = Date.now();
    slot.revision = (slot.revision || 1) + 1;
    pushSecurityLog(user, 'cloud_restore', `Khôi phục Cloud Save về phiên bản dự phòng #${slot.revision}`);
    saveDb(db);
    res.json({ user: toSelfUser(user, db), saveSlot: slot });
  });

  app.post('/api/portal/checkin', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const today = new Date().toISOString().slice(0, 10);
    if (user.lastCheckinDate === today) {
      res.status(409).json({ error: 'Hôm nay bạn đã điểm danh nhận thưởng rồi!' });
      return;
    }
    const nextStreak = user.checkinStreak >= 7 ? 1 : user.checkinStreak + 1;
    const rewardPoints = 40 + nextStreak * 15;
    user.checkinStreak = nextStreak;
    user.lastCheckinDate = today;
    user.loyaltyPoints += rewardPoints;
    saveDb(db);
    res.json({
      rewardPoints,
      streak: nextStreak,
      user: toSelfUser(user, db),
    });
  });

  app.post('/api/portal/shop/redeem', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const body = req.body as Record<string, unknown> | undefined;
    const itemId = sanitizeText(body?.itemId, 40);
    const item = WEB_SHOP_CATALOG.find((x) => x.id === itemId);
    if (!item) {
      res.status(404).json({ error: 'Vật phẩm ngoại trang Web không tồn tại.' });
      return;
    }
    if (user.ownedCosmetics.includes(item.id)) {
      if (item.kind === 'frame') user.avatarFrame = item.previewValue;
      else user.webTitle = item.previewValue;
      saveDb(db);
      res.json({ user: toSelfUser(user, db), equippedOnly: true });
      return;
    }
    if (user.loyaltyPoints < item.cost) {
      res.status(400).json({ error: `Cần ${item.cost} Điểm Tín Nhiệm Web (hiện có ${user.loyaltyPoints}).` });
      return;
    }
    user.loyaltyPoints -= item.cost;
    user.ownedCosmetics.push(item.id);
    if (item.kind === 'frame') user.avatarFrame = item.previewValue;
    else user.webTitle = item.previewValue;
    saveDb(db);
    res.json({ user: toSelfUser(user, db), equippedOnly: false });
  });

  app.post('/api/portal/giftcodes/redeem', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const body = req.body as Record<string, unknown> | undefined;
    const code = sanitizeText(body?.code, 24).toUpperCase();
    const gc = db.giftcodes[code];
    if (!gc || !gc.active) {
      res.status(404).json({ error: 'Mã Giftcode không hợp lệ hoặc đã hết hạn.' });
      return;
    }
    if (gc.usedByUids.includes(user.uid)) {
      res.status(409).json({ error: 'Bạn đã sử dụng mã Giftcode này rồi!' });
      return;
    }
    if (gc.usedByUids.length >= gc.maxUses) {
      res.status(410).json({ error: 'Mã Giftcode đã hết lượt sử dụng.' });
      return;
    }
    gc.usedByUids.push(user.uid);
    user.loyaltyPoints += gc.rewardPoints;
    const titleItem = WEB_SHOP_CATALOG.find((x) => x.kind === 'title' && x.previewValue === gc.rewardTitle);
    if (titleItem && !user.ownedCosmetics.includes(titleItem.id)) {
      user.ownedCosmetics.push(titleItem.id);
    }
    saveDb(db);
    res.json({
      code: gc.code,
      rewardPoints: gc.rewardPoints,
      rewardTitle: gc.rewardTitle,
      user: toSelfUser(user, db),
    });
  });

  app.get('/api/portal/mail', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    res.json({ items: db.mailByUid[user.uid] || [] });
  });

  app.post('/api/portal/mail/:id/claim', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const id = sanitizeText(req.params.id, 64);
    const list = db.mailByUid[user.uid] || [];
    const mail = list.find((m) => m.id === id);
    if (!mail) {
      res.status(404).json({ error: 'Không tìm thấy thư hệ thống.' });
      return;
    }
    mail.read = true;
    let addedPoints = 0;
    if (!mail.claimed) {
      mail.claimed = true;
      addedPoints = mail.rewardPoints;
      user.loyaltyPoints += mail.rewardPoints;
      if (mail.rewardCosmeticId && !user.ownedCosmetics.includes(mail.rewardCosmeticId)) {
        user.ownedCosmetics.push(mail.rewardCosmeticId);
      }
    }
    saveDb(db);
    res.json({ addedPoints, items: list, user: toSelfUser(user, db) });
  });

  app.get('/api/portal/leaderboard', (req, res) => {
    const sort = sanitizeText(req.query.sort, 16) || 'power';
    const shard = sanitizeText(req.query.shard, 24) || 'ALL';
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = 20;

    let rows = Object.values(db.users);
    if (shard !== 'ALL' && isValidShard(shard)) {
      rows = rows.filter((u) => u.shardId === shard);
    }

    rows.sort((a, b) => {
      if (sort === 'level') return b.level - a.level || b.powerScore - a.powerScore;
      if (sort === 'bosses') return b.bossesDefeated - a.bossesDefeated || b.powerScore - a.powerScore;
      return b.powerScore - a.powerScore || b.level - a.level;
    });

    const total = rows.length;
    const items = rows.slice((page - 1) * pageSize, page * pageSize).map(toPublicPlayer);
    res.json({
      total,
      page,
      pageSize,
      items,
      factionStandings: computeFactionStandings(),
    });
  });

  app.get('/api/portal/players', (req, res) => {
    const q = sanitizeText(req.query.q, 40).toLowerCase();
    let rows = Object.values(db.users);
    if (q) {
      rows = rows.filter(
        (u) =>
          u.handleLower.includes(q) ||
          u.displayName.toLowerCase().includes(q) ||
          (u.clanTag && u.clanTag.toLowerCase().includes(q)),
      );
    }
    rows.sort((a, b) => b.powerScore - a.powerScore);
    res.json({ items: rows.slice(0, 30).map(toPublicPlayer) });
  });

  app.get('/api/portal/players/:handle', (req, res) => {
    const raw = sanitizeText(req.params.handle, 24).toLowerCase();
    const target = Object.values(db.users).find((u) => u.handleLower === raw);
    if (!target) {
      res.status(404).json({ error: 'Không tìm thấy hồ sơ chiến binh này.' });
      return;
    }
    const clan = target.clanId ? db.clans[target.clanId] || null : null;
    res.json({
      player: toPublicPlayer(target),
      clan: clan ? { id: clan.id, name: clan.name, tag: clan.tag, memberCount: clan.memberHandles.length } : null,
    });
  });

  app.get('/api/portal/clans', (_req, res) => {
    const list = Object.values(db.clans).map((c) => {
      let totalPower = 0;
      const members: PortalPublicPlayer[] = [];
      for (const h of c.memberHandles) {
        const u = Object.values(db.users).find((x) => x.handleLower === h.toLowerCase());
        if (u) {
          totalPower += u.powerScore;
          members.push(toPublicPlayer(u));
        }
      }
      return {
        ...c,
        totalPower,
        memberCount: c.memberHandles.length,
        members,
      };
    });
    list.sort((a, b) => b.totalPower - a.totalPower);
    res.json({ items: list });
  });

  app.post('/api/portal/clans', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    if (user.clanId) {
      res.status(409).json({ error: 'Bạn đang ở trong một Bang Hội. Vui lòng rời Bang hiện tại trước.' });
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    const name = sanitizeText(body?.name, 28);
    const tag = sanitizeText(body?.tag, 5).toUpperCase();
    const notice = sanitizeText(body?.notice, 160) || 'Cùng nhau chinh phục 1.000 Boss Titan!';
    if (name.length < 3) {
      res.status(400).json({ error: 'Tên Bang Hội phải từ 3 đến 28 ký tự.' });
      return;
    }
    if (!CLAN_TAG_RE.test(tag)) {
      res.status(400).json({ error: 'Ký hiệu Bang [TAG] phải gồm 2–5 ký tự chữ in hoa hoặc số.' });
      return;
    }
    if (Object.values(db.clans).some((c) => c.tag === tag || c.name.toLowerCase() === name.toLowerCase())) {
      res.status(409).json({ error: 'Tên Bang hoặc [TAG] này đã tồn tại.' });
      return;
    }
    const now = Date.now();
    const id = `clan_${crypto.randomBytes(6).toString('hex')}`;
    const clan: PortalClan = {
      id,
      name,
      tag,
      faction: user.faction,
      founderHandle: user.handle,
      notice,
      memberHandles: [user.handle],
      createdAt: now,
    };
    db.clans[id] = clan;
    user.clanId = id;
    user.clanTag = tag;
    saveDb(db);
    res.status(201).json({ clan, user: toSelfUser(user, db) });
  });

  app.post('/api/portal/clans/:id/join', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    if (user.clanId) {
      res.status(409).json({ error: 'Bạn cần rời Bang Hội hiện tại trước khi gia nhập Bang mới.' });
      return;
    }
    const id = sanitizeText(req.params.id, 40);
    const clan = db.clans[id];
    if (!clan) {
      res.status(404).json({ error: 'Bang Hội không tồn tại.' });
      return;
    }
    if (clan.memberHandles.length >= 60) {
      res.status(409).json({ error: 'Bang Hội đã đạt tối đa 60 thành viên.' });
      return;
    }
    if (!clan.memberHandles.includes(user.handle)) {
      clan.memberHandles.push(user.handle);
    }
    user.clanId = clan.id;
    user.clanTag = clan.tag;
    saveDb(db);
    res.json({ clan, user: toSelfUser(user, db) });
  });

  app.post('/api/portal/clans/leave', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    if (!user.clanId || !db.clans[user.clanId]) {
      user.clanId = null;
      user.clanTag = null;
      saveDb(db);
      res.json({ user: toSelfUser(user, db) });
      return;
    }
    const clan = db.clans[user.clanId];
    clan.memberHandles = clan.memberHandles.filter((h) => h !== user.handle);
    if (clan.memberHandles.length === 0) {
      delete db.clans[clan.id];
    }
    user.clanId = null;
    user.clanTag = null;
    saveDb(db);
    res.json({ user: toSelfUser(user, db) });
  });

  app.put('/api/portal/clans/:id/notice', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const id = sanitizeText(req.params.id, 40);
    const clan = db.clans[id];
    if (!clan) {
      res.status(404).json({ error: 'Bang Hội không tồn tại.' });
      return;
    }
    if (clan.founderHandle.toLowerCase() !== user.handleLower) {
      res.status(403).json({ error: 'Chỉ Hội Trưởng mới có quyền chỉnh sửa thông báo Bang Hội.' });
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    const notice = sanitizeText(body?.notice, 160);
    if (notice.length < 4 || containsUnsafeOrScamText(notice)) {
      res.status(400).json({ error: 'Thông báo Bang phải dài tối thiểu 4 ký tự và không chứa liên kết độc hại.' });
      return;
    }
    clan.notice = notice;
    saveDb(db);
    res.json({ clan });
  });

  // Server-synced Player Blocklist
  app.post('/api/portal/blocks', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const body = req.body as Record<string, unknown> | undefined;
    const handle = sanitizeText(body?.handle, 20);
    if (!handle || handle.toLowerCase() === user.handleLower) {
      res.status(400).json({ error: 'Tên định danh chặn không hợp lệ.' });
      return;
    }
    user.blockedHandles = user.blockedHandles || [];
    if (!user.blockedHandles.some((h) => h.toLowerCase() === handle.toLowerCase())) {
      user.blockedHandles.unshift(handle);
      user.blockedHandles = user.blockedHandles.slice(0, 100);
    }
    saveDb(db);
    res.json({ blockedHandles: user.blockedHandles, user: toSelfUser(user, db) });
  });

  app.delete('/api/portal/blocks/:handle', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const target = sanitizeText(req.params.handle, 20).toLowerCase();
    user.blockedHandles = (user.blockedHandles || []).filter((h) => h.toLowerCase() !== target);
    saveDb(db);
    res.json({ blockedHandles: user.blockedHandles, user: toSelfUser(user, db) });
  });

  app.get('/api/portal/friends', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const rows = db.friendsByUid[user.uid] || [];
    const hydrated = rows.map((r) => {
      const target = Object.values(db.users).find((u) => u.handleLower === r.handle.toLowerCase());
      return {
        ...r,
        profile: target ? toPublicPlayer(target) : null,
      };
    });
    res.json({ items: hydrated });
  });

  app.post('/api/portal/friends', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const body = req.body as Record<string, unknown> | undefined;
    const handle = sanitizeText(body?.handle, 20);
    const relation = body?.relation === 'rival' ? 'rival' : 'friend';
    const target = Object.values(db.users).find((u) => u.handleLower === handle.toLowerCase());
    if (!target) {
      res.status(404).json({ error: 'Không tìm thấy chiến binh có định danh này.' });
      return;
    }
    if (target.uid === user.uid) {
      res.status(400).json({ error: 'Không thể tự thêm chính mình.' });
      return;
    }
    const list = db.friendsByUid[user.uid] || [];
    const existing = list.find((x) => x.handle.toLowerCase() === target.handleLower);
    if (existing) {
      existing.relation = relation;
    } else if (list.length >= 50) {
      res.status(400).json({ error: 'Danh sách Bạn bè / Đối thủ đã đạt giới hạn 50 người.' });
      return;
    } else {
      list.unshift({ handle: target.handle, relation, addedAt: Date.now() });
    }
    db.friendsByUid[user.uid] = list;
    saveDb(db);
    res.json({ ok: true, items: list });
  });

  app.delete('/api/portal/friends/:handle', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const targetHandle = sanitizeText(req.params.handle, 20).toLowerCase();
    db.friendsByUid[user.uid] = (db.friendsByUid[user.uid] || []).filter(
      (x) => x.handle.toLowerCase() !== targetHandle,
    );
    saveDb(db);
    res.json({ ok: true });
  });

  app.get('/api/portal/chat', (req, res) => {
    const channel = sanitizeText(req.query.channel, 12);
    const items =
      channel && channel !== 'all'
        ? db.chat.filter((m) => m.channel === channel)
        : db.chat;
    res.json({ items: items.slice(-50) });
  });

  app.post('/api/portal/chat', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const now = Date.now();
    const lastSent = chatCooldownByUid.get(user.uid) || 0;
    if (now - lastSent < 4500) {
      res.status(429).json({ error: 'Vui lòng chờ 5 giây giữa mỗi tin nhắn trên kênh Thế Giới.' });
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    const text = sanitizeText(body?.text, 220);
    const rawChan = body?.channel;
    const channel: 'world' | 'party' | 'qa' =
      rawChan === 'party' || rawChan === 'qa' ? rawChan : 'world';
    if (!text) {
      res.status(400).json({ error: 'Nội dung tin nhắn không được để trống.' });
      return;
    }
    if (containsUnsafeOrScamText(text)) {
      res.status(400).json({ error: 'Tin nhắn chứa nội dung hoặc liên kết bị chặn bởi bộ lọc an toàn.' });
      return;
    }
    chatCooldownByUid.set(user.uid, now);
    const msg: PortalChatMessage = {
      id: `msg_${now}_${crypto.randomBytes(3).toString('hex')}`,
      channel,
      handle: user.handle,
      displayName: user.displayName,
      webTitle: user.webTitle,
      avatarFrame: user.avatarFrame,
      faction: user.faction,
      clanTag: user.clanTag,
      text,
      reactions: {},
      createdAt: now,
    };
    db.chat.push(msg);
    if (db.chat.length > 150) {
      db.chat = db.chat.slice(-150);
    }
    markWebMissionDone(user, 'wm_social');
    saveDb(db);
    res.status(201).json({ message: msg });
  });

  app.post('/api/portal/chat/:id/react', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const id = sanitizeText(req.params.id, 48);
    const body = req.body as Record<string, unknown> | undefined;
    const kind = body?.kind === 'fire' || body?.kind === 'sword' || body?.kind === 'crown' ? body.kind : 'like';
    const msg = db.chat.find((m) => m.id === id);
    if (!msg) {
      res.status(404).json({ error: 'Không tìm thấy tin nhắn.' });
      return;
    }
    msg.reactions = msg.reactions || {};
    msg.reactions[kind] = (msg.reactions[kind] || 0) + 1;
    saveDb(db);
    res.json({ id: msg.id, reactions: msg.reactions });
  });

  app.get('/api/portal/guides', (req, res) => {
    const category = sanitizeText(req.query.category, 16);
    let items = [...db.guides];
    if (category && category !== 'all') {
      items = items.filter((g) => g.category === category);
    }
    items.sort((a, b) => b.upvotedBy.length - a.upvotedBy.length || b.createdAt - a.createdAt);
    res.json({
      items: items.slice(0, 40).map((g) => ({
        id: g.id,
        authorHandle: g.authorHandle,
        category: g.category,
        title: g.title,
        content: g.content,
        upvotes: g.upvotedBy.length,
        createdAt: g.createdAt,
      })),
    });
  });

  app.post('/api/portal/guides', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const body = req.body as Record<string, unknown> | undefined;
    const title = sanitizeText(body?.title, 90);
    const content = sanitizeText(body?.content, 700);
    const rawCat = body?.category;
    const category: 'boss' | 'hero' | 'movement' | 'gear' =
      rawCat === 'boss' || rawCat === 'hero' || rawCat === 'movement' || rawCat === 'gear' ? rawCat : 'boss';
    if (title.length < 6 || content.length < 15) {
      res.status(400).json({ error: 'Tiêu đề tối thiểu 6 ký tự và nội dung tối thiểu 15 ký tự.' });
      return;
    }
    const post: PortalGuidePost = {
      id: `guide_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      authorHandle: user.handle,
      category,
      title,
      content,
      upvotedBy: [user.uid],
      createdAt: Date.now(),
    };
    db.guides.unshift(post);
    if (db.guides.length > 80) db.guides = db.guides.slice(0, 80);
    saveDb(db);
    res.status(201).json({
      guide: {
        id: post.id,
        authorHandle: post.authorHandle,
        category: post.category,
        title: post.title,
        content: post.content,
        upvotes: post.upvotedBy.length,
        createdAt: post.createdAt,
      },
    });
  });

  app.post('/api/portal/guides/:id/upvote', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const id = sanitizeText(req.params.id, 48);
    const post = db.guides.find((g) => g.id === id);
    if (!post) {
      res.status(404).json({ error: 'Bài viết cẩm nang không tồn tại.' });
      return;
    }
    if (post.upvotedBy.includes(user.uid)) {
      post.upvotedBy = post.upvotedBy.filter((u) => u !== user.uid);
    } else {
      post.upvotedBy.push(user.uid);
      markWebMissionDone(user, 'wm_wiki');
    }
    saveDb(db);
    res.json({ upvotes: post.upvotedBy.length });
  });

  app.get('/api/portal/tickets', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const items = db.tickets.filter((t) => t.uid === user.uid).slice(0, 25);
    res.json({ items });
  });

  app.post('/api/portal/tickets', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const body = req.body as Record<string, unknown> | undefined;
    const rawCat = body?.category;
    const category: PortalSupportTicket['category'] =
      rawCat === 'bug' || rawCat === 'account' || rawCat === 'report' || rawCat === 'feedback' ? rawCat : 'bug';
    const subject = sanitizeText(body?.subject, 90);
    const message = sanitizeText(body?.message, 800);
    if (subject.length < 4 || message.length < 10) {
      res.status(400).json({ error: 'Vui lòng nhập tiêu đề và mô tả chi tiết (tối thiểu 10 ký tự).' });
      return;
    }
    const now = Date.now();
    const ticket: PortalSupportTicket = {
      id: `tkt_${now}_${crypto.randomBytes(3).toString('hex')}`,
      uid: user.uid,
      handle: user.handle,
      category,
      subject,
      message,
      status: 'open',
      adminReply: '',
      createdAt: now,
      updatedAt: now,
    };
    db.tickets.unshift(ticket);
    if (db.tickets.length > 200) db.tickets = db.tickets.slice(0, 200);
    saveDb(db);
    res.status(201).json({ ticket });
  });

  app.post('/api/portal/reports', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const body = req.body as Record<string, unknown> | undefined;
    const targetHandle = sanitizeText(body?.targetHandle, 20);
    const reason = sanitizeText(body?.reason, 60) || 'Hành vi không phù hợp';
    const detail = sanitizeText(body?.detail, 300);
    if (!targetHandle) {
      res.status(400).json({ error: 'Thiếu định danh người chơi bị báo cáo.' });
      return;
    }
    const item: PortalReportItem = {
      id: `rpt_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      reporterHandle: user.handle,
      targetHandle,
      reason,
      detail,
      status: 'pending',
      createdAt: Date.now(),
    };
    db.reports.unshift(item);
    if (db.reports.length > 200) db.reports = db.reports.slice(0, 200);
    saveDb(db);
    res.status(201).json({ ok: true, id: item.id });
  });

  // --- INTERNATIONAL LIVE-OPS: ROADMAP, LFG PARTY, POLLS, DAILY WEB MISSIONS ---
  app.get('/api/portal/roadmap', (_req, res) => {
    const items = (db.roadmap || []).map((r) => ({
      id: r.id,
      titleVi: r.titleVi,
      titleEn: r.titleEn,
      status: r.status,
      quarter: r.quarter,
      upvotes: r.upvotedBy.length,
    }));
    res.json({ items });
  });

  app.post('/api/portal/roadmap/:id/upvote', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const id = sanitizeText(req.params.id, 48);
    const item = (db.roadmap || []).find((r) => r.id === id);
    if (!item) {
      res.status(404).json({ error: 'Mục lộ trình không tồn tại.' });
      return;
    }
    if (item.upvotedBy.includes(user.uid)) {
      item.upvotedBy = item.upvotedBy.filter((u) => u !== user.uid);
    } else {
      item.upvotedBy.push(user.uid);
      markWebMissionDone(user, 'wm_wiki');
    }
    saveDb(db);
    res.json({ id: item.id, upvotes: item.upvotedBy.length });
  });

  app.get('/api/portal/lfg', (_req, res) => {
    const now = Date.now();
    const list = (db.lfgPosts || []).filter((p) => now - p.createdAt < 2 * 3600_000);
    res.json({ items: list.slice(0, 30) });
  });

  app.post('/api/portal/lfg', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const body = req.body as Record<string, unknown> | undefined;
    const goal = sanitizeText(body?.goal, 110);
    const role: PortalLfgPost['role'] =
      body?.role === 'tank' || body?.role === 'mobility' ? body.role : 'dps';
    const shardId: ServerShardId = isValidShard(body?.shardId) ? body.shardId : user.shardId;
    if (goal.length < 4 || containsUnsafeOrScamText(goal)) {
      res.status(400).json({ error: 'Mục tiêu tổ đội tối thiểu 4 ký tự và an toàn.' });
      return;
    }
    db.lfgPosts = (db.lfgPosts || []).filter((p) => p.uid !== user.uid);
    const post: PortalLfgPost = {
      id: `lfg_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      uid: user.uid,
      handle: user.handle,
      displayName: user.displayName,
      shardId,
      role,
      goal,
      powerScore: user.powerScore,
      createdAt: Date.now(),
    };
    db.lfgPosts.unshift(post);
    db.lfgPosts = db.lfgPosts.slice(0, 40);
    markWebMissionDone(user, 'wm_social');
    saveDb(db);
    res.status(201).json({ post });
  });

  app.delete('/api/portal/lfg/:id', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const id = sanitizeText(req.params.id, 48);
    db.lfgPosts = (db.lfgPosts || []).filter((p) => !(p.id === id && p.uid === user.uid));
    saveDb(db);
    res.json({ ok: true });
  });

  app.get('/api/portal/polls', (req, res) => {
    const user = resolveAuthUser(req);
    const items = (db.polls || [])
      .filter((p) => p.active)
      .map((p) => ({
        id: p.id,
        questionVi: p.questionVi,
        questionEn: p.questionEn,
        options: p.options,
        myVote: user ? p.votedUids[user.uid] || null : null,
        totalVotes: p.options.reduce((a, b) => a + b.votes, 0),
        createdAt: p.createdAt,
      }));
    res.json({ items });
  });

  app.post('/api/portal/polls/:id/vote', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const id = sanitizeText(req.params.id, 48);
    const body = req.body as Record<string, unknown> | undefined;
    const optionId = sanitizeText(body?.optionId, 32);
    const poll = (db.polls || []).find((p) => p.id === id && p.active);
    if (!poll) {
      res.status(404).json({ error: 'Cuộc bình chọn không tồn tại hoặc đã đóng.' });
      return;
    }
    if (poll.votedUids[user.uid]) {
      res.status(409).json({ error: 'Bạn đã bỏ phiếu cho cuộc bình chọn này rồi.' });
      return;
    }
    const opt = poll.options.find((o) => o.id === optionId);
    if (!opt) {
      res.status(400).json({ error: 'Lựa chọn bình chọn không hợp lệ.' });
      return;
    }
    opt.votes += 1;
    poll.votedUids[user.uid] = optionId;
    saveDb(db);
    res.json({ ok: true, pollId: poll.id, options: poll.options, myVote: optionId });
  });

  const WEB_MISSION_DEFS = [
    { id: 'wm_login', titleVi: 'Đăng nhập Cổng Game hôm nay', titleEn: 'Sign in to Portal today', rewardPoints: 30 },
    { id: 'wm_sync', titleVi: 'Đồng bộ Cloud Save lên Server', titleEn: 'Sync Cloud Save once', rewardPoints: 45 },
    { id: 'wm_social', titleVi: 'Nhắn 1 tin Chat hoặc Chiêu mộ LFG', titleEn: 'Post in Chat or LFG Board', rewardPoints: 40 },
    { id: 'wm_wiki', titleVi: 'Bình chọn Cẩm Nang hoặc Lộ Trình', titleEn: 'Upvote a Guide or Roadmap item', rewardPoints: 35 },
  ];

  app.get('/api/portal/web-missions', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const today = getTodayUtcPlus7();
    if (!user.dailyWebMissions || user.dailyWebMissions.date !== today) {
      user.dailyWebMissions = { date: today, completedIds: ['wm_login'], claimedIds: [] };
      saveDb(db);
    } else if (!user.dailyWebMissions.completedIds.includes('wm_login')) {
      user.dailyWebMissions.completedIds.push('wm_login');
    }
    const st = user.dailyWebMissions;
    res.json({
      date: today,
      items: WEB_MISSION_DEFS.map((d) => ({
        ...d,
        completed: st.completedIds.includes(d.id),
        claimed: st.claimedIds.includes(d.id),
      })),
    });
  });

  app.post('/api/portal/web-missions/:id/claim', (req, res) => {
    const user = requirePlayer(req, res);
    if (!user) return;
    const id = sanitizeText(req.params.id, 32);
    const def = WEB_MISSION_DEFS.find((d) => d.id === id);
    if (!def) {
      res.status(404).json({ error: 'Nhiệm vụ Web không tồn tại.' });
      return;
    }
    const today = getTodayUtcPlus7();
    if (!user.dailyWebMissions || user.dailyWebMissions.date !== today) {
      user.dailyWebMissions = { date: today, completedIds: ['wm_login'], claimedIds: [] };
    }
    if (!user.dailyWebMissions.completedIds.includes(id)) {
      res.status(400).json({ error: 'Hãy hoàn thành hoạt động tương ứng trước khi nhận thưởng nhiệm vụ này.' });
      return;
    }
    if (user.dailyWebMissions.claimedIds.includes(id)) {
      res.status(409).json({ error: 'Bạn đã nhận thưởng nhiệm vụ này hôm nay rồi.' });
      return;
    }
    user.dailyWebMissions.claimedIds.push(id);
    user.loyaltyPoints += def.rewardPoints;
    saveDb(db);
    res.json({ rewardPoints: def.rewardPoints, user: toSelfUser(user, db) });
  });

  // --- ADMIN OPERATIONS CONSOLE (server-side scrypt/env passcode protected) ---
  app.get('/api/portal/admin/status', (req, res) => {
    const envConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
    res.json({
      envConfigured,
      claimed: Boolean(db.adminAuth.claimedHash),
      authenticated: resolveAdminSession(req),
    });
  });

  app.post('/api/portal/admin/claim', (req, res) => {
    if (!verifyCsrfHeaderOrOrigin(req)) {
      res.status(403).json({ error: 'Nguồn yêu cầu không hợp lệ.' });
      return;
    }
    if (!enforceRateLimit(req, res, 'admin_auth', 10, 60_000)) return;
    if (process.env.ADMIN_PASSCODE?.trim()) {
      res.status(409).json({ error: 'ADMIN_PASSCODE đã được cấu hình qua biến môi trường server.' });
      return;
    }
    if (db.adminAuth.claimedHash) {
      res.status(409).json({ error: 'Quyền Admin đã được kích hoạt trước đó.' });
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    const passcode = typeof body?.passcode === 'string' ? body.passcode : '';
    if (passcode.length < 8 || passcode.length > 72) {
      res.status(400).json({ error: 'Mật mã Admin phải từ 8 đến 72 ký tự.' });
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasswordScrypt(passcode, salt);
    db.adminAuth = {
      claimedSalt: salt,
      claimedHash: hash,
      claimedAt: Date.now(),
    };
    saveDb(db);

    const adminToken = signToken({ kind: 'admin', exp: Date.now() + ADMIN_SESSION_TTL_MS });
    setPortalCookie(req, res, ADMIN_COOKIE_NAME, adminToken, ADMIN_SESSION_TTL_MS);
    res.status(201).json({ ok: true, adminToken });
  });

  app.post('/api/portal/admin/verify', (req, res) => {
    if (!verifyCsrfHeaderOrOrigin(req)) {
      res.status(403).json({ error: 'Nguồn yêu cầu không hợp lệ.' });
      return;
    }
    if (!enforceRateLimit(req, res, 'admin_auth', 10, 60_000)) return;
    const body = req.body as Record<string, unknown> | undefined;
    const passcode = typeof body?.passcode === 'string' ? body.passcode : '';
    const envCode = process.env.ADMIN_PASSCODE?.trim();

    let ok = false;
    if (envCode) {
      const a = crypto.createHash('sha256').update(passcode).digest();
      const b = crypto.createHash('sha256').update(envCode).digest();
      ok = crypto.timingSafeEqual(a, b);
    } else if (db.adminAuth.claimedSalt && db.adminAuth.claimedHash) {
      ok = verifyPasswordScrypt(passcode, db.adminAuth.claimedSalt, db.adminAuth.claimedHash);
    } else {
      res.status(412).json({ error: 'Chưa thiết lập mật mã Admin lần đầu.' });
      return;
    }

    if (!ok) {
      res.status(401).json({ error: 'Mật mã quản trị không chính xác.' });
      return;
    }
    const adminToken = signToken({ kind: 'admin', exp: Date.now() + ADMIN_SESSION_TTL_MS });
    setPortalCookie(req, res, ADMIN_COOKIE_NAME, adminToken, ADMIN_SESSION_TTL_MS);
    res.json({ ok: true, adminToken });
  });

  const requireAdmin = (req: Request, res: Response): boolean => {
    if (req.method !== 'GET' && !verifyCsrfHeaderOrOrigin(req)) {
      res.status(403).json({ error: 'Thiếu xác thực nguồn gốc hợp lệ.' });
      return false;
    }
    if (!resolveAdminSession(req)) {
      res.status(401).json({ error: 'Phiên Quản Trị không hợp lệ hoặc đã hết hạn.' });
      return false;
    }
    return true;
  };

  app.get('/api/portal/admin/overview', (req, res) => {
    if (!requireAdmin(req, res)) return;
    res.json({
      announcements: db.announcements,
      giftcodes: Object.values(db.giftcodes),
      tickets: db.tickets.slice(0, 60),
      reports: db.reports.slice(0, 60),
      maintenance: db.maintenance || { active: false, message: '', updatedAt: startedAt },
      liveStats: {
        usersCount: Object.keys(db.users).length,
        cloudSavesCount: Object.keys(db.saves).length,
        clansCount: Object.keys(db.clans).length,
        chatCount: db.chat.length,
        openTicketsCount: db.tickets.filter((t) => t.status !== 'resolved').length,
        pendingReportsCount: db.reports.filter((r) => r.status === 'pending').length,
      },
    });
  });

  app.put('/api/portal/admin/maintenance', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const body = req.body as Record<string, unknown> | undefined;
    db.maintenance = {
      active: Boolean(body?.active),
      message: sanitizeText(body?.message, 220) || 'Hệ thống đang bảo trì nâng cấp định kỳ.',
      updatedAt: Date.now(),
    };
    saveDb(db);
    res.json({ maintenance: db.maintenance });
  });

  app.post('/api/portal/admin/broadcast-mail', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const body = req.body as Record<string, unknown> | undefined;
    const title = sanitizeText(body?.title, 90);
    const content = sanitizeText(body?.body, 400);
    const rewardPoints = Math.max(0, Math.min(2000, Number(body?.rewardPoints) || 0));
    if (title.length < 4 || content.length < 6) {
      res.status(400).json({ error: 'Tiêu đề và nội dung thư phát hành quá ngắn.' });
      return;
    }
    const now = Date.now();
    let count = 0;
    for (const uid of Object.keys(db.users)) {
      db.mailByUid[uid] = db.mailByUid[uid] || [];
      db.mailByUid[uid].unshift({
        id: `mail_all_${now}_${crypto.randomBytes(2).toString('hex')}`,
        title,
        body: content,
        rewardPoints,
        rewardCosmeticId: null,
        claimed: rewardPoints === 0,
        read: false,
        createdAt: now,
      });
      count += 1;
    }
    saveDb(db);
    res.status(201).json({ sentCount: count });
  });

  app.delete('/api/portal/admin/chat/:id', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const id = sanitizeText(req.params.id, 48);
    db.chat = db.chat.filter((m) => m.id !== id);
    saveDb(db);
    res.json({ ok: true });
  });

  app.delete('/api/portal/admin/guides/:id', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const id = sanitizeText(req.params.id, 48);
    db.guides = db.guides.filter((g) => g.id !== id);
    saveDb(db);
    res.json({ ok: true });
  });

  app.get('/api/portal/admin/export', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const sanitizedUsers = Object.values(db.users).map((u) => toSelfUser(u, db));
    res.json({
      exportedAt: new Date().toISOString(),
      users: sanitizedUsers,
      clans: Object.values(db.clans),
      giftcodes: Object.values(db.giftcodes),
      announcements: db.announcements,
      tickets: db.tickets,
      reports: db.reports,
      roadmap: db.roadmap || [],
      polls: db.polls || [],
    });
  });

  app.post('/api/portal/admin/announcements', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const body = req.body as Record<string, unknown> | undefined;
    const title = sanitizeText(body?.title, 100);
    const content = sanitizeText(body?.body, 500);
    const rawSev = body?.severity;
    const severity: PortalAnnouncement['severity'] =
      rawSev === 'event' || rawSev === 'maintenance' ? rawSev : 'info';
    const pinned = Boolean(body?.pinned);
    if (title.length < 4 || content.length < 6) {
      res.status(400).json({ error: 'Tiêu đề và nội dung thông báo quá ngắn.' });
      return;
    }
    const item: PortalAnnouncement = {
      id: `ann_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      title,
      body: content,
      severity,
      pinned,
      active: true,
      createdAt: Date.now(),
    };
    db.announcements.unshift(item);
    saveDb(db);
    res.status(201).json({ item });
  });

  app.delete('/api/portal/admin/announcements/:id', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const id = sanitizeText(req.params.id, 48);
    db.announcements = db.announcements.filter((a) => a.id !== id);
    saveDb(db);
    res.json({ ok: true });
  });

  app.post('/api/portal/admin/giftcodes', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const body = req.body as Record<string, unknown> | undefined;
    const code = sanitizeText(body?.code, 24).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const rewardPoints = Math.max(10, Math.min(5000, Number(body?.rewardPoints) || 100));
    const rewardTitle = sanitizeText(body?.rewardTitle, 40) || 'Tân Binh Tiên Phong';
    const maxUses = Math.max(1, Math.min(100000, Number(body?.maxUses) || 500));
    if (code.length < 4) {
      res.status(400).json({ error: 'Mã Giftcode phải từ 4–24 ký tự chữ hoa/số.' });
      return;
    }
    const gc: PortalGiftcode = {
      code,
      rewardPoints,
      rewardTitle,
      maxUses,
      usedByUids: [],
      active: true,
      createdAt: Date.now(),
    };
    db.giftcodes[code] = gc;
    saveDb(db);
    res.status(201).json({ giftcode: gc });
  });

  app.put('/api/portal/admin/tickets/:id', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const id = sanitizeText(req.params.id, 48);
    const ticket = db.tickets.find((t) => t.id === id);
    if (!ticket) {
      res.status(404).json({ error: 'Không tìm thấy phiếu hỗ trợ.' });
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    if (body?.status === 'open' || body?.status === 'reviewing' || body?.status === 'resolved') {
      ticket.status = body.status;
    }
    if (typeof body?.adminReply === 'string') {
      ticket.adminReply = sanitizeText(body.adminReply, 500);
    }
    ticket.updatedAt = Date.now();
    saveDb(db);
    res.json({ ticket });
  });

  app.put('/api/portal/admin/reports/:id', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const id = sanitizeText(req.params.id, 48);
    const report = db.reports.find((r) => r.id === id);
    if (!report) {
      res.status(404).json({ error: 'Không tìm thấy báo cáo.' });
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    if (body?.status === 'pending' || body?.status === 'reviewed' || body?.status === 'dismissed') {
      report.status = body.status;
    }
    saveDb(db);
    res.json({ report });
  });

  const resolveUserByToken = (token: string | null | undefined): PortalUserPrivate | null => {
    const payload = verifyToken<{ kind?: string; uid?: string; jti?: string; epoch?: number; exp?: number }>(token);
    if (!payload || payload.kind !== 'player' || typeof payload.uid !== 'string') return null;
    if (payload.jti && revokedJtis.has(payload.jti)) return null;
    const user = db.users[payload.uid];
    if (!user) return null;
    const currentEpoch = user.sessionEpoch || 1;
    if (typeof payload.epoch === 'number' && payload.epoch !== currentEpoch) return null;
    return user;
  };

  return {
    resolveUserByToken,
    resolveUserFromReq: (req: Request) => resolveAuthUser(req),
    resolveAdminFromReq: (req: Request) => resolveAdminSession(req),
    verifyCsrf: (req: Request) => verifyCsrfHeaderOrOrigin(req),
    signToken,
    verifyToken,
    getUserPublicByUid: (uid: string) => {
      const u = db.users[uid];
      return u ? toPublicPlayer(u) : null;
    },
    listUsersSummary: () => Object.values(db.users).map(toPublicPlayer),
    recordServerMatchOutcome: (uid, outcome) => {
      const u = db.users[uid];
      if (!u) return null;
      if (outcome.bossKilled && outcome.bossKilled > 0) u.bossesDefeated += outcome.bossKilled;
      if (outcome.monstersKilled && outcome.monstersKilled > 0) u.monstersKilled += outcome.monstersKilled;
      if (outcome.scenarioCompleted && outcome.scenarioCompleted > 0) u.completedScenarios += outcome.scenarioCompleted;
      if (outcome.loyaltyPoints && outcome.loyaltyPoints > 0) u.loyaltyPoints += outcome.loyaltyPoints;
      if (outcome.levelGain && outcome.levelGain > 0) u.level = Math.min(999, u.level + outcome.levelGain);
      u.lastLoginAt = Date.now();
      u.powerScore = computePowerScore(u);
      saveDb(db);
      return toPublicPlayer(u);
    },
    grantPortalMailReward: (uid, title, body, rewardPoints = 0) => {
      const u = db.users[uid];
      if (!u) return false;
      db.mailByUid[uid] = db.mailByUid[uid] || [];
      db.mailByUid[uid].unshift({
        id: `mail_srv_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        title: sanitizeText(title, 90),
        body: sanitizeText(body, 400),
        rewardPoints: Math.max(0, Math.min(5000, rewardPoints)),
        rewardCosmeticId: null,
        claimed: rewardPoints <= 0,
        read: false,
        createdAt: Date.now(),
      });
      saveDb(db);
      return true;
    },
    getPortalStatsSnapshot: () => {
      const now = Date.now();
      const dayAgo = now - 24 * 3600_000;
      const monthAgo = now - 30 * 24 * 3600_000;
      const users = Object.values(db.users);
      const shardsCount: Record<ServerShardId, number> = {
        'asia-vn-s1': 0,
        'asia-sea-s2': 0,
        'global-s3': 0,
      };
      let activeLast24h = 0;
      let activeLast30d = 0;
      for (const u of users) {
        shardsCount[u.shardId] = (shardsCount[u.shardId] || 0) + 1;
        const seenAt = Math.max(u.lastLoginAt || 0, u.lastSyncedAt || 0);
        if (seenAt >= dayAgo) activeLast24h += 1;
        if (seenAt >= monthAgo) activeLast30d += 1;
      }
      return {
        totalAccounts: users.length,
        activeLast24h,
        activeLast30d,
        shardsCount,
        clansCount: Object.keys(db.clans).length,
      };
    },
  };
}
