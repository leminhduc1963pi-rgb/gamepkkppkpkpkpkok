import * as THREE from 'three';
import { GraphicsQuality } from '../types/game';
import { ENGINE_TUNING_100, getVfxIntensity } from './UpgradeCatalog100';

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  tx: number;
  ty: number;
  tz: number;
  attractK: number;
  life: number;
  maxLife: number;
  size: number;
  gravity: number;
  color: THREE.Color;
}

interface ShockwaveSlot {
  mesh: THREE.Mesh;
  active: boolean;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

interface TelegraphSlot {
  mesh: THREE.Mesh;
  active: boolean;
  life: number;
  maxLife: number;
}

interface MagicCircleSlot {
  mesh: THREE.Mesh;
  uniforms: {
    uTime: { value: number };
    uProgress: { value: number };
    uColor: { value: THREE.Color };
  };
  active: boolean;
  life: number;
  maxLife: number;
  radius: number;
}

interface SlashArcSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  life: number;
  maxLife: number;
  vx: number;
  vz: number;
  startScale: number;
  endScale: number;
}

interface MeteorSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  x: number;
  y: number;
  z: number;
  targetY: number;
  vy: number;
  colorHex: number;
  isSword: boolean;
}

interface EnergyDomeSlot {
  mesh: THREE.Mesh;
  uniforms: {
    uTime: { value: number };
    uProgress: { value: number };
    uColor: { value: THREE.Color };
  };
  active: boolean;
  life: number;
  maxLife: number;
  maxRadius: number;
}

interface StreakMeshSlot {
  mesh: THREE.Mesh;
  posAttr: THREE.BufferAttribute;
  colAttr: THREE.BufferAttribute;
  positions: Float32Array;
  colors: Float32Array;
  active: boolean;
  life: number;
  maxLife: number;
  tail: THREE.Vector3;
  head: THREE.Vector3;
  width: number;
  color: THREE.Color;
}

interface ProjectileSlot {
  mesh: THREE.Mesh;
  bladeMesh: THREE.Mesh;
  streak: StreakMeshSlot;
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  prevX: number;
  prevY: number;
  prevZ: number;
  life: number;
  damage: number;
  fromEnemy: boolean;
  ownerId: string;
  team: 'teamA' | 'teamB' | 'monster';
  hitboxRadius: number;
  knockback: number;
  radius: number;
  colorHex: number;
  mode: 'bolt' | 'homing_weapon' | 'boomerang_weapon' | 'orbit_weapon';
  targetId: string;
  turnRate: number;
  returning: boolean;
  traveled: number;
  maxRange: number;
  speed: number;
}

interface LightFlashSlot {
  light: THREE.PointLight;
  active: boolean;
  life: number;
  maxLife: number;
  baseIntensity: number;
}

interface GroundCrackSlot {
  mesh: THREE.Mesh;
  uniforms: {
    uTime: { value: number };
    uProgress: { value: number };
    uLava: { value: number };
    uColor: { value: THREE.Color };
  };
  active: boolean;
  life: number;
  maxLife: number;
  radius: number;
}

interface DebrisSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  groundY: number;
  life: number;
  maxLife: number;
  scale: number;
}

interface PillarSlot {
  group: THREE.Group;
  outerMat: THREE.ShaderMaterial;
  coreMat: THREE.MeshBasicMaterial;
  uniforms: {
    uTime: { value: number };
    uProgress: { value: number };
    uColor: { value: THREE.Color };
  };
  active: boolean;
  life: number;
  maxLife: number;
  radius: number;
  height: number;
}

interface VortexSlot {
  group: THREE.Group;
  mats: THREE.MeshBasicMaterial[];
  active: boolean;
  life: number;
  maxLife: number;
  radius: number;
  height: number;
}

interface SkyDragonSlot {
  group: THREE.Group;
  segments: THREE.Mesh[];
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  life: number;
  maxLife: number;
  sx: number;
  sy: number;
  sz: number;
  tx: number;
  ty: number;
  tz: number;
  colorHex: number;
  isPhoenix: boolean;
}

interface SpacePortalSlot {
  group: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
  discMat: THREE.MeshBasicMaterial;
  active: boolean;
  life: number;
  maxLife: number;
  radius: number;
}

interface TimeFreezeDomeSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  life: number;
  maxLife: number;
  radius: number;
}

interface AfterimageSlot {
  group: THREE.Group;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  life: number;
  maxLife: number;
}

const MAX_PARTICLES = 1400;
const MAX_SHOCKWAVES = 42;
const MAX_TELEGRAPHS = 16;
const MAX_PROJECTILES = 48;
const MAX_BEAM_STREAKS = 28;
const MAX_CIRCLES = 16;
const MAX_SLASH_ARCS = 28;
const MAX_METEORS = 18;
const MAX_DOMES = 12;
const MAX_FLASH_LIGHTS = 0;
const MAX_CRACKS = 16;
const MAX_DEBRIS = 64;
const MAX_PILLARS = 10;
const MAX_VORTEX = 8;
const MAX_DRAGONS = 6;
const MAX_PORTALS = 8;
const MAX_TIME_DOMES = 4;
const MAX_AFTERIMAGES = 16;
const MAX_LIGHTNING_BOLTS = 10;
const AMBIENT_EMBERS = 75;
const TRAIL_SAMPLES = 12;

const STREAK_INDICES = [0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4];

const WARZONE_SEEDS: Array<[number, number]> = [
  [0, 120],
  [0, -260],
  [680, -140],
  [-680, -160],
  [0, -680],
];

export class VfxSystem {
  public readonly group = new THREE.Group();
  private particleInst: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private shockwaves: ShockwaveSlot[] = [];
  private telegraphs: TelegraphSlot[] = [];
  public readonly projectiles: ProjectileSlot[] = [];
  private beamStreaks: StreakMeshSlot[] = [];
  private magicCircles: MagicCircleSlot[] = [];
  private slashArcs: SlashArcSlot[] = [];
  private meteors: MeteorSlot[] = [];
  private energyDomes: EnergyDomeSlot[] = [];

  private ambientInst: THREE.InstancedMesh;
  private ambientSeeds: { x: number; y: number; z: number; phase: number; spd: number }[] = [];

  private trailMesh: THREE.Mesh;
  private trailGeo: THREE.BufferGeometry;
  private trailPositions: Float32Array;
  private trailHistory: { base: THREE.Vector3; tip: THREE.Vector3; alpha: number }[] = [];
  private trailActive = false;

  private lightningPool: {
    line: THREE.Line;
    posAttr: THREE.BufferAttribute;
    positions: Float32Array;
    mat: THREE.LineBasicMaterial;
    active: boolean;
    life: number;
  }[] = [];

  private isSoftwareGl = false;
  private quality: GraphicsQuality = 'high';
  private activeParticleBudget = 640;
  private activeParticleCount = 0;
  private activeTelegraphCount = 0;
  private activeProjectileCount = 0;
  private readonly _telegraphHit = { cx: 0, cz: 0, radius: 0 };
  private envImpactCb?: (x: number, y: number, z: number, radius: number) => void;
  private ambientFrameSkip = 0;
  private lightFlashes: LightFlashSlot[] = [];
  private groundCracks: GroundCrackSlot[] = [];
  private debrisInst: THREE.InstancedMesh;
  private debrisSlots: DebrisSlot[] = [];
  private pillars: PillarSlot[] = [];
  private vortexes: VortexSlot[] = [];
  private skyDragons: SkyDragonSlot[] = [];
  private spacePortals: SpacePortalSlot[] = [];
  private timeFreezeDomes: TimeFreezeDomeSlot[] = [];
  private afterimages: AfterimageSlot[] = [];

  private readonly dummy = new THREE.Object3D();
  private readonly pColor = new THREE.Color();
  private readonly _axis = new THREE.Vector3();
  private readonly _mid = new THREE.Vector3();
  private readonly _toCam = new THREE.Vector3();
  private readonly _side = new THREE.Vector3();
  private readonly _fallbackCam = new THREE.Vector3(0, 14, 28);
  private readonly _camPos = new THREE.Vector3(0, 14, 28);
  private _camReady = false;
  private readonly streakMat: THREE.MeshBasicMaterial;
  private readonly geosToDispose: THREE.BufferGeometry[] = [];
  private readonly matsToDispose: THREE.Material[] = [];

  constructor() {
    this.group.name = 'EpicVfxPoolGroup';

    this.streakMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.matsToDispose.push(this.streakMat);

    // 1. Pooled Particles
    const pGeo = new THREE.OctahedronGeometry(0.15, 0);
    this.geosToDispose.push(pGeo);
    const pMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: ENGINE_TUNING_100.vfxHdr.particleOpacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.matsToDispose.push(pMat);
    this.particleInst = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleInst.frustumCulled = false;
    this.particleInst.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(MAX_PARTICLES * 3),
      3,
    );
    this.group.add(this.particleInst);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        tx: 0,
        ty: 0,
        tz: 0,
        attractK: 0,
        life: 0,
        maxLife: 1,
        size: 1,
        gravity: -9,
        color: new THREE.Color(0xffffff),
      });
      this.dummy.position.set(0, -999, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.particleInst.setMatrixAt(i, this.dummy.matrix);
    }

    // 2. Ambient Spirit Embers distributed across the 5 continental warzones
    const ambGeo = new THREE.OctahedronGeometry(0.1, 0);
    this.geosToDispose.push(ambGeo);
    const ambMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.matsToDispose.push(ambMat);
    this.ambientInst = new THREE.InstancedMesh(ambGeo, ambMat, AMBIENT_EMBERS);
    this.ambientInst.frustumCulled = false;
    for (let i = 0; i < AMBIENT_EMBERS; i++) {
      const [wx, wz] = WARZONE_SEEDS[i % WARZONE_SEEDS.length];
      const ang = Math.random() * Math.PI * 2;
      const rad = 8 + Math.random() * 68;
      this.ambientSeeds.push({
        x: wx + Math.cos(ang) * rad,
        y: 2.2 + Math.random() * 9.5,
        z: wz + Math.sin(ang) * rad,
        phase: Math.random() * Math.PI * 2,
        spd: 0.5 + Math.random() * 0.9,
      });
    }
    this.group.add(this.ambientInst);

    // 3. Shockwaves
    const swGeo = new THREE.RingGeometry(0.62, 1.0, 32);
    swGeo.rotateX(-Math.PI / 2);
    this.geosToDispose.push(swGeo);
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.matsToDispose.push(mat);
      const mesh = new THREE.Mesh(swGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.shockwaves.push({
        mesh,
        active: false,
        life: 0,
        maxLife: 0.5,
        startScale: 1,
        endScale: 6,
      });
    }

    // 4. Telegraphs
    const telGeo = new THREE.CircleGeometry(1, 28);
    telGeo.rotateX(-Math.PI / 2);
    this.geosToDispose.push(telGeo);
    for (let i = 0; i < MAX_TELEGRAPHS; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.matsToDispose.push(mat);
      const mesh = new THREE.Mesh(telGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.telegraphs.push({ mesh, active: false, life: 0, maxLife: 1 });
    }

    // 5. Procedural GLSL Rotating Magic Sigil Circles (MU / VLTK / LoL ground runes)
    const circleGeo = new THREE.PlaneGeometry(2, 2);
    circleGeo.rotateX(-Math.PI / 2);
    this.geosToDispose.push(circleGeo);

    for (let i = 0; i < MAX_CIRCLES; i++) {
      const uniforms = {
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uColor: { value: new THREE.Color(0x38bdf8) },
      };
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv * 2.0 - 1.0;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uProgress;
          uniform vec3 uColor;
          varying vec2 vUv;

          float sdRing(float r, float radius, float width) {
            return 1.0 - smoothstep(0.0, width, abs(r - radius));
          }

          void main() {
            float r = length(vUv);
            if (r > 1.0) discard;
            float a = atan(vUv.y, vUv.x);

            // Rotating outer & inner rune rings
            float ring1 = sdRing(r, 0.92, 0.035);
            float ring2 = sdRing(r, 0.72, 0.025);
            float ring3 = sdRing(r, 0.42, 0.022);

            // Spinning star polygon & rune ticks
            float starA = abs(cos((a + uTime * 1.4) * 3.0));
            float starRing = sdRing(r, 0.48 + starA * 0.24, 0.024);

            float ticks = smoothstep(0.55, 0.95, sin((a - uTime * 2.1) * 16.0)) *
                          smoothstep(0.74, 0.78, r) * (1.0 - smoothstep(0.88, 0.91, r));

            float radialGlow = exp(-r * 2.8) * 0.45;
            float intensity = (ring1 + ring2 * 0.9 + ring3 * 0.8 + starRing * 0.85 + ticks * 0.9 + radialGlow);

            float fadeIn = smoothstep(0.0, 0.14, uProgress);
            float fadeOut = 1.0 - smoothstep(0.68, 1.0, uProgress);
            float alpha = clamp(intensity, 0.0, ${ENGINE_TUNING_100.vfxHdr.magicCircleMaxAlpha.toFixed(2)}) * fadeIn * fadeOut;

            vec3 col = mix(uColor, vec3(1.0), clamp(starRing * 0.35 + ring1 * 0.25, 0.0, ${ENGINE_TUNING_100.vfxHdr.magicCircleWhiteMix.toFixed(2)}));
            gl_FragColor = vec4(col * ${ENGINE_TUNING_100.vfxHdr.magicCircleGain.toFixed(2)}, alpha);
          }
        `,
      });
      this.matsToDispose.push(mat);
      const mesh = new THREE.Mesh(circleGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.magicCircles.push({
        mesh,
        uniforms,
        active: false,
        life: 0,
        maxLife: 1,
        radius: 3,
      });
    }

    // 6. Expanding Crescent Sword Waves (MU Evil Spirit / VLTK Kiếm Khí / LoL Riven)
    const slashGeo = new THREE.RingGeometry(0.62, 1.08, 24, 1, -Math.PI * 0.42, Math.PI * 0.84);
    slashGeo.rotateX(-Math.PI / 2);
    this.geosToDispose.push(slashGeo);
    for (let i = 0; i < MAX_SLASH_ARCS; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: ENGINE_TUNING_100.vfxHdr.slashArcOpacity,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.matsToDispose.push(mat);
      const mesh = new THREE.Mesh(slashGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.slashArcs.push({
        mesh,
        mat,
        active: false,
        life: 0,
        maxLife: 0.45,
        vx: 0,
        vz: 0,
        startScale: 1,
        endScale: 3.6,
      });
    }

    // 7. Falling Sky Meteors & Vạn Kiếm Quy Tông Spirit Swords
    const meteorGeo = new THREE.ConeGeometry(0.42, 2.5, 6);
    meteorGeo.rotateX(Math.PI); // tip pointing downward!
    this.geosToDispose.push(meteorGeo);
    for (let i = 0; i < MAX_METEORS; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xff6b2b,
        transparent: true,
        opacity: 0.95,
      });
      this.matsToDispose.push(mat);
      const mesh = new THREE.Mesh(meteorGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.meteors.push({
        mesh,
        mat,
        active: false,
        x: 0,
        y: 0,
        z: 0,
        targetY: 0,
        vy: -36,
        colorHex: 0xff6b2b,
        isSword: false,
      });
    }

    // 8. Volumetric Fresnel Energy Domes (Ultimates / Nova)
    const domeGeo = new THREE.SphereGeometry(1, 24, 16);
    this.geosToDispose.push(domeGeo);
    for (let i = 0; i < MAX_DOMES; i++) {
      const uniforms = {
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uColor: { value: new THREE.Color(0xfacc15) },
      };
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms,
        vertexShader: `
          varying vec3 vNormalDir;
          varying vec3 vViewDir;
          varying vec3 vLocal;
          void main() {
            vLocal = position;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vNormalDir = normalize(mat3(modelMatrix) * normal);
            vViewDir = normalize(cameraPosition - wp.xyz);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uProgress;
          uniform vec3 uColor;
          varying vec3 vNormalDir;
          varying vec3 vViewDir;
          varying vec3 vLocal;
          void main() {
            float fresnel = pow(1.0 - abs(dot(normalize(vNormalDir), normalize(vViewDir))), 2.2);
            float bands = 0.5 + 0.5 * sin(vLocal.y * 14.0 - uTime * 12.0);
            float alpha = (fresnel * 0.72 + bands * 0.2) * (1.0 - uProgress);
            gl_FragColor = vec4(mix(uColor, vec3(1.0), fresnel * ${ENGINE_TUNING_100.vfxHdr.energyDomeWhiteMix.toFixed(2)}) * ${ENGINE_TUNING_100.vfxHdr.energyDomeGain.toFixed(2)}, clamp(alpha, 0.0, ${ENGINE_TUNING_100.vfxHdr.energyDomeMaxAlpha.toFixed(2)}));
          }
        `,
      });
      this.matsToDispose.push(mat);
      const mesh = new THREE.Mesh(domeGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.energyDomes.push({
        mesh,
        uniforms,
        active: false,
        life: 0,
        maxLife: 0.65,
        maxRadius: 6,
      });
    }

    // 9. Beam Streaks & Projectiles
    for (let i = 0; i < MAX_BEAM_STREAKS; i++) {
      this.beamStreaks.push(this.createStreakSlot());
    }

    const projGeo = new THREE.IcosahedronGeometry(0.36, 1);
    const bladeProjGeo = new THREE.OctahedronGeometry(0.68, 0);
    bladeProjGeo.scale(0.35, 1.9, 0.14);
    this.geosToDispose.push(projGeo, bladeProjGeo);
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xff6b2b });
      this.matsToDispose.push(mat);
      const mesh = new THREE.Mesh(projGeo, mat);
      const bladeMesh = new THREE.Mesh(bladeProjGeo, mat);
      bladeMesh.rotation.x = Math.PI * 0.5;
      bladeMesh.visible = false;
      mesh.add(bladeMesh);
      mesh.visible = false;
      this.group.add(mesh);
      this.projectiles.push({
        mesh,
        bladeMesh,
        streak: this.createStreakSlot(),
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        prevX: 0,
        prevY: 0,
        prevZ: 0,
        life: 0,
        damage: 10,
        fromEnemy: true,
        ownerId: '',
        team: 'monster',
        hitboxRadius: 0.95,
        knockback: 3.0,
        radius: 0.6,
        colorHex: 0xff6b2b,
        mode: 'bolt',
        targetId: '',
        turnRate: 0,
        returning: false,
        traveled: 0,
        maxRange: 26,
        speed: 30,
      });
    }

    // 10. Sword Ribbon Trail
    this.trailGeo = new THREE.BufferGeometry();
    this.trailPositions = new Float32Array(TRAIL_SAMPLES * 2 * 3);
    const indices: number[] = [];
    for (let i = 0; i < TRAIL_SAMPLES - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    this.trailGeo.setAttribute('position', new THREE.BufferAttribute(this.trailPositions, 3));
    this.trailGeo.setIndex(indices);
    this.geosToDispose.push(this.trailGeo);

    const trailMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.matsToDispose.push(trailMat);
    this.trailMesh = new THREE.Mesh(this.trailGeo, trailMat);
    this.trailMesh.frustumCulled = false;
    this.trailMesh.visible = false;
    this.group.add(this.trailMesh);

    for (let i = 0; i < TRAIL_SAMPLES; i++) {
      this.trailHistory.push({
        base: new THREE.Vector3(),
        tip: new THREE.Vector3(),
        alpha: 0,
      });
    }

    // 11. Dynamic PointLight Pool (disabled under Software WebGL)
    for (let i = 0; i < MAX_FLASH_LIGHTS; i++) {
      const light = new THREE.PointLight(0x38bdf8, 0, 16, 1.8);
      light.visible = false;
      this.group.add(light);
      this.lightFlashes.push({
        light,
        active: false,
        life: 0,
        maxLife: 0.35,
        baseIntensity: 7,
      });
    }

    // 12. Procedural Ground Cracks & Lava Fissures Pool
    const crackGeo = new THREE.PlaneGeometry(2, 2);
    crackGeo.rotateX(-Math.PI / 2);
    this.geosToDispose.push(crackGeo);
    for (let i = 0; i < MAX_CRACKS; i++) {
      const uniforms = {
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uLava: { value: 0 },
        uColor: { value: new THREE.Color(0xf97316) },
      };
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        uniforms,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv * 2.0 - 1.0;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uProgress;
          uniform float uLava;
          uniform vec3 uColor;
          varying vec2 vUv;

          void main() {
            float r = length(vUv);
            if (r > 1.0) discard;
            float a = atan(vUv.y, vUv.x);
            float jag = sin(a * 7.0 + sin(r * 14.0) * 1.4) * 0.5 + cos(a * 11.0 - r * 9.0) * 0.5;
            float fissure = smoothstep(0.62, 0.94, jag) * (1.0 - smoothstep(0.25, 0.98, r));
            float ringCrack = (1.0 - smoothstep(0.0, 0.06, abs(r - 0.52 - jag * 0.08))) * 0.7;
            float mask = clamp(fissure + ringCrack, 0.0, 1.0);
            float fade = 1.0 - smoothstep(0.55, 1.0, uProgress);
            vec3 darkScorch = vec3(0.05, 0.05, 0.07);
            vec3 lavaCol = mix(uColor, vec3(1.0, 0.92, 0.55), 0.5 + 0.35 * sin(uTime * 10.0 + r * 8.0));
            vec3 col = mix(darkScorch, lavaCol, uLava * mask);
            float alpha = clamp(mask * 0.92 + (1.0 - smoothstep(0.0, 0.72, r)) * 0.35, 0.0, 1.0) * fade;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });
      this.matsToDispose.push(mat);
      const mesh = new THREE.Mesh(crackGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.groundCracks.push({
        mesh,
        uniforms,
        active: false,
        life: 0,
        maxLife: 4.5,
        radius: 4.5,
      });
    }

    // 13. Tumbling 3D Stone Debris Instanced Pool
    const debGeo = new THREE.DodecahedronGeometry(0.22, 0);
    this.geosToDispose.push(debGeo);
    const debMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.88,
      metalness: 0.1,
    });
    this.matsToDispose.push(debMat);
    this.debrisInst = new THREE.InstancedMesh(debGeo, debMat, MAX_DEBRIS);
    this.debrisInst.frustumCulled = false;
    this.group.add(this.debrisInst);
    for (let i = 0; i < MAX_DEBRIS; i++) {
      this.debrisSlots.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        groundY: 0,
        life: 0,
        maxLife: 1.2,
        scale: 1,
      });
      this.dummy.position.set(0, -999, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.debrisInst.setMatrixAt(i, this.dummy.matrix);
    }

    // 14. Elemental Pillars Pool (Fire / Lava / Thunder / Celestial)
    const pillarOuterGeo = new THREE.CylinderGeometry(0.85, 1.25, 1, 16, 1, true);
    pillarOuterGeo.translate(0, 0.5, 0);
    const pillarCoreGeo = new THREE.CylinderGeometry(0.32, 0.48, 1, 10);
    pillarCoreGeo.translate(0, 0.5, 0);
    this.geosToDispose.push(pillarOuterGeo, pillarCoreGeo);

    for (let i = 0; i < MAX_PILLARS; i++) {
      const uniforms = {
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uColor: { value: new THREE.Color(0xf97316) },
      };
      const outerMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uProgress;
          uniform vec3 uColor;
          varying vec2 vUv;
          void main() {
            float swirl = sin(vUv.x * 18.84 - uTime * 9.0 + vUv.y * 8.0) * 0.5 + 0.5;
            float rise = sin(vUv.y * 12.0 - uTime * 16.0) * 0.5 + 0.5;
            float topFade = 1.0 - smoothstep(0.65, 1.0, vUv.y);
            float lifeFade = (1.0 - smoothstep(0.6, 1.0, uProgress)) * smoothstep(0.0, 0.12, uProgress);
            float alpha = clamp((0.3 + swirl * 0.34 + rise * 0.2) * topFade * lifeFade, 0.0, 0.72);
            gl_FragColor = vec4(mix(uColor, vec3(1.0), rise * 0.28) * ${ENGINE_TUNING_100.vfxHdr.pillarGain.toFixed(2)}, alpha);
          }
        `,
      });
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: ENGINE_TUNING_100.vfxHdr.pillarCoreOpacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.matsToDispose.push(outerMat, coreMat);
      const grp = new THREE.Group();
      const outerMesh = new THREE.Mesh(pillarOuterGeo, outerMat);
      const coreMesh = new THREE.Mesh(pillarCoreGeo, coreMat);
      grp.add(outerMesh, coreMesh);
      grp.visible = false;
      this.group.add(grp);
      this.pillars.push({
        group: grp,
        outerMat,
        coreMat,
        uniforms,
        active: false,
        life: 0,
        maxLife: 0.95,
        radius: 1.6,
        height: 16,
      });
    }

    // 15. Spinning Vortex / Tornado / Galaxy Spiral Pool
    const vortexRingGeo = new THREE.TorusGeometry(1, 0.08, 6, 22);
    vortexRingGeo.rotateX(Math.PI / 2);
    this.geosToDispose.push(vortexRingGeo);
    for (let i = 0; i < MAX_VORTEX; i++) {
      const grp = new THREE.Group();
      const mats: THREE.MeshBasicMaterial[] = [];
      for (let r = 0; r < 6; r++) {
        const mat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: ENGINE_TUNING_100.vfxHdr.vortexOpacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        this.matsToDispose.push(mat);
        mats.push(mat);
        const ring = new THREE.Mesh(vortexRingGeo, mat);
        const frac = r / 5;
        ring.position.y = frac;
        ring.scale.setScalar(0.28 + frac * 0.85);
        grp.add(ring);
      }
      grp.visible = false;
      this.group.add(grp);
      this.vortexes.push({
        group: grp,
        mats,
        active: false,
        life: 0,
        maxLife: 1.35,
        radius: 4.5,
        height: 10,
      });
    }

    // 16. Flying 3D Sky Dragons & Fire Phoenixes Pool
    const dragonSegGeo = new THREE.ConeGeometry(0.45, 1.3, 6);
    dragonSegGeo.rotateX(Math.PI / 2);
    const wingGeo = new THREE.PlaneGeometry(2.6, 1.1);
    wingGeo.rotateX(-Math.PI / 2);
    this.geosToDispose.push(dragonSegGeo, wingGeo);
    for (let i = 0; i < MAX_DRAGONS; i++) {
      const grp = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: ENGINE_TUNING_100.vfxHdr.dragonOpacity,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.matsToDispose.push(mat);
      const segments: THREE.Mesh[] = [];
      for (let s = 0; s < 6; s++) {
        const seg = new THREE.Mesh(dragonSegGeo, mat);
        const sc = 1.25 - s * 0.16;
        seg.scale.set(sc, sc, sc * 1.15);
        grp.add(seg);
        segments.push(seg);
      }
      const leftWing = new THREE.Mesh(wingGeo, mat);
      leftWing.position.set(-1.1, 0.1, -0.3);
      const rightWing = new THREE.Mesh(wingGeo, mat);
      rightWing.position.set(1.1, 0.1, -0.3);
      grp.add(leftWing, rightWing);
      grp.visible = false;
      this.group.add(grp);
      this.skyDragons.push({
        group: grp,
        segments,
        leftWing,
        rightWing,
        mat,
        active: false,
        life: 0,
        maxLife: 1.1,
        sx: 0,
        sy: 0,
        sz: 0,
        tx: 0,
        ty: 0,
        tz: 0,
        colorHex: 0x38bdf8,
        isPhoenix: false,
      });
    }

    // 17. Space Portals Pool
    const portalRingGeo = new THREE.TorusGeometry(1, 0.09, 8, 28);
    const portalDiscGeo = new THREE.CircleGeometry(0.95, 24);
    this.geosToDispose.push(portalRingGeo, portalDiscGeo);
    for (let i = 0; i < MAX_PORTALS; i++) {
      const grp = new THREE.Group();
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: ENGINE_TUNING_100.vfxHdr.portalRingOpacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const discMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.38,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.matsToDispose.push(ringMat, discMat);
      const ring = new THREE.Mesh(portalRingGeo, ringMat);
      const disc = new THREE.Mesh(portalDiscGeo, discMat);
      grp.add(ring, disc);
      grp.visible = false;
      this.group.add(grp);
      this.spacePortals.push({
        group: grp,
        ringMat,
        discMat,
        active: false,
        life: 0,
        maxLife: 1.05,
        radius: 2.4,
      });
    }

    // 18. Time-Freeze & Reverse-Gravity Crystal Domes Pool
    const timeDomeGeo = new THREE.IcosahedronGeometry(1, 1);
    this.geosToDispose.push(timeDomeGeo);
    for (let i = 0; i < MAX_TIME_DOMES; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        wireframe: true,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.matsToDispose.push(mat);
      const mesh = new THREE.Mesh(timeDomeGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.timeFreezeDomes.push({
        mesh,
        mat,
        active: false,
        life: 0,
        maxLife: 1.75,
        radius: 8.5,
      });
    }

    // 19. Afterimage Ghost Pool
    const torsoGhostGeo = new THREE.BoxGeometry(0.55, 0.9, 0.3);
    const headGhostGeo = new THREE.SphereGeometry(0.22, 8, 6);
    this.geosToDispose.push(torsoGhostGeo, headGhostGeo);
    for (let i = 0; i < MAX_AFTERIMAGES; i++) {
      const grp = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.matsToDispose.push(mat);
      const body = new THREE.Mesh(torsoGhostGeo, mat);
      body.position.y = 1.0;
      const head = new THREE.Mesh(headGhostGeo, mat);
      head.position.y = 1.68;
      grp.add(body, head);
      grp.visible = false;
      this.group.add(grp);
      this.afterimages.push({
        group: grp,
        mat,
        active: false,
        life: 0,
        maxLife: 0.42,
      });
    }

    // 20. Pre-allocated Lightning Bolt Pool (zero mid-combat BufferGeometry/Material churn)
    const segs = 10;
    for (let i = 0; i < MAX_LIGHTNING_BOLTS; i++) {
      const positions = new Float32Array((segs + 1) * 3);
      const geo = new THREE.BufferGeometry();
      const posAttr = new THREE.BufferAttribute(positions, 3);
      geo.setAttribute('position', posAttr);
      this.geosToDispose.push(geo);
      const mat = new THREE.LineBasicMaterial({ color: 0x38bdf8 });
      this.matsToDispose.push(mat);
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      line.visible = false;
      this.group.add(line);
      this.lightningPool.push({ line, posAttr, positions, mat, active: false, life: 0 });
    }
  }

  public setSoftwareGl(flag: boolean) {
    this.isSoftwareGl = flag;
    if (flag) {
      for (let i = 0; i < this.lightFlashes.length; i++) {
        this.lightFlashes[i].active = false;
        this.lightFlashes[i].light.visible = false;
      }
    }
    this.setQuality(this.quality);
  }

  public setQuality(q: GraphicsQuality) {
    this.quality = q;
    const base =
      q === 'low'
        ? 220
        : q === 'medium'
          ? 420
          : q === 'high'
            ? 640
            : q === 'ultra'
              ? 1000
              : MAX_PARTICLES;
    this.activeParticleBudget = this.isSoftwareGl ? Math.min(base, 420) : base;
  }

  public setEnvironmentImpactCallback(cb: (x: number, y: number, z: number, radius: number) => void) {
    this.envImpactCb = cb;
  }

  public getActiveParticleCount(): number {
    return this.activeParticleCount;
  }

  public getParticleBudget(): number {
    return this.activeParticleBudget;
  }

  public hasActiveProjectiles(): boolean {
    return this.activeProjectileCount > 0;
  }

  public setAdaptiveParticleCapRatio(ratio: number) {
    const base =
      this.quality === 'low'
        ? 180
        : this.quality === 'medium'
          ? 340
          : this.quality === 'high'
            ? 520
            : this.quality === 'ultra'
              ? 820
              : 1100;
    const clamped = Math.max(0.4, Math.min(1.0, ratio));
    const capped = Math.round(base * clamped);
    this.activeParticleBudget = this.isSoftwareGl ? Math.min(capped, 360) : capped;
  }

  private createStreakSlot(): StreakMeshSlot {
    const positions = new Float32Array(18);
    const colors = new Float32Array(18);
    const geo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(positions, 3);
    const colAttr = new THREE.BufferAttribute(colors, 3);
    geo.setAttribute('position', posAttr);
    geo.setAttribute('color', colAttr);
    geo.setIndex(STREAK_INDICES);
    this.geosToDispose.push(geo);

    const mesh = new THREE.Mesh(geo, this.streakMat);
    mesh.frustumCulled = false;
    mesh.visible = false;
    this.group.add(mesh);

    return {
      mesh,
      posAttr,
      colAttr,
      positions,
      colors,
      active: false,
      life: 0,
      maxLife: 0.3,
      tail: new THREE.Vector3(),
      head: new THREE.Vector3(),
      width: 0.9,
      color: new THREE.Color(0x38bdf8),
    };
  }

  private updateStreakGeometry(slot: StreakMeshSlot, camPos: THREE.Vector3, intensity: number) {
    this._axis.subVectors(slot.head, slot.tail);
    if (this._axis.lengthSq() < 1e-6) {
      slot.mesh.visible = false;
      return;
    }
    this._axis.normalize();
    this._mid.addVectors(slot.tail, slot.head).multiplyScalar(0.5);
    this._toCam.subVectors(camPos, this._mid).normalize();
    this._side.crossVectors(this._toCam, this._axis);
    if (this._side.lengthSq() < 1e-6) this._side.set(0, 1, 0).cross(this._axis);
    if (this._side.lengthSq() < 1e-6) this._side.set(1, 0, 0);
    this._side.normalize().multiplyScalar(slot.width * 0.5);

    const p = slot.positions;
    const c = slot.colors;
    const tx = slot.tail.x;
    const ty = slot.tail.y;
    const tz = slot.tail.z;
    const hx = slot.head.x;
    const hy = slot.head.y;
    const hz = slot.head.z;
    const sx = this._side.x;
    const sy = this._side.y;
    const sz = this._side.z;

    p[0] = tx - sx; p[1] = ty - sy; p[2] = tz - sz;
    p[3] = tx;      p[4] = ty;      p[5] = tz;
    p[6] = tx + sx; p[7] = ty + sy; p[8] = tz + sz;

    p[9] = hx - sx;  p[10] = hy - sy; p[11] = hz - sz;
    p[12] = hx;      p[13] = hy;      p[14] = hz;
    p[15] = hx + sx; p[16] = hy + sy; p[17] = hz + sz;

    const r = slot.color.r * intensity;
    const g = slot.color.g * intensity;
    const b = slot.color.b * intensity;
    c.fill(0);
    c[3] = r * 0.25; c[4] = g * 0.25; c[5] = b * 0.25;
    c[12] = r * 1.05; c[13] = g * 1.05; c[14] = b * 1.05;

    slot.posAttr.needsUpdate = true;
    slot.colAttr.needsUpdate = true;
    slot.mesh.visible = true;
  }

  private isNearCamera(x: number, z: number, maxDistSq = 135 * 135): boolean {
    if (!this._camReady) return true;
    const dx = x - this._camPos.x;
    const dz = z - this._camPos.z;
    return dx * dx + dz * dz <= maxDistSq;
  }

  /** Spawn rotating GLSL Magic Sigil Circle on ground */
  public spawnMagicCircle(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    radius = 4.5,
    duration = 1.15,
  ) {
    if (!this.isNearCamera(x, z, 165 * 165)) return;
    for (let i = 0; i < MAX_CIRCLES; i++) {
      const c = this.magicCircles[i];
      if (!c.active) {
        c.active = true;
        c.life = 0;
        c.maxLife = duration;
        c.radius = radius;
        c.uniforms.uColor.value.setHex(colorHex);
        c.uniforms.uProgress.value = 0;
        c.mesh.position.set(x, y + 0.1, z);
        c.mesh.scale.setScalar(radius);
        c.mesh.visible = true;
        return;
      }
    }
  }

  /** Spawn sweeping crescent Sword Wave (Kiếm Khí / Evil Spirit / Wind Slash) */
  public spawnSlashArc(
    x: number,
    y: number,
    z: number,
    yaw: number,
    tiltZ: number,
    colorHex: number,
    startScale = 1.4,
    endScale = 4.6,
    forwardSpeed = 16,
    duration = 0.42,
  ) {
    if (!this.isNearCamera(x, z, 155 * 155)) return;
    for (let i = 0; i < MAX_SLASH_ARCS; i++) {
      const s = this.slashArcs[i];
      if (!s.active) {
        s.active = true;
        s.life = 0;
        s.maxLife = duration;
        s.startScale = startScale;
        s.endScale = endScale;
        s.vx = Math.sin(yaw) * forwardSpeed;
        s.vz = Math.cos(yaw) * forwardSpeed;
        s.mat.color.setHex(colorHex);
        s.mat.opacity = ENGINE_TUNING_100.vfxHdr.slashArcOpacity;
        s.mesh.position.set(x, y + 1.15, z);
        s.mesh.rotation.set(0, yaw - Math.PI * 0.5, tiltZ);
        s.mesh.scale.setScalar(startScale);
        s.mesh.visible = true;
        return;
      }
    }
  }

  /** Spawn plummeting Sky Meteor or Vạn Kiếm Quy Tông Spirit Sword */
  public spawnMeteor(
    tx: number,
    ty: number,
    tz: number,
    colorHex: number,
    isSword = false,
  ) {
    for (let i = 0; i < MAX_METEORS; i++) {
      const m = this.meteors[i];
      if (!m.active) {
        m.active = true;
        m.x = tx + (isSword ? 0 : (Math.random() - 0.5) * 4);
        m.y = ty + 24 + Math.random() * 6;
        m.z = tz + (isSword ? 0 : (Math.random() - 0.5) * 4);
        m.targetY = ty;
        m.vy = isSword ? -48 : -38;
        m.colorHex = colorHex;
        m.isSword = isSword;
        m.mat.color.setHex(colorHex);
        m.mesh.position.set(m.x, m.y, m.z);
        m.mesh.scale.set(isSword ? 0.55 : 1.45, isSword ? 1.55 : 1.3, isSword ? 0.55 : 1.45);
        m.mesh.visible = true;
        return;
      }
    }
  }

  /** Spawn expanding volumetric Fresnel Energy Dome */
  public spawnEnergyDome(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    maxRadius = 6.5,
    duration = 0.62,
  ) {
    if (!this.isNearCamera(x, z, 155 * 155)) return;
    for (let i = 0; i < MAX_DOMES; i++) {
      const d = this.energyDomes[i];
      if (!d.active) {
        d.active = true;
        d.life = 0;
        d.maxLife = duration;
        d.maxRadius = maxRadius;
        d.uniforms.uColor.value.setHex(colorHex);
        d.uniforms.uProgress.value = 0;
        d.mesh.position.set(x, y + 0.3, z);
        d.mesh.scale.setScalar(0.5);
        d.mesh.visible = true;
        return;
      }
    }
  }

  public spawnBeamStreak(
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    colorHex: number,
    width = 1.25,
    duration = 0.28,
  ) {
    for (let i = 0; i < MAX_BEAM_STREAKS; i++) {
      const s = this.beamStreaks[i];
      if (!s.active) {
        s.active = true;
        s.life = duration;
        s.maxLife = duration;
        s.tail.set(x1, y1, z1);
        s.head.set(x2, y2, z2);
        s.width = width;
        s.color.setHex(colorHex);
        s.mesh.visible = true;
        return;
      }
    }
  }

  public spawnChargeInward(x: number, y: number, z: number, colorHex: number, count = 18, radius = 2.6) {
    if (!this.isNearCamera(x, z, 130 * 130)) return;
    let spawned = 0;
    const limit = Math.min(MAX_PARTICLES, this.activeParticleBudget);
    for (let i = 0; i < limit && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        const theta = Math.random() * Math.PI * 2;
        const phi = (Math.random() - 0.3) * Math.PI * 0.8;
        const r = radius * (0.65 + Math.random() * 0.55);
        p.active = true;
        p.x = x + Math.cos(theta) * Math.cos(phi) * r;
        p.y = y + Math.sin(phi) * r * 0.7 + 0.8;
        p.z = z + Math.sin(theta) * Math.cos(phi) * r;
        p.tx = x;
        p.ty = y + 1.0;
        p.tz = z;
        p.attractK = -18.0;
        p.vx = -Math.sin(theta) * 2.5;
        p.vy = 0.4;
        p.vz = Math.cos(theta) * 2.5;
        p.maxLife = 0.32;
        p.life = p.maxLife;
        p.size = 1.2;
        p.gravity = 0;
        p.color.setHex(colorHex);
        spawned++;
      }
    }
  }

  public spawnLightFlash(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    _intensity = 7,
    distance = 16,
    duration = 0.35,
  ) {
    // Use additive shockwave ring instead of toggling PointLights (avoids mid-combat WebGL shader recompiles)
    if (this.isSoftwareGl) return;
    this.spawnShockwave(x, y + 0.15, z, colorHex, 0.4, Math.min(5.2, distance * 0.25), duration);
  }

  public spawnGroundCrack(x: number, y: number, z: number, radius = 4.5, isLava = false) {
    if (!this.isNearCamera(x, z, 150 * 150)) return;
    let slot = this.groundCracks.find((c) => !c.active);
    if (!slot) {
      // Recycle oldest
      slot = this.groundCracks[0];
    }
    slot.active = true;
    slot.life = 0;
    slot.maxLife = isLava ? 5.2 : 4.2;
    slot.radius = radius;
    slot.uniforms.uLava.value = isLava ? 1.0 : 0.0;
    slot.uniforms.uColor.value.setHex(isLava ? 0xff5a1f : 0xf97316);
    slot.uniforms.uProgress.value = 0;
    slot.mesh.position.set(x, y + 0.05, z);
    slot.mesh.rotation.y = Math.random() * Math.PI * 2;
    slot.mesh.scale.setScalar(radius);
    slot.mesh.visible = true;
  }

  public spawnDebrisDust(x: number, y: number, z: number, radius = 3.5, count = 10) {
    if (!this.isNearCamera(x, z, 135 * 135)) return;
    this.spawnBurst(x, y + 0.35, z, 0xa8a29e, Math.max(8, count), 7.5, 1.15, -4);
    this.spawnShockwave(x, y, z, 0xd6d3d1, 0.5, radius * 1.15, 0.45);
    this.envImpactCb?.(x, y, z, radius);
    let spawned = 0;
    for (let i = 0; i < MAX_DEBRIS && spawned < count; i++) {
      const d = this.debrisSlots[i];
      if (!d.active) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 3.5 + Math.random() * (radius * 1.6);
        d.active = true;
        d.x = x + (Math.random() - 0.5) * radius * 0.5;
        d.y = y + 0.4;
        d.z = z + (Math.random() - 0.5) * radius * 0.5;
        d.vx = Math.cos(ang) * spd;
        d.vy = 6.5 + Math.random() * 6.5;
        d.vz = Math.sin(ang) * spd;
        d.rx = (Math.random() - 0.5) * 8;
        d.ry = (Math.random() - 0.5) * 8;
        d.groundY = y + 0.14;
        d.maxLife = 0.85 + Math.random() * 0.55;
        d.life = d.maxLife;
        d.scale = 0.7 + Math.random() * 0.9;
        spawned++;
      }
    }
  }

  public spawnWaterRipple(x: number, y: number, z: number, radius = 4.2, colorHex = 0x7dd3fc) {
    const wy = Math.max(0.06, y);
    this.spawnShockwave(x, wy, z, colorHex, 0.35, radius * 1.25, 0.62);
    this.spawnShockwave(x, wy + 0.04, z, 0xe0f2fe, 0.2, radius * 0.85, 0.45);
    this.spawnBurst(x, wy + 0.25, z, 0xbae6fd, 12, 6.2, 0.85, -14);
  }

  public spawnEnvironmentShock(
    x: number,
    y: number,
    z: number,
    radius: number,
    element: string,
    isNearWater: boolean,
  ) {
    if (isNearWater) {
      this.spawnWaterRipple(x, Math.max(0.05, y), z, Math.max(3.4, radius * 0.9), element === 'ice' ? 0xa5f3fc : 0x38bdf8);
    } else {
      const isLava = element === 'fire' || element === 'earth';
      this.spawnGroundCrack(x, y, z, Math.max(2.6, radius * 0.75), isLava);
      this.spawnDebrisDust(x, y, z, Math.max(2.5, radius * 0.6), 9);
    }
    this.envImpactCb?.(x, y, z, Math.max(4, radius));
  }

  public spawnElementalPillar(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    radius = 1.6,
    height = 16,
    duration = 0.95,
    withLightFlash = true,
  ) {
    if (!this.isNearCamera(x, z, 175 * 175)) return;
    let slot = this.pillars.find((p) => !p.active);
    if (!slot) slot = this.pillars[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = duration;
    slot.radius = radius;
    slot.height = height;
    slot.uniforms.uColor.value.setHex(colorHex);
    slot.uniforms.uProgress.value = 0;
    slot.coreMat.color.setHex(0xffffff);
    slot.group.position.set(x, y, z);
    slot.group.scale.set(radius, 0.2, radius);
    slot.group.visible = true;
    if (withLightFlash) {
      this.spawnLightFlash(x, y + 2, z, colorHex, 8, 18, duration * 0.6);
    }
  }

  public spawnVortex(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    radius = 4.5,
    height = 10,
    duration = 1.35,
  ) {
    if (!this.isNearCamera(x, z, 165 * 165)) return;
    let slot = this.vortexes.find((v) => !v.active);
    if (!slot) slot = this.vortexes[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = duration;
    slot.radius = radius;
    slot.height = height;
    for (let m = 0; m < slot.mats.length; m++) {
      slot.mats[m].color.setHex(colorHex);
      slot.mats[m].opacity = ENGINE_TUNING_100.vfxHdr.vortexOpacity;
    }
    slot.group.position.set(x, y + 0.2, z);
    slot.group.scale.set(radius * 0.5, height, radius * 0.5);
    slot.group.visible = true;
  }

  public spawnSkyDragon(
    sx: number,
    sy: number,
    sz: number,
    tx: number,
    ty: number,
    tz: number,
    colorHex: number,
    isPhoenix = false,
  ) {
    if (!this.isNearCamera(tx, tz, 175 * 175) && !this.isNearCamera(sx, sz, 175 * 175)) return;
    let slot = this.skyDragons.find((d) => !d.active);
    if (!slot) slot = this.skyDragons[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 1.15;
    slot.sx = sx;
    slot.sy = sy + 1.4;
    slot.sz = sz;
    slot.tx = tx;
    slot.ty = ty + 1.2;
    slot.tz = tz;
    slot.colorHex = colorHex;
    slot.isPhoenix = isPhoenix;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = ENGINE_TUNING_100.vfxHdr.dragonOpacity;
    slot.leftWing.visible = isPhoenix;
    slot.rightWing.visible = isPhoenix;
    slot.group.position.set(slot.sx, slot.sy, slot.sz);
    slot.group.visible = true;
    this.spawnLightFlash(sx, sy + 1.5, sz, colorHex, 7, 16, 0.45);
  }

  public spawnSpacePortal(x: number, y: number, z: number, colorHex: number, radius = 2.4) {
    let slot = this.spacePortals.find((p) => !p.active);
    if (!slot) slot = this.spacePortals[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 1.05;
    slot.radius = radius;
    slot.ringMat.color.setHex(colorHex);
    slot.discMat.color.setHex(0x67e8f9);
    slot.group.position.set(x, y + radius * 0.65, z);
    slot.group.rotation.y = Math.random() * Math.PI;
    slot.group.scale.setScalar(0.2);
    slot.group.visible = true;
  }

  public spawnTimeFreezeDome(x: number, y: number, z: number, radius = 8.5) {
    let slot = this.timeFreezeDomes.find((d) => !d.active);
    if (!slot) slot = this.timeFreezeDomes[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 1.75;
    slot.radius = radius;
    slot.mat.color.setHex(0x67e8f9);
    slot.mat.opacity = 0.55;
    slot.mesh.position.set(x, y + 0.8, z);
    slot.mesh.scale.setScalar(0.5);
    slot.mesh.visible = true;
  }

  public spawnAfterimage(x: number, y: number, z: number, yaw: number, colorHex: number) {
    if (!this.isNearCamera(x, z, 135 * 135)) return;
    let slot = this.afterimages.find((a) => !a.active);
    if (!slot) slot = this.afterimages[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.42;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0.55;
    slot.group.position.set(x, y, z);
    slot.group.rotation.y = yaw;
    slot.group.visible = true;
  }

  public spawnIllusoryDashClones(
    sx: number,
    sy: number,
    sz: number,
    tx: number,
    ty: number,
    tz: number,
    yaw: number,
    colorHex: number,
    count = 3,
  ) {
    const steps = Math.max(2, Math.min(5, count));
    for (let i = 0; i < steps; i++) {
      const f = (i + 0.35) / (steps + 0.4);
      const px = THREE.MathUtils.lerp(sx, tx, f);
      const py = THREE.MathUtils.lerp(sy, ty, f);
      const pz = THREE.MathUtils.lerp(sz, tz, f);
      this.spawnAfterimage(px, py, pz, yaw, colorHex);
    }
  }

  public spawnSpiralStreams(
    sx: number,
    sy: number,
    sz: number,
    tx: number,
    ty: number,
    tz: number,
    colorA: number,
    colorB = 0x67e8f9,
    turns = 2.0,
    radius = 1.45,
  ) {
    const segs = 6;
    const dx = tx - sx;
    const dz = tz - sz;
    const len = Math.max(0.5, Math.hypot(dx, dz));
    const rx = -dz / len;
    const rz = dx / len;
    let prevAX = sx;
    let prevAY = sy + 1.1;
    let prevAZ = sz;
    let prevBX = sx;
    let prevBY = sy + 1.1;
    let prevBZ = sz;
    for (let i = 1; i <= segs; i++) {
      const t = i / segs;
      const env = Math.sin(t * Math.PI) * radius;
      const ang = t * Math.PI * 2 * turns;
      const cx = THREE.MathUtils.lerp(sx, tx, t);
      const cy = THREE.MathUtils.lerp(sy + 1.1, ty + 1.1, t);
      const cz = THREE.MathUtils.lerp(sz, tz, t);
      const ax = cx + rx * Math.cos(ang) * env;
      const ay = cy + Math.sin(ang) * env * 0.72;
      const az = cz + rz * Math.cos(ang) * env;
      const bx = cx - rx * Math.cos(ang) * env;
      const by = cy - Math.sin(ang) * env * 0.72;
      const bz = cz - rz * Math.cos(ang) * env;
      this.spawnBeamStreak(prevAX, prevAY, prevAZ, ax, ay, az, colorA, 0.78, 0.34);
      this.spawnBeamStreak(prevBX, prevBY, prevBZ, bx, by, bz, colorB, 0.72, 0.34);
      prevAX = ax; prevAY = ay; prevAZ = az;
      prevBX = bx; prevBY = by; prevBZ = bz;
    }
  }

  public spawnOrbitingSwordVolley(
    cx: number,
    cy: number,
    cz: number,
    colorHex: number,
    count = 6,
    radius = 4.2,
  ) {
    if (!this.isNearCamera(cx, cz, 155 * 155)) return;
    const swords = Math.max(3, Math.min(8, count));
    for (let i = 0; i < swords; i++) {
      const ang = (i / swords) * Math.PI * 2;
      const ox = cx + Math.cos(ang) * radius;
      const oz = cz + Math.sin(ang) * radius;
      this.spawnSlashArc(ox, cy + 0.5 + (i % 2) * 0.45, oz, ang + Math.PI * 0.5, 0.35, colorHex, 0.95, 2.8, 12, 0.44);
      if (i % 2 === 0) {
        this.spawnMeteor(ox, cy, oz, colorHex, true);
      }
    }
  }

  public spawnChiExplosion(x: number, y: number, z: number, colorHex: number, radius: number) {
    this.spawnShockwave(x, y, z, colorHex, 0.5, radius * 1.25, 0.5);
    this.spawnShockwave(x, y + 0.18, z, colorHex, 0.32, radius * 0.85, 0.35);
    this.spawnEnergyDome(x, y, z, colorHex, Math.max(2.6, radius * 0.84), 0.52);
    this.spawnBurst(x, y + 1.0, z, colorHex, 24, 10.5, 1.15, -8);
    this.spawnBeamStreak(x, y, z, x, y + radius * 1.9, z, colorHex, 1.35, 0.28);
    this.spawnLightFlash(x, y + 1.2, z, colorHex, 4.8, Math.max(10, radius * 2.2), 0.32);
  }

  public spawnBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count = 16,
    speed = 6,
    size = 1.0,
    gravity = -11,
  ) {
    if (!this.isNearCamera(x, z, 135 * 135)) return;
    let spawned = 0;
    const limit = Math.min(MAX_PARTICLES, this.activeParticleBudget);
    for (let i = 0; i < limit && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.x = x;
        p.y = y;
        p.z = z;
        p.attractK = 0;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI * 0.75;
        const spd = speed * (0.4 + Math.random() * 0.8);
        p.vx = Math.sin(phi) * Math.cos(theta) * spd;
        p.vy = Math.cos(phi) * spd + 1.5;
        p.vz = Math.sin(phi) * Math.sin(theta) * spd;
        p.maxLife = 0.35 + Math.random() * 0.45;
        p.life = p.maxLife;
        p.size = size * (0.7 + Math.random() * 0.7);
        p.gravity = gravity;
        p.color.setHex(colorHex);
        spawned++;
      }
    }
  }

  public spawnShockwave(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    startScale = 0.8,
    endScale = 7.5,
    duration = 0.48,
  ) {
    if (!this.isNearCamera(x, z, 165 * 165)) return;
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const sw = this.shockwaves[i];
      if (!sw.active) {
        sw.active = true;
        sw.life = 0;
        sw.maxLife = duration;
        sw.startScale = startScale;
        sw.endScale = endScale;
        sw.mesh.position.set(x, y + 0.08, z);
        sw.mesh.scale.setScalar(startScale);
        (sw.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
        (sw.mesh.material as THREE.MeshBasicMaterial).opacity = ENGINE_TUNING_100.vfxHdr.shockwaveOpacity;
        sw.mesh.visible = true;
        return;
      }
    }
  }

  public spawnTelegraph(x: number, y: number, z: number, radius: number, duration: number, colorHex = 0xef4444) {
    for (let i = 0; i < MAX_TELEGRAPHS; i++) {
      const t = this.telegraphs[i];
      if (!t.active) {
        t.active = true;
        t.life = 0;
        t.maxLife = duration;
        t.mesh.position.set(x, y + 0.06, z);
        t.mesh.scale.setScalar(radius);
        (t.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
        t.mesh.visible = true;
        return;
      }
    }
  }

  /** Lightweight O(1)-fast-exit query used by AI heroes to detect & evade incoming Boss AoE telegraphs */
  public getActiveTelegraphDanger(
    x: number,
    z: number,
    margin = 2.0,
  ): { cx: number; cz: number; radius: number } | null {
    if (this.activeTelegraphCount === 0) return null;
    for (let i = 0; i < MAX_TELEGRAPHS; i++) {
      const t = this.telegraphs[i];
      if (!t.active) continue;
      const cx = t.mesh.position.x;
      const cz = t.mesh.position.z;
      const r = t.mesh.scale.x;
      const limit = r + margin;
      const dx = x - cx;
      const dz = z - cz;
      if (dx * dx + dz * dz <= limit * limit) {
        this._telegraphHit.cx = cx;
        this._telegraphHit.cz = cz;
        this._telegraphHit.radius = r;
        return this._telegraphHit;
      }
    }
    return null;
  }

  public spawnProjectile(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    damage: number,
    fromEnemy: boolean,
    ownerId = '',
    team: 'teamA' | 'teamB' | 'monster' = fromEnemy ? 'monster' : 'teamA',
    knockback = 3.2,
    opts?: {
      mode?: 'bolt' | 'homing_weapon' | 'boomerang_weapon' | 'orbit_weapon';
      targetId?: string;
      turnRate?: number;
      maxRange?: number;
    },
  ) {
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      const pr = this.projectiles[i];
      if (!pr.active) {
        const mode = opts?.mode || 'bolt';
        const spd = Math.max(8, Math.hypot(vx, vy, vz));
        pr.active = true;
        pr.mesh.position.set(x, y, z);
        pr.prevX = x;
        pr.prevY = y;
        pr.prevZ = z;
        pr.vx = vx;
        pr.vy = vy;
        pr.vz = vz;
        pr.life = mode === 'bolt' ? 2.6 : 3.2;
        pr.damage = damage;
        pr.fromEnemy = fromEnemy;
        pr.ownerId = ownerId;
        pr.team = team;
        pr.knockback = knockback;
        pr.colorHex = colorHex;
        pr.mode = mode;
        pr.targetId = opts?.targetId || '';
        pr.turnRate = opts?.turnRate ?? (mode === 'bolt' ? 0 : 9.0);
        pr.returning = false;
        pr.traveled = 0;
        pr.maxRange = opts?.maxRange ?? 24;
        pr.speed = spd;
        pr.radius = mode === 'bolt' ? 0.6 : 1.05;
        pr.bladeMesh.visible = mode !== 'bolt';
        pr.mesh.scale.setScalar(mode === 'bolt' ? 1.0 : 1.35);
        (pr.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
        pr.mesh.visible = true;

        pr.streak.active = true;
        pr.streak.color.setHex(colorHex);
        pr.streak.width = mode === 'bolt' ? 1.08 : 1.45;
        pr.streak.tail.set(x - vx * 0.08, y - vy * 0.08, z - vz * 0.08);
        pr.streak.head.set(x, y, z);
        pr.streak.mesh.visible = true;
        return;
      }
    }
  }

  public spawnLightningBolt(x: number, yGround: number, z: number, colorHex = 0x38bdf8) {
    if (!this.isNearCamera(x, z, 175 * 175)) return;
    let slot = this.lightningPool.find((b) => !b.active);
    if (!slot) slot = this.lightningPool[0];
    const segs = 10;
    const pos = slot.positions;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const jitter = i === 0 || i === segs ? 0 : 0.85;
      const idx = i * 3;
      pos[idx] = x + (Math.random() - 0.5) * jitter;
      pos[idx + 1] = yGround + (1 - t) * 18;
      pos[idx + 2] = z + (Math.random() - 0.5) * jitter;
    }
    slot.posAttr.needsUpdate = true;
    slot.mat.color.setHex(colorHex);
    slot.active = true;
    slot.life = 0.28;
    slot.line.visible = true;
    this.spawnBeamStreak(x, yGround, z, x, yGround + 18, z, colorHex, 1.45, 0.25);
  }

  public pushTrailSample(base: THREE.Vector3, tip: THREE.Vector3, active: boolean, colorHex: number) {
    const wasActive = this.trailActive;
    this.trailActive = active;
    if (active) {
      (this.trailMesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    }
    const jumped =
      !wasActive ||
      this.trailHistory[0].base.distanceToSquared(base) > 36 ||
      this.trailHistory[0].tip.distanceToSquared(tip) > 49;
    if (jumped) {
      for (let i = 0; i < TRAIL_SAMPLES; i++) {
        this.trailHistory[i].base.copy(base);
        this.trailHistory[i].tip.copy(tip);
        this.trailHistory[i].alpha = active && i === 0 ? 1 : 0;
      }
    } else {
      for (let i = TRAIL_SAMPLES - 1; i > 0; i--) {
        this.trailHistory[i].base.copy(this.trailHistory[i - 1].base);
        this.trailHistory[i].tip.copy(this.trailHistory[i - 1].tip);
        this.trailHistory[i].alpha = this.trailHistory[i - 1].alpha * 0.84;
      }
      this.trailHistory[0].base.copy(base);
      this.trailHistory[0].tip.copy(tip);
      this.trailHistory[0].alpha = active ? 1 : 0;
    }

    let anyVisible = false;
    for (let i = 0; i < TRAIL_SAMPLES; i++) {
      const h = this.trailHistory[i];
      if (h.alpha > 0.04) anyVisible = true;
      const idx = i * 6;
      this.trailPositions[idx] = h.base.x;
      this.trailPositions[idx + 1] = h.base.y;
      this.trailPositions[idx + 2] = h.base.z;
      this.trailPositions[idx + 3] = h.tip.x;
      this.trailPositions[idx + 4] = h.tip.y;
      this.trailPositions[idx + 5] = h.tip.z;
    }
    this.trailMesh.visible = anyVisible && this.trailActive;
    if (this.trailMesh.visible) {
      (this.trailGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  public update(
    dt: number,
    cameraPos?: THREE.Vector3,
    elapsed = 0,
    targetLookup?: (id: string) => THREE.Vector3 | null,
  ) {
    const camPos = cameraPos || this._fallbackCam;
    if (cameraPos) {
      this._camPos.copy(cameraPos);
      this._camReady = true;
    }
    const vfxScale = getVfxIntensity();

    // 0. Ambient Floating Spirit Embers (updated every 4th frame for low CPU overhead)
    this.ambientFrameSkip = (this.ambientFrameSkip + 1) & 3;
    if (this.ambientFrameSkip === 0) {
      for (let i = 0; i < AMBIENT_EMBERS; i++) {
        const s = this.ambientSeeds[i];
        const bob = Math.sin(elapsed * s.spd + s.phase) * 0.9;
        const drift = Math.cos(elapsed * 0.4 + s.phase) * 0.65;
        this.dummy.position.set(s.x + drift, s.y + bob, s.z);
        this.dummy.rotation.set(elapsed + s.phase, elapsed * 0.6, 0);
        this.dummy.scale.setScalar(0.75 + Math.sin(elapsed * 2 + s.phase) * 0.35);
        this.dummy.updateMatrix();
        this.ambientInst.setMatrixAt(i, this.dummy.matrix);
      }
      this.ambientInst.instanceMatrix.needsUpdate = true;
    }

    // 1. Update Instanced Particles with High-Water-Mark Buffer Upload
    let anyParticle = false;
    let activeCount = 0;
    let maxIdx = -1;
    const loopLimit = Math.min(MAX_PARTICLES, Math.max(24, this.activeParticleBudget));
    for (let i = 0; i < loopLimit; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyParticle = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.dummy.position.set(0, -999, 0);
        this.dummy.scale.setScalar(0.0001);
        this.dummy.updateMatrix();
        this.particleInst.setMatrixAt(i, this.dummy.matrix);
        if (i > maxIdx) maxIdx = i;
        continue;
      }
      activeCount++;
      if (i > maxIdx) maxIdx = i;

      if (p.attractK !== 0) {
        const dx = p.x - p.tx;
        const dy = p.y - p.ty;
        const dz = p.z - p.tz;
        const d = Math.max(0.25, Math.hypot(dx, dy, dz));
        p.vx += (dx / d) * p.attractK * dt;
        p.vy += (dy / d) * p.attractK * dt;
        p.vz += (dz / d) * p.attractK * dt;
      }

      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vx *= 0.96;
      p.vz *= 0.96;

      const t = p.life / p.maxLife;
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.life * 6, p.life * 4, 0);
      this.dummy.scale.setScalar(p.size * t);
      this.dummy.updateMatrix();
      this.particleInst.setMatrixAt(i, this.dummy.matrix);

      this.pColor
        .copy(p.color)
        .multiplyScalar((ENGINE_TUNING_100.vfxHdr.particleBaseGain + t * ENGINE_TUNING_100.vfxHdr.particleLifeGain) * vfxScale);
      this.particleInst.setColorAt(i, this.pColor);
    }
    this.activeParticleCount = activeCount;
    const renderCount = maxIdx >= 0 ? Math.min(MAX_PARTICLES, maxIdx + 1) : 0;
    this.particleInst.count = renderCount;
    if (anyParticle) {
      const uploadCount = Math.max(1, renderCount);
      this.particleInst.instanceMatrix.needsUpdate = true;
      this.particleInst.instanceMatrix.clearUpdateRanges();
      this.particleInst.instanceMatrix.addUpdateRange(0, uploadCount * 16);
      if (this.particleInst.instanceColor) {
        this.particleInst.instanceColor.needsUpdate = true;
        this.particleInst.instanceColor.clearUpdateRanges();
        this.particleInst.instanceColor.addUpdateRange(0, uploadCount * 3);
      }
    }

    // 2. Shockwaves
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const sw = this.shockwaves[i];
      if (!sw.active) continue;
      sw.life += dt;
      const t = sw.life / sw.maxLife;
      if (t >= 1) {
        sw.active = false;
        sw.mesh.visible = false;
      } else {
        const ease = 1 - Math.pow(1 - t, 3);
        const s = THREE.MathUtils.lerp(sw.startScale, sw.endScale, ease);
        sw.mesh.scale.setScalar(s);
        (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * ENGINE_TUNING_100.vfxHdr.shockwaveOpacity * vfxScale;
      }
    }

    // 3. Telegraphs (also maintains O(1) activeTelegraphCount for AI evasion)
    let telAlive = 0;
    for (let i = 0; i < MAX_TELEGRAPHS; i++) {
      const tel = this.telegraphs[i];
      if (!tel.active) continue;
      tel.life += dt;
      const t = tel.life / tel.maxLife;
      if (t >= 1) {
        tel.active = false;
        tel.mesh.visible = false;
      } else {
        telAlive++;
        (tel.mesh.material as THREE.MeshBasicMaterial).opacity =
          0.22 + Math.sin(t * Math.PI * 6) * 0.14 + t * 0.28;
      }
    }
    this.activeTelegraphCount = telAlive;

    // 4. GLSL Magic Circles
    for (let i = 0; i < MAX_CIRCLES; i++) {
      const c = this.magicCircles[i];
      if (!c.active) continue;
      c.life += dt;
      const t = c.life / c.maxLife;
      if (t >= 1) {
        c.active = false;
        c.mesh.visible = false;
      } else {
        c.uniforms.uTime.value = elapsed;
        c.uniforms.uProgress.value = t;
        const grow = THREE.MathUtils.lerp(0.75, 1.08, Math.min(1, t * 2.5));
        c.mesh.scale.setScalar(c.radius * grow);
      }
    }

    // 5. Crescent Slash Arcs
    for (let i = 0; i < MAX_SLASH_ARCS; i++) {
      const s = this.slashArcs[i];
      if (!s.active) continue;
      s.life += dt;
      const t = s.life / s.maxLife;
      if (t >= 1) {
        s.active = false;
        s.mesh.visible = false;
      } else {
        s.mesh.position.x += s.vx * dt;
        s.mesh.position.z += s.vz * dt;
        const sc = THREE.MathUtils.lerp(s.startScale, s.endScale, 1 - Math.pow(1 - t, 2));
        s.mesh.scale.setScalar(sc);
        s.mat.opacity = (1 - t) * ENGINE_TUNING_100.vfxHdr.slashArcOpacity * vfxScale;
      }
    }

    // 6. Sky Meteors & Vạn Kiếm Spirit Swords
    for (let i = 0; i < MAX_METEORS; i++) {
      const m = this.meteors[i];
      if (!m.active) continue;
      m.y += m.vy * dt;
      m.mesh.position.set(m.x, m.y, m.z);
      if (Math.random() < 0.28) {
        this.spawnBurst(m.x, m.y + 0.8, m.z, m.colorHex, 1, 3.0, 0.72, 2);
      }
      if (m.y <= m.targetY) {
        m.active = false;
        m.mesh.visible = false;
        this.spawnShockwave(m.x, m.targetY, m.z, m.colorHex, 0.5, m.isSword ? 4.2 : 7.5, 0.42);
        this.spawnBurst(m.x, m.targetY + 0.8, m.z, m.colorHex, m.isSword ? 10 : 18, 8.5, 1.1);
      }
    }

    // 7. Volumetric Fresnel Energy Domes
    for (let i = 0; i < MAX_DOMES; i++) {
      const d = this.energyDomes[i];
      if (!d.active) continue;
      d.life += dt;
      const t = d.life / d.maxLife;
      if (t >= 1) {
        d.active = false;
        d.mesh.visible = false;
      } else {
        d.uniforms.uTime.value = elapsed;
        d.uniforms.uProgress.value = t;
        const ease = 1 - Math.pow(1 - t, 3);
        d.mesh.scale.setScalar(THREE.MathUtils.lerp(0.5, d.maxRadius, ease));
      }
    }

    // 8. Instant Chưởng Beam Streaks
    for (let i = 0; i < MAX_BEAM_STREAKS; i++) {
      const s = this.beamStreaks[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        s.mesh.visible = false;
      } else {
        const alpha = s.life / s.maxLife;
        this.updateStreakGeometry(s, camPos, alpha * ENGINE_TUNING_100.vfxHdr.beamStreakIntensity * vfxScale);
      }
    }

    // 9. Projectiles + Chasing Homing/Boomerang Flying Weapons + Camera-Facing Glowing Energy Tails
    let projAlive = 0;
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      const pr = this.projectiles[i];
      if (!pr.active) {
        if (pr.streak.mesh.visible) pr.streak.mesh.visible = false;
        continue;
      }
      pr.life -= dt;
      if (pr.life <= 0) {
        pr.active = false;
        pr.mesh.visible = false;
        pr.streak.active = false;
        pr.streak.mesh.visible = false;
        continue;
      }
      projAlive++;

      // Chasing steering for Homing & Boomerang flying weapons
      if (pr.mode === 'homing_weapon' || pr.mode === 'boomerang_weapon') {
        const chaseId = pr.returning ? pr.ownerId : pr.targetId;
        const goal = chaseId && targetLookup ? targetLookup(chaseId) : null;
        if (goal) {
          const dx = goal.x - pr.mesh.position.x;
          const dy = goal.y + 1.25 - pr.mesh.position.y;
          const dz = goal.z - pr.mesh.position.z;
          const dist = Math.hypot(dx, dy, dz);
          if (pr.returning && dist < 1.8) {
            pr.active = false;
            pr.mesh.visible = false;
            pr.streak.active = false;
            pr.streak.mesh.visible = false;
            continue;
          }
          if (dist > 0.2) {
            const steerRate = Math.min(1, pr.turnRate * dt);
            const desVx = (dx / dist) * pr.speed;
            const desVy = (dy / dist) * pr.speed;
            const desVz = (dz / dist) * pr.speed;
            pr.vx = THREE.MathUtils.lerp(pr.vx, desVx, steerRate);
            pr.vy = THREE.MathUtils.lerp(pr.vy, desVy, steerRate);
            pr.vz = THREE.MathUtils.lerp(pr.vz, desVz, steerRate);
          }
        }
        if (pr.mode === 'boomerang_weapon' && !pr.returning && pr.traveled >= pr.maxRange * 0.65) {
          pr.returning = true;
        }
      }

      const stepDx = pr.vx * dt;
      const stepDy = pr.vy * dt;
      const stepDz = pr.vz * dt;
      pr.mesh.position.x += stepDx;
      pr.mesh.position.y += stepDy;
      pr.mesh.position.z += stepDz;
      pr.traveled += Math.hypot(stepDx, stepDy, stepDz);

      if (pr.mode !== 'bolt') {
        pr.mesh.rotation.y += dt * 18;
        pr.mesh.rotation.z += dt * 9;
      } else {
        pr.mesh.rotation.x += dt * 8;
        pr.mesh.rotation.y += dt * 6;
      }

      pr.streak.head.copy(pr.mesh.position);
      pr.streak.tail.set(
        pr.mesh.position.x - pr.vx * 0.14,
        pr.mesh.position.y - pr.vy * 0.14,
        pr.mesh.position.z - pr.vz * 0.14,
      );
      this.updateStreakGeometry(pr.streak, camPos, ENGINE_TUNING_100.vfxHdr.projectileStreakIntensity * vfxScale);
    }
    this.activeProjectileCount = projAlive;

    // 10. Pooled Lightning Lines
    for (let i = 0; i < MAX_LIGHTNING_BOLTS; i++) {
      const item = this.lightningPool[i];
      if (!item.active) continue;
      item.life -= dt;
      if (item.life <= 0) {
        item.active = false;
        item.line.visible = false;
      }
    }

    // 11. Dynamic PointLights
    for (let i = 0; i < MAX_FLASH_LIGHTS; i++) {
      const lf = this.lightFlashes[i];
      if (!lf.active) continue;
      lf.life += dt;
      const t = lf.life / lf.maxLife;
      if (t >= 1) {
        lf.active = false;
        lf.light.visible = false;
      } else {
        lf.light.intensity = lf.baseIntensity * (1 - t);
      }
    }

    // 12. Ground Cracks & Lava Fissures
    for (let i = 0; i < MAX_CRACKS; i++) {
      const c = this.groundCracks[i];
      if (!c.active) continue;
      c.life += dt;
      const t = c.life / c.maxLife;
      if (t >= 1) {
        c.active = false;
        c.mesh.visible = false;
      } else {
        c.uniforms.uTime.value = elapsed;
        c.uniforms.uProgress.value = t;
      }
    }

    // 13. Tumbling Stone Debris with High-Water-Mark GPU Upload
    let anyDebris = false;
    let maxDebrisIdx = -1;
    for (let i = 0; i < MAX_DEBRIS; i++) {
      const d = this.debrisSlots[i];
      if (!d.active) continue;
      anyDebris = true;
      if (i > maxDebrisIdx) maxDebrisIdx = i;
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
        this.dummy.position.set(0, -999, 0);
        this.dummy.scale.setScalar(0.0001);
        this.dummy.updateMatrix();
        this.debrisInst.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      d.vy -= 22 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      if (d.y < d.groundY) {
        d.y = d.groundY;
        d.vy = Math.abs(d.vy) * 0.35;
        d.vx *= 0.6;
        d.vz *= 0.6;
      }
      const frac = Math.min(1, d.life / (d.maxLife * 0.35));
      this.dummy.position.set(d.x, d.y, d.z);
      this.dummy.rotation.set(d.life * d.rx, d.life * d.ry, 0);
      this.dummy.scale.setScalar(d.scale * frac);
      this.dummy.updateMatrix();
      this.debrisInst.setMatrixAt(i, this.dummy.matrix);
    }
    const debCount = maxDebrisIdx >= 0 ? maxDebrisIdx + 1 : 0;
    this.debrisInst.count = debCount;
    if (anyDebris) {
      this.debrisInst.instanceMatrix.needsUpdate = true;
      this.debrisInst.instanceMatrix.clearUpdateRanges();
      this.debrisInst.instanceMatrix.addUpdateRange(0, Math.max(1, debCount) * 16);
    }

    // 14. Elemental Pillars
    for (let i = 0; i < MAX_PILLARS; i++) {
      const p = this.pillars[i];
      if (!p.active) continue;
      p.life += dt;
      const t = p.life / p.maxLife;
      if (t >= 1) {
        p.active = false;
        p.group.visible = false;
      } else {
        p.uniforms.uTime.value = elapsed;
        p.uniforms.uProgress.value = t;
        const hEase = Math.min(1, t * 5.2);
        const wPulse = 1 + Math.sin(t * Math.PI) * 0.25;
        p.group.scale.set(p.radius * wPulse, p.height * hEase, p.radius * wPulse);
        p.coreMat.opacity = (1 - t) * ENGINE_TUNING_100.vfxHdr.pillarCoreOpacity;
      }
    }

    // 15. Vortex / Tornado / Galaxy Spirals
    for (let i = 0; i < MAX_VORTEX; i++) {
      const v = this.vortexes[i];
      if (!v.active) continue;
      v.life += dt;
      const t = v.life / v.maxLife;
      if (t >= 1) {
        v.active = false;
        v.group.visible = false;
      } else {
        v.group.rotation.y += dt * 11;
        const grow = Math.min(1, t * 3.0);
        const fade = 1 - Math.max(0, (t - 0.65) / 0.35);
        v.group.scale.set(v.radius * grow, v.height * grow, v.radius * grow);
        for (let m = 0; m < v.mats.length; m++) {
          v.mats[m].opacity = ENGINE_TUNING_100.vfxHdr.vortexOpacity * fade * vfxScale;
        }
      }
    }

    // 16. 3D Flying Sky Dragons & Phoenixes
    for (let i = 0; i < MAX_DRAGONS; i++) {
      const d = this.skyDragons[i];
      if (!d.active) continue;
      d.life += dt;
      const t = d.life / d.maxLife;
      if (t >= 1) {
        d.active = false;
        d.group.visible = false;
        this.spawnChiExplosion(d.tx, d.ty - 1.0, d.tz, d.colorHex, 5.8);
      } else {
        const arcY = Math.sin(t * Math.PI) * 4.2;
        const px = THREE.MathUtils.lerp(d.sx, d.tx, t);
        const py = THREE.MathUtils.lerp(d.sy, d.ty, t) + arcY;
        const pz = THREE.MathUtils.lerp(d.sz, d.tz, t);
        d.group.position.set(px, py, pz);
        d.group.lookAt(d.tx, d.ty, d.tz);
        for (let s = 0; s < d.segments.length; s++) {
          d.segments[s].position.set(
            Math.sin(elapsed * 12 - s * 0.9) * (0.12 + s * 0.08),
            Math.cos(elapsed * 10 - s * 0.8) * 0.14,
            -s * 0.85,
          );
        }
        if (d.isPhoenix) {
          const flap = Math.sin(elapsed * 18) * 0.55;
          d.leftWing.rotation.z = flap;
          d.rightWing.rotation.z = -flap;
        }
        if (Math.random() < 0.25) {
          this.spawnBurst(px, py, pz, d.colorHex, 1, 2.5, 0.8, -2);
        }
      }
    }

    // 17. Space Portals
    for (let i = 0; i < MAX_PORTALS; i++) {
      const p = this.spacePortals[i];
      if (!p.active) continue;
      p.life += dt;
      const t = p.life / p.maxLife;
      if (t >= 1) {
        p.active = false;
        p.group.visible = false;
      } else {
        p.group.rotation.z += dt * 4.2;
        const sc = t < 0.25 ? t / 0.25 : 1 - Math.max(0, (t - 0.7) / 0.3);
        p.group.scale.setScalar(Math.max(0.05, p.radius * sc));
        p.ringMat.opacity = ENGINE_TUNING_100.vfxHdr.portalRingOpacity * sc * vfxScale;
        p.discMat.opacity = 0.32 * sc * vfxScale;
      }
    }

    // 18. Time-Freeze & Reverse-Gravity Domes
    for (let i = 0; i < MAX_TIME_DOMES; i++) {
      const d = this.timeFreezeDomes[i];
      if (!d.active) continue;
      d.life += dt;
      const t = d.life / d.maxLife;
      if (t >= 1) {
        d.active = false;
        d.mesh.visible = false;
      } else {
        const expand = Math.min(1, t * 4.5);
        d.mesh.scale.setScalar(d.radius * expand);
        d.mesh.rotation.y += dt * 0.65;
        d.mat.opacity = 0.42 * vfxScale * (1 - Math.max(0, (t - 0.65) / 0.35));
      }
    }

    // 19. Afterimage Ghosts
    for (let i = 0; i < MAX_AFTERIMAGES; i++) {
      const a = this.afterimages[i];
      if (!a.active) continue;
      a.life += dt;
      const t = a.life / a.maxLife;
      if (t >= 1) {
        a.active = false;
        a.group.visible = false;
      } else {
        a.mat.opacity = 0.48 * vfxScale * (1 - t);
      }
    }
  }

  public dispose() {
    this.geosToDispose.forEach((g) => g.dispose());
    this.matsToDispose.forEach((m) => m.dispose());
  }
}
