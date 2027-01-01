// Build the offline slider page from browser captures. No resampling or
// colour correction. The supplemental tests do not enter the 32-view score.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import sharp from 'sharp'

const root='artifacts/visual-regression/'
const proof=JSON.parse(readFileSync(process.argv[2]))
const trials=proof.study?.trials??proof.trials
const round=Number(process.argv[3]??89)
assert([89,90].includes(round))
assert.equal(trials.length,round===89?46:32)
const specs=round===90?[
  ['relief','J-side',88,0,'花市 · 绿瓦','看树前的绿色屋檐。向外伸出的瓦尖受光较强，搭接处有窄阴影。'],
  ['relief','E-side',736,184,'阶地 · 近屋','观察原有屋瓦的凸面与边缘。背光侧仍然能看到模型本身的三角面。'],
  ['canopy','F-side',477,135,'池畔 · 林下','检查树干亮面和暗面交界。保持树皮的原色和纹理。'],
  ['canopy','G-side',0,349,'果园 · 根脚','树脚紧贴地面处加深，向上逐渐消退。观察树干与草地相接处。'],
  ['canopy','C-player',325,223,'密林 · 树干','比较树冠下的树干。仅调整木质表面的受光，树冠轮廓没有变化。'],
  ['bend','K-focus',332,124,'溪谷 · 突岸','看岸脚转角伸入水中的一端。水面越开阔，第二个岸面的遮蔽越弱。'],
  ['bend','A-medium',261,366,'河谷 · 水边','比较河湾的弯折处。这里仅改变水面岸影，没有改变岸线轮廓和水床。'],
]:[
  ['pool','A-medium',512,112,'河谷 · 三级上池','沿用水床和浪面，在上层水面计算透光。注意远池亮度与近池的层次。'],
  ['pool','K-focus',433,4,'溪谷 · 瀑口','检查中层池的折射、瀑口下方的亮边及暗部过渡。'],
  ['bank','K-focus',181,352,'溪谷 · 岸脚','左侧直岸暗带收窄，瀑布下方转角的暗带有局部加宽。'],
  ['leaf','C-player',281,281,'密林 · 银杏','只有树冠转折受光变化，银杏外形仍有规则的叠层。'],
  ['leaf','G-focus',188,141,'果园 · 冠缘','对比果树叶冠相接处。原果实、叶片颜料与几何保留。'],
  ['sky','J-focus',542,60,'花市 · 门面','整体补光会改变保护区，门面内有 6,402 个像素不同。'],
  ['ground','J-side',430,210,'花市 · 侧面铺装','正面六个窗口通过，侧面铺装样区 RGB 最大通道差仍为 9。'],
]
const blocks=[]
for(const [arm,lens,left,top,title,text] of specs){
  const row=trials.find(x=>x.arm===arm&&x.lens===lens)
  const keep=!['sky','ground'].includes(arm)
  const control=arm==='pool'?'仅改岸影':'R'+(round-1)
  const input=async folder=>{
    const file=root+folder+lens+'-hq.png'
    const meta=JSON.parse(readFileSync(file.replace(/png$/,'json')))
    const img=sharp(file)
    assert.deepEqual([meta.width,meta.height],[1280,720])
    const png=await img.extract({left,top,width:544,height:354}).png().toBuffer()
    return 'data:image/png;base64,'+png.toString('base64')
  }
  const a=await input(row.source),b=await input('trials'+round+'/probes/pilots/'+arm+'/')
  assert.notEqual(a,b)
  const n=blocks.length
  blocks.push(`<section id="${lens}">
  <div class="top"><b class="${keep?'':'skip'}">${keep?'采用':'未采用'}</b><small>${lens}　/　${row.revision.slice(0,8)}</small></div>
  <h2>${title}</h2>
  <div class="images"><img src="${b}" alt="${title}候选"><img src="${a}" class="before" alt="${title}${control}"><i></i></div>
  <div class="slider"><label for="s${n}">${control}</label><input id="s${n}" aria-label="${title}对比位置" type="range" value="50" min="0" max="100"><span>${arm}</span></div>
  <p>${text}</p><small>截取原点 (${left}, ${top})　·　全帧 RGB 变化 ${row.changed.toLocaleString('en-US')} 点</small>
  </section>`)
}
const page=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>R${round} · 受光试拍</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;background:#eff1e9;color:#183932;font:16px/1.6 system-ui,"Noto Sans CJK SC",sans-serif;max-width:1260px;padding:32px 4%}
header{max-width:52em;margin:20px 0 36px}h1{font-size:clamp(29px,4vw,50px);margin:.12em 0 .2em;letter-spacing:.035em}
header b{color:#447769;font-size:14px;letter-spacing:.14em}h2{font-size:22px;margin:14px 0}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,410px),1fr));gap:21px}
section{padding:20px;background:#fcfcf8;border:1px solid #d9e1d4;border-radius:14px}
.top,.slider{display:flex;align-items:center;gap:12px;justify-content:space-between;font-size:14px}
.top b{padding:2px 10px;background:#e1eddf;color:#165639;border-radius:6px}.top .skip{background:#f8e7ce;color:#89432c}
small{font-size:13px;color:#4d655f}input{flex:1;min-width:44px;accent-color:#257b60;cursor:ew-resize;height:32px}
.images{position:relative;--p:50%;overflow:hidden;background:#e4eade}.slider{margin-top:6px}
img{width:100%;display:block}.before{position:absolute;inset:0;clip-path:inset(0 calc(100% - var(--p)) 0 0)}
i{position:absolute;top:0;bottom:0;left:var(--p);border-left:1px solid white}p{margin:10px 0 8px}
</style>
<header><b>PETITMAKER　/　R${round}</b><h1>同一机位，单项受光试拍</h1>
<p>从 ${trials.length} 个试拍机位中选取 7 处局部。每幅截取 544 × 354 原始像素，左边是对照，右边是候选。把滑块拖到最左侧可查看完整候选，最右侧可查看完整对照。</p>
<small>全帧计数基于 1280 × 720 高清画面。任一 RGB 通道有差异即计一次。这里展示单项效果，正式版本与玩家参考见十二景评审页。</small></header>
<main>${blocks.join('')}</main>
<script>
for(const section of document.querySelectorAll('section')){
 const slider=section.querySelector('input')
 const sync=()=>section.querySelector('.images').style.setProperty('--p',slider.value+'%')
 slider.addEventListener('input',sync)
 sync()
}
</script></html>`
writeFileSync('artifacts/PetitMaker-R'+round+'-effects.html',page)
