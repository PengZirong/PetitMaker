// Independent opt-in study. Pass the local Vite editor as EDITOR_URL.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {createHash} from 'node:crypto'
import {reconstruct,entryFor} from './reconstruct.mjs'
import views from './views.json' with {type:'json'}
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'

const {chromium}=createRequire(join(process.cwd(),'package.json'))('playwright')
const [key,output]=process.argv.slice(2)
assert(Object.hasOwn(views,key) && output && !fs.existsSync(output),'Supply B, G or G-wide and a new directory')
const plan=views[key]
const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
execFileSync('git',['diff','--exit-code','HEAD','--','src','public'])
const bytes=fs.readFileSync(join(process.env.SCENES||'artifacts/twelve',plan.source))
const hash=b=>createHash('sha256').update(b).digest('hex')
const raw=JSON.parse(bytes)
const entry=entryFor(plan)
const expected=reconstruct(plan)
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
  p.on('console',m=>{if(m.type()==='error'&&/WebGL|shader/i.test(m.text()))errors.push(m.text())})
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
       fixed.join(',')!=='__plaza__,facility-station'||Object.keys(plan.anchors).some(id=>!state.objects.has(id)))
      throw Error('Fixture mismatch '+JSON.stringify({fixed,unknownItems}))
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
  await p.waitForFunction(hq=>readLive()?.running&&!!readLive().original.length===hq&&!readLive().cam.introActive,mode==='hq')
  await p.evaluate(async entry=>{
    const {calibrate3D}=await import('/src/view/map3d/scene/renderer-registry.ts')
    window.nextPaint=async(n=3)=>{while(n-->0)await new Promise(requestAnimationFrame)}
    await readLive().assets?.settle?.()
    if(!calibrate3D(entry))throw Error('Free orbit calibration refused')
    await nextPaint()
  },entry)
  const landing=await p.evaluate(async()=>{
    const {startTrailPhoto3D}=await import('/src/view/map3d/scene/renderer-registry.ts')
    if(!startTrailPhoto3D())throw Error('Trail landing refused')
    await nextPaint()
    const v=readLive().sceneViews
    if(v.view!=='photo'||v.tween)throw Error('Photo not ready')
    return v.stand.toArray()
  })
  assert(Math.hypot(...landing.map((v,i)=>v-plan.stand[i]))<.002,'Unexpected landing '+JSON.stringify(landing))
  await p.getByRole('button',{name:'View: Photo camera',exact:true}).click()
  await p.waitForFunction(()=>readLive()?.sceneViews?.view==='play'&&!readLive().sceneViews.tween)
  const result=await p.evaluate(async({plan,mode})=>{
    const {getActiveView}=await import('/src/view/active-view.ts')
    const {image3D}=await import('/src/view/map3d/scene/renderer-registry.ts')
    const s=readLive(),v=s.sceneViews,cam=getActiveView().camera
    cam.orbitTwist(v.yaw-plan.yawDegrees*Math.PI/180)
    cam.orbit(0,(plan.ride-v.ride)*220)
    cam.zoomBy(plan.lens/v.lens)
    getEditor().setSelection([])
    getEditor().setInterfaceHidden(true)
    await nextPaint(6)
    await s.assets?.settle?.()
    await nextPaint(4)
    if(v.view!=='play'||v.tween||beforeWalk!==mapSnapshot()||!!s.original.length!==(mode==='hq'))
      throw Error('Unexpected Play state or map')
    s.stopWater()
    s.streamTime.value=2
    s.renderFrame()
    const data=image3D()
    const c=s.camera
    if(s.lite||s.streamTime.value!==2||s.renderer.getContext().isContextLost())throw Error('Unstable frame')
    const stand=v.stand.toArray()
    const points={feet:stand,head:[stand[0],stand[1]+1.75,stand[2]],...plan.anchors}
    const uv=Object.fromEntries(Object.entries(points).map(([id,p])=>{
      const {x,y}=c.position.clone().set(...p).project(c)
      return [id,[(1+x)/2,(1-y)/2]]
    }))
    return {data,time:s.streamTime.value,projection:c.projectionMatrix.toArray(),stand,eye:c.position.toArray(),
      arm:v.armShown,fov:c.fov,aspect:c.aspect,matrix:c.matrixWorld.toArray(),uv}
  },{plan,mode})
  assert.deepEqual(errors,[])
  const {data,...actual}=result
  assert.equal(actual.arm,1)
  assert.deepEqual(actual.stand,landing)
  assert(Math.abs(actual.fov-expected.fov)<1e-7 && Math.abs(actual.aspect-expected.aspect)<1e-7)
  const exact=reconstruct({...plan,stand:landing})
  assert(actual.eye.every((x,i)=>Math.abs(x-exact.eye[i])<1e-7))
  for(const [id,point] of Object.entries(exact.uv))
    assert(point.every((u,i)=>Math.abs(u-actual.uv[id][i])<1e-7),'Unexpected projected '+id)
  assert(data?.startsWith('data:image/png;base64,'))
  const png=Buffer.from(data.split(',')[1],'base64')
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[plan.viewport.width,plan.viewport.height])
  fs.mkdirSync(output)
  fs.writeFileSync(join(output,'frame.png'),png)
  fs.writeFileSync(join(output,'pose.json'),JSON.stringify({key,sha,mode,sourceHash:hash(bytes),pngHash:hash(png),plan,entry,landing,expected,actual},null,2))
  console.log(output,actual)
}finally{await b.close()}
