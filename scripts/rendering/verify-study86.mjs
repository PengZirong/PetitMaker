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
  const lenses=checkClose({vis,hash},versions)
  const weather=checkWeather({...context,hash},versions)
  const depth=checkDepth86(context),falls=checkFalls86(context)
  assert.equal(depth.versions[2],revision)
  assert.equal(falls.sha.hq86,revision)
  const canopy=checkCanopy86(context,versions)
  const trial=checkMotion86(context)
  const release=checkMotion86(context,{trial:false,revision,visual:true,reverse:true,batches:['FEGDCLBKAHIJ']})
  return {history,lenses,weather,depth,falls,canopy,trial,release}
}
