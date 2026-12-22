import * as THREE from 'three';

/**
 * O(1) High-Performance Memory Buffer & Bulk Transform Engine for Three.js.
 * Inspired by high-throughput Luau O(1) memory buffer patterns (zero GC allocation per frame,
 * contiguous Float32Array coordinate storage, and bulk matrix updates).
 */
export class O1MemoryBuffer {
  private readonly positions: Float32Array;
  private readonly velocities: Float32Array;
  private readonly phases: Float32Array;
  private readonly count: number;

  constructor(count: number) {
    this.count = count;
    this.positions = new Float32Array(count * 3); // x, y, z per entity
    this.velocities = new Float32Array(count * 3); // vx, vy, vz per entity
    this.phases = new Float32Array(count);
  }

  public writePosition(index: number, x: number, y: number, z: number) {
    const i = (index - 1) * 3;
    this.positions[i] = x;
    this.positions[i + 1] = y;
    this.positions[i + 2] = z;
  }

  public readPosition(index: number): [number, number, number] {
    const i = (index - 1) * 3;
    return [this.positions[i], this.positions[i + 1], this.positions[i + 2]];
  }

  public writeVelocity(index: number, vx: number, vy: number, vz: number) {
    const i = (index - 1) * 3;
    this.velocities[i] = vx;
    this.velocities[i + 1] = vy;
    this.velocities[i + 2] = vz;
  }

  public setPhase(index: number, phase: number) {
    this.phases[index - 1] = phase;
  }

  public updateBulk(
    dt: number,
    elapsed: number,
    renderDistance: number,
    camX: number,
    camZ: number,
    instancedMesh: THREE.InstancedMesh,
    dummy: THREE.Object3D,
  ) {
    const n = this.count;
    const pos = this.positions;
    const vel = this.velocities;
    const phases = this.phases;

    for (let i = 0; i < n; i++) {
      const idx3 = i * 3;
      const x = pos[idx3];
      let y = pos[idx3 + 1];
      const z = pos[idx3 + 2];

      // O(1) Sine wave oscillation + velocity drift
      const newY = Math.sin(elapsed * 3.0 + phases[i]) * 4.5;
      pos[idx3 + 1] = newY;

      // Distance culling check against camera
      const dx = x - camX;
      const dz = z - camZ;
      const distSq = dx * dx + dz * dz;

      if (distSq <= renderDistance * renderDistance) {
        dummy.position.set(x, newY, z);
        dummy.scale.setScalar(1.0);
      } else {
        // Frustum / distance culling: teleport far offscreen
        dummy.position.set(0, 100000, 0);
        dummy.scale.setScalar(0.001);
      }
      dummy.updateMatrix();
      instancedMesh.setMatrixAt(i, dummy.matrix);
    }
    instancedMesh.instanceMatrix.needsUpdate = true;
    instancedMesh.instanceMatrix.clearUpdateRanges();
    instancedMesh.instanceMatrix.addUpdateRange(0, n * 16);
  }
}
