// Standalone, offline comparison of native, unmodified benchmark images.
import assert from 'node:assert/strict'
import { readFileSync,writeFileSync } from 'node:fs'
import { join } from 'node:path'
const [v='40',root='artifacts',first='32']=process.argv.slice(2)
assert(Number(v)>Number(first))
const names={F:'大型街区',G:'果园步道',H:'池畔聚落',E:'阶地住宅',A:'河谷',B:'庭院',C:'密林',D:'海岸'}
const data=[]
for(const [id,name] of Object.entries(names)){
  let base,version
  const shots=['eight'+v,'eight'+first,'lite'+v].map((folder,i)=>{
    const file=join(root,'visual-regression',folder,id+'-medium-hq')
    const m=JSON.parse(readFileSync(file+'.json'))
    if(!base){base=m;version=m.sha}
    for(const k of ['view','map','matrix','angle','projection','time','profile','objects','renderer'])
      assert.deepEqual(m[k],base[k],file+' '+k)
    assert.equal(m.map,id)
    assert.equal(m.lite,i===2)
    if(i!==1)assert.equal(m.sha,version)
    assert(m.width===1280 && m.height===720 && m.mode==='hq' && m.times.length===5)
    const img=readFileSync(file+'.png')
    assert(img.readUInt32BE(16)===m.width && img.readUInt32BE(20)===m.height)
    return {label:'R'+(i===1?first:v)+(i===2?' 轻量档':' 完整档'),img:img.toString('base64'),
      ms:m.times.sort((a,b)=>a-b)[2],calls:m.calls,tri:m.triangles,tex:m.memory.textures}
  })
  data.push({id,name,shots,objects:base.objects})
}
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>PetitMaker · 八景画质与性能</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#102321;color:#e9f2e8;font:16px/1.6 system-ui,sans-serif}
main{max-width:1350px;margin:auto;padding:28px 3vw 50px}header,nav,section,.row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
h1{margin:0;font-size:clamp(24px,3vw,40px);font-weight:600;letter-spacing:-.02em}small,p{color:#b9d2c7}small{font-size:14px}nav{justify-content:flex-start;margin:18px 0 28px}
button,select{border:1px solid #5b7a6d;background:#193935;color:inherit;border-radius:6px;font:inherit;padding:7px 14px;cursor:pointer}
button[aria-pressed=true]{color:#19302b;background:#fce3a8;border-color:#fce3a8}
.row{display:grid;grid-template-columns:1fr 1fr;align-items:start;margin:12px 0;font-variant-numeric:tabular-nums}
.row div:last-child{text-align:right}strong{color:#ffe4a5}#stage{position:relative;touch-action:pan-y;overflow:hidden;user-select:none;cursor:ew-resize;border-radius:10px}
img{width:100%;display:block;aspect-ratio:16/9;pointer-events:none}#left,#line{position:absolute;top:0;left:0}
#line{width:2px;height:100%;background:white;box-shadow:0 0 4px #132c23}
#line:before{content:'↔';position:absolute;top:50%;left:-17px;width:36px;text-align:center;line-height:36px;margin-top:-18px;background:#fff;color:#122c24;border-radius:50%}
input{width:100%;margin:15px 0;accent-color:#ffe4a5}p{margin:6px 0}select{max-width:100%}
@media(max-width:680px){main{padding-top:18px}button,select{font-size:14px;padding:5px 8px}small,p,.row{font-size:13px}nav{gap:6px;margin:12px 0 20px}}
</style><main>
<header><h1>PetitMaker · 八景画质与性能</h1><small>日间 HQ　/　1280 × 720　/　中景</small></header>
<nav>${data.map(({name},i)=>'<button data-i="'+i+'">'+name+'</button>').join('')}</nav>
<section><select aria-label="比较档位" id="pair"><option value="2">R${v} 轻量档 与 R${v} 完整档</option><option value="1">R${first} 完整档 与 R${v} 完整档</option></select><strong id="delta"></strong></section>
<div class="row"><div><b id="a"></b><br><small id="detailA"></small></div><div><b id="b"></b><br><small id="detailB"></small></div></div>
<div id="stage"><img id="right" alt="当前完整档"><img id="left" alt="左侧比较档"><div id="line"></div></div>
<input id="split" type="range" min="0" value="50" max="100" aria-label="左右拖动查看原图">
<p id="where"></p>
<p>拖动分界线比较同一存档、相机和时钟下的原始画面。左侧可以换成 R${first}。轻量档简化了光影、后处理和植被，未按完整档的视觉分数验收。</p>
<p>Chromium 使用 SwiftShader 软件渲染。先预热一帧，再同步绘制并读回五次，显示中位毫秒数。计数来自主场景。单次测试不能代表硬件帧率。</p></main>
<script>
const data=${JSON.stringify(data)},by=id=>document.getElementById(id)
const buttons=[...document.querySelectorAll('button')]
let index=0
function slide(){
 const x=by('split').value
 by('left').style.clipPath='inset(0 '+(100-x)+'% 0 0)'
 by('line').style.left=x+'%'
}
function render(){
 const cur=data[index],mode=Number(by('pair').value),a=cur.shots[mode],b=cur.shots[0]
 buttons.forEach((el,i)=>el.setAttribute('aria-pressed',i===index))
 for(const [image,label,info,s] of [['left','a','detailA',a],['right','b','detailB',b]]){
  by(image).src='data:image/png;base64,'+s.img
  by(label).textContent=s.label+'　'+s.ms.toFixed(1)+' ms'
  by(info).textContent=s.calls+' 次绘制 · '+s.tri.toLocaleString('zh-CN')+' 三角形 · '+s.tex+' 纹理'
 }
 const ratio=mode===2?a.ms/b.ms:b.ms/a.ms
 by('delta').textContent=(mode===2?'轻量档相对完整档':'R${v} 相对 R${first}')+'耗时'+(ratio<=1?'减少 ':'增加 ')+Math.abs(100*(ratio-1)).toFixed(1)+'%'
 by('where').textContent=cur.id+'　'+cur.name+'　/　'+cur.objects.toLocaleString('zh-CN')+' 个存档对象'
 slide()
}
buttons.forEach((el,i)=>el.onclick=()=>{index=i;render()})
by('pair').onchange=render
by('split').oninput=slide
function move(e){const b=by('stage').getBoundingClientRect();by('split').value=(e.clientX-b.left)*100/b.width;slide()}
by('stage').onpointerdown=e=>{by('stage').setPointerCapture(e.pointerId);move(e)}
by('stage').onpointermove=e=>{if(by('stage').hasPointerCapture(e.pointerId))move(e)}
render()
</script></html>`
writeFileSync(join(root,'PetitMaker-R'+v+'-quality.html'),html)
