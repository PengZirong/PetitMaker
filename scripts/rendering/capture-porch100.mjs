// Independent opt-in study. Pass the local Vite editor as EDITOR_URL.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'

const output=process.argv[2]
assert(output && process.env.SCENES)
const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
execFileSync('git',['diff','--exit-code','HEAD','--','src','public'])
// Fixed after the R99 walk. These parameters are only inputs to editor
// navigation and never modify the twelve benchmark cameras.
const plan={
  "source": "B.json",
  "subject": "B1",
  "desiredStandXZ": [-25.8, -21.5],
  "standTolerance": 0.045,
  "yawDegrees": -5,
  "ride": 0.51,
  "lens": 1.4,
  "referenceP7": {"porchEdgeY": 0.25, "headY": 0.43, "feetY": 0.75},
  "viewport": {"width": 1280, "height": 720}
}
const raw=JSON.parse(fs.readFileSync(join(process.env.SCENES,plan.source)))
const url=new URL(process.env.EDITOR_URL)
assert(url.protocol==='http:'&&['127.0.0.1','localhost'].includes(url.hostname))
const mode=process.env.MODE||'hq'
assert(['classic','hq'].includes(mode))
const tour=Number(fs.readFileSync('src/state/onboarding/tour-version.ts','utf8').match(/TOUR_VERSION = (\d+)/)[1])
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
try {
  const p=await b.newPage({viewport:plan.viewport,locale:'en-US',reducedMotion:'reduce',deviceScaleFactor:1})
  p.setDefaultTimeout(180000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(t=>{
    localStorage.setItem('petit-planet-tour-seen',String(t))
    localStorage.setItem('petit-planet-map-start','flat')
  },tour)
  // Same diagnostic observer as check-photo-walk.mjs. No change to the application on disk.
  await p.route('**/map3d/scene/renderer-registry.ts*',async route=>{
    const r=await route.fetch()
    await route.fulfill({response:r,body:await r.text()+'\nwindow.readLive=liveMatchingScene;window.getEditor=useEditorStore.getState;\n'})
  })
  await p.goto(url.href,{waitUntil:'domcontentloaded'})
  await p.locator('#root canvas').first().waitFor({state:'attached'})
  await p.getByTestId('boot-splash').waitFor({state:'hidden'})
  await p.waitForFunction(()=>window.getEditor&&document.querySelectorAll('button').length>10)
  const intro=p.locator('button:has-text("Got it")').first()
  if(await intro.isVisible())await intro.click()
  await p.evaluate(async({raw,mode,plan})=>{
    const {parseSave}=await import('/src/io/save/parse.ts')
    const {loadParsedSave}=await import('/src/io/save/open-save.ts')
    const {createDefaultRegistry}=await import('/src/rules/index.ts')
    const {state,unknownItems}=loadParsedSave(parseSave(raw))
    const fixed=[...state.objects.values()].filter(o=>!raw.objects.some(i=>i.id===o.id)).map(o=>o.catalogId).sort()
    if(unknownItems||raw.objects.some(i=>state.objects.get(i.id)?.catalogId!==i.catalogId)||
       fixed.join(',')!=='__plaza__,facility-station'||!state.objects.has(plan.subject))throw Error('Invalid B '+JSON.stringify({fixed,first:state.objects.get('B1')}))
    const s=getEditor()
    s.setGridMode('off');s.setShowChunkBounds(false);s.setShowLayerNumbers(false)
    s.setQuality3d('full');s.loadMap(state,createDefaultRegistry())
    getEditor().setRenderProfile({...getEditor().renderProfile,environment:"day",arrows:false,grade:true,post:true,ao:true,contact:true,ultra:false})
    getEditor().setHighQualityPreview(mode==='hq')
    getEditor().setViewMode('3d')
    window.mapSnapshot=()=>JSON.stringify([getEditor().gridState.cellsVersion,[...getEditor().gridState.objects]])
    window.beforeWalk=mapSnapshot()
  },{raw,mode,plan})
  await p.waitForFunction(()=>readLive()?.running)
  await p.evaluate(()=>{const s=readLive();if(s.cam.introActive)s.skipIntroAndRender()})
  await p.waitForFunction(()=>readLive()?.subjectPhoto('B1'))
  await p.waitForFunction(hq=>readLive()?.running&&!!readLive().original.length===hq&&!readLive().cam.introActive,mode==='hq')
  await p.evaluate(async id=>{
    const {getActiveView}=await import('/src/view/active-view.ts')
    window.doorInput=()=>getActiveView().camera
    window.nextPaint=async (n=3)=>{while(n-->0)await new Promise(requestAnimationFrame)}
    getEditor().setSelection([{kind:'object',id}])
    // Turn the free camera towards north with the ordinary two-finger twist.
    const {eye,target}=readLive().cam.pose()
    doorInput().orbitTwist(Math.atan2(eye.x-target.x,eye.z-target.z))
    await nextPaint()
  },plan.subject)
  await p.waitForFunction(id=>!!readLive().subjectPhoto(id),plan.subject,{polling:300})
  const entry=await p.evaluate(async()=>{
    const {startSubjectPhoto3D}=await import('/src/view/map3d/scene/renderer-registry.ts')
    if(!startSubjectPhoto3D())throw Error('Walk up refused')
    await nextPaint()
    const v=readLive().sceneViews
    if(v.view!=='photo'||v.tween)throw Error('Photo not ready')
    return v.stand.toArray()
  })
  await p.getByRole('button',{name:'View: Photo camera',exact:true}).click()
  await p.waitForFunction(()=>readLive()?.sceneViews?.view==='play'&&!readLive().sceneViews.tween)
  const result=await p.evaluate(async plan=>{
    const {setWalkStick}=await import('/src/view/interaction/walk-intent.ts')
    const {image3D}=await import('/src/view/map3d/scene/renderer-registry.ts')
    const s=readLive(),v=s.sceneViews,[x,z]=plan.desiredStandXZ
    const gap=()=>Math.hypot(x-v.stand.x,z-v.stand.z)
    const turn=angle=>doorInput().orbitTwist(v.yaw-angle)
    turn(0)
    await nextPaint()
    if(gap()>7)throw Error('Unexpected landing')
    const start=performance.now()
    try {
      while(gap()>plan.standTolerance){
        if(performance.now()-start>90000)throw Error('Walking path blocked')
        const dx=x-v.stand.x,dz=z-v.stand.z
        const k=Math.min(1/gap(),1.8)
        setWalkStick(dx*k,-dz*k)
        await nextPaint(1)
      }
    } finally {setWalkStick(0,0)}
    turn(plan.yawDegrees*Math.PI/180)
    doorInput().orbit(0,(plan.ride-v.ride)*220)
    doorInput().zoomBy(plan.lens/v.lens)
    getEditor().setSelection([])
    getEditor().setInterfaceHidden(true)
    await nextPaint(6)
    await s.assets?.settle?.()
    await nextPaint(4)
    const c=s.camera
    if(gap()>plan.standTolerance||Math.abs(v.rideShown-plan.ride)>.001||
       Math.abs(v.yawShown-plan.yawDegrees*Math.PI/180)>.001||
       Math.abs(v.lensShown-plan.lens)>.001||v.view!=='play'||beforeWalk!==mapSnapshot())
      throw Error('Changed map or unexpected camera')
    s.stopWater()
    s.streamTime.value=2
    s.renderFrame()
    const data=image3D()
    if(s.lite||s.streamTime.value!==2||s.renderer.getContext().isContextLost())throw Error('Unstable frame')
    const y=(x,h,z)=>(1-c.position.clone().set(x,h,z).project(c).y)/2
    return {data,time:s.streamTime.value,projection:c.projectionMatrix.toArray(),stand:v.stand.toArray(),eye:c.position.toArray(),arm:v.armShown,
      fov:c.fov,aspect:c.aspect,matrix:c.matrixWorld.toArray(),
      axisY:{head:y(v.stand.x,v.stand.y+1.75,v.stand.z),feet:y(v.stand.x,v.stand.y,v.stand.z),
        lotEdge:y(-26,v.stand.y,-26),oneCellInside:y(-26,v.stand.y,-27)}}
  },plan)
  assert.deepEqual(errors,[])
  const {data,...actual}=result
  assert(data?.startsWith('data:image/png;base64,'))
  const dir=output
  fs.mkdirSync(dir)
  fs.writeFileSync(dir+'/porch.png',Buffer.from(data.split(',')[1],'base64'))
  fs.writeFileSync(dir+'/pose.json',JSON.stringify({sha,mode,plan,entry,actual},null,2))
  console.log(dir,actual)
}finally{await b.close()}
