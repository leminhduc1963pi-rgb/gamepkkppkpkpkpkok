import * as THREE from 'three';
import { BOSS_AI_PROFILES } from './AIBehaviorDatabase';
import { BossAnimState } from './AnimationDatabase';
import { BossAudioStage } from './AudioTypes';
import { BOSS_BY_ID, BOSS_DATABASE, BossDefinition, BossSkillMove } from './BossDatabase';
import { BossRig, createBossRig } from './BossRig';
import type { DamageableTarget } from './CombatSystem';
import { AudioKind } from './types_bridge';
import { ARENA_CENTER, TerrainSystem } from './terrain';
import { ProceduralTextureSet } from './textures';
import { ENGINE_TUNING_100 } from './UpgradeCatalog100';
import { VfxSystem } from './vfx';

import type { BossHitZone } from './BossRig';

export type EnemyKind = 'wolf' | 'golem' | 'wraith' | 'boss';

export interface EnemyEntity {
  id: string;
  kind: EnemyKind;
  name: string;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  limbs: THREE.Object3D[];
  wings?: [THREE.Object3D, THREE.Object3D];
  weaponPivot?: THREE.Object3D;
  coreMat: THREE.MeshStandardMaterial;
  hp: number;
  maxHp: number;
  attackDamage: number;
  defense: number;
  moveSpeed: number;
  aggroRange: number;
  attackRange: number;
  radius: number;
  spawnPos: THREE.Vector3;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  yawRate?: number;
  targetId?: string | null;
  targetLockTimer?: number;
  state: 'patrol' | 'chase' | 'flee' | 'windup' | 'attack' | 'recover' | 'dead';
  stateTimer: number;
  attackCooldown: number;
  respawnTimer: number;
  fleeTimer?: number;
  fleeCooldown?: number;
  fleeWaypoints?: number;
  fleeTargetX?: number;
  fleeTargetZ?: number;
  counterReady?: boolean;
  hitFlash: number;
  slowTimer: number;
  stunTimer: number;
  phase: 1 | 2 | 3;
  specialCooldown: number;
  skillCooldowns?: Record<string, number>;
  lastSkillKind?: BossSkillMove['kind'] | null;
  skillsUsedSet?: string[];
  pendingSkill: BossSkillMove['kind'] | null;
  pendingSkillMeta?: BossSkillMove;
  pendingTarget: THREE.Vector3;
  xpReward: number;
  goldReward: number;
  bossDef?: BossDefinition;
  bossRig?: BossRig;
  bossAnimState?: BossAnimState;
  skillCursor?: number;
  velY?: number;
  hitReactionTimer?: number;
  headStagger?: number;
  knockdownTimer?: number;
  getUpTimer?: number;
  deathAnimTimer?: number;
  mass?: number;
  isFlying?: boolean;
  canFly?: boolean;
  evadeCooldown?: number;
  guardTimer?: number;
  guardCooldown?: number;
}

export interface EnemyCallbacks {
  onDamagePlayer: (amount: number, knockDir: THREE.Vector3, attackerIsBoss?: boolean) => void;
  onDamageTarget?: (targetId: string, amount: number, knockDir: THREE.Vector3, attackerIsBoss?: boolean) => void;
  onEnemyKilled: (enemy: EnemyEntity) => void;
  onPlaySfx: (kind: AudioKind, worldPos?: THREE.Vector3) => void;
  onBossAudio?: (stage: BossAudioStage, kind: EnemyKind, isBoss: boolean, worldPos: THREE.Vector3) => void;
  onBossPhaseChange?: (boss: BossDefinition, phase: 1 | 2 | 3) => void;
  onSecondBossSpawn?: (boss: EnemyEntity) => void;
}

export function getEnemyHeadHeight(e: EnemyEntity): number {
  if (e.kind === 'boss' && e.bossRig) {
    return e.bossRig.headHeightLocal * e.bossRig.root.scale.y;
  }
  if (e.kind === 'golem') return 4.2;
  if (e.kind === 'wraith') return 3.6;
  return 1.9;
}

export class EnemyManager {
  public readonly group = new THREE.Group();
  public readonly enemies: EnemyEntity[] = [];
  public boss2ScheduledId = 'boss-012';
  public boss2SpawnDelaySec = 180;
  public boss2CountdownSec = 180;
  public boss2Spawned = false;
  public matchElapsedSec = 0;
  private readonly geosToDispose: THREE.BufferGeometry[] = [];
  private readonly matsToDispose: THREE.Material[] = [];
  private readonly shadowMat: THREE.MeshBasicMaterial;
  private readonly tmpVec = new THREE.Vector3();
  private readonly bossKnockdownImmunity = new WeakMap<EnemyEntity, number>();

  constructor(
    private readonly terrain: TerrainSystem,
    private readonly textures: ProceduralTextureSet,
    private readonly vfx: VfxSystem,
    skipInitialBosses = false,
  ) {
    this.group.name = 'EnemyAndBossGroup';
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadow,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.matsToDispose.push(this.shadowMat);

    this.spawnWorldPopulation(skipInitialBosses);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geosToDispose.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.matsToDispose.push(m);
    return m;
  }

  private addContactShadow(parent: THREE.Group, scale: number) {
    const geo = this.trackGeo(new THREE.PlaneGeometry(scale, scale));
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, this.shadowMat);
    mesh.position.y = 0.04;
    parent.add(mesh);
  }

  private spawnWorldPopulation(skipInitialBosses = false) {
    // 1. Dire Wolves patrolling Citadel Woods, Crystal Bridge & East/West approaches
    const wolfSpawns: [number, number][] = [
      [-65, 88],
      [68, 92],
      [-55, -80],
      [62, -95],
      [620, -90],
      [-620, -110],
      [42, -245],
      [-48, -285],
    ];
    wolfSpawns.forEach(([x, z], idx) => this.createWolf(`wolf-${idx}`, x, z));

    // 2. Obsidian Golems guarding Ancient Ruins, Crystal Bridge & East/West Flanks
    const golemSpawns: [number, number][] = [
      [-60, -440],
      [60, -440],
      [0, -510],
      [-640, -230],
      [640, -210],
      [0, -325],
    ];
    golemSpawns.forEach(([x, z], idx) => this.createGolem(`golem-${idx}`, x, z));

    // 3. Shadow Wraiths guarding Boss Coliseum & East/West Sanctuaries
    const wraithSpawns: [number, number][] = [
      [-115, -620],
      [115, -620],
      [-110, -740],
      [110, -740],
      [690, -195],
      [-690, -205],
    ];
    wraithSpawns.forEach(([x, z], idx) => this.createWraith(`wraith-${idx}`, x, z));

    // 4. Spawn 2 Giant Bosses immediately right at match start (unless startup scenario spawns them directly)
    this.boss2ScheduledId = 'boss-012';
    this.boss2SpawnDelaySec = 0;
    this.boss2CountdownSec = 0;
    this.boss2Spawned = true;
    this.matchElapsedSec = 0;
    if (!skipInitialBosses) {
      this.spawnLegendaryBoss('boss-001', ARENA_CENTER.x - 18, ARENA_CENTER.y, false);
      this.spawnLegendaryBoss('boss-012', ARENA_CENTER.x + 22, ARENA_CENTER.y - 24, false);
    }
  }

  public getBossScheduleState() {
    const bosses = this.enemies.filter((e) => e.kind === 'boss');
    return {
      activeBossCount: bosses.filter((e) => e.state !== 'dead').length,
      totalBossCount: bosses.length,
      boss2Spawned: this.boss2Spawned,
      boss2CountdownSec: Math.max(0, this.boss2CountdownSec),
      matchElapsedSec: this.matchElapsedSec,
    };
  }

  public spawnLegendaryBoss(
    bossId: string,
    x: number,
    z: number,
    replaceExistingBoss = true,
  ): EnemyEntity {
    const bossDef = BOSS_BY_ID[bossId] || BOSS_DATABASE[0];

    if (replaceExistingBoss) {
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        if (this.enemies[i].kind === 'boss') {
          const old = this.enemies[i];
          this.group.remove(old.root);
          old.bossRig?.dispose();
          this.enemies.splice(i, 1);
        }
      }
    }

    const bossRig = createBossRig(bossDef, this.textures);
    const y = this.terrain.getHeightAt(x, z);
    bossRig.root.position.set(x, y, z);
    this.group.add(bossRig.root);

    this.vfx.spawnShockwave(x, y, z, parseInt(bossDef.coreColor.replace('#', ''), 16) || 0xf59e0b, 1.5, 18, 0.85);
    this.vfx.spawnBurst(x, y + 3.0, z, parseInt(bossDef.coreColor.replace('#', ''), 16) || 0xf59e0b, 38, 12, 1.6);

    const baseId = `active-${bossDef.id}`;
    const idTaken = this.enemies.some((e) => e.id === baseId);
    const entity: EnemyEntity = {
      id: idTaken ? `${baseId}-${Math.floor(Math.random() * 100000)}` : baseId,
      kind: 'boss',
      name: `${bossDef.name} — ${bossDef.title}`,
      root: bossRig.root,
      bodyGroup: bossRig.bodyGroup,
      limbs: bossRig.limbs,
      weaponPivot: bossRig.weaponPivot,
      coreMat: bossRig.coreMat,
      hp: bossDef.maxHp,
      maxHp: bossDef.maxHp,
      attackDamage: bossDef.attackDamage,
      defense: bossDef.defense,
      moveSpeed: Math.max(ENGINE_TUNING_100.bossBaseMinSpeed, bossDef.moveSpeed * 1.15),
      aggroRange: Math.max(ENGINE_TUNING_100.bossWorldAggroRange, bossDef.aggroRange),
      attackRange: Math.max(bossDef.attackRange * 2.0, 13.5),
      radius: Math.max(5.5, bossDef.anatomy.widthMeters * 0.65),
      spawnPos: new THREE.Vector3(x, y, z),
      pos: new THREE.Vector3(x, y, z),
      vel: new THREE.Vector3(),
      yaw: 0,
      yawRate: 0,
      targetId: null,
      targetLockTimer: 0,
      state: 'chase',
      stateTimer: 0,
      attackCooldown: 0.3,
      respawnTimer: 0,
      fleeTimer: 0,
      fleeCooldown: 11.5 + Math.random() * 4.5,
      fleeWaypoints: 0,
      fleeTargetX: x,
      fleeTargetZ: z,
      counterReady: false,
      hitFlash: 0,
      slowTimer: 0,
      stunTimer: 0,
      phase: 1,
      specialCooldown: 1.1,
      skillCooldowns: {},
      lastSkillKind: null,
      skillsUsedSet: [],
      pendingSkill: null,
      pendingTarget: new THREE.Vector3(),
      xpReward: bossDef.xpReward,
      goldReward: bossDef.goldReward,
      bossDef,
      bossRig,
      headStagger: 0,
      bossAnimState: 'appear',
      skillCursor: 0,
      velY: 0,
      hitReactionTimer: 0,
      knockdownTimer: 0,
      getUpTimer: 0,
      deathAnimTimer: 0,
      mass: Math.max(1.25, bossDef.anatomy.weightTons / 18 + bossDef.anatomy.heightMeters * 0.08),
      isFlying: false,
      canFly:
        bossDef.anatomy.wingCount > 0 ||
        bossDef.anatomy.archetype === 'phoenix' ||
        bossDef.anatomy.archetype === 'fallen_seraph' ||
        bossDef.anatomy.archetype === 'calamity_dragon' ||
        bossDef.anatomy.archetype === 'three_headed_dragon' ||
        bossDef.anatomy.archetype === 'chaos_deity' ||
        bossDef.anatomy.archetype === 'astral_kraken',
      evadeCooldown: 1.5,
      guardTimer: 0,
      guardCooldown: 3.0,
    };

    this.enemies.push(entity);
    return entity;
  }

  public getActiveBoss(): EnemyEntity | null {
    return this.enemies.find((e) => e.kind === 'boss') || null;
  }

  private createWolf(id: string, x: number, z: number) {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);
    this.addContactShadow(root, 1.8);

    const furMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.85, metalness: 0.05 }),
    );
    const bellyMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.9, metalness: 0.02 }),
    );
    const coreMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.8,
        roughness: 0.25,
      }),
    );

    const torsoGeo = this.trackGeo(new THREE.CapsuleGeometry(0.32, 0.92, 6, 12));
    torsoGeo.rotateX(Math.PI / 2);
    const torso = new THREE.Mesh(torsoGeo, furMat);
    torso.position.y = 0.68;
    bodyGroup.add(torso);

    const mane = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.42, 10, 8)), bellyMat);
    mane.scale.set(0.95, 0.88, 1.15);
    mane.position.set(0, 0.76, 0.45);
    bodyGroup.add(mane);

    const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.28, 10, 8)), furMat);
    head.scale.set(0.88, 0.85, 1.15);
    head.position.set(0, 0.9, 0.86);
    bodyGroup.add(head);

    const snout = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.15, 0.42, 8)), bellyMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.83, 1.18);
    bodyGroup.add(snout);

    const earGeo = this.trackGeo(new THREE.ConeGeometry(0.09, 0.24, 5));
    const earL = new THREE.Mesh(earGeo, furMat);
    earL.position.set(-0.15, 1.18, 0.78);
    const earR = earL.clone();
    earR.position.x = 0.15;
    bodyGroup.add(earL, earR);

    const eyeGeo = this.trackGeo(new THREE.SphereGeometry(0.048, 6, 5));
    const eyeL = new THREE.Mesh(eyeGeo, coreMat);
    eyeL.position.set(-0.12, 0.94, 1.12);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.12;
    bodyGroup.add(eyeL, eyeR);

    const tail = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.11, 0.65, 6)), furMat);
    tail.position.set(0, 0.72, -0.82);
    tail.rotation.x = -0.85;
    bodyGroup.add(tail);

    const legGeo = this.trackGeo(new THREE.CapsuleGeometry(0.085, 0.36, 4, 8));
    legGeo.translate(0, -0.26, 0);
    const limbs: THREE.Object3D[] = [];
    for (const [lx, lz] of [
      [-0.22, 0.48],
      [0.22, 0.48],
      [-0.22, -0.48],
      [0.22, -0.48],
    ]) {
      const leg = new THREE.Mesh(legGeo, furMat);
      leg.position.set(lx, 0.52, lz);
      bodyGroup.add(leg);
      limbs.push(leg);
    }

    const y = this.terrain.getHeightAt(x, z);
    root.scale.setScalar(1.75);
    root.position.set(x, y, z);
    this.group.add(root);

    this.enemies.push({
      id,
      kind: 'wolf',
      name: 'Sói Hoang Khổng Lồ',
      root,
      bodyGroup,
      limbs,
      coreMat,
      hp: 420_000_000,
      maxHp: 420_000_000,
      attackDamage: 32_000_000,
      defense: 5,
      moveSpeed: 24.0,
      aggroRange: 185,
      attackRange: 4.2,
      radius: 1.55,
      spawnPos: new THREE.Vector3(x, y, z),
      pos: new THREE.Vector3(x, y, z),
      vel: new THREE.Vector3(),
      yaw: Math.random() * Math.PI * 2,
      state: 'patrol',
      stateTimer: 0,
      attackCooldown: 0,
      respawnTimer: 0,
      hitFlash: 0,
      slowTimer: 0,
      stunTimer: 0,
      phase: 1,
      specialCooldown: 4,
      pendingSkill: null,
      pendingTarget: new THREE.Vector3(),
      xpReward: 45,
      goldReward: 25,
    });
  }

  private createGolem(id: string, x: number, z: number) {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);
    this.addContactShadow(root, 2.8);

    const rockMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x333945,
        map: this.textures.stoneAlbedo,
        roughness: 0.88,
        metalness: 0.12,
      }),
    );
    const coreMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff7b39,
        emissive: 0xff4500,
        emissiveIntensity: 2.1,
        roughness: 0.3,
      }),
    );

    const torso = new THREE.Mesh(this.trackGeo(new THREE.DodecahedronGeometry(0.95, 0)), rockMat);
    torso.position.y = 1.65;
    torso.scale.set(1.15, 1.05, 0.9);
    bodyGroup.add(torso);

    const core = new THREE.Mesh(this.trackGeo(new THREE.OctahedronGeometry(0.38, 0)), coreMat);
    core.position.set(0, 1.65, 0.72);
    bodyGroup.add(core);

    const head = new THREE.Mesh(this.trackGeo(new THREE.DodecahedronGeometry(0.36, 0)), rockMat);
    head.position.set(0, 2.65, 0.12);
    bodyGroup.add(head);

    const visor = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.44, 6)), coreMat);
    visor.rotation.z = Math.PI / 2;
    visor.position.set(0, 2.68, 0.41);
    bodyGroup.add(visor);

    const armGeo = this.trackGeo(new THREE.CapsuleGeometry(0.24, 0.92, 4, 8));
    armGeo.translate(0, -0.58, 0);
    const armL = new THREE.Mesh(armGeo, rockMat);
    armL.position.set(-1.18, 2.05, 0);
    const armR = new THREE.Mesh(armGeo, rockMat);
    armR.position.set(1.18, 2.05, 0);

    const legGeo = this.trackGeo(new THREE.CapsuleGeometry(0.24, 0.56, 4, 8));
    legGeo.translate(0, -0.48, 0);
    const legL = new THREE.Mesh(legGeo, rockMat);
    legL.position.set(-0.48, 0.96, 0);
    const legR = new THREE.Mesh(legGeo, rockMat);
    legR.position.set(0.48, 0.96, 0);

    bodyGroup.add(armL, armR, legL, legR);

    const y = this.terrain.getHeightAt(x, z);
    root.scale.setScalar(1.85);
    root.position.set(x, y, z);
    this.group.add(root);

    this.enemies.push({
      id,
      kind: 'golem',
      name: 'Cự Nhân Hắc Diện Thạch',
      root,
      bodyGroup,
      limbs: [legL, legR, armL, armR],
      coreMat,
      hp: 950_000_000,
      maxHp: 950_000_000,
      attackDamage: 52_000_000,
      defense: 14,
      moveSpeed: 18.0,
      aggroRange: 185,
      attackRange: 5.2,
      radius: 2.4,
      spawnPos: new THREE.Vector3(x, y, z),
      pos: new THREE.Vector3(x, y, z),
      vel: new THREE.Vector3(),
      yaw: 0,
      state: 'patrol',
      stateTimer: 0,
      attackCooldown: 0,
      respawnTimer: 0,
      hitFlash: 0,
      slowTimer: 0,
      stunTimer: 0,
      phase: 1,
      specialCooldown: 5,
      pendingSkill: null,
      pendingTarget: new THREE.Vector3(),
      xpReward: 95,
      goldReward: 60,
    });
  }

  private createWraith(id: string, x: number, z: number) {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);
    this.addContactShadow(root, 1.9);

    const cloakMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e1b3a, roughness: 0.78, metalness: 0.2 }),
    );
    const coreMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc084fc,
        emissive: 0xa855f7,
        emissiveIntensity: 2.2,
        roughness: 0.25,
      }),
    );

    const robe = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.62, 1.85, 6)), cloakMat);
    robe.position.y = 1.1;
    robe.castShadow = true;
    bodyGroup.add(robe);

    const hood = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.28, 8, 7)), cloakMat);
    hood.scale.set(1.0, 1.15, 1.1);
    hood.position.set(0, 2.15, 0);
    bodyGroup.add(hood);

    const faceGlow = new THREE.Mesh(this.trackGeo(new THREE.OctahedronGeometry(0.14, 0)), coreMat);
    faceGlow.position.set(0, 2.15, 0.2);
    bodyGroup.add(faceGlow);

    const weaponPivot = new THREE.Group();
    weaponPivot.position.set(0.55, 1.5, 0.2);
    const blade = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.11, 1.45, 4)), coreMat);
    blade.position.y = 0.55;
    weaponPivot.add(blade);
    bodyGroup.add(weaponPivot);

    const y = this.terrain.getHeightAt(x, z);
    root.scale.setScalar(1.75);
    root.position.set(x, y, z);
    this.group.add(root);

    this.enemies.push({
      id,
      kind: 'wraith',
      name: 'Bóng Ma Hư Không Khổng Lồ',
      root,
      bodyGroup,
      limbs: [robe],
      weaponPivot,
      coreMat,
      hp: 640_000_000,
      maxHp: 640_000_000,
      attackDamage: 42_000_000,
      defense: 8,
      moveSpeed: 22.0,
      aggroRange: 205,
      attackRange: 12.5,
      radius: 1.65,
      spawnPos: new THREE.Vector3(x, y, z),
      pos: new THREE.Vector3(x, y, z),
      vel: new THREE.Vector3(),
      yaw: 0,
      state: 'patrol',
      stateTimer: 0,
      attackCooldown: 0,
      respawnTimer: 0,
      hitFlash: 0,
      slowTimer: 0,
      stunTimer: 0,
      phase: 1,
      specialCooldown: 3.5,
      pendingSkill: null,
      pendingTarget: new THREE.Vector3(),
      xpReward: 75,
      goldReward: 50,
    });
  }

  public damageEnemy(
    enemy: EnemyEntity,
    amount: number,
    knockDir: THREE.Vector3,
    isCrit: boolean,
    hitZone?: BossHitZone,
    hitWorldPos?: THREE.Vector3,
  ): { dealt: number; killed: boolean; phaseChanged?: 2 | 3; guarded?: boolean; hitZone?: BossHitZone } {
    if (enemy.state === 'dead') return { dealt: 0, killed: false };
    const isGuarding = enemy.kind === 'boss' && (enemy.guardTimer ?? 0) > 0;
    const guardMult = isGuarding ? 0.42 : 1.0;
    const zoneMult =
      enemy.kind === 'boss'
        ? hitZone === 'head'
          ? 1.65
          : hitZone === 'armor'
            ? 0.68
            : hitZone === 'legs'
              ? 0.85
              : 1.0
        : 1.0;
    const effectiveCrit = isCrit || (enemy.kind === 'boss' && hitZone === 'head');
    const effectiveAmt = Math.max(1, Math.round(amount * zoneMult * guardMult * (100 / (100 + enemy.defense * 1.4))));
    enemy.hp = Math.max(0, enemy.hp - effectiveAmt);
    enemy.hitFlash = 0.16;

    const effectiveMass = enemy.kind === 'boss' ? Math.max(1.25, enemy.mass ?? 1.8) : enemy.kind === 'golem' ? 1.45 : 1.0;
    const bossKnock = (ENGINE_TUNING_100.bossKnockbackMultiplier * (effectiveCrit ? 1.95 : 1.2) * (isGuarding ? 0.25 : 1.0)) / effectiveMass;
    const knockStrength =
      enemy.kind === 'boss' ? bossKnock : enemy.kind === 'golem' ? 4.2 : 7.0;
    enemy.vel.x += knockDir.x * knockStrength;
    enemy.vel.z += knockDir.z * knockStrength;

    // Smart Boss defensive guard / counter-trigger under pressure
    if (enemy.kind === 'boss' && enemy.bossDef && enemy.hp > 0 && !isGuarding && (enemy.guardCooldown ?? 0) <= 0) {
      const profile = BOSS_AI_PROFILES[enemy.bossDef.aiArchetype];
      if (Math.random() < profile.guardChance) {
        enemy.guardTimer = 1.05;
        enemy.guardCooldown = 5.2;
        enemy.attackCooldown = Math.min(enemy.attackCooldown, 0.22); // Ready immediate counter-attack
        this.vfx.spawnShockwave(enemy.pos.x, enemy.pos.y + 2.2, enemy.pos.z, 0xfbbf24, 0.6, 5.2, 0.32);
      }
    }

    if (enemy.kind === 'boss') {
      // Giant Bosses are completely immune to stun/knockdown freeze locks so focus-fire never pins them down
      enemy.stunTimer = 0;
      enemy.knockdownTimer = 0;
      enemy.getUpTimer = 0;
      enemy.hitReactionTimer = 0;
      if (enemy.bossRig) {
        const heavyHit = effectiveCrit || effectiveAmt >= enemy.maxHp * ENGINE_TUNING_100.bossStaggerThresholdRatio;
        const pitchImp = (hitZone === 'head' ? -1.4 : heavyHit ? -0.9 : -0.45) / Math.sqrt(effectiveMass);
        const rollImp = (Math.random() - 0.5) * (effectiveCrit ? 1.1 : 0.6);
        const yawImp = (Math.random() - 0.5) * (effectiveCrit ? 0.8 : 0.4);
        enemy.bossRig.triggerHitImpulse(pitchImp, rollImp, yawImp);
      }
      this.vfx.spawnDebrisDust(enemy.pos.x, enemy.pos.y, enemy.pos.z, effectiveCrit ? 4.5 : 2.6, effectiveCrit ? 10 : 5);
    } else if (effectiveCrit) {
      enemy.velY = Math.max(enemy.velY ?? 0, 5.2);
    }

    const sparkX = hitWorldPos ? hitWorldPos.x : enemy.pos.x;
    const sparkY = hitWorldPos ? hitWorldPos.y : enemy.pos.y + (enemy.kind === 'boss' ? 5.6 : 1.1);
    const sparkZ = hitWorldPos ? hitWorldPos.z : enemy.pos.z;
    this.vfx.spawnBurst(
      sparkX,
      sparkY,
      sparkZ,
      hitZone === 'head' ? 0xfacc15 : hitZone === 'armor' ? 0x94a3b8 : effectiveCrit ? 0xfacc15 : 0xff6b2b,
      effectiveCrit ? 18 : 10,
      6.5,
      enemy.kind === 'boss' ? 1.85 : 0.9,
    );

    let phaseChanged: 2 | 3 | undefined;

    if (enemy.kind === 'boss' && enemy.hp > 0 && enemy.bossDef) {
      const ratio = enemy.hp / enemy.maxHp;
      if (enemy.phase === 1 && ratio <= enemy.bossDef.phases[1].hpThreshold) {
        enemy.phase = 2;
        phaseChanged = 2;
        enemy.moveSpeed = Math.max(
          ENGINE_TUNING_100.bossPhase2MinSpeed,
          enemy.bossDef.moveSpeed * enemy.bossDef.phases[1].speedMultiplier * 1.35,
        );
        enemy.specialCooldown = 0; // Unleash immediate Phase 2 skill
        enemy.bossAnimState = 'enrage';
        enemy.bossRig?.applyPhaseTransform(2);
        this.vfx.spawnShockwave(
          enemy.pos.x,
          enemy.pos.y,
          enemy.pos.z,
          parseInt(enemy.bossDef.secondaryColor.replace('#', ''), 16) || 0xff4500,
          1.5,
          18,
          0.8,
        );
      } else if (enemy.phase === 2 && ratio <= enemy.bossDef.phases[2].hpThreshold) {
        enemy.phase = 3;
        phaseChanged = 3;
        enemy.moveSpeed = Math.max(
          ENGINE_TUNING_100.bossPhase3MinSpeed,
          enemy.bossDef.moveSpeed * enemy.bossDef.phases[2].speedMultiplier * 1.55,
        );
        enemy.specialCooldown = 0; // Unleash immediate Phase 3 Awakening Ultimate
        enemy.bossAnimState = 'transform';
        enemy.bossRig?.applyPhaseTransform(3);
        const coreHex = parseInt(enemy.bossDef.coreColor.replace('#', ''), 16) || 0xfacc15;
        this.vfx.spawnShockwave(enemy.pos.x, enemy.pos.y, enemy.pos.z, coreHex, 2.0, 26, 1.0);
        this.vfx.spawnBurst(enemy.pos.x, enemy.pos.y + 3.0, enemy.pos.z, coreHex, 46, 14, 1.8);
      }
    }

    let killed = false;
    if (enemy.hp <= 0) {
      killed = true;
      enemy.state = 'dead';
      enemy.bossAnimState = 'death';
      enemy.deathAnimTimer = enemy.kind === 'boss' ? 1.8 : 0.6;
      enemy.respawnTimer = enemy.kind === 'boss' ? 30.0 : 24;
      enemy.isFlying = false;
      this.vfx.spawnShockwave(
        enemy.pos.x,
        enemy.pos.y,
        enemy.pos.z,
        enemy.kind === 'boss' ? 0xf59e0b : 0x38bdf8,
        0.8,
        enemy.kind === 'boss' ? 18 : 4.5,
        0.6,
      );
      this.vfx.spawnBurst(
        enemy.pos.x,
        enemy.pos.y + 1.4,
        enemy.pos.z,
        0xfbbf24,
        enemy.kind === 'boss' ? 56 : 22,
        9.0,
        1.3,
      );
      if (enemy.kind !== 'boss') {
        enemy.root.visible = false;
      }
    }

    return { dealt: effectiveAmt, killed, phaseChanged, guarded: isGuarding, hitZone };
  }

  public respawnEnemy(enemy: EnemyEntity) {
    enemy.hp = enemy.maxHp;
    enemy.phase = 1;
    enemy.state = enemy.kind === 'boss' ? 'chase' : 'patrol';
    enemy.stateTimer = 0;
    enemy.stunTimer = 0;
    enemy.slowTimer = 0;
    enemy.pos.copy(enemy.spawnPos);
    enemy.vel.set(0, 0, 0);
    enemy.velY = 0;
    enemy.hitReactionTimer = 0;
    enemy.knockdownTimer = 0;
    enemy.getUpTimer = 0;
    enemy.deathAnimTimer = 0;
    enemy.isFlying = false;
    enemy.guardTimer = 0;
    enemy.fleeTimer = 0;
    enemy.fleeCooldown = 4.5;
    enemy.counterReady = false;
    enemy.root.visible = true;
    if (enemy.kind === 'boss' && enemy.bossDef) {
      enemy.moveSpeed = Math.max(ENGINE_TUNING_100.bossBaseMinSpeed, enemy.bossDef.moveSpeed * 1.15);
      enemy.bossAnimState = 'appear';
      enemy.bossRig?.applyPhaseTransform(1);
    }
  }

  private normalizeAngle(a: number): number {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  private steerBossYaw(
    e: EnemyEntity,
    desiredYaw: number,
    dt: number,
    maxTurnRate: number,
    deadzoneRad = 0.09,
  ): number {
    const diff = this.normalizeAngle(desiredYaw - e.yaw);
    if (Math.abs(diff) <= deadzoneRad) {
      e.yawRate = (e.yawRate ?? 0) * Math.exp(-16 * dt);
      return diff;
    }
    const desiredRate = THREE.MathUtils.clamp(diff * 3.2, -maxTurnRate, maxTurnRate);
    e.yawRate = THREE.MathUtils.damp(e.yawRate ?? 0, desiredRate, 6.5, dt);
    const maxStep = Math.abs(diff);
    const delta = THREE.MathUtils.clamp(e.yawRate * dt, -maxStep, maxStep);
    e.yaw = this.normalizeAngle(e.yaw + delta);
    return diff;
  }

  private selectContextualBossSkill(
    e: EnemyEntity,
    distToTarget: number,
    targetHeightAboveBoss: number,
    nearbyEnemyCount: number,
  ): BossSkillMove | null {
    if (!e.bossDef || e.bossDef.skills.length === 0) return null;
    const skills = e.bossDef.skills;
    const cooldowns = e.skillCooldowns ?? (e.skillCooldowns = {});
    const hpRatio = e.hp / Math.max(1, e.maxHp);

    let bestSkill: BossSkillMove | null = null;
    let bestScore = -Infinity;

    for (let s = 0; s < skills.length; s++) {
      const sk = skills[s];
      if ((cooldowns[sk.kind] ?? 0) > 0) continue;

      let score = 10;
      const k = sk.kind;

      // Close range & surrounded AoE preference
      if (distToTarget <= 18) {
        if (
          k === 'slam' ||
          k === 'blood_frenzy_roar' ||
          k === 'frost_nova_ring' ||
          k === 'freeze_field' ||
          k === 'earth_shatter_wave' ||
          k === 'void_vortex_pull' ||
          k === 'cleave'
        ) {
          score += 24 + nearbyEnemyCount * 5.5;
        }
      } else if (distToTarget <= 46) {
        if (
          k === 'titan_charge' ||
          k === 'void_ambush' ||
          k === 'earth_shatter_wave' ||
          k === 'chain_prison' ||
          k === 'shadow_eclipse_bind' ||
          k === 'sky_sword_rain'
        ) {
          score += 26;
        }
      } else {
        if (
          k === 'orbital_laser' ||
          k === 'meteor_barrage' ||
          k === 'chaos_meteor' ||
          k === 'sky_sword_rain' ||
          k === 'titan_charge' ||
          k === 'lightning' ||
          k === 'volley'
        ) {
          score += 32;
        }
      }

      // Anti-air skills when heroes jump/fly toward Boss Head
      if (targetHeightAboveBoss > 4.2) {
        if (
          k === 'sky_sword_rain' ||
          k === 'orbital_laser' ||
          k === 'lightning' ||
          k === 'volley' ||
          k === 'breath_cone' ||
          k === 'chaos_meteor'
        ) {
          score += 22;
        }
      }

      // Phase 2/3 Ultimates boost
      if (hpRatio < 0.65 || e.phase >= 2) {
        if (
          k === 'chaos_meteor' ||
          k === 'orbital_laser' ||
          k === 'meteor_barrage' ||
          k === 'blood_frenzy_roar' ||
          k === 'sky_sword_rain'
        ) {
          score += 14;
        }
      }

      // Strong novelty penalty so Boss rotates richly across all 8+ distinct skills
      if (e.lastSkillKind === k) score -= 68;
      if (!e.skillsUsedSet?.includes(k)) score += 26;
      score += Math.random() * 6;

      if (score > bestScore) {
        bestScore = score;
        bestSkill = sk;
      }
    }

    if (!bestSkill) {
      // Fallback: pick skill with lowest remaining cooldown
      let soonest = skills[0];
      let minCd = Infinity;
      for (let s = 0; s < skills.length; s++) {
        const cd = cooldowns[skills[s].kind] ?? 0;
        if (cd < minCd) {
          minCd = cd;
          soonest = skills[s];
        }
      }
      return soonest;
    }

    return bestSkill;
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerAlive: boolean,
    cb: EnemyCallbacks,
    cameraPos?: THREE.Vector3,
    targets?: DamageableTarget[],
    arenaRadius = 2450,
    allowBossAutoRespawn = false,
  ) {
    // Track 180-second Boss #2 spawn schedule
    this.matchElapsedSec += dt;
    if (!this.boss2Spawned) {
      this.boss2CountdownSec = Math.max(0, this.boss2CountdownSec - dt);
      if (this.boss2CountdownSec <= 0) {
        this.boss2Spawned = true;
        const b2 = this.spawnLegendaryBoss(this.boss2ScheduledId, -36, -260, false);
        cb.onSecondBossSpawn?.(b2);
      }
    }
    const dealHitToTarget = (
      targetId: string | null,
      amount: number,
      knockDir: THREE.Vector3,
      isBossAtk: boolean,
    ) => {
      if (targetId && cb.onDamageTarget) {
        cb.onDamageTarget(targetId, amount, knockDir, isBossAtk);
      } else {
        cb.onDamagePlayer(amount, knockDir, isBossAtk);
      }
    };

    const applyAoeToTargets = (
      cx: number,
      cz: number,
      rad: number,
      amount: number,
      isBossAtk: boolean,
      fallbackDirX: number,
      fallbackDirZ: number,
      pullInward = false,
    ) => {
      if (targets && targets.length > 0 && cb.onDamageTarget) {
        for (let t = 0; t < targets.length; t++) {
          const tg = targets[t];
          if (tg.dead || tg.team === 'monster') continue;
          const tdx = tg.pos.x - cx;
          const tdz = tg.pos.z - cz;
          const td = Math.hypot(tdx, tdz);
          if (td <= rad + tg.radius) {
            const len = Math.max(0.01, td);
            this.tmpVec.set(
              pullInward ? -tdx / len : tdx / len,
              0,
              pullInward ? -tdz / len : tdz / len,
            );
            cb.onDamageTarget(tg.id, amount, this.tmpVec, isBossAtk);
          }
        }
      } else if (Math.hypot(playerPos.x - cx, playerPos.z - cz) < rad) {
        this.tmpVec.set(fallbackDirX, 0, fallbackDirZ).normalize();
        cb.onDamagePlayer(amount, this.tmpVec, isBossAtk);
      }
    };

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.state === 'dead') {
        if (e.kind === 'boss') {
          // Play boss defeat collapse animation cleanly without teleporting or resurrecting automatically
          if ((e.deathAnimTimer ?? 0) > 0) {
            e.deathAnimTimer = Math.max(0, (e.deathAnimTimer ?? 0) - dt);
            e.bossRig?.updateAnimation(dt, elapsed, 'death', e.phase, 30);
            if (e.deathAnimTimer <= 0) {
              e.root.visible = false;
            }
          }
          if (allowBossAutoRespawn) {
            e.respawnTimer -= dt;
            if (e.respawnTimer <= 0) {
              const spawnX = e.spawnPos.x;
              const spawnZ = e.spawnPos.z;
              this.group.remove(e.root);
              e.bossRig?.dispose();
              this.enemies.splice(i, 1);
              i--;
              const randBoss = BOSS_DATABASE[Math.floor(Math.random() * BOSS_DATABASE.length)];
              const freshBoss = this.spawnLegendaryBoss(randBoss.id, spawnX, spawnZ, false);
              cb.onSecondBossSpawn?.(freshBoss);
            }
          }
          continue;
        }
        e.respawnTimer -= dt;
        if (e.respawnTimer <= 0) {
          this.respawnEnemy(e);
        }
        continue;
      }

      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        e.coreMat.emissiveIntensity = e.hitFlash > 0 ? 5.2 : e.phase === 3 ? 4.8 : e.phase === 2 ? 3.5 : 2.3;
      }
      if (e.slowTimer > 0) e.slowTimer -= dt;
      if ((e.evadeCooldown ?? 0) > 0) e.evadeCooldown = Math.max(0, (e.evadeCooldown ?? 0) - dt);
      if ((e.guardTimer ?? 0) > 0) e.guardTimer = Math.max(0, (e.guardTimer ?? 0) - dt);
      if ((e.guardCooldown ?? 0) > 0) e.guardCooldown = Math.max(0, (e.guardCooldown ?? 0) - dt);

      if (e.kind === 'boss') {
        e.stunTimer = 0;
        e.knockdownTimer = 0;
        e.getUpTimer = 0;
        e.bodyGroup.rotation.z = THREE.MathUtils.damp(e.bodyGroup.rotation.z, 0, 12, dt);
      } else if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        e.bodyGroup.rotation.z = Math.sin(elapsed * 28) * 0.08;
        continue;
      } else {
        e.bodyGroup.rotation.z = THREE.MathUtils.damp(e.bodyGroup.rotation.z, 0, 12, dt);
      }

      if (e.attackCooldown > 0) e.attackCooldown -= dt;
      if (e.specialCooldown > 0) e.specialCooldown -= dt;
      if ((e.fleeCooldown ?? 0) > 0) e.fleeCooldown = Math.max(0, (e.fleeCooldown ?? 0) - dt);
      if ((e.targetLockTimer ?? 0) > 0) e.targetLockTimer = Math.max(0, (e.targetLockTimer ?? 0) - dt);
      if (e.skillCooldowns) {
        for (const key in e.skillCooldowns) {
          if (e.skillCooldowns[key] > 0) {
            e.skillCooldowns[key] = Math.max(0, e.skillCooldowns[key] - dt);
          }
        }
      }
      if (e.hitReactionTimer && e.hitReactionTimer > 0) {
        e.hitReactionTimer = Math.max(0, e.hitReactionTimer - dt);
      }

      // Boss knockdown/get-up lock removed so Bosses stay relentlessly active
      if (e.kind === 'boss') {
        e.knockdownTimer = 0;
        e.getUpTimer = 0;
        const kdImm = this.bossKnockdownImmunity.get(e) ?? 0;
        if (kdImm > 0) this.bossKnockdownImmunity.set(e, Math.max(0, kdImm - dt));
      }

      // Apply knockback decay + FULL-MAP arena boundary slide
      e.pos.x += e.vel.x * dt;
      e.pos.z += e.vel.z * dt;
      e.vel.multiplyScalar(Math.exp((e.kind === 'boss' ? -5.2 : -7.5) * dt));

      const bossArenaLim = Math.max(400, arenaRadius - 24);
      const rad = Math.hypot(e.pos.x, e.pos.z);
      if (rad > bossArenaLim) {
        const nx = e.pos.x / rad;
        const nz = e.pos.z / rad;
        e.pos.x = nx * bossArenaLim;
        e.pos.z = nz * bossArenaLim;
        const vn = e.vel.x * nx + e.vel.z * nz;
        if (vn > 0) {
          e.vel.x -= 1.55 * vn * nx;
          e.vel.z -= 1.55 * vn * nz;
          if (e.kind === 'boss' && vn > 4) {
            this.vfx.spawnDebrisDust(e.pos.x, e.pos.y, e.pos.z, 3.8, 8);
          }
        }
      }

      // Target Selection with Sticky Lock Hysteresis (prevents 360° spinning when surrounded!)
      let targetPos = playerPos;
      let targetId: string | null = playerAlive ? 'player' : null;
      let hasLivingHero = playerAlive;
      let bestDist = playerAlive ? Math.hypot(playerPos.x - e.pos.x, playerPos.z - e.pos.z) : Infinity;
      let nearbyEnemyCount = 0;

      if (targets && targets.length > 0) {
        let lockedTarget: DamageableTarget | null = null;
        let lockedDist = Infinity;
        let nearestCand: DamageableTarget | null = null;
        let nearestDist = Infinity;

        for (let t = 0; t < targets.length; t++) {
          const tg = targets[t];
          if (tg.dead || tg.team === 'monster' || tg.isStealthed) continue;
          const d = Math.hypot(tg.pos.x - e.pos.x, tg.pos.z - e.pos.z);
          if (d < 22) nearbyEnemyCount++;
          if (tg.id === e.targetId) {
            lockedTarget = tg;
            lockedDist = d;
          }
          if (d < nearestDist) {
            nearestDist = d;
            nearestCand = tg;
          }
        }

        if (
          lockedTarget &&
          ((e.targetLockTimer ?? 0) > 0 || nearestDist > lockedDist * 0.42) &&
          lockedDist < e.aggroRange
        ) {
          targetPos = lockedTarget.pos;
          targetId = lockedTarget.id;
          bestDist = lockedDist;
          hasLivingHero = true;
        } else if (nearestCand) {
          targetPos = nearestCand.pos;
          targetId = nearestCand.id;
          bestDist = nearestDist;
          hasLivingHero = true;
          e.targetId = nearestCand.id;
          e.targetLockTimer = 3.8 + Math.random() * 1.6;
        }
      }

      const dx = targetPos.x - e.pos.x;
      const dz = targetPos.z - e.pos.z;
      const distToPlayer = hasLivingHero ? bestDist : 9999;
      const distToSpawn = Math.hypot(e.pos.x - e.spawnPos.x, e.pos.z - e.spawnPos.z);

      const speedMult = e.slowTimer > 0 ? 0.45 : 1.0;
      const bossMaxTurnRate = e.kind === 'boss'
        ? Math.max(0.85, Math.min(1.65, 2.2 - (e.mass ?? 1.8) * 0.28))
        : 4.8;

      if (!hasLivingHero || (e.kind !== 'boss' && distToSpawn > e.aggroRange * 3.0)) {
        e.state = 'patrol';
      }

      if (e.state === 'patrol') {
        e.bossAnimState = e.kind === 'boss' ? 'run' : 'idle';
        const patrolAngle = elapsed * (e.kind === 'boss' ? 0.25 : 0.45) + i * 1.8;
        const patrolRad = e.kind === 'boss' ? 240 : 52;
        const px = e.spawnPos.x + Math.cos(patrolAngle) * patrolRad;
        const pz = e.spawnPos.z + Math.sin(patrolAngle) * patrolRad;
        const pdx = px - e.pos.x;
        const pdz = pz - e.pos.z;
        const pd = Math.hypot(pdx, pdz);
        if (pd > 0.4) {
          const pMult = e.kind === 'boss' ? 0.9 : 0.65;
          e.pos.x += (pdx / pd) * (e.moveSpeed * pMult) * dt;
          e.pos.z += (pdz / pd) * (e.moveSpeed * pMult) * dt;
          this.steerBossYaw(e, Math.atan2(pdx, pdz), dt, bossMaxTurnRate);
        }
        if (hasLivingHero && distToPlayer < e.aggroRange) {
          e.state = 'chase';
          if (e.kind === 'boss') {
            e.bossAnimState = 'roar';
            const roarPos = e.bossRig ? e.bossRig.getHeadWorldPos(new THREE.Vector3()) : e.pos;
            cb.onBossAudio?.('awakening', e.kind, true, roarPos);
            cb.onPlaySfx('roar', roarPos);
          }
        }
      } else if (e.state === 'flee') {
        // Colossal Boss sprints/flies across the map (165-360m), then whips around for sudden counter-attack!
        e.fleeTimer = (e.fleeTimer ?? 0) - dt;
        const tx = e.fleeTargetX ?? e.pos.x;
        const tz = e.fleeTargetZ ?? e.pos.z;
        const fdx = tx - e.pos.x;
        const fdz = tz - e.pos.z;
        const fDist = Math.hypot(fdx, fdz);
        const fleeSpd = e.moveSpeed * speedMult * ENGINE_TUNING_100.bossFleeSpeedMult;

        if (fDist > 4.0) {
          const dirX = fdx / fDist;
          const dirZ = fdz / fDist;
          e.pos.x += dirX * fleeSpd * dt;
          e.pos.z += dirZ * fleeSpd * dt;
          this.steerBossYaw(e, Math.atan2(dirX, dirZ), dt, bossMaxTurnRate * 1.15);
          e.bossAnimState = e.isFlying ? 'roar' : 'run';
          if (Math.random() < 4.5 * dt) {
            this.vfx.spawnDebrisDust(e.pos.x, e.pos.y, e.pos.z, 3.8, 5);
          }
        } else if ((e.fleeWaypoints ?? 0) > 0) {
          e.fleeWaypoints = (e.fleeWaypoints ?? 1) - 1;
          const nextAng = Math.atan2(e.pos.z, e.pos.x) + (Math.random() < 0.5 ? 1.15 : -1.15);
          const nextR = Math.min(bossArenaLim * 0.78, ENGINE_TUNING_100.bossFleeMinDist + Math.random() * (ENGINE_TUNING_100.bossFleeMaxDist - ENGINE_TUNING_100.bossFleeMinDist));
          e.fleeTargetX = Math.cos(nextAng) * nextR;
          e.fleeTargetZ = Math.sin(nextAng) * nextR;
          this.vfx.spawnShockwave(e.pos.x, e.pos.y + 0.5, e.pos.z, 0xf59e0b, 1.0, 10.5, 0.4);
        }

        const pursuerClosingCounter = (e.fleeTimer ?? 0) < 2.2 && distToPlayer < 36;
        if ((e.fleeTimer ?? 0) <= 0 || pursuerClosingCounter) {
          // Turn smoothly into counter-attack!
          this.steerBossYaw(e, Math.atan2(dx, dz), dt, bossMaxTurnRate * 2.2);
          e.counterReady = false;
          e.pendingTarget.copy(targetPos);
          const chosen = this.selectContextualBossSkill(e, distToPlayer, targetPos.y - e.pos.y, nearbyEnemyCount);
          e.pendingSkill = chosen ? chosen.kind : 'titan_charge';
          e.pendingSkillMeta = chosen ?? e.bossDef?.skills[0];
          if (e.pendingSkillMeta) {
            e.lastSkillKind = e.pendingSkillMeta.kind;
            if (e.skillsUsedSet && !e.skillsUsedSet.includes(e.pendingSkillMeta.kind)) {
              e.skillsUsedSet.push(e.pendingSkillMeta.kind);
            }
          }
          e.state = 'windup';
          e.stateTimer = 0.34;
          e.attackCooldown = 0.25;
          e.bossAnimState = 'heavy_attack';
          this.vfx.spawnShockwave(e.pos.x, e.pos.y + 1.0, e.pos.z, 0xe11d48, 1.2, 14, 0.45);
          this.vfx.spawnAfterimage(e.pos.x, e.pos.y, e.pos.z, e.yaw, 0xe11d48);
          const roarPos = e.bossRig ? e.bossRig.getHeadWorldPos(new THREE.Vector3()) : e.pos;
          cb.onBossAudio?.('charge', e.kind, true, roarPos);
          cb.onPlaySfx('pillar', e.pos);
          cb.onPlaySfx('explosion', e.pos);
        }
      } else if (e.state === 'chase') {
        let yawDelta = 0;
        const turnGuardDist = e.kind === 'boss' ? Math.max(6.8, e.radius * 1.15) : 2.4;
        if (distToPlayer > turnGuardDist) {
          yawDelta = this.steerBossYaw(e, Math.atan2(dx, dz), dt, bossMaxTurnRate);
        } else {
          e.yawRate = (e.yawRate ?? 0) * Math.exp(-12 * dt);
        }

        const aiProf = e.kind === 'boss' && e.bossDef ? BOSS_AI_PROFILES[e.bossDef.aiArchetype] : null;
        const targetAirborneHeight = targetPos.y - this.terrain.getHeightAt(targetPos.x, targetPos.z);

        // Short tactical reposition dash (24-42m) instead of fleeing 190m off-screen so Boss stays in the thick of combat
        if (
          e.kind === 'boss' &&
          (e.fleeCooldown ?? 0) <= 0 &&
          hasLivingHero &&
          (nearbyEnemyCount >= 14 || (e.hp < e.maxHp * 0.35 && distToPlayer < 18))
        ) {
          const awayAng = Math.atan2(-dz, -dx) + (Math.random() - 0.5) * 1.1;
          const fleeDist = 24 + Math.random() * 18;
          let fx = e.pos.x + Math.cos(awayAng) * fleeDist;
          let fz = e.pos.z + Math.sin(awayAng) * fleeDist;
          const fRad = Math.hypot(fx, fz);
          if (fRad > bossArenaLim * 0.8) {
            const scaleBack = (bossArenaLim * 0.78) / fRad;
            fx *= scaleBack;
            fz *= scaleBack;
          }
          e.fleeTargetX = fx;
          e.fleeTargetZ = fz;
          e.fleeWaypoints = 0;
          e.fleeTimer = 1.05 + Math.random() * 0.45;
          e.fleeCooldown = 24.0 + Math.random() * 8.0;
          e.counterReady = true;
          e.state = 'flee';
          e.bossAnimState = e.isFlying ? 'roar' : 'run';
          if (e.canFly && Math.random() < 0.5) {
            e.isFlying = true;
            e.velY = Math.max(e.velY ?? 0, 12.0);
          }
          this.vfx.spawnShockwave(e.pos.x, e.pos.y + 0.8, e.pos.z, 0xf59e0b, 1.0, 10, 0.36);
          cb.onPlaySfx('pillar', e.pos);
        } else {

        // Archetype-based Flight Toggle without pointless sudden drops
        if (e.kind === 'boss' && e.canFly) {
          const shouldFly = targetAirborneHeight > 5.0 || (distToPlayer > 52 && aiProf && aiProf.aggression > 0.78);
          if (shouldFly && !e.isFlying) {
            e.isFlying = true;
            e.velY = Math.max(e.velY ?? 0, 14.0);
            this.vfx.spawnShockwave(e.pos.x, e.pos.y + 1, e.pos.z, 0x38bdf8, 0.8, 8.5, 0.4);
            cb.onPlaySfx('pillar', e.pos);
            cb.onPlaySfx('explosion', e.pos);
          } else if (!shouldFly && e.isFlying && targetAirborneHeight < 2.0 && distToPlayer < 14 && (e.hitFlash > 0 || Math.random() < 0.25 * dt)) {
            e.isFlying = false;
          }
        }

        // Archetype-based Tactical Sidestep / Evasion Dash
        if (
          e.kind === 'boss' &&
          aiProf &&
          (e.evadeCooldown ?? 0) <= 0 &&
          distToPlayer < 14 &&
          (e.hitFlash > 0 || Math.random() < aiProf.strafeTendency * 0.45 * dt)
        ) {
          e.evadeCooldown = Math.max(2.6, 5.2 - aiProf.strafeTendency * 2.0);
          const evadeSign = Math.random() < 0.5 ? 1 : -1;
          const len = Math.max(0.01, distToPlayer);
          const sx = (-dz / len) * evadeSign;
          const sz = (dx / len) * evadeSign;
          e.vel.x += sx * 32;
          e.vel.z += sz * 32;
          e.velY = Math.max(e.velY ?? 0, e.canFly ? 9.5 : 6.0);
          e.bossAnimState = 'takeoff';
          this.vfx.spawnAfterimage(e.pos.x, e.pos.y, e.pos.z, e.yaw, 0x38bdf8);
        }

        e.bossAnimState =
          e.isFlying
            ? 'roar'
            : Math.abs(yawDelta) > 0.65 && Math.abs(e.yawRate ?? 0) > 1.0
              ? 'turn'
              : e.phase >= 2 || distToPlayer > 11
                ? 'run'
                : 'walk';

        // Contextual 8-10 Skill Selector (fast relentless cadence balanced for 2 simultaneous giant Bosses)
        const minSkillCd = aiProf ? Math.max(1.9, aiProf.minSkillIntervalSec * 0.72) : 2.35;
        if (e.kind === 'boss' && e.bossDef && e.specialCooldown <= 0 && distToPlayer < 130) {
          const chosen = this.selectContextualBossSkill(
            e,
            distToPlayer,
            targetPos.y - e.pos.y,
            nearbyEnemyCount,
          );
          if (chosen) {
            e.pendingSkill = chosen.kind;
            e.pendingSkillMeta = chosen;
            e.lastSkillKind = chosen.kind;
            if (!e.skillCooldowns) e.skillCooldowns = {};
            e.skillCooldowns[chosen.kind] = Math.max(3.6, chosen.cooldownSec * (e.phase === 3 ? 0.72 : 0.9));
            if (e.skillsUsedSet && !e.skillsUsedSet.includes(chosen.kind)) {
              e.skillsUsedSet.push(chosen.kind);
            }
            e.pendingTarget.copy(targetPos);
            e.state = 'windup';
            e.stateTimer = Math.max(0.36, chosen.windupSec * (e.phase === 3 ? 0.72 : 0.88));
            e.specialCooldown = Math.max(
              minSkillCd,
              chosen.cooldownSec * (e.phase === 3 ? 0.65 : e.phase === 2 ? 0.78 : 0.90),
            );
            e.bossAnimState = e.phase === 3 ? 'roar' : 'skill_cast';
            const castOrigin = e.bossRig
              ? e.phase === 3
                ? e.bossRig.getHeadWorldPos(new THREE.Vector3())
                : new THREE.Vector3(e.pos.x, e.pos.y + Math.max(2.6, e.bossRig.headHeightLocal * 0.65), e.pos.z)
              : e.pos;
            cb.onBossAudio?.('charge', e.kind, true, castOrigin);

            if (
              chosen.kind === 'slam' ||
              chosen.kind === 'freeze_field' ||
              chosen.kind === 'frost_nova_ring' ||
              chosen.kind === 'blood_frenzy_roar'
            ) {
              this.vfx.spawnTelegraph(e.pos.x, e.pos.y, e.pos.z, chosen.radius, e.stateTimer, chosen.colorHex);
              cb.onPlaySfx('pillar', e.pos);
              cb.onPlaySfx('explosion', e.pos);
            } else if (
              chosen.kind === 'lightning' ||
              chosen.kind === 'chaos_meteor' ||
              chosen.kind === 'meteor_barrage' ||
              chosen.kind === 'void_vortex_pull' ||
              chosen.kind === 'orbital_laser' ||
              chosen.kind === 'sky_sword_rain' ||
              chosen.kind === 'chain_prison' ||
              chosen.kind === 'shadow_eclipse_bind'
            ) {
              this.vfx.spawnTelegraph(targetPos.x, targetPos.y, targetPos.z, chosen.radius * 0.72, e.stateTimer, chosen.colorHex);
            }
          }
        } else if (distToPlayer <= e.attackRange && Math.abs(targetPos.y - e.pos.y) < 36.0) {
          if (e.attackCooldown <= 0) {
            e.state = 'windup';
            e.stateTimer = e.kind === 'wolf' ? 0.30 : e.kind === 'boss' ? 0.34 : 0.42;
            e.pendingSkill = 'cleave';
            e.pendingSkillMeta = undefined;
            e.pendingTarget.copy(targetPos);
            e.bossAnimState = e.phase >= 2 ? 'heavy_attack' : 'attack';
            const atkOrigin = e.bossRig
              ? new THREE.Vector3(e.pos.x, e.pos.y + Math.max(2.4, e.bossRig.headHeightLocal * 0.6), e.pos.z)
              : new THREE.Vector3(e.pos.x, e.pos.y + Math.max(0.9, e.radius * 0.7), e.pos.z);
            cb.onBossAudio?.('attack', e.kind, e.kind === 'boss', atkOrigin);
          } else if (e.kind === 'boss' && distToPlayer > 4.5) {
            // Smooth, wide-cadence tactical flank while waiting for melee swing (no rapid flip-spinning!)
            const strafeSign = ((Math.floor(elapsed * 0.32) + i) % 2 === 0) ? 1 : -1;
            const len = Math.max(0.01, distToPlayer);
            const sx = (-dz / len) * strafeSign;
            const sz = (dx / len) * strafeSign;
            const strafeSpd = e.moveSpeed * speedMult * (aiProf ? 0.48 + aiProf.strafeTendency * 0.32 : 0.55);
            e.pos.x += sx * strafeSpd * dt;
            e.pos.z += sz * strafeSpd * dt;
            e.bossAnimState = 'run';
          }
        } else {
          // Active High-Speed Pursuit (Sprint / Rush / Leap / Aerial Flight)
          const aggroBoost = aiProf ? 1.15 + aiProf.aggression * 0.42 : 1.38;
          const spd = e.moveSpeed * speedMult * (e.kind === 'boss' ? aggroBoost : 1.08);
          const dirX = dx / Math.max(0.01, distToPlayer);
          const dirZ = dz / Math.max(0.01, distToPlayer);
          e.pos.x += dirX * spd * dt;
          e.pos.z += dirZ * spd * dt;

          // Match flying altitude toward target if airborne Boss
          if (e.isFlying) {
            const desiredY = Math.max(this.terrain.getHeightAt(e.pos.x, e.pos.z) + 4.5, targetPos.y + 1.5);
            e.pos.y = THREE.MathUtils.damp(e.pos.y, desiredY, 4.8, dt);
            e.velY = 0;
          }

          // Colossal Boss leap pursuit when closing mid/long range or intercepting airborne heroes
          const bossGrounded = (e.velY ?? 0) <= 0.1 && e.pos.y <= this.terrain.getHeightAt(e.pos.x, e.pos.z) + 0.25;
          if (
            e.kind === 'boss' &&
            !e.isFlying &&
            bossGrounded &&
            (distToPlayer > 11 || targetPos.y - e.pos.y > 4) &&
            Math.random() < (aiProf ? aiProf.aggression * 2.1 : 1.85) * dt
          ) {
            e.velY = 16.0;
            e.vel.x += dirX * 16;
            e.vel.z += dirZ * 16;
            e.bossAnimState = 'takeoff';
            this.vfx.spawnShockwave(e.pos.x, e.pos.y, e.pos.z, 0xf59e0b, 1.0, 9.5, 0.45);
            cb.onPlaySfx('pillar', e.pos);
            cb.onPlaySfx('explosion', e.pos);
          }
        }
        }
      } else if (e.state === 'windup') {
        e.stateTimer -= dt;
        const windupTurnGuard = e.kind === 'boss' ? Math.max(6.8, e.radius * 1.15) : 2.4;
        if (distToPlayer > windupTurnGuard) {
          this.steerBossYaw(e, Math.atan2(dx, dz), dt, bossMaxTurnRate * 1.25);
        }
        // Colossal Boss surges forward even during windup so heroes can't effortlessly kite it
        if (e.kind === 'boss' && distToPlayer > 5.2) {
          const dirX = dx / Math.max(0.01, distToPlayer);
          const dirZ = dz / Math.max(0.01, distToPlayer);
          e.pos.x += dirX * e.moveSpeed * 0.85 * dt;
          e.pos.z += dirZ * e.moveSpeed * 0.85 * dt;
        }
        if (e.weaponPivot) {
          e.weaponPivot.rotation.x = THREE.MathUtils.damp(e.weaponPivot.rotation.x, -1.35, 10, dt);
        }
        if (e.stateTimer <= 0) {
          e.state = 'attack';
          e.stateTimer = 0.28;
          if (e.kind === 'boss') {
            e.bossAnimState = e.pendingSkill && e.pendingSkill !== 'cleave' ? 'skill_cast' : 'heavy_attack';
          }
          const phaseDmgMult = e.bossDef ? e.bossDef.phases[e.phase - 1].damageMultiplier : 1.0;
          const skMult = e.pendingSkillMeta?.damageMult ?? 1.0;
          const skColor = e.pendingSkillMeta?.colorHex ?? (e.kind === 'boss' ? 0xff5722 : 0xa855f7);
          const dmg = Math.round(e.attackDamage * phaseDmgMult * skMult);
          const rad = e.pendingSkillMeta?.radius ?? 10.5;

          if (e.kind === 'wraith' || e.pendingSkill === 'volley' || e.pendingSkill === 'breath_cone') {
            const count = e.pendingSkill === 'breath_cone' ? 5 : e.kind === 'boss' ? 4 : 1;
            const headPos = e.bossRig
              ? e.bossRig.getHeadWorldPos(new THREE.Vector3())
              : new THREE.Vector3(e.pos.x, e.pos.y + (e.kind === 'boss' ? 5.6 : 1.6), e.pos.z);
            cb.onBossAudio?.('special', e.kind, e.kind === 'boss', headPos);
            for (let k = 0; k < count; k++) {
              const spread = (k - (count - 1) / 2) * (e.pendingSkill === 'breath_cone' ? 0.22 : 0.26);
              const ang = e.yaw + spread;
              this.vfx.spawnProjectile(
                e.pos.x,
                e.pos.y + (e.kind === 'boss' ? 5.6 : 1.6),
                e.pos.z,
                Math.sin(ang) * 20,
                0,
                Math.cos(ang) * 20,
                skColor,
                dmg * 0.65,
                true,
                e.id,
                'monster',
                e.kind === 'boss' ? 14.0 : 3.5,
              );
            }
          } else if (e.pendingSkill === 'slam' || e.pendingSkill === 'freeze_field') {
            this.vfx.spawnShockwave(e.pos.x, e.pos.y, e.pos.z, skColor, 1.4, rad, 0.65);
            this.vfx.spawnGroundCrack(e.pos.x, e.pos.y, e.pos.z, rad * 0.85, true);
            this.vfx.spawnDebrisDust(e.pos.x, e.pos.y, e.pos.z, 6.5, 16);
            this.vfx.spawnBurst(e.pos.x, e.pos.y + 1.0, e.pos.z, skColor, 30, 10, 1.5);
            cb.onBossAudio?.(e.phase >= 2 ? 'ultimate' : 'special', e.kind, true, e.pos);
            cb.onPlaySfx('explosion', e.pos);
            cb.onPlaySfx(e.pendingSkill === 'freeze_field' ? 'frost' : 'flame', e.pos);
            applyAoeToTargets(e.pos.x, e.pos.z, rad, dmg, e.kind === 'boss', dx, dz);
          } else if (e.pendingSkill === 'lightning' || e.pendingSkill === 'chaos_meteor') {
            const tx = e.pendingTarget.x;
            const tz = e.pendingTarget.z;
            const ty = this.terrain.getHeightAt(tx, tz);
            const hitRad = rad * 0.72;
            this.vfx.spawnLightningBolt(tx, ty, tz, skColor);
            this.vfx.spawnShockwave(tx, ty, tz, skColor, 0.6, hitRad, 0.48);
            this.vfx.spawnBurst(tx, ty + 1.2, tz, skColor, 26, 9, 1.4);
            cb.onBossAudio?.('ultimate', e.kind, true, e.pendingTarget);
            cb.onPlaySfx('storm', e.pendingTarget);
            applyAoeToTargets(tx, tz, hitRad, dmg, e.kind === 'boss', targetPos.x - tx, targetPos.z - tz);
          } else if (e.pendingSkill === 'void_ambush') {
            // High-speed physical shadow lunge (NO Xuyên Không / NO position teleport)
            const lungeDirX = dx / Math.max(0.01, distToPlayer);
            const lungeDirZ = dz / Math.max(0.01, distToPlayer);
            e.vel.x = lungeDirX * 36;
            e.vel.z = lungeDirZ * 36;
            e.velY = 10.5;
            this.vfx.spawnShockwave(e.pos.x, e.pos.y, e.pos.z, skColor, 1.0, 9.0, 0.45);
            this.vfx.spawnBeamStreak(e.pos.x, e.pos.y + 3.2, e.pos.z, targetPos.x, targetPos.y + 1.5, targetPos.z, skColor, 1.4, 0.35);
            cb.onBossAudio?.('special', e.kind, true, e.pos);
            applyAoeToTargets(e.pos.x, e.pos.z, rad + 3.0, dmg, e.kind === 'boss', lungeDirX, lungeDirZ);
          } else if (e.pendingSkill === 'clone_summon') {
            this.vfx.spawnBurst(e.pos.x, e.pos.y + 3.6, e.pos.z, skColor, 28, 9, 1.3);
            cb.onBossAudio?.('special', e.kind, true, e.pos);
            let revived = 0;
            for (const other of this.enemies) {
              if (other.kind === 'wraith' && other.state === 'dead' && revived < 2) {
                other.spawnPos.set(e.pos.x + (revived === 0 ? -6 : 6), e.pos.y, e.pos.z + 5);
                this.respawnEnemy(other);
                revived++;
              }
            }
          } else if (e.pendingSkill === 'meteor_barrage') {
            // NEW SKILL 1: 5 cascading meteor strikes toward & around target
            cb.onBossAudio?.('ultimate', e.kind, true, e.pendingTarget);
            cb.onPlaySfx('explosion', e.pendingTarget);
            for (let m = 0; m < 3; m++) {
              const ang = (m / 3) * Math.PI * 2;
              const mx = e.pendingTarget.x + (m === 0 ? 0 : Math.cos(ang) * 5.8);
              const mz = e.pendingTarget.z + (m === 0 ? 0 : Math.sin(ang) * 5.8);
              const my = this.terrain.getHeightAt(mx, mz);
              this.vfx.spawnLightningBolt(mx, my, mz, skColor);
              this.vfx.spawnGroundCrack(mx, my, mz, 6.2, true);
              this.vfx.spawnBurst(mx, my + 1.5, mz, skColor, 14, 9.5, 1.4);
              applyAoeToTargets(mx, mz, 6.8, dmg, e.kind === 'boss', targetPos.x - mx, targetPos.z - mz);
            }
          } else if (e.pendingSkill === 'void_vortex_pull') {
            // NEW SKILL 2: Swirling gravity vortex + inward burst
            const tx = e.pendingTarget.x;
            const tz = e.pendingTarget.z;
            const ty = this.terrain.getHeightAt(tx, tz);
            this.vfx.spawnVortex(tx, ty, tz, skColor, rad * 0.55, 14, 1.15);
            this.vfx.spawnTimeFreezeDome(tx, ty, tz, rad * 0.72);
            this.vfx.spawnShockwave(tx, ty, tz, skColor, rad * 0.9, 1.2, 0.55);
            cb.onBossAudio?.('special', e.kind, true, e.pendingTarget);
            cb.onPlaySfx('storm', e.pendingTarget);
            applyAoeToTargets(tx, tz, rad * 0.85, dmg, e.kind === 'boss', tx - targetPos.x, tz - targetPos.z, true);
          } else if (e.pendingSkill === 'earth_shatter_wave') {
            // NEW SKILL 3: 3 diverging seismic fissure waves
            cb.onBossAudio?.('special', e.kind, true, e.pos);
            cb.onPlaySfx('pillar', e.pos);
            cb.onPlaySfx('explosion', e.pos);
            for (let f = -1; f <= 1; f++) {
              const ang = e.yaw + f * 0.34;
              const rx = e.pos.x + Math.sin(ang) * (rad * 0.65);
              const rz = e.pos.z + Math.cos(ang) * (rad * 0.65);
              const ry = this.terrain.getHeightAt(rx, rz);
              this.vfx.spawnGroundCrack(rx, ry, rz, 6.2, true);
              this.vfx.spawnDebrisDust(rx, ry, rz, 5.0, 12);
              this.vfx.spawnProjectile(
                e.pos.x,
                e.pos.y + 1.8,
                e.pos.z,
                Math.sin(ang) * 24,
                0,
                Math.cos(ang) * 24,
                skColor,
                dmg * 0.72,
                true,
                e.id,
                'monster',
                e.kind === 'boss' ? 14.0 : 3.5,
              );
            }
          } else if (e.pendingSkill === 'chain_prison') {
            // NEW SKILL 4: Energy cage chains & magic ring around target
            const tx = e.pendingTarget.x;
            const tz = e.pendingTarget.z;
            const ty = this.terrain.getHeightAt(tx, tz);
            this.vfx.spawnMagicCircle(tx, ty, tz, skColor, rad * 0.75, 1.35);
            for (let k = 0; k < 4; k++) {
              const a1 = (k / 4) * Math.PI * 2;
              const a2 = ((k + 1) / 4) * Math.PI * 2;
              this.vfx.spawnBeamStreak(
                tx + Math.cos(a1) * 4.5, ty + 1.4, tz + Math.sin(a1) * 4.5,
                tx + Math.cos(a2) * 4.5, ty + 1.4, tz + Math.sin(a2) * 4.5,
                skColor, 1.2, 0.55,
              );
            }
            cb.onBossAudio?.('special', e.kind, true, e.pendingTarget);
            applyAoeToTargets(tx, tz, rad * 0.7, dmg, e.kind === 'boss', dx, dz);
          } else if (e.pendingSkill === 'orbital_laser') {
            // NEW SKILL 5: Sky-to-ground colossal beam pillar
            const tx = e.pendingTarget.x;
            const tz = e.pendingTarget.z;
            const ty = this.terrain.getHeightAt(tx, tz);
            this.vfx.spawnElementalPillar(tx, ty, tz, skColor, 3.2, 26, 0.95);
            this.vfx.spawnEnergyDome(tx, ty, tz, skColor, rad * 0.8, 0.7);
            this.vfx.spawnLightFlash(tx, ty + 3.5, tz, skColor, 12, 26, 0.45);
            cb.onBossAudio?.('ultimate', e.kind, true, e.pendingTarget);
            cb.onPlaySfx('thunder', e.pendingTarget);
            applyAoeToTargets(tx, tz, rad * 0.78, dmg, e.kind === 'boss', targetPos.x - tx, targetPos.z - tz);
          } else if (e.pendingSkill === 'titan_charge') {
            // NEW SKILL 6: Massive unstoppable Boss bull/dragon rush
            const dirX = dx / Math.max(0.01, distToPlayer);
            const dirZ = dz / Math.max(0.01, distToPlayer);
            e.vel.x = dirX * 42;
            e.vel.z = dirZ * 42;
            this.vfx.spawnShockwave(e.pos.x, e.pos.y, e.pos.z, skColor, 1.2, 9.5, 0.52);
            this.vfx.spawnDebrisDust(e.pos.x, e.pos.y, e.pos.z, 6.0, 14);
            cb.onBossAudio?.('attack', e.kind, true, e.pos);
            cb.onPlaySfx('roar', e.pos);
            applyAoeToTargets(e.pos.x, e.pos.z, e.attackRange + 5.0, dmg, e.kind === 'boss', dirX, dirZ);
          } else if (e.pendingSkill === 'frost_nova_ring') {
            // NEW SKILL 7: Double expanding frost rings
            this.vfx.spawnShockwave(e.pos.x, e.pos.y, e.pos.z, 0x7dd3fc, 1.2, rad, 0.65);
            this.vfx.spawnShockwave(e.pos.x, e.pos.y + 0.5, e.pos.z, skColor, 2.0, rad * 0.72, 0.52);
            this.vfx.spawnTimeFreezeDome(e.pos.x, e.pos.y, e.pos.z, rad * 0.75);
            cb.onBossAudio?.('special', e.kind, true, e.pos);
            cb.onPlaySfx('frost', e.pos);
            applyAoeToTargets(e.pos.x, e.pos.z, rad * 0.92, dmg, e.kind === 'boss', dx, dz);
          } else if (e.pendingSkill === 'blood_frenzy_roar') {
            // NEW SKILL 8: Sonic shockwave + Boss temporary rage boost
            this.vfx.spawnEnergyDome(e.pos.x, e.pos.y, e.pos.z, skColor, rad * 0.9, 0.75);
            this.vfx.spawnShockwave(e.pos.x, e.pos.y, e.pos.z, skColor, 1.5, rad, 0.6);
            e.attackCooldown = Math.max(0.25, e.attackCooldown * 0.6);
            cb.onBossAudio?.('awakening', e.kind, true, e.pos);
            cb.onPlaySfx('roar', e.pos);
            applyAoeToTargets(e.pos.x, e.pos.z, rad * 0.95, dmg, e.kind === 'boss', dx, dz);
          } else if (e.pendingSkill === 'sky_sword_rain') {
            // NEW SKILL 9: Rain of giant spirit blades over broad arena
            const tx = e.pendingTarget.x;
            const tz = e.pendingTarget.z;
            const ty = this.terrain.getHeightAt(tx, tz);
            this.vfx.spawnOrbitingSwordVolley(tx, ty, tz, skColor, 8, rad * 0.65);
            this.vfx.spawnMagicCircle(tx, ty, tz, skColor, rad * 0.9, 1.15);
            this.vfx.spawnGroundCrack(tx, ty, tz, rad * 0.7, false);
            cb.onBossAudio?.('ultimate', e.kind, true, e.pendingTarget);
            cb.onPlaySfx('swing', e.pendingTarget);
            applyAoeToTargets(tx, tz, rad * 0.85, dmg, e.kind === 'boss', targetPos.x - tx, targetPos.z - tz);
          } else if (e.pendingSkill === 'shadow_eclipse_bind') {
            // NEW SKILL 10: Dark eclipse orb fan + void dome
            this.vfx.spawnEnergyDome(e.pos.x, e.pos.y, e.pos.z, skColor, rad * 0.65, 0.7);
            cb.onBossAudio?.('special', e.kind, true, e.pos);
            for (let k = 0; k < 6; k++) {
              const ang = e.yaw + (k - 2.5) * 0.25;
              this.vfx.spawnProjectile(
                e.pos.x,
                e.pos.y + 4.8,
                e.pos.z,
                Math.sin(ang) * 20,
                -0.6,
                Math.cos(ang) * 20,
                skColor,
                dmg * 0.55,
                true,
                e.id,
                'monster',
                e.kind === 'boss' ? 14.0 : 3.5,
              );
            }
          } else {
            if (e.kind === 'boss') {
              const bossTilts = [0.18, -1.18, 1.18, 0.68, -0.72, Math.PI * 0.45];
              const swingIdx = Math.floor(elapsed * 2.5 + i);
              const tiltZ = bossTilts[swingIdx % bossTilts.length];
              this.vfx.spawnSlashArc(
                e.pos.x + Math.sin(e.yaw) * 4.5,
                e.pos.y + Math.max(2.5, Math.min(18, targetPos.y - e.pos.y + 1.5)),
                e.pos.z + Math.cos(e.yaw) * 4.5,
                e.yaw,
                tiltZ,
                skColor,
                2.8,
                10.2,
                26,
                0.32,
              );
              if (e.phase >= 2 && swingIdx % 2 === 0) {
                this.vfx.spawnShockwave(e.pos.x + Math.sin(e.yaw) * 5.0, e.pos.y + 0.5, e.pos.z + Math.cos(e.yaw) * 5.0, skColor, 1.5, 11.5, 0.34);
              }
            }
            if (distToPlayer <= e.attackRange + 5.0) {
              this.tmpVec.set(dx, 0, dz).normalize();
              dealHitToTarget(targetId, dmg, this.tmpVec, e.kind === 'boss');
              if (e.kind === 'boss') {
                applyAoeToTargets(e.pos.x + Math.sin(e.yaw) * 5.0, e.pos.z + Math.cos(e.yaw) * 5.0, Math.max(12, e.attackRange * 0.95), Math.round(dmg * 0.8), true, dx, dz);
              }
            }
          }
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.weaponPivot) {
          e.weaponPivot.rotation.x = THREE.MathUtils.damp(e.weaponPivot.rotation.x, 0.9, 18, dt);
        }
        if (e.stateTimer <= 0) {
          e.state = 'recover';
          e.stateTimer = e.kind === 'boss' ? 0.24 : 0.34;
          e.attackCooldown = e.kind === 'wolf' ? 0.85 : e.kind === 'boss' ? (e.phase === 3 ? 0.58 : 0.74) : 1.2;
        }
      } else if (e.state === 'recover') {
        e.stateTimer -= dt;
        if (e.weaponPivot) {
          e.weaponPivot.rotation.x = THREE.MathUtils.damp(e.weaponPivot.rotation.x, 0, 8, dt);
        }
        if (e.stateTimer <= 0) {
          e.state = 'chase';
        }
      }

      // Grounding, Aerial Flight, Airborne Launch Integration & Walk/Wing Procedural Animation
      const groundY = this.terrain.getHeightAt(e.pos.x, e.pos.z);
      if (e.isFlying) {
        // Flight handles altitude dynamically (don't pull flying Boss down with ground gravity)
        if (e.pos.y < groundY + 1.5) e.pos.y = groundY + 1.5;
      } else if ((e.velY ?? 0) > 0 || e.pos.y > groundY + 0.05) {
        e.velY = (e.velY ?? 0) - 28 * dt;
        e.pos.y += e.velY * dt;
        if (e.pos.y <= groundY) {
          const impactVy = e.velY;
          e.pos.y = groundY;
          e.velY = 0;
          if (impactVy < -4.0) {
            this.vfx.spawnDebrisDust(e.pos.x, groundY, e.pos.z, e.kind === 'boss' ? 4.8 : 2.4, e.kind === 'boss' ? 12 : 6);
            if (e.kind === 'boss') {
              this.vfx.spawnShockwave(e.pos.x, groundY, e.pos.z, 0x94a3b8, 0.7, 7.2, 0.42);
              cb.onBossAudio?.('movement', e.kind, true, e.pos);
              cb.onPlaySfx(impactVy < -12 ? 'dive' : 'pillar', e.pos);
            }
          }
        }
      } else {
        e.pos.y = groundY;
        e.velY = 0;
      }

      if (e.kind === 'boss' && (e.knockdownTimer ?? 0) <= 0 && (e.getUpTimer ?? 0) <= 0 && e.hitReactionTimer && e.hitReactionTimer > 0 && e.state !== 'windup') {
        e.bossAnimState = e.pos.y > groundY + 0.35 ? 'knockback' : 'hit_reaction';
      }

      e.root.position.copy(e.pos);
      e.root.rotation.y = e.yaw;

      if (e.kind === 'boss' && e.bossRig) {
        const camDist = cameraPos ? e.pos.distanceTo(cameraPos) : distToPlayer;
        e.bossRig.updateAnimation(dt, elapsed, e.bossAnimState || 'idle', e.phase, camDist, (strength) => {
          if (camDist < 70) {
            this.vfx.spawnDebrisDust(e.pos.x, e.pos.y, e.pos.z, 2.2 * strength, 4);
          }
          if (camDist < 120) {
            cb.onBossAudio?.('movement', e.kind, true, e.pos);
          }
        });
      } else {
        const moving = e.state === 'patrol' || e.state === 'chase' || e.state === 'flee';
        const walkSwing = moving ? Math.sin(elapsed * (e.kind === 'wolf' ? 12 : 6.5)) * 0.55 : 0;

        if (e.kind === 'wraith') {
          e.bodyGroup.position.y = 0.25 + Math.sin(elapsed * 3.2 + i) * 0.16;
        } else if (e.limbs.length >= 4) {
          e.limbs[0].rotation.x = walkSwing;
          e.limbs[1].rotation.x = -walkSwing;
          if (e.kind === 'wolf') {
            e.limbs[2].rotation.x = -walkSwing;
            e.limbs[3].rotation.x = walkSwing;
          } else {
            e.limbs[2].rotation.x = -walkSwing * 0.65;
            if (!e.weaponPivot) e.limbs[3].rotation.x = walkSwing * 0.65;
          }
        }
      }
    }
  }

  public dispose() {
    this.enemies.forEach((e) => e.bossRig?.dispose());
    this.geosToDispose.forEach((g) => g.dispose());
    this.matsToDispose.forEach((m) => m.dispose());
  }
}
