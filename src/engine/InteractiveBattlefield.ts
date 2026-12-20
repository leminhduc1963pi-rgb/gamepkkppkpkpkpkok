import * as THREE from 'three';
import { TerrainSystem } from './terrain';
import { VfxSystem } from './vfx';

export type BattlefieldTrapKind =
  | 'energy_mine'
  | 'chain_snare'
  | 'frost_seal'
  | 'fire_geyser'
  | 'void_vortex_trap'
  | 'gravity_well';

export interface BattlefieldTrap {
  id: string;
  kind: BattlefieldTrapKind;
  nameVi: string;
  pos: THREE.Vector3;
  radius: number;
  cooldown: number;
  broken: boolean;
  respawnTimer: number;
  colorHex: number;
  mesh: THREE.Mesh;
}

export interface DestructibleStructure {
  id: string;
  kind: 'bridge' | 'gate' | 'watchtower' | 'wall';
  nameVi: string;
  pos: THREE.Vector3;
  radius: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  respawnTimer: number;
  capturedBy: 'neutral' | 'teamA' | 'teamB';
  group: THREE.Group;
  ringMesh?: THREE.Mesh;
}

export interface EnvironmentalHazardZone {
  id: string;
  kind: 'ice_patch' | 'lava_crack' | 'wind_updraft' | 'river_current';
  nameVi: string;
  pos: THREE.Vector3;
  radius: number;
  forceX: number;
  forceZ: number;
  liftY: number;
  mesh: THREE.Mesh;
}

export interface RollingBoulder {
  id: string;
  pos: THREE.Vector3;
  velX: number;
  velZ: number;
  radius: number;
  originX: number;
  originZ: number;
  mesh: THREE.Mesh;
}

export interface MovingSkyPlatform {
  id: string;
  centerX: number;
  centerZ: number;
  orbitRadius: number;
  altitude: number;
  speed: number;
  phase: number;
  radius: number;
  pos: THREE.Vector3;
  mesh: THREE.Mesh;
}

/**
 * Interactive Destructible Battlefield, Traps & Environmental Hazards — ZERO BoxGeometry!
 * Bridges can collapse, fortress gates can be broken, watchtowers captured, traps dodged/broken,
 * and wind/lava/ice/river/boulder physics actively reshape combat & pursuit.
 */
export class InteractiveBattlefield {
  public readonly group = new THREE.Group();
  public readonly traps: BattlefieldTrap[] = [];
  public readonly structures: DestructibleStructure[] = [];
  public readonly hazards: EnvironmentalHazardZone[] = [];
  public readonly boulders: RollingBoulder[] = [];
  public readonly skyPlatforms: MovingSkyPlatform[] = [];

  private readonly geosToDispose: THREE.BufferGeometry[] = [];
  private readonly matsToDispose: THREE.Material[] = [];

  constructor(
    private terrain: TerrainSystem,
    private readonly vfx: VfxSystem,
  ) {
    this.group.name = 'InteractiveBattlefield';
    this.populateWorldFeatures();
  }

  public setTerrain(terrain: TerrainSystem) {
    this.terrain = terrain;
    this.clearMeshes();
    this.populateWorldFeatures();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geosToDispose.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.matsToDispose.push(m);
    return m;
  }

  private clearMeshes() {
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.traps.length = 0;
    this.structures.length = 0;
    this.hazards.length = 0;
    this.boulders.length = 0;
    this.skyPlatforms.length = 0;
  }

  private populateWorldFeatures() {
    // 1. 2 Collapsible River Bridges (built with arched CylinderGeometry decks + side pillars — 0 BoxGeometry!)
    const bridgeSpots: Array<{ id: string; nameVi: string; x: number; z: number; yaw: number }> = [
      { id: 'bridge-north', nameVi: 'Cầu Cổ Bắc Sông', x: -12, z: -85, yaw: 0.25 },
      { id: 'bridge-south', nameVi: 'Cầu Huyết Chiến Nam', x: 18, z: 68, yaw: -0.2 },
    ];
    for (const bs of bridgeSpots) {
      const grp = new THREE.Group();
      const y = Math.max(0.6, this.terrain.getHeightAt(bs.x, bs.z));
      grp.position.set(bs.x, y, bs.z);
      grp.rotation.y = bs.yaw;

      const stoneMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.78 }));
      const deck = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(3.8, 4.2, 16, 10)), stoneMat);
      deck.rotation.z = Math.PI / 2;
      deck.scale.set(0.32, 1.0, 1.0);
      grp.add(deck);

      for (const sx of [-6.5, 6.5]) {
        for (const sz of [-2.8, 2.8]) {
          const post = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.45, 0.58, 2.6, 8)), stoneMat);
          post.position.set(sx, 1.1, sz);
          grp.add(post);
        }
      }
      this.group.add(grp);
      this.structures.push({
        id: bs.id,
        kind: 'bridge',
        nameVi: bs.nameVi,
        pos: new THREE.Vector3(bs.x, y, bs.z),
        radius: 8.5,
        hp: 1600,
        maxHp: 1600,
        destroyed: false,
        respawnTimer: 0,
        capturedBy: 'neutral',
        group: grp,
      });
    }

    // 2. 2 Destructible Fortress Gates
    const gateSpots: Array<{ id: string; nameVi: string; x: number; z: number; color: number }> = [
      { id: 'gate-east', nameVi: 'Cổng Thành Đông Kiếm Đàn', x: 96, z: -28, color: 0xd97706 },
      { id: 'gate-west', nameVi: 'Cổng Thành Tây Pháo Đài', x: -96, z: 32, color: 0xef4444 },
    ];
    for (const gs of gateSpots) {
      const grp = new THREE.Group();
      const y = this.terrain.getHeightAt(gs.x, gs.z);
      grp.position.set(gs.x, y, gs.z);

      const gateMat = this.trackMat(new THREE.MeshStandardMaterial({ color: gs.color, roughness: 0.45, metalness: 0.6 }));
      const arch = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(4.6, 0.68, 8, 20, Math.PI)), gateMat);
      arch.position.y = 0.2;
      const barrier = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(4.2, 4.2, 0.5, 16)), gateMat);
      barrier.rotation.x = Math.PI / 2;
      barrier.position.y = 2.4;
      barrier.scale.set(1.0, 1.0, 0.14);
      grp.add(arch, barrier);
      this.group.add(grp);

      this.structures.push({
        id: gs.id,
        kind: 'gate',
        nameVi: gs.nameVi,
        pos: new THREE.Vector3(gs.x, y, gs.z),
        radius: 5.5,
        hp: 2200,
        maxHp: 2200,
        destroyed: false,
        respawnTimer: 0,
        capturedBy: 'neutral',
        group: grp,
      });
    }

    // 3. 3 Capturable Strategic Watchtowers
    const towerSpots: Array<{ id: string; nameVi: string; x: number; z: number }> = [
      { id: 'tower-center', nameVi: 'Đài Quan Sát Trung Tâm', x: 0, z: -24 },
      { id: 'tower-north', nameVi: 'Tháp Phong Hỏa Bắc', x: -48, z: -120 },
      { id: 'tower-south', nameVi: 'Tháp Chiến Lược Nam', x: 54, z: 92 },
    ];
    for (const ts of towerSpots) {
      const grp = new THREE.Group();
      const y = this.terrain.getHeightAt(ts.x, ts.z);
      grp.position.set(ts.x, y, ts.z);

      const towerMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 }));
      const spire = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(1.0, 1.8, 7.5, 10)), towerMat);
      spire.position.y = 3.75;
      const cap = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(1.6, 2.2, 8)), towerMat);
      cap.position.y = 8.4;

      const ringMat = this.trackMat(
        new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
      );
      const ring = new THREE.Mesh(this.trackGeo(new THREE.RingGeometry(4.2, 4.9, 28)), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.14;

      grp.add(spire, cap, ring);
      this.group.add(grp);
      this.structures.push({
        id: ts.id,
        kind: 'watchtower',
        nameVi: ts.nameVi,
        pos: new THREE.Vector3(ts.x, y, ts.z),
        radius: 5.2,
        hp: 3000,
        maxHp: 3000,
        destroyed: false,
        respawnTimer: 0,
        capturedBy: 'neutral',
        group: grp,
        ringMesh: ring,
      });
    }

    // 4. 6 Battlefield Traps with Telegraph Rings & Counter-Breakable Crystal Cores
    const trapConfigs: Array<{ kind: BattlefieldTrapKind; nameVi: string; x: number; z: number; col: number }> = [
      { kind: 'energy_mine', nameVi: 'Mìn Năng Lượng', x: -24, z: -18, col: 0x38bdf8 },
      { kind: 'chain_snare', nameVi: 'Bẫy Xích Trói Chân', x: 28, z: -32, col: 0xfacc15 },
      { kind: 'frost_seal', nameVi: 'Ấn Băng Đóng Cứng', x: -34, z: 22, col: 0x67e8f9 },
      { kind: 'fire_geyser', nameVi: 'Hỏa Phún Địa Ngục', x: 32, z: 24, col: 0xf97316 },
      { kind: 'void_vortex_trap', nameVi: 'Bẫy Xoáy Hư Không', x: 0, z: -64, col: 0xa855f7 },
      { kind: 'gravity_well', nameVi: 'Bẫy Trọng Lực Ép Đất', x: -8, z: 54, col: 0xf43f5e },
    ];
    trapConfigs.forEach((tc, idx) => {
      const y = this.terrain.getHeightAt(tc.x, tc.z);
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({ color: tc.col, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
      );
      const ring = new THREE.Mesh(this.trackGeo(new THREE.RingGeometry(1.4, 2.2, 20)), mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(tc.x, y + 0.12, tc.z);

      const core = new THREE.Mesh(this.trackGeo(new THREE.OctahedronGeometry(0.42, 0)), mat);
      core.rotation.x = Math.PI / 2;
      core.position.z = 0.45;
      ring.add(core);

      this.group.add(ring);
      this.traps.push({
        id: `trap-${idx + 1}`,
        kind: tc.kind,
        nameVi: tc.nameVi,
        pos: new THREE.Vector3(tc.x, y, tc.z),
        radius: 2.6,
        cooldown: 0,
        broken: false,
        respawnTimer: 0,
        colorHex: tc.col,
        mesh: ring,
      });
    });

    // 5. Environmental Hazard Zones (Ice, Lava, Wind Updrafts, River Currents)
    const hazardDefs: Array<{
      id: string;
      kind: EnvironmentalHazardZone['kind'];
      nameVi: string;
      x: number;
      z: number;
      radius: number;
      col: number;
      fx: number;
      fz: number;
      lift: number;
    }> = [
      { id: 'haz-wind-1', kind: 'wind_updraft', nameVi: 'Luồng Gió Bốc Thiên', x: -28, z: -48, radius: 5.5, col: 0x38bdf8, fx: 0, fz: 0, lift: 22 },
      { id: 'haz-wind-2', kind: 'wind_updraft', nameVi: 'Vòi Rồng Phong Động', x: 38, z: -46, radius: 5.5, col: 0x2dd4bf, fx: 0, fz: 0, lift: 24 },
      { id: 'haz-ice-1', kind: 'ice_patch', nameVi: 'Mặt Băng Trơn Trượt', x: -46, z: 8, radius: 7.5, col: 0xa5f3fc, fx: 0, fz: 0, lift: 0 },
      { id: 'haz-lava-1', kind: 'lava_crack', nameVi: 'Vùng Dung Nham Rực Cháy', x: 48, z: 12, radius: 6.5, col: 0xff5722, fx: 0, fz: 0, lift: 0 },
      { id: 'haz-river-1', kind: 'river_current', nameVi: 'Dòng Nước Chảy Xiết', x: 0, z: -85, radius: 14.0, col: 0x0ea5e9, fx: 9.5, fz: 1.5, lift: 0 },
    ];
    for (const hd of hazardDefs) {
      const y = this.terrain.getHeightAt(hd.x, hd.z);
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({ color: hd.col, transparent: true, opacity: 0.34, side: THREE.DoubleSide }),
      );
      const disc = new THREE.Mesh(this.trackGeo(new THREE.RingGeometry(0.4, hd.radius, 24)), mat);
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(hd.x, y + 0.09, hd.z);
      this.group.add(disc);
      this.hazards.push({
        id: hd.id,
        kind: hd.kind,
        nameVi: hd.nameVi,
        pos: new THREE.Vector3(hd.x, y, hd.z),
        radius: hd.radius,
        forceX: hd.fx,
        forceZ: hd.fz,
        liftY: hd.lift,
        mesh: disc,
      });
    }

    // 6. Rolling Highland Boulders
    const boulderMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 }));
    for (let b = 0; b < 3; b++) {
      const ox = -68 + b * 68;
      const oz = -112;
      const oy = this.terrain.getHeightAt(ox, oz) + 1.5;
      const mesh = new THREE.Mesh(this.trackGeo(new THREE.DodecahedronGeometry(1.55, 1)), boulderMat);
      mesh.position.set(ox, oy, oz);
      this.group.add(mesh);
      this.boulders.push({
        id: `boulder-${b + 1}`,
        pos: new THREE.Vector3(ox, oy, oz),
        velX: (b - 1) * 2.5,
        velZ: 12.5 + b * 2,
        radius: 1.65,
        originX: ox,
        originZ: oz,
        mesh,
      });
    }

    // 7. 2 Moving Sky Platforms for Aerial Ambush & Perching
    const platMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0x0284c7, emissiveIntensity: 0.4 }));
    for (let p = 0; p < 2; p++) {
      const mesh = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(5.5, 4.2, 0.85, 14)), platMat);
      this.group.add(mesh);
      this.skyPlatforms.push({
        id: `sky-plat-${p + 1}`,
        centerX: 0,
        centerZ: -20,
        orbitRadius: 34 + p * 18,
        altitude: 14 + p * 5,
        speed: p === 0 ? 0.24 : -0.18,
        phase: p * Math.PI,
        radius: 5.5,
        pos: new THREE.Vector3(),
        mesh,
      });
    }
  }

  public clearScenarioWalls() {
    for (let i = this.structures.length - 1; i >= 0; i--) {
      if (this.structures[i].kind === 'wall') {
        this.group.remove(this.structures[i].group);
        this.structures.splice(i, 1);
      }
    }
  }

  public spawnScenarioFortressWall(cx: number, cz: number, wallHp = 240000): DestructibleStructure {
    this.clearScenarioWalls();
    const grp = new THREE.Group();
    const y = this.terrain.getHeightAt(cx, cz);
    grp.position.set(cx, y, cz);

    // Sculpted Citadel Rampart Wall (ZERO BoxGeometry — built from octagonal CylinderGeometry + ConeGeometry!)
    const stoneMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.35 }),
    );
    const trimMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.55, metalness: 0.7 }),
    );

    for (let seg = -2; seg <= 2; seg++) {
      const px = seg * 9.5;
      const wallCol = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(3.8, 4.4, 14.5, 8)), stoneMat);
      wallCol.scale.set(1.35, 1.0, 0.55);
      wallCol.position.set(px, 7.25, 0);
      grp.add(wallCol);

      const turretCap = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(2.6, 4.2, 8)), trimMat);
      turretCap.position.set(px, 16.5, 0);
      grp.add(turretCap);
    }

    const energySeal = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(18.5, 18.5, 0.9, 16)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.42 })),
    );
    energySeal.rotation.x = Math.PI / 2;
    energySeal.scale.set(1.0, 0.25, 0.45);
    energySeal.position.set(0, 6.2, 0);
    grp.add(energySeal);

    this.group.add(grp);
    const wall: DestructibleStructure = {
      id: 'scenario-fortress-wall',
      kind: 'wall',
      nameVi: 'Tường Thành Cổ Đại',
      pos: new THREE.Vector3(cx, y, cz),
      radius: 14.5,
      hp: wallHp,
      maxHp: wallHp,
      destroyed: false,
      respawnTimer: 99999,
      capturedBy: 'teamB',
      group: grp,
    };
    this.structures.push(wall);
    return wall;
  }

  public getScenarioWall(): DestructibleStructure | null {
    for (let i = 0; i < this.structures.length; i++) {
      if (this.structures[i].kind === 'wall') return this.structures[i];
    }
    return null;
  }

  public hitTrapOrStructureAt(
    pos: THREE.Vector3,
    damage: number,
    attackerTeam: 'teamA' | 'teamB' | 'monster',
  ): { hitLabel: string | null } {
    for (let i = 0; i < this.traps.length; i++) {
      const tr = this.traps[i];
      if (tr.broken) continue;
      if (Math.hypot(pos.x - tr.pos.x, pos.z - tr.pos.z) <= tr.radius + 2.4) {
        tr.broken = true;
        tr.respawnTimer = 14;
        tr.mesh.visible = false;
        this.vfx.spawnBurst(tr.pos.x, tr.pos.y + 0.8, tr.pos.z, tr.colorHex, 14, 7.5, 0.85);
        this.vfx.spawnShockwave(tr.pos.x, tr.pos.y + 0.1, tr.pos.z, tr.colorHex, 0.4, 3.8, 0.35);
        return { hitLabel: `Phá hủy ${tr.nameVi}` };
      }
    }

    for (let i = 0; i < this.structures.length; i++) {
      const st = this.structures[i];
      if (st.destroyed) continue;
      if (Math.hypot(pos.x - st.pos.x, pos.z - st.pos.z) <= st.radius + 3.0) {
        if (st.kind === 'watchtower' && attackerTeam !== 'monster') {
          st.capturedBy = attackerTeam;
          if (st.ringMesh) {
            (st.ringMesh.material as THREE.MeshBasicMaterial).color.setHex(
              attackerTeam === 'teamA' ? 0x38bdf8 : 0xf43f5e,
            );
          }
          return { hitLabel: `Chiếm giữ ${st.nameVi}` };
        }
        st.hp = Math.max(0, st.hp - damage);
        if (st.hp <= 0) {
          st.destroyed = true;
          st.respawnTimer = st.kind === 'wall' ? 99999 : 28;
          st.group.visible = false;
          this.vfx.spawnGroundCrack(st.pos.x, st.pos.y, st.pos.z, st.radius * 1.1, true);
          this.vfx.spawnDebrisDust(st.pos.x, st.pos.y, st.pos.z, st.radius, 18);
          this.vfx.spawnShockwave(st.pos.x, st.pos.y + 0.2, st.pos.z, 0xf97316, 0.6, st.radius * 1.4, 0.55);
          return { hitLabel: `${st.nameVi} Sụp Đổ!` };
        }
      }
    }
    return { hitLabel: null };
  }

  public getNearestHazardWarning(pos: THREE.Vector3): string | null {
    for (let i = 0; i < this.traps.length; i++) {
      const tr = this.traps[i];
      if (!tr.broken && tr.cooldown <= 0 && Math.hypot(pos.x - tr.pos.x, pos.z - tr.pos.z) < tr.radius + 4.5) {
        return `Cẩn thận: ${tr.nameVi}`;
      }
    }
    for (let i = 0; i < this.boulders.length; i++) {
      const b = this.boulders[i];
      if (Math.hypot(pos.x - b.pos.x, pos.z - b.pos.z) < b.radius + 5.5) {
        return 'Cảnh báo: Đá Lăn Từ Đỉnh Núi!';
      }
    }
    return null;
  }

  public update(
    dt: number,
    elapsed: number,
    fighters: Array<{
      id: string;
      team: 'teamA' | 'teamB';
      pos: THREE.Vector3;
      dead: boolean;
      grounded: boolean;
      invulnTimer: number;
      hp: number;
      maxHp: number;
      movement: { vx: number; vy: number; vz: number; grounded: boolean; isFlying: boolean; slideTimer: number };
    }>,
    onTrapOrHazardDamage?: (fighterId: string, damage: number, label: string) => void,
  ) {
    // 1. Respawn & animate traps
    for (let i = 0; i < this.traps.length; i++) {
      const tr = this.traps[i];
      if (tr.broken) {
        tr.respawnTimer -= dt;
        if (tr.respawnTimer <= 0) {
          tr.broken = false;
          tr.mesh.visible = true;
        }
        continue;
      }
      if (tr.cooldown > 0) tr.cooldown = Math.max(0, tr.cooldown - dt);
      tr.mesh.rotation.z += dt * 1.8;
    }

    // 2. Respawn destructible bridges & gates
    for (let i = 0; i < this.structures.length; i++) {
      const st = this.structures[i];
      if (st.destroyed) {
        st.respawnTimer -= dt;
        if (st.respawnTimer <= 0) {
          st.destroyed = false;
          st.hp = st.maxHp;
          st.group.visible = true;
        }
      }
    }

    // 3. Update Moving Sky Platforms
    for (let i = 0; i < this.skyPlatforms.length; i++) {
      const sp = this.skyPlatforms[i];
      const ang = elapsed * sp.speed + sp.phase;
      sp.pos.set(
        sp.centerX + Math.cos(ang) * sp.orbitRadius,
        sp.altitude + Math.sin(elapsed * 1.4 + i) * 1.2,
        sp.centerZ + Math.sin(ang) * sp.orbitRadius,
      );
      sp.mesh.position.copy(sp.pos);
    }

    // 4. Update Rolling Boulders
    for (let i = 0; i < this.boulders.length; i++) {
      const b = this.boulders[i];
      b.pos.x += b.velX * dt;
      b.pos.z += b.velZ * dt;
      b.pos.y = this.terrain.getHeightAt(b.pos.x, b.pos.z) + b.radius * 0.85;
      b.mesh.position.copy(b.pos);
      b.mesh.rotation.x += dt * 5.2;
      if (b.pos.z > b.originZ + 125) {
        b.pos.set(b.originX, this.terrain.getHeightAt(b.originX, b.originZ) + b.radius, b.originZ);
      }
    }

    // 5. Interact with Fighters (Hazards, Wind Updrafts, River Currents, Ice, Lava, Traps)
    for (let fIdx = 0; fIdx < fighters.length; fIdx++) {
      const f = fighters[fIdx];
      if (f.dead) continue;
      if (Math.abs(f.pos.x) > 180 || Math.abs(f.pos.z) > 180) continue;
      const alt = f.pos.y - this.terrain.getHeightAt(f.pos.x, f.pos.z);

      for (let h = 0; h < this.hazards.length; h++) {
        const hz = this.hazards[h];
        const dx = f.pos.x - hz.pos.x;
        const dz = f.pos.z - hz.pos.z;
        if (dx * dx + dz * dz > hz.radius * hz.radius) continue;
        if (hz.kind === 'wind_updraft') {
          f.movement.vy = Math.max(f.movement.vy, hz.liftY);
          f.movement.grounded = false;
          f.grounded = false;
        } else if (hz.kind === 'river_current' && f.grounded && alt < 1.2) {
          f.movement.vx += hz.forceX * dt;
          f.movement.vz += hz.forceZ * dt;
        } else if (hz.kind === 'ice_patch' && f.grounded) {
          f.movement.slideTimer = Math.max(f.movement.slideTimer, 0.25);
        } else if (hz.kind === 'lava_crack' && f.grounded && alt < 0.8 && f.invulnTimer <= 0 && Math.random() < 0.04) {
          onTrapOrHazardDamage?.(f.id, Math.round(f.maxHp * 0.03), hz.nameVi);
        }
      }

      if (alt < 2.2 && f.invulnTimer <= 0) {
        for (let t = 0; t < this.traps.length; t++) {
          const tr = this.traps[t];
          if (tr.broken || tr.cooldown > 0) continue;
          const tdx = f.pos.x - tr.pos.x;
          const tdz = f.pos.z - tr.pos.z;
          if (tdx * tdx + tdz * tdz <= tr.radius * tr.radius) {
            tr.cooldown = 5.5;
            this.vfx.spawnShockwave(tr.pos.x, tr.pos.y + 0.1, tr.pos.z, tr.colorHex, 0.4, tr.radius * 1.9, 0.45);
            this.vfx.spawnBurst(tr.pos.x, tr.pos.y + 0.9, tr.pos.z, tr.colorHex, 14, 8, 0.9);
            if (tr.kind === 'fire_geyser' || tr.kind === 'void_vortex_trap' || tr.kind === 'energy_mine') {
              f.movement.vy = Math.max(f.movement.vy, 9.5);
              f.movement.grounded = false;
            }
            onTrapOrHazardDamage?.(f.id, Math.round(f.maxHp * 0.06), tr.nameVi);
          }
        }
      }
    }
  }

  public dispose() {
    this.geosToDispose.forEach((g) => g.dispose());
    this.matsToDispose.forEach((m) => m.dispose());
    this.clearMeshes();
  }
}
