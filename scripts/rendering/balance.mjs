// Serve the previous checkout on 5193 and the current one on 5173.
// node scripts/rendering/balance.mjs 48 ../scratch/water36 [KLDCEGHFABIJ]
// Pass an earlier baseline as a fourth argument for a separate direct replay.
import {fork,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'

const [arg,prior,keys='KLDCEGHFABIJ',baseline]=process.argv.slice(2)
const n=Number(arg)
assert(prior && Number.isInteger(n) && n>=48 && /^[A-L]+$/.test(keys))
const first=baseline?Number(baseline):n-1
assert(Number.isInteger(first)&&first>=47&&first<n&&new Set(keys).size===keys.length)
const root=resolve('artifacts/visual-regression')
// STEADY=1 adds three more warm-up pairs before twelve timed pairs.
// Keep the earlier six-pair experiment and all extra warm-ups on disk.
const steady=process.env.STEADY==='1'
assert(!steady||baseline)
const count=steady?12:6,extra=steady?3:0
const output=join(root,baseline?(steady?'steady':'direct')+first+'-'+n:'paired'+n)
const folders=[join(output,'previous'),baseline?join(output,'current'):join(root,'eight'+n)]
mkdirSync(output,{recursive:true})
for(const key of keys)assert(!existsSync(join(output,key+'.json')),'already recorded '+key)
const read=f=>JSON.parse(readFileSync(f,'utf8'))
const write=(f,v)=>writeFileSync(f,JSON.stringify(v,null,2))
const clients=[]
const revisions=[prior,process.cwd()].map(cwd=>{
  execFileSync('git',['diff','--quiet','HEAD','--','src'],{cwd})
  return execFileSync('git',['rev-parse','HEAD'],{cwd,encoding:'utf8'}).trim()
})
const median=x=>{const t=x.slice().sort((a,b)=>a-b);return (t[t.length/2-1]+t[t.length/2])/2}
try {
  for(const [i,cwd] of [prior,process.cwd()].entries()){
    const env={...process.env,EDITOR_URL:'http://127.0.0.1:'+[5193,5173][i],
      SCENES:resolve('artifacts/twelve'),WIDTH:'1280',HEIGHT:'720',QUALITY:'full',
      MODES:'hq',SAMPLES:'1',INTERLEAVE:'1'}
    const child=fork(resolve('scripts/rendering/capture.mjs'),[folders[i],keys,'medium'],{cwd,env})
    const done=once(child,'exit')
    clients.push({child,done})
  }
  const next=({child,done},command)=>{
    const reply=once(child,'message').then(([message])=>message)
    if(command)child.send(command)
    return Promise.race([reply,done.then(()=>{throw Error('early exit')})])
  }
  for (const [index,key] of [...keys].entries()){
    const ready=await Promise.all(clients.map(c=>next(c,index?'next':undefined)))
    assert(ready.every(r=>r.ready===key))
    const file=key+'-medium-hq.json'
    const saved=read(join(root,'eight'+first,file))
    const frames=folders.map(f=>read(join(f,file)))
    for (const [i,frame] of frames.entries()){
      assert.equal(frame.sha,revisions[i])
      for(const k of ['map','view','objects','mode','matrix','projection','profile','renderer','width','height','time','lite']){
        assert.notEqual(frame[k],undefined)
        assert.deepEqual(frame[k],saved[k],key+' '+k)
      }
      if(!i||baseline){
        const ref=i?read(join(root,'eight'+n,file)):saved
        for(const k of ['calls','triangles'])assert.equal(frame[k],ref[k])
      }
      assert.equal(frame.times.length,1)
      assert(!frame.lite&&frame.time===2&&frame.width===1280&&frame.height===720)
    }
    // Each first render warms the app, including program compilation.
    // Each checkout goes first equally often. No trimming.
    const series=[[],[]],order=[],warmup=[]
    for(let i=-extra;i<count;i++)for(let j=0;j<2;j++){
      const slot=(i+j+index+extra)%2
      const {ms}=await next(clients[slot],'draw')
      assert(Number.isFinite(ms)&&ms>0)
      if(i<0){warmup.push({round:slot?n:first,ms});continue}
      series[slot].push(ms)
      order.push(slot?n:first)
    }
    for(const [i,record] of frames.entries()){
      const times=series[i]
      write(join(folders[i],file),{...record,firstDrawMs:record.times[0],times,
        p95:Math.max(...times),p99:Math.max(...times),fps:count*1000/times.reduce((a,b)=>a+b),paired:true})
    }
    const medians=series.map(median)
    write(join(output,key+'.json'),{key,rounds:[first,n],sha:revisions,order,series,medians,...(steady?{warmup}:{})})
    console.log('PAIRED',key,...medians.map(x=>x.toFixed(1)),(100*(medians[1]/medians[0]-1)).toFixed(1)+'%')
  }
  for(const {child} of clients)child.send('next')
  for(const {done} of clients)assert.equal((await done)[0],0)
}finally{
  for(const {child} of clients)if(child.exitCode===null)child.kill()
}
