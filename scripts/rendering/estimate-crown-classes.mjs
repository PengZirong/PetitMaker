// Offline estimate, never called by the renderer or the review verifier.
// Node 24. Run at the capture commit, or name its full trusted SHA as
// argument four to check the exact model sources against a prior commit.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve,relative} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {registerHooks,stripTypeScriptTypes} from 'node:module'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {verifyGrove97} from './verify-grove97.mjs'

const [folder,round,maps='CG',historical]=process.argv.slice(2)
assert(folder && /^\d+$/.test(round) && /^[A-L]+$/.test(maps))
if(historical)assert.match(historical,/^[a-f0-9]{40}$/)
const sha=execFileSync('git',['rev-parse','--verify',(historical??'HEAD')+'^{commit}'],{encoding:'utf8'}).trim()
function checked(path){
  const source=readFileSync(path,'utf8')
  const local=relative('.',path instanceof URL?fileURLToPath(path):path)
  assert(!local.startsWith('..'))
  assert(source===execFileSync('git',['show',sha+':'+local],{encoding:'utf8',maxBuffer:16<<20}),local+' differs from the capture commit')
  return source
}
for(const f of ['package-lock.json','package.json','scripts/rendering/verify-grove97.mjs'])checked(f)
const json=path=>JSON.parse(readFileSync(path,'utf8'))
const digest=data=>createHash('sha256').update(data).digest('hex')
const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)

// Same model-builder entry point as audit-tree-geometry.mjs. Never import
// the editor registry, allocate a context or change the archived records.
const root=resolve('src/view/map3d')
const builder=pathToFileURL(resolve(root,'models/build-model.ts')).href
const hooks=registerHooks({
  resolve(spec,context,next){
    if(spec.startsWith('.')&&context.parentURL?.endsWith('.ts')&&!spec.endsWith('.ts'))spec+='.ts'
    return next(spec,context)
  },
  load(url,context,next){
    if(!url.endsWith('.ts'))return next(url,context)
    let source=checked(new URL(url))
    if(url===builder)source=source.split('const cache =')[0]
      .replace(/^import .* from '(?:\.\/registry|\.\.\/\.\.\/\.\.\/state\/catalog\/catalog)';$/gm,'')
    return {shortCircuit:true,format:'module',source:stripTypeScriptTypes(source,{mode:'transform'})}
  }
})
const {buildModel}=await import(builder)
const {catalogTree}=await import(resolve(root,'vegetation/catalog-tree.ts'))
const {ensureFadeRadius}=await import(resolve(root,'draw/proximity-fade.ts'))
hooks.deregister()

const fixed=['position','normal','color','aObjFade','aDepthRank']
const inputs=['position','color','aFlex','aLeafPaint','aTreeLight','aCrownAxis']
function checkStreams(g,expected,n,names,key){
  assert(g.index===null && g.drawRange.start===0 && g.drawRange.count===Infinity)
  assert.deepEqual(g.groups,[])
  assert(!Object.hasOwn(expected,'index'))
  assert.deepEqual(expected.groups,[])
  assert.deepEqual(expected.range,[0,'Infinity'])
  assert.deepEqual(Object.keys(g.attributes).sort(),[...names].sort())
  assert.deepEqual(Object.keys(expected.attributes).sort(),[...names].sort())
  for(const name of names){
    const a=g.attributes[name]
    assert(a.isBufferAttribute && !a.isInterleavedBufferAttribute && !a.isInstancedBufferAttribute)
    const {array,count,itemSize,normalized}=a
    assert(count===n && array.length===count*itemSize && array.every(Number.isFinite))
    assert.deepEqual({format:array.constructor.name,count,normalized,size:itemSize,sha256:digest(bytes(array))},
      expected.attributes[name],key+'/'+name+' differs from the captured batch')
  }
}

// This is an upper limit on sharing the rest-space calculation, not an
// index for the lit draw. Never share across meshes, species or instances.
function distinct(g,n,names){
  const streams=names.map(name=>{
    const {array,itemSize}=g.attributes[name]
    return [bytes(array),itemSize*array.BYTES_PER_ELEMENT]
  })
  const seen=new Set()
  for(let i=0;i<n;i++){
    const key=streams.map(([b,k])=>b.toString('hex',i*k,(i+1)*k)).join('/')
    seen.add(key)
  }
  return seen.size
}

// Count exactly inactive inputs, never approximate tiny nonzero weights.
// A zero raw X or Z may rotate into a different axis on a dry fan.
function inactive(g,n){
  const {color,aLeafPaint:paint,aCrownAxis:axis,aTreeLight:light}=g.attributes
  let zeroLeaf=0,zeroWood=0,zeroOther=0,gold=0,noRelief=0,zeroPlanes=0,folds=0,dryFolds=0
  const nonLeaves=new Uint8Array(n)
  let skips=0,planes=0
  for(let i=0;i<n;i++){
    if(i%3===0){skips=0;planes=7}
    const y=paint.getY(i), z=paint.getZ(i), blossom=light.getY(i), wood=light.getZ(i)
    const warm=color.getX(i)>color.getY(i)
    const leaf=y < -1.5 && warm ? 0 : z
    assert(leaf>=0 && leaf<=1 && (wood===0||wood===1) && (blossom===0||blossom===1))
    if(leaf===0){
      zeroLeaf++
      nonLeaves[i]=1
      if(wood)zeroWood++
      else{zeroOther++;skips++}
    }else if(warm&&!blossom)gold++
    if(y<-.5)folds++
    const rotated=y<-.5 && leaf>0 && !blossom
    if(rotated)dryFolds++
    if(axis.getY(i)!==0)planes&=5
    if(rotated || axis.getX(i)!==0)planes&=6
    if(rotated || axis.getZ(i)!==0)planes&=3
    if(i%3===2){
      if(skips===3)noRelief++
      else zeroPlanes+=(planes&1)+((planes>>1)&1)+(planes>>2)
    }
  }
  const runs=Object.fromEntries([4,16,32,64].map(width=>{
    let lanes=0
    for(let i=0;i+width<=n;i+=width)if(nonLeaves.subarray(i,i+width).every(Boolean))lanes+=width
    return [width,lanes]
  }))
  return {zeroLeaf,zeroWood,zeroOther,gold,noRelief,zeroPlanes,folds,dryFolds,runs}
}

function assess(key,group,hq,frame,roads){
  assert(/^m:tree-[a-z-]+$/.test(key))
  const id=key.slice(2), b=hq.models[key]
  const folder='src/config/catalog/tree/'+id
  const source=buildModel(JSON.parse(checked(folder+'.model.json')).model3d,JSON.parse(checked(folder+'.json')),'full')
  ensureFadeRadius(source)
  const g=catalogTree(source,id), n=g.attributes.position.count
  const all=[...fixed,...inputs.filter(name=>!fixed.includes(name))]
  assert(n>0 && n%3===0 && b.source!==b.geometry)
  assert.deepEqual(frame.trees[id],{instances:group.count,triangles:n/3})
  assert.equal(roads.surfaces[key].length,1)
  const surface=roads.surfaces[key][0]
  assert(surface.visible && surface.side===2 && !surface.transparent && surface.flatShading)
  assert(group.visible && group.count>0 && Number.isSafeInteger(group.count))
  checkStreams(source,hq.geometries[b.source],n,fixed,key)
  checkStreams(g,hq.geometries[b.geometry],n,all,key)
  for(const name of fixed)assert(bytes(source.attributes[name].array).equals(bytes(g.attributes[name].array)),key+'/'+name)
  assert(bytes(g.attributes.position.array).equals(Buffer.from(group.positions,'base64')))
  const positions=distinct(g,n,['position'])
  const staticClasses=distinct(g,n,inputs)
  const fullClasses=distinct(g,n,all)
  assert(positions<=staticClasses && staticClasses<=fullClasses && fullClasses<=n)
  const counters=inactive(g,n)
  source.dispose()
  g.dispose()
  return {key,instances:group.count,corners:n,positions,staticClasses,fullClasses,...counters}
}

for(const map of maps){
  const record=json(resolve(folder,'trials'+round,'source',map+'-sources.json'))
  const base=resolve(folder,'audit'+round,map+'-medium-hq')
  const frame=json(base+'.json'), roads=json(base+'-roads.json')
  for(const x of [frame,record,roads])assert.deepEqual([x.sha,x.map,x.view],[sha,map,'medium'])
  assert.deepEqual([frame.mode,roads.mode,frame.lite,frame.profile.remodel,frame.profile.trees,frame.time],
    ['hq','hq',false,false,true,2])
  assert.deepEqual(roads.errors,[])
  const hq=record.surfaces[2]
  assert.deepEqual(hq.errors,[])
  // The verifier normalises its input destructively, so use a clone.
  const proof=verifyGrove97(structuredClone(record),roads.transforms)
  const keys=Object.keys(hq.grove?.groups??{}).sort()
  assert.deepEqual(keys,Object.keys(frame.trees).map(k=>'m:'+k).sort())
  const groups=keys.map(key=>assess(key,hq.grove.groups[key],hq,frame,roads))
  const weighted=field=>groups.reduce((n,row)=>n+row[field]*row.instances,0)
  const totals=Object.fromEntries(['corners','positions','staticClasses','fullClasses','zeroLeaf','zeroWood','zeroOther','gold','noRelief','zeroPlanes','folds','dryFolds'].map(k=>[k,weighted(k)]))
  for(const width of [4,16,32,64])totals['runs'+width]=groups.reduce((n,row)=>n+row.runs[width]*row.instances,0)
  assert.equal(proof.trees,groups.reduce((n,row)=>n+row.instances,0))
  console.log(JSON.stringify({sha,map,scope:'before colour culling',groups,totals}))
}
