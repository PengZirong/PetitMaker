// Compare completed draws in the live editor, distinct from the review stills.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import {join} from 'node:path'
const [version,base='artifacts/visual-regression',previous='32']=process.argv.slice(2)
assert(Number(version)>Number(previous))
const maps={A:'河谷',B:'庭院',C:'密林',D:'海岸',E:'阶地住宅',G:'果园步道',H:'池畔聚落',F:'大型街区'}
if(Number(previous)>=40)Object.assign(maps,{I:'林间营地',J:'花市广场'})
if(Number(previous)>=45)Object.assign(maps,{K:'溪谷栈桥',L:'海滨花街'})
const median=times=>{
 const sorted=[...times].sort((a,b)=>a-b)
 return times.length===6?(sorted[2]+sorted[3])/2:sorted[2]
}
const change=(a,b)=>((b/a-1)*100).toFixed(1)+'%'
const original=(version,key)=>JSON.parse(readFileSync(join(base,('KL'.includes(key)&&Number(version)===45?'exploreSpeed':'eight')+version,key+'-medium-hq.json')))
const read=(n,key)=>n===previous && +previous===version-1 && original(version,key).paired
 ?JSON.parse(readFileSync(join(base,'paired'+version,'previous',key+'-medium-hq.json')))
 :original(n,key)
const renderers=new Set()
console.log('| 场景 | 三角形 | 提交量变化 | 绘制调用 | 中位数 ms | 耗时变化 |')
console.log('|---|---:|---:|---:|---:|---:|')
for(const [key,name] of Object.entries(maps)){
 const a=read(previous,key),b=read(version,key)
 for(const k of ['map','view','mode','objects','angle','matrix','projection','width','height','profile','renderer','time','lite']){
   assert.notEqual(a[k],undefined)
   assert.deepEqual(b[k],a[k],key+' '+k)
 }
 for(const item of [a,b]){
   assert(item.times.length===(item.paired?6:5)&&item.times.every(t=>Number.isFinite(t)&&t>0))
   assert(item.firstDrawMs>0&&item.width===1280&&item.height===720&&!item.lite&&item.mode==='hq')
   renderers.add(item.renderer)
 }
 const t=median(a.times),u=median(b.times)
 console.log('| '+[name,a.triangles+' → '+b.triangles,change(a.triangles,b.triangles),a.calls+' → '+b.calls,
  t.toFixed(1)+' → '+u.toFixed(1),change(t,u)].join(' | ')+' |')
}
assert.equal(renderers.size,1)
console.log('\n'+[...renderers][0])

console.log('\n样本按向上取整排名，所以 P95 和 P99 都等于最慢样本。同步帧率用全部热帧总耗时计算。载入计时从打开存档到场景可用，包含编辑器等待，不等于首次访问网页。首绘是预热帧，包含同步和可能的编译。几何体和纹理是 Three.js 资源计数。\n')
console.log('| 场景 | 对象 | 轮次 | 载入 ms | 首绘 ms | 同步帧/秒 | P95、P99 ms | 几何体 / 纹理 |')
console.log('|---|---:|---:|---:|---:|---:|---:|---:|')
for(const [key,name] of Object.entries(maps)){
 for(const round of [previous,version]){
  const result=read(round,key)
  assert.equal(result.p95,Math.max(...result.times))
  assert.equal(result.p99,result.p95)
  console.log('| '+[name,result.objects,'R'+round,result.loadMs,result.firstDrawMs.toFixed(1),result.fps.toFixed(3),
   result.p95.toFixed(1),result.memory.geometries+' / '+result.memory.textures].join(' | ')+' |')
 }
}

console.log('\n## 与上轮和 Classic 的同机位开销\n')
console.log('下表每格为主场景绘制调用 / 三角形。原四景取 1080p 参考构图，扩展四景取 720p 评分中景，探索场景取 1080p 中景。与上面的独立计时属于不同批次。\n')
console.log('| 场景 | Classic | R'+(Number(version)-1)+' | R'+version+' |')
console.log('|---|---:|---:|---:|')
for (const [key,name] of Object.entries(maps)){
 const core='ABCD'.includes(key)
 const outing='IJ'.includes(key), excursion='KL'.includes(key)
 const dir=core?'field':excursion?'excursion':outing?'outing':'district',view=core?'player':'medium'
 const get=(folder,mode)=>JSON.parse(readFileSync(join(base,folder,key+'-'+view+'-'+mode+'.json')))
 const stock=get(core?'field16':excursion?'excursion45':outing?'outing41':'extra32','classic')
 const hq=[Number(version)-1,version].map(n=>get(dir+n,'hq'))
 for(const b of hq){
  for(const k of ['map','view','objects','matrix','projection','time','width','height'])assert.deepEqual(b[k],stock[k])
  assert.equal(b.mode,'hq')
  assert.deepEqual(b.profile,hq[0].profile)
 }
 console.log('| '+[name,...[stock,...hq].map(m=>m.calls+' / '+m.triangles)].join(' | ')+' |')
}

if (process.env.CHECK_LITE === '1') {
 console.log('\n## 轻量档复测\n')
 console.log('同一份存档及机位，保持 1280 × 720 输出，完整档和轻量档各预热一次后测五次。简化植被、光影及后处理会影响细节。轻量档不沿用完整档评分。\n')
 console.log('| 场景 | 轻量档绘制 / 三角形 | 完整档 → 轻量档中位 ms | 耗时变化 | 轻量档几何体 / 纹理 |')
 console.log('|---|---:|---:|---:|---:|')
 for (const [key,name] of Object.entries(maps)) {
  const a=read(version,key), b=JSON.parse(readFileSync(join(base,'lite'+version,key+'-medium-hq.json')))
  assert(b.lite && b.times.length===5 && b.times.every(t=>Number.isFinite(t)&&t>0))
  for(const k of ['sha','map','view','mode','objects','angle','matrix','projection','width','height','profile','renderer','time'])
   assert.deepEqual(a[k],b[k],key+' '+k)
  const full=median(a.times),light=median(b.times)
  console.log('| '+[name,b.calls+' / '+b.triangles,full.toFixed(1)+' → '+light.toFixed(1),change(full,light),
    b.memory.geometries+' / '+b.memory.textures].join(' | ')+' |')
 }
}
