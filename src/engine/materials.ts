import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';

export interface MaterialLibrary {
  terrain: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  darkStone: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  foliage: THREE.MeshStandardMaterial;
  grassBlade: THREE.MeshLambertMaterial;
  goldTrim: THREE.MeshStandardMaterial;
  crystal: THREE.MeshStandardMaterial;
  runeGlow: THREE.MeshStandardMaterial;
  emberCore: THREE.MeshStandardMaterial;
  windShaderUniforms: {
    uTime: { value: number };
    uShockOrigin: { value: THREE.Vector3 };
    uShockStrength: { value: number };
    uWindEnabled: { value: number };
  };
  setShaderDetail: (highDetail: boolean) => void;
  dispose: () => void;
}

export function createMaterialLibrary(
  textures: ProceduralTextureSet,
  _isSoftwareGl: boolean,
): MaterialLibrary {
  const windShaderUniforms = {
    uTime: { value: 0 },
    uShockOrigin: { value: new THREE.Vector3() },
    uShockStrength: { value: 0 },
    uWindEnabled: { value: 1 },
  };

  const terrain = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: textures.grassAlbedo,
    roughness: 0.92,
    metalness: 0.02,
  });

  const stone = new THREE.MeshStandardMaterial({
    color: 0x9aa4b2,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.08,
    roughness: 0.84,
    metalness: 0.06,
  });

  const darkStone = new THREE.MeshStandardMaterial({
    color: 0x3b404c,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.12,
    roughness: 0.74,
    metalness: 0.16,
  });

  const wood = new THREE.MeshStandardMaterial({
    color: 0x6b472d,
    map: textures.barkAlbedo,
    roughness: 0.85,
    metalness: 0.02,
  });

  const bark = new THREE.MeshStandardMaterial({
    color: 0x5c402c,
    map: textures.barkAlbedo,
    roughness: 0.92,
    metalness: 0.02,
  });

  const foliage = new THREE.MeshStandardMaterial({
    color: 0xffffff, // Tinted per instance via InstancedMesh.setColorAt
    roughness: 0.8,
    metalness: 0.0,
    flatShading: true,
  });
  foliage.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windShaderUniforms.uTime;
    shader.uniforms.uShockOrigin = windShaderUniforms.uShockOrigin;
    shader.uniforms.uShockStrength = windShaderUniforms.uShockStrength;
    shader.uniforms.uWindEnabled = windShaderUniforms.uWindEnabled;
    shader.vertexShader =
      'uniform float uTime;\nuniform vec3 uShockOrigin;\nuniform float uShockStrength;\nuniform float uWindEnabled;\n' +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      if (uWindEnabled > 0.5) {
        vec3 fSeed = vec3(0.0);
        #ifdef USE_INSTANCING
          fSeed = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #endif
        float fHeight = clamp((position.y - 2.0) * 0.15, 0.0, 1.0);
        transformed.x += sin(uTime * 1.4 + fSeed.x * 0.2) * fHeight * 0.16;
        if (uShockStrength > 0.01) {
          vec2 toLeaf = fSeed.xz - uShockOrigin.xz;
          float dist = length(toLeaf);
          float falloff = exp(-dist * 0.055) * uShockStrength;
          vec2 pushDir = dist > 0.1 ? toLeaf / dist : vec2(1.0, 0.0);
          transformed.x += pushDir.x * falloff * fHeight * 0.9;
          transformed.z += pushDir.y * falloff * fHeight * 0.9;
        }
      }
      `,
    );
  };

  // Fast MeshLambertMaterial wind-swaying grass blades (eliminates costly PBR GGX/IBL per blade!)
  const grassBlade = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
  });
  grassBlade.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windShaderUniforms.uTime;
    shader.uniforms.uShockOrigin = windShaderUniforms.uShockOrigin;
    shader.uniforms.uShockStrength = windShaderUniforms.uShockStrength;
    shader.uniforms.uWindEnabled = windShaderUniforms.uWindEnabled;
    shader.vertexShader =
      'uniform float uTime;\nuniform vec3 uShockOrigin;\nuniform float uShockStrength;\nuniform float uWindEnabled;\n' +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      if (uWindEnabled > 0.5) {
        float swayFactor = clamp(position.y, 0.0, 1.0);
        vec3 worldSeed = vec3(0.0);
        #ifdef USE_INSTANCING
          worldSeed = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #endif
        float wave = sin(uTime * 2.2 + worldSeed.x * 0.35 + worldSeed.z * 0.28);
        transformed.x += wave * swayFactor * swayFactor * 0.22;
        transformed.z += cos(uTime * 1.7 + worldSeed.z * 0.4) * swayFactor * 0.12;
        if (uShockStrength > 0.01) {
          vec2 toBlade = worldSeed.xz - uShockOrigin.xz;
          float d = length(toBlade);
          float impulse = exp(-d * 0.07) * uShockStrength;
          vec2 dir = d > 0.05 ? toBlade / d : vec2(1.0, 0.0);
          transformed.x += dir.x * impulse * swayFactor * 0.65;
          transformed.z += dir.y * impulse * swayFactor * 0.65;
        }
      }
      `,
    );
  };

  const goldTrim = new THREE.MeshStandardMaterial({
    color: 0xf5b942,
    map: textures.metalAlbedo,
    roughnessMap: textures.metalRoughness,
    metalness: 0.9,
    roughness: 0.24,
  });

  const crystal = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.15,
    metalness: 0.25,
    roughness: 0.12,
    transparent: true,
    opacity: 0.8,
  });

  const runeGlow = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x38bdf8,
    emissiveMap: textures.runeEmissive,
    emissiveIntensity: 2.0,
    roughness: 0.35,
    metalness: 0.3,
  });

  const emberCore = new THREE.MeshStandardMaterial({
    color: 0xff6b2b,
    emissive: 0xff4500,
    emissiveIntensity: 2.4,
    roughness: 0.3,
    metalness: 0.2,
  });

  const setShaderDetail = (highDetail: boolean) => {
    const nextBump = highDetail ? textures.stoneBump : null;
    if (stone.bumpMap !== nextBump) {
      stone.bumpMap = nextBump;
      stone.needsUpdate = true;
    }
    if (darkStone.bumpMap !== nextBump) {
      darkStone.bumpMap = nextBump;
      darkStone.needsUpdate = true;
    }
  };

  const allMaterials = [
    terrain,
    stone,
    darkStone,
    wood,
    bark,
    foliage,
    grassBlade,
    goldTrim,
    crystal,
    runeGlow,
    emberCore,
  ];

  return {
    terrain,
    stone,
    darkStone,
    wood,
    bark,
    foliage,
    grassBlade,
    goldTrim,
    crystal,
    runeGlow,
    emberCore,
    windShaderUniforms,
    setShaderDetail,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
    },
  };
}
