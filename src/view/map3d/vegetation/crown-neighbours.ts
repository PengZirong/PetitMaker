import * as THREE from 'three';
import type { InstanceGroup } from '../layers/object-layer';

type Plant = {x: number; z: number; base: number; top: number; radius: number; key: number};
type Batch = {geo: THREE.BufferGeometry; data: Float32Array};
const sizes = new WeakMap<THREE.BufferGeometry, THREE.Box3>();
const span = 6;
const clamp = THREE.MathUtils.smoothstep;

// Geometry stays in the catalog. Measure the rest envelope once without
// populating the original geometry's lazy bounding volumes.
function envelope(geo: THREE.BufferGeometry): THREE.Box3 {
  let saved = sizes.get(geo);
  if (!saved) {
    const p = geo.getAttribute('position'), v = new THREE.Vector3();
    saved = new THREE.Box3();
    for (let i = 0; i < p.count; i++) saved.expandByPoint(v.fromBufferAttribute(p,i));
    sizes.set(geo,saved);
  }
  return saved;
}

// Per planting, estimate obstruction from the angular width and elevation
// of nearby crowns. Opposing trees in a row must not cancel each other.
// Each cardinal sector keeps the strongest obstruction in that direction.
function project(a: Plant, b: Plant, bytes: Uint8Array): void {
  const x = b.x-a.x, z = b.z-a.z;
  const dd = x*x+z*z;
  if (dd < .0001 || dd >= span*span) return;
  const d = Math.sqrt(dd);
  const gap = d-a.radius-b.radius;
  const lateral = 1-clamp(gap,-.65,2.05);
  const height = a.base + .63*(a.top-a.base);
  const rise = clamp(b.top-height,-.35,.85+.12*d);
  const width = Math.min(1,2.4*b.radius/d);
  const weight = 255*lateral*rise*width*(1-clamp(d,4.8,span))/dd;
  const i = 4*a.key + Number(x<0), j = 4*a.key+2 + Number(z<0);
  bytes[i] = Math.max(bytes[i]!,Math.round(weight*x*x));
  bytes[j] = Math.max(bytes[j]!,Math.round(weight*z*z));
}

/** RGBA8 carries +X,-X,+Z,-Z obstruction at the planted cell only. A
 * vertex lookup by rest position works with sorted and unsorted draws.
 * No change to instanceMatrix, instanceColor, catalog data or shadow passes.
 */
export class CrownNeighbours {
  readonly table = { value: null as THREE.DataTexture | null };
  readonly ready = { value: false };
  private batches: Batch[] = [];
  private data = new Uint8Array(0);

  update(groups: ReadonlyMap<string,InstanceGroup>, width: number, height: number): void {
    const nx = Math.ceil(width)+4, nz = Math.ceil(height)+4;
    if (!(nx > 4 && nx <= 512 && nz > 4 && nz <= 512)) { this.dispose(); return; }
    let dirty = false, count = 0;
    for (const [key,{geo,mesh}] of groups) {
      if (!key.startsWith('m:tree-') || !mesh.visible || !mesh.count) continue;
      const n = mesh.count*16, source = mesh.instanceMatrix.array;
      const prior = this.batches[count];
      if (!prior || prior.geo !== geo || prior.data.length !== n) {
        this.batches[count] = {geo,data:new Float32Array(source.subarray(0,n))};
        dirty = true;
      } else {
        // Upload versions also change on a camera sort. Compare real slots.
        for (let i = 0; i < n; i++) if (prior.data[i] !== source[i]) {
          prior.data.set(source.subarray(0,n));
          dirty = true;
          break;
        }
      }
      count++;
    }
    if (count !== this.batches.length) {
      this.batches.length = count;
      dirty = true;
    }
    if (!count) { this.dispose(); return; }
    let texture = this.table.value;
    if (!texture || texture.image.width !== nx || texture.image.height !== nz) {
      texture?.dispose();
      this.data = new Uint8Array(nx*nz*4);
      this.table.value = texture = new THREE.DataTexture(this.data,nx,nz);
      texture.name = 'catalog-crown-neighbours';
      texture.generateMipmaps = false;
      texture.minFilter = texture.magFilter = THREE.NearestFilter;
      dirty = true;
    }
    if (!dirty) return;
    this.data.fill(0);
    const plants: Plant[] = [], buckets = new Map<number,Plant[]>();
    const occupied = new Set<number>(), ambiguous = new Set<number>();
    for (const {geo,data} of this.batches) {
      const {min,max} = envelope(geo);
      for (let i = 0; i < data.length; i += 16) {
        const sy = data[i+5]!;
        if (!(sy > 0)) continue;
        const x = data[i+12]!, y = data[i+13]!, z = data[i+14]!;
        const ix = Math.floor(x)+(nx>>1), iz = Math.floor(z)+(nz>>1);
        if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) continue;
        const key = ix + nx*iz;
        if (occupied.has(key)) ambiguous.add(key);
        occupied.add(key);
        const sx = Math.hypot(data[i]!,data[i+2]!), sz = Math.hypot(data[i+8]!,data[i+10]!);
        const radius = .25*((max.x-min.x)*sx+(max.z-min.z)*sz);
        const plant = {x,z,base:y+min.y*sy,top:y+max.y*sy,radius,key};
        const k = Math.floor(x/span) + Math.floor(z/span)*1024;
        let bucket = buckets.get(k);
        if (!bucket) buckets.set(k,bucket=[]);
        bucket.push(plant);
        plants.push(plant);
      }
    }
    // A transient overlapping placement cannot borrow another trunk's entry.
    for (const a of plants) {
      if (ambiguous.has(a.key)) continue;
      const key = Math.floor(a.x/span) + Math.floor(a.z/span)*1024;
      for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) {
        const bucket = buckets.get(key + z*1024+x);
        if (bucket) for (const b of bucket) if (a !== b) project(a,b,this.data);
      }
    }
    this.ready.value = this.data.some(v => v !== 0);
    texture.needsUpdate = true;
  }

  dispose(): void {
    this.ready.value = false;
    this.table.value?.dispose();
    this.table.value = null;
    if (this.data.length) this.data = new Uint8Array(0);
    this.batches.length = 0;
  }
}
