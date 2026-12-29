import type { ModelPart } from '../../../config/catalog/model-spec';
import { Color, type BufferGeometry } from 'three';

type Point = ModelPart['pos'];
type Mesh = NonNullable<ModelPart['mesh']>;

/** Each course follows the catalogue roof's 7 by 5 curved control net.
 * Adjacent courses meet with a dark exposed lip, never a coplanar overlay. */
export function slateCourses(panel: ModelPart, parts: ModelPart[]): void {
  const original = panel.mesh;
  if (!original || original.vertices.length!==70) return;
  // The six slopes have separate stacks of slates. Stagger replacement
  // tiles across the adjoining hips rather than repeating the same stripe.
  const wing = Math.floor(Math.atan2(panel.pos[2],panel.pos[0])*3/Math.PI)+3;
  const colors = ['#50637a','#64788c','#536780','#647287','#38435c','#91a3ad'];
  const meshes: Mesh[] = colors.map(()=>({vertices:[],triangles:[]}));
  function sample(row: number, u: number, rise: number): Point {
    const left = Math.min(3,Math.floor(u));
    const a = original!.vertices[5*row+left]!, b = original!.vertices[5*row+left+1]!;
    const t = u-left;
    return [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t+rise/panel.size[1], a[2]+(b[2]-a[2])*t];
  }
  // Eight rolls taper to four at the hip. Flatten the meeting edge
  // between the two widths to avoid a slit under the wider slates.
  function roll(row: number, crest: boolean): number {
    if (!crest || row===3 || row===5) return 0;
    return row===0 ? .063 : .048-.005*row;
  }
  for (let row=0; row<5; row++) {
    const count = row<3 ? 8 : 4;
    const lip = meshes[row===0 ? 5 : 4]!;
    for (let tile=0; tile<count; tile++) {
      const pair = Math.floor((tile+(wing%2))/2);
      const m = meshes[(tile+row*3+wing+pair*(1+wing%3))%4]!;
      const base = m.vertices.length, start = lip.vertices.length;
      for (let j=0; j<3; j++) {
        const u = (tile+j*.5)*4/count;
        const crest = j===1;
        const bottom = sample(row,u,roll(row,crest)+(row===0 ? .054 : .042));
        m.vertices.push(bottom,sample(row+1,u,roll(row+1,crest)));
        lip.vertices.push(sample(row,u,row===0 ? 0 : roll(row,crest)),bottom);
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

// Six sides align with the six hips. Turn a short section of the CC0
// Brass Vase 03 profile (millimetres, catalogue notes in catalog-r46.md)
// into a closed ridge ornament. The upper 18% is a new pointed cap.
export function ridgeVase(p: ModelPart, parts: ModelPart[]): void {
  if (p.mesh?.vertices.length!==66 || p.pos[1]<3 || p.color!=='#dbb58e') return;
  const profile = [[2,34.76],[10,31.56],[25,12.56],[45,18.31],
    [65,33.66],[125,41.32],[150,36.66],[175,16.27],[200,29.97]] as const;
  const vertices: Point[] = [[0,0,0]], body: Point[] = [], bands: Point[] = [];
  for (const [ring,[level,radius]] of profile.entries()) {
    const y = .82*(level-2)/198;
    const r = .5*radius/41.32;
    for (let i=0;i<6;i++) {
      const theta = Math.PI*i/3;
      vertices.push([r*Math.cos(theta),y,r*Math.sin(theta)]);
      const a = 6*ring+i+1, b = 6*ring+(i+1)%6+1;
      if (!ring) body.push([0,a,b]);
      else {
        const strip = ring===2 || ring===7 ? bands : body;
        strip.push([a-6,a,b-6],[b-6,a,b]);
      }
      if (ring===profile.length-1) body.push([a,profile.length*6+1,b]);
    }
  }
  vertices.push([0,1,0]);
  p.mesh = {vertices,triangles:body};
  parts.push({...p,mesh:{vertices,triangles:bands},color:'#995731'});
}

/** Follow the sloping chimney axis. The two clay pots share a
 * ten-sided profile in local coordinates, with the bore at ring 31.
 * Lift the shoulder to make a flared drip edge. Leave the top height,
 * flower attachments and opening in place. */
export function chimney(p: ModelPart, parts: ModelPart[]): void {
  const mesh = p.mesh;
  if (!mesh || p.pos[1]<2 || p.rotX!==12 || mesh.vertices.length!==52 ||
      (p.color!=='#a77d40' && p.color!=='#cdb7a7')) return;
  const clay = p.color==='#a77d40';
  // A wider lip on this tilted axis raises its uphill edge. Drop both
  // rings together by the projected extra radius to keep it level.
  const flare = .132;
  const drop = .5*flare*p.size[2]*Math.tan(p.rotX*Math.PI/180)/p.size[1];
  const vertices = mesh.vertices.map(([x,y,z],i): Point=>{
    if (i>=11 && i<=20) return [x,.89,z];
    if (i>=21 && i<=30) return [(1+flare)*x,y-drop,(1+flare)*z];
    if (i>=31 && i<=40) return [x,y-drop,z];
    return [x,y,z];
  });
  // Reuse the existing ring faces. No extra caps across the flue.
  const wall: Point[] = [], rim: Point[] = [], lining: Point[] = [];
  for (const tri of mesh.triangles) {
    const first = Math.min(...tri);
    if (first>=31) lining.push(tri);
    else if (first>=11) rim.push(tri);
    else wall.push(tri);
  }
  p.mesh = {vertices,triangles:wall};
  parts.push({...p,color:clay?'#e1b572':'#e5d6c5',mesh:{vertices,triangles:rim}},
    {...p,color:'#583d37',mesh:{vertices,triangles:lining}});
}

/** A narrow raised bead follows each front arch, including the broad
 * rolled eave of the sunset, plush and boat cabins. On the latter,
 * use only the nine points between the two flared corners. */
export function eaveBead(p: ModelPart): ModelPart | undefined {
  if (!p.mesh || p.size[0]<2 || p.rotY!==180) return;
  const {vertices:net} = p.mesh;
  const rolled = net.length===330 && p.size[2]>3;
  if (!rolled && (net.length!==36 || p.pos[2]>=-.6)) return;
  const vertices: Point[] = [], triangles: Point[] = [];
  const first = rolled ? 153 : 0, stride = rolled ? 165 : 9;
  for (let j=0; j<9; j++) {
    const a = net[first+j]!, b = net[first+j+stride]!;
    // A V section with both feet bedded in the original fascia.
    for (const t of [.21,.38,.55]) vertices.push([
      a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, t===.38 ? .5+.023/p.size[2] : .496,
    ]);
    if (j>0) for (const i of [3*j,3*j+1]) triangles.push([i-3,i-2,i],[i-2,i+1,i]);
  }
  const color = rolled ? '#b47643' : p.color==='#45679c' ? '#a6bbce' : '#dbac68';
  return {...p,mesh:{vertices,triangles},color};
}

// Each +Z-facing blade has a short root, a raised vein through the
// two broadest sections, a pair of rolled shoulders and a tapered tip.
// The underside closes against the same perimeter with a single fan.
const blade: Point[] = [
  [0,1,4],[0,4,3],[1,5,4],[1,6,5],[1,2,6],[2,7,6],
  [3,4,9],[3,9,8],[4,5,10],[4,10,9],[5,6,10],[6,11,10],[6,7,11],[7,12,11],
  [8,9,13],[9,15,13],[9,10,15],[10,11,15],[11,14,15],[11,12,14],
];
const outline = [0,1,2,7,12,14,15,13,8,3];
const back = outline.map((a,i): Point=>[a,16,outline[(i+1)%outline.length]!]);
const faces = [...blade,...back];
const bladeLight = [
  .45,.69,.46, .765,.93,1.33,.985,.707, .946,1.19,1.52,1.23,.887, 1.065,.99,.847,
];
const warmth = [0,0,0,.043,.043,.043,.043,.043,.097,.097,.097,.097,.097,.154,.154,.144];

type Tip = 'spear' | 'split' | 'round';

function roofLeaf(turn: number, eave: boolean, lift: number, tip: Tip): Mesh {
  const root = eave ? .446 : .273;
  const base = eave ? .028 : -.31;
  const vertices: Point[] = [[-root,-.035*turn,base],[0,0,.265],[root,.035*turn,base]];
  for (const [y,w,bend] of [[.395,eave ? .563 : .514,.71],[.675,eave ? .513 : .462,.638]] as const) {
    const x = turn*(y*y-.4*y)*.14;
    const twist = turn*y*(eave ? .114 : .203);
    const spine = bend+lift+(tip==='spear' ? .135 : 0);
    const edge = spine-(eave ? .385 : .572);
    const vein = .061*w;
    vertices.push([x-w,y-.038*turn,edge+twist],
      [x-vein,y,spine-.067],[x,y,spine],[x+vein,y,spine-.067],
      [x+w,y+.038*turn,edge-twist]);
  }
  // Curl the tip below the shoulders. Shorten the straight edges on
  // opposing sides differently so the fan does not end in a row of V's.
  // Pine scales taper to a long keel. Peach eaves have twin lobes
  // separated by a shallow notch. Both reuse the closed blade topology.
  const width = tip==='spear' ? .223 : tip==='split' ? .287 : eave ? .319 : .285;
  const shoulder = tip==='spear' ? .837 : tip==='split' ? .988 : .912;
  const end = tip==='spear' ? 1.104 : tip==='split' ? .915 : 1;
  const x = .076*turn, w = width-.024*turn*turn;
  const roll = lift+(eave ? .294 : .039);
  vertices.push([x-w,shoulder-.043*turn,roll+.113*turn],
    [x+w,shoulder+.043*turn,roll-.113*turn],
    [.14*turn,end,lift+.124+.157*turn],[0,.48,lift-.391]);
  return {vertices,triangles:faces};
}

// The model builder expands triangles for independent, flat lighting.
// Soften just the exposed faces of each blade, never across a leaf edge
// into its underside or into a neighbouring shingle.
function shadeLeaves(geo: BufferGeometry, offset: number): void {
  const n = geo.getAttribute('normal'), c = geo.getAttribute('color');
  const sum = new Float32Array(16*3);
  while (offset<c.count) {
    sum.fill(0);
    let v = offset;
    for (const tri of blade) for (const i of tri) {
      const j = i*3;
      sum[j] = sum[j]!+n.getX(v);
      sum[j+1] = sum[j+1]!+n.getY(v);
      sum[j+2] = sum[j+2]!+n.getZ(v);
      v++;
    }
    for (let i=0; i<sum.length; i+=3) {
      const x = sum[i]!, y = sum[i+1]!, z = sum[i+2]!;
      const length = Math.hypot(x,y,z) || 1;
      sum[i] = x/length; sum[i+1] = y/length; sum[i+2] = z/length;
    }
    for (const tri of faces) for (const index of tri) {
      let light = .54, rim = 0;
      if (offset<v) {
        n.setXYZ(offset,sum[index*3]!,sum[index*3+1]!,sum[index*3+2]!);
        light = bladeLight[index]!;
        rim = warmth[index]!;
      }
      c.setXYZ(offset,c.getX(offset)*(light+rim),c.getY(offset)*light,c.getZ(offset)*(.13+.845*light));
      offset++;
    }
  }
}

export function cabinFrame(parts: ModelPart[]): ModelPart | undefined {
  return parts.find(p => p.shape==='mesh' && p.pos[2]<-.6 && p.pos[1]===0
    && p.size[0]>1.38 && p.size[0]<1.72 && p.size[1]>2.2 && p.size[1]<2.4);
}

// The catalogue uses the same leaf positions for peach, starbay and
// bamboo. Distinguish the folded tips and the roll of their overlapping
// shoulders, retaining the vault roots and central fanlight clearances.
function leafFold(p: ModelPart, phase: number, clearance: number): number {
  const turn = Math.sin(p.pos[0]*13.2+p.pos[2]*8.6);
  const wave = Math.sin(p.pos[2]*5.8+p.pos[1]*3.1+p.pos[0]*2.1+phase);
  return turn + (.68*wave-.48*turn)*(1-clearance);
}

// The three vaulted cabins share a 9 x 11 control net on both
// sides of the lining. Recess the paired surfaces together, preserving
// the bottom and the wall clearance at the middle of the vault.
function insetVault(part: ModelPart): void {
  const {vertices,triangles} = part.mesh!;
  const tucked = vertices.map(([x,y,z]): Point=>{
    const end = Math.max(0,(Math.abs(z)-.3)*5);
    const fall = end*Math.max(0,y-.15);
    return [x,y-.051*fall,z*(1-.054*fall)];
  });
  part.mesh = {vertices:tucked,triangles};
}

/** Group the lining and shingles at the tail for one pass over their
 * local coordinates after the model builder expands the triangles. */
export function leafShingles(parts: ModelPart[], height: number): (geo: BufferGeometry) => void {
  const leaves: ModelPart[] = [], tiles: ModelPart[] = [];
  const finish = cabinFrame(parts)?.color;
  const pine = finish==='#391615', peach = finish==='#833213';
  const phase = (parseInt(finish?.slice(1) ?? '0',16)%127)*2*Math.PI/127;
  const vault = parts.find(p=>p.mesh?.vertices.length===198 && p.size[0]===4.07 && p.size[2]===4.03);
  if (vault) {
    insetVault(vault);
    parts.splice(parts.indexOf(vault),1);
    tiles.push(vault);
  }
  for (let i=parts.length-1; i>=0; i--) {
    const p = parts[i]!;
    // The orchard and forest cabins have small, lapped, solid shingles
    // rather than petal roofs. Keep their own interleaved courses.
    if (p.mesh && [8,10].includes(p.mesh.vertices.length) && p.pos[1]>.74 && p.size[2]<.48 &&
        p.size[1]>.35 && Math.abs(p.pos[0])>.5 && p.rotY===180) {
      tiles.push(p);
      parts.splice(i,1);
      continue;
    }
    if (p.shape!=='petal' || (p.rotX??0)>=0 || p.size[0]<.51 || p.size[2]<.11 || p.pos[1]<1.27) continue;
    const setback = vault ? Math.abs(p.pos[2]-vault.pos[2]) : 0;
    const eave = setback>1.49;
    // Stop the centre leaf above the round fanlight.
    const clearance = eave ? Math.max(0,1-Math.abs(p.pos[0])/1.42) : 0;
    // The crown laps over the two sloping neighbours. Stand it clear
    // of both shoulders without pulling its root out of the vault.
    const turn = leafFold(p,phase,clearance);
    const split = peach && eave && Math.abs(p.pos[0])>.5;
    const mesh = roofLeaf(turn,eave,.86*clearance*clearance,pine ? 'spear' : split ? 'split' : 'round');
    // Short upper leaves bridge the seam across the springing of
    // the arch. Keep their roots fixed while the tips overlap it.
    const overhang = setback>.95 && !eave && p.pos[1]>3.15 && p.size[1]<.8 ? .164 : 0;
    const length = 1.013+overhang-clearance*(p.pos[2]<0 ? .151 : .08);
    const tint = new Color(p.color).multiplyScalar(.99+.146*turn);
    if (pine) {
      // Keep the original sunlit crown and cool the shaded lower courses.
      tint.r *= .71;
      tint.b *= 1.48;
      tint.lerp(new Color('#277758'),Math.max(.05,(2.94-p.pos[1])*.26));
    }
    if (split) tint.lerp(new Color('#ea934e'),.29+.12*turn);
    const color = '#'+tint.getHexString();
    leaves.push({...p,color,shape:'mesh',mesh,size:[p.size[0]*1.053,p.size[1]*(length+.048*turn),p.size[2]*1.17]});
    parts.splice(i,1);
  }
  parts.push(...tiles,...leaves);
  const liningTint = vault && leaves.length ? new Color(leaves.reduce((a,b)=>a.pos[1]>b.pos[1] ? a : b).color) : undefined;
  return geometry => {
    const c = geometry.getAttribute('color');
    const i = c.count-leaves.reduce((sum,p)=>sum+p.mesh!.triangles.length*3,0);
    let v = i - tiles.reduce((sum,p)=>sum+p.mesh!.triangles.length*3,0);
    for (const tile of tiles) {
      const {vertices,triangles} = tile.mesh!;
      for (const tri of triangles) for (const index of tri) {
        const [,y,z] = vertices[index]!;
        if (tile===vault && liningTint) {
          // Where the rolled edge shows, let the foliage above tint
          // the lining. Keep the recess darker than an exposed blade.
          const tint = Math.max(0,y-.2)*.9;
          const shade = .82-.19*Math.abs(z);
          c.setXYZ(v,shade*(c.getX(v)*(1-tint)+tint*liningTint.r),
            shade*(c.getY(v)*(1-tint)+tint*liningTint.g),
            shade*(c.getZ(v)*(1-tint)+tint*liningTint.b));
          v++;
          continue;
        }
        // Warm exposed butt, dark socket under the shingle above.
        const light = 1.17-.42*y-.13*Math.abs(z);
        c.setXYZ(v,c.getX(v)*light,c.getY(v)*light,c.getZ(v)*(light+.115*y));
        v++;
      }
    }
    if (!leaves.length) return;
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
    shadeLeaves(geometry,i);
  };
}
