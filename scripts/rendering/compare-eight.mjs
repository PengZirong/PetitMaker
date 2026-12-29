// Compare completed draws in the live editor, distinct from the review stills.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import {join} from 'node:path'
const [version,base='artifacts/visual-regression',previous='32']=process.argv.slice(2)
assert(Number(version)>Number(previous))
const maps={A:'河谷',B:'庭院',C:'密林',D:'海岸',E:'阶地住宅',G:'果园步道',H:'池畔聚落',F:'大型街区'}
const median=times=>[...times].sort((a,b)=>a-b)[2]
const change=(a,b)=>((b/a-1)*100).toFixed(1)+'%'
const read=(version,key)=>JSON.parse(readFileSync(join(base,'eight'+version,key+'-medium-hq.json')))
const renderers=new Set()
console.log('| 场景 | 三角形 | 提交量变化 | 绘制调用 | 五次中位数 ms | 耗时变化 |')
console.log('|---|---:|---:|---:|---:|---:|')
for(const [key,name] of Object.entries(maps)){
 const a=read(previous,key),b=read(version,key)
 for(const k of ['map','view','mode','objects','angle','matrix','projection','width','height','profile','renderer','time','lite']){
   assert.notEqual(a[k],undefined)
   assert.deepEqual(b[k],a[k],key+' '+k)
 }
 for(const item of [a,b]){
   assert(item.times.length===5&&item.times.every(t=>Number.isFinite(t)&&t>0))
   assert(item.firstDrawMs>0&&item.width===1280&&item.height===720&&!item.lite&&item.mode==='hq')
   renderers.add(item.renderer)
 }
 const t=median(a.times),u=median(b.times)
 console.log('| '+[name,a.triangles+' → '+b.triangles,change(a.triangles,b.triangles),a.calls+' → '+b.calls,
  t.toFixed(1)+' → '+u.toFixed(1),change(t,u)].join(' | ')+' |')
}
assert.equal(renderers.size,1)
console.log('\n'+[...renderers][0])
