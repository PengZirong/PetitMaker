import * as THREE from 'three';
import type { InstanceGroup } from './object-layer';

// The renderer uploads the matrices *before* both passes. Put all casters in
// one upload, in stable order within each half. Only the colour pass shortens
// the batch. Model materials seed their variation from position, not slot ID.
class ModelBatch {
  private visible: Uint8Array;
  private packed: Float32Array;
  private version = -1;
  private length = 0;
  private prefix = 0;
  private sorted = false;
  private source: THREE.InstancedBufferAttribute['array'];
  private before: THREE.InstancedMesh['onBeforeRender'];

  constructor(private mesh: THREE.InstancedMesh) {
    this.visible = new Uint8Array(mesh.instanceMatrix.count);
    this.source = mesh.instanceMatrix.array;
    this.packed = new Float32Array(this.source.length);
    this.before = mesh.onBeforeRender;
  }

  private trim: THREE.InstancedMesh['onBeforeRender'] = (...args) => {
    this.before.apply(this.mesh, args);
    this.mesh.count = Math.min(this.prefix, this.mesh.count);
  };

  prepare(frustum: THREE.Frustum, matrix: THREE.Matrix4, sphere: THREE.Sphere): void {
    const { mesh } = this;
    const { geometry, instanceMatrix, count } = mesh;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    const bounds = geometry.boundingSphere!;
    // Shader poses rotate around the foot, not the sphere centre. Enclose
    // the full sweep plus local wind, flower lean and the submerged pier.
    const radius = bounds.radius + bounds.center.length() + .75;
    mesh.updateWorldMatrix(true, false);
    let changed = this.length !== count || this.version !== instanceMatrix.version;
    let prefix = 0, sort = false;
    for (let i = 0; i < count; i++) {
      mesh.getMatrixAt(i, matrix);
      sphere.center.set(0, 0, 0);
      sphere.radius = radius;
      sphere.applyMatrix4(matrix).applyMatrix4(mesh.matrixWorld);
      const keep = Number(sphere.radius > 0 && frustum.intersectsSphere(sphere));
      changed ||= keep !== this.visible[i];
      if (keep && prefix !== i) sort = true;
      this.visible[i] = keep;
      prefix += keep;
    }

    this.length = count;
    this.prefix = prefix;
    this.source = instanceMatrix.array;
    this.before = mesh.onBeforeRender;
    if (changed) {
      // An already contiguous prefix can use the canonical GPU buffer.
      if (sort) {
        let front = 0, back = prefix * 16;
        for (let i = 0; i < count; i++) {
          const dst = this.visible[i] ? front : back;
          for (let j = 0; j < 16; j++) this.packed[dst+j] = this.source[16*i+j]!;
          if (this.visible[i]) front += 16;
          else back += 16;
        }
      }
      if (sort || this.sorted) instanceMatrix.needsUpdate = true;
      this.sorted = sort;
      this.version = instanceMatrix.version;
    }
    if (this.sorted) instanceMatrix.array = this.packed;
    mesh.onBeforeRender = this.trim;
  }

  restore(): void {
    this.mesh.count = this.length;
    this.mesh.instanceMatrix.array = this.source;
    this.mesh.onBeforeRender = this.before;
  }

  invalidate(): void {
    // A subsequent unfiltered draw must upload the editor's canonical order.
    if (this.sorted) {
      // A sparse edit in canonical slots cannot update a packed buffer.
      this.mesh.instanceMatrix.clearUpdateRanges();
      this.mesh.instanceMatrix.needsUpdate = true;
    }
    this.sorted = false;
    this.version = -1;
  }
}

/** A render-only, reversible view of large HQ batches. Keep the original
 * BufferAttribute (and therefore GPU allocation) through mesh growth, context
 * loss and disposal. The editor always reads and edits its original slot IDs. */
export class VisibleModels {
  private batches = new WeakMap<THREE.InstancedMesh, ModelBatch>();
  private active: ModelBatch[] = [];
  private frustum = new THREE.Frustum();
  private matrix = new THREE.Matrix4();
  private sphere = new THREE.Sphere();

  draw(groups: ReadonlyMap<string, InstanceGroup>, camera: THREE.Camera, present: () => void): void {
    camera.updateWorldMatrix(true, false);
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    try {
      for (const { isModel, mesh } of groups.values()) {
        let batch = this.batches.get(mesh);
        // Per-slot colours and morph targets would require matching permutations.
        // A single off-screen cabin or pavilion can cost more than an
        // entire row of flowers. Only skip short batches of cheap geometry.
        if (!isModel || !mesh.visible || !mesh.count || mesh.instanceColor || mesh.morphTexture ||
          (mesh.count < 12 && mesh.count * (mesh.geometry.index?.count ?? mesh.geometry.attributes.position?.count ?? 0) < 3072) ||
          Array.isArray(mesh.material) || mesh.material.transparent || mesh.instanceMatrix.updateRanges.length) {
          batch?.invalidate();
          continue;
        }
        if (!batch) {
          batch = new ModelBatch(mesh);
          this.batches.set(mesh, batch);
        }
        batch.prepare(this.frustum, this.matrix, this.sphere);
        this.active.push(batch);
      }
      present();
    } finally {
      for (const batch of this.active) batch.restore();
      this.active.length = 0;
    }
  }

  reset(groups: ReadonlyMap<string, InstanceGroup>): void {
    for (const {mesh} of groups.values()) this.batches.get(mesh)?.invalidate();
    this.batches = new WeakMap();
  }
}
