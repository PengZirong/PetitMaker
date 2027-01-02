// Browser-independent checks. Use prior sources, road footprints, official
// cameras and motion sequence. Supplemental trials never enter the scores.
import assert from 'node:assert/strict'
import {frameChanges} from './verify-pixels.mjs'
import {checkSources87,checkRepeatSources,checkSun,checkWeather,equal} from './verify-sources87.mjs'
import {checkMotion86} from './verify-motion86.mjs'
import {compare} from './verify-visibility88.mjs'

const base='artifacts/visual-regression/'
const regions={
  door:[880,105,998,166],counter:[884,308,944,353],sign:[490,292,550,311],
  garden:[360,606,791,677],cross:[120,424,950,489],junction:[480,535,715,687],
}
export function sample(a,b,[x0,y0,x1,y1]=[0,0,1280,720]){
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
// Each experiment is pinned to its own source revision and control.
export function renderStudy({round,previous,pilots,trialCount,paired,supplement}){
  const path='trials'+round+'/probes/'
  const oldRound=round-1
  const audit='audit'+oldRound+'/'
  const pairs='audit-pairs'+round
  const keys=[oldRound,round],invertedKeys=[round,oldRound]
  function verifyTrials({rgba,vis},names=Object.keys(pilots)){
    const rows=[]
    for(const arm of names){
      const [keys,revision,control,protectedChanges]=pilots[arm]
      for(const key of keys)for(const view of ('ABCD'.includes(key)?['medium','player']:['medium','focus','side'])){
        const lens=key+'-'+view
        const stem=path+'pilots/'+arm+'/'+lens
        for(const mode of ['hq','classic']){
          const meta=vis(stem+'-'+mode),ref=vis(audit+lens+'-'+mode)
          assert.equal(meta.sha,revision)
          assert.equal(ref.sha,previous)
          equal(meta,ref,['map','view','width','height','mode','time','profile','renderer','matrix','projection','trees','calls','triangles','objects'],stem)
          assert.deepEqual(meta.replacements,[])
          if(mode==='hq')assert.equal(meta.cut.identical,true)
        }
        const source=control ? path+'pilots/'+control+'/' : audit
        const a=rgba(base+source+lens+'-hq'),b=rgba(base+stem+'-hq')
        const row={arm,lens,source,revision,...sample(a,b)}
        if(lens==='J-focus'){
          row.market=market(a,b)
          assert.deepEqual(row.market,protectedChanges??{door:0,counter:0,sign:0,garden:0,cross:0,junction:0})
        }
        rows.push(row)
      }
    }
    return rows
  }
  function measure({vis,hash,rgba},arm){
    const trial=[]
    for(const inverted of [false,true]){
      const base=path+arm+'/'+pairs+(inverted?'-reverse':'')+'/'
      for(const [slot,key] of [...paired[arm][0]].entries()){
        const a=vis(base+key)
        const shot=key+'-medium-hq'
        const b=vis(base+shot),old=vis(audit+shot)
        assert.deepEqual(a.sha,[previous,b.sha])
        assert.equal(b.sha,paired[arm][1])
        assert.equal(old.sha,previous)
        equal(b,old,['map','view','mode','objects','trees','calls','triangles','renderer','matrix','projection','width','height','time','profile','replacements'],shot)
        // A lighting ablation intentionally changes pixels. Its reversed
        // run must reproduce the same frame and measured RGB difference.
        const difference=paired[arm][2]
        if(difference){
          const original=path+arm+'/'+pairs+'/'+shot
          assert.equal(hash(base+shot),hash(original))
          const row=sample(rgba('artifacts/visual-regression/'+audit+shot),
            rgba('artifacts/visual-regression/'+base+shot))
          assert.deepEqual([row.changed,row.larger,row.max],difference[key])
        }else assert.equal(hash(base+shot),hash(audit+shot))
        assert.deepEqual(a.rounds,keys)
        assert.deepEqual(a.launch,inverted?invertedKeys:a.rounds)
        assert.deepEqual(a.order,Array.from({length:4},(_,i)=>(i+slot+Number(inverted))%2?invertedKeys:keys).flat())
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
        assert.deepEqual(a.comparisons,[{from:oldRound,to:round,changePct:delta,wins}])
        trial.push({key,inverted,medians,delta,wins})
      }
    }
    return trial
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
    assert.equal(count,trialCount)
    assert.equal(Object.keys(trials).length,count)
    return {official:32,pilots:count}
  }
  function verify(context){
    const {vis,digests}=context
    const versions=vis('audit-board'+round+'/J').evidence[0].versions
    assert.equal(versions[0],previous)
    const detail={...context,hash:stem=>{
      const hash=digests.get(base+stem+'.png')
      assert.match(hash,/^[a-f0-9]{64}$/)
      return hash
    }}
    const history=checkSources87(context,versions,round)
    const repeated=checkRepeatSources(context,versions,round)
    const sun=checkSun(detail,versions,repeated,round)
    const weather=checkWeather(detail,versions,round)
    const trials=verifyTrials(context)
    const studies=Object.fromEntries(Object.keys(paired).map(arm=>[arm,measure(detail,arm)]))
    const extra=supplement?.(detail,versions)
    const visibility=[]
    for(const key of 'ABCDEFGHIJKL'){
      const raw=vis(pairs+'/'+key)
      const info=compare(raw.work.map(w=>w.visibility),round)
      raw.work.forEach((w,i)=>assert.deepEqual(w.visibility.frames[0].matrix,vis('audit'+(oldRound+i)+'/'+key+'-medium-hq').matrix))
      visibility.push({key,...info})
      for(const row of [raw,vis(pairs+'-reverse/'+key)]){
        for(const w of row.work)assert.deepEqual(w.clears,[{canvas:false,color:true,depth:true}])
      }
    }
    const release=checkMotion86(context,{trial:false,range:true,stableRange:true,round,revision:versions[1],visual:true,reverse:true,
      pairs:pairs+'/',shots:'audit'+round+'/',retry:pairs+'-reverse/',batches:['FEGDCLBKAHIJ']})
    const changes=frameChanges(context,versions,round)
    return {versions,classic:classic(context),history,repeated,sun,weather,trials,...studies,...extra,visibility,release,changes}
  }
  return {verify,verifyTrials}
}
