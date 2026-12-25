import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Flame,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import {
  BattleDialogueDirector,
  DialogueIntensityOverride,
  DialogueLanguageMode,
  DialogueLineItem,
  DialogueScenarioTestResult,
  VoiceCastProfile,
} from '../engine/BattleDialogueDirector';
import { AudioSettings } from '../engine/AudioTypes';

interface DialogueDirectorModalProps {
  open: boolean;
  director: BattleDialogueDirector | null;
  audioSettings: AudioSettings;
  onUpdateAudioSettings: (patch: Partial<AudioSettings>) => void;
  onClose: () => void;
}

const INTENSITY_MODES: Array<{ id: DialogueIntensityOverride; label: string }> = [
  { id: 'auto', label: 'Tự Động (AI)' },
  { id: 'NORMAL', label: 'Bình Thường' },
  { id: 'AGGRESSIVE', label: 'Khiêu Khích' },
  { id: 'INTENSE', label: 'Gắt (Chửi Mạnh)' },
  { id: 'CHAOTIC', label: 'Hỗn Chiến Điên' },
  { id: 'BOSS_RAGE', label: 'Boss Nổi Điên' },
  { id: 'off', label: 'TẮT' },
];

const LANGUAGE_MODES: Array<{ id: DialogueLanguageMode; label: string; short: string }> = [
  { id: 'vi', label: 'Tiếng Việt (21.5K)', short: 'VI' },
  { id: 'en', label: 'English (21.5K)', short: 'EN' },
  { id: 'both', label: 'Song ngữ VI + EN (43K)', short: 'VI+EN' },
];

const CATEGORIES = [
  { id: 'ALL', label: 'Tất cả (43K)' },
  { id: 'taunt_insult', label: 'Khiêu khích / Chửi' },
  { id: 'chase_flee', label: 'Truy đuổi / Chạy' },
  { id: 'mass_brawl', label: 'Hỗn chiến đông' },
  { id: 'boss_fight', label: 'Đánh Boss' },
  { id: 'ally_call', label: 'Đồng đội gọi nhau' },
  { id: 'revenge_provoke', label: 'Trả thù / Gây sự' },
  { id: 'hurt_pain', label: 'Bị đánh / Đau' },
  { id: 'death_revive', label: 'Chết / Hồi sinh' },
  { id: 'kill_steal', label: 'Cướp mạng / KS' },
  { id: 'skills_ultimate', label: 'Kỹ năng / Tuyệt kỹ' },
  { id: 'fly_jump_dash', label: 'Bay / Nhảy / Dash' },
  { id: 'siege_war', label: 'Công thành' },
  { id: 'victory_celebrate', label: 'Chiến thắng' },
  { id: 'comedy_roast', label: 'Cà khịa hài' },
  { id: 'free_banter', label: 'Hội thoại tự do' },
  { id: 'special_situation', label: 'Tình huống đặc biệt' },
];

const VOICE_SLIDERS: Array<{ key: keyof AudioSettings; label: string }> = [
  { key: 'playerVoiceVolume', label: 'Giọng Nhân Vật Chính (PLAYER_VOICE)' },
  { key: 'allyVoiceVolume', label: 'Giọng Đồng Đội (ALLY_VOICE)' },
  { key: 'enemyVoiceVolume', label: 'Giọng Đối Thủ (ENEMY_VOICE)' },
  { key: 'bossVoiceVolume', label: 'Giọng Boss (BOSS_VOICE)' },
  { key: 'crowdVoiceVolume', label: 'Tiếng Đám Đông (CROWD_VOICE)' },
];

export function DialogueDirectorModal({
  open,
  director,
  audioSettings,
  onUpdateAudioSettings,
  onClose,
}: DialogueDirectorModalProps) {
  const [tab, setTab] = useState<'library' | 'voices' | 'mixer' | 'tests'>('library');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('ALL');
  const [lang, setLang] = useState('ALL');
  const [gender, setGender] = useState('ALL');
  const [profanity, setProfanity] = useState('ALL');
  const [items, setItems] = useState<DialogueLineItem[]>([]);
  const [totalMatches, setTotalMatches] = useState(0);
  const [loading, setLoading] = useState(false);

  const [newText, setNewText] = useState('');
  const [newLang, setNewLang] = useState<'vi' | 'en'>('vi');
  const [newGender, setNewGender] = useState<'male' | 'female'>('male');
  const [newProf, setNewProf] = useState(2);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');

  const [voices, setVoices] = useState<VoiceCastProfile[]>([]);
  const [testResults, setTestResults] = useState<DialogueScenarioTestResult[]>([]);
  const [runningTests, setRunningTests] = useState(false);
  const [intensityMode, setIntensityMode] = useState<DialogueIntensityOverride>('auto');
  const [languageMode, setLanguageMode] = useState<DialogueLanguageMode>('vi');
  const [subsEnabled, setSubsEnabled] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(true);

  const fetchSearch = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams({
        q: query,
        category,
        language: lang,
        gender,
        profanity,
        limit: '40',
        offset: '0',
      });
      const res = await fetch(`/api/dialogue/search?${sp.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      setItems(Array.isArray(data.items) ? data.items : []);
      setTotalMatches(Number(data.total) || 0);
    } catch {
      // Ignore temporary fetch error
    } finally {
      setLoading(false);
    }
  }, [query, category, lang, gender, profanity]);

  useEffect(() => {
    if (!open) return;
    if (director) {
      setIntensityMode(director.getIntensityOverride());
      setLanguageMode(director.getLanguageMode());
      setSubsEnabled(director.isSubtitlesEnabled());
      setVoiceEnabled(director.isVoiceAudioEnabled());
      setVoices(director.getVoiceProfiles());
    }
    void fetch('/DIALOGUE/voice_profiles.json')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => {
        if (Array.isArray(d)) setVoices(d);
      })
      .catch(() => undefined);
    void fetchSearch();
  }, [open, director, fetchSearch]);

  if (!open) return null;

  const handleAddLine = async () => {
    if (!newText.trim()) return;
    try {
      const res = await fetch('/api/dialogue/lines', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: newText.trim(),
          language: newLang,
          gender: newGender,
          category: category === 'ALL' ? 'taunt_insult' : category,
          profanityLevel: newProf,
          triggerEvent: 'PLAYER_SEE_ENEMY',
        }),
      });
      if (res.ok) {
        setNewText('');
        void fetchSearch();
      }
    } catch {
      // Ignore add error
    }
  };

  const handleSaveEdit = async (id: string) => {
    if (!editText.trim()) return;
    await fetch(`/api/dialogue/lines/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: editText.trim() }),
    });
    setEditingId(null);
    void fetchSearch();
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/dialogue/lines/${encodeURIComponent(id)}`, { method: 'DELETE' });
    void fetchSearch();
  };

  const handleRunTests = async () => {
    if (!director) return;
    setRunningTests(true);
    try {
      const res = await director.runScenarioTests();
      setTestResults(res);
    } finally {
      setRunningTests(false);
    }
  };

  const analytics = director?.getAnalytics();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex h-[86vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-amber-500/35 bg-[#0e1017] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-amber-500/20 bg-gradient-to-r from-[#1c1310] via-[#141724] to-[#111521] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <Flame className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="text-base font-bold tracking-wide text-amber-200">
                Đạo Diễn Hội Thoại Chiến Trường AI (43.000 Câu · 21.5K VI + 21.5K EN · 50 Giọng)
              </h2>
              <p className="text-[11px] text-slate-400">
                Chế độ:{' '}
                <span className="font-semibold text-sky-300">
                  {languageMode === 'en' ? 'English' : languageMode === 'both' ? 'Song ngữ VI + EN' : 'Tiếng Việt'}
                </span>
                {' · '}Trạng thái:{' '}
                <span className="font-semibold text-rose-300">{analytics?.intensityState || 'AUTO'}</span>
                {' · '}Crowd: {Math.round((analytics?.crowdLayerLevel || 0) * 100)}%
                {' · '}Đang phát: {analytics?.activeVoices || 0} giọng
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-950/80 p-0.5">
              {LANGUAGE_MODES.map((lm) => (
                <button
                  key={lm.id}
                  onClick={() => {
                    setLanguageMode(lm.id);
                    director?.setLanguageMode(lm.id);
                    setLang(lm.id === 'both' ? 'ALL' : lm.id);
                  }}
                  className={`rounded-md px-2 py-1 text-[11px] font-bold transition ${
                    languageMode === lm.id
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {lm.short}
                </button>
              ))}
            </div>
            <button
              onClick={onClose}
              className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 px-5 py-2.5">
          {[
            { id: 'library', label: `Kho Thoại (${totalMatches.toLocaleString()})` },
            { id: 'voices', label: `50 Giọng Nam/Nữ (${voices.length})` },
            { id: 'mixer', label: 'Cường Độ & Mixer Thoại' },
            { id: 'tests', label: 'Kiểm Thử TEST 01–12' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === t.id
                  ? 'border border-amber-400/60 bg-amber-500/20 text-amber-200'
                  : 'border border-slate-700/70 bg-slate-900/60 text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'library' && (
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="grid grid-cols-1 gap-2 md:grid-cols-6">
                <div className="relative md:col-span-2">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Tìm câu thoại, ID, voice..."
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-slate-100 outline-none focus:border-amber-400/60"
                  />
                </div>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <select
                  value={lang}
                  onChange={(e) => setLang(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs"
                >
                  <option value="ALL">VI + EN (43K)</option>
                  <option value="vi">Tiếng Việt</option>
                  <option value="en">English</option>
                </select>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs"
                >
                  <option value="ALL">Nam + Nữ</option>
                  <option value="male">Giọng Nam</option>
                  <option value="female">Giọng Nữ</option>
                </select>
                <select
                  value={profanity}
                  onChange={(e) => setProfanity(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs"
                >
                  <option value="ALL">Mọi mức độ</option>
                  <option value="0">Mức 0 (Thường)</option>
                  <option value="1">Mức 1 (Nhẹ)</option>
                  <option value="2">Mức 2 (Mạnh)</option>
                  <option value="3">Mức 3 (Cực gắt)</option>
                </select>
              </div>

              {/* Quick Add Custom Line */}
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                <input
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                  placeholder="Thêm câu thoại mới của riêng anh..."
                  className="min-w-[240px] flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs outline-none focus:border-amber-400/60"
                />
                <select
                  value={newLang}
                  onChange={(e) => setNewLang(e.target.value as 'vi' | 'en')}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs"
                >
                  <option value="vi">VI</option>
                  <option value="en">EN</option>
                </select>
                <select
                  value={newGender}
                  onChange={(e) => setNewGender(e.target.value as 'male' | 'female')}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs"
                >
                  <option value="male">Nam</option>
                  <option value="female">Nữ</option>
                </select>
                <select
                  value={newProf}
                  onChange={(e) => setNewProf(Number(e.target.value))}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs"
                >
                  <option value={0}>Mức 0</option>
                  <option value={1}>Mức 1</option>
                  <option value={2}>Mức 2</option>
                  <option value={3}>Mức 3</option>
                </select>
                <button
                  onClick={() => void handleAddLine()}
                  className="flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  <Plus className="h-3.5 w-3.5" /> Thêm câu
                </button>
              </div>

              {/* Results List */}
              <div className="space-y-2">
                {loading && <p className="text-xs text-slate-400">Đang tìm kiếm trong 43.000 câu thoại (VI + EN)...</p>}
                {!loading && items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-800/90 bg-slate-900/45 p-3 hover:border-amber-500/30"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      {editingId === item.id ? (
                        <div className="flex gap-2">
                          <input
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                            className="flex-1 rounded border border-amber-400/50 bg-slate-950 px-2 py-1 text-xs"
                          />
                          <button
                            onClick={() => void handleSaveEdit(item.id)}
                            className="rounded bg-emerald-500 px-2.5 py-1 text-xs font-bold text-slate-950"
                          >
                            Lưu
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="rounded border border-slate-700 px-2 py-1 text-xs"
                          >
                            Hủy
                          </button>
                        </div>
                      ) : (
                        <p className="text-sm text-slate-100">{item.text}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
                        <span className="font-mono text-amber-300/90">{item.id}</span>
                        <span>{item.language.toUpperCase()}</span>
                        <span className={item.gender === 'female' ? 'text-pink-300' : 'text-sky-300'}>
                          {item.gender === 'female' ? 'Nữ' : 'Nam'} · {item.voiceId}
                        </span>
                        <span>{item.triggerEvent}</span>
                        <span>{item.emotion}</span>
                        <span className={item.profanityLevel >= 2 ? 'text-rose-400 font-semibold' : 'text-slate-400'}>
                          Cường độ {item.profanityLevel}/3
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        title="Nghe thử TTS"
                        onClick={() => void director?.previewLine(item)}
                        className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 p-1.5 text-emerald-300 hover:bg-emerald-500/25"
                      >
                        <Play className="h-3.5 w-3.5" />
                      </button>
                      <button
                        title="Sửa câu"
                        onClick={() => {
                          setEditingId(item.id);
                          setEditText(item.text);
                        }}
                        className="rounded-lg border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
                      >
                        Sửa
                      </button>
                      <button
                        title="Xóa câu"
                        onClick={() => void handleDelete(item.id)}
                        className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'voices' && (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
              {voices.map((v) => (
                <div
                  key={v.voiceId}
                  className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 hover:border-amber-500/35"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Users className={`h-4 w-4 ${v.gender === 'female' ? 'text-pink-400' : 'text-sky-400'}`} />
                      <span className="text-sm font-bold text-slate-100">{v.name}</span>
                    </div>
                    <span className="font-mono text-[10px] text-amber-300">{v.voiceId}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-300">{v.labelVi}</p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Pitch {v.pitchShiftCents > 0 ? `+${v.pitchShiftCents}` : v.pitchShiftCents}c · Tốc độ {v.rate}x ·{' '}
                    {v.geminiVoice}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-500">
                    Cửa miệng: &ldquo;{v.signatureSlang}&rdquo; · {v.laughStyle}
                  </p>
                </div>
              ))}
            </div>
          )}

          {tab === 'mixer' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-sky-300">
                  <Sparkles className="h-4 w-4" /> Ngôn Ngữ Thoại &amp; Bình Luận Chiến Trường
                </h3>
                <div className="mb-4 flex flex-wrap gap-2">
                  {LANGUAGE_MODES.map((lm) => (
                    <button
                      key={lm.id}
                      onClick={() => {
                        setLanguageMode(lm.id);
                        director?.setLanguageMode(lm.id);
                        setLang(lm.id === 'both' ? 'ALL' : lm.id);
                      }}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        languageMode === lm.id
                          ? 'border border-sky-400/70 bg-sky-500/25 text-sky-100'
                          : 'border border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {lm.label}
                    </button>
                  ))}
                </div>
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-amber-200">
                  <Sparkles className="h-4 w-4" /> Cường Độ Ngôn Ngữ Chiến Trường (Profanity Intensity Director)
                </h3>
                <div className="flex flex-wrap gap-2">
                  {INTENSITY_MODES.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => {
                        setIntensityMode(m.id);
                        director?.setIntensityOverride(m.id);
                      }}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        intensityMode === m.id
                          ? 'border border-rose-400/70 bg-rose-500/25 text-rose-100'
                          : 'border border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap gap-4 text-xs">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={voiceEnabled}
                      onChange={(e) => {
                        setVoiceEnabled(e.target.checked);
                        director?.setVoiceAudioEnabled(e.target.checked);
                      }}
                    />
                    Bật giọng thoại nhân vật (TTS Neural)
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={subsEnabled}
                      onChange={(e) => {
                        setSubsEnabled(e.target.checked);
                        director?.setSubtitlesEnabled(e.target.checked);
                      }}
                    />
                    Hiển thị phụ đề chiến đấu
                  </label>
                </div>
              </div>

              <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                <h3 className="flex items-center gap-2 text-sm font-bold text-amber-200">
                  <Volume2 className="h-4 w-4" /> Âm Lượng Riêng Từng Kênh Thoại
                </h3>
                {VOICE_SLIDERS.map(({ key, label }) => {
                  const val = Number(audioSettings[key] ?? 0.8);
                  return (
                    <div key={key} className="space-y-1">
                      <div className="flex justify-between text-xs text-slate-300">
                        <span>{label}</span>
                        <span className="font-mono text-amber-300">{Math.round(val * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        value={val}
                        onChange={(e) => onUpdateAudioSettings({ [key]: Number(e.target.value) })}
                        className="w-full accent-amber-400"
                      />
                    </div>
                  );
                })}
                <p className="pt-2 text-[11px] text-slate-400">
                  Lưu ý: Kênh <strong>MAIN_COMMENTATOR</strong> (Bình luận viên tiếng Việt) được giữ nguyên độc lập và điều chỉnh riêng trong Cài đặt Âm thanh.
                </p>
              </div>

              {analytics && (
                <div className="grid grid-cols-2 gap-2.5 text-xs md:grid-cols-4">
                  <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                    <div className="text-slate-400">Câu đã nạp RAM</div>
                    <div className="mt-1 text-lg font-bold text-amber-300">{analytics.totalLinesLoaded.toLocaleString()}</div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                    <div className="text-slate-400">Đã phát / Chặn lặp</div>
                    <div className="mt-1 text-lg font-bold text-emerald-300">
                      {analytics.linesPlayedAudio} / {analytics.linesBlockedDedup}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                    <div className="text-slate-400">TTS Cache Hit/Miss</div>
                    <div className="mt-1 text-lg font-bold text-sky-300">
                      {analytics.cacheHits} / {analytics.cacheMisses}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                    <div className="text-slate-400">Độ trễ trung bình</div>
                    <div className="mt-1 text-lg font-bold text-rose-300">{analytics.avgLatencyMs} ms</div>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'tests' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-300">
                  Chạy bộ kiểm thử thực tế 12 kịch bản (2 → 1.000 nhân vật, Boss, Công thành, tranh KS).
                </p>
                <button
                  disabled={runningTests}
                  onClick={() => void handleRunTests()}
                  className="rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                >
                  {runningTests ? 'Đang chạy TEST 01–12...' : 'Chạy TEST 01–12'}
                </button>
              </div>
              <div className="space-y-2">
                {testResults.map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      {t.pass ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <XCircle className="h-4 w-4 text-rose-400" />
                      )}
                      <span className="font-bold text-amber-300">{t.id}</span>
                      <span className="text-slate-100">{t.name}</span>
                      <span className="text-slate-400">({t.units} NV)</span>
                    </div>
                    <div className="flex flex-wrap gap-3 font-mono text-[11px] text-slate-300">
                      <span>Unique {t.uniqueLines}/{t.linesTriggered}</span>
                      <span>Lặp: {t.duplicates}</span>
                      <span>Nam/Nữ: {t.maleCount}/{t.femaleCount}</span>
                      <span>Gắt: {t.profanityPct}%</span>
                      <span>Crowd: {Math.round(t.crowdLevel * 100)}%</span>
                      <span className="text-emerald-300">{t.latencyMs}ms</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
