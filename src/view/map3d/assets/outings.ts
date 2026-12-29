import type { ModelPart } from '../../../config/catalog/model-spec';

type Point = ModelPart['pos'];
type Mesh = NonNullable<ModelPart['mesh']>;
const box = (pos: Point, size: Point, color: string, rotY = 0): ModelPart => ({shape:'box',pos,size,color,rotY});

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

function stall(parts: ModelPart[], cloth: boolean): void {
  const trim: ModelPart[] = [];
  for (const p of parts) {
    if (p.mesh && (cloth ? p.color==='#6cb0ad' && p.mesh.vertices.length===10 :
      p.pos[2]<-.47 && p.mesh.vertices.length===14)) {
      trim.push(piping(p,cloth));
      if (cloth) p.color = Math.round((p.pos[0]+.875)*4)%2 ? '#589a9e' : '#75bbaa';
    }
    if (cloth && p.shape==='sphere' && p.pos[1]<2) {
      p.shape = 'mesh';
      p.mesh = rivet;
      p.color = '#bd8031';
      p.size = [.128,p.size[1],.102];
    } else if (!cloth && p.shape==='sphere' && p.detail) {
      p.detail = 0;
      p.color = Math.abs(p.pos[0])>.4 ? '#ed9041' : '#ffe894';
    }
    if (cloth && p.shape==='cylinder' && p.size[0]<.11) p.seg = 6;
  }
  parts.push(...trim);
  const top = cloth ? .835 : .8333;
  const wood = cloth ? '#855334' : '#633823';
  // Corner stiles, a thin return under the counter and a shallow tray.
  for (const sign of [-1,1]) {
    parts.push(box([sign*(cloth ? .86:.79),cloth ? .15:.07,cloth?-.36:-.43],
      [.075,cloth ? .61:.69,.063],wood));
  }
  parts.push(box([0,.733,cloth?-.391:-.445],[cloth?1.85:1.67,.048,.034],'#dfa160'));
  if (cloth) {
    // Two stacks of folded cloth, with contrasting woven bindings.
    for (const sign of [-1,1]) {
      const x = sign*.388;
      for (let i=0;i<(sign>0?3:2);i++) {
        const tint = (sign>0 ? ['#de8e55','#f4bd71','#dd5d45'] : ['#49a09f','#a9dfb8'])[i]!;
        const z = (i===1 ? .026 : -.013) + .04*sign;
        parts.push(box([x,top+.102*i,z],[.61-.04*i,.102,.454],tint,sign*(i-1)*5));
      }
      parts.push(box([x-.077,top-.002,sign*.04],[.086,sign>0 ? .315:.213,.513],'#ffdf95'));
    }
  } else {
    parts.push(box([-.205,top,0],[.992,.073,.518],'#b5743c'),
      box([-.205,top+.063,-.235],[1.02,.077,.064],'#ecac60'));
    for (let i=0;i<6;i++) {
      const row = i>=3 ? 1 : 0;
      const x = -.522+.302*(i%3)+row*.034;
      const size = .26+(i%3)*.02;
      parts.push({shape:'sphere',detail:0,size:[size,.213,size],pos:[x,top+.054,row*.222-.081],
        color:['#e86737','#f9ac2b','#bfd345','#d8d545','#de4424','#f9be37'][i]!});
    }
    // An earthenware pitcher with a flared lip beside the fruit.
    parts.push({shape:'cylinder',seg:8,pos:[.462,top,.046],size:[.286,.31,.286],taper:.66,color:'#4b9393'},
      {shape:'cylinder',seg:8,pos:[.462,top+.302,.046],size:[.204,.059,.204],taper:1.22,color:'#ffda83'});
  }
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
