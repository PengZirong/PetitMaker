import type { MeshData } from '../types';
import { getCell } from '../../../../core/model/grid-model';
import { TerrainType } from '../../../../core/model/types';
import { layerToY, waterSurfaceY } from '../coords';
import type { Pt } from '../../../shared/terrain/quadrant-poly';
import type { Region } from './terrain-geometry';
import { basinWall, clearSurface, bedY, SLAB_BED_Y } from './terrain-water-faces';
import { terrainColor, waterColor, bedColor, type Rgb } from '../../draw/palette';
import { quad } from '../mesh-emit';

type Point = [number, number, number];
/** Keep the bevel above the waterline even on a bank one tier deep. */
export const CAP_RADIUS = 0.18;
const arc = [0, 1, 2, 3, 4].map(i => {
  const angle = Math.PI * i / 8;
  return [i === 4 ? 0 : CAP_RADIUS * (1 - Math.sin(angle)), i === 0 ? 0 : CAP_RADIUS * (1 - Math.cos(angle))] as const;
});

// Walk NW → SW → SE → NE. At convex corners with space below, join adjoining rolls with a
// spherical octant, and continue its last arc down the wall. Other joins keep exact grid edges.
const spokes = [[0, -1], [-1, 0], [0, 1], [1, 0]] as const;
const turns = spokes.map(([ax, az], i) => {
  const [bx, bz] = spokes[(i + 1) % 4]!;
  return arc.map(([inset, drop]) => {
    const c = 1 - drop / CAP_RADIUS, s = 1 - inset / CAP_RADIUS;
    return [ax * c + bx * s, az * c + bz * s] as const;
  });
});

function triangle(mesh: MeshData, a: Point, b: Point, c: Point, color: Rgb): void {
  const base = mesh.positions.length / 3;
  mesh.positions.push(...a, ...b, ...c);
  mesh.colors.push(...color, ...color, ...color);
  mesh.index.push(base, base + 1, base + 2);
}

/** Complete ordinary face attributes before marking a special wall or landing triangle. */
function fillSummit(mesh: MeshData, summit: number): void {
  if (!mesh.uv) return;
  const count = mesh.positions.length / 3 * 2;
  while (mesh.uv.length < count) mesh.uv.push(summit, 0);
}

/** A negative preview UV marks a real elevated landing at the foot of the next wall quad.
 *  Carry the mark around a convex corner at the same height as on both straight runs. */
export function markLanding(mesh: MeshData, summit: number, bottom: number): void {
  if (!mesh.uv || bottom <= 0) return;
  fillSummit(mesh, summit);
  for (let k = 0; k < 4; k++) mesh.uv.push(summit, -bottom);
}

// Each of the two banks owns its half of an inside bend. Stop before
// mid-cell so even a one-cell pond keeps some straight wall between turns.
const REACH = .46;
const RADIUS = .24;
const fillet = [0, Math.PI/8, Math.PI/4].map(a => [Math.cos(a), Math.sin(a)] as const);

export interface PoolBend {
  shift: Pt;
  crown: Point[];
}

/** Sweep the same roll as a straight bank around a 45° turn, then run
 * diagonally to the bisector. The neighbour uses the transposed frame:
 * at the join both offsets must coincide at every height, across buckets. */
export function emitPoolBend(r: Region, tier: number, [x, z]: Pt, [nx, nz]: Pt, [tx, tz]: Pt): PoolBend {
  const mesh = r.solid, h = layerToY(tier), col = terrainColor(tier);
  const at = (u: number, v: number, y: number): Point => [x + u*nx + v*tx, y, z + u*nz + v*tz];
  const reverse = nx*tz - nz*tx < 0;
  let crown: Point[] = [];
  let prev: Point[] = [];
  for (const [inset,drop] of arc) {
    const radius = RADIUS + inset;
    const mid = (RADIUS + REACH)/2 - radius*Math.SQRT1_2;
    const row = fillet.map(([c, s]) => at(RADIUS - radius*c, REACH - radius*s, h - drop));
    row.push(at(mid, mid, h - drop));
    if (!prev.length) crown = [...row, at(0, 0, h)];
    for (let i = 1; i < row.length; i++) {
      const a = reverse ? i : i-1, b = reverse ? i-1 : i;
      const p = row[a]!, q = row[b]!;
      if (prev.length) quad(mesh, [prev[a]!, p, q, prev[b]!], col);
      if (inset === 0) {
        const floor = layerToY(tier-1);
        markLanding(mesh, h, waterSurfaceY(tier));
        quad(mesh, [p, [p[0], floor, p[2]], [q[0], floor, q[2]], q], col);
        basinWall(r, [[p[0], p[2]], [q[0], q[2]]], [x + (nx+tx)*.5, z + (nz+tz)*.5], tier);
      }
    }
    prev = row;
  }
  return { shift: [tx*REACH, tz*REACH], crown };
}

// At an outside turn the bank owns both tangent points. Keep a
// short straight reach even opposite an inside bend (.46 cells).
export const POOL_TURN = .44;

/** The same four samples decide where each adjacent water cell stops
 * its straight basin liner, including across bucket boundaries. */
export function poolTurn(r: Region, x: number, z: number, [dx,dz]: readonly [number, number], tier: number): boolean {
  if (!r.rounded || !r.solid.uv || !r.beds) return false;
  const full = (i: number, j: number, type: TerrainType) => {
    const t = getCell(r.state.cells,i,j)?.terrain;
    return t?.type === type && t.elevation === tier && !t.patchOnly && !t.corners?.some(c=>c!=='square');
  };
  return full(x,z,TerrainType.Mountain) && full(x+dx,z,TerrainType.Water)
    && full(x,z+dz,TerrainType.Water) && full(x+dx,z+dz,TerrainType.Water);
}

// Extend only the visible water and its unlit bed into the space
// vacated by the roll. The editable corner and surfaceAt stay square.
function wetCorner(r: Region, tier: number, corner: Pt, a: Point, b: Point): void {
  const [x,z] = corner;
  const surface = waterSurfaceY(tier), floor = tier === 1 ? SLAB_BED_Y : bedY(tier);
  const sector = (mesh: MeshData, y: number, col: Rgb) =>
    triangle(mesh, [x,y,z], [b[0],y,b[2]], [a[0],y,a[2]], col);
  const start = r.water.positions.length/3;
  sector(r.water,surface,waterColor());
  clearSurface(r.water,start);
  sector(r.under,floor,bedColor());
  basinWall(r,[[a[0],a[2]],[b[0],b[2]]],corner,tier);
}

interface CapEdges {
  exposed: readonly boolean[];
  seal: readonly boolean[];
  round?: readonly number[];
  bends?: readonly (PoolBend | undefined)[];
  pool?: { r: Region; tier: number; turns: readonly boolean[] };
}

export function roundedCap(
  mesh: MeshData, [x, height, z]: Point, color: Rgb, { exposed, seal, round = [], bends, pool }: CapEdges,
): void {
  const [west, east, north, south] = exposed;
  const open = [west, south, east, north];
  let previous: Point[][] = [];
  for (const [inset, drop] of arc) {
    const x0 = x + (west ? inset : 0), x1 = x + 1 - (east ? inset : 0);
    const z0 = z + (north ? inset : 0), z1 = z + 1 - (south ? inset : 0);
    const y = height - drop;
    const corners: [Point, Point, Point, Point] = [[x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0]];
    const ring = corners.map((point, i): Point[] => {
      const shift = bends?.[i]?.shift;
      if (shift) return [[point[0] + shift[0], y, point[2] + shift[1]]];
      const outer = pool?.turns[i];
      if (!outer && ((round[i] ?? -1) < 0 || !previous.length)) return [point];
      const radius = outer ? POOL_TURN : CAP_RADIUS;
      const cx = x + (i < 2 ? radius : 1 - radius);
      const cz = z + (i === 0 || i === 3 ? radius : 1 - radius);
      const r = radius - inset;
      return turns[i]!.map(([dx, dz]) => [cx + dx * r, y, cz + dz * r]);
    });
    if (!previous.length) {
      if (!bends && !pool) quad(mesh, corners, color);
      else {
        // Keep the grid corner on the dry side and the tangent on the
        // wet side. The complete perimeter meets both adjoining caps.
        const center: Point = [x + .5, y, z + .5];
        const rim = ring.flatMap((points, i) => {
          const turn = bends?.[i];
          if (!turn) return points;
          return open[i] ? [...turn.crown].reverse() : turn.crown;
        });
        for (let i = 0; i < rim.length; i++) triangle(mesh, center, rim[i]!, rim[(i+1)%rim.length]!, color);
      }
    } else for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const prev = previous[i]!, next = ring[i]!;
      if (open[i]) quad(mesh, [prev[prev.length - 1]!, next[next.length - 1]!, ring[j]![0]!, previous[j]![0]!], color);
      for (let k = 1; k < next.length; k++) {
        const a = next[k - 1]!, b = next[k]!;
        if (prev.length === 1) triangle(mesh, prev[0]!, a, b, color);
        else quad(mesh, [prev[k - 1]!, a, b, prev[k]!], color);
        if (inset === 0) {
          if (pool?.turns[i]) {
            const { r, tier } = pool;
            const floor = layerToY(tier-1);
            markLanding(mesh,height,waterSurfaceY(tier));
            quad(mesh, [a, [a[0],floor,a[2]], [b[0],floor,b[2]], b], color);
            wetCorner(r,tier,[i < 2 ? x : x+1, i === 0 || i === 3 ? z : z+1],a,b);
            continue;
          }
          const floor = round[i]!, bottom = layerToY(floor);
          const lowA: Point = [a[0], bottom, a[2]], lowB: Point = [b[0], bottom, b[2]];
          for (let e = floor + 1; layerToY(e) <= height; e++) {
            const lo = layerToY(e - 1), hi = Math.min(y, layerToY(e));
            if (e === floor + 1) markLanding(mesh, height, bottom);
            quad(mesh, [[a[0],hi,a[2]], [a[0],lo,a[2]], [b[0],lo,b[2]], [b[0],hi,b[2]]], terrainColor(e));
          }
          if (floor > 0) {
            const foot: Point = [i < 2 ? x : x + 1, bottom, i === 0 || i === 3 ? z : z + 1];
            // The wedge belongs to the lower terrace, outside the wall.
            fillSummit(mesh, height);
            triangle(mesh, foot, lowB, lowA, terrainColor(floor));
            fillSummit(mesh, bottom);
          }
        }
      }
      // Cap the exposed end of an arc beside a flat neighbour, never between two matching rolls.
      if (bends?.[i] || !seal[i] || open[i] === open[(i + 3) % 4]) continue;
      const anchor: Point = [i < 2 ? x : x + 1, height, i === 0 || i === 3 ? z : z + 1];
      triangle(mesh, anchor, prev[0]!, next[0]!, color);
    }
    previous = ring;
  }
}
