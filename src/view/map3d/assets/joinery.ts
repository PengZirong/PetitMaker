import type { ModelPart } from '../../../config/catalog/model-spec';

type Point = ModelPart['pos'];
const box = (pos: Point, size: Point, color: string): ModelPart => ({ shape: 'box', pos, size, color });

/** A scallop with a raised overlapping lip. The side faces form the dark reveals between rows.
 * Follow each authored roof patch's local basis so that dormers and chimneys retain their gaps. */
function tile(left: number, right: number): ModelPart['mesh'] {
  const edge = [[0, 0], [1, 0], [1, .83], [.9, .94], [.72, .99], [.28, .99], [.1, .94], [0, .83]] as const;
  const vertices: Point[] = [], triangles: Point[] = [];
  const n = edge.length;
  for (const thickness of [.34, -.18]) {
    for (const [x, y] of edge) vertices.push([left + (right - left) * x, y, thickness + .15 * y]);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    triangles.push([i, i + n, j], [j, i + n, j + n]);
    if (i > 0 && i < n - 1) triangles.push([0, i, j], [n, j + n, i + n]);
  }
  return { vertices, triangles };
}

export function cottageRoof(parts: ModelPart[]): ModelPart[] {
  const tiles = [tile(-.385, -.008), tile(.008, .385)];
  const palette = ['#509684', '#61a793', '#589e88', '#51927e', '#68ad99'];
  return parts.flatMap((p, i): ModelPart[] => {
    if (p.shape !== 'petal') return [p];
    const patches = p.size[0] < .6 ? [tile(-.39, .39)] : tiles;
    return patches.map((mesh, j) => ({
      ...p, shape: 'mesh', mesh, color: palette[(i * 3 + j + Math.floor(i / 4)) % palette.length]!,
    }));
  });
}

export function cottageTrim(parts: ModelPart[]): void {
  // Inset boards and latch plate. The engraved plaque uses a raised border, no text or signage.
  for (const x of [-.52, -.32, -.12, .12, .32, .52]) {
    parts.push(box([x, .16, -.956], [.013, .7, .012], '#73412d'));
  }
  parts.push(box([0, .30, -.957], [.71, .36, .023], '#70442e'),
    box([0, .335, -.977], [.63, .286, .023], '#eab974'),
    box([0, .373, -.99], [.547, .21, .012], '#b97042'),
    box([0, .883, -.99], [.84, .061, .085], '#fff1cc'));
  for (const s of [-1, 1]) {
    parts.push(box([s * .94, .31, -1.204], [.091, 1.55, .037], '#fce9c8'),
      box([s * .935, .252, -1.05], [.404, .055, .418], '#a5784b'),
      box([s * .935, 1.875, -1.05], [.364, .058, .369], '#ac7e57'));
    // Warm horizontal siding under the two dormers and a dressed foundation course.
    for (let i = 0; i < 4; i++) {
      parts.push(box([s * 1.744, .408 + i * .14, -.891], [1.194, .124, .075],
        i % 2 ? '#e7c194' : '#e1b98d'));
    }
    for (let i = 0; i < 4; i++) {
      parts.push(box([s * (1.327 + i * .313), .072, -.972], [.302, .298, .085],
        i % 2 ? '#ae886f' : '#c19c7d'));
    }
    for (const side of [-1, 1]) {
      parts.push(box([s * 1.985 + side * .317, 1.365, -1.224], [.061, .45, .063], '#fff1cc'),
        box([s * .141, 2.673, -1.485 + side * .126], [.033, .26, .032], '#695238'));
    }
  }
  // Joints in the three courses of porch paving, staggered from row to row.
  for (let i = 0; i < 3; i++) for (let j = -2; j < 3; j++) {
    parts.push(box([j * .84 + (i % 2 ? .21 : -.21), .07, -1.185 - .495 * i], [.024, .003, .48], '#896751'));
  }
}

export function lampTrim(parts: ModelPart[]): void {
  for (const p of parts) {
    if (p.color === '#3f4c3e') p.color = '#534334';
    if (p.color === '#4a5848') p.color = '#776047';
    if (p.color === '#eee3b8') p.color = '#ffda81';
  }
  // Keep the thin bands at the foot and shade inside the existing hexagonal envelope.
  for (const [height, diameter] of [[.14, .425], [.545, .299], [1.807, .388], [2.166, .665]] as const) {
    parts.push({ shape: 'cylinder', pos: [0, height, 0], size: [diameter, .022, diameter], color: '#bb8a43', seg: height > 1.8 ? 6 : 12 });
  }
}

export function benchSlats(parts: ModelPart[]): void {
  const palette = ['#cc8c49', '#d99e5b', '#cf924d', '#da9b54', '#c9823d'];
  let slat = 0;
  for (const p of parts) {
    if (p.color === '#b87c49') p.color = palette[slat++ % palette.length]!;
    if (p.color === '#71716e') p.color = '#665544';
    if (p.color === '#626261') p.color = '#493929';
  }
}

/** The authored bridge rests at Y=0 with the logs underfoot. Only the four bank posts
 * project above the deck. Their X radii already receive the span's instance scale. */
export function plankBridge(parts: ModelPart[]): void {
  const timber = ['#e5ad5b', '#dfa857', '#efba65', '#e7b761', '#e2ac51'];
  const caps: ModelPart[] = [];
  for (const p of parts) {
    if (p.shape !== 'cylinder') continue;
    if (p.rotX === 90) {
      // The end logs sit partly over dry turf. Lift the two pairs at each
      // landing above the span clearance and taper back to the water run.
      const [x, y, z] = p.pos;
      p.pos = [x, y + (Math.abs(x) > .42 ? .089 : Math.abs(x) > .34 ? .047 : 0), z];
      const i = Math.round(x * 13) + 6;
      if (p.size[1] > .8) p.color = timber[(i * 3 + Math.floor(i / 5)) % timber.length]!;
      else p.color = p.size[1] < .01 ? '#ffdc77' : '#976439';
      continue;
    }
    // Broad, round stakes and low rope collars. Never edit shared catalog tuples.
    const [x, y, z] = p.pos;
    const collar = y > 0;
    p.pos = [x, collar ? .036 : y, Math.sign(z) * .405];
    p.size = collar ? [.042, .031, .174] : [.036, p.size[1] - .006, .153];
    p.color = collar ? '#865022' : '#d8a453';
    if (!collar) caps.push({
      shape: 'cylinder', pos: [x, .194, Math.sign(z) * .405], size: [.033, .006, .14], color: '#ffda7a', seg: 12,
    });
  }
  parts.push(...caps);
}
