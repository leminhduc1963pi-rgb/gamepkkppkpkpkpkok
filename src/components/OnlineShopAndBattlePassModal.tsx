import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  CheckCircle2,
  Coins,
  CreditCard,
  Crown,
  Gem,
  History,
  Package,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Webhook,
  X,
} from 'lucide-react';
import { CHARACTER_DATABASE } from '../engine/CharacterDatabase';
import { createHeroRig, HeroRig } from '../engine/characterRig';
import { createProceduralTextures, disposeProceduralTextures } from '../engine/textures';
import {
  BattlePassProgressView,
  BattlePassTierView,
  CatalogProductView,
  CommerceApi,
  InventoryItemView,
  OrderRecordView,
  PaymentPlatform,
  ProductCategory,
  VipSubscriptionView,
  WalletAccountView,
  WalletLedgerEntryView,
} from '../platform/commerceClient';
import type { SelfPortalUser } from '../platform/onlinePortalClient';

interface OnlineShopAndBattlePassModalProps {
  open: boolean;
  onClose: () => void;
  currentUser: SelfPortalUser | null;
  onOpenAuth: () => void;
  onToast: (msg: string) => void;
}

const Shop3DPreviewCanvas: React.FC<{ product: CatalogProductView | null }> = ({ product }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const width = Math.max(240, container.clientWidth || 280);
    const height = 220;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    camera.position.set(0, 2.0, 5.1);
    camera.lookAt(0, 1.35, 0);

    const amb = new THREE.AmbientLight(0xffffff, 1.1);
    const key = new THREE.DirectionalLight(0xfff4d6, 2.0);
    key.position.set(3, 6, 4);
    const rim = new THREE.DirectionalLight(0x38bdf8, 1.2);
    rim.position.set(-4, 3, -3);
    scene.add(amb, key, rim);

    const baseRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.28, 36),
      new THREE.MeshBasicMaterial({
        color: product?.previewOutfitColor || '#f59e0b',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75,
      }),
    );
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.02;
    scene.add(baseRing);

    const textures = createProceduralTextures(1);
    const charDef =
      CHARACTER_DATABASE.find((c) => c.id === product?.previewCharacterId) || CHARACTER_DATABASE[0];
    const rig: HeroRig = createHeroRig(
      {
        skinColor: charDef.skinColor,
        primaryColor: product?.previewOutfitColor || charDef.primaryColor,
        accentColor: product?.previewOutfitColor || charDef.accentColor,
        armor: charDef.armor,
        helm: charDef.helm,
        boots: charDef.boots,
        capeEnabled: charDef.capeEnabled,
        weapon: (product?.previewWeaponStyle as typeof charDef.weapon) || charDef.weapon,
        auraColor: product?.previewOutfitColor || charDef.auraColor,
        scale: 1.0,
        backAccessory: charDef.backAccessory,
        outfitStyle: charDef.outfitStyle,
        race: charDef.race,
        bodyMorph: charDef.bodyMorph,
        evolutionTier: 4,
      },
      textures,
      true,
    );
    scene.add(rig.root);

    let raf = 0;
    const start = performance.now();
    const renderLoop = () => {
      raf = window.requestAnimationFrame(renderLoop);
      const elapsed = (performance.now() - start) / 1000;
      rig.root.rotation.y = elapsed * 0.75;
      rig.updateAnimation(0.016, elapsed, 'idle', elapsed, 0);
      renderer.render(scene, camera);
    };
    renderLoop();

    return () => {
      window.cancelAnimationFrame(raf);
      rig.dispose();
      baseRing.geometry.dispose();
      (baseRing.material as THREE.Material).dispose();
      disposeProceduralTextures(textures);
      renderer.dispose();
    };
  }, [product?.id, product?.previewCharacterId, product?.previewWeaponStyle, product?.previewOutfitColor]);

  return (
    <div className="relative rounded-xl border border-[#c8a55b]/50 bg-gradient-to-b from-[#1e1710] to-[#0c0907] overflow-hidden">
      <div ref={hostRef} className="w-full h-[220px] flex items-center justify-center" />
      <div className="px-3 py-2 border-t border-white/10 bg-black/40 flex items-center justify-between text-[11px]">
        <span className="font-bold text-[#f3d58a] truncate">{product?.nameVi || 'Xem Trước 3D'}</span>
        <span className="text-[10px] text-emerald-300 font-mono-tabular shrink-0">3D Live Preview</span>
      </div>
    </div>
  );
};

export const OnlineShopAndBattlePassModal: React.FC<OnlineShopAndBattlePassModalProps> = ({
  open,
  onClose,
  currentUser,
  onOpenAuth,
  onToast,
}) => {
  const [tab, setTab] = useState<'shop' | 'battlepass' | 'inventory' | 'sandbox_history'>('shop');
  const [catFilter, setCatFilter] = useState<'ALL' | ProductCategory>('ALL');
  const [products, setProducts] = useState<CatalogProductView[]>([]);
  const [bpTiers, setBpTiers] = useState<BattlePassTierView[]>([]);
  const [selectedProd, setSelectedProd] = useState<CatalogProductView | null>(null);
  const [wallet, setWallet] = useState<WalletAccountView | null>(null);
  const [bp, setBp] = useState<BattlePassProgressView | null>(null);
  const [vip, setVip] = useState<VipSubscriptionView | null>(null);
  const [inventory, setInventory] = useState<InventoryItemView[]>([]);
  const [ledger, setLedger] = useState<WalletLedgerEntryView[]>([]);
  const [orders, setOrders] = useState<OrderRecordView[]>([]);
  const [platform, setPlatform] = useState<PaymentPlatform>('web_sandbox');
  const [simOutcome, setSimOutcome] = useState<'success' | 'failed' | 'pending_webhook'>('success');
  const [lastIdemKey, setLastIdemKey] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const loadData = async () => {
    try {
      const cat = await CommerceApi.getCatalog();
      setProducts(cat.products);
      setBpTiers(cat.battlePassTiers);
      setSelectedProd((prev) => prev || cat.products[0] || null);
      if (currentUser) {
        const me = await CommerceApi.getMyCommerce();
        setWallet(me.wallet);
        setBp(me.battlePass);
        setVip(me.vip);
        setInventory(me.inventory);
        setLedger(me.ledger);
        setOrders(me.orders);
      }
    } catch {
      // Ignore load error
    }
  };

  useEffect(() => {
    if (!open) return;
    void loadData();
  }, [open, currentUser?.uid]);

  const filteredProducts = useMemo(() => {
    if (catFilter === 'ALL') return products;
    return products.filter((p) => p.category === catFilter);
  }, [products, catFilter]);

  if (!open) return null;

  const handleBuy = async (
    prod: CatalogProductView,
    currencyType: 'coins' | 'gems' | 'sandbox_usd',
    overrideIdemKey?: string,
  ) => {
    if (!currentUser) {
      onOpenAuth();
      onToast('Vui lòng đăng nhập để giao dịch & lưu túi đồ Online.');
      return;
    }
    setBusy(true);
    const idempotencyKey =
      overrideIdemKey || `web_${currentUser.uid}_${prod.id}_${Date.now()}_${Math.floor(Math.random() * 999)}`;
    setLastIdemKey(idempotencyKey);
    try {
      const res = await CommerceApi.createOrder({
        productId: prod.id,
        platform,
        currencyType,
        idempotencyKey,
        simulateOutcome: currencyType === 'sandbox_usd' ? simOutcome : 'success',
      });
      setWallet(res.wallet);
      setInventory(res.inventory);
      setBp(res.battlePass);
      setVip(res.vip);
      await loadData();
      if (res.idempotentReplay) {
        onToast(`Bảo vệ Idempotency hoạt động: Không trừ tiền trùng lặp đơn ${res.order.id}!`);
      } else if (res.order.status === 'pending') {
        onToast(`Đơn ${res.order.id} đang chờ Webhook HMAC-SHA256. Vào tab Sandbox để kích hoạt!`);
      } else {
        onToast(`Giao dịch thành công: ${prod.nameVi}!`);
      }
    } catch (err) {
      await loadData();
      onToast(err instanceof Error ? err.message : 'Giao dịch thất bại (Sandbox simulation).');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5">
      <div className="w-full max-w-6xl max-h-[92vh] flex flex-col rounded-2xl border border-[#c8a55b]/75 bg-[#120e09]/95 text-[#efe6cf] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#8a7243]/45 bg-[#1b150d]">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#f3d58a]" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base sm:text-lg font-bold text-[#f3d58a]">
                  Cửa Hàng 3D, Chiến Lệnh & Ví Online
                </h2>
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-[10px] font-bold">
                  SANDBOX FREE · NON-P2W
                </span>
              </div>
              <p className="text-[11px] text-[#cbb88f]">
                Không bán sức mạnh PK · Server xác thực mọi giao dịch · Ledger chống trừ trùng Idempotency.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {wallet ? (
              <div className="flex items-center gap-3 px-3 py-1.5 rounded-lg border border-[#c8a55b]/50 bg-[#100c08] font-mono-tabular">
                <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
                  <Coins className="w-3.5 h-3.5" /> {wallet.freeCoins.toLocaleString('vi-VN')} Xu
                </span>
                <span className="inline-flex items-center gap-1 text-sky-300 font-bold">
                  <Gem className="w-3.5 h-3.5" /> {wallet.premiumGems.toLocaleString('vi-VN')} Đá Hồn
                </span>
                {vip?.tier === 'vip_eternal_30d' && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-extrabold">
                    VIP 30D
                  </span>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-3 py-1.5 rounded-lg bg-[#c8a55b] text-[#140f09] font-bold"
              >
                Đăng Nhập Để Mở Ví
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15"
              aria-label="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 px-5 py-2.5 border-b border-white/10 bg-[#16110b] text-xs font-bold">
          {(
            [
              { id: 'shop', label: 'Cửa Hàng 3D & Gói Nạp', icon: ShoppingBag },
              { id: 'battlepass', label: 'Battle Pass Mùa 1 & VIP', icon: Crown },
              { id: 'inventory', label: `Túi Đồ Online (${inventory.length})`, icon: Package },
              { id: 'sandbox_history', label: 'Sandbox Payment, Webhook & Sổ Cái', icon: CreditCard },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors ${
                  active
                    ? 'bg-[#c8a55b] text-[#140f09] border-[#f3d58a]'
                    : 'bg-[#1c160f] text-[#cbb88f] border-[#8a7243]/40 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {tab === 'shop' && (
            <div className="grid lg:grid-cols-12 gap-4">
              {/* Left 3D Preview + Sandbox Checkout Settings */}
              <div className="lg:col-span-4 space-y-3">
                <Shop3DPreviewCanvas product={selectedProd} />

                {selectedProd && (
                  <div className="rounded-xl border border-[#8a7243]/45 bg-[#16110c] p-3.5 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#f3d58a]">{selectedProd.nameVi}</span>
                      <span className="uppercase text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-amber-200">
                        {selectedProd.rarity}
                      </span>
                    </div>
                    <p className="text-[#cbb88f] leading-relaxed">{selectedProd.descVi}</p>
                    <div className="rounded bg-emerald-950/40 border border-emerald-500/35 px-2.5 py-1.5 text-[11px] text-emerald-200 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>Cam kết Fair-Play: Không cộng sát thương/HP trong PvP.</span>
                    </div>

                    <div className="space-y-2 pt-1 border-t border-white/10">
                      <div className="text-[11px] text-[#9f8f70] font-bold">Nền Tảng Thanh Toán Sandbox:</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          value={platform}
                          onChange={(e) => setPlatform(e.target.value as PaymentPlatform)}
                          className="rounded border border-[#8a7243]/50 bg-[#0d0a07] px-2 py-1.5 text-white text-[11px]"
                        >
                          <option value="web_sandbox">Web Sandbox (3.5% fee)</option>
                          <option value="steam_microtx">Steam MicroTx (30% fee)</option>
                          <option value="google_play">Google Play (15% fee)</option>
                          <option value="apple_iap">Apple IAP (15% fee)</option>
                        </select>
                        <select
                          value={simOutcome}
                          onChange={(e) => setSimOutcome(e.target.value as 'success' | 'failed' | 'pending_webhook')}
                          className="rounded border border-[#8a7243]/50 bg-[#0d0a07] px-2 py-1.5 text-white text-[11px]"
                        >
                          <option value="success">Giả lập Thành Công</option>
                          <option value="pending_webhook">Chờ Webhook HMAC</option>
                          <option value="failed">Giả lập Thất Bại (402)</option>
                        </select>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {selectedProd.priceCoins !== null && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleBuy(selectedProd, 'coins')}
                            className="flex-1 py-2 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold"
                          >
                            Mua {selectedProd.priceCoins} Xu
                          </button>
                        )}
                        {selectedProd.priceGems !== null && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleBuy(selectedProd, 'gems')}
                            className="flex-1 py-2 px-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold"
                          >
                            Mua {selectedProd.priceGems} Đá
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleBuy(selectedProd, 'sandbox_usd')}
                          className="w-full py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold"
                        >
                          Thanh Toán Sandbox (${(selectedProd.effectiveUsdCents / 100).toFixed(2)} · 0đ thật)
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Catalog Grid */}
              <div className="lg:col-span-8 space-y-3">
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {(
                    [
                      ['ALL', 'Tất Cả'],
                      ['hero_unlock', 'Mở Tướng'],
                      ['skin', 'Trang Phục'],
                      ['weapon_cosmetic', 'Vũ Khí VFX'],
                      ['armor_cosmetic', 'Giáp'],
                      ['emote_vfx', 'Hiệu Ứng'],
                      ['battle_pass', 'Battle Pass'],
                      ['vip_subscription', 'VIP 30 Ngày'],
                      ['dlc', 'DLC PvE'],
                      ['gem_pack', 'Gói Đá Sandbox'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCatFilter(id)}
                      className={`px-2.5 py-1 rounded-md border font-bold ${
                        catFilter === id
                          ? 'bg-[#c8a55b] text-[#140f09] border-[#f3d58a]'
                          : 'bg-[#17120c] text-[#cbb88f] border-[#8a7243]/35'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                  {filteredProducts.map((p) => {
                    const isSelected = selectedProd?.id === p.id;
                    const owned = inventory.some((i) => i.productId === p.id);
                    return (
                      <div
                        key={p.id}
                        onClick={() => setSelectedProd(p)}
                        className={`cursor-pointer rounded-xl border p-3 flex flex-col justify-between gap-2 ${
                          isSelected
                            ? 'border-[#f3d58a] bg-[#2a2013]'
                            : 'border-[#8a7243]/35 bg-[#16110b] hover:border-[#c8a55b]/70'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-bold text-white">{p.nameVi}</span>
                            {p.discountPct > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[10px] font-extrabold shrink-0">
                                -{p.discountPct}%
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#cbb88f] line-clamp-2">{p.descVi}</p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 font-mono-tabular text-[11px]">
                          <div className="flex items-center gap-2">
                            {p.priceCoins !== null && <span className="text-amber-300 font-bold">{p.priceCoins} Xu</span>}
                            {p.priceGems !== null && <span className="text-sky-300 font-bold">{p.priceGems} Đá</span>}
                            <span className="text-emerald-300 font-bold">${(p.effectiveUsdCents / 100).toFixed(2)}</span>
                          </div>
                          {owned ? (
                            <span className="text-emerald-300 font-bold inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Đã Sở Hữu
                            </span>
                          ) : (
                            <span className="text-[#f3d58a]">Xem 3D & Mua →</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'battlepass' && (
            <div className="space-y-4 text-xs">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-[#c8a55b]/50 bg-[#17120c] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-[#f3d58a]">
                      Chiến Lệnh Mùa 1 · Cấp {bp?.level ?? 1}/20 ({bp?.xp ?? 0} XP)
                    </div>
                    <p className="text-[#cbb88f] mt-0.5">
                      Nhận XP tự động khi đấu Boss Co-op, Arena PvP hoặc phòng chơi Online!
                    </p>
                  </div>
                  <div className="font-mono-tabular">
                    {bp?.premiumUnlocked ? (
                      <span className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-bold">
                        ĐÃ MỞ PREMIUM
                      </span>
                    ) : (
                      <span className="px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 font-bold">
                        Nhánh Miễn Phí
                      </span>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-amber-400/50 bg-[#1c150c] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-amber-300 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4" /> Hội Viên Vĩnh Hằng (VIP 30 Ngày)
                    </div>
                    <p className="text-[#cbb88f] mt-0.5">
                      {vip?.tier === 'vip_eternal_30d'
                        ? `Đang kích hoạt đến ${new Date(vip.expiresAt).toLocaleDateString('vi-VN')} (+25% BP XP)`
                        : 'Kích hoạt trong Cửa Hàng để nhận 40 Đá Hồn + 100 Xu mỗi ngày!'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={vip?.tier !== 'vip_eternal_30d'}
                    onClick={() => {
                      void CommerceApi.claimVipDaily()
                        .then((r) => {
                          setVip(r.vip);
                          setWallet(r.wallet);
                          onToast('Đã nhận quà VIP hàng ngày: +100 Xu & +40 Đá Hồn!');
                        })
                        .catch((err) => onToast(err instanceof Error ? err.message : 'Lỗi nhận quà VIP'));
                    }}
                    className="px-3.5 py-2 rounded-lg bg-amber-400 disabled:opacity-40 text-slate-950 font-extrabold"
                  >
                    Nhận Quà VIP Hôm Nay
                  </button>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {bpTiers.map((tier) => {
                  const unlocked = (bp?.level ?? 1) >= tier.level;
                  const freeClaimed = bp?.claimedFreeLevels.includes(tier.level);
                  const premClaimed = bp?.claimedPremiumLevels.includes(tier.level);
                  return (
                    <div
                      key={tier.level}
                      className={`rounded-xl border p-3 space-y-2 ${
                        unlocked ? 'border-[#c8a55b]/60 bg-[#1a140d]' : 'border-white/10 bg-[#120e09] opacity-80'
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span className="text-[#f3d58a]">Mốc Lv.{tier.level}</span>
                        <span className="text-[10px] font-mono-tabular text-[#9f8f70]">{tier.xpRequired} XP</span>
                      </div>
                      <div className="rounded bg-white/5 p-2 space-y-1">
                        <div className="text-[10px] text-[#cbb88f]">Free: {tier.freeReward.label}</div>
                        <button
                          type="button"
                          disabled={!unlocked || Boolean(freeClaimed)}
                          onClick={() => {
                            void CommerceApi.claimBattlePass(tier.level, 'free')
                              .then((r) => {
                                setBp(r.battlePass);
                                setWallet(r.wallet);
                                onToast(`Đã nhận quà Free Lv.${tier.level}!`);
                              })
                              .catch((err) => onToast(err instanceof Error ? err.message : 'Lỗi'));
                          }}
                          className="w-full py-1 rounded bg-emerald-500/80 disabled:opacity-35 text-slate-950 font-bold text-[10px]"
                        >
                          {freeClaimed ? 'Đã Nhận' : 'Nhận Free'}
                        </button>
                      </div>
                      <div className="rounded bg-amber-500/10 border border-amber-400/30 p-2 space-y-1">
                        <div className="text-[10px] text-amber-200">Premium: {tier.premiumReward.label}</div>
                        <button
                          type="button"
                          disabled={!unlocked || !bp?.premiumUnlocked || Boolean(premClaimed)}
                          onClick={() => {
                            void CommerceApi.claimBattlePass(tier.level, 'premium')
                              .then((r) => {
                                setBp(r.battlePass);
                                setWallet(r.wallet);
                                onToast(`Đã nhận quà Premium Lv.${tier.level}!`);
                              })
                              .catch((err) => onToast(err instanceof Error ? err.message : 'Lỗi'));
                          }}
                          className="w-full py-1 rounded bg-amber-400 disabled:opacity-35 text-slate-950 font-bold text-[10px]"
                        >
                          {premClaimed ? 'Đã Nhận' : 'Nhận Premium'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'inventory' && (
            <div className="space-y-3 text-xs">
              {inventory.length === 0 ? (
                <div className="text-center text-[#9f8f70] py-10">
                  Túi đồ Online hiện đang trống. Hãy dùng Xu miễn phí hoặc Sandbox Shop để sở hữu ngoại trang 3D!
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {inventory.map((it) => (
                    <div
                      key={it.id}
                      className="rounded-xl border border-[#8a7243]/45 bg-[#16110c] p-3.5 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-bold text-white">{it.nameVi}</div>
                        <div className="text-[11px] text-[#9f8f70] font-mono-tabular">
                          {it.sku} · {it.category}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          void CommerceApi.equipInventoryItem(it.id)
                            .then((r) => {
                              setInventory(r.inventory);
                              onToast(`Đã trang bị ${it.nameVi}!`);
                            })
                            .catch((err) => onToast(err instanceof Error ? err.message : 'Lỗi'));
                        }}
                        className={`px-3 py-1.5 rounded-lg font-bold ${
                          it.equipped
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-[#c8a55b] hover:bg-[#e1bd6e] text-[#140f09]'
                        }`}
                      >
                        {it.equipped ? 'Đang Mặc' : 'Trang Bị'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'sandbox_history' && (
            <div className="grid lg:grid-cols-2 gap-4 text-xs">
              <div className="rounded-xl border border-[#8a7243]/45 bg-[#15110b] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
                    <CreditCard className="w-4 h-4" /> Đơn Hàng & Kiểm Thử Webhook / Refund ({orders.length})
                  </h3>
                  {lastIdemKey && selectedProd && (
                    <button
                      type="button"
                      onClick={() => void handleBuy(selectedProd, 'sandbox_usd', lastIdemKey)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-sky-400/50 bg-sky-950/50 text-sky-200 font-bold text-[11px]"
                      title="Gửi lại đúng Idempotency Key vừa rồi để kiểm tra Server không trừ trùng"
                    >
                      <RefreshCw className="w-3 h-3" /> Test Replay Idempotency
                    </button>
                  )}
                </div>

                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {orders.map((o) => (
                    <div key={o.id} className="rounded-lg border border-white/10 bg-[#0e0b08] p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-white">{o.productName}</span>
                        <span
                          className={`uppercase font-mono-tabular text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            o.status === 'paid'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : o.status === 'pending'
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          {o.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#cbb88f] font-mono-tabular">
                        {o.platform} · Gross ${(o.grossAmountUsdCents / 100).toFixed(2)} · Net $
                        {(o.netAmountUsdCents / 100).toFixed(2)}
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {o.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => {
                              void CommerceApi.triggerSandboxWebhook(o.id)
                                .then((r) => {
                                  setWallet(r.wallet);
                                  void loadData();
                                  onToast(`Webhook HMAC-SHA256 xác thực (${r.signaturePreview})!`);
                                })
                                .catch((err) => onToast(err instanceof Error ? err.message : 'Lỗi Webhook'));
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-500 text-slate-950 font-bold text-[11px]"
                          >
                            <Webhook className="w-3 h-3" /> Gửi Webhook HMAC-SHA256
                          </button>
                        )}
                        {o.status === 'paid' && o.sandboxMode && (
                          <button
                            type="button"
                            onClick={() => {
                              void CommerceApi.refundOrder(o.id, 'Kiểm thử hoàn tiền & thu hồi vật phẩm Sandbox')
                                .then((r) => {
                                  setWallet(r.wallet);
                                  void loadData();
                                  onToast(`Đã hoàn tiền & thu hồi đơn ${o.id}!`);
                                })
                                .catch((err) => onToast(err instanceof Error ? err.message : 'Lỗi Refund'));
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-rose-400/50 bg-rose-950/60 text-rose-200 font-bold text-[11px]"
                          >
                            <RotateCcw className="w-3 h-3" /> Test Hoàn Tiền & Clawback
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[#8a7243]/45 bg-[#15110b] p-4 space-y-3">
                <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
                  <History className="w-4 h-4" /> Sổ Cái Biến Động Số Dư (Append-Only Wallet Ledger)
                </h3>
                <div className="space-y-1.5 max-h-72 overflow-y-auto font-mono-tabular text-[11px]">
                  {ledger.map((l) => (
                    <div key={l.id} className="rounded border border-white/10 bg-[#0e0b08] px-3 py-2 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-white font-sans font-semibold">{l.note}</div>
                        <div className="text-[10px] text-[#9f8f70]">{l.kind} · {new Date(l.createdAt).toLocaleString('vi-VN')}</div>
                      </div>
                      <div className="text-right shrink-0">
                        {l.deltaCoins !== 0 && (
                          <div className={l.deltaCoins > 0 ? 'text-emerald-300' : 'text-rose-300'}>
                            {l.deltaCoins > 0 ? '+' : ''}{l.deltaCoins} Xu
                          </div>
                        )}
                        {l.deltaGems !== 0 && (
                          <div className={l.deltaGems > 0 ? 'text-sky-300' : 'text-rose-300'}>
                            {l.deltaGems > 0 ? '+' : ''}{l.deltaGems} Đá
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
