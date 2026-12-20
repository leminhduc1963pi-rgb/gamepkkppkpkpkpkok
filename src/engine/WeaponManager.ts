import * as THREE from 'three';
import { CombatMoveId } from './CombatLocomotion';
import { CombatSystem, DamageableTarget, FighterRuntime } from './CombatSystem';
import {
  getWeaponById,
  WEAPON_CATALOG,
  WEAPON_FAMILY_CATEGORIES,
  WeaponCatalogItem,
  WeaponFamilyCategory,
  WeaponGroupCode,
} from './EquipmentDatabase';
import { VfxSystem } from './vfx';

export interface WeaponFilterQuery {
  search?: string;
  group?: 'all' | WeaponGroupCode;
  category?: 'all' | WeaponFamilyCategory;
  rarity?: 'all' | WeaponCatalogItem['rarity'];
  flyingOnly?: boolean;
  compatibleClass?: string;
}

export interface WeaponRuntimeState {
  weaponId: string;
  upgradeLevel: number;
  specialCooldown: number;
  orbitPulseTimer: number;
}

export class WeaponManager {
  private readonly states = new Map<string, WeaponRuntimeState>();
  private readonly _dir = new THREE.Vector3();

  public getWeaponSpec(weaponId?: string): WeaponCatalogItem {
    return getWeaponById(weaponId);
  }

  public getState(fighterId: string, defaultWeaponId?: string): WeaponRuntimeState {
    let st = this.states.get(fighterId);
    if (!st) {
      st = {
        weaponId: defaultWeaponId || WEAPON_CATALOG[0].id,
        upgradeLevel: 1,
        specialCooldown: 0,
        orbitPulseTimer: 0,
      };
      this.states.set(fighterId, st);
    }
    return st;
  }

  public equipWeapon(fighter: FighterRuntime, weaponIdOrCode: string): WeaponCatalogItem {
    const spec = getWeaponById(weaponIdOrCode);
    const st = this.getState(fighter.id, spec.id);
    st.weaponId = spec.id;
    return spec;
  }

  public upgradeWeapon(fighterId: string, weaponId?: string): { newLevel: number; atkBonusGain: number } {
    const st = this.getState(fighterId, weaponId);
    if (st.upgradeLevel >= 10) {
      return { newLevel: 10, atkBonusGain: 0 };
    }
    st.upgradeLevel += 1;
    const spec = getWeaponById(st.weaponId);
    const atkBonusGain = Math.max(4, Math.round(spec.atkBonus * 0.14));
    return { newLevel: st.upgradeLevel, atkBonusGain };
  }

  public getEffectiveStats(weaponId: string, upgradeLevel = 1) {
    const spec = getWeaponById(weaponId);
    const mult = 1 + (Math.max(1, upgradeLevel) - 1) * 0.12;
    return {
      spec,
      atkBonus: Math.round(spec.atkBonus * mult),
      critBonus: Number(Math.min(0.45, spec.critBonus + (upgradeLevel - 1) * 0.01).toFixed(2)),
      attackSpeed: Number((spec.attackSpeed * (1 + (upgradeLevel - 1) * 0.025)).toFixed(2)),
      attackRange: Number((spec.attackRange + (upgradeLevel - 1) * 0.25).toFixed(1)),
      upgradeLevel,
    };
  }

  public filterWeapons(q: WeaponFilterQuery): WeaponCatalogItem[] {
    const term = (q.search || '').trim().toLowerCase();
    return WEAPON_CATALOG.filter((w) => {
      if (q.group && q.group !== 'all' && w.weaponGroup !== q.group) return false;
      if (q.category && q.category !== 'all' && w.categoryVi !== q.category) return false;
      if (q.rarity && q.rarity !== 'all' && w.rarity !== q.rarity) return false;
      if (q.flyingOnly && !w.isFlyingWeapon) return false;
      if (q.compatibleClass && !w.compatibleClasses.includes(q.compatibleClass)) return false;
      if (term) {
        const hay = `${w.weaponCode} ${w.nameVi} ${w.weaponSubTypeVi} ${w.categoryVi} ${w.specialSkill}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }

  public getCategories(): WeaponFamilyCategory[] {
    return WEAPON_FAMILY_CATEGORIES;
  }

  public getRecommendedMoveForWeapon(spec: WeaponCatalogItem, distToTarget: number, isAirborne: boolean): CombatMoveId {
    if (spec.weaponGroup === 'H' || spec.isFlyingWeapon) {
      return distToTarget > 6.5 ? 'weapon_throw' : isAirborne ? 'flying_attack' : 'spin_attack';
    }
    if (spec.weaponGroup === 'G') {
      return distToTarget > 5.5 ? 'grapple_attack' : 'multi_dir_attack';
    }
    if (spec.weaponGroup === 'C') {
      return isAirborne ? 'dive_attack' : 'ground_slam';
    }
    if (spec.weaponGroup === 'B') {
      return distToTarget > 5.0 ? 'dash_slash' : 'running_slash';
    }
    if (spec.weaponGroup === 'F') {
      return 'teleport_strike';
    }
    return distToTarget > 9 ? 'air_chase' : 'spin_attack';
  }

  public triggerWeaponSpecial(
    fighter: FighterRuntime,
    equippedWeaponId: string,
    targets: DamageableTarget[],
    vfx: VfxSystem,
    combat: CombatSystem,
  ): { triggered: boolean; skillName: string } {
    const st = this.getState(fighter.id, equippedWeaponId);
    const spec = getWeaponById(equippedWeaponId || st.weaponId);
    if (st.specialCooldown > 0 || fighter.dead) {
      return { triggered: false, skillName: spec.specialSkill };
    }
    st.specialCooldown = spec.weaponGroup === 'J' ? 5.5 : 4.2;

    const col = parseInt(spec.accentColor.replace('#', ''), 16) || 0x38bdf8;
    const eff = this.getEffectiveStats(spec.id, st.upgradeLevel);

    // Find up to 4 nearest enemies for homing/chasing flying weapons or AoE surge
    const hostileList: DamageableTarget[] = [];
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      if (!t.dead && t.team !== fighter.team) {
        const d = Math.hypot(t.pos.x - fighter.pos.x, t.pos.z - fighter.pos.z);
        if (d <= Math.max(26, eff.attackRange + 14)) {
          hostileList.push(t);
        }
      }
    }
    hostileList.sort((a, b) => {
      const da = (a.pos.x - fighter.pos.x) ** 2 + (a.pos.z - fighter.pos.z) ** 2;
      const db = (b.pos.x - fighter.pos.x) ** 2 + (b.pos.z - fighter.pos.z) ** 2;
      return da - db;
    });

    const bladeCount = spec.isFlyingWeapon || spec.weaponGroup === 'H' || spec.weaponGroup === 'J'
      ? Math.max(3, spec.orbitBladeCount + 1)
      : spec.weaponGroup === 'D' || spec.weaponGroup === 'E'
        ? 3
        : 2;

    for (let k = 0; k < bladeCount; k++) {
      const tg = hostileList[k % Math.max(1, hostileList.length)] || null;
      const baseAngle = fighter.yaw + (k - (bladeCount - 1) / 2) * 0.34;
      let vx = Math.sin(baseAngle) * 30;
      let vy = 1.6;
      let vz = Math.cos(baseAngle) * 30;
      if (tg) {
        this._dir.set(tg.pos.x - fighter.pos.x, tg.pos.y + 1.2 - (fighter.pos.y + 1.5), tg.pos.z - fighter.pos.z).normalize();
        vx = this._dir.x * 32;
        vy = this._dir.y * 32;
        vz = this._dir.z * 32;
      }
      const mode = spec.weaponGroup === 'H' && k % 2 === 1 ? 'boomerang_weapon' : 'homing_weapon';
      vfx.spawnProjectile(
        fighter.pos.x + Math.sin(baseAngle) * 1.0,
        fighter.pos.y + 1.55,
        fighter.pos.z + Math.cos(baseAngle) * 1.0,
        vx,
        vy,
        vz,
        col,
        Math.round((fighter.attackPower + eff.atkBonus) * 1.25),
        fighter.team !== 'teamA',
        fighter.id,
        fighter.team,
        spec.damageProfile.staggerPower * 5.0,
        {
          mode,
          targetId: tg?.id,
          turnRate: 9.5,
          maxRange: Math.max(24, eff.attackRange + 8),
        },
      );
    }

    // Visual aura & synced combat move
    vfx.spawnShockwave(fighter.pos.x, fighter.pos.y + 0.1, fighter.pos.z, col, 0.5, 6.2, 0.45);
    vfx.spawnSlashArc(fighter.pos.x, fighter.pos.y + 0.45, fighter.pos.z, fighter.yaw, 0.25, col, 1.4, 5.2, 18, 0.42);
    const moveId = this.getRecommendedMoveForWeapon(
      spec,
      hostileList[0] ? Math.hypot(hostileList[0].pos.x - fighter.pos.x, hostileList[0].pos.z - fighter.pos.z) : 4,
      !fighter.grounded,
    );
    combat.startDynamicCombatMove(fighter, moveId, hostileList[0]?.pos || null, 2);
    fighter.activeSkillName = `${spec.weaponCode}: ${spec.specialSkill}`;

    return { triggered: true, skillName: spec.specialSkill };
  }

  public update(
    dt: number,
    player: FighterRuntime | undefined,
    playerWeaponId: string,
    targets: DamageableTarget[],
    vfx: VfxSystem,
  ) {
    this.states.forEach((st) => {
      if (st.specialCooldown > 0) st.specialCooldown = Math.max(0, st.specialCooldown - dt);
      if (st.orbitPulseTimer > 0) st.orbitPulseTimer = Math.max(0, st.orbitPulseTimer - dt);
    });

    // Autonomous Flying Weapon Passive Pursuit Fire for Group H / Flying Weapons
    if (player && !player.dead) {
      const spec = getWeaponById(playerWeaponId);
      const st = this.getState(player.id, spec.id);
      if ((spec.isFlyingWeapon || spec.weaponGroup === 'H') && st.orbitPulseTimer <= 0) {
        let nearest: DamageableTarget | null = null;
        let bestD = 26;
        for (let i = 0; i < targets.length; i++) {
          const tg = targets[i];
          if (tg.dead || tg.team === player.team) continue;
          const d = Math.hypot(tg.pos.x - player.pos.x, tg.pos.z - player.pos.z);
          if (d < bestD) {
            bestD = d;
            nearest = tg;
          }
        }
        if (nearest) {
          st.orbitPulseTimer = spec.weaponGroup === 'H' ? 1.55 : 2.35;
          const col = parseInt(spec.accentColor.replace('#', ''), 16) || 0x38bdf8;
          this._dir
            .set(nearest.pos.x - player.pos.x, nearest.pos.y + 1.2 - (player.pos.y + 1.7), nearest.pos.z - player.pos.z)
            .normalize();
          vfx.spawnProjectile(
            player.pos.x,
            player.pos.y + 1.75,
            player.pos.z,
            this._dir.x * 29,
            this._dir.y * 29,
            this._dir.z * 29,
            col,
            Math.round((player.attackPower + spec.atkBonus) * 0.72),
            false,
            player.id,
            player.team,
            3.0,
            {
              mode: spec.weaponGroup === 'H' ? 'boomerang_weapon' : 'homing_weapon',
              targetId: nearest.id,
              turnRate: 10.5,
              maxRange: 28,
            },
          );
        }
      }
    }
  }
}
