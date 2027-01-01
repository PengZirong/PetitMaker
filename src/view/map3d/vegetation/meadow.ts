import * as THREE from 'three';
import { hashInts01 } from '../../../core/base/hash';
import { isGrassZone } from '../../../core/game/zones';
import { TerrainType, type GridState } from '../../../core/model/types';
import { objectOccupancyMask } from '../../../state/objects/object-geometry';
import { surfaceY } from '../geometry/coords';
import { outsideFade } from '../draw/solid-range';
import type { ProximityFade } from '../draw/proximity-fade';
import { ensureFadeRadius } from '../draw/proximity-fade';
import { PlantShape, radial } from './shapes';

const kinds = ['grass', 'flowers', 'shrub', 'litter', 'rim', 'sedge'] as const;
type Kind = typeof kinds[number];
const seed = 229;
const rounded = new THREE.Matrix4(), identity = new THREE.Matrix4();
const tile = 8;
// Leave half a snap step plus a cell of jitter outside the fade interval.
// No blade is visible in the strip replaced when the focus crosses a tile.
export const MEADOW_REACH = 23;
export const SEDGE_REACH = 39;
const radius = SEDGE_REACH + tile / 2 + 1;
const edges = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;

const longGrass = (kind: Kind) => kind === 'sedge' || kind === 'flowers';

/** Three offset, cupped corollas rise out of one tussock. Each pair
 * of adjacent petals shares a spoke and the pollen centre. Paint.x stores
 * the tip gradient for the cool-coloured colonies in the foliage shader. */
function wildflowers(g: PlantShape, deep: THREE.Color, light: THREE.Color): void {
  const pollen = new THREE.Color('#d68d21'), lemon = new THREE.Color('#ffed97');
  const shade = deep.clone().multiplyScalar(.42);
  for (let i = 0; i < 3; i++) {
    const yaw = 2.094 * i + .21 * Math.sin(i*4);
    const head = radial(yaw, .134 + i*.014, [.27, .15, .21][i]!);
    const bend = .16 * head.y;
    const root = radial(yaw,.015,0);
    g.leaf(root, head.clone().sub(root), .118, [shade,light], [bend]);
    const hub = g.vertex(head, new THREE.Vector3(0,1,0), pollen, bend, [.13,0,0]);
    const sides = 10;
    for (let j = 0; j < sides; j++) {
      const angle = 2 * Math.PI * j / sides + i;
      const t = hashInts01(seed,i,j);
      const tip = j % 2 === 1;
      const r = (tip ? .156 : .078) * (.85 + .15*t);
      const fold = tip ? .051 + .022*t : .014;
      const tint = tip ? .69 + .2*t : .36 + .18*t;
      const point = radial(angle,r,fold + .034*Math.sin(angle + yaw)).add(head);
      g.vertex(point, radial(angle,tip ? -.39 : .24,1).normalize(), pollen.clone().lerp(lemon,tint),
        bend + .004, [tint,0,0]);
    }
    for (let j = 0; j < sides; j += 2) {
      g.quad(hub+1+j,hub+2+j,hub,hub+1+(j+2)%sides);
    }
  }
}

function groundShape(kind: Kind): THREE.BufferGeometry {
  const g = new PlantShape();
  const deep = new THREE.Color('#4e9638'), light = new THREE.Color('#d5e876');
  if (kind === 'flowers') {
    wildflowers(g,deep,light);
  } else if (kind === 'sedge') {
    // An off-centre tuft beside a low fan. Outer blades are shorter and
    // stiffer, so the long tips lean past them as the wind passes.
    const olive = new THREE.Color('#487a33'), jade = new THREE.Color('#85bd4a');
    for (let i = 0; i < 7; i++) {
      const angle = i * 2.4, height = .33 + .19 * Math.sin(i*2);
      const root = new THREE.Vector3(i < 4 ? .077 : -.091, 0, .044*Math.sin(angle));
      g.leaf(root, radial(angle,.21 + .044*Math.sin(i),height),
        .089, [olive, i%3 ? light : jade], [.142 * height]);
    }
  } else if (kind === 'rim') {
    // Gaps between clusters keep the grass from drawing a second contour
    // around each summit. Root into the roll, slightly below its crest.
    const stem = new THREE.Color('#93ba49'), tip = new THREE.Color('#d5e876');
    for (const x of [-.29, -.04, .28]) {
      for (let k = 0; k < 4; k++) {
        const s = hashInts01(seed, Math.round(x*100), k);
        const drift = (k - 1.5) * .038;
        g.leaf(new THREE.Vector3(x + drift * .69, -.055, .42),
          new THREE.Vector3(drift, .062 + .087*s, .036 + .052*s),
          .021 + .012*s, [stem, tip], [.019, .002]);
      }
    }
  } else if (kind === 'shrub') {
    for (let i = 0; i < 3; i++) g.tuft(radial(i * 2.1, 0.096, 0.094 + i * 0.025), new THREE.Vector3(0.14, 0.17, 0.14),
      [new THREE.Color('#286445'), light], [6, 4], [0.025]);
  } else if (kind === 'litter') {
    g.tuft(new THREE.Vector3(0, 0.014, 0), new THREE.Vector3(0.17, 0.028, 0.115),
      [deep, new THREE.Color('#86b735')], [6, 3], [0]);
    g.tuft(new THREE.Vector3(0.08, 0.037, 0.05), new THREE.Vector3(0.085, 0.056, 0.06),
      [new THREE.Color('#817356'), new THREE.Color('#cec9a1')], [5, 3], [0]);
    g.leaf(new THREE.Vector3(-0.12, 0.023, -0.08), radial(-0.4, 0.14, 0), 0.058,
      [new THREE.Color('#b38639'), new THREE.Color('#f6bf52')], [0]);
  } else {
    // Two low, curved leaves carry the silhouette. Shorter blades around the
    // base break up clumps without repeating a ring of identical spikes.
    for (let i = 0; i < 2; i++) {
      const a = i * 2.4;
      g.oval(radial(a, 0.025, 0), radial(a, 0.09 + i * 0.022, 0.19 - i * 0.031),
        0.047, [deep, light], 0.042);
    }
    for (let i = 0; i < 4; i++) {
      const a = i * 2.4 + 0.82;
      g.leaf(radial(a, 0.105, 0), radial(a, 0.083, 0.146 - i * 0.012), 0.051, [deep, light], [0.025]);
    }
  }
  const geometry = g.geometry();
  // -3 denotes longer-lived sprays, -2 short grass and -1 tree blossoms.
  const paint = geometry.getAttribute('aLeafPaint');
  for (let i = 0; i < paint.count; i++) paint.setZ(i, longGrass(kind) ? -3 : -2);
  ensureFadeRadius(geometry);
  return geometry;
}

/** A patch lies inside the central 0.94 cells of a terrain tile. Skip cuts and half-grid
 * footprints, and require grass in every macro cell straddled by this terrain tile. */
export function grassHeight(state: GridState, blocked: Uint8Array, x: number, z: number): number | null {
  if (blocked[z * state.template.width + x]) return null;
  for (let y = z - 1; y <= z; y++) for (let i = x - 1; i <= x; i++) {
    const cell = state.cells[y]?.[i];
    if (!cell || !isGrassZone(cell.zone)) return null;
  }
  const t = state.cells[z]![x]!.terrain;
  return t && (t.type !== TerrainType.Mountain || t.patchOnly || t.corners) ? null : surfaceY(t?.elevation ?? 0);
}

/** Keep the stable placement list separate from the visible prefix of the GPU
 * buffer. Only meadow meshes are compacted. They neither cast nor participate
 * in picking, so no object slot or shadow depends on a compacted index. */
class MeadowBatch {
  readonly mesh: THREE.InstancedMesh;
  private placements = new Float32Array(128 * 16);
  private readonly visible: Uint16Array;
  private readonly margin: number;
  private readonly reachSquared: number;
  private readonly fadeRadius: number;
  private fadeTop = -Infinity;
  count = 0;

  constructor(kind: Kind, mat: THREE.Material) {
    const span = longGrass(kind) ? radius : MEADOW_REACH + tile/2 + 1;
    const capacity = (span * 2) ** 2;
    this.visible = new Uint16Array(capacity);
    this.reachSquared = ((longGrass(kind) ? SEDGE_REACH : MEADOW_REACH) + .001) ** 2;
    this.margin = kind === 'sedge' ? .76 : kind === 'flowers' || kind === 'rim' ? .65 : .43;
    const mesh = this.mesh = new THREE.InstancedMesh(groundShape(kind), mat, capacity);
    // groundShape calls ensureFadeRadius without an offset. The immutable
    // fade sphere is centred on the root, even as the tips sway.
    this.fadeRadius = mesh.geometry.getAttribute('aObjFade').getW(0);
    mesh.name = 'meadow:' + kind;
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.receiveShadow = true;
    // The stock sphere excludes wind displacement and shader-driven shrink.
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
  }

  add(matrix: THREE.Matrix4): void {
    if (this.count >= this.visible.length) return;
    if (this.count * 16 === this.placements.length) {
      const next = new Float32Array(Math.min(this.count * 2, this.visible.length) * 16);
      next.set(this.placements);
      this.placements = next;
    }
    const offset = 16 * this.count++;
    matrix.toArray(this.placements, offset);
    // Every selection draws a subset of this placement list. Include
    // culled and leaning stems and use the same float32 columns as
    // outsideFade. A rebuilt list always starts at offset zero.
    const scale = rounded.fromArray(this.placements, offset).getMaxScaleOnAxis();
    const top = this.placements[offset+13]! + this.fadeRadius * scale;
    this.fadeTop = offset ? Math.max(this.fadeTop, top) : top;
  }

  outside(fade: ProximityFade, eye?: THREE.Vector3): boolean {
    const { mesh } = this;
    if (!eye || fade.uniforms.uFadeMode.value !== 0) return false;
    // A vertical separation alone can clear every sphere from the free
    // camera. Keep an extra .01 cell beyond the normal .05 guard.
    if (this.count && Number.isFinite(eye.x + eye.y + eye.z) &&
        eye.y > this.fadeTop + fade.uniforms.uFadeRange.value.y + .06) {
      mesh.updateWorldMatrix(true, false);
      if (mesh.matrixWorld.equals(identity)) return true;
    }
    return outsideFade(mesh, mesh.geometry, fade, eye);
  }

  select(planes: THREE.Plane[] | undefined, rebuild: boolean, focus: THREE.Vector3): void {
    const { placements, visible, mesh } = this;
    const buffer = mesh.instanceMatrix;
    let n = 0, dirty = rebuild;
    for (let i = 0; i < this.count; i++) {
      const offset = 16 * i;
      if (planes) {
        const x = placements[offset + 12]!, y = placements[offset + 13]!, z = placements[offset + 14]!;
        // The shader scales every vertex, including displaced tips, to
        // the root past this radius. Omit only zero-area triangles and
        // allow a small guard for the GPU's float32 distance.
        if ((x-focus.x)**2 + (z-focus.z)**2 > this.reachSquared) continue;
        // Include the scale, lean and maximum gust of the whole blade.
        // Sloping frusta need root Y as well.
        // Only test the four side planes: fitNear runs later in the frame.
        let outside = false;
        for (let j = 0; j < 4; j++) {
          const { normal, constant } = planes[j]!;
          if (x*normal.x + y*normal.y + z*normal.z + constant < -this.margin) {
            outside = true;
            break;
          }
        }
        if (outside) continue;
      }
      if (rebuild || n >= mesh.count || visible[n] !== i) {
        visible[n] = i;
        for (let j = 0; j < 16; j++) buffer.array[n*16+j] = placements[offset+j]!;
        dirty = true;
      }
      n++;
    }
    if (dirty && n) {
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, n*16);
      buffer.needsUpdate = true;
    }
    if (dirty || mesh.count !== n) mesh.boundingSphere = null;
    mesh.count = n;
  }
}

/** A bounded window snapped to coarse tiles. Moving or resizing the camera
 * only changes the visible subset, without regenerating meadow placements. */
export class Meadow {
  private batches = new Map<Kind, MeadowBatch>();
  private frustum = new THREE.Frustum();
  private clip = new THREE.Matrix4();
  private lastClip = new THREE.Matrix4();
  private clipped = false;
  private lastFocus = new THREE.Vector2();
  private state?: GridState;
  private blocked: Uint8Array = new Uint8Array(0);
  private objects = -1;
  private cells = -1;
  private window = '';

  constructor(private scene: THREE.Scene, private mat: THREE.Material, private readonly remodel = false) {}

  private batch(kind: Kind): MeadowBatch {
    let batch = this.batches.get(kind);
    if (!batch) {
      batch = new MeadowBatch(kind,this.mat);
      this.batches.set(kind,batch);
      this.scene.add(batch.mesh);
    }
    return batch;
  }

  update(state: GridState, focus: THREE.Vector3, camera?: THREE.Camera): void {
    const rebuild = this.place(state,focus);
    if (camera) {
      camera.updateWorldMatrix(true,false);
      this.clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      if (!rebuild && this.clipped && this.clip.equals(this.lastClip) &&
          this.lastFocus.x === focus.x && this.lastFocus.y === focus.z) return;
      this.lastFocus.set(focus.x,focus.z);
      this.lastClip.copy(this.clip);
      this.frustum.setFromProjectionMatrix(this.clip);
    } else if (!rebuild && !this.clipped) return;
    this.clipped = !!camera;
    for (const batch of this.batches.values()) batch.select(camera ? this.frustum.planes : undefined,rebuild,focus);
  }

  // Walking and subject cameras always retain per-fragment fade.
  // Their mode can change even if the clip matrix has not moved.
  selectMaterial(fade: ProximityFade, solid: THREE.Material, eye?: THREE.Vector3): void {
    for (const batch of this.batches.values()) {
      batch.mesh.material = batch.outside(fade, eye) ? solid : this.mat;
    }
  }

  private place(state: GridState, focus: THREE.Vector3): boolean {
    const { width, height } = state.template;
    const cx = Math.round((focus.x + width / 2) / tile) * tile;
    const cz = Math.round((focus.z + height / 2) / tile) * tile;
    const key = cx + '/' + cz;
    const changed = state !== this.state || state.objectsVersion !== this.objects;
    if (!changed && this.cells === state.cellsVersion && key === this.window) return false;
    if (changed) this.blocked = objectOccupancyMask(state);
    this.state = state;
    this.objects = state.objectsVersion;
    this.cells = state.cellsVersion;
    this.window = key;
    for (const batch of this.batches.values()) batch.count = 0;
    const m = new THREE.Matrix4(), scale3 = new THREE.Vector3();
    for (let z = Math.max(1, cz - radius); z < Math.min(height, cz + radius); z++) {
      for (let x = Math.max(1, cx - radius); x < Math.min(width, cx + radius); x++) {
        // A snapped centre can be at most half a tile away on each axis.
        const dx = Math.max(0, Math.abs(x - cx) - tile / 2);
        const dz = Math.max(0, Math.abs(z - cz) - tile / 2);
        const span2 = dx * dx + dz * dz;
        if (span2 > (SEDGE_REACH + 1) ** 2) continue;
        // Put flowers in the cores of irregular patches and soft sedge
        // on their margins. Perturb only the boundary, not the full field.
        const wx = x - width/2, wz = z - height/2;
        const sweep = Math.sin(wx*.51+wz*.22+1.4*Math.sin(.27*wz))
          + .73*Math.cos(wz*.54-wx*.29) + .46*Math.sin(.28*wx-.19*wz);
        const density = sweep + .36*(hashInts01(seed+12,x,z)-.5);
        const spray = density > 1.02;
        // Keep the placement of each grass blade and the gaps between
        // clumps stable when optional decorations are switched off.
        const flowers = density > 1.53 && hashInts01(seed+24,x,z) > .23;
        if (spray && (!flowers || this.remodel)) {
          const y = grassHeight(state, this.blocked, x, z);
          if (y === null) continue;
          const patch = this.batch(flowers ? 'flowers' : 'sedge');
          const size = flowers ? .38 + .33*hashInts01(seed+23,x,z) + .06*Math.min(1,(density-1.53)*2.7)
            : .73 + .26*hashInts01(seed+14,x,z);
          const rise = size*(.65+.20*sweep+.35*(hashInts01(seed+18,x,z)-.5));
          m.makeRotationY(6.28*hashInts01(seed+13,x,z));
          m.scale(scale3.set(size,rise,size));
          const lean = (flowers ? .048 : .134)*(hashInts01(seed+21,x,z)-.5);
          m.elements[4] += lean;
          m.elements[6] += .53*lean;
          // Smaller sprays have more room to move off the grid. Reserve
          // the outer .385 radii for a leaning stem in a full gust.
          const jitter = flowers ? .92 - .77*size : .072;
          m.setPosition(wx+jitter*(hashInts01(seed+16,x,z)-.5),y,wz+jitter*(hashInts01(seed+17,x,z)-.5));
          patch.add(m);
        }
        if (span2 > (MEADOW_REACH + 1) ** 2) continue;
        const t = state.cells[z]?.[x]?.terrain;
        if (t?.type === TerrainType.Mountain && grassHeight(state, this.blocked, x, z) !== null) {
          for (let i = 0; i < 4; i++) {
            const [dx, dz] = edges[i]!;
            const n = state.cells[z + dz]?.[x + dx];
            if (!n || (n.terrain && (n.terrain.type !== TerrainType.Mountain || n.terrain.elevation >= t.elevation))) continue;
            const rim = this.batch('rim');
            m.makeRotationY(i * Math.PI / 2);
            const variation = hashInts01(seed + i, x, z);
            m.scale(scale3.set(.64 + variation * .5, .56 + .79 * variation, 1));
            m.setPosition(x - width / 2, surfaceY(t.elevation), z - height / 2);
            rim.add(m);
          }
        }
        if (spray) continue;
        const patch = hashInts01(seed, x >> 2, z >> 2) * 0.56
          + hashInts01(seed + 7, (x + 1) >> 1, (z - 1) >> 1) * 0.44;
        if (hashInts01(seed + 1, x, z) > 0.26 + 0.61 * patch) continue;
        const y = grassHeight(state, this.blocked, x, z);
        if (y === null) continue;
        const p = hashInts01(seed + 2, x, z);
        const kind = p < 0.032 ? 'shrub' : p > 0.962 ? 'litter' : 'grass';
        if (!this.remodel && kind !== 'grass') continue;
        const batch = this.batch(kind);
        const scale = 0.63 + 0.47 * hashInts01(seed + 3, x, z);
        m.makeRotationY(hashInts01(seed + 4, x, z) * 2 * Math.PI).multiplyScalar(scale);
        if (kind === 'grass') {
          // Keep the clump inside its former footprint, mixing prostrate
          // rosettes and taller narrow pairs along the meadow.
          const age = hashInts01(seed + 42,x,z);
          m.scale(scale3.set(.7+.3*age,.47+.53*age,1.-.39*age));
        }
        m.elements[15] = 1;
        const jitter = kind === 'shrub' ? 0.06 : 0.205;
        m.setPosition(x - width / 2 + jitter * (hashInts01(seed + 5, x, z) * 2 - 1), y,
          z - height / 2 + jitter * (hashInts01(seed + 6, x, z) * 2 - 1));
        batch.add(m);
      }
    }
    return true;
  }

  dispose(): void {
    for (const { mesh } of this.batches.values()) {
      this.scene.remove(mesh);
      mesh.dispose();
      mesh.geometry.dispose();
    }
    this.batches.clear();
    this.state = undefined;
  }
}
