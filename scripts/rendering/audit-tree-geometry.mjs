// Run from the project root with Node 24: node scripts/rendering/audit-tree-geometry.mjs
// Native Node loads the real model builder and catalogTree, without Vite, WebGL or an app session.
import { readFileSync, readdirSync } from 'node:fs'
import { registerHooks, stripTypeScriptTypes } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

const root = resolve('src/view/map3d')
const builder = pathToFileURL(resolve(root,'models/build-model.ts')).href
const hooks = registerHooks({
  resolve(spec,context,next) {
    if (spec.startsWith('.') && context.parentURL?.endsWith('.ts') && !spec.endsWith('.ts')) spec += '.ts'
    return next(spec,context)
  },
  load(url,context,next) {
    if (!url.endsWith('.ts')) return next(url,context)
    const original = readFileSync(new URL(url),'utf8')
    if (url !== builder) return {shortCircuit:true,format:'module',source:stripTypeScriptTypes(original,{mode:'transform'})}
    // Only the cache and sidecar registry below buildModel use import.meta.glob.
    // Directly load every sidecar instead and expose buildPart for the part lengths.
    const code = original.split('const cache =')[0]
      .replace(/^import .* from '(?:\.\/registry|\.\.\/\.\.\/\.\.\/state\/catalog\/catalog)';$/gm,'')
    return {shortCircuit:true,format:'module',source:stripTypeScriptTypes(code+'\nexport { buildPart };')}
  }
})
const {buildModel,buildPart} = await import(builder)
const {catalogTree} = await import(resolve(root,'vegetation/catalog-tree.ts'))
const {ensureFadeRadius} = await import(resolve(root,'draw/proximity-fade.ts'))
hooks.deregister()

// The wind stream alone does not imply a perforated shadow. Only the
// catalog species passing installTreePasses' depth gate use that mask.
const vegetation = readFileSync(resolve(root,'vegetation/layer.ts'),'utf8')
const gate = vegetation.match(/!this\.remodel && \/([^/]+)\/\.test\(key\)\s*\? this\.canopyDepth/)
assert(gate,'Review the depth material gate in vegetation/layer.ts')
const filtered = new RegExp(gate[1])
const dir = 'src/config/catalog/tree'
const ids = readdirSync(dir).filter(f=>f.endsWith('.model.json')).sort().map(f=>f.replace('.model.json',''))
const json = path => JSON.parse(readFileSync(path,'utf8'))
const sub = (a,b) => a.map((v,i)=>v-b[i])
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a]
const read = (a,i) => [a.getX(i),a.getY(i),a.getZ(i)]
function audit(id,quality) {
  const spec = json(dir+'/'+id+'.model.json').model3d
  const source = buildModel(spec,json(dir+'/'+id+'.json'),quality)
  ensureFadeRadius(source)
  const g = catalogTree(source,id)
  const p = g.attributes.position, normal = g.attributes.normal
  const light = g.attributes.aTreeLight, paint = g.attributes.aLeafPaint, bend = g.attributes.aFlex
  const result = {id,quality,parts:0,faces:0,open:0,miswound:0,inward:0,degenerate:0,windSeams:0,
    maxGap:0,minNormalDot:1,changedNormals:0,filtered:filtered.test('m:'+id),flexibleStemCorners:0,perforableStems:0,stemColors:{}}
  assert.equal(source.index,null)
  assert.equal(g.index?.count ?? p.count,source.attributes.position.count)
  const streams=['position','color','aDepthRank','aObjFade']
  if(stockFaces){
    streams.push('normal')
    const axis=g.getAttribute('aCrownAxis')
    assert(axis?.normalized&&axis.array instanceof Int8Array&&axis.count===p.count,id+' crown direction')
    result.axisBytes=axis.array.byteLength
    result.uniqueVertices=g.index?new Set(g.index.array).size:p.count
  }
  for (const name of streams) {
    const a = source.attributes[name], b = g.attributes[name]
    assert.deepEqual(b.array,a.array,id+': '+name+' stream')
    if (g.index) for (let i=0;i<p.count;i++) {
      const j = g.index.getX(i)
      if (i===j) continue
      for (let k=0;k<a.itemSize;k++) assert.equal(b.array[j*a.itemSize+k],a.array[i*a.itemSize+k],id+': '+name+' index')
    }
  }
  let offset = 0
  for (const part of spec.parts) {
    if (quality==='lite' && part.fullOnly) continue
    const model = buildPart(part,quality)
    const length = model.attributes.position.count
    model.dispose()
    const end = offset+length
    result.parts++
    const points = [], edges = new Map(), welded = new Map()
    const center = [0,0,0]
    // Weld only within a single primitive, including the sin(2pi) seam of cylinders.
    for (let i=offset;i<end;i++) {
      const point = read(p,i)
      for (let k=0;k<3;k++) center[k]+=point[k]/length
      const mask = paint.getZ(i)*(1-light.getZ(i))
      if (part.shape==='cylinder' && mask>.75) {
        result.flexibleStemCorners++
        if (result.filtered) result.perforableStems++
        result.stemColors[part.color] = (result.stemColors[part.color] ?? 0)+1
      }
      const hash = point.map(x=>Math.round(x*1e8)).join('/')
      const found = welded.get(hash)
      if (found) {
        result.maxGap = Math.max(result.maxGap,Math.hypot(...sub(point,found.point)))
        if (Math.abs(bend.getX(i)-bend.getX(found.i))>1e-6 || Math.abs(paint.getZ(i)-paint.getZ(found.i))>1e-6) result.windSeams++
      }
      if (!found) welded.set(hash,{point,i})
      points.push({point,i,ref:found?.i ?? i})
    }
    for (let i=0;i<length;i+=3) {
      result.faces++
      const tri = points.slice(i,i+3)
      const [a,b,c] = tri.map(v=>v.point)
      const n = cross(sub(b,a),sub(c,a))
      const size = Math.hypot(...n)
      if (size < 1e-12) {result.degenerate++;continue}
      if (dot(n,sub(a,center))<=0) result.inward++
      for (let j=0;j<3;j++) {
        const v = tri[j], w = tri[(j+1)%3]
        const key = Math.min(v.ref,w.ref)+'/'+Math.max(v.ref,w.ref)
        const entry = edges.get(key) ?? {n:0,sign:0}
        entry.n++; entry.sign+=Math.sign(w.ref-v.ref)
        edges.set(key,entry)
        const N = read(normal,g.index?.getX(v.i) ?? v.i)
        assert(Math.abs(Math.hypot(...N)-1)<1e-5)
        result.minNormalDot = Math.min(result.minNormalDot,dot(N,n)/size)
        if (dot(N,read(source.attributes.normal,v.i))<.99999) result.changedNormals++
      }
    }
    for (const {n,sign} of edges.values()) {
      if (n!==2) result.open++
      else if (sign) result.miswound++
    }
    offset=end
  }
  assert.equal(offset,p.count)
  g.dispose();source.dispose()
  return result
}
// Earlier versions perturbed the normal. With the original surface
// restored, the auxiliary direction only shapes the reflected light.
// This checks the authored models, not the GPU's compiled program. Refuse
// to certify another version of those hooks until this evaluator is updated.
const lighting = readFileSync(resolve(root,'assets/catalog-light.ts'),'utf8')
const stockFaces = lighting.includes('const planterReturn =')
if(stockFaces)assert.doesNotMatch(lighting,/\bobjectNormal\b|\bflatShading\s*=|\btransformedNormal\b|#undef\s+FLAT_SHADED/)
const normalHooks = lighting.split(stockFaces?'const planterReturn =':'const planterNormal =')[1].split('// A continuous grain')[0]
assert.equal(createHash('sha256').update(normalHooks).digest('hex'),
  stockFaces?'180dde116a7822bc6c072ed31b45bc89b37791472aea5a2498fa89638e82fc61':
  '80ce4eff8a910d29e538ebfc9d0f0d18b446d6dbd9bb3d946de1e9d1932604f8','Review catalog-light.ts normal hooks')
const clamp = t=>Math.max(0,Math.min(1,t))
function smooth(lo,hi,x) {const t=clamp((x-lo)/(hi-lo)); return t*t*(3-2*t)}
function smoothNormal(name,p,n,[r,g,b]) {
  const [x,y,z]=p
  const blend = (v,amount,threshold) => {
    const u = v.map(a=>a/Math.max(.01,Math.hypot(...v)))
    const d = dot(n,u)
    if (Math.abs(d)<=threshold) return n
    const f = amount(Math.abs(d))
    return n.map((a,i)=>a*(1-f)+Math.sign(d)*u[i]*f)
  }
  if (name==='stone') {
    const lobe = x<-.03 || y>.33 ? [x+.232,(y-.26)*.61,z*.54] : [x-.226,(y-.11)*1.57,(z-.008)*.94]
    const outer = smooth(.02,.12,Math.abs(x)+Math.max(0,y-.33))
    return blend(lobe,d=>.66*smooth(.38,.91,d)*outer,0)
  }
  const [X,Y,Z] = p.map(a=>a*2.65065/2.613)
  const green = r<.11 && g>.39 && b<.07
  const distance = Math.hypot(X,Z)
  if (!stockFaces && ((r>.65 && b<.18) || (green && distance>.76)) && Math.abs(n[1])<.45) {
    const f = Math.sign(X*n[0]+Z*n[2])*Math.hypot(n[0],n[2])/distance
    return [X*f,n[1],Z*f]
  }
  if ((b>g && b>.50) || (!stockFaces && green && Y-.04495>1.27 && distance<.76)) {
    return blend([.96*(X-.17),1.08*(Y-.04495-1.568),Z+.03],()=>.92,.43)
  }
  return n
}
function decoration([id,name],quality) {
  const path = 'src/config/catalog/outdoor/'+id
  const {model3d} = json(path+'.model.json')
  const geometry = buildModel(model3d,json(path+'.json'),quality)
  const {position, normal, color} = geometry.attributes
  let minNormalDot = 1, changedNormals = 0, auxiliaryDirections = 0
  for (let i=0; i<position.count; i++) {
    const n = read(normal,i)
    const q = smoothNormal(name,read(position,i),n,read(color,i))
    const similarity = dot(n,q)/(Math.hypot(...n)*Math.hypot(...q))
    minNormalDot = Math.min(minNormalDot,similarity)
    if (similarity<.99999) {
      if(stockFaces)auxiliaryDirections++
      else changedNormals++
    }
  }
  geometry.dispose()
  return {id,quality,vertices:position.count,minNormalDot,
    changedNormals,auxiliaryDirections}
}
const assets = [['decoration-stone-garden-mossy-rock','stone'],['decoration-sprouting-star-large-planter','planter']]
const qualities = ['full','lite']
const decorations = qualities.flatMap(q=>assets.map(a=>decoration(a,q)))
const rows = process.argv.includes('--decorations-only') ? [] : qualities.flatMap(q=>ids.map(id=>audit(id,q)))
const problems = [...rows,...decorations].filter(r=>r.open || r.miswound || r.inward || r.degenerate || r.windSeams || r.perforableStems || !(r.minNormalDot>0))
const report = {rows,decorations,problems}
const captures = process.argv.find(arg=>arg.startsWith('--captures='))?.slice(11)
if (captures) {
  const groups = []
  let originalSurfaces=0
  for (const scene of 'ABCDEFGHIJKL') {
    const snapshot = json(resolve(captures,scene+'-medium-hq-roads.json'))
    assert.deepEqual(snapshot.errors,[])
    for (const [key,mats] of Object.entries(snapshot.surfaces)) for (const m of mats) {
      if (m.flatShading && m.side===2) {originalSurfaces++;continue}
      assert(!stockFaces,scene+' '+key+' diverged from original face mode')
      const id=key.slice(2)
      const model = [...rows,...decorations].find(r=>r.id===id && r.quality==='full')
      assert(model && m.visible && !m.transparent && m.opacity===1 && !m.alphaTest && !m.maps.length,key)
      assert.equal(m.side,id.startsWith('tree-')?0:2)
      groups.push({scene,id,side:m.side,flatShading:m.flatShading,minNormalDot:model.minNormalDot})
    }
  }
  report.groups = groups
  report.originalSurfaces = originalSurfaces
}
console.log(JSON.stringify(report,null,2))
if (problems.length) process.exitCode=1
