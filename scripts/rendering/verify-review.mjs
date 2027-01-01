// Recompute the common twelve-scene report, including all areas of the
// market. Round-specific probes are checked by each release's entry point.
import {latestReview} from './review-range.mjs'
import {crops104} from './details104.mjs'
import {crops99} from './details99.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import sharp from 'sharp'
import {verifyOriginals} from './verify-originals.mjs'
import {checkPairs} from './verify-paired-cost.mjs'

const keyList='ABCDEFGHIJKL'
const weights=[15,20,15,15,15,8,5,4,3]
export const regions={
  medium:[[480,520,549,584],[687,486,766,536],[315,524,348,584]],
  focus:[[343,402,729,491],[469,536,718,664],[1084,628,1213,690]],
  side:[[1038,487,1143,523],[626,349,768,421],[1115,311,1150,331]],
}
export const weatherBoxes={door:[880,105,998,166],counter:[884,308,944,353],sign:[490,292,550,311],
  garden:[360,606,791,677],cross:[120,424,950,489],junction:[480,535,715,687]}
const capWindows={'D-medium':[0,520],'G-medium':[495,53],'G-focus':[176,340],'C-player':[337,325],'J-side':[504,320]}
export function compare([a,b],[x,y,r,d]=[0,0,1280,720]){
  let changed=0,large=0,peak=0,shift=0,absolute=0
  for(let j=y;j<d;j++)for(let p=(1280*j+x)*3;p<(1280*j+r)*3;p+=3){
    const dr=b[p]-a[p],dg=b[p+1]-a[p+1],db=b[p+2]-a[p+2]
    const diff=Math.max(Math.abs(dr),Math.abs(dg),Math.abs(db))
    if(!diff)continue
    peak=Math.max(peak,diff)
    if(diff>=8)large++
    const delta=.2126*dr+.7152*dg+.0722*db
    shift+=delta
    absolute+=Math.abs(delta)
    changed++
  }
  const size=(r-x)*(d-y)
  return {size,changed,large,peak,meanLumaShift:shift/size,meanAbsLuma:absolute/size}
}
function score({scores,observations,priorities}){
  assert(scores.length===weights.length&&observations.length===weights.length&&priorities.length>0)
  assert([...observations,...priorities].every(t=>typeof t==='string'&&t.trim().length))
  let value=0,weight=0
  for(const [i,x] of scores.entries()){
    if(x===null)continue
    assert(Number.isFinite(x)&&x>=0&&x<=10&&Number.isInteger(x*10))
    value+=Math.round(x*10)*weights[i]
    weight+=weights[i]
  }
  assert(weight>0)
  return Math.round(100*value/weight)/100
}

export function checkMarket({weather,ground},facadeProof={}) {
  // Show all anomalies in a single failure, including zero/nonzero counts.
  const changes=[]
  for(const {view,box,changed} of ground)if(changed!==0)changes.push({view,box,changed})
  for(const row of weather){
    for(const label of Object.keys(weatherBoxes)){
      const expected=label==='door'?(facadeProof[row.mode]?.changed??0):0
      if(row[label]!==expected)changes.push({mode:row.mode,label,expected,changed:row[label]})
    }
  }
  assert.deepEqual(changes,[])
}

export async function verifyReview(root,{round,versions,orderHash,selection,repeat}) {
  const rounds=[round-1,round]
  assert.match(orderHash,/^[0-9a-f]{64}$/)
  for(const sha of versions)assert.match(sha,/^[0-9a-f]{40}$/)
  assert.deepEqual([...selection].sort(),[...keyList])
  assert.equal(repeat.length,4)
  const load=path=>readFileSync(join(root,path))
  const read=path=>JSON.parse(load(path+'.json'))
  const hash=data=>createHash('sha256').update(data).digest('hex')
  const loadRgb=async path=>{
    const {data,info}=await sharp(load(path+'.png')).removeAlpha().raw().toBuffer({resolveWithObject:true})
    assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
    return data
  }
  const assets=verifyOriginals(root,round)
  assert.deepEqual(assets.versions,versions)
  const catalogue=read('catalog/catalog')
  assert.deepEqual(catalogue.revisions['17e7b239'],catalogue.revisions.e2a582f6)
  assert.deepEqual(catalogue.totals,{distinct:170,objects:7224,roadCells:3908,modeled:3316,trees:850,custom:0})
  const groundProof={cells:0,controls:0,buried:0,under:0}
  const src='trials'+round+'/source/'
  const margin=read(src+'margin').results, local=read(src+'local').results, summary=read(src+'summary')
  for(const rows of [margin,local,summary])assert.deepEqual(rows.map(r=>r.key),[...keyList])
  for(const [i,key] of [...keyList].entries()){
    const m=margin[i],l=local[i],row=summary[i]
    const capture=hash(load(src+key+'-sources.json'))
    for(const proof of [m,l]){
      assert.equal(proof.sha,versions[1])
      assert.equal(proof.capture,capture)
      assert.equal(proof.save,hash(load('twelve/'+key+'.json')))
      assert.equal(proof.total,proof.height*proof.width)
    }
    assert.deepEqual(m.coverage,{...l.omitted,flat:l.checked.grass+l.checked.sand})
    assert.equal(Object.values(m.coverage).reduce((a,b)=>a+b,0),m.total)
    assert.deepEqual(m.passes.map(p=>p.phases),[['baseline','classic','restored'],['hq']])
    for(const pass of m.passes){
      assert.deepEqual([pass.cells,pass.wrong,pass.errors,pass.control.rejected],[m.total,0,[],2])
      assert.equal(Object.values(pass.corners).reduce((a,b)=>a+b,0),3*pass.triangles)
      assert.equal(Object.values(pass.faces).reduce((a,b)=>a+b,0),pass.triangles)
      groundProof.controls++
    }
    groundProof.cells+=m.total
    assert.deepEqual([row.sha,row.extra,row.identical],[versions[1],[],true])
    assert.deepEqual(row.resolved.map(r=>r.note).sort(),assets.perScene[key].review.slice().sort())
    for(const r of row.resolved){
      if(r.under){assert.equal(key,'F');groundProof.under++}
      else {assert.equal(r.cells,r.buried);assert(r.cells>0);groundProof.buried++}
    }
  }
  assert.deepEqual(groundProof,{cells:283920,controls:24,buried:14,under:3})
  const weather=read('trials'+round+'/probes/weather/stats')
  assert.deepEqual(weather.map(row=>row.mode),['night','sunset','snow','ungraded','hq'])
  for(const row of weather){
    const paths=rounds.map(n=>'trials'+round+'/probes/weather/'+n+'/J-focus-'+row.mode)
    for(const [i,p] of paths.entries()){
      const meta=read(p),regular='audit'+(rounds[i])+'/J-focus-hq'
      assert.equal(hash(load(p+'.png')),row.hashes[i])
      assert.deepEqual([meta.map,meta.view,meta.mode,meta.sha,meta.replacements,meta.cut.identical],
        ['J','focus',row.mode,versions[i],[],true])
      const fixed=read(regular)
      for(const k of ['time','matrix','projection','objects','trees','calls','width','height','renderer','lite']){
        assert.deepEqual(meta[k],fixed[k],p+' '+k)
      }
      assert.equal(meta.triangles,fixed.triangles-(row.mode==='night'?8:0),p+' triangles')
      assert.deepEqual(meta.profile,{...fixed.profile,grade:row.mode!=='ungraded',
        environment:['hq','ungraded'].includes(row.mode)?'day':row.mode})
      if(row.mode==='hq')assert.equal(row.hashes[i],hash(load(regular+'.png')))
    }
    const pair=await Promise.all(paths.map(loadRgb))
    assert.equal(compare(pair).changed,row.total)
    for(const [label,area] of Object.entries(weatherBoxes)){
      assert.equal(compare(pair,area).changed,row[label])
    }
  }
  const paired=checkPairs(root,round,selection,{count:8})
  const reverse=checkPairs(root,round,repeat,{count:8,reverse:true})
  const order=read('order')
  assert.equal(hash(load('order.json')),orderHash)
  const windows=round>=99&&round<=latestReview?Object.fromEntries((round>=104?crops104:crops99).map(([key,x,y])=>[key,[x,y]]))
    :[95,96,97,98].includes(round)?{'C-player':[372,310],'C-medium':[340,268],'G-focus':[176,340],'I-medium':[0,280],'J-side':[504,320]}
    :round===94?{'E-medium':[135,318],'F-medium':[442,44],'C-medium':[410,73],'J-focus':[785,49],'J-side':[504,320]}:capWindows
  const frames={},crops={},ground=[],scores={},timings={}
  for(const key of keyList){
    const {evidence}=read('audit-board'+round+'/'+key)
    const reviews=read('ratings/'+key)
    assert.deepEqual([...order[key]].sort((a,b)=>a-b),rounds)
    const sort=order[key][0]===rounds[0]?['X','Y']:['Y','X']
    scores[key]=sort.map(k=>score(reviews[k]))
    for(const {view} of evidence){
      const id=key+'-'+view
      const pair=rounds.map(n=>'audit'+n+'/'+id+'-hq')
      const [f,g]=pair.map(read)
      assert.deepEqual([g.cut.identical,g.calls,g.triangles],[true,f.calls,f.triangles])
      const images=await Promise.all(pair.map(loadRgb))
      frames[id]=compare(images)
      if(windows[id]){
        const [x,y]=windows[id]
        crops[id]=compare(images,[x,y,x+400,y+200])
      }
      if(key==='J')for(const box of regions[view]){
        const result=compare(images,box)
        ground.push({view,box,...result})
      }
      if(view==='medium'){
        const clips=pair.map(p=>read(p+'-video'))
        assert.deepEqual(clips[0].frames,clips[1].frames)
        assert.deepEqual(clips.map(m=>m.sha),versions)
        for(const [i,m] of clips.entries()){
          assert.deepEqual([m.map,m.view,m.mode,m.frames.length,m.width,m.height,m.fps],[key,'medium','hq',8,768,432,4])
          assert.equal(hash(load(pair[i]+'.mp4')),read('blind-hashes')[key][sort[i]])
        }
      }
    }
    const run=read('audit-pairs'+round+'/'+key)
    timings[key]=[run.classic.times,...run.series].map(samples=>{
      const s=samples.slice().sort((a,b)=>a-b)
      const mean=s.reduce((a,b)=>a+b)/s.length
      return {mean,throughput:1000/mean,p95:s[Math.ceil(.95*s.length)-1],p99:s[Math.ceil(.99*s.length)-1]}
    })
  }
  assert.equal(ground.reduce((n,r)=>n+r.size,0),99274)
  assert.equal(ground.length,9)
  assert.equal(Object.keys(frames).length,32)
  if(round>=100)checkMarket({weather,ground})
  const trial=null
  return {assets,groundProof,catalogue:catalogue.totals,frames,crops,ground,weather,trial,paired,reverse,timings,scores}
}
