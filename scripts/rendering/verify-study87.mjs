import {checkCanopy87,checkClose87} from './verify-canopy87.mjs'
import assert from 'node:assert/strict'
import {checkMotion86} from './verify-motion86.mjs'
const old='bf9a4602f89f4d5c1552e91e83e7203c5c4e3e01'
const probe='trials87/probes/'

function equal(a,b,fields,label){
  for(const field of fields){
    assert.notEqual(a[field],undefined,label+' missing '+field)
    assert.deepEqual(a[field],b[field],label+' '+field)
  }
}

function checkSources87({vis,surfaces},versions){
  const history={}
  for(const key of 'ABCDEFGHIJKL'){
    const board=vis('audit-board87/'+key)
    for(const row of board.evidence)assert.deepEqual(row.versions,versions)
    const records=[86,87].map((r,i)=>{
      const rec=vis('trials'+r+'/source/'+key+'-sources')
      assert.equal(rec.sha,versions[i])
      return surfaces(r,key,versions[i].slice(0,8),rec)
    })
    assert.deepEqual(records[1],records[0],key+' source stages')
    history[key]=records[1]
    function roads(dir,mode,sha){
      const f=vis(dir+'/'+key+'-medium-'+mode+'-roads')
      assert.deepEqual([f.map,f.view,f.mode,f.sha,f.errors],[key,'medium',mode,sha,[]])
      return f.roads.map(({id,sha256,triangles,footprint})=>({id,sha256,triangles,footprint}))
        .sort((a,b)=>a.id.localeCompare(b.id))
    }
    const source=roads('audit86','classic',old)
    for(const [i,r] of [86,87].entries()){
      for(const mode of ['classic','hq']){
        assert.deepEqual(roads('audit'+r,mode,versions[i]),source,key+' R'+r+' '+mode)
        if(i===0||mode==='hq')assert.deepEqual(roads('audit-pairs87/R'+r,mode,versions[i]),source,key+' timing')
      }
    }
  }
  return history
}

const camera=['map','view','matrix','projection','time','objects','width','height','renderer']
function checkWeather({vis,hash,rgba},versions){
  const dir=probe+'weather/'
  const stats=vis(dir+'stats')
  assert.deepEqual(stats.map(r=>r.mode),['night','sunset','snow','ungraded','hq'])
  for(const row of stats){
    const {mode}=row
    const frames=[86,87].map((r,i)=>{
      const stem=dir+r+'/J-focus-'+mode
      const f=vis(stem),ref=vis('audit'+r+'/J-focus-hq')
      equal(f,ref,[...camera,'trees','calls','lite'],'J '+mode)
      assert.deepEqual([f.sha,f.mode,f.replacements,f.cut.identical],[versions[i],mode,[],true])
      assert.equal(f.triangles,ref.triangles-(mode==='night'?8:0))
      assert.deepEqual(f.profile,{...ref.profile,grade:mode!=='ungraded',environment:['ungraded','hq'].includes(mode)?'day':mode})
      assert.equal(hash(stem),row.hashes[i])
      if(mode==='hq')assert.equal(hash(stem),hash('audit'+r+'/J-focus-hq'))
      return rgba('artifacts/visual-regression/'+stem)
    })
    const [a,b]=frames
    const boxes={total:[0,0,1280,720],door:[880,105,998,166],counter:[884,308,944,353],
      sign:[490,292,550,311],garden:[360,606,791,677],cross:[120,424,950,489],junction:[480,535,715,687]}
    for(const [field,[x0,y0,x1,y1]] of Object.entries(boxes)){
      let changed=0
      for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
        const p=y*5121+1+x*4
        if(a[p]!==b[p]||a[p+1]!==b[p+1]||a[p+2]!==b[p+2])changed++
      }
      assert.equal(changed,row[field],mode+' '+field)
      if(field!=='total')assert.equal(changed,0,mode+' protected '+field)
    }
  }
  return stats
}

// The first readback and the repeat are separate capture protocols. A second
// paused draw can populate the sun tile texture even when no asset changes.
function checkRepeatSources({vis,surfaces},versions){
  const records=[]
  const flagged=vis(probe+'warmed/86/summary')
  const original=vis('trials86/source/summary')
  assert.deepEqual(flagged.map(row=>row.key),[...'ABCDEFGHIJKL'])
  for(const key of 'ABCDEFGHIJKL'){
    const rows=[86,87].map((r,i)=>{
      const path=probe+'warmed/'+r+'/'+key
      const capture=vis(path+'-medium-hq'),base=vis('audit'+r+'/'+key+'-medium-hq')
      const warm=vis(path+'-sources'),initial=vis('trials'+r+'/source/'+key+'-sources')
      equal(capture,base,[...camera,'sha','trees','profile','replacements','calls','triangles'],path)
      assert.deepEqual([capture.cut.identical,warm.sha],[true,versions[i]])
      const first=surfaces(r,key,versions[i].slice(0,8),initial)
      const repeat=surfaces(r,key,versions[i].slice(0,8),warm)
      const count=phase=>Object.entries(phase.materials).filter(([,m])=>m.uniforms.uSunTiles)
      assert.equal(count(initial.surfaces[2]).length,0)
      for(const [j,s] of warm.surfaces.entries()){
        assert.deepEqual(s.errors,[])
        if(j!==2){
          assert.deepEqual(count(s),[])
          assert.deepEqual(s.review,[])
          assert(!Object.values(s.textures).some(t=>t.image==='render target'&&t.sha256===tileDigest))
          if(j<2)assert.equal(repeat[j],first[j])
        }
      }
      const hq=warm.surfaces[2],refs=count(hq)
      assert(refs.length>0)
      const ids=new Set(refs.map(([,m])=>m.uniforms.uSunTiles))
      assert.equal(ids.size,1)
      const [id]=ids,texture=hq.textures[id]
      assert.deepEqual([texture.image,texture.sha256,texture.type,texture.format,texture.generateMipmaps],
        ['render target',tileDigest,1015,1023,false])
      for(const m of Object.values(hq.materials)){
        assert(!Object.values(m.slots).includes(id))
        for(const [name,ref] of Object.entries(m.uniforms))if(ref===id)assert.equal(name,'uSunTiles')
      }
      const reviews=[...initial.surfaces[2].review,...refs.map(([id])=>id+': check cached uniform uSunTiles')]
      assert.deepEqual([...hq.review].sort(),reviews.sort())
      if(r===86){
        // Preserve the first failed review and account for each flag.
        const row=flagged.find(x=>x.key===key)
        assert.deepEqual([row.sha,row.identical,row.phases],[warm.sha,true,warm.surfaces.map(s=>s.summary)])
        assert.deepEqual(row.resolved,original.find(x=>x.key===key).resolved)
        assert.deepEqual([...row.extra].sort(),refs.map(([id])=>id+': check cached uniform uSunTiles').sort())
      }
      return {key,repeat,bindings:refs.length}
    })
    assert.deepEqual(rows[0],rows[1],key+' repeated capture')
    records.push(rows[1])
  }
  const bindings=records.reduce((sum,x)=>sum+x.bindings,0)
  assert.equal(bindings,206)
  return {records,bindings}
}
const tileDigest='f822e9a884804f18ed399c515bd7e42c53972a96fb1b713d71cbfe2f6d4e0138'

function checkSun({vis,surfaces,hash},versions,repeat){
  return [86,87].map((r,i)=>{
    const prefix=probe+'sun/'+r+'/J'
    const {sha,map,tiles,released}=vis(prefix+'-tiles')
    assert.deepEqual([sha,map,tiles.phase,tiles.errors],[versions[i],'J','hq',[]])
    assert.deepEqual([released.phase,released.errors,released.detached,released.deleted,released.released],
      ['restored',[],true,true,true])
    assert.deepEqual(surfaces(r,'J',sha.slice(0,8),vis(prefix+'-sources')),
      repeat.records.find(p=>p.key==='J').repeat)
    assert.equal(hash(prefix+'-medium-hq'),hash('audit'+r+'/J-medium-hq'))
    assert.equal(hash(prefix+'-medium-classic'),hash('audit51/J-medium-classic'))
    const {stages,depth}=tiles
    assert(depth.outside===0&&depth.lanes>0&&depth.maximum>depth.minimum&&depth.maxAbs<=2**-22)
    assert.deepEqual(stages.map(s=>s.name),['stable','rebake','reuse'])
    for(const [j,row] of stages.entries()){
      const ready=j!==1
      equal(stages[0],row,['calls','triangles','rgba','shadow','ordered','linkedMaterials'],prefix)
      assert.deepEqual([row.ready,row.decodes,row.casters>0],[ready,Number(j===2),!ready])
      assert(row.linked>0&&row.receivers>0&&row.programs.length>0)
      for(const p of row.programs)assert.deepEqual([p.active,p.bound,p.source],[ready,ready,true])
      if(ready)assert.equal(row.tiles,stages[0].tiles)
    }
    return {r,depth,receivers:stages[0].receivers,stable:stages[0].rgba,released}
  })
}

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
