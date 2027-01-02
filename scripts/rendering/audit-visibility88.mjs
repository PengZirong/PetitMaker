// Untimed CPU replay. No WebGL draws or edits to the editor's camera,
// instance buffers or active VisibleModels. Execute after the control frame.
export default async function visibilityProbe() {
  const s=window.liveScene()
  const cull=new s.visibleModels.constructor()
  const camera=s.camera.clone()
  camera.matrixAutoUpdate=false
  camera.matrix.copy(s.camera.matrixWorld)
  const groups=new Map()
  let reads=0
  // Asynchronous loading can reorder batches. Keep every slot within a batch in draw order.
  for(const [key,group] of [...s.instances.groups].sort(([a],[b])=>a<b?-1:a>b?1:0)){
    const source=group.mesh
    if(!group.isModel||!source.count||!source.visible||source.instanceColor||
        source.morphTexture||Array.isArray(source.material)||source.material.transparent||
        source.instanceMatrix.updateRanges.length)continue
    // Preserve the real placement, growth, hidden slots and allocated capacity.
    const mesh=new source.constructor(source.geometry,source.material,source.instanceMatrix.count)
    mesh.instanceMatrix.array.set(source.instanceMatrix.array)
    mesh.count=source.count
    mesh.matrixAutoUpdate=false
    mesh.matrix.copy(source.matrixWorld)
    mesh.computeBoundingSphere()
    const original=mesh.getMatrixAt
    mesh.getMatrixAt=function(...args){reads++;return original.apply(this,args)}
    groups.set(key,{isModel:true,mesh})
  }
  const frames=[]
  try{
    let bytes=0,active=0,capacity=0
    for(const dx of [0,.25,.25,.25,.25,-.25,-.25,-.25,-.25,0]){
      camera.matrix.elements[12]+=dx
      reads=0
      const full=[],prefix=[]
      cull.draw(groups,camera,()=>{
        for(const [key,{mesh}] of groups){
          const batch=cull.batches.get(mesh)
          if(!batch)continue
          if(!frames.length){
            bytes+=batch.spheres?.byteLength||0
            if(mesh.count>=12)capacity+=mesh.instanceMatrix.count
            active+=mesh.count
          }
          // All casters are present, only colour uses the selected prefix.
          full.push([key,...mesh.instanceMatrix.array.subarray(0,mesh.count*16)])
          prefix.push([key,batch.prefix])
        }
      })
      const digest=async values=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
        new TextEncoder().encode(JSON.stringify(values)))),n=>n.toString(16).padStart(2,'0')).join('')
      frames.push({dx,reads,matrix:camera.matrixWorld.toArray(),full:await digest(full),prefix:await digest(prefix)})
    }
    return {bytes,capacity,active,frames}
  }finally{
    cull.reset(groups)
    for(const {mesh} of groups.values())mesh.dispose()
  }
}
