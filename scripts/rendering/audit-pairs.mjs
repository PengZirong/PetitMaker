// A previous and current Vite worktree, optionally a third candidate. No build, recording or other
// rendering should run concurrently. Capture SHA values come from the worktrees.
import {fork,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'

const [round,other,selection='ABCDEFGHIJKL']=process.argv.slice(2)
const n=Number(round)
assert(Number.isInteger(n)&&n>=52&&other&&/^[A-L]+$/.test(selection))
const count=Number(process.env.PAIRS||6)
assert(Number.isInteger(count)&&count>=4&&count%2===0)
// Keep follow-up samples separate. Reverse the process launch order and
// offset the first measured pair, without changing the version columns.
const reverse=process.env.REVERSE_CLIENTS==='1'
const root=resolve(process.env.REVIEW_ROOT||'artifacts/visual-regression','audit-pairs'+n+(reverse?'-reverse':''))
mkdirSync(root,{recursive:true})
const stage=process.env.CANDIDATE_DIR
const rounds=stage?[n-1,n,n+1]:[n-1,n], clients=[]
const worktrees=[resolve(other),process.cwd()]
if(stage)worktrees.push(resolve(stage))
const urls=[process.env.PREVIOUS_URL||'http://127.0.0.1:5191',process.env.EDITOR_URL||'http://127.0.0.1:5173',process.env.CANDIDATE_URL||'http://127.0.0.1:5193']
const read=path=>JSON.parse(readFileSync(path+'.json'))
const median=a=>{const b=a.slice().sort((x,y)=>x-y);return (b[count/2-1]+b[count/2])/2}
function exchange(c,command){
  const reply=once(c.child,'message').then(([m])=>m)
  if(command)c.child.send(command)
  return Promise.race([reply,c.done.then(()=>{throw Error('Early exit '+c.folder)})])
}
try{
  const launch=[...worktrees.entries()]
  if(reverse)launch.reverse()
  for(const [i,cwd] of launch){
    execFileSync('git',['diff','--quiet','HEAD','--','src'],{cwd})
    const folder=join(root,'R'+rounds[i])
    const env={...process.env,EDITOR_URL:urls[i],SCENES:resolve(process.env.SCENES||'artifacts/twelve'),
      WIDTH:'1280',HEIGHT:'720',WARM_SMALL:'1',MODES:'hq',QUALITY:'full',SAMPLES:'1',INTERLEAVE:'1',START_POSED:'1'}
    const child=fork(new URL('./capture.mjs',import.meta.url),[folder,selection,'medium'],{cwd,env})
    clients[i]={folder,child,done:once(child,'exit')}
  }
  for(const [j,key] of [...selection].entries()){
    const status=await Promise.all(clients.map(c=>exchange(c,j?'next':null)))
    assert(status.every(m=>m.ready===key))
    const frames=clients.map(c=>read(join(c.folder,key+'-medium-hq')))
    for(const [i,f] of frames.entries()){
      const shot=read(join(root,'..','audit'+rounds[i],key+'-medium-hq'))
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
    // Cover all six permutations when timing three builds. Each one
    // follows each of the other two equally often.
    const orders=stage?[[0,1,2],[2,1,0],[1,2,0],[0,2,1],[2,0,1],[1,0,2]]:[[0,1],[1,0]]
    assert.equal(count%orders.length,0)
    const series=rounds.map(()=>[]),order=[]
    for(let i=0;i<count;i++)for(const slot of orders[(i+j+Number(reverse))%orders.length]){
      const {ms}=await exchange(clients[slot],'draw')
      assert(Number.isFinite(ms)&&ms>0)
      order.push(rounds[slot])
      series[slot].push(ms)
    }
    const medians=series.map(median)
    const comparisons=rounds.slice(1).map((version,index)=>({
      from:rounds[index],to:version,changePct:100*(medians[index+1]/medians[index]-1),
      wins:series[index+1].filter((v,i)=>v<series[index][i]).length,
    }))
    const {stock}=await exchange(clients[0],{classic:count})
    const original=read(join(root,'..','audit51',key+'-medium-classic'))
    for(const k of ['objects','time','renderer','width','height','matrix','projection','lite','calls','triangles']){
      assert.deepEqual(stock[k],original[k],key+' Classic '+k)
    }
    assert.equal(stock.times.length,count)
    assert(stock.times.every(t=>Number.isFinite(t)&&t>0))
    const classic={...stock,median:median(stock.times),sha:frames[0].sha}
    const record={key,rounds,launch:launch.map(([i])=>rounds[i]),order,series,medians,comparisons,classic,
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
