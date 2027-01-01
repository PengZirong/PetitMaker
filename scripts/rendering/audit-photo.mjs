// Auxiliary walking shots only. Replay the exact pose in old editors using
// their Photo view, including its own visibility, fade, shadows and lens.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

export async function capturePhoto({page,map,view,mode,sha,out,snapshot,inventory,saveFrame,trail=false,scriptSha}){
  if(!trail)assert.equal(view,{B:'detail86',E:'detail86',J:'detail87'}[map])
  assert(['classic','hq'].includes(mode))
  const shot=trail?'trail95-'+view:'photo94',stem=map+'-'+shot+'-',archive=join(out,stem+mode)
  const replay=trail?process.env.TRAIL_SOURCE:process.env.PHOTO_SOURCE
  const src=replay?JSON.parse(readFileSync(join(replay,stem+'classic.json'))):null
  if(src)assert.deepEqual([src.map,src.view,src.mode],[map,shot,'classic'])
  const proof=await page.evaluate(({map,replay,trail})=>{
    const s=liveScene(),state=store.getState()
    if(state.sceneView!=='free'||s.sceneViews?.owns())throw Error('Photo probe needs a free camera')
    const target=trail?null:{B:'B1',J:'J29',E:[...state.gridState.objects.values()].find(o=>o.catalogId==='building-pine-cabin')?.id}[map]
    const object=state.gridState.objects.get(target)
    if(!trail&&!object)throw Error('Missing study object '+map)
    const before={...s.cam.pose(),fov:s.camera.fov,angle:s.getCurrentAngle(),rotation:s.camera.quaternion.toArray()}
    const samples=[]
    let plan
    if(!replay){
      for(let i=0;i<3;i++){
        const start=performance.now()
        const result=trail?s.trailPhoto():s.subjectPhoto(target)
        samples.push(performance.now()-start)
        if(!result)throw Error('No clear approach to '+(target??map+' at '+JSON.stringify(before.target)))
        if(i&&JSON.stringify(plan)!==JSON.stringify(result))throw Error('Landing drift')
        plan=result
      }
      if(!trail&&s.subjectPhoto('missing-photo-probe')!==null)throw Error('Missing model accepted')
      const enter=fn=>trail?s.enterTrailPhoto(fn):s.enterSubjectPhoto(target,fn)
      if(enter(()=>false))throw Error('Rejected mode request accepted')
      if(JSON.stringify({...s.cam.pose(),fov:s.camera.fov,angle:s.getCurrentAngle(),rotation:s.camera.quaternion.toArray()})!==JSON.stringify(before))throw Error('Query changed camera')
      if(!enter(()=>{
        state.setSceneView('photo')
        return store.getState().sceneView==='photo'
      }))throw Error('Walking view rejected')
    }else{
      if(replay.target!==target||replay.catalog!==(object?.catalogId??null))throw Error('Subject changed')
      plan=replay.plan
      state.setSceneView('photo')
      s.setSceneView('photo')
      const v=s.sceneViews
      v.stand.copy(plan.at)
      v.groundShown=plan.at.y
      v.yaw=v.yawShown=plan.yaw
      v.photoPitch=v.pitchShown=plan.pitch
      v.tween=null
    }
    const v=s.sceneViews
    v.tick(performance.now())
    v.tick(performance.now()+1)
    if(replay)s.controls.target.lerpVectors(s.camera.position,v.goal().look,.5)
    if(v.view!=='photo'||v.tween||Math.abs(s.controls.getDistance()-6)>1e-7)throw Error('Not in the walking pose')
    if(!replay&&JSON.stringify(s.getCurrentAngle())!==JSON.stringify(before.angle))throw Error('Saved orbit changed')
    const {x,y,z}=plan.at
    const floor=s.walk.world().standFresh(x,z)
    if(!floor||Math.abs(floor.y-y)>1e-7||s.walk.world().roofed(x,z,y+1.1))throw Error('Invalid standing point')
    const eye=s.camera.position
    if(Math.hypot(eye.x-x,eye.z-z,eye.y-y-1.3)>1e-7)throw Error('Not at eye height')
    return {target,catalog:object?.catalogId??null,before,plan,queryMs:samples,active:{...s.cam.pose(),fov:s.camera.fov}}
  },{map,replay:src?.photo,trail})
  if(trail)proof.fromView=view
  const first=await snapshot(1),{png,...frame}=await snapshot(1)
  assert(first.png===png,'Unstable photo')
  assert.deepEqual(frame.replacements,[])
  frame.inventory=await inventory()
  const bytes=Buffer.from(png.split(',')[1],'base64')
  const fixed=src??(mode==='hq'?JSON.parse(readFileSync(join(out,stem+'classic.json'))):null)
  if(fixed){
    if(trail){
      const pose=p=>[p.at.x,p.at.y,p.at.z,p.yaw,p.pitch]
      const source=pose(fixed.photo.plan)
      assert(pose(proof.plan).every((n,i)=>Math.abs(n-source[i])<1e-7),'Trail landing changed')
    }
    for(const key of ['time','width','height','objects','fov','renderer','lite'])assert.deepEqual(frame[key],fixed[key],key)
    for(const key of ['matrix','projection']){
      assert.equal(frame[key].length,16)
      assert.equal(fixed[key].length,16)
      assert(frame[key].every((n,i)=>Math.abs(n-fixed[key][i])<1e-7),key+' drift')
    }
    assert.deepEqual(frame.inventory.counts,fixed.inventory.counts)
  }
  if(replay&&mode==='classic')assert(bytes.equals(readFileSync(join(replay,stem+'classic.png'))),'Classic pixels changed')
  proof.restored=await page.evaluate(({before,replay})=>{
    const s=liveScene()
    store.getState().setSceneView('free')
    s.setSceneView('free')
    s.sceneViews.tick(performance.now()+5000)
    if(s.sceneViews.owns())throw Error('Walking mode retained camera')
    if(replay){
      // An older camera normally recentres on its standing point.
      s.camera.position.copy(before.eye)
      s.controls.target.copy(before.target)
      s.controls.update()
      s.camera.position.copy(before.eye)
      s.camera.quaternion.fromArray(before.rotation)
      s.controls.target.copy(before.target)
    }
    return {...s.cam.pose(),fov:s.camera.fov,angle:s.getCurrentAngle(),rotation:s.camera.quaternion.toArray()}
  },{before:proof.before,replay:!!replay})
  const coords=p=>[p.fov,...Object.values(p.eye),...Object.values(p.target),...Object.values(p.angle)]
  proof.error=Math.max(...coords(proof.before).map((v,i)=>Math.abs(v-coords(proof.restored)[i])))
  assert.deepEqual(proof.restored,proof.before,'Orbit restoration failed')
  saveFrame(archive+'.png',bytes)
  writeFileSync(archive+'.json',JSON.stringify({map,view:shot,mode,sha,scriptSha,source:src?.sha,photo:proof,
    cut:{ms:first.times[0],calls:first.calls,triangles:first.triangles,identical:true},...frame},null,2))
  console.log(trail?'TRAIL':'PHOTO',map,mode,trail?proof.plan:proof.target,proof.error,proof.queryMs)
}
