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

// The fringe sits on the preserved slab edge. A single triangle per notch
// projects away from the bank so snow shading catches the same outline.
function fringe(mesh: MeshData, at: Along, length: number, seed: number, color: Rgb, insetA: boolean, insetB: boolean): void {
  const count = Math.max(1, Math.round(length * (8 + seed * 7)));
  for (let i = 0; i < count; i++) {
    const v = sample(seed, i + .13), span = length / count;
    if (v < .17 || (insetA && i*span < .21) || (insetB && (count-1-i)*span < .21)) continue;
    const start = mesh.positions.length / 3;
    mesh.positions.push(...at(i*span, 0, GROUND_SLAB_Y),
      ...at((i+.3+.4*v)*span, .037+.062*v, GROUND_SLAB_Y+.006+.024*v),
      ...at((i+1)*span, 0, GROUND_SLAB_Y));
    mesh.colors.push(...color, ...color, ...color);
    mesh.index.push(start, start+1, start+2);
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
function pebble(mesh: MeshData, at: Along, s: number, size: number, seed: number): void {
  const base = mesh.positions.length / 3;
  const tint = .31 + seed * .26;
  const point = (p: Point, light: number) => {
    mesh.positions.push(...p);
    const c = tint * light;
    mesh.colors.push(c, c * .987, c * 1.022);
  };
  point(at(s + .013, .161, SEA_Y + .039 + .126 * size), 1.15);
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * i / 3 + seed;
    const radius = (.77 + .23 * sample(i, seed)) * size;
    point(at(s + .154 * radius * Math.cos(a), .143 + .114 * radius * Math.sin(a), SEA_Y - .025), .86);
    mesh.index.push(base, base + 1 + (i + 1) % 6, base + 1 + i);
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
    quad(mesh, [prev[0], next[0], next[1], prev[1]], color);
    prev = next;
  }
  // Carry the same broken turf edge around the curve so it does not
  // terminate abruptly at a bare semicircle of sediment.
  fringe(r.ground,around,arcLength,seed,color,false,false);
  if (seed > .32) tuft(r.ground,around,arcLength*(.25+seed*.48),seed);
}

/** The directed segment has water on its left. Preserve both the exact top
 * contour and original bottom. The preview pulls only the intervening bank
 * out into the water by at most .14 cells. Picking still uses surfaceAt. */
export function shoreProfile(r: Region, a: Pt, b: Pt, bottom: number, color: Rgb, sea: boolean): void {
  const mesh = r.ground;
  if (!r.rounded || !r.solid.uv) {
    quad(mesh, [[a[0], bottom, a[1]], [b[0], bottom, b[1]],
      [b[0], GROUND_SLAB_Y, b[1]], [a[0], GROUND_SLAB_Y, a[1]]], color);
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
    const depth = straight ? .061 + .076 * sample(x, z) : 0;
    const toe: Point = [x - dz * depth, SEA_Y - .033, z + dx * depth];
    const ledge: Point = [x - dz * depth * .56, .021 + .039 * sample(z - 4, x), z + dx * depth * .56];
    return [[x, bottom, z], toe, ledge, [x, GROUND_SLAB_Y, z]];
  };
  const seed = sample((a[0] + b[0]) * .5, (a[1] + b[1]) * .5);
  const segments = length > .72 ? 2 : 1;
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
  if (!sea && length > .085) fringe(mesh, at, length, seed, color, inlet, inside(length+.02));
  // Do not scatter on fine manually trimmed slivers or over their ends.
  if (length < .36) return;
  if (!sea && (dx === 0 || dz === 0)) bend(r, at, seed, color);
  if (inlet) {
    // Nest an asymmetric group of stones against the toe of each inward turn.
    if (seed > .24) pebble(mesh, at, .19 + .094*seed, .83 + .32*seed, seed);
    if (seed > .63) pebble(mesh, at, .132, .62, sample(seed, 3));
  } else if (seed < .42) {
    pebble(mesh, at, length * .43, .64 + seed * .84, sample(seed, 1));
    if (length > .47 && seed < .21) pebble(mesh, at, length * .77, .42 + seed * .86, sample(seed, 2));
  }
  if (!sea && !inlet && seed > .51) tuft(mesh, at, length * .52, seed);
}
