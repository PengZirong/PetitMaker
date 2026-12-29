import { stall } from './market';
import type { ModelPart } from '../../../config/catalog/model-spec';

type Point = ModelPart['pos'];
type Mesh = NonNullable<ModelPart['mesh']>;

const bazaar = 'm:furniture-bazaar-stall';
const food = 'm:furniture-food-stall';
const tent = 'm:decoration-meadow-nap-tent';
const fire = 'm:decoration-wildwood-bonfire';

export function campCraft(key: string): boolean {
  return key===tent || key===fire;
}

export function outingCraft(key: string): boolean {
  return key===bazaar || key===food || campCraft(key);
}

// Replace each short plug by one end-grain face. Its annulus and
// off-centre heartwood cost only 8 triangles more than the old plug.
function endGrain(p: ModelPart): ModelPart[] {
  const rim: Point[] = [], ring: Point[] = [], heart: Point[] = [];
  const band: Mesh['triangles'] = [], disc: Mesh['triangles'] = [];
  for (let i=0;i<8;i++) {
    const a = Math.PI*i/4, x = Math.sin(a), z = Math.cos(a);
    rim.push([x*.5,0,z*.5]);
    ring.push([x*.335+.04,0,z*.335-.026]);
    heart.push([x*.24+.04,0,z*.24-.026]);
    const j = (i+1)%8;
    band.push([i,j+8,j],[i,i+8,j+8]);
    disc.push([8,j,i]);
  }
  const cut = (color: string, vertices: Point[], triangles: Mesh['triangles']): ModelPart =>
    ({...p,shape:'mesh',color,mesh:{vertices,triangles}});
  return [cut('#edb770',[...rim,...ring],band),cut('#9f5f35',[...ring,...heart],band),
    cut('#d99347',[...heart,[.04,0,-.026]],disc)];
}

// Bring the existing hinge lines of the fly towards the guy ropes.
// Leave every stake, corner, hem and inner surface at its catalog pose.
function canvas(parts: ModelPart[]): void {
  // The fly is 25 ribs. Each stores the outer 19 points of the arch
  // first, then the 19 inner points. Ribs 8 and 16 meet the guy lines.
  const fly = parts.find(p=>p.color==='#dcb763' && p.mesh?.vertices.length===25*38);
  if (fly?.mesh) {
    const vertices = fly.mesh.vertices.map(([x,y,z],i): Point=>{
      const strip = Math.floor(i/38), j = i%38;
      if (j<1 || j>17) return [x,y,z];
      const seam = strip<12?8:16;
      if (Math.abs(strip-seam)===1) return [x,y,(seam-12)/24+.01*(strip-seam)];
      if (strip===seam) return [x+.007*Math.sign(x),y+.006,z];
      return [x,y,z];
    });
    const thread: Mesh['triangles'] = [], fabric: Mesh['triangles'] = [];
    for (const tri of fly.mesh.triangles) {
      const edge = Math.floor(Math.min(...tri)/38);
      const binding = tri.every(i=>i%38<=18) && (edge===7 || edge===15 || edge===0 || edge===23);
      (binding?thread:fabric).push(tri);
    }
    fly.mesh = {vertices,triangles:fabric};
    parts.push({...fly,color:'#bb7137',mesh:{vertices,triangles:thread}});
  }
  for (const p of parts) {
    if (p.color==='#9caeb3') p.color='#ffe29d';
    if (p.color==='#75603a') p.color='#593425';
    if (p.color==='#f2be55') p.color='#f9b441';
  }
  // Two bindings follow the actual slope of the opening.
  for (const sign of [-1,1]) {
    parts.push({shape:'box',pos:[sign*.225,.023,-.716],size:[.045,1.012,.023],rotZ:sign*6.84,color:'#ec9d43'});
  }
}

export function dressOuting(key: string, parts: ModelPart[]): ModelPart[] {
  if (key===food || key===bazaar) stall(parts,key===bazaar);
  if (key===tent) canvas(parts);
  if (key===fire) return parts.flatMap(p=>p.color==='#957245' && p.shape==='cylinder' ? endGrain(p) : p);
  return parts;
}
