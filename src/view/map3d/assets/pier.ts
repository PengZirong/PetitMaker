import type { ModelPart } from '../../../config/catalog/model-spec';

type Point = ModelPart['pos'];
const block = (pos: Point, size: Point, color: string): ModelPart => ({ shape: 'box', pos, size, color });

/** A painted flotation ring hooked directly onto the shore-facing rope.
 * Quartered colour bands and an open centre remain legible from the beach. */
function flotationRing(x: number, color: string): ModelPart[] {
  const vertices: Point[] = [];
  const white: Point[] = [], paint: Point[] = [];
  const around = 20, section = 6;
  for (let i = 0; i < around; i++) {
    const angle = (i + .5) * Math.PI * 2 / around;
    const faces = i % 5 < 2 ? paint : white;
    for (let j = 0; j < section; j++) {
      const t = j * Math.PI * 2 / section;
      const r = .365 + .135 * Math.cos(t);
      vertices.push([r * Math.cos(angle), r * Math.sin(angle), .135 * Math.sin(t)]);
      const a = i * section, b = (i + 1) % around * section, k = (j + 1) % section;
      faces.push([a + j, b + j, a + k], [b + j, b + k, a + k]);
    }
  }
  return [block([x, 1.11, 5.841], [.062, .28, .13], '#80614a'),
    { shape: 'mesh', mesh: { vertices, triangles: white }, pos: [x, 1.154, 5.907], size: [.632, .632, .632], color: '#fff8dc' },
    { shape: 'mesh', mesh: { vertices, triangles: paint }, pos: [x, 1.154, 5.907], size: [.632, .632, .632], color }];
}

// A rolled shoulder on each light-painted post cap catches the sky.
const cap: ModelPart['mesh'] = {
  vertices: [[-.5, 0, -.5], [.5, 0, -.5], [.5, 0, .5], [-.5, 0, .5],
    [-.37, 1, -.37], [.37, 1, -.37], [.37, 1, .37], [-.37, 1, .37]],
  triangles: [[4, 6, 5], [4, 7, 6], [0, 4, 1], [1, 4, 5], [1, 5, 2], [2, 5, 6],
    [2, 6, 3], [3, 6, 7], [3, 7, 0], [0, 7, 4]],
};

/** Broken foam lips around the exposed faces of one pile. They share its
 * footprint and local transform. The HQ shader seats this flat strip at the
 * sea plane; the original calibrated bounds and ray geometry stay intact. */
function wash(x: number, z: number, half: number): ModelPart {
  const sign = Math.sign(x);
  const side = .063 + .024 * Math.sin(x * 12.1 + z * 7.3);
  const vertices: Point[] = [
    [-.87 * half, 0, half], [.19 * half, 0, half + side], [.61 * half, 0, half],
    [.47 * half, 0, half], [half, 0, half], [half + side, 0, half + .042],
    [half, 0, -.56 * half], [half + side, 0, .32 * half],
    [-.72 * half, 0, half + .075], [-.26 * half, 0, half + .107], [-.18 * half, 0, half + .065],
  ];
  const triangles: Point[] = [[0, 1, 2], [3, 5, 4], [4, 5, 7], [4, 7, 6], [8, 9, 10]];
  if (sign < 0) {
    for (const point of vertices) point[0] *= -1;
    for (const face of triangles) face.reverse();
  }
  return { shape: 'mesh', pos: [x, -.42, z], size: [1, 1, 1], mesh: { vertices, triangles }, color: '#bcf4f0' };
}

/** The original gangway points along local +Z toward the beach. Work in the station's
 * authored units, including the submerged baseline (-.45) and walking surface (.8). */
export function pier(parts: ModelPart[]): void {
  // Keep the vehicle, its bay markings and the existing two lamps. Replace only
  // the solid yellow slab, parapets and raised yellow patches of this model.
  const removed = new Set(['#f5cf28', '#c79518', '#b58a26', '#4e6b4a', '#d9a94f']);
  const deck = parts.filter(p => !removed.has(p.color));
  const timber = ['#a77160', '#bb8169', '#b87d66', '#9f695e', '#bd826f', '#b57963', '#c58c73'];
  // Wrap the existing vehicle's dark side glazing around the windscreen.
  // All trim remains within its original bay, clear of the boarding aisle.
  deck.push(block([2.9, 2.59, .119], [2.361, .852, .051], '#3d6374'),
    block([2.9, 2.574, .148], [.058, .876, .037], '#f3ead2'),
    block([2.9, 3.437, .101], [2.676, .103, .25], '#eee9cd'),
    block([2.9, 1.096, .537], [3.018, .152, .128], '#56565d'),
    block([2.9, 1.41, .52], [1.38, .39, .066], '#49464a'));
  for (const side of [-1, 1]) {
    deck.push(block([2.9 + side * 1.119, 1.467, .542], [.39, .256, .113], '#fff3be'),
      block([2.9 + side * 1.49, 2.18, -2.51], [.06, .115, 5.935], '#fff2d0'));
    for (const z of [-3.88, -2.69, -1.49]) {
      deck.push(block([2.9 + side * 1.358, 2.582, z], [.05, .832, .074], '#fff1d3'));
    }
  }
  for (const y of [1.49, 1.611, 1.73]) deck.push(block([2.9, y, .557], [1.295, .029, .028], '#abaeaf'));
  deck.push(block([0, .48, -2], [12.45, .2, 15.96], '#694433'),
    block([0, .49, 7.25], [3.97, .19, 2.51], '#684637'));
  for (let i = 0; i < 32; i++) {
    const z = -9.75 + i * .5;
    const split = (i % 3 - 1) * 1.6;
    for (const side of [-1, 1]) {
      const width = 6.22 - split * side;
      deck.push(block([split + side * width / 2, .67, z], [width - .035, .13, .47],
        timber[(i * 3 + side + 1) % timber.length]!));
    }
  }

  // Beach end of the gangway: slope the last three treads down to the sand.
  const pitch = Math.atan2(1.235, 1.5);
  // Taper the last tread to a thin toe, keeping its heel as deep as the
  // previous tread. This lets the ramp meet sand at the exact model edge.
  const toe: ModelPart['mesh'] = {
    vertices: [[-.5, 0, -.5], [.5, 0, -.5], [-.5, 0, .5], [.5, 0, .5],
      [-.5, 1, -.5], [.5, 1, -.5], [-.5, .027, .5], [.5, .027, .5]],
    triangles: [[0, 3, 2], [0, 1, 3], [4, 7, 5], [4, 6, 7], [0, 6, 4], [0, 2, 6],
      [1, 7, 3], [1, 5, 7], [0, 5, 1], [0, 4, 5], [2, 7, 6], [2, 3, 7]],
  };
  for (let i = 0; i < 8; i++) {
    const down = Math.max(0, i - 4.5);
    const z = 6.25 + i * .5;
    const angle = i < 5 ? 0 : pitch;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const tilt = angle * 180 / Math.PI;
    const y = .8 - down * 1.235 / 3;
    if (i === 7) {
      for (const x of [-1.73, 0, 1.73]) {
        deck.push({ shape: 'mesh', mesh: toe, pos: [x, -.45, z], size: [x ? .51 : 2.95, x ? .441 : .425, .5],
          color: x ? '#659aca' : timber[0]! });
      }
      for (const sign of [-1, 1]) {
        deck.push({ shape: 'mesh', mesh: toe, pos: [sign * 1.51, -.441, z],
          size: [.086, .459, .5], color: '#afdbfa' });
      }
      continue;
    }
    for (const sign of [-1, 1]) {
      deck.push({ ...block([sign * 1.73, y - .19 * cos, z - .19 * sin],
        [.51, .205, .5 / cos], '#659aca'), rotX: tilt });
      deck.push({ ...block([sign * 1.51, y + .013 * cos, z + .013 * sin],
        [.086, .023, .494 / cos], '#afdbfa'), rotX: tilt });
      deck.push({ shape: 'cylinder', pos: [sign * 1.35, y, z], size: [.078, .024, .078],
        color: '#7388a2', seg: 6, rotX: tilt });
    }
    deck.push({ ...block([0, y - .11 * cos, z - .11 * sin],
      [2.95, .11, .473 / cos], timber[i % timber.length]!), rotX: tilt });
  }

  // Four segments give each length of line a small sag. The rope meets the
  // centre of each post so even grazing views show a continuous handrail.
  function rail([x, z]: [number, number], [dx, dz]: [number, number], bays: number, shared?: 'start' | 'both') {
    const length = Math.hypot(dx, dz) / 4;
    const rotY = Math.atan2(dx, dz) * 180 / Math.PI;
    for (let i = 0; i <= bays; i++) {
      const px = x + dx * i, pz = z + dz * i;
      if ((!shared || i > 0) && (shared !== 'both' || i < bays)) deck.push(
        block([px, .8, pz], [.437, .113, .437], '#3f5d7d'),
        block([px, .906, pz], [.371, .499, .371], '#5f8fbe'),
        block([px, 1.391, pz], [.456, .086, .456], '#86b9df'),
        { shape: 'mesh', mesh: cap, pos: [px, 1.477, pz], size: [.454, .093, .454], color: '#d4edff' });
      if (i === bays) continue;
      const height = (j: number) => 1.28 - .036 * j * (4 - j);
      for (let j = 0; j < 4; j++) {
        const rise = height(j + 1) - height(j);
        deck.push({ shape: 'cylinder', pos: [px + j * dx / 4, height(j), pz + j * dz / 4],
          size: [.091, Math.hypot(length, rise) + .009, .091], seg: 5, color: '#956c4f',
          rotX: Math.atan2(length, rise) * 180 / Math.PI, rotY });
      }
    }
  }

  for (const side of [-1, 1]) {
    rail([side * 5.97, -9.68], [0, 2.49], 6);
    rail([side * 1.73, 5.78], [side * 2.09, 0], 2);
    rail([side * 1.73, 5.78], [0, .84], 3, 'start');
    deck.push(block([side * 6.075, .23, -2], [.35, .325, 16], '#85513e'),
      block([side * 4.1, .23, 5.84], [4.19, .325, .315], '#8e5845'),
      block([side * 1.71, .32, 7.21], [.38, .24, 2.49], '#425875'));
    deck.push(...flotationRing(side * 2.775, side > 0 ? '#ef8a34' : '#51b3c4'),
      block([side * 1.924, .511, 7.233], [.093, .049, 2.45], '#9bd4ee'),
      block([side * 4.106, .601, 5.982], [4.215, .063, .033], '#bf8767'));
    for (const z of [-9.62, -6.63, -3.63, -.63, 2.37, 5.62]) {
      deck.push(wash(side * 5.86, z, .266), block([side * 5.86, -.45, z], [.54, .92, .52], '#605755'),
        block([side * 5.86, .145, z], [.64, .136, .61], '#434e5e'));
    }
    deck.push(wash(side * 1.69, 5.67, .232));
    for (const z of [5.67, 7.94]) deck.push(block([side * 1.69, -.45, z], [.46, .93, .46], '#476482'));
  }
  // Two intermediate bearing posts under the long shore beam.
  for (const sign of [-1, 1]) {
    deck.push(wash(sign * 3.82, 5.68, .221), block([sign * 3.82, -.45, 5.68], [.441, .88, .432], '#6a5650'),
      block([sign * 3.82, .126, 5.68], [.524, .118, .501], '#47515c'));
  }
  rail([-5.97, -9.68], [2.388, 0], 5, 'both');
  parts.splice(0, parts.length, ...deck);
}
