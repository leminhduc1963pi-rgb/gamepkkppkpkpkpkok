import { BOSS_BY_ID, BOSS_DATABASE } from './BossDatabase';
import { CHARACTER_BY_ID, CHARACTER_DATABASE } from './CharacterDatabase';
import { BATTLEFIELD_MAPS, BattlefieldMapId, getMapConfig } from './MapManager';

export type StoryObjectiveKind =
  | 'slay_boss'
  | 'defeat_enemies'
  | 'reach_zone'
  | 'survive_wave'
  | 'duel_champion'
  | 'siege_destroy';

export interface StoryZoneSpec {
  id: string;
  nameVi: string;
  coords: [number, number];
}

export interface StoryMissionDefinition {
  id: string; // SM-001 .. SM-200
  index: number; // 1 .. 200
  chapter: number; // 1 .. 10
  chapterTitleVi: string;
  chapterLoreVi: string;
  missionInChapter: number; // 1 .. 20
  titleVi: string;
  storyLoreVi: string;
  objectiveType: StoryObjectiveKind;
  objectiveTextVi: string;
  requiredCount: number;
  mapId: BattlefieldMapId;
  mapNameVi: string;
  zoneId: string;
  zoneNameVi: string;
  zoneCoords: [number, number];
  participantIds: string[];
  participantNames: string[];
  bossId: string | null;
  bossName: string | null;
  recommendedLevel: number;
  unlockCondition: {
    requiredMissionId: string | null;
    requiredRegion: BattlefieldMapId;
    minLevel: number;
  };
  completionCondition: {
    type: StoryObjectiveKind;
    targetCount: number;
    targetBossId: string | null;
    targetZoneRadius: number;
  };
  rewards: {
    xp: number;
    gold: number;
    essence: number;
    unlockRegion?: BattlefieldMapId;
    unlockCharacterId?: string;
  };
  nextMissionId: string | null;
}

export interface StoryChapterMeta {
  chapter: number;
  titleVi: string;
  loreVi: string;
  mapId: BattlefieldMapId;
  factionThreatVi: string;
  leadAllyId: string;
  chapterBossId: string;
}

export const WORLD_ZONES: StoryZoneSpec[] = [
  { id: 'citadel_plaza', nameVi: 'Quảng Trường Thành Cổ', coords: [0, 120] },
  { id: 'crystal_bridge', nameVi: 'Cầu Pha Lê Đại Giang', coords: [0, -260] },
  { id: 'east_sanctuary', nameVi: 'Kiếm Đàn Phương Đông', coords: [680, -140] },
  { id: 'west_fortress', nameVi: 'Pháo Đài Tây Vực', coords: [-680, -160] },
  { id: 'obsidian_coliseum', nameVi: 'Đấu Trường Hắc Diện', coords: [0, -680] },
];

export const STORY_CHAPTERS: StoryChapterMeta[] = [
  {
    chapter: 1,
    titleVi: 'Chương I · Hồi Chuông Thành Cổ',
    loreVi: 'Phong ấn cổ đại tại Đại Lục Omega rạn nứt, các lộ quân Hắc Diện tấn công quảng trường trung tâm.',
    mapId: 'ancient_citadel',
    factionThreatVi: 'Quân Đoàn Dị Thú & Thần Thú Phong Quang',
    leadAllyId: CHARACTER_DATABASE[0].id,
    chapterBossId: BOSS_DATABASE[0].id, // Bạch Hổ Thiên Dực
  },
  {
    chapter: 2,
    titleVi: 'Chương II · Kiếm Khí Võ Lâm',
    loreVi: 'Liên minh thập đại môn phái hội tụ tại Kiếm Vực, truy tìm kẻ phản bội cướp đoạt Thiên Kiếm Cổ Ngữ.',
    mapId: 'sword_forest',
    factionThreatVi: 'Huyết Ảnh Kiếm Tông & Ma Hồ Cửu Vĩ',
    leadAllyId: CHARACTER_DATABASE[340].id,
    chapterBossId: BOSS_DATABASE[2].id, // Cửu Vĩ Ma Hồ
  },
  {
    chapter: 3,
    titleVi: 'Chương III · Tuyết Vực Cực Hàn',
    loreVi: 'Cơn bão vĩnh cửu nuốt chửng tuyến tiếp tế phía bắc; Băng Phượng Hoàng thức tỉnh giữa đỉnh tuyết.',
    mapId: 'snow_mountain',
    factionThreatVi: 'Hàn Băng Cổ Tộc',
    leadAllyId: CHARACTER_DATABASE[680].id,
    chapterBossId: BOSS_DATABASE[1].id, // Băng Phượng Hoàng
  },
  {
    chapter: 4,
    titleVi: 'Chương IV · Lò Lửa Dung Nham',
    loreVi: 'Khe nứt Hỏa Ngục MU mở rộng, Tam Đầu Hỏa Long dẫn đại quân dung nham tràn lên mặt đất.',
    mapId: 'fire_hell',
    factionThreatVi: 'Hỏa Long Quân Đoàn',
    leadAllyId: CHARACTER_DATABASE[1020].id,
    chapterBossId: BOSS_DATABASE[10].id, // Tam Đầu Hỏa Long
  },
  {
    chapter: 5,
    titleVi: 'Chương V · Huyết Chiến Tầng Mây',
    loreVi: 'Trên Thiên Đảo Hoàng Kim, các phi hành chiến đội giao tranh giành quyền kiểm soát tháp thiên không.',
    mapId: 'sky_island',
    factionThreatVi: 'Thiên Dực Sa Ngã',
    leadAllyId: CHARACTER_DATABASE[1360].id,
    chapterBossId: BOSS_DATABASE[4].id, // Kỳ Lân Kim Quang
  },
  {
    chapter: 6,
    titleVi: 'Chương VI · Huyền Thoại Đấu Trường',
    loreVi: 'Năm chiến tuyến Summoner Rift bước vào tổng công kích 15v15 tranh đoạt lõi Tinh Hoa Thần Đế.',
    mapId: 'legend_arena',
    factionThreatVi: 'Chiến Binh Huyết Ngưu & Thú Nhân Cuồng Nộ',
    leadAllyId: CHARACTER_DATABASE[1700].id,
    chapterBossId: BOSS_DATABASE[20].id,
  },
  {
    chapter: 7,
    titleVi: 'Chương VII · Ma Trận Cơ Giáp',
    loreVi: 'Lõi AI phòng thủ của Đô Thị Cơ Giáp bị mã độc Hỗn Mang xâm chiếm, biến toàn thành thành pháo đài.',
    mapId: 'future_city',
    factionThreatVi: 'Thiết Giáp Cơ Long & Quân Đoàn Lượng Tử',
    leadAllyId: CHARACTER_DATABASE[2040].id,
    chapterBossId: BOSS_DATABASE[16].id, // Thiết Giáp Cơ Long
  },
  {
    chapter: 8,
    titleVi: 'Chương VIII · Con Đường Tơ Lụa Đỏ',
    loreVi: 'Đoàn thương hộ và hộ vệ Con Đường Tơ Lụa bị bao vây giữa sa mạc bão cát bởi đại quân ma thú.',
    mapId: 'monster_warzone',
    factionThreatVi: 'Hắc Đạo Sa Mạc & Thao Thiết Phệ Thiên',
    leadAllyId: CHARACTER_DATABASE[2380].id,
    chapterBossId: BOSS_DATABASE[7].id, // Thao Thiết Phệ Thiên
  },
  {
    chapter: 9,
    titleVi: 'Chương IX · Thâm Uyên Long Huyệt',
    loreVi: 'Tiến sâu vào sào huyệt Hắc Long Diệt Thế để chặt đứt nguồn ma lực bóng tối chi phối chín đại lục.',
    mapId: 'dragon_cave',
    factionThreatVi: 'Hắc Long Tà Tộc & Hư Không Xà Thần',
    leadAllyId: CHARACTER_DATABASE[2720].id,
    chapterBossId: BOSS_DATABASE[11].id, // Hắc Long Diệt Thế
  },
  {
    chapter: 10,
    titleVi: 'Chương X · Chung Kết Thần Vực',
    loreVi: 'Trận quyết chiến tối thượng tại Thần Vực Cửu Trùng định đoạt vận mệnh vĩnh hằng của thế giới Omega.',
    mapId: 'celestial_realm',
    factionThreatVi: 'Cổ Thần Hỗn Mang & Ngân Hà Tinh Long',
    leadAllyId: CHARACTER_DATABASE[3060].id,
    chapterBossId: BOSS_DATABASE[14].id, // Ngân Hà Tinh Long
  },
];

const STORY_STAGE_TEMPLATES: Array<{
  titlePrefix: string;
  objectiveType: StoryObjectiveKind;
  loreTemplate: (zone: string, mapName: string, bossName: string) => string;
  objTemplate: (zone: string, count: number, bossName: string) => string;
  baseCount: number;
}> = [
  {
    titlePrefix: 'Trinh Sát Tuyến Đầu',
    objectiveType: 'reach_zone',
    loreTemplate: (zone, mapName) => `Đội tiên phong tiến vào ${zone} tại ${mapName} để khảo sát khe nứt ma lực vừa xuất hiện.`,
    objTemplate: (zone) => `Cơ động tới tọa độ ${zone} và thiết lập điểm tập kết.`,
    baseCount: 1,
  },
  {
    titlePrefix: 'Quét Sạch Tiền Đồn',
    objectiveType: 'defeat_enemies',
    loreTemplate: (zone, mapName) => `Toán tuần tra địch đang phong tỏa lối vào ${zone} thuộc ${mapName}.`,
    objTemplate: (zone, count) => `Tiêu diệt ${count} quân địch tại ${zone}.`,
    baseCount: 4,
  },
  {
    titlePrefix: 'Giao Tranh Cầu Đá',
    objectiveType: 'duel_champion',
    loreTemplate: (zone) => `Tướng lĩnh phe đối nghịch thách đấu đơn thương độc mã tại ${zone}.`,
    objTemplate: (zone, count) => `Đánh bại ${count} tướng địch chủ lực quanh ${zone}.`,
    baseCount: 2,
  },
  {
    titlePrefix: 'Phòng Thủ Đợt Tấn Công',
    objectiveType: 'survive_wave',
    loreTemplate: (zone, mapName) => `Tín hiệu cầu cứu vang lên từ ${zone} (${mapName}) khi bầy quái thú tràn tới.`,
    objTemplate: (zone, count) => `Đẩy lùi ${count} kẻ xâm lăng trong đợt vây hãm tại ${zone}.`,
    baseCount: 6,
  },
  {
    titlePrefix: 'Chặt Đứt Tiếp Viện',
    objectiveType: 'siege_destroy',
    loreTemplate: (zone) => `Các trụ tiếp năng của địch tại ${zone} đang khuếch đại sức mạnh cho Boss chiến trường.`,
    objTemplate: (zone, count) => `Phá hủy ${count} mục tiêu hoặc quân hộ tống tiếp viện tại ${zone}.`,
    baseCount: 5,
  },
  {
    titlePrefix: 'Thủ Lĩnh Tiền Phương',
    objectiveType: 'slay_boss',
    loreTemplate: (zone, _m, bossName) => `Dấu vết của ${bossName} xuất hiện gần ${zone}, buộc toàn đội phải chặn đứng ngay lập tức.`,
    objTemplate: (zone, _c, bossName) => `Đối đầu và hạ gục ${bossName} tại ${zone}.`,
    baseCount: 1,
  },
  {
    titlePrefix: 'Mở Đường Bầu Trời',
    objectiveType: 'reach_zone',
    loreTemplate: (zone) => `Cần sử dụng kỹ năng bay siêu tốc vượt địa hình tới ${zone} để đón đầu đội hình địch.`,
    objTemplate: (zone) => `Bay hoặc tăng tốc tới cứ điểm ${zone}.`,
    baseCount: 1,
  },
  {
    titlePrefix: 'Vây Quét Địch Quân',
    objectiveType: 'defeat_enemies',
    loreTemplate: (zone, mapName) => `Quân đoàn chủ lực của địch hội tụ tại ${zone} (${mapName}) chuẩn bị tổng tấn công.`,
    objTemplate: (zone, count) => `Hạ gục ${count} chiến binh & ma thú địch ở ${zone}.`,
    baseCount: 7,
  },
  {
    titlePrefix: 'Song Đấu Kỵ Sĩ',
    objectiveType: 'duel_champion',
    loreTemplate: (zone) => `Các hộ vệ tinh nhuệ của Boss đứng chắn trước cửa ải ${zone}.`,
    objTemplate: (zone, count) => `Khuất phục ${count} hộ vệ tinh nhuệ tại ${zone}.`,
    baseCount: 3,
  },
  {
    titlePrefix: 'Phá Vỡ Kết Giới',
    objectiveType: 'siege_destroy',
    loreTemplate: (zone) => `Kết giới phong tỏa lối vào đấu trường cổ gần ${zone} cần bị phá tan bằng hỏa lực tập trung.`,
    objTemplate: (zone, count) => `Đánh tan ${count} đơn vị trấn thủ kết giới tại ${zone}.`,
    baseCount: 6,
  },
  {
    titlePrefix: 'Bão Tố Chiến Trường',
    objectiveType: 'survive_wave',
    loreTemplate: (zone) => `Hai gọng kìm địch cùng lúc khép lại quanh ${zone}, các đồng minh đang giữ chân hai bên sườn.`,
    objTemplate: (zone, count) => `Tiêu diệt ${count} quân địch để giải vây tại ${zone}.`,
    baseCount: 8,
  },
  {
    titlePrefix: 'Truy Kích Kẻ Rút Lui',
    objectiveType: 'defeat_enemies',
    loreTemplate: (zone) => `Tàn quân địch rút chạy về ${zone} nhằm hợp lưu với Boss đại lục.`,
    objTemplate: (zone, count) => `Truy đuổi tốc độ cao và hạ ${count} kẻ địch gần ${zone}.`,
    baseCount: 6,
  },
  {
    titlePrefix: 'Đột Kích Trên Không',
    objectiveType: 'duel_champion',
    loreTemplate: (zone) => `Đội không kích của địch tuần tra tầng mây phía trên ${zone}.`,
    objTemplate: (zone, count) => `Không chiến và đánh bại ${count} đối thủ quanh ${zone}.`,
    baseCount: 3,
  },
  {
    titlePrefix: 'Chiếm Lĩnh Cao Điểm',
    objectiveType: 'reach_zone',
    loreTemplate: (zone) => `Kiểm soát ${zone} là chìa khóa mở ra trận địa công phá tổng hành dinh.`,
    objTemplate: (zone) => `Tiến chiếm khu vực chiến lược ${zone}.`,
    baseCount: 1,
  },
  {
    titlePrefix: 'Đập Tan Chiến Tuyến',
    objectiveType: 'siege_destroy',
    loreTemplate: (zone) => `Lực lượng xung kích tiến thẳng vào tuyến phòng thủ cuối cùng trước ${zone}.`,
    objTemplate: (zone, count) => `Loại bỏ ${count} mục tiêu phòng ngự tại ${zone}.`,
    baseCount: 8,
  },
  {
    titlePrefix: 'Chinh Phạt Á Thần',
    objectiveType: 'slay_boss',
    loreTemplate: (zone, _m, bossName) => `Á thần hộ vệ ${bossName} giáng lâm xuống ${zone} cản bước đoàn quân.`,
    objTemplate: (zone, _c, bossName) => `Đánh bại ${bossName} tại ${zone}.`,
    baseCount: 1,
  },
  {
    titlePrefix: 'Giải Cứu Đồng Minh',
    objectiveType: 'survive_wave',
    loreTemplate: (zone) => `Đội hộ tống bị kẹt trong vòng vây tại ${zone}; tốc độ tiếp ứng quyết định thành bại.`,
    objTemplate: (zone, count) => `Hạ ${count} kẻ bao vây quanh ${zone} để giải cứu đồng minh.`,
    baseCount: 9,
  },
  {
    titlePrefix: 'Thử Thách Liên Hoàn',
    objectiveType: 'duel_champion',
    loreTemplate: (zone) => `Ba vị tướng mạnh nhất của chương tụ hội tại ${zone} để thử lửa người chơi.`,
    objTemplate: (zone, count) => `Đánh bại ${count} tướng tinh anh tại ${zone}.`,
    baseCount: 4,
  },
  {
    titlePrefix: 'Tổng Tiến Công Đấu Trường',
    objectiveType: 'defeat_enemies',
    loreTemplate: (zone, mapName) => `Toàn quân mở đường máu tiến thẳng vào trung tâm ${zone} của ${mapName}.`,
    objTemplate: (zone, count) => `Quét sạch ${count} lực lượng cản đường tại ${zone}.`,
    baseCount: 10,
  },
  {
    titlePrefix: 'Quyết Chiến Chúa Tể Chương',
    objectiveType: 'slay_boss',
    loreTemplate: (zone, mapName, bossName) =>
      `Trận chiến đỉnh cao khép lại hồi chiến trường ${mapName}: ${bossName} xuất hiện với toàn bộ uy lực tại ${zone}!`,
    objTemplate: (zone, _c, bossName) => `Tiêu diệt Boss chương ${bossName} tại ${zone} để mở đại lục tiếp theo.`,
    baseCount: 1,
  },
];

export const STORY_MISSIONS_200: StoryMissionDefinition[] = (() => {
  const list: StoryMissionDefinition[] = [];
  for (let chIdx = 0; chIdx < STORY_CHAPTERS.length; chIdx++) {
    const ch = STORY_CHAPTERS[chIdx];
    const mapCfg = getMapConfig(ch.mapId);
    const nextChapterMap = STORY_CHAPTERS[chIdx + 1]?.mapId;

    for (let mIdx = 0; mIdx < 20; mIdx++) {
      const globalNum = chIdx * 20 + mIdx + 1;
      const id = `SM-${String(globalNum).padStart(3, '0')}`;
      const tpl = STORY_STAGE_TEMPLATES[mIdx];
      // Boss missions target obsidian_coliseum; other stages cycle naturally through the 5 real world zones
      const zone =
        tpl.objectiveType === 'slay_boss' && mIdx === 19
          ? WORLD_ZONES[4]
          : WORLD_ZONES[(chIdx + mIdx) % WORLD_ZONES.length];

      // Pick valid Boss from BOSS_DATABASE (chapter flagship boss on finale, category/regional sub-boss on mid boss missions)
      const subBossIdx = (chIdx * 10 + mIdx) % 100;
      const missionBoss =
        tpl.objectiveType === 'slay_boss'
          ? mIdx === 19
            ? BOSS_BY_ID[ch.chapterBossId] || BOSS_DATABASE[chIdx]
            : BOSS_DATABASE[subBossIdx]
          : null;

      // Pick 2 real characters from CHARACTER_DATABASE as story participants
      const allyA = CHARACTER_BY_ID[ch.leadAllyId] || CHARACTER_DATABASE[0];
      const allyB = CHARACTER_DATABASE[(chIdx * 340 + mIdx * 17 + 12) % CHARACTER_DATABASE.length];
      const participants = allyA.id === allyB.id ? [allyA] : [allyA, allyB];

      const requiredMissionId = globalNum > 1 ? `SM-${String(globalNum - 1).padStart(3, '0')}` : null;
      const nextMissionId = globalNum < 200 ? `SM-${String(globalNum + 1).padStart(3, '0')}` : null;
      const requiredCount = tpl.objectiveType === 'slay_boss' || tpl.objectiveType === 'reach_zone'
        ? 1
        : tpl.baseCount + Math.floor(chIdx * 0.6);

      const recommendedLevel = 1 + Math.floor((globalNum - 1) / 3);
      const bossLabel = missionBoss ? missionBoss.name : BOSS_DATABASE[subBossIdx].name;

      const unlockChar =
        mIdx === 19 && chIdx + 1 < STORY_CHAPTERS.length
          ? CHARACTER_DATABASE[((chIdx + 1) * 340 + 5) % CHARACTER_DATABASE.length].id
          : undefined;

      list.push({
        id,
        index: globalNum,
        chapter: ch.chapter,
        chapterTitleVi: ch.titleVi,
        chapterLoreVi: ch.loreVi,
        missionInChapter: mIdx + 1,
        titleVi: `[${ch.chapter}.${mIdx + 1}] ${tpl.titlePrefix} · ${zone.nameVi}`,
        storyLoreVi: tpl.loreTemplate(zone.nameVi, mapCfg.name, bossLabel),
        objectiveType: tpl.objectiveType,
        objectiveTextVi: tpl.objTemplate(zone.nameVi, requiredCount, bossLabel),
        requiredCount,
        mapId: mapCfg.id,
        mapNameVi: mapCfg.name,
        zoneId: zone.id,
        zoneNameVi: zone.nameVi,
        zoneCoords: [...zone.coords] as [number, number],
        participantIds: participants.map((p) => p.id),
        participantNames: participants.map((p) => p.name),
        bossId: missionBoss ? missionBoss.id : null,
        bossName: missionBoss ? missionBoss.name : null,
        recommendedLevel,
        unlockCondition: {
          requiredMissionId,
          requiredRegion: mapCfg.id,
          minLevel: Math.max(1, recommendedLevel - 2),
        },
        completionCondition: {
          type: tpl.objectiveType,
          targetCount: requiredCount,
          targetBossId: missionBoss ? missionBoss.id : null,
          targetZoneRadius: tpl.objectiveType === 'reach_zone' ? 42 : 75,
        },
        rewards: {
          xp: 120 + globalNum * 28 + (mIdx === 19 ? 450 : 0),
          gold: 100 + globalNum * 22 + (mIdx === 19 ? 500 : 0),
          essence: 2 + Math.floor(globalNum / 15) + (mIdx === 19 ? 8 : 0),
          ...(mIdx === 19 && nextChapterMap ? { unlockRegion: nextChapterMap } : {}),
          ...(unlockChar ? { unlockCharacterId: unlockChar } : {}),
        },
        nextMissionId,
      });
    }
  }
  return list;
})();

export const STORY_MISSION_BY_ID: Record<string, StoryMissionDefinition> = Object.fromEntries(
  STORY_MISSIONS_200.map((m) => [m.id, m]),
);

export interface StoryWorldValidationResult {
  valid: boolean;
  totalMissions: number;
  chaptersCount: number;
  errors: string[];
}

export function validateStoryWorldConsistency(): StoryWorldValidationResult {
  const errors: string[] = [];
  const validMapIds = new Set(BATTLEFIELD_MAPS.map((m) => m.id));
  const seenIds = new Set<string>();

  if (STORY_MISSIONS_200.length !== 200) {
    errors.push(`Expected 200 missions, got ${STORY_MISSIONS_200.length}`);
  }

  for (let i = 0; i < STORY_MISSIONS_200.length; i++) {
    const m = STORY_MISSIONS_200[i];
    if (seenIds.has(m.id)) errors.push(`Duplicate mission id ${m.id}`);
    seenIds.add(m.id);

    if (!validMapIds.has(m.mapId)) {
      errors.push(`Mission ${m.id} references unknown mapId ${m.mapId}`);
    } else {
      const cfg = getMapConfig(m.mapId);
      const distFromOrigin = Math.hypot(m.zoneCoords[0], m.zoneCoords[1]);
      if (distFromOrigin > cfg.arenaRadius - 40) {
        errors.push(`Mission ${m.id} zone coords (${m.zoneCoords.join(',')}) exceed arenaRadius ${cfg.arenaRadius}`);
      }
    }

    for (const pid of m.participantIds) {
      if (!CHARACTER_BY_ID[pid]) {
        errors.push(`Mission ${m.id} references missing character ${pid}`);
      }
    }

    if (m.bossId && !BOSS_BY_ID[m.bossId]) {
      errors.push(`Mission ${m.id} references missing boss ${m.bossId}`);
    }

    if (i < STORY_MISSIONS_200.length - 1 && m.nextMissionId !== STORY_MISSIONS_200[i + 1].id) {
      errors.push(`Mission ${m.id} broken nextMissionId ${m.nextMissionId}`);
    }
    if (i === STORY_MISSIONS_200.length - 1 && m.nextMissionId !== null) {
      errors.push(`Final mission ${m.id} should have nextMissionId=null`);
    }
  }

  return {
    valid: errors.length === 0,
    totalMissions: STORY_MISSIONS_200.length,
    chaptersCount: STORY_CHAPTERS.length,
    errors,
  };
}
