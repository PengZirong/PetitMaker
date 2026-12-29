import { Vector3, type BufferGeometry } from 'three';
import type { ModelPart } from '../../../config/catalog/model-spec';

type Point = ModelPart['pos'];
type Mesh = NonNullable<ModelPart['mesh']>;
const box = (pos: Point, size: Point, color: string, rotY = 0): ModelPart => ({shape:'box',pos,size,color,rotY});

// Both valances are extrusions. Fold a contrasting strip over the
// lower scallop, inside the old silhouette. The shared post and roof
// continue to meet the back of the original cloth.
function piping(p: ModelPart, cloth: boolean): ModelPart {
  const source = p.mesh!.vertices;
  const hem = cloth ? source.slice(0,3) : source.slice(0,7);
  const vertices: Point[] = [], triangles: Mesh['triangles'] = [];
  for (const [x,y] of hem) {
    const i = vertices.length;
    vertices.push([x,y,-.5],[.88*x,y+.22*(1-y),-.10]);
    if (i) triangles.push([i-2,i-1,i],[i,i-1,i+1]);
  }
  // Keep the back at +.5d. Tuck the top of the trim inside the new
  // front at -.12d so the two strips leave no slit in side views.
  const [x,y,z] = p.pos, [w,h,d] = p.size;
  p.pos = [x,y,z+.19*d];
  p.size = [w,h,d*.62];
  return {shape:'mesh',pos:[x,y,z],size:[w,h,d],mesh:{vertices,triangles},
    color:cloth ? '#f5c777' : p.color==='#88a554' ? '#c8d657' : '#e7ac5c'};
}

// Rivets at the joints of the two curved frames. Their inner halves
// are buried in the rails, so a six-vertex stud is enough here.
const rivet: Mesh = {
  vertices:[[0,1,0],[.5,.5,0],[0,.5,.5],[-.5,.5,0],[0,.5,-.5],[0,0,0]],
  triangles:[[0,2,1],[0,3,2],[0,4,3],[0,1,4],[5,1,2],[5,2,3],[5,3,4],[5,4,1]],
};

// Revolve measured horizontal sections in mm around the centre of the fruit
// or vessel. Keep strips in one mesh and omit the base buried in the tray.
function turned(pos: Point, size: Point, color: string,
  profile: [number, number][], sides: number): ModelPart {
  const mesh: Mesh = {vertices:[],triangles:[]};
  const diameter = 2*Math.max(...profile.map(([,r])=>r));
  const base = profile[0]![0], height = Math.max(...profile.map(([y])=>y))-base;
  for (const [y,r] of profile) {
    const start = mesh.vertices.length;
    for (let i=0;i<sides;i++) {
      const t = i*2*Math.PI/sides;
      mesh.vertices.push([Math.sin(t)*r/diameter,(y-base)/height,Math.cos(t)*r/diameter]);
      if (!start) continue;
      const a = start+i, b = start+(i+1)%sides;
      mesh.triangles.push([a-sides,b-sides,r ? a : start]);
      if (r) mesh.triangles.push([a,b-sides,b]);
    }
  }
  return {shape:'mesh',mesh,pos,size,color};
}

// Six curved spans around a four-sided tube. The first and last
// sections sink into the pot, leaving a real aperture beside the neck.
function handle(top: number): ModelPart {
  const mesh: Mesh = {vertices:[],triangles:[]};
  for (let i=0;i<=6;i++) {
    const t = Math.PI*i/6;
    const x = .075+.185*Math.sin(t), y = .224+.118*Math.cos(t);
    for (let j=0;j<4;j++) {
      const w = .027*Math.cos(j*Math.PI/2);
      mesh.vertices.push([x+w*Math.sin(t),y+w*Math.cos(t),.032*Math.sin(j*Math.PI/2)]);
      if (!i) continue;
      const a = 4*i+j, b = 4*i+(j+1)%4;
      mesh.triangles.push([a-4,b-4,a],[a,b-4,b]);
    }
  }
  return {shape:'mesh',mesh,pos:[.49,top,.042],size:[1,1,1],color:'#41a9af'};
}

function produce(parts: ModelPart[]): void {
  const top = .8333;
  const rounded: ModelPart[] = [];
  parts.push(box([-.205,top,0],[.992,.073,.56],'#b5743c'),
    box([-.205,top+.063,-.258],[1.02,.092,.064],'#ecac60'));
  // Equal index budgets for the dimpled apple, stemmed pomegranate and lime.
  // Five meridian sections of each CC0 scan plus a closing pole. Reuse
  // the same silhouettes at both distances. See catalog-r48.md.
  const profiles: [number,number][][] = [
    [[2,22.37],[28,55.3],[54,61.77],[90,47.26],[109,13.44],[115,0]],
    [[2,14.47],[16,40.9],[39,48.4],[69,35.34],[78,17.72],[74,0]],
    [[1,5.04],[8,20.83],[39,33.14],[66,21.4],[74,11.5],[76,0]],
  ];
  // Food Kiwi, Avocado and Apple 01, Oliver Harries (CC0). Expose
  // the tapered avocado neck above two lower shoulders. Keep all three
  // bases inside the tray and clear of the front fruit. See catalog-r50.
  const rear: [number,number][][] = [
    [[2,13.88],[38,35.61],[75,28.51],[90,0]],
    [[2,16.78],[53,50.29],[124,30.24],[144,0]],
    [[2,14.47],[39,48.4],[69,35.34],[78,0]],
  ];
  const rearX = [-.48,-.138,.124] as const;
  for (let i=0;i<3;i++) {
    const x = -.522+.302*i;
    const size = .262+i*.018;
    const w = [.228,.252,.259][i]!;
    rounded.push(turned([rearX[i]!,top+.069,.15],[w,[.287,.359,.232][i]!,w],
      ['#bf8234','#82b733','#fbce3b'][i]!,rear[i]!,7));
    const height = [.247,.236,.29][i]!;
    const width = i===2 ? .24 : size;
    rounded.push(turned([x,top+.068,-.107],[width,height,width],['#f04437','#ffb12b','#aecf30'][i]!,
      profiles[i]!,9));
    parts.push({shape:'leaf',size:[.096,.132,.037],pos:[x,top+height+.045,-.107],
      color:i===1?'#438535':'#829e34',rotZ:i===1?55:-56,rotY:32});
  }
  parts.push({shape:'leaf',size:[.098,.125,.032],pos:[rearX[1],top+.406,.15],
    color:'#386744',rotZ:-48,rotY:-26});
  // Ceramic Vase 02, James Ray Cock (CC0). Keep the gold rim sharply
  // distinct from the rounded shoulder and glaze. See catalog-r43.
  rounded.push(turned([.49,top,.042],[.307,.408,.307],'#41a9af',
    [[2,79.26],[48,93.54],[188,108.99],[236,94.97],[275,68.23],[307,79.07]],12));
  // Only the inside of the neck is visible from above. A single flat
  // nonagon replaces a closed cylinder with the same outline.
  const mouth: Mesh = {vertices:[],triangles:[]};
  for (let i=0;i<9;i++) {
    const t = i*2*Math.PI/9;
    mouth.vertices.push([.5*Math.sin(t),0,.5*Math.cos(t)]);
    if (i>1) mouth.triangles.push([0,i-1,i]);
  }
  parts.push({shape:'cylinder',seg:9,pos:[.49,top+.385,.042],size:[.248,.041,.248],taper:1.1,color:'#ffc960'},
    {shape:'mesh',mesh:mouth,pos:[.49,top+.43,.042],size:[.194,1,.194],color:'#5f4134'});
  parts.push(...rounded,handle(top));
}

// buildModel expands faces before calculating flat normals. Rejoin only
// the eight smooth meshes and flat disc after the sharp-edged vase rim.
// Never merge the handle into the vessel or adjacent apples into each other.
export function smoothProduce(geo: BufferGeometry, parts: ModelPart[]): void {
  const normal = geo.getAttribute('normal');
  const face = new Vector3();
  let start = normal.count;
  for (let i=parts.length-1;i>=0;i--) {
    const mesh = parts[i]!.mesh;
    if (!mesh) break;
    start -= 3*mesh.triangles.length;
    const sums = mesh.vertices.map(()=>new Vector3());
    let n = start;
    for (const tri of mesh.triangles) {
      face.fromBufferAttribute(normal,n);
      for (const index of tri) sums[index]!.add(face);
      n += 3;
    }
    for (const sum of sums) sum.normalize();
    n = start;
    for (const tri of mesh.triangles) for (const index of tri) {
      const v = sums[index]!;
      normal.setXYZ(n++,v.x,v.y,v.z);
    }
  }
}

// A folded ribbon seen through from the side. The first and last
// edges meet under the knot. A two-sided strip needs no caps.
const bow: Mesh = {
  vertices:[],triangles:[],
};
for (const [x,y] of [[0,0],[-.31,.41],[-.34,.81],[-.18,.98],[.22,.94],[.36,.68],[.28,.31],[0,0]] as const) {
  const i = bow.vertices.length;
  bow.vertices.push([x,y,-.5],[x,y,.5]);
  if (i) bow.triangles.push([i-2,i-1,i],[i,i-1,i+1]);
}

function parcels(parts: ModelPart[]): void {
  for (const sign of [-1,1]) {
    const x = sign*.39;
    const colors = sign>0 ? ['#de796d','#f3ac72'] : ['#417689','#63c8bb'];
    let y = .835;
    for (let i=0;i<2;i++) {
      const w = .641-i*.209, h = .191+i*.053, z = .026*sign;
      const lid = sign>0?'#ffe990':'#b7ecb6';
      const yaw = sign*i*9;
      parts.push(box([x,y,z],[w,h,w*.76],colors[i]!,yaw),
        box([x,y+h-.058,z],[w+.035,.058,w*.76+.034],lid,yaw),
        box([x-.038,y,z],[.09,h+.008,w*.76+.045],'#ffde92',yaw));
      y += h+.005;
    }
    for (const angle of [-54,54]) {
      parts.push({shape:'mesh',mesh:bow,pos:[x-.038,y-.012,.026*sign],size:[.155,.213,.077],
        color:'#fff1bd',rotZ:angle,rotY:17+sign*9});
    }
  }
}

// The fabric is held by the ridge pole. Stretch each stripe to the
// corresponding valance and tuck the back edge under a common batten.
function canopy(parts: ModelPart[]): void {
  const mesh: Mesh = {vertices:[],triangles:[]};
  for (const [z,y] of [[-.5,.18],[-.39,.54],[-.22,.83],[0,1],[.5,.21]] as const) {
    const i = mesh.vertices.length;
    mesh.vertices.push([-.5,y,z],[.5,y,z]);
    if (i) mesh.triangles.push([i-2,i,i-1],[i-1,i,i+1]);
  }
  for (let k=0;k<8;k++) parts.push({shape:'mesh',mesh,pos:[-.875+.25*k,1.905,0],
    size:[.25,.258,.9667],color:k%2?'#9ce2c5':'#449ea2'});
  parts.push(box([0,1.915,.45585],[1.99,.055,.055],'#db9b56'));
}

// Reuse the four rounded slab courses, simplifying their twelve
// corners to eight. The two end faces are fans without a centre pole.
function counter(source: Mesh): Mesh {
  const mesh: Mesh = {vertices:[],triangles:[]};
  for (let row=0;row<4;row++) {
    const base = row*8;
    for (const i of [0,2,3,5,6,8,9,11]) mesh.vertices.push(source.vertices[12*row+i]!);
    for (let i=0;i<8;i++) {
      const a = base+i, b = base+(i+1)%8;
      if (row) mesh.triangles.push([a-8,b,b-8],[a-8,a,b]);
      if (i>0 && i<7) {
        if (row===0) mesh.triangles.push([base,a,b]);
        if (row===3) mesh.triangles.push([base,b,a]);
      }
    }
  }
  return mesh;
}

export function stall(parts: ModelPart[], cloth: boolean): void {
  const trim: ModelPart[] = [];
  for (const p of parts) {
    if (p.pos[1]===.75 && p.mesh?.vertices.length===50) p.mesh = counter(p.mesh);
    // Shared boundaries between adjacent food stripes are interior
    // caps. Keep all curved top faces and only the two outer ends.
    if (!cloth && p.rotY===90 && p.mesh?.vertices.length===14 && p.pos[1]>1.95) {
      const {vertices,triangles} = p.mesh;
      p.mesh = {vertices,triangles:triangles.filter((_,i)=>i>=10 ||
        (i%2===0 ? p.pos[0]<-.7 : p.pos[0]>.7))};
    }
    if (p.mesh && (cloth ? p.color==='#6cb0ad' && p.mesh.vertices.length===10 :
      p.pos[2]<-.47 && p.mesh.vertices.length===14)) {
      // Deepen the scallops, keeping the seam fixed to the awning.
      const drop = cloth ? .116 : .098;
      p.size = [p.size[0],p.size[1]+drop,p.size[2]];
      p.pos = [p.pos[0],p.pos[1]-drop,p.pos[2]];
      trim.push(piping(p,cloth));
      if (cloth) p.color = Math.round((p.pos[0]+.875)*4)%2 ? '#78c8ad' : '#358b95';
    }
    // Spend the hidden bevels of the plinth, support and rear lintel
    // on the display goods. Keep the rounded countertop and front trim.
    if (['#b6d3e9','#bcab97','#83634b','#a36d4c','#87b497'].includes(p.color) && p.mesh) {
      p.shape = 'box';
      delete p.mesh;
      if (p.color==='#87b497') {
        p.pos = [0,1.7833,0];
        p.size = [2,.167,.9667];
        p.color = '#396e73';
      }
      if (p.color==='#bcab97') p.color = '#ebcf99';
    }
    if (cloth && p.shape==='sphere' && p.pos[1]<2) {
      p.shape = 'mesh';
      p.mesh = rivet;
      p.color = '#bd8031';
      p.size = [.128,p.size[1],.102];
    } else if (!cloth && p.shape==='sphere' && p.detail) {
      p.detail = 0;
      p.color = Math.abs(p.pos[0])>.4 ? '#ffad41' : '#fff6b6';
      p.size = [.14,.144,.14];
    }
    if (cloth && p.shape==='cylinder' && p.size[0]<.11) p.seg = 6;
  }
  parts.push(...trim);
  const wood = cloth ? '#855334' : '#633823';
  for (const sign of [-1,1]) parts.push(box([sign*(cloth ? .86:.79),cloth ? .15:.07,cloth?-.36:-.43],
    [.075,cloth ? .61:.69,.063],wood));
  parts.push(box([0,.733,cloth?-.391:-.445],[cloth?1.85:1.67,.048,.034],'#dfa160'));
  if (cloth) {
    canopy(parts);
    parcels(parts);
  } else produce(parts);
}
