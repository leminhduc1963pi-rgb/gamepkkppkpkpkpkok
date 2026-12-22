import { apiRequest } from './onlinePortalClient';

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

export interface CatalogProductView {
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
  effectiveUsdCents: number;
  discountPct: number;
  limitedEndsAt: number | null;
  isLimitedActive: boolean;
  gemsGranted: number;
  coinsGranted: number;
  active: boolean;
}

export interface WalletAccountView {
  uid: string;
  freeCoins: number;
  premiumGems: number;
  lifetimeSpentUsdCents: number;
  updatedAt: number;
}

export interface WalletLedgerEntryView {
  id: string;
  kind: string;
  deltaCoins: number;
  deltaGems: number;
  balanceAfterCoins: number;
  balanceAfterGems: number;
  refId: string;
  note: string;
  createdAt: number;
}

export interface InventoryItemView {
  id: string;
  productId: string;
  sku: string;
  category: ProductCategory;
  nameVi: string;
  equipped: boolean;
  acquiredAt: number;
}

export interface OrderRecordView {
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
}

export interface BattlePassTierView {
  level: number;
  xpRequired: number;
  freeReward: { coins: number; gems: number; label: string };
  premiumReward: { coins: number; gems: number; label: string };
}

export interface BattlePassProgressView {
  uid: string;
  seasonId: string;
  xp: number;
  level: number;
  premiumUnlocked: boolean;
  claimedFreeLevels: number[];
  claimedPremiumLevels: number[];
}

export interface VipSubscriptionView {
  uid: string;
  tier: 'none' | 'vip_eternal_30d';
  startedAt: number;
  expiresAt: number;
  lastDailyClaimDate: string | null;
}

export interface AdminAnalyticsPayload {
  currentRole: AdminRbacRole;
  kpis: {
    totalAccounts: number;
    dau: number;
    mau: number;
    liveCcu: number;
    activeRooms: number;
    avgTickMs: number;
    grossUsdCents: number;
    feesUsdCents: number;
    netUsdCents: number;
    paidOrders: number;
    failedOrders: number;
    refundedOrders: number;
    refundRatePct: number;
    serverCostEstimateUsdCents: number;
    estimatedProfitUsdCents: number;
  };
  byPlatform: Record<PaymentPlatform, { count: number; grossCents: number; netCents: number }>;
  topProducts: Array<{ productId: string; name: string; count: number; grossCents: number }>;
  recentOrders: OrderRecordView[];
  recentRefunds: Array<{
    id: string;
    orderId: string;
    reason: string;
    amountUsdCents: number;
    actorRole: string;
    createdAt: number;
  }>;
  auditLogs: Array<{
    id: string;
    actorHandle: string;
    actorRole: string;
    action: string;
    targetId: string;
    detail: string;
    createdAt: number;
  }>;
}

let memoryRbacToken: string | null = null;
export function setMemoryRbacToken(token: string | null) {
  memoryRbacToken = token;
}

function rbacHeaders(): Record<string, string> {
  return memoryRbacToken ? { 'X-Rbac-Token': memoryRbacToken } : {};
}

export const CommerceApi = {
  getCatalog: () =>
    apiRequest<{
      products: CatalogProductView[];
      battlePassTiers: BattlePassTierView[];
      sandboxNotice: string;
    }>('/api/commerce/catalog'),

  getMyCommerce: () =>
    apiRequest<{
      wallet: WalletAccountView;
      battlePass: BattlePassProgressView;
      vip: VipSubscriptionView;
      inventory: InventoryItemView[];
      ledger: WalletLedgerEntryView[];
      orders: OrderRecordView[];
    }>('/api/commerce/me'),

  equipInventoryItem: (itemId: string) =>
    apiRequest<{ inventory: InventoryItemView[] }>(`/api/commerce/inventory/${encodeURIComponent(itemId)}/equip`, {
      method: 'POST',
    }),

  createOrder: (payload: {
    productId: string;
    platform: PaymentPlatform;
    currencyType: 'coins' | 'gems' | 'sandbox_usd';
    idempotencyKey: string;
    simulateOutcome?: 'success' | 'failed' | 'pending_webhook';
  }) =>
    apiRequest<{
      order: OrderRecordView;
      idempotentReplay: boolean;
      wallet: WalletAccountView;
      inventory: InventoryItemView[];
      battlePass: BattlePassProgressView;
      vip: VipSubscriptionView;
    }>('/api/commerce/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  triggerSandboxWebhook: (orderId: string) =>
    apiRequest<{ verified: boolean; signaturePreview: string; order: OrderRecordView; wallet: WalletAccountView }>(
      '/api/commerce/sandbox/trigger-webhook',
      {
        method: 'POST',
        body: JSON.stringify({ orderId }),
      },
    ),

  refundOrder: (orderId: string, reason: string) =>
    apiRequest<{ order: OrderRecordView; wallet: WalletAccountView }>(
      `/api/commerce/orders/${encodeURIComponent(orderId)}/refund`,
      {
        method: 'POST',
        headers: rbacHeaders(),
        body: JSON.stringify({ reason }),
      },
    ),

  claimBattlePass: (level: number, track: 'free' | 'premium') =>
    apiRequest<{ battlePass: BattlePassProgressView; wallet: WalletAccountView }>('/api/commerce/battle-pass/claim', {
      method: 'POST',
      body: JSON.stringify({ level, track }),
    }),

  claimVipDaily: () =>
    apiRequest<{ vip: VipSubscriptionView; wallet: WalletAccountView }>('/api/commerce/vip/claim-daily', {
      method: 'POST',
    }),

  switchRbacRole: async (role: AdminRbacRole, passcode?: string) => {
    const res = await apiRequest<{ ok: boolean; role: AdminRbacRole; rbacToken: string }>(
      '/api/commerce/admin/rbac-login',
      {
        method: 'POST',
        body: JSON.stringify({ role, passcode }),
      },
    );
    setMemoryRbacToken(res.rbacToken);
    return res;
  },

  getAdminAnalytics: () =>
    apiRequest<AdminAnalyticsPayload>('/api/commerce/admin/analytics', {
      headers: rbacHeaders(),
    }),

  reconcileOrders: () =>
    apiRequest<{
      checkedOrders: number;
      checkedTransactions: number;
      checkedRefunds: number;
      mismatchCount: number;
      mismatches: Array<{ orderId: string; issue: string }>;
      status: string;
      checkedAt: number;
    }>('/api/commerce/admin/reconcile', {
      headers: rbacHeaders(),
    }),

  updateProductAdmin: (id: string, patch: { discountPct?: number; active?: boolean; priceUsdCents?: number }) =>
    apiRequest<{ product: CatalogProductView }>(`/api/commerce/admin/products/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: rbacHeaders(),
      body: JSON.stringify(patch),
    }),
};
