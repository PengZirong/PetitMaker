import type { ModelPart } from '../../../config/catalog/model-spec';
import { hashInts01 } from '../../../core/base/hash';

type Point = ModelPart['pos'];

/** Two fractured slabs and a low, partly buried toe. An inset at a different
 * azimuth on each slab breaks the silhouette and carries a narrow dark cleft.
 * Faces share the same ring vertices, including at the irregular moss line. */
export function mossyRock(): ModelPart[] {
  const palette = ['#695950', '#958177', '#ac9580', '#856f63', '#51583b', '#718049', '#93a452'];
  const faces = palette.map(() => [] as Point[]);
  const vertices: Point[] = [];
  function slab([cx, cz]: [number, number], [rx, rz]: [number, number], height: number, seed: number) {
    const base = vertices.length, count = 11;
    const radius = [.77, 1, .91, .75, .49];
    const level = [0, .21, .61, .81, .95];
    for (let row = 0; row < radius.length; row++) {
      for (let i = 0; i < count; i++) {
        const angle = 2 * Math.PI * i / count + seed * 1.45 + .09 * row;
        const column = hashInts01(seed, i);
        const r = radius[row]! * (.83 + .17 * column) * (i === 0 ? .66 : 1);
        const tilt = .077 * Math.sin(angle) + (hashInts01(seed, row, i) - .5) * .075;
        const y = row === 0 ? 0 : level[row]! + tilt * (row === 4 ? .4 : 1);
        vertices.push([cx + rx * r * Math.cos(angle), y * height, cz + rz * r * Math.sin(angle)]);
      }
    }
    const top = vertices.push([cx - .12 * rx, height, cz + .1 * rz]) - 1;
    for (let i = 0; i < count; i++) {
      const next = (i + 1) % count;
      for (let row = 0; row < 4; row++) {
        const a = base + row * count + i, b = base + row * count + next;
        const moss = row === 3 || (row >= 1 && Math.cos(i * 1.35 + seed) + row > 2.43);
        const tone = hashInts01(i, row, seed);
        const shade = moss ? (row === 3 ? 5 : 4) : (i === 0 || !row ? 0 : 1 + Math.floor(tone * 3));
        faces[shade]!.push([a, a + count, b], [b, a + count, b + count]);
        if (row === 3) faces[tone < .38 ? 5 : 6]!.push([a + count, top, b + count]);
      }
      if (i > 0 && i < count - 1) faces[0]!.push([base, base + i, base + next]);
    }
  }
  slab([-.208, -.009], [.305, .369], .6734, 1);
  slab([.222, .031], [.265, .271], .334, 3);
  slab([.068, -.214], [.175, .149], .155, 5);
  return faces.map((triangles, i) => ({ shape: 'mesh', pos: [0, 0, 0], size: [1, 1, 1],
    mesh: { vertices, triangles }, color: palette[i]! }));
}
