import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GraphicsQuality, TimeOfDay, WeatherMode } from '../types/game';
import { ENGINE_TUNING_100, getVfxIntensity, setVfxIntensity as storeVfxIntensity } from './UpgradeCatalog100';

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export interface MultiStreamView {
  camera: THREE.PerspectiveCamera;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SkyAndLightingRig {
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  fog: THREE.FogExp2;
  skyMesh: THREE.Mesh;
  skyUniforms: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uTime: { value: number };
    uFastMode: { value: number };
  };
  applyTimeOfDay: (tod: TimeOfDay) => void;
  applyMapTheme: (cfg: {
    skyTop: number;
    skyHorizon: number;
    sunColor: number;
    sunIntensity: number;
    hemiSky: number;
    hemiGround: number;
    fogDensity: number;
  }) => void;
  updateSunTarget: (x: number, z: number) => void;
  setWeather: (mode: WeatherMode) => void;
  getWeather: () => WeatherMode;
  updateAtmosphere: (
    dt: number,
    elapsed: number,
    focusX: number,
    focusY: number,
    focusZ: number,
    onThunder?: () => void,
  ) => void;
}

export interface AdaptivePerfBudget {
  renderScale: number;
  highHeroRigs: number;
  mediumHeroRigs: number;
  shadowInterval: number;
  allowGodRays: boolean;
  particleCapRatio: number;
}

export interface TurboStats {
  enabled: boolean;
  renderScale: number;
  ewmaFrameMs: number;
  shadowInterval: number;
  particleCapRatio: number;
  composerBypassed: boolean;
}

export interface RenderPipeline {
  renderer: THREE.WebGLRenderer;
  composer: EffectComposer | null;
  bloomPass: UnrealBloomPass | null;
  isSoftwareGl: boolean;
  lighting: SkyAndLightingRig;
  setQuality: (quality: GraphicsQuality) => void;
  setTurbo200Fps: (enabled: boolean) => void;
  isTurbo200Fps: () => boolean;
  getTurboStats: () => TurboStats;
  getEwmaFrameMs: () => number;
  setVfxIntensity: (value: number) => void;
  getVfxIntensity: () => number;
  recordFrameMs: (frameMs: number) => void;
  getAdaptiveBudget: () => AdaptivePerfBudget;
  isFastMode: () => boolean;
  getMaxRenderDimension: () => number;
  prepareOfflineSize: (targetW: number, targetH: number, camera: THREE.PerspectiveCamera) => { glW: number; glH: number };
  setOfflineHudOverlayCanvas: (canvas: HTMLCanvasElement | null, dirty?: boolean) => void;
  flushOfflineFrame: (sync?: boolean) => void;
  sampleOfflineFrameHash: () => number;
  checkOfflineGlHealth: () => { lost: boolean; error: number; bufW: number; bufH: number };
  resize: (width: number, height: number, camera: THREE.PerspectiveCamera) => void;
  renderFrame: (scene: THREE.Scene, camera: THREE.PerspectiveCamera) => void;
  renderMultiStreamViews: (scene: THREE.Scene, views: MultiStreamView[]) => void;
  dispose: () => void;
}

const TOD_PRESETS: Record<
  TimeOfDay,
  {
    top: number;
    horizon: number;
    sunColor: number;
    sunIntensity: number;
    sunPos: [number, number, number];
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    fogDensity: number;
    exposure: number;
  }
> = {
  dawn: {
    top: 0x1e2b4f,
    horizon: 0xf49b72,
    sunColor: 0xffb27d,
    sunIntensity: 2.15,
    sunPos: [140, 75, -110],
    hemiSky: 0xffccb0,
    hemiGround: 0x352c3f,
    hemiIntensity: 0.72,
    fogDensity: 0.00072,
    exposure: 1.05,
  },
  day: {
    top: 0x1d4e89,
    horizon: 0x9bd1ef,
    sunColor: 0xfff3db,
    sunIntensity: 2.6,
    sunPos: [110, 175, 85],
    hemiSky: 0xaad8ff,
    hemiGround: 0x3d4834,
    hemiIntensity: 0.85,
    fogDensity: 0.00055,
    exposure: 1.08,
  },
  dusk: {
    top: 0x181736,
    horizon: 0xd96b52,
    sunColor: 0xff854d,
    sunIntensity: 2.05,
    sunPos: [-145, 58, 105],
    hemiSky: 0xf39e7c,
    hemiGround: 0x241d2e,
    hemiIntensity: 0.65,
    fogDensity: 0.0008,
    exposure: 1.02,
  },
  night: {
    top: 0x050914,
    horizon: 0x15233d,
    sunColor: 0x9ec5ff,
    sunIntensity: 1.25,
    sunPos: [-90, 160, -110],
    hemiSky: 0x3b588f,
    hemiGround: 0x10141f,
    hemiIntensity: 0.58,
    fogDensity: 0.00088,
    exposure: 0.98,
  },
};

const WEATHER_PARTICLE_COUNT = 130;

export function createRenderPipeline(
  mount: HTMLElement,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
): RenderPipeline {
  const isSoftwareGl = detectSoftwareWebGL();
  const width = Math.max(1, mount.clientWidth);
  const height = Math.max(1, mount.clientHeight);

  const getTargetDpr = (quality: GraphicsQuality): number => {
    if (isSoftwareGl) return 1;
    const rawDpr = Math.max(1, window.devicePixelRatio || 1);
    if (quality === 'low') return 0.85;
    if (quality === 'medium') return 1.0;
    if (quality === 'high') return Math.min(rawDpr, 1.15);
    if (quality === 'ultra') return Math.min(rawDpr, 1.25);
    return Math.min(rawDpr, 1.5);
  };

  const renderer = new THREE.WebGLRenderer({
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
    stencil: false,
    preserveDrawingBuffer: false,
  });
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  renderer.setPixelRatio(getTargetDpr('high'));
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  mount.appendChild(renderer.domElement);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  pmremGenerator.dispose();

  // Continental Sky Dome
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(TOD_PRESETS.day.top) },
    uHorizonColor: { value: new THREE.Color(TOD_PRESETS.day.horizon) },
    uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
    uSunColor: { value: new THREE.Color(0xfff1d6) },
    uTime: { value: 0 },
    uFastMode: { value: 0 },
  };

  const skyGeo = new THREE.SphereGeometry(4800, 20, 12);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uTime;
      uniform float uFastMode;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.56));

        float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sunAmt, 12.0) * 0.35;
        col += uSunColor * smoothstep(0.9965, 0.9992, sunAmt) * 1.4;

        if (uFastMode < 0.5 && dir.y > 0.04) {
          vec2 cloudUv = dir.xz / (dir.y + 0.18) * 1.6 + vec2(uTime * 0.012, uTime * 0.006);
          float c = noise(cloudUv) * 0.65 + noise(cloudUv * 2.4) * 0.35;
          float cloudMask = smoothstep(0.55, 0.85, c) * smoothstep(0.04, 0.25, dir.y);
          vec3 cloudCol = mix(uHorizonColor * 1.15, vec3(1.0), 0.45);
          col = mix(col, cloudCol, cloudMask * 0.42);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyMesh);

  // Subtle Volumetric God Ray Shafts (3 optimized shafts to minimize overdraw)
  const godRaysGroup = new THREE.Group();
  godRaysGroup.name = 'VolumetricGodRays';
  const rayGeo = new THREE.CylinderGeometry(1.4, 6.2, 68, 8, 1, true);
  const rayMat = new THREE.MeshBasicMaterial({
    color: 0xfff3cc,
    transparent: true,
    opacity: 0.055,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 3; i++) {
    const ray = new THREE.Mesh(rayGeo, rayMat);
    const ang = (i / 3) * Math.PI * 2;
    ray.position.set(Math.cos(ang) * 28, 30, Math.sin(ang) * 28);
    ray.rotation.z = 0.36;
    ray.rotation.x = -0.22;
    godRaysGroup.add(ray);
  }
  scene.add(godRaysGroup);

  // Dynamic Weather Instanced Particles (Rain streaks / Ash embers / Arcane motes)
  const weatherGeo = new THREE.BoxGeometry(0.08, 1.0, 0.08);
  const weatherMat = new THREE.MeshBasicMaterial({
    color: 0xcbd5e1,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const weatherInst = new THREE.InstancedMesh(weatherGeo, weatherMat, WEATHER_PARTICLE_COUNT);
  weatherInst.frustumCulled = false;
  weatherInst.name = 'DynamicWeatherParticles';
  scene.add(weatherInst);

  const weatherSeeds = Array.from({ length: WEATHER_PARTICLE_COUNT }, () => ({
    ox: (Math.random() - 0.5) * 90,
    oy: Math.random() * 34,
    oz: (Math.random() - 0.5) * 90,
    speed: 14 + Math.random() * 14,
    phase: Math.random() * Math.PI * 2,
  }));
  const weatherDummy = new THREE.Object3D();

  const fog = new THREE.FogExp2(TOD_PRESETS.day.horizon, TOD_PRESETS.day.fogDensity);
  scene.fog = fog;
  scene.background = new THREE.Color(TOD_PRESETS.day.horizon);

  const hemiLight = new THREE.HemisphereLight(
    TOD_PRESETS.day.hemiSky,
    TOD_PRESETS.day.hemiGround,
    TOD_PRESETS.day.hemiIntensity,
  );
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(TOD_PRESETS.day.sunColor, TOD_PRESETS.day.sunIntensity);
  sunLight.position.set(...TOD_PRESETS.day.sunPos);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.set(768, 768);
  const d = 40;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.camera.near = 4;
  sunLight.shadow.camera.far = 320;
  sunLight.shadow.bias = -0.0018;
  sunLight.shadow.normalBias = 0.055;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.6);
  rimLight.position.set(-85, 52, -95);
  scene.add(rimLight);

  const sunOffset = new THREE.Vector3(...TOD_PRESETS.day.sunPos);
  let weatherMode: WeatherMode = 'clear';
  let baseSunIntensity = TOD_PRESETS.day.sunIntensity;
  let baseHemiIntensity = TOD_PRESETS.day.hemiIntensity;
  let baseFogDensity = TOD_PRESETS.day.fogDensity;
  let baseHorizonHex = TOD_PRESETS.day.horizon;
  let baseTopHex = TOD_PRESETS.day.top;
  let baseSunColorHex = TOD_PRESETS.day.sunColor;
  let thunderTimer = 4.5;
  let thunderFlash = 0;

  const syncAtmosphereForQuality = (quality: GraphicsQuality) => {
    const isLow = quality === 'low' || isSoftwareGl;
    weatherInst.visible = !isLow;
    godRaysGroup.visible = !isLow && weatherMode !== 'storm';
  };

  const applyWeatherVisuals = () => {
    if (weatherMode === 'clear') {
      skyUniforms.uTopColor.value.setHex(baseTopHex);
      skyUniforms.uHorizonColor.value.setHex(baseHorizonHex);
      skyUniforms.uSunColor.value.setHex(baseSunColorHex);
      fog.color.setHex(baseHorizonHex);
      fog.density = baseFogDensity;
      (scene.background as THREE.Color).setHex(baseHorizonHex);
      sunLight.color.setHex(baseSunColorHex);
      sunLight.intensity = baseSunIntensity;
      hemiLight.intensity = baseHemiIntensity;
      godRaysGroup.visible = currentQuality !== 'low' && !isSoftwareGl;
      rayMat.color.setHex(baseSunColorHex);
      rayMat.opacity = 0.065;
      weatherMat.color.setHex(0xfde68a);
      weatherMat.opacity = 0.34;
    } else if (weatherMode === 'ash') {
      skyUniforms.uTopColor.value.setHex(0x271915);
      skyUniforms.uHorizonColor.value.setHex(0x8c3b20);
      skyUniforms.uSunColor.value.setHex(0xff8c42);
      fog.color.setHex(0x74331d);
      fog.density = Math.max(baseFogDensity, 0.00145);
      (scene.background as THREE.Color).setHex(0x74331d);
      sunLight.color.setHex(0xff9d5c);
      sunLight.intensity = baseSunIntensity * 0.85;
      hemiLight.intensity = baseHemiIntensity * 0.82;
      godRaysGroup.visible = currentQuality !== 'low' && !isSoftwareGl;
      rayMat.color.setHex(0xff8c42);
      rayMat.opacity = 0.045;
      weatherMat.color.setHex(0xff7b39);
      weatherMat.opacity = 0.72;
    } else if (weatherMode === 'storm') {
      skyUniforms.uTopColor.value.setHex(0x0b1220);
      skyUniforms.uHorizonColor.value.setHex(0x29374d);
      skyUniforms.uSunColor.value.setHex(0x94a3b8);
      fog.color.setHex(0x222f42);
      fog.density = Math.max(baseFogDensity, 0.0018);
      (scene.background as THREE.Color).setHex(0x222f42);
      sunLight.color.setHex(0x9ec5ff);
      sunLight.intensity = baseSunIntensity * 0.56;
      hemiLight.intensity = baseHemiIntensity * 0.65;
      godRaysGroup.visible = false;
      weatherMat.color.setHex(0xcbe7ff);
      weatherMat.opacity = 0.62;
    } else {
      // eclipse
      skyUniforms.uTopColor.value.setHex(0x0b0618);
      skyUniforms.uHorizonColor.value.setHex(0x4c1024);
      skyUniforms.uSunColor.value.setHex(0xf43f5e);
      fog.color.setHex(0x310c1c);
      fog.density = Math.max(baseFogDensity, 0.00115);
      (scene.background as THREE.Color).setHex(0x310c1c);
      sunLight.color.setHex(0xfb7185);
      sunLight.intensity = baseSunIntensity * 0.72;
      hemiLight.intensity = baseHemiIntensity * 0.7;
      godRaysGroup.visible = currentQuality !== 'low' && !isSoftwareGl;
      rayMat.color.setHex(0xf43f5e);
      rayMat.opacity = 0.07;
      weatherMat.color.setHex(0xe879f9);
      weatherMat.opacity = 0.56;
    }
  };

  const setWeather = (mode: WeatherMode) => {
    weatherMode = mode;
    thunderFlash = 0;
    applyWeatherVisuals();
  };

  const applyTimeOfDay = (tod: TimeOfDay) => {
    const p = TOD_PRESETS[tod];
    baseTopHex = p.top;
    baseHorizonHex = p.horizon;
    baseSunColorHex = p.sunColor;
    baseSunIntensity = p.sunIntensity;
    baseHemiIntensity = p.hemiIntensity;
    baseFogDensity = p.fogDensity;

    sunOffset.set(...p.sunPos);
    skyUniforms.uSunDir.value.copy(sunOffset).normalize();
    hemiLight.color.setHex(p.hemiSky);
    hemiLight.groundColor.setHex(p.hemiGround);
    renderer.toneMappingExposure = p.exposure;
    applyWeatherVisuals();
  };

  const applyMapTheme = (cfg: {
    skyTop: number;
    skyHorizon: number;
    sunColor: number;
    sunIntensity: number;
    hemiSky: number;
    hemiGround: number;
    fogDensity: number;
  }) => {
    baseTopHex = cfg.skyTop;
    baseHorizonHex = cfg.skyHorizon;
    baseSunColorHex = cfg.sunColor;
    baseSunIntensity = cfg.sunIntensity;
    baseFogDensity = cfg.fogDensity;

    hemiLight.color.setHex(cfg.hemiSky);
    hemiLight.groundColor.setHex(cfg.hemiGround);
    applyWeatherVisuals();
  };

  let lastSunX = Number.NaN;
  let lastSunZ = Number.NaN;
  let lastShadowSunX = Number.NaN;
  let lastShadowSunZ = Number.NaN;
  let shadowPosDirty = true;

  const updateSunTarget = (x: number, z: number) => {
    if (Math.abs(x - lastSunX) < 0.5 && Math.abs(z - lastSunZ) < 0.5) return;
    lastSunX = x;
    lastSunZ = z;
    sunLight.target.position.set(x, 0, z);
    sunLight.position.set(x + sunOffset.x, sunOffset.y, z + sunOffset.z);
    skyMesh.position.set(x, 0, z);
    godRaysGroup.position.set(x, 0, z);
    if (
      Number.isNaN(lastShadowSunX) ||
      Math.abs(x - lastShadowSunX) >= 2.5 ||
      Math.abs(z - lastShadowSunZ) >= 2.5
    ) {
      shadowPosDirty = true;
    }
  };

  const updateAtmosphere = (
    dt: number,
    elapsed: number,
    focusX: number,
    focusY: number,
    focusZ: number,
    onThunder?: () => void,
  ) => {
    // Subtle pulse on volumetric God Rays
    if (godRaysGroup.visible) {
      rayMat.opacity = (weatherMode === 'eclipse' ? 0.065 : 0.055) + Math.sin(elapsed * 0.9) * 0.014;
    }

    // Thunder lightning flash in storm mode
    if (weatherMode === 'storm') {
      thunderTimer -= dt;
      if (thunderTimer <= 0) {
        thunderTimer = 4.2 + Math.random() * 5.8;
        thunderFlash = 0.35;
        onThunder?.();
      }
      if (thunderFlash > 0) {
        thunderFlash = Math.max(0, thunderFlash - dt);
        const pulse = Math.sin((thunderFlash / 0.35) * Math.PI) * 3.2;
        sunLight.intensity = baseSunIntensity * 0.56 + pulse;
        hemiLight.intensity = baseHemiIntensity * 0.65 + pulse * 0.45;
      } else {
        sunLight.intensity = baseSunIntensity * 0.56;
        hemiLight.intensity = baseHemiIntensity * 0.65;
      }
    }

    // Update weather particle field centered around camera/focus (throttled every 4th frame)
    if (!weatherInst.visible) return;
    weatherFrameCounter = (weatherFrameCounter + 1) & 1023;
    if ((weatherFrameCounter & 3) !== 0) return;

    const isRain = weatherMode === 'storm';
    const isAsh = weatherMode === 'ash';
    const baseCount = weatherMode === 'clear' ? 24 : currentQuality === 'medium' ? 54 : WEATHER_PARTICLE_COUNT;
    const count = Math.max(8, Math.round(baseCount * adaptiveBudget.particleCapRatio));
    weatherInst.count = count;

    for (let i = 0; i < count; i++) {
      const s = weatherSeeds[i];
      if (isRain) {
        s.oy -= s.speed * 1.45 * dt * 2;
        s.ox -= 4.2 * dt * 2;
        if (s.oy < 0) s.oy += 34;
        if (s.ox < -45) s.ox += 90;
        weatherDummy.position.set(focusX + s.ox, focusY + s.oy, focusZ + s.oz);
        weatherDummy.rotation.set(0, 0, 0.22);
        weatherDummy.scale.set(0.55, 1.45, 0.55);
      } else if (isAsh) {
        s.oy -= s.speed * 0.24 * dt * 2;
        s.ox += Math.sin(elapsed * 1.5 + s.phase) * 2.2 * dt * 2;
        if (s.oy < 0) s.oy += 32;
        weatherDummy.position.set(focusX + s.ox, focusY + s.oy, focusZ + s.oz);
        weatherDummy.rotation.set(elapsed + s.phase, elapsed * 0.8, 0);
        weatherDummy.scale.set(1.6, 0.16, 1.6);
      } else {
        const bob = Math.sin(elapsed * 1.3 + s.phase) * 0.6;
        weatherDummy.position.set(
          focusX + s.ox * 0.75 + Math.cos(elapsed * 0.5 + s.phase) * 1.2,
          focusY + 1.5 + (s.oy % 16) + bob,
          focusZ + s.oz * 0.75,
        );
        weatherDummy.rotation.set(elapsed + s.phase, elapsed * 0.5, 0);
        weatherDummy.scale.setScalar(weatherMode === 'eclipse' ? 1.5 : 0.9);
      }
      weatherDummy.updateMatrix();
      weatherInst.setMatrixAt(i, weatherDummy.matrix);
    }
    weatherInst.instanceMatrix.needsUpdate = true;
  };

  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  let bloomEnabled = false;
  let offlineBypassComposer = false;
  let currentQuality: GraphicsQuality = 'high';
  let shadowFrameCounter = 0;
  let weatherFrameCounter = 0;

  // Deterministic Preset Budget per GraphicsQuality (safely steps down under sustained GPU overload)
  const adaptiveBudget: AdaptivePerfBudget = {
    renderScale: 1.0,
    highHeroRigs: 14,
    mediumHeroRigs: 10,
    shadowInterval: 10,
    allowGodRays: true,
    particleCapRatio: 1.0,
  };
  let ewmaFrameMs = 8.0;

  const syncBloomStrength = () => {
    if (!bloomPass) return;
    const baseStrength =
      currentQuality === 'cinematic'
        ? ENGINE_TUNING_100.bloomStrength.cinematic
        : currentQuality === 'ultra'
          ? ENGINE_TUNING_100.bloomStrength.ultra
          : ENGINE_TUNING_100.bloomStrength.high;
    bloomPass.strength = baseStrength * getVfxIntensity();
  };

  const ensureComposer = () => {
    if (composer || isSoftwareGl) return;
    const w = Math.max(1, mount.clientWidth);
    const h = Math.max(1, mount.clientHeight);
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(w / 4)), Math.max(1, Math.floor(h / 4))),
      ENGINE_TUNING_100.bloomStrength.initial * getVfxIntensity(),
      ENGINE_TUNING_100.bloomRadius.initial,
      ENGINE_TUNING_100.bloomThreshold.initial,
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
  };

  const setVfxIntensity = (value: number) => {
    storeVfxIntensity(value);
    syncBloomStrength();
  };

  let turbo200Enabled = false;
  let turboRenderScale = 1.0;
  let lastTurboScaleAtMs = 0;
  let lastScissorActive = true;
  let lastViewportW = -1;
  let lastViewportH = -1;
  let lastRenderedW = width;
  let lastRenderedH = height;

  const syncResolution = (w: number, h: number) => {
    offlineBypassComposer = false;
    godRaysGroup.visible = !turbo200Enabled && currentQuality !== 'low' && !isSoftwareGl;
    const safeW = Math.max(1, Math.round(w));
    const safeH = Math.max(1, Math.round(h));
    lastRenderedW = safeW;
    lastRenderedH = safeH;
    const baseDpr = isSoftwareGl ? 1 : getTargetDpr(currentQuality);
    const dpr = turbo200Enabled && !isSoftwareGl ? Math.max(0.68, Math.min(1.0, baseDpr) * turboRenderScale) : baseDpr;
    renderer.setPixelRatio(dpr);
    renderer.setSize(safeW, safeH, false);
    if (composer && !turbo200Enabled) {
      composer.setPixelRatio(dpr);
      composer.setSize(safeW, safeH);
      bloomPass?.resolution.set(Math.max(1, Math.floor(safeW / 4)), Math.max(1, Math.floor(safeH / 4)));
    }
    lastViewportW = -1;
    lastViewportH = -1;
  };

  const applyQualityCapabilities = (quality: GraphicsQuality) => {
    const fast = quality === 'low' || turbo200Enabled;
    const allowEnv = quality !== 'low' && !isSoftwareGl && !turbo200Enabled;
    scene.environment = allowEnv ? envRT.texture : null;
    skyUniforms.uFastMode.value = fast ? 1 : 0;
  };

  const applyTurboGovernorTier = (tier: 0 | 1 | 2) => {
    if (tier === 0) {
      adaptiveBudget.shadowInterval = 18;
      adaptiveBudget.particleCapRatio = 0.62;
      adaptiveBudget.highHeroRigs = 16;
      adaptiveBudget.mediumHeroRigs = 14;
      adaptiveBudget.allowGodRays = false;
    } else if (tier === 1) {
      adaptiveBudget.shadowInterval = 28;
      adaptiveBudget.particleCapRatio = 0.44;
      adaptiveBudget.highHeroRigs = 12;
      adaptiveBudget.mediumHeroRigs = 18;
      adaptiveBudget.allowGodRays = false;
    } else {
      adaptiveBudget.shadowInterval = 42;
      adaptiveBudget.particleCapRatio = 0.30;
      adaptiveBudget.highHeroRigs = 9;
      adaptiveBudget.mediumHeroRigs = 21;
      adaptiveBudget.allowGodRays = false;
    }
    godRaysGroup.visible = false;
  };

  const applyPresetBudget = (quality: GraphicsQuality) => {
    if (quality === 'cinematic') {
      adaptiveBudget.allowGodRays = true;
      adaptiveBudget.particleCapRatio = 0.95;
      adaptiveBudget.shadowInterval = 10;
      adaptiveBudget.highHeroRigs = 16;
      adaptiveBudget.mediumHeroRigs = 8;
    } else if (quality === 'ultra') {
      adaptiveBudget.allowGodRays = true;
      adaptiveBudget.particleCapRatio = 0.9;
      adaptiveBudget.shadowInterval = 14;
      adaptiveBudget.highHeroRigs = 14;
      adaptiveBudget.mediumHeroRigs = 8;
    } else if (quality === 'high') {
      adaptiveBudget.allowGodRays = true;
      adaptiveBudget.particleCapRatio = 0.85;
      adaptiveBudget.shadowInterval = 18;
      adaptiveBudget.highHeroRigs = 12;
      adaptiveBudget.mediumHeroRigs = 8;
    } else if (quality === 'medium') {
      adaptiveBudget.allowGodRays = true;
      adaptiveBudget.particleCapRatio = 0.68;
      adaptiveBudget.shadowInterval = 22;
      adaptiveBudget.highHeroRigs = 10;
      adaptiveBudget.mediumHeroRigs = 8;
    } else {
      adaptiveBudget.allowGodRays = false;
      adaptiveBudget.particleCapRatio = 0.45;
      adaptiveBudget.shadowInterval = 28;
      adaptiveBudget.highHeroRigs = 8;
      adaptiveBudget.mediumHeroRigs = 8;
    }
  };

  const recordFrameMs = (frameMs: number) => {
    if (isSoftwareGl || frameMs <= 0 || frameMs > 250) return;
    ewmaFrameMs = ewmaFrameMs * 0.84 + frameMs * 0.16;

    // Keep the chosen graphics preset 100% locked when Turbo 200 is OFF (no auto Ultra <-> Low flickering)
    if (!turbo200Enabled) return;

    const now = performance.now();

    const canRescale = now - lastTurboScaleAtMs >= 450;

    if (ewmaFrameMs > 5.4) {
      applyTurboGovernorTier(ewmaFrameMs > 8.2 ? 2 : 1);
      if (canRescale && turboRenderScale > 0.68) {
        turboRenderScale = Math.max(0.68, Math.round((turboRenderScale - 0.06) * 100) / 100);
        adaptiveBudget.renderScale = turboRenderScale;
        lastTurboScaleAtMs = now;
        syncResolution(lastRenderedW || mount.clientWidth, lastRenderedH || mount.clientHeight);
      }
    } else if (ewmaFrameMs < 3.6) {
      applyTurboGovernorTier(0);
      if (canRescale && turboRenderScale < 1.0) {
        turboRenderScale = Math.min(1.0, Math.round((turboRenderScale + 0.04) * 100) / 100);
        adaptiveBudget.renderScale = turboRenderScale;
        lastTurboScaleAtMs = now;
        syncResolution(lastRenderedW || mount.clientWidth, lastRenderedH || mount.clientHeight);
      }
    }
  };

  const setTurbo200Fps = (enabled: boolean) => {
    if (turbo200Enabled === enabled) return;
    turbo200Enabled = enabled;
    turboRenderScale = enabled ? 1.0 : 1.0;
    lastTurboScaleAtMs = performance.now();

    if (enabled) {
      // Bypass EffectComposer + UnrealBloomPass + OutputPass; use direct native ACESFilmic framebuffer render
      bloomEnabled = false;
      adaptiveBudget.renderScale = 1.0;
      if (!isSoftwareGl) {
        renderer.shadowMap.enabled = currentQuality !== 'low';
        renderer.shadowMap.type = THREE.PCFShadowMap;
        sunLight.castShadow = currentQuality !== 'low';
        sunLight.shadow.mapSize.set(768, 768);
        if (sunLight.shadow.map) {
          sunLight.shadow.map.dispose();
          sunLight.shadow.map = null;
        }
        renderer.shadowMap.needsUpdate = renderer.shadowMap.enabled;
      }
      applyTurboGovernorTier(0);
      weatherInst.visible = currentQuality !== 'low' && !isSoftwareGl;
      applyQualityCapabilities(currentQuality);
      syncResolution(mount.clientWidth, mount.clientHeight);
      shadowPosDirty = true;
    } else {
      // Restore exact original preset configuration cleanly
      setQuality(currentQuality);
    }
  };

  const isTurbo200Fps = (): boolean => turbo200Enabled;
  const getEwmaFrameMs = (): number => Math.round(ewmaFrameMs * 10) / 10;
  const getTurboStats = (): TurboStats => ({
    enabled: turbo200Enabled,
    renderScale: turboRenderScale,
    ewmaFrameMs: Math.round(ewmaFrameMs * 10) / 10,
    shadowInterval: adaptiveBudget.shadowInterval,
    particleCapRatio: adaptiveBudget.particleCapRatio,
    composerBypassed: turbo200Enabled || !composer || !bloomEnabled || isSoftwareGl,
  });

  const getAdaptiveBudget = (): AdaptivePerfBudget => adaptiveBudget;
  const isFastMode = (): boolean => currentQuality === 'low' || turbo200Enabled;

  const setQuality = (quality: GraphicsQuality) => {
    currentQuality = quality;
    adaptiveBudget.renderScale = 1.0;

    if (isSoftwareGl) {
      renderer.setPixelRatio(1);
      renderer.shadowMap.enabled = false;
      bloomEnabled = false;
      adaptiveBudget.allowGodRays = false;
      adaptiveBudget.particleCapRatio = 0.5;
      adaptiveBudget.highHeroRigs = 10;
      adaptiveBudget.mediumHeroRigs = 12;
      syncAtmosphereForQuality(quality);
      applyQualityCapabilities(quality);
      syncResolution(mount.clientWidth, mount.clientHeight);
      return;
    }

    if (quality === 'cinematic') {
      ensureComposer();
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      bloomEnabled = true;
      applyPresetBudget('cinematic');
      if (bloomPass) {
        bloomPass.radius = ENGINE_TUNING_100.bloomRadius.cinematic;
        bloomPass.threshold = ENGINE_TUNING_100.bloomThreshold.cinematic;
      }
      syncBloomStrength();
    } else if (quality === 'ultra') {
      ensureComposer();
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      bloomEnabled = true;
      applyPresetBudget('ultra');
      if (bloomPass) {
        bloomPass.radius = ENGINE_TUNING_100.bloomRadius.ultra;
        bloomPass.threshold = ENGINE_TUNING_100.bloomThreshold.ultra;
      }
      syncBloomStrength();
    } else if (quality === 'high') {
      ensureComposer();
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(768, 768);
      bloomEnabled = true;
      applyPresetBudget('high');
      if (bloomPass) {
        bloomPass.radius = ENGINE_TUNING_100.bloomRadius.high;
        bloomPass.threshold = ENGINE_TUNING_100.bloomThreshold.high;
      }
      syncBloomStrength();
    } else if (quality === 'medium') {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(768, 768);
      bloomEnabled = false;
      applyPresetBudget('medium');
    } else {
      // Low: fast, clean & rock-steady
      renderer.shadowMap.enabled = false;
      sunLight.castShadow = false;
      bloomEnabled = false;
      applyPresetBudget('low');
    }

    if (turbo200Enabled) {
      bloomEnabled = false;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      sunLight.shadow.mapSize.set(768, 768);
      applyTurboGovernorTier(0);
    }

    if (sunLight.shadow.map) {
      sunLight.shadow.map.dispose();
      sunLight.shadow.map = null;
    }
    renderer.shadowMap.needsUpdate = renderer.shadowMap.enabled;
    shadowPosDirty = true;
    syncAtmosphereForQuality(quality);
    if (turbo200Enabled) godRaysGroup.visible = false;
    applyQualityCapabilities(quality);
    syncResolution(mount.clientWidth, mount.clientHeight);
  };

  const getMaxRenderDimension = (): number => {
    const caps = renderer.capabilities as unknown as {
      maxTextureSize?: number;
      maxRenderbufferSize?: number;
    };
    const gl = renderer.getContext();
    let maxVp = 8192;
    try {
      const vpDims = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array | number[] | null;
      if (vpDims && vpDims[0]) maxVp = Math.min(vpDims[0], vpDims[1] || vpDims[0]);
    } catch {
      // Ignore query errors
    }
    return Math.max(1024, Math.min(caps.maxTextureSize || 8192, caps.maxRenderbufferSize || 8192, maxVp, 8192));
  };

  const prepareOfflineSize = (
    targetW: number,
    targetH: number,
    cam: THREE.PerspectiveCamera,
  ): { glW: number; glH: number } => {
    const maxDim = getMaxRenderDimension() & ~1;
    const fitScale = Math.min(1, maxDim / Math.max(1, targetW), maxDim / Math.max(1, targetH));
    const glW = Math.max(2, Math.round(targetW * fitScale) & ~1);
    const glH = Math.max(2, Math.round(targetH * fitScale) & ~1);
    cam.aspect = glW / Math.max(1, glH);
    cam.updateProjectionMatrix();
    renderer.setRenderTarget(null);
    renderer.setPixelRatio(1);
    renderer.setSize(glW, glH, false);
    // Bypass HalfFloat EffectComposer only for ultra-large render targets (>4K) to prevent VRAM OOM
    offlineBypassComposer = Math.max(glW, glH) >= 5120 || glW * glH >= 16_000_000;
    if (composer) {
      if (!offlineBypassComposer) {
        composer.setPixelRatio(1);
        composer.setSize(glW, glH);
        bloomPass?.resolution.set(
          Math.max(1, Math.min(960, Math.floor(glW / 2))),
          Math.max(1, Math.min(540, Math.floor(glH / 2))),
        );
      } else {
        // Free VRAM held by unused HalfFloat composer/bloom targets during direct rendering
        composer.setPixelRatio(1);
        composer.setSize(16, 16);
        bloomPass?.resolution.set(4, 4);
      }
    }
    if (renderer.shadowMap.enabled) {
      renderer.shadowMap.needsUpdate = true;
      shadowPosDirty = true;
    }
    // Drain stale GL errors prior to the offline export pass
    try {
      const gl = renderer.getContext();
      if (gl && !gl.isContextLost()) {
        for (let e = 0; e < 4 && gl.getError() !== gl.NO_ERROR; e++) {
          // clear error queue
        }
      }
    } catch {
      // Ignore query errors
    }
    lastViewportW = -1;
    lastViewportH = -1;
    return { glW, glH };
  };

  const flushOfflineFrame = (sync = false) => {
    const gl = renderer.getContext();
    if (!gl || gl.isContextLost()) return;
    if (sync) {
      gl.finish();
    } else {
      gl.flush();
    }
  };

  const _probePx = new Uint8Array(16); // 2×2 RGBA patch
  const sampleOfflineFrameHash = (): number => {
    const gl = renderer.getContext();
    if (!gl || gl.isContextLost()) return -1;
    const w = gl.drawingBufferWidth;
    const h = gl.drawingBufferHeight;
    if (w < 4 || h < 4) return -2;
    renderer.setRenderTarget(null);
    let hash = 2166136261 >>> 0;
    const coords: Array<[number, number]> = [
      [Math.floor(w * 0.25), Math.floor(h * 0.25)],
      [Math.floor(w * 0.5), Math.floor(h * 0.5)],
      [Math.floor(w * 0.72), Math.floor(h * 0.62)],
    ];
    for (let c = 0; c < coords.length; c++) {
      const [sx, sy] = coords[c];
      gl.readPixels(sx, sy, 2, 2, gl.RGBA, gl.UNSIGNED_BYTE, _probePx);
      for (let i = 0; i < 16; i++) {
        hash = Math.imul(hash ^ _probePx[i], 16777619) >>> 0;
      }
    }
    return hash;
  };

  const checkOfflineGlHealth = (): { lost: boolean; error: number; bufW: number; bufH: number } => {
    const gl = renderer.getContext();
    if (!gl) return { lost: true, error: -1, bufW: 0, bufH: 0 };
    const lost = gl.isContextLost();
    const error = lost ? 0 : gl.getError();
    return {
      lost,
      error,
      bufW: gl.drawingBufferWidth || 0,
      bufH: gl.drawingBufferHeight || 0,
    };
  };

  const resize = (w: number, h: number, cam: THREE.PerspectiveCamera) => {
    const safeW = Math.max(1, Math.round(w));
    const safeH = Math.max(1, Math.round(h));
    cam.aspect = safeW / safeH;
    cam.updateProjectionMatrix();
    syncResolution(safeW, safeH);
  };

  let offlineHudCanvas: HTMLCanvasElement | null = null;
  let offlineHudTex: THREE.CanvasTexture | null = null;
  let offlineHudGeo: THREE.PlaneGeometry | null = null;
  let offlineHudMat: THREE.MeshBasicMaterial | null = null;
  let offlineHudScene: THREE.Scene | null = null;
  let offlineHudCam: THREE.OrthographicCamera | null = null;

  const setOfflineHudOverlayCanvas = (canvas: HTMLCanvasElement | null, dirty = false) => {
    offlineHudCanvas = canvas;
    if (!canvas) {
      if (offlineHudMat) {
        offlineHudMat.map = null;
      }
      if (offlineHudTex) {
        offlineHudTex.dispose();
        offlineHudTex = null;
      }
      return;
    }
    if (!offlineHudScene) {
      offlineHudGeo = new THREE.PlaneGeometry(2, 2);
      offlineHudMat = new THREE.MeshBasicMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });
      const quad = new THREE.Mesh(offlineHudGeo, offlineHudMat);
      quad.frustumCulled = false;
      offlineHudScene = new THREE.Scene();
      offlineHudScene.add(quad);
      offlineHudCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    }
    if (!offlineHudTex || offlineHudTex.image !== canvas) {
      offlineHudTex?.dispose();
      offlineHudTex = new THREE.CanvasTexture(canvas);
      const isNativeHud = canvas.width >= renderer.domElement.width;
      offlineHudTex.minFilter = THREE.LinearFilter;
      offlineHudTex.magFilter = isNativeHud ? THREE.NearestFilter : THREE.LinearFilter;
      offlineHudTex.generateMipmaps = false;
      offlineHudTex.colorSpace = THREE.SRGBColorSpace;
      if (offlineHudMat) {
        offlineHudMat.map = offlineHudTex;
        offlineHudMat.needsUpdate = true;
      }
      offlineHudTex.needsUpdate = true;
    } else if (dirty) {
      offlineHudTex.needsUpdate = true;
    }
  };

  const drawOfflineHudQuad = () => {
    if (!offlineHudCanvas || !offlineHudScene || !offlineHudCam || !offlineHudMat?.map) return;
    const prevAutoClear = renderer.autoClear;
    renderer.setRenderTarget(null);
    renderer.autoClear = false;
    renderer.render(offlineHudScene, offlineHudCam);
    renderer.autoClear = prevAutoClear;
  };

  const _tmpSize = new THREE.Vector2();
  const renderFrame = (sc: THREE.Scene, cam: THREE.PerspectiveCamera) => {
    if (renderer.shadowMap.enabled) {
      shadowFrameCounter++;
      const interval = offlineBypassComposer
        ? Math.max(8, adaptiveBudget.shadowInterval * 2)
        : adaptiveBudget.shadowInterval;
      if (shadowFrameCounter % interval === 0 && (shadowPosDirty || shadowFrameCounter % (interval * 4) === 0)) {
        renderer.shadowMap.needsUpdate = true;
        shadowPosDirty = false;
        lastShadowSunX = lastSunX;
        lastShadowSunZ = lastSunZ;
      }
    }
    if (lastScissorActive) {
      renderer.setScissorTest(false);
      lastScissorActive = false;
    }
    const size = renderer.getSize(_tmpSize);
    if (size.x !== lastViewportW || size.y !== lastViewportH) {
      renderer.setViewport(0, 0, size.x, size.y);
      lastViewportW = size.x;
      lastViewportH = size.y;
    }
    if (!turbo200Enabled && composer && bloomEnabled && !isSoftwareGl && !offlineBypassComposer) {
      composer.render();
    } else {
      renderer.autoClear = true;
      renderer.setRenderTarget(null);
      renderer.render(sc, cam);
    }
    drawOfflineHudQuad();
  };

  const renderMultiStreamViews = (sc: THREE.Scene, views: MultiStreamView[]) => {
    // Update shadow map ONCE before rendering all 10 viewports instead of per-viewport
    if (renderer.shadowMap.enabled) {
      shadowFrameCounter++;
      const shadowStride = Math.max(6, adaptiveBudget.shadowInterval);
      if (shadowFrameCounter % shadowStride === 0) {
        renderer.shadowMap.needsUpdate = true;
        shadowPosDirty = false;
        lastShadowSunX = lastSunX;
        lastShadowSunZ = lastSunZ;
      }
    }
    const prevAutoClear = renderer.autoClear;
    renderer.setScissorTest(false);
    const size = renderer.getSize(_tmpSize);
    renderer.setViewport(0, 0, size.x, size.y);
    renderer.clear(true, true, true);
    renderer.autoClear = false;
    renderer.setScissorTest(true);
    lastScissorActive = true;
    for (let i = 0; i < views.length; i++) {
      const v = views[i];
      if (v.width <= 0 || v.height <= 0) continue;
      renderer.setViewport(v.x, v.y, v.width, v.height);
      renderer.setScissor(v.x, v.y, v.width, v.height);
      skyMesh.position.set(v.camera.position.x, 0, v.camera.position.z);
      renderer.clearDepth();
      renderer.render(sc, v.camera);
    }
    renderer.autoClear = prevAutoClear;
    renderer.setScissorTest(false);
    lastScissorActive = false;
    lastViewportW = -1;
    lastViewportH = -1;
    if (offlineHudCanvas) {
      renderer.setViewport(0, 0, size.x, size.y);
      drawOfflineHudQuad();
    }
  };

  const dispose = () => {
    setOfflineHudOverlayCanvas(null);
    offlineHudGeo?.dispose();
    offlineHudMat?.dispose();
    skyGeo.dispose();
    skyMat.dispose();
    rayGeo.dispose();
    rayMat.dispose();
    weatherGeo.dispose();
    weatherMat.dispose();
    weatherInst.dispose();
    envRT.dispose();
    composer?.dispose();
    renderer.dispose();
    if (renderer.domElement.parentElement === mount) {
      mount.removeChild(renderer.domElement);
    }
  };

  return {
    renderer,
    composer,
    bloomPass,
    isSoftwareGl,
    lighting: {
      sunLight,
      hemiLight,
      rimLight,
      fog,
      skyMesh,
      skyUniforms,
      applyTimeOfDay,
      applyMapTheme,
      updateSunTarget,
      setWeather,
      getWeather: () => weatherMode,
      updateAtmosphere,
    },
    setQuality,
    setTurbo200Fps,
    isTurbo200Fps,
    getTurboStats,
    getEwmaFrameMs,
    setVfxIntensity,
    getVfxIntensity,
    recordFrameMs,
    getAdaptiveBudget,
    isFastMode,
    getMaxRenderDimension,
    prepareOfflineSize,
    setOfflineHudOverlayCanvas,
    flushOfflineFrame,
    sampleOfflineFrameHash,
    checkOfflineGlHealth,
    resize,
    renderFrame,
    renderMultiStreamViews,
    dispose,
  };
}
