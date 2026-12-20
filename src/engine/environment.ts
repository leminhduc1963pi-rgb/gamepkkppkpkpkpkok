import * as THREE from 'three';
import { GraphicsQuality } from '../types/game';
import { MaterialLibrary } from './materials';
import { SpatialHashGrid } from './SpatialHashGrid';
import {
  ARENA_CENTER,
  ARENA_RADIUS,
  CITADEL_CENTER,
  EAST_SANCTUARY_CENTER,
  riverCenterZ,
  TerrainSystem,
  WARZONE_ANCHORS,
  WEST_FORTRESS_CENTER,
} from './terrain';

export interface SolidObstacle {
  x: number;
  z: number;
  radius: number;
  height: number;
  topY?: number;
}

export interface WorldEnvironment {
  group: THREE.Group;
  obstacles: SolidObstacle[];
  obstacleGrid: SpatialHashGrid<SolidObstacle>;
  brazierLights: THREE.PointLight[];
  waypointCrystal: THREE.Mesh;
  setQuality: (quality: GraphicsQuality) => void;
  triggerFoliageImpulse: (x: number, y: number, z: number, strength?: number) => void;
  update: (elapsed: number, dt?: number) => void;
  dispose: () => void;
}

function makePrng(seed: number) {
  let s = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createWorldEnvironment(
  terrain: TerrainSystem,
  materials: MaterialLibrary,
  isSoftwareGl: boolean,
): WorldEnvironment {
  const group = new THREE.Group();
  group.name = 'ContinentalWorldEnvironment';
  const obstacles: SolidObstacle[] = [];
  const brazierLights: THREE.PointLight[] = [];
  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const rand = makePrng(terrain.seed + 101);

  // =========================================================================
  // 1. OMEGA CITADEL KEEP & ROYAL COURTYARD (North of Citadel Center)
  // =========================================================================
  const citadelGroup = new THREE.Group();
  citadelGroup.name = 'OmegaCitadelKeep';
  const citadelZ = CITADEL_CENTER.y + 62;
  const baseY = terrain.getHeightAt(0, citadelZ);
  citadelGroup.position.set(0, baseY, citadelZ);

  const keepBaseGeo = new THREE.BoxGeometry(34, 14, 22);
  const upperHallGeo = new THREE.BoxGeometry(22, 10, 15);
  const spireGeo = new THREE.ConeGeometry(8.5, 14, 4);
  const towerGeo = new THREE.CylinderGeometry(4.2, 5.0, 24, 8);
  const roofGeo = new THREE.ConeGeometry(5.5, 9, 8);
  geometriesToDispose.push(keepBaseGeo, upperHallGeo, spireGeo, towerGeo, roofGeo);

  const keepBase = new THREE.Mesh(keepBaseGeo, materials.stone);
  keepBase.position.set(0, 7, 0);
  keepBase.castShadow = true;
  keepBase.receiveShadow = true;
  citadelGroup.add(keepBase);

  const upperHall = new THREE.Mesh(upperHallGeo, materials.darkStone);
  upperHall.position.set(0, 19, 1);
  upperHall.castShadow = true;
  citadelGroup.add(upperHall);

  const spire = new THREE.Mesh(spireGeo, materials.goldTrim);
  spire.rotation.y = Math.PI / 4;
  spire.position.set(0, 31, 1);
  spire.castShadow = true;
  citadelGroup.add(spire);

  for (const side of [-1, 1]) {
    const tower = new THREE.Mesh(towerGeo, materials.stone);
    tower.position.set(side * 20, 12, -3);
    tower.castShadow = true;
    tower.receiveShadow = true;
    citadelGroup.add(tower);

    const roof = new THREE.Mesh(roofGeo, materials.darkStone);
    roof.position.set(side * 20, 28, -3);
    roof.castShadow = true;
    citadelGroup.add(roof);

    obstacles.push({ x: side * 20, z: citadelZ - 3, radius: 5.2, height: 24 });
  }
  obstacles.push({ x: 0, z: citadelZ, radius: 16.5, height: 20 });

  // Runic Waypoint Obelisk at Citadel Courtyard
  const obeliskBaseGeo = new THREE.CylinderGeometry(2.6, 3.4, 1.4, 6);
  const obeliskCrystalGeo = new THREE.OctahedronGeometry(1.6, 0);
  geometriesToDispose.push(obeliskBaseGeo, obeliskCrystalGeo);

  const obeliskPedestal = new THREE.Mesh(obeliskBaseGeo, materials.darkStone);
  const obiX = 16;
  const obiZ = CITADEL_CENTER.y + 18;
  const obiY = terrain.getHeightAt(obiX, obiZ);
  obeliskPedestal.position.set(obiX, obiY + 0.7, obiZ);
  obeliskPedestal.castShadow = true;
  obeliskPedestal.receiveShadow = true;
  group.add(obeliskPedestal);

  const waypointCrystal = new THREE.Mesh(obeliskCrystalGeo, materials.crystal);
  waypointCrystal.position.set(obiX, obiY + 3.6, obiZ);
  waypointCrystal.name = 'CitadelWaypointCrystal';
  group.add(waypointCrystal);
  obstacles.push({ x: obiX, z: obiZ, radius: 3.1, height: 5 });

  group.add(citadelGroup);

  // =========================================================================
  // 2. THREE GRAND ARCHED STONE BRIDGES ACROSS CRYSTAL RIVER
  // =========================================================================
  const deckGeo = new THREE.BoxGeometry(15.5, 1.2, 54);
  const railGeo = new THREE.BoxGeometry(0.95, 1.8, 54);
  const postGeo = new THREE.BoxGeometry(1.5, 3.6, 1.5);
  geometriesToDispose.push(deckGeo, railGeo, postGeo);

  for (const bx of [-680, 0, 680]) {
    const bz = riverCenterZ(bx);
    const bridgeGroup = new THREE.Group();
    bridgeGroup.name = `CrystalBridge_${bx}`;

    const deck = new THREE.Mesh(deckGeo, materials.stone);
    deck.position.set(bx, 3.4, bz);
    deck.castShadow = true;
    deck.receiveShadow = true;
    bridgeGroup.add(deck);

    for (const side of [-7.2, 7.2]) {
    const rail = new THREE.Mesh(railGeo, materials.darkStone);
      rail.position.set(bx + side, 4.9, bz);
      rail.castShadow = false;
      bridgeGroup.add(rail);

      for (const pzOffset of [-24, -12, 0, 12, 24]) {
        const post = new THREE.Mesh(postGeo, materials.goldTrim);
        post.position.set(bx + side, 5.6, bz + pzOffset);
        post.castShadow = false;
        bridgeGroup.add(post);
      }
    }
    group.add(bridgeGroup);
  }

  // =========================================================================
  // 3. OBSIDIAN BOSS COLISEUM (85m radius, 12 Rune Pillars)
  // =========================================================================
  const arenaGroup = new THREE.Group();
  arenaGroup.name = 'ObsidianBossColiseum';
  const arenaY = terrain.getHeightAt(ARENA_CENTER.x, ARENA_CENTER.y);

  const ringTrimGeo = new THREE.RingGeometry(ARENA_RADIUS - 2.6, ARENA_RADIUS, 64);
  ringTrimGeo.rotateX(-Math.PI / 2);
  geometriesToDispose.push(ringTrimGeo);
  const ringTrim = new THREE.Mesh(ringTrimGeo, materials.goldTrim);
  ringTrim.position.set(ARENA_CENTER.x, arenaY + 0.08, ARENA_CENTER.y);
  ringTrim.receiveShadow = true;
  arenaGroup.add(ringTrim);

  const pillarGeo = new THREE.CylinderGeometry(2.2, 2.8, 16, 6);
  const capGeo = new THREE.BoxGeometry(5.6, 1.4, 5.6);
  const runeBandGeo = new THREE.CylinderGeometry(2.45, 2.45, 2.8, 6);
  const brazierBowlGeo = new THREE.CylinderGeometry(1.4, 0.75, 1.2, 8);
  const flameOrbGeo = new THREE.OctahedronGeometry(0.9, 1);
  geometriesToDispose.push(pillarGeo, capGeo, runeBandGeo, brazierBowlGeo, flameOrbGeo);

  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const px = ARENA_CENTER.x + Math.cos(ang) * (ARENA_RADIUS - 3.5);
    const pz = ARENA_CENTER.y + Math.sin(ang) * (ARENA_RADIUS - 3.5);
    const py = terrain.getHeightAt(px, pz);

    const pillar = new THREE.Mesh(pillarGeo, materials.darkStone);
    pillar.position.set(px, py + 8, pz);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    arenaGroup.add(pillar);

    const cap = new THREE.Mesh(capGeo, materials.stone);
    cap.position.set(px, py + 16.5, pz);
    cap.castShadow = true;
    arenaGroup.add(cap);

    const band = new THREE.Mesh(runeBandGeo, materials.runeGlow);
    band.position.set(px, py + 9.5, pz);
    arenaGroup.add(band);

    const bx = ARENA_CENTER.x + Math.cos(ang) * (ARENA_RADIUS - 8.5);
    const bz = ARENA_CENTER.y + Math.sin(ang) * (ARENA_RADIUS - 8.5);
    const bowl = new THREE.Mesh(brazierBowlGeo, materials.darkStone);
    bowl.position.set(bx, py + 0.6, bz);
    arenaGroup.add(bowl);

    const flame = new THREE.Mesh(flameOrbGeo, materials.emberCore);
    flame.position.set(bx, py + 1.85, bz);
    arenaGroup.add(flame);

    obstacles.push({ x: px, z: pz, radius: 3.1, height: 16 });
  }
  group.add(arenaGroup);

  // =========================================================================
  // 4. EASTERN SKY-SWORD SANCTUARY (680, -140)
  // =========================================================================
  const eastGroup = new THREE.Group();
  eastGroup.name = 'EasternSwordSanctuary';
  const eastY = terrain.getHeightAt(EAST_SANCTUARY_CENTER.x, EAST_SANCTUARY_CENTER.y);
  const altarGeo = new THREE.CylinderGeometry(18, 22, 1.8, 8);
  const monolithSwordGeo = new THREE.BoxGeometry(1.8, 22, 0.55);
  const giantCrystalGeo = new THREE.OctahedronGeometry(4.2, 0);
  geometriesToDispose.push(altarGeo, monolithSwordGeo, giantCrystalGeo);

  const altar = new THREE.Mesh(altarGeo, materials.stone);
  altar.position.set(EAST_SANCTUARY_CENTER.x, eastY + 0.8, EAST_SANCTUARY_CENTER.y);
  altar.receiveShadow = true;
  eastGroup.add(altar);

  const eastCrystal = new THREE.Mesh(giantCrystalGeo, materials.crystal);
  eastCrystal.position.set(EAST_SANCTUARY_CENTER.x, eastY + 11.5, EAST_SANCTUARY_CENTER.y);
  eastGroup.add(eastCrystal);

  for (let s = 0; s < 6; s++) {
    const ang = (s / 6) * Math.PI * 2;
    const sx = EAST_SANCTUARY_CENTER.x + Math.cos(ang) * 38;
    const sz = EAST_SANCTUARY_CENTER.y + Math.sin(ang) * 38;
    const sy = terrain.getHeightAt(sx, sz);
    const swordMesh = new THREE.Mesh(monolithSwordGeo, s % 2 === 0 ? materials.goldTrim : materials.darkStone);
    swordMesh.position.set(sx, sy + 9, sz);
    swordMesh.rotation.y = -ang;
    swordMesh.rotation.z = 0.16;
    swordMesh.castShadow = true;
    eastGroup.add(swordMesh);
    obstacles.push({ x: sx, z: sz, radius: 2.2, height: 18 });
  }
  group.add(eastGroup);

  // =========================================================================
  // 5. WESTERN SIEGE FORTRESS (-680, -160)
  // =========================================================================
  const westGroup = new THREE.Group();
  westGroup.name = 'WesternSiegeFortress';
  const westY = terrain.getHeightAt(WEST_FORTRESS_CENTER.x, WEST_FORTRESS_CENTER.y);
  const bastionGeo = new THREE.CylinderGeometry(20, 24, 2.2, 6);
  const bannerPoleGeo = new THREE.CylinderGeometry(0.18, 0.18, 12, 6);
  geometriesToDispose.push(bastionGeo, bannerPoleGeo);

  const bastion = new THREE.Mesh(bastionGeo, materials.darkStone);
  bastion.position.set(WEST_FORTRESS_CENTER.x, westY + 1.0, WEST_FORTRESS_CENTER.y);
  bastion.receiveShadow = true;
  westGroup.add(bastion);

  for (let c = 0; c < 4; c++) {
    const ang = (c / 4) * Math.PI * 2 + Math.PI / 4;
    const tx = WEST_FORTRESS_CENTER.x + Math.cos(ang) * 44;
    const tz = WEST_FORTRESS_CENTER.y + Math.sin(ang) * 44;
    const ty = terrain.getHeightAt(tx, tz);
    const ft = new THREE.Mesh(towerGeo, materials.darkStone);
    ft.position.set(tx, ty + 11, tz);
    ft.castShadow = true;
    const fr = new THREE.Mesh(roofGeo, materials.goldTrim);
    fr.position.set(tx, ty + 26, tz);
    westGroup.add(ft, fr);
    obstacles.push({ x: tx, z: tz, radius: 5.0, height: 22 });
  }
  group.add(westGroup);

  // =========================================================================
  // 6. INSTANCED CONTINENTAL FOREST (600 Multi-Tier Trees)
  // =========================================================================
  const treePositions: { x: number; y: number; z: number; scale: number }[] = [];
  for (let i = 0; i < 1800 && treePositions.length < 600; i++) {
    // 55% near the 5 warzones for dense scenic detail, 45% across outer continent
    let x: number;
    let z: number;
    if (i < 1000) {
      const anchor = WARZONE_ANCHORS[i % WARZONE_ANCHORS.length];
      const ang = rand() * Math.PI * 2;
      const r = anchor.radius + 14 + rand() * 240;
      x = anchor.x + Math.cos(ang) * r;
      z = anchor.z + Math.sin(ang) * r;
    } else {
      x = (rand() - 0.5) * 4400;
      z = (rand() - 0.5) * 4400;
    }

    const biome = terrain.getBiomeAt(x, z);
    if (biome !== 'forest' && biome !== 'ruins') continue;
    if (Math.abs(x) < 18 && z > -600 && z < 230) continue; // keep imperial road clear
    const y = terrain.getHeightAt(x, z);
    if (y < 0.25 || y > 28) continue;
    treePositions.push({ x, y, z, scale: 1.05 + rand() * 0.95 });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.52, 3.6, 6);
  trunkGeo.translate(0, 1.8, 0);
  const cone1Geo = new THREE.ConeGeometry(2.3, 3.4, 6);
  cone1Geo.translate(0, 3.8, 0);
  const cone2Geo = new THREE.ConeGeometry(1.75, 2.9, 6);
  cone2Geo.translate(0, 5.5, 0);
  const cone3Geo = new THREE.ConeGeometry(1.15, 2.4, 6);
  cone3Geo.translate(0, 7.0, 0);
  geometriesToDispose.push(trunkGeo, cone1Geo, cone2Geo, cone3Geo);

  const treeCount = treePositions.length;
  const trunkInst = new THREE.InstancedMesh(trunkGeo, materials.bark, treeCount);
  const canopy1Inst = new THREE.InstancedMesh(cone1Geo, materials.foliage, treeCount);
  const canopy2Inst = new THREE.InstancedMesh(cone2Geo, materials.foliage, treeCount);
  const canopy3Inst = new THREE.InstancedMesh(cone3Geo, materials.foliage, treeCount);

  trunkInst.castShadow = false;
  trunkInst.receiveShadow = false;
  canopy1Inst.castShadow = false;
  canopy2Inst.castShadow = false;
  canopy3Inst.castShadow = false;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const tintAlt = new THREE.Color();
  treePositions.forEach((tp, idx) => {
    dummy.position.set(tp.x, tp.y, tp.z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(tp.scale * (0.9 + rand() * 0.2), tp.scale, tp.scale * (0.9 + rand() * 0.2));
    dummy.updateMatrix();

    trunkInst.setMatrixAt(idx, dummy.matrix);
    canopy1Inst.setMatrixAt(idx, dummy.matrix);
    canopy2Inst.setMatrixAt(idx, dummy.matrix);
    canopy3Inst.setMatrixAt(idx, dummy.matrix);

    const isRuins = terrain.getBiomeAt(tp.x, tp.z) === 'ruins';
    if (isRuins) {
      tint.setHSL(0.29 + (rand() - 0.5) * 0.05, 0.35, 0.24 + rand() * 0.08);
    } else {
      tint.setHSL(0.32 + (rand() - 0.5) * 0.06, 0.52, 0.32 + rand() * 0.12);
    }
    canopy1Inst.setColorAt(idx, tint);
    tintAlt.copy(tint).offsetHSL(0, 0, 0.04);
    canopy2Inst.setColorAt(idx, tintAlt);
    tintAlt.copy(tint).offsetHSL(0, 0, 0.08);
    canopy3Inst.setColorAt(idx, tintAlt);

    obstacles.push({ x: tp.x, z: tp.z, radius: 0.75 * tp.scale, height: 7 * tp.scale });
  });

  trunkInst.instanceMatrix.needsUpdate = true;
  canopy1Inst.instanceMatrix.needsUpdate = true;
  canopy2Inst.instanceMatrix.needsUpdate = true;
  canopy3Inst.instanceMatrix.needsUpdate = true;
  if (canopy1Inst.instanceColor) canopy1Inst.instanceColor.needsUpdate = true;
  if (canopy2Inst.instanceColor) canopy2Inst.instanceColor.needsUpdate = true;
  if (canopy3Inst.instanceColor) canopy3Inst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  canopy1Inst.computeBoundingSphere();
  canopy2Inst.computeBoundingSphere();
  canopy3Inst.computeBoundingSphere();
  group.add(trunkInst, canopy1Inst, canopy2Inst, canopy3Inst);

  // =========================================================================
  // 7. INSTANCED BOULDERS & CRYSTAL SPIRES ACROSS CONTINENT
  // =========================================================================
  const rockGeo = new THREE.DodecahedronGeometry(1.5, 0);
  const spireCrystalGeo = new THREE.ConeGeometry(0.95, 5.2, 5);
  spireCrystalGeo.translate(0, 2.6, 0);
  geometriesToDispose.push(rockGeo, spireCrystalGeo);

  const rockCount = 200;
  const rockInst = new THREE.InstancedMesh(rockGeo, materials.stone, rockCount);
  rockInst.castShadow = false;
  rockInst.receiveShadow = true;

  let placedRocks = 0;
  for (let i = 0; i < 900 && placedRocks < rockCount; i++) {
    const useWarzone = i < 550;
    let x: number;
    let z: number;
    if (useWarzone) {
      const anchor = WARZONE_ANCHORS[i % WARZONE_ANCHORS.length];
      const ang = rand() * Math.PI * 2;
      const r = anchor.radius + 10 + rand() * 260;
      x = anchor.x + Math.cos(ang) * r;
      z = anchor.z + Math.sin(ang) * r;
    } else {
      x = (rand() - 0.5) * 4400;
      z = (rand() - 0.5) * 4400;
    }

    const biome = terrain.getBiomeAt(x, z);
    if (biome === 'citadel' || biome === 'arena' || biome === 'river') continue;
    if (Math.abs(x) < 16 && z > -600 && z < 230) continue;
    const y = terrain.getHeightAt(x, z);
    if (y < -0.2) continue;

    const sx = 0.8 + rand() * 2.2;
    const sy = 0.65 + rand() * 1.8;
    const sz = 0.8 + rand() * 2.2;
    dummy.position.set(x, y + sy * 0.35, z);
    dummy.rotation.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rockInst.setMatrixAt(placedRocks, dummy.matrix);
    obstacles.push({ x, z, radius: Math.max(sx, sz) * 1.15, height: sy * 1.8 });
    placedRocks++;
  }
  rockInst.count = placedRocks;
  rockInst.instanceMatrix.needsUpdate = true;
  rockInst.computeBoundingSphere();
  group.add(rockInst);

  // Glowing Crystal Spires near sanctuaries, riverbanks & arena edges
  const crystalCount = 95;
  const crystalInst = new THREE.InstancedMesh(spireCrystalGeo, materials.crystal, crystalCount);
  let placedCrystals = 0;
  for (let i = 0; i < 260 && placedCrystals < crystalCount; i++) {
    const anchor = WARZONE_ANCHORS[i % WARZONE_ANCHORS.length];
    const ang = rand() * Math.PI * 2;
    const r = anchor.radius + 6 + rand() * 145;
    const x = anchor.x + Math.cos(ang) * r;
    const z = anchor.z + Math.sin(ang) * r;
    const y = terrain.getHeightAt(x, z);
    if (y < -0.2) continue;
    const sc = 0.65 + rand() * 1.35;
    dummy.position.set(x, y - 0.2, z);
    dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
    dummy.scale.set(sc, sc * (0.9 + rand() * 0.6), sc);
    dummy.updateMatrix();
    crystalInst.setMatrixAt(placedCrystals, dummy.matrix);
    placedCrystals++;
  }
  crystalInst.count = placedCrystals;
  crystalInst.instanceMatrix.needsUpdate = true;
  crystalInst.computeBoundingSphere();
  group.add(crystalInst);

  // Towering Cliff Crags framing ridges & warzone horizons
  const cliffGeo = new THREE.ConeGeometry(4.4, 14.0, 5);
  cliffGeo.translate(0, 6.2, 0);
  geometriesToDispose.push(cliffGeo);
  const cliffCount = 60;
  const cliffInst = new THREE.InstancedMesh(cliffGeo, materials.darkStone, cliffCount);
  cliffInst.castShadow = false;
  cliffInst.receiveShadow = true;
  let placedCliffs = 0;
  for (let i = 0; i < 360 && placedCliffs < cliffCount; i++) {
    const anchor = WARZONE_ANCHORS[i % WARZONE_ANCHORS.length];
    const ang = rand() * Math.PI * 2;
    const r = anchor.radius + 68 + rand() * 210;
    const x = anchor.x + Math.cos(ang) * r;
    const z = anchor.z + Math.sin(ang) * r;
    if (Math.abs(x) < 20 && z > -620 && z < 240) continue;
    const biome = terrain.getBiomeAt(x, z);
    if (biome === 'river' || biome === 'citadel' || biome === 'arena') continue;
    const y = terrain.getHeightAt(x, z);
    if (y < 4.5) continue;
    const sc = 0.9 + rand() * 1.6;
    dummy.position.set(x, y - 1.2, z);
    dummy.rotation.set((rand() - 0.5) * 0.18, rand() * Math.PI * 2, (rand() - 0.5) * 0.18);
    dummy.scale.set(sc * (0.8 + rand() * 0.5), sc * (0.85 + rand() * 0.7), sc * (0.8 + rand() * 0.5));
    dummy.updateMatrix();
    cliffInst.setMatrixAt(placedCliffs, dummy.matrix);
    obstacles.push({ x, z, radius: 3.8 * sc, height: 12 * sc });
    placedCliffs++;
  }
  cliffInst.count = placedCliffs;
  cliffInst.instanceMatrix.needsUpdate = true;
  cliffInst.computeBoundingSphere();
  group.add(cliffInst);

  // =========================================================================
  // 8. INSTANCED WIND-SWAYING GRASS FIELD (2,200 blades around warzones)
  // =========================================================================
  const grassGeo = new THREE.ConeGeometry(0.12, 0.78, 3);
  grassGeo.translate(0, 0.39, 0);
  geometriesToDispose.push(grassGeo);

  const MAX_GRASS = 2200;
  const grassInst = new THREE.InstancedMesh(grassGeo, materials.grassBlade, MAX_GRASS);
  grassInst.name = 'WindGrassField';
  grassInst.receiveShadow = false;
  grassInst.castShadow = false;

  let gCount = 0;
  for (let i = 0; i < 6500 && gCount < MAX_GRASS; i++) {
    const anchor = WARZONE_ANCHORS[i % WARZONE_ANCHORS.length];
    const ang = rand() * Math.PI * 2;
    const r = 12 + rand() * 175;
    const x = anchor.x + Math.cos(ang) * r;
    const z = anchor.z + Math.sin(ang) * r;
    const biome = terrain.getBiomeAt(x, z);
    if (biome !== 'forest' && biome !== 'ruins') continue;
    if (Math.abs(x) < 12 && z > -600 && z < 230) continue;
    const y = terrain.getHeightAt(x, z);
    if (y < 0.1 || y > 18) continue;

    dummy.position.set(x, y - 0.04, z);
    dummy.rotation.set((rand() - 0.5) * 0.15, rand() * Math.PI * 2, (rand() - 0.5) * 0.15);
    const sc = 0.8 + rand() * 0.85;
    dummy.scale.set(sc, sc * (0.85 + rand() * 0.5), sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(gCount, dummy.matrix);

    tint.setHSL(0.28 + (rand() - 0.5) * 0.05, 0.48, 0.32 + rand() * 0.16);
    grassInst.setColorAt(gCount, tint);
    gCount++;
  }
  grassInst.count = gCount;
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  group.add(grassInst);

  let envFrame = 0;
  const setQuality = (quality: GraphicsQuality) => {
    const richShader = quality === 'high' || quality === 'ultra' || quality === 'cinematic';
    materials.setShaderDetail(richShader);
    materials.windShaderUniforms.uWindEnabled.value = quality === 'low' ? 0 : 1;
    if (quality === 'ultra' || quality === 'cinematic') {
      grassInst.count = gCount;
      grassInst.visible = true;
    } else if (quality === 'high') {
      grassInst.count = Math.floor(gCount * 0.72);
      grassInst.visible = true;
    } else if (quality === 'medium') {
      grassInst.count = Math.floor(gCount * 0.34);
      grassInst.visible = true;
    } else {
      grassInst.count = 0;
      grassInst.visible = false;
    }
  };

  const triggerFoliageImpulse = (x: number, y: number, z: number, strength = 1.0) => {
    materials.windShaderUniforms.uShockOrigin.value.set(x, y, z);
    materials.windShaderUniforms.uShockStrength.value = Math.max(
      materials.windShaderUniforms.uShockStrength.value,
      THREE.MathUtils.clamp(strength, 0.2, 1.8),
    );
  };

  const update = (elapsed: number, dt = 0.016) => {
    waypointCrystal.rotation.y = elapsed * 0.9;
    waypointCrystal.position.y = obiY + 3.6 + Math.sin(elapsed * 2.2) * 0.28;

    eastCrystal.rotation.y = -elapsed * 0.65;
    eastCrystal.position.y = eastY + 11.5 + Math.sin(elapsed * 1.7) * 0.5;

    envFrame = (envFrame + 1) & 3;
    if (envFrame === 0) {
      for (let i = 0; i < brazierLights.length; i++) {
        brazierLights[i].intensity = 3.2 + Math.sin(elapsed * 9.5 + i * 1.7) * 0.7;
      }
    }

    if (materials.windShaderUniforms.uShockStrength.value > 0.005) {
      materials.windShaderUniforms.uShockStrength.value = THREE.MathUtils.damp(
        materials.windShaderUniforms.uShockStrength.value,
        0,
        4.5,
        dt,
      );
    }
  };

  // Pre-cache exact terrain topY for every static obstacle and index them into an O(1) SpatialHashGrid
  const obstacleGrid = new SpatialHashGrid<SolidObstacle>(18);
  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    ob.topY = terrain.getHeightAt(ob.x, ob.z) + ob.height;
    obstacleGrid.insert(`obs-${i}`, ob.x, ob.z, ob.radius, ob);
  }

  // Freeze all static world matrices once so Three.js skips hundreds of matrix recalculations per frame
  group.updateMatrixWorld(true);
  group.traverse((obj) => {
    if (obj === waypointCrystal || obj === eastCrystal || obj === group) return;
    obj.matrixAutoUpdate = false;
  });

  return {
    group,
    obstacles,
    obstacleGrid,
    brazierLights,
    waypointCrystal,
    setQuality,
    triggerFoliageImpulse,
    update,
    dispose: () => {
      geometriesToDispose.forEach((g) => g.dispose());
    },
  };
}
