import React, { useEffect, useState } from 'react';
import {
  Activity,
  Copy,
  Crown,
  KeyRound,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  Shield,
  Skull,
  Swords,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import {
  BattleRoomSummary,
  MatchRecordView,
  MultiplayerConnectionState,
  MultiplayerModeSpecView,
  MultiplayerRestApi,
  MultiplayerRoomMode,
} from '../multiplayer/MultiplayerClient';
import type { SelfPortalUser } from '../platform/onlinePortalClient';

interface MultiplayerLobbyModalProps {
  open: boolean;
  onClose: () => void;
  mpState: MultiplayerConnectionState;
  currentUser: SelfPortalUser | null;
  activeCharacterId: string;
  activeWeaponStyle: string;
  onJoinRoom: (opts: {
    roomId?: string;
    code?: string;
    mode?: MultiplayerRoomMode;
    team?: 'teamA' | 'teamB';
    roomPreview?: BattleRoomSummary;
  }) => void;
  onLeaveRoom: () => void;
  onSendRoomChat: (text: string) => void;
  onOpenAuth: () => void;
  onToast: (msg: string) => void;
}

export const MultiplayerLobbyModal: React.FC<MultiplayerLobbyModalProps> = ({
  open,
  onClose,
  mpState,
  currentUser,
  onJoinRoom,
  onLeaveRoom,
  onSendRoomChat,
  onOpenAuth,
  onToast,
}) => {
  const [modes, setModes] = useState<MultiplayerModeSpecView[]>([]);
  const [rooms, setRooms] = useState<BattleRoomSummary[]>([]);
  const [matches, setMatches] = useState<MatchRecordView[]>([]);
  const [stats, setStats] = useState<{
    ccu: number;
    activeRooms: number;
    totalRooms: number;
    avgTickMs: number;
    matchesRecorded: number;
  } | null>(null);
  const [selectedMode, setSelectedMode] = useState<MultiplayerRoomMode>('public_realm');
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [createName, setCreateName] = useState('');
  const [createMode, setCreateMode] = useState<MultiplayerRoomMode>('private_room');
  const [chatText, setChatText] = useState('');
  const [busy, setBusy] = useState(false);

  const refreshAll = async () => {
    try {
      const [mRes, rRes, sRes, hRes] = await Promise.all([
        MultiplayerRestApi.getModes(),
        MultiplayerRestApi.getRooms(),
        MultiplayerRestApi.getStats(),
        MultiplayerRestApi.getMatches(),
      ]);
      setModes(mRes.modes);
      setRooms(rRes.rooms);
      setStats(sRes);
      setMatches(hRes.matches);
    } catch {
      // Ignore transient poll error
    }
  };

  useEffect(() => {
    if (!open) return;
    void refreshAll();
    const timer = window.setInterval(() => {
      void refreshAll();
    }, 3500);
    return () => window.clearInterval(timer);
  }, [open]);

  if (!open) return null;

  const handleMatchmake = async (mode: MultiplayerRoomMode) => {
    setBusy(true);
    try {
      const res = await MultiplayerRestApi.matchmake(mode, currentUser?.shardId || 'asia-vn-s1');
      onJoinRoom({ roomId: res.room.id, mode: res.room.mode, roomPreview: res.room });
      onToast(`Đã ghép vào phòng ${res.room.name} [${res.room.code}]!`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Không thể ghép trận.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await MultiplayerRestApi.createRoom({
        mode: createMode,
        name: createName.trim() || undefined,
        shardId: currentUser?.shardId || 'asia-vn-s1',
      });
      setCreateName('');
      onJoinRoom({ roomId: res.room.id, mode: res.room.mode, roomPreview: res.room });
      void refreshAll();
      onToast(`Đã tạo phòng ${res.room.name} — Mã mời: ${res.room.code}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Không thể tạo phòng.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const code = inviteCodeInput.trim().toUpperCase();
    if (code.length < 4) {
      onToast('Vui lòng nhập mã mời phòng hợp lệ.');
      return;
    }
    onJoinRoom({ code });
  };

  const latestPlayers = mpState.latestState?.players || [];
  const latestBoss = mpState.latestState?.boss || null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5">
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col rounded-2xl border border-[#c8a55b]/70 bg-[#120e09]/95 text-[#efe6cf] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#8a7243]/45 bg-[#1b150d]">
          <div className="flex items-center gap-2.5">
            <Swords className="w-5 h-5 text-[#f3d58a]" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#f3d58a]">
                Đấu Trường Trực Tuyến (5 Chế Độ · WebSocket 20Hz Server Authoritative)
              </h2>
              <p className="text-[11px] text-[#cbb88f]">
                Đồng bộ 3D thời gian thực, Spatial Interest Management, Auto-Reconnect 20s & chống gian lận Server.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            {stats && (
              <div className="hidden md:flex items-center gap-3 px-3 py-1 rounded-lg border border-emerald-400/40 bg-[#0d1f18] font-mono-tabular text-[11px]">
                <span className="text-emerald-300 font-bold">CCU: {stats.ccu}</span>
                <span className="text-sky-300">Phòng: {stats.activeRooms}/{stats.totalRooms}</span>
                <span className="text-amber-300">Tick: {stats.avgTickMs}ms</span>
              </div>
            )}
            {!currentUser && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-3 py-1.5 rounded-lg bg-[#c8a55b] text-[#140f09] font-bold"
              >
                Đăng Nhập Tài Khoản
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* Active Room Banner if connected */}
          {mpState.room && (
            <div className="rounded-xl border border-emerald-400/60 bg-[#0e1e18] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Wifi className="w-4 h-4 text-emerald-300" />
                  <div>
                    <div className="text-sm font-bold text-white flex items-center gap-2">
                      <span>{mpState.room.name}</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-mono-tabular text-[11px]">
                        MÃ MỜI: {mpState.room.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(mpState.room!.code);
                          onToast(`Đã sao chép mã mời phòng: ${mpState.room!.code}`);
                        }}
                        className="p-1 rounded bg-white/10 hover:bg-white/20"
                        title="Sao chép mã phòng"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="text-[11px] text-[#cbb88f] font-mono-tabular">
                      Trạng thái: <strong className="text-emerald-300 uppercase">{mpState.status}</strong> · Ping:{' '}
                      <strong className="text-sky-300">{mpState.pingMs || '--'} ms</strong> · Phe:{' '}
                      <strong className={mpState.selfTeam === 'teamA' ? 'text-sky-300' : 'text-rose-300'}>
                        {mpState.selfTeam === 'teamA' ? 'Phe Lam' : 'Phe Đỏ'}
                      </strong>{' '}
                      · Máu Server: {mpState.selfHp}/{mpState.selfMaxHp}
                      {mpState.latestState?.interestStats && (
                        <span>
                          {' '}
                          · Interest: {mpState.latestState.interestStats.visibleCount}/
                          {mpState.latestState.interestStats.totalInRoom} ({mpState.latestState.interestStats.radiusM}m)
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onLeaveRoom}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-400/60 bg-rose-950/70 hover:bg-rose-900 text-rose-100 text-xs font-bold"
                >
                  <LogOut className="w-3.5 h-3.5" /> Rời Phòng
                </button>
              </div>

              {/* Boss Server State + PvP Scoreboard */}
              <div className="grid md:grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-white/10 bg-[#0a1310] p-3 space-y-2">
                  <div className="flex items-center justify-between font-bold text-[#f3d58a]">
                    <span>Danh Sách Chiến Binh Trong Vùng ({latestPlayers.length})</span>
                    {mpState.latestState && mpState.room.mode === 'arena_pvp' && (
                      <span className="font-mono-tabular text-sky-300">
                        Lam {mpState.latestState.teamAKills} - {mpState.latestState.teamBKills} Đỏ
                      </span>
                    )}
                  </div>
                  <div className="max-h-36 overflow-y-auto space-y-1.5">
                    {latestPlayers.map((pl) => (
                      <div
                        key={pl.id}
                        className="flex items-center justify-between rounded bg-white/5 px-2.5 py-1.5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              pl.connected ? 'bg-emerald-400' : 'bg-amber-400'
                            }`}
                          />
                          <span className="font-bold text-white truncate">
                            {pl.displayName} (@{pl.handle})
                          </span>
                          <span
                            className={`text-[10px] font-bold ${
                              pl.team === 'teamA' ? 'text-sky-300' : 'text-rose-300'
                            }`}
                          >
                            {pl.team === 'teamA' ? 'LAM' : 'ĐỎ'}
                          </span>
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[#cbb88f] shrink-0">
                          HP {pl.hp}/{pl.maxHp} · K/D {pl.kills}/{pl.deaths}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Boss or Room Chat */}
                <div className="rounded-lg border border-white/10 bg-[#0a1310] p-3 flex flex-col justify-between gap-2">
                  {latestBoss && (
                    <div className="rounded border border-rose-500/40 bg-rose-950/30 p-2 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-rose-200 flex items-center gap-1">
                          <Skull className="w-3.5 h-3.5" /> {latestBoss.name} (Phase {latestBoss.phase}/3)
                        </span>
                        <span className="font-mono-tabular text-amber-300">
                          {latestBoss.dead
                            ? `Tái sinh sau ${Math.ceil(latestBoss.respawnInSec)}s`
                            : `${latestBoss.hp}/${latestBoss.maxHp}`}
                        </span>
                      </div>
                      <div className="h-2 rounded bg-black/60 overflow-hidden">
                        <div
                          className="h-full bg-rose-500 transition-all"
                          style={{
                            width: `${Math.max(0, Math.min(100, (latestBoss.hp / Math.max(1, latestBoss.maxHp)) * 100))}%`,
                          }}
                        />
                      </div>
                      <div className="text-[10px] text-amber-200">Kỹ năng Server: {latestBoss.lastAction}</div>
                    </div>
                  )}

                  <div className="flex-1 max-h-24 overflow-y-auto space-y-1 text-[11px]">
                    {mpState.chatLog.length === 0 ? (
                      <div className="text-[#8e8064]">Chưa có tin nhắn phòng. Mẹo: Đóng bảng này để điều khiển nhân vật 3D & giao chiến trực tiếp!</div>
                    ) : (
                      mpState.chatLog.slice(0, 8).map((c) => (
                        <div key={c.id}>
                          <span className={c.team === 'teamA' ? 'text-sky-300 font-bold' : 'text-rose-300 font-bold'}>
                            {c.displayName}:
                          </span>{' '}
                          <span className="text-slate-200">{c.text}</span>
                        </div>
                      ))
                    )}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!chatText.trim()) return;
                      onSendRoomChat(chatText);
                      setChatText('');
                    }}
                    className="flex gap-1.5"
                  >
                    <input
                      type="text"
                      value={chatText}
                      onChange={(e) => setChatText(e.target.value)}
                      placeholder="Chat nhanh với đồng đội trong phòng..."
                      className="flex-1 rounded border border-[#8a7243]/50 bg-[#0d0a07] px-2.5 py-1 text-white text-xs"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1 rounded bg-[#c8a55b] text-[#140f09] font-bold text-xs inline-flex items-center gap-1"
                    >
                      <MessageSquare className="w-3 h-3" /> Gửi
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* 5 Online Modes Picker */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
                <Crown className="w-4 h-4" /> 5 Chế Độ Chơi Online Chính Thức
              </h3>
              <span className="text-[11px] text-[#cbb88f]">
                Giữ nguyên 100% cơ chế chiến đấu & di chuyển bản PC
              </span>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
              {modes.map((m) => {
                const active = selectedMode === m.id;
                return (
                  <div
                    key={m.id}
                    onClick={() => setSelectedMode(m.id)}
                    className={`cursor-pointer rounded-xl border p-3 flex flex-col justify-between gap-2 transition-colors ${
                      active
                        ? 'border-[#f3d58a] bg-[#2a2013]'
                        : 'border-[#8a7243]/40 bg-[#17120c] hover:border-[#c8a55b]/70'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="font-bold text-[#f3d58a]">{m.nameVi}</div>
                      <p className="text-[11px] text-[#cbb88f] leading-snug">{m.descVi}</p>
                    </div>
                    <div className="space-y-2 pt-1 border-t border-white/10">
                      <div className="flex items-center justify-between text-[10px] font-mono-tabular text-sky-300">
                        <span>Tối đa {m.maxPlayers} người</span>
                        <span>{m.hasBoss ? 'Server Boss' : m.pvpEnabled ? 'PK / Giao Hữu' : 'Hòa Bình'}</span>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleMatchmake(m.id);
                        }}
                        className="w-full py-1.5 rounded-lg bg-[#c8a55b] hover:bg-[#e1bd6e] text-[#140f09] font-extrabold text-[11px]"
                      >
                        Ghép Nhanh Ngay
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Join by Invite Code + Create Custom Room */}
          <div className="grid md:grid-cols-2 gap-4 text-xs">
            <form
              onSubmit={handleJoinByCode}
              className="rounded-xl border border-[#8a7243]/45 bg-[#16110c] p-4 space-y-2.5"
            >
              <div className="font-bold text-[#f3d58a] flex items-center gap-2">
                <KeyRound className="w-4 h-4" /> Vào Phòng Bằng Mã Mời (Private / Public Code)
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={inviteCodeInput}
                  onChange={(e) => setInviteCodeInput(e.target.value.toUpperCase())}
                  placeholder="Nhập mã phòng (VD: PUBVN1, BOSS01, TEST01)..."
                  className="flex-1 rounded-lg border border-[#8a7243]/50 bg-[#0d0a07] px-3 py-2 text-amber-200 font-mono-tabular uppercase"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold whitespace-nowrap"
                >
                  Vào Phòng
                </button>
              </div>
            </form>

            <form
              onSubmit={handleCreateRoom}
              className="rounded-xl border border-[#8a7243]/45 bg-[#16110c] p-4 space-y-2.5"
            >
              <div className="font-bold text-[#f3d58a] flex items-center gap-2">
                <Plus className="w-4 h-4" /> Tạo Phòng Chơi Mới (Có Mã Mời Riêng)
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={createMode}
                  onChange={(e) => setCreateMode(e.target.value as MultiplayerRoomMode)}
                  className="rounded-lg border border-[#8a7243]/50 bg-[#0d0a07] px-2.5 py-2 text-white"
                >
                  <option value="private_room">Phòng Riêng (Private)</option>
                  <option value="test_battle">Thử Chiến Đấu (Test Battle)</option>
                  <option value="boss_coop">Săn Boss Co-op</option>
                  <option value="arena_pvp">Đấu Trường PvP</option>
                  <option value="public_realm">Phòng Công Khai</option>
                </select>
                <input
                  type="text"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  placeholder="Tên phòng tùy chọn..."
                  className="flex-1 min-w-[140px] rounded-lg border border-[#8a7243]/50 bg-[#0d0a07] px-3 py-2 text-white"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold whitespace-nowrap"
                >
                  Tạo & Vào
                </button>
              </div>
            </form>
          </div>

          {/* Live Room Browser + Match History */}
          <div className="grid lg:grid-cols-3 gap-4 text-xs">
            <div className="lg:col-span-2 rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
                  <Users className="w-4 h-4" /> Danh Sách Phòng Đang Mở ({rooms.length})
                </h3>
                <button
                  type="button"
                  onClick={() => void refreshAll()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#8a7243]/50 bg-[#1d1710] hover:bg-[#2a2117]"
                >
                  <RefreshCw className="w-3 h-3" /> Làm Mới
                </button>
              </div>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {rooms.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-lg border border-white/10 bg-[#0f0c08] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold text-white flex items-center gap-2">
                        <span>{r.name}</span>
                        <span className="font-mono-tabular text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-amber-200">
                          {r.code}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#cbb88f] font-mono-tabular">
                        Chế độ: {r.mode} · Shard: {r.shardId}
                        {r.bossHpPct !== null ? ` · Boss HP: ${r.bossHpPct}%` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular text-sky-300 font-bold">
                        {r.playerCount}/{r.maxPlayers} người
                      </span>
                      <button
                        type="button"
                        onClick={() => onJoinRoom({ roomId: r.id, mode: r.mode, roomPreview: r })}
                        className="px-3 py-1.5 rounded-lg bg-[#c8a55b] hover:bg-[#dfba6b] text-[#140f09] font-extrabold"
                      >
                        Tham Chiến
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
                <Activity className="w-4 h-4" /> Lịch Sử Trận Đấu Lưu Server
              </h3>
              {matches.length === 0 ? (
                <div className="text-[#9f8f70] py-6 text-center leading-relaxed">
                  Chưa có kết quả trận đấu nào được chốt. Hãy hạ Boss Co-op hoặc đấu Arena PvP để ghi danh!
                </div>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {matches.slice(0, 10).map((m) => (
                    <div key={m.id} className="rounded-lg border border-white/10 bg-[#0f0c08] p-2.5 space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-mono-tabular text-emerald-300">
                        <span>{m.mode}</span>
                        <span>{new Date(m.endedAt).toLocaleTimeString('vi-VN')}</span>
                      </div>
                      <div className="text-[11px] text-white font-semibold">{m.summary}</div>
                    </div>
                  ))}
                </div>
              )}
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/25 p-2.5 text-[11px] text-emerald-200 flex items-start gap-2">
                <Shield className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Chống gian lận Server: kiểm tra giới hạn tốc độ, tầm đánh, cooldown & khung bất tử né đòn.</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
