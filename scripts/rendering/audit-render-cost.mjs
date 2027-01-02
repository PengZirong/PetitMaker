// Matched workloads for independent candidates. Replay previous timing
// slots and distinguish the experimental builds by their commit hashes.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
import {compare} from './audit-road-bindings.mjs'

const folder=process.argv[2]
const probe=process.argv[3]
const diagnostic=probe!==undefined
const variants={fog:'5cbf6bee',edge:'a0519b55',offset:'8b670736'}
if(diagnostic)assert(Object.hasOwn(variants,probe))
const first=probe==='offset'?76:75
const keys=probe==='offset'?'HECBG':diagnostic?'EBCG':'CABGK'
const base=join(folder,'audit-pairs'+(diagnostic?first+1:75))
const samples=diagnostic?8:6
const read=p=>JSON.parse(readFileSync(p+'.json'))
// The single-round archive stores a shared PNG and the hashes recorded
// when the four separate inputs were compared. Never re-label that shared
// image as an independent rendering or overwrite the original evidence.
const packed=process.argv.includes('--packed')
if(packed)assert(diagnostic)
const recorded=packed?read(join(folder,'results')):null
const hash=file=>createHash('sha256').update(file).digest('hex')
const median=xs=>{
  assert(xs.length===samples&&xs.every(x=>isFinite(x)&&x>0))
  const sorted=[...xs].sort((a,b)=>a-b)
  return (sorted[samples/2-1]+sorted[samples/2])/2
}
const cases=diagnostic?['R'+first,probe]:['R74','land','vertex']
const rows=[]
for(const key of keys){
  const raw=read(join(base,key))
  assert.deepEqual(raw.rounds,diagnostic?[first,first+1]:[74,75,76])
  assert.deepEqual(raw.sha.map(s=>s.slice(0,8)),diagnostic?[first===76?'b3a9a5f7':'32c784c4',variants[probe]]:['d5dc62da','ad1f5df5','263ce186'])
  const cols=raw.rounds.length
  const order=Array.from({length:samples},(_,i)=>raw.order.slice(cols*i,cols*(i+1)))
  assert.equal(raw.order.length,cols*samples)
  if(diagnostic){
    for(const [i,row] of order.entries()){
      assert.deepEqual(row,(i+keys.indexOf(key))%2?[first+1,first]:[first,first+1])
    }
  }else assert.equal(new Set(order.map(row=>row.join())).size,6)
  for(const row of order)assert.deepEqual(row.sort(),raw.rounds)
  assert.deepEqual(raw.series.map(median),raw.medians)
  assert.equal(median(raw.classic.times),raw.classic.median)
  const reference=read(join(base,'R'+raw.rounds[0],key+'-medium-classic-roads'))
  const lens=key+'-medium-hq'
  const expected=read(join(folder,'audit'+raw.rounds[0],lens))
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
    const name=cases[i],pct=100*(raw.medians[i]/raw.medians[0]-1)
    const wins=raw.series[i].filter((v,j)=>v<raw.series[0][j]).length
    if(packed){
      const file=readFileSync(join(folder,'..','..','audit'+first,lens+'.png'))
      const entry=recorded[rows.length]
      assert.equal(entry.key,key)
      assert.equal(entry.results.length,2)
      const result={name,median:raw.medians[i],wins,pct,hash:hash(file),changed:0,peak:0,sha:frame.sha}
      assert.deepEqual(result,entry.results[i])
      results.push(result)
      console.log(key,name,raw.medians[i].toFixed(1),pct.toFixed(2),wins,'archived digest verified')
      continue
    }
    const file=readFileSync(stem+'.png')
    if(diagnostic){
      assert(file.equals(readFileSync(join(folder,'audit'+n,lens+'.png'))))
      if(i)assert.equal(hash(file),results[0].hash)
    }
    const {data,info}=await sharp(file).removeAlpha().raw().toBuffer({resolveWithObject:true})
    assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
    original??=data
    let changed=0,peak=0
    for(let p=0;p<data.length;p+=3){
      const delta=Math.max(Math.abs(original[p]-data[p]),Math.abs(original[p+1]-data[p+1]),Math.abs(original[p+2]-data[p+2]))
      if(delta)changed++
      peak=Math.max(peak,delta)
    }
    results.push({name,median:raw.medians[i],wins,pct,hash:hash(file),changed,peak,sha:frame.sha})
    console.log(key,name,raw.medians[i].toFixed(1),pct.toFixed(2),wins,changed,peak)
  }
  rows.push({key,results})
}
if(packed)assert.deepEqual(rows,recorded)
else writeFileSync(join(folder,'results.json'),JSON.stringify(rows,null,2))
