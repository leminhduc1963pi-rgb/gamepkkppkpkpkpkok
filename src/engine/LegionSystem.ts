import * as THREE from 'three';
import { SpatialEntry, SpatialHashGrid } from './SpatialHashGrid';
import { TerrainSystem, WARZONE_ANCHORS } from './terrain';
import { VfxSystem } from './vfx';

interface SoldierUnit {
  id: string;
  team: 'teamA' | 'teamB';
  warzoneIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  attackCd: number;
  respawnCd: number;
  swingTimer: number;
  seed: number;
}

const SOLDIER_COUNT = 72; // 36 Azure Legion vs 36 Crimson Legion (4 draw calls total)

export class LegionSystem {
  public readonly group = new THREE.Group();
  public readonly units: SoldierUnit[] = [];
  private frameParity = 0;
  private readonly grid = new SpatialHashGrid<SoldierUnit>(14);
  private readonly _neighbors: SpatialEntry<SoldierUnit>[] = [];

  private bodyInst: THREE.InstancedMesh;
  private headInst: THREE.InstancedMesh;
  private bladeInst: THREE.InstancedMesh;
  private shieldInst: THREE.InstancedMesh;

  private readonly dummy = new THREE.Object3D();
  private readonly colorTmp = new THREE.Color();
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];

  constructor(
    private terrain: TerrainSystem,
    private readonly vfx: VfxSystem,
  ) {
    this.group.name = 'ContinentalLegionArmies';

    // Sculpted organic soldier geometries (zero BoxGeometry)
    const bodyGeo = new THREE.CapsuleGeometry(0.22, 0.56, 4, 8);
    bodyGeo.translate(0, 0.65, 0);
    const headGeo = new THREE.SphereGeometry(0.16, 8, 6);
    headGeo.translate(0, 1.32, 0);
    const bladeGeo = new THREE.ConeGeometry(0.06, 0.98, 4);
    bladeGeo.translate(0.28, 1.05, 0.35);
    const shieldGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.08, 8);
    shieldGeo.rotateZ(Math.PI / 2);
    shieldGeo.translate(-0.28, 0.82, 0.16);

    this.geos.push(bodyGeo, headGeo, bladeGeo, shieldGeo);

    const armorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.42,
      metalness: 0.65,
    });
    const helmMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.32,
      metalness: 0.78,
    });
    const bladeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
    });
    const shieldMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.75,
    });

    this.mats.push(armorMat, helmMat, bladeMat, shieldMat);

    this.bodyInst = new THREE.InstancedMesh(bodyGeo, armorMat, SOLDIER_COUNT);
    this.headInst = new THREE.InstancedMesh(headGeo, helmMat, SOLDIER_COUNT);
    this.bladeInst = new THREE.InstancedMesh(bladeGeo, bladeMat, SOLDIER_COUNT);
    this.shieldInst = new THREE.InstancedMesh(shieldGeo, shieldMat, SOLDIER_COUNT);

    [this.bodyInst, this.headInst, this.bladeInst, this.shieldInst].forEach((inst) => {
      inst.frustumCulled = false;
      inst.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SOLDIER_COUNT * 3), 3);
      this.group.add(inst);
    });
    this.bodyInst.castShadow = false;

    this.spawnAllSoldiers();
  }

  public reconfigureTerrain(terrain: TerrainSystem) {
    this.terrain = terrain;
    this.units.length = 0;
    this.spawnAllSoldiers();
  }

  private spawnAllSoldiers() {
    for (let i = 0; i < SOLDIER_COUNT; i++) {
      const team: 'teamA' | 'teamB' = i % 2 === 0 ? 'teamA' : 'teamB';
      const warzoneIdx = i % WARZONE_ANCHORS.length;
      const anchor = WARZONE_ANCHORS[warzoneIdx];
      const sideX = team === 'teamA' ? -24 : 24;
      const x = anchor.x + sideX + (Math.random() - 0.5) * 28;
      const z = anchor.z + (Math.random() - 0.5) * 34;
      const y = this.terrain.getHeightAt(x, z);

      this.units.push({
        id: `legion-${i}`,
        team,
        warzoneIdx,
        x,
        y,
        z,
        yaw: team === 'teamA' ? Math.PI * 0.5 : -Math.PI * 0.5,
        hp: 100,
        maxHp: 100,
        attackCd: Math.random() * 0.8,
        respawnCd: 0,
        swingTimer: 0,
        seed: i * 1.37,
      });

      this.colorTmp.setHex(team === 'teamA' ? 0x1d4ed8 : 0xbe123c);
      this.bodyInst.setColorAt(i, this.colorTmp);
      this.colorTmp.setHex(team === 'teamA' ? 0x93c5fd : 0xfda4af);
      this.headInst.setColorAt(i, this.colorTmp);
      this.colorTmp.setHex(team === 'teamA' ? 0x38bdf8 : 0xf97316);
      this.bladeInst.setColorAt(i, this.colorTmp);
      this.colorTmp.setHex(team === 'teamA' ? 0x0ea5e9 : 0xe11d48);
      this.shieldInst.setColorAt(i, this.colorTmp);
    }
    if (this.bodyInst.instanceColor) this.bodyInst.instanceColor.needsUpdate = true;
    if (this.headInst.instanceColor) this.headInst.instanceColor.needsUpdate = true;
    if (this.bladeInst.instanceColor) this.bladeInst.instanceColor.needsUpdate = true;
    if (this.shieldInst.instanceColor) this.shieldInst.instanceColor.needsUpdate = true;
  }

  public update(dt: number, elapsed: number, onClash?: (x: number, y: number, z: number) => void) {
    this.frameParity = (this.frameParity + 1) & 1;

    // Populate O(1) Spatial Hash Grid
    this.grid.clear();
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.hp > 0) {
        this.grid.insert(u.id, u.x, u.z, 0.7, u);
      }
    }

    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.hp <= 0) {
        u.respawnCd -= dt;
        if (u.respawnCd <= 0) {
          const anchor = WARZONE_ANCHORS[u.warzoneIdx];
          const sideX = u.team === 'teamA' ? -28 : 28;
          u.x = anchor.x + sideX + (Math.random() - 0.5) * 20;
          u.z = anchor.z + (Math.random() - 0.5) * 26;
          u.hp = u.maxHp;
        } else {
          this.dummy.position.set(0, -999, 0);
          this.dummy.scale.setScalar(0.001);
          this.dummy.updateMatrix();
          this.bodyInst.setMatrixAt(i, this.dummy.matrix);
          this.headInst.setMatrixAt(i, this.dummy.matrix);
          this.bladeInst.setMatrixAt(i, this.dummy.matrix);
          this.shieldInst.setMatrixAt(i, this.dummy.matrix);
          continue;
        }
      }

      if (u.attackCd > 0) u.attackCd -= dt;
      if (u.swingTimer > 0) u.swingTimer = Math.max(0, u.swingTimer - dt);

      // O(1) Spatial Hash Neighbor Lookup within 45m
      const candidates = this.grid.queryRadius(u.x, u.z, 45, this._neighbors);
      let best: SoldierUnit | null = null;
      let bestDistSq = 45 * 45;
      for (let j = 0; j < candidates.length; j++) {
        const o = candidates[j].item;
        if (o.team === u.team || o.hp <= 0) continue;
        const dx = o.x - u.x;
        const dz = o.z - u.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          best = o;
        }
      }

      let moving = false;
      if (best) {
        const dx = best.x - u.x;
        const dz = best.z - u.z;
        const d = Math.sqrt(bestDistSq);
        u.yaw = Math.atan2(dx, dz);
        if (d > 2.0) {
          const spd = 6.8;
          u.x += (dx / d) * spd * dt;
          u.z += (dz / d) * spd * dt;
          moving = true;
        } else if (u.attackCd <= 0) {
          u.attackCd = 0.85 + Math.random() * 0.45;
          u.swingTimer = 0.25;
          best.hp -= 24 + Math.random() * 14;
          const cx = (u.x + best.x) * 0.5;
          const cy = u.y + 1.1;
          const cz = (u.z + best.z) * 0.5;
          onClash?.(cx, cy, cz);
          if (Math.random() < 0.28) {
            this.vfx.spawnBurst(
              cx,
              cy,
              cz,
              u.team === 'teamA' ? 0x38bdf8 : 0xf97316,
              4,
              4.2,
              0.55,
            );
          }
          if (best.hp <= 0) {
            best.respawnCd = 4.5 + Math.random() * 2.5;
          }
        }
      } else {
        const anchor = WARZONE_ANCHORS[u.warzoneIdx];
        const dx = anchor.x - u.x;
        const dz = anchor.z - u.z;
        const d = Math.hypot(dx, dz);
        if (d > 10) {
          u.yaw = Math.atan2(dx, dz);
          u.x += (dx / d) * 6.0 * dt;
          u.z += (dz / d) * 6.0 * dt;
          moving = true;
        }
      }

      if (moving || (i & 1) === this.frameParity) {
        u.y = this.terrain.getHeightAt(u.x, u.z);
      }
      const bob = moving ? Math.abs(Math.sin(elapsed * 9 + u.seed)) * 0.14 : 0;

      this.dummy.position.set(u.x, u.y + bob, u.z);
      this.dummy.rotation.set(0, u.yaw, 0);
      this.dummy.scale.setScalar(1.0);
      this.dummy.updateMatrix();
      this.bodyInst.setMatrixAt(i, this.dummy.matrix);
      this.headInst.setMatrixAt(i, this.dummy.matrix);
      this.shieldInst.setMatrixAt(i, this.dummy.matrix);

      if (u.swingTimer > 0) {
        this.dummy.rotation.set(Math.sin((u.swingTimer / 0.25) * Math.PI) * 0.9, u.yaw, 0);
        this.dummy.updateMatrix();
      }
      this.bladeInst.setMatrixAt(i, this.dummy.matrix);
    }

    this.bodyInst.instanceMatrix.needsUpdate = true;
    this.headInst.instanceMatrix.needsUpdate = true;
    this.bladeInst.instanceMatrix.needsUpdate = true;
    this.shieldInst.instanceMatrix.needsUpdate = true;
  }

  public dispose() {
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
  }
}
