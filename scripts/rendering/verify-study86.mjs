import {checkCanopy86} from './verify-canopy86.mjs'
import assert from 'node:assert/strict'
import {checkMotion86} from './verify-motion86.mjs'
import {checkDepth86} from './verify-depth86.mjs'
import {checkFalls86} from './verify-falls86.mjs'

const old='733c96e7b2ab135281e914de7f10ffb82e4b0236'
const stock='e2a582f64681765fe6d34721b9de4ef37b0a43ae'
const probe='trials86/probes/'

function equal(a,b,fields,label){
  for(const field of fields){
    assert.notEqual(a[field],undefined,label+' missing '+field)
    assert.deepEqual(a[field],b[field],label+' '+field)
  }
}

function checkSources86({vis,surfaces},versions){
  const history={}
  for(const key of 'ABCDEFGHIJKL'){
    const board=vis('audit-board86/'+key)
    for(const row of board.evidence)assert.deepEqual(row.versions,versions)
    const records=[85,86].map((r,i)=>{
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
    const source=roads('audit85','classic',old)
    for(const [i,r] of [85,86].entries()){
      for(const mode of ['classic','hq']){
        assert.deepEqual(roads('audit'+r,mode,versions[i]),source,key+' R'+r+' '+mode)
        if(i===0||mode==='hq')assert.deepEqual(roads('audit-pairs86/R'+r,mode,versions[i]),source,key+' timing')
      }
    }
  }
  return history
}

const camera=['map','view','matrix','projection','time','objects','width','height','renderer']
function checkClose({vis,hash},versions){
  const lenses=[]
  for(const key of 'BEG'){
    const dir=probe+'lens/'
    const board=vis(dir+'boards/'+key)
    assert.deepEqual(board.evidence.map(row=>row.view),['detail86','oblique86'])
    for(const {view,versions:pair} of board.evidence){
      const name=key+'-'+view
      assert.deepEqual(pair,versions)
      const stem=(r,mode)=>dir+r+'/'+name+'-'+mode
      const original=vis(stem(51,'classic'))
      assert.deepEqual([original.map,original.view,original.mode,original.sha],[key,view,'classic',stock])
      const before=vis(stem(85,'hq'))
      const hashes=[hash(stem(51,'classic'))]
      for(const [i,r] of [85,86].entries()){
        const hq=vis(stem(r,'hq')),classic=vis(stem(r,'classic'))
        assert.equal(hash(stem(r,'classic')),hashes[0],name+' Classic')
        for(const f of [classic,hq]){
          equal(original,f,camera,name)
          assert.equal(f.sha,versions[i])
        }
        equal(before,hq,['inventory','profile','trees','triangles','calls'],name)
        assert.deepEqual([classic.mode,hq.mode,hq.lite,hq.profile.remodel,hq.replacements,hq.cut.identical],
          ['classic','hq',false,false,[],true])
        assert(hq.inventory.strict&&hq.inventory.strictNormals)
        hashes.push(hash(stem(r,'hq')))
      }
      lenses.push({name,hashes,changed:hashes[1]!==hashes[2]})
    }
  }
  return lenses
}

function checkWeather({vis,hash,rgba},versions){
  const dir=probe+'weather/'
  const stats=vis(dir+'stats')
  assert.deepEqual(stats.map(r=>r.mode),['night','sunset','snow','ungraded','hq'])
  for(const row of stats){
    const {mode}=row
    const frames=[85,86].map((r,i)=>{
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
    const rows=[85,86].map((r,i)=>{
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
  return [85,86].map((r,i)=>{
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

// A strip above E3 is visible in both original and lit captures. Establish
// its extent from the save, then sample its centre at the two actual poses.
function checkLanding({vis,read,rgba}){
  const save=read('twelve/E'),data=vis(probe+'stair')
  const stairs=save.objects.find(o=>o.id===data.stair)
  const {x,y,w,h}=data.rect
  assert.deepEqual([data.stair,stairs.catalogId,stairs.rotation,stairs.elevation],['E3','ramp-park-steps',0,1])
  assert.deepEqual([x,y,w,h],[stairs.x,stairs.y,...save.footprints[stairs.catalogId]])
  const stones=save.objects.filter(o=>o.catalogId==='path-cobblestone'&&o.elevation===stairs.elevation&&
    o.x>=x&&o.x<x+w&&o.y<y)
  const end=Math.max(...stones.map(o=>o.y+1))
  assert.deepEqual(stones.filter(o=>o.y+1===end).map(o=>o.id),data.tiles)
  assert.deepEqual([data.end,data.meshEnd,y-end,data.tiles.length],[end,end,.5,w])
  assert.equal(data.physical,data.top-data.meshEnd)
  assert(Math.abs(data.physical-.5)<.001)
  assert.deepEqual(Object.keys(data.lenses),['detail86','oblique86'])
  const result=[]
  for(const [lens,points] of Object.entries(data.lenses)){
    assert.equal(points.length,3)
    const colors=[51,85,86].map(r=>{
      const stem=probe+'lens/'+r+'/E-'+lens+'-'+(r===51?'classic':'hq')
      const {matrix:m,projection:p,width,height}=vis(stem)
      assert.deepEqual([width,height],[1280,720])
      const pixels=rgba('artifacts/visual-regression/'+stem)
      return points.map(([u,v],index)=>{
        const z=end+index*.5*data.physical
        const dot=i=>m[i]*(x+w/2-84.5-m[12])+m[i+1]*(stairs.elevation-m[13])+m[i+2]*(z-70-m[14])
        const a=dot(0),b=dot(4),c=dot(8),clip=i=>p[i]*a+p[i+4]*b+p[i+8]*c+p[i+12]
        assert(clip(3)>0&&Math.abs((1+clip(0)/clip(3))*width/2-u)<1e-6)
        assert(Math.abs((1-clip(1)/clip(3))*height/2-v)<1e-6)
        const i=Math.floor(v)*(4*width+1)+1+4*Math.floor(u)
        return Array.from(pixels.subarray(i,i+3))
      })
    })
    assert.deepEqual(colors[0][1],[167,207,106])
    assert.deepEqual(colors[1],colors[2])
    result.push({lens,points,colors})
  }
  return {physical:data.physical,result}
}

export function verify86(context){
  const {vis,digests}=context
  function hash(stem){
    const value=digests.get('artifacts/visual-regression/'+stem+'.png')
    assert.match(value,/^[a-f0-9]{64}$/)
    return value
  }
  const versions=vis('audit-board86/J').evidence[0].versions
  assert.equal(versions[0],old)
  const revision=versions[1]
  const history=checkSources86(context,versions)
  const repeated=checkRepeatSources(context,versions)
  const sun=checkSun({...context,hash},versions,repeated)
  const lenses=checkClose({vis,hash},versions)
  const weather=checkWeather({...context,hash},versions)
  const landing=checkLanding(context)
  const depth=checkDepth86(context),falls=checkFalls86(context)
  assert.equal(depth.versions[2],revision)
  assert.equal(falls.sha.hq86,revision)
  const canopy=checkCanopy86(context,versions)
  const trial=checkMotion86(context)
  const release=checkMotion86(context,{trial:false,revision,visual:true,reverse:true,batches:['FEGDCLBKAHIJ']})
  return {history,repeated,sun,landing,lenses,weather,depth,falls,canopy,trial,release}
}
