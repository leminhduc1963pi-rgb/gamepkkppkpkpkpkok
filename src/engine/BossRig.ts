import * as THREE from 'three';
import { BOSS_ANIM_CURVES, BossAnimState } from './AnimationDatabase';
import { BossDefinition } from './BossDatabase';
import { ProceduralTextureSet } from './textures';

export type BossHitZone = 'head' | 'body' | 'legs' | 'armor';

export interface BossHitboxZone {
  zone: BossHitZone;
  pos: THREE.Vector3;
  radius: number;
}

export interface BossWorldHitboxes {
  head: BossHitboxZone;
  body: BossHitboxZone;
  legs: BossHitboxZone;
  armor: BossHitboxZone;
}

export interface BossRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  limbs: THREE.Object3D[];
  lowerLimbs: THREE.Object3D[];
  wings: THREE.Object3D[];
  tails: THREE.Object3D[];
  heads: THREE.Object3D[];
  jaws: THREE.Object3D[];
  segments: THREE.Object3D[];
  orbs: THREE.Object3D[];
  weaponPivot?: THREE.Object3D;
  headHeightLocal: number;
  getHeadWorldPos: (out: THREE.Vector3) => THREE.Vector3;
  getHitboxesWorld: (out?: BossWorldHitboxes) => BossWorldHitboxes;
  auraRing: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  primaryMat: THREE.MeshStandardMaterial;
  secondaryMat: THREE.MeshStandardMaterial;
  membraneMat: THREE.MeshStandardMaterial;
  applyPhaseTransform: (phase: 1 | 2 | 3) => void;
  setLodTier: (tier: 'high' | 'medium' | 'low') => void;
  triggerHitImpulse: (pitchImpulse: number, rollImpulse: number, yawImpulse?: number) => void;
  updateAnimation: (
    dt: number,
    elapsed: number,
    animState: BossAnimState,
    phase: 1 | 2 | 3,
    cameraDist: number,
    onFootstepImpact?: (strength: number) => void,
  ) => void;
  dispose: () => void;
}

/**
 * Builds a sculpted organic torso/abdomen/muscle segment using LatheGeometry
 * with cross-sectional ellipticity and rib/belly tapering (zero BoxGeometry!).
 */
function buildSculptedBodyGeo(
  points: Array<[number, number]>,
  radialSegs: number,
  scaleX: number,
  scaleZ: number,
): THREE.BufferGeometry {
  const vec2s = points.map(([r, y]) => new THREE.Vector2(Math.max(0.01, r), y));
  const geo = new THREE.LatheGeometry(vec2s, radialSegs);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Subtle anatomical ribcage/muscular ridge modulation
    const muscleBulge = 1 + Math.sin(y * 5.2) * 0.045;
    pos.setXYZ(i, x * scaleX * muscleBulge, y, z * scaleZ * muscleBulge);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a curved organic tapered tube (horn, spine crest, wing finger bone, tail tip).
 */
function buildTaperedCurveGeo(
  ctrlPoints: THREE.Vector3[],
  startRadius: number,
  endRadius: number,
  tubularSegs = 14,
  radialSegs = 7,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(ctrlPoints);
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const vertices: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, P);
    N.copy(frames.normals[i]);
    B.copy(frames.binormals[i]);
    const r = THREE.MathUtils.lerp(startRadius, endRadius, Math.pow(t, 0.85));

    for (let j = 0; j <= radialSegs; j++) {
      const theta = (j / radialSegs) * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = -Math.cos(theta);
      v.set(
        cos * N.x + sin * B.x,
        cos * N.y + sin * B.y,
        cos * N.z + sin * B.z,
      ).normalize();
      normals.push(v.x, v.y, v.z);
      vertices.push(P.x + r * v.x, P.y + r * v.y, P.z + r * v.z);
      uvs.push(t, j / radialSegs);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const b = (i + 1) * (radialSegs + 1) + j;
      const c = (i + 1) * (radialSegs + 1) + (j + 1);
      const d = i * (radialSegs + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

/**
 * Builds an anatomical scalloped bat/dragon wing membrane connecting 4 skeletal finger spars.
 */
function buildWingMembraneGeo(side: -1 | 1, span: number, height: number): THREE.BufferGeometry {
  const s = side;
  const pts = [
    new THREE.Vector3(0, 0, 0), // 0: shoulder root
    new THREE.Vector3(s * span * 0.42, height * 0.42, -0.06), // 1: elbow
    new THREE.Vector3(s * span * 0.88, height * 0.65, -0.14), // 2: wingtip upper
    new THREE.Vector3(s * span * 1.0, height * 0.1, -0.22), // 3: outer tip
    new THREE.Vector3(s * span * 0.68, -height * 0.36, -0.16), // 4: mid scallop
    new THREE.Vector3(s * span * 0.36, -height * 0.46, -0.1), // 5: inner scallop
    new THREE.Vector3(s * span * 0.1, -height * 0.32, -0.04), // 6: flank attach
  ];
  const positions = new Float32Array(pts.length * 3);
  const uvs = new Float32Array(pts.length * 2);
  for (let i = 0; i < pts.length; i++) {
    positions[i * 3] = pts[i].x;
    positions[i * 3 + 1] = pts[i].y;
    positions[i * 3 + 2] = pts[i].z;
    uvs[i * 2] = Math.abs(pts[i].x) / Math.max(0.01, span);
    uvs[i * 2 + 1] = (pts[i].y + height * 0.5) / Math.max(0.01, height * 1.2);
  }
  const indices =
    side === 1
      ? [0, 1, 5, 1, 4, 5, 1, 2, 4, 2, 3, 4, 0, 5, 6]
      : [0, 5, 1, 1, 5, 4, 1, 4, 2, 2, 4, 3, 0, 6, 5];

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an organic extruded curved blade / scythe crescent (replaces BoxGeometry blades).
 */
function buildCurvedBladeGeo(length: number, width: number, thickness: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(width * 0.95, length * 0.35, width * 0.55, length * 0.78);
  shape.lineTo(0, length);
  shape.quadraticCurveTo(-width * 0.35, length * 0.6, -width * 0.25, length * 0.14);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.45,
    bevelSize: thickness * 0.35,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -thickness * 0.5);
  geo.computeVertexNormals();
  return geo;
}

export function createBossRig(
  boss: BossDefinition,
  textures: ProceduralTextureSet,
): BossRig {
  const root = new THREE.Group();
  root.name = `BossRig_${boss.id}_${boss.anatomy.archetype}`;
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const geosToDispose: THREE.BufferGeometry[] = [];
  const matsToDispose: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geosToDispose.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    matsToDispose.push(m);
    return m;
  };

  const arch = boss.anatomy.archetype;
  const isStone = arch === 'titan_colossus' || arch === 'elemental_monolith';
  const isMech = arch === 'mech_dreadnought';
  const isChitin = arch === 'arachnid_behemoth' || arch === 'astral_kraken';

  const primaryMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(boss.primaryColor),
      map: isStone ? textures.stoneAlbedo : textures.metalAlbedo,
      roughnessMap: textures.metalRoughness,
      bumpMap: isStone ? textures.stoneAlbedo : textures.metalRoughness,
      bumpScale: isStone ? 0.09 : 0.045,
      metalness: isMech ? 0.88 : isStone ? 0.14 : isChitin ? 0.52 : 0.36,
      roughness: isStone ? 0.86 : isChitin ? 0.34 : isMech ? 0.24 : 0.46,
    }),
  );

  const secondaryMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(boss.secondaryColor),
      emissive: new THREE.Color(boss.secondaryColor),
      emissiveIntensity: 0.25,
      metalness: isMech ? 0.85 : 0.42,
      roughness: isStone ? 0.72 : 0.38,
    }),
  );

  const coreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(boss.coreColor),
      emissive: new THREE.Color(boss.coreColor),
      emissiveIntensity: 2.35,
      roughness: 0.18,
      metalness: 0.45,
    }),
  );

  const membraneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(boss.secondaryColor),
      emissive: new THREE.Color(boss.coreColor),
      emissiveIntensity: 0.42,
      roughness: 0.55,
      metalness: 0.1,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    }),
  );

  const auraMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(boss.coreColor),
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
  );

  // Scale normalization: colossal 16m..34m towering Bosses dwarfing 3m heroes with giant visible weapons
  const scaleFactor = THREE.MathUtils.clamp(boss.anatomy.heightMeters / 3.0, 4.6, 8.8);
  const [tx, ty, tz] = boss.anatomy.torsoRatio;
  const [lx, ly] = boss.anatomy.limbRatio;

  const contactShadowGeo = trackGeo(new THREE.PlaneGeometry(4.6 * scaleFactor, 4.6 * scaleFactor));
  contactShadowGeo.rotateX(-Math.PI / 2);
  const contactShadow = new THREE.Mesh(contactShadowGeo, shadowMat);
  contactShadow.position.y = 0.04;
  root.add(contactShadow);

  const auraRingGeo = trackGeo(new THREE.RingGeometry(1.7 * scaleFactor, 2.18 * scaleFactor, 36));
  auraRingGeo.rotateX(-Math.PI / 2);
  const auraRing = new THREE.Mesh(auraRingGeo, auraMat);
  auraRing.position.y = 0.06;
  root.add(auraRing);

  const limbs: THREE.Object3D[] = [];
  const lowerLimbs: THREE.Object3D[] = [];
  const wings: THREE.Object3D[] = [];
  const tails: THREE.Object3D[] = [];
  const heads: THREE.Object3D[] = [];
  const jaws: THREE.Object3D[] = [];
  const segments: THREE.Object3D[] = [];
  const orbs: THREE.Object3D[] = [];
  let weaponPivot: THREE.Object3D | undefined;

  const torsoY =
    arch === 'void_serpent' || arch === 'arachnid_behemoth' || arch === 'winged_quadruped' || arch === 'nine_tailed_fox'
      ? 1.55
      : arch === 'elemental_monolith' || arch === 'chaos_deity' || arch === 'phoenix'
        ? 2.85
        : 2.65;

  // Helper: Articulated Upper + Lower Sculpted Limb with Clawed Paw / Talon Foot (ZERO BoxGeometry!)
  const makeOrganicLeg = (
    px: number,
    py: number,
    pz: number,
    upperR: number,
    upperLen: number,
    lowerLen: number,
    clawCount = 3,
    outwardRoll = 0,
  ) => {
    const hip = new THREE.Group();
    hip.position.set(px, py, pz);
    hip.rotation.z = outwardRoll;

    const thighGeo = trackGeo(
      buildSculptedBodyGeo(
        [
          [0.02, 0],
          [upperR * 1.15, -upperLen * 0.25],
          [upperR * 0.96, -upperLen * 0.65],
          [upperR * 0.72, -upperLen],
        ],
        10,
        1.0,
        1.1,
      ),
    );
    const thigh = new THREE.Mesh(thighGeo, primaryMat);
    thigh.castShadow = true;
    hip.add(thigh);

    // Sculpted knee joint
    const knee = new THREE.Group();
    knee.position.set(0, -upperLen, 0);
    const kneeCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(upperR * 0.72, 8, 7)), secondaryMat);
    knee.add(kneeCap);
    hip.add(knee);

    const shinGeo = trackGeo(
      buildSculptedBodyGeo(
        [
          [upperR * 0.7, 0],
          [upperR * 0.6, -lowerLen * 0.55],
          [upperR * 0.45, -lowerLen],
        ],
        10,
        0.95,
        1.05,
      ),
    );
    const shin = new THREE.Mesh(shinGeo, secondaryMat);
    shin.castShadow = true;
    knee.add(shin);

    // Sculpted foot pad + razor claws
    const footPad = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(upperR * 0.82, 8, 6)),
      primaryMat,
    );
    footPad.scale.set(1.15, 0.5, 1.45);
    footPad.position.set(0, -lowerLen, 0.14);
    knee.add(footPad);

    const clawGeo = trackGeo(
      buildTaperedCurveGeo(
        [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.05, 0.22), new THREE.Vector3(0, -0.14, 0.36)],
        upperR * 0.22,
        0.02,
        6,
        5,
      ),
    );
    for (let c = 0; c < clawCount; c++) {
      const claw = new THREE.Mesh(clawGeo, coreMat);
      const spread = (c - (clawCount - 1) / 2) * (upperR * 0.62);
      claw.position.set(spread, -lowerLen + 0.04, 0.26);
      claw.rotation.y = (c - (clawCount - 1) / 2) * 0.22;
      knee.add(claw);
    }

    bodyGroup.add(hip);
    limbs.push(hip);
    lowerLimbs.push(knee);
    return { hip, knee };
  };

  // =========================================================================
  // 1. ORGANIC SCULPTED ANATOMICAL BODY BY ARCHETYPE (ZERO BoxGeometry!)
  // =========================================================================
  if (arch === 'void_serpent') {
    const segCount = Math.max(7, boss.anatomy.segmentCount);
    for (let s = 0; s < segCount; s++) {
      const segGrp = new THREE.Group();
      const taper = 1 - (s / segCount) * 0.62;
      const segGeo = trackGeo(
        buildSculptedBodyGeo(
          [
            [0.44 * taper * tx, -0.56],
            [0.64 * taper * tx, -0.22],
            [0.68 * taper * tx, 0.12],
            [0.48 * taper * tx, 0.56],
          ],
          12,
          1.12,
          0.92,
        ),
      );
      segGeo.rotateX(Math.PI / 2);
      const segMesh = new THREE.Mesh(segGeo, s % 2 === 0 ? primaryMat : secondaryMat);
      if (s === 0) segMesh.castShadow = true;
      segGrp.add(segMesh);

      // Lateral rib plates
      if (s < 5) {
        for (const side of [-1, 1]) {
          const rib = new THREE.Mesh(
            trackGeo(
              buildTaperedCurveGeo(
                [
                  new THREE.Vector3(side * 0.42 * taper, 0.1, 0),
                  new THREE.Vector3(side * 0.85 * taper, 0.35, -0.15),
                  new THREE.Vector3(side * 0.68 * taper, 0.68, -0.35),
                ],
                0.14 * taper,
                0.02,
                8,
                5,
              ),
            ),
            secondaryMat,
          );
          segGrp.add(rib);
        }
      }

      if (s < boss.anatomy.dorsalSpikes) {
        const fin = new THREE.Mesh(
          trackGeo(buildCurvedBladeGeo(0.75 * taper, 0.28 * taper, 0.08 * taper)),
          coreMat,
        );
        fin.position.set(0, 0.42 * taper, 0);
        fin.rotation.x = -0.32;
        segGrp.add(fin);
      }

      const zOff = -s * 0.9;
      const yOff = s < 3 ? 2.45 - s * 0.44 : 1.05;
      segGrp.position.set(0, yOff, zOff);
      bodyGroup.add(segGrp);
      segments.push(segGrp);
    }
  } else if (arch === 'winged_quadruped' || arch === 'nine_tailed_fox') {
    // Sculpted feline/lupine beast torso: broad muscular ribcage + tapered waist + haunches
    const beastTorsoGeo = trackGeo(
      buildSculptedBodyGeo(
        [
          [0.02, -1.3],
          [0.54, -1.05],
          [0.44, -0.35], // slender feline waist
          [0.72, 0.45], // deep ribcage
          [0.82, 0.95], // broad muscular chest
          [0.42, 1.25],
          [0.02, 1.35],
        ],
        14,
        1.05 * tx,
        0.92 * ty,
      ),
    );
    beastTorsoGeo.rotateX(Math.PI / 2);
    const chest = new THREE.Mesh(beastTorsoGeo, primaryMat);
    chest.position.set(0, torsoY, 0);
    chest.castShadow = true;
    bodyGroup.add(chest);

    // Sculpted shoulder blades & fur ruff collar
    const maneGeo = trackGeo(
      buildSculptedBodyGeo(
        [
          [0.45, -0.45],
          [0.92, 0.05],
          [0.76, 0.45],
          [0.32, 0.62],
        ],
        12,
        1.08 * tx,
        0.96,
      ),
    );
    maneGeo.rotateX(Math.PI * 0.35);
    const mane = new THREE.Mesh(maneGeo, secondaryMat);
    mane.position.set(0, torsoY + 0.18, 0.92);
    bodyGroup.add(mane);

    // Dorsal spinal ridge spikes
    const spineN = Math.max(3, Math.min(6, boss.anatomy.dorsalSpikes));
    for (let sp = 0; sp < spineN; sp++) {
      const spike = new THREE.Mesh(
        trackGeo(buildCurvedBladeGeo(0.55 - sp * 0.05, 0.22, 0.07)),
        sp % 2 === 0 ? coreMat : secondaryMat,
      );
      spike.position.set(0, torsoY + 0.56, 0.65 - sp * 0.36);
      spike.rotation.x = -0.55;
      bodyGroup.add(spike);
    }

    const chestCore = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.32, 1)), coreMat);
    chestCore.position.set(0, torsoY + 0.05, 1.25);
    bodyGroup.add(chestCore);

    // 4 Articulated Quadruped Legs with knees & claws
    const legCoords: Array<[number, number]> = [
      [-0.64 * tx, 0.85],
      [0.64 * tx, 0.85],
      [-0.58 * tx, -0.88],
      [0.58 * tx, -0.88],
    ];
    for (const [lxPos, lzPos] of legCoords) {
      makeOrganicLeg(lxPos, torsoY - 0.15, lzPos, 0.24 * lx, 0.68 * ly, 0.66 * ly, 3, 0);
    }
  } else if (arch === 'phoenix') {
    const birdGeo = trackGeo(
      buildSculptedBodyGeo(
        [
          [0.02, -1.15],
          [0.36, -0.85],
          [0.72, -0.1],
          [0.78, 0.45],
          [0.44, 0.95],
          [0.02, 1.15],
        ],
        14,
        0.98 * tx,
        1.05 * ty,
      ),
    );
    birdGeo.rotateX(Math.PI * 0.38);
    const body = new THREE.Mesh(birdGeo, primaryMat);
    body.position.set(0, torsoY, 0);
    body.castShadow = true;
    bodyGroup.add(body);

    const crest = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.42, 1)), coreMat);
    crest.position.set(0, torsoY + 0.28, 0.68);
    bodyGroup.add(crest);

    makeOrganicLeg(-0.42, torsoY - 0.42, -0.15, 0.16, 0.56, 0.54, 3, 0);
    makeOrganicLeg(0.42, torsoY - 0.42, -0.15, 0.16, 0.56, 0.54, 3, 0);
  } else if (arch === 'arachnid_behemoth' || arch === 'astral_kraken') {
    // Organic domed carapace + bulbous abdomen
    const thoraxGeo = trackGeo(
      buildSculptedBodyGeo(
        [
          [0.02, -0.95],
          [1.05, -0.4],
          [1.22, 0.2],
          [0.85, 0.72],
          [0.02, 0.95],
        ],
        14,
        1.12 * tx,
        1.28 * tz,
      ),
    );
    thoraxGeo.rotateX(Math.PI * 0.48);
    const dome = new THREE.Mesh(thoraxGeo, primaryMat);
    dome.position.set(0, torsoY + 0.22, 0);
    dome.castShadow = true;
    bodyGroup.add(dome);

    const abdomenGeo = trackGeo(
      buildSculptedBodyGeo(
        [
          [0.02, -1.1],
          [0.95, -0.45],
          [1.15, 0.25],
          [0.52, 0.85],
          [0.02, 0.95],
        ],
        14,
        1.18 * tx,
        1.05,
      ),
    );
    abdomenGeo.rotateX(Math.PI * 0.44);
    const abdomen = new THREE.Mesh(abdomenGeo, secondaryMat);
    abdomen.position.set(0, torsoY + 0.45, -1.45);
    bodyGroup.add(abdomen);

    const core = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.48, 1)), coreMat);
    core.position.set(0, torsoY + 0.3, 1.15);
    bodyGroup.add(core);

    const legN = Math.max(6, boss.anatomy.legCount);
    for (let k = 0; k < legN; k++) {
      const side = k % 2 === 0 ? -1 : 1;
      const row = Math.floor(k / 2) - (legN / 4 - 0.5);
      makeOrganicLeg(
        side * 1.05 * tx,
        torsoY + 0.15,
        row * 0.62,
        0.16 * lx,
        0.92 * ly,
        0.95 * ly,
        2,
        side * -0.58,
      );
    }
  } else if (arch === 'elemental_monolith') {
    const obeliskGeo = trackGeo(
      buildSculptedBodyGeo(
        [
          [0.02, -1.75],
          [0.95, -0.8],
          [1.25, 0.15],
          [0.88, 1.1],
          [0.02, 1.85],
        ],
        10,
        1.05 * tx,
        1.05 * tz,
      ),
    );
    const obelisk = new THREE.Mesh(obeliskGeo, primaryMat);
    obelisk.scale.set(1, ty, 1);
    obelisk.position.set(0, torsoY, 0);
    obelisk.castShadow = true;
    bodyGroup.add(obelisk);

    const ring1 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.75, 0.085, 8, 28)), coreMat);
    ring1.position.set(0, torsoY, 0);
    const ring2 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.15, 0.065, 8, 28)), secondaryMat);
    ring2.position.set(0, torsoY, 0);
    ring2.rotation.x = Math.PI / 3;
    bodyGroup.add(ring1, ring2);
    segments.push(ring1, ring2);
  } else {
    // Organic Colossus / Calamity Dragon / Three-Headed Dragon / Fallen Seraph / Chaos Deity / Minotaur / Mech
    // Sculpted V-taper anatomical ribcage + narrow armored waist + muscular abdomen
    const chestGeo = trackGeo(
      buildSculptedBodyGeo(
        [
          [0.02, -1.15 * ty],
          [0.72 * tx, -0.92 * ty], // pelvis
          [0.62 * tx, -0.32 * ty], // muscular waist
          [0.98 * tx, 0.28 * ty], // ribcage flare
          [1.14 * tx, 0.78 * ty], // broad shoulders/pectorals
          [0.64 * tx, 1.06 * ty], // trapezius collar
          [0.02, 1.15 * ty],
        ],
        14,
        1.0,
        0.72 * tz,
      ),
    );
    const chest = new THREE.Mesh(chestGeo, primaryMat);
    chest.position.set(0, torsoY, 0);
    chest.castShadow = true;
    bodyGroup.add(chest);

    // Sculpted chest plates / rib crests (zero BoxGeometry!)
    for (const side of [-1, 1]) {
      const pec = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.55 * tx, 10, 8)), secondaryMat);
      pec.scale.set(1.05, 0.72, 0.65);
      pec.position.set(side * 0.44 * tx, torsoY + 0.38 * ty, 0.52 * tz);
      bodyGroup.add(pec);
    }

    const core = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.46, 1)), coreMat);
    core.position.set(0, torsoY + 0.18, 0.68 * tz);
    bodyGroup.add(core);

    // Sculpted Curved Organic Pauldrons (horned/layered dome armor, zero BoxGeometry!)
    const pauldronGeo = trackGeo(
      buildSculptedBodyGeo(
        [
          [0.68 * tx, -0.32],
          [0.82 * tx, 0.05],
          [0.52 * tx, 0.42],
          [0.04, 0.58],
        ],
        12,
        1.0,
        0.92,
      ),
    );
    const pSpikeGeo = trackGeo(buildCurvedBladeGeo(0.75, 0.24, 0.08));
    for (const side of [-1, 1]) {
      const pGrp = new THREE.Group();
      pGrp.position.set(side * 1.18 * tx, torsoY + 0.72 * ty, 0);
      pGrp.rotation.z = side * -0.28;
      const pShell = new THREE.Mesh(pauldronGeo, secondaryMat);
      pGrp.add(pShell);
      const pHorn = new THREE.Mesh(pSpikeGeo, coreMat);
      pHorn.position.set(side * 0.25, 0.35, 0);
      pHorn.rotation.z = side * -0.45;
      pGrp.add(pHorn);
      bodyGroup.add(pGrp);
    }

    // Articulated Heavy Muscular Legs with Knees & Talons
    makeOrganicLeg(-0.56 * tx, torsoY - 0.92 * ty, 0, 0.34 * lx, 0.85 * ly, 0.82 * ly, 3, 0);
    makeOrganicLeg(0.56 * tx, torsoY - 0.92 * ty, 0, 0.34 * lx, 0.85 * ly, 0.82 * ly, 3, 0);

    // Articulated Muscular Arms + Forearms (zero BoxGeometry!)
    const upperArmGeo = trackGeo(
      buildSculptedBodyGeo(
        [
          [0.02, 0],
          [0.32 * lx, -0.22],
          [0.28 * lx, -0.55],
          [0.22 * lx, -0.82 * ly],
        ],
        10,
        1.0,
        1.0,
      ),
    );
    const forearmGeo = trackGeo(
      buildSculptedBodyGeo(
        [
          [0.22 * lx, 0],
          [0.26 * lx, -0.28],
          [0.18 * lx, -0.76 * ly],
        ],
        10,
        1.0,
        1.05,
      ),
    );
    const fistGeo = trackGeo(new THREE.DodecahedronGeometry(0.24 * lx, 1));

    // Left Arm + Forearm
    const armL = new THREE.Group();
    armL.position.set(-1.35 * tx, torsoY + 0.48 * ty, 0);
    const uArmL = new THREE.Mesh(upperArmGeo, primaryMat);
    armL.add(uArmL);
    const elbowL = new THREE.Group();
    elbowL.position.set(0, -0.82 * ly, 0);
    const fArmL = new THREE.Mesh(forearmGeo, secondaryMat);
    const fistL = new THREE.Mesh(fistGeo, primaryMat);
    fistL.position.set(0, -0.76 * ly, 0);
    elbowL.add(fArmL, fistL);
    armL.add(elbowL);
    bodyGroup.add(armL);
    limbs.push(armL);
    lowerLimbs.push(elbowL);

    // Right Arm + Forearm + Sculpted Weapon Rig
    weaponPivot = new THREE.Group();
    weaponPivot.position.set(1.35 * tx, torsoY + 0.48 * ty, 0);
    const uArmR = new THREE.Mesh(upperArmGeo, primaryMat);
    weaponPivot.add(uArmR);
    const elbowR = new THREE.Group();
    elbowR.position.set(0, -0.82 * ly, 0);
    const fArmR = new THREE.Mesh(forearmGeo, secondaryMat);
    const fistR = new THREE.Mesh(fistGeo, primaryMat);
    fistR.position.set(0, -0.76 * ly, 0);
    elbowR.add(fArmR, fistR);
    weaponPivot.add(elbowR);
    bodyGroup.add(weaponPivot);
    limbs.push(weaponPivot);
    lowerLimbs.push(elbowR);

    // Sculpted Colossal Weapon Rig Attachment (1.8x giant scale, Zero BoxGeometry!)
    const wRig = boss.anatomy.weaponRig;
    const handY = -1.55 * ly;
    if (wRig === 'crimson_cleaver') {
      const haft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 5.2, 8)), primaryMat);
      haft.rotation.x = Math.PI / 2;
      haft.position.set(0, handY, 2.0);
      const axeBlade = new THREE.Mesh(trackGeo(buildCurvedBladeGeo(2.8, 1.75, 0.22)), coreMat);
      axeBlade.position.set(0, handY + 0.95, 3.4);
      axeBlade.rotation.x = Math.PI * 0.65;
      weaponPivot.add(haft, axeBlade);
    } else if (wRig === 'abyssal_scythe') {
      const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 6.2, 8)), secondaryMat);
      pole.rotation.x = Math.PI / 2;
      pole.position.set(0, handY, 2.4);
      const crescent = new THREE.Mesh(trackGeo(buildCurvedBladeGeo(3.6, 1.0, 0.16)), coreMat);
      crescent.position.set(0, handY + 0.15, 4.9);
      crescent.rotation.x = -0.55;
      crescent.rotation.z = 0.2;
      weaponPivot.add(pole, crescent);
    } else if (wRig === 'astral_trident') {
      const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 6.4, 8)), secondaryMat);
      pole.rotation.x = Math.PI / 2;
      pole.position.set(0, handY, 2.5);
      for (const pOff of [-0.48, 0, 0.48]) {
        const prong = new THREE.Mesh(trackGeo(buildCurvedBladeGeo(1.85, 0.26, 0.1)), coreMat);
        prong.rotation.x = Math.PI / 2;
        prong.position.set(pOff, handY, 5.4);
        weaponPivot.add(prong);
      }
      weaponPivot.add(pole);
    } else if (wRig === 'orbital_cannon') {
      const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.58, 4.4, 10)), secondaryMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, handY + 0.08, 2.15);
      const muzzle = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.5, 0.11, 8, 16)), coreMat);
      muzzle.position.set(0, handY + 0.08, 4.35);
      weaponPivot.add(barrel, muzzle);
    } else if (wRig === 'rune_pillar') {
      const pillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.54, 0.42, 5.6, 8)), secondaryMat);
      pillar.rotation.x = Math.PI / 2;
      pillar.position.set(0, handY, 2.2);
      const top = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.95, 1)), coreMat);
      top.position.set(0, handY, 4.9);
      weaponPivot.add(pillar, top);
    } else {
      const blade = new THREE.Mesh(trackGeo(buildCurvedBladeGeo(6.4, 0.85, 0.18)), coreMat);
      blade.position.set(0, handY, 0.3);
      blade.rotation.x = Math.PI / 2;
      const guard = new THREE.Mesh(
        trackGeo(
          buildTaperedCurveGeo(
            [new THREE.Vector3(-1.1, 0.16, 0), new THREE.Vector3(0, -0.14, 0.14), new THREE.Vector3(1.1, 0.16, 0)],
            0.16,
            0.16,
            10,
            6,
          ),
        ),
        secondaryMat,
      );
      guard.position.set(0, handY, 0.3);
      weaponPivot.add(blade, guard);
    }
  }

  // Ensure non-humanoid colossal Bosses (dragons, beasts, serpents, spiders, monoliths) ALSO wield a giant floating/telekinetic weapon
  if (!weaponPivot) {
    weaponPivot = new THREE.Group();
    weaponPivot.position.set(1.85 * tx, torsoY + 1.05, 0.55);
    const giantBlade = new THREE.Mesh(trackGeo(buildCurvedBladeGeo(6.2, 0.92, 0.18)), coreMat);
    giantBlade.rotation.x = Math.PI * 0.42;
    const hilt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 1.8, 8)), secondaryMat);
    hilt.position.set(0, -0.65, -0.45);
    hilt.rotation.x = Math.PI * 0.42;
    weaponPivot.add(giantBlade, hilt);
    bodyGroup.add(weaponPivot);
  }

  // =========================================================================
  // 2. ANATOMICAL SKULLS WITH ARTICULATED LOWER JAWS, FANGS & HORNS (ZERO BoxGeometry!)
  // =========================================================================
  const headCount = Math.max(1, boss.anatomy.headCount);
  const headBaseY =
    arch === 'void_serpent'
      ? 2.95
      : arch === 'winged_quadruped' || arch === 'nine_tailed_fox'
        ? torsoY + 0.62
        : torsoY + 1.38 * ty;
  const headBaseZ =
    arch === 'winged_quadruped' || arch === 'nine_tailed_fox' || arch === 'phoenix'
      ? 1.52
      : arch === 'void_serpent'
        ? 0.7
        : 0.22;

  for (let h = 0; h < headCount; h++) {
    const headGrp = new THREE.Group();
    const spread = headCount === 1 ? 0 : (h - (headCount - 1) / 2) * 1.22;
    headGrp.position.set(spread, headBaseY + (headCount === 3 && h === 1 ? 0.35 : 0), headBaseZ);

    // Muscular curved neck connecting spine to cranium
    const neckCurve = trackGeo(
      buildTaperedCurveGeo(
        [
          new THREE.Vector3(-spread * 0.35, -0.58, -0.35),
          new THREE.Vector3(-spread * 0.14, -0.25, -0.18),
          new THREE.Vector3(0, 0.02, 0),
        ],
        0.38,
        0.28,
        8,
        8,
      ),
    );
    const neckMesh = new THREE.Mesh(neckCurve, primaryMat);
    headGrp.add(neckMesh);

    // Sculpted anatomical cranium + tapered snout
    const craniumGeo = trackGeo(
      buildSculptedBodyGeo(
        [
          [0.02, -0.45],
          [0.42, -0.22],
          [0.46, 0.12],
          [0.34, 0.42],
          [0.02, 0.56],
        ],
        12,
        0.92,
        1.18,
      ),
    );
    craniumGeo.rotateX(Math.PI * 0.46);
    const cranium = new THREE.Mesh(craniumGeo, primaryMat);
    cranium.position.set(0, 0.14, 0.08);
    headGrp.add(cranium);

    // Snout / Brow ridge
    const snoutGeo = trackGeo(
      buildSculptedBodyGeo(
        [
          [0.32, -0.25],
          [0.26, 0.15],
          [0.14, 0.48],
          [0.02, 0.56],
        ],
        10,
        1.0,
        0.72,
      ),
    );
    snoutGeo.rotateX(Math.PI / 2);
    const snout = new THREE.Mesh(snoutGeo, primaryMat);
    snout.position.set(0, 0.08, 0.44);
    headGrp.add(snout);

    // Articulated Hinged Lower Jaw + Glowing Fangs (animates open on roar/attack/phase transform!)
    const jawPivot = new THREE.Group();
    jawPivot.position.set(0, -0.05, 0.14);
    const lowerJawGeo = trackGeo(
      buildSculptedBodyGeo(
        [
          [0.28, -0.18],
          [0.22, 0.15],
          [0.12, 0.44],
          [0.02, 0.5],
        ],
        8,
        0.95,
        0.52,
      ),
    );
    lowerJawGeo.rotateX(Math.PI / 2);
    const lowerJaw = new THREE.Mesh(lowerJawGeo, secondaryMat);
    lowerJaw.position.set(0, -0.06, 0.28);
    jawPivot.add(lowerJaw);

    const fangGeo = trackGeo(new THREE.ConeGeometry(0.045, 0.18, 5));
    for (const side of [-1, 1]) {
      const fang = new THREE.Mesh(fangGeo, coreMat);
      fang.position.set(side * 0.12, 0.02, 0.52);
      jawPivot.add(fang);
    }
    headGrp.add(jawPivot);
    jaws.push(jawPivot);

    // Sculpted almond glowing orbital eyes (SphereGeometry, zero BoxGeometry!)
    const eyeGeo = trackGeo(new THREE.SphereGeometry(0.095, 8, 6));
    const eyeL = new THREE.Mesh(eyeGeo, coreMat);
    eyeL.scale.set(1.25, 0.65, 0.85);
    eyeL.position.set(-0.22, 0.22, 0.46);
    eyeL.rotation.z = 0.25;
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.22;
    eyeR.rotation.z = -0.25;
    headGrp.add(eyeL, eyeR);

    // Curved Anatomical Horns / Antlers / Crown / Void Halo
    const hs = boss.anatomy.hornStyle;
    if (hs === 'curved_bull') {
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(
          trackGeo(
            buildTaperedCurveGeo(
              [
                new THREE.Vector3(0, 0, 0),
                new THREE.Vector3(side * 0.45, 0.18, 0.06),
                new THREE.Vector3(side * 0.68, 0.58, 0.34),
              ],
              0.16,
              0.02,
              10,
              6,
            ),
          ),
          secondaryMat,
        );
        horn.position.set(side * 0.32, 0.34, 0.05);
        headGrp.add(horn);
      }
    } else if (hs === 'dragon_swept' || hs === 'antlers') {
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(
          trackGeo(
            buildTaperedCurveGeo(
              [
                new THREE.Vector3(0, 0, 0),
                new THREE.Vector3(side * 0.28, 0.42, -0.35),
                new THREE.Vector3(side * 0.46, 0.88, -0.82),
              ],
              0.14,
              0.02,
              10,
              6,
            ),
          ),
          secondaryMat,
        );
        horn.position.set(side * 0.24, 0.36, -0.08);
        headGrp.add(horn);
      }
    } else if (hs === 'crown_spikes') {
      for (let sp = -2; sp <= 2; sp++) {
        const spike = new THREE.Mesh(
          trackGeo(buildCurvedBladeGeo(0.58 - Math.abs(sp) * 0.08, 0.14, 0.06)),
          coreMat,
        );
        spike.position.set(sp * 0.16, 0.42, 0.08);
        spike.rotation.z = -sp * 0.16;
        headGrp.add(spike);
      }
    } else if (hs === 'void_halo') {
      const halo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.75, 0.06, 8, 24)), coreMat);
      halo.position.set(0, 0.25, -0.55);
      headGrp.add(halo);
    }

    bodyGroup.add(headGrp);
    heads.push(headGrp);
  }

  // =========================================================================
  // 3. MULTI-PAIR SKELETAL ARTICULATED WINGS + TRANSLUCENT MEMBRANES (ZERO BoxGeometry!)
  // =========================================================================
  const wingPairs = Math.floor(boss.anatomy.wingCount / 2);
  for (let wp = 0; wp < wingPairs; wp++) {
    const yOff = torsoY + 0.5 - wp * 0.46;
    const zOff = -0.68 - wp * 0.18;
    const wingLen = (2.25 - wp * 0.24) * (arch === 'phoenix' ? 1.32 : 1.0);
    const wingH = 1.45 - wp * 0.16;
    for (const side of [-1, 1] as const) {
      const wingGrp = new THREE.Group();
      wingGrp.position.set(side * 0.72, yOff, zOff);

      // Wing skeletal primary spar (Tube along anatomical arch)
      const spar = new THREE.Mesh(
        trackGeo(
          buildTaperedCurveGeo(
            [
              new THREE.Vector3(0, 0, 0),
              new THREE.Vector3(side * wingLen * 0.42, wingH * 0.42, -0.06),
              new THREE.Vector3(side * wingLen * 0.88, wingH * 0.65, -0.14),
              new THREE.Vector3(side * wingLen, wingH * 0.1, -0.22),
            ],
            0.12,
            0.03,
            10,
            6,
          ),
        ),
        secondaryMat,
      );
      wingGrp.add(spar);

      // Secondary finger struts
      for (const frac of [0.36, 0.68]) {
        const strut = new THREE.Mesh(
          trackGeo(
            buildTaperedCurveGeo(
              [
                new THREE.Vector3(side * wingLen * 0.42, wingH * 0.42, -0.06),
                new THREE.Vector3(side * wingLen * frac, -wingH * 0.4, -0.12),
              ],
              0.055,
              0.015,
              5,
              4,
            ),
          ),
          primaryMat,
        );
        wingGrp.add(strut);
      }

      // Sculpted scalloped wing membrane web
      const memMesh = new THREE.Mesh(
        trackGeo(buildWingMembraneGeo(side, wingLen, wingH)),
        wp % 2 === 0 ? membraneMat : coreMat,
      );
      wingGrp.add(memMesh);

      wingGrp.rotation.y = side * -0.28;
      bodyGroup.add(wingGrp);
      wings.push(wingGrp);
    }
  }

  // =========================================================================
  // 4. MULTI-SEGMENT ARTICULATED FLEXIBLE TAILS (1 to 9 Tails — e.g. Cửu Vĩ Ma Hồ)
  // =========================================================================
  const tailCount = boss.anatomy.tailCount;
  if (tailCount > 0 && arch !== 'void_serpent') {
    for (let t = 0; t < tailCount; t++) {
      const tPivot = new THREE.Group();
      const spreadAngle = tailCount === 1 ? 0 : (t / (tailCount - 1) - 0.5) * 1.95;
      tPivot.position.set(Math.sin(spreadAngle) * 0.45, torsoY - 0.28, -1.05);
      tPivot.rotation.y = spreadAngle;
      tPivot.rotation.x = 0.62 + (t % 2) * 0.16;

      const tailLen = tailCount === 9 ? 2.25 : 1.95;
      const tailGeo = trackGeo(
        buildTaperedCurveGeo(
          [
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, tailLen * 0.45, -0.35),
            new THREE.Vector3(0, tailLen * 0.85, 0.12),
            new THREE.Vector3(0, tailLen, 0.35),
          ],
          0.22,
          0.04,
          12,
          6,
        ),
      );
      const tailMesh = new THREE.Mesh(tailGeo, t % 2 === 0 ? primaryMat : coreMat);
      tPivot.add(tailMesh);
      bodyGroup.add(tPivot);
      tails.push(tPivot);
    }
  }

  // =========================================================================
  // 5. FLOATING ORBITAL ORBS / CHAOS CRYSTALS
  // =========================================================================
  const orbCount = boss.anatomy.floatingOrbs;
  for (let o = 0; o < orbCount; o++) {
    const orb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.28, 1)), coreMat);
    const a = (o / Math.max(1, orbCount)) * Math.PI * 2;
    orb.position.set(Math.cos(a) * 2.15, torsoY + 0.65, Math.sin(a) * 2.15);
    bodyGroup.add(orb);
    orbs.push(orb);
  }

  root.scale.setScalar(scaleFactor);

  // Hit physics spring-damper state for Bosses
  let hitPitch = 0;
  let hitRoll = 0;
  let hitYaw = 0;
  let hitVelPitch = 0;
  let hitVelRoll = 0;
  let hitVelYaw = 0;
  let prevStepSign = 1;
  let lodTier: 'high' | 'medium' | 'low' = 'high';

  const setLodTier = (tier: 'high' | 'medium' | 'low') => {
    lodTier = tier;
    const showOrnaments = tier === 'high';
    for (let i = 0; i < orbs.length; i++) orbs[i].visible = tier !== 'low';
    for (let i = 0; i < tails.length; i++) tails[i].visible = showOrnaments || i < 2;
  };

  const triggerHitImpulse = (pitchImpulse: number, rollImpulse: number, yawImpulse = 0) => {
    hitVelPitch += pitchImpulse;
    hitVelRoll += rollImpulse;
    hitVelYaw += yawImpulse;
  };

  const applyPhaseTransform = (phase: 1 | 2 | 3) => {
    const pCfg = boss.phases[phase - 1];
    root.scale.setScalar(scaleFactor * pCfg.scaleMultiplier);
    if (phase === 1) {
      coreMat.emissive.set(boss.coreColor);
      coreMat.emissiveIntensity = 1.9;
      auraMat.opacity = 0.48;
      membraneMat.emissiveIntensity = 0.36;
    } else if (phase === 2) {
      coreMat.emissive.set(boss.secondaryColor);
      coreMat.emissiveIntensity = 2.5;
      secondaryMat.emissiveIntensity = 0.68;
      membraneMat.emissiveIntensity = 0.72;
      auraMat.opacity = 0.64;
    } else {
      coreMat.emissive.setHex(0xfacc15);
      coreMat.emissive.lerp(new THREE.Color(boss.coreColor), 0.55);
      coreMat.emissiveIntensity = 3.2;
      secondaryMat.emissiveIntensity = 1.05;
      membraneMat.emissiveIntensity = 1.1;
      auraMat.opacity = 0.76;
    }
  };

  const updateAnimation = (
    dt: number,
    elapsed: number,
    animState: BossAnimState,
    phase: 1 | 2 | 3,
    cameraDist: number,
    onFootstepImpact?: (strength: number) => void,
  ) => {
    const curve = BOSS_ANIM_CURVES[animState] || BOSS_ANIM_CURVES.idle;
    const effectiveLod = cameraDist < 65 && lodTier === 'high' ? 'high' : cameraDist < 130 ? 'medium' : 'low';
    const isMoving =
      animState === 'move' ||
      animState === 'walk' ||
      animState === 'run' ||
      animState === 'appear' ||
      animState === 'turn';
    const isFlyingState = animState === 'fly' || animState === 'takeoff' || animState === 'landing';

    const gaitSpeed = animState === 'run' ? 9.2 : phase === 3 ? 8.2 : 5.6;
    const strideSin = Math.sin(elapsed * gaitSpeed);
    const swing = isMoving ? strideSin * (animState === 'run' ? 0.72 : 0.52) : Math.sin(elapsed * 2.0) * 0.05;

    // Trigger ground tremor/dust on colossal Boss footfalls
    if (isMoving && !isFlyingState && onFootstepImpact && cameraDist < 85) {
      const sign = strideSin >= 0 ? 1 : -1;
      if (sign !== prevStepSign) {
        prevStepSign = sign;
        onFootstepImpact(THREE.MathUtils.clamp(scaleFactor * 0.45, 0.35, 1.2));
      }
    }

    // Active Spring-Damper Hit Physics on Boss Body
    const kSpring = 46;
    const kDamp = 9.5;
    hitVelPitch += (-kSpring * hitPitch - kDamp * hitVelPitch) * dt;
    hitVelRoll += (-kSpring * hitRoll - kDamp * hitVelRoll) * dt;
    hitVelYaw += (-kSpring * hitYaw - kDamp * hitVelYaw) * dt;
    hitPitch = THREE.MathUtils.clamp(hitPitch + hitVelPitch * dt, -0.62, 0.62);
    hitRoll = THREE.MathUtils.clamp(hitRoll + hitVelRoll * dt, -0.54, 0.54);
    hitYaw = THREE.MathUtils.clamp(hitYaw + hitVelYaw * dt, -0.52, 0.52);

    // Aura Ring Pulse
    auraRing.rotation.z = elapsed * (phase === 3 ? 1.8 : 0.7);
    const pulse = 1 + Math.sin(elapsed * (phase === 3 ? 6 : 3)) * 0.08;
    auraRing.scale.setScalar(pulse);

    // Death Tilt
    if (animState === 'death') {
      bodyGroup.rotation.x = THREE.MathUtils.damp(bodyGroup.rotation.x, Math.PI * 0.46, 6, dt);
      bodyGroup.position.y = THREE.MathUtils.damp(bodyGroup.position.y, -0.65, 6, dt);
      return;
    }

    // Airborne & Stance Vertical Bob (including Boss knockdown & braced get_up recovery)
    const baseHover =
      animState === 'knockdown'
        ? -0.52
        : animState === 'get_up'
          ? -0.18
          : arch === 'phoenix' || arch === 'elemental_monolith' || arch === 'chaos_deity'
            ? 0.45 + Math.sin(elapsed * 3.1) * 0.24
            : isFlyingState
              ? (animState === 'takeoff' ? 1.65 : animState === 'fly' ? 1.35 + Math.sin(elapsed * 4.2) * 0.22 : 0.32)
              : animState === 'knockback'
                ? 0.42
                : Math.abs(swing) * 0.1;
    bodyGroup.position.y = THREE.MathUtils.damp(bodyGroup.position.y, baseHover, animState === 'knockdown' ? 14 : 10, dt);

    const staggerRoll = animState === 'stagger' ? Math.sin(elapsed * 16) * 0.18 : animState === 'knockdown' ? 0.36 : 0;
    const turnRoll = animState === 'turn' ? 0.18 : 0;
    bodyGroup.rotation.x = THREE.MathUtils.damp(bodyGroup.rotation.x, curve.torsoPitch + hitPitch, 11, dt);
    bodyGroup.rotation.y = THREE.MathUtils.damp(bodyGroup.rotation.y, hitYaw, 11, dt);
    bodyGroup.rotation.z = THREE.MathUtils.damp(bodyGroup.rotation.z, hitRoll + staggerRoll + turnRoll, 11, dt);

    // Articulated Upper + Lower Limb Gait & Attack Poses
    for (let i = 0; i < limbs.length; i++) {
      if (limbs[i] === weaponPivot) continue;
      const sideSign = i % 2 === 0 ? 1 : -1;
      const targetUpperX =
        animState === 'roar' || animState === 'enrage' || animState === 'transform'
          ? -0.45
          : animState === 'defend'
            ? -0.85
            : sideSign * swing;
      limbs[i].rotation.x = THREE.MathUtils.damp(limbs[i].rotation.x, targetUpperX, 14, dt);
      if (lowerLimbs[i]) {
        const kneeBend = isMoving ? Math.max(0, -sideSign * strideSin) * 0.68 : 0.12;
        lowerLimbs[i].rotation.x = THREE.MathUtils.damp(lowerLimbs[i].rotation.x, kneeBend, 14, dt);
      }
    }

    // Weapon / Heavy Multi-Directional Strike Swing
    if (weaponPivot) {
      let targetWRotX = -0.15;
      let targetWRotY = 0;
      let targetWRotZ = 0;
      if (animState === 'heavy_attack' || animState === 'attack') {
        const pattern = Math.floor(elapsed * 2.2) % 4;
        if (pattern === 0) {
          // Overhead colossal slam
          targetWRotX = animState === 'heavy_attack' ? 1.55 : 1.18;
          targetWRotY = Math.sin(elapsed * 6.0) * 0.12;
          targetWRotZ = 0.08;
        } else if (pattern === 1) {
          // Wide horizontal right-to-left cleave
          targetWRotX = 0.38;
          targetWRotY = -1.28;
          targetWRotZ = 1.12;
        } else if (pattern === 2) {
          // Diagonal left-to-right cross cut
          targetWRotX = 0.92;
          targetWRotY = 1.15;
          targetWRotZ = -0.88;
        } else {
          // Rising anti-air uppercut cleave
          targetWRotX = -1.32;
          targetWRotY = 0.62;
          targetWRotZ = 0.56;
        }
      } else if (animState === 'skill_cast') {
        targetWRotX = -1.65;
        targetWRotY = Math.sin(elapsed * 5.0) * 0.45;
        targetWRotZ = Math.cos(elapsed * 4.5) * 0.35;
      } else if (animState === 'enrage' || animState === 'roar') {
        targetWRotX = -1.45;
        targetWRotZ = -0.25;
      } else if (animState === 'defend') {
        targetWRotX = -0.75;
        targetWRotZ = 0.85;
      }
      weaponPivot.rotation.x = THREE.MathUtils.damp(weaponPivot.rotation.x, targetWRotX, 16, dt);
      weaponPivot.rotation.y = THREE.MathUtils.damp(weaponPivot.rotation.y, targetWRotY, 15, dt);
      weaponPivot.rotation.z = THREE.MathUtils.damp(weaponPivot.rotation.z, targetWRotZ, 15, dt);
    }

    // Wing Flaps
    for (let w = 0; w < wings.length; w++) {
      const side = w % 2 === 0 ? 1 : -1;
      const flap = Math.sin(elapsed * curve.wingFlapFreq + w * 0.45) * curve.wingFlapAmp;
      wings[w].rotation.y = side * (-0.28 + flap);
      wings[w].rotation.z = side * (flap * 0.35);
    }

    // Multi-Head Scanning & Hinged Jaw Roar Opening
    const jawOpen =
      animState === 'roar' || animState === 'enrage' || animState === 'transform'
        ? 0.62 + Math.sin(elapsed * 16) * 0.08
        : animState === 'attack' || animState === 'heavy_attack' || animState === 'skill_cast'
          ? 0.45
          : animState === 'hurt' || animState === 'hit_reaction'
            ? 0.32
            : 0.06 + Math.sin(elapsed * 2.2) * 0.04;

    for (let h = 0; h < heads.length; h++) {
      heads[h].rotation.y = Math.sin(elapsed * 2.2 + h * 1.4) * 0.24;
      heads[h].rotation.x =
        animState === 'roar' || animState === 'enrage'
          ? -0.34
          : animState === 'hit_reaction' || animState === 'hurt'
            ? -0.26
            : Math.sin(elapsed * 3.0 + h) * 0.08;
      if (jaws[h]) {
        jaws[h].rotation.x = THREE.MathUtils.damp(jaws[h].rotation.x, jawOpen, 14, dt);
      }
    }

    if (effectiveLod === 'low') return;

    // Tails sway (e.g. 9-tailed fox wave)
    for (let t = 0; t < tails.length; t++) {
      tails[t].rotation.z = Math.sin(elapsed * 3.4 + t * 0.55) * 0.24;
    }

    if (effectiveLod !== 'high') return;

    // Serpent undulation or Monolith rings
    if (arch === 'void_serpent') {
      for (let s = 1; s < segments.length; s++) {
        segments[s].position.x = Math.sin(elapsed * 5.2 - s * 0.65) * 0.44;
      }
    } else if (arch === 'elemental_monolith' && segments.length >= 2) {
      segments[0].rotation.y = elapsed * 1.8;
      segments[1].rotation.z = -elapsed * 1.4;
    }

    // Orbiting energy orbs
    for (let o = 0; o < orbs.length; o++) {
      const a = (o / Math.max(1, orbs.length)) * Math.PI * 2 + elapsed * (phase === 3 ? 3.2 : 1.5);
      const rad = 2.15 + Math.sin(elapsed * 2.4 + o) * 0.2;
      orbs[o].position.set(
        Math.cos(a) * rad,
        torsoY + 0.65 + Math.sin(elapsed * 3 + o) * 0.25,
        Math.sin(a) * rad,
      );
      orbs[o].rotation.y = elapsed * 2.6;
    }
  };

  const headHeightLocal = headBaseY + 0.3;
  const getHeadWorldPos = (out: THREE.Vector3): THREE.Vector3 => {
    const sx = root.scale.x;
    const sy = root.scale.y;
    const sz = root.scale.z;
    if (heads.length > 0) {
      const h0 = heads[0].position;
      const lx = (bodyGroup.position.x + h0.x) * sx;
      const ly = (bodyGroup.position.y + h0.y + 0.35) * sy;
      const lz = (bodyGroup.position.z + h0.z) * sz;
      const cy = Math.cos(root.rotation.y);
      const syRot = Math.sin(root.rotation.y);
      return out.set(
        root.position.x + lx * cy + lz * syRot,
        root.position.y + ly,
        root.position.z - lx * syRot + lz * cy,
      );
    }
    return out.copy(root.position).setY(root.position.y + headHeightLocal * sy);
  };

  const getHitboxesWorld = (out?: BossWorldHitboxes): BossWorldHitboxes => {
    const target: BossWorldHitboxes = out ?? {
      head: { zone: 'head', pos: new THREE.Vector3(), radius: 1 },
      body: { zone: 'body', pos: new THREE.Vector3(), radius: 1 },
      legs: { zone: 'legs', pos: new THREE.Vector3(), radius: 1 },
      armor: { zone: 'armor', pos: new THREE.Vector3(), radius: 1 },
    };
    const sy = root.scale.y;
    const widthRad = Math.max(2.6, boss.anatomy.widthMeters * 0.42);
    getHeadWorldPos(target.head.pos);
    target.head.radius = Math.max(2.2, 1.35 * sy);

    target.body.pos.set(root.position.x, root.position.y + torsoY * sy, root.position.z);
    target.body.radius = Math.max(3.2, widthRad * 0.88);

    target.legs.pos.set(root.position.x, root.position.y + Math.max(1.2, torsoY * 0.38 * sy), root.position.z);
    target.legs.radius = Math.max(3.0, widthRad * 0.82);

    const fwdX = Math.sin(root.rotation.y);
    const fwdZ = Math.cos(root.rotation.y);
    target.armor.pos.set(
      root.position.x + fwdX * (widthRad * 0.35),
      root.position.y + (torsoY + 0.42 * ty) * sy,
      root.position.z + fwdZ * (widthRad * 0.35),
    );
    target.armor.radius = Math.max(2.8, widthRad * 0.72);
    return target;
  };

  const dispose = () => {
    geosToDispose.forEach((g) => g.dispose());
    matsToDispose.forEach((m) => m.dispose());
  };

  return {
    root,
    bodyGroup,
    limbs,
    lowerLimbs,
    wings,
    tails,
    heads,
    jaws,
    segments,
    orbs,
    weaponPivot,
    headHeightLocal,
    getHeadWorldPos,
    getHitboxesWorld,
    auraRing,
    coreMat,
    primaryMat,
    secondaryMat,
    membraneMat,
    applyPhaseTransform,
    setLodTier,
    triggerHitImpulse,
    updateAnimation,
    dispose,
  };
}
