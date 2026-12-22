import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  Download,
  History,
  KeyRound,
  LogIn,
  LogOut,
  RotateCcw,
  Server,
  Shield,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { CHARACTER_DATABASE } from '../engine/CharacterDatabase';
import type { PlayerRpgSaveState } from '../engine/SaveSystem';
import type { CareerStatsState } from '../platform/webPlatformStore';
import {
  AVATAR_FRAME_STYLES,
  CloudSaveSlotClient,
  CloudSyncConflictError,
  evaluatePasswordStrength,
  FACTION_INFO,
  FactionId,
  PortalApi,
  SecurityLogItem,
  SelfPortalUser,
  SERVER_SHARDS,
  ServerShardId,
} from '../platform/onlinePortalClient';

interface AuthRegistrationModalProps {
  open: boolean;
  initialMode: 'register' | 'login' | 'profile';
  currentUser: SelfPortalUser | null;
  cloudSaveSlot: CloudSaveSlotClient | null;
  rpgSave: PlayerRpgSaveState;
  career: CareerStatsState;
  streamerMode: boolean;
  initialReferralHandle?: string;
  onClose: () => void;
  onAuthSuccess: (user: SelfPortalUser, saveSlot: CloudSaveSlotClient | null) => void;
  onPullCloudSave: (slot: CloudSaveSlotClient) => void;
  onLogout: () => void;
  onToast: (msg: string) => void;
}

export const AuthRegistrationModal: React.FC<AuthRegistrationModalProps> = ({
  open,
  initialMode,
  currentUser,
  cloudSaveSlot,
  rpgSave,
  career,
  streamerMode,
  initialReferralHandle = '',
  onClose,
  onAuthSuccess,
  onPullCloudSave,
  onLogout,
  onToast,
}) => {
  const [mode, setMode] = useState<'register' | 'login' | 'profile'>(initialMode);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [conflictState, setConflictState] = useState<{
    serverRevision: number;
    serverSlot: CloudSaveSlotClient;
  } | null>(null);

  // Registration form fields
  const [handle, setHandle] = useState('');
  const [handleStatus, setHandleStatus] = useState<{ checked: string; valid: boolean; available: boolean; reason: string } | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [shardId, setShardId] = useState<ServerShardId>('asia-vn-s1');
  const [faction, setFaction] = useState<FactionId>('thien_dao');
  const [promoCode, setPromoCode] = useState('OMEGA2026');
  const [referralHandle, setReferralHandle] = useState(initialReferralHandle);
  const [migrateGuest, setMigrateGuest] = useState(true);
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [ageConfirmed, setAgeConfirmed] = useState(true);

  // Login form fields
  const [loginId, setLoginId] = useState('');
  const [loginPass, setLoginPass] = useState('');

  // Profile edit & security fields
  const [editDisplay, setEditDisplay] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editShard, setEditShard] = useState<ServerShardId>('asia-vn-s1');
  const [editFaction, setEditFaction] = useState<FactionId>('thien_dao');
  const [editHeroes, setEditHeroes] = useState<string[]>(['hero-0001']);
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [securityLogs, setSecurityLogs] = useState<SecurityLogItem[]>([]);
  const [showLogs, setShowLogs] = useState(false);
  const [deletePw, setDeletePw] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const showcasePool = useMemo(() => CHARACTER_DATABASE.slice(0, 24), []);
  const regPwStrength = useMemo(
    () => evaluatePasswordStrength(password, handle.trim().toLowerCase(), email.trim().toLowerCase()),
    [password, handle, email],
  );
  const newPwStrength = useMemo(
    () => evaluatePasswordStrength(newPw, currentUser?.handle.toLowerCase() || '', currentUser?.email || ''),
    [newPw, currentUser?.handle, currentUser?.email],
  );

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setConflictState(null);
    setShowDeleteConfirm(false);
    setDeletePw('');
    if (currentUser) {
      setMode('profile');
      setEditDisplay(currentUser.displayName);
      setEditBio(currentUser.bio);
      setEditShard(currentUser.shardId);
      setEditFaction(currentUser.faction);
      setEditHeroes(currentUser.showcaseHeroes || ['hero-0001']);
      void PortalApi.getSecurityLogs()
        .then((res) => setSecurityLogs(res.items))
        .catch(() => undefined);
    } else {
      setMode(initialMode === 'login' ? 'login' : 'register');
    }
  }, [open, initialMode, currentUser]);

  useEffect(() => {
    if (initialReferralHandle) {
      setReferralHandle(initialReferralHandle);
    }
  }, [initialReferralHandle]);

  useEffect(() => {
    if (!open || mode !== 'register') return;
    const trimmed = handle.trim();
    if (trimmed.length < 3) {
      setHandleStatus(null);
      return;
    }
    const timer = window.setTimeout(() => {
      void PortalApi.checkHandle(trimmed)
        .then((res) => setHandleStatus({ checked: trimmed, ...res }))
        .catch(() => setHandleStatus(null));
    }, 260);
    return () => window.clearTimeout(timer);
  }, [handle, mode, open]);

  if (!open) return null;

  const handleSubmitRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ageConfirmed) {
      setErrorMsg('Vui lòng xác nhận đủ độ tuổi quy định (13+) để đăng ký tài khoản trực tuyến.');
      return;
    }
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await PortalApi.register({
        handle: handle.trim(),
        displayName: displayName.trim() || handle.trim(),
        email: email.trim(),
        password,
        shardId,
        faction,
        promoCode: promoCode.trim(),
        referralHandle: referralHandle.trim(),
        acceptedTerms,
        initialStats: migrateGuest
          ? {
              level: rpgSave.level,
              gold: rpgSave.gold,
              bossesDefeated: Math.max(career.killsBosses, rpgSave.defeatedBossIds.length),
              monstersKilled: career.killsMonsters,
              completedScenarios: rpgSave.completedScenarioIds.length,
              highestSpeedKmh: career.highestSpeedKmh,
              showcaseHeroes: [rpgSave.activeCharacterId],
            }
          : undefined,
        initialSave: migrateGuest ? { rpgSave, careerStats: career } : null,
      });
      onAuthSuccess(res.user, res.saveSlot);
      onToast(`Đăng ký thành công tài khoản @${res.user.handle}! Đã gửi Thư Chào Mừng vào Hòm Thư.`);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Đăng ký thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await PortalApi.login(loginId.trim(), loginPass);
      onAuthSuccess(res.user, res.saveSlot);
      onToast(`Chào mừng trở lại, ${res.user.displayName} (@${res.user.handle})!`);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Đăng nhập thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await PortalApi.updateProfile({
        displayName: editDisplay.trim(),
        bio: editBio.trim(),
        shardId: editShard,
        faction: editFaction,
        showcaseHeroes: editHeroes,
      });
      onAuthSuccess(res.user, cloudSaveSlot);
      onToast('Đã cập nhật hồ sơ chiến binh lên máy chủ!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể cập nhật hồ sơ.');
    } finally {
      setBusy(false);
    }
  };

  const handlePushCloud = async (forceOverwrite = false) => {
    if (!currentUser) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await PortalApi.syncSave(rpgSave, career, {
        expectedRevision: cloudSaveSlot?.revision,
        forceOverwrite,
      });
      setConflictState(null);
      onAuthSuccess(res.user, res.saveSlot);
      onToast(`Đã đồng bộ Cloud Save (Phiên bản #${res.saveSlot.revision || 1}) lên Server!`);
    } catch (err) {
      if (err instanceof CloudSyncConflictError) {
        setConflictState({ serverRevision: err.serverRevision, serverSlot: err.serverSlot });
        setErrorMsg(err.message);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Đồng bộ Cloud thất bại.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRollbackCloud = async () => {
    if (!currentUser) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await PortalApi.rollbackSave();
      onAuthSuccess(res.user, res.saveSlot);
      onPullCloudSave(res.saveSlot);
      void PortalApi.getSecurityLogs().then((l) => setSecurityLogs(l.items)).catch(() => undefined);
      onToast(`Đã khôi phục Cloud Save về bản dự phòng trước đó (#${res.saveSlot.revision || 1})!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Chưa có bản Cloud Save dự phòng.');
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      await PortalApi.changePassword(curPw, newPw);
      setCurPw('');
      setNewPw('');
      void PortalApi.getSecurityLogs().then((l) => setSecurityLogs(l.items)).catch(() => undefined);
      onToast('Đổi mật khẩu thành công · Phiên trên thiết bị cũ đã được thu hồi!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Đổi mật khẩu thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeAll = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await PortalApi.revokeAllSessions();
      onAuthSuccess(res.user, cloudSaveSlot);
      void PortalApi.getSecurityLogs().then((l) => setSecurityLogs(l.items)).catch(() => undefined);
      onToast('Đã đăng xuất toàn bộ thiết bị khác an toàn!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể thu hồi phiên.');
    } finally {
      setBusy(false);
    }
  };

  const handleGdprExport = async () => {
    setBusy(true);
    try {
      const data = await PortalApi.exportMyData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `omega-gdpr-export-${currentUser?.handle || 'account'}.json`;
      document.body.appendChild(a);
      a.click();
      window.setTimeout(() => {
        if (a.parentNode) a.parentNode.removeChild(a);
        URL.revokeObjectURL(url);
      }, 900);
      void PortalApi.getSecurityLogs().then((l) => setSecurityLogs(l.items)).catch(() => undefined);
      onToast('Đã tải xuống toàn bộ dữ liệu cá nhân (GDPR JSON)!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Xuất dữ liệu thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      await PortalApi.deleteMyAccount(deletePw);
      onLogout();
      onToast('Tài khoản online đã được xóa vĩnh viễn khỏi máy chủ (Save cục bộ trên máy bạn vẫn được giữ).');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Xóa tài khoản thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const toggleHeroShowcase = (heroId: string) => {
    setEditHeroes((prev) => {
      if (prev.includes(heroId)) {
        return prev.length > 1 ? prev.filter((x) => x !== heroId) : prev;
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), heroId];
      }
      return [...prev, heroId];
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tài Khoản & Đăng Ký Omega Realm 3D"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-3 md:p-6 backdrop-blur-sm"
    >
      <div className="sro-panel w-full max-w-3xl max-h-[90vh] rounded-xl flex flex-col overflow-hidden text-[#efe6cf]">
        <div className="px-5 py-3.5 border-b border-[#8a7243]/40 bg-[#120e0a] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Shield className="w-5 h-5 text-[#f3d58a] shrink-0" />
            <h2 className="font-display text-base md:text-lg font-bold text-[#f3d58a] truncate">
              {currentUser
                ? `Tài Khoản Online · @${currentUser.handle}`
                : mode === 'register'
                  ? 'Đăng Ký Tài Khoản Omega Realm 3D'
                  : 'Đăng Nhập Tài Khoản Game'}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!currentUser && (
              <div className="flex items-center rounded-lg bg-[#0c0907] p-0.5 border border-[#8a7243]/40">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setMode('register');
                  }}
                  className={`px-3 py-1 rounded-md text-xs font-bold whitespace-nowrap ${
                    mode === 'register' ? 'bg-[#c8a55b] text-[#140f09]' : 'text-[#cbb88f] hover:text-white'
                  }`}
                >
                  Đăng Ký Mới
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setMode('login');
                  }}
                  className={`px-3 py-1 rounded-md text-xs font-bold whitespace-nowrap ${
                    mode === 'login' ? 'bg-[#c8a55b] text-[#140f09]' : 'text-[#cbb88f] hover:text-white'
                  }`}
                >
                  Đăng Nhập
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md border border-[#8a7243]/60 bg-[#1a1510] hover:bg-[#2c2218]"
              aria-label="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {errorMsg && (
            <div className="rounded-lg border border-rose-500/60 bg-rose-950/50 px-3.5 py-2.5 text-xs font-semibold text-rose-200 space-y-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-300" />
                <span>{errorMsg}</span>
              </div>
              {conflictState && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onPullCloudSave(conflictState.serverSlot);
                      setConflictState(null);
                      setErrorMsg(null);
                      onToast(`Đã tải bản Cloud mới nhất (#${conflictState.serverRevision}) về máy!`);
                    }}
                    className="px-3 py-1 rounded bg-sky-500 text-slate-950 font-bold whitespace-nowrap"
                  >
                    Tải Bản Server (#{conflictState.serverRevision})
                  </button>
                  <button
                    type="button"
                    onClick={() => void handlePushCloud(true)}
                    className="px-3 py-1 rounded bg-amber-400 text-slate-950 font-bold whitespace-nowrap"
                  >
                    Ghi Đè Bản Trên Máy Này Lên Server
                  </button>
                </div>
              )}
            </div>
          )}

          {!currentUser && mode === 'register' && (
            <form onSubmit={(e) => void handleSubmitRegister(e)} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#f3d58a]">
                    Tên định danh duy nhất (@handle) *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={20}
                    pattern="[a-zA-Z0-9_]{3,20}"
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    placeholder="VD: ChienThanVN_01"
                    className="w-full rounded-lg border border-[#8a7243]/60 bg-[#0d0a07] px-3 py-2 text-xs text-white"
                  />
                  {handleStatus && handleStatus.checked === handle.trim() && (
                    <div
                      className={`text-[11px] font-semibold ${
                        handleStatus.valid && handleStatus.available ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {handleStatus.reason}
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#f3d58a]">Tên hiển thị trong game *</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={28}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="VD: Long Đế Chí Tôn"
                    className="w-full rounded-lg border border-[#8a7243]/60 bg-[#0d0a07] px-3 py-2 text-xs text-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#f3d58a]">Email tài khoản *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ten@example.com"
                    className="w-full rounded-lg border border-[#8a7243]/60 bg-[#0d0a07] px-3 py-2 text-xs text-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#f3d58a]">Mật khẩu (tối thiểu 6 ký tự) *</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    maxLength={72}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-[#8a7243]/60 bg-[#0d0a07] px-3 py-2 text-xs text-white"
                  />
                  {password.length > 0 && (
                    <div className="space-y-1 pt-0.5">
                      <div className="flex gap-1">
                        {[1, 2, 3, 4].map((lv) => (
                          <div
                            key={lv}
                            className="h-1 flex-1 rounded-sm"
                            style={{
                              backgroundColor:
                                regPwStrength.score >= lv ? regPwStrength.color : 'rgba(255,255,255,0.1)',
                            }}
                          />
                        ))}
                      </div>
                      <div className="text-[10px]" style={{ color: regPwStrength.color }}>
                        {regPwStrength.labelVi} · {regPwStrength.hintVi}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Server Shard & Faction Selector */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-[#f3d58a] flex items-center gap-1.5">
                    <Server className="w-3.5 h-3.5" /> Chọn Cụm Máy Chủ (Realm)
                  </div>
                  <div className="space-y-1.5">
                    {SERVER_SHARDS.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setShardId(s.id)}
                        className={`w-full px-3 py-2 rounded-lg border text-left text-xs flex items-center justify-between gap-2 ${
                          shardId === s.id
                            ? 'border-[#f3d58a] bg-[#2a2117] text-white'
                            : 'border-[#8a7243]/40 bg-[#14100b] text-[#cbb88f]'
                        }`}
                      >
                        <div>
                          <div className="font-bold">{s.name}</div>
                          <div className="text-[10px] text-[#9f8f70]">{s.region}</div>
                        </div>
                        <span className="text-[10px] font-bold text-emerald-300 shrink-0">
                          {s.recommended ? 'KHUYÊN DÙNG' : s.status === 'online' ? 'MƯỢT' : 'ĐÔNG'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-[#f3d58a] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> Chọn Phe Phái Ban Đầu
                  </div>
                  <div className="space-y-1.5">
                    {(Object.keys(FACTION_INFO) as FactionId[]).map((fid) => {
                      const info = FACTION_INFO[fid];
                      return (
                        <button
                          key={fid}
                          type="button"
                          onClick={() => setFaction(fid)}
                          className={`w-full px-3 py-2 rounded-lg border text-left text-xs ${
                            faction === fid
                              ? 'border-[#f3d58a] bg-[#2a2117] text-white'
                              : 'border-[#8a7243]/40 bg-[#14100b] text-[#cbb88f]'
                          }`}
                        >
                          <div className="font-bold" style={{ color: info.colorHex }}>
                            {info.nameVi}
                          </div>
                          <div className="text-[10px] text-[#9f8f70]">{info.mottoVi}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#cbb88f]">Mã Giftcode Tân Thủ (tùy chọn)</label>
                  <input
                    type="text"
                    maxLength={24}
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    placeholder="VD: OMEGA2026"
                    className="w-full rounded-lg border border-[#8a7243]/50 bg-[#0d0a07] px-3 py-2 text-xs text-amber-200 font-mono-tabular"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#cbb88f]">Mã Người Giới Thiệu (nếu có)</label>
                  <input
                    type="text"
                    maxLength={20}
                    value={referralHandle}
                    onChange={(e) => setReferralHandle(e.target.value)}
                    placeholder="@handle của bạn bè"
                    className="w-full rounded-lg border border-[#8a7243]/50 bg-[#0d0a07] px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-3.5 space-y-2 text-xs">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={migrateGuest}
                    onChange={(e) => setMigrateGuest(e.target.checked)}
                    className="mt-0.5 accent-[#c8a55b]"
                  />
                  <span>
                    <strong className="text-[#f3d58a]">Chuyển dữ liệu chơi thử hiện tại lên tài khoản mới</strong> (Lv.{rpgSave.level} · {rpgSave.gold.toLocaleString('vi-VN')} Vàng · {rpgSave.defeatedBossIds.length} Boss đã hạ)
                  </span>
                </label>
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 accent-[#c8a55b]"
                  />
                  <span className="text-[#cbb88f]">
                    Tôi đồng ý Điều Khoản Dịch Vụ, Chính Sách Dữ Liệu và Cam Kết Fair-Play của Omega Realm 3D.
                  </span>
                </label>
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={ageConfirmed}
                    onChange={(e) => setAgeConfirmed(e.target.checked)}
                    className="mt-0.5 accent-[#c8a55b]"
                  />
                  <span className="text-[#cbb88f]">
                    Tôi xác nhận đủ 13 tuổi trở lên (hoặc có sự đồng ý của phụ huynh theo chuẩn phát hành quốc tế).
                  </span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#c8a55b] hover:bg-[#e1be70] disabled:opacity-50 text-[#140f09] text-xs font-extrabold whitespace-nowrap"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{busy ? 'Đang khởi tạo...' : 'Hoàn Tất Đăng Ký Tài Khoản'}</span>
                </button>
              </div>
            </form>
          )}

          {!currentUser && mode === 'login' && (
            <form onSubmit={(e) => void handleSubmitLogin(e)} className="space-y-4 max-w-md mx-auto py-4">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#f3d58a]">Tên tài khoản (@handle) hoặc Email</label>
                <input
                  type="text"
                  required
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder="ChienThanVN_01 hoặc email@..."
                  className="w-full rounded-lg border border-[#8a7243]/60 bg-[#0d0a07] px-3 py-2.5 text-xs text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#f3d58a]">Mật khẩu</label>
                <input
                  type="password"
                  required
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-[#8a7243]/60 bg-[#0d0a07] px-3 py-2.5 text-xs text-white"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#c8a55b] hover:bg-[#e1be70] disabled:opacity-50 text-[#140f09] text-xs font-extrabold"
              >
                <LogIn className="w-4 h-4" />
                <span>{busy ? 'Đang xác thực...' : 'Đăng Nhập Ngay'}</span>
              </button>
            </form>
          )}

          {currentUser && mode === 'profile' && (
            <div className="space-y-5">
              {/* Account Summary & Cloud Sync Controls */}
              <div className="rounded-xl border border-[#c8a55b]/50 bg-[#15110c] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="text-[11px] font-bold"
                        style={{ color: AVATAR_FRAME_STYLES[currentUser.avatarFrame]?.borderColor || '#f3d58a' }}
                      >
                        [{currentUser.webTitle}]
                      </span>
                      <span className="text-sm font-bold text-white">{currentUser.displayName}</span>
                      {currentUser.fairPlayVerified && (
                        <span title="Đã xác thực Fair-Play" className="inline-flex">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#cbb88f] font-mono-tabular">
                      @{currentUser.handle} · {streamerMode ? 'Email đã ẩn (Streamer Mode)' : currentUser.email} · {currentUser.loyaltyPoints} Điểm Web
                    </div>
                    <div className="text-[11px] text-[#9f8f70] font-mono-tabular">
                      Cloud Sync:{' '}
                      {currentUser.lastSyncedAt
                        ? `${new Date(currentUser.lastSyncedAt).toLocaleString('vi-VN')} (Phiên bản #${cloudSaveSlot?.revision || 1})`
                        : 'Chưa đồng bộ'}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handlePushCloud(false)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#c8a55b] hover:bg-[#dfba6b] text-[#140f09] text-xs font-bold whitespace-nowrap shrink-0"
                    >
                      <CloudUpload className="w-3.5 h-3.5" />
                      <span>Đẩy Save Lên Server</span>
                    </button>
                    {cloudSaveSlot && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            onPullCloudSave(cloudSaveSlot);
                            onToast(`Đã khôi phục tiến trình #${cloudSaveSlot.revision || 1} từ Cloud Server!`);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-sky-400/60 bg-[#102030] hover:bg-[#173048] text-xs font-bold text-sky-100 whitespace-nowrap shrink-0"
                        >
                          <CloudDownload className="w-3.5 h-3.5" />
                          <span>Tải Save Từ Server</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleRollbackCloud()}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-amber-400/60 bg-[#251c0d] hover:bg-[#342712] text-xs font-semibold text-amber-200 whitespace-nowrap shrink-0"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Khôi Phục Bản Trước</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onLogout();
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-500/50 bg-[#2a1215] hover:bg-[#3e1a1e] text-xs font-semibold text-rose-200 whitespace-nowrap shrink-0"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Đăng Xuất</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Edit Profile & 3 Showcase Heroes */}
              <form onSubmit={(e) => void handleSaveProfile(e)} className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-3">
                <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
                  <Cloud className="w-4 h-4" /> Hồ Sơ Công Khai & Bộ Tướng Trưng Bày (Tối đa 3)
                </h3>
                <div className="grid sm:grid-cols-3 gap-3 text-xs">
                  <div className="space-y-1">
                    <label className="text-[#cbb88f]">Tên hiển thị</label>
                    <input
                      type="text"
                      value={editDisplay}
                      onChange={(e) => setEditDisplay(e.target.value)}
                      maxLength={28}
                      className="w-full rounded-lg border border-[#8a7243]/50 bg-[#0d0a07] px-2.5 py-1.5 text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[#cbb88f]">Cụm Máy Chủ</label>
                    <select
                      value={editShard}
                      onChange={(e) => setEditShard(e.target.value as ServerShardId)}
                      className="w-full rounded-lg border border-[#8a7243]/50 bg-[#0d0a07] px-2.5 py-1.5 text-white"
                    >
                      {SERVER_SHARDS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[#cbb88f]">Phe Phái</label>
                    <select
                      value={editFaction}
                      onChange={(e) => setEditFaction(e.target.value as FactionId)}
                      className="w-full rounded-lg border border-[#8a7243]/50 bg-[#0d0a07] px-2.5 py-1.5 text-white"
                    >
                      {(Object.keys(FACTION_INFO) as FactionId[]).map((fid) => (
                        <option key={fid} value={fid}>
                          {FACTION_INFO[fid].nameVi}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="space-y-1 text-xs">
                  <label className="text-[#cbb88f]">Khẩu hiệu / Tiểu sử chiến binh</label>
                  <input
                    type="text"
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    maxLength={160}
                    className="w-full rounded-lg border border-[#8a7243]/50 bg-[#0d0a07] px-2.5 py-1.5 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="text-xs text-[#cbb88f]">Chọn tối đa 3 Tướng trưng bày ({editHeroes.length}/3):</div>
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                    {showcasePool.map((ch) => {
                      const picked = editHeroes.includes(ch.id);
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => toggleHeroShowcase(ch.id)}
                          className={`px-2 py-1 rounded text-[11px] border ${
                            picked
                              ? 'border-[#f3d58a] bg-[#2a2117] text-[#f3d58a] font-bold'
                              : 'border-[#8a7243]/35 bg-[#0e0b08] text-[#9f8f70]'
                          }`}
                        >
                          {ch.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 rounded-lg bg-[#c8a55b] hover:bg-[#dfba6b] text-[#140f09] text-xs font-bold whitespace-nowrap"
                  >
                    Lưu Hồ Sơ Công Khai
                  </button>
                </div>
              </form>

              {/* Change Password + Session Revocation + Audit Timeline + GDPR */}
              <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
                    <KeyRound className="w-4 h-4" /> Bảo Mật Phiên, Đổi Mật Khẩu & Dữ Liệu GDPR
                  </h3>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleRevokeAll()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-400/60 bg-[#251b0e] hover:bg-[#362713] text-xs font-bold text-amber-200 whitespace-nowrap"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Đăng Xuất Mọi Thiết Bị Khác</span>
                  </button>
                </div>

                <form onSubmit={(e) => void handleChangePassword(e)} className="grid sm:grid-cols-3 gap-2.5 text-xs items-start">
                  <input
                    type="password"
                    required
                    value={curPw}
                    onChange={(e) => setCurPw(e.target.value)}
                    placeholder="Mật khẩu hiện tại"
                    className="rounded-lg border border-[#8a7243]/50 bg-[#0d0a07] px-3 py-2 text-white"
                  />
                  <div className="space-y-1">
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newPw}
                      onChange={(e) => setNewPw(e.target.value)}
                      placeholder="Mật khẩu mới (>= 6 ký tự)"
                      className="w-full rounded-lg border border-[#8a7243]/50 bg-[#0d0a07] px-3 py-2 text-white"
                    />
                    {newPw && (
                      <div className="text-[10px]" style={{ color: newPwStrength.color }}>
                        Độ mạnh: {newPwStrength.labelVi}
                      </div>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 rounded-lg border border-[#8a7243]/70 bg-[#1e1812] hover:bg-[#2c231a] text-xs font-bold text-[#f3d58a] whitespace-nowrap"
                  >
                    Cập Nhật Mật Khẩu
                  </button>
                </form>

                {/* Security Audit Timeline + GDPR Actions */}
                <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowLogs((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#8a7243]/50 bg-[#100d09] hover:bg-[#1d1710] font-semibold"
                    >
                      <History className="w-3.5 h-3.5 text-sky-300" />
                      <span>Nhật Ký Bảo Mật ({securityLogs.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleGdprExport()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-400/50 bg-[#102030] hover:bg-[#173048] font-semibold text-sky-100"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Xuất Toàn Bộ Dữ Liệu (.JSON)</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-500/40 bg-[#251013] hover:bg-[#38181d] text-rose-200 font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Xóa Tài Khoản Vĩnh Viễn</span>
                  </button>
                </div>

                {showLogs && securityLogs.length > 0 && (
                  <div className="max-h-36 overflow-y-auto rounded-lg border border-white/10 bg-[#0c0907] p-3 space-y-1.5 text-[11px]">
                    {securityLogs.map((log) => (
                      <div key={log.id} className="flex items-center justify-between gap-2 border-b border-white/5 pb-1">
                        <span className="text-[#efe6cf]">{log.detail}</span>
                        <span className="font-mono-tabular text-[#9f8f70] shrink-0">
                          {new Date(log.at).toLocaleString('vi-VN')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {showDeleteConfirm && (
                  <form
                    onSubmit={(e) => void handleDeleteAccount(e)}
                    className="rounded-lg border border-rose-500/60 bg-rose-950/35 p-3 space-y-2 text-xs"
                  >
                    <div className="font-bold text-rose-200">
                      Cảnh báo: Xóa vĩnh viễn tài khoản @handle, Cloud Save, Bang hội và Hòm thư trên server!
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="password"
                        required
                        value={deletePw}
                        onChange={(e) => setDeletePw(e.target.value)}
                        placeholder="Nhập mật khẩu hiện tại để xác nhận..."
                        className="flex-1 min-w-[200px] rounded border border-rose-400/50 bg-[#0d0a07] px-3 py-1.5 text-white"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="px-3 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-bold whitespace-nowrap"
                      >
                        Xác Nhận Xóa Vĩnh Viễn
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

