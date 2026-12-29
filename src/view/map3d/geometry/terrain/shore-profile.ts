import { isSandZone } from '../../../../core/game/zones';
import { getCell } from '../../../../core/model/grid-model';
import type { Pt } from '../../../shared/terrain/quadrant-poly';
import type { Rgb } from '../../draw/palette';
import { GROUND_SLAB_Y, SEA_Y, zoneSurface } from '../coords';
import { quad } from '../mesh-emit';
import type { MeshData } from '../types';
import type { Region } from './terrain-geometry';

type Point = [number, number, number];
type Along = (distance: number, out: number, height: number) => Point;

// Coordinates belong to the map, not to a render bucket. In particular the
// two endpoints of adjoining straight slopes must use identical samples.
function sample(x: number, z: number): number {
  const n = Math.sin(x * 14.173 + z * 37.752) * 23472.11;
  return n - Math.floor(n);
}

// Tuck the tips down over the bank. Upward spikes cast isolated dark
// triangles on the flat slab and leave the bare rim exposed in side views.
function fringe(mesh: MeshData, at: Along, length: number, seed: number,
  { color, insetA, insetB }: { color: Rgb; insetA?: boolean; insetB?: boolean }): void {
  // Wider clumps alternate with short tips. A shared low-frequency
  // envelope prevents a repeated row of sawteeth on long straight runs.
  const count = Math.max(1, Math.round(length * (4 + seed * 3)));
  const span = length / count;
  for (let i = 0; i < count; i++) {
    const v = sample(seed, i + .13);
    if (v < .07 || (insetA && i*span < .39) || (insetB && (count-1-i)*span < .39)) continue;
    const start = mesh.positions.length / 3;
    const mid = (i+.36+.28*v)*span;
    const [x,,z] = at(mid,0,0);
    const roll = .5+.5*Math.sin(x*2.37+z*3.47+.88*Math.sin(x*5.18-z*4.17));
    const depth = .071+.042*roll+.024*v;
    const drop = .023+.054*v;
    const left = i*span, right = left+span;
    // Anchor at the exact bank edge. The two outward shoulders lean
    // asymmetrically so that neighbouring hanging blades overlap in profile.
    mesh.positions.push(...at(left, 0, GROUND_SLAB_Y),
      ...at(left+.072*span, depth*.68, GROUND_SLAB_Y-.015),
      ...at(mid-.155*span, depth*.94, GROUND_SLAB_Y-.029),
      ...at(mid+.134*span, depth, GROUND_SLAB_Y-drop),
      ...at(right-.094*span, depth*.71, GROUND_SLAB_Y-.019),
      ...at(right, 0, GROUND_SLAB_Y));
    for (let j=0; j<6; j++) mesh.colors.push(...color);
    mesh.index.push(start,start+1,start+2,start,start+2,start+4,start+2,start+3,start+4,start,start+4,start+5);
  }
}

function tuft(mesh: MeshData, at: Along, s: number, seed: number): void {
  for (let i = 0; i < 4; i++) {
    const sign = i % 2 ? 1 : -1;
    const v = sample(seed, i);
    const x = s + sign * v * .045;
    const start = mesh.positions.length / 3;
    mesh.positions.push(...at(x - .026, .004, .045), ...at(x + .026, .015, .048),
      ...at(x + sign * (.025 + .055 * seed), .022 + v * .094, .109 + v * .103));
    mesh.colors.push(.28, .42, .15, .36, .52, .16, .69, .86, .25);
    mesh.index.push(start, start + 1, start + 2);
  }
}

// One faceted cap emerges from the slope, without a separate material or
// instance list. The lip of the cap is buried below the local waterline.
function pebble(mesh: MeshData, at: Along, s: number,
  { size, seed, sea }: { size: number; seed: number; sea: boolean }): void {
  const base = mesh.positions.length / 3;
  // A flattened, offset shoulder instead of the point of a cone. Use
  // five shared wall vertices and a small tilted crown, sunk into the bed.
  // Keep river pebbles on the cool side of the sand/grass classifier in
  // ground-material. A warm grey would be overwritten with ochre sand.
  // Stagger the river bed below the surface. Only the highest stones
  // break through. Submerged ones receive the water material above them.
  const tint = sea ? .34 + seed * .23 : .34 + seed * .16;
  const sink = sea ? 0 : .054 + .033*seed;
  const cap = (sea ? .083 + .081*seed : .053 + .049*seed) * size;
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * .4 * i + seed;
    const radius = (.79 + .21 * sample(i, seed)) * size;
    const x = .17 * radius * Math.cos(a), z = .123 * radius * Math.sin(a);
    mesh.positions.push(...at(s + x, .148 + z, SEA_Y - .032 - sink),
      ...at(s + x * .68 + .014, .143 + z * .59, SEA_Y - sink + cap * (.68 + .25*Math.sin(a+seed))));
    const c = tint*(.87+.16*Math.cos(a-.21)), rim = tint*(1.02+.12*Math.sin(a));
    if (sea) mesh.colors.push(c, c*.965, c*.82, rim, rim*.989, rim*(.81+.16*seed));
    else mesh.colors.push(c*.54, c*.71, c*.77, rim*.90, rim, rim*(1.01+.09*seed));
    const k = base+2*i, next = base+2*((i+1)%5);
    mesh.index.push(k,next+1,next, k,k+1,next+1);
    if (i >= 2) mesh.index.push(base+1,k+1,k-1);
  }
}

// At an inside bend only one quadrant is wet. A short turf overhang
// bridges its two banks; the river mesh and the editable corner stay put.
// Each directed loop visits a corner once, at the start of the outgoing edge.
function bend(r: Region, at: Along, seed: number, color: Rgb): void {
  const reach = .412 + .071 * seed;
  const wet = (s: number, out: number) => {
    const [x, , z] = at(s, out, 0);
    return r.riverbed.submergedAt(x, z);
  };
  if (wet(-.04,.04) || wet(.04,-.04) || wet(-.04,-.04)) return;
  // Leave hand-cut corners alone, including narrow diagonal channels.
  for (const d of [.025, reach]) {
    if (!wet(d,.017) || !wet(.017,d) || wet(-.017,d) || wet(d,-.017)) return;
  }
  const arcLength = Math.PI * .5 * reach;
  const around: Along = (distance, extra, h) => {
    const t = distance / arcLength;
    const angle = Math.PI * .5 * t;
    const s = reach * (1 - Math.cos(angle)), out = reach * (1 - Math.sin(angle));
    const ripple = .017 * Math.sin(3*Math.PI*t+seed*3) * Math.sin(Math.PI*t);
    return at(s+(extra+ripple)*Math.cos(angle),out+(extra+ripple)*Math.sin(angle),
      h - .011*Math.sin(Math.PI*t));
  };
  const edge = (t: number) => {
    const d = t*arcLength;
    return [around(d,0,GROUND_SLAB_Y),around(d,.052,SEA_Y-.019)] as const;
  };
  const root = at(0,0,GROUND_SLAB_Y);
  let prev = edge(0);
  for (let i = 1; i <= 5; i++) {
    const next = edge(i/5);
    const mesh = r.ground, k = mesh.positions.length / 3;
    mesh.positions.push(...root, ...prev[0], ...next[0]);
    mesh.colors.push(...color, ...color, ...color);
    mesh.index.push(k,k+1,k+2);
    quad(mesh, [prev[0], prev[1], next[1], next[0]], color);
    prev = next;
  }
  // Carry the same broken turf edge around the curve so it does not
  // terminate abruptly at a bare semicircle of sediment.
  fringe(r.ground,around,arcLength,seed,{color});
  if (seed > .32) tuft(r.ground,around,arcLength*(.25+seed*.48),seed);
}

// The sand slope in the adjacent sea cell already closes the whole
// shoreline. Keep its backing wall vertical to avoid intersecting the
// rolled mesh with a second bevel or burying a second row of pebbles.
// The frame outside the authored rectangle has no corresponding slope.
function coveredByBeach(r: Region, a: Pt, b: Pt): boolean {
  const { width, height } = r.state.template;
  const x = (a[0]+b[0]+width)*.5, y = (a[1]+b[1]+height)*.5;
  const nx = (a[1]-b[1])*.5, ny = (b[0]-a[0])*.5;
  const land = getCell(r.state.cells,Math.floor(x-nx),Math.floor(y-ny));
  if (!isSandZone(land?.zone)) return false;
  const ocean = getCell(r.state.cells,Math.floor(x+nx),Math.floor(y+ny));
  return !!ocean && zoneSurface(ocean.zone) === 'sea';
}

/** The directed segment has water on its left. Preserve both the exact top
 * contour and original bottom. The preview pulls only the intervening bank
 * out into the water by at most .14 cells. Picking still uses surfaceAt. */
export function shoreProfile(r: Region, a: Pt, b: Pt,
  { bottom, color, sea, cut }: { bottom: number; color: Rgb; sea: boolean; cut?: boolean }): void {
  const mesh = r.ground;
  const backed = r.rounded && r.solid.uv && sea && coveredByBeach(r,a,b);
  if (!r.rounded || !r.solid.uv || backed) {
    // The slab and rolled beach already meet at the crest. Recess
    // their internal support so a grazing depth test cannot pick the
    // vertical face over a lit slope. Exposed edges keep the full wall.
    const top = backed && !cut ? GROUND_SLAB_Y-.041 : GROUND_SLAB_Y;
    quad(mesh, [[a[0], bottom, a[1]], [b[0], bottom, b[1]],
      [b[0], top, b[1]], [a[0], top, a[1]]], color);
    return;
  }
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dx = (b[0] - a[0]) / length, dz = (b[1] - a[1]) / length;
  const at: Along = (s, out, y) => [a[0] + dx * s - dz * out, y, a[1] + dz * s + dx * out];
  const wet = (x: number, z: number) => {
    if (!sea) return r.riverbed.submergedAt(x, z);
    const { width, height } = r.state.template;
    const cell = getCell(r.state.cells, Math.floor(x + width / 2), Math.floor(z + height / 2));
    return !cell || zoneSurface(cell.zone) === 'sea';
  };
  const profile = (p: Pt, sign: number): [Point, Point, Point, Point] => {
    const [x, z] = p;
    const u = x + sign * dx * .012, v = z + sign * dz * .012;
    const straight = sign === 0 || (wet(u - dz * .001, v + dx * .001) && !wet(u + dz * .001, v - dx * .001));
    // At an outside turn the banks have different normals. Sweep the
    // shoulder from one normal to the other, leaving the original top and
    // floor vertices fixed. Require three wet quadrants at both scales;
    // narrow cuts and diagonals retain their authored boundary.
    const exposed = !sea && !straight && (dx === 0 || dz === 0) && [.02,.14].every(d => {
      const forward = sign*d;
      const point = (s: number, side: number) => wet(x+dx*s-dz*side,z+dz*s+dx*side);
      return point(forward,d) && point(forward,-d) && point(-forward,d) && !point(-forward,-d);
    });
    const roll = .5+.5*Math.sin(x*2.37+z*3.47+.88*Math.sin(x*5.18-z*4.17));
    const depth = exposed ? .14 : straight ? .045 + .092*(sea ? sample(x,z) : .8*roll+.2*sample(x,z)) : 0;
    const toe: Point = [x - dz * depth, SEA_Y - .033, z + dx * depth];
    const shoulder = depth * (sea ? .56 : .78);
    const ledge: Point = [x - dz * shoulder, .021 + .039 * sample(z - 4, x), z + dx * shoulder];
    const top: Point = [x,GROUND_SLAB_Y,z], base: Point = [x,bottom,z];
    if (exposed && sign < 0) {
      let low = toe, high = ledge;
      for (let k = 1; k <= 4; k++) {
        const angle = k*Math.PI/8;
        const radial = (radius: number, y: number) => at(-radius*Math.sin(angle),radius*Math.cos(angle),y);
        const foot = radial(depth,toe[1]), rim = radial(shoulder,ledge[1]);
        const n = mesh.positions.length/3;
        mesh.positions.push(...top,...high,...rim,...base,...foot,...low);
        mesh.colors.push(...color,...color,...color,...color,...color,...color);
        mesh.index.push(n,n+1,n+2,n+3,n+4,n+5);
        quad(mesh,[high,low,foot,rim],color);
        low = foot;
        high = rim;
      }
    }
    return [base, toe, ledge, top];
  };
  const seed = sample((a[0] + b[0]) * .5, (a[1] + b[1]) * .5);
  const segments = length > .72 || (!sea && length > .36) ? 2 : 1;
  let prev = profile(a, -1);
  for (let i = 1; i <= segments; i++) {
    const next = i === segments ? profile(b, 1) : profile([(a[0]+b[0])*.5,(a[1]+b[1])*.5], 0);
    for (let j = 0; j < 3; j++) {
      quad(mesh, [prev[j]!, next[j]!, next[j+1]!, prev[j+1]!], color);
    }
    prev = next;
  }
  const inside = (s: number) => {
    const [x,,z] = at(s,.02,0);
    return !wet(x,z);
  };
  const inlet = !sea && inside(-.02);
  // The neighbouring arc already carries a turf skirt for most of
  // the last half-cell. Do not push a straight spike through its rim.
  const outlet = !sea && inside(length+.02);
  if (!sea && length > .085) fringe(mesh, at, length, seed, {color, insetA: inlet, insetB: outlet});
  // Do not scatter on fine manually trimmed slivers or over their ends.
  if (length < .36) return;
  if (!sea && (dx === 0 || dz === 0)) bend(r, at, seed, color);
  if (inlet) {
    // Nest an asymmetric group of stones against the toe of each inward turn.
    if (seed > .24) pebble(mesh, at, .19 + .094*seed, { size: .83 + .32*seed, seed, sea });
    if (seed > .63) pebble(mesh, at, .132, { size: .62, seed: sample(seed, 3), sea });
  } else if (seed < (sea ? .42 : .23)) {
    pebble(mesh, at, length * .43, { size: .64 + seed * .84, seed: sample(seed, 1), sea });
    if (length > .47 && seed < (sea ? .21 : .083)) pebble(mesh, at, length * .77, { size: .42 + seed * .86, seed: sample(seed, 2), sea });
  }
  if (!sea && !inlet && !outlet && seed > .51) tuft(mesh, at, length * .52, seed);
}
