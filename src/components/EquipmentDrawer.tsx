import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Crown, Search, Shield, Sparkles, Sword, X } from 'lucide-react';
import {
  OUTFIT_CATALOG,
  OutfitCatalogItem,
  WEAPON_CATALOG,
  WEAPON_FAMILY_CATEGORIES,
  WeaponCatalogItem,
  WeaponFamilyCategory,
} from '../engine/EquipmentDatabase';
import { EVOLUTION_TIERS, EvolutionTier } from '../engine/EvolutionDatabase';
import { HeroAppearance, InventoryItem } from '../types/game';

interface EquipmentDrawerProps {
  open: boolean;
  onClose: () => void;
  appearance: HeroAppearance;
  inventory: InventoryItem[];
  equippedWeaponId: string;
  equippedWeaponLevel?: number;
  equippedOutfitId: string;
  playerEvolutionTier: EvolutionTier;
  gold: number;
  rpgEssence: number;
  onEquipItem: (item: InventoryItem) => void;
  onUseConsumable: (item: InventoryItem) => void;
  onUpdateAppearance: (patch: Partial<HeroAppearance>) => void;
  onEquipVisualWeapon: (weapon: WeaponCatalogItem) => void;
  onUpgradeEquippedWeapon?: () => void;
  onEquipVisualOutfit: (outfit: OutfitCatalogItem) => void;
  onUpgradeEvolution: () => void;
}

const COLOR_SWATCHES = ['#2563eb', '#dc2626', '#059669', '#7c3aed', '#d97706', '#e2e8f0', '#334155'];
const ACCENT_SWATCHES = ['#38bdf8', '#f59e0b', '#f43f5e', '#a855f7', '#22c55e', '#fde047'];
const WEAPONS_PER_PAGE = 20;

export const EquipmentDrawer: React.FC<EquipmentDrawerProps> = ({
  open,
  onClose,
  appearance,
  inventory,
  equippedWeaponId,
  equippedWeaponLevel = 1,
  equippedOutfitId,
  playerEvolutionTier,
  gold,
  rpgEssence,
  onEquipItem,
  onUseConsumable,
  onUpdateAppearance,
  onEquipVisualWeapon,
  onUpgradeEquippedWeapon,
  onEquipVisualOutfit,
  onUpgradeEvolution,
}) => {
  const [drawerTab, setDrawerTab] = useState<'weapons' | 'outfits' | 'evolution' | 'bag'>('weapons');
  const [weaponSearch, setWeaponSearch] = useState('');
  const [weaponCategory, setWeaponCategory] = useState<'all' | WeaponFamilyCategory>('all');
  const [weaponRarity, setWeaponRarity] = useState<'all' | WeaponCatalogItem['rarity']>('all');
  const [flyingOnly, setFlyingOnly] = useState(false);
  const [weaponSort, setWeaponSort] = useState<'catalog' | 'atk' | 'size'>('catalog');
  const [weaponPage, setWeaponPage] = useState(0);

  const filteredWeapons = useMemo(() => {
    const q = weaponSearch.trim().toLowerCase();
    const list = WEAPON_CATALOG.filter((w) => {
      if (weaponCategory !== 'all' && w.categoryVi !== weaponCategory) return false;
      if (weaponRarity !== 'all' && w.rarity !== weaponRarity) return false;
      if (flyingOnly && !w.isFlyingWeapon) return false;
      if (q) {
        const hay = `${w.weaponCode} ${w.nameVi} ${w.weaponSubTypeVi} ${w.categoryVi} ${w.specialSkill}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (weaponSort === 'atk') {
      return [...list].sort((a, b) => b.atkBonus - a.atkBonus);
    }
    if (weaponSort === 'size') {
      return [...list].sort((a, b) => b.scaleMultiplier - a.scaleMultiplier || b.lengthMeters - a.lengthMeters);
    }
    return list;
  }, [weaponSearch, weaponCategory, weaponRarity, flyingOnly, weaponSort]);

  const totalWeaponPages = Math.max(1, Math.ceil(filteredWeapons.length / WEAPONS_PER_PAGE));
  const safePage = Math.min(weaponPage, totalWeaponPages - 1);
  const pageWeapons = useMemo(
    () => filteredWeapons.slice(safePage * WEAPONS_PER_PAGE, (safePage + 1) * WEAPONS_PER_PAGE),
    [filteredWeapons, safePage],
  );

  if (!open) return null;

  const rarityColor = (rarity: InventoryItem['rarity'] | WeaponCatalogItem['rarity']) => {
    switch (rarity) {
      case 'mythic':
        return 'text-rose-400';
      case 'legendary':
        return 'text-amber-400';
      case 'epic':
        return 'text-purple-400';
      case 'rare':
        return 'text-sky-400';
      default:
        return 'text-slate-400';
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-4xl max-h-[86vh] flex flex-col rounded-xl border border-white/15 bg-[#101520] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Kho Thần Binh {WEAPON_CATALOG.length} Vũ Khí Cực Đại · 8 Giáp · 7 Tiến Hóa
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              500 vũ khí khổng lồ tạo hình đa khối 3D phát sáng, thay đổi trực tiếp trên tay nhân vật
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Đóng kho đồ"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2 px-6 py-2.5 border-b border-white/10 bg-[#141a27]">
          <button
            onClick={() => setDrawerTab('weapons')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              drawerTab === 'weapons' ? 'bg-sky-500 text-slate-950' : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            {WEAPON_CATALOG.length} Vũ Khí Cực Đại
          </button>
          <button
            onClick={() => setDrawerTab('outfits')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              drawerTab === 'outfits' ? 'bg-amber-400 text-slate-950' : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            8 Phong Cách Trang Phục
          </button>
          <button
            onClick={() => setDrawerTab('evolution')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              drawerTab === 'evolution' ? 'bg-purple-500 text-white' : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            7 Cấp Tiến Hóa (Cấp {playerEvolutionTier})
          </button>
          <button
            onClick={() => setDrawerTab('bag')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              drawerTab === 'bag' ? 'bg-emerald-500 text-slate-950' : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            Túi Đồ &amp; Dược Phẩm ({inventory.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Quick Customization Bar */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 rounded-lg border border-white/10 bg-[#151c2b]">
            <div>
              <span className="text-xs font-medium text-slate-300 block mb-2">Màu Giáp Chính</span>
              <div className="flex flex-wrap gap-2">
                {COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    onClick={() => onUpdateAppearance({ primaryColor: hex })}
                    className={`w-6 h-6 rounded-md border transition-transform ${
                      appearance.primaryColor === hex ? 'border-white scale-110' : 'border-white/20'
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={`Chọn màu giáp ${hex}`}
                  />
                ))}
              </div>
            </div>

            <div>
              <span className="text-xs font-medium text-slate-300 block mb-2">Màu Viền & Cổ Ngữ</span>
              <div className="flex flex-wrap gap-2">
                {ACCENT_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    onClick={() => onUpdateAppearance({ accentColor: hex })}
                    className={`w-6 h-6 rounded-md border transition-transform ${
                      appearance.accentColor === hex ? 'border-white scale-110' : 'border-white/20'
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={`Chọn màu cổ ngữ ${hex}`}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-between">
              <span className="text-xs font-medium text-slate-300 block mb-2">Áo Choàng & Giày</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onUpdateAppearance({ capeEnabled: !appearance.capeEnabled })}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap ${
                    appearance.capeEnabled
                      ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                      : 'bg-white/5 border-white/10 text-slate-400'
                  }`}
                >
                  Áo Choàng: {appearance.capeEnabled ? 'Bật' : 'Tắt'}
                </button>
                <button
                  onClick={() =>
                    onUpdateAppearance({
                      boots:
                        appearance.boots === 'plate'
                          ? 'arcane'
                          : appearance.boots === 'arcane'
                            ? 'strider'
                            : 'plate',
                    })
                  }
                  className="px-3 py-1.5 rounded-md text-xs font-medium bg-white/5 border border-white/10 text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  Giày: {appearance.boots}
                </button>
              </div>
            </div>
          </div>

          {drawerTab === 'weapons' && (
            <div className="space-y-4">
              {/* Search & Filter Toolbar */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 p-3 rounded-lg border border-white/10 bg-[#141a27]">
                <div className="relative md:col-span-2">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={weaponSearch}
                    onChange={(e) => {
                      setWeaponSearch(e.target.value);
                      setWeaponPage(0);
                    }}
                    placeholder="Tìm mã WEAPON_001..500, tên vũ khí hoặc tuyệt kỹ..."
                    className="w-full pl-8 pr-3 py-1.5 rounded bg-[#0c111b] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                  />
                </div>
                <select
                  value={weaponCategory}
                  onChange={(e) => {
                    setWeaponCategory(e.target.value as 'all' | WeaponFamilyCategory);
                    setWeaponPage(0);
                  }}
                  className="px-2.5 py-1.5 rounded bg-[#0c111b] border border-white/10 text-xs text-slate-200 focus:outline-none focus:border-sky-400"
                >
                  <option value="all">Tất cả 10 nhóm vũ khí (A–J)</option>
                  {WEAPON_FAMILY_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <select
                    value={weaponRarity}
                    onChange={(e) => {
                      setWeaponRarity(e.target.value as 'all' | WeaponCatalogItem['rarity']);
                      setWeaponPage(0);
                    }}
                    className="flex-1 px-2 py-1.5 rounded bg-[#0c111b] border border-white/10 text-xs text-slate-200 focus:outline-none"
                  >
                    <option value="all">Mọi phẩm chất</option>
                    <option value="mythic">Mythic</option>
                    <option value="legendary">Legendary</option>
                    <option value="epic">Epic</option>
                    <option value="rare">Rare</option>
                    <option value="common">Common</option>
                  </select>
                  <select
                    value={weaponSort}
                    onChange={(e) => setWeaponSort(e.target.value as 'catalog' | 'atk' | 'size')}
                    className="px-2 py-1.5 rounded bg-[#0c111b] border border-white/10 text-xs text-slate-200 focus:outline-none"
                  >
                    <option value="catalog">Thứ tự</option>
                    <option value="atk">ATK cao</option>
                    <option value="size">To nhất</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <div className="flex items-center gap-3">
                  <span>
                    Tìm thấy <strong className="text-sky-300">{filteredWeapons.length}</strong> / {WEAPON_CATALOG.length} thần binh
                  </span>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-amber-300 font-medium">
                    <input
                      type="checkbox"
                      checked={flyingOnly}
                      onChange={(e) => {
                        setFlyingOnly(e.target.checked);
                        setWeaponPage(0);
                      }}
                      className="rounded border-white/20 bg-[#0c111b]"
                    />
                    Chỉ Vũ Khí Bay / Truy Đuổi
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setWeaponPage((p) => Math.max(0, p - 1))}
                    disabled={safePage === 0}
                    className="p-1 rounded bg-white/5 hover:bg-white/10 disabled:opacity-35 text-slate-200"
                    aria-label="Trang trước"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="font-mono-tabular text-slate-200">
                    Trang {safePage + 1}/{totalWeaponPages}
                  </span>
                  <button
                    onClick={() => setWeaponPage((p) => Math.min(totalWeaponPages - 1, p + 1))}
                    disabled={safePage >= totalWeaponPages - 1}
                    className="p-1 rounded bg-white/5 hover:bg-white/10 disabled:opacity-35 text-slate-200"
                    aria-label="Trang sau"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {pageWeapons.map((w) => {
                  const eq = w.id === equippedWeaponId;
                  return (
                    <div
                      key={w.id}
                      className={`p-4 rounded-lg border flex flex-col justify-between gap-2 ${
                        eq ? 'border-sky-400 bg-sky-500/10' : 'border-white/10 bg-[#141a27]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-[10px] font-mono-tabular text-amber-300 shrink-0">
                              {w.weaponCode}
                            </span>
                            <span className="text-sm font-semibold text-white truncate">{w.nameVi}</span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] font-mono-tabular text-emerald-300">
                              {w.lengthMeters}m · {w.weightKg}kg
                            </span>
                            <span className={`text-[10px] font-bold uppercase ${rarityColor(w.rarity)}`}>
                              {w.rarity}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-1">
                          <span className="text-[11px] text-sky-300 truncate">
                            {w.weaponSubTypeVi} · {w.combatStyleLabelVi}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {w.isFlyingWeapon && (
                              <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-[9px] font-bold text-cyan-200">
                                BAY TRUY ĐUỔI
                              </span>
                            )}
                            <span className="w-2.5 h-2.5 rounded-sm border border-white/25" style={{ backgroundColor: w.primaryColor }} />
                            <span className="w-2.5 h-2.5 rounded-sm border border-white/25" style={{ backgroundColor: w.accentColor }} />
                          </div>
                        </div>
                        <p className="text-[11px] text-amber-200/90 mt-1">Tuyệt kỹ: {w.specialSkill} · {w.movementSynergyVi}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Mạnh: {w.strengthsVi} · Yếu: {w.weaknessesVi}
                        </p>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs font-mono-tabular gap-2">
                        <span className="text-slate-300 truncate">
                          +{w.atkBonus} ATK · Spd {w.attackSpeed} · {w.attackRange}m
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {eq && onUpgradeEquippedWeapon && equippedWeaponLevel < 10 && (
                            <button
                              onClick={onUpgradeEquippedWeapon}
                              className="px-2 py-1 rounded text-[11px] font-bold bg-amber-500 hover:bg-amber-400 text-slate-950"
                            >
                              Rèn Lv.{equippedWeaponLevel + 1}
                            </button>
                          )}
                          <button
                            onClick={() => onEquipVisualWeapon(w)}
                            disabled={eq}
                            className={`px-3 py-1 rounded text-xs font-semibold ${
                              eq ? 'bg-sky-500/20 text-sky-300' : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                            }`}
                          >
                            {eq ? `Đang Cầm (Lv.${equippedWeaponLevel})` : 'Trang Bị 3D'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {drawerTab === 'outfits' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {OUTFIT_CATALOG.map((o) => {
                const eq = o.styleId === equippedOutfitId;
                return (
                  <div
                    key={o.id}
                    className={`p-4 rounded-lg border flex flex-col justify-between gap-2 ${
                      eq ? 'border-amber-400 bg-amber-500/10' : 'border-white/10 bg-[#141a27]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-white">{o.nameVi}</span>
                        <span
                          className="w-4 h-4 rounded-full border border-white/30"
                          style={{ backgroundColor: o.accentColor }}
                        />
                      </div>
                      <p className="text-xs text-slate-400 mt-1">{o.descriptionVi}</p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs font-mono-tabular">
                      <span className="text-slate-300">
                        +{o.hpBonus} HP · +{o.defBonus} DEF
                      </span>
                      <button
                        onClick={() => onEquipVisualOutfit(o)}
                        disabled={eq}
                        className={`px-3 py-1 rounded text-xs font-semibold ${
                          eq ? 'bg-amber-500/20 text-amber-300' : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                        }`}
                      >
                        {eq ? 'Đang Mặc' : 'Thay Giáp 3D'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {drawerTab === 'evolution' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-purple-400/40 bg-purple-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-white flex items-center gap-1.5">
                    <Crown className="w-4 h-4 text-amber-400" />
                    Hệ Thống Tiến Hóa 7 Cấp — Hiện Tại: Cấp {playerEvolutionTier}/7
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5 font-mono-tabular">
                    Tài nguyên: {gold.toLocaleString('vi-VN')} Vàng · {rpgEssence} Tinh Hoa Thần Thú
                  </div>
                </div>
                {playerEvolutionTier < 7 && (
                  <button
                    onClick={onUpgradeEvolution}
                    disabled={
                      gold < EVOLUTION_TIERS[playerEvolutionTier].goldCost ||
                      rpgEssence < EVOLUTION_TIERS[playerEvolutionTier].essenceCost
                    }
                    className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 text-xs font-bold"
                  >
                    Đột Phá Lên Cấp {playerEvolutionTier + 1} ({EVOLUTION_TIERS[playerEvolutionTier].goldCost}V ·{' '}
                    {EVOLUTION_TIERS[playerEvolutionTier].essenceCost}TH)
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {EVOLUTION_TIERS.map((evo) => {
                  const unlocked = evo.tier <= playerEvolutionTier;
                  return (
                    <div
                      key={evo.tier}
                      className={`p-3.5 rounded-lg border ${
                        evo.tier === playerEvolutionTier
                          ? 'border-amber-400 bg-amber-500/10'
                          : unlocked
                            ? 'border-emerald-500/40 bg-emerald-500/5'
                            : 'border-white/10 bg-[#141a27]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span style={{ color: evo.badgeColor }}>
                          Cấp {evo.tier}: {evo.nameVi}
                        </span>
                        <span className="font-mono-tabular text-slate-300">
                          x{evo.statMultiplier} Chỉ Số · +{Math.round(evo.skillPowerBonus * 100)}% Skill
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 mt-1">{evo.summaryVi}</p>
                      <div className="text-[10px] text-amber-300 mt-1">{evo.unlockedFeatureVi}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {drawerTab === 'bag' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {inventory.map((item) => (
                <div
                  key={item.id}
                  className={`p-4 rounded-lg border transition-colors flex flex-col justify-between gap-3 ${
                    item.equipped
                      ? 'border-amber-400/50 bg-amber-500/10'
                      : 'border-white/10 bg-[#141a27] hover:border-white/20'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {item.category === 'weapon' ? (
                          <Sword className="w-4 h-4 text-sky-400 shrink-0" />
                        ) : item.category === 'consumable' ? (
                          <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <Shield className="w-4 h-4 text-amber-400 shrink-0" />
                        )}
                        <h3 className="text-sm font-semibold text-white">{item.name}</h3>
                      </div>
                      <span className={`text-xs font-medium capitalize ${rarityColor(item.rarity)}`}>
                        {item.rarity}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{item.description}</p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-white/10">
                    <div className="text-xs text-slate-300 font-mono-tabular">
                      {item.statBonus} {item.quantity > 1 ? `· SL: ${item.quantity}` : ''}
                    </div>
                    {item.category === 'consumable' ? (
                      <button
                        disabled={item.quantity <= 0}
                        onClick={() => onUseConsumable(item)}
                        className="px-3 py-1.5 rounded-md text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white transition-colors whitespace-nowrap"
                      >
                        Sử Dụng
                      </button>
                    ) : (
                      <button
                        onClick={() => onEquipItem(item)}
                        disabled={item.equipped}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                          item.equipped
                            ? 'bg-amber-500/20 text-amber-300 cursor-default'
                            : 'bg-sky-600 hover:bg-sky-500 text-white'
                        }`}
                      >
                        {item.equipped ? 'Đang Trang Bị' : 'Trang Bị'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
