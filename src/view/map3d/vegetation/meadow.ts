import * as THREE from 'three';
import { hashInts01 } from '../../../core/base/hash';
import { isGrassZone } from '../../../core/game/zones';
import { TerrainType, type GridState } from '../../../core/model/types';
import { objectOccupancyMask } from '../../../state/objects/object-geometry';
import { surfaceY } from '../geometry/coords';
import { ensureFadeRadius } from '../draw/proximity-fade';
import { PlantShape, radial } from './shapes';

const kinds = ['grass', 'flowers', 'shrub', 'litter', 'rim', 'sedge'] as const;
type Kind = typeof kinds[number];
const seed = 229;
const tile = 8;
// Leave half a snap step plus a cell of jitter outside the fade interval.
// No blade is visible in the strip replaced when the focus crosses a tile.
export const MEADOW_REACH = 23;
export const SEDGE_REACH = 39;
const radius = SEDGE_REACH + tile / 2 + 1;
const edges = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;

function groundShape(kind: Kind): THREE.BufferGeometry {
  const g = new PlantShape();
  const deep = new THREE.Color('#4e9638'), light = new THREE.Color('#d5e876');
  if (kind === 'sedge') {
    // A folded spray of long blades and an arched seed stalk, rooted in one
    // buildable grass tile. Kept low enough to see the ground underneath.
    const olive = new THREE.Color('#487a33'), straw = new THREE.Color('#f1d875');
    for (let i = 0; i < 9; i++) {
      const angle = i * 2.4, reach = .18 + .11 * hashInts01(seed, i);
      g.leaf(radial(angle,.037,0), radial(angle,reach,.31 + .129*Math.sin(i*2)),
        .071, [olive, i%3 ? light : new THREE.Color('#85bd4a')], [.068]);
    }
    const tip = new THREE.Vector3(.121,.472,.07);
    g.leaf(new THREE.Vector3(), tip, .022, [olive, light], [.065]);
    g.leaf(tip, new THREE.Vector3(.063,.116,.047),.038,[straw,light],[.084,.065]);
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
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4 + 0.82;
      g.leaf(radial(a, 0.105, 0), radial(a, 0.083, 0.146 - i * 0.012), 0.051, [deep, light], [0.025]);
    }
    if (kind === 'flowers') for (let i = 0; i < 3; i++) {
      const head = radial(i * 2.09, 0.113, 0.19 + i * 0.054);
      const petal = new THREE.Color(i === 0 ? '#ffe032' : i === 1 ? '#ffbb97' : '#fffce6');
      g.leaf(new THREE.Vector3(), head, 0.021, [deep, deep], [0.038]);
      for (let j = 0; j < 5; j++) g.leaf(head, radial(1.257 * j, 0.096, 0.032), 0.054,
        [new THREE.Color('#ffbb2e'), petal], [0.045, 0.036]);
    }
  }
  const geometry = g.geometry();
  // -3 denotes longer-lived sprays, -2 short grass and -1 tree blossoms.
  const paint = geometry.getAttribute('aLeafPaint');
  for (let i = 0; i < paint.count; i++) paint.setZ(i, kind === 'sedge' ? -3 : -2);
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
  count = 0;

  constructor(kind: Kind, mat: THREE.Material) {
    const span = kind === 'sedge' ? radius : MEADOW_REACH + tile/2 + 1;
    const capacity = (span * 2) ** 2;
    this.visible = new Uint16Array(capacity);
    const mesh = this.mesh = new THREE.InstancedMesh(groundShape(kind), mat, capacity);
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
    matrix.toArray(this.placements, 16 * this.count++);
  }

  select(planes: THREE.Plane[] | undefined, rebuild: boolean): void {
    const { placements, visible, mesh } = this;
    const buffer = mesh.instanceMatrix;
    let n = 0, dirty = rebuild;
    for (let i = 0; i < this.count; i++) {
      const offset = 16 * i;
      if (planes) {
        const x = placements[offset + 12]!, y = placements[offset + 13]!, z = placements[offset + 14]!;
        // The whole blade, with scale, shear and maximum gust, fits inside
        // 1.25 cells around the root. Sloping frusta need root Y as well.
        // Only test the four side planes: fitNear runs later in the frame.
        let outside = false;
        for (let j = 0; j < 4; j++) {
          const { normal, constant } = planes[j]!;
          if (x*normal.x + y*normal.y + z*normal.z + constant < -1.25) {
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
  private state?: GridState;
  private blocked: Uint8Array = new Uint8Array(0);
  private objects = -1;
  private cells = -1;
  private window = '';

  constructor(private scene: THREE.Scene, private mat: THREE.Material) {}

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
      if (!rebuild && this.clipped && this.clip.equals(this.lastClip)) return;
      this.lastClip.copy(this.clip);
      this.frustum.setFromProjectionMatrix(this.clip);
    } else if (!rebuild && !this.clipped) return;
    this.clipped = !!camera;
    for (const batch of this.batches.values()) batch.select(camera ? this.frustum.planes : undefined,rebuild);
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
    const m = new THREE.Matrix4();
    for (let z = Math.max(1, cz - radius); z < Math.min(height, cz + radius); z++) {
      for (let x = Math.max(1, cx - radius); x < Math.min(width, cx + radius); x++) {
        // A snapped centre can be at most half a tile away on each axis.
        const dx = Math.max(0, Math.abs(x - cx) - tile / 2);
        const dz = Math.max(0, Math.abs(z - cz) - tile / 2);
        const span2 = dx * dx + dz * dz;
        if (span2 > (SEDGE_REACH + 1) ** 2) continue;
        // Bent strips of tall grass fill negative space beyond the short
        // meadow window. The same strips remain when the focus moves.
        const sweep = Math.sin(x*.51+z*.22+1.4*Math.sin(.27*z))
          + .73*Math.cos(z*.54-x*.29) + .46*Math.sin(.28*x-.19*z);
        const spray = sweep + .82*hashInts01(seed+12,x,z) > 1.83;
        if (spray) {
          const y = grassHeight(state, this.blocked, x, z);
          if (y !== null) {
            const patch = this.batch('sedge');
            const size = .64 + .46*hashInts01(seed+14,x,z);
            m.makeRotationY(6.28*hashInts01(seed+13,x,z));
            m.scale(new THREE.Vector3(size, size*(.52+.22*sweep+.39*(hashInts01(seed+18,x,z)-.5)), size));
            // Shear above the root only. Avoid identical paired tips.
            const lean = .27*(hashInts01(seed+21,x,z)-.5);
            m.elements[4] += lean;
            m.elements[6] += .53*lean;
            m.setPosition(x-width/2+.14*(hashInts01(seed+16,x,z)-.5),y,z-height/2+.14*(hashInts01(seed+17,x,z)-.5));
            patch.add(m);
          }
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
            m.scale(new THREE.Vector3(.64 + variation * .5, .56 + .79 * variation, 1));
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
        const flowers = hashInts01(seed + 8, x >> 1, z >> 1) > 0.74 ? 0.43 : 0.096;
        const kind = p < 0.032 ? 'shrub' : p < flowers ? 'flowers' : p > 0.962 ? 'litter' : 'grass';
        const batch = this.batch(kind);
        const scale = 0.63 + 0.47 * hashInts01(seed + 3, x, z);
        m.makeRotationY(hashInts01(seed + 4, x, z) * 2 * Math.PI).multiplyScalar(scale);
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
