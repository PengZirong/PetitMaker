// Offline J negative control. Deliberately separate from the A/B timing totals.
// A and B are client identities. Never subtract these differences from release data.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

export const sha='da8c8e9e24cb6c74e9777b4667f61f8cc3d22438'
export const captureHash='70c96fdf76746d29b7a2f20672e9bbfc085be49a702b25eb2cc6bb9e9ee59dab'
export const digest=file=>createHash('sha256').update(readFileSync(file)).digest('hex')
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const lens='J-medium-hq'
export function inputs(scenes){
  return {map:digest(join(scenes,'J.json')),views:digest(join(scenes,'views.json'))}
}

export function reference(root){
  const stem=join(root,'audit109',lens)
  const f=read(stem+'.json'),png=readFileSync(stem+'.png')
  assert.deepEqual([f.sha,f.map,f.view,f.mode,f.width,f.height,f.time,f.lite,f.replacements],
    [sha,'J','medium','hq',1280,720,2,false,[]])
  assert.deepEqual([f.profile.remodel,f.profile.ultra,f.profile.environment],[false,false,'day'])
  assert.match(f.renderer,/SwiftShader/)
  for(const m of [f.matrix,f.projection])assert(m.length===16&&m.every(Number.isFinite))
  for(const n of [f.objects,f.calls,f.triangles])assert(Number.isSafeInteger(n)&&n>0)
  assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1280,720])
  return {f,png}
}

export function checkFrame(folder,{f,png}){
  const stem=join(folder,lens),shot=read(stem+'.json')
  for(const k of ['sha','map','view','mode','width','height','time','lite','renderer','objects',
    'angle','fov','matrix','projection','profile','trees','replacements','calls','triangles']){
    assert.notEqual(f[k],undefined,k)
    assert.deepEqual(shot[k],f[k],stem+' '+k)
  }
  assert.deepEqual([shot.cut.identical,shot.cut.calls,shot.times.length],[true,f.calls,1])
  assert(shot.cut.triangles>=f.triangles&&shot.cut.ms>0&&shot.times[0]>0)
  assert(readFileSync(stem+'.png').equals(png),stem+' vs R109')
  return {png:digest(stem+'.png'),metadata:digest(stem+'.json')}
}

function median(values){
  const v=values.slice().sort((a,b)=>a-b)
  assert(v.length&&v.every(Number.isFinite))
  return (v[Math.floor(v.length/2)]+v[Math.floor((v.length-1)/2)])/2
}
function summarize(changes){
  return {count:changes.length,wins:changes.filter(x=>x<0).length,medianPct:median(changes)}
}

// Parse the chronological log independently of the scheduler. The B/A
// denominator always refers to client A, even in BA pairs.
export function checkSamples(samples,reverse){
  assert.equal(samples.length,16)
  const columns={A:[],B:[]},changes=[],bFirst=[],bSecond=[]
  for(const [i,sample] of samples.entries()){
    const {client,ms,submitMs,readMs}=sample
    const pair=Math.floor(i/2)
    const order=(pair%2===0)!==reverse?'AB':'BA'
    assert.deepEqual([sample.pair,client],[pair+1,order[i%2]],'draw '+(i+1))
    assert([ms,submitMs,readMs].every(Number.isFinite))
    assert(ms>0&&submitMs>=0&&readMs>=0&&Math.abs(submitMs+readMs-ms)<1e-6)
    columns[client].push(sample)
    if(i%2){
      const change=100*(columns.B[pair].ms/columns.A[pair].ms-1)
      changes.push(change)
      ;(client==='A'?bFirst:bSecond).push(change)
    }
  }
  const medians=field=>['A','B'].map(key=>median(columns[key].map(s=>s[field])))
  const [a,b]=medians('ms')
  const drop=changes.map((_,i)=>{
    const [x,y]=['A','B'].map(k=>median(columns[k].filter((_,j)=>i!==j).map(s=>s.ms)))
    return 100*(y/x-1)
  })
  const metrics={medians:[a,b],changePct:100*(b/a-1),range:[Math.min(...drop),Math.max(...drop)],
    submitMs:medians('submitMs'),readMs:medians('readMs'),paired:summarize(changes),
    bFirst:summarize(bFirst),bSecond:summarize(bSecond)}
  return {metrics,bFirst,bSecond}
}

export function verifyAA110(root){
  const master=reference(root),source=inputs(join(root,'twelve'))
  const runs={},first=[],second=[]
  for(const run of ['forward','reverse']){
    const dir=join(root,'aa110',run),record=read(join(dir,'J.json'))
    const reverse=run==='reverse'
    assert.deepEqual([record.key,record.run,record.sha,record.capture,record.inputs,record.launch],
      ['J',run,sha,captureHash,source,reverse?['B','A']:['A','B']])
    for(const k of ['A','B']){
      assert.deepEqual(record.hashes[k],checkFrame(join(dir,k),master))
      const w=record.work[k]
      assert.deepEqual([w.identical,w.calls,w.triangles,w.width,w.height],
        [true,master.f.calls,master.f.triangles,1280,720])
    }
    const {metrics,bFirst,bSecond}=checkSamples(record.samples,reverse)
    assert.deepEqual(record.metrics,metrics)
    runs[run]=metrics
    first.push(...bFirst)
    second.push(...bSecond)
  }
  return {sha,inputs:source,referencePNG:digest(join(root,'audit109',lens+'.png')),
    ...runs,byOrder:{bFirst:summarize(first),bSecond:summarize(second),all:summarize([...first,...second])}}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  console.log(JSON.stringify(verifyAA110(process.argv[2]||'artifacts/visual-regression'),null,2))
}
