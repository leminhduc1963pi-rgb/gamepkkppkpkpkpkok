import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  Calendar,
  CheckCircle2,
  ClipboardCopy,
  Crown,
  Download,
  FileText,
  Flag,
  Gift,
  Heart,
  HelpCircle,
  Lock,
  Mail,
  MessageCircle,
  Search,
  Send,
  Server,
  Shield,
  ShoppingBag,
  Sparkles,
  ThumbsUp,
  Trash2,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  VolumeX,
} from 'lucide-react';
import { BOSS_DATABASE } from '../engine/BossDatabase';
import { CHARACTER_DATABASE } from '../engine/CharacterDatabase';
import { BATTLEFIELD_MAPS } from '../engine/MapManager';
import type { PlayerRpgSaveState } from '../engine/SaveSystem';
import { SKILL_GROUPS } from '../engine/SkillDatabase';
import type { GraphicsQuality, HudSnapshot } from '../types/game';
import {
  AVATAR_FRAME_STYLES,
  ChatMsgItem,
  ClanView,
  exportCareerDossierMarkdown,
  FACTION_INFO,
  FactionId,
  FAQ_KNOWLEDGE_BASE,
  formatEventLocalTime,
  FriendItem,
  generateDualFormatBattleCardPng,
  generateFlexCardPngDataUrl,
  getNextEventCountdownText,
  GuidePostItem,
  hasMemoryAdminToken,
  MailItem,
  MaintenanceStatus,
  measureServerPing,
  PortalApi,
  PortalBootstrapData,
  PublicPlayerProfile,
  recommendQualityPreset,
  SelfPortalUser,
  SERVER_SHARDS,
  TicketItem,
  VIP_SUPPORTER_TIERS,
  WEEKLY_EVENTS_SCHEDULE,
} from '../platform/onlinePortalClient';
import {
  CareerStatsState,
  probeBrowserCapabilities,
  WebPlatformSettings,
} from '../platform/webPlatformStore';
import {
  DailyWebMissionsCard,
  LfgPartyBoardSection,
  OfflineQrBadge,
  PlayerDeepLinkProfileModal,
  RoadmapAndPollsSection,
  TransparencyAndPressKitSection,
} from './OnlinePortalProWidgets';

export interface OnlineViewSharedProps {
  currentUser: SelfPortalUser | null;
  bootstrap: PortalBootstrapData | null;
  hud: HudSnapshot;
  saveState: PlayerRpgSaveState;
  career: CareerStatsState;
  settings: WebPlatformSettings;
  quality: GraphicsQuality;
  onRefreshBootstrap: () => void;
  onUserUpdated: (user: SelfPortalUser) => void;
  onUpdateSettings: (patch: Partial<WebPlatformSettings>) => void;
  onApplyQualityPreset: (q: GraphicsQuality) => void;
  onOpenAuth: (mode: 'register' | 'login' | 'profile') => void;
  onToast: (msg: string) => void;
  getCanvas: () => HTMLCanvasElement | null;
}

export const OnlinePortalHomeView: React.FC<OnlineViewSharedProps> = ({
  currentUser,
  bootstrap,
  quality,
  onRefreshBootstrap,
  onApplyQualityPreset,
  onOpenAuth,
  onToast,
  getCanvas,
}) => {
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [infraHealth, setInfraHealth] = useState<{
    ok?: boolean;
    uptimeSec: number;
    totalPlayers: number;
    totalClans: number;
    totalBossKills: number;
    security?: {
      scryptAuth: boolean;
      csrfGuard: boolean;
      rateLimit: boolean;
      compressionGzip: boolean;
      httpSecurityHeaders: boolean;
    };
    maintenance?: MaintenanceStatus;
    tts: Record<string, unknown>;
  } | null>(null);

  const caps = useMemo(() => probeBrowserCapabilities(getCanvas()), [getCanvas]);
  const specRec = useMemo(() => recommendQualityPreset(caps), [caps]);

  const runPingTest = () => {
    void measureServerPing()
      .then((res) => {
        setPingMs(res.latencyMs);
        setInfraHealth(res.health);
      })
      .catch(() => setPingMs(null));
  };

  useEffect(() => {
    runPingTest();
  }, []);

  const shards = bootstrap?.shards || SERVER_SHARDS.map((s) => ({ ...s, registeredCount: 0 }));
  const standings = bootstrap?.factionStandings || {
    thien_dao: { members: 0, totalPower: 0, totalBosses: 0 },
    huyet_nguyet: { members: 0, totalPower: 0, totalBosses: 0 },
    tinh_linh: { members: 0, totalPower: 0, totalBosses: 0 },
  };
  const maxFactionPower = Math.max(
    1,
    standings.thien_dao.totalPower,
    standings.huyet_nguyet.totalPower,
    standings.tinh_linh.totalPower,
  );

  return (
    <div className="space-y-6">
      {bootstrap?.maintenance?.active && (
        <div className="rounded-xl border border-amber-400/60 bg-[#271b0b] px-4 py-3 text-xs text-amber-100 flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
          <span>
            <strong className="text-amber-300">Thông Báo Vận Hành Server:</strong> {bootstrap.maintenance.message}
          </span>
        </div>
      )}

      {/* Top Online Publishing Hero Strip */}
      <div className="rounded-xl border border-[#c8a55b]/60 bg-[#15110c] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-bold text-[#f3d58a]">CỔNG PHÁT HÀNH OMEGA REALM 3D ONLINE</div>
          <p className="text-xs text-[#cbb88f] max-w-2xl">
            Đăng ký tài khoản để lưu tiến trình trên máy chủ, đua Bảng Xếp Hạng Toàn Cầu, lập Bang Hội Tam Giới, nhận Giftcode và điểm danh mỗi ngày.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!currentUser ? (
            <>
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#c8a55b] hover:bg-[#dfba6b] text-[#140f09] text-xs font-extrabold whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Đăng Ký Tài Khoản</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="px-3.5 py-2 rounded-lg border border-[#8a7243]/70 bg-[#1a1510] hover:bg-[#2a2117] text-xs font-bold text-[#efe6cf] whitespace-nowrap"
              >
                Đăng Nhập
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('profile')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-400/60 bg-[#0e2219] text-xs font-bold text-emerald-200 whitespace-nowrap"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>@{currentUser.handle} · {currentUser.loyaltyPoints} Điểm Web</span>
            </button>
          )}
        </div>
      </div>

      {/* Community Global Counters */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-3.5">
          <div className="text-[#9f8f70]">Chiến Binh Đã Đăng Ký</div>
          <div className="font-mono-tabular text-lg font-bold text-[#f3d58a] mt-1">
            {(bootstrap?.stats.totalPlayers ?? infraHealth?.totalPlayers ?? 0).toLocaleString('vi-VN')}
          </div>
        </div>
        <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-3.5">
          <div className="text-[#9f8f70]">Bang Hội Hoạt Động</div>
          <div className="font-mono-tabular text-lg font-bold text-sky-300 mt-1">
            {(bootstrap?.stats.totalClans ?? infraHealth?.totalClans ?? 0).toLocaleString('vi-VN')}
          </div>
        </div>
        <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-3.5">
          <div className="text-[#9f8f70]">Tổng Boss Titan Đã Hạ</div>
          <div className="font-mono-tabular text-lg font-bold text-rose-300 mt-1">
            {(bootstrap?.stats.totalBossKills ?? infraHealth?.totalBossKills ?? 0).toLocaleString('vi-VN')}
          </div>
        </div>
        <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-3.5 flex items-center justify-between gap-2">
          <div>
            <div className="text-[#9f8f70]">Độ Trễ Server (RTT)</div>
            <div className="font-mono-tabular text-lg font-bold text-emerald-300 mt-1">
              {pingMs !== null ? `${pingMs} ms` : 'Đang đo...'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              runPingTest();
              onRefreshBootstrap();
            }}
            className="px-2.5 py-1.5 rounded border border-[#8a7243]/60 bg-[#1c1610] hover:bg-[#2a2117] text-[11px] font-semibold"
          >
            Đo Ping
          </button>
        </div>
      </div>

      {/* 3 Server Shards + Faction War Standings */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-3">
          <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
            <Server className="w-4 h-4" /> Trạng Thái 3 Cụm Máy Chủ (Server Shards)
          </h3>
          <div className="space-y-2 text-xs">
            {shards.map((s) => (
              <div
                key={s.id}
                className="rounded-lg border border-[#8a7243]/35 bg-[#100d09] px-3.5 py-2.5 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="font-bold text-white">{s.name}</div>
                  <div className="text-[11px] text-[#9f8f70]">{s.region}</div>
                </div>
                <div className="text-right font-mono-tabular">
                  <div className={s.status === 'online' ? 'text-emerald-300 font-bold' : 'text-amber-300 font-bold'}>
                    {s.status === 'online' ? 'ONLINE · MƯỢT' : 'ĐÔNG NGƯỜI'}
                  </div>
                  <div className="text-[11px] text-[#cbb88f]">{s.registeredCount} tài khoản</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-3">
          <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
            <Flag className="w-4 h-4" /> Bảng Tổng Sắp Tam Đại Phe Phái
          </h3>
          <div className="space-y-3 text-xs">
            {(Object.keys(FACTION_INFO) as FactionId[]).map((fid) => {
              const info = FACTION_INFO[fid];
              const st = standings[fid];
              const pct = Math.max(4, Math.round((st.totalPower / maxFactionPower) * 100));
              return (
                <div key={fid} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold" style={{ color: info.colorHex }}>
                      {info.nameVi}
                    </span>
                    <span className="font-mono-tabular text-[#cbb88f]">
                      {st.members} người · {st.totalPower.toLocaleString('vi-VN')} Lực · {st.totalBosses} Boss
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-sm sro-groove overflow-hidden">
                    <div className="h-full transition-all" style={{ width: `${pct}%`, backgroundColor: info.colorHex }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Weekly Event Calendar with Local Timezone Conversion */}
      <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
            <Calendar className="w-4 h-4" /> Lịch Sự Kiện Tuần & Đếm Ngược
          </h3>
          <span className="text-[11px] text-[#9f8f70] font-mono-tabular">
            Tự quy đổi theo múi giờ máy bạn ({Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local'})
          </span>
        </div>
        <div className="grid sm:grid-cols-2 gap-3 text-xs">
          {WEEKLY_EVENTS_SCHEDULE.map((evt) => {
            const loc = formatEventLocalTime(evt.dayOfWeek, evt.hourUtcPlus7);
            return (
              <div key={evt.id} className="rounded-lg border border-[#8a7243]/35 bg-[#100d09] p-3 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold text-white">{evt.titleVi}</div>
                  <span className="font-mono-tabular text-[11px] font-bold text-sky-300 shrink-0">
                    Còn {getNextEventCountdownText(evt.dayOfWeek, evt.hourUtcPlus7)}
                  </span>
                </div>
                <div className="text-[11px] text-emerald-300 font-mono-tabular">
                  Giờ địa phương: {loc.localStr}
                </div>
                <p className="text-[#cbb88f] leading-snug">{evt.descVi}</p>
                <div className="text-[11px] font-semibold text-[#f3d58a]">Phần thưởng: {evt.rewardVi}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Community Polls & Public Development Roadmap */}
      <RoadmapAndPollsSection currentUser={currentUser} onToast={onToast} />

      {/* Hardware Spec Estimator & Server Infra Health */}
      <div className="grid lg:grid-cols-2 gap-4 text-xs">
        <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
              <Activity className="w-4 h-4" /> Đề Xuất Cấu Hình Đồ Họa Cho Máy Bạn
            </h3>
            <span className="font-mono-tabular font-bold text-emerald-300">Điểm: {specRec.score}/100</span>
          </div>
          <p className="text-[#cbb88f] leading-relaxed">{specRec.reasonVi}</p>
          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-[#9f8f70]">
              Đang dùng: <strong className="text-white uppercase">{quality}</strong> · Khuyên dùng:{' '}
              <strong className="text-[#f3d58a] uppercase">{specRec.quality}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                onApplyQualityPreset(specRec.quality);
                onToast(`Đã áp dụng mức đồ họa tối ưu: ${specRec.quality.toUpperCase()}!`);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#c8a55b] hover:bg-[#dfba6b] text-[#140f09] font-bold whitespace-nowrap"
            >
              Áp Dụng Cấu Hình Tối Ưu
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-2">
          <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
            <Shield className="w-4 h-4" /> Sức Khỏe Hạ Tầng Phát Hành, Bảo Mật & TTS
          </h3>
          <div className="grid grid-cols-2 gap-2 font-mono-tabular text-[11px] text-[#cbb88f]">
            <div>API Status: <span className="text-emerald-300 font-bold">{infraHealth?.ok ? 'HEALTHY' : 'CHECKING'}</span></div>
            <div>Uptime: <span className="text-white">{infraHealth?.uptimeSec ?? 0}s</span></div>
            <div>Bảo Mật API: <span className="text-emerald-300">{infraHealth?.security?.rateLimit ? 'Scrypt + Rate-Limit' : 'Bật'}</span></div>
            <div>Truyền Tải: <span className="text-sky-300">{infraHealth?.security?.compressionGzip ? 'Gzip + ETag' : 'Chuẩn'}</span></div>
            <div>Edge Neural TTS: <span className="text-emerald-300">{infraHealth?.tts?.edgeReady ? 'Sẵn sàng' : 'Chờ'}</span></div>
            <div>Kho Thoại AI: <span className="text-[#f3d58a]">21.500+ câu</span></div>
          </div>
        </div>
      </div>

      {/* Transparent VIP / Supporter Pass Tiers */}
      <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-3">
        <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
          <Crown className="w-4 h-4" /> Bậc Thành Viên Cổng Game (Minh Bạch · Không Bán Sức Mạnh)
        </h3>
        <div className="grid md:grid-cols-3 gap-3 text-xs">
          {VIP_SUPPORTER_TIERS.map((tier) => (
            <div key={tier.id} className="rounded-lg border border-[#8a7243]/35 bg-[#100d09] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">{tier.nameVi}</span>
                <span className="font-mono-tabular text-[11px] font-bold text-[#f3d58a]">{tier.badge}</span>
              </div>
              <div className="text-[11px] text-sky-300">Điều kiện: {tier.requirementVi}</div>
              <ul className="space-y-1 text-[11px] text-[#cbb88f] list-disc list-inside">
                {tier.perksVi.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const OnlineLeaderboardAndDirectoryView: React.FC<OnlineViewSharedProps> = ({
  currentUser,
  hud,
  saveState,
  career,
  onUserUpdated,
  onToast,
}) => {
  const [sort, setSort] = useState<'power' | 'level' | 'bosses'>('power');
  const [shard, setShard] = useState<string>('ALL');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<PublicPlayerProfile[]>([]);
  const [total, setTotal] = useState(0);
  const [searchQ, setSearchQ] = useState('');
  const [directoryRows, setDirectoryRows] = useState<PublicPlayerProfile[]>([]);
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [selectedProfile, setSelectedProfile] = useState<PublicPlayerProfile | null>(null);
  const [flexCardUrl, setFlexCardUrl] = useState<string | null>(null);

  const loadRank = () => {
    void PortalApi.getLeaderboard(sort, shard, page)
      .then((res) => {
        setRows(res.items);
        setTotal(res.total);
      })
      .catch(() => undefined);
  };

  const loadFriends = () => {
    if (!currentUser) {
      setFriends([]);
      return;
    }
    void PortalApi.getFriends()
      .then((res) => setFriends(res.items))
      .catch(() => undefined);
  };

  useEffect(() => {
    loadRank();
  }, [sort, shard, page]);

  useEffect(() => {
    loadFriends();
  }, [currentUser?.uid]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void PortalApi.searchPlayers(searchQ.trim())
        .then((res) => setDirectoryRows(res.items))
        .catch(() => undefined);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [searchQ]);

  const handleRelation = async (targetHandle: string, relation: 'friend' | 'rival') => {
    if (!currentUser) {
      onToast('Vui lòng đăng nhập để thêm Bạn Bè hoặc Đối Thủ.');
      return;
    }
    try {
      await PortalApi.addFriend(targetHandle, relation);
      loadFriends();
      onToast(`Đã thêm @${targetHandle} vào danh sách ${relation === 'friend' ? 'Bạn Bè' : 'Đối Thủ'}!`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Không thể cập nhật danh sách.');
    }
  };

  const myPowerScore =
    currentUser?.powerScore ||
    saveState.level * 1200 + saveState.defeatedBossIds.length * 850 + career.killsMonsters * 25;

  const buildCardParams = () => ({
    handle: currentUser?.handle || 'GuestWarrior',
    displayName: currentUser?.displayName || hud.characterName,
    faction: currentUser?.faction || 'thien_dao',
    clanTag: currentUser?.clanTag || null,
    webTitle: currentUser?.webTitle || 'Tân Binh Đại Lục',
    heroName: hud.characterName,
    mapName: hud.mapName,
    level: saveState.level,
    bossesDefeated: Math.max(career.killsBosses, saveState.defeatedBossIds.length),
    highestSpeedKmh: Math.max(career.highestSpeedKmh, hud.speedKmh),
    powerScore: myPowerScore,
    achievementsUnlocked: career.unlockedAchievementIds.length,
  });

  const handleGenerateFlexCard = (variant: 'standard' | '16:9' | '9:16' = 'standard') => {
    const p = buildCardParams();
    const url =
      variant === 'standard' ? generateFlexCardPngDataUrl(p) : generateDualFormatBattleCardPng(p, variant);
    setFlexCardUrl(url);
    onToast(`Đã xuất Thẻ Thành Tích PNG (${variant === 'standard' ? '960×520' : variant}) sắc nét!`);
  };

  return (
    <div className="space-y-6">
      {/* Flex Card & Dossier Tools */}
      <div className="rounded-xl border border-[#c8a55b]/50 bg-[#15110c] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#f3d58a]">Thẻ Chiến Binh PNG (16:9 & 9:16) & Hồ Sơ Sự Nghiệp</h3>
          <p className="text-xs text-[#cbb88f] mt-0.5">
            Tạo ảnh thẻ thành tích chuẩn quốc tế để chia sẻ Facebook/Discord/TikTok hoặc tải bản tổng kết Markdown.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleGenerateFlexCard('standard')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#c8a55b] hover:bg-[#dfba6b] text-[#140f09] text-xs font-bold whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Thẻ PNG Chuẩn</span>
          </button>
          <button
            type="button"
            onClick={() => handleGenerateFlexCard('16:9')}
            className="px-3 py-2 rounded-lg border border-[#c8a55b]/60 bg-[#231b11] hover:bg-[#322618] text-xs font-bold text-[#f3d58a] whitespace-nowrap"
          >
            Thẻ 16:9 (1200×630)
          </button>
          <button
            type="button"
            onClick={() => handleGenerateFlexCard('9:16')}
            className="px-3 py-2 rounded-lg border border-[#c8a55b]/60 bg-[#231b11] hover:bg-[#322618] text-xs font-bold text-[#f3d58a] whitespace-nowrap"
          >
            Thẻ 9:16 (Story)
          </button>
          <button
            type="button"
            onClick={() => {
              exportCareerDossierMarkdown({
                user: currentUser,
                heroName: hud.characterName,
                mapName: hud.mapName,
                save: saveState,
                career,
              });
              onToast('Đã tải xuống Hồ Sơ Sự Nghiệp (.md)!');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#8a7243]/70 bg-[#1a1510] hover:bg-[#2a2117] text-xs font-semibold whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5 text-sky-300" />
            <span>Xuất Dossier (.MD)</span>
          </button>
        </div>
      </div>

      {flexCardUrl && (
        <div className="rounded-xl border border-[#8a7243]/50 bg-[#100d09] p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#f3d58a]">Xem Trước Thẻ Thành Tích PNG</span>
            <a
              href={flexCardUrl}
              download={`omega-card-${currentUser?.handle || 'warrior'}.png`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold"
            >
              <Download className="w-3.5 h-3.5" /> Tải Ảnh Thẻ PNG
            </a>
          </div>
          <img src={flexCardUrl} alt="Omega Flex Card" className="w-full max-w-2xl rounded-lg border border-[#8a7243]/40" />
        </div>
      )}

      {/* Global Online Leaderboard */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
            <Trophy className="w-4 h-4" /> Bảng Xếp Hạng Toàn Cầu ({total} chiến binh)
          </h3>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={sort}
              onChange={(e) => {
                setPage(1);
                setSort(e.target.value as 'power' | 'level' | 'bosses');
              }}
              className="rounded-lg border border-[#8a7243]/60 bg-[#120e0a] px-2.5 py-1.5 text-white"
            >
              <option value="power">Xếp theo Chiến Lực</option>
              <option value="level">Xếp theo Cấp Độ</option>
              <option value="bosses">Xếp theo Boss Đã Hạ</option>
            </select>
            <select
              value={shard}
              onChange={(e) => {
                setPage(1);
                setShard(e.target.value);
              }}
              className="rounded-lg border border-[#8a7243]/60 bg-[#120e0a] px-2.5 py-1.5 text-white"
            >
              <option value="ALL">Tất Cả Cụm Server</option>
              {SERVER_SHARDS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#8a7243]/40">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#18130e] text-[#cbb88f] border-b border-[#8a7243]/35">
              <tr>
                <th className="px-3 py-2.5">#</th>
                <th className="px-3 py-2.5">Chiến Binh</th>
                <th className="px-3 py-2.5">Phe / Bang</th>
                <th className="px-3 py-2.5">Cấp</th>
                <th className="px-3 py-2.5">Boss Hạ</th>
                <th className="px-3 py-2.5">Chiến Lực</th>
                <th className="px-3 py-2.5">Tác Vụ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 bg-[#120e0a]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-[#9f8f70]">
                    Chưa có chiến binh nào ghi danh trên máy chủ. Hãy là người đầu tiên đăng ký tài khoản và đồng bộ Save!
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={r.uid} className="hover:bg-[#1b1510]">
                    <td className="px-3 py-2.5 font-mono-tabular font-bold text-[#f3d58a]">
                      {(page - 1) * 20 + idx + 1}
                    </td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => setSelectedProfile(r)}
                        className="text-left hover:underline font-bold text-white"
                      >
                        {r.displayName} <span className="text-[#9f8f70] font-normal">@{r.handle}</span>
                      </button>
                    </td>
                    <td className="px-3 py-2.5">
                      <span style={{ color: FACTION_INFO[r.faction].colorHex }}>{FACTION_INFO[r.faction].nameVi}</span>
                      {r.clanTag && <span className="ml-1.5 text-sky-300 font-mono-tabular">[{r.clanTag}]</span>}
                    </td>
                    <td className="px-3 py-2.5 font-mono-tabular">Lv.{r.level}</td>
                    <td className="px-3 py-2.5 font-mono-tabular text-rose-300">{r.bossesDefeated}</td>
                    <td className="px-3 py-2.5 font-mono-tabular font-bold text-[#f3d58a]">
                      {r.powerScore.toLocaleString('vi-VN')}
                    </td>
                    <td className="px-3 py-2.5">
                      {currentUser && currentUser.handle !== r.handle && (
                        <button
                          type="button"
                          onClick={() => void handleRelation(r.handle, 'friend')}
                          className="px-2 py-1 rounded bg-[#1d1711] hover:bg-[#2d231a] border border-[#8a7243]/50 text-[11px]"
                        >
                          Kết Bạn
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Player Directory Search & Friends/Rivals */}
      <div className="grid lg:grid-cols-2 gap-4 text-xs">
        <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-3">
          <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
            <Search className="w-4 h-4" /> Danh Bạ & Tìm Kiếm Chiến Binh
          </h3>
          <input
            type="text"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="Nhập @handle, tên hiển thị hoặc [TAG] bang..."
            className="w-full rounded-lg border border-[#8a7243]/50 bg-[#0d0a07] px-3 py-2 text-white"
          />
          <div className="max-h-56 overflow-y-auto space-y-1.5">
            {directoryRows.map((p) => (
              <div
                key={p.uid}
                className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#100d09] px-3 py-2"
              >
                <button type="button" onClick={() => setSelectedProfile(p)} className="text-left min-w-0">
                  <div className="font-bold text-white truncate">
                    {p.displayName} <span className="text-[#9f8f70] font-normal">@{p.handle}</span>
                  </div>
                  <div className="text-[11px] text-[#cbb88f]">
                    Lv.{p.level} · {p.powerScore.toLocaleString('vi-VN')} Lực · {p.webTitle}
                  </div>
                </button>
                {currentUser && currentUser.handle !== p.handle && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleRelation(p.handle, 'friend')}
                      className="px-2 py-1 rounded bg-emerald-900/50 hover:bg-emerald-800/60 text-emerald-200 text-[10px] font-bold"
                    >
                      Bạn
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRelation(p.handle, 'rival')}
                      className="px-2 py-1 rounded bg-rose-900/50 hover:bg-rose-800/60 text-rose-200 text-[10px] font-bold"
                    >
                      Đối Thủ
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-3">
          <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
            <Users className="w-4 h-4" /> Danh Sách Bạn Bè & Đối Thủ ({friends.length})
          </h3>
          {!currentUser ? (
            <div className="text-[#9f8f70] py-6 text-center">Đăng nhập để lưu danh sách Bạn bè và Đối thủ của bạn.</div>
          ) : friends.length === 0 ? (
            <div className="text-[#9f8f70] py-6 text-center">Chưa có ai trong danh sách. Hãy tìm chiến binh ở cột bên cạnh!</div>
          ) : (
            <div className="max-h-56 overflow-y-auto space-y-1.5">
              {friends.map((fr) => (
                <div
                  key={fr.handle}
                  className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#100d09] px-3 py-2"
                >
                  <div>
                    <div className="font-bold text-white">
                      @{fr.handle}{' '}
                      <span className={fr.relation === 'friend' ? 'text-emerald-300' : 'text-rose-300'}>
                        ({fr.relation === 'friend' ? 'Đồng Đội' : 'Đối Thủ'})
                      </span>
                    </div>
                    {fr.profile && (
                      <div className="text-[11px] text-[#9f8f70]">
                        Lv.{fr.profile.level} · {fr.profile.powerScore.toLocaleString('vi-VN')} Lực
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void PortalApi.removeFriend(fr.handle).then(() => loadFriends());
                    }}
                    className="px-2 py-1 rounded bg-white/5 hover:bg-rose-900/50 text-[11px] text-[#cbb88f]"
                  >
                    Xóa
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Selected Public Profile Card Modal with Deep-Link QR, Duel Compare & Server Block */}
      <PlayerDeepLinkProfileModal
        profile={selectedProfile}
        myPowerScore={myPowerScore}
        currentUser={currentUser}
        onClose={() => setSelectedProfile(null)}
        onUserUpdated={onUserUpdated}
        onToast={onToast}
      />
    </div>
  );
};

export const OnlineCommunityAndWikiView: React.FC<OnlineViewSharedProps> = ({
  currentUser,
  hud,
  saveState,
  settings,
  onUserUpdated,
  onUpdateSettings,
  onToast,
}) => {
  const [sub, setSub] = useState<'chat_clans' | 'lfg' | 'guides' | 'wiki'>('chat_clans');
  const [clans, setClans] = useState<ClanView[]>([]);
  const [clanName, setClanName] = useState('');
  const [clanTag, setClanTag] = useState('');
  const [clanNotice, setClanNotice] = useState('');
  const [editingClanId, setEditingClanId] = useState<string | null>(null);
  const [editClanNoticeVal, setEditClanNoticeVal] = useState('');

  const [chatChannel, setChatChannel] = useState<'world' | 'party' | 'qa'>('world');
  const [chatMsgs, setChatMsgs] = useState<ChatMsgItem[]>([]);
  const [chatInput, setChatInput] = useState('');

  const [guideCat, setGuideCat] = useState<'all' | 'boss' | 'hero' | 'movement' | 'gear'>('all');
  const [guides, setGuides] = useState<GuidePostItem[]>([]);
  const [gTitle, setGTitle] = useState('');
  const [gContent, setGContent] = useState('');

  const [wikiQ, setWikiQ] = useState('');

  const loadClans = () => {
    void PortalApi.getClans().then((res) => setClans(res.items)).catch(() => undefined);
  };
  const loadChat = () => {
    void PortalApi.getChat(chatChannel).then((res) => setChatMsgs(res.items)).catch(() => undefined);
  };
  const loadGuides = () => {
    void PortalApi.getGuides(guideCat).then((res) => setGuides(res.items)).catch(() => undefined);
  };

  useEffect(() => {
    loadClans();
    loadChat();
  }, [chatChannel]);

  useEffect(() => {
    if (sub === 'guides') loadGuides();
  }, [sub, guideCat]);

  const wikiResults = useMemo(() => {
    const q = wikiQ.trim().toLowerCase();
    const heroes = CHARACTER_DATABASE.filter(
      (h) => !q || h.name.toLowerCase().includes(q) || h.charClass.toLowerCase().includes(q),
    ).slice(0, 10);
    const bosses = BOSS_DATABASE.filter(
      (b) => !q || b.name.toLowerCase().includes(q) || b.category.toLowerCase().includes(q),
    ).slice(0, 10);
    const maps = BATTLEFIELD_MAPS.filter(
      (m) => !q || m.name.toLowerCase().includes(q) || m.subtitle.toLowerCase().includes(q),
    );
    const skillGroups = SKILL_GROUPS.filter(
      (s) => !q || s.label.toLowerCase().includes(q),
    );
    return { heroes, bosses, maps, skillGroups };
  }, [wikiQ]);

  const blockedSet = useMemo(() => {
    const s = new Set(settings.mutedHandles.map((x) => x.toLowerCase()));
    for (const b of currentUser?.blockedHandles || []) s.add(b.toLowerCase());
    return s;
  }, [settings.mutedHandles, currentUser?.blockedHandles]);

  const visibleChat = useMemo(
    () => chatMsgs.filter((m) => !blockedSet.has(m.handle.toLowerCase())),
    [chatMsgs, blockedSet],
  );

  const isAdmin = hasMemoryAdminToken();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 border-b border-[#8a7243]/35 pb-3 text-xs">
        {[
          { id: 'chat_clans' as const, label: 'Kênh Chat Thế Giới & Bang Hội' },
          { id: 'lfg' as const, label: 'Chiêu Mộ Tổ Đội LFG' },
          { id: 'guides' as const, label: 'Diễn Đàn Cẩm Nang Chiến Thuật' },
          { id: 'wiki' as const, label: 'Từ Điển Game WebPedia' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSub(item.id)}
            className={`px-3 py-1.5 rounded-lg font-bold whitespace-nowrap ${
              sub === item.id ? 'bg-[#c8a55b] text-[#140f09]' : 'bg-[#18130e] text-[#cbb88f] hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {sub === 'chat_clans' && (
        <div className="grid lg:grid-cols-2 gap-4 text-xs">
          {/* Live World Tavern Chat */}
          <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
                <MessageCircle className="w-4 h-4" /> Quán Rượu Thế Giới
              </h3>
              <div className="flex items-center gap-1">
                {(['world', 'party', 'qa'] as const).map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setChatChannel(ch)}
                    className={`px-2 py-1 rounded text-[11px] font-bold ${
                      chatChannel === ch ? 'bg-[#c8a55b] text-[#140f09]' : 'bg-[#1b1610] text-[#cbb88f]'
                    }`}
                  >
                    {ch === 'world' ? 'Thế Giới' : ch === 'party' ? 'Tìm Đội' : 'Hỏi Đáp'}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-64 overflow-y-auto space-y-2 rounded-lg border border-white/10 bg-[#0d0a08] p-3">
              {visibleChat.map((m) => (
                <div key={m.id} className="space-y-1 border-b border-white/5 pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {m.clanTag && <span className="text-sky-300 font-mono-tabular font-bold">[{m.clanTag}]</span>}
                      <span className="font-bold text-[#f3d58a] truncate">{m.displayName}</span>
                      <span className="text-[10px] text-[#9f8f70]">@{m.handle}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {currentUser && m.handle !== currentUser.handle && m.handle !== 'OmegaSystem' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateSettings({ mutedHandles: [...settings.mutedHandles, m.handle] });
                              void PortalApi.blockPlayer(m.handle)
                                .then((res) => onUserUpdated(res.user))
                                .catch(() => undefined);
                              onToast(`Đã chặn & đồng bộ ẩn tin nhắn từ @${m.handle}.`);
                            }}
                            title="Chặn / Ẩn người chơi này"
                            className="p-1 rounded hover:bg-white/10 text-[#9f8f70]"
                          >
                            <VolumeX className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void PortalApi.submitReport(m.handle, 'Nội dung chat', m.text)
                                .then(() => onToast(`Đã gửi báo cáo @${m.handle} tới Admin.`))
                                .catch((err) => onToast(err instanceof Error ? err.message : 'Lỗi báo cáo'));
                            }}
                            title="Báo cáo vi phạm"
                            className="p-1 rounded hover:bg-rose-900/40 text-rose-300"
                          >
                            <Flag className="w-3 h-3" />
                          </button>
                        </>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            void PortalApi.adminDeleteChat(m.id).then(() => {
                              loadChat();
                              onToast('Admin đã gỡ tin nhắn vi phạm.');
                            });
                          }}
                          title="Admin gỡ tin nhắn"
                          className="p-1 rounded hover:bg-rose-900/50 text-rose-400"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-[#efe6cf] leading-snug">{m.text}</p>
                  <div className="flex items-center gap-2 pt-0.5 text-[10px] text-[#9f8f70]">
                    {([
                      ['like', '👍'],
                      ['fire', '🔥'],
                      ['sword', '⚔️'],
                      ['crown', '👑'],
                    ] as const).map(([kind, icon]) => {
                      const cnt = m.reactions?.[kind] || 0;
                      return (
                        <button
                          key={kind}
                          type="button"
                          onClick={() => {
                            void PortalApi.reactToChat(m.id, kind)
                              .then((res) => {
                                setChatMsgs((prev) =>
                                  prev.map((x) => (x.id === m.id ? { ...x, reactions: res.reactions } : x)),
                                );
                              })
                              .catch((err) => onToast(err instanceof Error ? err.message : 'Đăng nhập để thả cảm xúc'));
                          }}
                          className="inline-flex items-center gap-0.5 hover:text-[#f3d58a]"
                        >
                          <span>{icon}</span>
                          {cnt > 0 && <span className="font-mono-tabular text-[#cbb88f]">{cnt}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!chatInput.trim()) return;
                void PortalApi.sendChat(chatChannel, chatInput.trim())
                  .then(() => {
                    setChatInput('');
                    loadChat();
                  })
                  .catch((err) => onToast(err instanceof Error ? err.message : 'Không thể gửi tin nhắn.'));
              }}
              className="flex flex-wrap gap-2"
            >
              <input
                type="text"
                maxLength={220}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={currentUser ? 'Nhập tin nhắn (chống spam 5 giây/lần)...' : 'Đăng nhập để nhắn tin Thế Giới...'}
                className="flex-1 min-w-[160px] rounded-lg border border-[#8a7243]/50 bg-[#0d0a07] px-3 py-2 text-white"
              />
              {currentUser && (
                <button
                  type="button"
                  onClick={() =>
                    setChatInput((prev) =>
                      `${prev ? `${prev} ` : ''}[Build: ${hud.characterName} Lv.${saveState.level} · ${hud.mapName} · Hạ ${saveState.defeatedBossIds.length} Boss]`.slice(
                        0,
                        220,
                      ),
                    )
                  }
                  className="px-2.5 py-2 rounded-lg border border-[#8a7243]/60 bg-[#1c1610] hover:bg-[#2a2117] text-[11px] font-semibold text-[#f3d58a] whitespace-nowrap"
                >
                  + Build Tướng
                </button>
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#c8a55b] hover:bg-[#dfba6b] text-[#140f09] font-bold whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" /> Gửi
              </button>
            </form>
          </div>

          {/* Guilds / Clans */}
          <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
                <Users className="w-4 h-4" /> Bang Hội Tam Giới ({clans.length})
              </h3>
              {currentUser?.clanId && (
                <button
                  type="button"
                  onClick={() => {
                    void PortalApi.leaveClan()
                      .then((res) => {
                        onUserUpdated(res.user);
                        loadClans();
                        onToast('Đã rời Bang Hội.');
                      })
                      .catch((err) => onToast(err instanceof Error ? err.message : 'Lỗi rời Bang'));
                  }}
                  className="px-2.5 py-1 rounded border border-rose-400/50 bg-rose-950/50 text-rose-200 text-[11px] font-bold"
                >
                  Rời Bang [{currentUser.clanTag}]
                </button>
              )}
            </div>

            {currentUser && !currentUser.clanId && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void PortalApi.createClan(clanName, clanTag, clanNotice)
                    .then((res) => {
                      onUserUpdated(res.user);
                      setClanName('');
                      setClanTag('');
                      setClanNotice('');
                      loadClans();
                      onToast(`Đã lập Bang Hội [${res.clan.tag}] ${res.clan.name}!`);
                    })
                    .catch((err) => onToast(err instanceof Error ? err.message : 'Không thể lập Bang'));
                }}
                className="rounded-lg border border-[#8a7243]/35 bg-[#100d09] p-3 space-y-2"
              >
                <div className="font-bold text-[#f3d58a]">Lập Bang Hội Mới</div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={clanName}
                    onChange={(e) => setClanName(e.target.value)}
                    placeholder="Tên Bang Hội"
                    className="col-span-2 rounded border border-[#8a7243]/50 bg-[#0d0a07] px-2.5 py-1.5 text-white"
                  />
                  <input
                    type="text"
                    required
                    maxLength={5}
                    value={clanTag}
                    onChange={(e) => setClanTag(e.target.value.toUpperCase())}
                    placeholder="TAG (VD: VN1)"
                    className="rounded border border-[#8a7243]/50 bg-[#0d0a07] px-2.5 py-1.5 text-amber-200 font-mono-tabular"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={clanNotice}
                    onChange={(e) => setClanNotice(e.target.value)}
                    placeholder="Khẩu hiệu tuyển thành viên..."
                    className="flex-1 rounded border border-[#8a7243]/50 bg-[#0d0a07] px-2.5 py-1.5 text-white"
                  />
                  <button type="submit" className="px-3 py-1.5 rounded bg-[#c8a55b] text-[#140f09] font-bold">
                    Tạo Bang
                  </button>
                </div>
              </form>
            )}

            <div className="max-h-60 overflow-y-auto space-y-2">
              {clans.length === 0 ? (
                <div className="text-center text-[#9f8f70] py-6">Chưa có Bang Hội nào. Hãy trở thành Bang Chủ đầu tiên!</div>
              ) : (
                clans.map((c) => (
                  <div key={c.id} className="rounded-lg border border-white/10 bg-[#100d09] p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-bold text-white">
                        <span className="text-sky-300 font-mono-tabular mr-1.5">[{c.tag}]</span>
                        {c.name}
                      </div>
                      {currentUser && !currentUser.clanId && (
                        <button
                          type="button"
                          onClick={() => {
                            void PortalApi.joinClan(c.id)
                              .then((res) => {
                                onUserUpdated(res.user);
                                loadClans();
                                onToast(`Đã gia nhập Bang [${c.tag}] ${c.name}!`);
                              })
                              .catch((err) => onToast(err instanceof Error ? err.message : 'Lỗi gia nhập'));
                          }}
                          className="px-2.5 py-1 rounded bg-[#c8a55b] text-[#140f09] text-[11px] font-bold"
                        >
                          Gia Nhập
                        </button>
                      )}
                    </div>
                    <div className="text-[11px] text-[#cbb88f]">{c.notice}</div>
                    {currentUser && c.founderHandle.toLowerCase() === currentUser.handle.toLowerCase() && (
                      editingClanId === c.id ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void PortalApi.updateClanNotice(c.id, editClanNoticeVal)
                              .then(() => {
                                setEditingClanId(null);
                                loadClans();
                                onToast('Đã cập nhật thông báo Bang Hội!');
                              })
                              .catch((err) => onToast(err instanceof Error ? err.message : 'Lỗi cập nhật'));
                          }}
                          className="flex gap-1.5 pt-1"
                        >
                          <input
                            type="text"
                            required
                            minLength={4}
                            maxLength={160}
                            value={editClanNoticeVal}
                            onChange={(e) => setEditClanNoticeVal(e.target.value)}
                            className="flex-1 rounded border border-[#8a7243]/50 bg-[#0d0a07] px-2 py-1 text-[11px] text-white"
                          />
                          <button type="submit" className="px-2 py-1 rounded bg-[#c8a55b] text-[#140f09] text-[10px] font-bold">
                            Lưu
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingClanId(c.id);
                            setEditClanNoticeVal(c.notice);
                          }}
                          className="text-[10px] text-sky-300 hover:underline"
                        >
                          Sửa thông báo Bang (Hội Trưởng)
                        </button>
                      )
                    )}
                    <div className="text-[10px] font-mono-tabular text-[#9f8f70]">
                      Bang chủ: @{c.founderHandle} · {c.memberCount} thành viên · {c.totalPower.toLocaleString('vi-VN')} Lực
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {sub === 'lfg' && <LfgPartyBoardSection currentUser={currentUser} onToast={onToast} />}

      {sub === 'guides' && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#f3d58a]">Diễn Đàn Cẩm Nang Chiến Thuật</h3>
            <div className="flex flex-wrap gap-1">
              {(['all', 'boss', 'hero', 'movement', 'gear'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setGuideCat(cat)}
                  className={`px-2.5 py-1 rounded font-semibold ${
                    guideCat === cat ? 'bg-[#c8a55b] text-[#140f09]' : 'bg-[#18130e] text-[#cbb88f]'
                  }`}
                >
                  {cat === 'all' ? 'Tất Cả' : cat === 'boss' ? 'Săn Boss' : cat === 'hero' ? 'Tướng' : cat === 'movement' ? 'Thần Hành' : 'Trang Bị'}
                </button>
              ))}
            </div>
          </div>

          {currentUser && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void PortalApi.createGuide(guideCat === 'all' ? 'boss' : guideCat, gTitle, gContent)
                  .then(() => {
                    setGTitle('');
                    setGContent('');
                    loadGuides();
                    onToast('Đã đăng bài Cẩm Nang lên diễn đàn!');
                  })
                  .catch((err) => onToast(err instanceof Error ? err.message : 'Không thể đăng bài'));
              }}
              className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-2.5"
            >
              <div className="font-bold text-[#f3d58a]">Chia Sẻ Kinh Nghiệm Mới</div>
              <input
                type="text"
                required
                value={gTitle}
                onChange={(e) => setGTitle(e.target.value)}
                placeholder="Tiêu đề cẩm nang (VD: Cách né chiêu cuối Băng Long)..."
                className="w-full rounded-lg border border-[#8a7243]/50 bg-[#0d0a07] px-3 py-2 text-white"
              />
              <textarea
                required
                rows={2}
                value={gContent}
                onChange={(e) => setGContent(e.target.value)}
                placeholder="Nội dung hướng dẫn chi tiết..."
                className="w-full rounded-lg border border-[#8a7243]/50 bg-[#0d0a07] px-3 py-2 text-white"
              />
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#c8a55b] text-[#140f09] font-bold">
                Đăng Cẩm Nang
              </button>
            </form>
          )}

          <div className="space-y-2.5">
            {guides.map((g) => (
              <article key={g.id} className="rounded-xl border border-[#8a7243]/35 bg-[#14100b] p-4 space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] text-sky-300 font-semibold uppercase">{g.category} · @{g.authorHandle}</div>
                    <h4 className="text-sm font-bold text-white mt-0.5">{g.title}</h4>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        void PortalApi.upvoteGuide(g.id)
                          .then(() => loadGuides())
                          .catch((err) => onToast(err instanceof Error ? err.message : 'Vui lòng đăng nhập để bình chọn'));
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#8a7243]/60 bg-[#1a1510] hover:bg-[#2a2117] font-mono-tabular font-bold text-[#f3d58a]"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" /> {g.upvotes}
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          void PortalApi.adminDeleteGuide(g.id).then(() => {
                            loadGuides();
                            onToast('Admin đã gỡ bài viết cẩm nang.');
                          });
                        }}
                        title="Admin gỡ bài"
                        className="p-1.5 rounded border border-rose-500/40 bg-[#251114] text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-[#cbb88f] leading-relaxed">{g.content}</p>
              </article>
            ))}
          </div>
        </div>
      )}

      {sub === 'wiki' && (
        <div className="space-y-4 text-xs">
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-[#f3d58a]" />
            <input
              type="text"
              value={wikiQ}
              onChange={(e) => setWikiQ(e.target.value)}
              placeholder="Tra cứu nhanh Tướng, Boss Titan, Bộ Kỹ Năng hoặc 10 Đại Lục..."
              className="flex-1 rounded-lg border border-[#8a7243]/55 bg-[#0d0a07] px-3 py-2 text-white"
            />
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-[#8a7243]/35 bg-[#14100b] p-3.5 space-y-2">
              <div className="font-bold text-[#f3d58a]">Tướng Tiêu Biểu (5.000 Tướng)</div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {wikiResults.heroes.map((h) => (
                  <div key={h.id} className="flex justify-between gap-2 border-b border-white/5 pb-1">
                    <span className="font-semibold text-white">{h.name}</span>
                    <span className="text-[#9f8f70]">{h.charClass} · {h.weapon}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#8a7243]/35 bg-[#14100b] p-3.5 space-y-2">
              <div className="font-bold text-rose-300">Boss Titan (1.000 Boss)</div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {wikiResults.bosses.map((b) => (
                  <div key={b.id} className="flex justify-between gap-2 border-b border-white/5 pb-1">
                    <span className="font-semibold text-white">{b.name}</span>
                    <span className="text-[#9f8f70]">{b.category}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#8a7243]/35 bg-[#14100b] p-3.5 space-y-2">
              <div className="font-bold text-sky-300">10 Đại Lục Thế Giới Mở</div>
              <div className="space-y-1.5">
                {wikiResults.maps.map((m) => (
                  <div key={m.id} className="flex justify-between gap-2 border-b border-white/5 pb-1">
                    <span className="font-semibold text-white">{m.name}</span>
                    <span className="text-[#9f8f70] truncate max-w-[200px]">{m.subtitle}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#8a7243]/35 bg-[#14100b] p-3.5 space-y-2">
              <div className="font-bold text-amber-300">Hệ Thống Nhóm Kỹ Năng</div>
              <div className="space-y-1.5">
                {wikiResults.skillGroups.map((s) => (
                  <div key={s.key} className="flex justify-between gap-2 border-b border-white/5 pb-1">
                    <span className="font-semibold text-white">{s.label}</span>
                    <span className="text-[#9f8f70]">{s.key}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const OnlineRewardsView: React.FC<OnlineViewSharedProps> = ({
  currentUser,
  bootstrap,
  onUserUpdated,
  onOpenAuth,
  onToast,
}) => {
  const [mails, setMails] = useState<MailItem[]>([]);
  const [giftCode, setGiftCode] = useState('');

  const loadMails = () => {
    if (!currentUser) {
      setMails([]);
      return;
    }
    void PortalApi.getMail().then((res) => setMails(res.items)).catch(() => undefined);
  };

  useEffect(() => {
    loadMails();
  }, [currentUser?.uid]);

  if (!currentUser) {
    return (
      <div className="rounded-xl border border-[#8a7243]/45 bg-[#14100b] p-8 text-center space-y-3">
        <Gift className="w-8 h-8 text-[#f3d58a] mx-auto" />
        <h3 className="text-base font-bold text-white">Đăng Ký Hoặc Đăng Nhập Để Nhận Quà & Điểm Danh</h3>
        <p className="text-xs text-[#cbb88f] max-w-md mx-auto">
          Tài khoản đăng ký nhận ngay 100 Điểm Web trong Hòm Thư, nhập Giftcode OMEGA2026 / TANTHU2026 và điểm danh chuỗi 7 ngày.
        </p>
        <button
          type="button"
          onClick={() => onOpenAuth('register')}
          className="px-5 py-2.5 rounded-lg bg-[#c8a55b] hover:bg-[#dfba6b] text-[#140f09] text-xs font-extrabold"
        >
          Đăng Ký Tài Khoản Ngay
        </button>
      </div>
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const checkedToday = currentUser.lastCheckinDate === today;
  const referralUrl = `${window.location.origin}/?ref=${encodeURIComponent(currentUser.handle)}`;
  const shopCatalog = bootstrap?.shopCatalog || [];

  return (
    <div className="space-y-6 text-xs">
      {/* 4 Daily Web Missions (UTC+7 Reset) */}
      <DailyWebMissionsCard currentUser={currentUser} onUserUpdated={onUserUpdated} onToast={onToast} />

      {/* 7-Day Daily Check-In + Giftcode + Referral */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" /> Điểm Danh 7 Ngày Liên Tiếp (Chuỗi: {currentUser.checkinStreak}/7)
            </h3>
            <span className="font-mono-tabular font-bold text-emerald-300">{currentUser.loyaltyPoints} Điểm Web</span>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => {
              const done = day <= currentUser.checkinStreak;
              return (
                <div
                  key={day}
                  className={`rounded-lg border p-2 text-center ${
                    done ? 'border-emerald-400/70 bg-[#0e2219] text-emerald-200' : 'border-[#8a7243]/35 bg-[#100d09] text-[#9f8f70]'
                  }`}
                >
                  <div className="font-bold">N{day}</div>
                  <div className="font-mono-tabular text-[10px]">+{40 + day * 15}</div>
                </div>
              );
            })}
          </div>
          <button
            type="button"
            disabled={checkedToday}
            onClick={() => {
              void PortalApi.checkin()
                .then((res) => {
                  onUserUpdated(res.user);
                  onToast(`Điểm danh Ngày ${res.streak} thành công (+${res.rewardPoints} Điểm Web)!`);
                })
                .catch((err) => onToast(err instanceof Error ? err.message : 'Lỗi điểm danh'));
            }}
            className="w-full py-2 rounded-lg bg-[#c8a55b] hover:bg-[#dfba6b] disabled:opacity-50 text-[#140f09] font-extrabold"
          >
            {checkedToday ? 'Hôm Nay Bạn Đã Điểm Danh Rồi' : 'Điểm Danh Nhận Thưởng Hôm Nay'}
          </button>
        </div>

        <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-3">
          <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
            <Gift className="w-4 h-4" /> Nhập Giftcode & Link Tuyển Mộ Bạn Bè
          </h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void PortalApi.redeemGiftcode(giftCode.trim())
                .then((res) => {
                  onUserUpdated(res.user);
                  setGiftCode('');
                  onToast(`Nhập mã ${res.code} thành công (+${res.rewardPoints} Điểm Web & Danh hiệu ${res.rewardTitle})!`);
                })
                .catch((err) => onToast(err instanceof Error ? err.message : 'Giftcode không hợp lệ'));
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={giftCode}
              onChange={(e) => setGiftCode(e.target.value.toUpperCase())}
              placeholder="Thử: OMEGA2026, TANTHU2026, TITANSLAYER"
              className="flex-1 rounded-lg border border-[#8a7243]/55 bg-[#0d0a07] px-3 py-2 text-amber-200 font-mono-tabular"
            />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#c8a55b] text-[#140f09] font-bold">
              Nhận Quà
            </button>
          </form>

          <div className="pt-2 border-t border-white/10 space-y-1.5">
            <div className="flex justify-between text-[11px] text-[#cbb88f]">
              <span>Link mời bạn (+80 Điểm / bạn mới):</span>
              <span className="font-mono-tabular text-emerald-300">Đã mời: {currentUser.referralCount}</span>
            </div>
              <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={referralUrl}
                className="flex-1 rounded border border-white/10 bg-[#0d0a07] px-2.5 py-1.5 text-[11px] text-[#9f8f70]"
              />
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(referralUrl).then(() => onToast('Đã sao chép Link Mời Bạn!'));
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#8a7243]/60 bg-[#1a1510] font-semibold"
              >
                <ClipboardCopy className="w-3.5 h-3.5" /> Chép
              </button>
            </div>
            <div className="pt-2 flex items-center justify-between gap-3">
              <div className="text-[11px] text-[#9f8f70] leading-snug">
                Đưa mã QR này cho bạn bè quét trực tiếp trên điện thoại để mở trang đăng ký kèm mã mời của bạn.
              </div>
              <OfflineQrBadge url={referralUrl} sizePx={84} />
            </div>
          </div>
        </div>
      </div>

      {/* System Mail Inbox */}
      <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-3">
        <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
          <Mail className="w-4 h-4" /> Hòm Thư Hệ Thống ({mails.length})
        </h3>
        {mails.length === 0 ? (
          <div className="text-[#9f8f70]">Hòm thư trống.</div>
        ) : (
          <div className="space-y-2">
            {mails.map((m) => (
              <div
                key={m.id}
                className="rounded-lg border border-white/10 bg-[#100d09] p-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5 max-w-xl">
                  <div className="font-bold text-white">{m.title}</div>
                  <p className="text-[#cbb88f]">{m.body}</p>
                </div>
                <button
                  type="button"
                  disabled={m.claimed}
                  onClick={() => {
                    void PortalApi.claimMail(m.id).then((res) => {
                      setMails(res.items);
                      onUserUpdated(res.user);
                      onToast(res.addedPoints > 0 ? `Đã nhận +${res.addedPoints} Điểm Web từ Hòm thư!` : 'Đã đánh dấu đã đọc.');
                    });
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#c8a55b] disabled:bg-white/10 disabled:text-[#9f8f70] text-[#140f09] font-bold whitespace-nowrap"
                >
                  {m.claimed ? 'Đã Nhận' : `Nhận +${m.rewardPoints} Điểm`}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Web Cosmetic Shop */}
      <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-3">
        <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
          <ShoppingBag className="w-4 h-4" /> Cửa Hàng Ngoại Trang Hồ Sơ Web (Thuần Thẩm Mỹ · Công Bằng)
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {shopCatalog.map((item) => {
            const owned = currentUser.ownedCosmetics.includes(item.id);
            const equipped =
              (item.kind === 'frame' && currentUser.avatarFrame === item.previewValue) ||
              (item.kind === 'title' && currentUser.webTitle === item.previewValue);
            return (
              <div key={item.id} className="rounded-lg border border-[#8a7243]/35 bg-[#100d09] p-3 flex flex-col justify-between gap-2.5">
                <div>
                  <div className="text-[10px] text-sky-300 font-semibold uppercase">
                    {item.kind === 'frame' ? 'Khung Hồ Sơ' : 'Danh Hiệu Web'}
                  </div>
                  <div className="font-bold text-white mt-0.5">{item.nameVi}</div>
                  <div className="font-mono-tabular text-[#f3d58a] mt-1">
                    {owned ? 'Đã sở hữu' : `${item.cost} Điểm Web`}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={equipped}
                  onClick={() => {
                    void PortalApi.redeemShopItem(item.id)
                      .then((res) => {
                        onUserUpdated(res.user);
                        onToast(res.equippedOnly ? `Đã trang bị ${item.nameVi}!` : `Đã đổi & trang bị ${item.nameVi}!`);
                      })
                      .catch((err) => onToast(err instanceof Error ? err.message : 'Không thể đổi vật phẩm'));
                  }}
                  className={`w-full py-1.5 rounded font-bold ${
                    equipped
                      ? 'bg-emerald-900/50 text-emerald-200'
                      : owned
                        ? 'border border-[#8a7243] bg-[#1d1711] text-[#f3d58a]'
                        : 'bg-[#c8a55b] text-[#140f09]'
                  }`}
                >
                  {equipped ? 'Đang Trang Bị' : owned ? 'Trang Bị' : 'Đổi Điểm'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const SupportFaqAndAdminView: React.FC<OnlineViewSharedProps> = ({
  currentUser,
  onRefreshBootstrap,
  onToast,
}) => {
  const [faqQ, setFaqQ] = useState('');
  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [tCat, setTCat] = useState<TicketItem['category']>('bug');
  const [tSub, setTSub] = useState('');
  const [tMsg, setTMsg] = useState('');

  // Admin Ops Console State
  const [adminStatus, setAdminStatus] = useState<{ envConfigured: boolean; claimed: boolean; authenticated: boolean } | null>(null);
  const [adminPass, setAdminPass] = useState('');
  const [adminData, setAdminData] = useState<{
    announcements: Array<{ id: string; title: string; body: string; severity: string; pinned: boolean }>;
    giftcodes: Array<{ code: string; rewardPoints: number; rewardTitle: string; maxUses: number; usedByUids: string[] }>;
    tickets: TicketItem[];
    reports: Array<{ id: string; reporterHandle: string; targetHandle: string; reason: string; detail: string; status: string }>;
    maintenance?: MaintenanceStatus;
    liveStats?: {
      usersCount: number;
      cloudSavesCount: number;
      clansCount: number;
      chatCount: number;
      openTicketsCount: number;
      pendingReportsCount: number;
    };
  } | null>(null);

  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annSev, setAnnSev] = useState<'info' | 'event' | 'maintenance'>('event');
  const [gcCode, setGcCode] = useState('');
  const [gcPoints, setGcPoints] = useState(200);
  const [maintMsg, setMaintMsg] = useState('Hệ thống đang bảo trì nâng cấp định kỳ.');
  const [bcastTitle, setBcastTitle] = useState('');
  const [bcastBody, setBcastBody] = useState('');
  const [bcastPoints, setBcastPoints] = useState(50);

  const refreshTickets = () => {
    if (!currentUser) {
      setTickets([]);
      return;
    }
    void PortalApi.getTickets().then((res) => setTickets(res.items)).catch(() => undefined);
  };

  const refreshAdmin = () => {
    void PortalApi.getAdminStatus()
      .then((st) => {
        setAdminStatus(st);
        if (st.authenticated || hasMemoryAdminToken()) {
          void PortalApi.getAdminOverview().then(setAdminData).catch(() => undefined);
        }
      })
      .catch(() => undefined);
  };

  useEffect(() => {
    refreshTickets();
    refreshAdmin();
  }, [currentUser?.uid]);

  const filteredFaq = useMemo(() => {
    const q = faqQ.trim().toLowerCase();
    if (!q) return FAQ_KNOWLEDGE_BASE;
    return FAQ_KNOWLEDGE_BASE.filter(
      (f) => f.qVi.toLowerCase().includes(q) || f.aVi.toLowerCase().includes(q) || f.tags.some((t) => t.includes(q)),
    );
  }, [faqQ]);

  return (
    <div className="space-y-6 text-xs">
      {/* FAQ Searchable Knowledge Base */}
      <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
            <HelpCircle className="w-4 h-4" /> Trung Tâm Hỏi Đáp Tự Phục Vụ (FAQ)
          </h3>
          <input
            type="text"
            value={faqQ}
            onChange={(e) => setFaqQ(e.target.value)}
            placeholder="Tìm câu hỏi (VD: FPS, Save, Giftcode...)"
            className="rounded-lg border border-[#8a7243]/50 bg-[#0d0a07] px-3 py-1.5 text-white w-64"
          />
        </div>
        <div className="grid md:grid-cols-2 gap-3">
          {filteredFaq.map((item) => (
            <div key={item.id} className="rounded-lg border border-white/10 bg-[#100d09] p-3 space-y-1">
              <div className="font-bold text-white">{item.qVi}</div>
              <p className="text-[#cbb88f] leading-relaxed">{item.aVi}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Live Support Ticket Form & Tracker */}
      <div className="grid lg:grid-cols-2 gap-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void PortalApi.createTicket(tCat, tSub, tMsg)
              .then(() => {
                setTSub('');
                setTMsg('');
                refreshTickets();
                onToast('Đã gửi Phiếu Hỗ Trợ tới đội ngũ CSKH!');
              })
              .catch((err) => onToast(err instanceof Error ? err.message : 'Vui lòng đăng nhập để gửi phiếu'));
          }}
          className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-2.5"
        >
          <h3 className="text-sm font-bold text-[#f3d58a]">Gửi Phiếu Hỗ Trợ Trực Tuyến (CSKH)</h3>
          <select
            value={tCat}
            onChange={(e) => setTCat(e.target.value as TicketItem['category'])}
            className="w-full rounded-lg border border-[#8a7243]/50 bg-[#0d0a07] px-3 py-2 text-white"
          >
            <option value="bug">Báo Lỗi Kỹ Thuật</option>
            <option value="account">Hỗ Trợ Tài Khoản & Đồng Bộ</option>
            <option value="report">Khiếu Nại Vi Phạm</option>
            <option value="feedback">Góp Ý Tính Năng Mới</option>
          </select>
          <input
            type="text"
            required
            value={tSub}
            onChange={(e) => setTSub(e.target.value)}
            placeholder="Tiêu đề vấn đề..."
            className="w-full rounded-lg border border-[#8a7243]/50 bg-[#0d0a07] px-3 py-2 text-white"
          />
          <textarea
            required
            rows={3}
            value={tMsg}
            onChange={(e) => setTMsg(e.target.value)}
            placeholder="Mô tả chi tiết..."
            className="w-full rounded-lg border border-[#8a7243]/50 bg-[#0d0a07] px-3 py-2 text-white"
          />
          <button
            type="submit"
            disabled={!currentUser}
            className="px-4 py-2 rounded-lg bg-[#c8a55b] disabled:opacity-45 text-[#140f09] font-bold"
          >
            {currentUser ? 'Gửi Phiếu Hỗ Trợ' : 'Đăng nhập để gửi phiếu'}
          </button>
        </form>

        <div className="rounded-xl border border-[#8a7243]/40 bg-[#14100b] p-4 space-y-2.5">
          <h3 className="text-sm font-bold text-[#f3d58a]">Trạng Thái Phiếu Đã Gửi ({tickets.length})</h3>
          {tickets.length === 0 ? (
            <div className="text-[#9f8f70] py-6 text-center">Chưa có phiếu hỗ trợ nào.</div>
          ) : (
            <div className="max-h-56 overflow-y-auto space-y-2">
              {tickets.map((tk) => (
                <div key={tk.id} className="rounded-lg border border-white/10 bg-[#100d09] p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white">{tk.subject}</span>
                    <span
                      className={`font-bold uppercase text-[10px] ${
                        tk.status === 'resolved' ? 'text-emerald-300' : tk.status === 'reviewing' ? 'text-sky-300' : 'text-amber-300'
                      }`}
                    >
                      {tk.status}
                    </span>
                  </div>
                  <p className="text-[#cbb88f]">{tk.message}</p>
                  {tk.adminReply && (
                    <div className="text-emerald-300 pt-1 border-t border-white/5">Phản hồi Admin: {tk.adminReply}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Admin Operations Console */}
      <div className="rounded-xl border border-[#c8a55b]/50 bg-[#15110c] p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#f3d58a] flex items-center gap-2">
            <Lock className="w-4 h-4" /> Bảng Điều Hành Quản Trị Server (Admin Console)
          </h3>
          {adminStatus && (
            <span className="text-[11px] font-mono-tabular text-[#9f8f70]">
              {adminStatus.envConfigured ? 'ENV PASSCODE' : adminStatus.claimed ? 'CLAIMED HASH' : 'CHƯA KÍCH HOẠT'}
            </span>
          )}
        </div>

        {!adminData ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const isClaim = adminStatus && !adminStatus.envConfigured && !adminStatus.claimed;
              const req = isClaim ? PortalApi.claimAdmin(adminPass) : PortalApi.verifyAdmin(adminPass);
              void req
                .then(() => {
                  setAdminPass('');
                  refreshAdmin();
                  onToast(isClaim ? 'Đã kích hoạt mật mã Admin lần đầu & đăng nhập thành công!' : 'Xác thực Admin thành công!');
                })
                .catch((err) => onToast(err instanceof Error ? err.message : 'Xác thực thất bại'));
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <input
              type="password"
              required
              minLength={adminStatus && !adminStatus.envConfigured && !adminStatus.claimed ? 8 : 1}
              value={adminPass}
              onChange={(e) => setAdminPass(e.target.value)}
              placeholder={
                adminStatus && !adminStatus.envConfigured && !adminStatus.claimed
                  ? 'Thiết lập mật mã Admin lần đầu (>= 8 ký tự)...'
                  : 'Nhập mật mã Admin để mở Console...'
              }
              className="flex-1 min-w-[240px] rounded-lg border border-[#8a7243]/60 bg-[#0d0a07] px-3 py-2 text-white"
            />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#c8a55b] text-[#140f09] font-bold whitespace-nowrap">
              {adminStatus && !adminStatus.envConfigured && !adminStatus.claimed ? 'Kích Hoạt Quyền Admin' : 'Mở Admin Console'}
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="grid lg:grid-cols-2 gap-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void PortalApi.createAnnouncement(annTitle, annBody, annSev, true)
                    .then(() => {
                      setAnnTitle('');
                      setAnnBody('');
                      refreshAdmin();
                      onRefreshBootstrap();
                      onToast('Đã phát hành Thông Báo Toàn Server!');
                    })
                    .catch((err) => onToast(err instanceof Error ? err.message : 'Lỗi'));
                }}
                className="rounded-lg border border-white/10 bg-[#100d09] p-3 space-y-2"
              >
                <div className="font-bold text-[#f3d58a]">Phát Thông Báo / Sự Kiện Server</div>
                <input
                  type="text"
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Tiêu đề thông báo..."
                  className="w-full rounded border border-[#8a7243]/50 bg-[#0d0a07] px-2.5 py-1.5 text-white"
                />
                <div className="flex gap-2">
                  <select
                    value={annSev}
                    onChange={(e) => setAnnSev(e.target.value as 'info' | 'event' | 'maintenance')}
                    className="rounded border border-[#8a7243]/50 bg-[#0d0a07] px-2 py-1.5 text-white"
                  >
                    <option value="event">Sự Kiện</option>
                    <option value="info">Tin Tức</option>
                    <option value="maintenance">Bảo Trì</option>
                  </select>
                  <input
                    type="text"
                    required
                    value={annBody}
                    onChange={(e) => setAnnBody(e.target.value)}
                    placeholder="Nội dung chi tiết..."
                    className="flex-1 rounded border border-[#8a7243]/50 bg-[#0d0a07] px-2.5 py-1.5 text-white"
                  />
                  <button type="submit" className="px-3 py-1.5 rounded bg-[#c8a55b] text-[#140f09] font-bold">
                    Đăng
                  </button>
                </div>
              </form>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void PortalApi.createGiftcode(gcCode, gcPoints, 'Đồ Long Chiến Thần', 1000)
                    .then((res) => {
                      setGcCode('');
                      refreshAdmin();
                      onToast(`Đã tạo Giftcode ${res.giftcode.code}!`);
                    })
                    .catch((err) => onToast(err instanceof Error ? err.message : 'Lỗi'));
                }}
                className="rounded-lg border border-white/10 bg-[#100d09] p-3 space-y-2"
              >
                <div className="font-bold text-[#f3d58a]">Phát Hành Mã Giftcode Mới</div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={gcCode}
                    onChange={(e) => setGcCode(e.target.value.toUpperCase())}
                    placeholder="MÃ MỚI (VD: VIP2026)"
                    className="flex-1 rounded border border-[#8a7243]/50 bg-[#0d0a07] px-2.5 py-1.5 text-amber-200 font-mono-tabular"
                  />
                  <input
                    type="number"
                    min={10}
                    max={5000}
                    value={gcPoints}
                    onChange={(e) => setGcPoints(Number(e.target.value))}
                    className="w-24 rounded border border-[#8a7243]/50 bg-[#0d0a07] px-2.5 py-1.5 text-white"
                  />
                  <button type="submit" className="px-3 py-1.5 rounded bg-[#c8a55b] text-[#140f09] font-bold">
                    Tạo Mã
                  </button>
                </div>
                <div className="text-[11px] text-[#9f8f70]">
                  Đang hoạt động: {adminData.giftcodes.map((g) => g.code).join(', ')}
                </div>
              </form>
            </div>

            {adminData.liveStats && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center font-mono-tabular">
                <div className="rounded bg-[#100d09] p-2 border border-white/10">
                  <div className="text-[10px] text-[#9f8f70]">Tài Khoản</div>
                  <div className="font-bold text-[#f3d58a]">{adminData.liveStats.usersCount}</div>
                </div>
                <div className="rounded bg-[#100d09] p-2 border border-white/10">
                  <div className="text-[10px] text-[#9f8f70]">Cloud Saves</div>
                  <div className="font-bold text-sky-300">{adminData.liveStats.cloudSavesCount}</div>
                </div>
                <div className="rounded bg-[#100d09] p-2 border border-white/10">
                  <div className="text-[10px] text-[#9f8f70]">Bang Hội</div>
                  <div className="font-bold text-emerald-300">{adminData.liveStats.clansCount}</div>
                </div>
                <div className="rounded bg-[#100d09] p-2 border border-white/10">
                  <div className="text-[10px] text-[#9f8f70]">Tin Chat</div>
                  <div className="font-bold text-white">{adminData.liveStats.chatCount}</div>
                </div>
                <div className="rounded bg-[#100d09] p-2 border border-white/10">
                  <div className="text-[10px] text-[#9f8f70]">Phiếu Mở</div>
                  <div className="font-bold text-amber-300">{adminData.liveStats.openTicketsCount}</div>
                </div>
                <div className="rounded bg-[#100d09] p-2 border border-white/10">
                  <div className="text-[10px] text-[#9f8f70]">Báo Cáo</div>
                  <div className="font-bold text-rose-300">{adminData.liveStats.pendingReportsCount}</div>
                </div>
              </div>
            )}

            {/* Maintenance Mode Toggle + Global Broadcast Mail + Sanitized DB Export */}
            <div className="grid lg:grid-cols-2 gap-4">
              <div className="rounded-lg border border-white/10 bg-[#100d09] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#f3d58a]">Công Tắc Bảo Trì Toàn Server</span>
                  <span className={adminData.maintenance?.active ? 'text-amber-300 font-bold' : 'text-emerald-300 font-bold'}>
                    {adminData.maintenance?.active ? 'ĐANG BẬT' : 'BÌNH THƯỜNG'}
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={maintMsg}
                    onChange={(e) => setMaintMsg(e.target.value)}
                    placeholder="Nội dung biểu ngữ bảo trì..."
                    className="flex-1 rounded border border-[#8a7243]/50 bg-[#0d0a07] px-2.5 py-1.5 text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = !adminData.maintenance?.active;
                      void PortalApi.adminToggleMaintenance(next, maintMsg)
                        .then(() => {
                          refreshAdmin();
                          onRefreshBootstrap();
                          onToast(next ? 'Đã bật biểu ngữ Bảo Trì toàn server!' : 'Đã tắt chế độ Bảo Trì.');
                        })
                        .catch((err) => onToast(err instanceof Error ? err.message : 'Lỗi'));
                    }}
                    className="px-3 py-1.5 rounded bg-amber-400 text-slate-950 font-bold whitespace-nowrap"
                  >
                    {adminData.maintenance?.active ? 'Tắt Bảo Trì' : 'Bật Bảo Trì'}
                  </button>
                </div>
                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      void PortalApi.adminExportDb()
                        .then((dump) => {
                          const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `omega-portal-admin-export-${new Date().toISOString().slice(0, 10)}.json`;
                          a.click();
                          URL.revokeObjectURL(url);
                          onToast('Đã xuất bản sao lưu JSON toàn Portal (đã lọc bỏ mật khẩu)!');
                        })
                        .catch((err) => onToast(err instanceof Error ? err.message : 'Lỗi xuất DB'));
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-sky-400/50 bg-[#102030] text-sky-100 font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" /> Xuất DB An Toàn (.JSON)
                  </button>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void PortalApi.adminBroadcastMail(bcastTitle, bcastBody, bcastPoints)
                    .then((res) => {
                      setBcastTitle('');
                      setBcastBody('');
                      onToast(`Đã gửi Thư Đền Bù / Quà Hệ Thống tới ${res.sentCount} tài khoản!`);
                    })
                    .catch((err) => onToast(err instanceof Error ? err.message : 'Lỗi gửi thư'));
                }}
                className="rounded-lg border border-white/10 bg-[#100d09] p-3 space-y-2"
              >
                <div className="font-bold text-[#f3d58a]">Phát Thư Quà Tới Toàn Bộ Tài Khoản</div>
                <input
                  type="text"
                  required
                  value={bcastTitle}
                  onChange={(e) => setBcastTitle(e.target.value)}
                  placeholder="Tiêu đề thư toàn server..."
                  className="w-full rounded border border-[#8a7243]/50 bg-[#0d0a07] px-2.5 py-1.5 text-white"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={bcastBody}
                    onChange={(e) => setBcastBody(e.target.value)}
                    placeholder="Nội dung thư..."
                    className="flex-1 rounded border border-[#8a7243]/50 bg-[#0d0a07] px-2.5 py-1.5 text-white"
                  />
                  <input
                    type="number"
                    min={0}
                    max={2000}
                    value={bcastPoints}
                    onChange={(e) => setBcastPoints(Number(e.target.value))}
                    className="w-20 rounded border border-[#8a7243]/50 bg-[#0d0a07] px-2 py-1.5 text-amber-200"
                    title="Điểm Web đính kèm"
                  />
                  <button type="submit" className="px-3 py-1.5 rounded bg-[#c8a55b] text-[#140f09] font-bold whitespace-nowrap">
                    Gửi All
                  </button>
                </div>
              </form>
            </div>

            {adminData.tickets.length > 0 && (
              <div className="space-y-1.5">
                <div className="font-bold text-white">Xử Lý Phiếu Hỗ Trợ ({adminData.tickets.length})</div>
                {adminData.tickets.slice(0, 6).map((tk) => (
                  <div key={tk.id} className="flex flex-wrap items-center justify-between gap-2 rounded bg-[#100d09] px-3 py-2 border border-white/10">
                    <div>
                      <span className="font-bold text-[#f3d58a]">@{tk.handle}</span>: {tk.subject} ({tk.status})
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void PortalApi.updateTicket(tk.id, 'resolved', 'Đội ngũ vận hành đã kiểm tra và xử lý xong!').then(() => refreshAdmin());
                      }}
                      className="px-2.5 py-1 rounded bg-emerald-500 text-slate-950 font-bold text-[11px]"
                    >
                      Đánh Dấu Đã Xử Lý
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Transparency Drop-Rate Charter & International Press Kit */}
      <TransparencyAndPressKitSection onToast={onToast} />
    </div>
  );
};
