import type { ModelPart } from '../../../config/catalog/model-spec';

const iron = '#413b33', bronze = '#736044', gilt = '#bb8a43', finial = '#b69a4f';
type Ring = readonly [height: number, radius: number, surface: string];

/** Street Lamp 01, Josh Dean / Poly Haven (CC0), lower post only.
 * Each entry is the rounded height and maximum radial distance of an
 * actual source loop, in metres. See docs/rendering/catalog-r33.md. */
const post: Ring[] = [
  [0,.149,iron], [.135,.148,gilt], [.154,.130,bronze], [.206,.093,bronze],
  [.313,.092,iron], [.33,.081,bronze], [.581,.081,iron], [.597,.092,bronze],
  [.704,.093,gilt], [.724,.109,gilt], [.752,.079,iron], [.802,.050,bronze],
  [.913,.083,bronze], [.962,.050,iron], [2.436,.034,iron],
];

// Retain the catalogue lantern's footprint and six uprights. The collar
// under the glass, glass to shade and finial seams need horizontal ledges.
const shade: Ring[] = [
  [1.66,.11,iron], [1.71,.18,iron], [1.807,.207,gilt], [1.829,.214,iron],
  [1.85,.22,iron], [1.85,.19,'#ffda81'], [2.05,.21,iron], [2.05,.275,iron],
  [2.166,.327,gilt], [2.188,.3335,iron], [2.21,.23,bronze], [2.33,.07,iron],
  [2.35,.07,bronze], [2.35,.135,finial], [2.4,.095,finial], [2.45,.05,finial],
  [2.583,0,finial],
];

/** Share every ring between adjacent strips. No overlapping cylinder
 * lids inside the post, even at the two changes of metal. */
export function lampTrim(parts: ModelPart[]): void {
  const rings: Ring[] = post.map(([y, r, color]) => [y*1.66/2.436, r*.22/.149, color]);
  rings.push(...shade);
  const meshes = new Map<string, NonNullable<ModelPart['mesh']>>();
  for (let i=1; i<rings.length; i++) {
    const [y0,r0,color] = rings[i-1]!;
    const [y1,r1] = rings[i]!;
    const mesh: NonNullable<ModelPart['mesh']> = meshes.get(color) ?? { vertices: [], triangles: [] };
    const { vertices, triangles } = mesh;
    const start = vertices.length;
    for (let j=0; j<6; j++) {
      const x = Math.sin(j*Math.PI/3)/.667, z = Math.cos(j*Math.PI/3)/.667;
      vertices.push([r0*x,y0/2.583,r0*z],[r1*x,y1/2.583,r1*z]);
      const a = start+2*j, b = start+2*((j+1)%6);
      triangles.push([a,b,a+1]);
      if (r1) triangles.push([a+1,b,b+1]);
    }
    meshes.set(color,mesh);
  }
  // Wrap each corner of the glass with a folded strip. The shade
  // and collar already close the top and bottom of every upright.
  const bars = meshes.get(iron)!;
  for (let j=0; j<6; j++) {
    const first = bars.vertices.length;
    for (const side of [-1,0,1]) {
      const a = j*Math.PI/3 + side*.102;
      const radius = side ? .96 : 1.049;
      for (const [r,y] of [[.19,1.85],[.21,2.05]] as const) {
        bars.vertices.push([Math.sin(a)*r*radius/.667, y/2.583, Math.cos(a)*r*radius/.667]);
      }
    }
    for (const a of [first,first+2]) bars.triangles.push([a,a+2,a+1],[a+1,a+2,a+3]);
  }
  parts.length = 0;
  for (const [color,mesh] of meshes) {
    parts.push({ shape: 'mesh', mesh, pos: [0,0,0], size: [.667,2.583,.667], color });
  }
}
