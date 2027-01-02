import {frameChanges} from './verify-pixels.mjs'
import assert from 'node:assert/strict'
import {checkSources87,checkRepeatSources,checkSun,checkWeather,equal} from './verify-sources87.mjs'
import {checkMotion86} from './verify-motion86.mjs'
import {compare} from './verify-visibility88.mjs'
import {verifySubject88} from './verify-subject88.mjs'
import {checkLeaves88} from './verify-leaves88.mjs'

const previous='371dedf9f50b8a67626f240506c228695d1d95dd'
const clear=canvas=>({canvas,color:true,depth:true})
function checkClear({vis,hash}){
  const trial=[]
  for(const inverted of [false,true]){
    const base='trials88/probes/present/audit-pairs88'+(inverted?'-reverse':'')+'/'
    for(const [slot,key] of [...'DCF'].entries()){
      const a=vis(base+key)
      const shot=key+'-medium-hq'
      const b=vis(base+shot),old=vis('audit87/'+shot)
      assert.deepEqual(a.sha,[previous,b.sha])
      assert.equal(b.sha.slice(0,8),'c6c9af40')
      assert.equal(old.sha,previous)
      equal(b,old,['map','view','mode','objects','trees','calls','triangles','renderer','matrix','projection','width','height','time','profile','replacements'],shot)
      assert.equal(hash(base+shot),hash('audit87/'+shot))
      assert.deepEqual(a.rounds,[87,88])
      assert.deepEqual(a.launch,inverted?[88,87]:a.rounds)
      assert.deepEqual(a.order,Array.from({length:4},(_,i)=>(i+slot+Number(inverted))%2?[88,87]:[87,88]).flat())
      const bindings=vis(base+key+'-bindings')
      const medians=a.series.map((samples,i)=>{
        const w=a.work[i]
        assert.deepEqual(bindings.hq[i].work,w)
        assert.deepEqual(bindings.hq[i].bindings,bindings.stockPaint)
        assert.deepEqual(a.materials[i].changes,[])
        assert.deepEqual([w.identical,w.draws,w.triangles,w.uploadBytes,w.textureWrites],[true,b.calls+1,b.triangles,0,0])
        assert.deepEqual(w.clears,i?[clear(false)]:[clear(false),clear(true)])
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
      assert.deepEqual(a.comparisons,[{from:87,to:88,changePct:delta,wins}])
      trial.push({key,inverted,medians,delta,wins})
    }
  }
  return trial
}
export function verify88(context){
  const {vis,digests}=context
  const hash=stem=>{
    const value=digests.get('artifacts/visual-regression/'+stem+'.png')
    assert.match(value,/^[a-f0-9]{64}$/)
    return value
  }
  const versions=vis('audit-board88/J').evidence[0].versions
  assert.equal(versions[0],previous)
  const detail={...context,hash}
  const history=checkSources87(context,versions,88)
  const repeated=checkRepeatSources(context,versions,88)
  const sun=checkSun(detail,versions,repeated,88)
  const weather=checkWeather(detail,versions,88)
  const leaves=checkLeaves88(context,versions)
  const subject=verifySubject88(context,versions)
  const canvas=checkClear(detail)
  const visibility=[]
  for(const key of 'ABCDEFGHIJKL'){
    const raw=vis('audit-pairs88/'+key)
    const {work}=raw
    const info=compare(work.map(w=>w.visibility))
    work.forEach((w,i)=>assert.deepEqual(w.visibility.frames[0].matrix,vis('audit'+(87+i)+'/'+key+'-medium-hq').matrix))
    visibility.push({key,...info})
    for(const batch of [raw,vis('audit-pairs88-reverse/'+key)]){
      assert.deepEqual(batch.work[0].clears,[clear(false),clear(true)])
      assert.deepEqual(batch.work[1].clears,[clear(false)])
    }
  }
  const release=checkMotion86(context,{trial:false,range:true,stableRange:true,revision:versions[1],visual:true,reverse:true,
    pairs:'audit-pairs88/',shots:'audit88/',retry:'audit-pairs88-reverse/',batches:['FEGDCLBKAHIJ']})
  const changes=frameChanges(context,versions,88)
  return {versions,history,repeated,sun,weather,leaves,subject,canvas,visibility,release,changes}
}
