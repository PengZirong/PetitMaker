import {checkCanopy87,checkClose87} from './verify-canopy87.mjs'
import assert from 'node:assert/strict'
import {checkMotion86} from './verify-motion86.mjs'
const old='bf9a4602f89f4d5c1552e91e83e7203c5c4e3e01'
const probe='trials87/probes/'

import {camera,equal,checkSources87,checkRepeatSources,checkSun,checkWeather} from './verify-sources87.mjs'

export function verify87(context){
  const {vis,digests}=context
  function hash(stem){
    const value=digests.get('artifacts/visual-regression/'+stem+'.png')
    assert.match(value,/^[a-f0-9]{64}$/)
    return value
  }
  const versions=vis('audit-board87/J').evidence[0].versions
  assert.equal(versions[0],old)
  const revision=versions[1]
  const history=checkSources87(context,versions)
  const repeated=checkRepeatSources(context,versions)
  const sun=checkSun({...context,hash},versions,repeated)
  const detail={...context,hash}
  const lenses=checkClose87(detail,versions)
  // The six new views can see the upper ginkgo canopy. No street
  // surface should change with R87's isolated vegetation shading.
  for(const lens of lenses){
    const image=r=>context.rgba('artifacts/visual-regression/'+probe+'lens/'+r+'/'+lens.name+'-hq')
    const a=image(86),b=image(87)
    let count=0,last=-1,peak=0
    for(let y=0;y<720;y++)for(let x=0;x<1280;x++){
      const i=y*5121+1+4*x
      const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
      if(d){count++;last=y;peak=Math.max(peak,d)}
    }
    assert.equal(count>0,lens.changed)
    assert(last<80,lens.name+' changed below the tree line')
    lens.rgb={count,last,peak}
  }
  const weather=checkWeather(detail,versions)
  const canopy=checkCanopy87(detail,versions)
  assert.deepEqual(canopy.warnings,[])
  const water=checkSea(detail)
  const pilot=checkMotion86(context,{range:true,keys:'AFCI',batches:['AFCI'],
    pairs:probe+'range-timing/audit-pairs87/',shots:probe+'range/',
    revision:'af153f64928d3a2d646d7cb65c4edeae20598ae6',includeTrialPng:true})
  const marinePilot=checkMotion86(context,{range:true,unchanged:true,keys:'DKL',batches:['DKL'],
    pairs:probe+'marine-timing/audit-pairs87/',shots:probe+'marine/1/',
    retry:probe+'marine-timing/audit-pairs87-reverse/',reverse:true,
    revision:marine,includeTrialPng:true})
  const release=checkMotion86(context,{trial:false,range:true,revision,visual:true,reverse:true,
    pairs:'audit-pairs87/',shots:'audit87/',retry:'audit-pairs87-reverse/',batches:['FEGDCLBKAHIJ']})
  return {history,repeated,sun,lenses,weather,canopy,water,pilot,marinePilot,release}
}

const marine='518bb55177e84987edffb4eb9ffdf77f1a8f4c03'
export function checkSea({vis,hash}){
  const rows=[]
  const folder=probe+'marine/'
  for(const key of 'ADHKL'){
    for(const view of 'AD'.includes(key)?['medium','player']:['medium','focus','side']){
      const lens=key+'-'+view
      for(const mode of ['classic','hq']){
        const file=lens+'-'+mode
        const base=vis('audit86/'+file)
        const stems=[folder+'baseline/'+file,folder+'1/'+file]
        assert.equal(hash(stems[0]),hash(stems[1]),file)
        const frames=stems.map(s=>vis(s))
        assert.deepEqual(frames.map(f=>f.sha),[old,marine])
        for(const f of frames){
          equal(f,base,[...camera,'calls','triangles','lite','inventory','profile','trees','replacements'],file)
          assert.deepEqual(f.replacements,[])
        }
        if(mode==='classic')continue
        const [a,b]=frames.map(f=>f.freshWater)
        equal(a,b,['inventory','review','exercised','samples'],file)
        assert.deepEqual(a.review,a.exercised?[]:['No qualifying fresh draw; use only as a negative control'])
        for(const w of [a,b]){
          assert.deepEqual(w.errors,[])
          assert.equal(w.draws.length,a.draws.length)
          for(const draw of w.draws){
            if(['fall','frame'].includes(draw.kind))continue
            assert.equal(draw.stillSea,w===b&&draw.still)
            if(!draw.still)continue
            const program=w.programs.find(row=>row.id===draw.program)
            assert.deepEqual([draw.kind,program.fresh,program.coast,program.specialized],['marine',false,true,w===b])
            assert.deepEqual(program.flags,[1,1,1,1])
          }
        }
        for(const [j,row] of b.draws.entries()){
          const {stillSea,program,...common}=row
          equal(a.draws[j],common,Object.keys(common),lens+' draw '+j)
        }
        for(const k of ['still','stillPassing']){
          const specialized=k.replace('still','stillSea')
          assert.deepEqual(b.submitted[k],a.submitted[k])
          assert.deepEqual(b.submitted[specialized],a.submitted[k])
          assert.equal(a.submitted[specialized].calls,0)
        }
        rows.push({lens,submitted:b.submitted.still,passing:b.submitted.stillPassing,
          flow:[...new Set(b.programs.filter(p=>p.specialized).map(p=>p.flowLocation))]})
      }
    }
  }
  assert.equal(rows.find(r=>r.lens==='D-medium').passing.calls,6)
  return rows
}
