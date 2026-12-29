import type { ModelPart } from '../../../config/catalog/model-spec';

export const DAISY_STAND = 'furniture-daisy-flower-stand';
type Mesh = NonNullable<ModelPart['mesh']>;
type Point = ModelPart['pos'];

// The flared rim follows the old centre cylinder. Cap it with a
// shallow dome inside the depth of the forward-most point on the rim.
function pollen(): Mesh {
  const vertices: Point[] = [[0,1.22,0]], triangles: Point[] = [];
  for (let i=0;i<8;i++) {
    const x = Math.sin(i*Math.PI/4), z = Math.cos(i*Math.PI/4);
    vertices.push([.43*x,0,.43*z],[.5*x,1,.5*z]);
    const a = 1+i*2, b = 1+((i+1)%8)*2;
    triangles.push([a,b,a+1],[a+1,b,b+1],[a+1,b+1,0]);
  }
  return {vertices,triangles};
}

// Replace the flower discs in their own tilted frames. Petal edges rise
// above the crease in the centre. The upper tip of the top white
// flower still defines the catalogue height.
function blossom(p: ModelPart, parts: ModelPart[]): void {
  const upper = p.pos[1]>.9;
  const pale = p.color==='#fefce7';
  const count = pale ? 8 : upper ? 9 : 7;
  const tint = pale ? upper ? ['#fffbdc','#f7dea0'] : ['#e8e6ff','#dbb7f5']
    : upper ? ['#ff9171','#e66056'] : ['#ffbd58','#ff843e'];
  for (let parity=0;parity<2;parity++) {
    const mesh: Mesh = {vertices:[],triangles:[]};
    for (let j=parity;j<count;j+=2) {
      const t = (j+(pale?0:.27))*2*Math.PI/count;
      const x = Math.sin(t), z = Math.cos(t);
      const r = parity ? .443 : .5;
      const blade = (length: number, side: number, lift: number): Point =>
        [x*length+z*side,lift,z*length-x*side];
      const a = mesh.vertices.length;
      mesh.vertices.push(blade(.083,0,.22),blade(.295,-.125,.84),blade(r*.85,-.078,.98),
        blade(r,0,1),blade(r*.85,.078,.98),blade(.295,.125,.84),blade(.34,0,.36));
      for (let i=0;i<6;i++) mesh.triangles.push([a+6,a+i,a+(i+1)%6]);
    }
    parts.push({...p,shape:'mesh',mesh,size:[upper ? .258:.239,p.size[1],p.size[2]],color:tint[parity]!});
  }
}

// Each clay cup has a tapered body, flared collar and turned lip.
// Only the soil closes the top and the supporting shelf closes the base.
function flowerPot(p: ModelPart, parts: ModelPart[]): void {
  const upper = p.pos[1]>.6;
  const glazes = upper ? ['#72a79b','#cb8747'] : ['#ba683f','#68999f'];
  const color = glazes[Number(p.pos[0]>0)]!;
  const profile = [[.318,0],[.425,.74],[.5,.83],[.5,1],[.376,1],[0,.91]] as const;
  const vertices: Point[] = [];
  const sides = 7;
  for (const [radius,y] of profile) for (let i=0;i<sides;i++) {
    const t = i*2*Math.PI/sides;
    vertices.push([radius*Math.sin(t),y,radius*Math.cos(t)]);
  }
  for (const [first,last,tint] of [[0,1,color],[1,2,'#81462e'],[2,4,'#e3ae70'],[4,5,'#613a24']] as const) {
    const triangles: Mesh['triangles'] = [];
    for (let row=first;row<last;row++) for (let i=0;i<sides;i++) {
      const a = sides*row+i, b = sides*row+(i+1)%sides;
      triangles.push([a,b,a+sides]);
      if (row<4) triangles.push([a+sides,b,b+sides]);
    }
    parts.push({...p,mesh:{vertices,triangles},size:[.207,p.size[1],.186],color:tint});
  }
}

export function daisyStand(source: ModelPart[]): ModelPart[] {
  const parts: ModelPart[] = [];
  for (const p of source) {
    if (p.color==='#ebe4e4') {
      flowerPot(p,parts);
      continue;
    }
    // Retire the square pot decal and the flat leaf pad.
    if (p.color==='#75b5b8' || (p.color==='#688345' && p.shape==='box')) continue;
    if (p.color==='#ffd65d') {
      parts.push({...p,shape:'mesh',mesh:pollen(),color:'#dd8619'});
      continue;
    }
    if (p.color==='#ff9a6e' || p.color==='#fefce7') {
      blossom(p,parts);
      continue;
    }
    if (p.shape==='petal') {
      parts.push({...p,shape:'leaf',color:(p.rotY??0)>0?'#9aca4c':'#659538',
        size:[.11,.156,.041],rotX:p.pos[0]>0?61:48});
      continue;
    }
    if (p.shape==='cylinder' && p.color==='#688345') {
      // Extend the stalk into the recessed soil along its original
      // tilt so the old flower attachment stays fixed.
      parts.push({...p,seg:4,pos:[p.pos[0],p.pos[1]-.0247,p.pos[2]+.0041],
        size:[p.size[0],p.size[1]+.025,p.size[2]]},
        {shape:'leaf',size:[.107,.137,.029],pos:[p.pos[0],p.pos[1]-.018,p.pos[2]],
          rotX:56,rotY:p.pos[0]>0?11:-19,color:'#8ab63e'});
      continue;
    }
    if (p.mesh && p.size[0]>.8 && p.size[2]<.11) {
      // Only the rear crossbars lose their end bevels. Keep both
      // rounded shelves and the original sloping side boards.
      parts.push({shape:'box',pos:p.pos,size:p.size,color:p.pos[1]>.6?'#5c8e66':'#405737'});
      continue;
    }
    parts.push({...p,color:p.color==='#92a364'?'#69985b':'#598458'});
  }
  for (const [y,z] of [[.163,-.339],[.627,-.101]] as const) {
    parts.push({shape:'box',pos:[0,y,z],size:[.891,.035,.018],color:'#deb269'});
  }
  return parts;
}
