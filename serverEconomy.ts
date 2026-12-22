import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Express, Request, Response } from 'express';
import type { PortalBridgeHandle } from './serverPortal.ts';
import type { MultiplayerLiveStats, MultiplayerMatchRewardHookPayload } from './serverMultiplayer.ts';

export type ProductCategory =
  | 'hero_unlock'
  | 'skin'
  | 'weapon_cosmetic'
  | 'armor_cosmetic'
  | 'emote_vfx'
  | 'battle_pass'
  | 'vip_subscription'
  | 'dlc'
  | 'gem_pack';

export type PaymentPlatform = 'web_sandbox' | 'steam_microtx' | 'google_play' | 'apple_iap';
export type AdminRbacRole = 'super_admin' | 'finance' | 'game_ops' | 'customer_support' | 'auditor';

export interface CatalogProduct {
  id: string;
  sku: string;
  category: ProductCategory;
  nameVi: string;
  nameEn: string;
  descVi: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
  previewCharacterId: string;
  previewWeaponStyle: string;
  previewOutfitColor: string;
  priceCoins: number | null;
  priceGems: number | null;
  priceUsdCents: number;
  discountPct: number;
  limitedEndsAt: number | null;
  gemsGranted: number;
  coinsGranted: number;
  active: boolean;
  p2wPolicy: 'cosmetic_or_pve_only';
}

export interface WalletAccount {
  uid: string;
  freeCoins: number;
  premiumGems: number;
  lifetimeSpentUsdCents: number;
  updatedAt: number;
}

export interface WalletLedgerEntry {
  id: string;
  uid: string;
  kind:
    | 'signup_bonus'
    | 'match_reward'
    | 'purchase'
    | 'sandbox_topup'
    | 'battle_pass_claim'
    | 'vip_daily'
    | 'refund_clawback'
    | 'admin_adjust';
  deltaCoins: number;
  deltaGems: number;
  balanceAfterCoins: number;
  balanceAfterGems: number;
  refId: string;
  note: string;
  createdAt: number;
}

export interface InventoryItemRecord {
  id: string;
  uid: string;
  productId: string;
  sku: string;
  category: ProductCategory;
  nameVi: string;
  equipped: boolean;
  acquiredAt: number;
}

export interface OrderRecord {
  id: string;
  uid: string;
  handle: string;
  productId: string;
  productName: string;
  category: ProductCategory;
  platform: PaymentPlatform;
  currencyUsed: 'coins' | 'gems' | 'sandbox_usd';
  grossAmountUsdCents: number;
  platformFeeUsdCents: number;
  netAmountUsdCents: number;
  coinsCharged: number;
  gemsCharged: number;
  status: 'pending' | 'paid' | 'failed' | 'refunded';
  idempotencyKey: string;
  sandboxMode: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface PaymentTransactionRecord {
  id: string;
  orderId: string;
  uid: string;
  platform: PaymentPlatform;
  providerTxId: string;
  status: 'authorized' | 'captured' | 'failed' | 'refunded';
  amountUsdCents: number;
  webhookVerified: boolean;
  rawSummary: string;
  createdAt: number;
}

export interface RefundRecord {
  id: string;
  orderId: string;
  txId: string;
  uid: string;
  reason: string;
  amountUsdCents: number;
  clawbackCoins: number;
  clawbackGems: number;
  actorRole: AdminRbacRole | 'sandbox_owner';
  createdAt: number;
}

export interface VipSubscriptionRecord {
  uid: string;
  tier: 'none' | 'vip_eternal_30d';
  startedAt: number;
  expiresAt: number;
  lastDailyClaimDate: string | null;
}

export interface BattlePassProgressRecord {
  uid: string;
  seasonId: string;
  xp: number;
  level: number;
  premiumUnlocked: boolean;
  claimedFreeLevels: number[];
  claimedPremiumLevels: number[];
  updatedAt: number;
}

export interface AuditLogRecord {
  id: string;
  actorHandle: string;
  actorRole: AdminRbacRole | 'player' | 'webhook_system';
  action: string;
  targetId: string;
  detail: string;
  createdAt: number;
}

interface CommerceDbState {
  products: CatalogProduct[];
  wallets: Record<string, WalletAccount>;
  ledger: WalletLedgerEntry[];
  inventoryByUid: Record<string, InventoryItemRecord[]>;
  orders: OrderRecord[];
  transactions: PaymentTransactionRecord[];
  refunds: RefundRecord[];
  subscriptions: Record<string, VipSubscriptionRecord>;
  battlePassByUid: Record<string, BattlePassProgressRecord>;
  auditLogs: AuditLogRecord[];
}

const PROCESS_WEBHOOK_SECRET =
  process.env.PAYMENT_WEBHOOK_SECRET?.trim() ||
  crypto.createHash('sha256').update(`omega-sandbox-webhook-${process.pid}`).digest('hex');

const PLATFORM_FEE_RATES: Record<PaymentPlatform, number> = {
  web_sandbox: 0.035,
  steam_microtx: 0.3,
  google_play: 0.15,
  apple_iap: 0.15,
};

const VALID_RBAC_ROLES: AdminRbacRole[] = [
  'super_admin',
  'finance',
  'game_ops',
  'customer_support',
  'auditor',
];

function sanitizeStr(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, maxLen);
}

function createInitialProducts(): CatalogProduct[] {
  const twoDaysLater = Date.now() + 48 * 3600_000;
  return [
    {
      id: 'prod_hero_thienkiem',
      sku: 'HERO_THIENKIEM_01',
      category: 'hero_unlock',
      nameVi: 'Mở Khóa Tướng: Thiên Kiếm Tử',
      nameEn: 'Hero Unlock: Sky Swordmaster',
      descVi: 'Mở khóa tướng Thiên Kiếm Tử trong bộ sưu tập PvE & tạo hình ngoại trang.',
      rarity: 'legendary',
      previewCharacterId: 'hero_01',
      previewWeaponStyle: 'sword',
      previewOutfitColor: '#eab308',
      priceCoins: 900,
      priceGems: 180,
      priceUsdCents: 299,
      discountPct: 0,
      limitedEndsAt: null,
      gemsGranted: 0,
      coinsGranted: 0,
      active: true,
      p2wPolicy: 'cosmetic_or_pve_only',
    },
    {
      id: 'prod_hero_huyetanh',
      sku: 'HERO_HUYETANH_02',
      category: 'hero_unlock',
      nameVi: 'Mở Khóa Tướng: Huyết Ảnh Sát Thủ',
      nameEn: 'Hero Unlock: Bloodshade Assassin',
      descVi: 'Song đao tàn ảnh tốc độ cao — cân bằng chỉ số chuẩn trong PvP.',
      rarity: 'legendary',
      previewCharacterId: 'hero_04',
      previewWeaponStyle: 'dual_daggers',
      previewOutfitColor: '#f43f5e',
      priceCoins: 1100,
      priceGems: 220,
      priceUsdCents: 399,
      discountPct: 10,
      limitedEndsAt: twoDaysLater,
      gemsGranted: 0,
      coinsGranted: 0,
      active: true,
      p2wPolicy: 'cosmetic_or_pve_only',
    },
    {
      id: 'prod_skin_dragon',
      sku: 'SKIN_BLACK_DRAGON',
      category: 'skin',
      nameVi: 'Trang Phục: Hắc Long Vương Bào',
      nameEn: 'Outfit: Black Dragon Sovereign',
      descVi: 'Giáp lân hắc kim phát sáng hào quang tím (100% thuần thẩm mỹ).',
      rarity: 'mythic',
      previewCharacterId: 'hero_02',
      previewWeaponStyle: 'greatsword',
      previewOutfitColor: '#a855f7',
      priceCoins: null,
      priceGems: 320,
      priceUsdCents: 499,
      discountPct: 20,
      limitedEndsAt: twoDaysLater,
      gemsGranted: 0,
      coinsGranted: 0,
      active: true,
      p2wPolicy: 'cosmetic_or_pve_only',
    },
    {
      id: 'prod_skin_phoenix',
      sku: 'SKIN_PHOENIX_AURA',
      category: 'skin',
      nameVi: 'Trang Phục: Phượng Hoàng Nghê Thường',
      nameEn: 'Outfit: Vermilion Phoenix Robe',
      descVi: 'Y phục Phượng Hoàng rực cháy lửa vàng, tặng kèm cánh hào quang 3D.',
      rarity: 'epic',
      previewCharacterId: 'hero_07',
      previewWeaponStyle: 'fan',
      previewOutfitColor: '#f97316',
      priceCoins: 1200,
      priceGems: 240,
      priceUsdCents: 399,
      discountPct: 0,
      limitedEndsAt: null,
      gemsGranted: 0,
      coinsGranted: 0,
      active: true,
      p2wPolicy: 'cosmetic_or_pve_only',
    },
    {
      id: 'prod_wpn_bloodblade',
      sku: 'WPN_GLOW_CRIMSON',
      category: 'weapon_cosmetic',
      nameVi: 'Vũ Khí Ngoại Trang: Huyết Sát Kiếm Ảnh',
      nameEn: 'Weapon Glow: Crimson Edge',
      descVi: 'Phủ hiệu ứng vệt kiếm đỏ rực khi vung đòn & kích hoạt tuyệt kỹ.',
      rarity: 'epic',
      previewCharacterId: 'hero_03',
      previewWeaponStyle: 'katana',
      previewOutfitColor: '#ef4444',
      priceCoins: 650,
      priceGems: 130,
      priceUsdCents: 199,
      discountPct: 0,
      limitedEndsAt: null,
      gemsGranted: 0,
      coinsGranted: 0,
      active: true,
      p2wPolicy: 'cosmetic_or_pve_only',
    },
    {
      id: 'prod_wpn_thunder',
      sku: 'WPN_GLOW_THUNDER',
      category: 'weapon_cosmetic',
      nameVi: 'Vũ Khí Ngoại Trang: Lôi Thần Quang Mang',
      nameEn: 'Weapon Glow: Thunder Sovereign',
      descVi: 'Tia sét lam xoay quanh lưỡi vũ khí khi bứt tốc trên không.',
      rarity: 'rare',
      previewCharacterId: 'hero_05',
      previewWeaponStyle: 'spear',
      previewOutfitColor: '#38bdf8',
      priceCoins: 500,
      priceGems: 100,
      priceUsdCents: 149,
      discountPct: 0,
      limitedEndsAt: null,
      gemsGranted: 0,
      coinsGranted: 0,
      active: true,
      p2wPolicy: 'cosmetic_or_pve_only',
    },
    {
      id: 'prod_armor_jade',
      sku: 'ARMOR_ANCIENT_JADE',
      category: 'armor_cosmetic',
      nameVi: 'Giáp Ngoại Trang: Hộ Tâm Cổ Ngọc',
      nameEn: 'Armor Set: Ancient Jade Guard',
      descVi: 'Bộ giáp ngọc bích cổ đại — giữ nguyên chỉ số PK công bằng.',
      rarity: 'rare',
      previewCharacterId: 'hero_06',
      previewWeaponStyle: 'halberd',
      previewOutfitColor: '#10b981',
      priceCoins: 600,
      priceGems: 120,
      priceUsdCents: 199,
      discountPct: 0,
      limitedEndsAt: null,
      gemsGranted: 0,
      coinsGranted: 0,
      active: true,
      p2wPolicy: 'cosmetic_or_pve_only',
    },
    {
      id: 'prod_vfx_cosmos',
      sku: 'VFX_COSMOS_BURST',
      category: 'emote_vfx',
      nameVi: 'Gói Hiệu Ứng & Biểu Cảm: Thiên Hà Bộc Phát',
      nameEn: 'VFX & Emote Pack: Cosmic Burst',
      descVi: 'Hiệu ứng vòng phép tinh vân khi xuất chiêu & biểu cảm chào chiến trường.',
      rarity: 'epic',
      previewCharacterId: 'hero_08',
      previewWeaponStyle: 'staff',
      previewOutfitColor: '#6366f1',
      priceCoins: 750,
      priceGems: 150,
      priceUsdCents: 249,
      discountPct: 0,
      limitedEndsAt: null,
      gemsGranted: 0,
      coinsGranted: 0,
      active: true,
      p2wPolicy: 'cosmetic_or_pve_only',
    },
    {
      id: 'prod_bp_s1',
      sku: 'BATTLE_PASS_S1_PREM',
      category: 'battle_pass',
      nameVi: 'Vé Chiến Lệnh Mùa 1 (Battle Pass Premium)',
      nameEn: 'Season 1 Battle Pass Premium',
      descVi: 'Mở khóa toàn bộ nhánh quà Cao Cấp Lv.1–Lv.20: Đá Hồn, Xu & Ngoại Trang Độc Quyền.',
      rarity: 'mythic',
      previewCharacterId: 'hero_01',
      previewWeaponStyle: 'greatsword',
      previewOutfitColor: '#f59e0b',
      priceCoins: null,
      priceGems: 450,
      priceUsdCents: 699,
      discountPct: 0,
      limitedEndsAt: null,
      gemsGranted: 0,
      coinsGranted: 200,
      active: true,
      p2wPolicy: 'cosmetic_or_pve_only',
    },
    {
      id: 'prod_vip_30d',
      sku: 'VIP_ETERNAL_30D',
      category: 'vip_subscription',
      nameVi: 'Gói Hội Viên Vĩnh Hằng (30 Ngày)',
      nameEn: 'Eternal Supporter Pass (30 Days)',
      descVi: 'Nhận 40 Đá Hồn/ngày, +25% XP Battle Pass, khung tên Vàng & +2 ô lưu Cloud.',
      rarity: 'legendary',
      previewCharacterId: 'hero_02',
      previewWeaponStyle: 'sword',
      previewOutfitColor: '#facc15',
      priceCoins: null,
      priceGems: 380,
      priceUsdCents: 599,
      discountPct: 0,
      limitedEndsAt: null,
      gemsGranted: 60,
      coinsGranted: 300,
      active: true,
      p2wPolicy: 'cosmetic_or_pve_only',
    },
    {
      id: 'prod_dlc_bloodmoon',
      sku: 'DLC_BLOODMOON_PVE',
      category: 'dlc',
      nameVi: 'Bản Mở Rộng PvE: Huyết Nguyệt Đại Chiến',
      nameEn: 'PvE Expansion: Bloodmoon Chronicles',
      descVi: 'Mở chương cốt truyện phụ bản Hắc Long & 500 Xu Vinh Dự thưởng hoàn thành.',
      rarity: 'legendary',
      previewCharacterId: 'hero_09',
      previewWeaponStyle: 'scythe',
      previewOutfitColor: '#be123c',
      priceCoins: null,
      priceGems: 520,
      priceUsdCents: 799,
      discountPct: 15,
      limitedEndsAt: twoDaysLater,
      gemsGranted: 0,
      coinsGranted: 500,
      active: true,
      p2wPolicy: 'cosmetic_or_pve_only',
    },
    {
      id: 'prod_gems_120',
      sku: 'GEM_PACK_120',
      category: 'gem_pack',
      nameVi: 'Túi Đá Hồn Sơ Khởi (120 Đá Hồn) [Sandbox]',
      nameEn: 'Soul Gem Pouch (120 Gems) [Sandbox]',
      descVi: 'Gói kiểm thử cổng thanh toán Sandbox — mô phỏng giao dịch miễn phí, không trừ tiền thật.',
      rarity: 'rare',
      previewCharacterId: 'hero_01',
      previewWeaponStyle: 'sword',
      previewOutfitColor: '#38bdf8',
      priceCoins: null,
      priceGems: null,
      priceUsdCents: 199,
      discountPct: 0,
      limitedEndsAt: null,
      gemsGranted: 120,
      coinsGranted: 100,
      active: true,
      p2wPolicy: 'cosmetic_or_pve_only',
    },
    {
      id: 'prod_gems_680',
      sku: 'GEM_PACK_680',
      category: 'gem_pack',
      nameVi: 'Rương Đá Hồn Đại Tướng (680 Đá Hồn) [Sandbox]',
      nameEn: 'Commander Gem Chest (680 Gems) [Sandbox]',
      descVi: 'Gói kiểm thử Sandbox phổ biến: đủ mở Battle Pass Mùa 1 + 1 Ngoại Trang.',
      rarity: 'epic',
      previewCharacterId: 'hero_04',
      previewWeaponStyle: 'dual_daggers',
      previewOutfitColor: '#06b6d4',
      priceCoins: null,
      priceGems: null,
      priceUsdCents: 999,
      discountPct: 10,
      limitedEndsAt: null,
      gemsGranted: 680,
      coinsGranted: 400,
      active: true,
      p2wPolicy: 'cosmetic_or_pve_only',
    },
    {
      id: 'prod_gems_1980',
      sku: 'GEM_PACK_1980',
      category: 'gem_pack',
      nameVi: 'Kho Báu Chí Tôn (1.980 Đá Hồn) [Sandbox]',
      nameEn: 'Sovereign Vault (1,980 Gems) [Sandbox]',
      descVi: 'Gói kiểm thử Sandbox cao cấp: thử nghiệm doanh thu đa nền tảng, hoàn tiền & đối soát.',
      rarity: 'mythic',
      previewCharacterId: 'hero_02',
      previewWeaponStyle: 'greatsword',
      previewOutfitColor: '#fbbf24',
      priceCoins: null,
      priceGems: null,
      priceUsdCents: 2499,
      discountPct: 0,
      limitedEndsAt: null,
      gemsGranted: 1980,
      coinsGranted: 1200,
      active: true,
      p2wPolicy: 'cosmetic_or_pve_only',
    },
  ];
}

function createInitialCommerceDb(): CommerceDbState {
  return {
    products: createInitialProducts(),
    wallets: {},
    ledger: [],
    inventoryByUid: {},
    orders: [],
    transactions: [],
    refunds: [],
    subscriptions: {},
    battlePassByUid: {},
    auditLogs: [
      {
        id: `aud_init_${Date.now()}`,
        actorHandle: 'SYSTEM',
        actorRole: 'super_admin',
        action: 'COMMERCE_BOOTSTRAP',
        targetId: 'catalog_v1',
        detail: 'Khởi tạo danh mục 14 vật phẩm Non-P2W, Battle Pass S1, VIP 30 ngày & Sandbox Payment.',
        createdAt: Date.now(),
      },
    ],
  };
}

export const BATTLE_PASS_TIERS = Array.from({ length: 20 }, (_, i) => {
  const lv = i + 1;
  return {
    level: lv,
    xpRequired: lv * 100,
    freeReward: {
      coins: 80 + lv * 15,
      gems: lv % 5 === 0 ? 35 : 0,
      label: lv % 5 === 0 ? `${80 + lv * 15} Xu + 35 Đá Hồn` : `${80 + lv * 15} Xu Vinh Dự`,
    },
    premiumReward: {
      coins: 150 + lv * 25,
      gems: lv % 2 === 0 ? 45 : 20,
      label: `${150 + lv * 25} Xu + ${lv % 2 === 0 ? 45 : 20} Đá Hồn`,
    },
  };
});

export function registerEconomyRoutes(
  app: Express,
  baseDir: string,
  portal: PortalBridgeHandle,
  getMultiplayerStats: () => MultiplayerLiveStats,
) {
  const dataDir = path.resolve(baseDir, '.portal_data');
  const dbFile = path.join(dataDir, 'commerce_db.json');
  fs.mkdirSync(dataDir, { recursive: true });

  const loadDb = (): CommerceDbState => {
    try {
      if (fs.existsSync(dbFile)) {
        const raw = JSON.parse(fs.readFileSync(dbFile, 'utf8')) as Partial<CommerceDbState>;
        const base = createInitialCommerceDb();
        return {
          products: Array.isArray(raw.products) && raw.products.length > 0 ? raw.products : base.products,
          wallets: raw.wallets && typeof raw.wallets === 'object' ? raw.wallets : base.wallets,
          ledger: Array.isArray(raw.ledger) ? raw.ledger : base.ledger,
          inventoryByUid: raw.inventoryByUid && typeof raw.inventoryByUid === 'object' ? raw.inventoryByUid : base.inventoryByUid,
          orders: Array.isArray(raw.orders) ? raw.orders : base.orders,
          transactions: Array.isArray(raw.transactions) ? raw.transactions : base.transactions,
          refunds: Array.isArray(raw.refunds) ? raw.refunds : base.refunds,
          subscriptions: raw.subscriptions && typeof raw.subscriptions === 'object' ? raw.subscriptions : base.subscriptions,
          battlePassByUid: raw.battlePassByUid && typeof raw.battlePassByUid === 'object' ? raw.battlePassByUid : base.battlePassByUid,
          auditLogs: Array.isArray(raw.auditLogs) && raw.auditLogs.length > 0 ? raw.auditLogs : base.auditLogs,
        };
      }
    } catch {
      // Fallback cleanly
    }
    const fresh = createInitialCommerceDb();
    try {
      fs.writeFileSync(dbFile, JSON.stringify(fresh, null, 2), 'utf8');
    } catch {
      // Ignore write error
    }
    return fresh;
  };

  const db = loadDb();
  let saveTimer: ReturnType<typeof setTimeout> | null = null;
  const saveDb = () => {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      const tmp = path.join(dataDir, `commerce_db.${process.pid}.tmp`);
      fs.promises
        .writeFile(tmp, JSON.stringify(db, null, 2), 'utf8')
        .then(() => fs.promises.rename(tmp, dbFile))
        .catch(() => undefined);
    }, 80);
  };

  const appendAudit = (
    actorHandle: string,
    actorRole: AuditLogRecord['actorRole'],
    action: string,
    targetId: string,
    detail: string,
  ) => {
    db.auditLogs.unshift({
      id: `aud_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      actorHandle: sanitizeStr(actorHandle, 32) || 'ADMIN',
      actorRole,
      action,
      targetId: sanitizeStr(targetId, 48),
      detail: sanitizeStr(detail, 240),
      createdAt: Date.now(),
    });
    if (db.auditLogs.length > 400) db.auditLogs = db.auditLogs.slice(0, 400);
  };

  const ensureWallet = (uid: string): WalletAccount => {
    let w = db.wallets[uid];
    if (!w) {
      w = {
        uid,
        freeCoins: 1500,
        premiumGems: 100,
        lifetimeSpentUsdCents: 0,
        updatedAt: Date.now(),
      };
      db.wallets[uid] = w;
      db.ledger.unshift({
        id: `led_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        uid,
        kind: 'signup_bonus',
        deltaCoins: 1500,
        deltaGems: 100,
        balanceAfterCoins: 1500,
        balanceAfterGems: 100,
        refId: 'welcome_kit',
        note: 'Quà khởi nghiệp Tài Khoản Mới (1.500 Xu + 100 Đá Hồn)',
        createdAt: Date.now(),
      });
      saveDb();
    }
    return w;
  };

  const ensureBattlePass = (uid: string): BattlePassProgressRecord => {
    let bp = db.battlePassByUid[uid];
    if (!bp) {
      bp = {
        uid,
        seasonId: 'SEASON_1_HUYET_NGUYET',
        xp: 0,
        level: 1,
        premiumUnlocked: false,
        claimedFreeLevels: [],
        claimedPremiumLevels: [],
        updatedAt: Date.now(),
      };
      db.battlePassByUid[uid] = bp;
      saveDb();
    }
    return bp;
  };

  const ensureVip = (uid: string): VipSubscriptionRecord => {
    let vip = db.subscriptions[uid];
    if (!vip) {
      vip = {
        uid,
        tier: 'none',
        startedAt: 0,
        expiresAt: 0,
        lastDailyClaimDate: null,
      };
      db.subscriptions[uid] = vip;
    }
    if (vip.tier !== 'none' && vip.expiresAt < Date.now()) {
      vip.tier = 'none';
    }
    return vip;
  };

  const mutateWallet = (
    uid: string,
    kind: WalletLedgerEntry['kind'],
    deltaCoins: number,
    deltaGems: number,
    refId: string,
    note: string,
    spentUsdCentsDelta = 0,
  ) => {
    const w = ensureWallet(uid);
    w.freeCoins = Math.max(0, w.freeCoins + Math.round(deltaCoins));
    w.premiumGems = Math.max(0, w.premiumGems + Math.round(deltaGems));
    w.lifetimeSpentUsdCents = Math.max(0, w.lifetimeSpentUsdCents + Math.round(spentUsdCentsDelta));
    w.updatedAt = Date.now();

    const entry: WalletLedgerEntry = {
      id: `led_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      uid,
      kind,
      deltaCoins: Math.round(deltaCoins),
      deltaGems: Math.round(deltaGems),
      balanceAfterCoins: w.freeCoins,
      balanceAfterGems: w.premiumGems,
      refId,
      note: sanitizeStr(note, 180),
      createdAt: Date.now(),
    };
    db.ledger.unshift(entry);
    if (db.ledger.length > 2500) db.ledger = db.ledger.slice(0, 2500);
    saveDb();
    return { wallet: w, entry };
  };

  const grantProductBenefits = (uid: string, prod: CatalogProduct) => {
    if (prod.category === 'gem_pack') {
      mutateWallet(
        uid,
        'sandbox_topup',
        prod.coinsGranted,
        prod.gemsGranted,
        prod.id,
        `Nạp Sandbox: ${prod.nameVi}`,
        0,
      );
      return;
    }
    if (prod.category === 'battle_pass') {
      const bp = ensureBattlePass(uid);
      bp.premiumUnlocked = true;
      bp.updatedAt = Date.now();
      if (prod.coinsGranted > 0) {
        mutateWallet(uid, 'purchase', prod.coinsGranted, 0, prod.id, 'Thưởng mở Battle Pass Mùa 1');
      }
      saveDb();
      return;
    }
    if (prod.category === 'vip_subscription') {
      const vip = ensureVip(uid);
      const baseTime = Math.max(Date.now(), vip.expiresAt || Date.now());
      vip.tier = 'vip_eternal_30d';
      vip.startedAt = vip.startedAt || Date.now();
      vip.expiresAt = baseTime + 30 * 24 * 3600_000;
      if (prod.coinsGranted > 0 || prod.gemsGranted > 0) {
        mutateWallet(uid, 'purchase', prod.coinsGranted, prod.gemsGranted, prod.id, 'Quà kích hoạt Hội Viên 30 ngày');
      }
      saveDb();
      return;
    }

    db.inventoryByUid[uid] = db.inventoryByUid[uid] || [];
    const exists = db.inventoryByUid[uid].some((it) => it.productId === prod.id);
    if (!exists) {
      db.inventoryByUid[uid].unshift({
        id: `inv_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
        uid,
        productId: prod.id,
        sku: prod.sku,
        category: prod.category,
        nameVi: prod.nameVi,
        equipped: false,
        acquiredAt: Date.now(),
      });
    }
    if (prod.coinsGranted > 0 || prod.gemsGranted > 0) {
      mutateWallet(uid, 'purchase', prod.coinsGranted, prod.gemsGranted, prod.id, `Tặng kèm ${prod.nameVi}`);
    }
    saveDb();
  };

  // Match reward hook wired into multiplayer server
  const handleMatchReward = (payload: MultiplayerMatchRewardHookPayload) => {
    if (!payload.uid) return;
    const vip = ensureVip(payload.uid);
    const xpMult = vip.tier === 'vip_eternal_30d' ? 1.25 : 1.0;
    const bp = ensureBattlePass(payload.uid);
    bp.xp += Math.round(payload.battlePassXp * xpMult);
    bp.level = Math.min(20, 1 + Math.floor(bp.xp / 100));
    bp.updatedAt = Date.now();

    mutateWallet(
      payload.uid,
      'match_reward',
      payload.coinsReward,
      payload.bossKilled > 0 ? 15 : 0,
      `match_${payload.mode}`,
      `Thưởng trận ${payload.mode}${payload.won ? ' (Chiến thắng)' : ''}`,
    );
  };

  const resolveRbacSession = (req: Request): { valid: boolean; role: AdminRbacRole; actor: string } | null => {
    const rbacHeader = req.headers['x-rbac-token'];
    if (typeof rbacHeader === 'string' && rbacHeader.trim()) {
      const payload = portal.verifyToken<{ kind?: string; role?: AdminRbacRole; actor?: string; exp?: number }>(
        rbacHeader.trim(),
      );
      if (payload && payload.kind === 'rbac_admin' && payload.role && VALID_RBAC_ROLES.includes(payload.role)) {
        return { valid: true, role: payload.role, actor: payload.actor || payload.role };
      }
    }
    if (portal.resolveAdminFromReq(req)) {
      return { valid: true, role: 'super_admin', actor: 'MasterAdmin' };
    }
    return null;
  };

  const requireRbacRole = (req: Request, res: Response, allowedRoles: AdminRbacRole[]): { role: AdminRbacRole; actor: string } | null => {
    if (req.method !== 'GET' && !portal.verifyCsrf(req)) {
      res.status(403).json({ error: 'Thiếu xác thực nguồn gốc hợp lệ.' });
      return null;
    }
    const sess = resolveRbacSession(req);
    if (!sess) {
      res.status(401).json({ error: 'Cần xác thực Admin/RBAC để truy cập bảng vận hành.' });
      return null;
    }
    if (sess.role === 'auditor' && req.method !== 'GET') {
      res.status(403).json({ error: 'Vai trò Auditor chỉ có quyền xem (Read-Only), không được phép chỉnh sửa dữ liệu.' });
      return null;
    }
    if (!allowedRoles.includes(sess.role)) {
      res.status(403).json({
        error: `Vai trò [${sess.role}] không đủ quyền cho thao tác này. Yêu cầu: ${allowedRoles.join(' / ')}.`,
      });
      return null;
    }
    return { role: sess.role, actor: sess.actor };
  };

  // --- PLAYER STORE, WALLET, INVENTORY, BATTLE PASS & SANDBOX PAYMENT ---
  app.get('/api/commerce/catalog', (_req, res) => {
    const now = Date.now();
    const active = db.products.map((p) => ({
      ...p,
      effectiveUsdCents: p.discountPct > 0 ? Math.round(p.priceUsdCents * (1 - p.discountPct / 100)) : p.priceUsdCents,
      isLimitedActive: Boolean(p.limitedEndsAt && p.limitedEndsAt > now),
    }));
    res.json({
      products: active,
      battlePassTiers: BATTLE_PASS_TIERS,
      sandboxNotice: 'SANDBOX MODE · 100% Free Simulation (No real money charged)',
    });
  });

  app.get('/api/commerce/me', (req: Request, res: Response) => {
    const user = portal.resolveUserFromReq(req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để xem Ví & Túi đồ Online.' });
      return;
    }
    const wallet = ensureWallet(user.uid);
    const bp = ensureBattlePass(user.uid);
    const vip = ensureVip(user.uid);
    const inventory = db.inventoryByUid[user.uid] || [];
    const ledger = db.ledger.filter((l) => l.uid === user.uid).slice(0, 40);
    const orders = db.orders.filter((o) => o.uid === user.uid).slice(0, 30);
    res.json({ wallet, battlePass: bp, vip, inventory, ledger, orders });
  });

  app.post('/api/commerce/inventory/:itemId/equip', (req: Request, res: Response) => {
    if (!portal.verifyCsrf(req)) {
      res.status(403).json({ error: 'Nguồn yêu cầu không hợp lệ.' });
      return;
    }
    const user = portal.resolveUserFromReq(req);
    if (!user) {
      res.status(401).json({ error: 'Cần đăng nhập.' });
      return;
    }
    const itemId = sanitizeStr(req.params.itemId, 48);
    const list = db.inventoryByUid[user.uid] || [];
    const target = list.find((it) => it.id === itemId);
    if (!target) {
      res.status(404).json({ error: 'Không tìm thấy vật phẩm trong túi đồ.' });
      return;
    }
    for (const it of list) {
      if (it.category === target.category) it.equipped = false;
    }
    target.equipped = true;
    saveDb();
    res.json({ inventory: list });
  });

  app.post('/api/commerce/orders', (req: Request, res: Response) => {
    if (!portal.verifyCsrf(req)) {
      res.status(403).json({ error: 'Thiếu xác thực nguồn gốc hợp lệ.' });
      return;
    }
    const user = portal.resolveUserFromReq(req);
    if (!user) {
      res.status(401).json({ error: 'Vui lòng đăng nhập tài khoản trước khi thực hiện giao dịch.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const productId = sanitizeStr(body.productId, 48);
    const platform: PaymentPlatform =
      body.platform === 'steam_microtx' || body.platform === 'google_play' || body.platform === 'apple_iap'
        ? body.platform
        : 'web_sandbox';
    const currencyType =
      body.currencyType === 'coins' || body.currencyType === 'gems' ? body.currencyType : 'sandbox_usd';
    const idempotencyKey =
      sanitizeStr(body.idempotencyKey, 80) || `idem_${user.uid}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const simulateOutcome = body.simulateOutcome === 'failed' ? 'failed' : body.simulateOutcome === 'pending_webhook' ? 'pending_webhook' : 'success';

    // Idempotency protection: prevent double charge or double credit on network retry
    const existingOrder = db.orders.find((o) => o.uid === user.uid && o.idempotencyKey === idempotencyKey);
    if (existingOrder) {
      res.json({
        order: existingOrder,
        idempotentReplay: true,
        wallet: ensureWallet(user.uid),
        inventory: db.inventoryByUid[user.uid] || [],
        battlePass: ensureBattlePass(user.uid),
        vip: ensureVip(user.uid),
      });
      return;
    }

    const prod = db.products.find((p) => p.id === productId && p.active);
    if (!prod) {
      res.status(404).json({ error: 'Vật phẩm không tồn tại hoặc đã ngừng bán.' });
      return;
    }

    const wallet = ensureWallet(user.uid);
    const effectiveUsdCents =
      prod.discountPct > 0 ? Math.round(prod.priceUsdCents * (1 - prod.discountPct / 100)) : prod.priceUsdCents;

    if (currencyType === 'coins') {
      if (prod.priceCoins === null) {
        res.status(400).json({ error: 'Vật phẩm này không hỗ trợ mua bằng Xu Vinh Dự.' });
        return;
      }
      if (wallet.freeCoins < prod.priceCoins) {
        res.status(400).json({ error: `Không đủ Xu Vinh Dự (cần ${prod.priceCoins}, đang có ${wallet.freeCoins}).` });
        return;
      }
      const orderId = `ord_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
      const order: OrderRecord = {
        id: orderId,
        uid: user.uid,
        handle: user.handle,
        productId: prod.id,
        productName: prod.nameVi,
        category: prod.category,
        platform: 'web_sandbox',
        currencyUsed: 'coins',
        grossAmountUsdCents: 0,
        platformFeeUsdCents: 0,
        netAmountUsdCents: 0,
        coinsCharged: prod.priceCoins,
        gemsCharged: 0,
        status: 'paid',
        idempotencyKey,
        sandboxMode: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      db.orders.unshift(order);
      mutateWallet(user.uid, 'purchase', -prod.priceCoins, 0, orderId, `Mua: ${prod.nameVi}`);
      grantProductBenefits(user.uid, prod);
      appendAudit(user.handle, 'player', 'ORDER_PAID_COINS', orderId, `${prod.nameVi} (-${prod.priceCoins} Xu)`);
      saveDb();
      res.status(201).json({
        order,
        idempotentReplay: false,
        wallet: ensureWallet(user.uid),
        inventory: db.inventoryByUid[user.uid] || [],
        battlePass: ensureBattlePass(user.uid),
        vip: ensureVip(user.uid),
      });
      return;
    }

    if (currencyType === 'gems') {
      if (prod.priceGems === null) {
        res.status(400).json({ error: 'Vật phẩm này không hỗ trợ mua bằng Đá Hồn.' });
        return;
      }
      if (wallet.premiumGems < prod.priceGems) {
        res.status(400).json({ error: `Không đủ Đá Hồn (cần ${prod.priceGems}, đang có ${wallet.premiumGems}).` });
        return;
      }
      const orderId = `ord_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
      const order: OrderRecord = {
        id: orderId,
        uid: user.uid,
        handle: user.handle,
        productId: prod.id,
        productName: prod.nameVi,
        category: prod.category,
        platform: 'web_sandbox',
        currencyUsed: 'gems',
        grossAmountUsdCents: 0,
        platformFeeUsdCents: 0,
        netAmountUsdCents: 0,
        coinsCharged: 0,
        gemsCharged: prod.priceGems,
        status: 'paid',
        idempotencyKey,
        sandboxMode: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      db.orders.unshift(order);
      mutateWallet(user.uid, 'purchase', 0, -prod.priceGems, orderId, `Mua: ${prod.nameVi}`);
      grantProductBenefits(user.uid, prod);
      appendAudit(user.handle, 'player', 'ORDER_PAID_GEMS', orderId, `${prod.nameVi} (-${prod.priceGems} Đá Hồn)`);
      saveDb();
      res.status(201).json({
        order,
        idempotentReplay: false,
        wallet: ensureWallet(user.uid),
        inventory: db.inventoryByUid[user.uid] || [],
        battlePass: ensureBattlePass(user.uid),
        vip: ensureVip(user.uid),
      });
      return;
    }

    // Sandbox Fiat Checkout across 4 platform adapters
    const feeRate = PLATFORM_FEE_RATES[platform];
    const feeCents = Math.round(effectiveUsdCents * feeRate);
    const netCents = Math.max(0, effectiveUsdCents - feeCents);
    const orderId = `ord_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const providerTxId = `sbx_${platform}_${crypto.randomBytes(5).toString('hex')}`;
    const orderStatus: OrderRecord['status'] =
      simulateOutcome === 'failed' ? 'failed' : simulateOutcome === 'pending_webhook' ? 'pending' : 'paid';

    const order: OrderRecord = {
      id: orderId,
      uid: user.uid,
      handle: user.handle,
      productId: prod.id,
      productName: prod.nameVi,
      category: prod.category,
      platform,
      currencyUsed: 'sandbox_usd',
      grossAmountUsdCents: effectiveUsdCents,
      platformFeeUsdCents: feeCents,
      netAmountUsdCents: netCents,
      coinsCharged: 0,
      gemsCharged: 0,
      status: orderStatus,
      idempotencyKey,
      sandboxMode: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    db.orders.unshift(order);

    const tx: PaymentTransactionRecord = {
      id: `tx_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      orderId,
      uid: user.uid,
      platform,
      providerTxId,
      status: orderStatus === 'failed' ? 'failed' : orderStatus === 'pending' ? 'authorized' : 'captured',
      amountUsdCents: effectiveUsdCents,
      webhookVerified: orderStatus === 'paid',
      rawSummary: `SANDBOX_${platform.toUpperCase()}_${orderStatus.toUpperCase()}`,
      createdAt: Date.now(),
    };
    db.transactions.unshift(tx);

    if (orderStatus === 'paid') {
      wallet.lifetimeSpentUsdCents += effectiveUsdCents;
      grantProductBenefits(user.uid, prod);
    }
    appendAudit(
      user.handle,
      'player',
      `SANDBOX_ORDER_${orderStatus.toUpperCase()}`,
      orderId,
      `${platform} · $${(effectiveUsdCents / 100).toFixed(2)} · ${prod.nameVi}`,
    );
    saveDb();

    res.status(orderStatus === 'failed' ? 402 : 201).json({
      order,
      transaction: tx,
      idempotentReplay: false,
      wallet: ensureWallet(user.uid),
      inventory: db.inventoryByUid[user.uid] || [],
      battlePass: ensureBattlePass(user.uid),
      vip: ensureVip(user.uid),
    });
  });

  // Server-signed Sandbox Webhook Test Helper (does NOT expose secret to client)
  app.post('/api/commerce/sandbox/trigger-webhook', (req: Request, res: Response) => {
    if (!portal.verifyCsrf(req)) {
      res.status(403).json({ error: 'Nguồn yêu cầu không hợp lệ.' });
      return;
    }
    const user = portal.resolveUserFromReq(req);
    if (!user) {
      res.status(401).json({ error: 'Cần đăng nhập.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const orderId = sanitizeStr(body.orderId, 48);
    const order = db.orders.find((o) => o.id === orderId && o.uid === user.uid);
    if (!order) {
      res.status(404).json({ error: 'Không tìm thấy đơn hàng chờ Webhook.' });
      return;
    }
    const eventPayload = {
      orderId: order.id,
      platform: order.platform,
      event: 'payment.captured',
      providerTxId: `wh_${crypto.randomBytes(5).toString('hex')}`,
      timestamp: Date.now(),
    };
    const rawJson = JSON.stringify(eventPayload);
    const hmacSig = crypto.createHmac('sha256', PROCESS_WEBHOOK_SECRET).update(rawJson).digest('hex');

    if (order.status === 'pending') {
      order.status = 'paid';
      order.updatedAt = Date.now();
      const tx = db.transactions.find((t) => t.orderId === order.id);
      if (tx) {
        tx.status = 'captured';
        tx.webhookVerified = true;
      }
      const prod = db.products.find((p) => p.id === order.productId);
      if (prod) {
        const w = ensureWallet(user.uid);
        w.lifetimeSpentUsdCents += order.grossAmountUsdCents;
        grantProductBenefits(user.uid, prod);
      }
      appendAudit('SANDBOX_WEBHOOK', 'webhook_system', 'WEBHOOK_VERIFIED_HMAC', order.id, `HMAC-SHA256 hợp lệ (${order.platform})`);
      saveDb();
    }

    res.json({
      verified: true,
      signaturePreview: `${hmacSig.slice(0, 14)}...`,
      order,
      wallet: ensureWallet(user.uid),
    });
  });

  // External Webhook receiver enforcing HMAC-SHA256 X-Webhook-Signature
  app.post('/api/commerce/webhooks/:platform', (req: Request, res: Response) => {
    const sig = String(req.headers['x-webhook-signature'] || '');
    const rawBody = JSON.stringify(req.body || {});
    const expected = crypto.createHmac('sha256', PROCESS_WEBHOOK_SECRET).update(rawBody).digest('hex');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(401).json({ error: 'Invalid HMAC-SHA256 webhook signature' });
      return;
    }
    const orderId = sanitizeStr((req.body as Record<string, unknown>)?.orderId, 48);
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    if (order.status === 'pending') {
      order.status = 'paid';
      order.updatedAt = Date.now();
      const prod = db.products.find((p) => p.id === order.productId);
      if (prod) grantProductBenefits(order.uid, prod);
      appendAudit('WEBHOOK', 'webhook_system', 'WEBHOOK_SETTLED', order.id, `Platform ${req.params.platform}`);
      saveDb();
    }
    res.json({ ok: true, orderId: order.id, status: order.status });
  });

  // Refund / Chargeback Handler (RBAC Finance/Support/SuperAdmin OR Sandbox Owner self-test)
  app.post('/api/commerce/orders/:orderId/refund', (req: Request, res: Response) => {
    if (!portal.verifyCsrf(req)) {
      res.status(403).json({ error: 'Thiếu xác thực nguồn gốc hợp lệ.' });
      return;
    }
    const orderId = sanitizeStr(req.params.orderId, 48);
    const body = (req.body || {}) as Record<string, unknown>;
    const reason = sanitizeStr(body.reason, 160) || 'Sandbox refund & clawback verification';
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ error: 'Không tìm thấy đơn hàng.' });
      return;
    }

    const rbac = resolveRbacSession(req);
    const playerUser = portal.resolveUserFromReq(req);
    let actorLabel = '';
    let actorRole: RefundRecord['actorRole'] = 'sandbox_owner';

    if (rbac) {
      if (rbac.role === 'auditor') {
        res.status(403).json({ error: 'Vai trò Auditor chỉ được xem, không được hoàn tiền.' });
        return;
      }
      if (!['super_admin', 'finance', 'customer_support'].includes(rbac.role)) {
        res.status(403).json({ error: `Vai trò [${rbac.role}] không có quyền hoàn tiền.` });
        return;
      }
      actorLabel = rbac.actor;
      actorRole = rbac.role;
    } else if (playerUser && playerUser.uid === order.uid && order.sandboxMode) {
      actorLabel = playerUser.handle;
      actorRole = 'sandbox_owner';
    } else {
      res.status(401).json({ error: 'Yêu cầu quyền Finance/Support hoặc chủ đơn Sandbox.' });
      return;
    }

    if (order.status !== 'paid') {
      res.status(400).json({ error: `Không thể hoàn tiền đơn ở trạng thái [${order.status}].` });
      return;
    }

    order.status = 'refunded';
    order.updatedAt = Date.now();
    const tx = db.transactions.find((t) => t.orderId === order.id);
    if (tx) tx.status = 'refunded';

    const prod = db.products.find((p) => p.id === order.productId);
    let clawbackCoins = order.coinsCharged ? -order.coinsCharged : 0;
    let clawbackGems = order.gemsCharged ? -order.gemsCharged : 0;
    if (prod) {
      if (prod.gemsGranted > 0) clawbackGems = prod.gemsGranted;
      if (prod.coinsGranted > 0) clawbackCoins = prod.coinsGranted;
      if (prod.category === 'battle_pass' && db.battlePassByUid[order.uid]) {
        db.battlePassByUid[order.uid].premiumUnlocked = false;
      }
      if (prod.category === 'vip_subscription' && db.subscriptions[order.uid]) {
        db.subscriptions[order.uid].tier = 'none';
        db.subscriptions[order.uid].expiresAt = 0;
      }
      if (db.inventoryByUid[order.uid]) {
        db.inventoryByUid[order.uid] = db.inventoryByUid[order.uid].filter((it) => it.productId !== prod.id);
      }
    }

    mutateWallet(
      order.uid,
      'refund_clawback',
      order.coinsCharged - (prod?.coinsGranted || 0),
      order.gemsCharged - (prod?.gemsGranted || 0),
      order.id,
      `Hoàn tiền & thu hồi đơn ${order.id}: ${reason}`,
      -order.grossAmountUsdCents,
    );

    const refundRec: RefundRecord = {
      id: `ref_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      orderId: order.id,
      txId: tx?.id || 'internal',
      uid: order.uid,
      reason,
      amountUsdCents: order.grossAmountUsdCents,
      clawbackCoins: Math.max(0, clawbackCoins),
      clawbackGems: Math.max(0, clawbackGems),
      actorRole,
      createdAt: Date.now(),
    };
    db.refunds.unshift(refundRec);
    appendAudit(actorLabel, actorRole === 'sandbox_owner' ? 'player' : actorRole, 'ORDER_REFUNDED', order.id, reason);
    saveDb();

    res.json({
      refund: refundRec,
      order,
      wallet: ensureWallet(order.uid),
      inventory: db.inventoryByUid[order.uid] || [],
    });
  });

  // Battle Pass Claim + VIP Daily Claim
  app.post('/api/commerce/battle-pass/claim', (req: Request, res: Response) => {
    if (!portal.verifyCsrf(req)) {
      res.status(403).json({ error: 'Nguồn yêu cầu không hợp lệ.' });
      return;
    }
    const user = portal.resolveUserFromReq(req);
    if (!user) {
      res.status(401).json({ error: 'Cần đăng nhập.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const level = Math.max(1, Math.min(20, Math.round(Number(body.level) || 1)));
    const track = body.track === 'premium' ? 'premium' : 'free';
    const bp = ensureBattlePass(user.uid);
    if (bp.level < level) {
      res.status(400).json({ error: `Bạn đang ở Cấp ${bp.level}, cần đạt Cấp ${level} Battle Pass.` });
      return;
    }
    const tier = BATTLE_PASS_TIERS.find((t) => t.level === level);
    if (!tier) {
      res.status(404).json({ error: 'Mốc Battle Pass không tồn tại.' });
      return;
    }
    if (track === 'free') {
      if (bp.claimedFreeLevels.includes(level)) {
        res.status(409).json({ error: 'Đã nhận quà Free mốc này rồi.' });
        return;
      }
      bp.claimedFreeLevels.push(level);
      mutateWallet(user.uid, 'battle_pass_claim', tier.freeReward.coins, tier.freeReward.gems, `bp_free_${level}`, `Nhận thưởng Battle Pass Free Lv.${level}`);
    } else {
      if (!bp.premiumUnlocked) {
        res.status(403).json({ error: 'Cần kích hoạt Vé Chiến Lệnh Premium để nhận nhánh này.' });
        return;
      }
      if (bp.claimedPremiumLevels.includes(level)) {
        res.status(409).json({ error: 'Đã nhận quà Premium mốc này rồi.' });
        return;
      }
      bp.claimedPremiumLevels.push(level);
      mutateWallet(
        user.uid,
        'battle_pass_claim',
        tier.premiumReward.coins,
        tier.premiumReward.gems,
        `bp_prem_${level}`,
        `Nhận thưởng Battle Pass Premium Lv.${level}`,
      );
    }
    bp.updatedAt = Date.now();
    saveDb();
    res.json({ battlePass: bp, wallet: ensureWallet(user.uid) });
  });

  app.post('/api/commerce/vip/claim-daily', (req: Request, res: Response) => {
    if (!portal.verifyCsrf(req)) {
      res.status(403).json({ error: 'Nguồn yêu cầu không hợp lệ.' });
      return;
    }
    const user = portal.resolveUserFromReq(req);
    if (!user) {
      res.status(401).json({ error: 'Cần đăng nhập.' });
      return;
    }
    const vip = ensureVip(user.uid);
    if (vip.tier !== 'vip_eternal_30d') {
      res.status(403).json({ error: 'Cần kích hoạt Gói Hội Viên Vĩnh Hằng (30 Ngày).' });
      return;
    }
    const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
    if (vip.lastDailyClaimDate === today) {
      res.status(409).json({ error: 'Bạn đã nhận 40 Đá Hồn Hội Viên hôm nay rồi.' });
      return;
    }
    vip.lastDailyClaimDate = today;
    mutateWallet(user.uid, 'vip_daily', 100, 40, `vip_${today}`, 'Quà Hội Viên Vĩnh Hằng hàng ngày');
    saveDb();
    res.json({ vip, wallet: ensureWallet(user.uid) });
  });

  // --- 5-ROLE RBAC ADMIN REVENUE, RECONCILIATION, CATALOG & AUDIT LOGS ---
  app.post('/api/commerce/admin/rbac-login', (req: Request, res: Response) => {
    if (!portal.verifyCsrf(req)) {
      res.status(403).json({ error: 'Nguồn yêu cầu không hợp lệ.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const role = String(body.role || 'auditor') as AdminRbacRole;
    if (!VALID_RBAC_ROLES.includes(role)) {
      res.status(400).json({ error: 'Vai trò RBAC không hợp lệ.' });
      return;
    }
    // Must already hold valid Master Admin session cookie/header OR verify matching RBAC env passcode
    const isMasterAdmin = portal.resolveAdminFromReq(req);
    const passcode = typeof body.passcode === 'string' ? body.passcode : '';
    const envRoleCode = process.env[`RBAC_${role.toUpperCase()}_PASSCODE`]?.trim();
    const envMaster = process.env.ADMIN_PASSCODE?.trim();
    let authorized = isMasterAdmin;
    if (!authorized && envRoleCode && passcode) {
      const a = crypto.createHash('sha256').update(passcode).digest();
      const b = crypto.createHash('sha256').update(envRoleCode).digest();
      authorized = crypto.timingSafeEqual(a, b);
    } else if (!authorized && envMaster && passcode) {
      const a = crypto.createHash('sha256').update(passcode).digest();
      const b = crypto.createHash('sha256').update(envMaster).digest();
      authorized = crypto.timingSafeEqual(a, b);
    }
    if (!authorized) {
      res.status(401).json({ error: 'Vui lòng mở khóa Admin Console chính trước khi chuyển vai trò RBAC.' });
      return;
    }

    const actor = `RBAC_${role}`;
    const rbacToken = portal.signToken({
      kind: 'rbac_admin',
      role,
      actor,
      exp: Date.now() + 8 * 3600_000,
    });
    appendAudit(actor, role, 'RBAC_ROLE_SWITCH', role, `Cấp phiên làm việc quyền [${role}]`);
    saveDb();
    res.json({ ok: true, role, rbacToken });
  });

  app.get('/api/commerce/admin/analytics', (req: Request, res: Response) => {
    const rbac = requireRbacRole(req, res, VALID_RBAC_ROLES);
    if (!rbac) return;

    const pStats = portal.getPortalStatsSnapshot();
    const mpStats = getMultiplayerStats();

    let grossUsdCents = 0;
    let feesUsdCents = 0;
    let netUsdCents = 0;
    let paidOrders = 0;
    let failedOrders = 0;
    let refundedOrders = 0;
    const byPlatform: Record<PaymentPlatform, { count: number; grossCents: number; netCents: number }> = {
      web_sandbox: { count: 0, grossCents: 0, netCents: 0 },
      steam_microtx: { count: 0, grossCents: 0, netCents: 0 },
      google_play: { count: 0, grossCents: 0, netCents: 0 },
      apple_iap: { count: 0, grossCents: 0, netCents: 0 },
    };
    const productSales: Record<string, { productId: string; name: string; count: number; grossCents: number }> = {};

    for (const o of db.orders) {
      if (o.status === 'paid') {
        paidOrders += 1;
        grossUsdCents += o.grossAmountUsdCents;
        feesUsdCents += o.platformFeeUsdCents;
        netUsdCents += o.netAmountUsdCents;
        if (byPlatform[o.platform]) {
          byPlatform[o.platform].count += 1;
          byPlatform[o.platform].grossCents += o.grossAmountUsdCents;
          byPlatform[o.platform].netCents += o.netAmountUsdCents;
        }
        const ps = productSales[o.productId] || { productId: o.productId, name: o.productName, count: 0, grossCents: 0 };
        ps.count += 1;
        ps.grossCents += o.grossAmountUsdCents;
        productSales[o.productId] = ps;
      } else if (o.status === 'failed') {
        failedOrders += 1;
      } else if (o.status === 'refunded') {
        refundedOrders += 1;
      }
    }

    const topProducts = Object.values(productSales)
      .sort((a, b) => b.count - a.count || b.grossCents - a.grossCents)
      .slice(0, 6);

    const serverCostEstimateUsdCents = 0; // Self-hosted free runtime ($0 SaaS/Firebase cost)
    const totalSettled = paidOrders + refundedOrders;
    const refundRatePct = totalSettled > 0 ? Math.round((refundedOrders / totalSettled) * 1000) / 10 : 0;

    res.json({
      currentRole: rbac.role,
      kpis: {
        totalAccounts: pStats.totalAccounts,
        dau: pStats.activeLast24h,
        mau: pStats.activeLast30d,
        liveCcu: mpStats.ccu,
        activeRooms: mpStats.activeRooms,
        avgTickMs: mpStats.avgTickMs,
        grossUsdCents,
        feesUsdCents,
        netUsdCents,
        paidOrders,
        failedOrders,
        refundedOrders,
        refundRatePct,
        serverCostEstimateUsdCents,
        estimatedProfitUsdCents: netUsdCents - serverCostEstimateUsdCents,
      },
      byPlatform,
      topProducts,
      recentOrders: db.orders.slice(0, 40),
      recentRefunds: db.refunds.slice(0, 20),
      auditLogs: db.auditLogs.slice(0, 60),
    });
  });

  app.get('/api/commerce/admin/reconcile', (req: Request, res: Response) => {
    const rbac = requireRbacRole(req, res, ['super_admin', 'finance', 'auditor']);
    if (!rbac) return;

    const fiatOrders = db.orders.filter((o) => o.currencyUsed === 'sandbox_usd');
    const txByOrderId = new Map(db.transactions.map((t) => [t.orderId, t]));
    const mismatches: Array<{ orderId: string; issue: string }> = [];

    for (const o of fiatOrders) {
      const tx = txByOrderId.get(o.id);
      if (!tx) {
        mismatches.push({ orderId: o.id, issue: 'Missing payment_transaction record' });
      } else if (o.status === 'paid' && tx.status !== 'captured') {
        mismatches.push({ orderId: o.id, issue: `Order paid but tx status=${tx.status}` });
      } else if (o.status === 'refunded' && tx.status !== 'refunded') {
        mismatches.push({ orderId: o.id, issue: `Order refunded but tx status=${tx.status}` });
      }
    }

    res.json({
      checkedOrders: fiatOrders.length,
      checkedTransactions: db.transactions.length,
      checkedRefunds: db.refunds.length,
      mismatchCount: mismatches.length,
      mismatches,
      status: mismatches.length === 0 ? 'BALANCED' : 'DISCREPANCY_FOUND',
      checkedAt: Date.now(),
    });
  });

  app.put('/api/commerce/admin/products/:id', (req: Request, res: Response) => {
    const rbac = requireRbacRole(req, res, ['super_admin', 'game_ops']);
    if (!rbac) return;

    const id = sanitizeStr(req.params.id, 48);
    const prod = db.products.find((p) => p.id === id);
    if (!prod) {
      res.status(404).json({ error: 'Không tìm thấy sản phẩm.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    if (typeof body.discountPct === 'number' && Number.isFinite(body.discountPct)) {
      prod.discountPct = Math.max(0, Math.min(80, Math.round(body.discountPct)));
    }
    if (typeof body.active === 'boolean') {
      prod.active = body.active;
    }
    if (typeof body.priceUsdCents === 'number' && Number.isFinite(body.priceUsdCents)) {
      prod.priceUsdCents = Math.max(99, Math.min(19999, Math.round(body.priceUsdCents)));
    }
    appendAudit(rbac.actor, rbac.role, 'PRODUCT_UPDATED', prod.id, `Discount ${prod.discountPct}%, active=${prod.active}`);
    saveDb();
    res.json({ product: prod });
  });

  app.post('/api/commerce/admin/grant-currency', (req: Request, res: Response) => {
    const rbac = requireRbacRole(req, res, ['super_admin', 'finance', 'customer_support']);
    if (!rbac) return;

    const body = (req.body || {}) as Record<string, unknown>;
    const uid = sanitizeStr(body.uid, 64);
    const coins = Math.max(-50000, Math.min(50000, Math.round(Number(body.coins) || 0)));
    const gems = Math.max(-5000, Math.min(5000, Math.round(Number(body.gems) || 0)));
    const note = sanitizeStr(body.note, 120) || 'Hỗ trợ & đền bù từ CSKH';
    const userPub = portal.getUserPublicByUid(uid);
    if (!userPub) {
      res.status(404).json({ error: 'Không tìm thấy tài khoản người chơi.' });
      return;
    }
    const result = mutateWallet(uid, 'admin_adjust', coins, gems, `adm_${Date.now()}`, note);
    appendAudit(rbac.actor, rbac.role, 'ADMIN_WALLET_ADJUST', uid, `@${userPub.handle}: ${coins} Xu, ${gems} Đá Hồn (${note})`);
    saveDb();
    res.json(result);
  });

  return {
    handleMatchReward,
  };
}
