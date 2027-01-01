// Run in an extracted single-round archive, no browser or npm dependencies.
// This checks archived measurements, not whether a fresh machine is as fast.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {inflateSync} from 'node:zlib'
import {readFileSync,existsSync} from 'node:fs'
import {resolve,join,relative} from 'node:path'

const n=Number(process.argv[2])
assert(Number.isInteger(n)&&n>=76,'Expected a round number, e.g. 77')
const root=resolve(process.argv[3]||'.')
const lines=readFileSync(join(root,'artifacts/PetitMaker-R'+n+'-data.sha256'),'utf8').trimEnd().split('\n')
const digests=new Map()
for(const line of lines){
  const [,expected,path]=/^([0-9a-f]{64})  (.+)$/.exec(line)??[]
  assert(path&&path.startsWith('artifacts/')&&relative(root,resolve(root,path))===path&&!digests.has(path),line)
  digests.set(path,expected)
  assert.equal(createHash('sha256').update(readFileSync(join(root,path))).digest('hex'),expected,path)
}
function read(path){
  const file='artifacts/'+path+'.json'
  assert(digests.has(file),file+' not in manifest')
  return JSON.parse(readFileSync(join(root,file)))
}
const vis=name=>read('visual-regression/'+name)
// Re-read the captured bindings. Compare the original attributes individually:
// a tree may carry additional vertex streams for wind and light in HQ.
const assets={groups:0,treeStreams:0,lightingBindings:0,roadBatches:0,cells:0,swapTests:0}
function checkSources(row,sha,lookup=vis,tally=assets){
  const {key,audit}=row
  const dir='trials'+n+'/source/'
  const {surfaces,identical,sha:sourceSha}=lookup(dir+key+'-sources')
  assert(identical&&sourceSha===sha)
  assert.deepEqual(surfaces.map(s=>s.phase),['baseline','classic','hq','restored'])
  const [base,classic,hq,restored]=surfaces
  assert.deepEqual(classic.models,base.models)
  assert.deepEqual(restored.models,base.models)
  assert.deepEqual(Object.keys(hq.models).sort(),Object.keys(base.models).sort())
  for(const phase of surfaces)assert.deepEqual(phase.errors,[])
  assert.deepEqual(surfaces.flatMap(s=>s.review).sort(),audit.surfaces.resolved.map(r=>r.note).sort())
  const treeExtras=['aCrownAxis','aFlex','aLeafPaint','aTreeLight']
  for(const [id,m] of Object.entries(base.models)){
    const label=key+' '+id
    assert.equal(m.geometry,m.source,label)
    const stock=base.geometries[m.source]
    for(const frame of [classic,hq,restored]){
      const binding=frame.models[id]
      assert.equal(binding.source,m.source,label)
      const geom=frame.geometries[binding.geometry]
      if(binding.geometry!==m.geometry){
        assert(frame===hq&&id.startsWith('m:tree-'),label)
        assert.deepEqual(geom.groups,stock.groups,label)
        assert.deepEqual(geom.range,stock.range,label)
        for(const [name,attr] of Object.entries(stock.attributes)){
          assert.deepEqual(geom.attributes[name],attr,label+' '+name)
        }
        const extra=Object.keys(geom.attributes).filter(name=>!Object.hasOwn(stock.attributes,name))
        assert(extra.every(name=>treeExtras.includes(name)),label+' '+extra)
        tally.treeStreams++
      }else assert.deepEqual(geom,stock,label)
      assert.equal(binding.materials.length,m.materials.length,label)
      for(const [i,uuid] of binding.materials.entries()){
        const orig=base.materials[m.materials[i]],lit=frame.materials[uuid]
        assert.deepEqual(lit.surface,orig.surface,label)
        assert.deepEqual(lit.slots,orig.slots,label)
        for(const tex of Object.values(orig.slots)){
          if(tex)assert.deepEqual(frame.textures[tex],base.textures[tex],label)
        }
        if(uuid!==m.materials[i])tally.lightingBindings++
      }
    }
    tally.groups++
  }
  const roads=mode=>{
    const capture=lookup('audit'+n+'/'+key+'-medium-'+mode+'-roads')
    assert.deepEqual([capture.map,capture.mode,capture.sha,capture.errors],[key,mode,sha,[]])
    return capture.roads.map(({id,sha256,triangles,footprint})=>({id,sha256,triangles,footprint}))
      .sort((a,b)=>a.id.localeCompare(b.id))
  }
  const originals=roads('classic')
  assert.deepEqual(roads('hq'),originals,key+' paving')
  assert.equal(originals.length===0,key==='D')
  tally.roadBatches+=originals.length
  const margin=lookup(dir+'margin').results.find(r=>r.key===key)
  assert.deepEqual(margin,audit.margin)
  assert.equal(margin.sha,sha)
  assert.equal(margin.capture,digests.get('artifacts/visual-regression/'+dir+key+'-sources.json'))
  assert.equal(margin.save,digests.get('artifacts/twelve/'+key+'.json'))
  assert.equal(margin.total,margin.width*margin.height)
  assert.equal(Object.values(margin.coverage).reduce((a,b)=>a+b,0),margin.total)
  assert.deepEqual(margin.passes.map(p=>p.phases),[['baseline','classic','restored'],['hq']])
  for(const p of margin.passes){
    assert.deepEqual([p.cells,p.wrong,p.errors,p.control.rejected],[margin.total,0,[],2])
    assert.equal(Object.values(p.faces).reduce((a,b)=>a+b,0),p.triangles)
    assert.equal(Object.values(p.corners).reduce((a,b)=>a+b,0),3*p.triangles)
    tally.swapTests++
  }
  tally.cells+=margin.total
}

// Deliberately corrupt one binding at a time, in memory only. Use the
// production checker itself, not a separate test for the same condition.
// Keep geometry counts, object IDs, frame stamps and source digests intact.
function challengeBindings(row,sha){
  const key=row.key,sourcePath='trials'+n+'/source/'+key+'-sources'
  const path='audit'+n+'/'+key+'-medium-hq-roads'
  const cache=new Map()
  const lookup=name=>{
    if(!cache.has(name))cache.set(name,vis(name))
    return cache.get(name)
  }
  function validate(){
    checkSources(row,sha,lookup,{treeStreams:0,lightingBindings:0,groups:0,roadBatches:0,cells:0,swapTests:0})
  }
  validate()
  const source=lookup(sourcePath),[, ,lit,restored]=source.surfaces
  const entries=Object.entries(lit.models)
  const [id,model]=entries.find(([name])=>name.startsWith('m:building-'))??entries[0]
  const other=entries.find(([,m])=>m.geometry!==model.geometry)[1]
  const material=lit.materials[model.materials[0]]
  const rejected=[]
  function challenge(record,field,replacement,reason){
    const saved=record[field]
    assert.notDeepEqual(saved,replacement)
    try{
      record[field]=replacement
      assert.throws(validate,{code:'ERR_ASSERTION'},key+' accepted '+reason)
      rejected.push(reason)
    }finally{
      record[field]=saved
    }
  }
  challenge(model,'geometry',other.geometry,'geometry')
  challenge(material.surface.color,0,material.surface.color[0]===0?1:0,'base color')
  const texture=Object.keys(lit.textures).find(uuid=>uuid!==material.slots.map)
  assert(texture)
  challenge(material.slots,'map',texture,'texture slot')
  challenge(restored.models[id],'geometry',other.geometry,'restore')
  const flip=hash=>{
    assert.match(hash,/^[0-9a-f]{64}$/)
    return (hash[0]==='a'?'b':'a')+hash.slice(1)
  }
  // Try real paving from a different surface. This also tests the plain
  // untextured batch where adding a map at all is the defect.
  const paving=['C','J'].map(k=>lookup('audit'+n+'/'+k+'-medium-hq-roads').roads[0].sha256)
  assert(paving.every(hash=>/^[a-f0-9]{64}$/.test(hash))&&paving[0]!==paving[1])
  for(const road of lookup(path).roads){
    challenge(road,'sha256',paving.find(hash=>hash!==road.sha256),road.id+' pixels')
    const attr=road.footprint.attributes
    challenge(attr,'uv',flip(attr.uv),road.id+' UV')
  }
  validate()
  return {key,id,rejected}
}

// Cross-check independent 720p and native 1080p comparisons. The HD
// manifest uses R51 for Classic and the current captures for HQ.
function checkSamples(review){
  const report=vis('trials'+n+'/blades')
  const hd=read('catalog-audit/native-R'+n)
  const hashes=read('catalog-audit/capture-hashes-R'+n)
  assert.deepEqual(report.sets.map(r=>r.height),[720,1080])
  const totals=[]
  for(const set of report.sets){
    const seen=new Set()
    const total={height:set.height,pixels:0,changed:0,newNear:0,removedNear:0}
    for(const r of set.rows){
      assert(!seen.has(r.lens))
      seen.add(r.lens)
      assert.equal(r.classic.alpha+r.classic.changed,0)
      assert.equal(r.layers.classic51.pngSha256,r.layers['classic'+n].pngSha256)
      for(const [label,layer] of Object.entries(r.layers)){
        const round=Number(label.slice(-2)),mode=label.slice(0,-2)
        const name=r.lens+'-'+mode
        if(set.height===720){
          const h=hashes.find(x=>x.name===name+'.png')
          assert.equal(layer.pngSha256,round===51?h.original.digest:round===n-1?h.previous:h.current)
        }else if(label!=='classic'+n){
          const h=hd.find(x=>x.round===round&&x.map+'-'+x.view+'-'+x.mode===name)
          assert.equal(layer.pngSha256,h.digest)
        }
        assert.equal(layer.sha,report.versions[round])
      }
      assert.equal(r.hq.pixels,set.height*set.width)
      if(n>=82){
        const [key,view]=r.lens.split('-')
        const row=review.list.find(x=>x.key===key)
        const measured=row.audit.nativeComparison.find(x=>x.view===view)
        const {pixels,changed,peak}=r.hq
        assert.deepEqual(measured.stats[set.height===720?0:1],{pixels,changed,peak})
        assert.equal(changed===0,peak===0)
      }
      for(const k of ['pixels','changed','newNear','removedNear'])total[k]+=r.hq[k]
      assert.equal(r.hq.newNear-r.hq.removedNear,r.layers['hq'+n].near-r.layers['hq'+(n-1)].near)
    }
    assert.equal(seen.size,32)
    for(const k of ['pixels','changed','newNear','removedNear'])assert.equal(total[k],set.pairs.hq[k])
    totals.push(total)
  }
  if(n!==78)return totals
  const light=vis('trials78/facades')
  assert.equal(light.shots.length,9)
  for(const s of light.shots)assert.equal(digests.get(s.path+'.png'),s.hash)
  assert.equal(light.samples.length,21)
  assert(light.samples.filter(x=>x.control).every(x=>x.controlDelta===0&&x.rolledBack===x.different))
  return totals
}

// Compare the actual lifecycle of the derived shadow target, including
// allocations after a Classic round trip. A texture allocation on first
// reuse is a real cost and stays visible in the original discrepancy log.
function checkFrozenSun(){
  const path='trials78/solar/'
  const cfg=vis(path+'config')
  assert.deepEqual(cfg.versions.map(v=>v.rev.slice(0,8)),['4659796f','b39d1495'])
  assert.deepEqual([cfg.maps,cfg.pairs],['HC',8])
  const prefix='artifacts/visual-regression/'+path
  assert.equal(cfg.scriptHash,digests.get(prefix+'ab.mjs'))
  assert(digests.has(prefix+'frames.ndjson'))
  const raw=readFileSync(join(root,prefix+'frames.ndjson'),'utf8').trimEnd().split('\n').map(x=>JSON.parse(x))
  assert.equal(raw.length,124)
  const outputs=[]
  const timed=['classic','bake','reuse',...Array.from({length:8},(_,j)=>'steady'+j),'recast','reuse2','steadyAfter','restore','backBake','backReuse','backStable','classicEnd']
  const observed=timed.filter(s=>!/^steady[1-9]/.test(s))
  for(const [offset,key] of [...cfg.maps].entries()){
    const run=vis(path+key)
    const frames=raw.filter(f=>f.map===key)
    assert.deepEqual(frames,run.rows)
    assert.equal(frames.length,(timed.length+observed.length)*2)
    const differences=[]
    for(const [a,seq] of [timed,observed].entries()){
      const rows=frames.filter(f=>f.audit===Boolean(a))
      for(const [j,phase] of seq.entries()){
        const pair=rows.slice(2*j,2*j+2)
        assert.deepEqual(pair.map(x=>x.i),(offset+j+a)%2?[1,0]:[0,1])
        const classic=['classic','restore','classicEnd'].includes(phase)
        const dirty=['bake','recast','backBake'].includes(phase)
        const derived=['reuse','reuse2','backReuse'].includes(phase)
        const mode=classic?'classic':'hq'
        const shot='audit77/'+key+'-medium-'+mode
        const stock=vis(shot)
        const ms=[]
        for(const f of pair){
          assert.equal(f.phase,phase)
          assert.equal(f.sha,cfg.versions[f.i].rev)
          assert.equal(f.pngHash,digests.get('artifacts/visual-regression/'+shot+'.png'))
          for(const field of ['matrix','projection','calls','triangles'])assert.deepEqual(f[field],stock[field])
          assert.deepEqual([f.after.time,f.after.active,f.after.ready,f.after.dirty],[2,!classic,!!f.i&&!classic&&!dirty,false])
          if(classic)assert.equal(f.after.derived,null)
          if(!a){
            assert(f.ms>0&&Math.abs(f.ms-f.submitMs-f.readMs)<1e-6)
            ms[f.i]=f.ms
            continue
          }
          const w=f.work
          assert.deepEqual(w.errors,[])
          assert.equal(w.draws.decode,Number(!!f.i&&derived))
          assert.equal(w.decodeStatus.length,w.draws.decode)
          assert(w.decodeStatus.every(t=>t.ok&&t.width===2048&&t.height===2048))
          if(!classic)assert.equal(w.draws.shadow>0,dirty)
          if(!classic&&!dirty&&!derived)assert.deepEqual([w.uploads,w.textureWrites,w.storage.length],[0,0,0])
        }
        if(!a)assert.deepEqual(ms,run.phases[phase])
        else{
          const [base,next]=pair.slice().sort((x,y)=>x.i-y.i)
          for(const prop of ['uploads','uploadBytes','blits'])assert.deepEqual(base.work[prop],next.work[prop])
          if(base.work.textureWrites!==next.work.textureWrites){
            assert(['reuse','backReuse'].includes(phase))
            assert.equal(next.work.textureWrites,base.work.textureWrites+1)
            differences.push(key+' '+phase+' textureWrites')
          }
        }
      }
    }
    assert.deepEqual(run.issues,differences)
    const steady=[0,1].map(i=>Array.from({length:8},(_,j)=>run.phases['steady'+j][i]))
    assert.deepEqual(steady,run.stable)
    const medians=steady.map(xs=>{const v=xs.slice().sort((a,b)=>a-b);return (v[3]+v[4])/2})
    assert.deepEqual(medians,run.medians)
    const sum=phases=>[0,1].map(i=>phases.reduce((t,p)=>t+run.phases[p][i],0))
    assert.deepEqual(sum(timed.slice(1,11)),run.firstSessionMs)
    assert.deepEqual(sum(timed.slice(11,14)),run.recastCycleMs)
    assert.equal(steady[1].filter((v,i)=>v<steady[0][i]).length,run.wins)
    assert.equal(100*(medians[1]/medians[0]-1),run.deltaPct)
    outputs.push({key,medians,delta:run.deltaPct,wins:run.wins,firstSession:run.firstSessionMs,recast:run.recastCycleMs,differences})
  }
  return outputs
}

// R79 preserves failed controls alongside the corrected runs. Recompute
// the wider extrema and the paired medians without a renderer or npm.
function checkVariants(){
  const dir='trials79/', trial=dir+'control/'
  const summary={}
  const sha=path=>digests.get('artifacts/visual-regression/'+path)
  const median=xs=>{
    const values=xs.slice().sort((a,b)=>a-b)
    assert.equal(values.length,8)
    assert(values.every(v=>v>0&&Number.isFinite(v)))
    return (values[3]+values[4])/2
  }
  const trials={}
  for(const [type,selection,variant] of [['slab','BAEK','stable'],['perf','CGHK','tree']]){
    const base=trial+type+'-pairs/'
    const rows=[]
    for(const [index,key] of [...selection].entries()){
      const p=vis(base+key), id=key+'-medium-hq'
      const a=vis('audit78/'+id), b=vis(trial+variant+'/'+id)
      assert.equal(p.key,key)
      assert.deepEqual(p.sha,[a.sha,b.sha])
      assert.deepEqual(p.launch,[78,79])
      assert.deepEqual(p.rounds,[78,79])
      assert.deepEqual(p.calls,[a.calls,a.calls])
      assert.deepEqual(p.triangles,[a.triangles,a.triangles])
      for(const field of ['matrix','projection','time','calls','triangles','objects','profile','replacements'])assert.deepEqual(a[field],b[field])
      assert.deepEqual(p.order,Array.from({length:8},(_,i)=>(i+index)%2?[79,78]:[78,79]).flat())
      assert.deepEqual(p.medians,p.series.map(median))
      assert.equal(p.classic.median,median(p.classic.times))
      assert(p.materials.every(m=>m.changes.length===0))
      assert(p.work.every(w=>w.identical&&w.draws===w.calls+1))
      const [x,y]=p.medians,delta=100*(y/x-1)
      const wins=p.series[1].filter((t,i)=>t<p.series[0][i]).length
      assert.equal(p.comparisons[0].wins,wins)
      assert.equal(p.comparisons[0].changePct,delta)
      if(type==='slab'){
        const original=vis(trial+'slab/'+id)
        const old=original.slab,current=b.slab
        assert.deepEqual([current.changed,current.maxError,b.inland.changed],[0,0,0])
        assert.equal(new Set(Object.values(current.rgba)).size,1)
        assert.equal(current.rgba.ordinary,old.rgba.ordinary)
        assert.equal(old.changed,'AE'.includes(key)?1:0)
        if(old.changed){
          const control=vis(trial+'order/'+id)
          assert.deepEqual(control.slab.rgba,old.rgba)
          assert.equal(control.sort.changed,1)
          assert.equal(old.maxError,12)
        }
      }
      rows.push({key,delta,wins})
    }
    trials[type]=rows
  }
  const river=vis(dir+'river/river')
  assert.deepEqual(river.scenes.map(s=>s.lens),['F-side','K-focus'])
  for(const {lens,shots} of river.scenes){
    assert.deepEqual(shots.map(s=>s.round),[51,77,78,79])
    for(const shot of shots){
      const stem='audit'+shot.round+'/'+lens+'-'+shot.mode
      assert.equal(shot.pngSha256,sha(stem+'.png'))
      assert.equal(shot.jsonSha256,sha(stem+'.json'))
      assert(shot.inventory)
      assert.equal(shot.sha,vis(stem).sha)
      const m=shot.metrics
      const lists=lens==='F-side'?['bedScan','lipScan','wide','undershoot']:['narrow','wide']
      for(const name of lists){
        const {count,mean,peak,samples}=m[name]
        assert.equal(count,lens==='F-side'?76:name==='wide'?95:10)
        assert.equal(count,samples.length)
        assert.equal(mean,samples.reduce((sum,s)=>sum+s.delta,0)/count)
        assert.deepEqual(peak,samples.reduce((a,b)=>b.delta>a.delta?b:a))
      }
    }
    summary[lens]=shots.slice(-2).map(s=>s.metrics.wide.mean)
  }
  const light=vis(dir+'mixed/mixed')
  assert(light.summary.strict&&!light.summary.self)
  assert.equal(light.shots.length,9)
  for(const shot of light.shots){
    assert.equal(shot.hash,digests.get(shot.path+'.png'))
    assert.equal(shot.metadataHash,digests.get(shot.path+'.json'))
  }
  assert.equal(light.samples.length,15)
  const failures=[]
  for(const {checks,lens,label,gain,stats} of light.samples){
    assert.equal(gain,stats[2].mean-stats[1].mean)
    for(const [rule,ok] of Object.entries(checks))if(!ok)failures.push({lens,label,rule})
  }
  assert.deepEqual(failures,light.summary.failures)
  assert.equal(light.summary.criteriaMet,!failures.length)
  const basket={}
  for(const mode of ['classic','hq']){
    const batch=vis(dir+'basket/E-'+mode+'-batches')
    assert(batch.blit&&batch.necessary&&batch.sufficient)
    assert.equal(batch.rows[batch.suspect].key,'m:greenery-colorful-daisy-box')
    assert.deepEqual(batch.primitive,{zeroBased:862,only:true})
    for(const {name,points,bad} of batch.frames){
      const count=/^triangles-0-(\d+)$/.exec(name)
      const expected=count?Number(count[1])>862:!['before','omit'].includes(name)
      assert.equal(bad,expected,name)
      if(expected)assert.deepEqual(points[0].slice(0,3),[-32752,-32752,-32752])
      else assert(points[0].slice(0,3).every(v=>v>0))
    }
    assert.deepEqual(batch.frames.at(-1).points,batch.frames[0].points)
    basket[mode]={draw:batch.suspect,primitive:batch.primitive.zeroBased}
  }
  const {regions,sources}=vis(dir+'bridge')
  for(const {path,png} of sources)assert.equal(sha(path+'.png'),png)
  for(const r of Object.values(regions)){
    assert.equal(r.light+r.water,r.full)
    assert.deepEqual([r.both,r.unexplained],[0,0])
  }
  assert(regions.deck.light>0&&regions.deck.water===0)
  assert(regions.jets.water>0&&regions.jets.light===0)
  const stone=vis(dir+'stone')
  assert.deepEqual([stone.cells,stone.repeat,stone.surface],[168,2.5,.1])
  const page=readFileSync(join(root,'artifacts/PetitMaker-R79-stone.html'),'utf8')
  const art=Buffer.from(page.match(/data:image\/png;base64,([A-Za-z0-9+/=]+)/)[1],'base64')
  assert.equal(createHash('sha256').update(art).digest('hex'),stone.png)
  assert.equal(stone.png,'f031b8471332ebd15ced854553534396cd3a958e592fa969633c2b37bb19de8b')
  assert.equal(stone.rgba,'e8ee6d4fa820e3b549b0742f3f93afb9797703f4a3ffedab421e63ddb7760b62')
  assert.equal(stone.bindings.length,4)
  for(const b of stone.bindings){
    const live=vis('audit'+b.n+'/J-medium-'+b.mode+'-roads')
    const road=live.roads.find(r=>r.id===stone.id)
    assert.deepEqual([live.sha,road.footprint,road.triangles,road.sha256],[b.sha,b.footprint,368,stone.rgba])
    assert.deepEqual(b.footprint,stone.bindings[0].footprint)
  }
  assert.deepEqual(stone.samples.map(({x,y})=>[x,y]),[[580,459],[530,594]])
  for(const {x,y,tx,ty,source} of stone.samples){
    const {matrix:m,projection:p}=vis('audit51/J-focus-classic')
    const u=(2*(x+.5)/1280-1)/p[0],v=(1-2*(y+.5)/720)/p[5]
    const ray=i=>m[i]*u+m[4+i]*v-m[8+i]
    const t=(stone.surface-m[13])/ray(1)
    const cell=(i,size)=>((m[i+12]+t*ray(i)+size/2)%2.5)*512/2.5
    assert(Math.abs(tx-cell(0,169))<1e-6&&Math.abs(ty-cell(2,140))<1e-6)
    assert.equal(Math.floor(ty),77)
    assert(source.contrast>12)
  }
  for(const f of stone.shots){
    assert.equal(f.png,sha('audit'+f.n+'/J-focus-'+f.mode+'.png'))
    assert(f.samples.every(r=>r.contrast>10))
  }
  assert.deepEqual(stone.shots[1].samples,stone.shots[2].samples)
  const weather=vis(trial+'weather/stats')
  assert.deepEqual(weather.map(r=>r.mode),['night','sunset','snow','ungraded','hq'])
  for(const {mode,hashes,total,door,counter,sign,garden,cross,junction} of weather){
    const frames=[78,79].map((version,index)=>{
      const stem=trial+'weather/'+version+'/J-focus-'+mode
      const frame=vis(stem), day=vis('audit'+version+'/J-focus-hq')
      assert.equal(frame.mode,mode)
      assert.equal(frame.profile.grade,mode!=='ungraded')
      assert.equal(frame.profile.environment,['hq','ungraded'].includes(mode)?'day':mode)
      for(const field of ['sha','matrix','projection','time','objects','width','height'])assert.deepEqual(frame[field],day[field])
      assert.equal(sha(stem+'.png'),hashes[index])
      if(mode==='hq')assert.equal(hashes[index],sha('audit'+version+'/J-focus-hq.png'))
      return frame
    })
    for(const field of ['renderer','profile','calls','triangles'])assert.deepEqual(frames[0][field],frames[1][field])
    assert.equal(hashes[0]===hashes[1],total===0)
    assert.deepEqual([sign,garden,cross,junction],[0,0,0,0])
    if(mode==='hq')assert(door>0&&counter>0)
    else assert.deepEqual([door,counter],[0,0])
  }
  return {trials,wideEdgeMeans:summary,light:light.summary,bridge:regions,stone:stone.samples,weather,basket}
}

// Recompute RGB differences independently of the original sharp pass.
// Fixed-size 720p editor frames are RGBA. Only the P10 reference is RGB.
function rgba(stem,player=false){
  if(player)assert.equal(stem,'artifacts/visual-regression/extra-refs/P10')
  const [width,height,channels]=player?[1920,1080,3]:[1280,720,4]
  assert(digests.has(stem+'.png'))
  const png=readFileSync(join(root,stem+'.png'))
  assert.equal(png.toString('hex',0,16),'89504e470d0a1a0a0000000d49484452')
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20),...png.subarray(24,29)],[width,height,8,player?2:6,0,0,0])
  const chunks=[]
  for(let i=8;i<png.length;){
    const len=png.readUInt32BE(i)
    assert(i+12+len<=png.length)
    if(png.toString('ascii',i+4,i+8)==='IDAT')chunks.push(png.subarray(i+8,i+8+len))
    i+=12+len
  }
  const pitch=width*channels+1, size=pitch*height
  const data=inflateSync(Buffer.concat(chunks),{maxOutputLength:size})
  assert.equal(data.length,size)
  for(let row=0;row<size;row+=pitch){
    const filter=data[row]
    if(!filter)continue
    assert(filter<=4)
    for(let i=row+1;i<row+pitch;i++){
      const a=i>row+channels?data[i-channels]:0, b=row?data[i-pitch]:0
      if(filter===1)data[i]+=a
      else if(filter===2)data[i]+=b
      else if(filter===3)data[i]+=(a+b)>>1
      else{
        const c=row&&i>row+channels?data[i-pitch-channels]:0
        const pa=Math.abs(b-c),pb=Math.abs(a-c),pc=Math.abs(a+b-2*c)
        data[i]+=pa<=pb&&pa<=pc?a:pb<=pc?b:c
      }
    }
  }
  return data
}
const offset=(x,y)=>5121*y+1+4*x
function compare(a,b,expected){
  const [x0,y0,x1,y1]=expected.box
  assert(x0>=0&&x0<x1&&x1<=1280&&y0>=0&&y0<y1&&y1<=720)
  let count=0,peak=0,total=0
  for(let y=y0;y<y1;y++){
    for(let i=offset(x0,y);i<offset(x1,y);i+=4){
      const red=Math.abs(a[i]-b[i]),green=Math.abs(a[i+1]-b[i+1]),blue=Math.abs(a[i+2]-b[i+2])
      if(!(red+green+blue))continue
      count++
      peak=Math.max(peak,red,green,blue)
      total+=red+green+blue
    }
  }
  assert.equal(count,expected.count)
  if('peak' in expected)assert.deepEqual([peak,total],[expected.peak,expected.total])
}
// Runtime UUIDs vary on every load. Assign each one a stable ordinal
// in capture order, preserving aliases across the four phases. Do not
// strip UUID fields: swapping references would then go undetected.
function surfaces(version,key,revision,record=vis('trials'+version+'/source/'+key+'-sources')){
  assert.deepEqual([record.map,record.view,record.sha.slice(0,8),record.identical],[key,'medium',revision,true])
  assert.deepEqual(record.surfaces.map(s=>s.phase),['baseline','classic','hq','restored'])
  const ids=new Map()
  return record.surfaces.map(s=>{
    const canonical=JSON.stringify(s).replace(/\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/g,uuid=>{
      if(!ids.has(uuid))ids.set(uuid,'id'+ids.size)
      return ids.get(uuid)
    })
    return createHash('sha256').update(canonical).digest('hex')
  })
}

// Keep the excluded trials separate from the two-way production benchmark.
async function checkTerrace(){
  const dir='trials80/', base=dir+'probes/'
  const hash=path=>digests.get('artifacts/visual-regression/'+path+'.png')
  const history={}
  for(const key of 'ABCDEFGHIJKL'){
    const current=surfaces(80,key,'fe2bc041')
    assert.deepEqual(current,surfaces(76,key,'b3a9a5f7'),key+' vs R76')
    assert.deepEqual(current,surfaces(79,key,'d298fe64'),key+' vs R79')
    history[key]=current
  }
  // Negative controls on fresh in-memory copies only. Each change must
  // fail specifically at HQ while the other three phases remain intact.
  const mutations=['source','palette','opacity','positions']
  for(const field of mutations){
    const copy=vis(dir+'source/J-sources')
    const phase=copy.surfaces[2]
    const [a,b]=Object.values(phase.models).filter(m=>m.source)
    assert.notEqual(a.source,b.source)
    if(field==='source')[a.source,b.source]=[b.source,a.source]
    if(field==='palette')Object.values(phase.terrain).find(t=>t.palette?.length).palette[0]='0,0,0'
    if(field==='opacity')phase.materials[a.materials[0]].surface.opacity=.9
    if(field==='positions')phase.geometries[a.geometry].attributes.position.sha256='0'.repeat(64)
    const trial=surfaces(80,'J','fe2bc041',copy)
    assert.deepEqual(trial.map((h,i)=>h!==history.J[i]),[false,false,true,false],field)
  }
  const result=vis(dir+'terrace')
  assert.deepEqual(result.scenes.map(s=>s.lens),['E-focus','F-focus','J-focus'])
  for(const scene of result.scenes){
    const {lens,frames,wall,basket}=scene
    const prior=vis('audit79/'+lens+'-hq')
    for(const {stem,sha,hash} of [...frames,wall,basket].filter(Boolean)){
      assert.equal(hash,digests.get(stem+'.png'))
      const shot=vis(stem.slice('artifacts/visual-regression/'.length))
      assert.equal(shot.sha,sha)
      for(const field of ['matrix','projection','objects','time','renderer'])assert.deepEqual(shot[field],prior[field])
    }
    assert.deepEqual(frames.map(f=>f.sha.slice(0,8)),['e2a582f6','d298fe64','fe2bc041'])
    const [original,prev,next]=frames.map(f=>rgba(f.stem))
    assert.deepEqual(scene.all.box,[0,0,1280,720])
    compare(prev,next,scene.all)
    for(const region of scene.regions)compare(prev,next,region)
    if(lens==='J-focus'){
      assert.deepEqual(scene.regions.map(r=>r.box),[[120,424,950,489],[480,535,715,687],[440,248,590,346]])
      assert(scene.regions.every(r=>r.count===0))
      continue
    }
    assert.equal(wall.sha.slice(0,8),'8814cd96')
    const solo=rgba(wall.stem)
    compare(prev,solo,scene.terrace)
    compare(solo,next,scene.residual)
    assert.equal(scene.all.count,scene.terrace.count+scene.residual.count)
    if(lens==='F-focus')assert.equal(scene.residual.count,0)
    else{
      assert.equal(basket.sha.slice(0,8),'6dec310f')
      const start=offset(518,697)
      assert.deepEqual([original,prev,next].map(p=>[...p.subarray(start,start+3)]),scene.sample)
      const guarded=rgba(basket.stem)
      compare(prev,guarded,scene.isolated)
      for(const {x,y,a,b} of scene.isolated.examples){
        const k=offset(x,y)
        assert.deepEqual([prev,guarded,solo,next].map(p=>[...p.subarray(k,k+3)]),[a,b,a,b])
      }
      assert.deepEqual(scene.isolated,scene.residual)
      assert.deepEqual(scene.sample.slice(1),[[0,0,0],[172,127,76]])
      assert.equal(scene.isolated.count,2)
      assert.deepEqual(scene.isolated.examples.map(s=>[s.x,s.y]),[[517,689],[518,697]])
    }
  }
  const daisy=vis(base+'daisy/E-hq-daisy')
  assert.equal(daisy.key,'m:greenery-colorful-daisy-box')
  for(const [variant,count] of Object.entries({baseline:0,restored:0,recompile:0,rejectBoth:2,rejectDepth:5,rejectProjection:0})){
    assert.equal(daisy.rows.find(r=>r.variant===variant).changed,count)
  }
  const [a,b]=[79,80].map(n=>vis(base+'terrace/banks'+n))
  assert.equal(a.length,180)
  assert.equal(b.length,180)
  let walls=0
  for(const [i,r] of b.entries()){
    for(const name of ['level','face','environment','paint','pixels'])assert.equal(r[name],a[i][name])
    if(r.environment==='day'&&r.face!=='top'){
      assert.notEqual(r.hash,a[i].hash)
      assert.equal(r.clipped,0)
      walls++
    }else assert.deepEqual(r,a[i])
  }
  assert.equal(walls,36)
  for(const {face,delta} of result.banks){
    const ids=b.flatMap((r,i)=>r.face===face&&r.environment==='day'?[i]:[])
    assert.equal(ids.length,9)
    assert.deepEqual(delta,[0,1,2].map(c=>ids.reduce((s,i)=>s+b[i].rgb[c]-a[i].rgb[c],0)/ids.length))
  }
  assert.deepEqual(vis(base+'terrace/albedo80'),read('catalog-audit/banks-R80'))
  const weather=vis(base+'weather/stats')
  assert.deepEqual(weather.map(s=>s.mode),['night','sunset','snow','ungraded','hq'])
  for(const {mode,hashes,cross,sign,junction,garden,total} of weather){
    assert.deepEqual([cross,sign,junction,garden],[0,0,0,0])
    const [first,second]=[79,80].map(n=>rgba('artifacts/visual-regression/'+base+'weather/'+n+'/J-focus-'+mode))
    compare(first,second,{box:[0,0,1280,720],count:total})
    for(const box of [[120,424,950,489],[480,535,715,687],[490,292,550,311],[360,606,791,677]])compare(first,second,{box,count:0})
    assert.equal(hashes[0]===hashes[1],total===0)
    for(const [i,n] of [79,80].entries()){
      const path=base+'weather/'+n+'/J-focus-'+mode
      const f=vis(path), day=vis('audit'+n+'/J-focus-hq')
      for(const field of ['sha','matrix','projection','objects','time'])assert.deepEqual(f[field],day[field])
      assert.equal(f.profile.grade,mode!=='ungraded')
      assert.equal(f.profile.environment,['ungraded','hq'].includes(mode)?'day':mode)
      assert.equal(hash(path),hashes[i])
      if(mode==='hq')assert.equal(hash(path),hash('audit'+n+'/J-focus-hq'))
    }
  }
  const canopy={}
  const modulePath='artifacts/visual-regression/'+base+'canopy/verify.mjs'
  assert.equal(digests.get(modulePath),'26915d07b9e370402cfb6b14d81b0ed15e1525756b8b3928bb06b3a73ffbff50')
  const {pathToFileURL}=await import('node:url')
  const {verify}=await import(pathToFileURL(join(root,modulePath)))
  for(const key of ['B','C']){
    const stem=base+'canopy/'+key+'-medium-hq'
    const stats=verify(join(root,'artifacts/visual-regression',stem))
    assert.equal(hash(stem),hash('audit79/'+key+'-medium-hq'))
    assert.deepEqual(stats,vis(stem+'-summary'))
    canopy[key]=stats
  }
  const market={}
  for(const name of ['split','guard']){
    const p=vis(base+'market/'+name)
    const split=name==='split', count=split?18:12
    const rounds=split?[78,'intermediate',79]:[79,80]
    const schedule=split?[[0,1,2],[2,1,0],[1,2,0],[0,2,1],[2,0,1],[1,0,2]]:[[0,1],[1,0]]
    const median=xs=>{
      assert.equal(xs.length,count)
      const sorted=[...xs].sort((x,y)=>x-y)
      return (sorted[count/2-1]+sorted[count/2])/2
    }
    assert.deepEqual(p.rounds,rounds)
    assert.deepEqual(p.launch,rounds)
    assert.deepEqual(p.sha.map(h=>h.slice(0,8)),split?['e2abc10a','b6a7f348','d298fe64']:['d298fe64','72d30607'])
    assert.deepEqual(p.order,Array.from({length:count},(_,i)=>schedule[i%schedule.length].map(j=>rounds[j])).flat())
    assert.equal(p.classic.median,median(p.classic.times))
    assert.deepEqual(p.medians,p.series.map(median))
    for(const [i,series] of p.series.entries()){
      assert.equal(p.intervals[i].length,count)
      assert(p.work[i].identical&&p.work[i].calls===p.calls[i]&&p.work[i].draws===p.calls[i]+1)
      assert.equal(p.materials[i].changes.length,0)
      for(const [j,{submitMs,readMs}] of p.intervals[i].entries())assert(series[j]>0&&Math.abs(series[j]-submitMs-readMs)<1e-6)
      if(i===0)continue
      const c=p.comparisons[i-1]
      assert.equal(c.changePct,100*(p.medians[i]/p.medians[i-1]-1))
      assert.equal(c.wins,series.filter((v,j)=>v<p.series[i-1][j]).length)
    }
    const last=p.series.at(-1)
    market[name]={medians:p.medians,wins:last.filter((v,j)=>v<p.series[0][j]).length,
      paired:median(last.map((v,i)=>100*(v/p.series[0][i]-1)))}
  }
  assert.equal(hash(base+'market/J-medium-hq'),hash('audit79/J-medium-hq'))
  return {walls,weather:weather.map(w=>w.total),market,canopy,history,mutations}
}

// The visual checks below use archived PNG bytes, not the JPEGs shown
// in the HD gallery or the labels in the HTML.
// Recheck the two cost experiments separately from the production series.
// The display image starts at the top left. Native GL readback starts at
// the bottom left. Reverse the scan lines, retaining the PNG alpha values.
function verifyTiles(path,key,shot){
  const {tiles,released,sha,map}=vis(path+key+'-tiles')
  assert.deepEqual([map,sha,tiles.phase,tiles.errors],[key,shot.sha,'hq',[]])
  assert.deepEqual(released,{phase:'restored',errors:[],detached:true,deleted:true,released:true})
  const {source:a,target:b,depth:d,stages}=tiles
  assert.notEqual(a.uuid,b.uuid)
  assert.deepEqual([a.format,a.type,a.width,a.height,b.format,b.type,b.width,b.height],
    [1023,1009,2048,2048,1023,1015,1026,1026])
  assert.equal(d.lanes,4*b.width*b.height)
  assert.equal(d.outside,0)
  assert(d.tolerance===2**-22 && d.maxAbs>=0 && d.maxAbs<=d.tolerance && d.maximum>d.minimum)
  const raw=rgba('artifacts/visual-regression/'+path+key+'-medium-hq')
  const digest=createHash('sha256')
  for(let y=719;y>=0;y--)digest.update(raw.subarray(offset(0,y),offset(1280,y)))
  assert.equal(digest.digest('hex'),stages[0].rgba)
  assert.deepEqual(stages.map(s=>s.name),['stable','rebake','reuse'])
  assert.match(stages[0].shadow,/^[a-f0-9]{64}$/)
  assert.match(stages[0].tiles,/^[a-f0-9]{64}$/)
  for(const [i,s] of stages.entries()){
    const enabled=i!==1
    assert.deepEqual([s.ready,s.casters>0,s.decodes,s.tiles],[enabled,!enabled,+(i===2),enabled?stages[0].tiles:null])
    assert.deepEqual([s.triangles,s.calls,s.ordered.length],[shot.triangles,shot.calls,shot.calls])
    for(const k of ['rgba','shadow','ordered','receivers','linked'])assert.deepEqual(s[k],stages[0][k])
    assert(s.receivers>0 && s.receivers<=s.linked)
    assert.equal(s.programs.reduce((x,p)=>x+p.draws,0),s.linked)
    assert.equal(s.programs.reduce((x,p)=>x+p.receivers,0),s.receivers)
    for(const p of s.programs)assert.deepEqual([p.active,p.bound,p.source],[enabled,enabled,true])
  }
  return {key,receivers:stages[0].receivers,depth:d.maxAbs,values:d.lanes,bytes:4*d.lanes}
}

// [arm, commit prefix, all captured scenes, timed scenes, all fixed views].
// Keep expected experiments in this self-contained script, not in the results.
const r85Cases=[
  ['cover','29455767','EGBJ','EGB',true],
  ['relief','d260835b','GBCFE','GCF',true],
  ['skirt','d5354175','GBCFE','GCF',true],
  ['city','00e7fbd4','FE','FE',true],
  ['coast','7b786e6a','DFKL','DFKL']
]
const r84Renderer='ebd894b19ebef7a0e91001b795a118726e5e3511'

// CPU projection from the unmodified R84 worktree, using the original saves.
// The data file includes the digest of the retained subsequence in draw order.
function rangeCount85(ref,shot){
  const records=vis('trials85/probes/terrain')
  assert.equal(records.length,32)
  assert.equal(new Set(records.map(r=>r.name)).size,32)
  const r=records.find(row=>row.name===ref.map+'-'+ref.view+'-hq')
  assert(r)
  assert.equal(r.base,ref.triangles)
  assert.equal(r.save,digests.get('artifacts/twelve/'+ref.map+'.json'))
  assert.equal(new Set(r.groups.map(g=>[...g.chunk,g.role].join('/'))).size,r.groups.length)
  let saved=0
  for(const g of r.groups){
    assert(g.kept>0&&g.kept%3===0&&g.start%48===0&&g.stop%3===0)
    assert(['ground','solid','water'].includes(g.role))
    assert.equal(g.delta,(g.stop-g.start-g.kept)/3)
    assert(g.delta>=96)
    assert.match(g.digest,/^[a-f0-9]{64}$/)
    saved+=g.delta
  }
  assert.equal(r.saved,saved)
  assert.equal(r.predicted,r.base-r.saved)
  assert.equal(shot.triangles,r.predicted,r.name)
}

function sameRender85(previous,current,id){
  // Only the dedicated range trial and the measured release compact indices.
  const packed=current.sha.startsWith('00e7fbd4')||(
    digests.has('artifacts/visual-regression/audit85/J-medium-hq.json')&&current.sha===vis('audit85/J-medium-hq').sha)
  if(packed)rangeCount85(previous,current)
  for(const field of ['map','view','mode','trees','lite','profile','replacements','time','objects',
    'matrix','projection','renderer','width','height','calls',...(packed?[]:['triangles'])]){
    assert.notEqual(previous[field],undefined,id+' '+field)
    assert.deepEqual(current[field],previous[field],id+' '+field)
  }
  assert.deepEqual(current.replacements,[])
  assert.equal(current.profile.remodel,false)
}

function lensTests85(base,prefix){
  const path=base+'lens/'
  const webgl=vis(path+'webgl')
  assert.deepEqual(webgl.map(st=>st.name),['zero','surf','moving','paused','long-clock','apron','negative-edge','outside','rebake','fresh'])
  for(const [i,st] of webgl.entries()){
    assert.equal(st.pixels,36864)
    assert.equal(st.errors,0)
    assert.equal(st.path,i<5?'full':i<7?'mixed':'none')
    if(i<5)assert.equal(st.changed,st.pixels)
    else if(i<7)assert(st.changed>0&&st.changed<st.pixels)
    else assert.equal(st.changed,0)
  }
  const output=[]
  for(const name of ['D-medium','D-player','D-surf','control/D-medium','control/L-medium','control/K-medium']){
    const stem=path+name+'-hq'
    const meta=vis(stem),result=vis(stem+'-lenses')
    assert.equal(meta.sha.slice(0,8),'7b786e6a')
    assert.deepEqual([result.sha,result.map,result.view],[meta.sha,meta.map,meta.view])
    assert.deepEqual(result.pose.slice(0,2),[meta.matrix,meta.projection])
    assert.deepEqual(result.pose.slice(3),[1280,720,2])
    const failed=name==='D-medium',enabled=['D-player','D-surf'].includes(name)
    assert.deepEqual(result.errors,failed?['unexpected perturbation response']:[])
    assert.equal(result.requireHit,failed||enabled)
    const pix=rgba(prefix+stem)
    const hash=createHash('sha256')
    for(let y=719;y>=0;y--)hash.update(pix.subarray(offset(0,y),offset(1280,y)))
    const h=hash.digest('hex')
    assert.deepEqual(result.stages.map(s=>s.name),['rebake','active','bypass','perturb','restored'])
    for(const s of result.stages){
      assert.equal(s.prepares,1)
      assert.equal(s.draws,Number(s.published))
      if(s.name==='rebake')assert(!s.published)
      if(s.name==='bypass')assert.equal(s.bound,0)
      if(enabled&&!['bypass','rebake'].includes(s.name))assert(s.published&&s.bound>0)
      assert.deepEqual(s.order,result.stages[0].order)
      assert.equal(s.different,s.name==='perturb'?result.affected:0)
      assert.equal(s.sha256===h,s.different===0)
    }
    assert.equal(result.affected>0,enabled)
    if(meta.view==='medium'||meta.view==='player'){
      const prior='audit84/'+meta.map+'-'+meta.view+'-hq'
      sameRender85(vis(prior),meta,name)
      assert.equal(digests.get(prefix+prior+'.png'),digests.get(prefix+stem+'.png'))
    }
    output.push({name,published:result.stages[1].published,bound:result.stages[1].bound,affected:result.affected})
  }
  return output
}

function checkPan85(path,key,release=false){
  const p=vis(path+key+'-pan')
  const timing=vis(path+key)
  for(const k of ['key','rounds','sha'])assert.deepEqual(p[k],timing[k])
  assert.deepEqual(p.sequence,timing.order)
  assert.deepEqual(p.steps,[.25,.25,.25,.25,-.25,-.25,-.25,-.25])
  const frames=p.framesByVersion
  const start=vis('audit84/'+key+'-medium-hq')
  let x=start.matrix[12]
  for(const [i,step] of p.steps.entries()){
    x+=step
    const [old,trial]=frames.map(s=>s[i])
    for(const s of [old,trial]){
      assert.equal(s.dx,step)
      assert(s.ms>0&&s.readMs>=0&&s.submitMs>=0&&Math.abs(s.ms-s.readMs-s.submitMs)<1e-6)
      assert(Math.abs(s.matrix[12]-x)<1e-7)
      assert.match(s.hash,/^[a-f0-9]{64}$/)
      assert(s.indexBytes>=0&&Number.isInteger(s.indexBytes)&&s.writes>=0)
    }
    for(const field of ['matrix','projection','calls'])assert.deepEqual(trial[field],old[field],field)
    assert(trial.triangles<=old.triangles)
  }
  for(const [i,group] of frames.entries()){
    const end=group.at(-1)
    assert.deepEqual(end.matrix,start.matrix)
    assert.deepEqual(end.projection,start.projection)
    assert.deepEqual([end.calls,end.triangles],[timing.calls[i],timing.triangles[i]])
    if(release)assert(timing.work[i].identical)
  }
  const summary=frames.map(group=>{
    assert.equal(group.length,8)
    const totals=group.map(s=>s.ms).sort((a,b)=>a-b)
    return {median:(totals[3]+totals[4])/2,bytes:group.reduce((n,s)=>n+s.indexBytes,0),writes:group.reduce((n,s)=>n+s.writes,0)}
  })
  return {key,summary,mismatched:frames[0].filter((s,i)=>s.hash!==frames[1][i].hash).length}
}

function checkTrials85(base,prefix){
  const bundle=prefix+base+'candidates.bundle'
  assert(digests.has(bundle))
  const archive=readFileSync(join(root,bundle))
  const end=archive.indexOf('\n\n')
  assert(end>0&&archive.toString('ascii',end+2,end+6)==='PACK')
  const header=archive.toString('utf8',0,end)
  const heads=new Set([...header.matchAll(/^([0-9a-f]{40}) refs\/heads\//gm)].map(m=>m[1]))
  assert(r85Cases.length&&heads.size>=r85Cases.length)
  for(const [arm,revision,targets,,allViews] of r85Cases){
    const path=base+arm+'/'
    for(const key of targets){
      const views=!allViews?['medium']:'ABCD'.includes(key)?['medium','player']:['medium','focus','side']
      for(const view of views){
        const name=key+'-'+view+'-hq'
        const prior='audit84/'+name,trial=path+name
        const a=vis(prior),b=vis(trial)
        assert.equal(a.sha,r84Renderer)
        assert.equal(b.sha.slice(0,8),revision)
        assert(heads.has(b.sha),arm+' missing bundle head')
        sameRender85(a,b,arm+' '+name)
        if(allViews)assert.deepEqual(b.inventory,a.inventory)
        if(['coast','city'].includes(arm)||(['relief','skirt'].includes(arm)&&key==='E'))
          assert.equal(digests.get(prefix+prior+'.png'),digests.get(prefix+trial+'.png'),trial)
        for(const s of [prior,trial])assert(digests.has(prefix+s+'.png'),s+' missing PNG')
      }
      if(digests.has(prefix+path+key+'-sources.json')){
        const probe=vis(path+key+'-sources')
        assert.equal(probe.sha,vis(path+key+'-medium-hq').sha)
        assert.deepEqual(surfaces(85,key,revision,probe),surfaces(84,key,'ebd894b1'))
      }
    }
  }
}

// The short fall and the downstream channel are separate in the F save.
// Keep the land row between them. Sample points come from audit-district-landing.cjs.
function checkLanding85(){
  const save=read('twelve/F')
  const cells=save.cells.split(',').flatMap(run=>{
    const parts=run.split('*')
    return parts.length===2?Array(Number(parts[0])).fill(parts[1]):parts
  })
  assert.equal(cells.length,169*140)
  const segment=y=>cells.slice(y*169+60,y*169+63)
  assert.deepEqual(segment(31),['t2:2','t2:2','t2:2'])
  assert.deepEqual(segment(32),['t1:1','t1:1','t1:1'])
  assert.deepEqual(segment(33),['t2:1','t2:1','t1:1'])
  const points=[[813,203],[810,217],[803,235]]
  const samples=['51/F-medium-classic','84/F-medium-hq','85/F-medium-hq'].map(key=>{
    const image=rgba('artifacts/visual-regression/audit'+key)
    return points.map(([x,y])=>Array.from(image.subarray(offset(x,y),offset(x,y)+3)))
  })
  for(const row of samples)assert(row[1][1]>row[1][0]&&row[1][1]>row[1][2])
  for(const i of [0,2])assert.deepEqual(samples[1][i],samples[2][i])
  return {points,samples}
}

function checkEvidence85(){
  const base='trials85/probes/',prefix='artifacts/visual-regression/'
  const history={},doorLight=[],data=vis('trials85/effects')
  const versions=vis('audit-board85/J').evidence[0].versions
  assert.equal(versions[0],r84Renderer)
  assert.match(versions[1],/^[0-9a-f]{40}$/)
  assert.notEqual(versions[0],versions[1])
  for(const key of 'ABCDEFGHIJKL'){
    const board=vis('audit-board85/'+key)
    for(const shot of board.evidence)assert.deepEqual(shot.versions,versions)
    const [old,current]=[84,85].map((r,i)=>{
      const src=vis('trials'+r+'/source/'+key+'-sources')
      assert.equal(src.sha,versions[i])
      return surfaces(r,key,versions[i].slice(0,8),src)
    })
    assert.deepEqual(current,old,key+' vs R84')
    history[key]=current

    // Verify the actual packed timing and camera road streams in addition
    // to the release's Classic-vs-HQ and material challenge checks.
    const roads=(dir,mode,sha)=>{
      const f=vis(dir+'/'+key+'-medium-'+mode+'-roads')
      assert.deepEqual([f.map,f.view,f.mode,f.sha,f.errors],[key,'medium',mode,sha,[]])
      return f.roads.map(({id,sha256,triangles,footprint})=>({id,sha256,triangles,footprint}))
        .sort((a,b)=>a.id.localeCompare(b.id))
    }
    const source=roads('audit84','classic',versions[0])
    for(const [i,r] of [84,85].entries()){
      for(const mode of ['classic','hq']){
        assert.deepEqual(roads('audit'+r,mode,versions[i]),source,key+' R'+r+' '+mode)
        if(i===0||mode==='hq')assert.deepEqual(roads('audit-pairs85/R'+r,mode,versions[i]),source,key+' timing')
      }
    }
  }
  assert.equal(data.round,85)
  assert(data.rows.length>0)
  for(const {lens,frames} of data.rows){
    assert(frames.length>=3)
    const stems=frames.map(f=>f.stem)
    assert.equal(new Set(stems).size,stems.length)
    assert.deepEqual([stems[0],stems[1],stems.at(-1)],['audit51/'+lens+'-classic','audit84/'+lens+'-hq','audit85/'+lens+'-hq'])
    const prior=vis(stems[1])
    for(const [i,f] of frames.entries()){
      const shot=vis(f.stem)
      assert.equal(shot.sha,f.sha)
      assert.match(f.hash,/^[0-9a-f]{64}$/)
      assert.equal(digests.get(prefix+f.stem+'.png'),f.hash)
      for(const k of ['map','view','matrix','projection','renderer','time','objects','width','height'])assert.deepEqual(shot[k],prior[k])
      if(i)sameRender85(prior,shot,f.stem)
    }
  }
  const weather=checkMarketWeather(base,doorLight)
  const pan=[...'ABCDEFGHIJKL'].map(k=>checkPan85('audit-pairs85/',k,true))
  return {history,weather,doorLight,crops:checkCrops85(data,versions),pan,landing:checkLanding85()}
}

function checkCrops85(data,versions){
  const regions=[
 ['E-medium','后坡',[654,98,828,157]],
 ['E-medium','左坡',[37,140,242,241]],
 ['E-medium','高台',[722,208,880,271]],
 ['E-focus','近景后坡',[526,19,722,69]],
 ['E-side','侧视后坡',[344,46,665,99]],
 ['G-focus','芒果树上层',[428,278,552,332]],
 ['G-focus','芒果树下缘',[393,368,528,399]],
 ['G-focus','两冠相接处',[450,405,525,437]],
 ['G-focus','苹果树下缘',[980,368,1122,414]],
 ['G-focus','步道路面',[774,461,863,581]],
 ['G-medium','远处树列',[471,78,717,191]],
 ['B-player','庭院苹果树',[22,131,104,201]],
 ['B-player','住宅墙面',[720,191,844,281]],
 ['C-medium','密林银杏',[519,363,573,413]],
 ['F-medium','街区银杏',[332,569,404,657]],
 ['F-medium','水帘上游',[755,174,848,259]],
 ['D-medium','海面',[422,198,619,245]],
 ['J-focus','横向铺石',[120,424,950,489]],
 ['J-focus','路口',[480,535,715,687]]
]
  assert.deepEqual(data.rows.map(({lens,label,box})=>[lens,label,box]),regions)
  const stats=[]
  let last,images
  for(const {lens,box,label,frames} of data.rows){
    const prefix='artifacts/visual-regression/'
    const expected=['audit51/'+lens+'-classic','audit84/'+lens+'-hq']
    for(const [arm,rev,targets,,all] of r85Cases){
      if(!['cover','relief','skirt','coast'].includes(arm))continue
      if(targets.includes(lens[0])&&(all||lens.endsWith('-medium')))expected.push('trials85/probes/'+arm+'/'+lens+'-hq')
    }
    expected.push('audit85/'+lens+'-hq')
    assert.deepEqual(frames.map(f=>f.stem),expected)
    assert.equal(frames.at(-1).sha,versions[1])
    if(last!==lens){
      last=lens
      images=frames.map(f=>rgba(prefix+f.stem))
    }
    const [x,y,u,v]=box
    for(const [i,img] of images.entries()){
      let changed=0,peak=0,count=0,sum=0,ss=0
      for(let row=y;row<v;row++)for(let col=x;col<u;col++){
        const k=offset(col,row)
        const l=.299*img[k]+.587*img[k+1]+.114*img[k+2]
        let different=false
        for(let c=0;c<3;c++){
          const diff=Math.abs(img[k+c]-images[1][k+c])
          if(diff)different=true
          peak=Math.max(peak,diff)
        }
        if(different)changed++
        count++;sum+=l;ss+=l*l
      }
      const avg=sum/count
      const sd=Math.sqrt(Math.max(0,ss/count-avg**2))
      assert.deepEqual([frames[i].changed,frames[i].peak,frames[i].mean,frames[i].sd],
        [changed,peak,+avg.toFixed(3),+sd.toFixed(3)],frames[i].stem+' '+label)
      if(i>=2&&lens==='J-focus')assert.equal(changed,0)
    }
    stats.push({lens,label,box,results:frames.map(f=>[f.mean,f.sd,f.changed,f.peak])})
  }
  return stats
}

async function checkRenderingTrials(){
  const base='trials'+n+'/probes/',prefix='artifacts/visual-regression/'
  const experiments={}
  if(n===85){
    checkTrials85(base,prefix)
    experiments.lens=lensTests85(base,prefix)
  }
  const cases=n===85?r85Cases:n===84?[
    ['edge','0247363c','LKCFD','LKCD'],['shade','6d746027','DCH','DCH'],
    ['depth','f45cfc99','EJCDK','ECD'],['fallsc','54581e02','K','K']
  ]:n===83?[
    ['bough','11cd0e2c','CGJ','CGJ'],['cost','e3d750c8','KHAD','KHAD']
  ]:n===81?[
    ['cost','321806e9','DFKL','DKL'],['perf','7b215584','CFGIK','CFK']
  ]:[['shoal','bf99595a','DL','DL'],['eaves','9539e18f','BJ','BJ'],['fast','a9689328','CDK','CDK']]
  for(const [arm,revision,targets,keys] of cases){
    const path=base+arm+'/',rows=vis(path+'results')
    const results=n===85?rows.filter(r=>r.png.endsWith('-medium-hq.png')):rows
    if(n===85)for(const r of rows){
      assert(r.hashes.every(h=>/^[a-f0-9]{64}$/.test(h)))
      assert.match(r.png,/^[A-L]-(medium|side|focus|player)-hq[.]png$/)
      const paths=['audit84/'+r.png,path+r.png]
      assert.deepEqual(r.hashes,paths.map(p=>digests.get(prefix+p)))
      assert.deepEqual(r.versions,paths.map(p=>vis(p.slice(0,-4)).sha))
    }
    assert.equal(results.map(r=>r.png[0]).join(''),targets)
    const timed=[]
    for(const row of results){
      const key=row.png[0],name=key+'-medium-hq'
      assert.equal(row.png,name+'.png')
      const paths=['audit'+(n-1)+'/'+name,path+name]
      const shots=paths.map(vis)
      assert.deepEqual(row.versions,shots.map(s=>s.sha))
      assert.deepEqual(row.versions.map(s=>s.slice(0,8)),[n===85?'ebd894b1':n===81?'fe2bc041':n===82?'36febe64':n===83?'886ac645':'dea2e756',revision])
      assert.deepEqual(row.hashes,paths.map(s=>digests.get(prefix+s+'.png')))
      if(['eaves','shoal','bough','fallsc'].includes(arm))assert.notEqual(row.hashes[0],row.hashes[1])
      else if(n!==85&&arm!=='depth')assert.equal(row.hashes[0],row.hashes[1])
      if(n===84){
        for(const field of ['view','mode','trees','lite','profile','replacements'])assert.deepEqual(shots[0][field],shots[1][field])
        assert.deepEqual(shots[1].replacements,[])
        if(arm==='edge'||arm==='shade'){
          const check=surfaces(84,key,revision,vis(path+key+'-sources'))
          assert.deepEqual(check,surfaces(83,key,'dea2e756'))
        }
        if(arm==='shade')(experiments.tiles??=[]).push(verifyTiles(path,key,shots[1]))
      }
      if(arm==='edge'){
        const guess=shots[0].edgeStudy
        const sum=guess.rejected.reduce((t,r)=>t+r.triangles,0)
        assert.equal(guess.predictedSavedTriangles,sum)
        assert.equal(guess.groups.reduce((t,r)=>t+r.trianglesPerInstance*r.delta,0),sum)
        assert.equal(shots[0].triangles-shots[1].triangles,sum)
      }else if(n===85&&arm==='city')rangeCount85(...shots)
      else assert.equal(shots[0].triangles,shots[1].triangles)
      for(const field of ['map','time','objects','matrix','projection','renderer','width','height']){
        assert.deepEqual(shots[0][field],shots[1][field],key+' '+field)
      }
      assert.equal(row.triangles,shots[1].triangles)
      assert.equal(row.changes,shots[1].calls-shots[0].calls)
      assert.equal(row.changes,arm==='perf'?({C:4,F:3,K:4}[key]??0):0)
      const j=keys.indexOf(key)
      if(j<0)continue
      const p=vis(path+key),bindings=vis(path+key+'-bindings')
      assert.equal(p.key,key)
      assert.deepEqual(p.sha,row.versions)
      assert.deepEqual(p.calls,shots.map(s=>s.calls))
      assert.deepEqual(p.triangles,shots.map(s=>s.triangles))
      assert.deepEqual(p.rounds,[n-1,n])
      assert.deepEqual(p.launch,p.rounds)
      assert.deepEqual(p.order,Array.from({length:8},(_,i)=>(i+j)%2?[n,n-1]:[n-1,n]).flat())
      assert.deepEqual(p.materials,bindings.materials)
      for(const i of [0,1]){
        assert.deepEqual(p.materials[i].changes,[])
        assert.deepEqual(bindings.hq[i].bindings,bindings.stockPaint)
        const w=p.work[i]
        assert.deepEqual(w,bindings.hq[i].work)
        const extra=n===85&&arm==='coast'&&i===1&&'DL'.includes(key)
        if(extra)assert.equal(experiments.lens.find(r=>r.name==='control/'+key+'-medium').published,true)
        assert(w.identical&&w.calls===p.calls[i]&&w.draws===w.calls+1+Number(extra))
        assert.equal(p.intervals[i].length,8)
        for(const [q,v] of p.intervals[i].entries())assert(Math.abs(v.submitMs+v.readMs-p.series[i][q])<1e-6)
      }
      const median=values=>{
        assert(values.length===8&&values.every(x=>Number.isFinite(x)&&x>0))
        const sorted=values.slice().sort((a,b)=>a-b)
        return (sorted[3]+sorted[4])/2
      }
      assert.deepEqual(p.medians,p.series.map(median))
      assert.equal(p.classic.median,median(p.classic.times))
      const wins=p.series[1].filter((t,i)=>t<p.series[0][i]).length
      const changePct=100*(p.medians[1]/p.medians[0]-1)
      assert.deepEqual(p.comparisons,[{from:n-1,to:n,wins,changePct}])
      timed.push({key,classic:p.classic.median,medians:p.medians,wins,changePct,calls:p.calls})
    }
    assert.equal(timed.map(t=>t.key).join(''),keys)
    if(n===85&&arm==='city')experiments.pan=[...keys].map(key=>checkPan85(path,key))
    experiments[arm]=timed
  }
  if(n===83)experiments.water=checkFreshPrograms()
  if(n!==81)return experiments
  const modulePath=prefix+base+'perf/verify.mjs'
  assert.equal(digests.get(modulePath),'6f7a4e4c2273e9f4b08b419efd94adb61c04dd797ca8105f9f689a7695936766')
  const {pathToFileURL}=await import('node:url')
  const {verify}=await import(pathToFileURL(join(root,modulePath)))
  const replay=base+'perf/replay/',shot=replay+'C-medium-hq'
  const moving=verify(join(root,prefix+shot))
  assert.deepEqual(moving,vis(replay+'summary'))
  assert.equal(moving.sha,vis(base+'perf/C-medium-hq').sha)
  assert.equal(digests.get(prefix+shot+'.png'),digests.get(prefix+'audit80/C-medium-hq.png'))
  return {...experiments,moving}
}

function checkBanksAndCrowns(){
  const dir='trials81/',base=dir+'probes/'
  const controls=vis(dir+'effects')
  const versions=vis('audit-board81/D').evidence[0].versions
  assert.deepEqual(controls.rows.map(r=>r.lens),['D-player','D-medium','D-medium','L-medium','K-focus',
    'K-focus','H-focus','J-focus','C-player','G-focus','G-focus','H-focus','H-focus','I-focus'])
  const history={}
  for(const key of 'ABCDEFGHIJKL'){
    const current=surfaces(81,key,versions[1].slice(0,8))
    assert.deepEqual(current,surfaces(80,key,'fe2bc041'),key+' vs R80')
    history[key]=current
  }
  const trialSHA={salt:'d198bc92',mist:'83251a5c',depth:'66d0e8e3',petals:'4220bacd'}
  const crops=[]
  const r3=x=>Math.round(x*1000)/1000
  for(const {lens,kind,arm,frames,box} of controls.rows){
    const [x,y,X,Y]=box
    assert(x>0&&x<X&&X<1280&&y>=0&&y<Y&&Y<=720)
    assert.deepEqual(frames.map(f=>f.sha.slice(0,8)),['e2a582f6','fe2bc041',trialSHA[arm],versions[1].slice(0,8)])
    const expected=['audit51/'+lens+'-classic','audit80/'+lens+'-hq',base+arm+'/'+lens+'-hq','audit81/'+lens+'-hq']
    assert.deepEqual(frames.map(f=>f.stem),expected)
    const ref=vis(expected[1]), prior=rgba('artifacts/visual-regression/'+expected[1])
    for(const f of frames){
      const name='artifacts/visual-regression/'+f.stem
      const actual=vis(f.stem)
      assert.equal(actual.sha,f.sha)
      for(const field of ['time','matrix','projection','objects','renderer','width','height'])assert.deepEqual(actual[field],ref[field])
      assert.equal(digests.get(name+'.png'),f.hash)
      const image=rgba(name)
      compare(prior,image,{box,count:f.changed})
      let count=0,sum=0,sumSquares=0,jump=0,maxStep=0,white=0,high=0,dark=0,peak=0,dip=0
      const runs=[0,0],longest=[0,0]
      const lum=(a,k)=>.299*a[k]+.587*a[k+1]+.114*a[k+2]
      for(let i=x;i<X;i++){
        let top=0
        for(let j=y;j<Y;j++){
          const k=offset(i,j),v=lum(image,k),right=lum(image,k+4),left=lum(image,k-4)
          count++
          sum+=v
          sumSquares+=v*v
          jump+=Math.abs(right-v)
          top=Math.max(top,v)
          maxStep=Math.max(maxStep,Math.abs(right-v))
          peak=Math.max(peak,Math.abs(v-lum(prior,k)))
          dip=Math.max(dip,(left+right)/2-v)
          high+=Number(Math.max(image[k],image[k+1],image[k+2])>=254)
          white+=Number(Math.min(image[k],image[k+1],image[k+2])>=240)
          dark+=Number(v<24)
        }
        for(const [idx,level] of [209,193].entries()){
          runs[idx]=top>level?runs[idx]+1:0
          longest[idx]=Math.max(longest[idx],runs[idx])
        }
      }
      const mean=sum/count
      assert.deepEqual([count,high,white,dark,r3(peak),r3(mean),r3(Math.sqrt(Math.max(0,sumSquares/count-mean*mean))),
        r3(jump/count),r3(maxStep),r3(dip),...longest],
      [f.count,f.high,f.white,f.dark,f.peak,f.mean,f.sd,f.step,f.maxStep,f.dip,f.longest,f.longest2],lens)
    }
    const [,before,trial,after]=frames
    if(kind==='dry'||kind==='road')assert.equal(trial.changed,0)
    if(kind==='wave')assert(trial.longest<before.longest&&trial.longest2>=.95*before.longest2)
    const metric={wave:'longest',dry:'changed',road:'changed',seam:'step',petals:'white',crown:'mean'}[kind]
    crops.push({lens,arm,box,metric,values:[before,trial,after].map(f=>f[metric])})
  }
  return {crops,history,weather:checkMarketWeather(base)}
}

function checkMarketWeather(base,doorLight){
  const weather=vis(base+'weather/stats')
  assert.deepEqual(weather.map(w=>w.mode),['night','sunset','snow','ungraded','hq'])
  for(const row of weather){
    const {mode,hashes,total}=row
    const stems=[n-1,n].map(r=>base+'weather/'+r+'/J-focus-'+mode)
    for(const [i,stem] of stems.entries()){
      const f=vis(stem),ref=vis('audit'+(n-1+i)+'/J-focus-hq')
      if(n===85){
        assert.equal(f.mode,mode)
        assert.deepEqual(f.replacements,[])
        for(const field of ['map','view','trees','lite','renderer','width','height','calls'])assert.deepEqual(f[field],ref[field])
        assert.equal(f.triangles,ref.triangles-(mode==='night'?8:0))
        assert.deepEqual(f.profile,{...ref.profile,grade:mode!=='ungraded',environment:['ungraded','hq'].includes(mode)?'day':mode})
      }
      if(n===84){
        assert.equal(f.calls,ref.calls)
        // The night pass already omits eight triangles in R83.
        assert.equal(f.triangles,ref.triangles-(mode==='night'?8:0))
        if(i===1){
          const r83=vis('audit83/J-focus-hq')
          assert.equal(vis(stems[0]).triangles-f.triangles,r83.edgeStudy.predictedSavedTriangles)
        }
      }
      for(const field of ['matrix','projection','sha','time','objects'])assert.deepEqual(f[field],ref[field])
      assert.equal(f.profile.grade,mode!=='ungraded')
      assert.equal(f.profile.environment,['ungraded','hq'].includes(mode)?'day':mode)
      assert.equal(digests.get('artifacts/visual-regression/'+stem+'.png'),hashes[i])
      if(mode==='hq')assert.equal(hashes[i],digests.get('artifacts/visual-regression/audit'+(n-1+i)+'/J-focus-hq.png'))
    }
    const [a,b]=stems.map(s=>rgba('artifacts/visual-regression/'+s))
    compare(a,b,{box:[0,0,1280,720],count:total})
    if(doorLight){
      const versions=[a,b].map(image=>{
        const values=[]
        for(let j=105;j<166;j++)for(let i=880;i<998;i++){
          const k=offset(i,j)
          values.push(.299*image[k]+.587*image[k+1]+.114*image[k+2])
        }
        const mean=values.reduce((a,b)=>a+b,0)/values.length
        return {mean:+mean.toFixed(2),min:+Math.min(...values).toFixed(2),
          nearBlack:values.filter(x=>x<5).length,dark:values.filter(x=>x<24).length}
      })
      doorLight.push({mode,versions})
    }
    if(n===81&&['night','sunset','snow'].includes(mode))assert.equal(total,0,mode)
    for(const [field,box] of Object.entries({
      cross:[120,424,950,489],junction:[480,535,715,687],garden:[360,606,791,677],
      sign:[490,292,550,311],door:[880,105,998,166],counter:[884,308,944,353]
    })){
      if(n===81||field!=='door')assert.equal(row[field],0,mode+' '+field)
      compare(a,b,{box,count:row[field]})
    }
  }
  return weather.map(w=>w.total)
}

// Decode all four inputs before recomputing the fixed spatial measurements.
// Never let an attractive isolated result substitute for the merged image.
function checkCoastAndPorches(){
  const dir='trials82/',base=dir+'probes/',controls=vis(dir+'effects')
  const versions=vis('audit-board82/D').evidence[0].versions
  assert.equal(controls.round,82)
  const history={}
  for(const key of 'ABCDEFGHIJKL'){
    const current=surfaces(82,key,versions[1].slice(0,8))
    assert.deepEqual(current,surfaces(81,key,'36febe64'),key+' vs R81')
    history[key]=current
  }
  const lenses=['D-medium','L-medium','D-player','L-side','D-player','D-medium','L-medium',
    'B-player','B-player',...Array(8).fill('J-focus')]
  const boxes=[
    [187,305,219,324],[168,251,192,271],[42,391,158,518],[22,413,112,513],[52,80,244,213],
    [368,208,490,249],[336,186,454,218],[686,209,709,300],[801,291,854,326],[880,105,998,166],
    [986,158,1023,224],[111,74,220,138],[480,535,715,687],[360,606,791,677],[120,424,950,489],
    [490,292,550,311],[884,308,944,353]
  ]
  assert.deepEqual(controls.rows.map(r=>r.box),boxes)
  assert.deepEqual(controls.rows.map(r=>r.lens),lenses)
  const round=v=>Math.round(v*1000)/1000
  const crops=[]
  for(const [idx,{lens,kind,arm,frames,box}] of controls.rows.entries()){
    const [x,y,X,Y]=box,stock='audit51/'+lens+'-classic'
    assert.equal(kind,idx<2?'cape':idx>=7&&idx<12?'relief':'control')
    assert.equal(arm,idx<7?'shoal':'eaves')
    assert.deepEqual(frames.map(f=>f.stem),[stock,'audit81/'+lens+'-hq',base+arm+'/'+lens+'-hq','audit82/'+lens+'-hq'])
    assert.deepEqual(frames.map(f=>f.sha.slice(0,8)),['e2a582f6','36febe64',arm==='shoal'?'bf99595a':'9539e18f',versions[1].slice(0,8)])
    const ref=vis(frames[1].stem),prefix='artifacts/visual-regression/',prior=rgba(prefix+frames[1].stem)
    for(const [i,f] of frames.entries()){
      const name=prefix+f.stem,shot=vis(f.stem)
      assert.equal(shot.sha,f.sha)
      assert.equal(digests.get(name+'.png'),f.hash)
      for(const field of ['matrix','projection','time','objects','width','height','renderer','map','view'])assert.deepEqual(ref[field],shot[field])
      if(i){
        assert.deepEqual(shot.replacements,[])
        for(const field of ['profile','calls','triangles'])assert.deepEqual(ref[field],shot[field])
      }
      const image=rgba(name)
      compare(prior,image,{box,count:f.changed})
      let sum=0,square=0,peak=0,steep=0,jump=0,dark=0
      const l=k=>.299*image[k]+.587*image[k+1]+.114*image[k+2]
      for(let j=y;j<Y;j++)for(let k=offset(x,j);k<offset(X,j);k+=4){
        const v=l(k)
        sum+=v;square+=v*v;dark+=Number(v<24)
        if(j+1<Y){
          const diff=Math.abs(v-l(k+offset(0,1)-offset(0,0)))
          peak=Math.max(peak,diff);jump+=diff;steep+=Number(diff>45)
        }
      }
      const count=(X-x)*(Y-y),avg=sum/count
      assert.deepEqual([f.mean,f.sd,f.dark,f.vertical,f.peak,f.steep,f.count],
        [round(avg),round(Math.sqrt(Math.max(0,square/count-avg*avg))),dark,round(jump/((X-x)*(Y-y-1))),round(peak),steep,count],lens)
      if(i>=2&&kind==='control')assert.equal(f.changed,0)
      if(i===2&&kind!=='control')assert(f.changed>0)
    }
    const metric={cape:'peak',control:'changed',relief:'sd'}[kind]
    crops.push({lens,box,metric,values:frames.slice(1).map(f=>f[metric])})
  }
  const doorLight=[]
  const weather=checkMarketWeather(base,doorLight)
  return {history,crops,weather,doorLight}
}

// Prove the water experiment actually selected a different linked
// program on visible river sheets. The sample query is boolean and
// cannot be interpreted as fragment coverage or time saved.
function checkFreshPrograms(){
  const base='trials83/probes/',results={}
  for(const key of 'KHAD'){
    const stem=key+'-medium-hq',ref=vis('audit82/'+stem)
    const [old,next]=['control','cost'].map(name=>vis(base+name+'/'+stem))
    assert.equal(old.sha,ref.sha)
    assert.equal(next.sha.slice(0,8),'e3d750c8')
    const normalize=({program,hit,...rest})=>rest
    const [a,b]=[old,next].map(s=>s.freshWater)
    assert.deepEqual(a.draws.map(normalize),b.draws.map(normalize))
    assert.deepEqual(a.inventory,b.inventory)
    for(const [which,s] of [old,next].entries()){
      const p=s.freshWater
      for(const k of ['map','view','mode','renderer','objects','time','width','height','matrix','projection','calls','triangles','lite','replacements','profile']){
        assert.deepEqual(s[k],ref[k],key+' control '+k)
        if(['time','width','height','matrix','projection','calls','triangles','lite'].includes(k))assert.deepEqual(p.frame[k],s[k])
      }
      assert.deepEqual(p.errors,[])
      assert.equal(p.inventory.invalid,0)
      assert.equal(p.samples,true)
      assert.equal(p.candidate,!!which)
      const sheets=p.draws.filter(x=>x.vertices!==undefined)
      assert(sheets.length>0)
      for(const d of p.draws){
        const linked=p.programs[d.program]
        assert.equal(linked.id,d.program)
        const hit=!!which&&d.kind==='fresh'
        assert.equal(d.hit,hit)
        assert.equal(linked.fresh,hit)
        if(d.vertices===undefined){
          assert(['frame','fall'].includes(d.kind))
          continue
        }
        assert(d.vertices>0&&d.zero>=0&&d.ones>=0&&d.zero+d.ones<=d.vertices)
        assert.equal(d.kind,d.zero===d.vertices?'fresh':d.ones===d.vertices?'marine':'mixed')
        assert.equal(linked.coast,!hit)
        assert(linked.flags[0]>.5&&d.calls===1&&d.triangles>0)
        assert.equal(typeof d.passed,'boolean')
      }
      const eligible=sheets.filter(d=>d.kind==='fresh'),specialized=sheets.filter(d=>d.hit)
      const count=rows=>({chunks:new Set(rows.map(d=>d.key)).size,calls:rows.length,triangles:rows.reduce((t,d)=>t+d.triangles,0)})
      assert.deepEqual(p.submitted,{
        sheets:count(sheets),eligible:count(eligible),specialized:count(specialized),
        marine:count(sheets.filter(d=>d.kind==='marine')),mixed:count(sheets.filter(d=>d.kind==='mixed')),
        eligiblePassing:count(eligible.filter(d=>d.passed)),specializedPassing:count(specialized.filter(d=>d.passed))
      })
      assert.equal(p.exercised,eligible.some(d=>d.passed))
      assert.equal(p.exercised,key!=='D')
      if(key==='D')assert.equal(eligible.length,0)
    }
    results[key]=b.submitted
  }
  return results
}

// Independent crop definitions for the leaf trial. Read native PNGs again,
// including the isolated build and the actual integrated image.
function checkLeafWater(){
  const history={},crops=[],prefix='artifacts/visual-regression/'
  const base='trials83/probes/',data=vis('trials83/effects')
  const versions=vis('audit-board83/C').evidence[0].versions
  assert.equal(data.round,83)
  assert.equal(versions[0].slice(0,8),'886ac645')
  for(const key of 'ABCDEFGHIJKL'){
    const current=surfaces(83,key,versions[1].slice(0,8))
    assert.deepEqual(current,surfaces(82,key,'886ac645'),key+' vs R82')
    history[key]=current
  }
  const expected={
    'C-player':[[[551,357,648,411],[277,367,347,411]],[[519,371,665,497],[245,404,359,476]],
      [[252,515,261,523],[328,553,340,565],[375,66,421,103],[695,100,740,158]]],
    'C-medium':[[[524,333,571,355],[618,350,652,375],[876,472,942,508],[865,565,932,601]],
      [[510,348,570,424],[836,587,938,653]],[[251,606,343,661],[284,520,481,549]]],
    'G-focus':[[[404,463,557,549],[1073,244,1189,299]],[[378,282,541,410],[1047,291,1180,378]],
      [[687,536,702,561],[1086,564,1114,587],[697,107,720,166],[722,439,832,500]]],
    'J-focus':[[[868,13,950,32],[1033,27,1112,67]],[],
      [[120,424,950,489],[480,535,715,687],[663,58,766,126],[490,292,550,311]]]
  }
  const round=x=>Math.round(x*1000)/1000
  for(const [lens,groups] of Object.entries(expected)){
    const paths=['audit51/'+lens+'-classic','audit82/'+lens+'-hq',base+'bough/'+lens+'-hq','audit83/'+lens+'-hq']
    const shots=paths.map(vis),images=paths.map(p=>rgba(prefix+p))
    assert.deepEqual(shots.map(r=>r.sha.slice(0,8)),['e2a582f6','886ac645','11cd0e2c',versions[1].slice(0,8)])
    assert.deepEqual([shots[1].sha,shots[3].sha],versions)
    for(const [i,shot] of shots.entries()){
      assert.deepEqual(shot.replacements,[])
      for(const key of ['map','view','matrix','projection','renderer','time','width','height','objects','trees','lite',
        ...(i?['profile','calls','triangles']:[])]){
        assert.deepEqual(shot[key],shots[1][key],lens+' '+key)
      }
    }
    for(const [g,boxes] of groups.entries())for(const box of boxes){
      const kind=['leaf','layers','control'][g],row=data.rows[crops.length]
      assert.deepEqual([row.lens,row.kind,row.box],[lens,kind,box])
      assert.deepEqual(row.frames.map(r=>r.stem),paths)
      const [x,y,X,Y]=box,count=(X-x)*(Y-y)
      let same=true
      for(const [i,f] of row.frames.entries()){
        const image=images[i]
        assert.equal(f.hash,digests.get(prefix+paths[i]+'.png'))
        assert.equal(f.sha,shots[i].sha)
        compare(images[1],image,{box,count:f.changed})
        if(i>=2&&kind==='control')assert.equal(f.changed,0)
        if(i===2&&kind!=='control')assert(f.changed>0)
        let sum=0,squares=0
        for(let j=y;j<Y;j++)for(let k=offset(x,j);k<offset(X,j);k+=4){
          const v=.299*image[k]+.587*image[k+1]+.114*image[k+2]
          sum+=v;squares+=v*v
          if(i===3&&image.readUIntBE(k,3)!==images[2].readUIntBE(k,3))same=false
        }
        const mean=sum/count
        assert.deepEqual([f.mean,f.sd],[round(mean),round(Math.sqrt(Math.max(0,squares/count-mean*mean)))])
      }
      const metric=kind==='control'?'changed':'sd'
      crops.push({lens,kind,box,label:row.label,same,metric,values:row.frames.slice(1).map(f=>f[metric])})
    }
  }
  assert.equal(data.rows.length,crops.length)
  const doorLight=[]
  const weather=checkMarketWeather(base,doorLight)
  return {history,crops,weather,doorLight}
}

// Capture the preselected roof, hillside and foreground samples as measured
// values rather than judging image quality by the number of changed pixels.
function daylightRegions(versions){
  const regions={
    'E-medium':{houseLeft:[381,104,487,190],houseRight:[518,128,624,202],rearTurf:[654,98,828,157],
      step:[575,248,644,324],bridge:[643,373,828,442],nearRoof:[907,532,1068,606]},
    'E-focus':{grass:[526,19,722,69],step:[535,283,637,442],path:[443,494,803,557]},
    'E-side':{turf:[344,46,665,99],entrance:[792,439,970,541]},
    'C-medium':{pink:[436,109,590,173],shade:[657,186,706,226],foreground:[752,432,927,543],path:[611,525,689,562]},
    'D-medium':{pier:[800,46,1109,144],crest:[422,198,619,245],umbrella:[120,385,251,498],tree:[753,378,824,422]},
    'J-focus':{door:[880,105,998,166],sign:[490,292,550,311],counter:[884,308,944,353],
      garden:[360,606,791,677],cross:[120,424,950,489],junction:[480,535,715,687]},
    'K-focus':{lip:[777,260,786,273],line:[782,275,784,285],bridge:[607,586,765,638]}
  }
  const rows=[]
  for(const [lens,boxes] of Object.entries(regions)){
    const paths=['audit83','trials84/probes/depth','audit84'].map(d=>d+'/'+lens+'-hq')
    const frames=paths.map(vis),data=paths.map(p=>rgba('artifacts/visual-regression/'+p))
    assert.deepEqual([frames[0].sha,frames[2].sha],versions)
    assert.equal(frames[1].sha.slice(0,8),'f45cfc99')
    for(const f of frames){
      assert.deepEqual(f.replacements,[])
      for(const field of ['time','profile','matrix','projection','objects','renderer','map','view','trees']){
        assert.notEqual(f[field],undefined)
        assert.deepEqual(f[field],frames[0][field])
      }
    }
    for(const [label,box] of Object.entries(boxes)){
      const [left,top,right,bottom]=box,count=(right-left)*(bottom-top)
      const values=data.map(buf=>{
        let sum=0,total=0,changed=0
        for(let y=top;y<bottom;y++)for(let i=offset(left,y);i<offset(right,y);i+=4){
          if(buf.readUIntBE(i,3)!==data[0].readUIntBE(i,3))changed++
          const v=.299*buf[i]+.587*buf[i+1]+.114*buf[i+2]
          sum+=v
          total+=v*v
        }
        const mean=sum/count
        return {changed,mean:+mean.toFixed(3),sd:+Math.sqrt(Math.max(0,total/count-mean*mean)).toFixed(3)}
      })
      if(lens==='J-focus' && label!=='door')assert(values.every(v=>!v.changed))
      rows.push({lens,label,box,values})
    }
  }
  return rows
}

// Confirm the three isolated cascade trials and recompute every spatial
// measurement independently, directly from the captured RGBA scans.
// The saved K cascade changes one generated HQ water mesh. Independently
// rebuilt buffers must reproduce the captured streams byte for byte before
// we compare the rest of the cross-version source records.
function proveStreamChange(versions){
  const {key,frames}=vis('trials84/rebuilt')
  assert.equal(key,'3,2/water/1')
  assert.deepEqual(frames.map(f=>f.sha),versions)
  assert.deepEqual(frames.map(f=>f.round),[83,84])
  assert.deepEqual(frames[0].classic,frames[1].classic)
  const hash=b=>createHash('sha256').update(b).digest('hex')
  const ids=[933,938,1000,1001,1004,1006,1007,1009,1010,1011,1012,1013,1014,1016]
  const expected={position:ids,aPulse:ids,aWaterField:[933,938,1006,1007,1009,1010,1011,1014]}
  const streams=['#index','aPulse','aSprayRise','aWaterField','color','normal','position']
  const records=frames.map(f=>vis('trials'+f.round+'/source/K-sources'))
  const geometry=(s)=>{
    const entry=s.terrain[key]
    assert.equal(entry.role,'water')
    assert.equal(Object.values(s.terrain).filter(r=>r.geometry===entry.geometry).length,1)
    return s.geometries[entry.geometry]
  }
  for(const [i,f] of frames.entries()){
    const r=records[i]
    assert.equal(f.sha,r.sha)
    for(const s of r.surfaces){
      const data=s.phase==='hq'?f.hq:f.classic
      const {sha256,...g}=geometry(s)
      assert.deepEqual(Object.keys(data).sort(),Object.keys(g.attributes).sort())
      assert.equal(hash(JSON.stringify(g)),sha256)
      for(const [attr,bytes] of Object.entries(data)){
        assert.equal(hash(Buffer.from(bytes,'base64')),g.attributes[attr].sha256)
      }
    }
    assert.deepEqual(Object.keys(f.hq).sort(),streams)
  }
  const [a,b]=records.map(r=>geometry(r.surfaces[2]))
  assert.equal(a.attributes.position.count,1040)
  const summary={}
  for(const k of streams){
    if(!Object.hasOwn(expected,k)){
      assert.equal(frames[0].hq[k],frames[1].hq[k])
      continue
    }
    const width=k==='position'?12:16
    const [before,after]=frames.map(f=>Buffer.from(f.hq[k],'base64'))
    assert.equal(before.length,1040*width)
    assert.equal(after.length,before.length)
    const changed=[]
    for(let i=0;i<before.length;i+=width){
      if(!before.subarray(i,i+width).equals(after.subarray(i,i+width)))changed.push(i/width)
    }
    assert.deepEqual(changed,expected[k])
    summary[k]={changed,hashes:[a.attributes[k].sha256,b.attributes[k].sha256]}
  }
  // Compare all other fields without dropping any bindings or replacing
  // the geometry itself. Keep the raw, different phase digests in the report.
  const restored=structuredClone(records[1])
  const copy=geometry(restored.surfaces[2])
  for(const k of Object.keys(expected))copy.attributes[k].sha256=a.attributes[k].sha256
  copy.sha256=a.sha256
  assert.deepEqual(surfaces(84,'K',versions[1].slice(0,8),restored),surfaces(83,'K','dea2e756'))
  return {key,summary}
}

function checkStreams(){
  const base='trials84/probes/',prefix='artifacts/visual-regression/'
  const history={},doorLight=[],crops=[],data=vis('trials84/effects')
  const versions=vis('audit-board84/K').evidence[0].versions
  assert.equal(versions[0].slice(0,8),'dea2e756')
  for(const key of 'ABCDEFGHIJKL'){
    const current=surfaces(84,key,versions[1].slice(0,8))
    if(key!=='K')assert.deepEqual(current,surfaces(83,key,'dea2e756'),key+' vs R83')
    history[key]=current
  }
  const dirs=['audit51/','audit83/',base+'falls/',base+'fallsb/',base+'fallsc/','audit84/']
  const areas=[
    ['focus','lip',777,260,786,273],['focus','line',782,275,783,285],
    ['focus','area',778,274,790,285],['focus','foam',775,285,791,310],
    ['focus','upper',580,113,815,141],['focus','bridge',607,586,765,638],
    ['medium','area',840,315,851,329],['side','area',920,330,935,349],
    ['focus','transition',777,265,790,275]
  ]
  assert.deepEqual([data.round,data.rows.length],[84,areas.length])
  const cache=new Map()
  const round=v=>Math.round(1000*v)/1000
  for(const [j,[view,kind,...box]] of areas.entries()){
    const lens='K-'+view,row=data.rows[j]
    const paths=dirs.map((dir,i)=>dir+lens+(i?'-hq':'-classic'))
    assert.deepEqual([row.lens,row.kind,row.box,row.frames.map(f=>f.stem)],[lens,kind,box,paths])
    if(!cache.has(lens))cache.set(lens,paths.map(path=>rgba(prefix+path)))
    const shots=paths.map(vis),frames=cache.get(lens)
    assert.deepEqual(shots.map(s=>s.sha.slice(0,8)),['e2a582f6','dea2e756','952322bb','ef661343','54581e02',versions[1].slice(0,8)])
    assert.deepEqual([shots[1].sha,shots[5].sha],versions)
    for(const [i,shot] of shots.entries()){
      const raw=frames[i],f=row.frames[i]
      assert.equal(digests.get(prefix+f.stem+'.png'),f.hash)
      assert.equal(f.sha,shot.sha)
      assert.deepEqual(shot.replacements,[])
      for(const key of ['map','view','matrix','projection','renderer','time','width','height','objects','trees','lite',
        ...(i?['profile']:[]),...(i>1&&i<5?['calls','triangles']:[])]){
        assert.notEqual(shot[key],undefined)
        assert.deepEqual(shot[key],shots[1][key],lens+' '+key)
      }
      compare(frames[1],raw,{box,count:f.changed})
      if(['upper','bridge'].includes(kind)&&i>=2&&i<=4)assert.equal(f.changed,0)
      const [l,t,r,b]=box,rows=[]
      let peak=-1,position,total=0
      const light=k=>raw[k]*.299+raw[k+1]*.587+raw[k+2]*.114
      for(let y=t;y<b;y++){
        let sum=0
        for(let x=l;x<r;x++){
          const step=Math.abs(light(offset(x+1,y))-light(offset(x,y)))
          if(step>peak){peak=step;position=[x,y]}
          total+=step
          sum+=step
        }
        rows.push(round(sum/(r-l)))
      }
      assert.deepEqual([f.mean,f.max,f.position,f.rows],[round(total/((b-t)*(r-l))),round(peak),position,rows])
    }
    crops.push({lens,kind,box,label:row.label,values:row.frames.map(f=>[f.mean,f.max,f.changed])})
  }
  const weather=checkMarketWeather(base,doorLight)
  return {history,crops,weather,doorLight,depth:daylightRegions(versions),rebuild:proveStreamChange(versions)}
}

const report=read('PetitMaker-R'+n+'-review')
const weights=[15,20,15,15,15,8,5,4,3]
assert.deepEqual(report.weights,weights)
assert.deepEqual(report.list.map(row=>row.key),[...'ABCDEFGHIJKL'])
// Each launch can favor the version which submits first. Keep the four
// medians separate and check whether dropping any single pair flips a sign.
function timingSensitivity(batches){
  const median=xs=>{
    const sorted=[...xs].sort((a,b)=>a-b)
    return (sorted[Math.floor((xs.length-1)/2)]+sorted[Math.floor(xs.length/2)])/2
  }
  const groups=batches.flatMap(({rounds,order,series:[before,after]})=>
    rounds.map(first=>{
      const paired=after.map((t,i)=>(t/before[i]-1)*100).filter((_,i)=>order[2*i]===first)
      assert.equal(paired.length,before.length/2)
      const omitted=paired.map((_,i)=>median(paired.filter((_,j)=>j!==i)))
      return {median:median(paired),low:Math.min(...omitted),high:Math.max(...omitted)}
    }))
  return {medians:groups.map(g=>g.median),low:Math.min(...groups.map(g=>g.low)),high:Math.max(...groups.map(g=>g.high))}
}

const results=[]
const challenges=[]
let total=0,wins=0,before=0,after=0,sum=0,views=0
for(const row of report.list){
  const {key,perf}=row
  const judge=read('judge'+n+'/'+key)
  assert.deepEqual(row.scores,judge.scores)
  assert.equal(judge.scores.length,weights.length)
  let score=0,weight=0
  for(const [i,value] of judge.scores.entries()){
    if(value===null)continue
    assert(Number.isFinite(value)&&value>=0&&value<=10)
    score+=Math.round(value*100)*weights[i]
    weight+=weights[i]
  }
  assert(weight>0)
  score=Math.round(score*10/weight)/100
  assert.equal(score,row.score,key+' rating')
  if(n>=87&&n<=90){
    const prior=read('judge'+n+'/prior/'+key),historical=read('judge'+(n-1)+'/'+key)
    const rated=({scores})=>{
      assert.equal(scores.length,9)
      let sum=0,divisor=0
      for(const [i,v] of scores.entries())if(v!==null){
        assert(Number.isFinite(v)&&v>=0&&v<=10)
        sum+=weights[i]*Math.round(100*v)
        divisor+=weights[i]
      }
      assert(divisor>0)
      return Math.round(10*sum/divisor)/100
    }
    assert.equal(rated(historical),row.previous)
    assert(prior.note?.length>0)
    const identical=row.data.map(x=>x.view).filter(view=>{
      const sha=id=>digests.get('artifacts/visual-regression/audit'+id+'/'+key+'-'+view+'-hq.png')
      assert(sha(n-1)&&sha(n))
      return sha(n-1)===sha(n)
    })
    assert.deepEqual(row.paired,{scores:prior.scores,note:prior.note,repeated:rated(prior),identical})
  }
  sum+=score
  assert.equal(row.classicChanged,0)
  const board=vis('audit-board'+n+'/'+key)
  const versions=board.evidence[0].versions
  assert.equal(board.evidence.length,'ABCD'.includes(key)?2:3)
  if(n>=81){
    const clips=[n-1,n].map(r=>vis('audit'+r+'/'+key+'-medium-hq-video'))
    assert.deepEqual(clips.map(c=>c.sha),versions)
    const [a,b]=clips.map(({sha,...clip})=>clip)
    assert.deepEqual(a,b)
    assert.deepEqual([a.map,a.mode,a.view,a.sweep,a.fps,a.seconds,a.width,a.height],[key,'hq','medium',8,4,2,768,432])
    assert.deepEqual(a.frames.map(f=>f.t),Array.from({length:8},(_,i)=>i/4))
    assert.equal(row.movieHashes.length,2)
    for(const hash of row.movieHashes)assert.match(hash,/^[0-9a-f]{64}$/)
  }
  for(const {view} of board.evidence){
    const shot=(id,mode)=>vis('audit'+id+'/'+key+'-'+view+'-'+mode)
    const source=shot(51,'classic')
    const hq=shot(n,'hq')
    for(const f of [shot(n,'classic'),shot(n-1,'hq'),hq]){
      for(const field of ['matrix','projection','time','objects','width','height','renderer']){
        assert.notEqual(source[field],undefined)
        assert.deepEqual(f[field],source[field],key+' '+view+' '+field)
      }
    }
    assert.deepEqual(hq.replacements,[])
    assert.equal(hq.lite,false)
    assert.equal(hq.profile.remodel,false)
    assert.equal(hq.sha,versions[1])
    if(n>=85&&n<=90){
      const previous=shot(n-1,'hq')
      assert.equal(previous.sha,versions[0])
      sameRender85(previous,hq,key+' '+view)
      assert.equal(hq.inventory.strict,true)
      assert.equal(hq.inventory.strictNormals,true)
      assert.deepEqual(hq.inventory,previous.inventory)
      assert(Array.isArray(hq.edgeStudy.groups))
      assert.deepEqual(hq.edgeStudy,previous.edgeStudy)
    }
    if(n===84){
      // The geometric prediction was made before the new culler existed.
      // Require an exact accounting per camera, including non-hit controls.
      const previous=shot(83,'hq'),study=previous.edgeStudy
      assert.equal(previous.sha,versions[0])
      assert.deepEqual(hq.edgeStudy,study)
      assert.deepEqual(hq.trees,previous.trees)
      const delta=study.rejected.reduce((t,item)=>t+item.triangles,0)
      assert(study.rejected.every(item=>item.clearance>0 && item.triangles>0))
      assert.equal(study.groups.reduce((t,g)=>t+g.trianglesPerInstance*g.delta,0),delta)
      assert.equal(delta,study.predictedSavedTriangles)
      assert.equal(previous.triangles-hq.triangles,delta,key+' '+view+' triangle delta')
      for(const g of study.groups){
        const rejected=study.rejected.filter(item=>item.key===g.key)
        assert.equal(g.delta,rejected.length)
        assert(rejected.every(item=>item.triangles===g.trianglesPerInstance))
        assert.equal(g.baseline-g.delta,g.expected)
        assert(g.expected>=0)
      }
      // A draw disappears only if every remaining instance in the batch is outside.
      const empty=study.groups.filter(g=>g.baseline>0&&g.expected===0)
      assert.equal(previous.calls-hq.calls,empty.length,key+' '+view+' draw delta')
    }
    if(n>=81){
      const ctrl=hq.coastSlab
      assert.deepEqual([ctrl.changed,ctrl.maxError,ctrl.pixels],[0,0,1280*720])
      assert.equal(typeof ctrl.enabled,'boolean')
      assert(ctrl.draws>=0&&ctrl.triangles>=0&&ctrl.batches>=ctrl.draws)
      if('DFKL'.includes(key)&&view==='medium'){
        assert.equal(ctrl.enabled,key!=='F')
        assert.equal(ctrl.draws,({D:11,F:19,K:10,L:11})[key])
      }
    }
    views++
  }
  if(n>=77)checkSources(row,versions[1])
  if(n>=82)challenges.push(challengeBindings(row,versions[1]))
  const pairs='audit-pairs'+n
  const raw=vis(pairs+'/'+key)
  function measure(data,count,reverse){
    const median=series=>{
      assert.equal(series.length,count)
      assert(series.every(x=>Number.isFinite(x)&&x>0))
      const a=[...series].sort((x,y)=>x-y)
      return (a[count/2-1]+a[count/2])/2
    }
    assert.equal(data.key,key)
    assert.deepEqual(data.rounds,[n-1,n])
    assert.deepEqual(data.launch,reverse?[n,n-1]:[n-1,n])
    assert.deepEqual(data.sha,versions)
    if(n===85){
      const bound=vis(pairs+(reverse?'-reverse':'')+'/'+key+'-bindings')
      assert.deepEqual(data.materials,bound.materials)
      const shots=[84,85].map(id=>vis('audit'+id+'/'+key+'-medium-hq'))
      for(const field of ['calls','triangles'])assert.deepEqual(data[field],shots.map(s=>s[field]))
      for(const [i,w] of data.work.entries()){
        assert.deepEqual(w,bound.hq[i].work)
        assert.deepEqual(bound.hq[i].bindings,bound.stockPaint)
        assert.deepEqual([w.calls,w.triangles,w.draws],[data.calls[i],data.triangles[i],data.calls[i]+1])
        assert.equal(w.identical,true)
        assert.deepEqual([w.shadowDraws,w.allocations,w.textureWrites],[0,0,0])
        // Only the forward run moves before this probe. Check the baseline
        // and the candidate against the same recorded post-pan writes.
        const postPan=!reverse && ['A','C','F','I','J','K','L'].includes(key)
        assert.deepEqual([w.uploads,w.uploadBytes],postPan?[2,69632]:[0,0])
        assert.equal(w.blits.length,1)
        assert(w.blits[0].color&&w.blits[0].depth)
      }
    }
    assert.deepEqual(data.medians,data.series.map(median))
    assert.equal(data.classic.median,median(data.classic.times))
    assert.equal(data.order.length,2*count)
    assert.deepEqual(raw.order.slice(0,2).sort((a,b)=>a-b),data.rounds)
    for(let j=0;j<count;j++){
      const pair=raw.order.slice(0,2)
      if(Boolean(j%2)!==reverse)pair.reverse()
      assert.deepEqual(data.order.slice(2*j,2*j+2),pair)
    }
    for(const i of [0,1]){
      assert.equal(data.work[i].identical,true)
      assert.deepEqual(data.materials[i].changes,[])
      assert.equal(data.intervals[i].length,count)
      for(const [j,p] of data.intervals[i].entries()){
        assert(Math.abs(p.submitMs+p.readMs-data.series[i][j])<1e-6)
      }
    }
    total+=3*count
    const [a,b]=data.medians, delta=(b/a-1)*100
    const faster=data.series[1].filter((t,i)=>t<data.series[0][i]).length
    assert.equal(data.comparisons[0].wins,faster)
    assert.equal(data.comparisons[0].changePct,delta)
    return {a,b,delta,faster}
  }
  const {a,b,delta,faster}=measure(raw,8,false)
  assert.deepEqual([a,b,faster,raw.classic.median],[perf.a,perf.b,perf.wins,perf.classic.median])
  assert.equal(delta,perf.delta)
  before+=a; after+=b; wins+=faster
  const extra=pairs+'-reverse/'+key
  // R80 regressed twice on the coast and footbridge. Retest both
  // with the order reversed regardless of the first R81 timing.
  // Repeat the four R81 maps with mixed timing evidence, plus the slower wet sand control.
  // R83 also repeats the six regressions seen in both orders at R82 plus the other three scenes in the two trials.
  const retry=delta>2||(n===81&&'DK'.includes(key))||(n===82&&'FIJKL'.includes(key))||(n===83&&'ACDFGHJKL'.includes(key))||n===84||n>=85&&n<=90
  assert.equal(existsSync(join(root,'artifacts/visual-regression/'+extra+'.json')),retry)
  let repeat=null
  if(retry){
    const second=vis(extra)
    assert.deepEqual(second,perf.reverse)
    repeat=measure(second,12,true).delta
  }
  const sensitivity=n===84||n>=85&&n<=90?timingSensitivity([raw,perf.reverse]):undefined
  results.push({key,score,classic:raw.classic.median,previous:a,current:b,delta,faster,repeat,sensitivity})
}
assert.equal(views,32)
if(n>=82)assert.equal(challenges.flatMap(x=>x.rejected).length,4*results.length+2*assets.roadBatches)
let study
if(n===89||n===90){
  const checks=await import('./verify-study'+n+'.mjs')
  study=checks['verify'+n]({vis,read,rgba,surfaces,digests,root})
  assert.equal(study.release.fixedSamples,total)
  assert.equal(study.release.fixedWins,wins)
}
if(n===88){
  const {verify88}=await import('./verify-study88.mjs')
  study=verify88({vis,read,rgba,surfaces,digests})
  assert.equal(study.release.fixedSamples,total)
  assert.equal(study.release.fixedWins,wins)
}
if(n===87){
  const {verify87}=await import('./verify-study87.mjs')
  study=verify87({vis,read,rgba,surfaces,digests})
  assert.equal(study.release.fixedSamples,total)
  assert.equal(study.release.fixedWins,wins)
}
if(n===86){
  const {verify86}=await import('./verify-study86.mjs')
  study=verify86({vis,read,rgba,surfaces,digests})
  assert.equal(study.release.fixedSamples,total)
  assert.equal(study.release.fixedWins,wins)
}
console.log(JSON.stringify({study,challenges:n>=82?challenges:undefined,files:digests.size,round:n,assets:n>=77?assets:undefined,views,total,wins,before,after,delta:100*(after/before-1),
  mean:sum/results.length,passed:results.filter(r=>r.score>=95).length,
  samples:n>=78?checkSamples(report):undefined,solar:n===78?checkFrozenSun():undefined,variants:n===79?checkVariants():undefined,
  terrace:n===80?await checkTerrace():undefined,effects:n===81?checkBanksAndCrowns():n===82?checkCoastAndPorches():n===83?checkLeafWater():n===84?checkStreams():n===85?checkEvidence85():undefined,
  trials:n>=81&&n<=85?await checkRenderingTrials():undefined,results},null,2))
