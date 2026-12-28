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
function fringe(mesh: MeshData, at: Along, length: number, seed: number, color: Rgb): void {
  const count = Math.max(1, Math.round(length * 11));
  for (let i = 0; i < count; i++) {
    const v = sample(seed, i + .13), span = length / count;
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
  const tint = .4 + seed * .26;
  const point = (p: Point, light: number) => {
    mesh.positions.push(...p);
    const c = tint * light;
    mesh.colors.push(c, c * .987, c * 1.022);
  };
  point(at(s + .013, .102, SEA_Y + .032 + .094 * size), 1.15);
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * i / 3 + seed;
    const radius = (.77 + .23 * sample(i, seed)) * size;
    point(at(s + .139 * radius * Math.cos(a), .085 + .054 * radius * Math.sin(a), SEA_Y - .031), .86);
    mesh.index.push(base, base + 1 + (i + 1) % 6, base + 1 + i);
  }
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
  if (!sea && length > .085) fringe(mesh, at, length, seed, color);
  // Do not scatter on fine manually trimmed slivers or over their ends.
  if (length < .36) return;
  if (seed < .42) {
    pebble(mesh, at, length * .43, .64 + seed * .84, sample(seed, 1));
    if (length > .47 && seed < .21) pebble(mesh, at, length * .77, .42 + seed * .86, sample(seed, 2));
  }
  if (!sea && seed > .51) tuft(mesh, at, length * .52, seed);
}
