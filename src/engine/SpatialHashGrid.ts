export interface SpatialEntry<T = unknown> {
  id: string;
  x: number;
  z: number;
  radius: number;
  item: T;
}

/**
 * O(1) Spatial Hash Grid for high-density combat, proximity queries, and collision detection.
 * Uses integer cell keys and preallocated bucket arrays to minimize GC pressure at 1,000+ units.
 */
export class SpatialHashGrid<T = unknown> {
  private readonly cellSize: number;
  private readonly invCellSize: number;
  private readonly buckets = new Map<number, SpatialEntry<T>[]>();
  private readonly activeKeys: number[] = [];
  private readonly entryPool: SpatialEntry<T>[] = [];
  private entryCursor = 0;

  constructor(cellSize = 10) {
    this.cellSize = Math.max(2, cellSize);
    this.invCellSize = 1 / this.cellSize;
  }

  private hashCell(cx: number, cz: number): number {
    // Pack two signed 15-bit cell coords into a single 31-bit safe integer key
    const px = (cx + 16384) & 0x7fff;
    const pz = (cz + 16384) & 0x7fff;
    return (px << 15) | pz;
  }

  public clear(): void {
    for (let i = 0; i < this.activeKeys.length; i++) {
      const bucket = this.buckets.get(this.activeKeys[i]);
      if (bucket) bucket.length = 0;
    }
    this.activeKeys.length = 0;
    this.entryCursor = 0;
  }

  public insert(id: string, x: number, z: number, radius: number, item: T): void {
    const cx = Math.floor(x * this.invCellSize);
    const cz = Math.floor(z * this.invCellSize);
    const key = this.hashCell(cx, cz);

    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = [];
      this.buckets.set(key, bucket);
    }
    if (bucket.length === 0) {
      this.activeKeys.push(key);
    }

    let entry = this.entryPool[this.entryCursor];
    if (!entry) {
      entry = { id, x, z, radius, item };
      this.entryPool.push(entry);
    } else {
      entry.id = id;
      entry.x = x;
      entry.z = z;
      entry.radius = radius;
      entry.item = item;
    }
    this.entryCursor++;
    bucket.push(entry);
  }

  public queryRadius(x: number, z: number, radius: number, out: SpatialEntry<T>[] = []): SpatialEntry<T>[] {
    out.length = 0;
    const minCx = Math.floor((x - radius) * this.invCellSize);
    const maxCx = Math.floor((x + radius) * this.invCellSize);
    const minCz = Math.floor((z - radius) * this.invCellSize);
    const maxCz = Math.floor((z + radius) * this.invCellSize);
    const rSqBase = radius;

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const bucket = this.buckets.get(this.hashCell(cx, cz));
        if (!bucket || bucket.length === 0) continue;
        for (let i = 0; i < bucket.length; i++) {
          const e = bucket[i];
          const dx = e.x - x;
          const dz = e.z - z;
          const rSum = rSqBase + e.radius;
          if (dx * dx + dz * dz <= rSum * rSum) {
            out.push(e);
          }
        }
      }
    }
    return out;
  }

  public getInsertedCount(): number {
    return this.entryCursor;
  }

  public getActiveBucketCount(): number {
    return this.activeKeys.length;
  }
}
