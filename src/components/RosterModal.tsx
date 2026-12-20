import { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Map as MapIcon,
  Search,
  Shuffle,
  Sparkles,
  Swords,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  ALL_CHARACTER_CLASSES,
  BackAccessoryStyle,
  CHARACTER_DATABASE,
  CharacterClass,
  CharacterDefinition,
  getEffectiveCharacterStats,
  RaceId,
} from '../engine/CharacterDatabase';
import { OUTFIT_STYLE_LABELS } from '../engine/ClassDatabase';
import { EVOLUTION_TIERS, EvolutionTier, getEvolutionTier } from '../engine/EvolutionDatabase';
import { BATTLEFIELD_MAPS, BattlefieldMapId } from '../engine/MapManager';
import { CATEGORY9_META, SkillCategory9 } from '../engine/SkillCore';
import { getCharacterSkills, SkillConfig, SKILLS_PER_CHARACTER, TOTAL_SKILLS_COUNT } from '../engine/SkillDatabase';

const ALL_RACES: RaceId[] = [
  'Nhân Tộc',
  'Long Tộc',
  'Thú Nhân',
  'Thiên Sứ',
  'Ác Ma',
  'Hư Không',
  'Cơ Giới',
  'Linh Thể',
];

interface RosterModalProps {
  open: boolean;
  initialTab?: 'heroes' | 'maps';
  activeCharacterId: string;
  activeMapId: string;
  playerEvolutionTier: EvolutionTier;
  rpgEssence: number;
  gold: number;
  onClose: () => void;
  onSelectCharacter: (charId: string) => void;
  onUpgradeEvolution: () => void;
  onCastSkill: (slot: number) => void;
  onSelectMap: (mapId: BattlefieldMapId) => void;
}

const PAGE_SIZE = 48;

function getAccessoryLabel(style: BackAccessoryStyle): string {
  if (style === 'wings') return 'Cánh Quang Ảnh';
  if (style === 'swords') return 'Phi Kiếm Hộ Thể';
  if (style === 'halo') return 'Vòng Thần Quang';
  return 'Áo Choàng Chiến';
}

export function RosterModal({
  open,
  initialTab = 'heroes',
  activeCharacterId,
  activeMapId,
  playerEvolutionTier,
  rpgEssence,
  gold,
  onClose,
  onSelectCharacter,
  onUpgradeEvolution,
  onCastSkill,
  onSelectMap,
}: RosterModalProps) {
  const [tab, setTab] = useState<'heroes' | 'maps'>(initialTab);
  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  const [selectedClass, setSelectedClass] = useState<CharacterClass | 'ALL'>('ALL');
  const [selectedRace, setSelectedRace] = useState<RaceId | 'ALL'>('ALL');
  const [skillCat, setSkillCat] = useState<SkillCategory9 | 'all'>('all');
  const [skillQuery, setSkillQuery] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [inspectCharId, setInspectCharId] = useState<string>(activeCharacterId);

  const filteredChars = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CHARACTER_DATABASE.filter((c) => {
      if (selectedClass !== 'ALL' && c.charClass !== selectedClass) return false;
      if (selectedRace !== 'ALL' && c.race !== selectedRace) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.charClass.toLowerCase().includes(q) ||
        c.sect.toLowerCase().includes(q) ||
        c.race.toLowerCase().includes(q) ||
        String(c.index).includes(q)
      );
    });
  }, [selectedClass, selectedRace, query]);

  useEffect(() => {
    setPage(0);
  }, [selectedClass, selectedRace, query]);

  const totalPages = Math.max(1, Math.ceil(filteredChars.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageChars = useMemo(
    () => filteredChars.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE),
    [filteredChars, safePage],
  );

  const inspectedChar: CharacterDefinition = useMemo(
    () => CHARACTER_DATABASE.find((c) => c.id === inspectCharId) || CHARACTER_DATABASE[0],
    [inspectCharId],
  );

  const inspectedSkills: SkillConfig[] = useMemo(
    () => getCharacterSkills(inspectedChar.id),
    [inspectedChar.id],
  );

  const visibleSkills = useMemo(() => {
    const q = skillQuery.trim().toLowerCase();
    return inspectedSkills.filter((s) => {
      if (skillCat !== 'all' && s.category9 !== skillCat) return false;
      if (!q) return true;
      return s.name.toLowerCase().includes(q) || s.skillId.toLowerCase().includes(q) || String(s.slot) === q;
    });
  }, [inspectedSkills, skillCat, skillQuery]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-2xl border border-[#8a7243]/60 bg-[#0f1522] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5 bg-[#141c2d]">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTab('heroes')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                tab === 'heroes'
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              {CHARACTER_DATABASE.length.toLocaleString('vi-VN')} Nhân Vật &amp;{' '}
              {TOTAL_SKILLS_COUNT.toLocaleString('vi-VN')} Kỹ Năng
            </button>
            <button
              onClick={() => setTab('maps')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                tab === 'maps'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" /> 10 Đại Lục 7.000m (1.000x)
            </button>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {tab === 'heroes' ? (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
            {/* Left: Class Filters + Paginated 5,000-Character Grid */}
            <div className="lg:col-span-7 flex flex-col border-b lg:border-b-0 lg:border-r border-white/10 min-h-0">
              <div className="p-3 border-b border-white/10 space-y-2.5 bg-[#101725]">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Tìm tên tướng, số thứ tự (#1..5000), môn phái..."
                      className="w-full rounded-lg border border-white/10 bg-[#0b101b] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                    />
                  </div>
                  <button
                    onClick={() => {
                      if (filteredChars.length === 0) return;
                      const idx = Math.floor(Math.random() * filteredChars.length);
                      const pick = filteredChars[idx];
                      setInspectCharId(pick.id);
                      setPage(Math.floor(idx / PAGE_SIZE));
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-xs font-semibold text-amber-300 shrink-0"
                    title="Chọn ngẫu nhiên 1 tướng"
                  >
                    <Shuffle className="w-3.5 h-3.5" /> Ngẫu Nhiên
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                  <button
                    onClick={() => setSelectedClass('ALL')}
                    className={`px-2 py-1 rounded text-[11px] font-medium ${
                      selectedClass === 'ALL'
                        ? 'bg-sky-500 text-slate-950 font-semibold'
                        : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    15 Hệ Phái ({CHARACTER_DATABASE.length.toLocaleString('vi-VN')})
                  </button>
                  {ALL_CHARACTER_CLASSES.map((cls) => (
                    <button
                      key={cls}
                      onClick={() => setSelectedClass(cls)}
                      className={`px-2 py-1 rounded text-[11px] font-medium ${
                        selectedClass === cls
                          ? 'bg-sky-500 text-slate-950 font-semibold'
                          : 'bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {cls}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1">
                  <button
                    onClick={() => setSelectedRace('ALL')}
                    className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                      selectedRace === 'ALL'
                        ? 'bg-emerald-500 text-slate-950 font-semibold'
                        : 'bg-white/5 text-slate-400 hover:bg-white/10'
                    }`}
                  >
                    Tất Cả Chủng Tộc
                  </button>
                  {ALL_RACES.map((rc) => (
                    <button
                      key={rc}
                      onClick={() => setSelectedRace(rc)}
                      className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                        selectedRace === rc
                          ? 'bg-emerald-500 text-slate-950 font-semibold'
                          : 'bg-white/5 text-slate-400 hover:bg-white/10'
                      }`}
                    >
                      {rc}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3 grid grid-cols-1 sm:grid-cols-2 gap-2 content-start">
                {pageChars.map((c) => {
                  const isActive = c.id === activeCharacterId;
                  const isInspecting = c.id === inspectedChar.id;
                  return (
                    <div
                      key={c.id}
                      onClick={() => setInspectCharId(c.id)}
                      className={`cursor-pointer rounded-xl border p-2.5 transition-colors ${
                        isInspecting
                          ? 'border-sky-400 bg-sky-500/10'
                          : 'border-white/10 bg-[#141c2d] hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: c.auraColor }}
                            />
                            <span className="text-xs font-bold text-white truncate">{c.name}</span>
                          </div>
                          <div className="text-[11px] text-slate-400 truncate mt-0.5">
                            #{c.index} · {c.charClass} · {c.weapon}
                          </div>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectCharacter(c.id);
                            setInspectCharId(c.id);
                          }}
                          className={`px-2 py-1 rounded text-[10px] font-semibold shrink-0 ${
                            isActive
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-sky-600 hover:bg-sky-500 text-white'
                          }`}
                        >
                          {isActive ? 'Đang dùng' : 'Chọn'}
                        </button>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[10px] font-mono-tabular text-slate-300">
                        <span>
                          HP {c.maxHp} · ATK {c.attackPower}
                        </span>
                        <span className="text-amber-300/90">{getAccessoryLabel(c.backAccessory)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pagination Footer */}
              <div className="px-3 py-2 border-t border-white/10 bg-[#101725] flex items-center justify-between text-xs text-slate-300">
                <span className="font-mono-tabular">
                  {filteredChars.length.toLocaleString('vi-VN')} kết quả · Trang {safePage + 1}/{totalPages}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    disabled={safePage === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Trước
                  </button>
                  <button
                    disabled={safePage >= totalPages - 1}
                    onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                    className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 disabled:opacity-40"
                  >
                    Sau <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Right: Selected Character Details + 30 Skills */}
            <div className="lg:col-span-5 flex flex-col min-h-0 bg-[#0b101b]">
              <div className="p-4 border-b border-white/10 bg-[#121928]">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-display font-bold text-white truncate">
                      #{inspectedChar.index} · {inspectedChar.name}
                    </div>
                    <div className="text-xs text-sky-300 truncate">
                      {inspectedChar.charClass} · {inspectedChar.sect}
                    </div>
                  </div>
                  <button
                    onClick={() => onSelectCharacter(inspectedChar.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold shrink-0"
                  >
                    <Swords className="w-3.5 h-3.5" />
                    {inspectedChar.id === activeCharacterId ? 'Đang Xuất Trận' : 'Nhập Vai'}
                  </button>
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px]">
                  <span className="px-2 py-0.5 rounded bg-purple-500/15 border border-purple-400/35 text-purple-200">
                    {inspectedChar.race} · {inspectedChar.gender} · {OUTFIT_STYLE_LABELS[inspectedChar.outfitStyle]}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-amber-200">
                    {getAccessoryLabel(inspectedChar.backAccessory)} · {inspectedChar.movementSkillIds.length} Skill Di Chuyển
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/35 text-sky-200">
                    <Camera className="w-3 h-3" /> {inspectedChar.camPreset.label}
                  </span>
                </div>

                {(() => {
                  const tierToUse =
                    inspectedChar.id === activeCharacterId ? playerEvolutionTier : inspectedChar.defaultEvolutionTier;
                  const evo = getEvolutionTier(tierToUse);
                  const eff = getEffectiveCharacterStats(inspectedChar, tierToUse);
                  const nextEvo = tierToUse < 7 ? EVOLUTION_TIERS[tierToUse] : null;
                  const canAfford = nextEvo ? gold >= nextEvo.goldCost && rpgEssence >= nextEvo.essenceCost : false;
                  return (
                    <>
                      <div className="mt-2.5 rounded-lg bg-[#0b101b] border border-white/10 px-3 py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold" style={{ color: evo.badgeColor }}>
                            Cấp Tiến Hóa {evo.tier}/7: {evo.nameVi} (x{evo.statMultiplier} Chỉ Số)
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">{evo.unlockedFeatureVi}</div>
                        </div>
                        {inspectedChar.id === activeCharacterId && nextEvo && (
                          <button
                            onClick={onUpgradeEvolution}
                            disabled={!canAfford}
                            className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 text-[10px] font-bold shrink-0 whitespace-nowrap"
                          >
                            Tiến Hóa ({nextEvo.goldCost}V · {nextEvo.essenceCost}TH)
                          </button>
                        )}
                      </div>
                      <div className="mt-2.5 grid grid-cols-4 gap-2 text-center font-mono-tabular">
                        <StatChip label="HP" value={eff.maxHp} color="text-rose-400" />
                        <StatChip label="MP" value={eff.maxMp} color="text-sky-400" />
                        <StatChip label="ATK" value={eff.attackPower} color="text-amber-300" />
                        <StatChip label="DEF" value={eff.defense} color="text-emerald-300" />
                      </div>
                    </>
                  );
                })()}
              </div>

              <div className="px-4 py-2 text-[11px] font-semibold text-slate-300 border-b border-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" /> Bộ {SKILLS_PER_CHARACTER} Kỹ Năng Siêu Nhiên
                  </span>
                  {inspectedChar.id === activeCharacterId && (
                    <span className="text-[10px] text-emerald-400">Nhấn vào kỹ năng để thi triển ngay</span>
                  )}
                </div>
                <input
                  value={skillQuery}
                  onChange={(e) => setSkillQuery(e.target.value)}
                  placeholder="Lọc nhanh theo tên hoặc số (1..220)..."
                  className="w-full rounded border border-white/10 bg-[#0b101b] px-2.5 py-1 text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
                <div className="flex flex-wrap gap-1">
                  <button
                    onClick={() => setSkillCat('all')}
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                      skillCat === 'all' ? 'bg-amber-400 text-slate-950' : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    Tất cả ({inspectedSkills.length})
                  </button>
                  {(Object.keys(CATEGORY9_META) as SkillCategory9[]).map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSkillCat(cat)}
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        skillCat === cat
                          ? 'bg-sky-400 text-slate-950'
                          : 'bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {CATEGORY9_META[cat].shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
                {visibleSkills.map((sk) => (
                  <button
                    key={sk.id}
                    disabled={inspectedChar.id !== activeCharacterId}
                    onClick={() => {
                      onCastSkill(sk.slot);
                      onClose();
                    }}
                    className="w-full text-left rounded-lg border border-white/10 bg-[#131b2c] hover:border-sky-400/60 disabled:opacity-75 disabled:hover:border-white/10 px-3 py-2 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white truncate">
                        {sk.slot}. {sk.name}
                      </span>
                      <span className="text-[10px] font-mono-tabular text-amber-300 shrink-0">
                        x{sk.damageMultiplier} DMG · {sk.cooldown}s
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between text-[10px] text-slate-400">
                      <span>
                        {sk.category.toUpperCase()} · Tầm {sk.castRange}m · Đẩy {sk.knockback}m
                        {sk.effect !== 'none' ? ` · ${sk.effect}` : ''}
                      </span>
                      <span className="font-mono-tabular text-sky-400">{sk.mpCost} MP</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* 10 Continental Battlefields Tab */
          <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-[#0b101b]">
            {BATTLEFIELD_MAPS.map((m) => {
              const isCurrent = m.id === activeMapId;
              return (
                <div
                  key={m.id}
                  className={`rounded-xl border p-4 flex flex-col justify-between transition-colors ${
                    isCurrent
                      ? 'border-amber-400 bg-amber-500/10'
                      : 'border-white/10 bg-[#131b2c] hover:border-white/25'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-white">{m.name}</span>
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/20 shrink-0"
                        style={{ backgroundColor: `#${m.accentColor.toString(16).padStart(6, '0')}` }}
                      />
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{m.subtitle}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] text-slate-300 font-mono-tabular">
                      <span className="px-2 py-0.5 rounded bg-white/5">Đại lục {m.arenaRadius * 2}m</span>
                      <span className="px-2 py-0.5 rounded bg-white/5">
                        {m.waterEnabled ? 'Có Sông / Băng' : 'Địa hình Khô / Dung nham'}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      onSelectMap(m.id);
                      onClose();
                    }}
                    className={`mt-4 w-full py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 ${
                      isCurrent
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    {isCurrent ? 'Đang Chiến Đấu Tại Đây' : 'Chuyển Đại Lục'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function StatChip({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded-lg bg-[#0b101b] border border-white/10 py-1.5 px-2">
      <div className="text-[10px] text-slate-400">{label}</div>
      <div className={`text-xs font-bold ${color}`}>{value}</div>
    </div>
  );
}
