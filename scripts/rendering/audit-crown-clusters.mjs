// Node 24. Read two trusted PetitMaker worktrees, each with dependencies.
// node scripts/rendering/audit-crown-clusters.mjs /path/to/R94 /path/to/R95 > crowns.json
// The comparison is byte-for-byte. SHA-256 values are for offline inspection.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, realpathSync } from 'node:fs'
import { registerHooks, stripTypeScriptTypes } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const trees = 'src/config/catalog/tree/'
const map3d = 'src/view/map3d/'
const targets = new Map([['tree-ginkgo',30],['tree-peach',56]])
const original = ['aDepthRank','aObjFade','color','normal','position']
const extra = ['aCrownAxis','aFlex','aLeafPaint','aTreeLight']
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const raw = array => Buffer.from(array.buffer,array.byteOffset,array.byteLength)
const keys = obj => Object.keys(obj).sort()
const manifest = {schema:'crown-clusters/1',node:process.version,ok:false,rows:[]}

function compare(a,b,label) {
  if (!a.equals(b)) throw Error(label+' byte mismatch: '+sha(a)+' vs '+sha(b))
  return sha(a)
}

// Follow audit-tree-geometry.mjs. Load the real builder up to its Vite
// registry cache; supply the two JSON files directly. Never import the
// comparator's own worktree as a stand-in for either argument.
async function open(root) {
  const file = path => readFileSync(resolve(root,path))
  const url = path => pathToFileURL(resolve(root,map3d+path+'.ts')).href
  const builder = url('models/build-model')
  const hooks = registerHooks({
    resolve(spec,ctx,next) {
      if (spec.startsWith('.') && ctx.parentURL?.endsWith('.ts') && !spec.endsWith('.ts')) spec += '.ts'
      return next(spec,ctx)
    },
    load(path,ctx,next) {
      if (!path.endsWith('.ts')) return next(path,ctx)
      let code = readFileSync(new URL(path),'utf8')
      if (path === builder) {
        const end = code.indexOf('const cache =')
        assert(end > code.indexOf('export function buildModel(') && end > 0,'model builder boundary')
        code = code.slice(0,end)
          .replace(/^import .* from '(?:\.\/registry|\.\.\/\.\.\/\.\.\/state\/catalog\/catalog)';$/gm,'')
          + '\nexport { buildPart };'
      }
      return {shortCircuit:true,format:'module',source:stripTypeScriptTypes(code,{mode:'transform'})}
    }
  })
  try {
    const {buildModel,buildPart} = await import(builder)
    const {ensureFadeRadius} = await import(url('draw/proximity-fade'))
    const {catalogTree} = await import(url('vegetation/catalog-tree'))
    const {leafPaint,crownLight} = await import(url('vegetation/leaves'))
    const ids = readdirSync(resolve(root,trees)).filter(f=>f.endsWith('.model.json')).sort()
      .map(f=>f.slice(0,-'.model.json'.length))
    const sources = Object.fromEntries(['models/build-model','vegetation/catalog-tree',
      'vegetation/layer','vegetation/leaves','assets/corner-index','draw/proximity-fade','draw/depth-rank']
      .map(path=>[path,sha(file(map3d+path+'.ts'))]))
    return {file,ids,sources,buildModel,buildPart,ensureFadeRadius,catalogTree,leafPaint,crownLight}
  } finally {
    hooks.deregister()
  }
}

// The catalog models use baked vertex paint, with no authored UV map.
// Check the generated lighting textures as data, not just code hashes.
// The 2D catalog PNGs are checked separately in the asset manifest.
function textureProof(before,after) {
  const make = api => {
    const leaves = api.leafPaint()
    return {leafPaint:leaves,crownLight:api.crownLight(leaves)}
  }
  const old = make(before), now = make(after)
  const desc = t => ({
    width:t.image.width,height:t.image.height,array:t.image.data.constructor.name,
    bytes:t.image.data.byteLength,format:t.format,type:t.type,colorSpace:t.colorSpace,
    wrapS:t.wrapS,wrapT:t.wrapT,minFilter:t.minFilter,magFilter:t.magFilter,
    anisotropy:t.anisotropy,flipY:t.flipY,premultiplyAlpha:t.premultiplyAlpha,
    unpackAlignment:t.unpackAlignment,generateMipmaps:t.generateMipmaps,mipmaps:t.mipmaps.length,
    matrix:t.matrix.toArray(),offset:t.offset.toArray(),repeat:t.repeat.toArray(),rotation:t.rotation
  })
  const result = {}
  for (const [name,channels] of [['leafPaint',1],['crownLight',4]]) {
    const a = old[name], b = now[name], info = desc(a)
    assert.deepEqual(desc(b),info,name+' sampler or dimensions')
    assert.deepEqual([info.width,info.height,info.array,info.bytes,info.mipmaps],
      [256,256,'Uint8Array',256*256*channels,0],name)
    const pixels = compare(raw(a.image.data),raw(b.image.data),name)
    result[name] = {...info,sharedSha256:pixels}
    a.dispose()
    b.dispose()
  }
  // Pin the sampling, texture wiring and depth shader. This is a
  // source check, distinct from inspecting live material bindings.
  const sections = api => {
    const src = api.file(map3d+'vegetation/layer.ts').toString()
    const block = (start,end) => {
      const i = src.indexOf(start), j = src.indexOf(end,i)
      assert(i >= 0 && j > i,'missing shader section '+start)
      return Buffer.from(src.slice(i,j))
    }
    return {
      relief:block('const relief =','const snowDeposit ='),
      fragmentPrelude:block("shader.fragmentShader = shader.fragmentShader.replace('#include <color_pars_fragment>'",
        "shader.vertexShader = shader.vertexShader.replace('#include <common>'"),
      fragment:block("shader.fragmentShader = shader.fragmentShader.replace('#include <common>'", 'function crownDepth('),
      shadow:block('function crownDepth(', 'function installTreePasses('),
      wiring:Buffer.from(src.split('\n').filter(s=>/uLeafPaint|uCanopy|this\.paint\b|this\.relief\b|= leafPaint\(/.test(s)).join('\n'))
    }
  }
  const a = sections(before), b = sections(after)
  result.sharedSourceSha256 = Object.fromEntries(keys(a).map(k=>[k,compare(a[k],b[k],k)]))
  return result
}

// Strip or isolate the new lane by copying bytes rather than converting
// floats. Signed zero and all bits in the original three lanes must match.
function lanes(a,start=0,count=a.itemSize) {
  const bytes = raw(a.array)
  if (!start && count === a.itemSize) return bytes
  const width = a.array.BYTES_PER_ELEMENT
  const out = Buffer.alloc(a.count*count*width)
  for (let i=0;i<a.count;i++) {
    const off = (i*a.itemSize+start)*width
    bytes.copy(out,i*count*width,off,off+count*width)
  }
  return out
}
function layout(a) {
  return {array:a.array.constructor.name,count:a.count,itemSize:a.itemSize,
    normalized:a.normalized,usage:a.usage,gpuType:a.gpuType,bytes:a.array.byteLength}
}
function shape(g) {
  assert.deepEqual(keys(g.morphAttributes),[])
  return {groups:g.groups,drawRange:[g.drawRange.start,g.drawRange.count===Infinity?'all':g.drawRange.count],
    min:g.boundingBox.min.toArray(),max:g.boundingBox.max.toArray()}
}
function loadTree(api,id,quality,label) {
  const spec = JSON.parse(api.file(trees+id+'.model.json')).model3d
  const item = JSON.parse(api.file(trees+id+'.json'))
  const stock = api.buildModel(spec,item,quality)
  api.ensureFadeRadius(stock)
  assert.equal(stock.index,null,label+' expanded source')
  assert.deepEqual(keys(stock.attributes),original,label+' stock streams')
  const count = stock.attributes.position.count
  assert(count > 0 && count%3 === 0,label+' corners')
  // Freeze the evidence before calling catalogTree in case it ever
  // starts editing the supplied geometry in place.
  const snapshots = Object.fromEntries(original.map(k=>[k,Buffer.from(lanes(stock.attributes[k]))]))
  const prior = structuredClone(shape(stock))
  const lit = api.catalogTree(stock,id)
  assert.deepEqual(keys(stock.attributes),original,label+' source mutation')
  assert.equal(stock.index,null,label+' source index mutation')
  assert.deepEqual(shape(stock),prior,label+' source shape mutation')
  assert.deepEqual(shape(lit),prior,label+' HQ shape')
  assert.deepEqual(keys(lit.attributes),[...original,...extra].sort(),label+' HQ streams')
  for (const k of original) {
    const a = stock.attributes[k], b = lit.attributes[k]
    assert.deepEqual(layout(b),layout(a),label+' layout '+k)
    compare(snapshots[k],lanes(a),label+' source '+k)
    compare(snapshots[k],lanes(b),label+' HQ '+k)
  }
  for (const a of Object.values(lit.attributes)) {
    assert(a.isBufferAttribute && a.count===count && a.array.length===a.itemSize*count,label+' vertex stream')
  }
  // Index reuse must still resolve to the original corner at every
  // draw offset, for every attribute, including the newly packed W.
  if (lit.index) {
    assert.equal(lit.index.count,count,label+' index count')
    for (let i=0;i<count;i++) {
      const j = lit.index.getX(i)
      if (i===j) continue
      assert(Number.isInteger(j) && j>=0 && j<count,label+' index bounds')
      for (const [k,a] of Object.entries(lit.attributes)) {
        for (let n=0;n<a.itemSize;n++) {
          if (!Object.is(a.array[i*a.itemSize+n],a.array[j*a.itemSize+n])) {
            throw Error(label+' wrong corner '+i+' -> '+j+' '+k+'['+n+']')
          }
        }
      }
    }
  }
  return {spec,stock,lit,count,shape:prior}
}

// Independent of the new union-find. Use the R94 builder to delimit
// each authored part, then recover its centre from scaled stock points.
function anchorProof(before,old,current,id,quality,label) {
  const b = old.stock.boundingBox, p = old.stock.attributes.position
  const {aLeafPaint:paint,aTreeLight:light} = old.lit.attributes
  const w = current.lit.attributes.aTreeLight
  const r = Math.max(Math.abs(b.min.x),Math.abs(b.max.x),Math.abs(b.min.z),Math.abs(b.max.z))
  const h = b.max.y-b.min.y
  const codes = new Set()
  let offset = 0, wood = 0
  for (const part of old.spec.parts) {
    if (quality==='lite' && part.fullOnly) continue
    const unit = before.buildPart(part,quality)
    const end = offset+unit.attributes.position.count
    unit.dispose()
    assert(end<=p.count && end>offset && end%3===0,label+' part bounds')
    const stem = part.shape==='cylinder'
    let expected = 1
    if (stem) wood += end-offset
    else {
      assert(['sphere','petal'].includes(part.shape),label+' unexpected crown primitive')
      const box = b.clone().makeEmpty(), point = b.min.clone()
      for (let i=offset;i<end;i++) box.expandByPoint(point.fromBufferAttribute(p,i))
      const c = box.getCenter(point)
      const x = Math.round(127*c.x/r)+128, z = Math.round(127*c.z/r)+128
      const y = Math.round(255*(c.y-b.min.y)/h)
      expected = ((x<<16)|(y<<8)|z)/2**24
      assert(expected>=0 && expected<1 && !codes.has(expected),label+' non-unique centre')
      codes.add(expected)
    }
    for (let i=offset;i<end;i++) {
      if (stem !== (light.getZ(i)===1) || stem !== (paint.getZ(i)===0)) {
        throw Error(label+' wood/leaf classification at '+i)
      }
      if (!Object.is(w.getW(i),expected)) throw Error(label+' W at '+i+' expected '+expected+' got '+w.getW(i))
    }
    offset = end
  }
  assert.equal(offset,p.count,label+' part coverage')
  assert.equal(codes.size,targets.get(id),label+' unique centres')
  assert(wood>0 && wood<p.count,label+' wood bypass')
  return {centres:codes.size,woodCorners:wood,crownCorners:p.count-wood,
    bytesAdded:p.count*4,wSha256:sha(lanes(w,3,1))}
}

function compareTree(before,after,id,quality) {
  const label = id+'/'+quality
  const a = loadTree(before,id,quality,label+' R94')
  const b = loadTree(after,id,quality,label+' R95')
  assert.deepEqual(a.shape,b.shape,label+' shape')
  assert.equal(a.count,b.count,label+' count')
  const row = {id,quality,corners:a.count,triangles:a.count/3,shape:a.shape,index:null,attributes:{}}
  const u = a.lit.index, v = b.lit.index
  assert.equal(!!u,!!v,label+' indexed')
  if (u) {
    assert.deepEqual(layout(u),layout(v),label+' index layout')
    row.index = {...layout(u),sharedSha256:compare(lanes(u),lanes(v),label+' index')}
  }
  for (const name of keys(a.lit.attributes)) {
    const l = a.lit.attributes[name], r = b.lit.attributes[name]
    const extend = name==='aTreeLight' && targets.has(id)
    if (name==='aTreeLight') {
      assert(l.array instanceof Float32Array && l.itemSize===3 && !l.normalized,label+' old light')
    }
    const expected = layout(l)
    if (extend) {
      expected.itemSize = 4
      expected.bytes += 4*a.count
    }
    assert.deepEqual(layout(r),expected,label+' '+name+' layout')
    const sharedSha256 = compare(lanes(l),lanes(r,0,l.itemSize),label+' '+name)
    row.attributes[name] = {source:original.includes(name)?'stock':'aux',...layout(l),sharedSha256}
    if (extend) {
      row.attributes[name].candidate = {...layout(r),sha256:sha(lanes(r))}
      row.anchor = anchorProof(before,a,b,id,quality,label)
    }
  }
  for (const src of [a,b]) {
    src.lit.dispose()
    src.stock.dispose()
  }
  return row
}

async function main() {
  assert.equal(process.argv.length,4,'usage: node audit-crown-clusters.mjs R94_ROOT R95_ROOT')
  const [first,second] = process.argv.slice(2).map(path=>realpathSync(path))
  assert.notEqual(first,second,'Two distinct worktrees are required')
  const before = await open(first), after = await open(second)
  manifest.sources = {R94:before.sources,R95:after.sources}
  assert.deepEqual(after.ids,before.ids,'tree model inventory')
  assert.equal(before.ids.length,26,'R94 catalog model count')
  for (const id of targets.keys()) assert(before.ids.includes(id),'Missing '+id)
  manifest.assets = before.ids.map(id=>{
    const shared = path => compare(before.file(path),after.file(path),path)
    return {id,model:shared(trees+id+'.model.json'),entry:shared(trees+id+'.json'),
      icon2D:shared('src/assets/icons/catalog/'+id+'.png')}
  })
  manifest.textures = textureProof(before,after)
  const totals = {}
  for (const quality of ['full','lite']) {
    const rows = []
    for (const id of before.ids) {
      const row = compareTree(before,after,id,quality)
      rows.push(row)
      manifest.rows.push(row)
    }
    const expanded = rows.filter(row=>row.anchor)
    assert.deepEqual(expanded.map(row=>row.id),[...targets.keys()])
    totals[quality] = {models:rows.length,expanded:expanded.map(row=>row.id),
      corners:rows.reduce((n,row)=>n+row.corners,0),
      bytesAdded:expanded.reduce((n,row)=>n+row.anchor.bytesAdded,0)}
  }
  manifest.totals = totals
  manifest.ok = true
}

try {
  await main()
} catch (error) {
  manifest.error = String(error?.message ?? error)
  console.error(error)
  process.exitCode = 1
}
console.log(JSON.stringify(manifest,null,2))
