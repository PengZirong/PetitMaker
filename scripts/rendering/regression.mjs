import { edits } from './edits.mjs'

/** Use a fresh A map. Fail immediately if a comparison changes the editor or leaves a stale scene. */
export async function regression(page,record){
 const result=await edits(page)
 record('edits',result)
 const transitions=await page.evaluate(async()=>{
  const s=liveScene(), map=store.getState().gridState, samples=[]
  const pose=()=>JSON.stringify([s.camera.position,s.camera.quaternion,s.camera.fov,s.controls.target])
  const start=pose()
  for(const high of [false,true,false,true,false,true]){
   const before=performance.now()
   store.getState().setHighQualityPreview(high)
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
   const png=s.captureImage()
   if(!png.startsWith('data:image/png;base64,') || !png.length || map!==store.getState().gridState ||
    s!==liveScene() || pose()!==start || high!==!!s.original.length) throw Error('Quality transition changed the editor')
   samples.push({high,ms:performance.now()-before,...s.renderer.info.memory,programs:s.renderer.info.programs.length})
  }
  const pair=s.compareFrames()
  if(pair[0]===pair[1]||pose()!==start||!s.original.length)throw Error('A/B failed')
  return samples
 })
 record('quality',transitions)
 const context=await page.evaluate(async()=>{
  const s=liveScene(), canvas=s.renderer.domElement, ext=s.renderer.getContext().getExtension('WEBGL_lose_context')
  if(!ext)return 'extension unavailable'
  const event=name=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Missing '+name)),20000)
    canvas.addEventListener(name,()=>{clearTimeout(timer);resolve()},{once:true})
  })
  const lost=event('webglcontextlost')
  ext.loseContext()
  await lost
  await new Promise(resolve=>setTimeout(resolve,250))
  const restored=event('webglcontextrestored')
  ext.restoreContext()
  await restored
  const next=liveScene()
  if(!next || next.contextLost || !next.captureImage().startsWith('data:image/png;base64,'))throw Error('No image after context restore')
  return 'restored'
 })
 record('context',context)
}
