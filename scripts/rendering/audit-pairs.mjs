// Two Vite worktrees, two warmed editor contexts. No build, recording or other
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
const root=resolve(process.env.REVIEW_ROOT||'artifacts/visual-regression','audit-pairs'+n)
mkdirSync(root,{recursive:true})
const rounds=[n-1,n], clients=[]
const urls=[process.env.PREVIOUS_URL||'http://127.0.0.1:5191',process.env.EDITOR_URL||'http://127.0.0.1:5173']
const read=path=>JSON.parse(readFileSync(path+'.json'))
const median=a=>{const b=a.slice().sort((x,y)=>x-y);return (b[count/2-1]+b[count/2])/2}
function exchange(c,command){
  const reply=once(c.child,'message').then(([m])=>m)
  if(command)c.child.send(command)
  return Promise.race([reply,c.done.then(()=>{throw Error('Early exit '+c.folder)})])
}
try{
  for(const [i,cwd] of [resolve(other),process.cwd()].entries()){
    execFileSync('git',['diff','--quiet','HEAD','--','src'],{cwd})
    const folder=join(root,'R'+rounds[i])
    const env={...process.env,EDITOR_URL:urls[i],SCENES:resolve(process.env.SCENES||'artifacts/twelve'),
      WIDTH:'1280',HEIGHT:'720',WARM_SMALL:'1',MODES:'hq',QUALITY:'full',SAMPLES:'1',INTERLEAVE:'1',START_POSED:'1'}
    const child=fork(resolve('scripts/rendering/capture.mjs'),[folder,selection,'medium'],{cwd,env})
    clients.push({folder,child,done:once(child,'exit')})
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
    assert.deepEqual({...frames[0].profile,remodel:false},frames[1].profile)
    const series=[[],[]],order=[]
    for(let i=0;i<count;i++)for(let p=0;p<2;p++){
      const slot=(i+j+p)%2
      const {ms}=await exchange(clients[slot],'draw')
      assert(Number.isFinite(ms)&&ms>0)
      order.push(rounds[slot])
      series[slot].push(ms)
    }
    const medians=series.map(median)
    const record={key,rounds,order,series,medians,changePct:100*(medians[1]/medians[0]-1),
      wins:series[1].filter((v,i)=>v<series[0][i]).length,
      sha:frames.map(f=>f.sha),calls:frames.map(f=>f.calls),triangles:frames.map(f=>f.triangles)}
    writeFileSync(join(root,key+'.json'),JSON.stringify(record,null,2))
    console.log('PAIRED',key,...medians.map(t=>t.toFixed(1)),record.changePct.toFixed(1)+'%',record.wins+'/'+count)
  }
  for(const {child} of clients)child.send('next')
  for(const c of clients)assert.equal((await c.done)[0],0)
}finally{
  for(const {child} of clients)if(child.exitCode===null)child.kill()
}
