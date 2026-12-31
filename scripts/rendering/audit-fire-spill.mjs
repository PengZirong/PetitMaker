// SHA75=<base> SHA76=<next> node scripts/rendering/audit-fire-spill.mjs /dev/shm/fire76
// Fixed I-focus captures only. Compare changes in the displayed image, never
// infer physical illumination or a quality score from a brighter orange patch.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import sharp from 'sharp'

assert(process.argv[2], 'Expected the directory containing 75/ and 76/')
const root = resolve(process.argv[2])
const times = [0,1,2], versions = ['75','76'], modes = ['hq','night']
const pairs = [[0,1],[1,2],[0,2]]
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const expected = {}, revisions = {}, frames = [], missing = []
for (const version of versions) {
  expected[version] = process.env['SHA'+version]?.toLowerCase() || null
  if (expected[version]) assert.match(expected[version], /^[a-f0-9]{8,40}$/)
}

// Selected on R75 before comparing any candidate. All bounds are half-open.
// The open side of the hearth exposes the lawn immediately under the crossbar.
const areas = {
  grassNear: [774,447,825,457],
  grassEdge: [779,461,820,470],
  grassSide: [667,414,689,432],
  logFront: [770,416,828,426],
  logTop: [706,367,727,382],
  logInside: [735,368,748,379],
  core: [763,337,791,391],
  controlGrass: [617,495,710,522],
  controlDoor: [436,295,462,339],
  controlRoad: [817,570,980,590],
  controlWater: [811,173,870,202],
}
const exclude = [550,255,1010,550]
const fire = 'decoration-wildwood-bonfire'
let reference, inventory
const checks = { profile:{}, geometry:{}, frames:0 }
function check(meta, version, mode, t, name) {
  const {sha, profile, width, height, angle} = meta
  assert.match(sha, /^[a-f0-9]{40}$/, name+' SHA')
  revisions[version] ??= sha
  assert.equal(sha, revisions[version], name+' mixed commits')
  if (expected[version]) assert(sha.startsWith(expected[version]), name+' wrong commit')
  assert.deepEqual([meta.map,meta.view,meta.mode,meta.lite,meta.time], ['I','focus',mode,false,t], name)
  assert(width >= 1280 && width*9 === height*16, name+' capture resolution')
  assert.equal(meta.objects,184,name+' save object count')
  assert.deepEqual(meta.replacements,[],name+' replacement geometry')
  assert.equal(profile.environment, mode==='hq' ? 'day' : 'night', name)
  assert.equal(profile.remodel,false,name+' remodel')
  for (const flag of ['contact','wind','grass','post','grade']) assert.equal(profile[flag],true,name+' '+flag)
  assert.equal(meta.fov,37,name+' lens')
  for (const [key,value] of Object.entries({tx:-27,tz:-23,az:-16,el:23})) {
    assert(Math.abs(angle[key]-value)<1e-7,name+' camera '+key)
  }
  for (const key of ['matrix','projection']) {
    assert(meta[key].length===16 && meta[key].every(Number.isFinite), name+' '+key)
  }
  // Verify the actual camera centre too: cropping the right azimuth at
  // another distance would sample different objects.
  const camera = [-31.432745619246347,6.136332491583743,-12.784886123488231]
  camera.forEach((value,i)=>assert(Math.abs(meta.matrix[12+i]-value)<1e-6,name+' camera origin'))
  reference ??= meta
  for (const key of ['width','height','angle','matrix','projection','renderer','trees','objects']) {
    assert(meta[key]!=null,name+' missing '+key)
    assert.deepEqual(meta[key],reference[key],name+' '+key)
  }
  checks.profile[mode] ??= profile
  assert.deepEqual(profile,checks.profile[mode],name+' profile drift')
  const draw = {calls:meta.calls, triangles:meta.triangles}
  assert(Object.values(draw).every(v=>Number.isInteger(v)&&v>0),name+' invalid draw metrics')
  // Night has different ambient effects. Only compare matching conditions.
  const slot = mode+'-'+t
  checks.geometry[slot] ??= draw
  assert.deepEqual(draw,checks.geometry[slot],name+' draw counts differ across versions')
  checks.frames++
  if (!meta.inventory) {
    missing.push(name+' inventory absent')
    return
  }
  const {counts,meshes,strict,strictNormals} = meta.inventory
  if (!strict || !strictNormals) missing.push(name+' strict stream checks absent')
  assert.equal(counts[fire],1,name+' bonfire count')
  assert.equal(Object.values(counts).reduce((a,b)=>a+b,0),meta.objects,name+' save counts')
  const hearth = meshes['m:'+fire]
  assert.deepEqual([hearth.count,hearth.vertices,hearth.material],[1,2028,'MeshLambertMaterial'],name+' catalog bonfire')
  for (const [key,mesh] of Object.entries(meshes)) {
    for (const field of ['positions','colors','normals']) assert.equal(mesh[field],true,name+' '+key+' '+field)
    if (!key.startsWith('m:tree-')) assert.equal(mesh.sameSource,true,name+' '+key+' mesh replacement')
    assert(mesh.material && Number.isInteger(mesh.vertices) && mesh.vertices>0,name+' '+key+' type/vertices')
  }
  inventory ??= {counts,meshes}
  assert.deepEqual({counts,meshes},inventory,name+' geometry or material inventory')
}

async function read(version, mode, t) {
  const name = version+'/'+t+'/I-focus-'+mode
  const json = readFileSync(join(root,name+'.json'))
  const meta = JSON.parse(json)
  check(meta,version,mode,t,name)
  const file = readFileSync(join(root,name+'.png'))
  const source = sharp(file)
  const {format,width,height,depth} = await source.metadata()
  assert.deepEqual([format,width,height,depth],['png',meta.width,meta.height,'uchar'],name+' image layout')
  const data = await source.removeAlpha().raw().toBuffer()
  assert.equal(data.length,3*width*height,name+' RGB layout')
  frames.push({name,sha:meta.sha,time:t,pngSHA256:hash(file),metadataSHA256:hash(json),rgbSHA256:hash(data)})
  return data
}

const rounded = v => Math.round(v*10000)/10000
const luma = (rgb,i) => .299*rgb[i]+.587*rgb[i+1]+.114*rgb[i+2]
function describe(rgb, indices) {
  let sum=0, square=0, r=0, g=0, b=0, red255=0, any255=0
  for (const i of indices) {
    const y=luma(rgb,i)
    sum+=y; square+=y*y; r+=rgb[i]; g+=rgb[i+1]; b+=rgb[i+2]
    red255+=Number(rgb[i]===255)
    any255+=Number(Math.max(rgb[i],rgb[i+1],rgb[i+2])===255)
  }
  const n=indices.length, mean=sum/n
  return {meanY:rounded(mean),sdY:rounded(Math.sqrt(Math.max(0,square/n-mean*mean))),
    meanRGB:[r,g,b].map(x=>rounded(x/n)),meanRG:rounded((r-g)/n),red255,any255}
}

function diff(a,b,indices) {
  let y=0,absY=0,rg=0,absRG=0,changed=0,over6=0,max=0
  for (const i of indices) {
    const dy=luma(b,i)-luma(a,i)
    const dr=b[i]-a[i], dg=b[i+1]-a[i+1], db=b[i+2]-a[i+2]
    const d=Math.max(Math.abs(dr),Math.abs(dg),Math.abs(db))
    y+=dy; absY+=Math.abs(dy); rg+=dr-dg; absRG+=Math.abs(dr-dg)
    changed+=Number(d>0); over6+=Number(d>6); max=Math.max(max,d)
  }
  const n=indices.length
  return {deltaY:rounded(y/n),madY:rounded(absY/n),deltaRG:rounded(rg/n),madRG:rounded(absRG/n),
    changed,over6,max}
}

// The same pixels are compared across all three times and both versions.
// R75 and R76 may use different daylight highlight curves. Both leave
// linear channels below .76 alone; 220 sRGB gives a conservative margin.
// This is an output-space diagnostic, not an inverse tone map.
function region(images,rect,width) {
  const [x0,y0,x1,y1]=rect
  const all=[], low=[]
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const i=3*(y*width+x)
    all.push(i)
    if(images.every(a=>Math.max(a[i],a[i+1],a[i+2])<220)) low.push(i)
  }
  function section(idx) {
    if(!idx.length)return null
    const out={n:idx.length}
    for (const [j,version] of versions.entries()) {
      const f=images.slice(3*j,3*j+3)
      out[version]={samples:f.map(a=>describe(a,idx)),temporal:pairs.map(([a,b])=>diff(f[a],f[b],idx))}
    }
    out.crossVersion=times.map(t=>diff(images[t],images[t+3],idx))
    return out
  }
  const full=section(all)
  return {rect,full,below220:low.length===all.length ? 'all' : section(low)}
}

// Far from the hearth, compare the same time across versions. Count
// differences both with and without highlight-prone pixels.
function outside(a,b,width,height,limits) {
  const [x0,y0,x1,y1]=limits
  const full={n:0,changed:0,over6:0,max:0}, low={...full}
  function add(s,d) {
    s.n++; s.changed+=Number(d>0); s.over6+=Number(d>6); s.max=Math.max(s.max,d)
  }
  for (let y=0;y<height;y++) for (let x=0;x<width;x++) {
    if(x>=x0 && x<x1 && y>=y0 && y<y1)continue
    const i=3*(y*width+x)
    const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
    add(full,d)
    if(Math.max(a[i],a[i+1],a[i+2],b[i],b[i+1],b[i+2])<220)add(low,d)
  }
  return {full,below220:low}
}

const results = {expected,revisions,frames,checks,times,pairs,
  notes:[
    'I-focus only. Bounds are [left,top,right,bottom) in native pixels. No crop is resampled.',
    'Y=.299R+.587G+.114B in PNG code values. SD is population SD. RG means R-G. MAD is mean absolute difference.',
    'samples and crossVersion follow times. temporal follows pairs. Signed deltas are later minus earlier or 76 minus 75.',
    'changed and over6 count pixels by maximum absolute RGB-channel change. max is its peak.',
    'below220 retains pixels below 220 in every RGB channel across all six regional images of one mode. all means the full region, null means empty.',
    'Outside uses the same mask per cross-version pair. Highlight curves can differ by day. Controls can include natural wind and moving cloud shadows.',
    'Measures displayed variation, not cause or improvement. Matching inventory does not prove identical shaders, texture bytes or all material settings.'
  ],modes:{}}
for(const mode of modes){
  const images=[]
  for(const version of versions)for(const t of times)images.push(await read(version,mode,t))
  const {width,height}=reference
  const scale=rect=>rect.map(x=>Math.round(x*width/1280))
  const regions={}
  for(const [name,rect] of Object.entries(areas))regions[name]=region(images,scale(rect),width)
  const excluded=scale(exclude)
  results.modes[mode]={regions,excluded,outside:times.map(t=>outside(images[t],images[t+3],width,height,excluded))}
}
assert.notEqual(revisions['75'],revisions['76'],'Identical source commits')
assert.deepEqual({...checks.profile.hq,environment:'night'},checks.profile.night,'Day/night profile drift')
checks.inventory=inventory ?? null
checks.missing=missing
checks.complete=missing.length===0
results.capture={width:reference.width,height:reference.height,renderer:reference.renderer,objects:reference.objects,
  angle:reference.angle,fov:reference.fov,matrix:reference.matrix,projection:reference.projection,trees:reference.trees}
const path=join(root,'results.json')
writeFileSync(path,JSON.stringify(results,null,2)+'\n')
console.log(path,checks.frames+' frames',revisions)
if(missing.length){ console.error(missing.join('\n')); process.exitCode=1 }

// Display the same six samples per lighting condition, at native crop
// resolution. The three instants are separate stills, not an inferred loop.
if(process.argv[3]){
  assert(checks.complete)
  const html=[]
  const labels={grassNear:'近草',grassEdge:'草缘',logFront:'圆木前梁',logInside:'内层圆木',core:'火芯',controlGrass:'远处草地'}
  for(const mode of modes){
    html.push('<section><h2>'+(mode==='hq'?'日间':'夜间')+'</h2>')
    for(const v of versions){
      html.push('<h3>R'+v+'　<small>'+revisions[v].slice(0,8)+'</small></h3><div class="shots">')
      for(const t of times){
        const [l,u,r,b]=results.modes[mode].excluded
        const png=await sharp(join(root,v,String(t),'I-focus-'+mode+'.png'))
          .extract({left:l,top:u,width:r-l,height:b-u}).png().toBuffer()
        html.push('<figure><img src="data:image/png;base64,'+png.toString('base64')+'" alt="R'+v+' '+t+' 秒"><figcaption>'+t+' 秒</figcaption></figure>')
      }
      html.push('</div>')
    }
    html.push('<div class="scroll"><table><thead><tr><th>样区</th><th>左上至右下</th><th>R75 0→1 秒</th><th>R76 0→1 秒</th><th>R75 1→2 秒</th><th>R76 1→2 秒</th></tr></thead><tbody>')
    for(const [k,label] of Object.entries(labels)){
      const {rect,full}=results.modes[mode].regions[k]
      html.push('<tr><th>'+label+'</th><td>'+rect.join(', ')+'</td>'+[0,1].map(i=>versions.map(v=>'<td>'+full[v].temporal[i].madY.toFixed(2)+'</td>').join('')).join('')+'</tr>')
    }
    html.push('</tbody></table></div></section>')
  }
  writeFileSync(process.argv[3],`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>R76 · 林间营地投光</title>
<style>*{box-sizing:border-box}body{margin:auto;max-width:1512px;padding:2vw;background:#f5f4ee;color:#16342c;font:16px/1.6 system-ui,sans-serif}small,figcaption{color:#4b685c}h2{border-top:1px solid #bbcfc0;padding-top:16px}h3{margin:16px 0 4px}.shots{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}figure{margin:0}img{display:block;width:100%}figcaption{text-align:center}table{width:100%;border-collapse:collapse;background:white;white-space:nowrap}th,td{text-align:right;border-bottom:1px solid #cbdbce;padding:.45em .8em}th:first-child{text-align:left}thead{background:#173d32;color:white}.scroll{overflow:auto;margin:1em 0 2em}@media(max-width:680px){.shots{grid-template-columns:1fr}}</style>
<h1>林间营地 · 火光与地面</h1><p>固定近景，完整档，1280 × 720。每行取编辑器同一时钟的三张无损局部图。下表为相邻两帧的逐像素亮度绝对差均值，采用 0.299 R + 0.587 G + 0.114 B，坐标不含右、下边界。数值越大，变化越明显。白天还会受到亮部曲线变化的影响。</p>
${html.join('')}</html>`)
}
