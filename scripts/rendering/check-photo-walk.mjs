// UI path through a Vite editor instance and the public courtyard or walking fixture.
// No hooks are installed outside the ephemeral local browser context.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {chromium} from 'playwright'

const url=new URL(process.env.EDITOR_URL||'http://127.0.0.1:5173')
assert(['localhost','127.0.0.1'].includes(url.hostname))
const src=process.env.SCENES||'artifacts/twelve'
const read=name=>JSON.parse(readFileSync(join(src,name+'.json')))
const trail=process.env.TRAIL_UI==='1'
const fixture=trail?process.env.TRAIL_MAP||'G':'B'
assert.match(fixture,/^[A-L]$/)
const trailView=trail?(process.env.TRAIL_VIEW_JSON?(await import('./trail-view.mjs')).readTrailView()
  :JSON.parse(readFileSync(new URL('./close-views.json',import.meta.url)))[fixture]?.[process.env.TRAIL_VIEW||'detail92']):null
if(trail)assert(trailView,'Supply TRAIL_VIEW_JSON or a known TRAIL_MAP and TRAIL_VIEW')
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({viewport:{width:1008,height:640},locale:'en-US',reducedMotion:'reduce'})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error'&&/WebGL|shader/i.test(m.text()))errors.push(m.text())})
p.setDefaultTimeout(90000)
const button=name=>p.getByRole('button',{name,exact:true})
const back=p.getByTestId('preview-photo-back')
const walk=p.getByTestId(trail?'preview-trail':'preview-photo')
try{
  await p.route('**/map3d/scene/renderer-registry.ts*',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+'\nwindow.liveScene = liveMatchingScene; window.store = useEditorStore;\n'})
  })
  // The first outside press on a floating panel closes the panel by
  // design. Observe the real foreground at pointer-down in this test tab.
  await p.route('**/ui/primitives/surface/surface-scope.tsx*',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+`
      window.walkPanel=()=>{
        const s=foreground()
        return s?.outside ? {id:String(s.id),label:s.root.current?.innerText?.slice(0,120)} : null
      }
    `})
  })
  const tour=Number(readFileSync('src/state/onboarding/tour-version.ts','utf8').match(/TOUR_VERSION = (\d+)/)[1])
  await p.addInitScript(tour=>{
    // Log actual event delivery on a timeout. The probe neither consumes
    // events nor mutates the editor store.
    window.photoEvents=[]
    for(const type of ['pointerdown','pointerup','click']){
      addEventListener(type,e=>{
        const info={type,panel:window.walkPanel?.(),at:Math.round(performance.now()),x:e.clientX,y:e.clientY,
          label:e.target.closest('button')?.textContent,tag:e.target.tagName}
        window.photoEvents.push(info)
        setTimeout(()=>{info.prevented=e.defaultPrevented;info.high=window.store?.getState().highQualityPreview},0)
      },true)
    }
    localStorage.setItem('petit-planet-tour-seen',String(tour))
    localStorage.setItem('petit-planet-map-start','flat')
  },tour)
  await p.goto(url.href,{waitUntil:'domcontentloaded'})
  await p.locator('#root canvas').first().waitFor({state:'attached'})
  await p.getByTestId('boot-splash').waitFor({state:'hidden'})
  await p.waitForFunction(()=>!!window.store&&document.querySelectorAll('button').length>10)
  const intro=p.locator('button:has-text("Got it")').first()
  if(await intro.isVisible())await intro.click()
  await p.evaluate(async raw=>{
    const {parseSave}=await import('/src/io/save/parse.ts')
    const {loadParsedSave}=await import('/src/io/save/open-save.ts')
    const {createDefaultRegistry}=await import('/src/rules/index.ts')
    const {state,unknownItems}=loadParsedSave(parseSave(raw))
    if(unknownItems)throw Error('Unknown objects')
    store.getState().loadMap(state,createDefaultRegistry())
    store.getState().setViewMode('3d')
  },read(fixture))
  await p.waitForFunction(()=>liveScene()?.running)
  await p.evaluate(({angle,trailView})=>{
    const s=liveScene()
    if(s.cam.introActive)s.skipIntroAndRender()
    if(trailView)Object.assign(angle,{tx:trailView.tx,tz:trailView.tz,az:trailView.azimuth})
    s.applyCameraAngle(angle)
    s.cam.keepAboveGround()
    if(trailView){
      const {fov,pitch,distance}=trailView
      if(!s.calibrate({fov,pitch,distance}))throw Error('Trail calibration rejected')
    }
  },{angle:read('views')[fixture].medium,trailView})
  if(trail)await p.waitForFunction(()=>liveScene()?.trailPhoto(),null,{polling:300,timeout:15000})
  else await p.waitForFunction(()=>liveScene()?.subjectPhoto('B1'))
  const select=id=>p.evaluate(id=>store.getState().setSelection([{kind:'object',id}]),id)
  const orbit=()=>p.evaluate(()=>{
    const c=liveScene(),a=c.getCurrentAngle(),g=store.getState().gridState
    return {pose:[c.camera.fov,...c.camera.position.toArray(),...c.controls.target.toArray()],save:a,
      map:{version:g.cellsVersion,items:JSON.stringify([...g.objects])}}
  })
  let landing
  if(trail){
    // A prior selection must not redirect Walk here to a different subject.
    await select(await p.evaluate(()=>store.getState().gridState.objects.keys().next().value))
    await button('Calibrate camera').click()
    landing=await p.evaluate(()=>liveScene().trailPhoto())
    assert(landing,'No walkable approach to the requested spot')
  }else{
    const invalid=await p.evaluate(()=>[...store.getState().gridState.objects.values()].find(o=>o.catalogId==='path-garden-stone').id)
    await select(invalid)
    await button('Calibrate camera').click()
    await walk.click()
    await p.getByRole('status').filter({hasText:'No clear landing'}).waitFor()
    assert.equal(await p.evaluate(()=>store.getState().sceneView),'free')
    console.log('PHOTO_UI_INVALID')
    await select('B1')
  }
  const before=await orbit()
  await walk.click()
  await back.waitFor()
  await p.waitForFunction(()=>liveScene().sceneViews?.view==='photo'&&!liveScene().sceneViews?.tween)
  const active=await orbit()
  assert.deepEqual(active.save,before.save)
  if(trail){
    const {x,y,z}=landing.at
    assert(Math.hypot(active.pose[1]-x,active.pose[2]-y-1.3,active.pose[3]-z)<1e-7,'Wrong walking entry')
    assert.deepEqual(active.map,before.map)
    console.log('TRAIL_UI_LANDING',fixture,JSON.stringify(landing))
  }
  assert(Math.hypot(...active.pose.slice(1,4).map((x,i)=>x-before.pose[i+1]))>2)
  await p.evaluate(()=>store.getState().setInterfaceHidden(true))
  await back.waitFor({state:'hidden'})
  await p.evaluate(()=>store.getState().setInterfaceHidden(false))
  await back.waitFor()
  console.log('PHOTO_UI_ENTERED')
  const start=await p.evaluate(()=>liveScene().camera.position.toArray())
  await p.keyboard.down('w')
  try{
    await p.waitForFunction(start=>liveScene().camera.position.toArray().some((x,i)=>Math.abs(x-start[i])>.04),start,{timeout:30000})
  }finally{await p.keyboard.up('w')}
  const moved=await orbit()
  assert.deepEqual(moved.save,before.save)
  const quality=async (label,hq)=>{
    const control=button(label)
    await control.hover()
    const index=await p.evaluate(()=>window.photoEvents.length)
    await control.click()
    const events=await p.evaluate(async index=>{
      await new Promise(done=>setTimeout(done,0))
      return window.photoEvents.slice(index)
    },index)
    const down=events.find(e=>e.type==='pointerdown'&&e.label===label)
    const click=events.find(e=>e.type==='click'&&e.label===label)
    if(down?.panel&&down.prevented&&click?.prevented){
      assert.equal(await p.evaluate(()=>store.getState().highQualityPreview),!hq)
      await p.waitForFunction(()=>!window.walkPanel(),null,{timeout:10000})
      console.log('PHOTO_PANEL_DISMISSED',label,down.panel)
      await control.click()
    }
    await p.waitForFunction(high=>store.getState().highQualityPreview===high,hq,{timeout:15000})
    await p.waitForFunction(high=>liveScene()?.running&&!!liveScene().original.length===high,hq)
    assert.equal(await control.getAttribute('aria-pressed'),'true')
    console.log('PHOTO_QUALITY',label)
  }
  await quality('HQ',true)
  assert.deepEqual((await orbit()).save,before.save)
  await quality('Classic',false)
  await back.click()
  await p.waitForFunction(()=>!liveScene().sceneViews?.owns())
  const restored=await orbit()
  const err=Math.max(...restored.pose.map((x,i)=>Math.abs(x-before.pose[i])))
  assert(err<1e-7,'Orbit was not restored')
  assert.deepEqual(restored.map,before.map)
  await p.evaluate(()=>store.getState().setSceneView('photo'))
  await p.waitForFunction(()=>liveScene().sceneViews?.view==='photo')
  assert.equal(await back.count(),0)
  assert.deepEqual(errors,[])
  console.log(trail?'TRAIL_UI_COMPLETE':'PHOTO_UI_COMPLETE',JSON.stringify({err,walked:Math.hypot(...moved.pose.slice(1,4).map((x,i)=>x-start[i]))}))
}catch(error){
  console.error('PHOTO_UI_FAILURE',errors,await p.evaluate(()=>({
    recent:window.photoEvents?.slice(-6),
    active:document.activeElement?.textContent?.slice(0,40),high:window.store?.getState().highQualityPreview,
    scene:window.liveScene?.()?.original?.length,view:window.store?.getState().sceneView,
  })).catch(()=>null))
  console.error((await p.locator('body').innerText()).slice(0,700))
  throw error
}finally{
  await b.close()
}
