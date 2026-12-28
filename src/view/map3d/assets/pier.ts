import type { ModelPart } from '../../../config/catalog/model-spec';

type Point = ModelPart['pos'];
const block = (pos: Point, size: Point, color: string): ModelPart => ({ shape: 'box', pos, size, color });

/** The original gangway points along local +Z toward the beach. Work in the station's
 * authored units, including the submerged baseline (-.45) and walking surface (.8). */
export function pier(parts: ModelPart[]): void {
  // Keep the vehicle, its bay markings and the existing two lamps. Replace only
  // the solid yellow slab, parapets and raised yellow patches of this model.
  const removed = new Set(['#f5cf28', '#c79518', '#b58a26', '#4e6b4a', '#d9a94f']);
  const deck = parts.filter(p => !removed.has(p.color));
  const timber = ['#b57656', '#c68b68', '#bf825f', '#ab6f55', '#c68a68', '#b97b59', '#d1936e'];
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
          color: x ? '#6487a6' : timber[0]! });
      }
      continue;
    }
    for (const sign of [-1, 1]) {
      deck.push({ ...block([sign * 1.73, y - .19 * cos, z - .19 * sin],
        [.51, .205, .5 / cos], '#6487a6'), rotX: tilt });
      deck.push({ ...block([sign * 1.35, y, z], [.092, .024, .092], '#788a98'), rotX: tilt });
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
      if ((!shared || i > 0) && (shared !== 'both' || i < bays)) deck.push(block([px, .8, pz], [.36, .62, .36], '#52789c'),
        block([px, 1.391, pz], [.452, .09, .452], '#84abc8'),
        block([px, 1.478, pz], [.386, .075, .386], '#b6d8eb'));
      if (i === bays) continue;
      const height = (j: number) => 1.28 - .036 * j * (4 - j);
      for (let j = 0; j < 4; j++) {
        const rise = height(j + 1) - height(j);
        deck.push({ shape: 'cylinder', pos: [px + j * dx / 4, height(j), pz + j * dz / 4],
          size: [.091, Math.hypot(length, rise) + .009, .091], seg: 6, color: '#986d49',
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
    for (const z of [-9.62, -6.63, -3.63, -.63, 2.37, 5.62]) {
      deck.push(block([side * 5.86, -.45, z], [.54, .92, .52], '#575458'));
    }
    for (const z of [5.67, 7.94]) deck.push(block([side * 1.69, -.45, z], [.46, .93, .46], '#476482'));
  }
  rail([-5.97, -9.68], [2.388, 0], 5, 'both');
  parts.splice(0, parts.length, ...deck);
}
