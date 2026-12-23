import * as THREE from 'three';
import { ExtendedWeaponStyle } from './ClassDatabase';
import { WeaponCatalogItem, WeaponCoreStyle, WeaponGuardStyle } from './EquipmentDatabase';

export interface WeaponBuildMaterials {
  bladeMat: THREE.Material;
  trimMat: THREE.Material;
  handleMat: THREE.Material;
  glowMat: THREE.Material;
  haloMat: THREE.Material;
}

export interface WeaponBuildResult {
  tipY: number;
  orbitRings: THREE.Object3D[];
  floatingRunes: THREE.Object3D[];
}

function makeBeveledBladeGeo(
  points: Array<[number, number]>,
  depth = 0.045,
  bevelThickness = 0.018,
  bevelSize = 0.018,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 2,
    steps: 1,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

function makeOrnateHiltGeo(length: number, radius: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -0.22),
    new THREE.Vector2(radius * 1.65, -0.18),
    new THREE.Vector2(radius * 0.85, -0.12),
    new THREE.Vector2(radius * 1.05, 0.0),
    new THREE.Vector2(radius * 0.92, length * 0.45),
    new THREE.Vector2(radius * 1.25, length * 0.82),
    new THREE.Vector2(radius * 1.45, length),
    new THREE.Vector2(0.001, length + 0.02),
  ];
  return new THREE.LatheGeometry(pts, 10);
}

function addOrnateCore(
  parent: THREE.Group,
  y: number,
  coreStyle: WeaponCoreStyle,
  scale: number,
  mats: WeaponBuildMaterials,
): void {
  if (coreStyle === 'crystal') {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11 * scale, 0), mats.glowMat);
    gem.position.set(0, y, 0);
    gem.scale.set(0.85, 1.35, 0.85);
    parent.add(gem);
  } else if (coreStyle === 'singularity') {
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.095 * scale, 1), mats.handleMat);
    orb.position.set(0, y, 0);
    const aura = new THREE.Mesh(new THREE.TorusGeometry(0.14 * scale, 0.018 * scale, 6, 18), mats.glowMat);
    aura.position.set(0, y, 0);
    parent.add(orb, aura);
  } else if (coreStyle === 'flame') {
    for (let k = -1; k <= 1; k++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.055 * scale, 0.24 * scale, 4), mats.glowMat);
      spike.position.set(k * 0.055 * scale, y + (k === 0 ? 0.04 : 0), 0);
      spike.rotation.z = -k * 0.38;
      parent.add(spike);
    }
  } else {
    const starA = new THREE.Mesh(new THREE.OctahedronGeometry(0.1 * scale, 0), mats.glowMat);
    starA.position.set(0, y, 0);
    const starB = new THREE.Mesh(new THREE.OctahedronGeometry(0.1 * scale, 0), mats.trimMat);
    starB.position.set(0, y, 0);
    starB.rotation.set(Math.PI / 4, Math.PI / 4, 0);
    parent.add(starA, starB);
  }
}

function addOrnateGuard(
  parent: THREE.Group,
  y: number,
  guardStyle: WeaponGuardStyle,
  widthScale: number,
  mats: WeaponBuildMaterials,
  orbitRings: THREE.Object3D[],
): void {
  if (guardStyle === 'winged') {
    for (const side of [-1, 1]) {
      const wingGeo = makeBeveledBladeGeo(
        [
          [0, -0.04],
          [side * 0.36 * widthScale, 0.14],
          [side * 0.48 * widthScale, 0.32],
          [side * 0.24 * widthScale, 0.16],
          [0, 0.08],
        ],
        0.045,
        0.012,
        0.012,
      );
      const wing = new THREE.Mesh(wingGeo, mats.trimMat);
      wing.position.set(0, y, 0);
      parent.add(wing);
    }
  } else if (guardStyle === 'halo') {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.24 * widthScale, 0.026, 8, 22), mats.haloMat);
    halo.position.set(0, y + 0.06, 0);
    parent.add(halo);
    orbitRings.push(halo);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.56 * widthScale, 8), mats.trimMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, y, 0);
    parent.add(bar);
  } else if (guardStyle === 'dragon') {
    for (const side of [-1, 1]) {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.36 * widthScale, 5), mats.trimMat);
      fang.position.set(side * 0.18 * widthScale, y + 0.08, 0);
      fang.rotation.z = -side * 1.05;
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.24 * widthScale, 5), mats.glowMat);
      horn.position.set(side * 0.13 * widthScale, y - 0.04, 0);
      horn.rotation.z = -side * 2.1;
      parent.add(fang, horn);
    }
  } else if (guardStyle === 'prism') {
    const prismGeo = makeBeveledBladeGeo(
      [
        [-0.36 * widthScale, 0.04],
        [0, 0.15],
        [0.36 * widthScale, 0.04],
        [0.24 * widthScale, -0.07],
        [0, -0.03],
        [-0.24 * widthScale, -0.07],
      ],
      0.065,
      0.015,
      0.015,
    );
    const guard = new THREE.Mesh(prismGeo, mats.trimMat);
    guard.position.set(0, y, 0);
    parent.add(guard);
  } else {
    const crescent = new THREE.Mesh(
      new THREE.TorusGeometry(0.28 * widthScale, 0.03, 6, 18, Math.PI * 1.15),
      mats.trimMat,
    );
    crescent.position.set(0, y + 0.18, 0);
    crescent.rotation.z = Math.PI + 0.22;
    parent.add(crescent);
  }
}

function addOrbitalAccents(
  parent: THREE.Group,
  centerY: number,
  radius: number,
  haloCount: number,
  runeCount: number,
  mats: WeaponBuildMaterials,
  orbitRings: THREE.Object3D[],
  floatingRunes: THREE.Object3D[],
): void {
  for (let h = 0; h < haloCount; h++) {
    const r = radius + h * 0.095;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.016, 6, 22), mats.haloMat);
    ring.position.set(0, centerY + h * 0.24, 0);
    ring.rotation.x = Math.PI * (0.28 + h * 0.22);
    ring.rotation.y = h * 0.85;
    parent.add(ring);
    orbitRings.push(ring);
  }

  for (let r = 0; r < runeCount; r++) {
    const angle = (r / Math.max(1, runeCount)) * Math.PI * 2;
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), mats.glowMat);
    shard.scale.set(0.75, 1.55, 0.75);
    const orbitR = radius + 0.14;
    shard.position.set(
      Math.cos(angle) * orbitR,
      centerY + 0.2 + (r % 3) * 0.28,
      Math.sin(angle) * orbitR,
    );
    shard.userData = { baseAngle: angle, orbitR, baseY: shard.position.y, speed: 1.8 + (r % 3) * 0.6 };
    parent.add(shard);
    floatingRunes.push(shard);
  }
}

export function buildOrnateWeaponMeshes(
  weaponSocket: THREE.Group,
  offhandSocket: THREE.Group,
  spec: WeaponCatalogItem | null,
  fallbackStyle: ExtendedWeaponStyle,
  mats: WeaponBuildMaterials,
): WeaponBuildResult {
  const orbitRings: THREE.Object3D[] = [];
  const floatingRunes: THREE.Object3D[] = [];

  const style = spec?.weaponStyle ?? fallbackStyle;
  const variant = spec?.silhouetteVariant ?? 0;
  const guardStyle = spec?.guardStyle ?? 'winged';
  const coreStyle = spec?.coreStyle ?? 'crystal';
  const haloCount = spec?.orbitalHaloCount ?? 1;
  const runeCount = spec?.floatingRuneCount ?? 3;
  const wScale = spec ? THREE.MathUtils.clamp(spec.scaleMultiplier * 0.62, 1.15, 1.78) : 1.32;

  const mainGroup = new THREE.Group();
  mainGroup.scale.set(wScale, wScale * 1.05, wScale);
  weaponSocket.add(mainGroup);

  const hilt = new THREE.Mesh(makeOrnateHiltGeo(0.32, 0.03), mats.handleMat);
  hilt.position.y = 0.04;
  mainGroup.add(hilt);

  let localTipY = 1.75;

  if (style === 'runeblade') {
    const bladeLen = 1.62 + variant * 0.08;
    const width = 0.12 + (variant % 2) * 0.025;
    const bladeGeo = makeBeveledBladeGeo([
      [-width, 0.34],
      [-width * 1.18, 0.34 + bladeLen * 0.52],
      [-width * 0.65, 0.34 + bladeLen * 0.84],
      [0, 0.34 + bladeLen],
      [width * 0.65, 0.34 + bladeLen * 0.84],
      [width * 1.18, 0.34 + bladeLen * 0.52],
      [width, 0.34],
    ]);
    const blade = new THREE.Mesh(bladeGeo, mats.bladeMat);
    const coreStrip = new THREE.Mesh(
      makeBeveledBladeGeo(
        [
          [-0.032, 0.42],
          [-0.045, 0.34 + bladeLen * 0.72],
          [0, 0.34 + bladeLen * 0.92],
          [0.045, 0.34 + bladeLen * 0.72],
          [0.032, 0.42],
        ],
        0.062,
        0.008,
        0.008,
      ),
      mats.glowMat,
    );
    mainGroup.add(blade, coreStrip);
    addOrnateGuard(mainGroup, 0.32, guardStyle, 1.15, mats, orbitRings);
    addOrnateCore(mainGroup, 0.34, coreStyle, 1.05, mats);
    addOrbitalAccents(mainGroup, 0.85, 0.28, haloCount, runeCount, mats, orbitRings, floatingRunes);
    localTipY = 0.36 + bladeLen;
  } else if (style === 'greatsword') {
    const bladeLen = 1.92 + variant * 0.09;
    const w = 0.19 + (variant % 3) * 0.025;
    const bladeGeo = makeBeveledBladeGeo(
      [
        [-w * 0.82, 0.34],
        [-w * 1.25, 0.34 + bladeLen * 0.25],
        [-w * 0.95, 0.34 + bladeLen * 0.34],
        [-w * 1.32, 0.34 + bladeLen * 0.72],
        [0, 0.34 + bladeLen],
        [w * 1.32, 0.34 + bladeLen * 0.72],
        [w * 0.95, 0.34 + bladeLen * 0.34],
        [w * 1.25, 0.34 + bladeLen * 0.25],
        [w * 0.82, 0.34],
      ],
      0.068,
      0.024,
      0.02,
    );
    const blade = new THREE.Mesh(bladeGeo, mats.bladeMat);
    const fuller = new THREE.Mesh(
      makeBeveledBladeGeo(
        [
          [-0.065, 0.42],
          [-0.085, 0.34 + bladeLen * 0.72],
          [0, 0.34 + bladeLen * 0.92],
          [0.085, 0.34 + bladeLen * 0.72],
          [0.065, 0.42],
        ],
        0.086,
        0.01,
        0.01,
      ),
      mats.glowMat,
    );
    mainGroup.add(blade, fuller);
    addOrnateGuard(mainGroup, 0.34, guardStyle, 1.45, mats, orbitRings);
    addOrnateCore(mainGroup, 0.38, coreStyle, 1.28, mats);
    addOrbitalAccents(mainGroup, 1.05, 0.36, haloCount, runeCount, mats, orbitRings, floatingRunes);
    localTipY = 0.36 + bladeLen;
  } else if (style === 'katana') {
    const bladeLen = 1.72 + variant * 0.08;
    const bladeGeo = makeBeveledBladeGeo(
      [
        [-0.045, 0.32],
        [-0.015, 0.32 + bladeLen * 0.45],
        [0.075, 0.32 + bladeLen * 0.85],
        [0.145, 0.32 + bladeLen],
        [0.025, 0.32 + bladeLen * 0.88],
        [-0.065, 0.32 + bladeLen * 0.45],
        [-0.088, 0.32],
      ],
      0.032,
      0.012,
      0.012,
    );
    const blade = new THREE.Mesh(bladeGeo, mats.bladeMat);
    const glowEdge = new THREE.Mesh(
      makeBeveledBladeGeo(
        [
          [0.035, 0.36],
          [0.065, 0.32 + bladeLen * 0.45],
          [0.135, 0.32 + bladeLen * 0.94],
          [0.09, 0.32 + bladeLen * 0.92],
          [0.02, 0.32 + bladeLen * 0.45],
          [0.0, 0.36],
        ],
        0.042,
        0.006,
        0.006,
      ),
      mats.glowMat,
    );
    const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.035, 12), mats.trimMat);
    tsuba.position.y = 0.32;
    mainGroup.add(blade, glowEdge, tsuba);
    addOrnateCore(mainGroup, 0.34, coreStyle, 0.82, mats);
    addOrbitalAccents(mainGroup, 0.95, 0.25, haloCount, runeCount, mats, orbitRings, floatingRunes);
    localTipY = 0.34 + bladeLen;
  } else if (style === 'halberd') {
    const shaftLen = 2.08 + variant * 0.09;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, shaftLen, 10), mats.handleMat);
    shaft.position.y = shaftLen * 0.5 - 0.1;
    const axeHeadGeo = makeBeveledBladeGeo(
      [
        [0.04, shaftLen - 0.58],
        [0.52, shaftLen - 0.32],
        [0.64, shaftLen - 0.62],
        [0.44, shaftLen - 0.92],
        [0.04, shaftLen - 0.78],
      ],
      0.045,
      0.015,
      0.015,
    );
    const axeHead = new THREE.Mesh(axeHeadGeo, mats.bladeMat);
    const axeEdge = new THREE.Mesh(
      makeBeveledBladeGeo(
        [
          [0.46, shaftLen - 0.35],
          [0.58, shaftLen - 0.3],
          [0.7, shaftLen - 0.62],
          [0.5, shaftLen - 0.96],
          [0.41, shaftLen - 0.9],
        ],
        0.056,
        0.01,
        0.01,
      ),
      mats.glowMat,
    );
    const spearTip = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.48, 6), mats.trimMat);
    spearTip.position.y = shaftLen + 0.14;
    mainGroup.add(shaft, axeHead, axeEdge, spearTip);
    addOrnateGuard(mainGroup, shaftLen - 0.42, guardStyle, 1.05, mats, orbitRings);
    addOrnateCore(mainGroup, shaftLen - 0.56, coreStyle, 1.05, mats);
    addOrbitalAccents(mainGroup, shaftLen - 0.55, 0.34, haloCount, runeCount, mats, orbitRings, floatingRunes);
    localTipY = shaftLen + 0.38;
  } else if (style === 'bow') {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.78, -0.18),
      new THREE.Vector3(0, -0.45, 0.24),
      new THREE.Vector3(0, 0.18, 0.32),
      new THREE.Vector3(0, 0.82, 0.24),
      new THREE.Vector3(0, 1.15, -0.18),
    ]);
    const bowLimb = new THREE.Mesh(new THREE.TubeGeometry(curve, 22, 0.052, 8, false), mats.bladeMat);
    const bowTrim = new THREE.Mesh(new THREE.TubeGeometry(curve, 22, 0.064, 6, false), mats.trimMat);
    bowTrim.scale.set(0.55, 0.92, 0.85);
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.95, 6), mats.glowMat);
    string.position.set(0, 0.18, -0.18);
    const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.25, 6), mats.glowMat);
    arrow.rotation.x = Math.PI / 2;
    arrow.position.set(0, 0.18, 0.32);
    mainGroup.add(bowLimb, bowTrim, string, arrow);
    addOrnateCore(mainGroup, 0.18, coreStyle, 1.1, mats);
    addOrbitalAccents(mainGroup, 0.18, 0.36, haloCount, runeCount, mats, orbitRings, floatingRunes);
    localTipY = 1.22;
  } else if (style === 'voidstaff') {
    const staffLen = 2.02 + variant * 0.08;
    const shaft = new THREE.Mesh(makeOrnateHiltGeo(staffLen, 0.036), mats.handleMat);
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.036, 8, 24), mats.trimMat);
    crown.position.y = staffLen + 0.14;
    const outerWingL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.42, 5), mats.bladeMat);
    outerWingL.position.set(-0.24, staffLen + 0.2, 0);
    outerWingL.rotation.z = 0.42;
    const outerWingR = outerWingL.clone();
    outerWingR.position.x = 0.24;
    outerWingR.rotation.z = -0.42;
    mainGroup.add(shaft, crown, outerWingL, outerWingR);
    addOrnateCore(mainGroup, staffLen + 0.14, coreStyle, 1.38, mats);
    addOrbitalAccents(mainGroup, staffLen + 0.14, 0.38, Math.max(1, haloCount), runeCount, mats, orbitRings, floatingRunes);
    localTipY = staffLen + 0.45;
  } else if (style === 'rifle') {
    const bodyLen = 1.56 + variant * 0.08;
    const receiver = new THREE.Mesh(
      makeBeveledBladeGeo(
        [
          [-0.08, 0.08],
          [-0.12, 0.45],
          [-0.09, bodyLen * 0.65],
          [0.09, bodyLen * 0.65],
          [0.12, 0.45],
          [0.08, 0.08],
        ],
        0.15,
        0.02,
        0.02,
      ),
      mats.handleMat,
    );
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, bodyLen * 0.85, 10), mats.bladeMat);
    barrel.position.set(0, bodyLen * 0.62, 0.04);
    const glowCoil = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, bodyLen * 0.56, 8), mats.glowMat);
    glowCoil.position.set(0, bodyLen * 0.55, 0.08);
    glowCoil.scale.set(0.5, 1, 0.5);
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.22, 8), mats.trimMat);
    muzzle.position.set(0, bodyLen * 1.05, 0.04);
    mainGroup.add(receiver, barrel, glowCoil, muzzle);
    addOrnateCore(mainGroup, bodyLen * 0.36, coreStyle, 1.05, mats);
    addOrbitalAccents(mainGroup, bodyLen * 0.82, 0.24, Math.max(1, haloCount), runeCount, mats, orbitRings, floatingRunes);
    localTipY = bodyLen * 1.15;
  } else if (style === 'daggers') {
    const buildGiantClawBlade = (target: THREE.Group, mirror = false) => {
      const len = 1.18 + variant * 0.06;
      const g = new THREE.Group();
      g.scale.set(wScale * 0.92, wScale * 0.92 * 1.05, wScale * 0.92);
      target.add(g);
      const blade = new THREE.Mesh(
        makeBeveledBladeGeo(
          [
            [-0.085, 0.18],
            [-0.125, 0.18 + len * 0.5],
            [0.02 * (mirror ? -1 : 1), 0.18 + len],
            [0.125, 0.18 + len * 0.5],
            [0.085, 0.18],
          ],
          0.042,
          0.015,
          0.015,
        ),
        mats.bladeMat,
      );
      const vein = new THREE.Mesh(
        makeBeveledBladeGeo(
          [
            [-0.028, 0.24],
            [0, 0.18 + len * 0.86],
            [0.028, 0.24],
          ],
          0.056,
          0.006,
          0.006,
        ),
        mats.glowMat,
      );
      g.add(blade, vein);
      addOrnateGuard(g, 0.18, guardStyle, 0.88, mats, orbitRings);
      addOrnateCore(g, 0.2, coreStyle, 0.82, mats);
      return 0.2 + len;
    };
    const dLen = buildGiantClawBlade(weaponSocket, false);
    buildGiantClawBlade(offhandSocket, true);
    addOrbitalAccents(mainGroup, 0.7, 0.22, haloCount, runeCount, mats, orbitRings, floatingRunes);
    localTipY = dLen * wScale * 0.92;
  } else {
    // gauntlets: massive armored energy fists + twin claw prongs on both hands
    const buildTitanFist = (target: THREE.Group) => {
      const g = new THREE.Group();
      g.scale.set(wScale * 0.95, wScale * 0.95 * 1.05, wScale * 0.95);
      target.add(g);
      const gauntlet = new THREE.Mesh(
        makeBeveledBladeGeo(
          [
            [-0.18, -0.06],
            [-0.22, 0.28],
            [0, 0.44],
            [0.22, 0.28],
            [0.18, -0.06],
          ],
          0.26,
          0.03,
          0.03,
        ),
        mats.bladeMat,
      );
      g.add(gauntlet);
      for (const side of [-0.11, 0, 0.11]) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.54, 4), mats.glowMat);
        claw.position.set(side, 0.52, 0.08);
        g.add(claw);
      }
      addOrnateGuard(g, 0.12, guardStyle, 0.8, mats, orbitRings);
      addOrnateCore(g, 0.22, coreStyle, 1.0, mats);
    };
    weaponSocket.remove(mainGroup);
    buildTitanFist(weaponSocket);
    buildTitanFist(offhandSocket);
    localTipY = 0.82 * wScale;
  }

  const groupCode = spec?.weaponGroup ?? 'A';

  // Group-specific 3D geometry differentiation (Axes/Hammers, Chain-Whip Links, Orbiting Flying Blades, Beast Fangs, Mythic Crests)
  if (groupCode === 'C') {
    // Heavy Warhammer / Double-headed Battle Axe crest
    const headY = localTipY * 0.72;
    for (const side of [-1, 1]) {
      const axeBlade = new THREE.Mesh(
        makeBeveledBladeGeo(
          [
            [side * 0.04, headY - 0.28],
            [side * 0.44, headY - 0.36],
            [side * 0.56, headY],
            [side * 0.44, headY + 0.36],
            [side * 0.04, headY + 0.24],
          ],
          0.09,
          0.022,
          0.022,
        ),
        mats.trimMat,
      );
      const axeEdge = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.38, 4),
        mats.glowMat,
      );
      axeEdge.rotation.z = -side * Math.PI * 0.5;
      axeEdge.position.set(side * 0.54, headY, 0);
      mainGroup.add(axeBlade, axeEdge);
    }
  } else if (groupCode === 'G') {
    // Segmented energy chain-whip links trailing along a curved arc
    for (let k = 0; k < 5; k++) {
      const t = k / 4;
      const link = new THREE.Mesh(
        new THREE.TorusGeometry(0.085, 0.024, 6, 12),
        k % 2 === 0 ? mats.trimMat : mats.glowMat,
      );
      link.position.set(Math.sin(t * Math.PI) * 0.28, 0.42 + t * 1.18, Math.cos(t * 2.2) * 0.14);
      link.rotation.set(t * 1.2, k * 0.8, 0.4);
      mainGroup.add(link);
      floatingRunes.push(link);
    }
  } else if (groupCode === 'H' || spec?.isFlyingWeapon) {
    // Autonomous orbiting mini flying blades around the weapon/wielder!
    const miniCount = Math.max(2, spec?.orbitBladeCount ?? 3);
    const miniGeo = makeBeveledBladeGeo(
      [
        [0, -0.22],
        [0.055, 0.04],
        [0, 0.32],
        [-0.055, 0.04],
      ],
      0.022,
      0.008,
      0.008,
    );
    for (let m = 0; m < miniCount; m++) {
      const ang = (m / miniCount) * Math.PI * 2;
      const orbitR = 0.42 + (m % 2) * 0.12;
      const bladelet = new THREE.Mesh(miniGeo, m % 2 === 0 ? mats.glowMat : mats.bladeMat);
      bladelet.position.set(Math.cos(ang) * orbitR, 0.72 + (m % 2) * 0.35, Math.sin(ang) * orbitR);
      bladelet.userData = {
        baseAngle: ang,
        orbitR,
        baseY: bladelet.position.y,
        speed: 3.1 + m * 0.45,
      };
      mainGroup.add(bladelet);
      floatingRunes.push(bladelet);
    }
  } else if (groupCode === 'I') {
    // Living beast fangs & crystal horns jutting out organically
    for (let f = 0; f < 4; f++) {
      const side = f % 2 === 0 ? -1 : 1;
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.42, 5), mats.glowMat);
      fang.position.set(side * 0.14, 0.48 + f * 0.24, 0.04);
      fang.rotation.z = -side * 0.65;
      mainGroup.add(fang);
    }
  } else if (groupCode === 'J') {
    // Mythic sovereign twin crown halo + rotating diamond core
    const sovereignCrown = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.022, 6, 26), mats.haloMat);
    sovereignCrown.position.y = localTipY * 0.58;
    mainGroup.add(sovereignCrown);
    orbitRings.push(sovereignCrown);
  }

  return {
    tipY: localTipY * (style === 'gauntlets' || style === 'daggers' ? 1.05 : wScale * 1.05),
    orbitRings,
    floatingRunes,
  };
}
