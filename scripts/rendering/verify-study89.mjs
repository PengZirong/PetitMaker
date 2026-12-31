// Browser-independent checks. Reuse R88's sources, road footprints, official
// cameras and motion sequence. Supplemental trials never enter the scores.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {frameChanges} from './verify-pixels.mjs'
import {verify as verifyCamera} from './verify-camera89.mjs'
import {checkSources87,checkRepeatSources,checkSun,checkWeather,equal} from './verify-sources87.mjs'
import {checkMotion86} from './verify-motion86.mjs'
import {compare} from './verify-visibility88.mjs'

const previous='4072bc5a67591e7d583a057946e659d2ce2dfbe8'
const path='trials89/probes/'
const base='artifacts/visual-regression/'
const regions={
  door:[880,105,998,166],counter:[884,308,944,353],sign:[490,292,550,311],
  garden:[360,606,791,677],cross:[120,424,950,489],junction:[480,535,715,687],
}
function sample(a,b,[x0,y0,x1,y1]=[0,0,1280,720]){
  let n=0,changed=0,larger=0,max=0,delta=0,dark=0,sq=0
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const i=y*5121+1+4*x
    const r=b[i]-a[i],g=b[i+1]-a[i+1],blue=b[i+2]-a[i+2]
    const d=Math.max(Math.abs(r),Math.abs(g),Math.abs(blue))
    if(d){
      changed++
      if(d>=8)larger++
      max=Math.max(max,d)
    }
    const lum=.299*b[i]+.587*b[i+1]+.114*b[i+2]
    const dy=.299*r+.587*g+.114*blue
    if(lum<40&&lum-dy>=40)dark++
    n++;delta+=dy;sq+=dy*dy
  }
  return {n,changed,larger,max,dark,mean:delta/n,rms:Math.sqrt(sq/n)}
}
function market(a,b){
  return Object.fromEntries(Object.entries(regions).map(([key,box])=>[key,sample(a,b,box).changed]))
}
const pilots={
  bank:['AKEF','d68332ec9be98e8c0168ab88188c3d26e0db823a'],
  pool:['AKF','80185475edeed0e69f006860789de70dcf7090ec'],
  sky:['ACFJ','7826231e18933b215d80c65e945ffabf11b83cd6'],
  leaf:['CGBJ','9e90d3f09e2bcb1ce244cf93dbbb41d2e119e6c1'],
  ground:['JCA','f7297a42b3e4422cbb4d96154829a0873a8d0003'],
}
export function verifyTrials({rgba,vis},names=Object.keys(pilots)){
  const rows=[]
  for(const arm of names){
    const [keys,revision]=pilots[arm]
    for(const key of keys)for(const view of ('ABCD'.includes(key)?['medium','player']:['medium','focus','side'])){
      const lens=key+'-'+view
      const stem=path+'pilots/'+arm+'/'+lens
      for(const mode of ['hq','classic']){
        const meta=vis(stem+'-'+mode),ref=vis('audit88/'+lens+'-'+mode)
        assert.equal(meta.sha,revision)
        assert.equal(ref.sha,previous)
        equal(meta,ref,['map','view','width','height','mode','time','profile','renderer','matrix','projection','trees','calls','triangles','objects'],stem)
        assert.deepEqual(meta.replacements,[])
        if(mode==='hq')assert.equal(meta.cut.identical,true)
      }
      // The raised pool shader is measured against the identical bank revision.
      const source=arm==='pool'?path+'pilots/bank/':'audit88/'
      const a=rgba(base+source+lens+'-hq'),b=rgba(base+stem+'-hq')
      const row={arm,lens,source,revision,...sample(a,b)}
      if(lens==='J-focus'){
        row.market=market(a,b)
        assert.deepEqual(row.market,arm==='sky'
          ? {door:6402,counter:1417,sign:431,garden:0,cross:0,junction:1}
          : {door:0,counter:0,sign:0,garden:0,cross:0,junction:0})
      }
      rows.push(row)
    }
  }
  return rows
}
function checkBark({vis,hash}){
  const trial=[]
  for(const inverted of [false,true]){
    const base='trials89/probes/bark/audit-pairs89'+(inverted?'-reverse':'')+'/'
    for(const [slot,key] of [...'CGJ'].entries()){
      const a=vis(base+key)
      const shot=key+'-medium-hq'
      const b=vis(base+shot),old=vis('audit88/'+shot)
      assert.deepEqual(a.sha,[previous,b.sha])
      assert.equal(b.sha,'b8aa04befa91dc8e2dccc8839f375583277eb296')
      assert.equal(old.sha,previous)
      equal(b,old,['map','view','mode','objects','trees','calls','triangles','renderer','matrix','projection','width','height','time','profile','replacements'],shot)
      assert.equal(hash(base+shot),hash('audit88/'+shot))
      assert.deepEqual(a.rounds,[88,89])
      assert.deepEqual(a.launch,inverted?[89,88]:a.rounds)
      assert.deepEqual(a.order,Array.from({length:4},(_,i)=>(i+slot+Number(inverted))%2?[89,88]:[88,89]).flat())
      const bindings=vis(base+key+'-bindings')
      const medians=a.series.map((samples,i)=>{
        const w=a.work[i]
        assert.deepEqual(bindings.hq[i].work,w)
        assert.deepEqual(bindings.hq[i].bindings,bindings.stockPaint)
        assert.deepEqual(a.materials[i].changes,[])
        assert.deepEqual([w.identical,w.draws,w.triangles,w.uploadBytes,w.textureWrites],[true,b.calls+1,b.triangles,0,0])
        assert.deepEqual(w.clears,[{canvas:false,color:true,depth:true}])
        assert.equal(samples.length,4)
        samples.forEach((t,j)=>{
          const {readMs,submitMs}=a.intervals[i][j]
          assert(t>0&&readMs>=0&&submitMs>=0&&Math.abs(t-readMs-submitMs)<1e-6)
        })
        const xs=samples.slice().sort((x,y)=>x-y)
        return (xs[1]+xs[2])/2
      })
      const delta=100*(medians[1]/medians[0]-1)
      const wins=a.series[1].filter((t,i)=>t<a.series[0][i]).length
      assert.deepEqual(a.medians,medians)
      assert.deepEqual(a.comparisons,[{from:88,to:89,changePct:delta,wins}])
      trial.push({key,inverted,medians,delta,wins})
    }
  }
  return trial
}
function cold({root,vis,digests},versions){
  const dir=path+'subject-cold'
  const result=verifyCamera(join(root,base,dir))
  assert.deepEqual(result,vis(dir+'/summary'))
  const plan=vis(dir+'/plan')
  assert.deepEqual([plan.keys,plan.mode],['FJK','classic'])
  assert.deepEqual([plan.pin[88].sha,plan.pin[89].sha],versions)
  assert.equal(result.coldLoads,6*plan.pairs)
  for(const [file,hash] of Object.entries(plan.driver))assert.equal(digests.get(base+path+'driver/'+file),hash)
  for(const [file,hash] of Object.entries(plan.maps))assert.equal(digests.get('artifacts/twelve/'+file),hash)
  const lite=vis(path+'lite')
  assert.equal(lite.mapHash,plan.maps['J.json'])
  assert.equal(lite.checks.length,6)
  for(const c of lite.checks){
    if(c.entered){
      assert.equal(c.changed,24)
      assert.equal(c.expected,false)
      assert.equal(c.after,c.negative)
      assert.equal(c.cleared,!c.negative)
    }else assert.equal(c.expected,c.after)
  }
  return {scenes:result.scenes,pairs:plan.pairs,coldLoads:result.coldLoads,lite:lite.checks}
}

function classic({vis,digests}){
  const controls=vis(path+'classic')
  const trials=vis(path+'pilots/classic')
  let count=0
  for(const key of 'ABCDEFGHIJKL')for(const view of ('ABCD'.includes(key)?['medium','player']:['medium','focus','side'])){
    const file=key+'-'+view+'-classic.png'
    const hash=digests.get(base+'audit51/'+file)
    assert.match(hash,/^[0-9a-f]{64}$/)
    assert.equal(controls[file],hash)
    for(const [name,[keys]] of Object.entries(pilots))if(keys.includes(key)){
      assert.equal(trials[name+'/'+file],hash)
      count++
    }
  }
  assert.equal(Object.keys(controls).length,32)
  assert.equal(count,46)
  assert.equal(Object.keys(trials).length,count)
  return {official:32,pilots:count}
}
export function verify89(context){
  const {vis,digests}=context
  const versions=vis('audit-board89/J').evidence[0].versions
  assert.equal(versions[0],previous)
  const detail={...context,hash:stem=>{
    const hash=digests.get(base+stem+'.png')
    assert.match(hash,/^[a-f0-9]{64}$/)
    return hash
  }}
  const history=checkSources87(context,versions,89)
  const repeated=checkRepeatSources(context,versions,89)
  const sun=checkSun(detail,versions,repeated,89)
  const weather=checkWeather(detail,versions,89)
  const trials=verifyTrials(context)
  const bark=checkBark(detail)
  const subject=cold(context,versions)
  const visibility=[]
  for(const key of 'ABCDEFGHIJKL'){
    const raw=vis('audit-pairs89/'+key)
    const info=compare(raw.work.map(w=>w.visibility),89)
    raw.work.forEach((w,i)=>assert.deepEqual(w.visibility.frames[0].matrix,vis('audit'+(88+i)+'/'+key+'-medium-hq').matrix))
    visibility.push({key,...info})
    for(const row of [raw,vis('audit-pairs89-reverse/'+key)]){
      for(const w of row.work)assert.deepEqual(w.clears,[{canvas:false,color:true,depth:true}])
    }
  }
  const release=checkMotion86(context,{trial:false,range:true,stableRange:true,round:89,revision:versions[1],visual:true,reverse:true,
    pairs:'audit-pairs89/',shots:'audit89/',retry:'audit-pairs89-reverse/',batches:['FEGDCLBKAHIJ']})
  const changes=frameChanges(context,versions,89)
  return {versions,classic:classic(context),history,repeated,sun,weather,trials,bark,subject,visibility,release,changes}
}
