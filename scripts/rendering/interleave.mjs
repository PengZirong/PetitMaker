// Serve a clean checkout of each renderer with its own Vite process.
// node scripts/rendering/interleave.mjs 46 /path/to/R32 /path/to/R45 [DCE]
import {fork,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'
const [version,first,second,...selection]=process.argv.slice(2)
// ADJACENT=1 compares R45 (5193), R46 (5195) and R47 (5173)
// on the extra maps which have no R32 reference.
const adjacent=process.env.ADJACENT==='1'
if(adjacent)assert.equal(Number(version),47)
const maps=selection.join('')||(Number(version)>=46?'DCE':'ABCDEH')
assert(Number(version)>40 && first && second && (adjacent ? /^[A-L]+$/ : /^[A-H]+$/).test(maps))
const root=resolve('artifacts/visual-regression/'+(adjacent?'adjacent':'interleaved')+version)
mkdirSync(root,{recursive:true})
// Let external capture jobs release the machine before starting a run.
const start=Date.now()
while(existsSync(join(root,'.hold'))){
  if(Date.now()-start>900000)throw Error('Timing host still busy after 15 minutes')
  await delay(2000)
}
const rounds=adjacent?[45,46,47]:[32,Number(version)>=46?45:Number(version)>=43?42:40,Number(version)]
const work=[first,second,process.cwd()]
const ports=adjacent?[5193,5195,5173]:[5194,5193,5173]
const files=rounds.map(n=>join(root,'R'+n))
const median=values=>[...values].sort((a,b)=>a-b)[Math.floor(values.length/2)]
const clients=[]
try{
  for(const [i,cwd] of work.entries()){
    execFileSync('git',['diff','--quiet','HEAD','--','src'],{cwd})
    const env={...process.env,EDITOR_URL:'http://127.0.0.1:'+ports[i],SCENES:resolve(Number(version)>=46?'artifacts/twelve':'artifacts/ten'),
      WIDTH:'1280',HEIGHT:'720',MODES:'hq',QUALITY:'full',SAMPLES:'1',INTERLEAVE:'1'}
    const child=fork(resolve('scripts/rendering/capture.mjs'),[files[i],maps,'medium'],{cwd,env})
    const done=once(child,'exit')
    clients.push({child,done})
  }
  function receive({child,done},command){
    const response=once(child,'message').then(([message])=>message)
    if(command)child.send(command)
    return Promise.race([response,done.then(()=>{throw Error('Early renderer exit')})])
  }
  for (const [index,key] of [...maps].entries()){
    const ready=await Promise.all(clients.map(c=>receive(c,index?'next':null)))
    assert(ready.every(x=>x.ready===key))
    const frames=files.map(dir=>JSON.parse(readFileSync(join(dir,key+'-medium-hq.json'))))
    const stable=['map','objects','view','matrix','projection','renderer','width','height','mode','profile','time','lite']
    for(const [i,frame] of frames.entries()){
      const original=JSON.parse(readFileSync(resolve('artifacts/visual-regression/'+(rounds[i]===45&&'KL'.includes(key)?'exploreSpeed':'eight')+rounds[i],key+'-medium-hq.json')))
      for(const k of stable){
        assert.notEqual(frame[k],undefined)
        assert.deepEqual(frame[k],frames[0][k])
        assert.deepEqual(frame[k],original[k])
      }
      for(const k of ['calls','triangles'])assert.equal(frame[k],original[k])
    }
    // Three complete cyclic permutations. Each version is first, second
    // and last exactly three times. Save all draws including slow samples.
    const series=rounds.map(()=>[]),order=[]
    for(let i=0;i<9;i++)for(let j=0;j<3;j++){
      const slot=(i+j+index)%3
      const {ms}=await receive(clients[slot],'draw')
      assert(Number.isFinite(ms)&&ms>0)
      order.push(rounds[slot])
      series[slot].push(ms)
    }
    const record={key,rounds,order,series,medians:series.map(median),sha:frames.map(f=>f.sha)}
    writeFileSync(join(root,key+'.json'),JSON.stringify(record,null,2))
    console.log('PAIRED',key,record.medians.map(x=>x.toFixed(1)).join(' '))
  }
  for(const c of clients)c.child.send('next')
  for(const c of clients)assert.equal((await c.done)[0],0)
}finally{
  for(const {child} of clients)if(child.exitCode===null)child.kill()
}
