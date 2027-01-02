// Trace two visible streaks back to the untouched garden-stone repeat.
// No renderer modifications. Coordinates refer to pixel centres, top-left origin.
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import sharp from 'sharp'

sharp.cache(false)
sharp.concurrency(1)
const base='artifacts/visual-regression', id='path-garden-stone'
const out=base+'/trials79/stone'
const read=p=>JSON.parse(readFileSync(p+'.json'))
const sha=buf=>createHash('sha256').update(buf).digest('hex')
const art='src/assets/surfaces/'+id+'.png'
const original=readFileSync(art)
assert(original.equals(execFileSync('git',['show','17e7b239:'+art])))
const unpack=async png=>sharp(png).ensureAlpha().raw().toBuffer({resolveWithObject:true})
const {info,data}=await unpack(original)
assert.deepEqual([info.width,info.height],[512,512])
const catalog=read('src/config/catalog/road/'+id)
const {image,repeat}=catalog.roadMaterial.edge.pattern
assert.deepEqual([image,repeat],[id,2.5])
const save=read('artifacts/twelve/J')
const stones=save.objects.filter(o=>o.catalogId===id)
assert.equal(stones.length,168)
assert(stones.every(o=>o.elevation===0))
const {width,height}=read(base+'/trials78/source/margin').results.find(r=>r.key==='J')
assert.deepEqual([width,height],[169,140])
const report={id,art,png:sha(original),rgba:sha(data),repeat,cells:stones.length,width,height,
  surface:.08+.02,bindings:[],samples:[],shots:[]}
for(const n of [78,79])for(const mode of ['classic','hq']){
  const r=read(base+'/audit'+n+'/J-medium-'+mode+'-roads')
  assert.deepEqual(r.errors,[])
  const [entry]=r.roads.filter(o=>o.id===id)
  assert.equal(entry.sha256,report.rgba)
  assert.equal(entry.triangles,368)
  assert(entry.maxUvError<.00003)
  assert.equal(entry.badRgb,0)
  if(report.bindings.length)assert.deepEqual(entry.footprint,report.bindings[0].footprint)
  report.bindings.push({n,mode,sha:r.sha,rgba:entry.sha256,footprint:entry.footprint,triangles:entry.triangles})
}
const views=[[51,'classic'],[78,'hq'],[79,'hq']]
const camera=read(base+'/audit51/J-focus-classic')
// Match ground slab + decal lift from geometry/coords, and fillGridUvs
// from road-mesh. The close lens is symmetric and the texture has no flip.
function trace(x,y){
  const {matrix:m,projection:p}=camera
  const u=(2*(x+.5)/camera.width-1)/p[0], v=(1-2*(y+.5)/camera.height)/p[5]
  const ray=i=>u*m[i]+v*m[4+i]-m[8+i]
  const t=(report.surface-m[13])/ray(1)
  const gx=m[12]+t*ray(0)+width/2, gz=m[14]+t*ray(2)+height/2
  assert(stones.some(o=>o.x===Math.floor(gx)&&o.y===Math.floor(gz)))
  return {x,y,gx,gz,tx:gx%repeat*info.width/repeat,ty:gz%repeat*info.height/repeat}
}
function scan(data,w,x,y,offset){
  function rgb(row){const i=4*(row*w+x);return [...data.subarray(i,i+3)]}
  const colors=[y-offset,y,y+offset].map(rgb)
  const [a,b,c]=colors.map(([r,g,b])=>.299*r+.587*g+.114*b)
  return {colors,offset,contrast:b-(a+c)/2}
}
for(const [x,y] of [[580,459],[530,594]]){
  const pixel=trace(x,y)
  assert.equal(Math.floor(pixel.ty),77)
  const source=scan(data,512,Math.floor(pixel.tx),Math.floor(pixel.ty),7)
  assert(source.contrast>12)
  report.samples.push({...pixel,source})
}
const url=b=>'data:image/png;base64,'+b.toString('base64')
const columns=[]
for(const [n,mode] of views){
  const stem=base+'/audit'+n+'/J-focus-'+mode
  const frame=read(stem)
  for(const k of ['matrix','projection','width','height','time'])assert.deepEqual(frame[k],camera[k])
  const raw=readFileSync(stem+'.png')
  const {data}=await unpack(raw)
  const samples=report.samples.map(({x,y})=>scan(data,frame.width,x,y,3))
  assert(samples.every(s=>s.contrast>10))
  report.shots.push({n,mode,sha:frame.sha,png:sha(raw),samples})
  const crops=await Promise.all(report.samples.map(async ({x,y},i)=>{
    const png=await sharp(raw).extract({left:x-97,top:y-44,width:195,height:89}).png().toBuffer()
    return '<figure><img src="'+url(png)+'"><figcaption>('+x+', '+y+')　亮度差 +'+samples[i].contrast.toFixed(1)+'</figcaption></figure>'
  }))
  columns.push('<section><h3>'+(mode==='classic'?'R51 · Classic':'R'+n+' · 高清')+'</h3>'+crops.join('')+'</section>')
}
assert.deepEqual(report.shots[1].samples,report.shots[2].samples)
writeFileSync(out+'.json',JSON.stringify(report,null,2))
console.log(report.samples,report.shots.map(s=>s.samples.map(r=>r.contrast)))
writeFileSync('artifacts/PetitMaker-R79-stone.html',`<!doctype html><html lang="zh"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>花市广场 · 原铺石追溯</title>
<style>
*{box-sizing:border-box}body{max-width:1190px;margin:auto;padding:30px 5%;color:#203e34;background:#f6f5ec;font:16px/1.7 system-ui}
h1,h2,h3{line-height:1.25}small,figcaption{color:#557669}b{color:#963c10}figure{margin:0 0 1em}
img{display:block;width:100%;image-rendering:pixelated}code{font-size:13px;overflow-wrap:anywhere}
header,main{display:grid;gap:22px}header{grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);align-items:center}
main{grid-template-columns:repeat(3,minmax(0,1fr))}section{min-width:0}details{padding:16px;background:#e3ecdf}
@media(max-width:720px){main,header{grid-template-columns:1fr}}
</style>
<small>PETITMAKER　/　R79　/　J 花市广场</small><h1>石块上的细亮线从哪里来？</h1>
<header><figure><img src="${url(original)}"><figcaption>仓库原件 · 512 × 512 · 每 2.5 格重复一次</figcaption></figure>
<section><h2>原画内已有这道线</h2><p>原图左上方的浅棕石块上，有一条横向亮线。按相机矩阵将两个画面采样点投回路面，它们落在同一纹理行，距贴图边缘超过 70 个纹素。</p>
${report.samples.map(s=>'<p><b>('+s.x+', '+s.y+')</b> → 地图 ('+s.gx.toFixed(3)+', '+s.gz.toFixed(3)+') → 原图 ('+s.tx.toFixed(2)+', '+s.ty.toFixed(2)+')。原图亮度差 +'+s.source.contrast.toFixed(1)+'。</p>').join('')}
<p>168 格原铺石，共 368 个三角形。R78 和 R79 的两档模式中，原始像素、位置、UV、顶点色和索引摘要都一致。</p></section></header>
<h2>同一近景的两处原色裁切</h2>
<main>${columns.join('')}</main>
<p>第一排取横向石路，第二排取丁字路口。各图中心为采样点。以左上角为零，亮度差为该点亮度减去正上、正下两点亮度的均值。原画取上下 7 像素，1280 × 720 画面取上下 3 像素。近似映射不包含过滤核和抗锯齿，相同坐标无需得到相同颜色。这里只核实标出的两处亮线。</p>
<details open><summary>原件与运行时复核</summary><p>PNG 文件与上游 17e7b239 一致<br><code>${report.png}</code></p>
RGBA 解码像素与编辑器绑定一致<br><code>${report.rgba}</code></details></html>`)
