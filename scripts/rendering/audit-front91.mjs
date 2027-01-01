// Supplement to the unchanged two- and three-angle comparison boards.
// Both framings use a live editor in each version. Keep each slider on one pose.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const base='artifacts/visual-regression/trials91/probes/lens/'
const cards=[]
const read=stem=>JSON.parse(readFileSync(stem+'.json'))
const png=stem=>'data:image/png;base64,'+readFileSync(stem+'.png').toString('base64')
for(const [key,name,first] of [['B','庭院别墅','detail86'],['J','花市展台','detail87']]){
  for(const view of [first,'front91']){
    const prefix=key+'-'+view+'-'
    const [stock,previous,current]=[51,90,91].map(n=>base+n+'/'+prefix+(n===51?'classic':'hq'))
    const shot=read(current)
    for(const file of [stock,previous]){
      const x=read(file)
      for(const k of ['map','view','matrix','projection','time','objects','width','height'])assert.deepEqual(shot[k],x[k])
    }
    const [left,old,right]=[stock,previous,current].map(png)
    const title=view==='front91'?'门前近景':'原有近景'
    const id='r'+cards.length
    cards.push(`<section><p>${key} · ${name}</p><h2>${title}</h2>
      <div class="images"><img src="${right}" alt="R91 ${title}"><img class="before" data-prev="${old}" src="${left}" alt="对照组 ${title}"></div>
      <div class="tools"><button type="button" aria-pressed="false" title="切换左侧版本">R51 原版</button>
      <input id="${id}" aria-label="${name}${title}对比位置" type="range" min="0" max="100" value="50"><b>R91 高清</b></div>
      <small>俯角 ${shot.angle.el.toFixed(1)}°　·　视野 ${shot.fov.toFixed(1)}°　·　${old===right?'两版高清 PNG 完全一致':'两版高清 PNG 存在差异'}</small></section>`)
  }
}
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PetitMaker · 门前近景</title>
<style>
*{box-sizing:border-box}body{margin:auto;padding:3% 4% 6%;max-width:1840px;background:#102824;color:#f9f6e9;font:16px/1.7 system-ui,"Noto Sans CJK SC",sans-serif}
header{max-width:48em;margin-bottom:2rem}header b,section p{color:#fece81;letter-spacing:.08em}
h1{font-size:clamp(30px,4vw,53px);margin:0}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(560px,100%),1fr));gap:24px}
section{min-width:0;padding:18px;background:#193c35;border-radius:16px}h2,p{margin:0 0 .45rem}
.images{position:relative;--p:50%;isolation:isolate}.images::after{content:"";position:absolute;inset:0 auto 0 var(--p);border-left:1px solid white}
img{display:block;width:100%}.before{position:absolute;top:0;clip-path:inset(0 calc(100% - var(--p)) 0 0)}
.tools{margin:12px 0;display:flex;align-items:center;gap:12px;font-size:14px}
input{min-width:35px;flex:1;accent-color:#ffcc7a;cursor:ew-resize;height:34px}
button{padding:8px 11px;background:#f6e7c8;color:#213830;border:0;font-weight:bold;border-radius:6px;cursor:pointer}
small{color:#b7d7cc}button[aria-pressed=true]{background:#87decb}
</style><header><b>PETITMAKER　/　R91</b><h1>走近别墅和展台</h1>
<p>同一处位置，分别观察原有近景和新增的门前近景。打开相机标定，选中建筑或将它对准画面中央，转向想看的那一面，再点「门前近景」。屋顶可能超出画面。</p>
<p>每张图内的滑杆锁定同一机位。点击左下角按钮，在 R51 原版与 R90 高清之间切换左图。右图始终为 R91 高清。四个机位均为补充试拍，不计入十二景评分。</p></header>
<main>${cards.join('')}</main><script>
for(const section of document.querySelectorAll('section')){
 const button=section.querySelector('button'),before=section.querySelector('.before'),stock=before.src
 const control=section.querySelector('input'),images=section.querySelector('.images')
 button.onclick=()=>{
   const previous=button.getAttribute('aria-pressed')==='false'
   before.src=previous?before.dataset.prev:stock
   button.textContent=previous?'R90 高清':'R51 原版'
   button.setAttribute('aria-pressed',String(previous))
 }
 control.oninput=()=>images.style.setProperty('--p',control.value+'%')
}
</script></html>`
writeFileSync('artifacts/PetitMaker-R91-effects.html',html)
