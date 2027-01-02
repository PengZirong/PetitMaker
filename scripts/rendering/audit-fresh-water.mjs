// In capture.mjs immediately AFTER snapshot() on a settled, paused HQ frame:
//   data.waterProbe = await page.evaluate(auditWater, {candidate:true,samples:true})
// Use candidate:false on the R82 source. Keep these passes out of timing runs.
// This observer changes no mesh, shader, camera, clock or material. It calls
// renderFrame once. Querying ANY_SAMPLES_PASSED is optional, never a pixel count.
export default async function auditWater({candidate=true,samples=false,requireHit=false,time=2}={}) {
  const s=window.liveScene?.(), layer=s?.terrain, r=s?.renderer, gl=r?.getContext()
  if(!s?.original?.length || !layer?.fallMat || !layer.coast || layer.dirty.size ||
    !s.camera.isPerspectiveCamera || s.streamTime.value!==time || gl.isContextLost())
    throw Error('Expected a settled, paused HQ perspective scene')
  const wet=layer.wetMat, side=wet.side, defs=wet.defines, direct=r.renderBufferDirect
  const flag='HQ_FRESH_WATER', target=gl.ANY_SAMPLES_PASSED
  if(samples && (!gl.getQuery || gl.getQuery(target,gl.CURRENT_QUERY)))throw Error('Need idle WebGL2 occlusion queries')
  const errors=[], review=[], byMesh=new Map(), draws=[], queries=[], programs=new Map()
  const check=(ok,msg)=>{if(!ok)errors.push(msg)}
  const inventory={fresh:0,mixed:0,marine:0,invalid:0}
  for(const [key,chunk] of layer.chunks)for(const obj of chunk.meshes){
    if(obj.material!==wet)continue
    const g=obj.geometry, field=g.getAttribute('aWaterField'), count=g.getAttribute('position').count
    let zero=0,ones=0,invalid=0
    const valid=field?.isBufferAttribute && !field.isInterleavedBufferAttribute &&
      field.itemSize===4 && !field.normalized && field.array instanceof Float32Array &&
      count>0 && field.count===count && field.array.length===4*count
    // Include unreferenced and trimmed vertices. Do not infer this from
    // chunk position, coast distance, other materials or a scene name.
    if(valid)for(let i=2;i<field.array.length;i+=4){
      const z=field.array[i]
      if(z===0)zero++
      else if(z===1)ones++
      else if(!(z>0&&z<1))invalid++
    }
    const kind=!valid||invalid?'invalid':zero===count?'fresh':ones===count?'marine':'mixed'
    inventory[kind]++
    check(kind!=='invalid',key+': malformed water stream')
    byMesh.set(obj,{key,kind,field,version:field?.version,array:field?.array,count,zero,ones,
      start:g.drawRange.start,range:g.drawRange.count})
  }
  const programState=mat=>{
    const p=r.properties.get(mat).currentProgram
    if(!p?.program || gl.getParameter(gl.CURRENT_PROGRAM)!==p.program){
      errors.push('Unexpected WebGL program binding')
      return {fresh:false}
    }
    if(!programs.has(p)){
      const tokens=p.cacheKey.split(','), i=tokens.indexOf(flag)
      const fresh=i>=0 && tokens[i+1]==='1'
      check(i<0||fresh,'Invalid fresh program definition')
      const coast=gl.getUniformLocation(p.program,'uCoast')!==null
      const loc=gl.getUniformLocation(p.program,'uWaterFlags')
      const flags=loc ? Array.from(gl.getUniform(p.program,loc)) : []
      programs.set(p,{id:programs.size,fresh,coast,flags})
    }
    return programs.get(p)
  }
  try {
    r.renderBufferDirect=function(camera,world,g,mat,obj,group){
      const role=mat===wet?'sheet':mat===layer.fallMat?'fall':obj===layer.outerWater?'frame':null
      if(!role || camera!==s.camera || world!==s.scene)return direct.apply(this,arguments)
      const row=byMesh.get(obj)
      const {calls,triangles}=r.info.render
      const defined=mat.defines?.[flag]===1
      const q=samples && role==='sheet' ? gl.createQuery() : null
      if(q){queries.push({q});gl.beginQuery(target,q)}
      let out
      try{out=direct.apply(this,arguments)}
      finally{if(q)gl.endQuery(target)}
      const n=r.info.render.triangles-triangles, c=r.info.render.calls-calls
      if(n<=0 || c<=0)return out
      const p=programState(mat), key=row?.key??role, kind=row?.kind??role
      const hit=p.fresh
      const entry={key,kind,side:mat.side,start:g.drawRange.start,triangles:n,calls:c,hit,program:p.id}
      if(q)queries[queries.length-1].entry=entry
      draws.push(entry)
      check(hit===defined,key+': define and linked program disagree')
      check(!hit || (candidate && kind==='fresh'),key+': unexpected specialization')
      if(role!=='sheet')return out
      if(!row){errors.push('Untracked water draw');return out}
      const f=g.getAttribute('aWaterField')
      check(g===obj.geometry && f===row.field && f?.version===row.version && f?.array===row.array,key+': field changed')
      check(c===1 && n*3===Math.min(g.drawRange.count,g.index.count-g.drawRange.start),key+': unaccounted draw range')
      check(hit===(candidate && kind==='fresh'),key+': selection differs from full-field proof')
      check(p.coast===!hit,key+': linked uCoast inconsistent with specialization')
      check(p.flags?.[0]>.5,key+': water shading disabled')
      Object.assign(entry,{vertices:row.count,zero:row.zero,ones:row.ones})
      return out
    }
    try{s.renderFrame()}finally{r.renderBufferDirect=direct}
    check(wet.defines===defs && wet.side===side,'Shared material not restored')
    check(!layer.dirty.size && time===s.streamTime.value,'Scene changed during capture')
    for(const [obj,row] of byMesh){
      const dr=obj.geometry.drawRange
      check(obj.material===wet && dr.start===row.start && dr.count===row.range,row.key+': batch not restored')
    }
    const frame={calls:s.presenter.frameCalls,triangles:s.presenter.frameTriangles,
      matrix:[...s.camera.matrixWorld.elements],projection:[...s.camera.projectionMatrix.elements],
      width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,time,lite:s.lite}
    if(samples){
      const end=performance.now()+15000
      while(queries.some(({q,entry})=>entry && !gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))){
        if(gl.isContextLost() || performance.now()>end)throw Error('WebGL query unavailable')
        await new Promise(resolve=>setTimeout(resolve,20))
      }
      for(const {q,entry} of queries)if(entry)entry.passed=!!gl.getQueryParameter(q,gl.QUERY_RESULT)
    }
    const sheets=draws.filter(d=>d.vertices!==undefined)
    if(samples)check(sheets.every(d=>typeof d.passed==='boolean'),'Missing sample query')
    const sum=rows=>({chunks:new Set(rows.map(d=>d.key)).size,calls:rows.reduce((s,d)=>s+d.calls,0),
      triangles:rows.reduce((s,d)=>s+d.triangles,0)})
    const eligible=sheets.filter(d=>d.kind==='fresh'), hits=sheets.filter(d=>d.hit)
    const submitted={sheets:sum(sheets),eligible:sum(eligible),specialized:sum(hits),
      marine:sum(sheets.filter(d=>d.kind==='marine')),mixed:sum(sheets.filter(d=>d.kind==='mixed'))}
    if(samples){
      submitted.eligiblePassing= sum(eligible.filter(d=>d.passed))
      submitted.specializedPassing=sum(hits.filter(d=>d.passed))
    }
    const exercised=eligible.some(d=>(!samples||d.passed)&&d.hit===candidate)
    if(!exercised)(requireHit?errors:review).push('No qualifying fresh draw; use only as a negative control')
    check(!gl.isContextLost(),'Lost WebGL context')
    return {candidate,samples,exercised,errors,review,frame,inventory,submitted,programs:[...programs.values()],draws}
  } finally {
    r.renderBufferDirect=direct
    for(const {q} of queries)gl.deleteQuery(q)
  }
}
