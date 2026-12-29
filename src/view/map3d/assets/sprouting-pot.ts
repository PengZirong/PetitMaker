import type { ModelPart } from '../../../config/catalog/model-spec';
import type { BufferGeometry } from 'three';

type Ring = [y: number,r: number,color: string,swell?: number];
// Outer cross-sections of Amal Kumar's Planter Pot Clay (Poly Haven,
// CC0), fitted between the doorway and vine. See catalog-r41.md.
// Keep a separate rim for the green band and blue glazed bud.
const clay: Ring[] = [
  [0,.49,'#9e593c'],[.055,.516,'#b47044'],[.128,.542,'#efbb73'],
  [.867,.707,'#c17b46'],[1.007,.748,'#a3623d'],[1.026,.792,'#efaa5b'],
  [1.09,.812,'#fed378'],[1.146,.812,'#6fbc54'],[1.18,.823,'#90cc59'],
  [1.26,.823,'#7eaf3e'],[1.299,.807,'#ffd983'],[1.322,.78,'#e4a557'],
  [1.322,.698,'#935537'],[1.278,.677,'#a4562e'],[1.32,.52,'#824226'],[1.37,0,''],
];
const bud: Ring[] = [
  [1.309,.37,'#427b40'],[1.419,.49,'#9edc62'],[1.522,.533,'#87c94c',.027],
  [1.548,.538,'#4fa3bf',.027],[1.64,.522,'#55b6de'],[1.782,.476,'#64c5e7'],
  [1.899,.39,'#76d2eb'],[1.974,.31,'#91e4e6'],[2.056,.163,'#a9e6df'],[2.08,0,''],
];

// Preserve three samples per lobe on the eight-fold bud.
const segments = (profile: Ring[]) => profile===clay ? 20 : 24;
/** Round the clay, lip and glazed bulb without smoothing across changes
 * of material. Each strip has its own slope and shared circumferential normals. */
function shell(parts: ModelPart[], profile: Ring[], dx: number, dz: number) {
  const slices = segments(profile);
  for (let i=1; i<profile.length; i++) {
    const lower = profile[i-1]!, upper = profile[i]!;
    const mesh: NonNullable<ModelPart['mesh']> = {vertices:[],triangles:[]};
    for (let j=0; j<slices; j++) {
      const theta = j*2*Math.PI/slices;
      for (const [y,r,,wave] of [lower,upper]) {
        mesh.vertices.push([Math.sin(theta)*r/2,(y+(wave??0)*Math.cos(theta*8))/2.1,Math.cos(theta)*r/2]);
      }
      const a = 2*j, b = 2*((j+1)%slices);
      mesh.triangles.push([a,b,a+1]);
      if (upper[1]!==0) mesh.triangles.push([a+1,b,b+1]);
    }
    parts.push({shape:'mesh',mesh,pos:[dx,0,dz],size:[2,2.1,2],color:lower[2]});
  }
}

export const PLANTER = 'decoration-sprouting-star-large-planter';
export function planter(source: ModelPart[]): ModelPart[] {
  const parts: ModelPart[] = [];
  shell(parts,clay,0,0);
  shell(parts,bud,.17,-.03);
  // The catalogue entrance and trailing vine locate the planter's front.
  for (const p of source.slice(4)) {
    if (p.color==='#4fae3e' || p.color==='#58a3c8') continue;
    const leaf = p.shape==='mesh' && p.size[2]>=.03 && p.size[2]<=.04;
    parts.push(leaf ? {...p,size:[p.size[0],p.size[1],p.size[2]*2.45]} : p);
  }
  // Small inset seeds follow the tapered blue glaze.
  for (let j=0; j<13; j++) {
    const t = j*2*Math.PI/13;
    const large = j%3===0;
    const size = large ? .125 : .063;
    const y = 1.713+.054*Math.cos(3*t);
    const r = .517-.327*(y-1.64);
    parts.push({shape:'sphere',pos:[.17+r*Math.sin(t),y-size*.5,-.03+r*Math.cos(t)],
      size:[size,size,.033],rotY:t*180/Math.PI,color:large?'#fae079':'#c8e983'});
  }
  return parts;
}

export function glazePlanter(geo: BufferGeometry): void {
  const n = geo.getAttribute('normal'), c = geo.getAttribute('color');
  let v = 0;
  for (const profile of [clay,bud]) for (let i=1; i<profile.length; i++) {
    const slices = segments(profile);
    const last = i===profile.length-1;
    const count = last ? 3 : 6;
    for (let j=0; j<slices; j++) for (let k=0; k<count; k++,v++) {
      const top = k===2 || k===3 || k===5;
      const theta = (j+(k===1 || k===4 || k===5 ? 1 : 0))*2*Math.PI/slices;
      const ny = n.getY(v), radial = Math.sqrt(Math.max(0,1-ny*ny));
      const t = last && top ? 0 : radial;
      n.setXYZ(v,Math.sin(theta)*t,last && top ? 1 : ny,Math.cos(theta)*t);
      const patina = .975+.034*Math.sin(5*theta+.42*i);
      const light = patina*(profile===clay && i===3 ? (top ? .91 : .65) : top ? 1.06 : .94);
      c.setXYZ(v,c.getX(v)*light,c.getY(v)*light,c.getZ(v)*(.035+.98*light));
    }
  }
}
