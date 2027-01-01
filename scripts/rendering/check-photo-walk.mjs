// UI path through a Vite editor instance and the public courtyard fixture.
// No hooks are installed outside the ephemeral local browser context.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {chromium} from 'playwright'

const url=new URL(process.env.EDITOR_URL||'http://127.0.0.1:5173')
assert(['localhost','127.0.0.1'].includes(url.hostname))
const src=process.env.SCENES||'artifacts/twelve'
const read=name=>JSON.parse(readFileSync(join(src,name+'.json')))
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({viewport:{width:1008,height:640},locale:'en-US',reducedMotion:'reduce'})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error'&&/WebGL|shader/i.test(m.text()))errors.push(m.text())})
p.setDefaultTimeout(90000)
const button=name=>p.getByRole('button',{name,exact:true})
const back=p.getByTestId('preview-photo-back')
const walk=p.getByTestId('preview-photo')
try{
  await p.route('**/map3d/scene/renderer-registry.ts*',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+'\nwindow.liveScene = liveMatchingScene; window.store = useEditorStore;\n'})
  })
  const tour=Number(readFileSync('src/state/onboarding/tour-version.ts','utf8').match(/TOUR_VERSION = (\d+)/)[1])
  await p.addInitScript(tour=>{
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
  },read('B'))
  await p.waitForFunction(()=>liveScene()?.running)
  await p.evaluate(angle=>{const s=liveScene();s.applyCameraAngle(angle);s.cam.keepAboveGround()},read('views').B.medium)
  await p.waitForFunction(()=>liveScene()?.subjectPhoto('B1'))
  const select=id=>p.evaluate(id=>store.getState().setSelection([{kind:'object',id}]),id)
  const orbit=()=>p.evaluate(()=>{
    const c=liveScene(),a=c.getCurrentAngle(),g=store.getState().gridState
    return {pose:[c.camera.fov,...c.camera.position.toArray(),...c.controls.target.toArray()],save:a,
      map:{version:g.cellsVersion,items:JSON.stringify([...g.objects])}}
  })
  const invalid=await p.evaluate(()=>[...store.getState().gridState.objects.values()].find(o=>o.catalogId==='path-garden-stone').id)
  await select(invalid)
  await button('Calibrate camera').click()
  await walk.click()
  await p.getByRole('status').filter({hasText:'No clear landing'}).waitFor()
  assert.equal(await p.evaluate(()=>store.getState().sceneView),'free')
  console.log('PHOTO_UI_INVALID')
  await select('B1')
  const before=await orbit()
  await walk.click()
  await back.waitFor()
  await p.waitForFunction(()=>liveScene().sceneViews?.view==='photo'&&!liveScene().sceneViews?.tween)
  const active=await orbit()
  assert.deepEqual(active.save,before.save)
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
    await control.click()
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
  console.log('PHOTO_UI_COMPLETE',JSON.stringify({err,walked:Math.hypot(...moved.pose.slice(1,4).map((x,i)=>x-start[i]))}))
}catch(error){
  console.error('PHOTO_UI_FAILURE',errors,await p.evaluate(()=>({
    active:document.activeElement?.textContent?.slice(0,40),high:window.store?.getState().highQualityPreview,
    scene:window.liveScene?.()?.original?.length,view:window.store?.getState().sceneView,
  })).catch(()=>null))
  console.error((await p.locator('body').innerText()).slice(0,700))
  throw error
}finally{
  await b.close()
}
