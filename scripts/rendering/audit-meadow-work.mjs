// Run after the interleaved samples and the uninstrumented draw check.
// Count actual matrix lookups in one repeated material choice. Never time
// these wrappers or leave an own method on an instance afterwards.
export default function meadowWork(){
  const s=liveScene(), layer=s.vegetation, meadow=layer.meadow
  const entries=[...(meadow?.batches??[])], rows={}
  const restore=[]
  try{
    for(const [kind,{mesh}] of entries){
      const own=Object.getOwnPropertyDescriptor(mesh,'getMatrixAt')
      const get=mesh.getMatrixAt, material=mesh.material
      const row=rows[kind]={visible:mesh.count,reads:0,solid:material===layer.meadowSolid}
      restore.push(()=>{
        if(own)Object.defineProperty(mesh,'getMatrixAt',own)
        else delete mesh.getMatrixAt
        mesh.material=material
      })
      mesh.getMatrixAt=function(...args){
        row.reads++
        return get.apply(this,args)
      }
    }
    if(entries.length){
      if(layer.remodel||!layer.meadowSolid)throw Error('Expected full original meadow material')
      meadow.selectMaterial(s.fade,layer.meadowSolid,s.camera.position)
      for(const [kind,{mesh}] of entries){
        if(rows[kind].solid!==(mesh.material===layer.meadowSolid))throw Error('Unstable meadow material '+kind)
      }
    }
    return {eye:s.camera.position.toArray(),mode:s.fade.uniforms.uFadeMode.value,rows}
  }finally{
    for(const reset of restore)reset()
  }
}
