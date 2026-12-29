import * as THREE from 'three';
import { treeBounds } from '../vegetation/wind';
import type { InstanceGroup } from './object-layer';

const prefixHooks = new WeakSet<THREE.InstancedMesh['onBeforeRender']>();

/** Only true during a prepared draw. The standalone tree pass can skip
 * its own suffix scan because this hook applies the same swept bounds. */
export function hasVisiblePrefix(mesh: THREE.InstancedMesh): boolean {
  return prefixHooks.has(mesh.onBeforeRender);
}

// The renderer uploads the matrices *before* both passes. Put all casters in
// one upload, in stable order within each half. Only the colour pass shortens
// the batch. Model materials seed their variation from position, not slot ID.
class ModelBatch {
  private visible: Uint8Array;
  private packed: Float32Array;
  private version = -1;
  private view = -1;
  private world = new THREE.Matrix4();
  private bounds = new THREE.Sphere();
  private length = 0;
  private prefix = 0;
  private sorted = false;
  private source: THREE.InstancedBufferAttribute['array'];
  private before: THREE.InstancedMesh['onBeforeRender'];

  constructor(private mesh: THREE.InstancedMesh) {
    prefixHooks.add(this.trim);
    this.visible = new Uint8Array(mesh.instanceMatrix.count);
    this.source = mesh.instanceMatrix.array;
    this.packed = new Float32Array(this.source.length);
    this.before = mesh.onBeforeRender;
  }

  private trim: THREE.InstancedMesh['onBeforeRender'] = (...args) => {
    this.before.apply(this.mesh, args);
    this.mesh.count = Math.min(this.prefix, this.mesh.count);
  };

  prepare(frustum: THREE.Frustum, matrix: THREE.Matrix4, sphere: THREE.Sphere, view: number): void {
    const { mesh } = this;
    const { geometry, instanceMatrix, count } = mesh;
    if (geometry.hasAttribute('aFlex') && geometry.hasAttribute('aLeafPaint')) {
      // Match the tree layer's swept crown for every slot, including
      // offscreen trees interleaved with visible neighbours.
      sphere.copy(treeBounds(geometry));
    } else {
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      const bounds = geometry.boundingSphere!;
      // Other poses rotate around the foot, not the sphere centre.
      sphere.center.set(0, 0, 0);
      sphere.radius = bounds.radius + bounds.center.length() + .75;
    }
    mesh.updateWorldMatrix(true, false);
    const edited = this.length !== count || this.version !== instanceMatrix.version || this.source !== instanceMatrix.array;
    // Wind and moving water can request a frame while the camera and
    // every slot stand still. Their animation fits inside these bounds.
    if (edited || this.view !== view || !this.world.equals(mesh.matrixWorld) || !this.bounds.equals(sphere)) {
      this.view = view;
      this.world.copy(mesh.matrixWorld);
      this.bounds.copy(sphere);
      this.select(frustum, matrix, sphere, edited);
    }
    this.before = mesh.onBeforeRender;
    if (this.sorted) instanceMatrix.array = this.packed;
    mesh.onBeforeRender = this.trim;
  }

  private select(frustum: THREE.Frustum, matrix: THREE.Matrix4, sphere: THREE.Sphere, changed: boolean): void {
    const { mesh } = this;
    const { instanceMatrix, count } = mesh;
    let prefix = 0, sort = false;
    for (let i = 0; i < count; i++) {
      mesh.getMatrixAt(i, matrix);
      sphere.copy(this.bounds).applyMatrix4(matrix).applyMatrix4(mesh.matrixWorld);
      const keep = Number(sphere.radius > 0 && frustum.intersectsSphere(sphere));
      changed ||= keep !== this.visible[i];
      if (keep && prefix !== i) sort = true;
      this.visible[i] = keep;
      prefix += keep;
    }

    this.length = count;
    this.prefix = prefix;
    this.source = instanceMatrix.array;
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
  private clip = new THREE.Matrix4();
  private view = 0;
  private frustum = new THREE.Frustum();
  private matrix = new THREE.Matrix4();
  private sphere = new THREE.Sphere();

  draw(groups: ReadonlyMap<string, InstanceGroup>, camera: THREE.Camera, present: () => void): void {
    camera.updateWorldMatrix(true, false);
    this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!this.view || !this.clip.equals(this.matrix)) {
      this.frustum.setFromProjectionMatrix(this.clip.copy(this.matrix));
      this.view++;
    }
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
        batch.prepare(this.frustum, this.matrix, this.sphere, this.view);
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
