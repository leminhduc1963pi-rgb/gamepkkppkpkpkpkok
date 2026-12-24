import * as THREE from 'three';
import { AI_TACTICS_20, AITacticSpec } from './AIBehaviorDatabase';
import type { BossHitZone } from './BossRig';
import { CombatMoveId } from './CombatLocomotion';
import {
  CombatSystem,
  DamageableTarget,
  FighterRuntime,
} from './CombatSystem';
import { SolidObstacle } from './environment';
import { InteractiveBattlefield } from './InteractiveBattlefield';
import { WARZONE_CENTERS } from './MapManager';
import { MovementEngine, MovementStepInput } from './MovementEngine';
import { SkillConfig, SkillEffectType } from './SkillDatabase';
import { SpatialEntry, SpatialHashGrid } from './SpatialHashGrid';
import { ENGINE_TUNING_100 } from './UpgradeCatalog100';
import type { VfxSystem } from './vfx';

export interface AILodOptions {
  skipRigAnim?: boolean;
  skipParticles?: boolean;
  animDt?: number;
}

export class AIController {
  private readonly _steer = new THREE.Vector3();
  private readonly _yawRef = { yaw: 0 };
  private movementEngine: MovementEngine | null = null;
  private vfx: VfxSystem | null = null;
  private readonly fighterTactics = new WeakMap<FighterRuntime, AITacticSpec>();
  private readonly _bossCrowderCounts = new Map<string, number>();
  private readonly _targetById = new Map<string, DamageableTarget>();
  private readonly _bossTargets: DamageableTarget[] = [];
  private readonly _targetGrid = new SpatialHashGrid<DamageableTarget>(24);
  private readonly _targetQuery: SpatialEntry<DamageableTarget>[] = [];
  private readonly _lowHpAlliesA: DamageableTarget[] = [];
  private readonly _lowHpAlliesB: DamageableTarget[] = [];
  private readonly _stallAccum = new WeakMap<FighterRuntime, number>();
  private readonly _roamState = new WeakMap<
    FighterRuntime,
    { cooldown: number; zoneIdx: number; transitTimer: number }
  >();
  private readonly _monsterTargets: DamageableTarget[] = [];
  private _aiFrameIndex = 0;

  /** Precompute shared spatial stats once per frame to eliminate O(N²·B) and O(N²) ally-rescue & targeting scans */
  public beginFrame(allTargets: DamageableTarget[]) {
    this._aiFrameIndex = (this._aiFrameIndex + 1) & 1023;
    this._bossCrowderCounts.clear();
    this._targetById.clear();
    this._bossTargets.length = 0;
    this._targetGrid.clear();
    this._lowHpAlliesA.length = 0;
    this._lowHpAlliesB.length = 0;
    this._monsterTargets.length = 0;

    for (let i = 0; i < allTargets.length; i++) {
      const t = allTargets[i];
      this._targetById.set(t.id, t);
      if (t.dead) continue;
      this._targetGrid.insert(t.id, t.pos.x, t.pos.z, t.radius, t);
      if (t.isBoss) {
        this._bossTargets.push(t);
      } else if (t.team === 'monster') {
        this._monsterTargets.push(t);
      } else if (t.hp / Math.max(1, t.maxHp) < 0.35) {
        if (t.team === 'teamA') this._lowHpAlliesA.push(t);
        else this._lowHpAlliesB.push(t);
      }
    }

    for (let i = 0; i < this._bossTargets.length; i++) {
      const b = this._bossTargets[i];
      let crowders = 0;
      const bx = b.pos.x;
      const bz = b.pos.z;
      this._targetGrid.queryRadius(bx, bz, 28, this._targetQuery);
      for (let k = 0; k < this._targetQuery.length; k++) {
        const h = this._targetQuery[k].item;
        if (h.dead || h.isBoss || h.team === 'monster') continue;
        const dx = h.pos.x - bx;
        const dz = h.pos.z - bz;
        if (dx * dx + dz * dz < 784) crowders++;
      }
      this._bossCrowderCounts.set(b.id, crowders);
    }
  }

  public setMovementEngine(mgr: MovementEngine) {
    this.movementEngine = mgr;
  }

  public setVfxSystem(vfx: VfxSystem) {
    this.vfx = vfx;
  }

  public getTacticForFighter(f: FighterRuntime): AITacticSpec {
    return this.fighterTactics.get(f) || AI_TACTICS_20[f.charDef.index % AI_TACTICS_20.length];
  }

  /**
   * Smart hitbox target selector:
   * - Non-bosses -> target.pos
   * - Bosses -> prioritize Head hitbox whenever airborne, ranged, or head is reachable / leap-capable;
   *   fall back cleanly to Body/Chest or Legs hitbox only when grounded melee cannot reach >7.5m overhead yet.
   */
  public getSmartTargetAimPos(f: FighterRuntime, target: DamageableTarget, dist?: number): THREE.Vector3 {
    if (!target.isBoss) return target.pos;
    const headPos = target.hitboxes?.head.pos || target.headPos || target.pos;
    const isRanged = f.charDef.combatStyle === 'ranged' || f.charDef.combatStyle === 'magic';
    const selfAirborne = !f.grounded || f.movement.isFlying;
    const headHeightDelta = headPos.y - f.pos.y;
    const hasVerticalMobility =
      (f.movement.cooldowns[2] || 0) <= 0 || // SKY_ROCKET
      (f.movement.cooldowns[3] || 0) <= 0 || // PHANTOM_LEAP
      (f.movement.cooldowns[1] || 0) <= 0;   // HYPER_FLIGHT

    // Rotate 1 out of 4 melee ground attackers onto Body/Legs/Armor when Head is crowded or unreachable
    const preferLowerFlank = !isRanged && !selfAirborne && f.charDef.index % 4 === 3 && headHeightDelta > 5.0;
    if (!preferLowerFlank && (isRanged || selfAirborne || headHeightDelta <= 7.5 || hasVerticalMobility || (dist !== undefined && dist > 6.5))) {
      return headPos;
    }
    if (f.charDef.index % 2 === 0 && target.hitboxes?.body.pos) {
      return target.hitboxes.body.pos;
    }
    return target.hitboxes?.legs.pos || target.hitboxes?.armor.pos || target.pos;
  }

  private selectTacticForSituation(
    f: FighterRuntime,
    target: DamageableTarget | null,
    dist: number,
    allTargets: DamageableTarget[],
    battlefield?: InteractiveBattlefield,
  ): AITacticSpec {
    const hpRatio = f.hp / Math.max(1, f.maxHp);

    // 1. O(k) Ally Rescue using pre-indexed low-HP list built once per frame in beginFrame()
    const lowAllies = f.team === 'teamA' ? this._lowHpAlliesA : this._lowHpAlliesB;
    for (let i = 0; i < lowAllies.length; i++) {
      const a = lowAllies[i];
      if (a.id === f.id) continue;
      const dx = a.pos.x - f.pos.x;
      const dz = a.pos.z - f.pos.z;
      if (dx * dx + dz * dz < 784) {
        return AI_TACTICS_20[9]; // ally_rescue
      }
    }

    // 2. Trap-Breaker / Evasion when near hazards or traps (only inside central hazard zone)
    if (battlefield && Math.abs(f.pos.x) < 175 && Math.abs(f.pos.z) < 175 && battlefield.getNearestHazardWarning(f.pos)) {
      return AI_TACTICS_20[16]; // trap_breaker
    }

    // 3. Boss Pack Hunt when engaging a giant Boss
    if (target?.isBoss) {
      return AI_TACTICS_20[12]; // boss_pack_hunt
    }

    // 4. Feigned Retreat or Last Stand Counter when wounded
    if (hpRatio < 0.28 && dist < 12) {
      return hpRatio < 0.16 ? AI_TACTICS_20[19] : AI_TACTICS_20[7]; // last_stand_counter or feigned_retreat
    }

    // 5. Mounted Cavalry Flank when riding a mount/vehicle
    if ((f as FighterRuntime & { activeMountKind?: string | null }).activeMountKind) {
      return AI_TACTICS_20[13]; // mounted_cavalry_flank
    }

    // 6. Ranged / Flying Weapon Kite or Aerial Dive
    const isRanged = f.charDef.combatStyle === 'ranged' || f.charDef.combatStyle === 'magic';
    if (isRanged && dist < 24) {
      return dist < 8 ? AI_TACTICS_20[15] : AI_TACTICS_20[17]; // zigzag_evasion or flying_weapon_kite
    }
    if (!f.grounded || f.movement.isFlying) {
      return AI_TACTICS_20[5]; // aerial_dive_pursuit
    }

    // 7. Squad tactical rotation across Encirclement / Intercept / Pincer / Ambush
    const poolIndices = [0, 1, 2, 3, 4, 6, 8, 10, 11, 14, 18];
    const pickedIdx = poolIndices[(f.charDef.index + Math.floor(f.charDef.index / 2)) % poolIndices.length];
    return AI_TACTICS_20[pickedIdx];
  }

  private buildCombatStrafeInput(
    f: FighterRuntime,
    target: DamageableTarget | null,
    dist: number,
    elapsed: number,
    tactic: AITacticSpec,
    sprint = false,
  ): MovementStepInput {
    if (!target) {
      return { moveX: 0, moveZ: 0, hasInput: false, sprintHeld: false, ascendHeld: false, descendHeld: false };
    }
    const aimPos = this.getSmartTargetAimPos(f, target, dist);
    const dx = aimPos.x - f.pos.x;
    const dz = aimPos.z - f.pos.z;
    const len = Math.max(0.01, dist);
    const nx = dx / len;
    const nz = dz / len;

    // Orbit direction & tactic-driven flank / zigzag / encirclement offset
    const baseSign = f.charDef.index % 2 === 0 ? 1 : -1;
    const orbitPhase =
      tactic.id === 'zigzag_evasion'
        ? Math.sin(elapsed * 4.2 + f.charDef.index) >= 0
          ? 1.35
          : -1.35
        : Math.floor(elapsed * 0.55 + f.charDef.index * 0.7) % 2 === 0
          ? baseSign
          : -baseSign;
    const strafeX = -nz * orbitPhase;
    const strafeZ = nx * orbitPhase;

    const isRanged = f.charDef.combatStyle === 'ranged' || f.charDef.combatStyle === 'magic';
    const pref = isRanged
      ? Math.max(6.2, f.charDef.preferredRange)
      : target.isBoss
        ? Math.max(4.6, target.radius + 2.4)
        : Math.max(2.3, f.charDef.preferredRange);
    let radialWeight = 0;
    if (dist < pref * 0.78) radialWeight = -0.68;
    else if (dist > pref * 1.15) radialWeight = 0.78;
    else radialWeight = 0.16;

    if (tactic.id === 'feigned_retreat') radialWeight = -0.75;
    if (tactic.id === 'breakthrough_charge') radialWeight = 0.92;

    const mx = nx * radialWeight + strafeX * 0.88;
    const mz = nz * radialWeight + strafeZ * 0.88;
    const mLen = Math.max(0.01, Math.hypot(mx, mz));
    return {
      moveX: mx / mLen,
      moveZ: mz / mLen,
      hasInput: true,
      sprintHeld: sprint || f.berserkTimer > 0 || tactic.id === 'breakthrough_charge',
      ascendHeld: aimPos.y - f.pos.y > 2.4 || tactic.id === 'aerial_dive_pursuit',
      descendHeld: false,
      // Only lock facing toward target when closing in or holding close duel range;
      // when moving outward or retreating, face smoothly along travel velocity (no moonwalking backward!).
      faceTargetYaw: radialWeight >= 0 && dist < pref * 1.15 ? Math.atan2(dx, dz) : undefined,
    };
  }

  private tryPickDynamicCombatMove(
    f: FighterRuntime,
    target: DamageableTarget,
    dist: number,
    combat: CombatSystem,
  ): boolean {
    if (f.combatMove || f.pendingSkill) return false;
    const aimPos = this.getSmartTargetAimPos(f, target, dist);
    const targetAirborne = aimPos.y - f.pos.y > 2.2;
    const selfAirborne = !f.grounded;
    const hpRatio = f.hp / Math.max(1, f.maxHp);
    const combo = ((f.combatMoveComboStep || 1) % 3) + 1;

    // 0. Leaping Boss Head-Stomp ("Đạp Đầu Boss") when rushing a colossal Boss!
    if (target.isBoss && dist < 24 && (f.combatMoveCooldowns['head_stomp'] || 0) <= 0 && Math.random() < 0.18) {
      return combat.startDynamicCombatMove(f, 'head_stomp', aimPos, combo);
    }

    // 1. Instant Counter after dodging!
    if (f.dodgeCounterTimer > 0 && dist < 6.4 && (f.combatMoveCooldowns['counter_attack'] || 0) <= 0) {
      return combat.startDynamicCombatMove(f, 'counter_attack', aimPos, combo);
    }

    // 2. Airborne 3D Combat & Air Chase
    if (f.movement.isFlying && dist < 7.0) {
      return combat.startDynamicCombatMove(f, 'flying_attack', aimPos, combo);
    }
    if (targetAirborne && dist < 26 && (f.combatMoveCooldowns['air_chase'] || 0) <= 0) {
      return combat.startDynamicCombatMove(f, 'air_chase', aimPos, combo);
    }
    if (selfAirborne) {
      if (f.aerialComboStep >= 2 && dist < 7.2 && (f.combatMoveCooldowns['dive_attack'] || 0) <= 0) {
        return combat.startDynamicCombatMove(f, 'dive_attack', aimPos, combo);
      }
      if (dist < 6.4) {
        return combat.startDynamicCombatMove(f, 'aerial_combo', aimPos, combo);
      }
    }

    // 3. Gap Closers & Throwing Weapon Throws (6m - 24m) — ZERO Teleport / Xuyên Không!
    if (dist > 6.0 && dist < 24.0) {
      const gapMoves: CombatMoveId[] = ['dash_slash', 'grapple_attack', 'air_chase', 'sliding_attack', 'weapon_throw'];
      const avail = gapMoves.filter((id) => (f.combatMoveCooldowns[id] || 0) <= 0);
      if (avail.length > 0 && Math.random() < 0.58) {
        const picked = avail[Math.floor(Math.random() * avail.length)];
        return combat.startDynamicCombatMove(f, picked, aimPos, combo);
      }
    }

    // 4. Close-Quarters Agile & Acrobatic Combat (<= 6.4m)
    if (dist <= 6.4) {
      const closePool: CombatMoveId[] = [
        'running_slash',
        'dual_side_sweep',
        'overhead_flurry_5',
        'jump_attack',
        'spin_attack',
        'backflip_attack',
        'side_dodge_strike',
        'multi_dir_attack',
        'ground_slam',
      ];
      if (f.berserkTimer > 0 || f.heatScore > 20 || hpRatio < 0.65) {
        closePool.push('ultimate_movement_combo');
      }
      const avail = closePool.filter((id) => (f.combatMoveCooldowns[id] || 0) <= 0);
      if (avail.length > 0) {
        const picked = avail[Math.floor(Math.random() * avail.length)];
        return combat.startDynamicCombatMove(f, picked, aimPos, combo);
      }
    }

    return false;
  }

  public chooseBestSkill(fighter: FighterRuntime, target: DamageableTarget, dist: number): SkillConfig {
    const hpRatio = fighter.hp / Math.max(1, fighter.maxHp);
    const ready: SkillConfig[] = [];

    for (let i = 0; i < fighter.skills.length; i++) {
      const sk = fighter.skills[i];
      if (fighter.cooldowns[i] <= 0 && fighter.mp >= sk.mpCost) {
        ready.push(sk);
      }
    }

    if (hpRatio < 0.38) {
      const shield = ready.find((s) => s.effect === 'shield' || s.category9 === 'defensive');
      if (shield && fighter.shieldTimer <= 0) return shield;
      const drain = ready.find((s) => s.effect === 'lifesteal' && dist <= s.castRange);
      if (drain) return drain;
      const counter = ready.find((s) => s.effect === 'counter');
      if (counter && fighter.counterTimer <= 0 && dist < 5.5) return counter;
      const stealth = ready.find((s) => s.effect === 'stealth');
      if (stealth && fighter.stealthTimer <= 0) return stealth;
    }

    if ((hpRatio < 0.65 || target.isBoss) && fighter.transformTimer <= 0) {
      const transforms = ready.filter((s) => s.category9 === 'transformation' || s.effect === 'transform');
      if (transforms.length > 0 && Math.random() < 0.48) {
        return transforms[Math.floor(Math.random() * transforms.length)];
      }
    }

    const summons = ready.filter(
      (s) => (s.category9 === 'summoning' || s.category9 === 'internal_energy') && dist <= s.castRange + 3,
    );
    if (summons.length > 0 && Math.random() < 0.28) {
      return summons[Math.floor(Math.random() * summons.length)];
    }

    if (dist < 6.5 && Math.random() < 0.38) {
      const ccPool = ready.filter(
        (s) =>
          s.category9 === 'cc_support' ||
          s.effect === 'timeFreeze' ||
          s.effect === 'reverseGravity' ||
          s.effect === 'counter',
      );
      if (ccPool.length > 0) return ccPool[Math.floor(Math.random() * ccPool.length)];
    }

    if (dist > 8.5 || dist > fighter.charDef.preferredRange + 2.4) {
      const rangedPool = ready.filter(
        (s) =>
          (s.category === 'ranged' || s.projectileSpeed > 0 || s.castRange >= 12 || s.category9 === 'aoe') &&
          dist <= s.castRange + 2.5,
      );
      if (rangedPool.length > 0 && (dist > 9.5 || Math.random() < 0.78)) {
        const longRange = rangedPool.filter((s) => s.slot > 220 || s.projectileSpeed > 0);
        const pool = longRange.length > 0 && Math.random() < 0.72 ? longRange : rangedPool;
        return pool[Math.floor(Math.random() * pool.length)];
      }

      const gap = ready.filter(
        (s) => (s.animType === 'flyDive' || s.animType === 'slide') && dist <= s.castRange + 3,
      );
      if (gap.length > 0) return gap[Math.floor(Math.random() * gap.length)];
    }

    const ults = ready.filter((s) => (s.category9 === 'ultimate' || s.category === 'ultimate') && dist <= s.castRange);
    if (ults.length > 0 && (target.hp > fighter.attackPower * 1.5 || target.isBoss) && Math.random() < 0.45) {
      return ults[Math.floor(Math.random() * ults.length)];
    }

    const inRange = ready.filter(
      (s) => s.slot > 1 && dist <= s.castRange && s.category !== 'defense' && s.effect !== 'stealth',
    );
    if (inRange.length > 0) {
      const aoeOrSpecial = inRange.filter((s) => s.slot > 220 || s.slot > 30);
      const pool = aoeOrSpecial.length > 0 && Math.random() < 0.78 ? aoeOrSpecial : inRange;
      return pool[Math.floor(Math.random() * pool.length)];
    }

    return fighter.skills[0];
  }

  public updateFighterAI(
    f: FighterRuntime,
    dt: number,
    elapsed: number,
    allTargets: DamageableTarget[],
    combat: CombatSystem,
    arenaRadius: number,
    obstacles: SolidObstacle[],
    applyDamageFn: (
      targetId: string,
      rawAmount: number,
      knockDir: THREE.Vector3,
      knockForce: number,
      effect: SkillEffectType,
      isCrit: boolean,
      attacker: FighterRuntime,
      hitZone?: BossHitZone,
      hitWorldPos?: THREE.Vector3,
    ) => boolean,
    battlefield?: InteractiveBattlefield,
    lodOptions?: AILodOptions,
  ) {
    if (f.dead) {
      f.aiState = 'DEFEAT';
      f.animState = 'death';
      f.animTimer += dt;
      combat.stepFighterPhysics(f, dt, elapsed, arenaRadius, obstacles, 0, undefined, allTargets, applyDamageFn, lodOptions);
      return;
    }

    if (f.stunTimer > 0) {
      f.pendingSkill = null;
      f.combatMove = null;
      f.animState = 'stun';
      f.animTimer += dt;
      combat.stepFighterPhysics(f, dt, elapsed, arenaRadius, obstacles, 0, undefined, allTargets, applyDamageFn, lodOptions);
      return;
    }

    // Current target resolution + ally anti-clumping + Boss crowd tracking + injured ally scan (O(1) Map & SpatialHashGrid)
    let target: DamageableTarget | null = null;
    if (f.targetId) {
      const cached = this._targetById.get(f.targetId);
      if (cached && !cached.dead) {
        target = cached;
      }
    }
    // Autonomous Continental Warzone Hunting & Roaming Rotation (prevents everyone clustering in Citadel)
    let roam = this._roamState.get(f);
    if (!roam) {
      roam = {
        cooldown: 11.0 + (f.charDef.index % 7) * 2.1,
        zoneIdx: f.charDef.index % WARZONE_CENTERS.length,
        transitTimer: 0,
      };
      this._roamState.set(f, roam);
    }
    const targetDied = Boolean(f.targetId && !target);
    if (f.targetId && !target) {
      f.movement.pursuitActive = false;
      f.movement.pursuitTimer = 0;
      f.aiPhase = 'CLASH';
    }
    roam.cooldown -= dt;
    if (roam.transitTimer > 0) {
      roam.transitTimer = Math.max(0, roam.transitTimer - dt);
      const [rzx, rzz] = WARZONE_CENTERS[roam.zoneIdx];
      if ((f.pos.x - rzx) ** 2 + (f.pos.z - rzz) ** 2 < 95 * 95) {
        roam.transitTimer = 0;
      }
    }
    const nearFinishKill = Boolean(target && !target.isBoss && target.hp / Math.max(1, target.maxHp) < 0.28 && Math.hypot(target.pos.x - f.pos.x, target.pos.z - f.pos.z) < 15);
    if ((roam.cooldown <= 0 || (targetDied && Math.random() < 0.06)) && !nearFinishKill && !f.pendingSkill && !f.combatMove) {
      roam.cooldown = 45.0 + Math.random() * 20.0;
      // Pick another warzone (>180m away), prioritizing zones with living Bosses or Monsters
      let bestZone = (roam.zoneIdx + 1) % WARZONE_CENTERS.length;
      let bestZoneWeight = -Infinity;
      for (let z = 0; z < WARZONE_CENTERS.length; z++) {
        const [wx, wz] = WARZONE_CENTERS[z];
        const distFromSelf = Math.hypot(wx - f.pos.x, wz - f.pos.z);
        if (distFromSelf < 180) continue;
        let w = Math.random() * 14;
        for (let b = 0; b < this._bossTargets.length; b++) {
          const boss = this._bossTargets[b];
          if (!boss.dead && Math.hypot(boss.pos.x - wx, boss.pos.z - wz) < 220) {
            w += f.tacticalRole === 'boss_hunter' ? 48 : 26;
          }
        }
        for (let m = 0; m < this._monsterTargets.length; m++) {
          const mon = this._monsterTargets[m];
          if (!mon.dead && Math.hypot(mon.pos.x - wx, mon.pos.z - wz) < 180) {
            w += 8;
          }
        }
        if (w > bestZoneWeight) {
          bestZoneWeight = w;
          bestZone = z;
        }
      }
      roam.zoneIdx = bestZone;
      roam.transitTimer = 2.0;
      f.aiDecisionTimer = 0;
    }

    let allySepX = 0;
    let allySepZ = 0;
    const sepRadiusSq = 11.56; // 3.4 * 3.4
    let endangeredAllyPos: THREE.Vector3 | null = null;
    let endangeredAllyDistSq = 48 * 48;
    let nearbyBoss: DamageableTarget | null = null;
    let nearbyBossDist = 999;

    const lowAllies = f.team === 'teamA' ? this._lowHpAlliesA : this._lowHpAlliesB;
    for (let i = 0; i < lowAllies.length; i++) {
      const a = lowAllies[i];
      if (a.id === f.id) continue;
      const dx = f.pos.x - a.pos.x;
      const dz = f.pos.z - a.pos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < endangeredAllyDistSq) {
        endangeredAllyDistSq = dSq;
        endangeredAllyPos = a.pos;
      }
    }

    for (let i = 0; i < this._bossTargets.length; i++) {
      const b = this._bossTargets[i];
      if (b.dead) continue;
      const d = Math.hypot(f.pos.x - b.pos.x, f.pos.z - b.pos.z);
      if (d < nearbyBossDist) {
        nearbyBossDist = d;
        nearbyBoss = b;
      }
    }

    this._targetGrid.queryRadius(f.pos.x, f.pos.z, 5.5, this._targetQuery);
    for (let i = 0; i < this._targetQuery.length; i++) {
      const cand = this._targetQuery[i].item;
      if (cand.dead || cand.team !== f.team || cand.id === f.id) continue;
      const dx = f.pos.x - cand.pos.x;
      const dz = f.pos.z - cand.pos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < sepRadiusSq && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        const push = (3.4 - d) / 3.4;
        allySepX += (dx / d) * push;
        allySepZ += (dz / d) * push;
      }
    }

    // Balanced Continental Target Selection: Hunt Bosses, Hunt Invasion Monsters, Fight Rivals & Roam Across All 5 Warzones
    f.aiDecisionTimer -= dt;
    const needTargetPick = !target || f.aiDecisionTimer <= 0;
    if (needTargetPick) {
      f.aiDecisionTimer = 0.28 + Math.random() * 0.16;
      let bestScore = Infinity;
      let chosen: DamageableTarget | null = null;
      const role = f.tacticalRole || 'duelist';
      const curTargetId = f.targetId;
      const roamingActive = roam.transitTimer > 0;
      const [roamX, roamZ] = WARZONE_CENTERS[roam.zoneIdx];

      const evaluateCandidate = (cand: DamageableTarget) => {
        if (cand.dead || cand.team === f.team) return;
        const dx = f.pos.x - cand.pos.x;
        const dz = f.pos.z - cand.pos.z;
        const dSq = dx * dx + dz * dz;
        if (cand.isStealthed && dSq > 42.25) return;
        const d = Math.sqrt(dSq);
        const hpRatioCand = cand.hp / Math.max(1, cand.maxHp);
        const woundedBias = hpRatioCand < 0.35 ? -18.0 : -(1 - hpRatioCand) * 8.0;
        const stickyBonus = !roamingActive && cand.id === curTargetId ? -3.0 : 0;
        const isRivalHero = cand.team === 'teamA' || cand.team === 'teamB';

        // If on continental roam transit, pull target scoring strongly toward enemies/Bosses in the destination warzone
        const roamBonus = roamingActive
          ? Math.hypot(cand.pos.x - roamX, cand.pos.z - roamZ) < 220
            ? -260.0
            : 120.0
          : 0;

        let roleBias = 0;
        if (cand.isBoss) {
          const crowders = this._bossCrowderCounts.get(cand.id) ?? 0;
          if (role === 'boss_hunter') {
            roleBias = d <= 900 ? -36.0 : -22.0;
            if (crowders > 8) roleBias += (crowders - 8) * 3.5;
          } else if (role === 'objective') {
            roleBias = d < 160 && crowders < 10 ? -24.0 : -4.0 + Math.max(0, crowders - 10) * 3.0;
          } else if (role === 'guardian') {
            roleBias = d < 120 && crowders < 9 ? -18.0 : 4.0 + Math.max(0, crowders - 9) * 3.0;
          } else {
            roleBias = d < 95 && crowders < 8 ? -14.0 : 8.0 + Math.max(0, crowders - 8) * 3.0;
          }
        } else if (isRivalHero) {
          if (role === 'duelist') {
            roleBias = -16.0;
          } else if (role === 'guardian') {
            let protectBonus = 0;
            if (endangeredAllyPos) {
              const dThreat = Math.hypot(cand.pos.x - endangeredAllyPos.x, cand.pos.z - endangeredAllyPos.z);
              if (dThreat < 36) protectBonus -= 20.0;
            }
            roleBias = -11.0 + protectBonus;
          } else if (role === 'objective') {
            roleBias = hpRatioCand < 0.5 ? -16.0 : -7.0;
          } else {
            roleBias = d < 16 ? -6.0 : 10.0;
          }
        } else {
          // Invasion Monsters & Continental Beasts (Wolves, Golems, Wraiths)
          roleBias =
            role === 'objective'
              ? -26.0
              : role === 'boss_hunter'
                ? -16.0
                : d < 95
                  ? -16.0
                  : -10.0;
        }

        const score = d + roleBias + woundedBias + stickyBonus + roamBonus;
        if (score < bestScore) {
          bestScore = score;
          chosen = cand;
        }
      };

      for (let i = 0; i < allTargets.length; i++) {
        evaluateCandidate(allTargets[i]);
      }
      target = chosen;
      const nextId = chosen ? (chosen as DamageableTarget).id : null;
      if (nextId !== curTargetId && nextId) {
        const pickedDist = chosen
          ? Math.hypot((chosen as DamageableTarget).pos.x - f.pos.x, (chosen as DamageableTarget).pos.z - f.pos.z)
          : 0;
        if (pickedDist > ENGINE_TUNING_100.pursuitEngageMinDist) {
          f.aiPhase = 'PURSUIT';
          f.aiPhaseTimer = 4.5;
        } else {
          f.aiPhase = 'CLASH';
        }
        if (Math.random() < 0.22) {
          combat['callbacks']?.onFighterBanter?.(f, 'engage');
        }
      }
      f.targetId = nextId;
    }

    const distToTarget = target ? Math.hypot(target.pos.x - f.pos.x, target.pos.z - f.pos.z) : 999;
    const isTacticTick = ((f.charDef.index + this._aiFrameIndex) & 3) === 0;
    const tactic =
      isTacticTick || !this.fighterTactics.has(f)
        ? this.selectTacticForSituation(f, target, distToTarget, allTargets, battlefield)
        : this.getTacticForFighter(f);
    if (isTacticTick) {
      this.fighterTactics.set(f, tactic);
    }

    // Trap-Breaker & Reactive Hazard Avoidance (staggered every 4th frame & inside hazard zone)
    let trapAvoidX = 0;
    let trapAvoidZ = 0;
    if (battlefield && isTacticTick && Math.abs(f.pos.x) < 175 && Math.abs(f.pos.z) < 175) {
      const warn = battlefield.getNearestHazardWarning(f.pos);
      if (warn) {
        if (Math.random() < 0.35) {
          battlefield.hitTrapOrStructureAt(f.pos, f.attackPower * 0.9, f.team);
        }
        const sideSign = f.charDef.index % 2 === 0 ? 1 : -1;
        trapAvoidX = sideSign * 0.85;
        trapAvoidZ = -sideSign * 0.55;
      }
    }

    // Reactive Agile Evasion against Boss AoE Telegraphs / Shockwaves / Heavy Incoming Blows
    const activeTelegraph = this.vfx?.getActiveTelegraphDanger(f.pos.x, f.pos.z, 2.0) || null;
    const bossDangerClose = Boolean(nearbyBoss && nearbyBossDist < nearbyBoss.radius + 9.5 && (f.hitFlashTimer > 0.04 || Math.random() < 0.01));
    if ((activeTelegraph || f.hitStunTimer > 0 || bossDangerClose) && !f.pendingSkill && !f.combatMove && f.aiState !== 'DODGE' && Math.random() < (activeTelegraph ? 0.18 : 0.06)) {
      const threatTarget = target || nearbyBoss;
      const evadeAim = threatTarget ? this.getSmartTargetAimPos(f, threatTarget, distToTarget) : f.pos;
      const evadeOutX = activeTelegraph ? f.pos.x - activeTelegraph.cx : -Math.sin(f.yaw);
      const evadeOutZ = activeTelegraph ? f.pos.z - activeTelegraph.cz : -Math.cos(f.yaw);
      const evadeLen = Math.max(0.01, Math.hypot(evadeOutX, evadeOutZ));
      if (activeTelegraph && this.movementEngine && !f.movement.isFlying && Math.random() < 0.35) {
        this._yawRef.yaw = f.yaw;
        this.movementEngine.engageFlight(f.movement, f.pos, this._yawRef, 3.6);
      } else if (threatTarget && !f.grounded && (f.combatMoveCooldowns['aerial_evasion'] || 0) <= 0) {
        combat.startDynamicCombatMove(f, 'aerial_evasion', evadeAim, 1);
      } else if (threatTarget && (f.combatMoveCooldowns['backflip_attack'] || 0) <= 0 && Math.random() < 0.48) {
        combat.startDynamicCombatMove(f, 'backflip_attack', evadeAim, 1);
      } else if (threatTarget && (f.combatMoveCooldowns['side_dodge_strike'] || 0) <= 0) {
        combat.startDynamicCombatMove(f, 'side_dodge_strike', evadeAim, 1);
      } else if (threatTarget && (f.combatMoveCooldowns['spin_attack'] || 0) <= 0) {
        combat.startDynamicCombatMove(f, 'spin_attack', evadeAim, 1);
      } else {
        f.aiState = 'DODGE';
        f.aiTimer = 0.22;
        f.invulnTimer = 0.26;
        combat.notifyDodgeWindow(f, 0.95);
        f.dodgeDir.set(evadeOutX / evadeLen, 0, evadeOutZ / evadeLen);
      }
    }

    // Active Skill Cast Execution (NEVER freezes leg movement — keeps strafing while casting!)
    if (f.pendingSkill) {
      f.castTimer += dt;
      f.animTimer += dt;
      if (!f.castHitFired && f.castTimer >= f.pendingSkill.castTime && f.flyTimer <= 0) {
        f.castHitFired = true;
        combat.executeSkillImpact(f, f.pendingSkill, allTargets, applyDamageFn);
        if (battlefield) {
          battlefield.hitTrapOrStructureAt(f.pos, f.attackPower * 1.3, f.team);
        }
      }
      if (f.castTimer >= f.pendingSkill.castTime + 0.06 && f.flyTimer <= 0 && !f.divePending) {
        f.pendingSkill = null;
      }
      const strafeInput = this.buildCombatStrafeInput(f, target, distToTarget, elapsed, tactic, distToTarget > 3.5);
      combat.stepFighterPhysics(
        f,
        dt,
        elapsed,
        arenaRadius,
        obstacles,
        strafeInput.hasInput ? 1.0 : 0,
        strafeInput,
        allTargets,
        applyDamageFn,
        lodOptions,
      );
      return;
    }

    // Dodge Roll Execution
    if (f.aiState === 'DODGE') {
      f.aiTimer -= dt;
      f.animState = 'dodge';
      f.animTimer += dt;
      if (f.aiTimer <= 0) {
        f.aiState = 'SEARCH_TARGET';
      }
      const dodgeMove: MovementStepInput = {
        moveX: f.dodgeDir.x,
        moveZ: f.dodgeDir.z,
        hasInput: true,
        sprintHeld: true,
        ascendHeld: false,
        descendHeld: false,
      };
      combat.stepFighterPhysics(f, dt, elapsed, arenaRadius, obstacles, 1, dodgeMove, allTargets, applyDamageFn, lodOptions);
      return;
    }

    // Block Stance
    if (f.aiState === 'BLOCK') {
      f.aiTimer -= dt;
      f.animState = 'block';
      f.animTimer += dt;
      if (f.aiTimer <= 0) {
        f.aiState = 'SEARCH_TARGET';
      }
      const strafeInput = this.buildCombatStrafeInput(f, target, distToTarget, elapsed, tactic, false);
      combat.stepFighterPhysics(f, dt, elapsed, arenaRadius, obstacles, 0.4, strafeInput, allTargets, applyDamageFn, lodOptions);
      return;
    }

    if (!target) {
      f.movement.pursuitActive = false;
      f.movement.pursuitTimer = 0;
      f.movement.isFlying = false;
      const distHome = Math.hypot(f.spawnPos.x - f.pos.x, f.spawnPos.z - f.pos.z);
      if (distHome > 6) {
        f.aiState = 'IDLE';
        const dx = f.spawnPos.x - f.pos.x;
        const dz = f.spawnPos.z - f.pos.z;
        const homeInput: MovementStepInput = {
          moveX: dx / distHome,
          moveZ: dz / distHome,
          hasInput: true,
          sprintHeld: false,
          ascendHeld: false,
          descendHeld: false,
        };
        f.animTimer += dt;
        combat.stepFighterPhysics(f, dt, elapsed, arenaRadius, obstacles, 0.65, homeInput, allTargets, applyDamageFn, lodOptions);
      } else {
        f.aiState = 'VICTORY';
        f.animState = 'victory';
        f.animTimer += dt;
        combat.stepFighterPhysics(f, dt, elapsed, arenaRadius, obstacles, 0, undefined, allTargets, applyDamageFn, lodOptions);
      }
      return;
    }

    const aimPos = this.getSmartTargetAimPos(f, target, distToTarget);
    const dx = aimPos.x - f.pos.x;
    const dz = aimPos.z - f.pos.z;
    const dist = distToTarget;
    const desiredYaw = Math.atan2(dx, dz);
    const hpRatio = f.hp / Math.max(1, f.maxHp);

    // -------------------------------------------------------------------------
    // Autonomous 3-Phase High-Speed Combat Loop: CLASH <-> BREAKAWAY <-> PURSUIT
    // -------------------------------------------------------------------------
    f.aiPhaseTimer -= dt;
    if (f.aiPhase === 'CLASH') {
      if (
        f.movement.isFlying &&
        dist < 10.5 &&
        aimPos.y - f.pos.y < 3.0 &&
        f.movement.spiralTimer <= 0 &&
        f.movement.worldTravelTimer <= 0 &&
        f.movement.hoverTimer <= 0 &&
        f.movement.flightBurstTimer <= 0
      ) {
        f.movement.isFlying = false;
      }

      if (dist > ENGINE_TUNING_100.pursuitEngageMinDist) {
        f.aiPhase = 'PURSUIT';
        f.aiPhaseTimer = 4.2;
      } else if (f.aiPhaseTimer <= 0 && dist < 16) {
        f.aiPhase = 'BREAKAWAY';
        f.aiPhaseTimer =
          ENGINE_TUNING_100.breakawayDurationMinSec +
          Math.random() * (ENGINE_TUNING_100.breakawayDurationMaxSec - ENGINE_TUNING_100.breakawayDurationMinSec);
        if (!f.combatMove && (f.combatMoveCooldowns['spin_attack'] || 0) <= 0) {
          combat.startDynamicCombatMove(f, 'spin_attack', aimPos, 1);
        } else if (!f.combatMove && (f.combatMoveCooldowns['side_dodge_strike'] || 0) <= 0) {
          combat.startDynamicCombatMove(f, 'side_dodge_strike', aimPos, 1);
        }
        // Smooth curving outward arc instead of snapping 180 degrees straight backward
        const arcSide = f.charDef.index % 2 === 0 ? 1 : -1;
        const awayAng = Math.atan2(-dx, -dz) + arcSide * (0.45 + Math.random() * 0.45);
        f.dodgeDir.set(Math.sin(awayAng), 0, Math.cos(awayAng));
        if (this.movementEngine) {
          this._yawRef.yaw = awayAng;
          const tHint = { id: target.id, name: target.name, pos: aimPos, radius: target.radius };
          if (f.movement.cooldowns[8] <= 0) {
            this.movementEngine.executeMovementSkill(f.movement, 'lightning_dash', f.pos, this._yawRef, obstacles, tHint);
          } else if (f.movement.cooldowns[4] <= 0) {
            this.movementEngine.executeMovementSkill(f.movement, 'teleport_dash', f.pos, this._yawRef, obstacles, tHint);
          } else if (f.movement.cooldowns[0] <= 0) {
            this.movementEngine.executeMovementSkill(f.movement, 'super_speed', f.pos, this._yawRef, obstacles, tHint);
          } else if (f.movement.cooldowns[5] <= 0) {
            this.movementEngine.executeMovementSkill(f.movement, 'hyper_slide', f.pos, this._yawRef, obstacles, tHint);
          }
        }
      }
    } else if (f.aiPhase === 'BREAKAWAY') {
      if (
        f.aiPhaseTimer <= 0 ||
        dist >= ENGINE_TUNING_100.breakawayTargetMaxDist ||
        (dist >= ENGINE_TUNING_100.breakawayTargetMinDist && Math.random() < 0.04)
      ) {
        f.aiPhase = 'PURSUIT';
        f.aiPhaseTimer = 4.8;
      } else {
        f.aiState = 'RETREAT';
        let escX = f.dodgeDir.x;
        let escZ = f.dodgeDir.z;
        const radial = Math.hypot(f.pos.x, f.pos.z);
        if (radial > arenaRadius * 0.78) {
          escX = -f.pos.x / radial;
          escZ = -f.pos.z / radial;
          f.dodgeDir.set(escX, 0, escZ);
        }
        if (this.movementEngine && dist < ENGINE_TUNING_100.breakawayTargetMinDist) {
          this._yawRef.yaw = Math.atan2(escX, escZ);
          if (f.movement.cooldowns[8] <= 0 && Math.random() < 0.14) {
            this.movementEngine.executeMovementSkill(f.movement, 'lightning_dash', f.pos, this._yawRef, obstacles);
          } else if (f.movement.cooldowns[14] <= 0 && dist < 32 && Math.random() < 0.08) {
            this.movementEngine.executeMovementSkill(f.movement, 'spiral_flight', f.pos, this._yawRef, obstacles);
          } else if (f.movement.cooldowns[0] <= 0) {
            this.movementEngine.executeMovementSkill(f.movement, 'super_speed', f.pos, this._yawRef, obstacles);
          }
        }
        const breakawayInput: MovementStepInput = {
          moveX: escX,
          moveZ: escZ,
          hasInput: true,
          sprintHeld: true,
          ascendHeld: f.movement.isFlying && f.pos.y < 14,
          descendHeld: false,
        };
        f.animTimer += dt;
        combat.stepFighterPhysics(f, dt, elapsed, arenaRadius, obstacles, 1, breakawayInput, allTargets, applyDamageFn, lodOptions);
        return;
      }
    } else if (f.aiPhase === 'PURSUIT') {
      if (dist <= 7.5 || f.aiPhaseTimer <= 0) {
        f.aiPhase = 'CLASH';
        f.aiPhaseTimer =
          ENGINE_TUNING_100.breakawayMinIntervalSec +
          Math.random() * (ENGINE_TUNING_100.breakawayMaxIntervalSec - ENGINE_TUNING_100.breakawayMinIntervalSec);
      }
    }

    // Tactical Retreat / Feigned Kite for Critical Low HP
    if (hpRatio < 0.2 && dist < 5.5) {
      f.aiState = 'RETREAT';
      const len = Math.max(0.01, dist);
      if (Math.random() < 0.08 && !f.combatMove && (f.combatMoveCooldowns['side_dodge_strike'] || 0) <= 0) {
        combat.startDynamicCombatMove(f, 'side_dodge_strike', aimPos, 1);
      }
      const retreatInput: MovementStepInput = {
        moveX: -dx / len,
        moveZ: -dz / len,
        hasInput: true,
        sprintHeld: true,
        ascendHeld: false,
        descendHeld: false,
      };
      f.animTimer += dt;
      combat.stepFighterPhysics(f, dt, elapsed, arenaRadius, obstacles, 1, retreatInput, allTargets, applyDamageFn, lodOptions);
      return;
    }

    // Active Combat: mix Dynamic Combat Moves + Skills while strafing/flanking
    const strafeInput = this.buildCombatStrafeInput(f, target, dist, elapsed, tactic, dist > 6);
    const chosenSkill = this.chooseBestSkill(f, target, dist);
    const engageRange = Math.max(chosenSkill.castRange, f.charDef.preferredRange);
    const skipHeavySkills = Boolean(lodOptions?.skipParticles);

    if (f.aiPhase !== 'PURSUIT' && !f.combatMove && dist <= Math.max(6.4, chosenSkill.castRange + target.radius * 0.6)) {
      if (this.movementEngine && !f.grounded && f.movement.jumpCount < f.movement.profile.maxJumps && Math.random() < 0.14) {
        this._yawRef.yaw = f.yaw;
        this.movementEngine.executeMovementSkill(f.movement, 'multi_jump', f.pos, this._yawRef, obstacles, {
          id: target.id,
          name: target.name,
          pos: aimPos,
          radius: target.radius,
        });
        f.yaw = this._yawRef.yaw;
      }

      if (chosenSkill.slot === 1 || Math.random() < 0.82) {
        if (this.tryPickDynamicCombatMove(f, target, dist, combat)) {
          f.aiState = 'ATTACK';
          f.animTimer += dt;
          if (battlefield && !skipHeavySkills) battlefield.hitTrapOrStructureAt(f.pos, f.attackPower * 0.85, f.team);
          combat.stepFighterPhysics(f, dt, elapsed, arenaRadius, obstacles, 1, strafeInput, allTargets, applyDamageFn, lodOptions);
          return;
        }
      }

      if (dist <= chosenSkill.castRange + target.radius * 0.6) {
        f.aiState = chosenSkill.slot === 1 ? 'ATTACK' : 'CAST_SKILL';
        combat.startSkillCast(f, chosenSkill, aimPos);
        f.animTimer += dt;
        combat.stepFighterPhysics(f, dt, elapsed, arenaRadius, obstacles, 1, strafeInput, allTargets, applyDamageFn, lodOptions);
        return;
      }

      // Close-quarters cooldown bridge: keep actively strafing and circling on foot instead of stalling!
      f.aiState = 'APPROACH';
      f.animTimer += dt;
      combat.stepFighterPhysics(f, dt, elapsed, arenaRadius, obstacles, 1, strafeInput, allTargets, applyDamageFn, lodOptions);
      return;
    }

    // Mid-range dynamic gap-closers & aerial leaps while pursuing
    if (dist > 6.2 && dist < 32 && !f.combatMove && Math.random() < 0.15) {
      this.tryPickDynamicCombatMove(f, target, dist, combat);
    }

    // Approach or High-Speed Long-Range Pursuit with Tactic Flanking Angle (Encirclement / Pincer / Zigzag)
    f.aiState = dist > engageRange * 1.35 ? 'CHASE' : 'APPROACH';
    let moveInput: MovementStepInput | undefined;
    if (this.movementEngine) {
      this._yawRef.yaw = f.yaw;
      const tHint = { id: target.id, name: target.name, pos: aimPos, radius: target.radius };
      moveInput = this.movementEngine.computePursuitSteering(
        f.movement,
        f.pos,
        this._yawRef,
        tHint,
        obstacles,
        dt,
        (dist > engageRange * 1.05 || f.aiPhase === 'PURSUIT') && !skipHeavySkills,
      );
      f.yaw = this._yawRef.yaw;
      if (dist > 120 && f.movement.cooldowns[18] <= 0) {
        this.movementEngine.executeMovementSkill(f.movement, 'world_travel', f.pos, this._yawRef, obstacles, tHint);
      } else if (!skipHeavySkills && dist > 38 && f.movement.cooldowns[19] <= 0 && f.movement.godModeTimer <= 0 && Math.random() < 0.03) {
        this.movementEngine.executeMovementSkill(f.movement, 'god_movement', f.pos, this._yawRef, obstacles, tHint);
      } else if (dist > 80 && f.movement.grounded && f.movement.cooldowns[0] <= 0) {
        this.movementEngine.executeMovementSkill(f.movement, 'super_speed', f.pos, this._yawRef, obstacles, tHint);
      } else if (dist > 20 && f.movement.cooldowns[4] <= 0 && Math.random() < 0.06) {
        this.movementEngine.executeMovementSkill(f.movement, 'teleport_dash', f.pos, this._yawRef, obstacles, tHint);
      } else if (dist > 22 && f.movement.cooldowns[15] <= 0 && !f.movement.pursuitActive) {
        this.movementEngine.executeMovementSkill(f.movement, 'hunter_pursuit', f.pos, this._yawRef, obstacles, tHint);
      } else if (!skipHeavySkills && dist > 16 && f.movement.grounded && f.movement.cooldowns[5] <= 0 && Math.random() < 0.065) {
        this.movementEngine.executeMovementSkill(f.movement, 'hyper_slide', f.pos, this._yawRef, obstacles, tHint);
      } else if (!skipHeavySkills && dist > 14 && dist < 44 && f.movement.cooldowns[7] <= 0 && Math.random() < 0.045) {
        this.movementEngine.executeMovementSkill(f.movement, 'grappling_hook', f.pos, this._yawRef, obstacles, tHint);
      } else if (!skipHeavySkills && dist > 18 && f.movement.grounded && f.movement.cooldowns[17] <= 0 && Math.random() < 0.04) {
        this.movementEngine.executeMovementSkill(f.movement, 'shadow_movement', f.pos, this._yawRef, obstacles, tHint);
      } else if (!skipHeavySkills && dist > 8 && f.movement.grounded && f.movement.cooldowns[3] <= 0 && Math.random() < 0.08) {
        this.movementEngine.executeMovementSkill(f.movement, 'parkour_master', f.pos, this._yawRef, obstacles, tHint);
      } else if (!skipHeavySkills && dist > 8 && f.movement.grounded && f.movement.cooldowns[2] <= 0 && Math.random() < 0.055) {
        this.movementEngine.executeMovementSkill(f.movement, 'super_jump', f.pos, this._yawRef, obstacles, tHint);
      } else if (
        !skipHeavySkills &&
        dist < 16 &&
        f.movement.cooldowns[6] <= 0 &&
        ((!f.movement.grounded && Math.random() < 0.14) || (f.movement.grounded && dist > 4 && dist < 12 && Math.random() < 0.035))
      ) {
        this.movementEngine.executeMovementSkill(f.movement, 'aerial_spin', f.pos, this._yawRef, obstacles, tHint);
      } else if (!skipHeavySkills && (aimPos.y - f.pos.y > 4 || !f.movement.grounded) && dist > 14 && f.movement.cooldowns[16] <= 0 && Math.random() < 0.045) {
        this.movementEngine.executeMovementSkill(f.movement, 'aerial_chase', f.pos, this._yawRef, obstacles, tHint);
      } else if (!skipHeavySkills && !f.movement.grounded && f.movement.cooldowns[11] <= 0 && f.movement.hoverTimer <= 0 && Math.random() < 0.03) {
        this.movementEngine.executeMovementSkill(f.movement, 'hover_control', f.pos, this._yawRef, obstacles, tHint);
      } else if (!skipHeavySkills && f.pos.y < 1.2 && f.movement.cooldowns[13] <= 0 && Math.random() < 0.035) {
        this.movementEngine.executeMovementSkill(f.movement, 'water_run', f.pos, this._yawRef, obstacles, tHint);
      } else if (!skipHeavySkills && dist > 26 && f.movement.grounded && f.movement.cooldowns[1] <= 0 && Math.random() < 0.015) {
        this.movementEngine.executeMovementSkill(f.movement, 'free_flight', f.pos, this._yawRef, obstacles, tHint);
        if (f.movement.isFlying) {
          f.movement.flightBurstTimer = 2.6;
        }
      } else if (!skipHeavySkills && dist > 26 && f.movement.cooldowns[14] <= 0 && Math.random() < 0.04) {
        this.movementEngine.executeMovementSkill(f.movement, 'spiral_flight', f.pos, this._yawRef, obstacles, tHint);
      }
      if (
        f.movement.isFlying &&
        dist < 14.0 &&
        aimPos.y - f.pos.y < 2.2 &&
        f.movement.flightBurstTimer <= 0 &&
        f.movement.spiralTimer <= 0
      ) {
        f.movement.isFlying = false;
      }
      f.yaw = this._yawRef.yaw;
    } else {
      this._steer.set(dx / Math.max(0.01, dist), 0, dz / Math.max(0.01, dist));
      const sideAngle = ((f.charDef.index % 3) - 1) * 0.28;
      const cosA = Math.cos(sideAngle);
      const sinA = Math.sin(sideAngle);
      const sx = this._steer.x * cosA - this._steer.z * sinA;
      const sz = this._steer.x * sinA + this._steer.z * cosA;
      moveInput = {
        moveX: sx,
        moveZ: sz,
        hasInput: true,
        sprintHeld: dist > engageRange * 1.3,
        ascendHeld: aimPos.y - f.pos.y > 3.6 && dist > 4.5,
        descendHeld: false,
      };
    }

    // Apply Encirclement / Pincer / Zigzag lateral flank vector + ally anti-clumping + trap avoidance
    if (moveInput) {
      let flankAngle = 0;
      if (tactic.id === 'encirclement_4dir' || tactic.id === 'boss_pack_hunt') {
        flankAngle = ((f.charDef.index % 4) - 1.5) * 0.48;
      } else if (tactic.id === 'rear_ambush' || tactic.id === 'squad_pincer' || tactic.id === 'mounted_cavalry_flank') {
        flankAngle = (f.charDef.index % 2 === 0 ? 1 : -1) * 0.55;
      } else if (tactic.id === 'zigzag_evasion') {
        flankAngle = Math.sin(elapsed * 4.5 + f.charDef.index) * 0.65;
      }
      if (flankAngle !== 0 && dist > 6) {
        const c = Math.cos(flankAngle);
        const s = Math.sin(flankAngle);
        const rx = moveInput.moveX * c - moveInput.moveZ * s;
        const rz = moveInput.moveX * s + moveInput.moveZ * c;
        moveInput.moveX = rx;
        moveInput.moveZ = rz;
      }
      const mx = moveInput.moveX + allySepX * 0.65 + trapAvoidX;
      const mz = moveInput.moveZ + allySepZ * 0.65 + trapAvoidZ;
      const mLen = Math.hypot(mx, mz);
      if (mLen > 0.01) {
        moveInput.moveX = mx / mLen;
        moveInput.moveZ = mz / mLen;
        moveInput.hasInput = true;
      }
    }

    // Anti-stall watchdog: guarantee zero frozen fighters outside intentional 1-2s standoff pause
    const horizSpeed = f.movement?.speedHoriz ?? 0;
    if (horizSpeed < 0.8 && !f.combatMove && !f.pendingSkill) {
      const stalled = (this._stallAccum.get(f) ?? 0) + dt;
      this._stallAccum.set(f, stalled);
      if (stalled > 0.55) {
        this._stallAccum.set(f, 0);
        const fwdLen = Math.max(0.01, dist);
        const nx = dx / fwdLen;
        const nz = dz / fwdLen;
        f.movement.vx = nx * 20;
        f.movement.vz = nz * 20;
        if (moveInput) {
          moveInput.moveX = nx;
          moveInput.moveZ = nz;
          moveInput.hasInput = true;
          moveInput.sprintHeld = true;
        }
        if (this.movementEngine && f.movement.cooldowns[0] <= 0) {
          this._yawRef.yaw = desiredYaw;
          this.movementEngine.executeMovementSkill(f.movement, 'super_speed', f.pos, this._yawRef, obstacles);
        }
      }
    } else {
      this._stallAccum.set(f, 0);
    }

    f.animTimer += dt;
    combat.stepFighterPhysics(f, dt, elapsed, arenaRadius, obstacles, 1, moveInput, allTargets, applyDamageFn, lodOptions);
  }
}

