import * as THREE from 'three';
import { createNoise2D, NoiseFunction2D } from 'simplex-noise';
import { BiomeId } from '../types/game';
import { BattlefieldMapConfig } from './MapManager';
import { MaterialLibrary } from './materials';

// 1,000x larger world area: 7000 x 7000m (49,000,000 m² vs 220 x 220m = 48,400 m²)
export const WORLD_SIZE = 7000;
export const WATER_LEVEL = -0.35;

// Continental Landmark Anchors
export const CITADEL_CENTER = new THREE.Vector2(0, 120);
export const ARENA_CENTER = new THREE.Vector2(0, -680);
export const ARENA_RADIUS = 85;
export const EAST_SANCTUARY_CENTER = new THREE.Vector2(680, -140);
export const WEST_FORTRESS_CENTER = new THREE.Vector2(-680, -160);
export const SOUTH_VALLEY_CENTER = new THREE.Vector2(0, 620);

export const WARZONE_ANCHORS: Array<{ name: string; x: number; z: number; radius: number }> = [
  { name: 'Thành Cổ Omega', x: CITADEL_CENTER.x, z: CITADEL_CENTER.y, radius: 55 },
  { name: 'Cầu Pha Lê Trung Tâm', x: 0, z: -260, radius: 60 },
  { name: 'Kiếm Đàn Phương Đông', x: EAST_SANCTUARY_CENTER.x, z: EAST_SANCTUARY_CENTER.y, radius: 65 },
  { name: 'Pháo Đài Tây Vực', x: WEST_FORTRESS_CENTER.x, z: WEST_FORTRESS_CENTER.y, radius: 65 },
  { name: 'Đấu Trường Hắc Diện', x: ARENA_CENTER.x, z: ARENA_CENTER.y, radius: ARENA_RADIUS },
];

export function riverCenterZ(x: number): number {
  return -260 + Math.sin(x * 0.0055) * 62;
}

function createSeededPrng(seed: number): () => number {
  let s = seed >>> 0 || 1337;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export interface TerrainSystem {
  mesh: THREE.Mesh;
  waterMesh: THREE.Mesh;
  waterUniforms: {
    uTime: { value: number };
    uSkyColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uFastMode: { value: number };
  };
  seed: number;
  getHeightAt: (x: number, z: number) => number;
  getBiomeAt: (x: number, z: number) => BiomeId;
  getBiomeLabel: (biome: BiomeId) => string;
  isWaterAt: (x: number, z: number) => boolean;
  dispose: () => void;
}

export function createTerrainSystem(
  seed: number,
  materials: MaterialLibrary,
  mapConfig?: BattlefieldMapConfig,
): TerrainSystem {
  const noise2D: NoiseFunction2D = createNoise2D(createSeededPrng(seed));
  const detailNoise2D: NoiseFunction2D = createNoise2D(createSeededPrng(seed + 7919));
  const hScale = mapConfig?.heightScale ?? 1.0;

  const bridgeXs = [-680, 0, 680];

  const computeAnalyticalHeight = (x: number, z: number): number => {
    // Continental rolling elevation + dramatic ridgelines, valleys & mid-scale hills
    const nMacro = noise2D(x * 0.0014, z * 0.0014) * 20.0 * hScale;
    const nRidgeRaw = 1.0 - Math.abs(noise2D(x * 0.0026 + 3.1, z * 0.0026 - 1.7));
    const nRidge = Math.pow(Math.max(0, nRidgeRaw), 2.1) * 24.0 * hScale;
    const nMid = noise2D(x * 0.0052, z * 0.0052) * 7.0 * hScale;
    const nDetail = detailNoise2D(x * 0.0085, z * 0.0085) * 1.6 * hScale;
    const valleyCarve = Math.max(0, -noise2D(x * 0.0032 - 5.2, z * 0.0032 + 4.4)) * 7.5 * hScale;
    let h = nMacro + nRidge + nMid + nDetail - valleyCarve + 2.4;

    // 1. Flatten Omega Citadel Courtyard & Keep around (0, 120..190)
    const distCitadel = Math.hypot(x - CITADEL_CENTER.x, (z - 140) * 0.82);
    const citadelBlend = 1 - smoothstep(46, 92, distCitadel);
    h = THREE.MathUtils.lerp(h, 2.4, citadelBlend);

    // 2. Flatten Eastern Sky-Sword Sanctuary (680, -140)
    const distEast = Math.hypot(x - EAST_SANCTUARY_CENTER.x, z - EAST_SANCTUARY_CENTER.y);
    const eastBlend = 1 - smoothstep(48, 95, distEast);
    h = THREE.MathUtils.lerp(h, 4.2, eastBlend);

    // 3. Flatten Western Siege Fortress (-680, -160)
    const distWest = Math.hypot(x - WEST_FORTRESS_CENTER.x, z - WEST_FORTRESS_CENTER.y);
    const westBlend = 1 - smoothstep(48, 95, distWest);
    h = THREE.MathUtils.lerp(h, 3.6, westBlend);

    // 4. Flatten Southern Vanguard Valley (0, 620)
    const distSouth = Math.hypot(x - SOUTH_VALLEY_CENTER.x, z - SOUTH_VALLEY_CENTER.y);
    const southBlend = 1 - smoothstep(50, 98, distSouth);
    h = THREE.MathUtils.lerp(h, 2.6, southBlend);

    // 5. Carve Grand Crystal River winding across z ≈ -260
    const rZ = riverCenterZ(x);
    const distRiver = Math.abs(z - rZ);
    const riverCarve = 1 - smoothstep(14, 34, distRiver);
    h = THREE.MathUtils.lerp(h, mapConfig?.waterEnabled === false ? 0.8 : -2.6, riverCarve);

    // 3 Grand Stone Bridge Causeways at x = -680, 0, +680
    for (let b = 0; b < bridgeXs.length; b++) {
      const distBridgeAxis = Math.abs(x - bridgeXs[b]);
      if (distBridgeAxis < 14 && distRiver < 36) {
        const bridgeRamp = (1 - smoothstep(7.0, 14.0, distBridgeAxis)) * (1 - smoothstep(18, 36, distRiver));
        const archH = 2.4 + Math.cos((Math.min(distRiver, 24) / 24) * Math.PI * 0.5) * 2.1;
        h = Math.max(h, THREE.MathUtils.lerp(h, archH, bridgeRamp));
      }
    }

    // 6. Imperial North-South Road (x near 0, z = -600 .. 220)
    if (Math.abs(x) < 15 && z < 220 && z > -600 && distRiver > 22) {
      const roadBlend = 1 - smoothstep(6, 15, Math.abs(x));
      h = THREE.MathUtils.lerp(h, 2.0, roadBlend * 0.68);
    }

    // 7. Flatten Obsidian Boss Arena around (0, -680)
    const distArena = Math.hypot(x - ARENA_CENTER.x, z - ARENA_CENTER.y);
    const arenaBlend = 1 - smoothstep(ARENA_RADIUS - 10, ARENA_RADIUS + 28, distArena);
    h = THREE.MathUtils.lerp(h, 1.8, arenaBlend);

    // 8. Grand Continental Mountain Rim beyond radial > 2420
    const radial = Math.hypot(x, z);
    if (radial > 2420) {
      const rimT = smoothstep(2420, 3250, radial);
      const ridgeNoise = Math.abs(noise2D(x * 0.004, z * 0.004)) * 95 + 32;
      h += rimT * (75 + ridgeNoise);
    }

    return h;
  };

  const getBiomeAt = (x: number, z: number): BiomeId => {
    const distArena = Math.hypot(x - ARENA_CENTER.x, z - ARENA_CENTER.y);
    if (distArena <= ARENA_RADIUS + 14) return 'arena';

    const distCitadel = Math.hypot(x - CITADEL_CENTER.x, z - 140);
    if (distCitadel <= 75) return 'citadel';

    if (
      Math.hypot(x - EAST_SANCTUARY_CENTER.x, z - EAST_SANCTUARY_CENTER.y) <= 75 ||
      Math.hypot(x - WEST_FORTRESS_CENTER.x, z - WEST_FORTRESS_CENTER.y) <= 75
    ) {
      return 'citadel';
    }

    const rZ = riverCenterZ(x);
    if (Math.abs(z - rZ) < 22) {
      const onBridge = bridgeXs.some((bx) => Math.abs(x - bx) < 9);
      if (!onBridge) return 'river';
    }

    const radial = Math.hypot(x, z);
    if (radial > 2350) return 'highlands';

    if (z < rZ - 18) return 'ruins';
    return 'forest';
  };

  const getBiomeLabel = (biome: BiomeId): string => {
    if (mapConfig) return `${mapConfig.name} · ${biome.toUpperCase()}`;
    switch (biome) {
      case 'citadel':
        return 'Thành Trì & Thánh Địa · Citadel';
      case 'forest':
        return 'Đại Lục Rừng Ngọc · Whisperwood';
      case 'river':
        return 'Đại Giang Pha Lê · Crystal River';
      case 'ruins':
        return 'Phế Tích Viễn Cổ · Ancient Ruins';
      case 'arena':
        return 'Đấu Trường Hắc Diện · Titan Coliseum';
      case 'highlands':
        return 'Dãy Tuyết Sơn Hùng Vĩ · Highlands';
    }
  };

  // High-detail continental mesh (192x192) with exact O(1) barycentric triangle height cache
  const segments = 192;
  const gridW = segments + 1;
  const halfWorld = WORLD_SIZE * 0.5;
  const cellStep = WORLD_SIZE / segments;
  const vertexHeights = new Float32Array(gridW * gridW);

  const geometry = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segments, segments);
  geometry.rotateX(-Math.PI / 2);

  const posAttr = geometry.attributes.position as THREE.BufferAttribute;
  const count = posAttr.count;
  const colors = new Float32Array(count * 3);
  const cTmp = new THREE.Color();

  const cGrassA = new THREE.Color(mapConfig?.grassColorA ?? 0x3f6e3a);
  const cGrassB = new THREE.Color(mapConfig?.grassColorB ?? 0x2d5432);
  const cSand = new THREE.Color(0xb8a378);
  const cStone = new THREE.Color(mapConfig?.stoneColor ?? 0x636b78);
  const cObsidian = new THREE.Color(0x231f2e);
  const cSnowPeak = new THREE.Color(0xdbeafe);
  const cRoad = new THREE.Color(0x7c7468);

  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = computeAnalyticalHeight(x, z);
    posAttr.setY(i, y);
    vertexHeights[i] = y;

    const biome = getBiomeAt(x, z);
    const mNoise = detailNoise2D(x * 0.012, z * 0.012) * 0.5 + 0.5;

    if (y < WATER_LEVEL + 0.55 && mapConfig?.waterEnabled !== false) {
      cTmp.copy(cSand).lerp(cStone, 0.25);
    } else if (biome === 'arena') {
      cTmp.copy(cObsidian).lerp(cStone, 0.32 + mNoise * 0.25);
    } else if (biome === 'citadel') {
      cTmp.copy(cStone).lerp(cRoad, 0.45);
    } else if (biome === 'ruins') {
      cTmp.copy(cGrassB).lerp(cStone, 0.42 + mNoise * 0.22);
    } else if (biome === 'highlands') {
      const peakT = smoothstep(28, 92, y);
      cTmp.copy(cStone).lerp(cSnowPeak, peakT * 0.78);
    } else {
      cTmp.copy(cGrassA).lerp(cGrassB, mNoise);
      if (Math.abs(x) < 12 && z < 220 && z > -600) {
        cTmp.lerp(cRoad, 0.62);
      }
    }

    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  // Exact barycentric height on the rendered PlaneGeometry triangles + walkable bridge/altar decks
  const getMeshHeightAt = (x: number, z: number): number => {
    const gx = Math.max(0, Math.min(segments - 0.0001, (x + halfWorld) / cellStep));
    const gz = Math.max(0, Math.min(segments - 0.0001, (z + halfWorld) / cellStep));
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    const u = gx - ix;
    const v = gz - iz;

    const idxA = iz * gridW + ix;
    const idxB = (iz + 1) * gridW + ix;
    const idxC = idxB + 1;
    const idxD = idxA + 1;

    const ha = vertexHeights[idxA];
    const hb = vertexHeights[idxB];
    const hc = vertexHeights[idxC];
    const hd = vertexHeights[idxD];

    if (u + v <= 1) {
      return ha * (1 - u - v) + hd * u + hb * v;
    }
    return hb * (1 - u) + hc * (u + v - 1) + hd * (1 - v);
  };

  const eastAltarBaseY = getMeshHeightAt(EAST_SANCTUARY_CENTER.x, EAST_SANCTUARY_CENTER.y);
  const westBastionBaseY = getMeshHeightAt(WEST_FORTRESS_CENTER.x, WEST_FORTRESS_CENTER.y);

  const getHeightAt = (x: number, z: number): number => {
    let h = getMeshHeightAt(x, z);

    // Crystal Bridge Decks (top surface at y = 4.02, ends ramped smoothly)
    for (let b = 0; b < bridgeXs.length; b++) {
      const bx = bridgeXs[b];
      if (Math.abs(x - bx) <= 7.65) {
        const dz = Math.abs(z - riverCenterZ(bx));
        if (dz <= 28.5) {
          const ramp = 1 - smoothstep(24.5, 28.5, dz);
          h = Math.max(h, THREE.MathUtils.lerp(h, 4.02, ramp));
        }
      }
    }

    // Eastern Sky-Sword Altar Deck
    const dEast = Math.hypot(x - EAST_SANCTUARY_CENTER.x, z - EAST_SANCTUARY_CENTER.y);
    if (dEast < 21.5) {
      const ramp = 1 - smoothstep(17.5, 21.5, dEast);
      h = Math.max(h, THREE.MathUtils.lerp(h, eastAltarBaseY + 1.72, ramp));
    }

    // Western Siege Bastion Deck
    const dWest = Math.hypot(x - WEST_FORTRESS_CENTER.x, z - WEST_FORTRESS_CENTER.y);
    if (dWest < 23.5) {
      const ramp = 1 - smoothstep(19.5, 23.5, dWest);
      h = Math.max(h, THREE.MathUtils.lerp(h, westBastionBaseY + 2.12, ramp));
    }

    return h;
  };

  const isWaterAt = (x: number, z: number): boolean => {
    if (mapConfig?.waterEnabled === false) return false;
    return getMeshHeightAt(x, z) < WATER_LEVEL - 0.15;
  };

  const mesh = new THREE.Mesh(geometry, materials.terrain);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.name = 'ContinentalTerrain';

  // Custom GLSL Animated Reflective River Water Mesh spanning continental width
  const waterUniforms = {
    uTime: { value: 0 },
    uSkyColor: { value: new THREE.Color(0x8ecae6) },
    uSunDir: { value: new THREE.Vector3(0.45, 0.75, 0.35).normalize() },
    uFastMode: { value: 0 },
  };

  const waterGeo = new THREE.PlaneGeometry(WORLD_SIZE * 0.88, 220, 36, 6);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: waterUniforms,
    vertexShader: `
      uniform float uTime;
      uniform float uFastMode;
      varying vec3 vWorldPos;
      void main() {
        vec3 pos = position;
        if (uFastMode < 0.5) {
          float wave = sin(pos.x * 0.16 + uTime * 2.1) * 0.08 + cos(pos.z * 0.24 - uTime * 1.7) * 0.06;
          pos.y += wave;
        }
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFastMode;
      uniform vec3 uSkyColor;
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;

      void main() {
        vec3 deepWater = vec3(0.04, 0.24, 0.38);
        vec3 shallowWater = vec3(0.09, 0.52, 0.64);
        if (uFastMode > 0.5) {
          vec2 p = vWorldPos.xz * 0.14;
          float ripple = sin(p.x * 1.8 + uTime * 1.4) * 0.5 + 0.5;
          vec3 col = mix(deepWater, shallowWater, 0.35 + ripple * 0.25);
          col = mix(col, uSkyColor, 0.28);
          gl_FragColor = vec4(col, 0.84);
          return;
        }
        vec2 p = vWorldPos.xz * 0.18;
        float r1 = sin(p.x * 2.1 + uTime * 1.6) * cos(p.y * 1.9 - uTime * 1.3);
        float r2 = sin((p.x + p.y) * 3.4 - uTime * 2.2);
        vec3 n = normalize(vec3((r1 + r2) * 0.14, 1.0, (r1 - r2) * 0.14));

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 3.0);

        vec3 col = mix(deepWater, shallowWater, 0.45 + 0.25 * r1);
        col = mix(col, uSkyColor, clamp(fresnel * 0.78, 0.12, 0.82));

        vec3 halfDir = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(dot(n, halfDir), 0.0), 72.0);
        col += vec3(1.0, 0.96, 0.85) * spec * 0.9;

        float caustic = smoothstep(0.65, 0.98, abs(r1 * r2 + 0.5));
        col += vec3(0.35, 0.78, 0.88) * caustic * 0.15;

        gl_FragColor = vec4(col, 0.85);
      }
    `,
  });

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(0, WATER_LEVEL, -260);
  waterMesh.visible = mapConfig?.waterEnabled !== false;
  waterMesh.name = 'CrystalRiverWater';

  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  waterMesh.matrixAutoUpdate = false;
  waterMesh.updateMatrix();

  return {
    mesh,
    waterMesh,
    waterUniforms,
    seed,
    getHeightAt,
    getBiomeAt,
    getBiomeLabel,
    isWaterAt,
    dispose: () => {
      geometry.dispose();
      waterGeo.dispose();
      waterMat.dispose();
    },
  };
}
