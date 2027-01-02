import { stationBus } from './station-bus';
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
const cap: NonNullable<ModelPart['mesh']> = {
  vertices: [[-.5, 0, -.5], [.5, 0, -.5], [.5, 0, .5], [-.5, 0, .5],
    [-.37, 1, -.37], [.37, 1, -.37], [.37, 1, .37], [-.37, 1, .37]],
  triangles: [[4, 6, 5], [4, 7, 6], [0, 4, 1], [1, 4, 5], [1, 5, 2], [2, 5, 6],
    [2, 6, 3], [3, 6, 7], [3, 7, 0], [0, 7, 4]],
};

// Six-sided fastening caps with a flush, buried base. A fan over the
// existing top rim needs four triangles. Keep the bright chamfer exposed.
const rivet: NonNullable<ModelPart['mesh']> = { vertices: [], triangles: [] };
for (let i = 0; i < 6; i++) {
  const x = Math.sin(i * Math.PI / 3), z = Math.cos(i * Math.PI / 3);
  const a = i * 2, b = (a + 2) % 12;
  rivet.vertices.push([.5*x, 0, .5*z], [.39*x, 1, .39*z]);
  rivet.triangles.push([a,b,a+1], [a+1,b,b+1]);
  if (i > 0 && i < 5) rivet.triangles.push([1,a+1,b+1]);
}

/** A single carrier quad per footing. Its location within the station
 * identifies the pile. The fragment shader cuts out the rippling waterline,
 * leaving the sea visible inside broken arcs rather than drawing solid shards. */
function wash(x: number, z: number, half: number, beam = false): ModelPart {
  const radius = half + .109;
  // The long wash reaches around the inner piles. Keep its outside
  // edge inside the existing deck footprint, even during the swell.
  return { shape: 'mesh', pos: [x, beam ? -.406 : -.42, z], size: [beam ? 4.86 : 2 * radius, 1, beam ? 1.36 : 2 * radius],
    mesh: { vertices: [[-.5, 0, -.5], [.5, 0, -.5], [.5, 0, .5], [-.5, 0, .5]], triangles: [[0, 2, 1], [0, 3, 2]] },
    color: '#a8e5e7' };
}

/** The original gangway points along local +Z toward the beach. Work in the station's
 * authored units, including the submerged baseline (-.45) and walking surface (.8). */
export function pier(parts: ModelPart[]): void {
  const removed = new Set(['#f5cf28', '#c79518', '#b58a26', '#4e6b4a', '#d9a94f',
    '#f4d43a', '#e8e4ce', '#3d4a52', '#3a3a3a']);
  const deck = parts.filter(p => !removed.has(p.color));
  const timber = ['#a77160', '#bb8169', '#b87d66', '#9f695e', '#bd826f', '#b57963', '#c58c73'];
  // Paint parking marks onto the deck instead of floating 15 white boxes.
  // Leave the buried plank bottoms open where they overlap the base.
  const marking: ModelPart['mesh'] = {vertices:[[-.5,0,-.5],[.5,0,-.5],[.5,0,.5],[-.5,0,.5]],
    triangles:[[0,2,1],[0,3,2]]};
  for (const p of deck) if (p.color==='#f5f1e0') {
    p.shape = 'mesh';
    p.mesh = marking;
    p.pos = [p.pos[0],.808,p.pos[2]];
  }
  const board: ModelPart['mesh'] = {
    vertices:[...marking.vertices,[-.5,1,-.5],[.5,1,-.5],[.5,1,.5],[-.5,1,.5]],
    triangles:cap.triangles,
  };
  stationBus(deck);
  deck.push(block([0, .48, -2], [12.45, .2, 15.96], '#694433'),
    block([0, .49, 7.25], [3.97, .19, 2.51], '#684637'));
  for (let i = 0; i < 32; i++) {
    const z = -9.75 + i * .5;
    const split = (i % 3 - 1) * 1.6;
    for (const side of [-1, 1]) {
      const width = 6.22 - split * side;
      deck.push({ ...block([split + side * width / 2, .67, z], [width - .035, .13, .47],
        timber[(i * 3 + side + 1) % timber.length]!), shape: 'mesh', mesh: board });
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
    for (const side of [-1,1]) {
      deck.push({ shape: 'mesh', mesh: rivet, pos: [side * 1.35, y - .006, z],
        size: [.096, .03, .096], color: '#7894aa', rotX: tilt });
    }
    if (i === 7) {
      // A transverse wear strip set into the last board, shy of the
      // sand line at Z=10. The rest of this tread keeps the same slope.
      const strip = 9.873;
      const surface = -.45 + .425 * (1 - .973 * (strip - 9.5) / .5);
      deck.push({ shape: 'mesh', mesh: board, pos: [0, surface - .008, strip],
        size: [2.94, .024, .141 / cos], color: '#725840', rotX: tilt });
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
    deck.push(wash(sign * 3.79, 5.86, 0, true), wash(sign * 3.82, 5.68, .221), block([sign * 3.82, -.45, 5.68], [.441, .88, .432], '#6a5650'),
      block([sign * 3.82, .126, 5.68], [.524, .118, .501], '#47515c'));
  }
  rail([-5.97, -9.68], [2.388, 0], 5, 'both');
  parts.splice(0, parts.length, ...deck);
}
