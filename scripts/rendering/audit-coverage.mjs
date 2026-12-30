// Run only in the isolated editor used for a separate Classic control capture.
// Read the same edge with one species omitted from the colour pass at a time.
// Keep the already baked shadows, input matrices, original geometry and camera.
import assert from 'node:assert/strict'
import sharp from 'sharp'

export async function coverageControl(page,basePng){
  const x=268,y=173
  const pixels=await page.evaluate(({x,y,order})=>{
    const s=window.liveScene(),p=s.presenter,r=s.renderer,gl=r.getContext()
    const target=p.msaaTarget,copy=p.copyScene.children[0].material
    const fir=s.instances.groups.get('m:tree-fir').mesh
    const ginkgo=s.instances.groups.get('m:tree-ginkgo').mesh
    if(!fir.visible||!ginkgo.visible||s.original.length||target.samples!==4||
       copy.map!==target.texture||r.shadowMap.autoUpdate||r.shadowMap.needsUpdate)
      throw Error('Need a warmed full Classic frame with frozen shadows')
    const single=target.clone()
    single.samples=0
    const draw=(hideFir=false,hideGinkgo=false)=>{
      fir.visible=!hideFir
      ginkgo.visible=!hideGinkgo
      s.renderFrame()
      const values=new Uint8Array(4)
      gl.readPixels(x,gl.drawingBufferHeight-1-y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,values)
      if(gl.getError()!==gl.NO_ERROR||values[3]!==255||gl.isContextLost())throw Error('Invalid edge pixel')
      return [...values.slice(0,3)]
    }
    const sample=t=>{
      p.msaaTarget=t
      copy.map=t.texture
      r.setRenderTarget(t)
      const samples=gl.getParameter(gl.SAMPLES)
      r.setRenderTarget(null)
      return {samples,all:draw(),withoutFir:draw(true),withoutGinkgo:draw(false,true),neither:draw(true,true)}
    }
    const inspectOrder=()=>{
      const meshes=[fir,ginkgo]
      const saved=meshes.map(m=>({onBeforeRender:m.onBeforeRender,renderOrder:m.renderOrder,boundingSphere:m.boundingSphere}))
      const sequence=[]
      const frame=()=>{
        sequence.length=0
        const rgb=draw()
        return {rgb,sequence:[...sequence],bounds:meshes.map(m=>m.boundingSphere?.center.toArray()),
          materials:meshes.map(m=>m.material.id),order:meshes.map(m=>m.renderOrder)}
      }
      try{
        meshes.forEach((m,i)=>{
          m.onBeforeRender=function(...args){
            if(args[2]===s.camera || args[0].getRenderTarget()===target)sequence.push(i)
            return saved[i].onBeforeRender.apply(this,args)
          }
        })
        const before=frame()
        fir.boundingSphere=ginkgo.boundingSphere=null
        const reset=frame()
        fir.instanceMatrix.needsUpdate=ginkgo.instanceMatrix.needsUpdate=true
        const upload=frame()
        fir.renderOrder=-10
        ginkgo.renderOrder=-9
        const firFirst=frame()
        fir.renderOrder=-8
        return {before,reset,upload,firFirst,ginkgoFirst:frame()}
      }finally{
        meshes.forEach((m,i)=>Object.assign(m,saved[i]))
      }
    }
    try{
      const msaa=sample(target),singleSample=sample(single)
      p.msaaTarget=target
      copy.map=target.texture
      return {x,y,msaa,singleSample,order:order?inspectOrder():undefined,restored:draw()}
    }finally{
      fir.visible=ginkgo.visible=true
      p.msaaTarget=target
      copy.map=target.texture
      single.dispose()
    }
  },{x,y,order:process.env.CHECK_ORDER==='1'})
  const {data,info}=await sharp(Buffer.from(basePng.split(',')[1],'base64')).removeAlpha().raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
  const start=(y*info.width+x)*3
  assert.equal(pixels.msaa.samples,4)
  assert.equal(pixels.singleSample.samples,0)
  assert.deepEqual(pixels.msaa.all,[...data.subarray(start,start+3)])
  assert.deepEqual(pixels.restored,pixels.msaa.all)
  return pixels
}
