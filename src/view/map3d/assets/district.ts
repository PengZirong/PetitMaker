import type { ModelPart } from '../../../config/catalog/model-spec';
import { PLANTER } from './sprouting-pot';
import { eaveBead, slateCourses } from './district-roofs';
import type { BufferGeometry } from 'three';

type Point = ModelPart['pos'];
const box = (pos: Point, size: Point, color: string, rotY = 0): ModelPart => ({ shape:'box', pos, size, color, rotY });

export const PAVILION = 'decoration-moonlit-crane-plum-pavilion';
export function districtLandmark(key: string): boolean {
  return key === 'm:' + PAVILION || key === 'm:' + PLANTER || (key.startsWith('m:building-') && key.endsWith('-cabin'));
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

// Set a shallow bevel around the lower door panel. The panel's outer
// seam lies in the wood and its bright peak stands clear of the face.
// Stay clear of the two escutcheon positions, the low glass in the
// boat door, and the triangular inset on the sunset door.
function doorBead(door: ModelPart, parts: ModelPart[]): void {
  const [x,,z] = door.pos;
  const onDoor = parts.filter(p=>p!==door && Math.abs(p.pos[0]-x)<.05
    && p.pos[2]<z && p.pos[2]>z-.125 && p.size[2]<.1);
  if (onDoor.some(p=>p.pos[1]<.6 && p.size[1]>1.25)) return;
  const inset = onDoor.find(p=>p.pos[1]>=.18 && p.pos[1]<.3
    && p.size[1]>=.5 && p.size[0]>.65 && p.size[0]<.91);
  const panel = inset ?? door;
  const face = panel.pos[2]-.5*panel.size[2];
  const bottom = inset ? inset.pos[1]+.079 : .306;
  const crest = onDoor.find(p=>p.mesh?.vertices.length===12 && p.size[0]>.62 && p.pos[1]>.51 && p.pos[1]<.84);
  const top = inset ? inset.pos[1]+inset.size[1]-.113 : crest ? crest.pos[1]-.061 : .868;
  if (top-bottom<.13) return;
  const half = inset ? .5*inset.size[0]-.085 : .305;
  const line = (offset: number, depth: number): Point[] => {
    const r = half+offset, a = bottom-offset, b = top+offset;
    return [[-r+.061,a,depth],[r-.061,a,depth],[r,a+.061,depth],[r,b-.061,depth],
      [r-.061,b,depth],[-r+.061,b,depth],[-r,b-.061,depth],[-r,a+.061,depth]];
  };
  for (const side of [-1,1]) {
    const vertices = [...line(0,-.014),...line(.028*side,.004)];
    const triangles: Point[] = [];
    for (let i=0; i<8; i++) {
      const j = (i+1)%8;
      const a = side===1 ? i : j, b = side===1 ? j : i;
      triangles.push([a,b,b+8],[a,b+8,a+8]);
    }
    parts.push({shape:'mesh',pos:[x,0,face],size:[1,1,1],mesh:{vertices,triangles},
      color:side===1 ? '#784120' : '#cd8c50'});
  }
}

/** Each cabin owns its entrance position. Stay within the unrotated lot and
 * stop at the front edge, leaving paving and neighbour cells untouched. */
export function cabin(parts: ModelPart[]): void {
  const frame = parts.find(p => p.shape==='mesh' && p.pos[2]<-.6 && p.pos[1]===0
    && p.size[0]>1.38 && p.size[0]<1.72 && p.size[1]>2.2 && p.size[1]<2.4);
  if (!frame) return;
  for (const part of parts.slice()) {
    const bead = eaveBead(part);
    if (bead) parts.push(bead);
    // A fine warm lip on the outward edge of existing window rails.
    // Follow the actual side or rear window, including projecting bays.
    if (part.shape==='box' && part.pos[1]>1 && part.pos[1]<1.65 && part.size[0]>.39
      && part.size[0]<1.13 && part.size[1]>.045 && part.size[1]<.09 && part.size[2]<.08) {
      const [sx,sy,sz] = part.pos, yaw = part.rotY??0;
      const d = part.size[2]*.5;
      if (yaw===-90 || yaw===0 || yaw===180) {
        const ox = yaw===-90 ? -d : 0, oz = yaw===180 ? -d : yaw===0 ? d : 0;
        parts.push(box([sx+ox,sy+part.size[1]*.58,sz+oz],[part.size[0]-.03,.022,.019],'#dcaa6e',yaw));
      }
    }
    if (part.shape==='mesh' && panes.has(part.color) && part.size[2]<.14 && part.pos[1]>.35) part.color='#447e96';
    // Sills are aligned with the local back (+Z) or side (-X). A
    // stone return follows the actual window depth, including its bay.
    if (part.shape!=='box' || part.size[1]<.13 || part.size[2]<.19
      || part.size[0]<1.22 || part.pos[1]<.48 || part.pos[1]>.82) continue;
    const [sx,sy,sz] = part.pos, yaw = part.rotY??0;
    const side = yaw===-90;
    if (part.size[2]>.7) continue;
    const bay = part.size[2]<.22;
    const depth = bay ? .754 : part.size[2];
    const ox = sx-(side && bay ? .072 : 0);
    parts.push(box([ox,0,sz],[part.size[0]-.14,sy-.056,depth],'#a97955',yaw),
      box([ox,0,sz],[part.size[0]-.057,.185,depth+.058],'#957965',yaw),
      box([ox,sy-.135,sz],[part.size[0]-.086,.147,depth+.034],'#68432e',yaw),
      box([sx,sy+part.size[1]-.065,sz],[part.size[0]+.045,.071,part.size[2]+.058],'#d29a61',yaw));
  }
  const [x,,cz] = frame.pos;
  const z = cz - frame.size[2]/2, radius = frame.size[0]/2;
  const door = parts.find(p=>p.shape==='mesh' && p.pos[2]<-.6 && p.pos[1]>.04 && p.pos[1]<.09
    && p.size[0]>1.16 && p.size[0]<1.39 && p.size[1]>2);
  if (door) {
    doorBead(door,parts);
    // Set the kick rail against the actual recessed door, clear of its
    // central ornament and the raised threshold.
    const face = door.pos[2]-door.size[2]*.5;
    parts.push(box([x,.156,face-.01],[door.size[0]-.068,.073,.059],'#83502b'));
    for (const side of [-1,1]) {
      parts.push({shape:'sphere',pos:[x+side*(door.size[0]*.5-.115),.167,face-.041],
        size:[.052,.052,.034],color:'#edb450'});
    }
  }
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
  // A sunk plinth under the threshold hides the light between the
  // sill, door and paving while keeping the frame's contact plane.
  parts.push(box([x,0,near+.143],[1.57,.104,.465],'#72533b'),
    box([x,.102,near+.122],[1.45,.046,.333],'#ab7846'));
  for (const [row,count] of [3,2,3].entries()) {
    const w = [1.91,1.72,1.56][row]! / count;
    const depth = Math.min(.404,(2.36+near)/3);
    const height = .104-.024*row;
    parts.push(box([x,0,near-(row+.5)*depth],[w*count-.034,height-.012,depth+.014],'#735840'));
    for (let i=0;i<count;i++) {
      const stone = box([x+(i-(count-1)/2)*w,0,near-(row+.5)*depth],
        [w-.018,height,depth-.017], ['#cdb697','#a69383','#d1bc9f'][(i+row)%3]!);
      parts.push(stone);
    }
  }
}

/** Separate the charcoal ridge, glazing, red lacquer and brass hardware.
 * The columns' six original centres also locate the shoes and capitals. */
export function pavilion(parts: ModelPart[]): void {
  // Frame the shaded floor between the six bases. Two fine hexagonal
  // borders use the orientation of the original step, inside the posts.
  for (let i=0; i<6; i++) {
    const angle = (i+.5)*Math.PI/3;
    for (const [radius,color] of [[.826,'#8f7562'],[.866,'#debc88']] as const) {
      parts.push(box([radius*Math.sin(angle),.14,radius*Math.cos(angle)],
        [radius*1.151,.014,.03],color,30+60*i));
    }
  }
  for (const p of parts.slice()) {
    if (p.color==='#484b53') { p.color='#576477'; slateCourses(p,parts); }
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
