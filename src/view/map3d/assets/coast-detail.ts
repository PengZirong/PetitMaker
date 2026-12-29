import type { ModelPart } from '../../../config/catalog/model-spec';

type Mesh = NonNullable<ModelPart['mesh']>;

// Thin ribs and rail segments join inside another piece. Leave the ends
// inside the joint open and share the four side panels along the axis.
const strut: Mesh = {
  vertices: [[0,0,.5],[.5,0,0],[0,0,-.5],[-.5,0,0],[0,1,.5],[.5,1,0],[0,1,-.5],[-.5,1,0]],
  triangles: [[0,1,4],[4,1,5],[1,2,5],[5,2,6],[2,3,6],[6,3,7],[3,0,7],[7,0,4]],
};

// A two-sided hem retains the silhouette of the sixteen sewn scallops.
// The original 0.02-cell thickness is below a pixel at the middle lens.
const hem: Mesh = {
  vertices: [[-.5,0,0],[.5,0,0],[.5,.5,0],[.354,.854,0],[0,1,0],[-.354,.854,0],[-.5,.5,0]],
  triangles: [[0,1,2],[0,2,6],[6,2,4],[2,3,4],[6,4,5]],
};

// Collapse the intermediate corner of each small bevel into its
// neighbour. Keep the original end caps, winding (both mirrored legs)
// and all bends of the iron braces. The catalog mesh is shared.
function benchProfile(mesh: Mesh): Mesh {
  const { vertices, triangles } = mesh;
  const bevel = vertices.length === 26 && triangles.length === 48;
  const curved = (vertices.length === 74 && triangles.length === 144)
    || (vertices.length === 58 && triangles.length === 112);
  if (!bevel && !curved) return mesh;
  const redirect = (i: number) => {
    if (i >= vertices.length - 2) return i;
    if (bevel) return i % 3 === 1 ? i-1 : i;
    return i - i%2;
  };
  const faces: Mesh['triangles'] = [];
  for (const [a,b,c] of triangles) {
    const x = redirect(a), y = redirect(b), z = redirect(c);
    if (x !== y && y !== z && x !== z) faces.push([x,y,z]);
  }
  return { vertices, triangles: faces };
}

export function coastDetailRange(key: string): number | undefined {
  if (key === 'm:furniture-park-bench') return 17;
  if (key === 'm:facility-station') return 30;
  if (key === 'm:furniture-sunflower-lounger' || key === 'm:decoration-green-street-patio-umbrella') return 17;
  return undefined;
}

/** Retain the hinge, the flower embroidery, wake, life rings and all bearing
 * positions. Modify only a preview-owned copy, before the calibrated build. */
export function coastJoinery(id: string, parts: ModelPart[]): void {
  for (const part of parts) {
    const [w,h,d] = part.size;
    if (id === 'furniture-park-bench' && part.mesh) {
      part.mesh = benchProfile(part.mesh);
    } else if (id === 'decoration-green-street-patio-umbrella') {
      if (part.shape === 'mesh' && d === .02 && part.mesh?.triangles.length === 40) part.mesh = hem;
      if (part.shape === 'cylinder' && w < .04 && h > .8) {
        part.shape = 'mesh';
        part.mesh = strut;
      }
    } else if (id === 'furniture-sunflower-lounger') {
      // The rounded feet and stretchers have 48 triangles each. A box
      // retains the same contact plane and cross-section at this distance.
      if (part.shape === 'mesh' && part.mesh?.triangles.length === 48 && part.pos[1] < .2) {
        part.shape = 'box';
        delete part.mesh;
      }
      if (part.shape === 'cylinder' && w < .04) part.seg = 4;
    } else if (id === 'facility-station' && part.shape === 'cylinder' && part.color === '#956c4f') {
      part.shape = 'mesh';
      part.mesh = strut;
    }
  }
}
