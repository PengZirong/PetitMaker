import { hashInts01 } from '../../../../core/base/hash';
import type { Pt } from '../../../shared/terrain/quadrant-poly';
import { area2 } from '../mesh-emit';

const length = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const dir = (a: Pt, b: Pt): Pt => [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])];
const offset = (p: Pt, u: Pt, d: number): Pt => [p[0] + u[0] * d, p[1] + u[1] * d];
const seed = (p: Pt) => hashInts01(Math.round(p[0] * 32), Math.round(p[1] * 32));

/** Work on the joined boundary, including holes. A bend can borrow almost a full
 * cell from a straight run, but two opposing bends must share a short side. Keep
 * the original mesher for player-authored cuts and sampled curves. */
export function trailOutline(points: Pt[], atLanding: (p: Pt) => boolean, paved = false): { outer: Pt[]; core: Pt[] } | undefined {
  // An inside junction is a fan of coincident vertices before the first inset.
  const unique = points.filter((p, i) => length(p, points[(i + 1) % points.length]!) > 1e-6);
  if (unique.some((p, i) => {
    const q = unique[(i + 1) % unique.length]!;
    return p[0] !== q[0] && p[1] !== q[1];
  })) return;
  const corners = unique.filter((p, i) => area2(unique[(i + unique.length - 1) % unique.length]!, p,
    unique[(i + 1) % unique.length]!) !== 0);
  const n = corners.length;
  if (n < 4) return;
  const convex = corners.map((p, i) => area2(corners[(i + n - 1) % n]!, p, corners[(i + 1) % n]!) > 0);
  const radius = corners.map((p, i) => {
    if (!convex[i]) return 0;
    const before = (i + n - 1) % n, after = (i + 1) % n;
    const allowance = (j: number) => length(p, corners[j]!) * (convex[j] ? .48 : .93);
    const bend = paved ? .254 + .126 * seed(p) : .74 + .18 * seed(p);
    return Math.min(atLanding(p) ? (paved ? .088 : .25) : bend, allowance(before), allowance(after));
  });

  const outer: Pt[] = [], core: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    const p = corners[i]!, q = corners[next]!;
    const u = dir(corners[(i + n - 1) % n]!, p), v = dir(p, q);
    const r = radius[i]!;
    const centre = offset(offset(p, u, -r), v, r);
    // Interior lies left of travel. On a re-entrant bend the grass is
    // rounded into the path, never filling the neighbouring unpaved cell.
    const width = r ? Math.min(r * .84, .21 + .105 * seed(p)) : .29 + .105 * seed(p);
    const inset = paved ? Math.min(width, .148 + .087 * seed(p)) : width;
    const steps = r ? 7 : 5;
    for (let j = 0; j <= steps; j++) {
      const theta = Math.PI * .5 * j / steps;
      const c = j === steps ? 0 : Math.cos(theta), s = Math.sin(theta);
      const normal: Pt = [-u[1] * c - v[1] * s, u[0] * c + v[0] * s];
      const swell = 2 * c * s;
      outer.push(offset(centre, normal, r ? -r : .041));
      core.push(offset(centre, normal, inset - r + (r ? -.025 : .043) * swell));
    }
    // Vary the inward reach, leaving the outside on its grid edge. Short
    // paired rings also prevent a single tuft stretching down a whole block.
    const run = length(p, q) - r - radius[next]!;
    const intervals = Math.ceil(run / .46);
    for (let j = 1; j < intervals; j++) {
      const pt = offset(p, v, r + j * run / intervals);
      outer.push(pt);
      const shoulder = paved ? .157 + .143 * seed(pt) ** 2 : .18 + .21 * seed(pt) ** 2;
      core.push(offset(pt, [-v[1], v[0]], shoulder));
    }
  }
  return { outer, core };
}
