// Run from the checkout. ROOT contains lens/{ROUND-KEY-MODE,refs}.
// node scripts/rendering/lens-compare.mjs ROOT 115 DEST.html
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {join,resolve} from 'node:path'

const [root,n,dest]=process.argv.slice(2)
assert(root && ['102','103','104','105','106','107','108','109','110','111','112','113','114','115'].includes(n) && dest?.endsWith('.html'),'Expected ROOT 102|103|104|105|106|107|108|109|110|111|112|113|114|115 DEST.html')
const lens=join(root,'lens')
const tools=resolve('scripts/rendering/lens102')
const sharp=createRequire(resolve('package.json'))('sharp')
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const {references}=JSON.parse(readFileSync(join(tools,'projections.json')))
const versions={
  101:'b6a42ef8532fa594ff521c2a60341faa7a7d8cb6',
  102:'9ccecafc900f389218c2fe216243d6cde926e1d3',
  103:'813835ff2af1143c284258e003f675976bc7daef',
  104:'f3fc8e3812db6c9f30a0641fa199087663e4991e',
  105:'2dfa4b5ce14febcbb2ab5efce91c6ed67562ee95',
  106:'65ec5088b0d6633f06865c7b2df732f9ad9ef78b',
  107:'b50bfb0b4511160308c1f7abbfb28e36df0bdffe',
  108:'9b3354f1dc591529d66533a8aba81e6c5f780631',
  109:'da8c8e9e24cb6c74e9777b4667f61f8cc3d22438',
  110:'3c9ac19ac3adca6b751130501001b268946b5345',
  111:'395f01bad1add08b7d3bb15130c0c59308081569',
  112:'e4c0d1aa1102ceb7b90a1fbe72b9bf08af258f9e',
  113:'c2bb7162a7b6dfac6afe31ab8af3add008833582',
  114:'920905478ec86f51877a7d762885ce8aa4ed8db4',
  115:'aa5f8f1e98355118a7a5be8793d945f881499f1d',
}
// R113 kept only the contact change after timing the full trial.
if(n==='114')versions[113]='fa8a81ce250aa11c3987593cc082abbb07f17ae9'
const rounds=[+n-1,+n]
const data={rounds,commits:rounds.map(v=>versions[v].slice(0,8)),views:{},refs:{}}
async function embed(bytes,{width,height}){
  const source=sharp(bytes)
  const meta=await source.metadata()
  assert.deepEqual([meta.format,meta.width,meta.height],['png',width,height])
  const webp=await source.webp({lossless:true,effort:2}).toBuffer()
  const rgba=bytes=>sharp(bytes).ensureAlpha().raw().toBuffer()
  assert((await rgba(bytes)).equals(await rgba(webp)),'WebP changed source pixels')
  return 'data:image/webp;base64,'+webp.toString('base64')
}
for(const key of ['B','G','G-wide']){
  const records=rounds.flatMap(round=>['classic','hq'].map(mode=>{
    const dir=join(lens,round+'-'+key+'-'+mode)
    const file=join(dir,'pose.json')
    const poseBytes=readFileSync(file)
    const pose=JSON.parse(poseBytes)
    assert.deepEqual([pose.key,pose.mode,pose.sha],[key,mode,versions[round]])
    const png=readFileSync(join(dir,'frame.png'))
    assert.equal(digest(png),pose.pngHash)
    return {dir,file,pose,poseHash:digest(poseBytes),png}
  }))
  // Reuse the capture validator for scene hashes, independent reconstruction,
  // identical camera and projection matrices, landing, clock and Classic hash.
  execFileSync(process.execPath,[join(tools,'check-pair.mjs'),...records.map(r=>r.dir)],{stdio:'inherit'})
  for(const r of records)assert.equal(digest(readFileSync(r.file)),r.poseHash,'Pose changed during validation')
  const [classic,prev,again,next]=records
  assert(classic.png.equals(again.png))
  const {ref,viewport}=classic.pose.plan
  if(!data.refs[ref]){
    const reference=references[ref]
    const bytes=readFileSync(join(lens,'refs',reference.file))
    assert.equal(digest(bytes),reference.sha256)
    data.refs[ref]=await embed(bytes,reference)
  }
  const view=data.views[key]={...viewport,ref,same:prev.png.equals(next.png)}
  view.classic=await embed(classic.png,viewport)
  view.prev=await embed(prev.png,viewport)
  view.next=view.same?null:await embed(next.png,viewport)
}

// Everything below runs from a local file. Only the validated frames, two player
// references, short commit identifiers and display metadata reach the page.
function compare({rounds:[prev,next],commits,views,refs}){
  const byId=id=>document.getElementById(id)
  const text=(id,label)=>{byId(id).textContent=label}
  const stage=byId('stage'),left=byId('left'),right=byId('right')
  const a=byId('cropA'),b=byId('cropB'),box=byId('box')
  const dialog=byId('reference')
  const scenes={
    B:{title:'门廊台阶',start:42,spots:[['左端',246,177],['门前',433,170],['右端',621,165]],
      note:'沿台阶从两端看到门前，比较同一块木板的明暗和色温。'},
    G:{title:'果园近景',start:21,spots:[['左下叶簇',221,264],['左上叶簇',232,138],['右侧树冠',1086,254]],
      note:'从左下方的黄果往上看，比较背光处叶片的层次。'},
    'G-wide':{title:'果园全景',start:28,spots:[['左侧树冠',350,345],['树梢',535,151],['右侧树冠',1040,384]],
      note:'比较小路两侧树冠的亮面和暗面，再看远处树梢。'},
  }
  if(next===103){
    scenes.B.note='门前中央略暖，两端变暗。选取左端或右端，比较木板边缘的亮度。'
    scenes.G={title:'果园近景',start:24,spots:[['画面顶边',303,5],['左下叶簇',221,264],['右侧树冠',1086,254]],
      note:'高清版仅在画面顶边有细微变化。用 3× 查看顶边，或切到果园全景看完整树冠。'}
    scenes['G-wide']={title:'果园全景',start:30,spots:[['左上黄叶',385,74],['右上黄叶',1144,58],['近处绿叶',350,345]],
      note:'比较远处两棵黄叶树的受光，再看近处的绿叶是否变化。'}
  }
  if(next===104){
    scenes.B={title:'门前石路',start:42,spots:[['左侧石缝',290,253],['门前',434,247],['右侧石缝',590,247]],
      note:'沿台阶下方比较石面的亮度和暖光，再检查路口与草坪交界。'}
    scenes.G.note='比较近处果树和树荫。选择 Classic 可核对原版轮廓。'
    scenes['G-wide'].note='比较远处的坡地和树冠，选择任一位置查看原尺寸细节。'
  }
  if(next===105){
    scenes.B={title:'庭院树影',start:42,spots:[['左上草地',90,20],['右上树影',810,20],['门前石路',434,247]],
      note:'变化集中在画面顶边两侧。选择门前石路，检查未受影响的铺装。'}
    scenes.G={title:'果园近景',start:62,spots:[['路面光斑',810,270],['近处树影',510,630],['左侧草地',90,510]],
      note:'比较小路上树影的空隙，再切到左侧草地查看斑驳的光点。'}
    scenes['G-wide']={title:'果园全景',start:54,spots:[['林下光斑',690,510],['左侧树影',210,510],['右侧树影',1230,630]],
      note:'比较两侧树下的透光，再看远近树列之间的明暗过渡。'}
  }
  if(next===106||next===109||next===110||next===111||next===112||next===113||next===114||next===115){
    scenes.B={title:'门前石路',start:42,spots:[['左侧石缝',290,253],['门前',434,247],['右侧石缝',590,247]],
      note:'核对门前石路，切到 Classic 检查铺装。选择果园观察叶缘和下层阴影。'}
    scenes.G={title:'果园近景',start:24,spots:[['左上树冠',220,140],['枝叶交界',221,264],['右侧树冠',1086,254]],
      note:'观察上层嫩叶和下层叶缘的亮度，再切到 Classic 检查枝干轮廓。'}
    scenes['G-wide']={title:'果园全景',start:29,spots:[['左上银杏',385,74],['右上银杏',1144,58],['近处绿叶',350,345]],
      note:'比较两棵银杏的侧向受光，再移到近处果树检查下缘阴影。'}
  }
  if(next===107||next===108){
    scenes.B={title:'庭院门前',start:42,spots:[['左侧石缝',290,253],['门前',434,247],['右侧石缝',590,247]],
      note:'本轮检查瀑布之外的区域。并排核对门前石路，也可切到 Classic 查看原铺装。'}
    scenes.G={title:'果园近景',start:24,spots:[['左上树冠',220,140],['枝叶交界',221,264],['右侧树冠',1086,254]],
      note:'这里没有落水点。拖动分界，检查枝叶、光斑和路面的稳定性。'}
    scenes['G-wide']={title:'果园全景',start:29,spots:[['左上银杏',385,74],['右上银杏',1144,58],['近处绿叶',350,345]],
      note:'广角对照保留原构图，可切到 Classic 检查树干和小路。'}
  }
  let key='B',classic=false,zoom=1,split=42,spot=1,x,y,generation=0,ready=false
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
  const labelA=()=>classic?'Classic':'R'+prev+' 高清'
  const labelB='R'+next+' 高清'
  function buttons(group,active){
    for(const button of byId(group).querySelectorAll('button'))
      button.setAttribute('aria-pressed',String(button.value===String(active)))
  }
  function divide(value){
    split=clamp(Math.round(value),0,100)
    stage.style.setProperty('--split',split+'%')
    stage.setAttribute('aria-valuenow',split)
    stage.setAttribute('aria-valuetext',labelA()+' '+split+'%，'+labelB+' '+(100-split)+'%')
    buttons('show',split===0?'right':split===100?'left':'both')
  }
  function crop(){
    if(!ready)return
    const {width,height}=views[key]
    const w=Math.min(width,Math.floor(byId('slot').clientWidth/zoom))
    const h=Math.min(height,Math.floor(byId('slot').clientHeight/zoom))
    if(!w||!h)return
    const u=clamp(Math.round(x-w/2),0,width-w)
    const v=clamp(Math.round(y-h/2),0,height-h)
    Object.assign(box.style,{left:100*u/width+'%',top:100*v/height+'%',width:100*w/width+'%',height:100*h/height+'%'})
    for(const [canvas,img] of [[a,left],[b,right]]){
      canvas.width=w*zoom
      canvas.height=h*zoom
      const ctx=canvas.getContext('2d')
      ctx.imageSmoothingEnabled=false
      ctx.drawImage(img,u,v,w,h,0,0,w*zoom,h*zoom)
    }
    text('coords','x '+u+'  ·  y '+v+'    /    '+w+' × '+h+' px')
    buttons('spots',spot)
    buttons('zoom',zoom)
  }
  function focus(index){
    spot=index
    ;[,x,y]=scenes[key].spots[index]
    crop()
  }
  async function update(){
    const id=++generation,view=views[key],scene=scenes[key]
    ready=false
    byId('pair').setAttribute('aria-busy','true')
    stage.style.aspectRatio=view.width+' / '+view.height
    buttons('scene',key)
    buttons('mode',classic?'classic':'hq')
    text('name',scene.title)
    text('size',view.width+' × '+view.height)
    text('note',classic?'左侧为两版相同的 Classic，右侧为本轮高清画面。':
      view.same?'这个机位的两版高清原图一致。':scene.note)
    text('open','玩家异图参考 · '+view.ref)
    text('source','玩家实机 · '+view.ref+' · 不同地图布局')
    text('ours','PetitMaker · '+scene.title+' · '+labelB)
    text('aLabel',labelA())
    text('leftOnly',labelA())
    text('bLabel',labelB)
    text('rightOnly',labelB)
    for(const button of byId('spots').querySelectorAll('button'))
      button.textContent=scene.spots[Number(button.value)][0]
    divide(split)
    left.alt=scene.title+' · '+labelA()
    right.alt=scene.title+' · '+labelB
    left.src=classic?view.classic:view.prev
    right.src=view.next||view.prev
    try{
      await Promise.all([left.decode(),right.decode()])
    }catch(error){
      if(id!==generation)return
      text('note','图片解码失败，请用支持 WebP 的浏览器打开此文件。')
      throw error
    }
    if(id!==generation)return
    ready=true
    crop()
    byId('pair').setAttribute('aria-busy','false')
  }
  function select(scene){
    key=scene
    split=scenes[key].start
    ready=false
    focus(key==='B'?1:0)
    update()
  }
  function group(id,handler){
    byId(id).onclick=e=>{
      const button=e.target.closest('button')
      if(button)handler(button.value)
    }
  }
  group('scene',select)
  group('mode',value=>{classic=value==='classic';if(split===0)split=scenes[key].start;update()})
  group('spots',value=>focus(+value))
  group('zoom',value=>{zoom=+value;crop()})
  group('show',value=>divide(value==='left'?100:value==='right'?0:scenes[key].start))
  let pointer=null
  function drag(e){
    const rect=stage.getBoundingClientRect()
    divide(100*(e.clientX-rect.left)/rect.width)
  }
  stage.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    stage.focus({preventScroll:true})
    stage.setPointerCapture(e.pointerId)
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,moving:false}
  }
  stage.onpointermove=e=>{
    if(pointer?.id!==e.pointerId)return
    if(Math.abs(pointer.x-e.clientX)>3)pointer.moving=true
    if(pointer.moving)drag(e)
  }
  stage.onpointerup=e=>{
    if(pointer?.id!==e.pointerId)return
    if(pointer.moving||Math.abs(pointer.x-e.clientX)>3)drag(e)
    else{
      const rect=stage.getBoundingClientRect()
      x=(e.clientX-rect.left)/rect.width*views[key].width
      y=(e.clientY-rect.top)/rect.height*views[key].height
      spot=-1
      crop()
    }
    pointer=null
  }
  stage.onlostpointercapture=stage.onpointercancel=()=>{pointer=null}
  stage.onkeydown=e=>{
    const step=e.shiftKey?10:1
    const commands={ArrowLeft:split-step,ArrowRight:split+step,ArrowDown:split-step,ArrowUp:split+step,
      Home:0,End:100,' ':split===0?100:0,Enter:scenes[key].start}
    if(!Object.hasOwn(commands,e.key))return
    e.preventDefault()
    divide(commands[e.key])
  }
  byId('open').onclick=()=>{
    byId('player').src=refs[views[key].ref]
    byId('local').src=right.src
    dialog.showModal()
  }
  byId('close').onclick=()=>dialog.close()
  new ResizeObserver(crop).observe(byId('slot'))
  text('previous','R'+prev+' 高清')
  text('rounds','R'+prev+'  /  R'+next)
  text('versions','R'+prev+'  '+commits[0]+'     ·     R'+next+'  '+commits[1])
  select('B')
}

const html=`<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>PetitMaker · 同机位对照 · R${n-1} 与 R${n}</title>
<style>
:root{--paper:#f6f2e8;--pine:#123930;--gold:#f6cb7d;--line:#d6d9ca;--soft:#52685e;--ivory:#fffdf6}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--pine);font:15px/1.5 system-ui,"PingFang SC","Microsoft YaHei",sans-serif}
header{background:var(--pine);color:var(--ivory)}
main,.mast{width:min(1240px,95%);margin:auto}
.row,.mast,footer,.tabs,.bar{display:flex;align-items:center;justify-content:space-between;gap:10px}
.mast{padding:16px 0}
.brand{display:flex;align-items:center;gap:10px;letter-spacing:.02em;font:bold 21px Georgia,serif;color:var(--gold)}
.brand svg{width:33px;height:33px}
h1,h2,p,figure{margin:0}
h1{font-size:19px;letter-spacing:.08em;margin-left:9px;padding-left:18px;border-left:1px solid #52736a;color:var(--ivory)}
#rounds,#coords,#versions,#size{font:13px/1.5 ui-monospace,monospace;white-space:pre;color:var(--soft)}
#rounds{color:var(--gold);font-size:16px;letter-spacing:.06em}
button{background:transparent;border:0;border-radius:7px;padding:8px 15px;font:inherit;font-weight:600;color:inherit;cursor:pointer;white-space:nowrap;touch-action:manipulation}
button:hover{background:#e5e7da}
:focus-visible{outline:3px solid #b66420;outline-offset:3px}
.tabs{padding:18px 0}
.group{display:flex;gap:3px;align-items:stretch;max-width:100%}
#scene button{font-size:16px}
#scene span{font:13px ui-monospace,monospace;margin-right:8px;color:#6a7159}
[aria-pressed=true]{background:var(--pine)!important;color:var(--ivory)}
#scene [aria-pressed=true] span{color:var(--gold)}
#open{font-weight:600;border:1px solid #b7bfb0}
#open::after{content:' ↗';margin-left:7px}
#pair{display:grid;grid-template-columns:minmax(0,1.32fr) minmax(0,1fr);align-items:start;gap:22px}
#pair[aria-busy=true] canvas,#pair[aria-busy=true] #stage{visibility:hidden}
h2{font-size:19px;letter-spacing:.035em}
#size{font-size:12px;letter-spacing:0;margin-left:9px}
.bar{min-height:48px;margin-bottom:9px}
#mode,#show,#zoom{border-radius:9px;padding:3px;border:1px solid var(--line);background:var(--ivory);font-size:14px}
#mode button,#show button,#zoom button{padding:6px 13px}
#stage{position:relative;overflow:hidden;isolation:isolate;cursor:ew-resize;touch-action:pan-y pinch-zoom;user-select:none;-webkit-user-select:none;border-radius:12px;background:var(--pine)}
#stage>*{position:absolute;pointer-events:none}
#stage img{display:block;inset:0;width:100%;height:100%}
#left{clip-path:inset(0 calc(100% - var(--split)) 0 0)}
#line{top:0;bottom:0;left:var(--split);width:2px;transform:translateX(-50%);background:#fff7db;box-shadow:0 0 3px #18291eaa}
#line b{position:absolute;top:61%;left:50%;transform:translate(-50%,-50%);background:var(--pine);border:2px solid var(--ivory);color:var(--gold);border-radius:50%;width:40px;height:40px;display:grid;place-items:center;box-shadow:0 2px 9px #172f2680}
#box{border:1px solid #ffe199;box-shadow:0 0 0 1px #183f33b3,inset 0 0 0 1px #183f3366;border-radius:3px}
#stage:is([aria-valuenow="0"],[aria-valuenow="100"]) :is(#line,#box){display:none}
.controls{margin-top:12px;gap:8px;flex-wrap:wrap}
.hint{color:var(--soft);font-size:13px}
#show button{font-size:13px}
#show button:first-child::before,#show button:last-child::after{color:#b9873a}
#show button:first-child::before{content:'◂  '}
#show button:last-child::after{content:'  ▸'}
.detail{min-width:0}
#zoom button{padding-inline:12px}
.window{background:var(--pine);padding:11px 14px 14px;border-radius:12px;color:var(--ivory)}
.window figcaption{display:flex;justify-content:space-between;font-weight:600;font-size:14px;align-items:baseline;margin-bottom:7px}
.window figcaption span+span{font-size:12px;font-weight:400;color:#cbdad0}
.window figure+figure{margin-top:12px}
#bLabel{color:var(--gold)}
.slot{height:clamp(130px,12vw,163px);display:grid;place-content:center;background:#0f2e28;border-radius:6px;overflow:hidden}
canvas{display:block;image-rendering:pixelated}
#spots{justify-content:space-between;gap:5px}
#spots button{flex:1;border:1px solid var(--line);padding:6px 7px;font-size:14px}
#coords{font-size:12px}
#note{margin-top:11px;color:#314e42}
footer{margin:19px 0 24px;padding-top:13px;border-top:1px solid var(--line);font-size:13px;color:var(--soft);flex-wrap:wrap}
#versions{font-size:12px}
dialog{padding:18px;width:min(95vw,1350px);max-width:100vw;border:none;border-radius:14px;background:var(--paper);color:var(--pine)}
dialog::backdrop{background:#061d18cc}
dialog .row{margin-bottom:8px}
#close{background:var(--pine);color:var(--ivory)}
.refs{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.refs figcaption{font-weight:600;margin:8px 0}
.refs img{display:block;width:100%;border-radius:7px}
@media(max-width:1100px){
  #pair{gap:15px;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr)}
  #size{display:none}
  .controls{justify-content:center}
  .slot{height:125px}
}
@media(max-width:850px){
  main,.mast{width:min(94%,670px)}
  #pair,.refs{grid-template-columns:minmax(0,1fr);gap:10px}
  .mast{padding:11px 0}
  .tabs{padding:12px 0 5px}
  #scene button{padding:7px 10px;font-size:14px}
  #scene span{font-size:12px;margin-right:4px}
  .bar{margin-bottom:6px}
  #show{flex:1}
  #show button{flex:1}
  .controls{margin-top:7px}
  .slot{height:clamp(97px,25vw,145px)}
  #note{text-align:center;font-size:14px}
  footer{gap:6px}
}
@media(max-width:640px){
  .brand{font-size:16px;gap:6px}
  .brand svg{width:24px;height:24px}
  h1{font-size:15px;margin-left:2px;padding-left:8px;letter-spacing:0}
  #rounds{font-size:12px;letter-spacing:0}
  .tabs{display:block}
  #scene button{flex:1;padding:9px 3px}
  #scene span{display:none}
  #open{display:block;margin:12px auto 0;font-size:14px;padding:7px 12px}
  main{display:flex;flex-direction:column}
  .tabs{display:contents}
  #scene{margin:10px 0 5px;order:-1}
  #open{order:1}
  footer{order:2;margin-top:12px}
  #mode button,#show button,#zoom button{padding:6px 9px;font-size:13px}
  .bar{min-height:40px;gap:6px}
  h2{font-size:16px;letter-spacing:0}
  .hint{font-size:12px}
  #show{flex-basis:100%}
  #pair{gap:8px}
  .window{padding:7px 9px 9px}
  .window figcaption{font-size:13px;margin-bottom:4px}
  .window figure+figure{margin-top:6px}
  .controls{gap:5px}
  #coords{font-size:11px}
  dialog{padding:12px}
  dialog .hint{font-size:13px}
  #line b{width:33px;height:33px}
  .refs{gap:3px}
}
@media(max-width:359px){
  .brand svg,#rounds{display:none}
  #mode button,#show button,#zoom button{padding-inline:6px}
  h2{font-size:15px}
}
</style></head>
<body>
<header><div class="mast"><div class="brand">
<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
<path d="M3 13a3 3 0 0 1 3-3h4l3-5h10l3 5h4a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z"/>
<circle cx="18" cy="20" r="7.2"/><path d="M14.5 20a3.5 3.5 0 0 1 3.5-3.5M27 14h2"/>
</svg>PetitMaker<h1>同机位对照</h1></div><span id="rounds"></span></div></header>
<main>
<div class="tabs">
<nav class="group" id="scene" aria-label="机位">
<button value="B"><span>B</span>门廊台阶</button>
<button value="G"><span>G</span>果园近景</button>
<button value="G-wide"><span>G-wide</span>果园全景</button>
</nav>
<button id="open" aria-haspopup="dialog">玩家异图参考</button>
</div>
<div id="pair" aria-busy="true">
<section aria-labelledby="name">
<div class="bar">
<h2><span id="name"></span><span id="size"></span></h2>
<div role="group" class="group" id="mode" aria-label="左侧基准">
<button value="hq" id="previous"></button><button value="classic">Classic</button></div>
</div>
<div id="stage" role="slider" tabindex="0" aria-label="左侧图像占比" aria-valuemin="0" aria-valuemax="100" aria-valuenow="42" aria-describedby="help">
<img id="right" alt="" draggable="false"><img id="left" alt="" draggable="false">
<div id="box"></div><div id="line"><b>
<svg width="23" height="18" viewBox="0 0 23 18" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true"><path d="M8 4 3 9l5 5m7-10 5 5-5 5"/></svg>
</b></div>
</div>
<div class="row controls">
<div class="group" id="show" role="group" aria-label="全图显示方式">
<button value="left" id="leftOnly"></button><button value="both">分割</button><button value="right" id="rightOnly"></button>
</div>
<p class="hint" id="help">左右拖动分割线，点图选取细节</p>
</div>
</section>
<section class="detail" aria-labelledby="detailTitle">
<div class="bar"><h2 id="detailTitle">同位置细节</h2>
<div class="group" id="zoom" role="group" aria-label="细节倍率">
<button value="1">1:1 原像素</button><button value="2">2×</button><button value="3">3×</button>
</div></div>
<div class="window">
<figure><figcaption><span id="aLabel"></span><span>左图局部</span></figcaption>
<div class="slot" id="slot"><canvas id="cropA" aria-labelledby="aLabel"></canvas></div></figure>
<figure><figcaption><span id="bLabel"></span><span>右图局部</span></figcaption>
<div class="slot"><canvas id="cropB" aria-labelledby="bLabel"></canvas></div></figure>
</div>
<div class="row controls">
<div class="group" role="group" id="spots" aria-label="细节位置"><button value="0"></button><button value="1"></button><button value="2"></button></div>
<span id="coords"></span>
</div>
<p id="note" aria-live="polite"></p>
</section>
</div>
<footer><div>同一存档、机位与白天时刻。两版 Classic 原图一致。补拍不计分。<br>聚焦全图后，按 ← → 微调，空格切换整幅，回车恢复分割。</div>
<span id="versions"></span></footer>
</main>
<dialog id="reference" aria-labelledby="refHeading" aria-describedby="warning">
<div class="row"><h2 id="refHeading">玩家实机参考</h2><button id="close" autofocus>关闭</button></div>
<p class="hint" id="warning">两张图的地图布局和机位不同，仅供观察构图、尺度和光影。</p>
<div class="refs">
<figure><figcaption id="source"></figcaption><img id="player" alt="玩家实机异图参考"></figure>
<figure><figcaption id="ours"></figcaption><img id="local" alt="本轮高清全图"></figure>
</div>
</dialog>
<noscript>请在支持 JavaScript 的浏览器中打开此文件。</noscript>
<script>(${compare})(${JSON.stringify(data)})</script>
</body></html>`
const bytes=Buffer.byteLength(html)
assert(bytes<=15*1024*1024,'HTML exceeds 15 MiB')
writeFileSync(dest,html,{flag:'wx'})
console.log(dest,bytes,'bytes')
