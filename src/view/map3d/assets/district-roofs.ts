import type { ModelPart } from '../../../config/catalog/model-spec';
import type { BufferGeometry } from 'three';

type Point = ModelPart['pos'];
type Mesh = NonNullable<ModelPart['mesh']>;

/** Each course follows the catalogue roof's 7 by 5 curved control net.
 * Adjacent courses meet with a dark exposed lip, never a coplanar overlay. */
export function slateCourses(panel: ModelPart, parts: ModelPart[]): void {
  const original = panel.mesh;
  if (!original || original.vertices.length!==70) return;
  const colors = ['#506079','#617089','#576a81','#657389','#394456'];
  const meshes: Mesh[] = colors.map(()=>({vertices:[],triangles:[]}));
  function sample(row: number, u: number, rise: number): Point {
    const left = Math.min(3,Math.floor(u));
    const a = original!.vertices[5*row+left]!, b = original!.vertices[5*row+left+1]!;
    const t = u-left;
    return [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t+rise/panel.size[1], a[2]+(b[2]-a[2])*t];
  }
  const lip = meshes[4]!;
  // Two shallow rolls between each pair of old control points. Ribs
  // converge towards the finial, so the highest course stays smooth.
  for (let row=0; row<5; row++) {
    for (let tile=0; tile<8; tile++) {
      const m = meshes[(3*tile+row+Math.floor(tile/3))%4]!;
      const base = m.vertices.length, start = lip.vertices.length;
      for (let j=0; j<3; j++) {
        const crest = j===1 ? .046-.005*row : .002;
        const u = tile*.5+j*.25;
        const bottom = sample(row,u,crest+.042);
        m.vertices.push(bottom,sample(row+1,u,row===4 ? 0 : crest-.004));
        lip.vertices.push(sample(row,u,row===0 ? -.035 : crest-.004),bottom);
        if (j===0) continue;
        const a = base+2*j, b = start+2*j;
        m.triangles.push([a-2,a,a+1],[a-2,a+1,a-1]);
        lip.triangles.push([b-2,b,b+1],[b-2,b+1,b-1]);
      }
    }
  }
  panel.mesh = {vertices:original.vertices,triangles:original.triangles.filter(face=>face.some(i=>i>=30))};
  meshes.forEach((mesh,i)=>parts.push({...panel,mesh,color:colors[i]!}));
}

// Unlike petal primitives these leaves have a shallow midrib. Every
// piece keeps the rotation and centreline from the authored roof.
function roofLeaf(skew: number): Mesh {
  const vertices: Point[] = [], triangles: Point[] = [];
  for (const sign of [1,-1]) {
    const base = vertices.length;
    for (const [y,w,height] of [[0,.31,.31],[.43,.523,.59],[.78,.44,.53],[.956,.245,.36],[1,.039,.1]] as const) {
      const a = vertices.length;
      const x = skew*y*y;
      vertices.push([x-w,y,0],[x,y,sign*height],[x+w,y,0]);
      if (y===0) continue;
      for (const i of [a,a+1]) {
        if (sign>0) triangles.push([i-3,i-2,i+1],[i-3,i+1,i]);
        else triangles.push([i-3,i+1,i-2],[i-3,i,i+1]);
      }
    }
    if (base) {
      for (const i of [0,12]) {
        triangles.push([i,i+1,i+base+1],[i+1,i+2,i+base+1]);
      }
    }
  }
  return {vertices,triangles};
}

/** Move only leaf shingles to the tail, so their local coordinates can
 * bake the overlap shading once when the non-indexed model is built. */
export function leafShingles(parts: ModelPart[], height: number): (geo: BufferGeometry) => void {
  const leaves: ModelPart[] = [];
  for (let i=parts.length-1; i>=0; i--) {
    const p = parts[i]!;
    if (p.shape!=='petal' || p.size[0]<.51 || p.size[2]<.11 || p.pos[1]<1.27) continue;
    const turn = Math.sin(p.pos[0]*13.2+p.pos[2]*8.6);
    const mesh = roofLeaf(.078*turn);
    leaves.push({...p,shape:'mesh',mesh,size:[p.size[0]*1.053,p.size[1]*(1.016+.028*turn),p.size[2]*1.17]});
    parts.splice(i,1);
  }
  parts.push(...leaves);
  return geometry => {
    const c = geometry.getAttribute('color');
    let i = c.count-leaves.reduce((sum,p)=>sum+p.mesh!.triangles.length*3,0);
    // Changing the thickness of an inclined petal can change the highest
    // Y on the roof. Ease the final half layer back to catalogue height.
    const position = geometry.getAttribute('position');
    let top = 0, body = 0;
    for (let j=0; j<position.count; j++) {
      if (j<i) body = Math.max(body,position.getY(j));
      else top = Math.max(top,position.getY(j));
    }
    if (top>height || (top>body && body<height-.00001)) {
      const blend = Math.min(top,height)-.54;
      const gain = (height-blend)/(top-blend);
      for (let j=i; j<position.count; j++) {
        const y = position.getY(j);
        if (y>blend) position.setY(j,blend+(y-blend)*gain);
      }
      geometry.computeBoundingBox();
    }
    for (const leaf of leaves) {
      const {vertices,triangles} = leaf.mesh!;
      for (const tri of triangles) for (const index of tri) {
        const [,y,z] = vertices[index]!;
        const ridge = Math.abs(z);
        const light = .51+.53*y+.35*ridge;
        c.setXYZ(i,c.getX(i)*(light+.103*y),c.getY(i)*light,c.getZ(i)*(.11+.88*light));
        i++;
      }
    }
  };
}
