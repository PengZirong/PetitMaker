// A previous and current Vite worktree, optionally a third candidate. No build, recording or other
// rendering should run concurrently. Capture SHA values come from the worktrees.
import {fork,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'

const [round,other,selection='ABCDEFGHIJKL']=process.argv.slice(2)
const n=Number(round)
assert(Number.isInteger(n)&&n>=52&&other&&/^[A-L]+$/.test(selection))
const count=Number(process.env.PAIRS||6)
assert(Number.isInteger(count)&&count>=4&&count%2===0)
// Keep follow-up samples separate. Reverse the process launch order and
// offset the first measured pair, without changing the version columns.
const reverse=process.env.REVERSE_CLIENTS==='1'
// Optional intermediate checkout for attributing changes that landed
// in separate commits. Keep this diagnostic out of the release timing data.
const middle=process.env.INTERMEDIATE_DIR
if(middle)assert(process.env.INTERMEDIATE_URL&&!process.env.CANDIDATE_DIR&&!process.env.FOURTH_DIR)
const root=resolve(process.env.REVIEW_ROOT||'artifacts/visual-regression','audit-pairs'+n+(middle?'-components':'')+(reverse?'-reverse':''))
mkdirSync(root,{recursive:true})
const stage=process.env.CANDIDATE_DIR
const fourth=process.env.FOURTH_DIR
if(fourth)assert(stage&&process.env.FOURTH_URL)
const start=Number(process.env.BASELINE_ROUND??n-1)
assert(Number.isInteger(start)&&start>=51&&start<n)
if(start!==n-1)assert(reverse&&!stage,'Use separate reverse runs for earlier baselines')
const rounds=[start,n], clients=[]
const worktrees=[resolve(other),process.cwd()]
if(stage){worktrees.push(resolve(stage));rounds.push(n+1)}
if(fourth){worktrees.push(resolve(fourth));rounds.push(n+2)}
const urls=[process.env.PREVIOUS_URL||'http://127.0.0.1:5191',process.env.EDITOR_URL||'http://127.0.0.1:5173',process.env.CANDIDATE_URL||'http://127.0.0.1:5193']
if(fourth)urls.push(process.env.FOURTH_URL)
if(middle){
  worktrees.splice(1,0,resolve(middle))
  rounds.splice(1,0,'intermediate')
  urls.splice(1,0,process.env.INTERMEDIATE_URL)
}
// Williams design for four versions. Each one occupies each slot once,
// and each ordered pair occurs once within the four sequences.
const orders=fourth?[[0,1,3,2],[1,2,0,3],[2,3,1,0],[3,0,2,1]]
  :rounds.length===3?[[0,1,2],[2,1,0],[1,2,0],[0,2,1],[2,0,1],[1,0,2]]:[[0,1],[1,0]]
assert.equal(count%orders.length,0)
for(const row of orders)assert.deepEqual(row.slice().sort(),rounds.map((_,i)=>i))
if(fourth){
  for(let i=0;i<4;i++)assert.equal(new Set(orders.map(row=>row[i])).size,4)
  assert.equal(new Set(orders.flatMap(row=>row.slice(1).map((n,i)=>10*row[i]+n))).size,12)
}
const read=path=>JSON.parse(readFileSync(path+'.json'))
// Check the immutable Classic references before starting any browsers.
// A missing file must not be discovered only after a timed sequence.
const originals=new Map([...selection].map(key=>[key,read(join(root,'..','audit51',key+'-medium-classic'))]))
const median=a=>{const b=a.slice().sort((x,y)=>x-y);return (b[count/2-1]+b[count/2])/2}
function exchange(c,command){
  const reply=once(c.child,'message').then(([m])=>m)
  if(command)c.child.send(command)
  return Promise.race([reply,c.done.then(()=>{throw Error('Early exit '+c.folder)})])
}
try{
  // Avoid three simultaneous WebGL uploads on the non-adjacent
  // diagnostic. Prepare all clients before the first timed request.
  const serialPrep=middle&&start!==n-1
  const launch=[...worktrees.entries()]
  if(reverse)launch.reverse()
  for(const [i,cwd] of launch){
    execFileSync('git',['diff','--quiet','HEAD','--','src'],{cwd})
    const folder=join(root,'R'+rounds[i])
    const env={...process.env,EDITOR_URL:urls[i],SCENES:resolve(process.env.SCENES||'artifacts/twelve'),
      WIDTH:'1280',HEIGHT:'720',WARM_SMALL:'1',MODES:'hq',QUALITY:'full',SAMPLES:'1',INTERLEAVE:'1',START_POSED:'1'}
    const child=fork(new URL('./capture.mjs',import.meta.url),[folder,selection,'medium'],{cwd,env})
    clients[i]={folder,child,done:once(child,'exit')}
    if(serialPrep)assert.equal((await exchange(clients[i],null)).ready,selection[0])
  }
  for(const [j,key] of [...selection].entries()){
    if(serialPrep){
      if(j)for(const [i] of launch)assert.equal((await exchange(clients[i],'next')).ready,key)
    }else{
      const status=await Promise.all(clients.map(c=>exchange(c,j?'next':null)))
      assert(status.every(m=>m.ready===key))
    }
    const frames=clients.map(c=>read(join(c.folder,key+'-medium-hq')))
    for(const [i,f] of frames.entries()){
      const commit=execFileSync('git',['rev-parse','HEAD'],{cwd:worktrees[i],encoding:'utf8'}).trim()
      assert.equal(f.sha,commit)
      const endpoint=rounds[i]==='intermediate'?n:rounds[i]
      const label=endpoint===66 && n>=67 ? '66c' : endpoint
      const shot=read(join(root,'..','audit'+label,key+'-medium-hq'))
      if(label==='66c'&&f.sha!==shot.sha){
        assert.match(shot.sha,/^[a-f0-9]{40}$/)
        execFileSync('git',['diff','--exit-code','--quiet',shot.sha,commit,'--','.',':(exclude)docs/rendering',':(exclude)scripts/rendering'],{cwd:worktrees[i]})
      }else if((middle||start!==n-1)&&rounds[i]!=='intermediate')assert.equal(f.sha,shot.sha)
      for(const k of ['map','objects','view','time','renderer','width','height','matrix','projection','mode','lite']){
        assert.notEqual(f[k],undefined)
        assert.deepEqual(f[k],frames[0][k],key+' '+k)
        assert.deepEqual(f[k],shot[k],key+' shot '+k)
      }
      assert.deepEqual(f.profile,shot.profile)
      assert.equal(f.lite,false)
      assert.equal(f.triangles,shot.triangles,key+' triangle count')
      assert.equal(f.calls,shot.calls,key+' calls')
    }
    for(const frame of frames.slice(1))assert.deepEqual({...frames[0].profile,remodel:false},frame.profile)
    const series=rounds.map(()=>[]),intervals=rounds.map(()=>[]),order=[]
    // A follow-up can be a subset of the original run. Its new position
    // in the list does not tell us which version went first for this map.
    let offset=j+Number(reverse)
    if(n>=76&&reverse&&start===n-1&&rounds.length===2){
      const prior=read(join(root,'..','audit-pairs'+n,key))
      assert.deepEqual(prior.sha,frames.map(f=>f.sha))
      assert.deepEqual(prior.rounds,rounds)
      assert.deepEqual(prior.launch,rounds)
      assert.deepEqual(prior.order.slice(0,2).sort((a,b)=>a-b),rounds)
      offset=prior.order[0]===start?1:0
    }
    for(let i=0;i<count;i++)for(const slot of orders[(i+offset)%orders.length]){
      const {ms,submitMs,readMs}=await exchange(clients[slot],'draw')
      assert(Number.isFinite(ms)&&ms>0)
      order.push(rounds[slot])
      assert(submitMs>=0&&readMs>=0&&Math.abs(ms-submitMs-readMs)<1e-6)
      series[slot].push(ms)
      intervals[slot].push({submitMs,readMs})
    }
    const medians=series.map(median)
    const comparisons=rounds.slice(1).map((version,index)=>({
      from:rounds[index],to:version,changePct:100*(medians[index+1]/medians[index]-1),
      wins:series[index+1].filter((v,i)=>v<series[index][i]).length,
    }))
    if(process.env.CHECK_PAN==='1'){
      assert.equal(rounds.length,2)
      const framesByVersion=[[],[]],steps=[.25,.25,.25,.25,-.25,-.25,-.25,-.25]
      const sequence=[]
      for(const [i,pan] of steps.entries()){
        for(const slot of orders[(i+offset)%2]){
          sequence.push(rounds[slot])
          const sample=await exchange(clients[slot],{pan})
          assert.equal(sample.dx,pan)
          assert(sample.ms>0&&Math.abs(sample.ms-sample.submitMs-sample.readMs)<1e-6)
          framesByVersion[slot].push(sample)
        }
        const [a,b]=framesByVersion.map(values=>values[i])
        for(const field of ['matrix','projection','calls'])assert.deepEqual(a[field],b[field])
      }
      // Preserve any differences for review, including failed candidate images.
      writeFileSync(join(root,key+'-pan.json'),JSON.stringify({key,rounds,sha:frames.map(f=>f.sha),steps,sequence,framesByVersion},null,2))
      if(process.env.CHECK_SETTLE==='1'){
        // Account for restoring compaction, separately from the eight moving
        // frames. The second stationary sample must be upload-free.
        const settle=[[],[]],settleOrder=[]
        for(let i=0;i<2;i++)for(const slot of orders[(i+offset)%2]){
          settleOrder.push(rounds[slot])
          settle[slot].push(await exchange(clients[slot],{pan:0}))
        }
        writeFileSync(join(root,key+'-settle.json'),JSON.stringify({
          key,rounds,sha:frames.map(f=>f.sha),settle,settleOrder},null,2))
        for(const slot of [0,1]){
          const last=framesByVersion[slot].at(-1)
          for(const sample of settle[slot]){
            assert.equal(sample.dx,0)
            assert(sample.ms>0&&Math.abs(sample.ms-sample.submitMs-sample.readMs)<1e-6)
            for(const field of ['matrix','projection','calls','hash'])assert.deepEqual(sample[field],last[field])
            assert.equal(sample.triangles,frames[slot].triangles)
          }
          assert.equal(settle[slot][1].indexBytes,0)
          assert.equal(settle[slot][1].writes,0)
        }
        if(process.env.SETTLE_CONTROL){
          // For a cull-only trial, the R84 coarse count is an upper bound
          // and the R85 compact count is a lower bound at each camera.
          const old=read(join(process.env.SETTLE_CONTROL,key+'-pan'))
          assert.deepEqual(old.rounds,[84,85])
          assert.deepEqual(old.steps,steps)
          assert.equal(old.sha[1],frames[0].sha)
          for(const [i,trial] of framesByVersion[1].entries()){
            const base=framesByVersion[0][i]
            const [wide,tight]=old.framesByVersion.map(v=>v[i])
            for(const field of ['matrix','projection','calls']){
              assert.deepEqual(trial[field],wide[field])
              assert.deepEqual(trial[field],tight[field])
            }
            assert.equal(trial.hash,base.hash,key+' moving pixels '+i)
            assert.equal(base.triangles,tight.triangles)
            assert(tight.triangles<=trial.triangles&&trial.triangles<=wide.triangles)
          }
        }
      }
    }
    const inspect=n>=58
    const hq=inspect?await Promise.all(clients.map(c=>exchange(c,n>=76?'bindings-work':'bindings'))):[]
    const {stock,bindings:stockPaint}=await exchange(clients[0],{classic:count,bindings:inspect})
    let materials
    if(inspect){
      assert(stockPaint&&Object.keys(stockPaint).length)
      materials=hq.map(({bindings,meadow},i)=>{
        const keys=new Set([...Object.keys(bindings),...Object.keys(stockPaint)])
        const mismatches=[...keys].filter(id=>!isDeepStrictEqual(bindings[id],stockPaint[id])||
          bindings[id].paints.some(p=>!p.sourceMap))
        const changes=mismatches.map(id=>({id,classic:stockPaint[id],actual:bindings[id]}))
        for(const {placed,visible} of Object.values(meadow)){
          assert(Number.isInteger(visible)&&Number.isInteger(placed)&&visible>=0&&visible<=placed)
        }
        return {round:rounds[i],groups:keys.size,changes,meadow}
      })
      writeFileSync(join(root,key+'-bindings.json'),JSON.stringify({stockPaint,hq,materials},null,2))
      console.log('BINDINGS',key,materials.map(m=>[m.round,m.groups,m.changes.length]))
    }
    const original=originals.get(key)
    for(const k of ['objects','time','renderer','width','height','matrix','projection','lite','calls','triangles']){
      assert.deepEqual(stock[k],original[k],key+' Classic '+k)
    }
    assert.equal(stock.times.length,count)
    assert(stock.times.every(t=>Number.isFinite(t)&&t>0))
    const classic={...stock,median:median(stock.times),sha:frames[0].sha}
    const record={key,rounds,launch:launch.map(([i])=>rounds[i]),order,series,intervals,medians,comparisons,classic,materials,
      work:hq.map(x=>x.work),
      resources:frames.map(({memory,loadMs,switchMs})=>({memory,loadMs,switchMs})),
      sha:frames.map(f=>f.sha),calls:frames.map(f=>f.calls),triangles:frames.map(f=>f.triangles)}
    writeFileSync(join(root,key+'.json'),JSON.stringify(record,null,2))
    console.log('PAIRED',key,...medians.map(t=>t.toFixed(1)),comparisons.map(c=>c.changePct.toFixed(1)+'% '+c.wins+'/'+count).join(' | '))
  }
  for(const {child} of clients)child.send('next')
  for(const c of clients)assert.equal((await c.done)[0],0)
}finally{
  for(const {child} of clients.filter(Boolean))if(child.exitCode===null)child.kill()
}
