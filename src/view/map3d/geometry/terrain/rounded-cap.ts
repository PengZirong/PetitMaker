import type { MeshData } from '../types';
import type { Rgb } from '../../draw/palette';
import { quad } from '../mesh-emit';

type Point = [number, number, number];
/** West, east, north, south. Only an exposed edge consumes any part of the top.
 * The last point of the quarter circle is exactly on the original wall. */
export const CAP_RADIUS = 0.13;
const arc = [0, 1, 2, 3, 4].map(i => {
  const angle = Math.PI * i / 8;
  return [i === 4 ? 0 : CAP_RADIUS * (1 - Math.sin(angle)), i === 0 ? 0 : CAP_RADIUS * (1 - Math.cos(angle))] as const;
});

export function roundedCap(mesh: MeshData, x: number, z: number, height: number, exposed: readonly boolean[], color: Rgb, seal: readonly boolean[] = []): void {
  const [west, east, north, south] = exposed;
  // March around the cap, joining the two rolls at a convex corner along their mitre.
  const open = [west, south, east, north];
  let previous: Point[] = [];
  for (const [inset, drop] of arc) {
    const x0 = x + (west ? inset : 0), x1 = x + 1 - (east ? inset : 0);
    const z0 = z + (north ? inset : 0), z1 = z + 1 - (south ? inset : 0);
    const y = height - drop;
    const ring: [Point, Point, Point, Point] = [[x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0]];
    if (!previous.length) quad(mesh, ring, color);
    else for (let i = 0; i < 4; i++) {
      if (!open[i]) continue;
      const j = (i + 1) % 4;
      quad(mesh, [previous[i]!, ring[i]!, ring[j]!, previous[j]!], color);
    }
    // At a re-entrant corner the neighbouring cap may be flat. Fill the gap between
    // that cap and this arc, but never add a vertical fin between two matching rolls.
    if (previous.length) for (let i = 0; i < 4; i++) {
      if (!seal[i] || open[i] === open[(i + 3) % 4]) continue;
      const anchor: Point = [i < 2 ? x : x + 1, height, i === 0 || i === 3 ? z : z + 1];
      const base = mesh.positions.length / 3;
      mesh.positions.push(...anchor, ...previous[i]!, ...ring[i]!);
      mesh.colors.push(...color, ...color, ...color);
      mesh.index.push(base, base + 1, base + 2);
    }
    previous = ring;
  }
}
