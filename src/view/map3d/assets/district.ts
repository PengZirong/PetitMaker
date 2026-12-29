import type { ModelPart } from '../../../config/catalog/model-spec';
import type { BufferGeometry } from 'three';

type Point = ModelPart['pos'];
const box = (pos: Point, size: Point, color: string, rotY = 0): ModelPart => ({ shape:'box', pos, size, color, rotY });

export const PAVILION = 'decoration-moonlit-crane-plum-pavilion';
export function districtLandmark(key: string): boolean {
  return key === 'm:' + PAVILION || (key.startsWith('m:building-') && key.endsWith('-cabin'));
}

/** Follow the eight facets of the door surround, including its two jambs.
 * Two connected faces per section give a narrow glint and a shaded reveal. */
function arch(x: number, z: number, radius: number, spring: number, color: string): ModelPart {
  const vertices: Point[] = [], triangles: Point[] = [];
  for (let j=-1; j<=9; j++) {
    const angle = Math.max(0, Math.min(8,j)) * Math.PI/8;
    const offset = j===-1 || j===9 ? .08 : spring;
    const prev = vertices.length-3;
    for (const [d, depth] of [[.033,0],[0,-.036],[-.024,-.036]] as const) {
      vertices.push([-.5*Math.cos(angle)*(radius+d), .4*(offset+Math.sin(angle)*(radius+d)),depth/.08+.5]);
    }
    if (prev>=0) for (const a of [prev,prev+1]) triangles.push([a,a+3,a+1],[a+1,a+3,a+4]);
  }
  return { shape:'mesh', mesh:{vertices,triangles}, pos:[x,0,z-.036], size:[2,2.5,.08], color };
}

const panes = new Set(['#17202f','#202b3a','#222e3d','#202935','#273947','#2b3b47','#212d3b',
  '#3d4a52','#363e47','#27394b','#233349','#263341','#212f40','#1e2c3e','#72767f','#1a2737']);

/** Each cabin owns its entrance position. Stay within the unrotated lot and
 * stop at the front edge, leaving paving and neighbour cells untouched. */
export function cabin(parts: ModelPart[]): void {
  const frame = parts.find(p => p.shape==='mesh' && p.pos[2]<-.6 && p.pos[1]===0
    && p.size[0]>1.38 && p.size[0]<1.72 && p.size[1]>2.2 && p.size[1]<2.4);
  if (!frame) return;
  for (const part of parts) {
    if (part.shape==='mesh' && panes.has(part.color) && part.size[2]<.14 && part.pos[1]>.35) part.color='#447e96';
  }
  const [x,,cz] = frame.pos;
  const z = cz - frame.size[2]/2, radius = frame.size[0]/2;
  const gold = frame.color==='#391615' || frame.color==='#833213';
  parts.push(arch(x,z,radius-.079,frame.size[1]-radius,gold?'#d68c47':'#cda06d'));
  for (const side of [-1,1]) {
    const post = x+side*(radius-.085);
    parts.push(box([post,.028,z-.017],[.214,.224,.16],'#866450'),
      box([post,.243,z-.021],[.237,.057,.184],'#d5af83'));
  }
  // A deep sill casts a shadow onto three staggered rows of stone.
  const near = Math.min(-1.012,z-.188,...parts.filter(p=>p.pos[1]===0 && p.size[1]<.1 && p.pos[2]<-.7)
    .map(p=>p.pos[2]-.5*p.size[2]));
  parts.push(box([x,.041,near+.082],[1.424,.071,.205],'#ba8960'));
  for (const [row,count] of [3,2,3].entries()) {
    const w = [1.91,1.72,1.56][row]! / count;
    const depth = Math.min(.404,(2.36+near)/3);
    for (let i=0;i<count;i++) {
      const stone = box([x+(i-(count-1)/2)*w,0,near-(row+.5)*depth],
        [w-.013,.09-.019*row,depth-.012], ['#d7b899','#c4a48b','#dcc3a5'][(i+row)%3]!);
      parts.push(stone);
    }
  }
}

/** Separate the charcoal ridge, glazing, red lacquer and brass hardware.
 * The columns' six original centres also locate the shoes and capitals. */
export function pavilion(parts: ModelPart[]): void {
  for (const p of parts.slice()) {
    if (p.color==='#484b53') p.color='#576477';
    if (p.color==='#4b4d55') p.color='#394353';
    if (p.color==='#dbb58e') p.color='#edba69';
    if (p.color!=='#934c46') continue;
    p.color='#be5542';
    const [x,,z] = p.pos;
    for (const [y,w,h,color] of [[.397,.354,.065,'#6f392e'],[.462,.32,.035,'#ebb761'],
      [1.87,.337,.041,'#e4a450'],[1.91,.373,.141,'#813831']] as const) {
      parts.push({ shape:'cylinder', pos:[x,y,z], size:[w,h,w], seg:8, color });
    }
    // A warm moulding just under each span and a short contrasting rafter tail.
    const angle = Math.atan2(-z,x)*180/Math.PI;
    parts.push(box([x*1.36,2.181,z*1.36],[.137,.184,.226],'#e3a25c',angle),
      box([x*.75-z*.433,2.044,z*.75+x*.433],[1.28,.055,.105],'#d08942',angle+60));
  }
}

/** Bake shelter and a warm rim into the existing triangles. A leaf in the
 * roof's skirt gets a cooler underside than the sunlit centre of the crown. */
export function cabinShade(geo: BufferGeometry): void {
  const p = geo.getAttribute('position'), c = geo.getAttribute('color'), n = geo.getAttribute('normal');
  for (let i=0; i<p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const roof = Math.min(1,Math.max(0,(y-.84)*.69));
    const up = Math.max(0,n.getY(i));
    const wall = Math.max(0,1-Math.abs(y-1.9))*(1-up);
    const side = Math.max(0, Math.min(1, Math.abs(x)+.62*Math.abs(z)-1));
    const facing = n.getZ(i)<-.88 && Math.abs(x)<.68 && z<-.7;
    const light = 1 + roof*(.21*up-.17*side) - .164*wall + (facing ? .21 : 0);
    c.setXYZ(i,c.getX(i)*light*(1+.072*roof*up),c.getY(i)*light,c.getZ(i)*(light+.13*wall));
  }
}
