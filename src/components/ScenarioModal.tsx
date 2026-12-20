import { useMemo, useState } from 'react';
import { Compass, Flag, Play, Search, ShieldAlert, Swords, X } from 'lucide-react';
import {
  getScenarioMissions,
  MISSIONS_PER_SCENARIO,
  SCENARIO_DATABASE,
  SCENARIO_ORGANIZATIONS,
  ScenarioCategoryKey,
  ScenarioDefinition,
} from '../engine/ScenarioDatabase';

interface ScenarioModalProps {
  open: boolean;
  activeScenarioId?: string;
  completedScenarioIds: string[];
  onClose: () => void;
  onStartScenario: (scenarioId: string) => void;
}

const PAGE_SIZE = 32;

export function ScenarioModal({
  open,
  activeScenarioId,
  completedScenarioIds,
  onClose,
  onStartScenario,
}: ScenarioModalProps) {
  const [selectedCat, setSelectedCat] = useState<ScenarioCategoryKey | 'ALL'>('ALL');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [missionPage, setMissionPage] = useState(0);
  const [inspectId, setInspectId] = useState<string>(SCENARIO_DATABASE[0].id);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SCENARIO_DATABASE.filter((s) => {
      if (selectedCat !== 'ALL' && s.category !== selectedCat) return false;
      if (!q) return true;
      return (
        s.id.toLowerCase().includes(q) ||
        s.title.toLowerCase().includes(q) ||
        s.terrain.nameVi.toLowerCase().includes(q) ||
        s.movementMode.labelVi.toLowerCase().includes(q) ||
        s.objective.labelVi.toLowerCase().includes(q) ||
        s.featuredBossName.toLowerCase().includes(q)
      );
    });
  }, [selectedCat, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageItems = useMemo(
    () => filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE),
    [filtered, safePage],
  );

  const inspected: ScenarioDefinition = useMemo(
    () => SCENARIO_DATABASE.find((s) => s.id === inspectId) || SCENARIO_DATABASE[0],
    [inspectId],
  );

  const inspectedMissions = useMemo(() => getScenarioMissions(inspected.id), [inspected.id]);
  const missionPageItems = useMemo(
    () => inspectedMissions.slice(missionPage * 20, (missionPage + 1) * 20),
    [inspectedMissions, missionPage],
  );

  const completedSet = useMemo(() => new Set(completedScenarioIds), [completedScenarioIds]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-6xl max-h-[89vh] flex flex-col rounded-2xl border border-amber-400/40 bg-[#0f1522] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5 bg-[#151a2b]">
          <div className="flex items-center gap-2.5">
            <Flag className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-base font-bold text-white">
                1.000 Kịch Bản × {MISSIONS_PER_SCENARIO} Nhiệm Vụ Cốt Truyện Độc Bản
              </h2>
              <p className="text-xs text-slate-400">
                200.000 Nhiệm Vụ Dẫn Chuyện · Tường Thành Trước Boss · Hoàn Thành:{' '}
                {completedSet.size}/1.000
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
          {/* Left: Filter + List */}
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
                  placeholder="Tìm mã SCN-0001..1000, địa hình, lối di chuyển, mục tiêu, boss..."
                  className="w-full rounded-lg border border-white/10 bg-[#0b101b] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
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
                      ? 'bg-amber-400 text-slate-950 font-semibold'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  Tất Cả (1.000)
                </button>
                {SCENARIO_ORGANIZATIONS.map((org) => (
                  <button
                    key={org.id}
                    onClick={() => {
                      setSelectedCat(org.id);
                      setPage(0);
                    }}
                    className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap ${
                      selectedCat === org.id
                        ? 'bg-amber-400 text-slate-950 font-semibold'
                        : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {org.labelVi}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 grid grid-cols-1 sm:grid-cols-2 gap-2 content-start">
              {pageItems.map((s) => {
                const isInspected = s.id === inspected.id;
                const isActive = s.id === activeScenarioId;
                const done = completedSet.has(s.id);
                return (
                  <div
                    key={s.id}
                    onClick={() => setInspectId(s.id)}
                    className={`cursor-pointer rounded-xl border p-2.5 transition-colors ${
                      isInspected
                        ? 'border-amber-400 bg-amber-500/10'
                        : 'border-white/10 bg-[#141c2d] hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-white truncate">
                            {s.id} · {s.categoryLabel}
                          </span>
                          {s.wallFirstSiege && (
                            <span className="px-1 py-0.5 rounded bg-rose-500/25 border border-rose-400/50 text-[9px] font-bold text-rose-200 shrink-0">
                              Tường Thành
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-amber-200/90 truncate mt-0.5">
                          {s.terrain.nameVi} · {s.missionsCount} NV
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onStartScenario(s.id);
                          onClose();
                        }}
                        className={`px-2 py-1 rounded text-[10px] font-semibold shrink-0 whitespace-nowrap ${
                          isActive
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                        }`}
                      >
                        {isActive ? 'Đang Chạy' : 'Vào Trận'}
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[10px] text-slate-300">
                      <span className="truncate">{s.movementMode.labelVi}</span>
                      <span className={done ? 'text-emerald-400 shrink-0' : 'text-sky-300 shrink-0'}>
                        {done ? 'Hoàn Thành' : `+${s.rewardGold}V`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-3 py-2 border-t border-white/10 bg-[#101725] flex items-center justify-between text-xs text-slate-300">
              <span className="font-mono-tabular">
                {filtered.length.toLocaleString('vi-VN')} kịch bản · Trang {safePage + 1}/{totalPages}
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
                  <div className="text-xs font-semibold text-amber-300">
                    {inspected.id} · {inspected.playerCountLabel}
                  </div>
                  <h3 className="font-display text-sm font-bold text-white mt-0.5 leading-snug">
                    {inspected.title}
                  </h3>
                </div>
                <button
                  onClick={() => {
                    onStartScenario(inspected.id);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold shrink-0 whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" /> Bắt Đầu Trận
                </button>
              </div>

              <div className="mt-3 space-y-2 text-xs">
                <div className="rounded-lg bg-[#0b101b] border border-white/10 p-2.5">
                  <div className="text-[11px] font-semibold text-sky-300 flex items-center gap-1">
                    <Compass className="w-3.5 h-3.5" /> Địa Hình &amp; Tương Tác Môi Trường
                  </div>
                  <div className="text-slate-200 mt-1">{inspected.terrain.nameVi}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{inspected.terrain.envInteractionVi}</div>
                </div>

                <div className="rounded-lg bg-[#0b101b] border border-white/10 p-2.5">
                  <div className="text-[11px] font-semibold text-emerald-300 flex items-center gap-1">
                    <Swords className="w-3.5 h-3.5" /> Cơ Chế Tổ Chức &amp; Di Chuyển
                  </div>
                  <div className="text-slate-200 mt-1">{inspected.organization.factionsRuleVi}</div>
                  <div className="text-[11px] text-amber-200 mt-1">
                    Di chuyển: {inspected.movementMode.labelVi} — {inspected.movementMode.locomotionRuleVi}
                  </div>
                </div>

                <div className="rounded-lg bg-[#0b101b] border border-white/10 p-2.5">
                  <div className="text-[11px] font-semibold text-rose-300 flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5" /> Diễn Biến 4 Chặng &amp; Biến Cố Giữa Trận
                  </div>
                  <ul className="mt-1 space-y-1 text-[11px] text-slate-300">
                    {inspected.flowSummaryVi.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ul>
                </div>

                  <div className="flex items-center justify-between rounded-lg bg-[#0b101b] border border-white/10 px-3 py-2 font-mono-tabular">
                  <span className="text-slate-300">Boss Tham Chiến: {inspected.featuredBossName}</span>
                  <span className="text-amber-300 font-bold">
                    +{inspected.rewardGold} Vàng · +{inspected.rewardEssence} Tinh Hoa
                  </span>
                </div>

                {inspected.wallFirstSiege && (
                  <div className="rounded-lg bg-rose-950/40 border border-rose-400/45 px-3 py-2 text-[11px] text-rose-200">
                    <span className="font-bold">Công Thành Chiến Trước Boss:</span> Tường Thành Chiến Lược xuất hiện trước; chỉ sau khi phá vỡ Tường Thành thì Boss khổng lồ mới xuất trận.
                  </div>
                )}

                <div className="rounded-lg bg-[#0b101b] border border-white/10 p-2.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-amber-300">
                      Chuỗi {inspectedMissions.length} Nhiệm Vụ Cốt Truyện
                    </span>
                    <div className="flex items-center gap-1 font-mono-tabular text-[10px]">
                      <button
                        disabled={missionPage === 0}
                        onClick={() => setMissionPage((p) => Math.max(0, p - 1))}
                        className="px-1.5 py-0.5 rounded bg-white/10 disabled:opacity-40"
                      >
                        &lt;
                      </button>
                      <span className="text-slate-300">
                        {missionPage * 20 + 1}–{Math.min(inspectedMissions.length, (missionPage + 1) * 20)}
                      </span>
                      <button
                        disabled={(missionPage + 1) * 20 >= inspectedMissions.length}
                        onClick={() => setMissionPage((p) => p + 1)}
                        className="px-1.5 py-0.5 rounded bg-white/10 disabled:opacity-40"
                      >
                        &gt;
                      </button>
                    </div>
                  </div>
                  <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
                    {missionPageItems.map((m) => (
                      <div
                        key={m.missionNumber}
                        className="rounded border border-white/5 bg-[#121928] px-2 py-1 text-[10px] flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-100 truncate">{m.titleVi}</div>
                          <div className="text-slate-400 truncate">{m.objectiveVi}</div>
                        </div>
                        <span className="shrink-0 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 font-mono-tabular">
                          {m.stageLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
