import { useEffect, useMemo, useState } from 'react';
import {
  Compass,
  Gamepad2,
  Keyboard,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { getAllMovementSkills } from '../engine/MovementCatalog200';
import {
  ARCHETYPE_BY_ID,
  MOVEMENT_ACTION_LABELS,
  MOVEMENT_ARCHETYPES,
  MOVEMENT_CATEGORIES,
  MovementActionKey,
  MovementArchetypeId,
  MovementCategoryId,
  MovementKeybinds,
  MovementSkillDefinition,
} from '../engine/MovementCore';

import { SUPERMAN_10_SKILLS, SupermanSkillId } from '../engine/MovementEngine';

interface MovementGodModalProps {
  open: boolean;
  activeArchetypeId: MovementArchetypeId;
  cooldowns: number[];
  keybinds: MovementKeybinds;
  gamepadConnected: boolean;
  onClose: () => void;
  onTriggerSkill: (skill: MovementSkillDefinition) => void;
  onTriggerSupermanSkill?: (id: SupermanSkillId) => void;
  onSwitchArchetype: (archetypeId: MovementArchetypeId) => void;
  onChangeKeybind: (action: MovementActionKey, code: string) => void;
  onResetKeybinds: () => void;
}

export function MovementGodModal({
  open,
  activeArchetypeId,
  cooldowns,
  keybinds,
  gamepadConnected,
  onClose,
  onTriggerSkill,
  onTriggerSupermanSkill,
  onSwitchArchetype,
  onChangeKeybind,
  onResetKeybinds,
}: MovementGodModalProps) {
  const [tab, setTab] = useState<'skills' | 'archetypes' | 'controls'>('skills');
  const [archFilter, setArchFilter] = useState<MovementArchetypeId | 'all'>(activeArchetypeId);
  const [catFilter, setCatFilter] = useState<MovementCategoryId | 'all'>('all');
  const [query, setQuery] = useState('');
  const [capturingAction, setCapturingAction] = useState<MovementActionKey | null>(null);

  useEffect(() => {
    if (open) setArchFilter(activeArchetypeId);
  }, [open, activeArchetypeId]);

  useEffect(() => {
    if (!capturingAction) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code !== 'Escape') {
        onChangeKeybind(capturingAction, e.code);
      }
      setCapturingAction(null);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [capturingAction, onChangeKeybind]);

  const allSkills = useMemo(() => getAllMovementSkills(), []);

  const filteredSkills = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allSkills.filter((sk) => {
      if (archFilter !== 'all' && sk.archetypeId !== archFilter) return false;
      if (catFilter !== 'all' && sk.categoryId !== catFilter) return false;
      if (!q) return true;
      return (
        sk.name.toLowerCase().includes(q) ||
        sk.id.toLowerCase().includes(q) ||
        sk.description.toLowerCase().includes(q) ||
        sk.archetypeId.toLowerCase().includes(q)
      );
    });
  }, [allSkills, archFilter, catFilter, query]);

  if (!open) return null;

  const currentArch = ARCHETYPE_BY_ID[activeArchetypeId];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="sro-panel w-full max-w-6xl max-h-[90vh] rounded-xl flex flex-col overflow-hidden border border-[#c8a55b]/80">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#8a7243]/50 bg-[#14100b] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#2a1d0d] border border-[#c8a55b]/70 flex items-center justify-center">
              <Wind className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#f3d58a]">
                THẦN HÀNH BÁCH KỸ · ULTRA MOVEMENT GOD SYSTEM (200+ KỸ NĂNG)
              </h2>
              <p className="text-xs text-[#cbb88f]">
                Hệ phái đang dùng: <span className="text-amber-300 font-semibold">{currentArch.nameVi}</span> ({currentArch.archetypeId}) ·
                10 Hệ Phái × 20 Nhóm Di Chuyển Vật Lý Thực Tế
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setTab('skills')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold transition-colors ${
                tab === 'skills' ? 'bg-[#c8a55b] text-[#140f09]' : 'bg-[#1e1811] text-[#d5c39c] hover:bg-[#2b2218]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> 200+ Kỹ Năng ({allSkills.length})
            </button>
            <button
              onClick={() => setTab('archetypes')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold transition-colors ${
                tab === 'archetypes' ? 'bg-[#c8a55b] text-[#140f09]' : 'bg-[#1e1811] text-[#d5c39c] hover:bg-[#2b2218]'
              }`}
            >
              <Compass className="w-3.5 h-3.5" /> 10 Hệ Phái Tướng
            </button>
            <button
              onClick={() => setTab('controls')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold transition-colors ${
                tab === 'controls' ? 'bg-[#c8a55b] text-[#140f09]' : 'bg-[#1e1811] text-[#d5c39c] hover:bg-[#2b2218]'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" /> Phím & Tay Cầm
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded bg-[#211a12] hover:bg-[#33271a] text-[#efe6cf] border border-[#8a7243]/50"
              aria-label="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {tab === 'skills' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Filters */}
            <div className="px-5 py-3 border-b border-[#8a7243]/35 bg-[#120e0a] flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[210px]">
                <Search className="w-3.5 h-3.5 text-[#9f8f70] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Tìm theo tên chiêu, mã MV-01-01 hoặc mô tả vật lý..."
                  className="w-full pl-8 pr-3 py-1.5 rounded bg-[#1b1610] border border-[#8a7243]/60 text-xs text-[#efe6cf] placeholder:text-[#7c6d52] focus:outline-none focus:border-[#f3d58a]"
                />
              </div>

              <select
                value={archFilter}
                onChange={(e) => setArchFilter(e.target.value as MovementArchetypeId | 'all')}
                className="px-2.5 py-1.5 rounded bg-[#1b1610] border border-[#8a7243]/60 text-xs text-[#f3d58a]"
              >
                <option value="all">Tất cả 10 Hệ Phái (200 chiêu)</option>
                {MOVEMENT_ARCHETYPES.map((a) => (
                  <option key={a.archetypeId} value={a.archetypeId}>
                    {a.nameVi} ({a.archetypeId})
                  </option>
                ))}
              </select>

              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value as MovementCategoryId | 'all')}
                className="px-2.5 py-1.5 rounded bg-[#1b1610] border border-[#8a7243]/60 text-xs text-[#efe6cf]"
              >
                <option value="all">Tất cả 20 Nhóm Movement</option>
                {MOVEMENT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.index + 1}. {c.nameVi} ({c.nameEn})
                  </option>
                ))}
              </select>

              <span className="font-mono-tabular text-xs text-[#cbb88f] ml-auto">
                Hiển thị {filteredSkills.length} / {allSkills.length} kỹ năng
              </span>
            </div>

            {/* Grid */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#0d0a08]">
              {/* Showcase: 10 Tuyệt Chiêu Di Chuyển Siêu Nhân */}
              <div className="rounded-xl border border-sky-400/50 bg-[#0b1524] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-sky-300" />
                    <h3 className="font-display text-sm font-bold text-sky-200">
                      10 TUYỆT CHIÊU DI CHUYỂN SIÊU NHÂN (SUPERMAN MOVEMENT SKILLS)
                    </h3>
                  </div>
                  <span className="text-[11px] text-sky-300/85">
                    Bấm trực tiếp hoặc dùng phím nóng (Alt+1..0)
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                  {SUPERMAN_10_SKILLS.filter((sk) => sk.id !== 'FLASH_BLINK').map((sk, idx) => {
                    const catIdx = MOVEMENT_CATEGORIES.findIndex((c) => c.id === sk.category);
                    const cd = catIdx >= 0 ? cooldowns[catIdx] || 0 : 0;
                    return (
                      <button
                        key={sk.id}
                        onClick={() => onTriggerSupermanSkill?.(sk.id)}
                        className={`text-left rounded-lg p-2 border transition-colors ${
                          cd > 0
                            ? 'bg-[#121a28]/70 border-slate-600/50 text-slate-300'
                            : 'bg-[#102238] hover:bg-[#183454] border-sky-400/60 text-sky-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-[10px] font-bold">
                          <span className="text-amber-300">#{idx + 1} [{sk.hotkey}]</span>
                          <span className="font-mono-tabular text-sky-300">
                            {cd > 0 ? `${cd.toFixed(1)}s` : `${sk.cooldownSec}s`}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-white mt-0.5 truncate">{sk.nameVi}</div>
                        <div className="text-[10px] text-slate-300 mt-0.5 line-clamp-2">{sk.descriptionVi}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredSkills.map((sk) => {
                const catMeta = MOVEMENT_CATEGORIES[sk.categoryIndex];
                const archMeta = ARCHETYPE_BY_ID[sk.archetypeId];
                const isActiveArch = sk.archetypeId === activeArchetypeId;
                const cd = isActiveArch ? cooldowns[sk.categoryIndex] || 0 : 0;
                const colorCss = `#${sk.vfxColorHex.toString(16).padStart(6, '0')}`;

                return (
                  <div
                    key={sk.id}
                    className="rounded-lg border border-[#8a7243]/45 bg-[#16120e] p-3 flex flex-col justify-between gap-2.5 hover:border-[#f3d58a]/70 transition-colors"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular text-[#b9aa8a]">
                            <span
                              className="inline-block w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: colorCss }}
                            />
                            <span>{sk.id}</span>
                            <span>·</span>
                            <span className="text-amber-300 truncate">{archMeta.nameVi}</span>
                          </div>
                          <h3 className="font-display text-sm font-bold text-[#f3d58a] mt-0.5 truncate">{sk.name}</h3>
                        </div>
                        <span className="px-1.5 py-0.5 rounded bg-[#241c13] border border-[#8a7243]/50 text-[10px] font-bold text-[#d5c39c] shrink-0">
                          {catMeta.nameVi}
                        </span>
                      </div>

                      <p className="text-[11px] text-[#cbb88f] mt-1.5 leading-relaxed">{sk.description}</p>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-[#8a7243]/25">
                      <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono-tabular text-[#d9ccb2]">
                        <div className="bg-[#110e0b] rounded px-1.5 py-1">
                          <span className="text-[#8d7d60]">Tốc: </span>
                          {sk.speedMultiplier}x
                        </div>
                        <div className="bg-[#110e0b] rounded px-1.5 py-1">
                          <span className="text-[#8d7d60]">Đẩy: </span>
                          {sk.impulseForward || sk.impulseUp}
                        </div>
                        <div className="bg-[#110e0b] rounded px-1.5 py-1">
                          <span className="text-[#8d7d60]">Hồi: </span>
                          {sk.cooldown}s
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] text-sky-300 truncate">{sk.comboLabel}</span>
                        <button
                          onClick={() => {
                            if (!isActiveArch) onSwitchArchetype(sk.archetypeId);
                            onTriggerSkill(sk);
                          }}
                          disabled={cd > 0}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#2b2013] hover:bg-[#c8a55b] hover:text-[#140f09] disabled:opacity-50 border border-[#c8a55b]/60 text-[11px] font-bold text-[#f3d58a] transition-colors shrink-0"
                        >
                          <Play className="w-3 h-3" />
                          {cd > 0 ? `${cd.toFixed(1)}s` : 'Kích Hoạt'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
              </div>
            </div>
          </div>
        )}

        {tab === 'archetypes' && (
          <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 gap-3 bg-[#0d0a08]">
            {MOVEMENT_ARCHETYPES.map((arch) => {
              const isSelected = arch.archetypeId === activeArchetypeId;
              const accentCss = `#${arch.accentColorHex.toString(16).padStart(6, '0')}`;
              return (
                <div
                  key={arch.archetypeId}
                  className={`rounded-lg border p-4 flex flex-col justify-between gap-3 ${
                    isSelected
                      ? 'border-amber-400 bg-[#1e170f]'
                      : 'border-[#8a7243]/45 bg-[#15110d]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: accentCss }}
                        />
                        <h3 className="font-display text-base font-bold text-[#f3d58a]">{arch.nameVi}</h3>
                        <span className="text-[11px] font-mono-tabular text-[#b9aa8a]">({arch.archetypeId})</span>
                      </div>
                      {isSelected && (
                        <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400 text-[10px] font-bold text-amber-200">
                          ĐANG TRANG BỊ
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#cbb88f] mt-1">{arch.titleVi}</p>
                    <p className="text-[11px] text-[#9f8f70] mt-1">
                      Môn phái tương thích: {arch.mappedClasses.join(' · ')}
                    </p>

                    <div className="mt-3 space-y-1.5 text-[11px] font-mono-tabular">
                      <StatBar label="Siêu Tốc Độ" value={arch.superSpeed} max={36} suffix=" m/s" color={accentCss} />
                      <StatBar label="Bay Tự Do" value={arch.flightSpeed} max={38} suffix=" m/s" color="#38bdf8" />
                      <StatBar label="Gia Tốc Đất" value={arch.groundAccel} max={100} suffix="" color="#34d399" />
                      <StatBar label="Lực Bật Nhảy" value={arch.jumpVelocity} max={16} suffix={` (${arch.maxJumps} tầng)`} color="#facc15" />
                      <StatBar label="Chạy Trên Tường" value={arch.wallRunSpeed} max={28} suffix=" m/s" color="#c084fc" />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#8a7243]/30">
                    <span className="text-[11px] text-sky-300">
                      {arch.waterRunAlways ? 'Chạy mặt nước tự động' : 'Kích hoạt Thủy Bộ bằng kỹ năng'}
                    </span>
                    <button
                      onClick={() => onSwitchArchetype(arch.archetypeId)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold transition-colors ${
                        isSelected
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#2a1e12] hover:bg-[#c8a55b] hover:text-[#140f09] border border-[#c8a55b]/60 text-[#f3d58a]'
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5" />
                      {isSelected ? 'Đang Kích Hoạt' : 'Chọn Hệ Phái Này'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'controls' && (
          <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-[#0d0a08]">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-lg border border-[#8a7243]/50 bg-[#15110d] p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Keyboard className="w-4 h-4 text-amber-300" />
                    <h3 className="font-display text-sm font-bold text-[#f3d58a]">Tùy Chỉnh Phím Tắt Thần Hành</h3>
                  </div>
                  <button
                    onClick={onResetKeybinds}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#231b13] hover:bg-[#33271a] border border-[#8a7243]/60 text-[11px] text-[#d5c39c]"
                  >
                    <RotateCcw className="w-3 h-3" /> Mặc Định
                  </button>
                </div>

                <div className="space-y-2">
                  {(Object.keys(MOVEMENT_ACTION_LABELS) as MovementActionKey[]).map((action) => (
                    <div
                      key={action}
                      className="flex items-center justify-between px-3 py-2 rounded bg-[#100d0a] border border-[#8a7243]/30 text-xs"
                    >
                      <span className="text-[#efe6cf]">{MOVEMENT_ACTION_LABELS[action]}</span>
                      <button
                        onClick={() => setCapturingAction(action)}
                        className={`px-2.5 py-1 rounded font-mono-tabular font-bold border transition-colors ${
                          capturingAction === action
                            ? 'bg-amber-500 text-slate-950 border-amber-300'
                            : 'bg-[#1f1811] hover:bg-[#2d2318] text-[#f3d58a] border-[#8a7243]/60'
                        }`}
                      >
                        {capturingAction === action ? 'Nhấn phím bất kỳ...' : keybinds[action]}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-[#8a7243]/50 bg-[#15110d] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Gamepad2 className="w-4 h-4 text-sky-300" />
                    <h3 className="font-display text-sm font-bold text-[#f3d58a]">Hỗ Trợ Tay Cầm (Gamepad API)</h3>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                      gamepadConnected
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-slate-700/40 border-slate-500 text-slate-300'
                    }`}
                  >
                    {gamepadConnected ? 'ĐÃ KẾT NỐI TAY CẦM' : 'CHƯA PHÁT HIỆN TAY CẦM'}
                  </span>
                </div>
                <p className="text-xs text-[#cbb88f] leading-relaxed">
                  Cắm tay cầm Xbox / PlayStation / DualSense vào trình duyệt và nhấn bất kỳ nút nào để kích hoạt điều khiển analog 360°:
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs font-mono-tabular">
                  <div className="bg-[#100d0a] p-2 rounded border border-[#8a7243]/30 text-[#efe6cf]">Left Stick: Di chuyển 360°</div>
                  <div className="bg-[#100d0a] p-2 rounded border border-[#8a7243]/30 text-[#efe6cf]">LT / L3: Giữ Siêu Tốc</div>
                  <div className="bg-[#100d0a] p-2 rounded border border-[#8a7243]/30 text-[#efe6cf]">A / X: Nhảy 2–3 Tầng</div>
                  <div className="bg-[#100d0a] p-2 rounded border border-[#8a7243]/30 text-[#efe6cf]">B / O: Lướt Sét Siêu Tốc</div>
                  <div className="bg-[#100d0a] p-2 rounded border border-[#8a7243]/30 text-[#efe6cf]">Y / Δ: Bật/Tắt Bay Tự Do</div>
                  <div className="bg-[#100d0a] p-2 rounded border border-[#8a7243]/30 text-[#efe6cf]">LB / L1: Móc Kéo Tốc Độ</div>
                  <div className="bg-[#100d0a] p-2 rounded border border-[#8a7243]/30 text-[#efe6cf]">RB / R1: Khóa Truy Đuổi</div>
                  <div className="bg-[#100d0a] p-2 rounded border border-[#8a7243]/30 text-[#efe6cf]">WASD + Space/Ctrl: Bay 3D</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StatBar({
  label,
  value,
  max,
  suffix,
  color,
}: {
  label: string;
  value: number;
  max: number;
  suffix: string;
  color: string;
}) {
  const pct = Math.max(8, Math.min(100, (value / max) * 100));
  return (
    <div>
      <div className="flex justify-between text-[#d5c39c] mb-0.5">
        <span>{label}</span>
        <span>
          {value}
          {suffix}
        </span>
      </div>
      <div className="h-1.5 w-full rounded bg-[#0c0907] overflow-hidden">
        <div className="h-full rounded" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}
