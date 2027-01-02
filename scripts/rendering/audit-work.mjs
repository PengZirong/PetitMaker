// Count an extra fixed-clock control frame in the isolated test page.
// Wrapping WebGL calls changes CPU costs. Never time this frame.
export default function auditWork(){
  const s=window.liveScene(),renderer=s.renderer,gl=renderer.getContext()
  const events={draws:0,shadowDraws:0,uploads:0,uploadBytes:0,allocations:0,
    textureWrites:0,blits:[],width:gl.drawingBufferWidth,height:gl.drawingBufferHeight}
  const restore=[]
  function watch(key,count){
    const own=Object.getOwnPropertyDescriptor(gl,key)
    const fn=gl[key]
    Object.defineProperty(gl,key,{configurable:true,value(...args){
      count(args)
      return Reflect.apply(fn,gl,args)
    }})
    restore.push(()=>{if(own)Object.defineProperty(gl,key,own);else delete gl[key]})
  }
  try{
    events.clears=[]
    watch('clear',([mask])=>events.clears.push({
      canvas:renderer.getRenderTarget()===null,
      color:!!(mask&gl.COLOR_BUFFER_BIT),depth:!!(mask&gl.DEPTH_BUFFER_BIT),
    }))
    const shadows=s.sun.shadow.map
    const draw=()=>{
      events.draws++
      if(shadows&&renderer.getRenderTarget()===shadows)events.shadowDraws++
    }
    for(const key of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced'])watch(key,draw)
    watch('bufferSubData',([,,view,offset=0,length=0])=>{
      events.uploads++
      const step=view.BYTES_PER_ELEMENT||1
      events.uploadBytes+=length?length*step:view.byteLength-offset*step
    })
    watch('bufferData',()=>events.allocations++)
    for(const key of ['texImage2D','texSubImage2D','texImage3D','texSubImage3D'])watch(key,()=>events.textureWrites++)
    watch('blitFramebuffer',a=>events.blits.push({
      src:a.slice(0,4),dst:a.slice(4,8),color:!!(a[8]&gl.COLOR_BUFFER_BIT),depth:!!(a[8]&gl.DEPTH_BUFFER_BIT),
    }))
    s.renderFrame()
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
    if(gl.isContextLost()||s.lite||s.streamTime.value!==2)throw Error('Invalid control frame')
    return {...events,png:renderer.domElement.toDataURL(),calls:s.presenter.frameCalls,triangles:s.presenter.frameTriangles}
  }finally{
    for(const undo of restore.reverse())undo()
  }
}
