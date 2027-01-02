// Run against the Vite editor. Expose the matching live instance only inside this isolated browser.
import { once } from 'node:events'
import { regression } from './regression.mjs'
import { video } from './video.mjs'
import inspectRoads from './audit-road-bindings.mjs'
import { chromium } from 'playwright'
import { mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
// Create a fresh inode even if two archived timings share identical PNG
// data. Readers should see a complete capture when a rerun publishes it.
function saveFrame(path,bytes){
 const tmp=path+'.'+process.pid+'.tmp'
 writeFileSync(tmp,bytes,{flag:'wx'})
 renameSync(tmp,path)
}
const [out='artifacts/visual-regression/M0', maps='A', views='medium'] = process.argv.slice(2)
const lenses=JSON.parse(readFileSync(new URL('../../src/state/display/scene-lenses.json',import.meta.url),'utf8'))
const district = JSON.parse(readFileSync(new URL('./district-views.json',import.meta.url),'utf8'))
const districtLenses=JSON.parse(readFileSync(new URL('../../src/state/display/district-lenses.json',import.meta.url),'utf8'))
for(const [key,views] of Object.entries(district)){
 for(const [view,pivot] of Object.entries(views))Object.assign(pivot,districtLenses[key][view])
}
// Additional probes based on reference features, separate from the three
// unchanged review angles. The pivots refer only to the bundled saves.
district.E.probe={tx:-29,tz:-25,azimuth:0,pitch:26,fov:34,distance:12}
district.G.probe={tx:-28,tz:-21,azimuth:29,pitch:19,fov:37,distance:10.5}
district.H.probe={tx:-23.5,tz:-23.5,azimuth:-13,pitch:40,fov:33,distance:13}
district.F.probe={tx:-26,tz:-26.5,azimuth:90,pitch:38,fov:33,distance:13}
district.I={
 focus:{tx:-27,tz:-23,azimuth:-16,pitch:23,fov:37,distance:15.5},
 side:{tx:-22,tz:-26,azimuth:38,pitch:32,fov:36,distance:22}
}
district.J={
 focus:{tx:-26,tz:-24,azimuth:10,pitch:22,fov:35,distance:14.5},
 side:{tx:-25,tz:-24,azimuth:-43,pitch:28,fov:36,distance:19}
}
district.K={
 focus:{tx:-24,tz:-26,azimuth:-17,pitch:26,fov:36,distance:16},
 side:{tx:-25,tz:-22,azimuth:56,pitch:32,fov:38,distance:22}
}
district.L={
 focus:{tx:-16,tz:51,azimuth:-12,pitch:23,fov:37,distance:18},
 side:{tx:-17,tz:56,azimuth:60,pitch:29,fov:36,distance:24}
}
// Supplemental close views are opt-in. Keep the scored camera lists intact.
const closeViews=views.split(',').some(view=>['detail86','oblique86','detail87','oblique87','detail92','oblique92'].includes(view))
const pathReplay=views==='audit' && process.env.PATH_REPLAY==='1'
if (closeViews || pathReplay) {
  const probes=JSON.parse(readFileSync(new URL('./close-views.json',import.meta.url),'utf8'))
  for(const [key,lenses] of Object.entries(probes))Object.assign(district[key]??={},lenses)
}
const details={
  // Supplemental compositions only. Never replace the fixed field tracks.
  approach:{map:'B',tx:-30.8,tz:-25.0,...lenses.approach},
  frontage:{map:'B',tx:-31.2,tz:-24.5,...lenses.house,distance:15.7},
  inlet:{map:'D',tx:-18.35,tz:72.1,...lenses.inlet},
  ramp:{map:'D',tx:-47.95,tz:67.85,...lenses.ramp},
  jetty:{map:'D',tx:-48.4,tz:66.2,azimuth:205,pitch:24,fov:32,distance:17},
  entry:{map:'B',tx:-28,tz:-23.35,...lenses.entry},
  house:{map:'B',tx:-28,tz:-27.5,...lenses.house},
  shore:{map:'D',tx:-17,tz:64.5,...lenses.shore},
  pier:{map:'D',tx:-51,tz:69,...lenses.pier},
  surf:{map:'D',tx:-19,tz:68,...lenses.surf},
}
const trailPass=process.env.CHECK_TRAIL==='1'
if(trailPass){
 // R51 only supports Classic. Keep that exception confined to an
 // explicit replay so the actual candidate still supplies both modes.
 const classicReplay=process.env.TRAIL_SOURCE&&process.env.MODES==='classic'
 if(process.env.INTERLEAVE||process.env.VIDEO_SECONDS||process.env.CHECK_PHOTO||process.env.CHECK_SOURCE
   ||process.env.CLASSIC_VIEW||process.env.TOUR||['audit','study','waterline'].includes(views)
   ||(!classicReplay&&(process.env.MODES||'classic,hq')!=='classic,hq'))throw Error('Use a separate classic,hq trail pass or classic-only replay with explicit views')
 if(views==='trail')details.trail=(await import('./trail-view.mjs')).readTrailView()
 else if(process.env.TRAIL_VIEW_JSON)throw Error('Custom trail camera requires the dedicated trail view')
}
const dir = process.env.SCENES || '/tmp/scenes'
const read = name => JSON.parse(readFileSync(dir+'/'+name+'.json','utf8'))
const scriptSha = execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
// The capture runner may be newer than the editor served by EDITOR_URL.
// Record both revisions when the historical worktree is supplied.
const sha=trailPass&&process.env.TRAIL_RENDERER_ROOT
 ?execFileSync('git',['rev-parse','HEAD'],{cwd:process.env.TRAIL_RENDERER_ROOT,encoding:'utf8'}).trim():scriptSha
mkdirSync(out,{recursive:true})
// A video pass can be restricted to one view in a longer stills run.
const auditColumns=process.env.CHECK_SUN_COLUMNS107==='1'
if(auditColumns && process.env.CHECK_SUN_TILES==='1')throw Error('Select one solar cache layout per probe')
const auditTiles=auditColumns?(await import('./audit-sun-columns107.mjs')).default
 :process.env.CHECK_SUN_TILES==='1'?(await import('./audit-sun-tiles.mjs')).default:null
if(auditTiles && process.env.CHECK_SOURCE!=='1')throw Error('Run shadow verification in the separate source pass')
const inspectSource=process.env.CHECK_SOURCE==='1'?(await import('./audit-source-surfaces.mjs')).default:null
if(inspectSource && (views!=='medium'||process.env.MODES!=='classic,hq'||process.env.INTERLEAVE||process.env.VIDEO_SECONDS))
 throw Error('Use an isolated medium classic,hq replay for source surfaces')
const browser = await chromium.launch({executablePath: process.env.CHROME || '/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
try {
const targetSize={width:Number(process.env.WIDTH||1920),height:Number(process.env.HEIGHT||1080)}
const warm=!!process.env.WARM_SMALL
if(warm && (process.env.UI || process.env.LIVE || process.env.REGRESSION ||
   targetSize.width*9 !== targetSize.height*16))throw Error('Small warmup is for 16:9 captures only')
const page = await browser.newPage({viewport:warm?{width:960,height:540}:targetSize, reducedMotion:'reduce',locale:'en-US'})
const errors=[]
page.on('pageerror',e=>{ errors.push(e.message); console.error(e) })
page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,1800));if(/shader|WebGL/i.test(m.text())) errors.push(m.text())}})
await page.route('**/map3d/scene/renderer-registry.ts*',async route=>{
 const response=await route.fetch()
 await route.fulfill({response,body:await response.text()+'\nwindow.liveScene = liveMatchingScene; window.store = useEditorStore;\n'})
})
// Render a separate control set with both shelf shortcuts disabled. Preserve
// the art changes so the comparison isolates only the skipped arithmetic.
let shelfControl=false
if(process.env.SHELF_CONTROL==='1'){
 if(process.env.INTERLEAVE||!out.endsWith('-shelf-control'))throw Error('Use a separate shelf control directory')
 await page.route('**/map3d/water/material.ts*',async route=>{
   const response=await route.fetch()
   let body=await response.text()
   for(const [before,after] of [['if (nearBeach >= 11.8)','if (false)'],
     ['group > 0. && (nearBeach < 1.48 || apron > 0.)','group > 0.']]){
     if(body.split(before).length!==2)throw Error('Missing or ambiguous shelf shortcut: '+before)
     body=body.replace(before,after)
   }
   await route.fulfill({response,body})
   shelfControl=true
 })
}
page.setDefaultTimeout(warm || maps.includes('F') ? 900000 : 240000)
const tour=Number(readFileSync('src/state/onboarding/tour-version.ts','utf8').match(/TOUR_VERSION = (\d+)/)[1])
await page.addInitScript(tour=>{
 localStorage.setItem('petit-planet-tour-seen',String(tour))
 localStorage.setItem('petit-planet-map-start','flat')
},tour)
await page.goto(process.env.EDITOR_URL || 'http://localhost:5173',{waitUntil:'domcontentloaded'})
console.log('navigated')
await page.locator('#root canvas').first().waitFor({state:'attached'})
await page.waitForTimeout(900)
console.log('booted')
await page.evaluate(async quality=>{
 if(!window.store)throw Error('Editor registry was not installed')
 const s=store.getState()
 s.setGridMode('off')
 s.setShowChunkBounds(false)
 s.setShowLayerNumbers(false)
 s.setQuality3d(quality)

},process.env.QUALITY||'full')
for(const map of maps){
 if(inspectSource)await page.evaluate(()=>store.getState().setHighQualityPreview(false))
 const start=Date.now()
 if(map!=='0')await page.evaluate(async ({raw,park})=>{
 const {parseSave}=await import('/src/io/save/parse.ts')
 const {loadParsedSave}=await import('/src/io/save/open-save.ts')
 const {createDefaultRegistry}=await import('/src/rules/index.ts')
 const {state,unknownItems}=loadParsedSave(parseSave(raw))
 if(unknownItems)throw Error('Unknown objects')
 store.getState().loadMap(state,createDefaultRegistry())
 // When replaying a large archive start at the first review position.
 // The normal capture path below still reapplies each exact lens.
 if(park){
   const {set3DCamera}=await import('/src/view/map3d/scene/renderer-registry.ts')
   set3DCamera(park)
 }
 },{raw:read(map),park:process.env.START_POSED ? read('views')[map].medium : null})
 await page.evaluate(()=>store.getState().setViewMode('3d'))
 console.log('map',map,await page.evaluate(()=>[store.getState().viewMode,store.getState().gridState?.objects.size,!!window.liveScene,document.body.innerText.slice(0,110)]))
 await page.waitForFunction(()=>window.liveScene?.()?.running,null,{polling:80})
 console.log('scene ready',map)
 if(!process.env.LIVE && !process.env.REGRESSION)await page.evaluate(()=>{
   const s=liveScene()
   cancelAnimationFrame(s.raf)
   s.raf=0
   s.scheduleFrame=()=>{}
 })
 const loadMs=Date.now()-start
 await page.waitForTimeout(1500)
 const sequence=views==='audit' ? ['medium',...('ABCD'.includes(map)?['player']:['focus','side'])] : views==='waterline'?[{K:'side',L:'medium',D:'pier'}[map]]:views==='study' ? ({B:['player','entry','approach'],D:['inlet','ramp']}[map]) : views.split(',')
 if(pathReplay && (map==='C'||map==='G'))sequence.push('detail92','oblique92')
 if(process.env.COAST_DETAILS && map==='D')sequence.push('pier','surf')
 if(process.env.DETAILS && map==='B')sequence.push('house')
 if(process.env.DETAILS && map==='D')sequence.push('shore')
 for(const view of sequence){
 const detail=details[view] ?? district[map]?.[view]
 if(detail?.map&&map!==detail.map)throw Error('Wrong map for '+view)
 const angle=map==='0'?{az:22,el:38,dist:.35}:read('views')[map][detail||['courtyard','river','player'].includes(view)?'medium':view]
 const lens=view==='player'?lenses[map]:detail
 if(detail)Object.assign(angle,{tx:detail.tx,tz:detail.tz})
 if(lens)angle.az=lens.azimuth
 if(view==='river')angle.az=-37.5
 if(!angle) throw Error('Missing camera '+view)
 await page.evaluate(angle=>{const s=liveScene();if(s.cam.introActive)s.skipIntroAndRender();s.applyCameraAngle(angle);s.cam.keepAboveGround()},angle)
 if(pathReplay && view==='detail92'){
   // Use the product's fitted preset at the previous survey point. Neither
   // the map name nor the coordinates are part of the product preset.
   await page.evaluate(async ({name,expected})=>{
     const {detailLenses}=await import('/src/state/display/preview-camera.ts')
     const scene=liveScene(), pose=scene.fitDetail(detailLenses[name])
     for(const k of ['fov','pitch','distance','azimuth']){
       if(pose[k]!==expected[k])throw Error('Preset drift '+name+' '+k)
     }
     // Heading was set by the archived orbit above, as when the
     // reference-heading checkbox is cleared in the lens panel.
     const {fov,pitch,distance}=pose
     if(!scene.calibrate({fov,pitch,distance}))throw Error('Path lens rejected')
   },{name:map==='C'?'woodland':'orchardRow',expected:lens})
 }else if(lens)await page.evaluate(({fov,pitch,distance})=>{
   if(!liveScene().calibrate({fov,pitch,distance}))throw Error('Player lens rejected')
 },lens)
 else if(['courtyard','river'].includes(view))await page.evaluate(async view=>{
   const {courtyardLens,riverLens}=await import('/src/state/display/preview-camera.ts')
   if(!liveScene().calibrate(view==='river'?riverLens:courtyardLens))throw Error('Calibration rejected')
 },view)
 let matrix
 const surfaces=[]
 if(inspectSource){
   await page.waitForFunction(()=>!liveScene().original.length)
   await page.evaluate(()=>{const s=liveScene();s.stopWater();s.streamTime.value=2;s.renderFrame()})
   surfaces.push(await page.evaluate(inspectSource,{phase:'baseline'}))
 }
 const modes=views==='study' ? (view==='player'?'hq': view==='entry'?'hq,sunset':'classic,hq,sunset') : process.env.TOUR?({A:'hq',B:'sunset',D:'night',F:'hq'}[map]||'snow'):(process.env.MODES||'classic,hq')
 for(const mode of modes.split(',')){
 if(mode==='classic' && process.env.CLASSIC_VIEW && process.env.CLASSIC_VIEW!==view)continue
 const before=Date.now()
 await page.evaluate(mode=>{
   const s=store.getState()
   const environment=['night','sunset','snow'].includes(mode)?mode:'day'
   s.setRenderProfile({...s.renderProfile,environment,arrows:false,grade:mode!=='ungraded',post:mode!=='raw',ao:mode!=='noao',contact:mode!=='noao',ultra:mode==='ultra'})
   s.setHighQualityPreview(mode!=='classic')
 },mode)
 await page.waitForFunction(mode=>!!liveScene().original.length===(mode!=='classic') && liveScene().profile===store.getState().renderProfile,mode)
 if(mode==='noshadow')await page.evaluate(()=>{
   const s=liveScene()
   s.sun.castShadow=false
   s.renderer.shadowMap.enabled=false
 })
 if(mode==='unlit')await page.evaluate(()=>{
   // Last mode only. Restore just the stock directional, hemisphere and atmosphere.
   const s=liveScene()
   s.original[0]()
   s.original[0]=()=>{}
   s.recastShadows()
 })
 const switchMs=Date.now()-before
 if(mode!=='classic')await page.evaluate(async()=>{
   const s=liveScene()
   if (!s.assets?.settle) return
   s.assets.update(s.instances.groups,s.lite?100:s.controls.getDistance(),s.camera.position,s.camera.fov,s.profile.remodel)
   await s.assets.settle()
 })
 // Archive warmup can use a smaller window. Resize the renderer and its
 // render targets before drawing, never stretch or resample a capture.
 if(warm)await page.evaluate(({width,height})=>liveScene().presenter.resize(width,height,1),targetSize)
 const snapshot=async (count,time=2)=>page.evaluate(async ({samples,time})=>{
 const s=liveScene(),r=s.renderer,g=r.getContext(),ext=g.getExtension('WEBGL_debug_renderer_info')
 const draw=()=>{s.renderFrame();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4))}
 s.stopWater()
 s.streamTime.value=time
 const t=performance.now()
 if(samples>1)draw()
 const firstDrawMs=performance.now()-t
 const times=[]
 for(let i=0;i<samples;i++){const t=performance.now();draw();times.push(performance.now()-t)}
 const png=r.domElement.toDataURL()
 const sorted=[...times].sort((a,b)=>a-b)
 const replacements=[...(s.assets?.replacements??[])].filter(([key,asset])=>asset && s.instances.groups.get(key)?.mesh.geometry===asset.geometry).map(([key])=>key)
 // Record LOD choices independently of the number of visible instances.
 const trees=Object.fromEntries([...s.instances.groups].filter(([key,{mesh}])=>key.startsWith('m:tree-')&&mesh.count)
   .map(([key,{mesh}])=>[key.slice(2),{instances:mesh.count,triangles:(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3}]))
 return {png,times,replacements,trees,profile:s.profile,firstDrawMs:samples>1?firstDrawMs:null,fps:1000*samples/times.reduce((a,b)=>a+b,0),p95:sorted[Math.ceil(samples*.95)-1],p99:sorted[Math.ceil(samples*.99)-1],
 calls:s.presenter.frameCalls,triangles:s.presenter.frameTriangles,memory:r.info.memory,
 renderer:ext&&g.getParameter(ext.UNMASKED_RENDERER_WEBGL),width:g.drawingBufferWidth,height:g.drawingBufferHeight,
 objects:store.getState().gridState.objects.size,angle:s.getCurrentAngle(),fov:s.camera.fov,matrix:s.camera.matrixWorld.elements,projection:s.camera.projectionMatrix.elements,lite:s.lite,time:s.streamTime.value}
 },{samples:count,time})
 // Compare the first unmodified frame with the settled draw. A new view
 // may use a wider draw range for one frame, never a different image.
 const cut=process.env.CHECK_SETTLE==='1' && mode!=='classic' ? await snapshot(1) : null
 const data=await snapshot(views==='audit' && (view!=='medium'||mode!=='hq') ? 1 : Number(process.env.SAMPLES||3))
 if(cut){
   const same=['matrix','projection','width','height','objects','time','calls'].every(k=>
     JSON.stringify(cut[k])===JSON.stringify(data[k]))
   if(!same||cut.png!==data.png||cut.triangles<data.triangles)throw Error('Unstable lens '+map+' '+view)
   data.cut={ms:cut.times[0],triangles:cut.triangles,calls:cut.calls,identical:true}
 }
 if(process.env.EDGE_TREE_STUDY==='1' && mode==='hq'){
   if(views!=='audit' || process.env.INTERLEAVE)throw Error('Study edge trees only on the fixed audit frames')
   const {default:predict}=await import('./audit-edge-trees.mjs')
   data.edgeStudy=await page.evaluate(predict)
 }
 if(process.env.CHECK_FRESH && mode==='hq'){
   if(!['1','baseline'].includes(process.env.CHECK_FRESH) || process.env.INTERLEAVE || process.env.VIDEO_SECONDS ||
      data.lite || data.time!==2 || data.times.length!==1)throw Error('Use a separate full-quality water probe')
   const {default:audit}=await import('./audit-fresh-water.mjs')
   const probe=await page.evaluate(audit,{candidate:process.env.CHECK_FRESH==='1',samples:true,requireHit:map==='K'})
   for(const key of ['matrix','projection','width','height','time','lite']){
     if(JSON.stringify(probe.frame[key])!==JSON.stringify(data[key]))throw Error('Water probe moved '+key)
   }
   console.log('WATER',map,view,probe.inventory,probe.submitted.specializedPassing,probe.errors,probe.review)
   data.freshWater=probe
 }

 const inventory=()=>page.evaluate(async ({strict,strictNormals})=>{
   const s=liveScene()
   const counts={}
   for(const o of store.getState().gridState.objects.values())counts[o.catalogId]=(counts[o.catalogId]??0)+1
   const meshes=Object.fromEntries([...s.instances.groups].map(([k,{mesh,geo}])=>{
     const g=mesh.geometry
     const exact=name=>{
       const a=geo.getAttribute(name)?.array,b=g.getAttribute(name)?.array
       return a===b || !!(a && b && a.length===b.length && a.every((v,i)=>v===b[i]))
     }
     const sameSource=g===geo
     if(s.profile.remodel===false){
       if(k.startsWith('m:tree-') && !(exact('position') && exact('color')))throw Error('Tree source changed: '+k)
       if(['m:decoration-stone-garden-mossy-rock','m:decoration-sprouting-star-large-planter','m:facility-station','m:decoration-moonlit-crane-plum-pavilion'].includes(k.split(/[|:]/).slice(0,2).join(':'))
         && !sameSource)throw Error('Unexpected replacement: '+k)
     }
     if(strict && !sameSource){
       if(!k.startsWith('m:tree-')) throw Error('Unexpected mesh variant: '+k)
       const total=a=>a.index?.count??a.attributes.position.count
       if(total(g)!==total(geo))throw Error('Changed triangle count: '+k)
       const streams=['position','color','aDepthRank','aObjFade']
       if(strictNormals)streams.push('normal')
       for(const name of streams){
         if(!exact(name))throw Error('Changed vertex stream: '+k+'/'+name)
         const a=g.getAttribute(name)
         if(!a || g.index===geo.index)continue
         for(let i=0;i<total(g);i++){
           const u=g.index?.getX(i)??i,v=geo.index?.getX(i)??i
           if(u===v)continue
           for(let c=0;c<a.itemSize;c++)if(!Object.is(a.array[u*a.itemSize+c],a.array[v*a.itemSize+c]))
             throw Error('Changed triangle order or attributes: '+k+'/'+name)
         }
       }
     }
     return [k,{name:mesh.name,count:mesh.count,vertices:g.attributes.position.count,material:mesh.material.type,
       sameSource,positions:exact('position'),colors:exact('color'),normals:exact('normal')}]
   }))
   return {counts,meshes,strict,strictNormals}
 },{strict:!!process.env.STRICT_CATALOG,strictNormals:process.env.STRICT_NORMALS==='1'})
 if(views==='audit'||closeViews||inspectSource)data.inventory=await inventory()
 if(closeViews&&(!data.inventory?.counts||!data.inventory.meshes))throw Error('Missing close-view inventory '+map+' '+view+' '+mode)
 if(inspectSource)surfaces.push(await page.evaluate(inspectSource,{phase:mode}))
 const compareControl=async(kind,reference)=>{
   for(const k of ['calls','triangles','matrix','projection']){
     if(JSON.stringify(reference[k])!==JSON.stringify(data[k]))throw Error(kind+' control changed '+k)
   }
   const {default:sharp}=await import('sharp')
   const [a,b]=await Promise.all([reference.png,data.png].map(p=>sharp(Buffer.from(p.split(',')[1],'base64')).removeAlpha().raw().toBuffer()))
   if(a.length!==data.width*data.height*3||a.length!==b.length)throw Error('Invalid '+kind+' control')
   let changed=0,maxError=0
   for(let i=0;i<a.length;i+=3){
     const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
     changed+=Number(d!==0)
     maxError=Math.max(maxError,d)
   }
   data[kind]={batches:reference.chunks,changed,maxError,pixels:a.length/3}
   console.log(kind.toUpperCase(),map,view,data[kind])
   if(changed)saveFrame(out+'/'+map+'-'+view+'-'+(kind==='inland'?'coast':kind)+'-control.png',Buffer.from(reference.png.split(',')[1],'base64'))
 }
 // Optional separate full-program comparison, keeping inland assignments
 // intact. Count the actual colour submissions after clipping and trimming.
 const slabControl=process.env.CHECK_COAST_SLAB==='1'
 const inlandControl=process.env.CHECK_INLAND==='1'
 if((slabControl||inlandControl)&&mode==='hq'){
   if(process.env.INTERLEAVE)throw Error('Separate pixel verification from timing')
   const result=await page.evaluate(({slabControl,inlandControl})=>{
     const s=liveScene(),layer=s.terrain,r=s.renderer
     if(!layer?.inland||!layer.coast)throw Error('No inland material')
     const inland=[],coast=layer.opaqueMat,defs=coast.defines
     const enabled=!!defs?.HQ_COAST_SLAB
     let receivers=0
     for(const chunk of layer.chunks.values())for(const mesh of chunk.meshes){
       if(mesh.material===layer.inland)inland.push(mesh)
       if(mesh.material===coast)receivers++
     }
     const gl=r.getContext(),direct=r.renderBufferDirect
     if(gl.isContextLost()||s.streamTime.value!==2)throw Error('Invalid terrain verification state')
     const frame=chunks=>{
       s.renderFrame()
       return {chunks,png:r.domElement.toDataURL(),calls:s.presenter.frameCalls,
         triangles:s.presenter.frameTriangles,matrix:s.camera.matrixWorld.elements,projection:s.camera.projectionMatrix.elements}
     }
     const result={}
     function measured(active){
       const sequence=[]
       r.renderBufferDirect=function(camera,world,g,mat,obj,group){
         if(camera!==s.camera||mat!==coast)return direct.call(this,camera,world,g,mat,obj,group)
         const {calls,triangles}=r.info.render
         const value=direct.call(this,camera,world,g,mat,obj,group)
         if(r.info.render.calls!==calls){
           const key=r.properties.get(mat).currentProgram.cacheKey
           if(key.split(',').includes('HQ_COAST_SLAB')!==active)throw Error('Unexpected coastal program')
           sequence.push([obj.id,g.drawRange.start,r.info.render.triangles-triangles])
         }
         return value
       }
       try{return {...frame(receivers),sequence}}
       finally{r.renderBufferDirect=direct}
     }
     try{
       // A CHECK_INLAND frame can temporarily move an elevated receiver
       // into the coastal program, violating the slab-only precondition.
       if(enabled){
         coast.defines={...defs}
         delete coast.defines.HQ_COAST_SLAB
         coast.needsUpdate=true
       }
       if(slabControl)result.slab=measured(false)
       if(inlandControl){
         for(const mesh of inland)mesh.material=coast
         result.inland=frame(inland.length)
       }
     }finally{
       for(const mesh of inland)mesh.material=layer.inland
       if(enabled){coast.defines=defs;coast.needsUpdate=true}
     }
     if(slabControl){
       const restored=measured(enabled)
       if(JSON.stringify(restored.sequence)!==JSON.stringify(result.slab.sequence))throw Error('Coastal submission order changed')
       result.restored=restored.png
       result.enabled=enabled
     }
     return result
   },{slabControl,inlandControl})
   if(slabControl){
     if(result.restored!==data.png)throw Error('Coastal program failed to restore the original frame')
     await compareControl('coastSlab',result.slab)
     const rows=result.slab.sequence
     Object.assign(data.coastSlab,{enabled:result.enabled,draws:rows.length,triangles:rows.reduce((n,row)=>n+row[2],0)})
     console.log('COAST_PROGRAM',map,view,JSON.stringify(data.coastSlab))
   }
   if(inlandControl)await compareControl('inland',result.inland)
 }
 const {png,...metrics}=data
 if(process.env.SHELF_CONTROL==='1'){
   if(!shelfControl)throw Error('Shelf control not installed')
   metrics.shelfControl=true
 }
 const base=out+'/'+map+'-'+view+'-'+mode
 if(process.env.CHECK_COVERAGE==='1'&&map==='K'&&mode==='classic'&&view==='medium'){
   if(process.env.INTERLEAVE||!out.endsWith('-coverage'))
     throw Error('Use a separate K medium Classic coverage run')
   const {coverageControl}=await import('./audit-coverage.mjs')
   metrics.coverage=await coverageControl(page,png)
   console.log('COVERAGE',JSON.stringify(metrics.coverage))
 }
 const checkRoads=async name=>{
   const live=await page.evaluate(inspectRoads)
   console.log('ROAD',map,name,live.roads.map(r=>r.id||'solid').join(','),live.errors.join(' | '))
   writeFileSync(out+'/'+map+'-'+view+'-'+name+'-roads.json',JSON.stringify({sha,map,view,mode:name,...live},null,2))
 }
 if(process.env.CHECK_ROADS==='1'&&view==='medium'&&!process.env.INTERLEAVE)await checkRoads(mode)
 if(process.env.CHECK_FADE==='1'&&mode==='hq'){
   if(process.env.INTERLEAVE)throw Error('Separate fade verification from timing')
   const reference=await page.evaluate(()=>{
     const s=liveScene(),layer=s.assets
     if(typeof layer?.catalogOutsideFade!=='function')throw Error('Missing catalog fade selector')
     const chosen=()=>[...s.instances.groups].filter(([,g])=>g.mesh.count&&g.mesh.visible&&
       !Array.isArray(g.mesh.material)&&g.mesh.material.customProgramCacheKey().includes('solid-sphere-v1')).map(([k])=>k)
     const keys=chosen()
     if(s.renderer.getContext().isContextLost()||s.streamTime.value!==2)throw Error('Invalid fade control state')
     const own=Object.getOwnPropertyDescriptor(layer,'catalogOutsideFade')
     try{
       layer.catalogOutsideFade=()=>false
       s.renderFrame()
       if(chosen().length)throw Error('Fade bypass still active')
       return {chunks:keys.length,keys,png:s.renderer.domElement.toDataURL(),calls:s.presenter.frameCalls,
         triangles:s.presenter.frameTriangles,matrix:s.camera.matrixWorld.elements,projection:s.camera.projectionMatrix.elements}
     }finally{
       if(own)Object.defineProperty(layer,'catalogOutsideFade',own)
       else delete layer.catalogOutsideFade
     }
   })
   await compareControl('fade',reference)
   metrics.fade={...data.fade,keys:reference.keys}
 }
 saveFrame(base+'.png',Buffer.from(png.split(',')[1],'base64'))
 writeFileSync(base+'.json',JSON.stringify({sha,map,view,mode,loadMs,switchMs,...metrics},null,2))
 console.log(base,metrics.width,metrics.height,metrics.calls,metrics.fps)
 if(metrics.width!==Number(process.env.WIDTH||1920)||metrics.height!==Number(process.env.HEIGHT||1080))throw Error("Unexpected canvas size")
 // An overview's stale near plane once dropped dense stands to a distant
 // proxy for exactly one frame. Recheck the chosen mesh after fitting the
 // camera, without submitting an extra draw or modifying the recorded image.
 if(process.env.CHECK_LOD && mode==='hq')await page.evaluate(async()=>{
   const s=liveScene(),layer=s.vegetation
   if(!layer || !s.profile.trees)return
   const {treeDetail}=await import('/src/view/map3d/vegetation/trees.ts')
   const d=s.controls.getDistance()
   if(s.profile.remodel===false){
     for(const [key,group] of s.instances.groups){
       if(!key.startsWith('m:tree-')||!group.mesh.count)continue
       const entry=layer.catalog.get(group.geo)
       const geometry=entry?.isBufferGeometry?entry:entry?.geometry
       if(!geometry||geometry!==group.mesh.geometry)throw Error('Catalog tree missing: '+key)
       // Since R71 the cache also records whether the needle and blossom
       // selectors vanish. Verify that decision against the live streams.
       if(!entry.isBufferGeometry){
         const paint=geometry.getAttribute('aLeafPaint'),light=geometry.getAttribute('aTreeLight')
         if(!paint?.count||paint.count!==light?.count)throw Error('Invalid tree masks: '+key)
         let plain=true, spray=true
         for(let i=0;i<paint.count;i++){
           const y=paint.getY(i)
           if(!(y<=0)||light.getY(i)!==0)plain=false
           if(!(y>=0))spray=false
         }
         const path=plain?'broadleaf':spray?'spray':'catalog'
         const mixed=entry.path!==undefined&&path==='catalog'
         const mats=plain?[layer.broadleafMat,layer.broadleafSolid]:
           mixed?[layer.mixedMat,layer.mixedSolid]:[layer.catalogMat,layer.catalogSolid]
         const ok=entry.path===undefined?entry.broadleaf===plain:entry.path===path
         if(!ok||!mats.includes(group.mesh.material))throw Error('Inconsistent tree program: '+key)
       }
     }
     return
   }
   const detail=treeDetail(s.lite?Math.max(35,d):d*(s.profile.ultra ? .62 : 1))
   layer.range.reset()
   for(const [key,group] of s.instances.groups){
     if(!key.startsWith('m:tree-')||!group.mesh.count)continue
     const level=layer.range.forGroup(group,s.camera,detail)
     const id=key.slice(2)+'/'+level
     if(!layer.cache.has(id)||layer.cache.get(id)&&layer.cache.get(id)!==group.mesh.geometry)
       throw Error('Unstable first-frame detail for '+id)
   }
 })
 const pose=JSON.stringify([metrics.matrix,metrics.projection])
 if(matrix&&matrix!==pose)throw Error('Camera moved')
 matrix=pose
 // Native HD review and a historical 720p measurement can share a loaded
 // map. Draw both buffers independently, never upscale the smaller frame.
 if(process.env.EXTRA_HD && (!process.env.EXTRA_HD_MODE||process.env.EXTRA_HD_MODE===mode)){
   if(metrics.width!==1280||metrics.height!==720||metrics.times.length!==1)throw Error('HD replay requires a 720p still')
   await page.evaluate(()=>liveScene().presenter.resize(1920,1080,1))
   const {png:image,...replay}=await snapshot(1)
   if(replay.width!==1920 || replay.height!==1080 || JSON.stringify([replay.matrix,replay.projection])!==pose)throw Error('HD camera mismatch')
   if(views==='audit'||closeViews)replay.inventory=await inventory()
   if(closeViews&&(!replay.inventory?.counts||!replay.inventory.meshes))throw Error('Missing close-view HD inventory '+map+' '+view+' '+mode)
   const folder=process.env.EXTRA_HD
   mkdirSync(folder,{recursive:true})
   const archive=folder+'/'+map+'-'+view+'-'+mode
   saveFrame(archive+'.png',Buffer.from(image.split(',')[1],'base64'))
   writeFileSync(archive+'.json',JSON.stringify({sha,map,view,mode,loadMs,switchMs,...replay},null,2))
   await page.evaluate(()=>liveScene().presenter.resize(1280,720,1))
 }
 // Keep animated controls separate from the static review. Record the
 // full editor buffer and the live asset inventory at every fixed time.
 if(process.env.SAMPLE_MOTION){
   if(process.env.INTERLEAVE||process.env.EXTRA_HD||process.env.VIDEO_SECONDS)throw Error('Isolate motion samples')
   const times=process.env.SAMPLE_MOTION.split(',').map(Number)
   if(new Set(times).size!==times.length||times.some(t=>!Number.isFinite(t)||t<0))throw Error('Invalid timestamps')
   const motion=enabled=>page.evaluate(async enabled=>{
     const {setReducedMotion}=await import('/src/platform/channels/motion-state.ts')
     setReducedMotion(!enabled)
   },enabled)
   await motion(true)
   try{
     for(const t of times){
       const {png:image,...sample}=await snapshot(1,t)
       if(sample.time!==t||JSON.stringify([sample.matrix,sample.projection])!==pose)throw Error('Motion sample drift')
       sample.inventory=await inventory()
       const folder=out+'/'+t
       mkdirSync(folder,{recursive:true})
       const archive=folder+'/'+map+'-'+view+'-'+mode
       saveFrame(archive+'.png',Buffer.from(image.split(',')[1],'base64'))
       writeFileSync(archive+'.json',JSON.stringify({sha,map,view,mode,motion:true,...sample},null,2))
     }
   }finally{await motion(false)}
 }
 if(process.env.PROBE_GROUPS==='1'){
   if(process.env.INTERLEAVE||process.env.VIDEO_SECONDS||mode!=='hq'||view!=='medium')throw Error('Isolate draw diagnostics')
   const {auditDrawGroups}=await import('./audit-draw-groups.mjs')
   const result=await auditDrawGroups(page,png,metrics)
   writeFileSync(base+'-groups.json',JSON.stringify({sha,map,view,...result},null,2))
   console.log('GROUPS',map,JSON.stringify(result.medians))
 }
 if(process.env.VIDEO_SECONDS && (!process.env.MOVIE_VIEW || (view===process.env.MOVIE_VIEW && mode==='hq')) && (!process.env.MOVIE || process.env.MOVIE===map+'-'+view+'-'+mode)){
   await page.evaluate(async()=>{
     const s=liveScene()
     const {setReducedMotion}=await import('/src/platform/channels/motion-state.ts')
     setReducedMotion(false)
     s.presenter.resize(768,432,1)
   })
   const track={sha,map,view,mode,width:768,height:432}
   await video(page,base,angle,track)
   if(process.env.FIXED?.includes(map)){
     await page.evaluate(orbit=>{
       const s=liveScene(), {camera,controls}=s.cam
       camera.position.fromArray(orbit,12)
       controls.update()
     },metrics.matrix)
     await video(page,base+'-wind',angle,track,true)
   }
   await page.evaluate(async()=>{
     const s=liveScene()
     const {setReducedMotion}=await import('/src/platform/channels/motion-state.ts')
     setReducedMotion(true)
     s.presenter.resize(s.container.clientWidth,s.container.clientHeight,1)
   })
 }
 if(process.env.UI)await page.screenshot({path:base+'-editor.png'})
 if(process.env.REGRESSION)await regression(page,(name,value)=>{
   writeFileSync(base+'-'+name+'.json',JSON.stringify(value,null,2))
   console.log(name,'passed')
 })
 // Outside the steady-state paired benchmark. Trigger the editor's real
 // shadow invalidation, then fence each frame including conversion and reuse.
 if(process.env.RECAST_TEN==='1'){
   if(mode!=='hq'||view!=='medium'||process.env.INTERLEAVE)throw Error('Run recast timing separately')
   const result=await page.evaluate(()=>{
     const s=liveScene(),r=s.renderer,g=r.getContext(),tiles=s.presenter.sunTiles
     const active=()=>tiles.uniforms.uTilesReady.value
     if(!tiles.map||!active()||s.streamTime.value!==2||s.lite||s.terrain.dirty.size)
       throw Error('Recast probe needs a settled paused full-quality frame')
     const pixel=new Uint8Array(4)
     const sync=()=>g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,pixel)
     sync()
     s.recastShadows()
     if(active()||!r.shadowMap.needsUpdate)throw Error('Cached shadow remained bound')
     const samples=[]
     for(let i=0;i<10;i++){
       const t=performance.now()
       s.renderFrame()
       sync()
       const ms=performance.now()-t
       if(active()!==(i>0)||g.isContextLost()||g.getError()!==g.NO_ERROR||s.streamTime.value!==2)
         throw Error('Unexpected buffer state '+i)
       samples.push({ms,active:active(),calls:s.presenter.frameCalls,triangles:s.presenter.frameTriangles})
     }
     return {samples,size:[tiles.map.width,tiles.map.height],last:r.domElement.toDataURL()}
   })
   const {last,...timing}=result
   if(last!==png)throw Error('Recast changed the final image')
   writeFileSync(base+'-recast.json',JSON.stringify({sha,map,view,mode,...timing,identical:true},null,2))
   console.log('RECAST',map,timing.samples.map(s=>s.ms.toFixed(1)).join(' '))
 }
 if(process.env.INTERLEAVE==='1'){
   // Allow a controller to rotate warmed, independently served versions.
   // The handoff and all IPC occur outside the measured interval.
   if(!process.send || metrics.times.length!==1 || mode!=='hq' || view!=='medium')throw Error('Invalid interleaved capture')
   const exchange=async message=>{
     const reply=once(process,'message')
     process.send(message)
     return (await reply)[0]
   }
   let request=await exchange({ready:map})
   while(request==='draw'){
     const sample=await page.evaluate(()=>{
       const s=liveScene(),g=s.renderer.getContext()
       if(g.isContextLost()||s.streamTime.value!==2||s.lite)throw Error('Invalid timing state')
       const start=performance.now()
       s.renderFrame()
       // Submission may itself block on the driver. The second interval
       // is the remaining time through readback, not a GPU timer.
       const submitted=performance.now()
       g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4))
       const end=performance.now()
       if(g.isContextLost())throw Error('Context lost during readback')
       return {ms:end-start,submitMs:submitted-start,readMs:end-submitted}
     })
     request=await exchange(sample)
   }
   if(Number.isFinite(request?.pan)){
     const {default:samplePan}=await import('./audit-pan.mjs')
     while(Number.isFinite(request?.pan))request=await exchange(await page.evaluate(samplePan,request.pan))
   }
   // Read the live material bindings only after the last timed draw. A
   // matching vertex stream cannot detect an unexpected texture or tint.
   const bindings=()=>page.evaluate(()=>{
     const s=liveScene()
     const materials=m=>Array.isArray(m)?m:[m]
     return Object.fromEntries([...s.instances.groups].map(([key,group])=>{
       const mesh=group.mesh
       // R77 stores the source alongside its active mesh and derived material.
       const binding=s.assets?.originals?.get(group)
       const source=s.vegetation?.originals?.get(group)?.material??binding?.source??binding??mesh.material
       const original=materials(source)
       const paints=materials(mesh.material).map((m,i)=>({
         type:m.type,color:m.color?.toArray()??null,opacity:m.opacity,
         vertexColors:m.vertexColors,mapped:!!m.map,
         sourceMap:!!original[i]&&(original[i].map??null)===(m.map??null),
       }))
       const tint=mesh.instanceColor
       // Ignore unused capacity, but retain the order and full precision
       // of live instance colours rather than a visual approximation.
       return [key,{paints,colors:tint?Array.from(tint.array.subarray(0,mesh.count*tint.itemSize)):null}]
     }))
   })
   if(request==='bindings'||request==='bindings-work'){
     const meadow=await page.evaluate(()=>{
       const s=liveScene()
       if(!s.vegetation)throw Error('No vegetation layer in full profile')
       // Keep all allocated positions separate from the visible prefix.
       return Object.fromEntries([...(s.vegetation.meadow?.batches??[])].map(([kind,b])=>
         [kind,{placed:b.count,visible:b.mesh.count}]))
     })
     if(process.env.CHECK_ROADS==='1')await checkRoads(mode)
     let work
     if(request==='bindings-work'){
       const {default:inspectWork}=await import('./audit-work.mjs')
       const {png:check,...events}=await page.evaluate(inspectWork)
       work={...events,identical:check===png}
       if(process.env.CHECK_MEADOW_READS==='1'){
         const {default:probe}=await import('./audit-meadow-work.mjs')
         work.meadowReads=await page.evaluate(probe)
       }
       if(process.env.CHECK_VISIBILITY==='1'){
         const {default:probe}=await import('./audit-visibility88.mjs')
         work.visibility=await page.evaluate(probe)
       }
     }
     request=await exchange({bindings:await bindings(),meadow,work})
   }
   if(request?.classic){
     // Reuse the first editor after the interleaved HQ draws. Switching,
     // the first Classic draw and PNG encoding are outside the samples.
     await page.evaluate(()=>store.getState().setHighQualityPreview(false))
     await page.waitForFunction(()=>!liveScene().original.length)
     const {png:archive,...stock}=await snapshot(request.classic)
     if(stock.lite||stock.time!==metrics.time||JSON.stringify([stock.matrix,stock.projection])!==pose)
       throw Error('Classic timing camera or profile changed')
     saveFrame(out+'/'+map+'-medium-classic.png',Buffer.from(archive.split(',')[1],'base64'))
     if(process.env.CHECK_ROADS==='1')await checkRoads('classic')
     request=await exchange({stock,bindings:request.bindings?await bindings():undefined})
   }
   if(request!=='next')throw Error('Unexpected controller message')
 }
 if(inspectSource&&mode==='hq'){
   const tiles=auditTiles?await page.evaluate(auditTiles,{phase:'hq'}):null
   await page.evaluate(()=>store.getState().setHighQualityPreview(false))
   await page.waitForFunction(()=>!liveScene().original.length)
   const {png:archive,...restored}=await snapshot(1)
   if(JSON.stringify([restored.matrix,restored.projection])!==pose)throw Error('Classic restore pose')
   surfaces.push(await page.evaluate(inspectSource,{phase:'restored'}))
   if(auditTiles){
     const released=await page.evaluate(auditTiles,{phase:'restored'})
     writeFileSync(out+'/'+map+'-tiles.json',JSON.stringify({sha,map,tiles,released}))
     console.log('SUN_TILES',map,tiles.errors,released.errors)
     if(auditColumns && (tiles.errors.length || released.errors.length))process.exitCode=1
   }
   const before=readFileSync(out+'/'+map+'-medium-classic.png')
   const identical=before.equals(Buffer.from(archive.split(',')[1],'base64'))
   writeFileSync(out+'/'+map+'-sources.json',JSON.stringify({sha,map,view,surfaces,identical}))
   console.log('SOURCES',map,identical,surfaces.map(s=>[s.phase,s.errors.length,s.review.length]))
   if(auditColumns && (!identical || surfaces.some(s=>s.errors.length)))process.exitCode=1
 }
 if(trailPass){
   const {capturePhoto}=await import('./audit-photo.mjs')
   await capturePhoto({page,map,view,mode,sha,out,snapshot,inventory,saveFrame,trail:true,scriptSha})
 }
 if(closeViews&&process.env.CHECK_PHOTO==='1'){
   const {capturePhoto}=await import('./audit-photo.mjs')
   await capturePhoto({page,map,view,mode,sha,out,snapshot,inventory,saveFrame})
 }
 if(closeViews&&process.env.CHECK_SUBJECT==='1'){
   const {captureSubject}=await import('./audit-subject.mjs')
   await captureSubject({page,map,view,mode,sha,out,snapshot,inventory,saveFrame})
   if(mode==='classic'&&modes.includes('hq'))await page.evaluate(({fov,pitch,distance})=>{
     if(!liveScene().calibrate({fov,pitch,distance}))throw Error('Failed to restore diagnostic lens')
   },lens)
 }
 if(closeViews&&mode==='hq'&&process.env.CHECK_STREET==='1'){
   // Return to the uncalibrated angle first. Otherwise the saved pose
   // belongs to the diagnostic lens rather than this independent preset.
   const {before,preset}=await page.evaluate(async()=>{
     const {streetLens3D,calibrate3D}=await import('/src/view/map3d/scene/renderer-registry.ts')
     if(!calibrate3D(null))throw Error('Missing original camera')
     const s=liveScene(),before={...s.cam.pose(),fov:s.camera.fov}
     const preset=streetLens3D()
     if(!preset||!calibrate3D(preset))throw Error('Street view rejected')
     return {before,preset}
   })
   const first=await snapshot(1),{png:image,...frame}=await snapshot(1)
   const {active,restored}=await page.evaluate(async()=>{
     const {calibrate3D}=await import('/src/view/map3d/scene/renderer-registry.ts')
     const s=liveScene(),pose=()=>({...s.cam.pose(),fov:s.camera.fov})
     const active=pose()
     if(!calibrate3D(null))throw Error('Could not restore street view')
     return {active,restored:pose()}
   })
   const coords=p=>[p.fov,...Object.values(p.eye),...Object.values(p.target)]
   const difference=Math.max(...coords(before).map((v,i)=>Math.abs(v-coords(restored)[i])))
   if(!(difference<1e-7)||image!==first.png)throw Error('Unstable street view '+map+' '+view)
   saveFrame(base+'-street.png',Buffer.from(image.split(',')[1],'base64'))
   writeFileSync(base+'-street.json',JSON.stringify({sha,map,view,mode,before,preset,active,restored,difference,frame,identical:true},null,2))
   console.log('STREET',map,view,preset,difference)
 }
 if(errors.length)throw Error(errors.join('\n'))
 }
 if(lens||['courtyard','river'].includes(view))await page.evaluate(()=>liveScene().calibrate(null))
 }
}
}finally{await browser.close()}
