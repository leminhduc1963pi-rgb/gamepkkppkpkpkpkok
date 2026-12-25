import * as THREE from 'three';
import { BossAudioStage } from './AudioTypes';
import { DamageableTarget, FactionTeam } from './CombatSystem';
import { SolidObstacle } from './environment';
import { SkillEffectType } from './SkillDatabase';
import { TerrainSystem, WATER_LEVEL } from './terrain';
import { ProceduralTextureSet } from './textures';
import { AudioKind } from './types_bridge';
import { ENGINE_TUNING_100 } from './UpgradeCatalog100';
import { VfxSystem } from './vfx';

export type InvasionMonsterKind =
  | 'goblin'
  | 'skeleton'
  | 'dark_knight'
  | 'demon'
  | 'dragon'
  | 'shadow_beast'
  | 'stone_golem'
  | 'fire_monster'
  | 'ice_monster'
  | 'ancient_boss';

export type MonsterState =
  | 'falling'
  | 'standing_up'
  | 'hunt'
  | 'flee'
  | 'windup'
  | 'attack'
  | 'cast_skill'
  | 'dead';

export interface InvasionMonster {
  id: string;
  kind: InvasionMonsterKind;
  name: string;
  isBoss: boolean;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  limbs: THREE.Object3D[];
  wings?: [THREE.Object3D, THREE.Object3D];
  coreMat: THREE.MeshStandardMaterial;

  pos: THREE.Vector3;
  vel: THREE.Vector3;
  velY: number;
  yaw: number;
  radius: number;

  hp: number;
  maxHp: number;
  attackDamage: number;
  moveSpeed: number;
  attackRange: number;

  state: MonsterState;
  stateTimer: number;
  attackCooldown: number;
  specialCooldown: number;
  hitFlash: number;
  stunTimer: number;
  slowTimer: number;
  deathFadeTimer: number;
  xpReward: number;
  goldReward: number;
  skyWhistlePlayed?: boolean;
  skillCursor?: number;
  pendingBossSkill?: 'shockwave_slam' | 'meteor_storm' | 'inferno_barrage' | 'abyssal_vortex' | 'leap_crash' | 'frost_lightning_ring';
  fleeTimer?: number;
  fleeCooldown?: number;
  fleeTargetX?: number;
  fleeTargetZ?: number;
}

interface MonsterSpec {
  kind: InvasionMonsterKind;
  name: string;
  isBoss: boolean;
  hp: number;
  atk: number;
  speed: number;
  range: number;
  radius: number;
  primaryHex: number;
  accentHex: number;
  glowHex: number;
  scale: number;
  xp: number;
  gold: number;
}

export const MONSTER_SPECS: MonsterSpec[] = [
  { kind: 'goblin', name: 'Goblin Đột Kích Khổng Lồ', isBoss: false, hp: 420_000_000, atk: 32_000_000, speed: 23.0, range: 3.8, radius: 1.5, primaryHex: 0x3f6212, accentHex: 0x78350f, glowHex: 0xfacc15, scale: 2.1, xp: 400, gold: 250 },
  { kind: 'skeleton', name: 'Chiến Binh Xương Khổng Lồ', isBoss: false, hp: 580_000_000, atk: 38_000_000, speed: 21.0, range: 4.2, radius: 1.65, primaryHex: 0xe2e8f0, accentHex: 0x475569, glowHex: 0x38bdf8, scale: 2.3, xp: 550, gold: 320 },
  { kind: 'dark_knight', name: 'Kỵ Sĩ Hắc Ám Khổng Lồ', isBoss: false, hp: 960_000_000, atk: 52_000_000, speed: 22.0, range: 4.8, radius: 1.9, primaryHex: 0x1e1b2e, accentHex: 0x7f1d1d, glowHex: 0xef4444, scale: 2.55, xp: 850, gold: 550 },
  { kind: 'demon', name: 'Ác Quỷ Địa Ngục Khổng Lồ', isBoss: false, hp: 1_120_000_000, atk: 58_000_000, speed: 24.5, range: 5.0, radius: 2.0, primaryHex: 0x7f1d1d, accentHex: 0x18181b, glowHex: 0xff4500, scale: 2.65, xp: 1000, gold: 650 },
  { kind: 'dragon', name: 'Rồng Ma Cổ Đại', isBoss: false, hp: 1_450_000_000, atk: 68_000_000, speed: 26.0, range: 12.5, radius: 2.4, primaryHex: 0x991b1b, accentHex: 0xf59e0b, glowHex: 0xfb923c, scale: 2.95, xp: 1400, gold: 900 },
  { kind: 'shadow_beast', name: 'Quái Thú Bóng Đêm', isBoss: false, hp: 820_000_000, atk: 48_000_000, speed: 27.0, range: 4.4, radius: 1.8, primaryHex: 0x18181b, accentHex: 0x581c87, glowHex: 0xc084fc, scale: 2.4, xp: 800, gold: 500 },
  { kind: 'stone_golem', name: 'Người Đá Khổng Lồ', isBoss: false, hp: 1_650_000_000, atk: 62_000_000, speed: 19.0, range: 5.5, radius: 2.7, primaryHex: 0x57534e, accentHex: 0x292524, glowHex: 0xf59e0b, scale: 3.1, xp: 1200, gold: 750 },
  { kind: 'fire_monster', name: 'Quái Vật Lửa Khổng Lồ', isBoss: false, hp: 940_000_000, atk: 56_000_000, speed: 22.5, range: 11.5, radius: 2.0, primaryHex: 0x9a3412, accentHex: 0x450a0a, glowHex: 0xff6b2b, scale: 2.55, xp: 950, gold: 600 },
  { kind: 'ice_monster', name: 'Quái Vật Băng Khổng Lồ', isBoss: false, hp: 1_020_000_000, atk: 54_000_000, speed: 21.5, range: 11.5, radius: 2.05, primaryHex: 0x0369a1, accentHex: 0xe0f2fe, glowHex: 0x7dd3fc, scale: 2.6, xp: 950, gold: 600 },
  { kind: 'ancient_boss', name: 'Ancient Boss · Chúa Tể Vực Thẳm', isBoss: true, hp: 42_000_000_000, atk: 125_000_000, speed: ENGINE_TUNING_100.ancientBossBaseSpeed, range: 14.0, radius: 6.2, primaryHex: 0x18181b, accentHex: 0xf59e0b, glowHex: 0xe11d48, scale: 7.2, xp: 9000, gold: 6500 },
];

export interface InvasionCallbacks {
  onDamageTarget: (
    targetId: string,
    rawAmount: number,
    knockDir: THREE.Vector3,
    knockForce: number,
    effect: SkillEffectType,
    isCrit: boolean,
    attackerName: string,
    attackerTeam: FactionTeam,
    attackerIsBoss?: boolean,
  ) => void;
  onMonsterKilled: (monster: InvasionMonster) => void;
  onPlaySfx: (kind: AudioKind | 'hit' | 'crit', worldPos?: THREE.Vector3) => void;
  onLandImpact: (x: number, y: number, z: number, isBoss: boolean) => void;
  onBossAudio?: (
    stage: BossAudioStage,
    kind: InvasionMonsterKind,
    isBoss: boolean,
    worldPos: THREE.Vector3 | { x: number; y: number; z: number },
  ) => void;
}

export class MonsterInvasionManager {
  public readonly group = new THREE.Group();
  public readonly monsters: InvasionMonster[] = [];
  public wave = 0;
  public allowAutoBoss = true;
  private nextWaveTimer = 2.0;
  private idSeq = 1;
  private readonly bossStunImmunity = new WeakMap<InvasionMonster, number>();
  private readonly yawRates = new WeakMap<InvasionMonster, number>();

  private steerYaw(m: InvasionMonster, desiredYaw: number, dt: number, maxTurnRate: number, deadzoneRad = 0.09) {
    let diff = desiredYaw - m.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) <= deadzoneRad) {
      this.yawRates.set(m, (this.yawRates.get(m) ?? 0) * Math.exp(-16 * dt));
      return;
    }
    const desiredRate = THREE.MathUtils.clamp(diff * 3.2, -maxTurnRate, maxTurnRate);
    const nextRate = THREE.MathUtils.damp(this.yawRates.get(m) ?? 0, desiredRate, 6.5, dt);
    this.yawRates.set(m, nextRate);
    const maxStep = Math.abs(diff);
    const delta = THREE.MathUtils.clamp(nextRate * dt, -maxStep, maxStep);
    m.yaw += delta;
    while (m.yaw > Math.PI) m.yaw -= Math.PI * 2;
    while (m.yaw < -Math.PI) m.yaw += Math.PI * 2;
  }

  private readonly geosToDispose: THREE.BufferGeometry[] = [];
  private readonly matsToDispose: THREE.Material[] = [];
  private readonly shadowMat: THREE.MeshBasicMaterial;
  private readonly _tmpDir = new THREE.Vector3();

  constructor(
    private terrain: TerrainSystem,
    private readonly textures: ProceduralTextureSet,
    private readonly vfx: VfxSystem,
    private obstacles: SolidObstacle[],
    private dropRadius: number,
  ) {
    this.group.name = 'SkyDropMonsterInvasion';
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadow,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.matsToDispose.push(this.shadowMat);
  }

  public reconfigureWorld(terrain: TerrainSystem, obstacles: SolidObstacle[], dropRadius: number) {
    this.clearAll();
    this.terrain = terrain;
    this.obstacles = obstacles;
    this.dropRadius = dropRadius;
    this.wave = 0;
    this.nextWaveTimer = 1.5;
  }

  public clearAll() {
    for (let i = 0; i < this.monsters.length; i++) {
      this.group.remove(this.monsters[i].root);
    }
    this.monsters.length = 0;
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geosToDispose.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.matsToDispose.push(m);
    return m;
  }

  private findSafeDropSpot(preferCenter = false, preferredZoneIdx?: number): { x: number; z: number } {
    const anchors = [
      { x: 0, z: 118 },
      { x: 0, z: -260 },
      { x: 680, z: -140 },
      { x: -680, z: -160 },
      { x: 0, z: -680 },
    ];
    for (let attempt = 0; attempt < 28; attempt++) {
      const anchor =
        typeof preferredZoneIdx === 'number' && attempt < 16
          ? anchors[((preferredZoneIdx % anchors.length) + anchors.length) % anchors.length]
          : preferCenter
            ? anchors[0]
            : anchors[Math.floor(Math.random() * anchors.length)];
      const ang = Math.random() * Math.PI * 2;
      const spread = Math.min(84, Math.max(28, this.dropRadius * 0.16));
      const r = 12 + Math.random() * spread;
      const x = anchor.x + Math.cos(ang) * r;
      const z = anchor.z + Math.sin(ang) * r;
      if (this.terrain.isWaterAt(x, z)) continue;
      let blocked = false;
      for (let i = 0; i < this.obstacles.length; i++) {
        const ob = this.obstacles[i];
        if (Math.hypot(x - ob.x, z - ob.z) < ob.radius + 2.4) {
          blocked = true;
          break;
        }
      }
      if (!blocked) return { x, z };
    }
    return { x: (Math.random() - 0.5) * 28, z: 110 + (Math.random() - 0.5) * 28 };
  }

  public spawnWave(): THREE.Vector3 | undefined {
    this.wave += 1;
    const scaleMult = 1 + (this.wave - 1) * 0.16;
    const startLen = this.monsters.length;

    const nonBoss = MONSTER_SPECS.filter((m) => !m.isBoss);
    const count = Math.min(15, 10 + Math.floor(this.wave * 0.9));

    for (let i = 0; i < count; i++) {
      const spec = nonBoss[(this.wave * 3 + i) % nonBoss.length];
      // Distribute wave monsters across all 5 warzones so every region has active monsters
      const zoneIdx = (i + this.wave) % 5;
      this.spawnSkyDropMonster(spec, scaleMult, i * 0.18, zoneIdx === 0, zoneIdx);
    }

    if (this.allowAutoBoss && (this.wave === 1 || this.wave % 2 === 0)) {
      const bossSpec = MONSTER_SPECS.find((m) => m.isBoss)!;
      // Drop Ancient Boss in Citadel / Crystal Bridge / East / West (leaves Coliseum for Giant Boss #1)
      const bossZone = this.wave === 1 ? 1 : (this.wave % 4);
      this.spawnSkyDropMonster(bossSpec, scaleMult, 0.9, bossZone === 0, bossZone);
    }

    for (let i = this.monsters.length - 1; i >= startLen; i--) {
      if (this.monsters[i].isBoss) return this.monsters[i].pos.clone();
    }
    return this.monsters.length > startLen ? this.monsters[startLen].pos.clone() : undefined;
  }

  private spawnSkyDropMonster(
    spec: MonsterSpec,
    scaleMult: number,
    heightStagger: number,
    preferCenter = false,
    preferredZoneIdx?: number,
  ) {
    const spot = this.findSafeDropSpot(preferCenter, preferredZoneIdx);
    const groundY = Math.max(this.terrain.getHeightAt(spot.x, spot.z), WATER_LEVEL);
    const startY = groundY + 26 + heightStagger * 8;

    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const shadowGeo = this.trackGeo(new THREE.PlaneGeometry(spec.radius * 2.2, spec.radius * 2.2));
    shadowGeo.rotateX(-Math.PI / 2);
    const shadow = new THREE.Mesh(shadowGeo, this.shadowMat);
    shadow.position.y = 0.04;
    root.add(shadow);

    const primaryMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: spec.primaryHex,
        roughness: spec.kind === 'ice_monster' ? 0.22 : 0.78,
        metalness: spec.kind === 'dark_knight' || spec.kind === 'ancient_boss' ? 0.72 : 0.12,
      }),
    );
    const accentMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: spec.accentHex,
        roughness: 0.55,
        metalness: 0.35,
      }),
    );
    const coreMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: spec.glowHex,
        emissive: spec.glowHex,
        emissiveIntensity: 2.2,
        roughness: 0.2,
      }),
    );

    const limbs: THREE.Object3D[] = [];
    let wings: [THREE.Object3D, THREE.Object3D] | undefined;

    // Distinct multi-part organic procedural silhouettes per monster archetype (Zero BoxGeometry!)
    if (spec.kind === 'shadow_beast') {
      const torsoGeo = this.trackGeo(new THREE.CapsuleGeometry(0.36, 1.05, 6, 12));
      torsoGeo.rotateX(Math.PI / 2);
      const torso = new THREE.Mesh(torsoGeo, primaryMat);
      torso.position.y = 0.72;
      const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.3, 10, 8)), accentMat);
      head.scale.set(0.92, 0.88, 1.2);
      head.position.set(0, 0.92, 0.92);
      const eyeL = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.055, 6, 5)), coreMat);
      eyeL.position.set(-0.14, 0.96, 1.21);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.14;
      bodyGroup.add(torso, head, eyeL, eyeR);

      for (let s = 0; s < 3; s++) {
        const spine = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.11, 0.36, 5)), coreMat);
        spine.position.set(0, 1.12, 0.4 - s * 0.45);
        spine.rotation.x = -0.35;
        bodyGroup.add(spine);
      }

      const legGeo = this.trackGeo(new THREE.CapsuleGeometry(0.095, 0.42, 4, 8));
      legGeo.translate(0, -0.28, 0);
      for (const [lx, lz] of [[-0.26, 0.52], [0.26, 0.52], [-0.26, -0.52], [0.26, -0.52]]) {
        const leg = new THREE.Mesh(legGeo, primaryMat);
        leg.position.set(lx, 0.58, lz);
        bodyGroup.add(leg);
        limbs.push(leg);
      }
    } else if (spec.kind === 'dragon' || spec.kind === 'demon' || spec.kind === 'ancient_boss') {
      const torsoGeo = this.trackGeo(
        new THREE.LatheGeometry(
          [
            new THREE.Vector2(0.02, -0.62),
            new THREE.Vector2(0.46, -0.45),
            new THREE.Vector2(0.4, -0.1),
            new THREE.Vector2(0.66, 0.32),
            new THREE.Vector2(0.58, 0.55),
            new THREE.Vector2(0.02, 0.65),
          ],
          12,
        ),
      );
      torsoGeo.scale(1.05, 1.0, 0.72);
      const torso = new THREE.Mesh(torsoGeo, primaryMat);
      torso.position.y = 1.55;
      torso.castShadow = spec.isBoss;
      const core = new THREE.Mesh(this.trackGeo(new THREE.OctahedronGeometry(0.28, 1)), coreMat);
      core.position.set(0, 1.6, 0.42);
      const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.36, 10, 8)), primaryMat);
      head.scale.set(0.92, 0.88, 1.18);
      head.position.set(0, 2.45, 0.14);
      const snout = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.18, 0.44, 7)), accentMat);
      snout.rotation.x = Math.PI / 2;
      snout.position.set(0, 2.38, 0.48);
      const hornGeo = this.trackGeo(new THREE.ConeGeometry(0.11, 0.72, 6));
      const hornL = new THREE.Mesh(hornGeo, accentMat);
      hornL.position.set(-0.28, 2.85, 0);
      hornL.rotation.z = 0.42;
      const hornR = hornL.clone();
      hornR.position.x = 0.28;
      hornR.rotation.z = -0.42;
      const eyeGeo = this.trackGeo(new THREE.SphereGeometry(0.065, 6, 5));
      const eyeL = new THREE.Mesh(eyeGeo, coreMat);
      eyeL.position.set(-0.14, 2.5, 0.42);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.14;
      bodyGroup.add(torso, core, head, snout, hornL, hornR, eyeL, eyeR);

      // Swept Sculpted Wing Pinions + Membrane Wedges (true mirrored shapes, zero negative scale)
      const makeMonsterWingGeo = (side: -1 | 1) => {
        const ws = new THREE.Shape();
        ws.moveTo(0, 0);
        if (side === 1) {
          ws.quadraticCurveTo(0.85, 0.55, 1.45, 0.42);
          ws.lineTo(1.3, -0.32);
          ws.quadraticCurveTo(0.7, -0.15, 0, -0.35);
        } else {
          ws.quadraticCurveTo(-0.7, -0.15, -1.3, -0.32);
          ws.lineTo(-1.45, 0.42);
          ws.quadraticCurveTo(-0.85, 0.55, 0, -0.35);
        }
        ws.closePath();
        return this.trackGeo(new THREE.ShapeGeometry(ws, 6));
      };
      const wingGeoL = makeMonsterWingGeo(-1);
      const wingGeoR = makeMonsterWingGeo(1);
      const wingMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: spec.accentHex,
          emissive: spec.glowHex,
          emissiveIntensity: 0.35,
          side: THREE.DoubleSide,
          roughness: 0.5,
        }),
      );
      const wL = new THREE.Group();
      wL.position.set(-0.4, 1.85, -0.35);
      const wLm = new THREE.Mesh(wingGeoL, wingMat);
      wLm.rotation.y = 0.35;
      wL.add(wLm);
      const wR = new THREE.Group();
      wR.position.set(0.4, 1.85, -0.35);
      const wRm = new THREE.Mesh(wingGeoR, wingMat);
      wRm.rotation.y = -0.35;
      wR.add(wRm);
      bodyGroup.add(wL, wR);
      wings = [wL, wR];

      const limbGeo = this.trackGeo(new THREE.CapsuleGeometry(0.16, 0.68, 4, 8));
      limbGeo.translate(0, -0.45, 0);
      const legL = new THREE.Mesh(limbGeo, primaryMat);
      legL.position.set(-0.34, 0.98, 0);
      const legR = new THREE.Mesh(limbGeo, primaryMat);
      legR.position.set(0.34, 0.98, 0);
      const armL = new THREE.Mesh(limbGeo, accentMat);
      armL.position.set(-0.75, 1.95, 0);
      const armR = new THREE.Mesh(limbGeo, accentMat);
      armR.position.set(0.75, 1.95, 0);
      if (spec.kind === 'ancient_boss') {
        const blade = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.36, 3.8, 5)), coreMat);
        blade.position.set(0, -1.0, 1.55);
        blade.rotation.x = Math.PI / 2;
        armR.add(blade);
      }
      bodyGroup.add(legL, legR, armL, armR);
      limbs.push(legL, legR, armL, armR);
    } else {
      // Humanoid / Elemental / Golem / Goblin / Skeleton / Dark Knight (Sculpted Capsules & Dodecahedrons)
      const torsoGeo =
        spec.kind === 'stone_golem'
          ? this.trackGeo(new THREE.DodecahedronGeometry(0.68, 0))
          : this.trackGeo(new THREE.CylinderGeometry(0.42, 0.28, 0.9, 10));
      const torso = new THREE.Mesh(torsoGeo, primaryMat);
      torso.scale.set(1.0, 1.0, 0.68);
      torso.position.y = 1.32;

      const head = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.24, 9, 8)),
        spec.kind === 'skeleton' ? primaryMat : accentMat,
      );
      head.scale.set(0.95, 1.08, 0.98);
      head.position.set(0, 2.04, 0);

      const eye = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.32, 6)), coreMat);
      eye.rotation.z = Math.PI / 2;
      eye.position.set(0, 2.06, 0.2);
      bodyGroup.add(torso, head, eye);

      if (spec.kind === 'goblin') {
        const earGeo = this.trackGeo(new THREE.ConeGeometry(0.08, 0.34, 5));
        const eL = new THREE.Mesh(earGeo, primaryMat);
        eL.position.set(-0.3, 2.1, 0);
        eL.rotation.z = 1.1;
        const eR = eL.clone();
        eR.position.x = 0.3;
        eR.rotation.z = -1.1;
        bodyGroup.add(eL, eR);
      } else if (spec.kind === 'ice_monster' || spec.kind === 'fire_monster') {
        const crystal = new THREE.Mesh(this.trackGeo(new THREE.OctahedronGeometry(0.3, 0)), coreMat);
        crystal.position.set(0, 1.38, 0.32);
        const shardL = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.16, 0.65, 5)), coreMat);
        shardL.position.set(-0.62, 1.85, 0);
        shardL.rotation.z = 0.4;
        const shardR = shardL.clone();
        shardR.position.x = 0.62;
        shardR.rotation.z = -0.4;
        bodyGroup.add(crystal, shardL, shardR);
      }

      const legGeo = this.trackGeo(new THREE.CapsuleGeometry(0.12, 0.56, 4, 8));
      legGeo.translate(0, -0.41, 0);
      const armGeo = this.trackGeo(new THREE.CapsuleGeometry(0.11, 0.54, 4, 8));
      armGeo.translate(0, -0.38, 0);

      const legL = new THREE.Mesh(legGeo, accentMat);
      legL.position.set(-0.22, 0.84, 0);
      const legR = new THREE.Mesh(legGeo, accentMat);
      legR.position.set(0.22, 0.84, 0);
      const armL = new THREE.Mesh(armGeo, primaryMat);
      armL.position.set(-0.52, 1.68, 0);
      const armR = new THREE.Mesh(armGeo, primaryMat);
      armR.position.set(0.52, 1.68, 0);

      if (spec.kind === 'goblin' || spec.kind === 'skeleton' || spec.kind === 'dark_knight') {
        const wpn = new THREE.Mesh(
          this.trackGeo(new THREE.ConeGeometry(0.085, 1.12, 4)),
          spec.kind === 'dark_knight' ? coreMat : accentMat,
        );
        wpn.position.set(0, -0.65, 0.45);
        wpn.rotation.x = Math.PI / 2;
        armR.add(wpn);
      }
      bodyGroup.add(legL, legR, armL, armR);
      limbs.push(legL, legR, armL, armR);
    }

    root.scale.setScalar(spec.scale);
    root.position.set(spot.x, startY, spot.z);
    this.group.add(root);

    // Warning telegraph on ground before sky drop lands
    this.vfx.spawnTelegraph(spot.x, groundY, spot.z, spec.radius * 1.4, 1.15, spec.glowHex);

    const maxHp = Math.round(spec.hp * scaleMult);
    this.monsters.push({
      id: `inv-${this.idSeq++}-${spec.kind}`,
      kind: spec.kind,
      name: spec.name,
      isBoss: spec.isBoss,
      root,
      bodyGroup,
      limbs,
      wings,
      coreMat,
      pos: new THREE.Vector3(spot.x, startY, spot.z),
      vel: new THREE.Vector3(),
      velY: -8.0,
      yaw: Math.random() * Math.PI * 2,
      radius: spec.radius,
      hp: maxHp,
      maxHp,
      attackDamage: Math.round(spec.atk * scaleMult),
      moveSpeed: spec.speed,
      attackRange: spec.range,
      state: 'falling',
      stateTimer: 0,
      attackCooldown: 0,
      specialCooldown: spec.isBoss ? 1.8 : 3.5 + Math.random() * 2,
      hitFlash: 0,
      stunTimer: 0,
      slowTimer: 0,
      deathFadeTimer: 0,
      xpReward: Math.round(spec.xp * scaleMult),
      goldReward: Math.round(spec.gold * scaleMult),
      skillCursor: 0,
      fleeTimer: 0,
      fleeCooldown: spec.isBoss ? 5.5 + Math.random() * 3.0 : 9999,
      fleeTargetX: spot.x,
      fleeTargetZ: spot.z,
    });
  }

  public damageMonster(
    m: InvasionMonster,
    rawAmount: number,
    knockDir: THREE.Vector3,
    knockForce: number,
    effect: SkillEffectType,
    isCrit: boolean,
  ): { dealt: number; killed: boolean } {
    if (m.state === 'dead') return { dealt: 0, killed: false };

    const dmg = Math.max(1, Math.round(rawAmount));
    m.hp = Math.max(0, m.hp - dmg);
    m.hitFlash = 0.16;

    const resist =
      (m.isBoss ? 0.58 : m.kind === 'stone_golem' ? 0.72 : 1.25) *
      ENGINE_TUNING_100.monsterKnockbackMultiplier;
    const effectiveForce = Math.max(knockForce, isCrit ? 7.5 : 4.2);
    m.vel.x += knockDir.x * effectiveForce * resist;
    m.vel.z += knockDir.z * effectiveForce * resist;
    m.bodyGroup.rotation.x = THREE.MathUtils.clamp(m.bodyGroup.rotation.x - (isCrit ? 0.34 : 0.18), -0.55, 0.55);
    m.bodyGroup.rotation.z = THREE.MathUtils.clamp(m.bodyGroup.rotation.z + (Math.random() - 0.5) * 0.35, -0.45, 0.45);

    const stunImm = m.isBoss ? (this.bossStunImmunity.get(m) ?? 0) : 0;
    if (effect === 'stun') {
      if (!m.isBoss) {
        m.stunTimer = Math.max(m.stunTimer, 1.2);
      } else if (stunImm <= 0) {
        m.stunTimer = Math.max(m.stunTimer, 0.3);
        this.bossStunImmunity.set(m, 6.0);
      }
    }
    if (effect === 'timeFreeze') {
      if (!m.isBoss) {
        m.stunTimer = Math.max(m.stunTimer, 1.8);
      } else if (stunImm <= 0) {
        m.stunTimer = Math.max(m.stunTimer, 0.35);
        this.bossStunImmunity.set(m, 7.0);
      }
    }
    if (effect === 'slow') m.slowTimer = Math.max(m.slowTimer, m.isBoss ? 1.5 : 3.2);
    if (
      (effect === 'airborne' || effect === 'reverseGravity' || isCrit || knockForce >= 6.5) &&
      m.state !== 'falling'
    ) {
      const launchBase = effect === 'reverseGravity' ? 14.5 : effect === 'airborne' ? 9.8 : isCrit ? 7.2 : 5.0;
      if (!m.isBoss || m.velY <= 0.1) {
        m.velY = Math.max(m.velY, launchBase * Math.min(1.0, resist) * (m.isBoss ? 0.65 : 1.0));
      }
      if (m.isBoss && isCrit && rawAmount >= m.maxHp * 0.085 && stunImm <= 0) {
        m.state = 'standing_up';
        m.stateTimer = 0.32;
        m.bodyGroup.rotation.x = -0.5;
        this.bossStunImmunity.set(m, 6.5);
      }
    }

    this.vfx.spawnBurst(m.pos.x, m.pos.y + 1.2, m.pos.z, isCrit ? 0xfacc15 : 0xff6b2b, isCrit ? 14 : 8, 6, 0.9);
    this.vfx.spawnDebrisDust(m.pos.x, m.pos.y, m.pos.z, m.isBoss ? 3.2 : 1.8, m.isBoss ? 8 : 4);

    let killed = false;
    if (m.hp <= 0) {
      killed = true;
      m.state = 'dead';
      m.deathFadeTimer = 1.4;
      this.vfx.spawnShockwave(m.pos.x, m.pos.y, m.pos.z, m.isBoss ? 0xfacc15 : 0x38bdf8, 0.5, m.isBoss ? 10 : 4.2, 0.45);
      this.vfx.spawnBurst(m.pos.x, m.pos.y + 1.2, m.pos.z, 0xfbbf24, m.isBoss ? 36 : 16, 7.5, 1.1);
    }

    return { dealt: dmg, killed };
  }

  public getActiveCount(): number {
    let n = 0;
    for (let i = 0; i < this.monsters.length; i++) {
      if (this.monsters[i].state !== 'dead') n++;
    }
    return n;
  }

  public update(
    dt: number,
    elapsed: number,
    targets: DamageableTarget[],
    arenaRadius: number,
    cb: InvasionCallbacks,
  ) {
    // Check wave completion & trigger next Sky-Drop Invasion wave
    const alive = this.getActiveCount();
    if (alive === 0) {
      this.nextWaveTimer -= dt;
      if (this.nextWaveTimer <= 0) {
        const wavePos = this.spawnWave();
        this.nextWaveTimer = 5.0;
        cb.onPlaySfx('roar', wavePos);
      }
    }

    for (let i = this.monsters.length - 1; i >= 0; i--) {
      const m = this.monsters[i];

      // Death collapse & cleanup
      if (m.state === 'dead') {
        m.deathFadeTimer -= dt;
        m.bodyGroup.rotation.x = THREE.MathUtils.damp(m.bodyGroup.rotation.x, -Math.PI * 0.46, 10, dt);
        m.bodyGroup.position.y = THREE.MathUtils.damp(m.bodyGroup.position.y, -0.5, 10, dt);
        if (m.deathFadeTimer <= 0) {
          this.group.remove(m.root);
          this.monsters.splice(i, 1);
        }
        continue;
      }

      if (m.hitFlash > 0) {
        m.hitFlash -= dt;
        m.coreMat.emissiveIntensity = m.hitFlash > 0 ? 5.2 : 2.2;
      }
      if (m.slowTimer > 0) m.slowTimer -= dt;
      if (m.attackCooldown > 0) m.attackCooldown -= dt;
      if (m.specialCooldown > 0) m.specialCooldown -= dt;
      if ((m.fleeCooldown ?? 0) > 0) m.fleeCooldown = Math.max(0, (m.fleeCooldown ?? 0) - dt);
      if (m.isBoss) {
        const si = this.bossStunImmunity.get(m) ?? 0;
        if (si > 0) this.bossStunImmunity.set(m, Math.max(0, si - dt));
      }

      const groundY = Math.max(this.terrain.getHeightAt(m.pos.x, m.pos.z), WATER_LEVEL - 0.5);

      // 1. Sky-Drop Falling State
      if (m.state === 'falling') {
        m.velY -= 26 * dt;
        m.pos.y += m.velY * dt;
        m.bodyGroup.rotation.x = 0.25;
        if (!m.skyWhistlePlayed && m.pos.y - groundY < 18) {
          m.skyWhistlePlayed = true;
          cb.onBossAudio?.('sky_drop', m.kind, m.isBoss, m.pos);
        }
        if (m.pos.y <= groundY) {
          m.pos.y = groundY;
          m.velY = 0;
          m.state = 'standing_up';
          m.stateTimer = 0.48;
          this.vfx.spawnShockwave(m.pos.x, groundY, m.pos.z, m.isBoss ? 0xff4500 : 0x94a3b8, 0.5, m.isBoss ? 11 : 4.6, 0.5);
          this.vfx.spawnGroundCrack(m.pos.x, groundY, m.pos.z, m.isBoss ? 6.5 : 3.2, m.isBoss);
          this.vfx.spawnDebrisDust(m.pos.x, groundY, m.pos.z, m.isBoss ? 4.8 : 2.5, m.isBoss ? 14 : 7);
          this.vfx.spawnBurst(m.pos.x, groundY + 0.4, m.pos.z, m.isBoss ? 0xf97316 : 0xcbd5e1, m.isBoss ? 32 : 16, 7.5, 1.15);
          cb.onLandImpact(m.pos.x, groundY, m.pos.z, m.isBoss);
        }
        m.root.position.copy(m.pos);
        continue;
      }

      // 2. Standing Up Animation
      if (m.state === 'standing_up') {
        m.stateTimer -= dt;
        m.bodyGroup.rotation.x = THREE.MathUtils.damp(m.bodyGroup.rotation.x, 0, 14, dt);
        m.pos.y = groundY;
        m.root.position.copy(m.pos);
        if (m.stateTimer <= 0) {
          m.bodyGroup.rotation.x = 0;
          m.state = 'hunt';
        }
        continue;
      }

      // Stun check
      if (m.stunTimer > 0) {
        m.stunTimer -= dt;
        m.bodyGroup.rotation.z = Math.sin(elapsed * 26) * 0.1;
        m.root.position.copy(m.pos);
        continue;
      } else {
        m.bodyGroup.rotation.z = THREE.MathUtils.damp(m.bodyGroup.rotation.z, 0, 12, dt);
      }

      // Apply knockback & arena clamping
      m.pos.x += m.vel.x * dt;
      m.pos.z += m.vel.z * dt;
      m.vel.multiplyScalar(Math.exp(-8 * dt));

      const rad = Math.hypot(m.pos.x, m.pos.z);
      if (rad > arenaRadius) {
        const nx = m.pos.x / rad;
        const nz = m.pos.z / rad;
        m.pos.x = nx * arenaRadius;
        m.pos.z = nz * arenaRadius;
        const vn = m.vel.x * nx + m.vel.z * nz;
        if (vn > 0) {
          m.vel.x -= 1.5 * vn * nx;
          m.vel.z -= 1.5 * vn * nz;
        }
      }

      // Airborne / Ground physics with recoil damping
      m.bodyGroup.rotation.x = THREE.MathUtils.damp(m.bodyGroup.rotation.x, 0, 10, dt);
      if (m.pos.y > groundY || m.velY > 0) {
        m.velY -= 26 * dt;
        m.pos.y += m.velY * dt;
        if (m.pos.y <= groundY) {
          const impactVy = m.velY;
          m.pos.y = groundY;
          m.velY = 0;
          if (impactVy < -3.5) {
            this.vfx.spawnDebrisDust(m.pos.x, groundY, m.pos.z, m.isBoss ? 3.5 : 2.0, m.isBoss ? 8 : 5);
            if (m.isBoss && impactVy < -6.0) {
              cb.onBossAudio?.('movement', m.kind, true, m.pos);
            }
          }
        }
      } else {
        m.pos.y = groundY;
      }

      // Find Nearest Living Warrior Target using squared distance (avoids inner-loop sqrt)
      let nearest: DamageableTarget | null = null;
      let bestDistSq = Infinity;
      for (let t = 0; t < targets.length; t++) {
        const tg = targets[t];
        if (tg.dead || tg.team === 'monster' || tg.isStealthed) continue;
        const ddx = tg.pos.x - m.pos.x;
        const ddz = tg.pos.z - m.pos.z;
        const dSq = ddx * ddx + ddz * ddz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          nearest = tg;
        }
      }
      const bestDist = nearest ? Math.sqrt(bestDistSq) : Infinity;

      if (nearest) {
        const dx = nearest.pos.x - m.pos.x;
        const dz = nearest.pos.z - m.pos.z;
        const maxTurn = m.isBoss ? 1.35 : 4.2;
        const turnGuard = m.isBoss ? Math.max(6.5, m.radius * 1.15) : 2.0;

        if (m.state === 'flee') {
          m.fleeTimer = (m.fleeTimer ?? 0) - dt;
          const fx = m.fleeTargetX ?? m.pos.x;
          const fz = m.fleeTargetZ ?? m.pos.z;
          const fdx = fx - m.pos.x;
          const fdz = fz - m.pos.z;
          const fDist = Math.hypot(fdx, fdz);
          const fleeSpd = m.moveSpeed * (m.slowTimer > 0 ? 0.5 : ENGINE_TUNING_100.bossFleeSpeedMult);
          if (fDist > 4.0) {
            const nx = fdx / fDist;
            const nz = fdz / fDist;
            m.pos.x += nx * fleeSpd * dt;
            m.pos.z += nz * fleeSpd * dt;
            this.steerYaw(m, Math.atan2(nx, nz), dt, maxTurn * 1.15);
            if (Math.random() < 4.5 * dt) {
              this.vfx.spawnDebrisDust(m.pos.x, groundY, m.pos.z, 3.8, 5);
            }
          }
          if ((m.fleeTimer ?? 0) <= 0 || ((m.fleeTimer ?? 0) < 2.2 && bestDist < 34)) {
            // Sudden turnaround counter-attack with smooth inertia!
            this.steerYaw(m, Math.atan2(dx, dz), dt, maxTurn * 2.0);
            m.state = 'cast_skill';
            m.stateTimer = 0.28;
            m.pendingBossSkill = Math.random() < 0.5 ? 'leap_crash' : 'meteor_storm';
            const len = Math.max(0.01, bestDist);
            m.velY = 16.5;
            m.vel.x += (dx / len) * 34;
            m.vel.z += (dz / len) * 34;
            this.vfx.spawnShockwave(m.pos.x, m.pos.y + 0.8, m.pos.z, 0xe11d48, 1.0, 12, 0.45);
            const launchPos = new THREE.Vector3(m.pos.x, groundY, m.pos.z);
            cb.onPlaySfx('pillar', launchPos);
            cb.onPlaySfx('explosion', launchPos);
            cb.onBossAudio?.('charge', m.kind, m.isBoss, {
              x: m.pos.x,
              y: m.pos.y + (m.isBoss ? 4.8 : 1.4),
              z: m.pos.z,
            });
          }
        } else if (m.state === 'hunt') {
          if (bestDist > turnGuard) {
            this.steerYaw(m, Math.atan2(dx, dz), dt, maxTurn);
          }
          if (m.isBoss && (m.fleeCooldown ?? 0) <= 0 && m.hp < m.maxHp * 0.45) {
            const awayAng = Math.atan2(-dz, -dx) + (Math.random() - 0.5) * 1.4;
            const fleeDist = ENGINE_TUNING_100.bossFleeMinDist + Math.random() * 140;
            let fx = m.pos.x + Math.cos(awayAng) * fleeDist;
            let fz = m.pos.z + Math.sin(awayAng) * fleeDist;
            const fRad = Math.hypot(fx, fz);
            if (fRad > arenaRadius * 0.78) {
              const sc = (arenaRadius * 0.78) / fRad;
              fx *= sc;
              fz *= sc;
            }
            m.fleeTargetX = fx;
            m.fleeTargetZ = fz;
            m.fleeTimer = 2.6 + Math.random() * 1.2;
            m.fleeCooldown = 16.0 + Math.random() * 5.0;
            m.state = 'flee';
            this.vfx.spawnShockwave(m.pos.x, groundY, m.pos.z, 0xf59e0b, 0.9, 10, 0.4);
            cb.onPlaySfx('pillar', new THREE.Vector3(m.pos.x, groundY, m.pos.z));
          } else {
          const bossSkillRange = m.isBoss ? 78 : 16;
          if (m.specialCooldown <= 0 && bestDist < bossSkillRange) {
            m.state = 'cast_skill';
            m.stateTimer = m.isBoss ? 0.36 : 0.48;
            m.specialCooldown = m.isBoss ? 1.35 : 4.2;
            if (m.isBoss) {
              const kit: NonNullable<InvasionMonster['pendingBossSkill']>[] = [
                'shockwave_slam',
                'meteor_storm',
                'inferno_barrage',
                'abyssal_vortex',
                'leap_crash',
                'frost_lightning_ring',
              ];
              const cur = (m.skillCursor ?? 0) % kit.length;
              m.skillCursor = cur + 1;
              m.pendingBossSkill = kit[cur];
              if (m.pendingBossSkill === 'leap_crash') {
                const len = Math.max(0.01, bestDist);
                m.velY = 18.5;
                m.vel.x += (dx / len) * 28;
                m.vel.z += (dz / len) * 28;
                this.vfx.spawnTelegraph(nearest.pos.x, nearest.pos.y, nearest.pos.z, 10.5, 0.48, 0xf59e0b);
                const lp = new THREE.Vector3(m.pos.x, groundY, m.pos.z);
                cb.onPlaySfx('pillar', lp);
                cb.onPlaySfx('explosion', lp);
              } else if (m.pendingBossSkill === 'meteor_storm' || m.pendingBossSkill === 'abyssal_vortex') {
                this.vfx.spawnTelegraph(nearest.pos.x, nearest.pos.y, nearest.pos.z, 10.5, 0.48, 0xe11d48);
              } else {
                this.vfx.spawnTelegraph(m.pos.x, m.pos.y, m.pos.z, 11.5, 0.48, 0xef4444);
              }
            } else {
              this.vfx.spawnTelegraph(m.pos.x, m.pos.y, m.pos.z, 4.2, 0.55, 0xef4444);
            }
            cb.onBossAudio?.('charge', m.kind, m.isBoss, {
              x: m.pos.x,
              y: m.pos.y + (m.isBoss ? 5.2 : 1.5),
              z: m.pos.z,
            });
          } else if (bestDist <= m.attackRange + nearest.radius * 0.5) {
            if (m.attackCooldown <= 0) {
              m.state = 'windup';
              m.stateTimer = m.isBoss ? 0.34 : 0.38;
              cb.onBossAudio?.('attack', m.kind, m.isBoss, {
                x: m.pos.x,
                y: m.pos.y + (m.isBoss ? 4.2 : 1.3),
                z: m.pos.z,
              });
            } else if (m.isBoss || m.moveSpeed >= 9.5) {
              // Active circling / jumping during cooldown so monsters & bosses never freeze!
              const len = Math.max(0.01, bestDist);
              const strafeSign = (Math.floor(elapsed * 0.7) + i) % 2 === 0 ? 1 : -1;
              const spd = m.moveSpeed * (m.slowTimer > 0 ? 0.5 : 0.72);
              m.pos.x += ((-dz / len) * strafeSign) * spd * dt;
              m.pos.z += ((dx / len) * strafeSign) * spd * dt;
              if (m.isBoss && m.pos.y <= groundY + 0.15 && Math.random() < 0.85 * dt) {
                m.velY = 14.5;
                m.vel.x += (dx / len) * 14;
                m.vel.z += (dz / len) * 14;
              }
            }
          } else {
            const spd = m.moveSpeed * (m.slowTimer > 0 ? 0.5 : m.isBoss ? 1.25 : 1.05);
            const len = Math.max(0.01, bestDist);
            m.pos.x += (dx / len) * spd * dt;
            m.pos.z += (dz / len) * spd * dt;
            // Fast Boss / Giant Monster leap pursuit when closing gaps or chasing flyers
            if (m.pos.y <= groundY + 0.15 && ((m.isBoss && (bestDist > 10 || nearest.pos.y - m.pos.y > 4) && Math.random() < 1.8 * dt) || (!m.isBoss && bestDist > 16 && Math.random() < 0.45 * dt))) {
              m.velY = m.isBoss ? 18.0 : 12.0;
              m.vel.x += (dx / len) * (m.isBoss ? 24 : 14);
              m.vel.z += (dz / len) * (m.isBoss ? 24 : 14);
              if (m.isBoss) {
                this.vfx.spawnShockwave(m.pos.x, groundY, m.pos.z, 0xf59e0b, 0.8, 7.5, 0.4);
                cb.onPlaySfx('pillar', new THREE.Vector3(m.pos.x, groundY, m.pos.z));
              }
            }
          }
          }
        } else if (m.state === 'windup') {
          m.stateTimer -= dt;
          if (m.stateTimer <= 0) {
            m.state = 'attack';
            m.stateTimer = 0.25;
            m.attackCooldown = m.isBoss ? 0.95 : 1.35;
            if (m.kind === 'dragon' || m.kind === 'fire_monster' || m.kind === 'ice_monster') {
              const spd = 19;
              this.vfx.spawnProjectile(
                m.pos.x + Math.sin(m.yaw) * 1.1,
                m.pos.y + 2.6,
                m.pos.z + Math.cos(m.yaw) * 1.1,
                Math.sin(m.yaw) * spd,
                0,
                Math.cos(m.yaw) * spd,
                m.kind === 'ice_monster' ? 0x38bdf8 : 0xff5722,
                m.attackDamage,
                true,
                m.id,
                'monster',
                3.5,
              );
            } else if (bestDist <= m.attackRange + nearest.radius + 1.8) {
              this._tmpDir.set(dx / Math.max(0.01, bestDist), 0, dz / Math.max(0.01, bestDist));
              cb.onDamageTarget(
                nearest.id,
                m.attackDamage,
                this._tmpDir,
                m.isBoss ? 18.0 : 4.2,
                m.kind === 'shadow_beast' ? 'slow' : 'none',
                m.isBoss && Math.random() < 0.35,
                m.name,
                'monster',
                m.isBoss,
              );
            }
          }
        } else if (m.state === 'cast_skill') {
          m.stateTimer -= dt;
          if (m.stateTimer <= 0) {
            m.state = 'hunt';
            const bossSkill = m.isBoss ? m.pendingBossSkill || 'shockwave_slam' : 'shockwave_slam';
            const radius = m.isBoss ? 13.5 : 5.4;
            let centerX = m.pos.x;
            let centerZ = m.pos.z;

            if (m.isBoss && bossSkill === 'meteor_storm') {
              centerX = nearest.pos.x;
              centerZ = nearest.pos.z;
              for (let k = 0; k < 5; k++) {
                const ang = (k / 5) * Math.PI * 2;
                const mx = centerX + (k === 0 ? 0 : Math.cos(ang) * 5.5);
                const mz = centerZ + (k === 0 ? 0 : Math.sin(ang) * 5.5);
                const my = this.terrain.getHeightAt(mx, mz);
                this.vfx.spawnLightningBolt(mx, my, mz, 0xf97316);
                this.vfx.spawnGroundCrack(mx, my, mz, 5.2, true);
                this.vfx.spawnBurst(mx, my + 1.4, mz, 0xfacc15, 16, 9, 1.3);
              }
              cb.onPlaySfx('explosion', nearest.pos);
            } else if (m.isBoss && bossSkill === 'inferno_barrage') {
              for (let k = 0; k < 6; k++) {
                const ang = m.yaw + (k - 2.5) * 0.24;
                this.vfx.spawnProjectile(
                  m.pos.x + Math.sin(ang) * 2.2,
                  m.pos.y + 4.4,
                  m.pos.z + Math.cos(ang) * 2.2,
                  Math.sin(ang) * 22,
                  -0.4,
                  Math.cos(ang) * 22,
                  0xf43f5e,
                  Math.round(m.attackDamage * 0.72),
                  true,
                  m.id,
                  'monster',
                  14.0,
                );
              }
              cb.onPlaySfx('flame', m.pos);
            } else if (m.isBoss && bossSkill === 'abyssal_vortex') {
              centerX = nearest.pos.x;
              centerZ = nearest.pos.z;
              const cy = this.terrain.getHeightAt(centerX, centerZ);
              this.vfx.spawnVortex(centerX, cy, centerZ, 0xa855f7, 7.5, 14, 1.2);
              this.vfx.spawnEnergyDome(centerX, cy, centerZ, 0x9333ea, 10.5, 0.75);
              cb.onPlaySfx('storm', nearest.pos);
            } else if (m.isBoss && bossSkill === 'frost_lightning_ring') {
              this.vfx.spawnShockwave(m.pos.x, m.pos.y, m.pos.z, 0x38bdf8, 1.0, radius, 0.6);
              this.vfx.spawnTimeFreezeDome(m.pos.x, m.pos.y, m.pos.z, radius * 0.75);
              this.vfx.spawnLightningBolt(nearest.pos.x, nearest.pos.y, nearest.pos.z, 0x38bdf8);
              cb.onPlaySfx('thunder', m.pos);
            } else {
              // shockwave_slam or leap_crash
              this.vfx.spawnShockwave(m.pos.x, m.pos.y, m.pos.z, m.isBoss ? 0xe11d48 : 0xf97316, 0.8, radius, 0.55);
              this.vfx.spawnGroundCrack(m.pos.x, m.pos.y, m.pos.z, radius * 0.7, m.isBoss);
              this.vfx.spawnBurst(m.pos.x, m.pos.y + 1.6, m.pos.z, 0xff5722, 24, 8.5, 1.15);
              cb.onPlaySfx(m.isBoss ? 'dive' : 'explosion', new THREE.Vector3(m.pos.x, groundY, m.pos.z));
              cb.onPlaySfx(m.kind === 'ice_monster' ? 'frost' : 'flame', m.pos);
            }

            cb.onBossAudio?.(m.isBoss ? 'ultimate' : 'special', m.kind, m.isBoss, {
              x: centerX,
              y: m.pos.y + (m.isBoss ? 4.6 : 1.6),
              z: centerZ,
            });
            for (let t = 0; t < targets.length; t++) {
              const tg = targets[t];
              if (tg.dead || tg.team === 'monster') continue;
              const tdx = tg.pos.x - centerX;
              const tdz = tg.pos.z - centerZ;
              const maxR = radius + tg.radius;
              const tdSq = tdx * tdx + tdz * tdz;
              if (tdSq <= maxR * maxR) {
                const td = Math.sqrt(tdSq);
                this._tmpDir.set(tdx / Math.max(0.01, td), 0, tdz / Math.max(0.01, td));
                cb.onDamageTarget(
                  tg.id,
                  Math.round(m.attackDamage * 1.45),
                  this._tmpDir,
                  m.isBoss ? 20.0 : 6.2,
                  m.isBoss ? 'stun' : 'none',
                  true,
                  m.name,
                  'monster',
                  m.isBoss,
                );
              }
            }
          }
        } else if (m.state === 'attack') {
          m.stateTimer -= dt;
          if (m.stateTimer <= 0) m.state = 'hunt';
        }
      }

      // Sync Transform & Procedural Limb/Wing Animation
      m.root.position.copy(m.pos);
      m.root.rotation.y = m.yaw;
      const walkSwing = m.state === 'hunt' || m.state === 'flee' ? Math.sin(elapsed * (m.state === 'flee' ? 12.5 : 8.5) + i) * 0.62 : 0;
      if (m.limbs.length >= 4) {
        m.limbs[0].rotation.x = walkSwing;
        m.limbs[1].rotation.x = -walkSwing;
        m.limbs[2].rotation.x = m.state === 'windup' ? -1.1 : -walkSwing * 0.7;
        m.limbs[3].rotation.x = m.state === 'windup' ? -1.35 : walkSwing * 0.7;
      }
      if (m.wings) {
        const flap = Math.sin(elapsed * 6.5 + i) * 0.35;
        m.wings[0].rotation.y = flap;
        m.wings[1].rotation.y = -flap;
      }
    }
  }

  public dispose() {
    this.clearAll();
    this.geosToDispose.forEach((g) => g.dispose());
    this.matsToDispose.forEach((m) => m.dispose());
  }
}
