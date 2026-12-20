import { useMemo, useState } from 'react';
import { Crown, Flame, Search, Shield, Skull, Sparkles, Swords, X } from 'lucide-react';
import {
  ALL_BOSS_CATEGORIES,
  BOSS_DATABASE,
  BossCategory,
  BossDefinition,
} from '../engine/BossDatabase';

interface BossCodexModalProps {
  open: boolean;
  defeatedBossIds: string[];
  activeBossId?: string;
  onClose: () => void;
  onSpawnBoss: (bossId: string) => void;
}

const PAGE_SIZE = 20;

export function BossCodexModal({
  open,
  defeatedBossIds,
  activeBossId,
  onClose,
  onSpawnBoss,
}: BossCodexModalProps) {
  const [selectedCat, setSelectedCat] = useState<BossCategory | 'ALL'>('ALL');
  const [onlyFlagship, setOnlyFlagship] = useState(false);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [inspectId, setInspectId] = useState<string>(BOSS_DATABASE[0].id);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return BOSS_DATABASE.filter((b) => {
      if (selectedCat !== 'ALL' && b.category !== selectedCat) return false;
      if (onlyFlagship && !b.isMandatoryFlagship) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.title.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        b.id.toLowerCase().includes(q)
      );
    });
  }, [selectedCat, onlyFlagship, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageItems = useMemo(
    () => filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE),
    [filtered, safePage],
  );

  const inspected: BossDefinition = useMemo(
    () => BOSS_DATABASE.find((b) => b.id === inspectId) || BOSS_DATABASE[0],
    [inspectId],
  );

  const defeatedSet = useMemo(() => new Set(defeatedBossIds), [defeatedBossIds]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-6xl max-h-[89vh] flex flex-col rounded-2xl border border-rose-500/40 bg-[#0f1522] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5 bg-[#15192a]">
          <div className="flex items-center gap-2.5">
            <Skull className="w-5 h-5 text-rose-400" />
            <div>
              <h2 className="font-display text-base font-bold text-white">
                Bách Khoa 1.000 Boss Huyền Thoại 3D
              </h2>
              <p className="text-xs text-slate-400">
                10 Chủng Loại × 100 Boss Độc Bản · Hình Thái 3 Giai Đoạn · Đã Hạ: {defeatedSet.size}/1.000
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setOnlyFlagship((v) => !v);
                setPage(0);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                onlyFlagship
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-white/5 text-amber-300 border-amber-400/30 hover:bg-white/10'
              }`}
            >
              <Crown className="w-3.5 h-3.5 inline mr-1" />
              10 Boss Chủ Chốt
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300"
              aria-label="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
          {/* Left list */}
          <div className="lg:col-span-7 flex flex-col border-b lg:border-b-0 lg:border-r border-white/10 min-h-0">
            <div className="p-3 border-b border-white/10 space-y-2.5 bg-[#101725]">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(0);
                  }}
                  placeholder="Tìm tên Boss (vd: Bạch Hổ, Tam Đầu, Hắc Long, Phượng Hoàng...)"
                  className="w-full rounded-lg border border-white/10 bg-[#0b101b] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-400"
                />
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                <button
                  onClick={() => {
                    setSelectedCat('ALL');
                    setPage(0);
                  }}
                  className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap ${
                    selectedCat === 'ALL'
                      ? 'bg-rose-500 text-white font-semibold'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  Tất Cả ({BOSS_DATABASE.length.toLocaleString('vi-VN')})
                </button>
                {ALL_BOSS_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => {
                      setSelectedCat(cat);
                      setPage(0);
                    }}
                    className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap ${
                      selectedCat === cat
                        ? 'bg-rose-500 text-white font-semibold'
                        : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 grid grid-cols-1 sm:grid-cols-2 gap-2 content-start">
              {pageItems.map((b) => {
                const isInspected = b.id === inspected.id;
                const isActive = b.id === activeBossId;
                const defeated = defeatedSet.has(b.id);
                return (
                  <div
                    key={b.id}
                    onClick={() => setInspectId(b.id)}
                    className={`cursor-pointer rounded-xl border p-2.5 transition-colors ${
                      isInspected
                        ? 'border-rose-400 bg-rose-500/10'
                        : 'border-white/10 bg-[#141c2d] hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: b.coreColor }}
                          />
                          <span className="text-xs font-bold text-white truncate">
                            #{b.index} · {b.name}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          {b.category} · {b.anatomy.heightMeters}m · {b.anatomy.weightTons}T
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSpawnBoss(b.id);
                          onClose();
                        }}
                        className={`px-2 py-1 rounded text-[10px] font-semibold shrink-0 whitespace-nowrap ${
                          isActive
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-rose-600 hover:bg-rose-500 text-white'
                        }`}
                      >
                        {isActive ? 'Đang Đấu' : 'Triệu Hồi'}
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[10px] font-mono-tabular text-slate-300">
                      <span>HP {b.maxHp.toLocaleString('vi-VN')}</span>
                      <span className={defeated ? 'text-emerald-400' : 'text-amber-300'}>
                        {defeated ? 'Đã Chinh Phục' : `${b.anatomy.headCount} Đầu · ${b.anatomy.wingCount} Cánh`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-3 py-2 border-t border-white/10 bg-[#101725] flex items-center justify-between text-xs text-slate-300">
              <span className="font-mono-tabular">
                {filtered.length} Boss · Trang {safePage + 1}/{totalPages}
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

          {/* Right detail panel */}
          <div className="lg:col-span-5 flex flex-col min-h-0 bg-[#0b101b] overflow-y-auto p-4 space-y-3">
            <div className="rounded-xl border border-white/10 bg-[#121928] p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-rose-300">{inspected.category}</div>
                  <h3 className="font-display text-base font-bold text-white mt-0.5">
                    #{inspected.index} · {inspected.name}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">{inspected.title}</p>
                </div>
                <button
                  onClick={() => {
                    onSpawnBoss(inspected.id);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shrink-0 whitespace-nowrap"
                >
                  <Swords className="w-3.5 h-3.5" /> Triệu Hồi &amp; Đấu
                </button>
              </div>

              <p className="text-xs text-slate-300 mt-3 leading-relaxed">{inspected.loreVi}</p>

              {/* Physical Dimensions & Anatomy */}
              <div className="mt-3 grid grid-cols-3 gap-2 text-center font-mono-tabular">
                <div className="rounded-lg bg-[#0b101b] border border-white/10 p-2">
                  <div className="text-[10px] text-slate-400">Cao / Rộng</div>
                  <div className="text-xs font-bold text-sky-300">
                    {inspected.anatomy.heightMeters}m × {inspected.anatomy.widthMeters}m
                  </div>
                </div>
                <div className="rounded-lg bg-[#0b101b] border border-white/10 p-2">
                  <div className="text-[10px] text-slate-400">Khối Lượng</div>
                  <div className="text-xs font-bold text-amber-300">{inspected.anatomy.weightTons} Tấn</div>
                </div>
                <div className="rounded-lg bg-[#0b101b] border border-white/10 p-2">
                  <div className="text-[10px] text-slate-400">Cơ Thể &amp; Vũ Khí</div>
                  <div className="text-xs font-bold text-rose-300 truncate">
                    {inspected.anatomy.headCount}Đ · {inspected.anatomy.wingCount}C · {inspected.anatomy.weaponRig}
                  </div>
                </div>
              </div>

              {/* Combat Stats */}
              <div className="mt-2 grid grid-cols-4 gap-2 text-center font-mono-tabular">
                <div className="rounded-lg bg-[#0b101b] border border-white/10 p-1.5">
                  <div className="text-[10px] text-slate-400">HP</div>
                  <div className="text-xs font-bold text-rose-400">{inspected.maxHp.toLocaleString('vi-VN')}</div>
                </div>
                <div className="rounded-lg bg-[#0b101b] border border-white/10 p-1.5">
                  <div className="text-[10px] text-slate-400">ATK</div>
                  <div className="text-xs font-bold text-amber-300">{inspected.attackDamage}</div>
                </div>
                <div className="rounded-lg bg-[#0b101b] border border-white/10 p-1.5">
                  <div className="text-[10px] text-slate-400">DEF</div>
                  <div className="text-xs font-bold text-emerald-300">{inspected.defense}</div>
                </div>
                <div className="rounded-lg bg-[#0b101b] border border-white/10 p-1.5">
                  <div className="text-[10px] text-slate-400">AI</div>
                  <div className="text-xs font-bold text-purple-300">{inspected.intelligence}/100</div>
                </div>
              </div>
            </div>

            {/* 3 Phases */}
            <div className="rounded-xl border border-white/10 bg-[#121928] p-3.5 space-y-2">
              <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" /> 3 Giai Đoạn Thức Tỉnh &amp; Biến Hình
              </div>
              {inspected.phases.map((ph) => (
                <div key={ph.phase} className="rounded-lg bg-[#0b101b] border border-white/10 p-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-white">
                    <span>
                      Phase {ph.phase}: {ph.titleVi}
                    </span>
                    <span className="font-mono-tabular text-rose-300">
                      ≤{Math.round(ph.hpThreshold * 100)}% HP · x{ph.damageMultiplier} DMG
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{ph.transformDescVi}</div>
                </div>
              ))}
            </div>

            {/* 4 Boss Skills */}
            <div className="rounded-xl border border-white/10 bg-[#121928] p-3.5 space-y-2">
              <div className="text-xs font-semibold text-sky-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Bộ Kỹ Năng Chiến Đấu Riêng ({inspected.skills.length})
              </div>
              {inspected.skills.map((sk) => (
                <div key={sk.id} className="rounded-lg bg-[#0b101b] border border-white/10 p-2 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-white">{sk.nameVi}</div>
                    <div className="text-[10px] text-slate-400">
                      Bán kính {sk.radius}m · Hồi {sk.cooldownSec}s
                    </div>
                  </div>
                  <span className="font-mono-tabular text-amber-300 font-semibold">
                    x{sk.damageMult} DMG
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
