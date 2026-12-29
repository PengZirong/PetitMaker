import type { ModelPart } from '../../../config/catalog/model-spec';

type Point = ModelPart['pos'];
type Mesh = NonNullable<ModelPart['mesh']>;

// Both sides of the cloth use seven rows of 33 points, running from
// the right door edge round the back to the left door edge. Carry each
// pleat through both sides and keep the neck fixed beneath the calyx.
function petals(fly: ModelPart, parts: ModelPart[]): void {
  const shell = fly.mesh!;
  const vertices = shell.vertices.map(([x,y,z],i): Point=>{
    const col=i%33, row=Math.floor(i/33)%7;
    if (row===6) return [x,y,z];
    if (!row) {
      const foot = Math.max(0,1-y/.15);
      return [x,y-.049*foot,z];
    }
    const swell = Math.sin(Math.PI*row/6)*(.045*Math.cos(col*Math.PI/2+.19*row)+.019*Math.sin(col*.79));
    return [x*(1+swell),y+.33*swell,z*(1+swell)];
  });
  const skirt: Mesh['triangles']=[], hem: Mesh['triangles']=[];
  for (const t of shell.triangles) {
    // The cut edge around the entrance and scallops is the dark return.
    const edge = t.some(i=>i<231) && t.some(i=>i>=231);
    (edge ? hem : skirt).push(t);
  }
  fly.mesh={vertices,triangles:skirt};
  fly.color='#ed929f';
  parts.push({...fly,mesh:{vertices,triangles:hem},color:'#b84261'});

  // A narrow turned band runs along the row of scallops. Pull the
  // outer lip towards the next rib to expose a contrasting piped edge.
  const trim: Mesh['triangles']=[];
  for (let j=0;j<33;j++) {
    const outer=vertices[231+j]!, next=vertices[264+j]!;
    const k=vertices.length;
    vertices.push(outer,[
      .84*outer[0]+.16*next[0], .84*outer[1]+.16*next[1]+.009,
      .84*outer[2]+.16*next[2],
    ]);
    if (j) trim.push([k-2,k,k+1],[k-2,k+1,k-1]);
  }
  parts.push({...fly,mesh:{vertices,triangles:trim},color:'#ffcd93'});
}

export function blossomTent(parts: ModelPart[]): ModelPart[] {
  const fly=parts.find(p=>p.color==='#ca7f8d' && p.mesh?.vertices.length===462);
  const lining=parts.find(p=>p.color==='#7d4c58' && p.mesh?.vertices.length===32);
  if (fly) petals(fly,parts);
  if (lining?.mesh) {
    // Set back the central panels behind the doorway. Keep the
    // floor continuous and clear it with a low oval welcome mat.
    const vertices=lining.mesh.vertices.map(([x,y,z],i): Point=>{
      if (i===8 || i===9 || i===18 || i===19) return [x*1.28,y,-.132];
      return [x,y,z];
    });
    lining.mesh={vertices,triangles:lining.mesh.triangles.filter(t=>!t.includes(0))};
    lining.color='#643341';
    parts.push({shape:'cylinder',pos:[0,.051,-.53],size:[.693,.023,.68],seg:8,color:'#62aa8c'});
  }
  for (const p of parts) {
    if (p.color==='#53796b') p.color='#368780';
    if (p.color==='#5a7f70') p.color='#81bf8f';
    if (p.color==='#4f7464') p.color='#65ad86';
    if (p.color==='#6f8f72') p.color='#477360';
    if (p.color==='#d9ad55') {
      p.color='#ffd25a';
      // Bring the three pendants out of the folds on the sloping sides.
      if (p.pos[1]<1) {
        const [x,,z]=p.pos;
        p.pos=[x*1.15,.554,z*1.15];
        p.size=[.168,.173,.149];
      } else p.size=[.21,.188,.21];
    }
    if (p.color==='#8db068' && p.shape==='box' && p.pos[1]<.8) {
      const [x,y,z]=p.pos;
      p.pos=[x*1.1,y,z*1.1];
      p.size=[.145,.16,.128];
      p.color='#749c59';
    }
  }
  return parts;
}
