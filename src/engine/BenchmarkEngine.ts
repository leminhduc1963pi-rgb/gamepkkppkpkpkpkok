import * as THREE from 'three';
import { applyHitPhysics, createRagdollState, resolveFighterCollisions } from './CombatPhysics';
import { FighterRuntime } from './CombatSystem';
import { CrowdInstancer } from './CrowdInstancer';
import { SolidObstacle } from './environment';
import { RenderPipeline } from './renderer';
import { SpatialHashGrid } from './SpatialHashGrid';
import { TerrainSystem } from './terrain';
import { VfxSystem } from './vfx';

export type BenchmarkScenarioId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

export interface BenchmarkScenarioSpec {
  id: BenchmarkScenarioId;
  nameVi: string;
  descriptionVi: string;
  heroCount: number;
  bossCount: number;
  massAoE: boolean;
  physicsStress: boolean;
}

export interface BenchmarkResult {
  id: BenchmarkScenarioId;
  nameVi: string;
  heroCount: number;
  bossCount: number;
  samples: number;
  avgFps: number;
  onePercentLowFps: number;
  avgFrameMs: number;
  minFrameMs: number;
  maxFrameMs: number;
  ramMb: number | null;
  vramEstimateMb: number;
  drawCalls: number;
  triangles: number;
  activeSkeletons: number;
  collisionPairs: number;
  activeParticles: number;
  isSoftwareGl: boolean;
  gpuNote: string;
  durationMs: number;
  passed: boolean;
}

export const BENCHMARK_SCENARIOS: BenchmarkScenarioSpec[] = [
  {
    id: 'A',
    nameVi: 'Kịch Bản A · 100 Nhân Vật Chiến Đấu',
    descriptionVi: '100 chiến binh instanced giao chiến đồng thời qua SpatialHashGrid',
    heroCount: 100,
    bossCount: 0,
    massAoE: false,
    physicsStress: false,
  },
  {
    id: 'B',
    nameVi: 'Kịch Bản B · 500 Nhân Vật Chiến Đấu',
    descriptionVi: '500 chiến binh hỗn chiến quy mô đại quân',
    heroCount: 500,
    bossCount: 0,
    massAoE: false,
    physicsStress: false,
  },
  {
    id: 'C',
    nameVi: 'Kịch Bản C · 1.000 Nhân Vật Chiến Đấu',
    descriptionVi: '1.000 chiến binh GPU InstancedMesh cùng lúc',
    heroCount: 1000,
    bossCount: 0,
    massAoE: false,
    physicsStress: false,
  },
  {
    id: 'D',
    nameVi: 'Kịch Bản D · 100 Boss + 500 Nhân Vật',
    descriptionVi: '100 Boss hữu cơ + 500 chiến binh đồng thời',
    heroCount: 500,
    bossCount: 100,
    massAoE: false,
    physicsStress: false,
  },
  {
    id: 'E',
    nameVi: 'Kịch Bản E · 1.000 Boss + 1.000 Nhân Vật',
    descriptionVi: 'Cực hạn tải nặng: 1.000 Boss + 1.000 chiến binh (2.000 đơn vị GPU Instanced)',
    heroCount: 1000,
    bossCount: 1000,
    massAoE: false,
    physicsStress: false,
  },
  {
    id: 'F',
    nameVi: 'Kịch Bản F · Bão Kỹ Năng Diện Rộng AoE',
    descriptionVi: '400 Tướng + 60 Boss kết hợp đồng loạt Chiêu AoE, Sóng Nổ & Tác Động Môi Trường',
    heroCount: 400,
    bossCount: 60,
    massAoE: true,
    physicsStress: false,
  },
  {
    id: 'G',
    nameVi: 'Kịch Bản G · Tốc Độ Cao + Ragdoll + Va Chạm',
    descriptionVi: 'Kiểm thử áp lực CombatPhysics, Active Ragdoll, Wall Bounce & Spatial Hash O(1)',
    heroCount: 300,
    bossCount: 40,
    massAoE: false,
    physicsStress: true,
  },
];

export interface BenchmarkEngineContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  pipeline: RenderPipeline;
  vfx: VfxSystem;
  crowd: CrowdInstancer;
  fighters: FighterRuntime[];
  getTerrain: () => TerrainSystem;
  getObstacles: () => SolidObstacle[];
  getPlayerPos: () => THREE.Vector3;
  onEnvImpact?: (x: number, y: number, z: number, strength: number) => void;
}

export class BenchmarkEngine {
  private readonly testGrid = new SpatialHashGrid<FighterRuntime>(8);
  private running = false;

  constructor(private readonly ctx: BenchmarkEngineContext) {}

  public isRunning(): boolean {
    return this.running;
  }

  public async runScenario(id: BenchmarkScenarioId): Promise<BenchmarkResult> {
    const spec = BENCHMARK_SCENARIOS.find((s) => s.id === id) || BENCHMARK_SCENARIOS[0];
    this.running = true;

    const pPos = this.ctx.getPlayerPos();
    const terrain = this.ctx.getTerrain();
    const frameTimes: number[] = [];
    let lastDrawCalls = 0;
    let lastTriangles = 0;
    let totalCollisionPairs = 0;
    let peakParticles = 0;

    // Preserve active simulation state
    const origHeroVisible = this.ctx.crowd.getActiveCounts();

    const startWall = performance.now();
    try {
      this.ctx.crowd.configureCrowd({
        heroCount: spec.heroCount,
        bossCount: spec.bossCount,
        centerX: pPos.x,
        centerZ: pPos.z,
        radius: spec.id === 'E' ? 88 : 56,
      });

      const sampleCount = this.ctx.pipeline.isSoftwareGl ? 10 : 18;
      const tmpDir = new THREE.Vector3(1, 0, 0);

      for (let f = 0; f < sampleCount; f++) {
        const t0 = performance.now();
        const elapsed = t0 * 0.001;

        const crowdStats = this.ctx.crowd.step(0.016, elapsed, pPos.x, pPos.z);
        totalCollisionPairs += crowdStats.collisionPairs;

        // Spatial hash fighter collision pass
        const fighterPairs = resolveFighterCollisions(this.ctx.fighters, this.testGrid);
        totalCollisionPairs += fighterPairs;

        if (spec.massAoE && f % 3 === 0) {
          const ang = (f / sampleCount) * Math.PI * 2;
          const ax = pPos.x + Math.cos(ang) * 18;
          const az = pPos.z + Math.sin(ang) * 18;
          const ay = terrain.getHeightAt(ax, az);
          this.ctx.crowd.triggerMassAoE(ax, ay, az, 16);
          this.ctx.vfx.spawnEnvironmentShock(ax, ay, az, 9, f % 2 === 0 ? 'fire' : 'ice', terrain.isWaterAt(ax, az));
          this.ctx.onEnvImpact?.(ax, ay, az, 1.4);
        }

        if (spec.physicsStress) {
          const bossRagdollProbe = createRagdollState();
          for (let i = 0; i < Math.min(8, this.ctx.fighters.length); i++) {
            const ft = this.ctx.fighters[i];
            if (ft.dead) continue;
            tmpDir.set(Math.cos(f + i), 0, Math.sin(f + i)).normalize();
            applyHitPhysics(bossRagdollProbe, {
              attackerPos: pPos,
              attackerWeapon: 'greatsword',
              victimPos: ft.pos,
              victimYaw: ft.yaw,
              victimGrounded: ft.grounded,
              victimVelY: ft.velY,
              victimRadius: ft.radius,
              knockDir: tmpDir,
              rawKnockForce: 8.2,
              effect: f % 4 === 0 ? 'airborne' : 'none',
              element: f % 2 === 0 ? 'lightning' : 'fire',
              isCrit: true,
              immortalScale: 1.0,
            });
          }
        }

        this.ctx.vfx.update(0.016, this.ctx.camera.position, elapsed);
        this.ctx.pipeline.renderFrame(this.ctx.scene, this.ctx.camera);

        const t1 = performance.now();
        frameTimes.push(Math.max(0.25, t1 - t0));

        lastDrawCalls = this.ctx.pipeline.renderer.info.render.calls;
        lastTriangles = this.ctx.pipeline.renderer.info.render.triangles;
        peakParticles = Math.max(peakParticles, this.ctx.vfx.getActiveParticleCount());

        // Yield once every few frames so UI stays responsive
        if (f % 3 === 2) {
          await new Promise<void>((resolve) => setTimeout(resolve, 0));
        }
      }

      const avgFrameMs = frameTimes.reduce((a, b) => a + b, 0) / Math.max(1, frameTimes.length);
      const sortedDesc = [...frameTimes].sort((a, b) => b - a);
      const p99Ms = sortedDesc[0] || avgFrameMs;
      const minFrameMs = Math.min(...frameTimes);
      const maxFrameMs = Math.max(...frameTimes);

      const memInfo = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      const ramMb = memInfo ? Math.round(memInfo.usedJSHeapSize / (1024 * 1024)) : null;
      const glMem = this.ctx.pipeline.renderer.info.memory;
      const vramEstimateMb = Number((glMem.geometries * 0.18 + glMem.textures * 1.4).toFixed(1));

      const isSoftwareGl = this.ctx.pipeline.isSoftwareGl;
      const gpuNote = isSoftwareGl
        ? 'Software WebGL (SwiftShader/CPU rasterizer) — số liệu đo thực tế bị giới hạn bởi CPU rasterizer.'
        : 'Hardware GPU WebGL2 — đo trực tiếp trên GPU thực tế của trình duyệt.';

      return {
        id: spec.id,
        nameVi: spec.nameVi,
        heroCount: spec.heroCount,
        bossCount: spec.bossCount,
        samples: frameTimes.length,
        avgFps: Math.round((1000 / avgFrameMs) * 10) / 10,
        onePercentLowFps: Math.round((1000 / p99Ms) * 10) / 10,
        avgFrameMs: Math.round(avgFrameMs * 100) / 100,
        minFrameMs: Math.round(minFrameMs * 100) / 100,
        maxFrameMs: Math.round(maxFrameMs * 100) / 100,
        ramMb,
        vramEstimateMb,
        drawCalls: lastDrawCalls,
        triangles: lastTriangles,
        activeSkeletons: this.ctx.fighters.length,
        collisionPairs: Math.round(totalCollisionPairs / Math.max(1, frameTimes.length)),
        activeParticles: peakParticles,
        isSoftwareGl,
        gpuNote,
        durationMs: Math.round(performance.now() - startWall),
        passed: frameTimes.length > 0 && lastDrawCalls > 0,
      };
    } finally {
      if (origHeroVisible.heroes === 0 && origHeroVisible.bosses === 0) {
        this.ctx.crowd.clear();
      }
      this.running = false;
    }
  }

  public async runAll(onProgress?: (res: BenchmarkResult) => void): Promise<BenchmarkResult[]> {
    const out: BenchmarkResult[] = [];
    for (const spec of BENCHMARK_SCENARIOS) {
      const res = await this.runScenario(spec.id);
      out.push(res);
      onProgress?.(res);
    }
    return out;
  }
}
