import { BufferAttribute, Vector3 } from 'three';
import { DAISY_STAND } from './daisy-stand';
import type { ModelPart } from '../../../config/catalog/model-spec';
import type { BufferGeometry } from 'three';

type Mesh = NonNullable<ModelPart['mesh']>;

export const DAISIES = 'greenery-colorful-daisy-box';
export const TEA_TABLE = 'furniture-afternoon-garden-table';
// Only the three independent stakes have these cap centres. A connected
// fence keeps the catalogue's chosen pose, mirror and hardware.
export const STAKES = 'm:outdoor-rustic-wooden-fence|lone|-';

export function gardenCraft(key: string): boolean {
  return key==='m:'+DAISIES || key==='m:'+DAISY_STAND || key==='m:'+TEA_TABLE || key===STAKES;
}

// Both shoulders wrap round the tip. A raised midrib and a second,
// recessed face give a closed lenticular petal even when viewed edge on.
const floret: Mesh = {
  vertices: [[0,0,0],[-.49,.42,.11],[-.39,.86,.15],[0,1,0],[.39,.86,.15],[.49,.42,.11],
    [0,.567,.66],[0,.594,-.39]],
  triangles: [],
};
for (let i=0;i<6;i++) {
  const next = (i+1)%6;
  floret.triangles.push([i,6,next],[i,next,7]);
}

// The stand and the box use the same catalogue. Retain all cardinal
// points of the tub, replacing only the almost straight stretches of
// the 24-sided courses. Spend the removed faces on the flower backs.
const sides = 16;
function reduceRings(p: ModelPart): void {
  const original = p.mesh;
  if (!original) return;
  const floor = p.color==='#beb6a9', soil = p.color==='#99664b';
  const start = floor ? 1 : 0;
  const vertices: Mesh['vertices'] = [], triangles: Mesh['triangles'] = [];
  if (floor || soil) vertices.push(original.vertices[floor ? 0 : 24]!);
  for (let i=0;i<original.vertices.length-start-Number(soil);i+=24) {
    const base = vertices.length;
    for (let j=0;j<24;j++) {
      if (j%6===1 || j%6===5) continue;
      vertices.push(original.vertices[start+i+j]!);
    }
    for (let j=0;j<sides;j++) {
      const a = base+j, b = base+(j+1)%sides;
      if (i) triangles.push([a-sides,b-sides,b],[a-sides,b,a]);
      else if (floor) triangles.push([0,b,a]);
      else if (soil) triangles.push([0,a,b]);
    }
  }
  p.mesh = {vertices,triangles};
}

const enamel: Record<string,string> = {
  '#beb6a9':'#c68d56', '#b8ac96':'#72452c', '#c3bcaf':'#bc834f',
  '#adae73':'#698236', '#70afb7':'#3c8899', '#b98a52':'#aa5b1f',
  '#c7d25a':'#cc7426', '#e2e690':'#e7b752', '#7c75d6':'#8956c3',
  '#9790e0':'#9969ba', '#bdb8f0':'#cd9fe1', '#a6a0ea':'#b790dc', '#67bace':'#4bb8d6', '#a0d7df':'#92d3de',
};

/** Roll the upper binding of the flower box over its five authored
 * simplified rings. Keep the outer wall and soil line in place. The
 * narrow bevel picks up the light above a darker inner return. */
function boxBinding(p: ModelPart, trim: ModelPart[]): void {
  const mesh = p.mesh;
  if (mesh?.vertices.length!==5*sides) return;
  const vertices = mesh.vertices.map(([x,y,z],i): ModelPart['pos']=>{
    const ring = Math.floor(i/sides);
    if (ring===1) return [x,.752,z];
    if (ring===2) return [x*.952,1,z*.952];
    if (ring===3) return [x,.87,z];
    return [x,y,z];
  });
  const side: Mesh['triangles'] = [], bead: Mesh['triangles'] = [], inner: Mesh['triangles'] = [];
  for (const face of mesh.triangles) {
    const first = Math.min(...face);
    if (first>=2*sides) inner.push(face);
    else if (first>=sides) bead.push(face);
    else side.push(face);
  }
  p.mesh = {vertices,triangles:side};
  trim.push({...p,color:'#dfac65',mesh:{vertices,triangles:bead}},
    {...p,color:'#865238',mesh:{vertices,triangles:inner}});
}

// The raised collars on the wooden tub use the existing seven rings.
// The ornament and the broad face of the middle stave stay in place.
function staves(p: ModelPart, trim: ModelPart[]): void {
  if (p.mesh?.vertices.length!==1+7*sides) return;
  const vertices = p.mesh.vertices;
  const wood: Mesh['triangles'] = [], seam: Mesh['triangles'] = [], foot: Mesh['triangles'] = [];
  for (const face of p.mesh.triangles) {
    const ring = Math.floor((Math.min(...face)-1)/sides);
    (ring===0 ? foot : ring===2 || ring===5 ? seam : wood).push(face);
  }
  p.mesh = {vertices,triangles:wood};
  trim.push({...p,color:'#885035',mesh:{vertices,triangles:foot}},
    {...p,color:'#b1713d',mesh:{vertices,triangles:seam}});
}

// Raise the two front flowers clear of the rolled rim and the buried
// central bloom clear of the soil. Preserve each stalk's horizontal reach.
function raiseStem(p: ModelPart): number {
  const lift = p.size[1]<.08 ? .085 : p.pos[2]<-.09 ? .041 : 0;
  if (!lift) return 0;
  const angle = (p.rotX??0)*Math.PI/180;
  const run = p.size[1]*Math.sin(angle), rise = lift+p.size[1]*Math.cos(angle);
  p.rotX = Math.atan2(run,rise)*180/Math.PI;
  p.size = [p.size[0],Math.hypot(run,rise),p.size[2]];
  return lift;
}

export function daisyBox(parts: ModelPart[]): void {
  for (const p of parts.slice(0,4)) reduceRings(p);
  const trim: ModelPart[] = [];
  let lift = 0;
  for (const p of parts) {
    if (p.color==='#beb6a9') staves(p,trim);
    if (p.color==='#426b29' && p.shape==='cylinder') lift = raiseStem(p);
    if (p.color==='#c3bcaf') boxBinding(p,trim);
    if (p.shape==='petal' && enamel[p.color]) {
      p.shape = 'mesh';
      p.mesh = floret;
      p.pos = [p.pos[0],p.pos[1]+lift,p.pos[2]];
      // A sliver of shade separates the ten petals around each head.
      const offset = Math.sin((p.rotZ??0)*.07+17*p.pos[0]);
      p.size = [p.size[0]*(.95+.075*offset),p.size[1]*(lift ? .956+.043*offset : 1),p.size[2]*1.19];
    }
    if (p.shape==='sphere' && p.color==='#b98a52') {
      // Let the petals show around the pollen head even when looking
      // straight down. This small centre needs only one icosahedron.
      p.detail=0;
      p.pos = [p.pos[0],p.pos[1]+lift,p.pos[2]];
      p.size=[p.size[0]*.64,p.size[1]*1.04,p.size[2]*.64];
      if (lift) p.color='#de9235';
      lift=0;
    }
    p.color = enamel[p.color] ?? p.color;
  }
  parts.push(...trim);
  // Emerging leaves cover the gap between the raised rim and the
  // flowers, each rooted just below the soil within the original bowl.
  for (let j=0;j<10;j++) {
    const a = (j+.2)*Math.PI/5;
    parts.push({shape:'mesh',mesh:floret,color:j%2 ? '#588f36' : '#94c03d',
      pos:[.176*Math.sin(a),.407,.147*Math.cos(a)],size:[.161,.229+.057*Math.cos(3*a),.055],
      rotX:53+16*Math.sin(2*a),rotY:a*180/Math.PI});
  }
}

// The opaque vessel stays fixed while its eight rooted shoots turn
// together. Carry the stalk, tissue and root-to-tip coordinates through
// the expanded geometry for the colour and depth passes.
export function basketFlowers(parts: ModelPart[]): (geo: BufferGeometry)=>void {
  const shoots: {part: ModelPart; stem: number; tissue: number}[] = [];
  const vessel: ModelPart[] = [];
  let stem = 0;
  for (const part of parts) {
    if (part.color==='#426b29') stem++;
    const pollen = part.color==='#aa5b1f' || part.color==='#de9235';
    const leaf = part.color==='#55913b' || part.color==='#72a84b'
      || part.color==='#588f36' || part.color==='#94c03d';
    if (part.mesh===floret || part.color==='#426b29' || pollen || leaf) {
      shoots.push({part,stem,tissue:leaf ? -1 : pollen ? 2 : part.mesh===floret ? 1 : 0});
    } else vessel.push(part);
  }
  parts.splice(0,parts.length,...vessel,...shoots.map(x=>x.part));
  return geo=>{
    const n = geo.getAttribute('normal');
    const tags = new Int8Array(n.count*3);
    let offset = n.count;
    for (const {part,stem,tissue} of shoots.reverse()) {
      const count = part.mesh?.triangles.length ?? (part.shape==='sphere' ? 20*(1+(part.detail??0))**2
        : part.shape==='cylinder' ? 4*part.seg! : 16);
      offset -= count*3;
      for (let i=offset;i<offset+count*3;i++) {
        tags[i*3] = stem;
        tags[i*3+1] = tissue;
      }
      if (part.mesh!==floret) continue;
      const sums = floret.vertices.map(()=>new Vector3());
      const normal = new Vector3();
      let v = offset;
      for (const face of floret.triangles) {
        normal.fromBufferAttribute(n,v);
        for (const k of face) sums[k]!.add(normal);
        v+=3;
      }
      for (const sum of sums) sum.normalize();
      v = offset;
      for (const face of floret.triangles) for (const k of face) {
        const sum = sums[k]!;
        n.setXYZ(v,sum.x,sum.y,sum.z);
        tags[3*v+2] = Math.round(100*floret.vertices[k]![1]);
        v++;
      }
    }
    geo.setAttribute('aBouquet',new BufferAttribute(tags,3));
  };
}

// An open annulus. A lower outer edge makes a rolled return.
function rim(sides: number, inner: number, outer: number, rise: number): Mesh {
  const vertices: Mesh['vertices'] = [], triangles: Mesh['triangles'] = [];
  for (let i=0;i<sides;i++) {
    const a = 2*Math.PI*i/sides, x = Math.sin(a), z = Math.cos(a);
    vertices.push([inner*x,1,inner*z],[outer*x,rise,outer*z]);
    const j = i*2, next = (j+2)%(sides*2);
    triangles.push([j,j+1,next],[next,j+1,next+1]);
  }
  return {vertices,triangles};
}

const button: Mesh = {
  vertices:[[0,1,0],[.5,.44,0],[0,.44,.5],[-.5,.44,0],[0,.44,-.5],[0,0,0]],
  triangles:[[0,2,1],[0,3,2],[0,4,3],[0,1,4],[5,1,2],[5,2,3],[5,3,4],[5,4,1]],
};

export function gardenTable(parts: ModelPart[]): void {
  for (const p of parts) {
    if (p.color==='#d8cdb6' && p.shape==='sphere') {
      // Swap the tiny rim rivets for brass studs to fund the raised
      // binding. Leave the feet, joints and painted flower in place.
      p.shape='mesh';
      p.mesh=button;
      p.color='#b47a39';
    }
    if (p.color==='#d9cbb6') p.color='#bd8a49';
    if (p.color==='#b4d2cc') p.color='#66a7a0';
    if (p.color==='#b3ccc5') p.color='#4c8e87';
  }
  parts.push({shape:'mesh',mesh:rim(32,.46,.495,0),size:[1,.03,1],pos:[0,.869,0],color:'#d9a456'},
    {shape:'mesh',mesh:rim(32,.436,.461,1),size:[1,.01,1],pos:[0,.888,0],color:'#50928a'});
}

export function stakeCaps(parts: ModelPart[]): void {
  // The trunk already closes the underside. Run the bark from the same
  // eight corners up to a recessed, honey-coloured cut in one fan.
  const bark = rim(8,.37,.5,0);
  const cut: Mesh = {vertices:[[0,.62,0]],triangles:[]};
  for (let i=0;i<8;i++) {
    cut.vertices.push(bark.vertices[2*i]!);
    cut.triangles.push([0,1+i,1+(i+1)%8]);
  }
  for (const p of parts.slice()) {
    if (p.shape!=='cylinder') continue;
    if (p.color==='#4f3e36') p.color=p.rotX ? '#805236' : '#71452b';
    if (p.color!=='#956d50') continue;
    p.shape='mesh';
    p.mesh=cut;
    parts.push({...p,mesh:bark,color:'#67412d'});
  }
}

/** The slats share a height and run across X. Shade the exposed cut
 * ends and the underside of each plank independently of the ironwork. */
export function benchEdges(geo: BufferGeometry): void {
  const p = geo.getAttribute('position'), c = geo.getAttribute('color');
  for (let i=0; i<p.count; i++) {
    if (c.getX(i)<.26) continue;
    const end = Math.max(0,Math.min(1,(Math.abs(p.getX(i))-.62)*22));
    const top = Math.max(0,Math.min(1,(p.getY(i)-.52)*12));
    const value = .62+.51*top-.16*end;
    c.setXYZ(i,c.getX(i)*value,c.getY(i)*(value+.07*top),c.getZ(i)*value);
  }
}
