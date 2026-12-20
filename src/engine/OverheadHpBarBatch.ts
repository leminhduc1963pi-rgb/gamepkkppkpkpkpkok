import * as THREE from 'three';

export type OverheadBarTone = 'player' | 'teamA' | 'teamB' | 'monster' | 'boss';

const MAX_BARS = 140;

const TONE_HEX: Record<OverheadBarTone, number> = {
  player: 0x4ade80,
  teamA: 0x38bdf8,
  teamB: 0xf43f5e,
  monster: 0xfb923c,
  boss: 0xef4444,
};

/**
 * Ultra-fast 3-draw-call GPU InstancedMesh billboard overhead health bar system.
 * Renders crisp slim bronze-framed HP bars above heroes, monsters, and towering Bosses
 * with zero DOM churn and zero per-frame allocations.
 */
export class OverheadHpBarBatch {
  public readonly group = new THREE.Group();

  private readonly borderMesh: THREE.InstancedMesh;
  private readonly trackMesh: THREE.InstancedMesh;
  private readonly fillMesh: THREE.InstancedMesh;
  private readonly sharedGeo: THREE.PlaneGeometry;
  private readonly borderMat: THREE.MeshBasicMaterial;
  private readonly trackMat: THREE.MeshBasicMaterial;
  private readonly fillMat: THREE.MeshBasicMaterial;

  private count = 0;

  private readonly _pos = new THREE.Vector3();
  private readonly _scale = new THREE.Vector3();
  private readonly _mat = new THREE.Matrix4();
  private readonly _right = new THREE.Vector3();
  private readonly _fwd = new THREE.Vector3();
  private readonly _col = new THREE.Color();

  constructor() {
    this.group.name = 'OverheadHpBarBatch';
    this.sharedGeo = new THREE.PlaneGeometry(1, 1);

    this.borderMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      toneMapped: false,
      depthTest: true,
      depthWrite: false,
      transparent: true,
      opacity: 0.94,
    });
    this.trackMat = new THREE.MeshBasicMaterial({
      color: 0x0b0907,
      side: THREE.DoubleSide,
      toneMapped: false,
      depthTest: true,
      depthWrite: false,
      transparent: true,
      opacity: 0.92,
    });
    this.fillMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      toneMapped: false,
      depthTest: true,
      depthWrite: false,
      transparent: true,
      opacity: 0.98,
    });

    this.borderMesh = new THREE.InstancedMesh(this.sharedGeo, this.borderMat, MAX_BARS);
    this.trackMesh = new THREE.InstancedMesh(this.sharedGeo, this.trackMat, MAX_BARS);
    this.fillMesh = new THREE.InstancedMesh(this.sharedGeo, this.fillMat, MAX_BARS);

    // Pre-initialize instanceColor buffers before renderer.compile() runs so USE_INSTANCING_COLOR compiles on frame 0
    this._col.setHex(0xffffff);
    const idMat = new THREE.Matrix4();
    for (let i = 0; i < MAX_BARS; i++) {
      this.borderMesh.setMatrixAt(i, idMat);
      this.trackMesh.setMatrixAt(i, idMat);
      this.fillMesh.setMatrixAt(i, idMat);
      this.borderMesh.setColorAt(i, this._col);
      this.fillMesh.setColorAt(i, this._col);
    }

    for (const m of [this.borderMesh, this.trackMesh, this.fillMesh]) {
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.castShadow = false;
      m.receiveShadow = false;
      m.count = 0;
    }
    if (this.borderMesh.instanceColor) this.borderMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    if (this.fillMesh.instanceColor) this.fillMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);

    this.borderMesh.renderOrder = 30;
    this.trackMesh.renderOrder = 31;
    this.fillMesh.renderOrder = 32;

    this.group.add(this.borderMesh, this.trackMesh, this.fillMesh);
  }

  public beginFrame(camera: THREE.Camera) {
    this.count = 0;
    this._right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    this._fwd.set(0, 0, 1).applyQuaternion(camera.quaternion);
  }

  public pushBar(
    x: number,
    y: number,
    z: number,
    hp: number,
    maxHp: number,
    tone: OverheadBarTone,
    width: number,
    height: number,
    cameraQuat: THREE.Quaternion,
  ) {
    if (this.count >= MAX_BARS || maxHp <= 0) return;
    const ratio = Math.max(0, Math.min(1, hp / maxHp));
    const idx = this.count++;

    const padX = Math.max(0.05, width * 0.042);
    const padY = Math.max(0.025, height * 0.28);

    // 1. Outer slim bronze-gold border frame
    this._pos.set(x, y, z).addScaledVector(this._fwd, 0.01);
    this._scale.set(width + padX * 2, height + padY * 2, 1);
    this._mat.compose(this._pos, cameraQuat, this._scale);
    this.borderMesh.setMatrixAt(idx, this._mat);
    this._col.setHex(tone === 'boss' ? 0xfbbf24 : tone === 'player' ? 0xfde047 : 0xa3854c);
    this.borderMesh.setColorAt(idx, this._col);

    // 2. Inner dark groove track
    this._pos.set(x, y, z).addScaledVector(this._fwd, 0.025);
    this._scale.set(width, height, 1);
    this._mat.compose(this._pos, cameraQuat, this._scale);
    this.trackMesh.setMatrixAt(idx, this._mat);

    // 3. Left-anchored HP fill bar
    const fillW = Math.max(0.0001, width * ratio);
    const offsetLeft = -width * 0.5 + fillW * 0.5;
    this._pos.set(x, y, z).addScaledVector(this._fwd, 0.04).addScaledVector(this._right, offsetLeft);
    this._scale.set(fillW, height * 0.86, 1);
    this._mat.compose(this._pos, cameraQuat, this._scale);
    this.fillMesh.setMatrixAt(idx, this._mat);

    const fillHex =
      tone === 'boss' && ratio < 0.3
        ? 0xc026d3
        : tone === 'boss' && ratio < 0.65
          ? 0xf97316
          : TONE_HEX[tone];
    this._col.setHex(fillHex);
    this.fillMesh.setColorAt(idx, this._col);
  }

  public commitFrame() {
    this.borderMesh.count = this.count;
    this.trackMesh.count = this.count;
    this.fillMesh.count = this.count;
    this.borderMesh.instanceMatrix.needsUpdate = true;
    this.trackMesh.instanceMatrix.needsUpdate = true;
    this.fillMesh.instanceMatrix.needsUpdate = true;
    if (this.borderMesh.instanceColor) this.borderMesh.instanceColor.needsUpdate = true;
    if (this.fillMesh.instanceColor) this.fillMesh.instanceColor.needsUpdate = true;
  }

  public dispose() {
    this.sharedGeo.dispose();
    this.borderMat.dispose();
    this.trackMat.dispose();
    this.fillMat.dispose();
  }
}
