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
  for (const [height, diameter] of [[.14, .43], [.544, .299], [.73, .203], [1.62, .17], [1.807, .388], [2.166, .665]] as const) {
    parts.push({ shape: 'cylinder', pos: [0, height, 0], size: [diameter, .032, diameter], color: '#d2a054', seg: height > 1.8 ? 6 : 12 });
  }
}

/** Local X is stretched to the length of the span. Build the catenary in that coordinate space
 * rather than rotating a cylinder, which would also stretch the rope's thickness. */
export function plankBridge(parts: ModelPart[]): void {
  const timber = ['#cf9252', '#cc8143', '#e2a363', '#c58b4e', '#d69d59'];
  for (const p of parts) {
    if (p.rotX !== 90 || p.shape !== 'cylinder') continue;
    const i = Math.round(p.pos[0] * 13) + 6;
    if (p.size[1] > .8) p.color = timber[(i * 3 + Math.floor(i / 5)) % timber.length]!;
    else p.color = p.size[1] < .01 ? '#f5bd78' : '#734b32';
  }
  for (const z of [-.45, .45]) {
    parts.push(box([0, -.145, z * .913], [.976, .071, .056], '#64442e'));
    for (const x of [-.24, 0, .24]) {
      parts.push({ shape: 'cylinder', pos: [x, -.137, z], size: [.022, .303, .071], color: '#805131', seg: 8 },
        { shape: 'cylinder', pos: [x, .122, z], size: [.028, .033, .085], color: '#f0bb6c', seg: 8 });
    }
    const vertices: Point[] = [], triangles: Point[] = [];
    for (let i = 0; i <= 24; i++) {
      const u = (i % 6) / 6;
      const y = .139 - .26 * u * (1 - u);
      for (let k = 0; k < 6; k++) {
        const a = k * Math.PI / 3;
        vertices.push([i * .04 - .48, y + .012 * Math.cos(a), .017 * Math.sin(a)]);
        if (i > 0) {
          const j = i * 6 + k, next = i * 6 + (k + 1) % 6;
          triangles.push([j - 6, next - 6, j], [next - 6, next, j]);
        }
      }
    }
    parts.push({ shape: 'mesh', pos: [0, 0, z], size: [1, 1, 1], mesh: { vertices, triangles }, color: '#f0bf79' });
  }
}
