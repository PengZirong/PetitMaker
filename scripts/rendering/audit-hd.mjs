// The historical performance run stays at 720p. Re-render full resolution
// from each revision before generating this separate, offline image viewer.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import sharp from 'sharp'

const n=Number(process.argv[2]),raw=process.argv[3]
assert(n>=74&&Number.isInteger(n)&&raw)
const root='artifacts/visual-regression'
const read=p=>JSON.parse(readFileSync(p+'.json'))
const hash=b=>createHash('sha256').update(b).digest('hex')
const images={},jpegHashes={},scenes=[],manifest=[]
async function picture(file,reference=false){
  const buf=readFileSync(file+'.png')
  const id=hash(buf)
  if(!images[id]){
    const image=sharp(buf)
    const {width,height}=await image.metadata()
    if(!reference)assert.deepEqual([width,height],[1920,1080])
    const jpg=await image.jpeg({quality:94,chromaSubsampling:'4:4:4'}).toBuffer()
    jpegHashes[id]=hash(jpg)
    images[id]='data:image/jpeg;base64,'+jpg.toString('base64')
  }
  return id
}
for(const key of 'ABCDEFGHIJKL'){
  const {name,evidence}=read(join(root,'audit-board'+n,key))
  const scene={key,name,views:[]}
  for(const {view,ref,versions} of evidence){
    const stem=key+'-'+view+'-'
    const player=join(root,ref.length===1?'players':'extra-refs',ref)
    const entry={view,ref:({A:'P1',B:'P7',C:'P8',D:'P11'})[ref]||ref,player:await picture(player,true),frames:[]}
    let base
    for(const [round,mode] of [[51,'classic'],[n-1,'hq'],[n,'hq']]){
      const path=join(raw,'audit'+round,stem+mode)
      const frame=read(path),hist=read(join(root,'audit'+round,stem+mode))
      assert.deepEqual([frame.width,frame.height,frame.mode,frame.lite],[1920,1080,mode,false])
      assert.equal(frame.sha,hist.sha)
      if(mode==='hq'){
        assert.equal(frame.sha,versions[round===n?1:0])
        assert.equal(frame.profile.remodel,false)
        assert.deepEqual(frame.replacements,[])
      }
      base??=frame
      for(const field of ['map','view','objects','time','matrix','projection','renderer']){
        assert.notEqual(frame[field],undefined)
        assert.deepEqual(frame[field],hist[field],path+' history '+field)
        assert.deepEqual(frame[field],base[field],path+' pose '+field)
      }
      assert.deepEqual(frame.inventory.counts,base.inventory.counts)
      const digest=await picture(path)
      entry.frames.push({id:digest,sha:frame.sha.slice(0,8)})
      manifest.push({...frame,round,digest,jpeg:jpegHashes[digest],ref:entry.ref,player:entry.player,playerJpeg:jpegHashes[entry.player]})
    }
    scene.views.push(entry)
  }
  scenes.push(scene)
}
assert.equal(manifest.length,96)
writeFileSync('artifacts/catalog-audit/native-R'+n+'.json',JSON.stringify(manifest,null,2))
const page='artifacts/PetitMaker-R'+n+'-HD.html'
const html=String.raw`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PetitMaker · R${n} 原生高清对照</title>
<style>
*{box-sizing:border-box}body{background:#eef1eb;color:#162f2c;margin:0 auto;max-width:1720px;font:16px/1.5 system-ui,sans-serif;padding:2vw 3vw 32px}
h1{font-size:clamp(23px,2.1vw,38px);line-height:1.25;margin:0 0 8px;letter-spacing:.02em}h2,p{margin:5px 0}small{color:#536861}header,nav,.tools,.switch{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
header,.tools{justify-content:space-between}header{margin:8px 0 22px}nav{gap:5px;margin:12px 0 18px}
button,select{border:1px solid #aec5ba;background:white;color:#123b34;border-radius:7px;padding:7px 12px;font:inherit;cursor:pointer}
button:hover{border-color:#246350}button[aria-pressed=true]{color:white;background:#164d42;border-color:#164d42}
button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #e29e38}#number{font-weight:700;color:#347265}
.tools{padding:12px 0}.screen{position:relative;aspect-ratio:16/9;background:#133530;overflow:hidden;min-width:100%;border-radius:6px;--pos:50%}
#viewer{overflow:auto;max-height:83vh}#viewer.native .screen{width:1920px}
.screen img{position:absolute;inset:0;width:100%;height:100%}#front{clip-path:inset(0 calc(100% - var(--pos)) 0 0)}
#rule{position:absolute;left:var(--pos);top:0;bottom:0;border-left:2px solid #fff;filter:drop-shadow(0 0 2px #143433)}
#rule b{position:absolute;top:48%;transform:translateX(-52%);background:white;color:#17493d;border-radius:100px;padding:6px 10px}
input{opacity:0;position:absolute;inset:0;margin:0;width:100%;height:100%;cursor:ew-resize;touch-action:pan-y}
.screen:focus-within{outline:3px solid #f1c377;outline-offset:-3px}aside{position:absolute;background:#102c27e8;color:white;padding:5px 10px;top:12px;border-radius:4px;font-size:14px;pointer-events:none}
#lhs{left:12px}#rhs{right:12px}.figs{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:14px 0}
figure{margin:0;min-width:0}figure img{display:block;width:100%;aspect-ratio:16/9;object-fit:contain;background:#152e29;cursor:zoom-in}figcaption{font-size:14px;padding:4px 0}
dialog{padding:0;border:0;background:#102c27;color:white;max-width:98vw}dialog img{display:block;max-width:97vw;max-height:87vh}dialog form{padding:7px;display:flex;align-items:center;justify-content:space-between}dialog::backdrop{background:#04231bcc}
@media(max-width:760px){body{font-size:14px;padding:15px 10px}nav{display:grid;grid-template-columns:repeat(3,1fr)}button,select{padding:6px 4px}nav button{font-size:13px}.figs{grid-template-columns:1fr 1fr}aside{font-size:12px;top:5px}.tools{gap:12px}#viewer.native{max-height:70vh}}
</style>
<header><div><h1>PetitMaker　原生高清对照</h1><small>R${n}　/　十二景　/　32 个机位　/　1920 × 1080</small></div><span id="number"></span></header>
<nav id="scenes" aria-label="场景"></nav>
<div class="tools"><div class="switch" id="views"></div><div class="switch">
<select id="prior" aria-label="左侧版本"><option value="1">对比 R${n-1}</option><option value="0">对比 Classic</option></select>
<button id="reset">居中</button><button id="zoom" aria-pressed="false">原尺寸</button></div></div>
<div id="viewer"><div class="screen" id="screen">
<img id="back" alt="本轮高清"><img id="front" alt="左侧对照"><div id="rule"><b>↔</b></div>
<aside id="lhs"></aside><aside id="rhs">R${n} 高清</aside><input id="slide" type="range" min="0" max="100" value="50" aria-label="拖动分隔线">
</div></div>
<small>拖动分隔线，或聚焦后按左右方向键。下方缩略图可点击放大。</small>
<div id="thumbs" class="figs"></div>
<p id="ids"></p><small>玩家实机来自其他存档，仅作风格参考。后三图由编辑器按相同机位、时刻与完整档重新绘制。此页保留原生分辨率，以 JPEG 打包。像素验收与计时使用独立采集的 1280 × 720 样本。</small>
<dialog id="full"><img id="large" alt="放大查看"><form method="dialog"><span id="caption"></span><button>关闭</button></form></dialog>
<script>
const images=${JSON.stringify(images)},scenes=${JSON.stringify(scenes)}
const $=id=>document.getElementById(id)
const labels={medium:'中景',player:'玩家构图',focus:'近景',side:'侧视'}
const versions=['Classic · R51','R${n-1} 高清','R${n} 高清']
let index=0,vi=0
function buttons(el,items,choice,run){
 el.replaceChildren()
 items.forEach((label,i)=>{
  const button=document.createElement('button')
  button.textContent=label
  button.setAttribute('aria-pressed',i===choice)
  button.onclick=()=>run(i)
  el.append(button)
 })
}
function move(){ $('screen').style.setProperty('--pos',$('slide').value+'%') }
function draw(){
 const scene=scenes[index],view=scene.views[vi],frames=view.frames,a=Number($('prior').value)
 buttons($('scenes'),scenes.map(s=>s.key+' '+s.name),index,i=>{index=i;vi=0;draw()})
 buttons($('views'),scene.views.map(v=>labels[v.view]),vi,i=>{vi=i;draw()})
 $('number').textContent=scene.key+'　'+scene.name+'　/　'+labels[view.view]
 $('back').src=images[frames[2].id];$('front').src=images[frames[a].id]
 $('lhs').textContent=versions[a]
 $('ids').textContent=frames.map((f,i)=>versions[i]+' · '+f.sha).join('　/　')
 $('thumbs').replaceChildren()
 const names=['玩家实机 · '+view.ref,...versions]
 ;[view.player,...frames.map(f=>f.id)].forEach((id,i)=>{
  const fig=document.createElement('figure'),im=document.createElement('img'),label=document.createElement('figcaption')
  im.src=images[id];im.alt=label.textContent=names[i];im.tabIndex=0
  im.onclick=()=>{$('large').src=images[id];$('caption').textContent=names[i];$('full').showModal()}
  im.onkeydown=e=>{if(e.key==='Enter')im.click()}
  fig.append(im,label);$('thumbs').append(fig)
 })
 move()
}
$('slide').oninput=move
$('reset').onclick=()=>{$('slide').value=50;move()}
$('prior').onchange=draw
$('zoom').onclick=()=>{$('zoom').setAttribute('aria-pressed',$('viewer').classList.toggle('native'))}
draw()
</script></html>`
writeFileSync(page,html)
console.log(page,manifest.length,Buffer.byteLength(html))
