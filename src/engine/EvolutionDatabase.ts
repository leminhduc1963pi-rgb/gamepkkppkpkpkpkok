export type EvolutionTier = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface EvolutionVisualMutation {
  scaleBonus: number;
  shoulderCrestLevel: number; // 0..3
  hornsEnabled: boolean;
  wingsStage: number; // 0..3 (0=none/default, 1=energy, 2=double, 3=seraph-6)
  haloStage: number; // 0..3
  floatingBladesCount: number; // 0, 2, 4, 6
  auraRingRadius: number;
  emissiveBoost: number;
  metalnessBoost: number;
  battleFormMode: 'none' | 'god' | 'dark' | 'berserk';
}

export interface EvolutionTierDefinition {
  tier: EvolutionTier;
  nameVi: string;
  badgeColor: string;
  statMultiplier: number; // HP/MP/ATK/DEF multiplier
  speedMultiplier: number;
  critBonus: number;
  skillPowerBonus: number; // +0% .. +120% skill dmg
  goldCost: number;
  essenceCost: number;
  summaryVi: string;
  unlockedFeatureVi: string;
  visual: EvolutionVisualMutation;
}

export const EVOLUTION_TIERS: EvolutionTierDefinition[] = [
  {
    tier: 1,
    nameVi: 'Bình Thường',
    badgeColor: '#94a3b8',
    statMultiplier: 1.0,
    speedMultiplier: 1.0,
    critBonus: 0,
    skillPowerBonus: 0,
    goldCost: 0,
    essenceCost: 0,
    summaryVi: 'Hình thái cơ bản khởi đầu với trang bị môn phái nguyên bản.',
    unlockedFeatureVi: 'Mở khóa 220+ kỹ năng & 20 kỹ năng di chuyển bản địa.',
    visual: {
      scaleBonus: 0,
      shoulderCrestLevel: 0,
      hornsEnabled: false,
      wingsStage: 0,
      haloStage: 0,
      floatingBladesCount: 0,
      auraRingRadius: 0,
      emissiveBoost: 0,
      metalnessBoost: 0,
      battleFormMode: 'none',
    },
  },
  {
    tier: 2,
    nameVi: 'Tinh Anh',
    badgeColor: '#38bdf8',
    statMultiplier: 1.2,
    speedMultiplier: 1.04,
    critBonus: 0.03,
    skillPowerBonus: 0.15,
    goldCost: 120,
    essenceCost: 1,
    summaryVi: 'Giáp vai khắc cổ ngữ phát sáng và tăng uy lực đòn đánh.',
    unlockedFeatureVi: 'Thêm gai giáp vai & vòng sáng chân tinh anh.',
    visual: {
      scaleBonus: 0.03,
      shoulderCrestLevel: 1,
      hornsEnabled: false,
      wingsStage: 0,
      haloStage: 0,
      floatingBladesCount: 0,
      auraRingRadius: 1.15,
      emissiveBoost: 0.35,
      metalnessBoost: 0.04,
      battleFormMode: 'none',
    },
  },
  {
    tier: 3,
    nameVi: 'Huyền Thoại',
    badgeColor: '#a855f7',
    statMultiplier: 1.45,
    speedMultiplier: 1.08,
    critBonus: 0.06,
    skillPowerBonus: 0.35,
    goldCost: 280,
    essenceCost: 2,
    summaryVi: 'Vũ khí tỏa quang và triệu hồi 2 phi kiếm hộ thân xoay quanh lưng.',
    unlockedFeatureVi: 'Mở khóa Song Phi Kiếm & Giáp Huyền Thoại.',
    visual: {
      scaleBonus: 0.06,
      shoulderCrestLevel: 2,
      hornsEnabled: false,
      wingsStage: 1,
      haloStage: 1,
      floatingBladesCount: 2,
      auraRingRadius: 1.35,
      emissiveBoost: 0.7,
      metalnessBoost: 0.08,
      battleFormMode: 'none',
    },
  },
  {
    tier: 4,
    nameVi: 'Thức Tỉnh',
    badgeColor: '#f59e0b',
    statMultiplier: 1.75,
    speedMultiplier: 1.12,
    critBonus: 0.09,
    skillPowerBonus: 0.55,
    goldCost: 500,
    essenceCost: 4,
    summaryVi: 'Thức tỉnh huyết mạch: mọc sừng năng lượng & đôi cánh chiến đấu rực sáng.',
    unlockedFeatureVi: 'Mở khóa Hình Thái Thức Tỉnh + Giảm 15% hồi chiêu.',
    visual: {
      scaleBonus: 0.1,
      shoulderCrestLevel: 2,
      hornsEnabled: true,
      wingsStage: 2,
      haloStage: 1,
      floatingBladesCount: 4,
      auraRingRadius: 1.55,
      emissiveBoost: 1.1,
      metalnessBoost: 0.1,
      battleFormMode: 'berserk',
    },
  },
  {
    tier: 5,
    nameVi: 'Siêu Tiến Hóa',
    badgeColor: '#ef4444',
    statMultiplier: 2.1,
    speedMultiplier: 1.17,
    critBonus: 0.12,
    skillPowerBonus: 0.8,
    goldCost: 850,
    essenceCost: 6,
    summaryVi: 'Siêu tiến hóa thể xác & giáp: Tứ Dực Quang Ảnh + Vòng Thần Quang.',
    unlockedFeatureVi: 'Tứ Dực Năng Lượng & Đột Phá Sát Thương Kỹ Năng +80%.',
    visual: {
      scaleBonus: 0.14,
      shoulderCrestLevel: 3,
      hornsEnabled: true,
      wingsStage: 2,
      haloStage: 2,
      floatingBladesCount: 4,
      auraRingRadius: 1.8,
      emissiveBoost: 1.5,
      metalnessBoost: 0.12,
      battleFormMode: 'dark',
    },
  },
  {
    tier: 6,
    nameVi: 'Thần Hóa',
    badgeColor: '#eab308',
    statMultiplier: 2.55,
    speedMultiplier: 1.22,
    critBonus: 0.16,
    skillPowerBonus: 1.1,
    goldCost: 1400,
    essenceCost: 10,
    summaryVi: 'Hóa thân Thần Linh: Lục Dực Thiên Giới, Vòng Thần Kép & 6 Thần Kiếm.',
    unlockedFeatureVi: 'Lục Dực Thần Quang & Hình Thái Chiến Đấu Thần Hóa.',
    visual: {
      scaleBonus: 0.18,
      shoulderCrestLevel: 3,
      hornsEnabled: true,
      wingsStage: 3,
      haloStage: 2,
      floatingBladesCount: 6,
      auraRingRadius: 2.1,
      emissiveBoost: 2.0,
      metalnessBoost: 0.15,
      battleFormMode: 'god',
    },
  },
  {
    tier: 7,
    nameVi: 'Tối Thượng',
    badgeColor: '#ec4899',
    statMultiplier: 3.15,
    speedMultiplier: 1.28,
    critBonus: 0.22,
    skillPowerBonus: 1.5,
    goldCost: 2200,
    essenceCost: 15,
    summaryVi: 'Đỉnh cao Tuyệt Đối: Vầng Hào Quang Vũ Trụ, Lục Dực Siêu Nhiên & Thân Thể Thần Đế.',
    unlockedFeatureVi: 'Toàn bộ kỹ năng nâng cấp Tối Thượng (+150% uy lực) & Hào quang bất diệt.',
    visual: {
      scaleBonus: 0.24,
      shoulderCrestLevel: 3,
      hornsEnabled: true,
      wingsStage: 3,
      haloStage: 3,
      floatingBladesCount: 6,
      auraRingRadius: 2.45,
      emissiveBoost: 2.6,
      metalnessBoost: 0.18,
      battleFormMode: 'god',
    },
  },
];

export function getEvolutionTier(tier: number): EvolutionTierDefinition {
  const clamped = Math.max(1, Math.min(7, Math.round(tier))) as EvolutionTier;
  return EVOLUTION_TIERS[clamped - 1];
}
