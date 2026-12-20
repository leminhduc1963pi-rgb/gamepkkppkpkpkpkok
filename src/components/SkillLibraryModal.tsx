import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpCircle,
  CheckCircle2,
  Flame,
  Layers,
  Search,
  Sparkles,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  CATEGORY9_META,
  ELEMENT_PALETTE,
  SkillCategory9,
  SkillElement,
  SkillRarity,
  SkillRegistry,
} from '../engine/SkillCore';
import { getCharacterSkills, SKILL_GROUPS, SkillConfig } from '../engine/SkillDatabase';
import { SkillGroupKey } from '../types/game';

interface SkillLibraryModalProps {
  open: boolean;
  activeCharacterId: string;
  activeSkillGroup: SkillGroupKey;
  playerGold: number;
  onClose: () => void;
  onCastSkill: (slot: number) => void;
  onUpgradeSkill: (skillId: string) => void;
  onEquipQuickSlot: (groupKey: SkillGroupKey, quickIndex: number, skillSlot: number) => void;
}

const RARITY_LABEL: Record<SkillRarity, { label: string; cls: string }> = {
  common: { label: 'Thường', cls: 'bg-slate-600/40 text-slate-200 border-slate-400/40' },
  rare: { label: 'Hiếm', cls: 'bg-sky-500/25 text-sky-200 border-sky-400/50' },
  epic: { label: 'Sử Thi', cls: 'bg-purple-500/25 text-purple-200 border-purple-400/50' },
  legendary: { label: 'Truyền Thuyết', cls: 'bg-amber-500/25 text-amber-200 border-amber-400/60' },
  mythic: { label: 'Thần Thoại', cls: 'bg-rose-500/30 text-rose-200 border-rose-400/70' },
};

const PAGE_SIZE = 40;

export function SkillLibraryModal({
  open,
  activeCharacterId,
  activeSkillGroup,
  playerGold,
  onClose,
  onCastSkill,
  onUpgradeSkill,
  onEquipQuickSlot,
}: SkillLibraryModalProps) {
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState<SkillCategory9 | 'all'>('all');
  const [elemFilter, setElemFilter] = useState<SkillElement | 'all'>('all');
  const [rarityFilter, setRarityFilter] = useState<SkillRarity | 'all'>('all');
  const [onlyRanged, setOnlyRanged] = useState(false);
  const [page, setPage] = useState(0);
  const [selectedSlot, setSelectedSlot] = useState<number>(151);
  const [bindGroup, setBindGroup] = useState<SkillGroupKey>(activeSkillGroup);
  const [, setUpgradeBump] = useState(0);

  useEffect(() => {
    if (open) setBindGroup(activeSkillGroup);
  }, [open, activeSkillGroup]);

  const allSkills = useMemo(
    () => getCharacterSkills(activeCharacterId),
    [activeCharacterId],
  );

  const catCounts = useMemo(() => SkillRegistry.getCountsByCategory(), []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allSkills.filter((sk) => {
      if (catFilter !== 'all' && sk.category9 !== catFilter) return false;
      if (elemFilter !== 'all' && sk.element !== elemFilter) return false;
      if (rarityFilter !== 'all' && sk.rarity !== rarityFilter) return false;
      if (onlyRanged && !(sk.slot > 220 || sk.projectileSpeed > 0 || sk.castRange >= 12)) return false;
      if (!q) return true;
      return (
        sk.name.toLowerCase().includes(q) ||
        sk.archetypeName.toLowerCase().includes(q) ||
        sk.skillId.toLowerCase().includes(q) ||
        sk.definition.description.toLowerCase().includes(q) ||
        String(sk.slot) === q
      );
    });
  }, [allSkills, catFilter, elemFilter, rarityFilter, onlyRanged, query]);

  useEffect(() => {
    setPage(0);
  }, [catFilter, elemFilter, rarityFilter, onlyRanged, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageItems = useMemo(
    () => filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE),
    [filtered, safePage],
  );

  const inspected: SkillConfig = useMemo(
    () => allSkills.find((s) => s.slot === selectedSlot) || filtered[0] || allSkills[0],
    [allSkills, filtered, selectedSlot],
  );

  if (!open || !inspected) return null;

  const def = inspected.definition;
  const upState = SkillRegistry.getUpgradeState(inspected.skillId);
  const upgradeCost = upState.level * 45;
  const dmgScale = SkillRegistry.getLevelDamageScale(inspected.skillId);
  const radScale = SkillRegistry.getLevelRadiusScale(inspected.skillId);
  const cdScale = SkillRegistry.getLevelCooldownScale(inspected.skillId);
  const rarityMeta = RARITY_LABEL[inspected.rarity];
  const elemMeta = ELEMENT_PALETTE[inspected.element];
  const catMeta = CATEGORY9_META[inspected.category9];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 sm:p-4">
      <div className="w-full max-w-6xl max-h-[90vh] flex flex-col rounded-2xl border border-[#c8a55b]/60 bg-[#0d121e] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3 bg-[#131a2b]">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-amber-300" />
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-[#f3d58a]">
                Thư Viện {allSkills.length} Tuyệt Kỹ AAA · Cinematic VFX Engine
              </h2>
              <p className="text-[11px] text-slate-400">
                9 Hệ Phái Chiến Đấu · 12 Nguyên Tố · Shader GLSL Đa Tầng · 30 Tuyệt Kỹ Tối Thượng 9 Giai Đoạn
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/40 font-mono-tabular text-xs font-bold text-amber-200">
              {playerGold} Vàng
            </span>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300"
              aria-label="Đóng thư viện kỹ năng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
          {/* Left: Search, 9 Categories, 12 Elements, 5 Rarities, Skill Grid */}
          <div className="lg:col-span-7 flex flex-col border-b lg:border-b-0 lg:border-r border-white/10 min-h-0">
            <div className="p-3 border-b border-white/10 space-y-2 bg-[#101726]">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={`Tìm tên chiêu, mã SK-..., hoặc số thứ tự (1..${allSkills.length})...`}
                    className="w-full rounded-lg border border-white/10 bg-[#0a0f1a] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>
                <select
                  value={elemFilter}
                  onChange={(e) => setElemFilter(e.target.value as SkillElement | 'all')}
                  className="rounded-lg border border-white/10 bg-[#0a0f1a] px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-sky-400"
                >
                  <option value="all">Tất cả 12 Nguyên tố</option>
                  {(Object.keys(ELEMENT_PALETTE) as SkillElement[]).map((el) => (
                    <option key={el} value={el}>
                      Nguyên tố: {ELEMENT_PALETTE[el].label}
                    </option>
                  ))}
                </select>
                <select
                  value={rarityFilter}
                  onChange={(e) => setRarityFilter(e.target.value as SkillRarity | 'all')}
                  className="rounded-lg border border-white/10 bg-[#0a0f1a] px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-amber-400"
                >
                  <option value="all">Mọi Phẩm Chất</option>
                  {(Object.keys(RARITY_LABEL) as SkillRarity[]).map((r) => (
                    <option key={r} value={r}>
                      {RARITY_LABEL[r].label}
                    </option>
                  ))}
                </select>
              </div>

              {/* 9 Categories */}
              <div className="flex flex-wrap gap-1">
                <button
                  onClick={() => setCatFilter('all')}
                  className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                    catFilter === 'all'
                      ? 'bg-[#c8a55b] text-slate-950'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  Tất cả ({allSkills.length})
                </button>
                {(Object.keys(CATEGORY9_META) as SkillCategory9[]).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCatFilter(cat)}
                    className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                      catFilter === cat
                        ? 'bg-sky-500 text-slate-950 font-bold'
                        : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {CATEGORY9_META[cat].shortLabel} ({catCounts[cat] || 0})
                  </button>
                ))}
                <button
                  onClick={() => setOnlyRanged((v) => !v)}
                  className={`px-2 py-1 rounded text-[11px] font-bold border transition-colors ${
                    onlyRanged
                      ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                      : 'bg-white/5 text-emerald-300 border-emerald-400/40 hover:bg-white/10'
                  }`}
                >
                  Chưởng Tầm Xa 10–22m ({allSkills.filter((s) => s.slot > 220 || s.projectileSpeed > 0 || s.castRange >= 12).length})
                </button>
              </div>
            </div>

            {/* Skill Cards */}
            <div className="flex-1 overflow-y-auto p-3 grid grid-cols-1 sm:grid-cols-2 gap-2 content-start">
              {pageItems.map((sk) => {
                const selected = sk.slot === inspected.slot;
                const lv = SkillRegistry.getUpgradeState(sk.skillId).level;
                const rm = RARITY_LABEL[sk.rarity];
                const em = ELEMENT_PALETTE[sk.element];
                return (
                  <div
                    key={sk.skillId}
                    onClick={() => setSelectedSlot(sk.slot)}
                    className={`cursor-pointer rounded-xl border p-2.5 transition-colors ${
                      selected
                        ? 'border-amber-400 bg-amber-500/10'
                        : 'border-white/10 bg-[#131a2b] hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: `#${em.edge.toString(16).padStart(6, '0')}` }}
                          />
                          <span className="text-xs font-bold text-white truncate">
                            #{sk.slot} · {sk.archetypeName}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 truncate mt-0.5 font-mono-tabular">
                          {sk.skillId} · {CATEGORY9_META[sk.category9].shortLabel} · {em.label}
                        </div>
                      </div>
                      <span className={`px-1.5 py-0.5 rounded border text-[9px] font-bold shrink-0 ${rm.cls}`}>
                        Lv.{lv}
                      </span>
                    </div>

                    <div className="mt-2 flex items-center justify-between text-[10px] font-mono-tabular">
                      <span className="text-amber-300">
                        x{sk.damageMultiplier} DMG · Tầm {sk.castRange}m · R{sk.hitboxRadius}m
                      </span>
                      <div className="flex items-center gap-1">
                        {sk.definition.vfx.isNineStageUltimate && (
                          <span className="px-1 rounded bg-rose-500/25 text-rose-200 text-[9px] font-bold">
                            9-STAGE
                          </span>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onCastSkill(sk.slot);
                            onClose();
                          }}
                          className="px-2 py-0.5 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-[10px]"
                        >
                          Thi Triển
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination */}
            <div className="px-3 py-2 border-t border-white/10 bg-[#101726] flex items-center justify-between text-xs text-slate-300">
              <span className="font-mono-tabular">
                {filtered.length} kỹ năng · Trang {safePage + 1}/{totalPages}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  disabled={safePage === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 disabled:opacity-40"
                >
                  Trước
                </button>
                <button
                  disabled={safePage >= totalPages - 1}
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 disabled:opacity-40"
                >
                  Sau
                </button>
              </div>
            </div>
          </div>

          {/* Right: 23-Field Skill Inspector, Upgrade & Quickbar Binding */}
          <div className="lg:col-span-5 flex flex-col min-h-0 bg-[#0a0f1a] overflow-y-auto p-4 space-y-3">
            <div className="rounded-xl border border-white/10 bg-[#131a2b] p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono-tabular text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-200">
                      {inspected.skillId}
                    </span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded border font-bold ${rarityMeta.cls}`}>
                      {rarityMeta.label}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-semibold">
                      <CheckCircle2 className="w-3 h-3" /> {def.status}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-[#f3d58a] mt-1.5">
                    #{inspected.slot}. {inspected.name}
                  </h3>
                  <div className="text-xs text-sky-300 mt-0.5">
                    {catMeta.label} · Hệ {elemMeta.label} · Cấp {upState.level}/10
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-300 mt-2 leading-relaxed">{def.description}</p>

              {/* Combat Stats */}
              <div className="mt-3 grid grid-cols-3 gap-2 text-center font-mono-tabular">
                <StatBox
                  label="Sát thương"
                  value={`x${(inspected.damageMultiplier * dmgScale).toFixed(2)}`}
                  color="text-amber-300"
                />
                <StatBox
                  label="Bán kính"
                  value={`${(inspected.hitboxRadius * radScale).toFixed(1)}m`}
                  color="text-sky-300"
                />
                <StatBox
                  label="Hồi chiêu"
                  value={`${(inspected.cooldown * cdScale).toFixed(1)}s`}
                  color="text-emerald-300"
                />
                <StatBox label="Nội lực" value={`${inspected.mpCost} MP`} color="text-cyan-300" />
                <StatBox label="Tầm đánh" value={`${inspected.castRange}m`} color="text-purple-300" />
                <StatBox label="Đẩy lùi" value={`${inspected.knockback}m`} color="text-rose-300" />
              </div>
            </div>

            {/* Multi-Layer Shader & VFX Pipeline */}
            <div className="rounded-xl border border-white/10 bg-[#131a2b] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-[#f3d58a]">
                <span className="inline-flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-sky-400" /> Kiến Trúc Shader &amp; VFX Đa Tầng
                </span>
                <span className="font-mono-tabular text-[10px] text-sky-300">
                  {def.vfx.pattern} · {def.vfx.shaderType}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                <VfxPhaseRow label="1. Thi triển" value={def.vfx.castingVfx} />
                <VfxPhaseRow label="2. Tụ lực" value={def.vfx.chargingVfx} />
                <VfxPhaseRow label="3. Chiêu chính" value={def.vfx.mainVfx} />
                <VfxPhaseRow label="4. Va chạm" value={def.vfx.impactVfx} />
                <VfxPhaseRow label="5. Tầng phụ" value={def.vfx.secondaryVfx} />
                <VfxPhaseRow label="6. Tan biến" value={def.vfx.dissipationVfx} />
              </div>

              <div className="flex flex-wrap gap-1 pt-1 text-[10px]">
                {def.vfx.isNineStageUltimate && (
                  <span className="px-1.5 py-0.5 rounded bg-rose-500/25 border border-rose-400/50 text-rose-200 font-bold">
                    9-Giai Đoạn Điện Ảnh
                  </span>
                )}
                {def.vfx.hasEnergyCore && (
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-200">Lõi Năng Lượng GLSL</span>
                )}
                {def.vfx.hasEnergyDome && (
                  <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-200">Vòm Năng Lượng</span>
                )}
                {def.vfx.hasOrbitalArcs && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200">Vòng Quỹ Đạo 3D</span>
                )}
                {def.vfx.hasGroundCrack && (
                  <span className="px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-200">Nứt Địa Hình</span>
                )}
                <span className="px-1.5 py-0.5 rounded bg-white/5 text-slate-300 font-mono-tabular">
                  {def.vfx.particleCount} hạt · Budget {def.performance.budgetCost}/10 · LOD {def.performance.lodDistance}m
                </span>
              </div>

              <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-white/10">
                <span className="inline-flex items-center gap-1">
                  <Volume2 className="w-3 h-3 text-amber-300" /> Âm thanh 8 tầng (Pitch {def.audio.pitchScale}x)
                </span>
                <span>
                  Camera: {def.camera.cameraHint} {def.camera.allowSlowMo ? '· Slow-Mo' : ''}
                </span>
              </div>
            </div>

            {/* Actions: Cast Now & Upgrade */}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  onCastSkill(inspected.slot);
                  onClose();
                }}
                className="py-2.5 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Zap className="w-4 h-4" /> Thi Triển Thử 3D
              </button>

              <button
                disabled={upState.level >= 10 || playerGold < upgradeCost}
                onClick={() => {
                  onUpgradeSkill(inspected.skillId);
                  setUpgradeBump((n) => n + 1);
                }}
                className="py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <ArrowUpCircle className="w-4 h-4" />
                {upState.level >= 10 ? 'Đã Tối Đa Lv.10' : `Nâng Lv.${upState.level + 1} (${upgradeCost}V)`}
              </button>
            </div>

            {/* Bind to Quickbar Slot [1-6] */}
            <div className="rounded-xl border border-white/10 bg-[#131a2b] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#f3d58a] inline-flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-orange-400" /> Gán vào Thanh Phím Nhanh [1–6]
                </span>
                <select
                  value={bindGroup}
                  onChange={(e) => setBindGroup(e.target.value as SkillGroupKey)}
                  className="rounded border border-white/10 bg-[#0a0f1a] px-2 py-0.5 text-[10px] text-slate-200"
                >
                  {SKILL_GROUPS.map((g) => (
                    <option key={g.key} value={g.key}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {[0, 1, 2, 3, 4, 5].map((idx) => (
                  <button
                    key={idx}
                    onClick={() => onEquipQuickSlot(bindGroup, idx, inspected.slot)}
                    className="py-1.5 rounded-lg bg-[#0a0f1a] hover:bg-amber-500/20 border border-white/10 hover:border-amber-400 text-[11px] font-bold text-slate-200"
                  >
                    Phím {idx + 1}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatBox({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="rounded-lg bg-[#0a0f1a] border border-white/10 py-1.5 px-2">
      <div className="text-[10px] text-slate-400">{label}</div>
      <div className={`text-xs font-bold ${color}`}>{value}</div>
    </div>
  );
}

function VfxPhaseRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded bg-[#0a0f1a] border border-white/5 px-2 py-1">
      <div className="text-[9px] text-slate-400">{label}</div>
      <div className="text-[10px] font-semibold text-slate-200 truncate">{value}</div>
    </div>
  );
}
