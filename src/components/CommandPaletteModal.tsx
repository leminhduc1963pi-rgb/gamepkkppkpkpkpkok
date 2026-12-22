import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Compass, Crown, Map as MapIcon, Search, Shield, Sparkles, Trophy, Users, X } from 'lucide-react';
import { BOSS_DATABASE } from '../engine/BossDatabase';
import { CHARACTER_DATABASE } from '../engine/CharacterDatabase';
import { BATTLEFIELD_MAPS, BattlefieldMapId } from '../engine/MapManager';
import type { HubTabId } from './WebGameHubModal';

export interface CommandItem {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  action: () => void;
}

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  onOpenHubTab: (tab: HubTabId) => void;
  onOpenGameDrawer: (
    drawer: 'roster' | 'bosses' | 'scenarios' | 'maps' | 'gear' | 'quests' | 'inspector' | 'studio' | 'audio' | 'dialogue' | 'skills' | 'movement',
  ) => void;
  onOpenAuth: (mode: 'register' | 'login' | 'profile') => void;
  onSelectHero: (heroId: string) => void;
  onSelectMap: (mapId: BattlefieldMapId) => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  open,
  onClose,
  onOpenHubTab,
  onOpenGameDrawer,
  onOpenAuth,
  onSelectHero,
  onSelectMap,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const baseCommands = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = [
      { id: 'auth_reg', group: 'Tài Khoản', title: 'Đăng Ký Tài Khoản Game Online', subtitle: 'Tạo @handle, chọn máy chủ & đồng bộ Cloud', action: () => onOpenAuth('register') },
      { id: 'auth_prof', group: 'Tài Khoản', title: 'Hồ Sơ Tài Khoản & Cloud Save', subtitle: 'Đăng nhập, đổi mật khẩu, đẩy/tải Save', action: () => onOpenAuth('profile') },
      { id: 'hub_portal', group: 'Cổng Web', title: 'Cổng Online, Cụm Server & Lịch Sự Kiện', subtitle: 'Ping server S1/S2/S3, Tam Đại Phe Phái, VIP', action: () => onOpenHubTab('portal_home') },
      { id: 'hub_rank', group: 'Cổng Web', title: 'Bảng Xếp Hạng Toàn Cầu & Danh Bạ', subtitle: 'Top Chiến Lực, Tìm người chơi, Tạo Thẻ PNG', action: () => onOpenHubTab('online_rank') },
      { id: 'hub_comm', group: 'Cổng Web', title: 'Bang Hội, Kênh Chat Thế Giới & Wiki', subtitle: 'Gia nhập Bang, nhắn tin & cẩm nang chiến thuật', action: () => onOpenHubTab('community') },
      { id: 'hub_rew', group: 'Cổng Web', title: 'Quà Tân Thủ, Hòm Thư, Giftcode & Điểm Danh', subtitle: 'Nhận quà 7 ngày, đổi khung avatar & link mời bạn', action: () => onOpenHubTab('rewards') },
      { id: 'hub_sup', group: 'Cổng Web', title: 'Hỗ Trợ CSKH, FAQ & Quản Trị Admin', subtitle: 'Gửi phiếu hỗ trợ hoặc mở Console vận hành', action: () => onOpenHubTab('support_admin') },
      { id: 'hub_cust', group: 'Hệ Thống', title: 'Tùy Chỉnh HUD, Streamer Mode & Thông Báo', subtitle: '4 tông màu HUD, ẩn thông tin khi livestream', action: () => onOpenHubTab('customize') },
      { id: 'dr_roster', group: 'Trong Game', title: 'Kho 5.000 Chiến Tướng', subtitle: 'Chọn tướng xuất trận', action: () => onOpenGameDrawer('roster') },
      { id: 'dr_boss', group: 'Trong Game', title: 'Bách Khoa 1.000 Boss Titan', subtitle: 'Thách đấu Boss đa giai đoạn', action: () => onOpenGameDrawer('bosses') },
      { id: 'dr_skill', group: 'Trong Game', title: 'Kho Kỹ Năng [K]', subtitle: '220+ tuyệt chiêu theo nhóm', action: () => onOpenGameDrawer('skills') },
      { id: 'dr_move', group: 'Trong Game', title: 'Thần Hành 200+ & Nhào Lộn [L]', subtitle: 'Tùy chỉnh phím chiêu di chuyển', action: () => onOpenGameDrawer('movement') },
      { id: 'dr_studio', group: 'Trong Game', title: 'AAA Studio & Quay Video H.264 60FPS', subtitle: 'Xuất video Zero-Copy WebGL', action: () => onOpenGameDrawer('studio') },
      { id: 'dr_audio', group: 'Trong Game', title: 'Cài Đặt Âm Thanh 3D & Giọng Nói', subtitle: 'Nhạc nền, SFX & BLV', action: () => onOpenGameDrawer('audio') },
    ];

    for (const m of BATTLEFIELD_MAPS) {
      list.push({
        id: `map_${m.id}`,
        group: '10 Đại Lục',
        title: `Dịch chuyển tới ${m.name}`,
        subtitle: m.subtitle,
        action: () => onSelectMap(m.id),
      });
    }

    for (const h of CHARACTER_DATABASE.slice(0, 40)) {
      list.push({
        id: `hero_${h.id}`,
        group: 'Tướng Tiêu Biểu',
        title: h.name,
        subtitle: `${h.charClass} · ${h.weapon}`,
        action: () => onSelectHero(h.id),
      });
    }

    for (const b of BOSS_DATABASE.slice(0, 25)) {
      list.push({
        id: `boss_${b.id}`,
        group: 'Boss Titan',
        title: b.name,
        subtitle: `${b.category} · ${b.title}`,
        action: () => onOpenGameDrawer('bosses'),
      });
    }

    return list;
  }, [onOpenAuth, onOpenGameDrawer, onOpenHubTab, onSelectHero, onSelectMap]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return baseCommands.slice(0, 14);
    return baseCommands
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q),
      )
      .slice(0, 18);
  }, [baseCommands, query]);

  if (!open) return null;

  const iconForGroup = (group: string) => {
    if (group === 'Tài Khoản') return <Shield className="w-4 h-4 text-emerald-300" />;
    if (group === 'Cổng Web') return <Compass className="w-4 h-4 text-[#f3d58a]" />;
    if (group === '10 Đại Lục') return <MapIcon className="w-4 h-4 text-sky-300" />;
    if (group === 'Boss Titan') return <Crown className="w-4 h-4 text-rose-400" />;
    if (group === 'Tướng Tiêu Biểu') return <Users className="w-4 h-4 text-amber-300" />;
    if (group === 'Trong Game') return <Sparkles className="w-4 h-4 text-amber-200" />;
    return <Trophy className="w-4 h-4 text-[#f3d58a]" />;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tìm Nhanh Command Palette"
      className="fixed inset-0 z-[95] flex items-start justify-center bg-black/75 pt-14 px-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="sro-panel w-full max-w-xl rounded-xl overflow-hidden text-[#efe6cf]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#8a7243]/40 bg-[#120e0a]">
          <Search className="w-4 h-4 text-[#f3d58a] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm nhanh: Đăng ký, Xếp hạng, Bang hội, Tên tướng, Boss, Đại lục..."
            className="flex-1 bg-transparent text-sm text-white placeholder:text-[#8f7f62] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-white/10 text-[#cbb88f]"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto divide-y divide-white/5 bg-[#100d09]">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#9f8f70]">
              Không tìm thấy mục phù hợp với &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onClose();
                  item.action();
                }}
                className="w-full px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-[#1e1811] text-left transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="shrink-0">{iconForGroup(item.group)}</span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{item.title}</div>
                    <div className="text-[11px] text-[#9f8f70] truncate">
                      {item.group} · {item.subtitle}
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[#c8a55b] shrink-0" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
