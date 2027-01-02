// Capture the new command in a real save, then give earlier editors the
// same eye and target. Never change the official wide/near/side sequence.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

export async function captureSubject({page,map,view,mode,sha,out,snapshot,inventory,saveFrame}) {
  const front=process.env.CHECK_FRONT==='1'
  const id=front?{B:'B1',J:'J29'}[map]:{F:'seq1xr',J:'J29',K:'K1'}[map]
  assert(id && view===(front&&map==='B'?'detail86':'detail87') && (mode==='classic'||mode==='hq'))
  const shot=front?'front91':'subject88'
  const prefix=map+'-'+shot+'-'
  const path=join(out,prefix+mode)
  const replay=process.env.SUBJECT_SOURCE
  const source=replay?JSON.parse(readFileSync(join(replay,prefix+'hq.json'))):null
  const proof=await page.evaluate(({id,source,front})=>{
    const s=liveScene()
    if(!s.calibrate(null))throw Error('Missing original pose')
    const pose=()=>({...s.cam.pose(),fov:s.camera.fov})
    const before=pose()
    if(source){
      const {preset,active}=source.subject
      if(!s.calibrate(preset))throw Error('Could not set the replay FOV')
      s.controls.target.copy(active.target)
      s.camera.position.copy(active.eye)
      s.camera.lookAt(s.controls.target)
      s.camera.updateMatrixWorld()
      return {id,before,preset,active:pose(),from:source.sha}
    }
    const samples=[]
    for(let i=0;i<4;i++){
      const start=performance.now()
      const lens=front?s.subjectLens(id,'front'):s.subjectLens(id)
      samples.push({lens,ms:performance.now()-start})
    }
    const preset=samples[0].lens
    if(samples.some(p=>JSON.stringify(p.lens)!==JSON.stringify(preset)))throw Error('Subject changed on retry')
    if(s.subjectLens('missing-subject-88')!==null)throw Error('Invalid selection accepted')
    const centred=s.subjectLens()
    if(JSON.stringify(pose())!==JSON.stringify(before))throw Error('Query moved camera')
    if(preset&&!s.calibrate(preset))throw Error('Valid subject rejected')
    return {id,before,preset,active:pose(),queryMs:samples.map(p=>p.ms),centred}
  },{id,front,source:source&&{subject:source.subject,sha:source.sha}})
  if(map==='K'){
    assert.equal(proof.preset,null)
    assert.deepEqual(proof.before,proof.active)
    writeFileSync(path+'.json',JSON.stringify({map,mode,sha,subject:proof},null,2))
    return
  }
  assert(proof.preset)
  const first=await snapshot(1)
  const {png,...data}=await snapshot(1)
  assert(first.png===png,'Unstable subject')
  if(source){
    for(const key of ['matrix','projection','time','width','height','objects'])assert.deepEqual(data[key],source[key],key)
  }
  data.cut={ms:first.times[0],triangles:first.triangles,calls:first.calls,identical:true}
  data.inventory=await inventory()
  proof.restored=await page.evaluate(()=>{
    const s=liveScene()
    if(!s.calibrate(null))throw Error('Could not leave subject view')
    return {...s.cam.pose(),fov:s.camera.fov}
  })
  const coords=p=>[p.fov,...Object.values(p.eye),...Object.values(p.target)]
  proof.error=Math.max(...coords(proof.before).map((x,i)=>Math.abs(x-coords(proof.restored)[i])))
  assert(proof.error<1e-7)
  saveFrame(path+'.png',Buffer.from(png.split(',')[1],'base64'))
  writeFileSync(path+'.json',JSON.stringify({sha,map,view:shot,mode,subject:proof,settled:true,...data},null,2))
  console.log('SUBJECT',map,mode,proof.error,proof.queryMs)
}
