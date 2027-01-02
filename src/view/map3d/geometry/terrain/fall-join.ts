import type { Rgb } from '../../draw/palette';
import type { MeshData } from '../types';

type Point = [number, number, number];

/** Two curtains can start on different lips or strike different surfaces.
 * Join their profiles in the plane shared by both cells. At each height,
 * use the actual triangle edge, extending a shorter edge vertically below
 * its landing. No stretched cap over a neighbour with the same profile. */
export function joinFallColumns(
  mesh: MeshData, a: Point[], b: Point[], out: readonly [number, number], color: Rgb,
): number[] {
  // For each new vertex, retain which of the two falling edges it
  // follows. The connecting face borrows that edge's stream coordinates.
  const weights: number[] = [];
  const levels = [...new Set([...a,...b].map(p => p[1]))].sort((x,y) => y-x);
  const along = (p: Point, q: Point) => (q[0]-p[0])*out[0] + (q[2]-p[2])*out[1];
  const at = (path: Point[], y: number): Point => {
    const i = path.findIndex(p => p[1]<=y);
    const lo = path[i<0 ? path.length-1 : i]!;
    if (i<0) return [lo[0],y,lo[2]];
    if (lo[1]===y) return lo;
    const hi = path[i-1]!;
    const t = (y-hi[1])/(lo[1]-hi[1]);
    return [hi[0]+t*(lo[0]-hi[0]),y,hi[2]+t*(lo[2]-hi[2])];
  };
  const triangle = (p: Point, q: Point, r: Point, w: number) => {
    weights.push(0,1,w);
    const k = mesh.positions.length/3;
    mesh.positions.push(...p,...q,...r);
    mesh.colors.push(...color,...color,...color);
    mesh.index.push(k,k+1,k+2);
  };
  let left = a[0]!, right = b[0]!;
  for (const y of levels.slice(1)) {
    const l = at(a,y), r = at(b,y);
    const high = along(left,right), low = along(l,r);
    // A faster rear jet can pass the front one. Split their crossing
    // instead of drawing the two halves of a bow-tie on top of each other.
    if (high*low < 0) {
      const u = high/(high-low);
      const crossing: Point = [
        left[0]+u*(l[0]-left[0]), left[1]+u*(y-left[1]), left[2]+u*(l[2]-left[2]),
      ];
      triangle(left,right,crossing,.5);
      triangle(l,r,crossing,.5);
    } else {
      if (high!==0) triangle(left,right,l,0);
      if (low!==0) triangle(l,right,r,1);
    }
    left = l;
    right = r;
  }
  return weights;
}
