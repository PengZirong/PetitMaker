import type { ModelPart } from '../../../config/catalog/model-spec';
import { PLANTER } from './sprouting-pot';
import { cabinFrame, chimney, eaveBead, ridgeVase, slateCourses } from './district-roofs';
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

// Use each pane's own axes, including the bay rotated onto the side.
// The catalogue already supplies a fan and mitred corners. A cooler
// upper reflection and a shadow in the glazing rebate share those faces.
export function cabinGlass(parts: ModelPart[]): (geo: BufferGeometry) => void {
  const glass: ModelPart[] = [];
  for (let i=parts.length-1; i>=0; i--) {
    const p = parts[i]!;
    if (!p.mesh || !panes.has(p.color) || p.size[2]>=.14 || p.pos[1]<=.35) continue;
    parts.splice(i,1);
    glass.push({...p,color:'#69aacd'});
  }
  parts.unshift(...glass);
  return geo=>{
    const c = geo.getAttribute('color');
    let i = 0;
    for (const pane of glass) {
      const {vertices,triangles} = pane.mesh!;
      for (const face of triangles) for (const index of face) {
        const [x,y,z] = vertices[index]!;
        const light = .71+.54*y-.23*Math.abs(x)+.14*x;
        const shine = z>0 ? .145*Math.max(0,1-2*Math.abs(y-.61)) : 0;
        c.setXYZ(i,c.getX(i)*light+shine,c.getY(i)*light+shine,c.getZ(i)*(light+.08)+.74*shine);
        i++;
      }
    }
  };
}

// A continuous mortar bed closes the underside. Only the splayed
// shoulders of each stone stand clear of the bed. Keep all the broad
// top faces level and stagger the chipped corners between courses.
function flagstone(x: number, z: number, [w,h,d]: Point, seed: number): ModelPart {
  const vertices: Point[] = [], triangles: Point[] = [];
  for (const inset of [0,.013]) {
    const a = .5-inset/w, b = .5-inset/d, y = inset ? 1 : 0;
    for (let i=0;i<4;i++) {
      const dx = i===0 || i===3 ? -1 : 1, dz = i<2 ? -1 : 1;
      const r = .018+.009*((seed*3+i*2)%5);
      const side: Point = [dx*a,y,dz*(b-r/d)];
      const end: Point = [dx*(a-r/w),y,dz*b];
      if (i%2===0) vertices.push(side,end);
      else vertices.push(end,side);
    }
  }
  for (let i=0;i<8;i++) {
    const j = (i+1)%8;
    triangles.push([i,i+8,j],[j,i+8,j+8]);
    if (i>0 && i<7) triangles.push([8,j+8,i+8]);
  }
  return {shape:'mesh',mesh:{vertices,triangles},pos:[x,h-.015,z],size:[w,.015,d],
    color:['#d4bd9b','#ae9885','#dfc8a5','#bca87d','#c6a887'][seed%5]!};
}

// A long sill only needs chamfers along the horizontal edges. Reuse
// the 16 saved triangles per band for a raised diamond on the glass.
function sillBand(pos: Point, size: Point, color: string, rotY: number): ModelPart {
  const vertices: Point[] = [], triangles: Point[] = [];
  const t = Math.min(.035,.21*size[1]);
  const h = t/size[1], d = t/size[2];
  for (const x of [-.5,.5]) {
    vertices.push([x,h,-.5],[x,1-h,-.5],[x,1,d-.5],[x,1,.5-d],
      [x,1-h,.5],[x,h,.5],[x,0,.5-d],[x,0,d-.5]);
  }
  for (let i=0;i<8;i++) {
    const j = (i+1)%8;
    triangles.push([i,j,j+8],[i,j+8,i+8]);
    if (i>0 && i<7) triangles.push([0,i+1,i],[8,i+8,i+9]);
  }
  return {shape:'mesh',pos,size,color,rotY,mesh:{vertices,triangles}};
}

// A mitred diamond covers the crossing of the original window bars.
// It uses the rail's outward face, so a rotated bay follows the wall.
// Keep the front door, shaped pine window and half-glazed shutters free.
function tracery(rail: ModelPart, depth: number, style: number): ModelPart {
  const [x,y,z] = rail.pos;
  const yaw = rail.rotY ?? 0;
  const w = rail.size[0]*(.177+.022*style), h = .163+.027*(3-style);
  const vertices: Point[] = [], triangles: Point[] = [];
  for (const [r,d] of [[1,-.016],[.87,.034],[.76,-.016]] as const) {
    vertices.push([-r*w,0,d],[0,r*h,d],[r*w,0,d],[0,-r*h,d]);
  }
  for (let i=0;i<4;i++) {
    const j = (i+1)%4;
    for (const k of [0,4]) triangles.push([i+k,i+k+4,j+k],[j+k,i+k+4,j+k+4]);
  }
  const pos: Point = [x-(yaw===-90 ? depth : 0),y+rail.size[1]*.5,z+(yaw===0 ? depth : 0)];
  const color = ['#ffdc9c','#f2bc7e','#f3dc93','#f0b064'][style]!;
  return {shape:'mesh',pos,size:[1,1,1],color,rotY:yaw,mesh:{vertices,triangles}};
}

/** Each cabin owns its entrance position. Stay within the unrotated lot and
 * stop at the front edge, leaving paving and neighbour cells untouched. */
export function cabin(parts: ModelPart[]): void {
  const frame = cabinFrame(parts);
  if (!frame) return;
  const style = parseInt(frame.color.slice(1),16)%4;
  for (const part of parts.slice()) {
    chimney(part,parts);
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
        if (yaw!==180 && sy>1.2 && sy<1.5) parts.push(tracery(part,d,style));
        parts.push(box([sx+ox,sy+part.size[1]*.58,sz+oz],[part.size[0]-.03,.022,.019],'#dcaa6e',yaw));
      }
    }
    // The pine rosette and the sunset door have their own hardware.
    // Keep the carved wood dark enough to read against the glazing.
    if (part.pos[2]<-.7 && part.pos[1]>.48) {
      if (part.color==='#311512') part.color=part.shape==='cylinder'?'#e8ad56':'#793f29';
      if (part.color==='#365c39') part.color='#418861';
      if (part.color==='#b55014' && part.shape==='box') part.color='#804029';
    }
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
    parts.push(sillBand([ox,0,sz],[part.size[0]-.14,sy-.056,depth],'#a97955',yaw),
      sillBand([ox,0,sz],[part.size[0]-.057,.185,depth+.058],'#957965',yaw),
      sillBand([ox,sy-.135,sz],[part.size[0]-.086,.147,depth+.034],'#68432e',yaw),
      sillBand([sx,sy+part.size[1]-.065,sz],[part.size[0]+.045,.071,part.size[2]+.058],'#d29a61',yaw));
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
  // Alternating long and short slabs draw the eye under the arch.
  // Vary the bond and clay mix without changing the three tread extents.
  const courses = [[3,2,3],[2,3,2],[3,3,2],[2,3,3]][style]!;
  for (const [row,count] of courses.entries()) {
    const w = [1.91,1.72,1.56][row]! / count;
    const depth = Math.min(.404,(2.36+near)/3);
    const height = .104-.024*row;
    parts.push(box([x,0,near-(row+.5)*depth],[w*count-.034,height-.012,depth+.014],'#735840'));
    for (let i=0;i<count;i++) {
      parts.push(flagstone(x+(i-(count-1)/2)*w,near-(row+.5)*depth,
        [w-.018,height,depth-.017],i+row*2+style*3));
    }
  }
}

// Joined profile bands need no cylinder lids between adjoining courses.
// Radii and elevations are in the local coordinates of the pavilion.
type ProfilePoint = [radius: number, height: number];
function band([x,z]: [number,number], sides: number, [r0,y0]: ProfilePoint,
  [r1,y1]: ProfilePoint, color: string): ModelPart {
  const vertices: Point[] = [], triangles: Point[] = [];
  for (let i=0; i<sides; i++) {
    const a = i*2*Math.PI/sides, c = Math.cos(a), s = Math.sin(a);
    vertices.push([r0*c,y0,r0*s],[r1*c,y1,r1*s]);
    const j = i*2, k = (j+2)%(sides*2);
    triangles.push([j,j+1,k],[k,j+1,k+1]);
  }
  return {shape:'mesh',mesh:{vertices,triangles},pos:[x,0,z],size:[1,1,1],color};
}

/** Keep the shoulders of the six ridge ornaments in their sockets,
 * taper the tips and sweep them upwards in the tilted local frame. */
function finial(p: ModelPart): void {
  const vertices: Point[] = [[0,1,-.23]], triangles: Point[] = [];
  for (let i=0; i<5; i++) {
    const a = i*2*Math.PI/5, x = Math.sin(a), z = Math.cos(a);
    vertices.push([.43*x,0,.43*z],[.466*x,.47,.46*z]);
    const j = i*2+1, k = (j+1)%10+1;
    triangles.push([j,k,k+1],[j,k+1,j+1],[j+1,k+1,0]);
  }
  p.shape = 'mesh';
  p.mesh = {vertices,triangles};
}

export function pavilion(parts: ModelPart[]): void {
  // Inlaid hexagons in the original floor and a red and gold return
  // against the lower edge of the sloping charcoal fascia.
  parts.push(band([0,0],6,[.973,.148],[.936,.148],'#8f7562'),
    band([0,0],6,[1.016,.148],[.978,.148],'#debc88'),
    band([0,0],6,[1.664,2.278],[1.718,2.354],'#a3422d'),
    band([0,0],6,[1.718,2.354],[1.695,2.387],'#e5ad64'));
  for (const p of parts.slice()) {
    // The floor closes each octagonal shoe. Use the former lid faces
    // for a dark footing and stone shoulder under the brass collar.
    if (p.shape==='cylinder' && p.seg===8 && p.pos[1]<.4) {
      const [x,,z] = p.pos;
      if (p.color==='#b0a9a5') {
        Object.assign(p,band([x,z],8,[.232,.1417],[.224,.204],'#79665b'));
        parts.push(band([x,z],8,[.224,.204],[.177,.3417],'#c3a98e'));
      } else if (p.color==='#dbb58e') {
        Object.assign(p,band([x,z],8,[.177,.3417],[.166,.396],'#df9b4b'));
      }
    }
    if (p.color==='#484b53') { p.color='#576477'; slateCourses(p,parts); }
    if (p.color==='#4b4d55') p.color='#394353';
    if (p.color==='#dbb58e') {
      if (p.shape==='cylinder' && p.seg===5) finial(p);
      else ridgeVase(p,parts);
      p.color='#edba69';
    }
    if (p.color!=='#934c46') continue;
    const [x,,z] = p.pos;
    // The old shaft extended inside both collars. Spend its end caps
    // on the slight swell below mid-height, meeting the brass exactly.
    const lintel = p.pos[1]+p.size[1];
    Object.assign(p,band([x,z],8,[.146,.513],[.156,1.061],'#be5542'));
    parts.push(band([x,z],8,[.156,1.061],[.138,1.851],'#be5542'),
      band([x,z],8,[.166,.396],[.182,.459],'#6f392e'),
      band([x,z],8,[.182,.459],[.146,.513],'#ebb761'),
      band([x,z],8,[.138,1.851],[.191,1.916],'#e4a450'),
      band([x,z],8,[.191,1.916],[.096,lintel],'#813831'));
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
    // Darken the vertical return under each sill and stair tread,
    // leaving upward faces and the stone path at their existing value.
    const foot = .263*Math.max(0,1-y/.324)*(1-up);
    const light = 1 + roof*(.21*up-.17*side) - .164*wall - foot + (facing ? .21 : 0);
    c.setXYZ(i,c.getX(i)*light*(1+.072*roof*up),c.getY(i)*light,c.getZ(i)*(light+.13*wall));
  }
}
