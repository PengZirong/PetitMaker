import type { ModelPart } from '../../../config/catalog/model-spec';

type Point = ModelPart['pos'];
type Mesh = NonNullable<ModelPart['mesh']>;

function patch(color: string, vertices: Point[], triangles: Mesh['triangles']): ModelPart {
  return {shape:'mesh',color,pos:[0,0,0],size:[1,1,1],mesh:{vertices,triangles}};
}

// Cut out the entrance, keeping the other four walls and the old ground
// contact. Gather the pleats into a tie at knee height on each side.
function entrance(parts: ModelPart[]): void {
  const wall = parts.find(p=>p.color==='#e3bb63');
  const flap = parts.find(p=>p.color==='#fbd885');
  const door = parts.find(p=>p.color==='#75603a' && p.pos[2]<0);
  if (!wall?.mesh || !flap || !door) return;
  wall.mesh = {...wall.mesh, triangles:wall.mesh.triangles.filter(t=>t.some(i=>i>=5))};
  Object.assign(flap,patch(flap.color,[
    [-.92,0,-.7],[-.92,.36,-.7],[0,1.94,-.7],[.92,.36,-.7],[.92,0,-.7],
    [-.53,0,-.7],[-.56,.36,-.7],[0,1.32,-.7],[.56,.36,-.7],[.53,0,-.7],
  ],[[0,1,6],[0,6,5],[1,2,7],[1,7,6],[2,3,8],[2,8,7],[3,4,9],[3,9,8]]));
  Object.assign(door,patch(door.color,[
    [-.53,0,-.7],[-.56,.36,-.7],[0,1.32,-.7],[.56,.36,-.7],[.53,0,-.7],
    [-.53,0,-.31],[-.56,.36,-.31],[0,1.32,-.31],[.56,.36,-.31],[.53,0,-.31],
  ],[[0,1,6],[0,6,5],[1,2,7],[1,7,6],[2,3,8],[2,8,7],[3,4,9],[3,9,8],
     [5,6,7],[5,7,8],[5,8,9]]));
  parts.push(patch('#b34d30',[[-.53,.016,-.92],[.53,.016,-.92],[.53,.016,-.3],[-.53,.016,-.3]],
    [[0,2,1],[0,3,2]]));
  for (const sign of [-1,1]) {
    const vertices: Point[] = [];
    const triangles: Mesh['triangles'] = [], binding: Mesh['triangles'] = [];
    for (const [y,left,right] of [[.015,.23,.53],[.36,.37,.56],[1.06,.025,.152],[1.32,0,0]] as Point[]) {
      const start = vertices.length;
      for (let j=0;j<6;j++) {
        const fold = ((j%2)*.082+.026)*(y===.36?.47:1);
        const z = j===5 || y===1.32 ? -.7 : -.7-fold;
        vertices.push([sign*(left+(right-left)*j/5),y,z]);
        if (!j || !start) continue;
        const i = start+j;
        const dst = j===1 ? binding : triangles;
        dst.push([i-7,i-6,i]);
        if (y!==1.32) dst.push([i-7,i,i-1]);
      }
    }
    parts.push(patch(flap.color,vertices,triangles),patch('#d57532',vertices,binding),
      {shape:'box',pos:[sign*.467,.314,-.753],size:[.231,.071,.098],color:'#964b2b'});
  }
}

// The 25 ribs of the fly each start with the 19 outer points of the
// arch. Keep ridge, hems, inner wall and ropes pinned. Ease a little
// fullness between the two bound ribs, with a bias towards the foot.
function canvas(parts: ModelPart[]): void {
  entrance(parts);
  const fly = parts.find(p=>p.color==='#dcb763' && p.mesh?.vertices.length===25*38);
  if (fly?.mesh) {
    const vertices = fly.mesh.vertices.map(([x,y,z],i): Point=>{
      const strip = Math.floor(i/38), j = i%38;
      if (j<1 || j===9 || j>17) return [x,y,z];
      const seam = strip<12?8:16;
      if (Math.abs(strip-seam)===1) z=(seam-12)/24+.011*(strip-seam);
      const span = Math.sin(Math.PI*(strip%8)/8);
      const bias = Math.sin(5*y+strip*.62+Math.sign(x));
      const drape = strip===seam ? .009 :
        span*Math.sin(Math.PI*y)*(.015+.013*bias+.009*Math.sin(14*y+strip));
      return [x+Math.sign(x)*drape,y+.72*drape,z];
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
}

// End grain is a continuous radial pattern on one disc per cut. The
// saved annuli pay for the hearth and five independent volumes of fire.
const cut: Mesh = {vertices:[[0,0,0]],triangles:[]};
for (let i=0;i<8;i++) {
  const a = Math.PI*i/4;
  cut.vertices.push([.5*Math.sin(a),0,.5*Math.cos(a)]);
  cut.triangles.push([0,(i+1)%8+1,i+1]);
}

export function campsite(parts: ModelPart[], fire: boolean): ModelPart[] {
  if (!fire) {
    canvas(parts);
    return parts;
  }
  for (const p of parts) {
    if (p.color==='#957245' && p.shape==='cylinder') {
      p.shape='mesh';
      p.mesh=cut;
    }
  }
  // Retain the five orange cones and animate their original silhouettes.
  parts.push({shape:'cylinder',seg:10,pos:[0,.005,0],size:[1.19,.116,1.19],color:'#362326',taper:.89});
  // Low, irregular embers overlap at the base of the kindling.
  for (let i=0;i<10;i++) {
    const a=i* Math.PI/5, x=.32+.063*Math.cos(17*a);
    parts.push({shape:'leaf',pos:[Math.sin(a)*x,.072,Math.cos(a)*x],
      size:[.235,.137+.034*(i%3),.291],rotY:i*36,color:i%3?'#ce3a13':'#f38a22'});
  }
  return parts;
}
