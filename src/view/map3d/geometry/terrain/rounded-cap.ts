import type { MeshData } from '../types';
import { layerToY } from '../coords';
import { terrainColor, type Rgb } from '../../draw/palette';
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

interface CapEdges {
  exposed: readonly boolean[];
  seal: readonly boolean[];
  round?: readonly number[];
}

export function roundedCap(
  mesh: MeshData, [x, height, z]: Point, color: Rgb, { exposed, seal, round = [] }: CapEdges,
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
      if ((round[i] ?? -1) < 0 || !previous.length) return [point];
      const cx = x + (i < 2 ? CAP_RADIUS : 1 - CAP_RADIUS);
      const cz = z + (i === 0 || i === 3 ? CAP_RADIUS : 1 - CAP_RADIUS);
      const r = CAP_RADIUS - inset;
      return turns[i]!.map(([dx, dz]) => [cx + dx * r, y, cz + dz * r]);
    });
    if (!previous.length) quad(mesh, corners, color);
    else for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const prev = previous[i]!, next = ring[i]!;
      if (open[i]) quad(mesh, [prev[prev.length - 1]!, next[next.length - 1]!, ring[j]![0]!, previous[j]![0]!], color);
      for (let k = 1; k < next.length; k++) {
        const a = next[k - 1]!, b = next[k]!;
        if (prev.length === 1) triangle(mesh, prev[0]!, a, b, color);
        else quad(mesh, [prev[k - 1]!, a, b, prev[k]!], color);
        if (inset === 0) {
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
      if (!seal[i] || open[i] === open[(i + 3) % 4]) continue;
      const anchor: Point = [i < 2 ? x : x + 1, height, i === 0 || i === 3 ? z : z + 1];
      triangle(mesh, anchor, prev[0]!, next[0]!, color);
    }
    previous = ring;
  }
}
