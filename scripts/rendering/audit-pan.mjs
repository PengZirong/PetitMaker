// Playwright serializes this function into the same paused editor. Count only
// element-buffer writes, leaving instance and other attribute updates separate.
export default async function samplePan(dx){
  const s=window.liveScene(),r=s.renderer,gl=r.getContext()
  const c=s.camera,t=s.controls.target
  const original=gl.bufferSubData,own=Object.getOwnPropertyDescriptor(gl,'bufferSubData')
  let indexBytes=0,writes=0
  gl.bufferSubData=function(target,offset,src,first=0,length=0){
    if(target===gl.ELEMENT_ARRAY_BUFFER){
      indexBytes+=(length||src.length-first)*src.BYTES_PER_ELEMENT
      writes++
    }
    return original.apply(this,arguments)
  }
  try{
    c.position.x+=dx
    t.x+=dx
    c.updateMatrixWorld()
    const one=new Uint8Array(4)
    const start=performance.now()
    s.renderFrame()
    const submit=performance.now()
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,one)
    const end=performance.now()
    // A whole-frame comparison is deliberately outside the measured interval.
    const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
    gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    if(gl.isContextLost()||s.lite||s.streamTime.value!==2||gl.getError()!==gl.NO_ERROR)throw Error('Invalid pan frame')
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',pixels)),
      n=>n.toString(16).padStart(2,'0')).join('')
    return {dx,matrix:c.matrixWorld.toArray(),projection:c.projectionMatrix.toArray(),hash,indexBytes,writes,
      calls:s.presenter.frameCalls,triangles:s.presenter.frameTriangles,ms:end-start,submitMs:submit-start,readMs:end-submit}
  }finally{
    if(own)Object.defineProperty(gl,'bufferSubData',own)
    else delete gl.bufferSubData
  }
}
