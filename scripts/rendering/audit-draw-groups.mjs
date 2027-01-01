// Diagnostic only. Omitting one group also changes overdraw in subsequent
// groups. These figures are marginal costs and cannot be summed or used
// in place of a full-quality measurement.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {baseline32} from './verify-history102.mjs'

export async function auditDrawGroups(page,baseline,metrics){
  // Only the historical R32 editor predates the opt-in remodel switch.
  const legacy=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()===baseline32
  if(legacy)assert(!Object.hasOwn(metrics.profile,'remodel'))
  const {restored,rows}=await page.evaluate(legacy=>{
    const scene=liveScene(),renderer=scene.renderer,gl=renderer.getContext()
    const direct=renderer.renderBufferDirect
    const tags=new Map()
    const {terrain}=scene
    for(const chunk of terrain.chunks.values()){
      for(const mesh of chunk.meshes){
        if(mesh.material===terrain.inland||mesh.material===terrain.opaqueMat)tags.set(mesh,'land')
      }
    }
    for(const [id,{mesh}] of scene.instances.groups)tags.set(mesh,id.startsWith('m:tree-')?'trees':'otherModels')
    for(const mesh of scene.roads.meshes)tags.set(mesh,'roads')
    tags.set(scene.contacts.shadows,'contacts')
    const groups=['full','land','trees','otherModels','roads','contacts']
    const rows=[]
    let omit,skipped
    const pixel=new Uint8Array(4)
    const draw=()=>{
      scene.renderFrame()
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
      if(gl.isContextLost()||scene.streamTime.value!==2||scene.lite||scene.profile.remodel!==(legacy?undefined:false))throw Error('Invalid frame')
    }
    try{
      renderer.renderBufferDirect=function(camera,world,geometry,material,object,group){
        if(tags.get(object)===omit&&object.count!==0&&geometry.drawRange.count!==0){skipped++;return}
        return direct.call(this,camera,world,geometry,material,object,group)
      }
      // Balanced first-order carryover. Each variant occupies each slot
      // once and immediately follows every other variant once.
      for(let round=-1;round<groups.length;round++)for(const step of [0,1,5,2,4,3]){
        omit=groups[(step+Math.max(0,round))%groups.length]
        skipped=0
        const start=performance.now()
        draw()
        const ms=performance.now()-start
        if(round>=0)rows.push({round,omit,ms,skipped,calls:scene.presenter.frameCalls,triangles:scene.presenter.frameTriangles})
      }
    }finally{renderer.renderBufferDirect=direct}
    draw()
    return {restored:renderer.domElement.toDataURL(),rows}
  },legacy)
  assert(restored===baseline,'Diagnostic must restore the captured frame')
  const groups=[...new Set(rows.map(r=>r.omit))]
  assert.equal(groups.length,6)
  const edges=new Set()
  for(let j=0;j<6;j++){
    const order=rows.filter(r=>r.round===j).map(r=>r.omit)
    assert.equal(new Set(order).size,6)
    for(let k=1;k<6;k++)edges.add(order[k-1]+'-'+order[k])
  }
  assert.equal(edges.size,30)
  const medians={}
  for(const name of groups){
    const samples=rows.filter(r=>r.omit===name)
    const sorted=samples.map(r=>r.ms).sort((a,b)=>a-b)
    assert(sorted.length===6&&sorted.every(ms=>Number.isFinite(ms)&&ms>0))
    for(const row of samples){
      assert.equal(row.calls+row.skipped,metrics.calls)
      assert.equal(row.skipped,samples[0].skipped)
      if(name==='full'){
        assert.equal(row.triangles,metrics.triangles)
        assert.equal(row.skipped,0)
      }else assert(row.skipped>0,name+' draw group absent')
    }
    medians[name]=(sorted[2]+sorted[3])/2
  }
  return {medians,rows}
}
