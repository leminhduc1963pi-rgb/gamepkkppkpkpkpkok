import * as THREE from 'three';
import { SkillDefinition, SkillRegistry, SkillVfxQualityTier } from './SkillCore';
import { TerrainSystem } from './terrain';
import { ENGINE_TUNING_100, getVfxIntensity } from './UpgradeCatalog100';
import { VfxSystem } from './vfx';

export type UltimateStageIndex = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

interface EnergyCoreSlot {
  mesh: THREE.Mesh;
  uniforms: {
    uTime: { value: number };
    uProgress: { value: number };
    uSingularity: { value: number };
    uCoreColor: { value: THREE.Color };
    uEdgeColor: { value: THREE.Color };
  };
  active: boolean;
  life: number;
  maxLife: number;
  maxRadius: number;
}

interface OrbitalArcSlot {
  group: THREE.Group;
  rings: THREE.Mesh[];
  mats: THREE.MeshBasicMaterial[];
  active: boolean;
  life: number;
  maxLife: number;
  radius: number;
  spinSpeed: number;
}

interface PlasmaBeamSlot {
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
  width: number;
}

interface ActiveNineStageSequence {
  active: boolean;
  skill: SkillDefinition;
  casterPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  yaw: number;
  scale: number;
  elapsed: number;
  duration: number;
  currentStage: UltimateStageIndex;
  onStageEvent?: (stage: UltimateStageIndex, skill: SkillDefinition, targetPos: THREE.Vector3) => void;
}

const MAX_ENERGY_CORES = 10;
const MAX_ORBITAL_ARCS = 12;
const MAX_PLASMA_BEAMS = 10;
const MAX_SEQUENCES = 8;

const QUALITY_MULTIPLIER: Record<SkillVfxQualityTier, number> = {
  low: 0.38,
  medium: 0.65,
  high: 1.0,
  ultra: 1.28,
  cinematic: 1.55,
};

export class SkillVFXBudgetManager {
  public quality: SkillVfxQualityTier = 'high';
  private adaptiveScale = 1.0;
  private secondaryLayersOn = true;

  public setQuality(q: SkillVfxQualityTier) {
    this.quality = q;
    this.secondaryLayersOn = q !== 'low';
  }

  public updateFpsSample(fps: number) {
    if (fps <= 0) return;
    if (fps < 75) {
      this.adaptiveScale = Math.max(0.35, this.adaptiveScale - 0.14);
    } else if (fps > 95) {
      this.adaptiveScale = Math.min(1.0, this.adaptiveScale + 0.06);
    }
    if (this.adaptiveScale < 0.45) this.secondaryLayersOn = false;
    else if (this.adaptiveScale > 0.68) this.secondaryLayersOn = true;
  }

  public getEffectiveScale(): number {
    return QUALITY_MULTIPLIER[this.quality] * this.adaptiveScale;
  }

  public scaledCount(base: number): number {
    return Math.max(4, Math.round(base * this.getEffectiveScale()));
  }

  public allowSecondaryLayers(): boolean {
    return this.quality !== 'low' && this.secondaryLayersOn;
  }
}

export class SkillVFXManager {
  public readonly group = new THREE.Group();
  public readonly budget = new SkillVFXBudgetManager();

  private readonly cores: EnergyCoreSlot[] = [];
  private readonly orbitals: OrbitalArcSlot[] = [];
  private readonly beams: PlasmaBeamSlot[] = [];
  private readonly sequences: ActiveNineStageSequence[] = [];
  private stageAudioCb?: (stage: UltimateStageIndex, skill: SkillDefinition, targetPos: THREE.Vector3) => void;

  private readonly geosToDispose: THREE.BufferGeometry[] = [];
  private readonly matsToDispose: THREE.Material[] = [];

  private readonly _startVec = new THREE.Vector3();
  private readonly _endVec = new THREE.Vector3();
  private readonly _dirVec = new THREE.Vector3();
  private readonly _midVec = new THREE.Vector3();
  private readonly _upVec = new THREE.Vector3(0, 1, 0);
  private readonly _quat = new THREE.Quaternion();

  constructor(
    private readonly vfx: VfxSystem,
    private terrain: TerrainSystem,
  ) {
    this.group.name = 'SkillVFXManagerGroup';
    this.initPools();
  }

  public setTerrain(terrain: TerrainSystem) {
    this.terrain = terrain;
  }

  public setStageAudioCallback(
    cb: (stage: UltimateStageIndex, skill: SkillDefinition, targetPos: THREE.Vector3) => void,
  ) {
    this.stageAudioCb = cb;
  }

  private initPools() {
    // 1. Custom GLSL Energy Core & Black Hole Singularity Pool
    const coreGeo = new THREE.SphereGeometry(1, 24, 18);
    this.geosToDispose.push(coreGeo);

    for (let i = 0; i < MAX_ENERGY_CORES; i++) {
      const uniforms = {
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uSingularity: { value: 0 },
        uCoreColor: { value: new THREE.Color(0xffffff) },
        uEdgeColor: { value: new THREE.Color(0x38bdf8) },
      };
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms,
        vertexShader: `
          uniform float uTime;
          uniform float uSingularity;
          varying vec3 vNormalDir;
          varying vec3 vViewDir;
          varying vec3 vLocal;
          void main() {
            vLocal = position;
            float pulse = 1.0 + sin(uTime * 14.0 + position.y * 5.0) * (0.06 + uSingularity * 0.05);
            vec3 displaced = position * pulse;
            vec4 wp = modelMatrix * vec4(displaced, 1.0);
            vNormalDir = normalize(mat3(modelMatrix) * normal);
            vViewDir = normalize(cameraPosition - wp.xyz);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uProgress;
          uniform float uSingularity;
          uniform vec3 uCoreColor;
          uniform vec3 uEdgeColor;
          varying vec3 vNormalDir;
          varying vec3 vViewDir;
          varying vec3 vLocal;
          void main() {
            float ndotv = clamp(abs(dot(normalize(vNormalDir), normalize(vViewDir))), 0.0, 1.0);
            float fresnel = pow(1.0 - ndotv, 2.0);
            float swirl = sin(vLocal.x * 9.0 + vLocal.z * 9.0 + uTime * 11.0) * 0.5 + 0.5;
            float fade = sin(clamp(uProgress, 0.0, 1.0) * 3.14159);
            vec3 plasmaCol = mix(uCoreColor, uEdgeColor, clamp(fresnel * 1.15 + swirl * 0.25, 0.0, 1.0));
            // Black hole mode darkens center while keeping glowing event horizon rim (calibrated to prevent bloom blowout)
            vec3 finalCol = mix(plasmaCol * ${ENGINE_TUNING_100.vfxHdr.energyCoreGain.toFixed(2)}, uEdgeColor * fresnel * ${ENGINE_TUNING_100.vfxHdr.singularityGain.toFixed(2)}, uSingularity * (1.0 - fresnel));
            float alpha = clamp((0.46 + fresnel * 0.45) * fade, 0.0, ${ENGINE_TUNING_100.vfxHdr.energyCoreMaxAlpha.toFixed(2)});
            gl_FragColor = vec4(finalCol, alpha);
          }
        `,
      });
      this.matsToDispose.push(mat);
      const mesh = new THREE.Mesh(coreGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.cores.push({
        mesh,
        uniforms,
        active: false,
        life: 0,
        maxLife: 1.0,
        maxRadius: 2.8,
      });
    }

    // 2. 3D Gyroscopic Orbital Energy Arcs Pool
    const arcGeo = new THREE.TorusGeometry(1, 0.045, 6, 36);
    this.geosToDispose.push(arcGeo);

    for (let i = 0; i < MAX_ORBITAL_ARCS; i++) {
      const grp = new THREE.Group();
      const rings: THREE.Mesh[] = [];
      const mats: THREE.MeshBasicMaterial[] = [];
      for (let r = 0; r < 3; r++) {
        const mat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: ENGINE_TUNING_100.vfxHdr.orbitalOpacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        this.matsToDispose.push(mat);
        const ring = new THREE.Mesh(arcGeo, mat);
        ring.rotation.set(r * 0.95, r * 1.1, r * 0.45);
        ring.scale.setScalar(1.0 + r * 0.22);
        grp.add(ring);
        rings.push(ring);
        mats.push(mat);
      }
      grp.visible = false;
      this.group.add(grp);
      this.orbitals.push({
        group: grp,
        rings,
        mats,
        active: false,
        life: 0,
        maxLife: 1.1,
        radius: 3.0,
        spinSpeed: 5.5,
      });
    }

    // 3. Volumetric Plasma Beam Cannon Pool
    const beamOuterGeo = new THREE.CylinderGeometry(0.45, 0.65, 1, 12, 1, true);
    const beamCoreGeo = new THREE.CylinderGeometry(0.16, 0.22, 1, 8);
    this.geosToDispose.push(beamOuterGeo, beamCoreGeo);

    for (let i = 0; i < MAX_PLASMA_BEAMS; i++) {
      const uniforms = {
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uColor: { value: new THREE.Color(0x38bdf8) },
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
            float wave = sin(vUv.y * 18.0 - uTime * 28.0) * 0.5 + 0.5;
            float spiral = sin(vUv.x * 12.56 + vUv.y * 10.0 - uTime * 18.0) * 0.5 + 0.5;
            float fade = 1.0 - smoothstep(0.55, 1.0, uProgress);
            float alpha = clamp((0.36 + wave * 0.28 + spiral * 0.2) * fade, 0.0, 0.78);
            gl_FragColor = vec4(mix(uColor, vec3(1.0), wave * ${ENGINE_TUNING_100.vfxHdr.plasmaBeamWhiteMix.toFixed(2)}) * ${ENGINE_TUNING_100.vfxHdr.plasmaBeamGain.toFixed(2)}, alpha);
          }
        `,
      });
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: ENGINE_TUNING_100.vfxHdr.plasmaBeamCoreOpacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.matsToDispose.push(outerMat, coreMat);

      const grp = new THREE.Group();
      const outerMesh = new THREE.Mesh(beamOuterGeo, outerMat);
      const coreMesh = new THREE.Mesh(beamCoreGeo, coreMat);
      grp.add(outerMesh, coreMesh);
      grp.visible = false;
      this.group.add(grp);

      this.beams.push({
        group: grp,
        outerMat,
        coreMat,
        uniforms,
        active: false,
        life: 0,
        maxLife: 0.48,
        width: 1.0,
      });
    }

    // 4. 9-Stage Ultimate Sequence Slots
    for (let i = 0; i < MAX_SEQUENCES; i++) {
      this.sequences.push({
        active: false,
        skill: null as unknown as SkillDefinition,
        casterPos: new THREE.Vector3(),
        targetPos: new THREE.Vector3(),
        yaw: 0,
        scale: 1,
        elapsed: 0,
        duration: 2.2,
        currentStage: 1,
      });
    }
  }

  public spawnEnergyCore(
    x: number,
    y: number,
    z: number,
    coreHex: number,
    edgeHex: number,
    maxRadius = 2.8,
    duration = 0.85,
    isSingularity = false,
  ) {
    let slot = this.cores.find((c) => !c.active);
    if (!slot) slot = this.cores[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = duration;
    slot.maxRadius = maxRadius;
    slot.uniforms.uSingularity.value = isSingularity ? 1.0 : 0.0;
    slot.uniforms.uCoreColor.value.setHex(coreHex);
    slot.uniforms.uEdgeColor.value.setHex(edgeHex);
    slot.uniforms.uProgress.value = 0;
    slot.mesh.position.set(x, y + 1.2, z);
    slot.mesh.scale.setScalar(0.25);
    slot.mesh.visible = true;
  }

  public spawnOrbitalArcs(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    accentHex: number,
    radius = 3.2,
    duration = 1.1,
    spinSpeed = 5.5,
  ) {
    let slot = this.orbitals.find((o) => !o.active);
    if (!slot) slot = this.orbitals[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = duration;
    slot.radius = radius;
    slot.spinSpeed = spinSpeed;
    for (let r = 0; r < slot.mats.length; r++) {
      slot.mats[r].color.setHex(r === 1 ? accentHex : colorHex);
      slot.mats[r].opacity = ENGINE_TUNING_100.vfxHdr.orbitalOpacity;
    }
    slot.group.position.set(x, y + 1.35, z);
    slot.group.scale.setScalar(radius * 0.45);
    slot.group.visible = true;
  }

  public spawnPlasmaBeam(
    sx: number,
    sy: number,
    sz: number,
    tx: number,
    ty: number,
    tz: number,
    colorHex: number,
    width = 1.2,
    duration = 0.45,
  ) {
    let slot = this.beams.find((b) => !b.active);
    if (!slot) slot = this.beams[0];
    this._startVec.set(sx, sy, sz);
    this._endVec.set(tx, ty, tz);
    this._dirVec.subVectors(this._endVec, this._startVec);
    const len = Math.max(0.5, this._dirVec.length());
    this._dirVec.normalize();
    this._midVec.addVectors(this._startVec, this._endVec).multiplyScalar(0.5);
    this._quat.setFromUnitVectors(this._upVec, this._dirVec);

    slot.active = true;
    slot.life = 0;
    slot.maxLife = duration;
    slot.width = width;
    slot.uniforms.uColor.value.setHex(colorHex);
    slot.uniforms.uProgress.value = 0;
    slot.coreMat.opacity = ENGINE_TUNING_100.vfxHdr.plasmaBeamCoreOpacity;
    slot.group.position.copy(this._midVec);
    slot.group.quaternion.copy(this._quat);
    slot.group.scale.set(width, len, width);
    slot.group.visible = true;
  }

  /**
   * Stage 1–3 Cast & Charging Windup VFX (triggered right when casting starts)
   */
  public triggerCastWindup(
    skill: SkillDefinition,
    casterPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    yaw: number,
  ) {
    const { vfx, combat } = skill;
    const radScale = SkillRegistry.getLevelRadiusScale(skill.skillId);
    const r = combat.hitboxRadius * radScale;

    this.vfx.spawnMagicCircle(casterPos.x, casterPos.y, casterPos.z, vfx.edgeColorHex, Math.max(2.4, r * 0.55), 0.9);
    this.vfx.spawnChargeInward(
      casterPos.x,
      casterPos.y,
      casterPos.z,
      vfx.coreColorHex,
      this.budget.scaledCount(vfx.isNineStageUltimate ? 28 : 14),
      2.6,
    );

    if (vfx.hasOrbitalArcs && this.budget.allowSecondaryLayers()) {
      this.spawnOrbitalArcs(
        casterPos.x,
        casterPos.y,
        casterPos.z,
        vfx.edgeColorHex,
        vfx.accentColorHex,
        Math.max(2.0, r * 0.42),
        Math.max(0.65, combat.castTime + 0.35),
        7.0,
      );
    }

    if (vfx.isNineStageUltimate) {
      // Launch 9-stage cinematic timeline
      this.startNineStageUltimate(skill, casterPos, targetPos, yaw, radScale);
    } else if (vfx.hasEnergyCore && this.budget.allowSecondaryLayers()) {
      this.spawnEnergyCore(
        casterPos.x + Math.sin(yaw) * 1.1,
        casterPos.y + 0.4,
        casterPos.z + Math.cos(yaw) * 1.1,
        vfx.coreColorHex,
        vfx.edgeColorHex,
        1.65,
        Math.max(0.45, combat.castTime + 0.25),
        vfx.shaderType === 'black_hole',
      );
    }
  }

  public startNineStageUltimate(
    skill: SkillDefinition,
    casterPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    yaw: number,
    scale: number,
    onStageEvent?: (stage: UltimateStageIndex, skill: SkillDefinition, targetPos: THREE.Vector3) => void,
  ) {
    let seq = this.sequences.find((s) => !s.active);
    if (!seq) seq = this.sequences[0];
    seq.active = true;
    seq.skill = skill;
    seq.casterPos.copy(casterPos);
    seq.targetPos.copy(targetPos);
    seq.yaw = yaw;
    seq.scale = scale;
    seq.elapsed = 0;
    seq.duration = Math.max(1.85, skill.vfx.durationSec);
    seq.currentStage = 1;
    seq.onStageEvent = onStageEvent;

    // STAGE 1: CASTING
    this.vfx.spawnTelegraph(
      targetPos.x,
      this.terrain.getHeightAt(targetPos.x, targetPos.z),
      targetPos.z,
      skill.combat.hitboxRadius * scale,
      seq.duration * 0.55,
      skill.vfx.edgeColorHex,
    );
    seq.onStageEvent?.(1, skill, targetPos);
    this.stageAudioCb?.(1, skill, targetPos);
  }

  /**
   * Main Skill Impact VFX Dispatch — distinct multi-layer choreography per pattern!
   */
  public triggerSkillImpactVFX(
    skill: SkillDefinition,
    casterPos: THREE.Vector3,
    impactPos: THREE.Vector3,
    yaw: number,
  ) {
    const { vfx, combat } = skill;
    const radScale = SkillRegistry.getLevelRadiusScale(skill.skillId);
    const radius = combat.hitboxRadius * radScale;
    const coreCol = vfx.coreColorHex;
    const edgeCol = vfx.edgeColorHex;
    const accCol = vfx.accentColorHex;
    const pCount = this.budget.scaledCount(vfx.particleCount);
    const secondary = this.budget.allowSecondaryLayers();
    const nearWater = this.terrain.isWaterAt(impactPos.x, impactPos.z);

    if (radius >= 4.2 || vfx.hasGroundCrack || nearWater) {
      this.vfx.spawnEnvironmentShock(impactPos.x, impactPos.y, impactPos.z, radius, skill.element, nearWater);
    }

    switch (vfx.pattern) {
      case 'pierce_thrust': {
        this.spawnPlasmaBeam(
          casterPos.x,
          casterPos.y + 1.25,
          casterPos.z,
          impactPos.x + Math.sin(yaw) * 2.5,
          impactPos.y + 1.25,
          impactPos.z + Math.cos(yaw) * 2.5,
          edgeCol,
          0.95,
          0.32,
        );
        this.vfx.spawnSlashArc(casterPos.x, casterPos.y, casterPos.z, yaw, 0, coreCol, 1.1, 3.6, 22, 0.34);
        this.vfx.spawnShockwave(impactPos.x, impactPos.y, impactPos.z, edgeCol, 0.35, radius * 1.1, 0.36);
        this.vfx.spawnBurst(impactPos.x, impactPos.y + 1.1, impactPos.z, coreCol, pCount, 8.5, 1.0);
        break;
      }

      case 'crescent_slash': {
        this.vfx.spawnSlashArc(casterPos.x, casterPos.y, casterPos.z, yaw, -0.35, edgeCol, 1.4, Math.max(4.0, radius * 1.2), 18, 0.42);
        if (secondary) {
          this.vfx.spawnSlashArc(casterPos.x, casterPos.y + 0.3, casterPos.z, yaw, 0.48, coreCol, 1.2, Math.max(3.6, radius), 20, 0.36);
        }
        this.vfx.spawnBurst(impactPos.x, impactPos.y + 1.1, impactPos.z, accCol, pCount, 7.5, 0.95);
        this.vfx.spawnShockwave(impactPos.x, impactPos.y, impactPos.z, edgeCol, 0.4, radius * 1.1, 0.38);
        break;
      }

      case 'plasma_beam': {
        this.spawnPlasmaBeam(
          casterPos.x,
          casterPos.y + 1.35,
          casterPos.z,
          impactPos.x,
          impactPos.y + 1.25,
          impactPos.z,
          edgeCol,
          Math.max(1.2, radius * 0.25),
          0.48,
        );
        this.spawnEnergyCore(impactPos.x, impactPos.y, impactPos.z, coreCol, edgeCol, radius * 0.55, 0.52);
        this.vfx.spawnShockwave(impactPos.x, impactPos.y, impactPos.z, edgeCol, 0.4, radius * 1.15, 0.42);
        this.vfx.spawnBurst(impactPos.x, impactPos.y + 1.2, impactPos.z, coreCol, pCount, 9.0, 1.1);
        break;
      }

      case 'lightning_spear': {
        this.vfx.spawnMagicCircle(impactPos.x, impactPos.y, impactPos.z, edgeCol, radius * 1.1, 0.95);
        this.vfx.spawnLightningBolt(impactPos.x, impactPos.y, impactPos.z, edgeCol);
        this.vfx.spawnLightningBolt(impactPos.x + 1.2, impactPos.y, impactPos.z - 0.9, coreCol);
        if (secondary) {
          this.vfx.spawnLightningBolt(impactPos.x - 1.1, impactPos.y, impactPos.z + 1.0, accCol);
          this.spawnOrbitalArcs(impactPos.x, impactPos.y, impactPos.z, edgeCol, coreCol, radius * 0.55, 0.72, 9.5);
        }
        this.vfx.spawnChiExplosion(impactPos.x, impactPos.y, impactPos.z, edgeCol, radius);
        break;
      }

      case 'meteor_drop': {
        this.vfx.spawnMagicCircle(impactPos.x, impactPos.y, impactPos.z, edgeCol, radius * 1.2, 1.2);
        const count = Math.min(6, Math.max(3, Math.round(radius * 0.55)));
        for (let i = 0; i < count; i++) {
          const ox = i === 0 ? 0 : (Math.random() - 0.5) * radius * 1.2;
          const oz = i === 0 ? 0 : (Math.random() - 0.5) * radius * 1.2;
          this.vfx.spawnMeteor(impactPos.x + ox, impactPos.y, impactPos.z + oz, edgeCol, false);
        }
        this.vfx.spawnGroundCrack(impactPos.x, impactPos.y, impactPos.z, radius * 0.92, true);
        this.vfx.spawnDebrisDust(impactPos.x, impactPos.y, impactPos.z, radius * 0.75, this.budget.scaledCount(12));
        this.vfx.spawnChiExplosion(impactPos.x, impactPos.y, impactPos.z, edgeCol, radius);
        break;
      }

      case 'fire_tornado':
      case 'ice_storm': {
        this.vfx.spawnVortex(impactPos.x, impactPos.y, impactPos.z, edgeCol, Math.max(3.4, radius * 0.65), 12.5, 1.35);
        this.vfx.spawnMagicCircle(impactPos.x, impactPos.y, impactPos.z, accCol, radius, 1.2);
        if (secondary) {
          this.vfx.spawnElementalPillar(impactPos.x, impactPos.y, impactPos.z, edgeCol, radius * 0.28, 15, 0.95);
        }
        this.vfx.spawnBurst(impactPos.x, impactPos.y + 1.5, impactPos.z, coreCol, pCount, 8.5, 1.15, -3);
        break;
      }

      case 'dragon_breath': {
        this.vfx.spawnSkyDragon(casterPos.x, casterPos.y, casterPos.z, impactPos.x, impactPos.y, impactPos.z, edgeCol, false);
        this.vfx.spawnMagicCircle(impactPos.x, impactPos.y, impactPos.z, accCol, radius * 1.1, 1.15);
        this.vfx.spawnGroundCrack(impactPos.x, impactPos.y, impactPos.z, radius * 0.78, skill.element === 'fire');
        this.vfx.spawnBurst(impactPos.x, impactPos.y + 1.2, impactPos.z, coreCol, pCount, 9.0, 1.15);
        break;
      }

      case 'phoenix_rebirth': {
        this.vfx.spawnSkyDragon(casterPos.x, casterPos.y, casterPos.z, impactPos.x, impactPos.y, impactPos.z, edgeCol, true);
        this.vfx.spawnElementalPillar(impactPos.x, impactPos.y, impactPos.z, edgeCol, 1.8, 16, 1.0);
        this.vfx.spawnEnergyDome(impactPos.x, impactPos.y, impactPos.z, accCol, radius * 0.9, 0.68);
        break;
      }

      case 'black_hole_devour': {
        this.spawnEnergyCore(impactPos.x, impactPos.y + 0.5, impactPos.z, coreCol, edgeCol, radius * 0.45, 1.25, true);
        this.vfx.spawnVortex(impactPos.x, impactPos.y, impactPos.z, accCol, radius * 0.75, 11, 1.3);
        this.vfx.spawnTimeFreezeDome(impactPos.x, impactPos.y, impactPos.z, radius * 0.9);
        this.vfx.spawnGroundCrack(impactPos.x, impactPos.y, impactPos.z, radius * 0.85, false);
        break;
      }

      case 'cosmic_explosion': {
        this.spawnEnergyCore(impactPos.x, impactPos.y + 0.6, impactPos.z, coreCol, edgeCol, radius * 0.68, 1.1, false);
        this.vfx.spawnEnergyDome(impactPos.x, impactPos.y, impactPos.z, edgeCol, radius * 1.12, 0.78);
        if (secondary) {
          this.spawnOrbitalArcs(impactPos.x, impactPos.y, impactPos.z, accCol, coreCol, radius * 0.72, 1.15, 7.5);
          this.vfx.spawnSpiralStreams(casterPos.x, casterPos.y, casterPos.z, impactPos.x, impactPos.y, impactPos.z, edgeCol, accCol, 2.2, 1.6);
        }
        this.vfx.spawnChiExplosion(impactPos.x, impactPos.y, impactPos.z, edgeCol, radius);
        this.vfx.spawnGroundCrack(impactPos.x, impactPos.y, impactPos.z, radius * 0.95, false);
        break;
      }

      case 'sword_rain': {
        this.vfx.spawnMagicCircle(impactPos.x, impactPos.y, impactPos.z, edgeCol, radius * 1.1, 1.25);
        this.vfx.spawnOrbitingSwordVolley(impactPos.x, impactPos.y, impactPos.z, edgeCol, Math.min(8, Math.max(4, Math.round(radius * 0.75))), Math.max(2.8, radius * 0.62));
        this.vfx.spawnGroundCrack(impactPos.x, impactPos.y, impactPos.z, radius * 0.85, false);
        break;
      }

      case 'energy_dome': {
        this.vfx.spawnEnergyDome(impactPos.x, impactPos.y, impactPos.z, edgeCol, Math.max(3.5, radius), 0.75);
        if (secondary) {
          this.spawnOrbitalArcs(impactPos.x, impactPos.y, impactPos.z, coreCol, edgeCol, radius * 0.65, 0.9, 6.2);
        }
        this.vfx.spawnShockwave(impactPos.x, impactPos.y, impactPos.z, coreCol, 0.5, radius * 1.2, 0.5);
        break;
      }

      case 'orbital_arcs': {
        this.spawnOrbitalArcs(impactPos.x, impactPos.y, impactPos.z, edgeCol, accCol, Math.max(2.6, radius * 0.65), 1.15, 8.2);
        this.vfx.spawnSpiralStreams(casterPos.x, casterPos.y, casterPos.z, impactPos.x, impactPos.y, impactPos.z, edgeCol, accCol, 1.8, 1.35);
        this.vfx.spawnOrbitingSwordVolley(impactPos.x, impactPos.y, impactPos.z, edgeCol, 5, Math.max(2.4, radius * 0.52));
        this.vfx.spawnMagicCircle(impactPos.x, impactPos.y, impactPos.z, edgeCol, radius, 1.0);
        this.vfx.spawnChiExplosion(impactPos.x, impactPos.y, impactPos.z, edgeCol, radius * 0.85);
        break;
      }

      case 'time_crystal': {
        this.vfx.spawnTimeFreezeDome(impactPos.x, impactPos.y, impactPos.z, radius);
        this.vfx.spawnMagicCircle(impactPos.x, impactPos.y, impactPos.z, edgeCol, radius, 1.35);
        if (secondary) {
          this.spawnOrbitalArcs(impactPos.x, impactPos.y, impactPos.z, coreCol, edgeCol, radius * 0.5, 1.2, 3.2);
        }
        break;
      }

      case 'void_rift': {
        this.vfx.spawnVortex(impactPos.x, impactPos.y, impactPos.z, edgeCol, Math.max(2.0, radius * 0.45), 9, 0.85);
        this.vfx.spawnShockwave(impactPos.x, impactPos.y, impactPos.z, accCol, 0.4, radius * 1.1, 0.45);
        this.vfx.spawnBurst(impactPos.x, impactPos.y + 1.0, impactPos.z, edgeCol, pCount, 7.2, 1.0);
        break;
      }

      case 'avatar_transform':
      case 'qi_meridian': {
        this.spawnEnergyCore(casterPos.x, casterPos.y + 0.3, casterPos.z, coreCol, edgeCol, 2.4, 0.95);
        this.vfx.spawnElementalPillar(casterPos.x, casterPos.y, casterPos.z, edgeCol, 2.2, 18, 1.05);
        this.vfx.spawnEnergyDome(casterPos.x, casterPos.y, casterPos.z, edgeCol, radius * 0.95, 0.72);
        if (secondary) {
          this.spawnOrbitalArcs(casterPos.x, casterPos.y, casterPos.z, edgeCol, accCol, 3.2, 1.35, 7.5);
        }
        this.vfx.spawnGroundCrack(casterPos.x, casterPos.y, casterPos.z, radius * 0.8, skill.element === 'fire');
        break;
      }

      case 'spirit_summon': {
        this.vfx.spawnMagicCircle(impactPos.x, impactPos.y, impactPos.z, edgeCol, radius * 1.05, 1.15);
        this.vfx.spawnElementalPillar(impactPos.x, impactPos.y, impactPos.z, edgeCol, 1.4, 13, 0.85);
        this.vfx.spawnBurst(impactPos.x, impactPos.y + 1.2, impactPos.z, coreCol, pCount, 6.8, 1.0);
        break;
      }

      default: {
        // shockwave_nova & fallback
        this.vfx.spawnMagicCircle(impactPos.x, impactPos.y, impactPos.z, edgeCol, radius, 1.0);
        this.vfx.spawnChiExplosion(impactPos.x, impactPos.y, impactPos.z, edgeCol, radius);
        if (vfx.hasGroundCrack) {
          this.vfx.spawnGroundCrack(impactPos.x, impactPos.y, impactPos.z, radius * 0.82, skill.element === 'fire' || skill.element === 'earth');
        }
        if (vfx.hasDebris) {
          this.vfx.spawnDebrisDust(impactPos.x, impactPos.y, impactPos.z, radius * 0.65, this.budget.scaledCount(10));
        }
        break;
      }
    }
  }

  public update(dt: number, elapsed: number) {
    const vfxScale = getVfxIntensity();

    // 1. Update Energy Core & Singularity shaders
    for (let i = 0; i < MAX_ENERGY_CORES; i++) {
      const c = this.cores[i];
      if (!c.active) continue;
      c.life += dt;
      const t = c.life / c.maxLife;
      if (t >= 1) {
        c.active = false;
        c.mesh.visible = false;
      } else {
        c.uniforms.uTime.value = elapsed;
        c.uniforms.uProgress.value = t;
        const grow = t < 0.45 ? t / 0.45 : 1 + (t - 0.45) * 0.35;
        c.mesh.scale.setScalar(Math.max(0.2, c.maxRadius * grow));
      }
    }

    // 2. Update 3D Gyroscopic Orbital Energy Arcs
    for (let i = 0; i < MAX_ORBITAL_ARCS; i++) {
      const o = this.orbitals[i];
      if (!o.active) continue;
      o.life += dt;
      const t = o.life / o.maxLife;
      if (t >= 1) {
        o.active = false;
        o.group.visible = false;
      } else {
        o.group.rotation.y += dt * o.spinSpeed * 1.25;
        o.group.rotation.x += dt * o.spinSpeed * 0.55;
        o.group.rotation.z += dt * o.spinSpeed * 0.35;
        for (let r = 0; r < o.rings.length; r++) {
          o.rings[r].rotation.z += dt * (r % 2 === 0 ? 5.6 : -6.8);
          o.mats[r].opacity = (1 - Math.max(0, (t - 0.55) / 0.45)) * ENGINE_TUNING_100.vfxHdr.orbitalOpacity * vfxScale;
        }
        const sc = THREE.MathUtils.lerp(o.radius * 0.45, o.radius, Math.min(1, t * 2.8));
        o.group.scale.setScalar(sc);
      }
    }

    // 3. Update Volumetric Plasma Beams
    for (let i = 0; i < MAX_PLASMA_BEAMS; i++) {
      const b = this.beams[i];
      if (!b.active) continue;
      b.life += dt;
      const t = b.life / b.maxLife;
      if (t >= 1) {
        b.active = false;
        b.group.visible = false;
      } else {
        b.uniforms.uTime.value = elapsed;
        b.uniforms.uProgress.value = t;
        b.coreMat.opacity = (1 - t) * ENGINE_TUNING_100.vfxHdr.plasmaBeamCoreOpacity * vfxScale;
      }
    }

    // 4. Advance 9-Stage Ultimate Timelines
    for (let i = 0; i < MAX_SEQUENCES; i++) {
      const seq = this.sequences[i];
      if (!seq.active) continue;
      seq.elapsed += dt;
      const p = Math.min(1, seq.elapsed / seq.duration);
      const { skill, casterPos, targetPos, scale } = seq;
      const { vfx, combat } = skill;
      const rad = combat.hitboxRadius * scale;
      const ty = this.terrain.getHeightAt(targetPos.x, targetPos.z);

      // Stage progression milestones (1..9)
      if (seq.currentStage < 2 && p >= 0.14) {
        seq.currentStage = 2; // CHARGING
        this.vfx.spawnChargeInward(casterPos.x, casterPos.y, casterPos.z, vfx.coreColorHex, this.budget.scaledCount(26), 3.4);
        seq.onStageEvent?.(2, skill, targetPos);
        this.stageAudioCb?.(2, skill, casterPos);
      }
      if (seq.currentStage < 3 && p >= 0.28) {
        seq.currentStage = 3; // FORMATION
        this.spawnEnergyCore(
          targetPos.x,
          ty + 1.8,
          targetPos.z,
          vfx.coreColorHex,
          vfx.edgeColorHex,
          rad * 0.42,
          seq.duration * 0.55,
          vfx.shaderType === 'black_hole',
        );
        if (this.budget.allowSecondaryLayers()) {
          this.spawnOrbitalArcs(targetPos.x, ty, targetPos.z, vfx.edgeColorHex, vfx.accentColorHex, rad * 0.58, seq.duration * 0.6, 8.0);
        }
        seq.onStageEvent?.(3, skill, targetPos);
      }
      if (seq.currentStage < 4 && p >= 0.42) {
        seq.currentStage = 4; // RELEASE
        this.spawnPlasmaBeam(
          casterPos.x,
          casterPos.y + 1.4,
          casterPos.z,
          targetPos.x,
          ty + 1.8,
          targetPos.z,
          vfx.edgeColorHex,
          1.75,
          0.45,
        );
        seq.onStageEvent?.(4, skill, targetPos);
        this.stageAudioCb?.(4, skill, targetPos);
      }
      if (seq.currentStage < 5 && p >= 0.54) {
        seq.currentStage = 5; // IMPACT
        this.vfx.spawnBurst(targetPos.x, ty + 1.5, targetPos.z, vfx.coreColorHex, this.budget.scaledCount(36), 12.5, 1.35);
        seq.onStageEvent?.(5, skill, targetPos);
        this.stageAudioCb?.(5, skill, targetPos);
      }
      if (seq.currentStage < 6 && p >= 0.64) {
        seq.currentStage = 6; // EXPLOSION (Multi-layer)
        this.vfx.spawnElementalPillar(targetPos.x, ty, targetPos.z, vfx.edgeColorHex, 2.5, 22, 1.05);
        this.vfx.spawnGroundCrack(targetPos.x, ty, targetPos.z, rad * 0.96, skill.element === 'fire' || skill.element === 'earth');
        seq.onStageEvent?.(6, skill, targetPos);
        this.stageAudioCb?.(6, skill, targetPos);
      }
      if (seq.currentStage < 7 && p >= 0.74) {
        seq.currentStage = 7; // SHOCKWAVE
        this.vfx.spawnEnergyDome(targetPos.x, ty, targetPos.z, vfx.edgeColorHex, rad * 1.18, 0.78);
        this.vfx.spawnShockwave(targetPos.x, ty, targetPos.z, vfx.coreColorHex, 0.6, rad * 1.35, 0.58);
        this.vfx.spawnEnvironmentShock(targetPos.x, ty, targetPos.z, rad, skill.element, this.terrain.isWaterAt(targetPos.x, targetPos.z));
        seq.onStageEvent?.(7, skill, targetPos);
        this.stageAudioCb?.(7, skill, targetPos);
      }
      if (seq.currentStage < 8 && p >= 0.86) {
        seq.currentStage = 8; // AFTERMATH
        this.vfx.spawnBurst(targetPos.x, ty + 0.8, targetPos.z, vfx.accentColorHex, this.budget.scaledCount(18), 5.5, 0.9, 2.2);
        seq.onStageEvent?.(8, skill, targetPos);
        this.stageAudioCb?.(8, skill, targetPos);
      }
      if (p >= 1.0) {
        seq.currentStage = 9; // RECOVERY
        seq.active = false;
        seq.onStageEvent?.(9, skill, targetPos);
      }
    }
  }

  public dispose() {
    this.geosToDispose.forEach((g) => g.dispose());
    this.matsToDispose.forEach((m) => m.dispose());
  }
}
