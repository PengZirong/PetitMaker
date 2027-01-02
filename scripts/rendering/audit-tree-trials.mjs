// R71 experiments only. 70..73 are Williams design slots in a separate
// directory, NOT four releases. Always bind each slot to the captured SHA.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { compare } from './audit-road-bindings.mjs'
import { auditPrograms } from './audit-programs.mjs'

const root=process.argv[2] || 'artifacts/visual-regression/audit71-components'
const candidates=['control','shade','cloud','both']
const hashes=candidates.map(()=>new Set())
const rows=[]
const read=path=>JSON.parse(readFileSync(path+'.json'))
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const measurement=async(path)=>{
  const bytes=readFileSync(path+'.png')
  const {data,info}=await sharp(bytes).removeAlpha().raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
  return {data,digest:hash(bytes),meta:read(path)}
}
const summarize=series=>{
  const ranked=series.slice().sort((a,b)=>a-b)
  assert(ranked.length===8&&ranked.every(v=>v>0&&Number.isFinite(v)))
  return (ranked[3]+ranked[4])/2
}
for(const key of 'CG'){
  const views=key==='C'?['medium','player']:['medium','focus','side']
  const tests=[]
  for(const view of views)for(const mode of ['classic','hq']){
    const name=[key,view,mode].join('-')
    const frames=await Promise.all(candidates.map((_,i)=>measurement(join(root,'audit'+(70+i),name))))
    const [base]=frames
    const metrics=frames.map(({data,meta,digest},i)=>{
      assert.deepEqual([meta.map,meta.view,meta.mode],[key,view,mode])
      assert(meta.inventory.strictNormals&&meta.inventory.strict)
      assert.deepEqual(meta.replacements,[])
      for(const k of ['renderer','objects','width','height','matrix','projection','profile','time','calls','triangles','inventory']){
        assert.notEqual(base.meta[k],undefined)
        assert.deepEqual(meta[k],base.meta[k],name+' '+k)
      }
      if(mode==='hq'){
        assert(!meta.lite&&!meta.profile.remodel)
        assert.equal(meta.inland.changed+meta.fade.changed,0)
      }
      hashes[i].add(meta.sha)
      let changed=0,maxError=0
      for(let p=0;p<data.length;p+=3){
        const e=Math.max(Math.abs(data[p]-base.data[p]),Math.abs(data[p+1]-base.data[p+1]),
          Math.abs(data[p+2]-base.data[p+2]))
        if(e)changed++
        if(e>maxError)maxError=e
      }
      if(mode==='classic')assert.equal(changed,0)
      return {digest,changed,maxError}
    })
    console.log(name,metrics.slice(1).map(m=>m.changed))
    tests.push({name,metrics})
  }
  const checks=candidates.map((_,i)=>{
    const path=join(root,'audit'+(70+i),key+'-medium-')
    const result=compare(read(path+'hq-roads'),read(path+'classic-roads'))
    for(const k of ['errors','changedTransforms','changedSurfaces'])assert.deepEqual(result[k],[])
    const p=auditPrograms(root,70+i,key)
    assert.equal(p.changed+p.unobserved,0)
    return {groups:p.equalModels,roads:p.equalRoads}
  })
  const record=read(join(root,'audit-pairs71',key))
  assert.deepEqual(record.rounds,[70,71,72,73])
  for(const [i,set] of hashes.entries())assert.deepEqual([...set],[record.sha[i]])
  assert.equal(new Set(record.sha).size,4)
  assert.equal(record.order.length,32)
  for(let a=0;a<32;a+=16){
    const blocks=[0,1,2,3].map(i=>record.order.slice(a+4*i,a+4*i+4))
    for(const block of blocks)assert.deepEqual([...block].sort(),record.rounds)
    for(let i=0;i<4;i++)assert.equal(new Set(blocks.map(b=>b[i])).size,4)
    const pairs=blocks.flatMap(b=>b.slice(1).map((v,i)=>10*b[i]+v))
    assert.equal(new Set(pairs).size,12)
  }
  const medians=record.series.map(summarize)
  assert.deepEqual(medians,record.medians)
  assert.equal(summarize(record.classic.times),record.classic.median)
  for(const m of record.materials)assert.deepEqual(m.changes,[])
  const changePct=medians.map(m=>100*(m/medians[0]-1))
  const wins=record.series.map(s=>s.filter((m,i)=>m<record.series[0][i]).length)
  rows.push({key,tests,checks,medians,changePct,wins})
  console.log(key,medians,changePct,wins)
}
const experiments=candidates.map((name,i)=>({name,slot:70+i,sha:[...hashes[i]][0]}))
writeFileSync(join(root,'results.json'),JSON.stringify({experiments,rows},null,2))
