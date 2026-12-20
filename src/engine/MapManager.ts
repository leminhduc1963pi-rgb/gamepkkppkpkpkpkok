export type BattlefieldMapId =
  | 'sword_forest'
  | 'ancient_citadel'
  | 'snow_mountain'
  | 'fire_hell'
  | 'sky_island'
  | 'legend_arena'
  | 'future_city'
  | 'monster_warzone'
  | 'dragon_cave'
  | 'celestial_realm';

export interface BattlefieldMapConfig {
  id: BattlefieldMapId;
  name: string;
  subtitle: string;
  seed: number;
  arenaRadius: number;
  skyTop: number;
  skyHorizon: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  fogDensity: number;
  grassColorA: number;
  grassColorB: number;
  stoneColor: number;
  accentColor: number;
  waterEnabled: boolean;
  heightScale: number;
  pairSpawns: Array<{ a: [number, number]; b: [number, number] }>;
  dropZoneRadius: number;
}

// 50 opposing pairs (100 Hero Commanders: 50 Team A + 50 Team B) spread across 5 continental warzones:
// Zone 1: Citadel Plaza (0, 120), Zone 2: Central Crystal Bridge (0, -260),
// Zone 3: East Sword Sanctuary (680, -140), Zone 4: West Siege Fortress (-680, -160),
// Zone 5: Obsidian Boss Coliseum (0, -680)
export const WARZONE_CENTERS: Array<[number, number]> = [
  [0, 118],
  [0, -260],
  [680, -140],
  [-680, -160],
  [0, -680],
];

const CONTINENTAL_PAIR_SPAWNS: Array<{ a: [number, number]; b: [number, number] }> = (() => {
  const pairs: Array<{ a: [number, number]; b: [number, number] }> = [];
  // 15 pairs (15 Team A + 15 Team B = 30 active heroes) distributed evenly across all 5 continental warzones
  // Zone counts sum to 15: 3 opposing pairs (6 heroes) per warzone across the continent
  const zoneCounts = [3, 3, 3, 3, 3];
  for (let zIdx = 0; zIdx < WARZONE_CENTERS.length; zIdx++) {
    const [cx, cz] = WARZONE_CENTERS[zIdx];
    const count = zoneCounts[zIdx];
    for (let k = 0; k < count; k++) {
      // Pair 0 stays centered at Citadel Plaza so player opens cleanly in the front line
      if (zIdx === 0 && k === 0) {
        pairs.push({ a: [-22, 118], b: [22, 118] });
        continue;
      }
      const ang = (k / Math.max(1, count)) * Math.PI * 2 + zIdx * 0.55;
      const spreadR = 24 + (k % 3) * 12;
      const gapHalf = 16 + (k % 3) * 4;
      const px = cx + Math.cos(ang) * spreadR;
      const pz = cz + Math.sin(ang) * spreadR;
      pairs.push({
        a: [px - gapHalf, pz + (k % 2 === 0 ? -7 : 7)],
        b: [px + gapHalf, pz + (k % 2 === 0 ? 7 : -7)],
      });
    }
  }
  return pairs;
})();

export const BATTLEFIELD_MAPS: BattlefieldMapConfig[] = [
  {
    id: 'ancient_citadel',
    name: 'Đại Lục Omega 7000m',
    subtitle: '5 Chiến Tuyến Lục Địa · Thành Cổ, Cầu Pha Lê, Kiếm Đàn & Đấu Trường',
    seed: 201604,
    arenaRadius: 2450,
    skyTop: 0x1d4e89,
    skyHorizon: 0x9bd1ef,
    sunColor: 0xfff3db,
    sunIntensity: 2.6,
    hemiSky: 0xaad8ff,
    hemiGround: 0x3d4834,
    fogDensity: 0.00055,
    grassColorA: 0x3f6e3a,
    grassColorB: 0x2d5432,
    stoneColor: 0x636b78,
    accentColor: 0x38bdf8,
    waterEnabled: true,
    heightScale: 1.0,
    pairSpawns: CONTINENTAL_PAIR_SPAWNS,
    dropZoneRadius: 520,
  },
  {
    id: 'sword_forest',
    name: 'Võ Lâm Kiếm Vực',
    subtitle: 'Rừng trúc ngàn dặm, Kiếm Đàn cổ xưa & đại chiến giang hồ',
    seed: 108821,
    arenaRadius: 2450,
    skyTop: 0x134e4a,
    skyHorizon: 0x99f6e4,
    sunColor: 0xfef9c3,
    sunIntensity: 2.4,
    hemiSky: 0xa7f3d0,
    hemiGround: 0x1e3a2f,
    fogDensity: 0.00062,
    grassColorA: 0x16a34a,
    grassColorB: 0x14532d,
    stoneColor: 0x64748b,
    accentColor: 0x2dd4bf,
    waterEnabled: true,
    heightScale: 0.95,
    pairSpawns: CONTINENTAL_PAIR_SPAWNS,
    dropZoneRadius: 500,
  },
  {
    id: 'snow_mountain',
    name: 'Băng Sơn Tuyết Vực',
    subtitle: 'Đỉnh băng giá ngàn năm & đại sông pha lê đóng băng',
    seed: 334912,
    arenaRadius: 2450,
    skyTop: 0x0f294a,
    skyHorizon: 0xdbeafe,
    sunColor: 0xe0f2fe,
    sunIntensity: 2.45,
    hemiSky: 0xe0f2fe,
    hemiGround: 0x475569,
    fogDensity: 0.00065,
    grassColorA: 0xe2e8f0,
    grassColorB: 0x94a3b8,
    stoneColor: 0x475569,
    accentColor: 0x7dd3fc,
    waterEnabled: true,
    heightScale: 1.3,
    pairSpawns: CONTINENTAL_PAIR_SPAWNS,
    dropZoneRadius: 500,
  },
  {
    id: 'fire_hell',
    name: 'Hỏa Ngục MU Lục Địa',
    subtitle: 'Vùng đất dung nham hắc diện, tro tàn & quỷ vương trỗi dậy',
    seed: 666777,
    arenaRadius: 2450,
    skyTop: 0x260909,
    skyHorizon: 0xc2410c,
    sunColor: 0xfb923c,
    sunIntensity: 2.35,
    hemiSky: 0xf97316,
    hemiGround: 0x271313,
    fogDensity: 0.00072,
    grassColorA: 0x3b1d1a,
    grassColorB: 0x1f1416,
    stoneColor: 0x292524,
    accentColor: 0xff4500,
    waterEnabled: false,
    heightScale: 1.2,
    pairSpawns: CONTINENTAL_PAIR_SPAWNS,
    dropZoneRadius: 520,
  },
  {
    id: 'sky_island',
    name: 'Thiên Đảo Hoàng Kim',
    subtitle: 'Quần đảo tầng mây rực sáng & chiến trường trên không',
    seed: 515253,
    arenaRadius: 2450,
    skyTop: 0x0284c7,
    skyHorizon: 0xfef08a,
    sunColor: 0xfffbeb,
    sunIntensity: 2.75,
    hemiSky: 0xbae6fd,
    hemiGround: 0x365314,
    fogDensity: 0.00048,
    grassColorA: 0x4ade80,
    grassColorB: 0x15803d,
    stoneColor: 0xe2e8f0,
    accentColor: 0xfbbf24,
    waterEnabled: true,
    heightScale: 0.9,
    pairSpawns: CONTINENTAL_PAIR_SPAWNS,
    dropZoneRadius: 480,
  },
  {
    id: 'legend_arena',
    name: 'Summoner Rift Đại Lục',
    subtitle: 'Bản đồ đại chiến 15v15 liên hoàn qua 5 chiến khu huyền thoại',
    seed: 777888,
    arenaRadius: 2450,
    skyTop: 0x311042,
    skyHorizon: 0xf59e0b,
    sunColor: 0xfde68a,
    sunIntensity: 2.55,
    hemiSky: 0xfcd34d,
    hemiGround: 0x451a03,
    fogDensity: 0.00056,
    grassColorA: 0xa16207,
    grassColorB: 0x713f12,
    stoneColor: 0x9ca3af,
    accentColor: 0xf59e0b,
    waterEnabled: false,
    heightScale: 0.72,
    pairSpawns: CONTINENTAL_PAIR_SPAWNS,
    dropZoneRadius: 520,
  },
  {
    id: 'future_city',
    name: 'Đô Thị Cơ Giáp',
    subtitle: 'Khu thử nghiệm lượng tử & ma trận ánh sáng cyber',
    seed: 209901,
    arenaRadius: 2450,
    skyTop: 0x090d1e,
    skyHorizon: 0x0e7490,
    sunColor: 0x67e8f9,
    sunIntensity: 2.2,
    hemiSky: 0x22d3ee,
    hemiGround: 0x0f172a,
    fogDensity: 0.00062,
    grassColorA: 0x1e293b,
    grassColorB: 0x0f172a,
    stoneColor: 0x334155,
    accentColor: 0x06b6d4,
    waterEnabled: true,
    heightScale: 0.65,
    pairSpawns: CONTINENTAL_PAIR_SPAWNS,
    dropZoneRadius: 520,
  },
  {
    id: 'monster_warzone',
    name: 'Chiến Trường Con Đường Tơ Lụa',
    subtitle: 'Sa mạc cổ lộ, thương đoàn & binh đoàn ma thú vây hãm',
    seed: 404102,
    arenaRadius: 2450,
    skyTop: 0x1c1917,
    skyHorizon: 0x78350f,
    sunColor: 0xfdba74,
    sunIntensity: 2.25,
    hemiSky: 0xd97706,
    hemiGround: 0x292524,
    fogDensity: 0.00068,
    grassColorA: 0x856846,
    grassColorB: 0x473624,
    stoneColor: 0x57534e,
    accentColor: 0xef4444,
    waterEnabled: false,
    heightScale: 1.08,
    pairSpawns: CONTINENTAL_PAIR_SPAWNS,
    dropZoneRadius: 580,
  },
  {
    id: 'dragon_cave',
    name: 'Long Huyệt Thâm Uyên',
    subtitle: 'Lãnh địa Hắc Long cổ đại & tháp tinh thể tím',
    seed: 909109,
    arenaRadius: 2450,
    skyTop: 0x110b1c,
    skyHorizon: 0x7e22ce,
    sunColor: 0xf0abfc,
    sunIntensity: 2.05,
    hemiSky: 0xa855f7,
    hemiGround: 0x1e1b2e,
    fogDensity: 0.00074,
    grassColorA: 0x2e1065,
    grassColorB: 0x171226,
    stoneColor: 0x3b2f4a,
    accentColor: 0xc084fc,
    waterEnabled: false,
    heightScale: 1.2,
    pairSpawns: CONTINENTAL_PAIR_SPAWNS,
    dropZoneRadius: 520,
  },
  {
    id: 'celestial_realm',
    name: 'Thần Vực Cửu Trùng',
    subtitle: 'Thánh điện bạch ngọc, tinh tú & thần quang vĩnh cửu',
    seed: 999999,
    arenaRadius: 2450,
    skyTop: 0x1e3a8a,
    skyHorizon: 0xfef3c7,
    sunColor: 0xffffff,
    sunIntensity: 2.85,
    hemiSky: 0xfef9c3,
    hemiGround: 0x64748b,
    fogDensity: 0.00046,
    grassColorA: 0xf1f5f9,
    grassColorB: 0xcbd5e1,
    stoneColor: 0xf8fafc,
    accentColor: 0xfacc15,
    waterEnabled: true,
    heightScale: 0.85,
    pairSpawns: CONTINENTAL_PAIR_SPAWNS,
    dropZoneRadius: 540,
  },
];

export function getMapConfig(mapId: BattlefieldMapId): BattlefieldMapConfig {
  return BATTLEFIELD_MAPS.find((m) => m.id === mapId) || BATTLEFIELD_MAPS[0];
}
