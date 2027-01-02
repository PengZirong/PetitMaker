// Verify a pair of captures against the original twelve fixed maps. No WebGL
// or package install is required. root points to visual-regression, not artifacts.
import {latestReview} from './review-range.mjs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import {checkCrownStreams,crownProof95} from './verify-crown95.mjs'
import {checkWakeStreams107} from './verify-wake-streams107.mjs'
import {verifyGrove97} from './verify-grove97.mjs'
import { join } from 'node:path'

const hasGrove=r=>r>=97&&r<=latestReview
const scenes='ABCDEFGHIJKL'
const original='e2a582f64681765fe6d34721b9de4ef37b0a43ae'
const digest=data=>createHash('sha256').update(data).digest('hex')
const keys=value=>Object.keys(value).sort()
const camera=['map','view','matrix','projection','angle','fov','time','objects','width','height','renderer','lite','trees']

// Keep the same ID map across all four phases. Aliases must survive a
// Classic -> HQ -> Classic switch, even when a model has several materials.
function signature(surfaces){
  const ids=new Map()
  const raw=JSON.stringify(surfaces)
  assert(!raw.includes('~runtime-id~'))
  return digest(raw.replace(/\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/g,uuid=>{
    if(!ids.has(uuid))ids.set(uuid,'~runtime-id~'+ids.size)
    return ids.get(uuid)
  }))
}

function inspect(source,key,sha){
  const {surfaces}=source
  assert.deepEqual([source.sha,source.map,source.view,source.identical],[sha,key,'medium',true])
  assert.deepEqual(surfaces.map(s=>s.phase),['baseline','classic','hq','restored'])
  const [base,classic,hq,restored]=surfaces
  for(const s of surfaces){
    assert.deepEqual(s.errors,[],key+' '+s.phase)
    if(s!==hq)assert.deepEqual([s.review,s.allowed],[[],[]])
    for(const name of ['models','terrain','geometries','materials','textures','errors','review','allowed']){
      assert.equal(s.summary[name],Object.keys(s[name]).length,key+' '+s.phase+' '+name)
    }
  }
  assert.deepEqual(classic.models,base.models)
  assert.deepEqual(restored.models,base.models)
  assert.deepEqual(keys(hq.models),keys(base.models))
  const trees=[]
  let lightingBindings=0
  for(const [id,model] of Object.entries(base.models)){
    const label=key+' '+id
    assert.equal(model.geometry,model.source,label)
    const stock=base.geometries[model.source]
    assert(stock&&model.materials.length>0,label)
    for(const s of [classic,hq,restored]){
      const m=s.models[id]
      assert.equal(m.source,model.source,label)
      const g=s.geometries[m.geometry]
      if(m.geometry===model.geometry)assert.deepEqual(g,stock,label)
      else {
        assert(s===hq&&id.startsWith('m:tree-'),label)
        trees.push(id)
        for(const k of ['range','groups'])assert.deepEqual(g[k],stock[k],label+' '+k)
        for(const [a,value] of Object.entries(stock.attributes))assert.deepEqual(g.attributes[a],value,label+' '+a)
        assert.deepEqual(keys(g.attributes).filter(a=>!Object.hasOwn(stock.attributes,a)),
          ['aCrownAxis','aFlex','aLeafPaint','aTreeLight'],label)
      }
      assert.equal(m.materials.length,model.materials.length,label)
      for(const [i,uuid] of m.materials.entries()){
        const src=base.materials[model.materials[i]],dst=s.materials[uuid]
        for(const k of ['surface','slots'])assert.deepEqual(dst[k],src[k],label+' '+k)
        for(const t of Object.values(src.slots)){
          if(!t)continue
          assert(base.textures[t],label)
          assert.deepEqual(s.textures[t],base.textures[t],label+' texture')
        }
        if(uuid!==model.materials[i])lightingBindings++
      }
    }
  }
  return {signature:signature(surfaces),models:keys(base.models),trees:trees.sort(),lightingBindings,
    review:hq.review,allowed:hq.allowed.length}
}

function roads(record,key,sha,mode){
  assert.deepEqual([record.sha,record.map,record.view,record.mode,record.errors],[sha,key,'medium',mode,[]])
  assert.equal(record.roads.length===0,key==='D')
  return record.roads.map(({program,clock,cache,...batch})=>{
    assert(Number.isInteger(program)&&cache)
    assert.deepEqual(clock,{scene:2,bound:true,gpu:mode==='classic'?null:2})
    assert(batch.triangles>0&&batch.badRgb===0&&batch.maxUvError>=0&&batch.maxUvError<1e-5,key+' '+batch.id)
    if(batch.id==='plain')assert.equal(batch.sha256,null)
    else assert.match(batch.sha256,/^[a-f0-9]{64}$/)
    return batch
  }).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)
}

// Driver program numbers depend on compilation order. Follow the link to
// the recorded shader excerpts for each material slot and each paving batch.
function programs(data){
  const linked=id=>{
    assert(Number.isInteger(id)&&Object.hasOwn(data.programs,id))
    return data.programs[id]
  }
  const models=keys(data.modelPrograms).map(k=>[k,data.modelPrograms[k].map(linked)])
  const paths=data.roads.map(r=>[r.id,r.cache,linked(r.program)])
  return digest(JSON.stringify([models,paths,data.review,data.meadow,data.layers]))
}

function inventory(frame,reference,source){
  const {counts,meshes,strict,strictNormals}=frame.inventory
  assert.deepEqual([strict,strictNormals],[true,true])
  assert.deepEqual(counts,reference.counts)
  assert.deepEqual(keys(meshes),source.models)
  for(const [id,{sameSource,colors,positions,normals,...mesh}] of Object.entries(meshes)){
    const derived=frame.mode==='hq'&&source.trees.includes(id)
    assert.deepEqual([sameSource,colors,positions,normals],[!derived,true,true,true],id)
    assert.deepEqual(mesh,reference.meshes[id],id)
  }
}

export function verifyOriginals(root,n,bytes=readFileSync){
  assert(Number.isSafeInteger(n)&&n>=92)
  const read=path=>JSON.parse(bytes(join(root,path+'.json'),'utf8'))
  const png=path=>bytes(join(root,path+'.png'))
  const versions=read('audit-board'+n+'/A').evidence[0].versions
  assert.equal(versions.length,2)
  for(const sha of versions)assert.match(sha,/^[a-f0-9]{40}$/)
  assert.notEqual(versions[0],versions[1])
  const rounds=[n-1,n]
  const pins={91:'ff5cba2f643e57066385b59936136e449720ceb1',92:'d14a24559440608144d46322124fa6992a9a481e'}
  for(const [i,r] of rounds.entries())if(pins[r])assert.equal(versions[i],pins[r])
  const checks=[],totals={views:0,classicMatches:0,sourceStages:0,groups:0,treeStreams:0,lightingBindings:0,roadBatches:0}
  const crown=rounds.includes(95)?crownProof95(bytes(join(root,'crown.json'))):null
  const perScene={},grove={},wakeStreams={}
  for(const key of scenes){
    const board=read('audit-board'+n+'/'+key)
    assert.equal(board.key,key)
    const views='ABCD'.includes(key)?['medium','player']:['medium','focus','side']
    assert.deepEqual(board.evidence.map(e=>e.view),views)
    const paving=read('audit'+(n-1)+'/'+key+'-medium-classic-roads')
    const [prior,current]=rounds.map((r,i)=>{
      const source=read('trials'+r+'/source/'+key+'-sources')
      if(r>=107){
        const verified=checkWakeStreams107(source)
        if(wakeStreams[key])assert.deepEqual(verified,wakeStreams[key])
        wakeStreams[key]=verified
      }
      if(crown)checkCrownStreams(source,crown,r===95)
      if(hasGrove(r)){
        const checked=verifyGrove97(source,paving.transforms)
        if(grove[key])assert.deepEqual(checked,grove[key],key+' changed crown table')
        grove[key]=checked
      }
      return inspect(source,key,versions[i])
    })
    assert.deepEqual(current,prior,key+' source stages')
    const batches=roads(paving,key,versions[0],'classic')
    for(const k of ['transforms','surfaces','modelPrograms'])assert.deepEqual(keys(paving[k]),current.models)
    checks.push([key,current.signature,batches,paving.transforms,paving.surfaces])
    for(const mode of ['classic','hq']){
      const records=rounds.map((r,i)=>{
        const data=read('audit'+r+'/'+key+'-medium-'+mode+'-roads')
        assert.deepEqual(roads(data,key,versions[i],mode),batches,key+' '+mode+' roads')
        assert.deepEqual(data.transforms,paving.transforms,key+' placement')
        assert.deepEqual(data.surfaces,paving.surfaces,key+' material')
        assert.deepEqual(keys(data.modelPrograms),current.models)
        return programs(data)
      })
      assert.deepEqual(records[1],records[0],key+' '+mode+' road review')
      checks.push(records[0])
    }
    for(const row of board.evidence){
      const stem='/'+key+'-'+row.view+'-'
      const stock='audit51'+stem+'classic'
      const ref=read(stock),image=png(stock)
      assert.deepEqual([ref.sha,ref.map,ref.view,ref.mode,ref.lite,ref.time,ref.width,ref.height,ref.replacements],
        [original,key,row.view,'classic',false,2,1280,720,[]])
      const counts={...ref.inventory.counts}
      assert(image.length>24&&image.readUInt32BE(0)===0x89504e47)
      assert.deepEqual([image.readUInt32BE(16),image.readUInt32BE(20)],[ref.width,ref.height])
      assert.equal(Object.values(counts).reduce((a,b)=>a+b,0),ref.objects)
      for(const id of ['__plaza__','facility-station'])if(!board.counts[id]&&counts[id]===1)delete counts[id]
      assert.deepEqual(counts,board.counts)
      assert.deepEqual(keys(ref.inventory.meshes),current.models)
      for(const k of camera)assert.notEqual(ref[k],undefined,k)
      checks.push([camera.map(k=>ref[k]),ref.profile,ref.inventory,digest(image)])
      assert.deepEqual(row.versions,versions)
      assert.deepEqual(row.previousReplacements,[])
      assert.deepEqual([row.assets,row.trees],[current.models.length,current.trees.length])
      assert.deepEqual([...row.enhancedGeometry].sort(),current.trees)
      assert.deepEqual([...row.originalGeometry].sort(),current.models.filter(x=>!current.trees.includes(x)))
      for(const [i,r] of rounds.entries()){
        for(const mode of ['classic','hq']){
          const path='audit'+r+stem+mode,f=read(path)
          assert.deepEqual([f.sha,f.mode,f.replacements],[versions[i],mode,[]],path)
          for(const k of camera)assert.deepEqual(f[k],ref[k],path+' '+k)
          assert.deepEqual(f.profile,{...ref.profile,remodel:false},path+' profile')
          inventory(f,ref.inventory,current)
          if(mode==='classic'){
            assert.deepEqual([f.calls,f.triangles],[ref.calls,ref.triangles],path)
            assert(image.equals(png(path)),path+' image mismatch')
            totals.classicMatches++
          }else assert.deepEqual([f.calls,f.triangles],[row.calls[i],row.triangles[i]],path)
        }
      }
    }
    const stats={views:views.length,groups:current.models.length,treeStreams:current.trees.length,
      lightingBindings:current.lightingBindings,roadBatches:batches.length,sourceStages:8}
    for(const [k,value] of Object.entries(stats))totals[k]+=value
    perScene[key]={...stats,review:current.review,allowed:current.allowed}
  }
  // Pin both sides. Identical edits to both archives must not pass as an
  // unchanged baseline. Includes all HQ exceptions, R51 PNGs and road footprints.
  const baseline=digest(JSON.stringify(checks))
  assert.equal(baseline,'236bec24df681cf8520a136d857d218a813bc022879c0c40b84787f4dece8125',
    'R51 cameras and pixels or the approved R92 asset bindings changed')
  return {original,versions,baseline,...totals,perScene,...(n>=107?{wakeStreams}:{}),...(rounds.some(hasGrove)?{grove}:{})}
}