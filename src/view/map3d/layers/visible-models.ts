import * as THREE from 'three';
import { treeBounds, treeEnvelope, type TreeEnvelope } from '../vegetation/wind';
import type { InstanceGroup } from './object-layer';

const prefixHooks = new WeakSet<THREE.InstancedMesh['onBeforeRender']>();

/** Only true during a prepared draw. The standalone tree pass can skip
 * its own suffix scan because this hook applies the same swept bounds. */
export function hasVisiblePrefix(mesh: THREE.InstancedMesh): boolean {
  return prefixHooks.has(mesh.onBeforeRender);
}

// A tall building's conservative sphere about its foot can reach
// several cells past the roof. Recheck the actual eight corners with
// one support point per side plane in object space. Include skew and
// negative scale. The depth rank moves vertices only along the eye ray.
function inLens(boxes: readonly THREE.Box3[], transform: THREE.Matrix4, frustum: THREE.Frustum,
  sphere: THREE.Sphere, crown?: TreeEnvelope): boolean {
  const e = transform.elements;
  for (let i = 0; i < 4; i++) {
    const distance = frustum.planes[i]!.distanceToPoint(sphere.center);
    if (distance >= sphere.radius) continue;
    const {normal: {x,y,z}, constant} = frustum.planes[i]!;
    const u = x*e[0] + y*e[1] + z*e[2], v = x*e[4] + y*e[5] + z*e[6], w = x*e[8] + y*e[9] + z*e[10];
    const offset = constant + x*e[12] + y*e[13] + z*e[14];
    // Reject only if ONE plane excludes every sector. A triangle
    // joining corners outside opposite sides can still cross the lens.
    let inside = false;
    for (const {min,max} of boxes) {
      if (offset + u*(u < 0 ? min.x : max.x) + v*(v < 0 ? min.y : max.y) + w*(w < 0 ? min.z : max.z) >= -.01) {
        inside = true;
        break;
      }
    }
    if (!inside) return false;
    // Only a straddling sector with the tree centre already outside
    // merits a vertex scan. Reject only if one common lens plane
    // excludes the entire swept mesh, never via different planes per leaf.
    if (crown && distance < 0 && !crown.reaches(u,v,w,offset)) return false;
  }
  return true;
}

// The renderer uploads the matrices *before* both passes. Put all casters in
// one upload, with dense opaque trees ordered near to far for depth rejection.
// Keep ties and offscreen casters in slot order. Only the colour pass shortens
// the batch. Model materials seed their variation from position, not slot ID.
class ModelBatch {
  private order: Uint32Array;
  private previous: Uint32Array;
  private depth?: Float32Array;
  // Keep exactly the values returned by Sphere.applyMatrix4. Camera
  // movement does not move the swept world bounds of static slots.
  private spheres?: Float64Array;
  private trees = false;
  private packed: Float32Array;
  private version = -1;
  private view = -1;
  private world = new THREE.Matrix4();
  private bounds = new THREE.Sphere();
  private rigidBox = new THREE.Box3();
  private rigidSupport = [this.rigidBox];
  private crown?: TreeEnvelope;
  private length = 0;
  private prefix = 0;
  private sorted = false;
  private source: THREE.InstancedBufferAttribute['array'];
  private before: THREE.InstancedMesh['onBeforeRender'];

  constructor(private mesh: THREE.InstancedMesh) {
    prefixHooks.add(this.trim);
    this.order = new Uint32Array(mesh.instanceMatrix.count);
    this.previous = new Uint32Array(mesh.instanceMatrix.count);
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
    const trees = geometry.hasAttribute('aFlex') && geometry.hasAttribute('aLeafPaint');
    if (trees) {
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
    const crown = trees ? treeEnvelope(geometry) : undefined;
    const rigid = !trees && !Array.isArray(mesh.material) && mesh.material.userData.rigidCatalog;
    if (rigid && !geometry.boundingBox) geometry.computeBoundingBox();
    const local = rigid ? geometry.boundingBox : null;
    const changedBox = local ? !this.rigidBox.equals(local) : !this.rigidBox.isEmpty();
    mesh.updateWorldMatrix(true, false);
    const edited = this.length !== count || this.version !== instanceMatrix.version || this.source !== instanceMatrix.array;
    // Wind and moving water can request a frame while the camera and
    // every slot stand still. Their animation fits inside these bounds.
    const moved = edited || !this.world.equals(mesh.matrixWorld) || !this.bounds.equals(sphere);
    if (moved || this.crown !== crown || changedBox || trees !== this.trees || this.view !== view) {
      this.trees = trees;
      this.crown = crown;
      this.view = view;
      this.world.copy(mesh.matrixWorld);
      this.bounds.copy(sphere);
      if (local) this.rigidBox.copy(local);
      else this.rigidBox.makeEmpty();
      this.select(frustum, matrix, sphere, edited, moved);
    }
    this.before = mesh.onBeforeRender;
    if (this.sorted) {
      // Three sorts even non-culled meshes by their cached sphere centre.
      // Unioning instance spheres depends on slot order. Let the first HQ
      // draw cache the editor's centre before installing a temporary order,
      // or a later Classic draw can reverse overlapping batches.
      if (mesh.boundingSphere === null) mesh.computeBoundingSphere();
      instanceMatrix.array = this.packed;
    }
    mesh.onBeforeRender = this.trim;
  }

  private select(frustum: THREE.Frustum, matrix: THREE.Matrix4, sphere: THREE.Sphere,
    changed: boolean, moved: boolean): void {
    const { mesh } = this;
    const { instanceMatrix, count } = mesh;
    const order = this.order;
    if (this.trees) this.depth ??= new Float32Array(order.length);
    const depth = this.trees ? this.depth : undefined;
    const boxes = this.crown?.boxes ?? (this.rigidBox.isEmpty() ? undefined : this.rigidSupport);
    const reuse = !moved && this.spheres;
    if (count >= 12) this.spheres ??= new Float64Array(order.length * 4);
    let prefix = 0, back = count;
    for (let i = 0; i < count; i++) {
      if (reuse) {
        sphere.center.fromArray(reuse, i*4);
        sphere.radius = reuse[i*4+3]!;
      } else {
        mesh.getMatrixAt(i, matrix);
        sphere.copy(this.bounds).applyMatrix4(matrix).applyMatrix4(mesh.matrixWorld);
        if (this.spheres) {
          sphere.center.toArray(this.spheres, i*4);
          this.spheres[i*4+3] = sphere.radius;
        }
      }
      let inside = sphere.radius > 0 && frustum.intersectsSphere(sphere);
      if (inside && boxes) {
        if (reuse) mesh.getMatrixAt(i, matrix);
        inside = inLens(boxes, matrix.premultiply(mesh.matrixWorld), frustum, sphere, this.crown);
      }
      if (inside) {
        order[prefix++] = i;
        // Signed distance to the near plane is linear in view depth, even
        // at the edge of a wide-angle lens. Wind fits the same sphere.
        if (depth) depth[i] = frustum.planes[5]!.distanceToPoint(sphere.center);
      } else order[--back] = i;
    }
    if (depth && prefix > 1) order.subarray(0, prefix).sort((a,b) => depth[a]! - depth[b]!);
    order.subarray(back, count).reverse();

    this.length = count;
    this.prefix = prefix;
    this.source = instanceMatrix.array;
    // A camera move may reorder the crowns even if none entered or left
    // the frame. Only upload when the permutation or an actual slot changed.
    let sort = false;
    for (let i = 0; i < count; i++) {
      changed ||= this.previous[i] !== order[i];
      sort ||= order[i] !== i;
    }
    if (changed) {
      this.order = this.previous;
      this.previous = order;
      if (sort) {
        for (let i = 0; i < count; i++) {
          const src = order[i]! * 16;
          for (let j = 0; j < 16; j++) this.packed[i*16+j] = this.source[src+j]!;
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
