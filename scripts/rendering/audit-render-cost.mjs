// Three versions of the same scene with fixed draw counts and poses.
// Slots 75 and 76 in this diagnostic refer to isolated candidate commits.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
import {compare} from './audit-road-bindings.mjs'

const folder=process.argv[2]
const base=join(folder,'audit-pairs75')
const read=p=>JSON.parse(readFileSync(p+'.json'))
const hash=file=>createHash('sha256').update(file).digest('hex')
const median=xs=>{
  assert(xs.length===6&&xs.every(x=>isFinite(x)&&x>0))
  const sorted=[...xs].sort((a,b)=>a-b)
  return (sorted[2]+sorted[3])/2
}
const cases=['R74','land','vertex']
const rows=[]
for(const key of 'CABGK'){
  const raw=read(join(base,key))
  assert.deepEqual(raw.rounds,[74,75,76])
  assert.deepEqual(raw.sha.map(s=>s.slice(0,8)),['d5dc62da','ad1f5df5','263ce186'])
  const order=Array.from({length:6},(_,i)=>raw.order.slice(3*i,3*i+3))
  assert.equal(raw.order.length,18)
  assert.equal(new Set(order.map(row=>row.join())).size,6)
  for(const row of order)assert.deepEqual(row.sort(),raw.rounds)
  assert.deepEqual(raw.series.map(median),raw.medians)
  assert.equal(median(raw.classic.times),raw.classic.median)
  const reference=read(join(base,'R74',key+'-medium-classic-roads'))
  const lens=key+'-medium-hq'
  const expected=read(join(folder,'audit74',lens))
  const results=[]
  let original
  for(const [i,n] of raw.rounds.entries()){
    const stem=join(base,'R'+n,lens)
    const frame=read(stem), hq=read(stem+'-roads')
    assert.equal(hq.sha,frame.sha)
    assert.equal(raw.sha[i],frame.sha)
    const independent=read(join(folder,'audit'+n,lens))
    assert.equal(independent.sha,frame.sha)
    for(const field of ['map','view','profile','objects','renderer','time','matrix','projection','width','height','calls','triangles','lite','mode']){
      assert.deepEqual(frame[field],expected[field])
      assert.deepEqual(frame[field],independent[field])
    }
    assert.equal(frame.profile.remodel,false)
    assert.equal(frame.lite,false)
    assert.deepEqual(frame.replacements,[])
    assert.deepEqual(raw.materials[i].changes,[])
    const audit=compare(hq,reference)
    for(const k of ['changedTransforms','changedSurfaces','errors'])assert.deepEqual(audit[k],[])
    const surfaces=x=>x.roads.map(r=>[r.id,r.sha256,r.footprint]).sort(([a],[b])=>a.localeCompare(b))
    assert.deepEqual(surfaces(hq),surfaces(reference))
    const file=readFileSync(stem+'.png')
    const {data,info}=await sharp(file).removeAlpha().raw().toBuffer({resolveWithObject:true})
    assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
    original??=data
    let changed=0,peak=0
    for(let p=0;p<data.length;p+=3){
      const delta=Math.max(Math.abs(original[p]-data[p]),Math.abs(original[p+1]-data[p+1]),Math.abs(original[p+2]-data[p+2]))
      if(delta)changed++
      peak=Math.max(peak,delta)
    }
    const name=cases[i],pct=100*(raw.medians[i]/raw.medians[0]-1)
    const wins=raw.series[i].filter((v,j)=>v<raw.series[0][j]).length
    results.push({name,median:raw.medians[i],wins,pct,hash:hash(file),changed,peak,sha:frame.sha})
    console.log(key,name,raw.medians[i].toFixed(1),pct.toFixed(2),wins,changed,peak)
  }
  rows.push({key,results})
}
writeFileSync(join(folder,'results.json'),JSON.stringify(rows,null,2))
