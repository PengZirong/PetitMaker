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

/** Open curled floret. The preview uses two-sided paper-thin petals.
 * Both the petal fold and the curled tip share one open surface. */
const floret: Mesh = {
  vertices: [[0,0,0],[-.37,.25,.05],[-.5,.65,.08],[-.34,.91,.15],[0,1,0],[.34,.91,.15],
    [.5,.65,.08],[.37,.25,.05],[0,.5,.5],[0,.83,-.09]],
  triangles: [[0,8,1],[1,8,2],[2,8,9],[2,9,3],[3,9,4],[4,9,5],[5,9,6],[6,9,8],[6,8,7],[7,8,0]],
};

const enamel: Record<string,string> = {
  '#beb6a9':'#c68d56', '#b8ac96':'#72452c', '#c3bcaf':'#bc834f',
  '#adae73':'#698236', '#70afb7':'#3c8899', '#b98a52':'#aa5b1f',
  '#c7d25a':'#cc7426', '#e2e690':'#e7b752', '#7c75d6':'#8956c3',
  '#9790e0':'#9969ba', '#bdb8f0':'#cd9fe1', '#a6a0ea':'#b790dc', '#67bace':'#4bb8d6', '#a0d7df':'#92d3de',
};

/** Roll the upper binding of the flower box over its five authored
 * 24-point rings. Keep the outer wall and soil line in place. The
 * narrow bevel picks up the light above a darker inner return. */
function boxBinding(p: ModelPart, trim: ModelPart[]): void {
  const mesh = p.mesh;
  if (mesh?.vertices.length!==120) return;
  const vertices = mesh.vertices.map(([x,y,z],i): ModelPart['pos']=>{
    const ring = Math.floor(i/24);
    if (ring===1) return [x,.752,z];
    if (ring===2) return [x*.952,1,z*.952];
    if (ring===3) return [x,.87,z];
    return [x,y,z];
  });
  const side: Mesh['triangles'] = [], bead: Mesh['triangles'] = [], inner: Mesh['triangles'] = [];
  for (const face of mesh.triangles) {
    const first = Math.min(...face);
    if (first>=48) inner.push(face);
    else if (first>=24) bead.push(face);
    else side.push(face);
  }
  p.mesh = {vertices,triangles:side};
  trim.push({...p,color:'#dfac65',mesh:{vertices,triangles:bead}},
    {...p,color:'#865238',mesh:{vertices,triangles:inner}});
}

// The raised collars on the wooden tub use the existing seven rings.
// The ornament and the broad face of the middle stave stay in place.
function staves(p: ModelPart, trim: ModelPart[]): void {
  if (p.mesh?.vertices.length!==169) return;
  const vertices = p.mesh.vertices;
  const wood: Mesh['triangles'] = [], seam: Mesh['triangles'] = [], foot: Mesh['triangles'] = [];
  for (const face of p.mesh.triangles) {
    const ring = Math.floor((Math.min(...face)-1)/24);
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
      p.size = [p.size[0]*(.81+.10*offset),p.size[1]*(lift ? .956+.043*offset : 1),p.size[2]*1.38];
    }
    if (p.shape==='sphere' && p.color==='#b98a52') {
      // Let the petals show around the pollen head even when looking
      // straight down. This small centre needs only one icosahedron.
      p.detail=0;
      p.pos = [p.pos[0],p.pos[1]+lift,p.pos[2]];
      p.size=[p.size[0]*.61,p.size[1],p.size[2]*.61];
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
      pos:[.176*Math.sin(a),.407,.147*Math.cos(a)],size:[.162,.183+.037*Math.cos(3*a),.048],
      rotX:46+11*Math.sin(2*a),rotY:a*180/Math.PI});
  }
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
