import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Crown,
  Lock,
  Play,
  ScrollText,
  Search,
  Swords,
  Users,
  X,
} from 'lucide-react';
import { ScenarioHudSnapshot } from '../engine/BattleDirector';
import {
  getScenarioMissions,
  MISSIONS_PER_SCENARIO,
  SCENARIO_BY_ID,
  SCENARIO_DATABASE,
} from '../engine/ScenarioDatabase';
import { StoryCampaignSaveState } from '../engine/SaveSystem';
import { STORY_CHAPTERS, STORY_MISSIONS_200 } from '../engine/StoryMissionDatabase';
import { QuestItem } from '../types/game';

interface QuestDrawerProps {
  open: boolean;
  onClose: () => void;
  quests: QuestItem[];
  onClaimReward: (questId: string) => void;
  activeScenario?: ScenarioHudSnapshot | null;
  onStartScenario?: (scenarioId: string) => void;
  storyCampaign?: StoryCampaignSaveState;
  onStartStoryMission?: (missionId: string) => void;
}

const ACT_RANGES: Array<{ label: string; min: number; max: number }> = [
  { label: 'Tất Cả (200)', min: 1, max: 200 },
  { label: 'Hồi I (1–40)', min: 1, max: 40 },
  { label: 'Hồi II (41–80)', min: 41, max: 80 },
  { label: 'Hồi III (81–120)', min: 81, max: 120 },
  { label: 'Hồi IV (121–160)', min: 121, max: 160 },
  { label: 'Hồi V (161–200)', min: 161, max: 200 },
];

export const QuestDrawer: React.FC<QuestDrawerProps> = ({
  open,
  onClose,
  quests,
  onClaimReward,
  activeScenario,
  onStartScenario,
  storyCampaign,
  onStartStoryMission,
}) => {
  const [tab, setTab] = useState<'story200' | 'campaign200' | 'bounty'>('story200');
  const [selectedChapter, setSelectedChapter] = useState<number>(0); // 0 = All Chapters
  const [storyQuery, setStoryQuery] = useState<string>('');
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>('');
  const [actIdx, setActIdx] = useState<number>(0);
  const [query, setQuery] = useState<string>('');

  const resolvedScenarioId = selectedScenarioId || activeScenario?.id || SCENARIO_DATABASE[0].id;
  const scenario = SCENARIO_BY_ID[resolvedScenarioId] || SCENARIO_DATABASE[0];

  const all200Missions = useMemo(() => getScenarioMissions(scenario.id), [scenario.id]);

  const completedStorySet = useMemo(
    () => new Set(storyCampaign?.completedMissionIds || []),
    [storyCampaign?.completedMissionIds],
  );

  const filteredStoryMissions = useMemo(() => {
    const q = storyQuery.trim().toLowerCase();
    return STORY_MISSIONS_200.filter((m) => {
      if (selectedChapter > 0 && m.chapter !== selectedChapter) return false;
      if (!q) return true;
      return (
        m.id.toLowerCase().includes(q) ||
        m.titleVi.toLowerCase().includes(q) ||
        m.storyLoreVi.toLowerCase().includes(q) ||
        m.mapNameVi.toLowerCase().includes(q) ||
        m.zoneNameVi.toLowerCase().includes(q) ||
        (m.bossName && m.bossName.toLowerCase().includes(q))
      );
    });
  }, [selectedChapter, storyQuery]);

  const filteredMissions = useMemo(() => {
    const range = ACT_RANGES[actIdx] || ACT_RANGES[0];
    const q = query.trim().toLowerCase();
    return all200Missions.filter((m) => {
      if (m.missionNumber < range.min || m.missionNumber > range.max) return false;
      if (!q) return true;
      return (
        m.titleVi.toLowerCase().includes(q) ||
        m.objectiveVi.toLowerCase().includes(q) ||
        m.stageLabel.toLowerCase().includes(q) ||
        String(m.missionNumber).includes(q)
      );
    });
  }, [all200Missions, actIdx, query]);

  const isInspectingActive = Boolean(activeScenario && activeScenario.id === scenario.id);
  const activeMissionNumber = isInspectingActive && activeScenario ? activeScenario.missionIndex : 1;

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-2xl border border-amber-400/35 bg-[#0f1522] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-white/10 bg-[#151c2c]">
          <div className="flex items-center gap-2.5">
            <ScrollText className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Chiến Dịch Cốt Truyện 200 Nhiệm Vụ &amp; Kịch Bản Đại Chiến
              </h2>
              <p className="text-xs text-slate-400">
                10 Chương Thế Giới · Hoàn thành {completedStorySet.size}/200 nhiệm vụ cốt truyện · Đang theo dõi:{' '}
                {storyCampaign?.currentMissionId || 'SM-001'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setTab('story200')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                tab === 'story200'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              Cốt Truyện 200 NV ({completedStorySet.size}/200)
            </button>
            <button
              onClick={() => setTab('campaign200')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                tab === 'campaign200'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              200 NV Kịch Bản
            </button>
            <button
              onClick={() => setTab('bounty')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                tab === 'bounty'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              Thưởng Ngày ({quests.length})
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Đóng bảng nhiệm vụ"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {tab === 'story200' ? (
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* Chapter Filters & Search */}
            <div className="px-5 py-3.5 border-b border-white/10 bg-[#111927] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1">
                  <button
                    onClick={() => setSelectedChapter(0)}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors ${
                      selectedChapter === 0
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    Tất Cả (200)
                  </button>
                  {STORY_CHAPTERS.map((ch) => (
                    <button
                      key={ch.chapter}
                      onClick={() => setSelectedChapter(ch.chapter)}
                      className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                        selectedChapter === ch.chapter
                          ? 'bg-sky-400 text-slate-950'
                          : 'bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                      title={ch.titleVi}
                    >
                      Ch.{ch.chapter}
                    </button>
                  ))}
                </div>

                <div className="relative min-w-[220px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={storyQuery}
                    onChange={(e) => setStoryQuery(e.target.value)}
                    placeholder="Tìm SM-001..200, Boss, Đại lục..."
                    className="w-full rounded-lg border border-white/10 bg-[#0b101b] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              {selectedChapter > 0 && (
                <div className="rounded-lg border border-sky-400/25 bg-[#0b1322] px-3 py-2 text-xs text-slate-300">
                  <span className="font-bold text-amber-300">
                    {STORY_CHAPTERS[selectedChapter - 1].titleVi}:{' '}
                  </span>
                  {STORY_CHAPTERS[selectedChapter - 1].loreVi}
                </div>
              )}
            </div>

            {/* 200 Story Missions Grid */}
            <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-3 content-start">
              {filteredStoryMissions.map((m) => {
                const isDone = completedStorySet.has(m.id);
                const isCurrent = storyCampaign?.currentMissionId === m.id;
                const prevDone =
                  !m.unlockCondition.requiredMissionId ||
                  completedStorySet.has(m.unlockCondition.requiredMissionId) ||
                  isCurrent;
                const curProg = storyCampaign?.missionProgress[m.id] || 0;
                const pct = isDone
                  ? 100
                  : Math.min(100, Math.round((curProg / Math.max(1, m.requiredCount)) * 100));

                return (
                  <div
                    key={m.id}
                    className={`rounded-xl border p-3.5 space-y-2 transition-colors ${
                      isCurrent
                        ? 'border-amber-400 bg-amber-500/10'
                        : isDone
                          ? 'border-emerald-500/40 bg-emerald-950/20'
                          : 'border-white/10 bg-[#151c2b]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-400">
                          <span>{m.id}</span>
                          <span>·</span>
                          <span className="truncate">{m.mapNameVi}</span>
                        </div>
                        <h3 className="text-xs font-bold text-white mt-0.5 truncate">{m.titleVi}</h3>
                      </div>
                      {isDone ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 whitespace-nowrap">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Hoàn Thành
                        </span>
                      ) : isCurrent ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 whitespace-nowrap">
                          <Swords className="w-3.5 h-3.5" /> Đang Làm
                        </span>
                      ) : !prevDone ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 whitespace-nowrap">
                          <Lock className="w-3 h-3" /> Cần {m.unlockCondition.requiredMissionId}
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono-tabular text-sky-300 whitespace-nowrap">
                          Lv.{m.recommendedLevel}+
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-slate-400 leading-relaxed">{m.storyLoreVi}</p>
                    <p className="text-xs font-medium text-slate-200">{m.objectiveTextVi}</p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <Compass className="w-3 h-3 text-sky-400" />
                        {m.zoneNameVi} ({m.zoneCoords[0]}, {m.zoneCoords[1]})
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3 h-3 text-emerald-400" />
                        {m.participantNames.join(', ')}
                      </span>
                      {m.bossName && (
                        <span className="inline-flex items-center gap-1 text-rose-300 font-semibold">
                          <Crown className="w-3 h-3 text-rose-400" />
                          Boss: {m.bossName}
                        </span>
                      )}
                    </div>

                    <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-200 ${
                          isDone ? 'bg-emerald-500' : 'bg-amber-400'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
                      <span className="font-mono-tabular text-amber-200/90">
                        +{m.rewards.xp} XP · +{m.rewards.gold}V · +{m.rewards.essence}TH
                      </span>
                      {onStartStoryMission && (
                        <button
                          onClick={() => {
                            onStartStoryMission(m.id);
                            onClose();
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                            isCurrent
                              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                              : 'bg-sky-500/85 hover:bg-sky-400 text-slate-950'
                          }`}
                        >
                          <Play className="w-3 h-3" />
                          {isCurrent ? 'Tiếp Tục Nhiệm Vụ' : 'Nhận & Tới Chiến Trường'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : tab === 'campaign200' ? (
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* Controls & Filter Bar */}
            <div className="px-5 py-3.5 border-b border-white/10 bg-[#111927] space-y-2.5">
              <div className="flex flex-wrap items-center gap-2.5 justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-xs text-slate-400 font-medium">Kịch bản:</label>
                  <select
                    value={scenario.id}
                    onChange={(e) => setSelectedScenarioId(e.target.value)}
                    className="rounded-lg border border-white/15 bg-[#0b101b] px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-amber-400 max-w-xs"
                  >
                    {scenario.index > 120 && (
                      <option value={scenario.id}>
                        {scenario.id} · {scenario.title}
                      </option>
                    )}
                    {SCENARIO_DATABASE.slice(0, 120).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.id} · {s.title}
                      </option>
                    ))}
                  </select>
                  {onStartScenario && (
                    <button
                      onClick={() => {
                        onStartScenario(scenario.id);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors"
                    >
                      <Play className="w-3.5 h-3.5" />
                      {isInspectingActive ? 'Đang Chạy Kịch Bản Này' : 'Vào Kịch Bản Này'}
                    </button>
                  )}
                </div>

                <div className="relative min-w-[210px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Tìm nhiệm vụ 1..200..."
                    className="w-full rounded-lg border border-white/10 bg-[#0b101b] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {ACT_RANGES.map((act, idx) => (
                    <button
                      key={act.label}
                      onClick={() => setActIdx(idx)}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors ${
                        actIdx === idx
                          ? 'bg-sky-500 text-slate-950'
                          : 'bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {act.label}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] font-mono-tabular text-amber-300">
                  Hiển thị {filteredMissions.length}/{MISSIONS_PER_SCENARIO} nhiệm vụ
                </span>
              </div>
            </div>

            {/* All 200 Missions List */}
            <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-3 content-start">
              {filteredMissions.map((m) => {
                const isDone = isInspectingActive
                  ? activeScenario?.completed || m.missionNumber < activeMissionNumber
                  : false;
                const isCurrent = isInspectingActive && !activeScenario?.completed && m.missionNumber === activeMissionNumber;
                return (
                  <div
                    key={m.missionNumber}
                    className={`rounded-xl border p-3.5 space-y-2 transition-colors ${
                      isCurrent
                        ? 'border-amber-400 bg-amber-500/12'
                        : isDone
                          ? 'border-emerald-500/40 bg-emerald-950/20'
                          : 'border-white/10 bg-[#151c2b]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-400">
                          {m.stageLabel}
                        </span>
                        <h3 className="text-xs font-bold text-white mt-0.5">{m.titleVi}</h3>
                      </div>
                      {isDone ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 whitespace-nowrap">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Hoàn Thành
                        </span>
                      ) : isCurrent ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 whitespace-nowrap">
                          <Swords className="w-3.5 h-3.5" /> Đang Làm
                        </span>
                      ) : (
                        <span className="text-[11px] font-mono-tabular text-slate-400 whitespace-nowrap">
                          Mục tiêu: {m.targetCount}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-300/90 leading-relaxed">{m.objectiveVi}</p>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
            {quests.map((q) => {
              const pct = Math.min(100, Math.round((q.current / q.required) * 100));
              return (
                <div key={q.id} className="p-4 rounded-lg border border-white/10 bg-[#151c2b] space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-white">{q.title}</h3>
                      <p className="text-xs text-slate-400 mt-1">{q.description}</p>
                    </div>
                    <span className="text-xs font-mono-tabular text-amber-300 whitespace-nowrap">
                      {q.current}/{q.required}
                    </span>
                  </div>

                  <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        q.completed ? 'bg-emerald-500' : 'bg-sky-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <div className="text-slate-400 font-mono-tabular">
                      Thưởng: +{q.rewardXp} XP · +{q.rewardGold} Vàng
                    </div>
                    {q.claimed ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                        <CheckCircle2 className="w-4 h-4" /> Đã Nhận Thưởng
                      </span>
                    ) : q.completed ? (
                      <button
                        onClick={() => onClaimReward(q.id)}
                        className="px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold transition-colors"
                      >
                        Nhận Thưởng
                      </button>
                    ) : (
                      <span className="text-slate-500">Đang Thực Hiện</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
