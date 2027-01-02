// Separate diagnostic using two clean Vite editors, with no parallel builds,
// other renders or tests. R32 on 5373 and R102 on 5371. Both clients run
// the unchanged current capture.mjs, with each renderer as its own cwd.
import assert from 'node:assert/strict'
import {execFileSync,fork} from 'node:child_process'
import {once} from 'node:events'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {
  baseline32,historyCaptureHash,checkSelection,compareHistoricalFrames,lighting,
  pairs,historyRuns,sourceDigests,summarizeHistory,verifyHistory102
} from './verify-history102.mjs'

const [folder,old,current,selection='EFCD',version='102']=process.argv.slice(2)
const round=Number(version),runs=historyRuns(round),captureHash=historyCaptureHash(round)
assert(folder&&old&&current,'history-pairs102.mjs ROOT R32_WORKTREE CURRENT_WORKTREE [EFCD] [ROUND]')
checkSelection(selection)
const root=resolve(folder),out=join(root,'history'+round)
const work=[resolve(old),resolve(current)]
const capture=resolve(current,'scripts/rendering/capture.mjs')
const digest=file=>createHash('sha256').update(readFileSync(file)).digest('hex')
assert.equal(digest(capture),captureHash)
function checkTrees(){
  const revisions=work.map((cwd,i)=>{
    const git=args=>execFileSync('git',args,{cwd,encoding:'utf8'}).trim()
    git(['diff','--quiet','HEAD','--','src','public'])
    assert.equal(git(['ls-files','--others','--exclude-standard','--','src','public']),'')
    assert.equal(digest(join(cwd,'src/view/map3d/render-profiles/daylight.ts')),lighting[i].hash)
    return git(['rev-parse','HEAD'])
  })
  assert.equal(revisions[0],baseline32)
  assert.notEqual(revisions[0],revisions[1])
  return revisions
}
const revisions=checkTrees()
const inputs=[...selection].map(key=>sourceDigests(root,key))
const official=key=>join(root,'audit'+round,key+'-medium-hq')
const hasMaster=[...selection].every(key=>existsSync(official(key)+'.json')&&existsSync(official(key)+'.png'))
if(hasMaster){
  for(const key of selection)
    assert.equal(JSON.parse(readFileSync(official(key)+'.json','utf8')).sha,revisions[1])
}else console.warn('Current standalone shots unavailable. Recheck against official captures before reporting.')
// Fail if any output directory is already present, including a partial run.
mkdirSync(out)
console.log('R32/R'+round+' historical comparison',selection,revisions)
const active=[]
function exchange({child,done},command){
  const reply=once(child,'message').then(([value])=>value)
  if(command)child.send(command)
  return Promise.race([reply,done.then(()=>{throw Error('Historical capture exited before reply')})])
}
try {
  for(const [i,cwd] of work.entries()){
    const env={...process.env}
    // The surrounding formal audit may have enabled video, additional lenses,
    // alternative modes or geometry checks that do not exist in R32.
    for(const k of Object.keys(env))if(/^(?:RECAST_|CHECK_|TRAIL_|STRICT_|VIDEO_|MOVIE_|EXTRA_|SAMPLE_|FIXED$|TOUR$|LIVE$|UI$|REGRESSION$|SHELF_CONTROL$|DETAILS$|COAST_DETAILS$|PATH_REPLAY$)/.test(k))delete env[k]
    Object.assign(env,{EDITOR_URL:'http://127.0.0.1:'+ [5373,5371][i],
      SCENES:join(root,'twelve'),WIDTH:'1280',HEIGHT:'720',QUALITY:'full',MODES:'hq',
      WARM_SMALL:'1',START_POSED:'1',SAMPLES:'1',INTERLEAVE:'1',CHECK_SETTLE:'1'})
    const child=fork(capture,[join(out,'R'+runs[i]),selection,'medium'],{cwd,env})
    const done=once(child,'exit')
    active.push({child,done})
  }
  for(const [index,key] of [...selection].entries()){
    const ready=await Promise.all(active.map(c=>exchange(c,index?'next':null)))
    assert(ready.every(message=>message.ready===key),key)
    const {sum}=compareHistoricalFrames(root,revisions[1],key,hasMaster,round)
    const samples=[]
    for(let i=0;i<pairs;i++){
      const first=(index+i)%2
      for(const slot of [first,1-first]){
        const {ms,submitMs,readMs}=await exchange(active[slot],'draw')
        samples.push({round:runs[slot],ms,submitMs,readMs})
      }
    }
    const metrics=summarizeHistory(samples,index,round)
    assert.deepEqual(sourceDigests(root,key),inputs[index])
    assert.deepEqual(compareHistoricalFrames(root,revisions[1],key,hasMaster,round).sum,sum)
    const record={key,selection,index,pairs,revisions,launch:runs,inputs:inputs[index],
      lighting,capture:captureHash,hashes:sum,samples,metrics}
    writeFileSync(join(out,key+'.json'),JSON.stringify(record,null,2)+'\n',{flag:'wx'})
    console.log('HISTORICAL',key,metrics.before.toFixed(2),metrics.after.toFixed(2),
      metrics.change.toFixed(2)+'%',metrics.wins+'/'+pairs)
  }
  for(const {child} of active)child.send('next')
  for(const {done} of active)assert.deepEqual(await done,[0,null])
}finally{
  for(const {child} of active)if(child.exitCode===null&&child.signalCode===null)child.kill()
}
assert.deepEqual(checkTrees(),revisions)
assert.equal(digest(capture),captureHash)
if(hasMaster){
  const verified=verifyHistory102(root,revisions[1],selection,round)
  console.log('HISTORICAL_VERIFIED',verified.selection,verified.total,verified.wins)
}
