// Trial slots are local to each benchmark, not release numbers. Validate
// both captures and the timed programs before interpreting a comparison.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
import {auditPrograms} from './audit-programs.mjs'
import {compare} from './audit-road-bindings.mjs'

const dir=process.argv[2]
const names=process.argv.slice(3)
assert(dir&&[2,3].includes(names.length))
const count=names.length===3?6:8
const read=path=>JSON.parse(readFileSync(path+'.json'))
const frame=async path=>{
  const png=readFileSync(path+'.png')
  const {info,data}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
  return {data,meta:read(path),hash:createHash('sha256').update(png).digest('hex')}
}
function median(s){
  assert.equal(s.length,count)
  assert(s.every(x=>Number.isFinite(x)&&x>0))
  const r=s.slice().sort((a,b)=>a-b)
  return (r[count/2]+r[count/2-1])/2
}
const rows=[]
let revisions
for(const key of 'CG'){
  const raw=read(join(dir,'audit-pairs74',key))
  revisions??=raw.sha
  assert.deepEqual(raw.sha,revisions)
  assert.equal(new Set(raw.sha).size,names.length)
  assert.deepEqual(raw.rounds,names.map((_,i)=>73+i))
  assert.deepEqual(raw.series.map(median),raw.medians)
  assert.equal(raw.classic.median,median(raw.classic.times))
  assert.equal(raw.order.length,count*names.length)
  const orders=raw.series[0].map((_,i)=>raw.order.slice(i*names.length,(i+1)*names.length))
  for(const order of orders)assert.deepEqual([...order].sort(),raw.rounds)
  const permutations=new Set(orders.map(x=>x.join(',')))
  assert.equal(permutations.size,names.length===3?6:2)
  if(names.length===2)for(let i=0;i<count;i+=2)assert.deepEqual(orders[i].slice().reverse(),orders[i+1])
  const programs=raw.rounds.map((n,i)=>{
    assert.deepEqual(raw.materials[i].changes,[])
    const get=m=>read(join(dir,'audit'+n,key+'-medium-'+m+'-roads'))
    const c=get('classic'),h=get('hq')
    const check=compare(h,c)
    for(const k of ['errors','changedSurfaces','changedTransforms'])assert.deepEqual(check[k],[])
    for(const a of h.roads)assert.deepEqual(a.footprint,c.roads.find(r=>r.id===a.id).footprint)
    const p=auditPrograms(dir,n,key)
    assert.equal(p.changed+p.unobserved,0)
    return {models:p.equalModels,roads:p.equalRoads}
  })
  const shots={}
  for(const mode of ['hq','classic']){
    let ref
    shots[mode]=[]
    for(const [i,n] of raw.rounds.entries()){
      const shot=await frame(join(dir,'audit'+n,key+'-medium-'+mode))
      ref??=shot
      assert.equal(shot.meta.sha,raw.sha[i])
      if(mode==='hq')for(const k of ['triangles','calls'])assert.equal(shot.meta[k],raw[k][i])
      for(const k of ['matrix','projection','profile','map','view','time','objects','mode','lite','renderer']){
        assert.deepEqual(shot.meta[k],ref.meta[k])
      }
      let peak=0,changed=0
      for(let p=0;p<shot.data.length;p+=3){
        let d=0
        for(let t=p;t<p+3;t++)d=Math.max(d,Math.abs(shot.data[t]-ref.data[t]))
        if(d)changed++
        peak=Math.max(peak,d)
      }
      if(mode==='classic')assert.equal(changed,0)
      shots[mode].push({hash:shot.hash,peak,changed})
    }
  }
  const summary=raw.series.map((s,i)=>({name:names[i],median:raw.medians[i],pct:100*(raw.medians[i]/raw.medians[0]-1),
    faster:s.filter((v,j)=>v<raw.series[0][j]).length,calls:raw.calls[i],triangles:raw.triangles[i]}))
  rows.push({key,programs,shots,summary})
  console.log(key,summary,shots.hq.map(p=>p.changed))
}
writeFileSync(join(dir,'results.json'),JSON.stringify({names,revisions,rows},null,2))
