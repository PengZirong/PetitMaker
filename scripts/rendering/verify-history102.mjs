// Standalone historical HQ comparison, separate from original-asset acceptance
// and the R101/R102 regression series. The older renderer has no remodel toggle.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

export const baseline32='c01fcff4de2ded228a35bcd7c82b1e838f383f8e'
export const captureHash='a87eab70caa1184f4dfcbe2cce4582af0b8e51d8b4a46e0790087a9fea0a1891'
import {latestReview} from './review-range.mjs'
export function historyRuns(round=102){
  assert(Number.isInteger(round)&&round>=102&&round<=latestReview,'Unsupported history round')
  return [32,round]
}
// R108 uses the R107 recorder with the optional recast and GL probes off.
export function historyCaptureHash(round){
  historyRuns(round)
  return round>=108?'70c96fdf76746d29b7a2f20672e9bbfc085be49a702b25eb2cc6bb9e9ee59dab':captureHash
}
export const runs=historyRuns()
export const pairs=6
// docs/rendering/eight-scenes.md, 720p medium captures. Order is objects, draws, triangles.
const workloads={
  A:[109,86,180298], B:[130,67,114485], C:[497,64,444483], D:[27,45,84600],
  E:[209,79,146597], F:[5113,279,2181441], G:[191,66,265482], H:[120,84,155768],
}
const profile={
  bevel:true,turf:true,texture:true,grass:true,trees:true,wind:true,water:true,waves:true,
  falls:true,arrows:false,reflection:true,ao:true,contact:true,sky:true,fog:true,
  particles:true,grade:true,bloom:true,post:true,environment:'day',ultra:false,exposure:1,haze:1
}
export const lighting=[
  {sun:'ffefc9',energy:2.85,skyFill:'8fcfff',bounce:'ffb369',fill:0.46,
    hash:'a2e016ae06b63f6faacfbe7e9d0ebb175994983602211187c7734bbe1e0eebf7'},
  {sun:'ffedc0',energy:2.91,skyFill:'85c8ff',bounce:'ffad5c',fill:0.50,
    hash:'2ad6691235561f386859717eb771c1e3b61175110c07fa157c328ae3195c5090'}
]
const hash=buffer=>createHash('sha256').update(buffer).digest('hex')
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const sha=file=>hash(readFileSync(file))
const median=values=>{
  const sorted=values.slice().sort((a,b)=>a-b)
  const k=Math.floor(values.length/2)
  return (sorted[k]+sorted[values.length-1-k])/2
}
const positive=x=>Number.isFinite(x)&&x>0

export function checkSelection(keys){
  assert(typeof keys==='string'&&/^[A-H]+$/.test(keys)&&new Set(keys).size===keys.length)
}

export function sourceDigests(root,key){
  return {map:sha(join(root,'twelve',key+'.json')),views:sha(join(root,'twelve/views.json'))}
}

export function compareHistoricalFrames(root,current,key,requireOfficial=true,round=102){
  const runs=historyRuns(round)
  assert.match(current,/^[a-f0-9]{40}$/)
  assert.notEqual(current,baseline32)
  assert(Object.hasOwn(workloads,key))
  const base=key+'-medium-hq'
  const stems=runs.map(n=>join(root,'history'+round,'R'+n,base))
  const frames=stems.map(stem=>read(stem+'.json'))
  const sum=stems.map(stem=>{
    const bytes=readFileSync(stem+'.png')
    assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
    assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[1280,720])
    return {png:hash(bytes),metadata:sha(stem+'.json')}
  })
  const [old,now]=frames
  assert.deepEqual(frames.map(f=>f.sha),[baseline32,current])
  assert.deepEqual(old.profile,profile)
  assert.deepEqual(now.profile,{...profile,remodel:false})
  assert.deepEqual(now.replacements,[])
  assert(Array.isArray(old.replacements))
  assert.deepEqual([old.objects,old.calls,old.triangles],workloads[key],key+' R32 historical geometry')
  for(const f of frames){
    assert.deepEqual([f.map,f.view,f.mode,f.time,f.lite,f.width,f.height,f.fov],
      [key,'medium','hq',2,false,1280,720,55])
    assert.match(f.renderer,/SwiftShader/)
    for(const m of [f.matrix,f.projection])assert(m.length===16&&m.every(Number.isFinite))
    assert.equal(f.times.length,1)
    assert(positive(f.times[0])&&positive(f.cut.ms)&&f.cut.identical===true)
    assert(f.cut.triangles>=f.triangles&&f.cut.calls===f.calls)
  }
  const common=['map','view','mode','objects','angle','matrix','projection','fov','time','renderer','width','height','lite']
  for(const field of common){
    assert.notEqual(old[field],undefined)
    assert.deepEqual(old[field],now[field],key+' '+field)
  }
  if(requireOfficial){
    const official=join(root,'audit'+round,base)
    const frame=read(official+'.json')
    for(const field of [...common,'sha','calls','triangles','profile','trees','replacements'])
      assert.deepEqual(frame[field],now[field],key+' official '+field)
    assert.equal(sha(official+'.png'),sum[1].png,key+' R'+round+' official PNG')
  }
  return {frames,sum}
}

export function summarizeHistory(samples,index,version=102){
  const runs=historyRuns(version)
  assert.equal(samples.length,pairs*2)
  const series=[[],[]]
  const submit=[[],[]],wait=[[],[]]
  for(const [k,{round,ms,submitMs,readMs}] of samples.entries()){
    const slot=(index+Math.floor(k/2)+k%2)%2
    assert.equal(round,runs[slot],'AB/BA order')
    assert(positive(ms)&&Number.isFinite(submitMs)&&Number.isFinite(readMs))
    assert(submitMs>=0&&readMs>=0&&Math.abs(ms-submitMs-readMs)<1e-6)
    series[slot].push(ms)
    submit[slot].push(submitMs)
    wait[slot].push(readMs)
  }
  const [before,after]=series.map(median)
  const changes=series[1].map((v,i)=>100*(v/series[0][i]-1))
  const drops=changes.map((_,i)=>{
    const [a,b]=series.map(row=>median(row.filter((_,j)=>i!==j)))
    return 100*(b/a-1)
  })
  return {before,after,change:100*(after/before-1),wins:changes.filter(v=>v<0).length,
    pairedMedian:median(changes),range:[Math.min(...drops),Math.max(...drops)],
    medianSubmission:submit.map(median),medianReadback:wait.map(median)}
}

export function verifyHistory102(root,current,selection='EFCD',round=102){
  const runs=historyRuns(round)
  checkSelection(selection)
  const results={},total=[0,0]
  let wins=0
  for(const [index,key] of [...selection].entries()){
    const row=read(join(root,'history'+round,key+'.json'))
    assert.deepEqual([row.key,row.selection,row.index,row.pairs,row.launch],[key,selection,index,pairs,runs])
    assert.deepEqual(row.revisions,[baseline32,current])
    assert.equal(row.capture,historyCaptureHash(round))
    assert.deepEqual(row.lighting,lighting)
    assert.deepEqual(row.inputs,sourceDigests(root,key))
    const {frames,sum}=compareHistoricalFrames(root,current,key,true,round)
    assert.deepEqual(row.hashes,sum)
    const metrics=summarizeHistory(row.samples,index,round)
    assert.deepEqual(row.metrics,metrics)
    total[0]+=metrics.before
    total[1]+=metrics.after
    wins+=metrics.wins
    results[key]={...metrics,hashes:sum,renderer:frames[0].renderer,
      calls:frames.map(f=>f.calls),triangles:frames.map(f=>f.triangles),
      replacements:frames.map(f=>f.replacements)}
  }
  return {selection,revisions:[baseline32,current],rounds:runs,count:pairs,lighting,profiles:[profile,{...profile,remodel:false}],
    total,wins,change:100*(total[1]/total[0]-1),results}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [root,current,keys,version]=process.argv.slice(2)
  console.log(JSON.stringify(verifyHistory102(root,current,keys,version===undefined?102:Number(version)),null,2))
}
