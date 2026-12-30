import type { ModelPart } from '../../../config/catalog/model-spec';

type Ring = readonly [height: number, radius: number, surface: string];

/** Follow the catalog post and shade profile. Drop buried cylinder ends
 * while keeping each original material boundary, tapered rim and ledge. */
export function lampTrim(parts: ModelPart[]): void {
  const rings: Ring[] = [];
  for (const p of parts) {
    if (p.shape!=='cylinder' && p.shape!=='cone') continue;
    const y = p.pos[1], r = p.size[0]/2;
    const tip = p.shape==='cone' ? 0 : r*(p.taper ?? 1);
    const prev = rings[rings.length-1];
    if (prev) {
      // Where two sections overlap, continue from their visible junction.
      if (prev[0] > y) rings[rings.length-1] = [y,prev[1],prev[2]];
      if (Math.abs(prev[1]-r)<1e-6) rings.pop();
    }
    rings.push([y,r,p.color], [y+p.size[1],tip,p.color]);
  }
  if (!rings.length) return;
  const iron = rings[0]![2];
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
