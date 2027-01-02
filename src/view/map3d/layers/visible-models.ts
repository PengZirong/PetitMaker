import * as THREE from 'three';
import { crownFaceOrder } from '../vegetation/crown-faces';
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

// Estimate overdraw between existing opaque batches.
// These cells only vote on order. They never reject a sample or instance.
const cols = 32, rows = 18;
interface CrownCover {
  mesh: THREE.InstancedMesh;
  depths: Float32Array;
  material: number;
  z: number;
}

class CrownOrder {
  private previous: CrownCover[] = [];
  private order: THREE.InstancedMesh[] = [];

  choose(covers: CrownCover[]): THREE.InstancedMesh[] {
    if (covers.length === this.previous.length && covers.every((cover,i) => cover === this.previous[i])) return this.order;
    this.previous = covers;
    this.order.length = 0;
    // Bound the search to 64 subsets. A moving lens invalidates all
    // depths, but stationary frames reuse both the covers and result.
    if (covers.length < 2 || covers.length > 6) return this.order;
    const sorted = covers.slice().sort((a,b) => a.material - b.material || a.z - b.z || a.mesh.id - b.mesh.id);
    const limit = 1 << sorted.length;
    const work = new Uint16Array(limit).fill(65535);
    const last = new Uint8Array(limit);
    const near = new Float32Array(cols * rows);
    work[0] = 0;
    let baseline = 0;
    // The nearest depth after a subset is independent of its order.
    // Charge one layer for each tile that would pass the depth test.
    for (let set = 0; set < limit-1; set++) {
      near.fill(Infinity);
      for (let j = 0; j < sorted.length; j++) if (set & (1 << j)) {
        const d = sorted[j]!.depths;
        for (let t = 0; t < near.length; t++) near[t] = Math.min(near[t]!,d[t]!);
      }
      for (let j = 0; j < sorted.length; j++) {
        const bit = 1 << j;
        if (set & bit) continue;
        const d = sorted[j]!.depths;
        let cost = 0;
        for (let t = 0; t < near.length; t++) if (d[t]! < near[t]!) cost++;
        if (set === bit-1) baseline += cost;
        const next = set | bit;
        if (work[set]! + cost < work[next]!) {
          work[next] = work[set]! + cost;
          last[next] = j;
        }
      }
    }
    if (baseline - work[limit-1]! < cols * rows * .02) return this.order;
    for (let set = limit-1; set; set ^= 1 << last[set]!) this.order.unshift(sorted[last[set]!]!.mesh);
    return this.order;
  }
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
  private after: THREE.InstancedMesh['onAfterRender'];
  private indexed?: THREE.BufferGeometry;

  constructor(private mesh: THREE.InstancedMesh) {
    prefixHooks.add(this.trim);
    this.order = new Uint32Array(mesh.instanceMatrix.count);
    this.previous = new Uint32Array(mesh.instanceMatrix.count);
    this.source = mesh.instanceMatrix.array;
    this.packed = new Float32Array(this.source.length);
    this.before = mesh.onBeforeRender;
    this.after = mesh.onAfterRender;
  }

  private trim: THREE.InstancedMesh['onBeforeRender'] = (...args) => {
    this.before.apply(this.mesh, args);
    this.mesh.count = Math.min(this.prefix, this.mesh.count);
    const [, , camera, geometry, material] = args;
    if (!this.trees || geometry !== this.mesh.geometry || material !== this.mesh.material ||
        !material.userData.solidCrown || !material.depthTest || !material.depthWrite ||
        !material.colorWrite || material.transparent || !(camera instanceof THREE.PerspectiveCamera)) return;
    const index = crownFaceOrder(this.mesh, camera);
    if (index) {
      this.indexed = geometry;
      geometry.index = index;
    }
  };

  private restoreFaces(): void {
    if (!this.indexed) return;
    this.indexed.index = null;
    this.indexed = undefined;
  }

  private finish: THREE.InstancedMesh['onAfterRender'] = (...args) => {
    this.restoreFaces();
    this.after.apply(this.mesh, args);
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
    this.after = mesh.onAfterRender;
    if (this.sorted) {
      // Three sorts even non-culled meshes by their cached sphere centre.
      // Unioning instance spheres depends on slot order. Let the first HQ
      // draw cache the editor's centre before installing a temporary order,
      // or a later Classic draw can reverse overlapping batches.
      if (mesh.boundingSphere === null) mesh.computeBoundingSphere();
      instanceMatrix.array = this.packed;
    }
    mesh.onBeforeRender = this.trim;
    if (this.trees) mesh.onAfterRender = this.finish;
  }

  private cover?: CrownCover;

  crownCover(camera: THREE.PerspectiveCamera, clip: THREE.Matrix4): CrownCover | undefined {
    const { mesh, spheres } = this, { material } = mesh;
    if (!this.trees || !spheres || this.prefix < 8 || mesh.renderOrder !== -2 ||
        !mesh.layers.test(camera.layers) || Array.isArray(material) || !material.userData.solidCrown || !material.visible ||
        !material.depthTest || !material.depthWrite || !material.colorWrite) return;
    if (this.cover?.material === material.id) return this.cover;
    const depths = new Float32Array(cols * rows).fill(Infinity);
    const p = camera.projectionMatrix.elements;
    const q = new THREE.Vector4();
    for (let i = 0; i < this.prefix; i++) {
      const k = this.previous[i]! * 4;
      // The upper part of the swept sphere approximates the crown,
      // leaving most of the open air around the trunk out of the vote.
      const r = spheres[k+3]!;
      q.set(spheres[k]!, spheres[k+1]! + .25*r, spheres[k+2]!, 1).applyMatrix4(clip);
      if (q.w <= r) continue;
      const x = (q.x/q.w + 1)*cols*.5 - .5, y = (q.y/q.w + 1)*rows*.5 - .5;
      const rx = p[0]*cols*.32*r/q.w, ry = p[5]*rows*.32*r/q.w;
      for (let v = Math.max(0, Math.ceil(y-ry)); v <= Math.min(rows-1, y+ry); v++) {
        for (let u = Math.max(0, Math.ceil(x-rx)); u <= Math.min(cols-1, x+rx); u++) {
          if (((u-x)/rx)**2 + ((v-y)/ry)**2 > 1) continue;
          const tile = v*cols + u;
          depths[tile] = Math.min(depths[tile]!, q.w);
        }
      }
    }
    // prepare() has already cached the canonical sphere before packing.
    if (!mesh.boundingSphere) mesh.computeBoundingSphere();
    const c = mesh.boundingSphere!.center;
    const z = q.set(c.x,c.y,c.z,1).applyMatrix4(mesh.matrixWorld).applyMatrix4(clip).z;
    this.cover = { mesh, material: material.id, z, depths };
    return this.cover;
  }

  private select(frustum: THREE.Frustum, matrix: THREE.Matrix4, sphere: THREE.Sphere,
    changed: boolean, moved: boolean): void {
    const { mesh } = this;
    const { instanceMatrix, count } = mesh;
    this.cover = undefined;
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
    this.restoreFaces();
    this.mesh.onBeforeRender = this.before;
    if (this.trees) this.mesh.onAfterRender = this.after;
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
  private crowns = new CrownOrder();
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
    const covers: CrownCover[] = [];
    let order: THREE.InstancedMesh[] | undefined;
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
        if (camera instanceof THREE.PerspectiveCamera) {
          const cover = batch.crownCover(camera, this.clip);
          if (cover) covers.push(cover);
        }
      }
      order = this.crowns.choose(covers);
      for (let i = 0; i < order.length; i++) order[i]!.renderOrder = -2.125 + i/64;
      present();
    } finally {
      if (order) for (const mesh of order) mesh.renderOrder = -2;
      for (const batch of this.active) batch.restore();
      this.active.length = 0;
    }
  }

  reset(groups: ReadonlyMap<string, InstanceGroup>): void {
    for (const {mesh} of groups.values()) this.batches.get(mesh)?.invalidate();
    this.batches = new WeakMap();
    this.crowns = new CrownOrder();
  }
}
