// node verify-camp-stop.mjs first reversed
// Both directories contain the unmodified I.json, I-pan.json and I-settle.json.
// Test a single follow-up, not a replacement for the twelve-scene benchmark.
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const paths=process.argv.slice(2)
assert.equal(paths.length,2,'Supply the first and follow-up capture directories')
const versions=['733c96e7b2ab135281e914de7f10ffb82e4b0236','bf9a4602f89f4d5c1552e91e83e7203c5c4e3e01']
const first=[],results=[]
const sum=(frames,k)=>frames.reduce((n,f)=>n+f[k],0)
const timed=f=>{
  assert(f.ms>0&&f.submitMs>=0&&f.readMs>=0)
  assert(Math.abs(f.ms-f.submitMs-f.readMs)<1e-6)
}
const stats=frames=>Object.fromEntries(['ms','submitMs','readMs','indexBytes','writes'].map(k=>[k,sum(frames,k)]))
for(const [batch,path] of paths.entries()){
  const read=suffix=>JSON.parse(readFileSync(join(path,'I'+suffix+'.json')))
  const a=read(''),p=read('-pan'),s=read('-settle')
  for(const r of [a,p,s])assert.deepEqual([r.key,r.rounds,r.sha],['I',[85,86],versions])
  const order=n=>Array.from({length:n},(_,i)=>(i+batch)%2?[86,85]:[85,86]).flat()
  assert.deepEqual(a.launch,order(1))
  assert.deepEqual(a.order,order(batch?12:8))
  assert.deepEqual(p.sequence,order(8))
  assert.deepEqual(s.settleOrder,order(2))
  assert.deepEqual(p.steps,[.25,.25,.25,.25,-.25,-.25,-.25,-.25])
  const rows=[]
  for(const i of [0,1]){
    const move=p.framesByVersion[i],rest=s.settle[i],all=[...move,...rest]
    assert.deepEqual([move.length,rest.length,a.series[i].length],[8,2,batch?12:8])
    assert.deepEqual(a.materials[i].changes,[])
    assert.deepEqual([a.work[i].identical,a.work[i].uploads,a.work[i].textureWrites],[true,0,0])
    a.series[i].forEach((ms,j)=>timed({ms,...a.intervals[i][j]}))
    assert.deepEqual(all.map(f=>f.dx),[...p.steps,0,0])
    for(const f of all){
      timed(f)
      assert.match(f.hash,/^[a-f0-9]{64}$/)
    }
    const steps=all.map(({ms,submitMs,readMs,...identity})=>identity)
    if(!batch)first.push(steps)
    else assert.deepEqual(steps,first[i],'pose, image, geometry or upload mismatch')
    assert.equal(rest[0].hash,move[7].hash)
    assert.equal(rest[1].hash,move[7].hash)
    assert.deepEqual(rest.map(f=>f.triangles),[a.triangles[i],a.triangles[i]])
    assert.deepEqual(rest.map(f=>f.indexBytes),[i?76770:0,0])
    rows.push({moving:stats(move),stop:rest.map(f=>stats([f])),total:stats(all)})
  }
  const [old,next]=rows
  const extra=next.total.ms-old.total.ms
  const stationary=extra-(next.moving.ms-old.moving.ms)
  results.push({launch:a.launch,rows,extra,stationary,delta:100*extra/old.total.ms})
}
console.log(JSON.stringify(results,null,2))
