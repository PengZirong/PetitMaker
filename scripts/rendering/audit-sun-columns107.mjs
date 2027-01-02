// Pass directly to page.evaluate in an isolated CHECK_SOURCE run. Run hq
// after its paused snapshot and restored after the Classic restore snapshot.
// Never time these frames. An unsupported target is not a successful trial.
export default async function auditSunColumns107({phase='hq',time=2}={}) {
  const s=window.liveScene?.(), r=s?.renderer, gl=r?.getContext(), tiles=s?.presenter?.sunTiles
  const result={phase,errors:[]}
  const check=(ok,msg)=>{if(!ok && !result.errors.includes(msg))result.errors.push(msg)}
  if(!['classic','hq','restored'].includes(phase)||!s||!gl||!tiles||gl.isContextLost()||
    !!s.original?.length!==(phase==='hq')||s.lite||s.streamTime.value!==time||s.terrain.dirty.size)
    return {...result,errors:['Need a paused, flushed three-column full-quality capture in the requested phase']}
  const sessions=window[Symbol.for('PetitMaker.sunColumnAudit107')]??=new WeakMap()
  const saved=sessions.get(s), uniforms=tiles.uniforms, sun=s.sun
  const detached=()=>!uniforms.uTilesReady.value && !uniforms.uSunTiles.value && !tiles.packed.value
  if(phase!=='hq'){
    result.detached=detached() && !tiles.map && !s.presenter.preview
    check(result.detached,'Live tile target or uniforms in Classic')
    if(phase==='restored'){
      result.deleted=!!saved && !gl.isTexture(saved.handle)
      result.released=!!saved && saved.disposed===1
      check(result.deleted && result.released,'Missing HQ record or derived GL texture not released exactly once')
      sessions.delete(s)
    }
    return result
  }
  const source=sun.shadow.map, size=sun.shadow.mapSize
  if(!source || source.width>2048 || source.height>2048 || !sun.castShadow ||
    source.width!==size.x || source.height!==size.y || r.shadowMap.autoUpdate || !r.shadowMap.enabled)
    return {...result,errors:['Unsupported solar source or shadow mode; no positive trial']}
  if(saved)return {...result,errors:['Finish the previous restore before a new trial']}
  // If the archive snapshot was the first recast, prepare the initial stable copy.
  if(!uniforms.uTilesReady.value || r.shadowMap.needsUpdate){
    s.renderFrame()
    if(!uniforms.uTilesReady.value)s.renderFrame()
  }
  const target=tiles.map, original=source.texture, derived=target?.texture
  if(!target||!uniforms.uTilesReady.value)return {...result,errors:['No prepared sun tiles']}
  const handle=t=>r.properties.get(t).__webglTexture
  const srcHandle=handle(original), dstHandle=handle(derived)
  const sourceOK=gl.isTexture(srcHandle) && gl.isTexture(dstHandle) && srcHandle!==dstHandle &&
    original.isRenderTargetTexture && derived.isRenderTargetTexture && original!==derived &&
    source.width>0 && source.height>0 && source.samples===0 && target.samples===0 &&
    // Three r169: RGBAFormat, UnsignedByteType, FloatType, NearestFilter.
    original.format===1023 && original.type===1009 && derived.format===1023 && derived.type===1015 &&
    target.width===size.x+3 && target.height===Math.floor(size.y/2)+1 &&
    Math.max(target.width,target.height)<=gl.getParameter(gl.MAX_TEXTURE_SIZE) &&
    !target.depthBuffer && !derived.generateMipmaps && derived.minFilter===1003 && derived.magFilter===1003
  result.source={uuid:original.uuid,width:source.width,height:source.height,format:original.format,type:original.type}
  result.target={uuid:derived.uuid,width:target.width,height:target.height,format:derived.format,type:derived.type}
  result.layout='columns-107'
  result.bytes=target.width*target.height*16
  if(!sourceOK)return {...result,errors:['Unexpected or aliased sun textures, format, samples or dimensions']}
  const record={handle:dstHandle,disposed:0}
  function onDispose(){record.disposed++;target.removeEventListener('dispose',onDispose)}
  target.addEventListener('dispose',onDispose)
  sessions.set(s,record)
  const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a)),v=>v.toString(16).padStart(2,'0')).join('')
  const read=(rt,Type)=>{
    const a=new Type(rt.width*rt.height*4)
    if(Type===Float32Array)a.fill(NaN)
    r.readRenderTargetPixels(rt,0,0,rt.width,rt.height,a)
    check(gl.getError()===gl.NO_ERROR,'Readback error on '+rt.texture.uuid)
    return a
  }
  const binding=(program,name,expected)=>{
    const loc=gl.getUniformLocation(program,name)
    if(loc===null)return false
    const unit=gl.getUniform(program,loc), prev=gl.getParameter(gl.ACTIVE_TEXTURE)
    try{
      gl.activeTexture(gl.TEXTURE0+unit)
      return gl.getParameter(gl.TEXTURE_BINDING_2D)===expected
    }finally{gl.activeTexture(prev)}
  }
  const attached=expected=>gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME)===expected
  const frame=()=>[...s.camera.matrixWorld.elements,...s.camera.projectionMatrix.elements,
    gl.drawingBufferWidth,gl.drawingBufferHeight,s.streamTime.value]
  const pose=JSON.stringify(frame()), direct=r.renderBufferDirect, pending=[]
  const stages=result.stages=[]
  const capture=name=>{
    const ready=name!=='rebake'
    const row={name,ready,casters:0,decodes:0,receivers:0,linked:0,ordered:[],programs:[]}
    const seen=new Map(), materials=new Set()
    stages.push(row)
    if(!ready){
      s.recastShadows()
      check(detached() && r.shadowMap.needsUpdate,'Recast request did not immediately invalidate tiles')
    }
    r.renderBufferDirect=function(camera,world,g,mat,obj){
      const count=r.info.render.calls, triangles=r.info.render.triangles
      const value=direct.apply(this,arguments)
      if(r.info.render.calls===count || r.info.render.triangles<=triangles)return value
      const rt=r.getRenderTarget()
      if(rt===source){
        if(!row.casters++)check(attached(srcHandle),name+': wrong shadow attachment')
        return value
      }
      const decode=rt===target
      if(!decode && (world!==s.scene||camera!==s.camera))return value
      if(!decode)row.ordered.push([obj.id,mat.id,mat.side,g.drawRange.start,r.info.render.calls-count])
      const p=r.properties.get(mat).currentProgram
      if(!p?.program || gl.getParameter(gl.CURRENT_PROGRAM)!==p.program){
        check(false,name+': wrong linked program');return value
      }
      const program=p.program
      if(decode){
        row.decodes++
        check(attached(dstHandle) && world===tiles.scene && mat===tiles.decode &&
          binding(program,'uPacked',srcHandle),name+': tile conversion not reading original GL texture')
        check(String(gl.getParameter(gl.VIEWPORT))===String([0,0,target.width,target.height]),name+': incomplete tile viewport')
        return value
      }
      const loc=gl.getUniformLocation(program,'uTilesReady')
      if(loc===null)return value
      row.linked++
      materials.add(mat.uuid)
      const active=!!gl.getUniform(program,loc), props=r.properties.get(mat).uniforms
      check(active===ready && props.uTilesReady===uniforms.uTilesReady &&
        props.uSunTiles===uniforms.uSunTiles,name+': stale readiness or uniform table')
      const ok=binding(program,'directionalShadowMap[0]',srcHandle)
      const bound=binding(program,'uSunTiles',dstHandle)
      check(ok && bound===ready,name+': wrong source or tile GL binding')
      const receive=gl.getUniformLocation(program,'receiveShadow')
      const lit=receive!==null && !!gl.getUniform(program,receive)
      if(lit)row.receivers++
      if(!seen.has(program)){
        // Verify the source attached to this linked GL program. Reject the
        // old four-fetch layout even if a stale material still binds an atlas.
        const fs=gl.getShaderSource(p.fragmentShader)??''
        const tileReads=(fs.match(/texelFetch\s*\(\s*uSunTiles\s*,/g)??[]).length
        const fallbackReads=(fs.match(/texelFetch\s*\(\s*shadowMap\s*,/g)??[]).length
        check(tileReads===3 && fallbackReads===9,name+': unexpected column or original depth reads')
        const info={id:p.id,active,bound,source:ok,draws:0,receivers:0,tileReads,fallbackReads}
        seen.set(program,info)
        row.programs.push(info)
      }
      const info=seen.get(program)
      info.draws++
      if(lit)info.receivers++
      return value
    }
    try{s.renderFrame()}finally{r.renderBufferDirect=direct}
    check(JSON.stringify(frame())===pose && !r.getRenderTarget(),name+': pose, clock or render target changed')
    check(row.receivers>0 && row.linked>0,name+': no actual shadow receivers')
    check(row.decodes===(name==='reuse'?1:0) && (row.casters>0)===!ready,name+': unexpected shadow or conversion draws')
    check(sun.shadow.map===source && tiles.map===target && handle(original)===srcHandle && handle(derived)===dstHandle,
      name+': source or auxiliary texture replaced')
    check(ready ? tiles.packed.value===original && uniforms.uSunTiles.value===derived && uniforms.uTilesReady.value
      : detached(),name+': inconsistent CPU bindings')
    row.linkedMaterials=[...materials].sort()
    row.calls=s.presenter.frameCalls
    row.triangles=s.presenter.frameTriangles
    const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
    gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    check(gl.getError()===gl.NO_ERROR && !gl.isContextLost(),name+': GL error')
    const packed=read(source,Uint8Array), atlas=ready?read(target,Float32Array):null
    pending.push(Promise.all([hash(pixels),hash(packed),atlas?hash(atlas):null]).then(([rgba,shadow,tiles])=>
      Object.assign(row,{rgba,shadow,tiles})))
    if(name==='reuse'){
      // Independently recover every lane, including the clamped apron.
      // R169 UnpackFactors4 = (255/256,255/65536,255/16777216,1/16777216).
      // Allow float32 normalization/dot roundoff only here. All image and
      // raw target comparisons across frames are byte-exact.
      const tolerance=2**-22
      let outside=0,maxAbs=0,minimum=1,maximum=0,overlapErrors=0
      for(let y=0;y<target.height;y++)for(let x=0;x<target.width;x++)for(let i=0;i<4;i++){
        const sx=Math.max(0,Math.min(source.width-1,x-1))
        const sy=Math.max(0,Math.min(source.height-1,2*y+i-1))
        const k=4*(sy*source.width+sx)
        const d=packed[k]/256+packed[k+1]/65536+(packed[k+2]+packed[k+3]/255)/16777216
        const at=(y*target.width+x)*4+i
        // Every shared sample must have exactly the same value in both
        // rows, including where the overlap reaches a clamped edge.
        if(y>0 && i<2 && atlas[at]!==atlas[at-4*target.width+2])overlapErrors++
        const diff=Math.abs(atlas[at]-d)
        if(!(diff<=tolerance))outside++
        maxAbs=Math.max(maxAbs,diff)
        minimum=Math.min(minimum,d)
        maximum=Math.max(maximum,d)
      }
      result.depth={lanes:atlas.length,tolerance,outside,maxAbs,minimum,maximum,
        overlaps:2*target.width*(target.height-1),overlapErrors}
      check(!overlapErrors,'Adjacent atlas rows disagree on shared depths')
      check(!outside && maximum>minimum,'Invalid depth reconstruction or empty original map')
    }
  }
  capture('stable')
  capture('rebake')
  capture('reuse')
  await Promise.all(pending)
  const reference=stages[0]
  for(const row of stages.slice(1)){
    for(const field of ['calls','triangles','rgba','shadow','ordered','linkedMaterials'])
      check(JSON.stringify(row[field])===JSON.stringify(reference[field]),row.name+': changed '+field)
    if(row.ready)check(row.tiles===reference.tiles,row.name+': tile pixels changed')
  }
  return result
}
