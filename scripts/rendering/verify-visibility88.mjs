// node verify-visibility88.mjs <folder containing D.json, F.json, ...> <keys>
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
export function compare([old,next],round=88){
  for(const x of [old,next]){
    assert(Number.isSafeInteger(x.active)&&x.active>0)
    assert(Number.isSafeInteger(x.capacity)&&x.capacity>=0)
    assert(Number.isSafeInteger(x.bytes)&&x.bytes>=0)
    assert.deepEqual(x.frames.map(f=>f.dx),[0,.25,.25,.25,.25,-.25,-.25,-.25,-.25,0])
    const start=x.frames[0].matrix
    assert(start.length===16&&start.every(Number.isFinite))
    let offset=0
    for(const f of x.frames){
      offset+=f.dx
      assert(f.matrix.length===16&&f.matrix.every((v,i)=>Math.abs(v-(start[i]+(i===12?offset:0)))<1e-10))
      assert.match(f.full,/^[a-f0-9]{64}$/)
      assert.match(f.prefix,/^[a-f0-9]{64}$/)
      assert(Number.isInteger(f.reads)&&f.reads>=0&&f.reads<=x.active)
    }
    assert.equal(x.frames[0].reads,x.active)
    assert.equal(x.frames.at(-1).reads,0)
    for(const k of ['full','prefix'])for(let i=0;i<4;i++)assert.equal(x.frames[i][k],x.frames[8-i][k])
  }
  if(round===88){
    assert.equal(old.bytes,0)
    for(const f of old.frames.slice(1,-1))assert.equal(f.reads,old.active)
  }else{
    assert([89,90,91,92].includes(round))
    assert.deepEqual(old,next)
  }
  if(!next.capacity)for(const f of next.frames.slice(1,-1))assert.equal(f.reads,next.active)
  assert.equal(next.bytes,next.capacity*32)
  assert.equal(old.active,next.active)
  assert.equal(old.capacity,next.capacity)
  const rows=[old,next].map(x=>x.frames.map(({dx,matrix,full,prefix})=>({dx,matrix,full,prefix})))
  assert.deepEqual(rows[0],rows[1])
  const work=[old,next].map(x=>x.frames.slice(1,-1).reduce((n,f)=>n+f.reads,0))
  assert(work[1]<=work[0])
  return {slots:next.active,bytes:next.bytes,old:work[0],new:work[1]}
}
if(import.meta.main){
  const [, ,folder,keys='ABCDEFGHIJKL']=process.argv
  for(const k of keys){
    const data=JSON.parse(readFileSync(join(folder,k+'.json'),'utf8'))
    assert([88,89,90,91,92].includes(data.rounds.at(-1)))
    const end=data.rounds.at(-1)
    assert.deepEqual(data.rounds,[end-1,end])
    assert.equal(data.key,k)
    console.log(k,compare(data.work.map(w=>w.visibility),end))
  }
}
