import * as THREE from 'three';

export type MountKind =
  | 'warhorse'
  | 'war_wolf'
  | 'war_tiger'
  | 'war_lion'
  | 'sky_dragon'
  | 'phoenix_mount'
  | 'giant_eagle'
  | 'four_wing_beast'
  | 'war_turtle'
  | 'war_chariot'
  | 'combat_rover'
  | 'sky_airship';

export interface MountSpec {
  id: MountKind;
  nameVi: string;
  categoryVi: 'Thú Cưỡi Mặt Đất' | 'Thú Bay Không Chiến' | 'Chiến Thú Hạng Nặng' | 'Phương Tiện Chiến Đấu';
  canFly: boolean;
  speedMultiplier: number;
  cruiseAltitude: number;
  riderOffsetY: number;
  primaryColor: number;
  accentColor: number;
  mountedSkillVi: string;
  descriptionVi: string;
}

export const MOUNT_CATALOG_12: MountSpec[] = [
  {
    id: 'warhorse',
    nameVi: 'Chiến Mã Hoàng Kim',
    categoryVi: 'Thú Cưỡi Mặt Đất',
    canFly: false,
    speedMultiplier: 1.52,
    cruiseAltitude: 0,
    riderOffsetY: 1.25,
    primaryColor: 0x7c2d12,
    accentColor: 0xfacc15,
    mountedSkillVi: 'Thiết Kỵ Xung Phong',
    descriptionVi: 'Tuấn mã bọc giáp vàng lao vọt xuyên trận tuyến kẻ địch.',
  },
  {
    id: 'war_wolf',
    nameVi: 'Thiên Lang Vương',
    categoryVi: 'Thú Cưỡi Mặt Đất',
    canFly: false,
    speedMultiplier: 1.58,
    cruiseAltitude: 0,
    riderOffsetY: 1.12,
    primaryColor: 0x334155,
    accentColor: 0x38bdf8,
    mountedSkillVi: 'Hàn Băng Lang Trảo',
    descriptionVi: 'Sói chiến tốc độ cao chuyên truy sát và bám đuổi đường dài.',
  },
  {
    id: 'war_tiger',
    nameVi: 'Bạch Hổ Chiến Thần',
    categoryVi: 'Thú Cưỡi Mặt Đất',
    canFly: false,
    speedMultiplier: 1.55,
    cruiseAltitude: 0,
    riderOffsetY: 1.18,
    primaryColor: 0xe2e8f0,
    accentColor: 0xf97316,
    mountedSkillVi: 'Bạch Hổ Vồ Mồi',
    descriptionVi: 'Mãnh hổ vương uy lực bật nhảy xa và hất văng Boss.',
  },
  {
    id: 'war_lion',
    nameVi: 'Sư Tử Thái Dương',
    categoryVi: 'Thú Cưỡi Mặt Đất',
    canFly: false,
    speedMultiplier: 1.5,
    cruiseAltitude: 0,
    riderOffsetY: 1.22,
    primaryColor: 0xb45309,
    accentColor: 0xfde047,
    mountedSkillVi: 'Sư Tử Hống Chấn Thiên',
    descriptionVi: 'Thần thú bờm vàng gầm vang tăng sĩ khí cho toàn đội.',
  },
  {
    id: 'sky_dragon',
    nameVi: 'Thanh Long Ngự Thiên',
    categoryVi: 'Thú Bay Không Chiến',
    canFly: true,
    speedMultiplier: 1.72,
    cruiseAltitude: 5.5,
    riderOffsetY: 1.38,
    primaryColor: 0x0f766e,
    accentColor: 0x22d3ee,
    mountedSkillVi: 'Long Tức Oanh Kích',
    descriptionVi: 'Thần long sải cánh lượn vòng không chiến và phun luồng sáng truy sát.',
  },
  {
    id: 'phoenix_mount',
    nameVi: 'Phượng Hoàng Lửa',
    categoryVi: 'Thú Bay Không Chiến',
    canFly: true,
    speedMultiplier: 1.75,
    cruiseAltitude: 6.2,
    riderOffsetY: 1.35,
    primaryColor: 0x991b1b,
    accentColor: 0xfb923c,
    mountedSkillVi: 'Niết Bàn Hỏa Vũ',
    descriptionVi: 'Phượng hoàng rực lửa bay cao vượt núi và bổ nhào đốt cháy đội hình địch.',
  },
  {
    id: 'giant_eagle',
    nameVi: 'Đại Bàng Bão Tố',
    categoryVi: 'Thú Bay Không Chiến',
    canFly: true,
    speedMultiplier: 1.78,
    cruiseAltitude: 6.8,
    riderOffsetY: 1.28,
    primaryColor: 0x1e293b,
    accentColor: 0x7dd3fc,
    mountedSkillVi: 'Bão Phong Lao Chớp',
    descriptionVi: 'Chim ưng khổng lồ tốc độ bay nhanh nhất cho những pha đuổi bắt tầm xa.',
  },
  {
    id: 'four_wing_beast',
    nameVi: 'Tứ Dực Thần Thú',
    categoryVi: 'Thú Bay Không Chiến',
    canFly: true,
    speedMultiplier: 1.7,
    cruiseAltitude: 5.8,
    riderOffsetY: 1.4,
    primaryColor: 0x4c1d95,
    accentColor: 0xe879f9,
    mountedSkillVi: 'Tứ Dực Toàn Phong',
    descriptionVi: 'Linh thú bốn cánh giữ thăng bằng hoàn hảo khi đánh xoay vòng giữa không trung.',
  },
  {
    id: 'war_turtle',
    nameVi: 'Huyền Vũ Trọng Giáp',
    categoryVi: 'Chiến Thú Hạng Nặng',
    canFly: false,
    speedMultiplier: 1.34,
    cruiseAltitude: 0,
    riderOffsetY: 1.45,
    primaryColor: 0x1e3a2f,
    accentColor: 0x34d399,
    mountedSkillVi: 'Huyền Vũ Phá Thành',
    descriptionVi: 'Thần quy mai giáp dày chống chịu bẫy địa hình và công phá cổng thành.',
  },
  {
    id: 'war_chariot',
    nameVi: 'Chiến Xa Bát Mã',
    categoryVi: 'Phương Tiện Chiến Đấu',
    canFly: false,
    speedMultiplier: 1.62,
    cruiseAltitude: 0,
    riderOffsetY: 1.15,
    primaryColor: 0x451a03,
    accentColor: 0xfacc15,
    mountedSkillVi: 'Chiến Xa Càn Quét',
    descriptionVi: 'Cỗ chiến xa hoàng kim trang bị lưỡi càn phía trước nghiền nát đội hình.',
  },
  {
    id: 'combat_rover',
    nameVi: 'Chiến Xa Cơ Giới',
    categoryVi: 'Phương Tiện Chiến Đấu',
    canFly: false,
    speedMultiplier: 1.66,
    cruiseAltitude: 0,
    riderOffsetY: 1.12,
    primaryColor: 0x0f172a,
    accentColor: 0x06b6d4,
    mountedSkillVi: 'Xung Kích Từ Trường',
    descriptionVi: 'Phương tiện chiến đấu phản lực 4 bánh treo lướt địa hình gồ ghề mượt mà.',
  },
  {
    id: 'sky_airship',
    nameVi: 'Phi Thuyền Bầu Trời',
    categoryVi: 'Phương Tiện Chiến Đấu',
    canFly: true,
    speedMultiplier: 1.64,
    cruiseAltitude: 7.4,
    riderOffsetY: 1.32,
    primaryColor: 0x312e81,
    accentColor: 0x38bdf8,
    mountedSkillVi: 'Oanh Tạc Pháo Hạm',
    descriptionVi: 'Chiến hạm không trung trang bị tua-bin đôi nâng tầm chỉ huy toàn chiến trường.',
  },
];

export const MOUNT_BY_ID: Record<MountKind, MountSpec> = Object.fromEntries(
  MOUNT_CATALOG_12.map((m) => [m.id, m]),
) as Record<MountKind, MountSpec>;

interface MountRigInstance {
  ownerId: string;
  spec: MountSpec;
  group: THREE.Group;
  legs: THREE.Object3D[];
  wings: THREE.Object3D[];
  wheels: THREE.Object3D[];
  tail: THREE.Object3D | null;
}

function makeWingBladeGeo(side: -1 | 1, span: number, chord: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  if (side === 1) {
    shape.lineTo(span * 0.45, chord * 0.45);
    shape.lineTo(span, chord * 0.25);
    shape.lineTo(span * 0.85, -chord * 0.35);
    shape.lineTo(span * 0.35, -chord * 0.42);
  } else {
    shape.lineTo(-span * 0.35, -chord * 0.42);
    shape.lineTo(-span * 0.85, -chord * 0.35);
    shape.lineTo(-span, chord * 0.25);
    shape.lineTo(-span * 0.45, chord * 0.45);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Procedural 3D Mount & Vehicle System — ZERO BoxGeometry!
 * Supports ground galloping beasts, flying winged beasts, heavy siege turtle, and combat vehicles.
 */
export class MountSystem {
  public readonly group = new THREE.Group();
  private readonly rigs = new Map<string, MountRigInstance>();
  private readonly geosToDispose: THREE.BufferGeometry[] = [];
  private readonly matsToDispose: THREE.Material[] = [];

  constructor() {
    this.group.name = 'MountsAndVehicles12';
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geosToDispose.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.matsToDispose.push(m);
    return m;
  }

  public mountFighter(ownerId: string, kind: MountKind): MountSpec {
    this.dismountFighter(ownerId);
    const spec = MOUNT_BY_ID[kind] || MOUNT_CATALOG_12[0];
    const rig = this.buildMountRig(ownerId, spec);
    this.rigs.set(ownerId, rig);
    this.group.add(rig.group);
    return spec;
  }

  public dismountFighter(ownerId: string) {
    const existing = this.rigs.get(ownerId);
    if (!existing) return;
    this.group.remove(existing.group);
    this.rigs.delete(ownerId);
  }

  public getActiveMount(ownerId: string): MountSpec | null {
    return this.rigs.get(ownerId)?.spec ?? null;
  }

  public cycleMount(ownerId: string): MountSpec | null {
    const cur = this.getActiveMount(ownerId);
    if (!cur) return this.mountFighter(ownerId, MOUNT_CATALOG_12[0].id);
    const idx = MOUNT_CATALOG_12.findIndex((m) => m.id === cur.id);
    if (idx === MOUNT_CATALOG_12.length - 1) {
      this.dismountFighter(ownerId);
      return null;
    }
    return this.mountFighter(ownerId, MOUNT_CATALOG_12[idx + 1].id);
  }

  private buildMountRig(ownerId: string, spec: MountSpec): MountRigInstance {
    const root = new THREE.Group();
    const legs: THREE.Object3D[] = [];
    const wings: THREE.Object3D[] = [];
    const wheels: THREE.Object3D[] = [];
    let tail: THREE.Object3D | null = null;

    const bodyMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: spec.primaryColor,
        roughness: 0.42,
        metalness: spec.categoryVi === 'Phương Tiện Chiến Đấu' ? 0.65 : 0.22,
      }),
    );
    const trimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: spec.accentColor,
        emissive: spec.accentColor,
        emissiveIntensity: 0.55,
        roughness: 0.25,
        metalness: 0.72,
      }),
    );

    if (spec.id === 'war_chariot' || spec.id === 'combat_rover' || spec.id === 'sky_airship') {
      // Combat Vehicles built strictly from CapsuleGeometry, CylinderGeometry, TorusGeometry, ConeGeometry (0 BoxGeometry)
      const isAirship = spec.id === 'sky_airship';
      const hull = new THREE.Mesh(
        this.trackGeo(new THREE.CapsuleGeometry(isAirship ? 0.72 : 0.62, isAirship ? 2.4 : 1.7, 8, 14)),
        bodyMat,
      );
      hull.rotation.x = Math.PI / 2;
      hull.scale.set(1.15, 1.0, isAirship ? 0.85 : 0.72);
      hull.position.y = isAirship ? 0.65 : 0.62;
      root.add(hull);

      const prow = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.55, 1.15, 8)), trimMat);
      prow.rotation.x = Math.PI / 2;
      prow.position.set(0, isAirship ? 0.65 : 0.62, isAirship ? 1.8 : 1.4);
      root.add(prow);

      if (isAirship) {
        // Side aerial rotor turbines + sails
        for (const side of [-1, 1]) {
          const rotorRing = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.56, 0.08, 8, 18)), trimMat);
          rotorRing.position.set(side * 1.18, 0.72, -0.2);
          rotorRing.rotation.x = Math.PI / 2;
          root.add(rotorRing);
          wheels.push(rotorRing);

          const fin = new THREE.Mesh(this.trackGeo(makeWingBladeGeo(side as -1 | 1, 1.75, 0.9)), bodyMat);
          fin.position.set(side * 0.55, 0.85, -0.35);
          root.add(fin);
          wings.push(fin);
        }
      } else {
        // 4 Hovering / Rolling Armored Wheels
        const wheelPositions: Array<[number, number, number]> = [
          [-0.95, 0.42, 0.88],
          [0.95, 0.42, 0.88],
          [-0.95, 0.42, -0.88],
          [0.95, 0.42, -0.88],
        ];
        for (const [wx, wy, wz] of wheelPositions) {
          const wMesh = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.38, 0.11, 8, 18)), trimMat);
          wMesh.rotation.y = Math.PI / 2;
          wMesh.position.set(wx, wy, wz);
          root.add(wMesh);
          wheels.push(wMesh);
        }
      }
    } else {
      // Beast Mounts (0 BoxGeometry: CapsuleGeometry torso, Sphere/Cone head, Cylinder articulated legs, Extrude wings)
      const isTurtle = spec.id === 'war_turtle';
      const torso = new THREE.Mesh(
        this.trackGeo(new THREE.CapsuleGeometry(isTurtle ? 0.75 : 0.46, isTurtle ? 0.95 : 1.45, 8, 14)),
        bodyMat,
      );
      torso.rotation.x = Math.PI / 2;
      torso.position.y = isTurtle ? 0.82 : 0.92;
      if (isTurtle) torso.scale.set(1.28, 1.0, 0.85);
      root.add(torso);

      const saddle = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.42, 0.08, 6, 16)), trimMat);
      saddle.rotation.x = Math.PI / 2;
      saddle.position.set(0, (isTurtle ? 1.38 : 1.24), -0.05);
      root.add(saddle);

      const neck = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.2, 0.3, 0.78, 8)), bodyMat);
      neck.position.set(0, 1.28, 0.88);
      neck.rotation.x = 0.52;
      root.add(neck);

      const head = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.26, 0.68, 7)), trimMat);
      head.rotation.x = Math.PI * 0.58;
      head.position.set(0, 1.54, 1.26);
      root.add(head);

      if (spec.id === 'war_lion' || spec.id === 'war_tiger') {
        const mane = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.32, 0.11, 8, 16)), trimMat);
        mane.position.set(0, 1.45, 1.02);
        root.add(mane);
      }

      const tailMesh = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.11, 0.95, 6)), trimMat);
      tailMesh.rotation.x = -Math.PI * 0.62;
      tailMesh.position.set(0, 0.96, -1.08);
      root.add(tailMesh);
      tail = tailMesh;

      if (!spec.canFly || spec.id === 'sky_dragon') {
        const legOffsets: Array<[number, number, number]> = [
          [-0.36, 0.44, 0.62],
          [0.36, 0.44, 0.62],
          [-0.36, 0.44, -0.62],
          [0.36, 0.44, -0.62],
        ];
        const legGeo = this.trackGeo(new THREE.CylinderGeometry(0.11, 0.08, 0.86, 7));
        for (const [lx, ly, lz] of legOffsets) {
          const legPivot = new THREE.Group();
          legPivot.position.set(lx, ly + 0.35, lz);
          const legMesh = new THREE.Mesh(legGeo, bodyMat);
          legMesh.position.y = -0.35;
          legPivot.add(legMesh);
          root.add(legPivot);
          legs.push(legPivot);
        }
      }

      if (spec.canFly) {
        const pairCount = spec.id === 'four_wing_beast' ? 2 : 1;
        for (let p = 0; p < pairCount; p++) {
          const span = p === 0 ? 2.45 : 1.75;
          const zOff = p === 0 ? 0.15 : -0.55;
          for (const side of [-1, 1]) {
            const wg = new THREE.Group();
            wg.position.set(side * 0.34, 1.16 + p * 0.14, zOff);
            const wingGeo = this.trackGeo(makeWingBladeGeo(side as -1 | 1, span, 1.05));
            const blade = new THREE.Mesh(wingGeo, trimMat);
            wg.add(blade);
            wg.userData = { side, phaseOffset: p * 0.85 };
            root.add(wg);
            wings.push(wg);
          }
        }
      }
    }

    return { ownerId, spec, group: root, legs, wings, wheels, tail };
  }

  public update(
    dt: number,
    elapsed: number,
    fighters: Array<{
      id: string;
      pos: THREE.Vector3;
      yaw: number;
      dead: boolean;
      movement: { speedHoriz: number; turnLean: number; grounded: boolean };
    }>,
  ) {
    for (let i = 0; i < fighters.length; i++) {
      const f = fighters[i];
      const rig = this.rigs.get(f.id);
      if (!rig) continue;
      rig.group.visible = !f.dead;
      if (f.dead) continue;

      const spd = f.movement.speedHoriz;
      const hoverBob = rig.spec.canFly ? Math.sin(elapsed * 3.8 + i) * 0.28 : Math.abs(Math.sin(elapsed * 10)) * Math.min(0.14, spd * 0.01);
      rig.group.position.set(f.pos.x, f.pos.y - rig.spec.riderOffsetY + hoverBob, f.pos.z);
      rig.group.rotation.y = f.yaw;
      rig.group.rotation.z = f.movement.turnLean * 0.45;

      // Gallop legs
      if (rig.legs.length >= 4) {
        const freq = 6.5 + Math.min(10, spd * 0.55);
        const amp = Math.min(0.75, 0.1 + spd * 0.04);
        rig.legs[0].rotation.x = Math.sin(elapsed * freq) * amp;
        rig.legs[1].rotation.x = Math.sin(elapsed * freq + 0.5) * amp;
        rig.legs[2].rotation.x = -Math.sin(elapsed * freq) * amp;
        rig.legs[3].rotation.x = -Math.sin(elapsed * freq + 0.5) * amp;
      }

      // Spin wheels / rotors
      for (let w = 0; w < rig.wheels.length; w++) {
        rig.wheels[w].rotation.z += dt * (4 + spd * 1.4);
      }

      // Flap wings smoothly
      for (let w = 0; w < rig.wings.length; w++) {
        const wg = rig.wings[w];
        const side = (wg.userData.side as number) ?? (w % 2 === 0 ? -1 : 1);
        const ph = (wg.userData.phaseOffset as number) ?? 0;
        const flap = Math.sin(elapsed * (6.2 + Math.min(4, spd * 0.2)) - ph) * 0.48;
        wg.rotation.z = side * (0.14 + flap);
      }

      if (rig.tail) {
        rig.tail.rotation.y = Math.sin(elapsed * 7) * 0.28;
      }
    }
  }

  public dispose() {
    this.geosToDispose.forEach((g) => g.dispose());
    this.matsToDispose.forEach((m) => m.dispose());
    this.rigs.clear();
  }
}
