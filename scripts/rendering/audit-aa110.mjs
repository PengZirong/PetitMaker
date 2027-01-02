// One clean R109 worktree, one Vite server, two fresh browser processes per
// run. The normal capture.mjs draw protocol fences one pixel. Never run a
// build, recording or another timing series alongside this control.
import assert from 'node:assert/strict'
import {execFileSync,fork} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {sha,captureHash,digest,inputs,reference,checkFrame,checkSamples,verifyAA110} from './verify-aa110.mjs'

assert(process.argv.length===3,'audit-aa110.mjs R109_WORKTREE')
const cwd=resolve(process.argv[2])
const root=resolve(process.env.REVIEW_ROOT||'artifacts/visual-regression')
const scenes=resolve(process.env.SCENES||join(root,'twelve'))
const out=join(root,'aa110')
const capture=join(cwd,'scripts/rendering/capture.mjs')
const source=inputs(join(root,'twelve')),master=reference(root)
const git=args=>execFileSync('git',args,{cwd,encoding:'utf8'}).trim()
function checkInputs(){
  assert.equal(git(['rev-parse','HEAD']),sha)
  const paths=['src','public','scripts/rendering']
  git(['diff','--quiet','HEAD','--',...paths])
  assert.equal(git(['ls-files','--others','--exclude-standard','--','src','public']),'')
  assert.equal(digest(capture),captureHash)
  assert.deepEqual(inputs(scenes),source)
}
checkInputs()
mkdirSync(out)
// Only pass the capture options needed for J. In particular no Classic,
// pan, video, probes or extra samples can be inherited from a release run.
const env={EDITOR_URL:process.env.EDITOR_URL||'http://127.0.0.1:5191',
  SCENES:scenes,WIDTH:'1280',HEIGHT:'720',QUALITY:'full',MODES:'hq',
  WARM_SMALL:'1',START_POSED:'1',SAMPLES:'1',INTERLEAVE:'1',CHECK_SETTLE:'1'}
for(const k of ['HOME','PATH','LANG','TMPDIR','CHROME','LD_LIBRARY_PATH','XDG_RUNTIME_DIR']){
  if(process.env[k])env[k]=process.env[k]
}

function exchange({child,done},request){
  const reply=once(child,'message').then(([value])=>value)
  if(request)child.send(request)
  return Promise.race([reply,done.then(()=>{throw Error('A/A capture exited before reply')})])
}

for(const run of ['forward','reverse']){
  const dir=join(out,run),clients={},launch=[],hashes={},samples=[],work={}
  const reverse=run==='reverse'
  try{
    for(const client of reverse?'BA':'AB'){
      const child=fork(capture,[join(dir,client),'J','medium'],{cwd,env})
      clients[client]={child,done:once(child,'exit')}
      launch.push(client)
    }
    const active=Object.values(clients)
    const ready=await Promise.all(active.map(c=>exchange(c)))
    assert.deepEqual(ready,[{ready:'J'},{ready:'J'}])
    for(const k of 'AB')hashes[k]=checkFrame(join(dir,k),master)
    for(let pair=1;pair<=8;pair++){
      const order=pair%2?launch:launch.slice().reverse()
      for(const client of order){
        const {ms,submitMs,readMs}=await exchange(clients[client],'draw')
        samples.push({pair,client,ms,submitMs,readMs})
      }
    }
    const {metrics}=checkSamples(samples,reverse)
    // Each instrumented control draw compares against that browser's PNG.
    // Its cost is outside the 16 timed draws.
    for(const client of launch){
      const probe=await exchange(clients[client],'bindings-work')
      work[client]=probe.work
      assert.equal(probe.work.identical,true)
    }
    for(const {child} of active)child.send('next')
    for(const {done} of active)assert.deepEqual(await done,[0,null])
    checkInputs()
    const record={key:'J',run,sha,capture:captureHash,inputs:source,launch,hashes,samples,work,metrics}
    writeFileSync(join(dir,'J.json'),JSON.stringify(record,null,2)+'\n',{flag:'wx'})
    console.log('J A/A',run,metrics)
  }finally{
    for(const {child} of Object.values(clients)){
      if(child.exitCode===null&&child.signalCode===null)child.kill()
    }
  }
}
console.log(JSON.stringify(verifyAA110(root),null,2))
