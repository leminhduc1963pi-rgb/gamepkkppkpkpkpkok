import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  BarChart3,
  CheckCircle2,
  ClipboardCopy,
  Compass,
  Download,
  Plus,
  Rocket,
  Scale,
  ShieldCheck,
  Swords,
  ThumbsUp,
  Trash2,
  Users,
} from 'lucide-react';
import {
  downloadPressKitAssets,
  DROP_RATES_TRANSPARENCY,
  FACTION_INFO,
  FAIR_PLAY_CHARTER,
  LfgPostItem,
  PollItem,
  PortalApi,
  PublicPlayerProfile,
  RoadmapItem,
  SelfPortalUser,
  SERVER_SHARDS,
  ServerShardId,
  WebMissionItem,
} from '../platform/onlinePortalClient';
import { qrMatrixToSvgPath } from '../platform/qrSvg';

export const OfflineQrBadge: React.FC<{ url: string; caption?: string; sizePx?: number }> = ({
  url,
  caption,
  sizePx = 112,
}) => {
  const qr = useMemo(() => qrMatrixToSvgPath(url), [url]);
  return (
    <div className="inline-flex flex-col items-center gap-1.5 rounded-lg border border-[#8a7243]/40 bg-[#0d0a07] p-2.5">
      <div className="rounded bg-white p-1.5" style={{ width: sizePx, height: sizePx }}>
        <svg viewBox={qr.viewBox} className="w-full h-full" shapeRendering="crispEdges">
          <path d={qr.path} fill="#0b0d12" />
        </svg>
      </div>
      {caption && <span className="text-[10px] text-[#cbb88f] text-center max-w-[130px] leading-tight">{caption}</span>}
    </div>
  );
};

export const RoadmapAndPollsSection: React.FC<{
  currentUser: SelfPortalUser | null;
  onToast: (msg: string) => void;
}> = ({ currentUser, onToast }) => {
  const [roadmap, setRoadmap] = useState<RoadmapItem[]>([]);
  const [polls, setPolls] = useState<PollItem[]>([]);

  const loadData = () => {
    void PortalApi.getRoadmap().then((r) => setRoadmap(r.items)).catch(() => undefined);
    void PortalApi.getPolls().then((p) => setPolls(p.items)).catch(() => undefined);
  };

  useEffect(() => {
    loadData();
  }, [currentUser?.uid]);

  return (
    <div className="grid lg:grid-cols-2 gap-4 text-xs">
      {/* Public Development Roadmap */}
      <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-3">
        <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
          <Rocket className="w-4 h-4" /> Lộ Trình Phát Triển Công Khai (Public Roadmap)
        </h3>
        <div className="space-y-2">
          {roadmap.map((rm) => (
            <div
              key={rm.id}
              className="rounded-lg border border-white/10 bg-[#100d09] p-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="text-[10px] font-bold uppercase tracking-wider">
                  <span
                    className={
                      rm.status === 'shipped'
                        ? 'text-emerald-300'
                        : rm.status === 'in_progress'
                          ? 'text-sky-300'
                          : 'text-amber-300'
                    }
                  >
                    {rm.status === 'shipped' ? 'ĐÃ PHÁT HÀNH' : rm.status === 'in_progress' ? 'ĐANG LÀM' : 'DỰ KIẾN'}
                  </span>
                  <span className="text-[#9f8f70] ml-2 font-mono-tabular">{rm.quarter}</span>
                </div>
                <div className="font-semibold text-white">{rm.titleVi}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  void PortalApi.upvoteRoadmap(rm.id)
                    .then(() => {
                      loadData();
                      onToast('Đã bình chọn cho mục lộ trình!');
                    })
                    .catch((err) => onToast(err instanceof Error ? err.message : 'Vui lòng đăng nhập để bình chọn'));
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#8a7243]/60 bg-[#1b150e] hover:bg-[#2a2117] font-mono-tabular font-bold text-[#f3d58a] shrink-0"
              >
                <ThumbsUp className="w-3.5 h-3.5" /> {rm.upvotes}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Live Community Polls */}
      <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-3">
        <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
          <BarChart3 className="w-4 h-4" /> Bình Chọn Cộng Đồng Trực Tiếp (Live Polls)
        </h3>
        {polls.length === 0 ? (
          <div className="text-[#9f8f70] py-4">Chưa có cuộc bình chọn nào đang mở.</div>
        ) : (
          <div className="space-y-3">
            {polls.map((poll) => {
              const total = Math.max(1, poll.totalVotes);
              return (
                <div key={poll.id} className="rounded-lg border border-white/10 bg-[#100d09] p-3 space-y-2.5">
                  <div className="font-bold text-white">{poll.questionVi}</div>
                  <div className="space-y-2">
                    {poll.options.map((opt) => {
                      const pct = Math.round((opt.votes / total) * 100);
                      const picked = poll.myVote === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={Boolean(poll.myVote)}
                          onClick={() => {
                            void PortalApi.votePoll(poll.id, opt.id)
                              .then(() => {
                                loadData();
                                onToast('Cảm ơn bạn đã bỏ phiếu cộng đồng!');
                              })
                              .catch((err) => onToast(err instanceof Error ? err.message : 'Vui lòng đăng nhập để bình chọn'));
                          }}
                          className={`w-full text-left rounded-lg border p-2 transition-colors ${
                            picked
                              ? 'border-emerald-400/70 bg-[#0e2219]'
                              : 'border-[#8a7243]/35 bg-[#15110c] hover:bg-[#1f1911] disabled:hover:bg-[#15110c]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                            <span className="text-[#efe6cf]">{opt.labelVi}</span>
                            <span className="font-mono-tabular text-[#f3d58a] shrink-0">
                              {opt.votes} ({pct}%)
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full rounded-sm sro-groove overflow-hidden">
                            <div
                              className={`h-full ${picked ? 'bg-emerald-400' : 'bg-[#c8a55b]'}`}
                              style={{ width: `${Math.max(4, pct)}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="text-[10px] text-[#9f8f70]">
                    Tổng: {poll.totalVotes} phiếu {poll.myVote ? '· Bạn đã bỏ phiếu' : '· Bấm vào lựa chọn để vote'}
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

export const LfgPartyBoardSection: React.FC<{
  currentUser: SelfPortalUser | null;
  onToast: (msg: string) => void;
}> = ({ currentUser, onToast }) => {
  const [posts, setPosts] = useState<LfgPostItem[]>([]);
  const [role, setRole] = useState<LfgPostItem['role']>('dps');
  const [shardId, setShardId] = useState<ServerShardId>(currentUser?.shardId || 'asia-vn-s1');
  const [goal, setGoal] = useState('');

  const loadLfg = () => {
    void PortalApi.getLfg().then((r) => setPosts(r.items)).catch(() => undefined);
  };

  useEffect(() => {
    loadLfg();
  }, []);

  return (
    <div className="space-y-4 text-xs">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
          <Users className="w-4 h-4" /> Bảng Chiêu Mộ Tổ Đội Săn Boss Liên Cụm (Tự Xóa Sau 2 Giờ)
        </h3>
        <button
          type="button"
          onClick={loadLfg}
          className="px-2.5 py-1 rounded border border-[#8a7243]/50 bg-[#1a1510] text-[11px] font-semibold"
        >
          Làm Mới
        </button>
      </div>

      {currentUser && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void PortalApi.postLfg(role, goal, shardId)
              .then(() => {
                setGoal('');
                loadLfg();
                onToast('Đã đăng tin Chiêu Mộ Tổ Đội (tự hoàn thành Nhiệm Vụ Web)!');
              })
              .catch((err) => onToast(err instanceof Error ? err.message : 'Lỗi đăng tin LFG'));
          }}
          className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-3.5 grid sm:grid-cols-12 gap-2 items-center"
        >
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as LfgPostItem['role'])}
            className="sm:col-span-2 rounded border border-[#8a7243]/50 bg-[#0d0a07] px-2.5 py-2 text-white"
          >
            <option value="dps">Chủ Lực (DPS)</option>
            <option value="tank">Đỡ Đòn (Tank)</option>
            <option value="mobility">Thần Hành (Scout)</option>
          </select>
          <select
            value={shardId}
            onChange={(e) => setShardId(e.target.value as ServerShardId)}
            className="sm:col-span-3 rounded border border-[#8a7243]/50 bg-[#0d0a07] px-2.5 py-2 text-white"
          >
            {SERVER_SHARDS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            minLength={4}
            maxLength={110}
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="Mục tiêu (VD: Tìm 2 bạn lập đội phá Kịch bản Boss Tam Đầu Hỏa Long)..."
            className="sm:col-span-5 rounded border border-[#8a7243]/50 bg-[#0d0a07] px-3 py-2 text-white"
          />
          <button
            type="submit"
            className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded bg-[#c8a55b] hover:bg-[#dfba6b] text-[#140f09] font-bold whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" /> Đăng LFG
          </button>
        </form>
      )}

      {posts.length === 0 ? (
        <div className="rounded-xl border border-[#8a7243]/35 bg-[#14100b] p-6 text-center text-[#9f8f70]">
          Chưa có tổ đội nào đang chiêu mộ. Hãy là người đầu tiên mở phòng tìm đồng đội!
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-3">
          {posts.map((p) => (
            <div key={p.id} className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-white truncate">
                  {p.displayName} <span className="text-[#9f8f70] font-normal">@{p.handle}</span>
                </div>
                <span className="font-mono-tabular text-[11px] font-bold text-sky-300 shrink-0 uppercase">
                  {p.role} · {p.powerScore.toLocaleString('vi-VN')} Lực
                </span>
              </div>
              <p className="text-[#efe6cf]">{p.goal}</p>
              <div className="flex items-center justify-between text-[10px] text-[#9f8f70] pt-1">
                <span>Cụm: {p.shardId} · {new Date(p.createdAt).toLocaleTimeString('vi-VN')}</span>
                {currentUser?.uid === p.uid && (
                  <button
                    type="button"
                    onClick={() => void PortalApi.deleteLfg(p.id).then(loadLfg)}
                    className="inline-flex items-center gap-1 text-rose-300 hover:underline"
                  >
                    <Trash2 className="w-3 h-3" /> Gỡ tin
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const DailyWebMissionsCard: React.FC<{
  currentUser: SelfPortalUser;
  onUserUpdated: (user: SelfPortalUser) => void;
  onToast: (msg: string) => void;
}> = ({ currentUser, onUserUpdated, onToast }) => {
  const [missions, setMissions] = useState<WebMissionItem[]>([]);
  const [missionDate, setMissionDate] = useState('');

  const loadMissions = () => {
    void PortalApi.getWebMissions()
      .then((res) => {
        setMissions(res.items);
        setMissionDate(res.date);
      })
      .catch(() => undefined);
  };

  useEffect(() => {
    loadMissions();
  }, [currentUser.uid]);

  return (
    <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
          <Compass className="w-4 h-4" /> 4 Nhiệm Vụ Web Hàng Ngày (Làm mới 00:00 UTC+7 · {missionDate || 'Hôm nay'})
        </h3>
        <span className="font-mono-tabular text-emerald-300 font-bold">
          {missions.filter((m) => m.claimed).length}/{missions.length} Đã nhận
        </span>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {missions.map((m) => (
          <div
            key={m.id}
            className={`rounded-lg border p-3 flex flex-col justify-between gap-2 ${
              m.claimed
                ? 'border-emerald-400/50 bg-[#0e2219]'
                : m.completed
                  ? 'border-[#f3d58a]/70 bg-[#1c160e]'
                  : 'border-[#8a7243]/35 bg-[#100d09]'
            }`}
          >
            <div>
              <div className="font-bold text-white leading-snug">{m.titleVi}</div>
              <div className="font-mono-tabular text-[11px] text-[#f3d58a] mt-1">+{m.rewardPoints} Điểm Web</div>
            </div>
            <button
              type="button"
              disabled={!m.completed || m.claimed}
              onClick={() => {
                void PortalApi.claimWebMission(m.id)
                  .then((res) => {
                    onUserUpdated(res.user);
                    loadMissions();
                    onToast(`Hoàn thành nhiệm vụ Web (+${res.rewardPoints} Điểm Web)!`);
                  })
                  .catch((err) => onToast(err instanceof Error ? err.message : 'Chưa thể nhận thưởng'));
              }}
              className="w-full py-1.5 rounded font-bold text-[11px] bg-[#c8a55b] disabled:bg-white/10 disabled:text-[#9f8f70] text-[#140f09] whitespace-nowrap"
            >
              {m.claimed ? 'Đã Nhận Thưởng' : m.completed ? 'Nhận Thưởng' : 'Đang Thực Hiện'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export const TransparencyAndPressKitSection: React.FC<{ onToast: (msg: string) => void }> = ({ onToast }) => {
  return (
    <div className="grid lg:grid-cols-2 gap-4 text-xs">
      <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-3">
        <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
          <Scale className="w-4 h-4" /> Minh Bạch Công Thức & Tỉ Lệ Phần Thưởng Quốc Tế
        </h3>
        <div className="space-y-2">
          {DROP_RATES_TRANSPARENCY.map((row) => (
            <div key={row.categoryVi} className="rounded-lg border border-white/10 bg-[#100d09] p-2.5 space-y-0.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-white">{row.categoryVi}</span>
                <span className="font-mono-tabular text-[11px] text-emerald-300 font-semibold">
                  {row.formulaOrRateVi}
                </span>
              </div>
              <p className="text-[11px] text-[#cbb88f]">{row.noteVi}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-3 flex flex-col justify-between">
        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" /> Bộ Quy Tắc Ứng Xử & Fair-Play Cộng Đồng
          </h3>
          <ul className="space-y-1.5 text-[#cbb88f] list-disc list-inside leading-relaxed">
            {FAIR_PLAY_CHARTER.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </div>

        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-bold text-white">Bộ Tài Nguyên Truyền Thông (Press Kit)</div>
            <div className="text-[11px] text-[#9f8f70]">Logo Vector SVG + Bản Thông Tin Phát Hành Quốc Tế (.md)</div>
          </div>
          <button
            type="button"
            onClick={() => {
              downloadPressKitAssets();
              onToast('Đã tải xuống Logo SVG & Press Fact-Sheet!');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#c8a55b] hover:bg-[#dfba6b] text-[#140f09] font-bold whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" /> Tải Press Kit (.SVG + .MD)
          </button>
        </div>
      </div>
    </div>
  );
};

export const PlayerDeepLinkProfileModal: React.FC<{
  profile: PublicPlayerProfile | null;
  myPowerScore: number;
  currentUser: SelfPortalUser | null;
  onClose: () => void;
  onUserUpdated: (user: SelfPortalUser) => void;
  onToast: (msg: string) => void;
}> = ({ profile, myPowerScore, currentUser, onClose, onUserUpdated, onToast }) => {
  if (!profile) return null;
  const profileUrl = `${window.location.origin}/?player=${encodeURIComponent(profile.handle)}`;
  const powerDelta = profile.powerScore - myPowerScore;
  const isBlocked = Boolean(
    currentUser?.blockedHandles?.some((h) => h.toLowerCase() === profile.handle.toLowerCase()),
  );

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
    >
      <div
        className="sro-panel w-full max-w-lg rounded-xl p-5 space-y-4 text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold text-[#f3d58a] flex items-center gap-1.5">
              <span>{profile.webTitle}</span>
              {profile.fairPlayVerified && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
            </div>
            <div className="text-lg font-display font-bold text-white">{profile.displayName}</div>
            <div className="text-[#9f8f70] font-mono-tabular">
              @{profile.handle} · {FACTION_INFO[profile.faction].nameVi}
              {profile.clanTag ? ` · [${profile.clanTag}]` : ''}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 whitespace-nowrap"
          >
            Đóng
          </button>
        </div>

        <p className="text-[#cbb88f]">{profile.bio}</p>

        <div className="grid sm:grid-cols-3 gap-2 rounded-lg bg-[#100d09] p-3 font-mono-tabular">
          <div>
            <div className="text-[#9f8f70]">Cấp Độ</div>
            <div className="font-bold text-white">Lv.{profile.level}</div>
          </div>
          <div>
            <div className="text-[#9f8f70]">Boss Đã Hạ</div>
            <div className="font-bold text-rose-300">{profile.bossesDefeated}</div>
          </div>
          <div>
            <div className="text-[#9f8f70]">Chiến Lực BXH</div>
            <div className="font-bold text-[#f3d58a]">{profile.powerScore.toLocaleString('vi-VN')}</div>
          </div>
        </div>

        {/* Friendly Duel Power Comparison + Deep Link QR */}
        <div className="grid sm:grid-cols-2 gap-3 items-center rounded-lg border border-[#8a7243]/35 bg-[#120e0a] p-3">
          <div className="space-y-2">
            <div className="font-bold text-[#f3d58a] flex items-center gap-1.5">
              <Swords className="w-3.5 h-3.5" /> So Sánh Chiến Lực Giao Hữu
            </div>
            <div className="text-[#efe6cf]">
              Bạn: <strong className="font-mono-tabular">{myPowerScore.toLocaleString('vi-VN')}</strong> · Đối thủ:{' '}
              <strong className="font-mono-tabular">{profile.powerScore.toLocaleString('vi-VN')}</strong>
            </div>
            <div className={powerDelta > 0 ? 'text-amber-300 font-semibold' : 'text-emerald-300 font-semibold'}>
              {powerDelta > 0
                ? `Đối thủ nhỉnh hơn ${powerDelta.toLocaleString('vi-VN')} Lực`
                : powerDelta < 0
                  ? `Bạn dẫn trước ${Math.abs(powerDelta).toLocaleString('vi-VN')} Lực`
                  : 'Cân tài cân sức!'}
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(profileUrl).then(() => onToast('Đã sao chép Link Hồ Sơ ?player=@handle!'));
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#c8a55b] text-[#140f09] font-bold whitespace-nowrap"
              >
                <ClipboardCopy className="w-3 h-3" /> Chép Link Hồ Sơ
              </button>
              {currentUser && currentUser.handle !== profile.handle && (
                <button
                  type="button"
                  onClick={() => {
                    const req = isBlocked
                      ? PortalApi.unblockPlayer(profile.handle)
                      : PortalApi.blockPlayer(profile.handle);
                    void req
                      .then((res) => {
                        onUserUpdated(res.user);
                        onToast(isBlocked ? `Đã bỏ chặn @${profile.handle}.` : `Đã chặn @${profile.handle} trên server.`);
                      })
                      .catch((err) => onToast(err instanceof Error ? err.message : 'Lỗi cập nhật chặn'));
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-rose-500/40 bg-[#261114] text-rose-200 font-semibold whitespace-nowrap"
                >
                  <Ban className="w-3 h-3" /> {isBlocked ? 'Bỏ Chặn' : 'Chặn Người Này'}
                </button>
              )}
            </div>
          </div>

          <div className="flex justify-center">
            <OfflineQrBadge url={profileUrl} caption={`Quét QR mở hồ sơ @${profile.handle}`} sizePx={96} />
          </div>
        </div>
      </div>
    </div>
  );
};
