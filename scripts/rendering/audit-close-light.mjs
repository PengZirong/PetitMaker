// Inspect the same native RGB pixels across versions; do not composite
// replacement objects into the captured frames. This page has no CDN assets.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'

const v=process.env.REVIEW_ROOT||'artifacts/visual-regression'
const dir='trials86/probes/'
const read=stem=>JSON.parse(readFileSync(join(v,stem+'.json')))
const image=(png,alt)=>'<img loading="lazy" alt="'+alt+'" src="data:image/png;base64,'+png.toString('base64')+'">'
const sections=[]
const regions=[
  ['G-focus','canopy','果园步道','树冠上缘与下层叶片',306,191,388,326],
  ['C-player','canopy','密林','树荫下的果实与树干',176,283,362,330],
  ['B-player','canopy','庭院','暗侧树冠与屋前光照',0,42,364,236],
  ['E-medium','depth','阶地住宅','坡顶草地与远处屋檐',320,24,640,220],
  ['G-medium','depth','果园步道','远方树冠与两侧草地',264,24,752,254],
  ['F-medium','depth','大型街区','后坡与水渠的明暗',335,48,595,243],
  ['J-focus','depth','花市广场','原铺石与丁字路口',212,370,836,337],
  ['K-focus','banks','溪谷栈桥','下级瀑口右端',690,202,168,98],
  ['K-medium','banks','溪谷栈桥','下级瀑口中景',773,256,147,100],
  ['K-side','banks','溪谷栈桥','下级瀑口侧视',848,275,186,120],
]
for(const [id,arm,title,description,left,top,width,height] of regions){
  const names=['R51 原版','R85 高清',({canopy:'树冠单项',depth:'雾光单项',banks:'瀑口单项'})[arm],'R86 高清']
  const paths=['audit51','audit85',dir+arm,'audit86']
  if(arm==='canopy'){
    names.splice(2,1,'试验 A · 叶片受光','试验 B · 枝层遮光')
    paths.splice(3,0,dir+'tier')
  }
  const stems=paths.map((path,i)=>path+'/'+id+'-'+(i?'hq':'classic'))
  const frames=stems.map(read)
  const images=[]
  const stats=[]
  let prev
  for(const [i,frame] of frames.entries()){
    for(const field of ['map','view','width','height','objects','matrix','projection','renderer','time']){
      assert.notEqual(frame[field],undefined)
      assert.deepEqual(frame[field],frames[0][field])
    }
    assert.deepEqual(frame.replacements,[])
    const raw=await sharp(join(v,stems[i]+'.png')).extract({left,top,width,height}).removeAlpha().raw().toBuffer()
    if(i===1)prev=raw
    let changed=0,peak=0
    if(i>=2)for(let k=0;k<raw.length;k+=3){
      const delta=Math.max(...[0,1,2].map(c=>Math.abs(raw[k+c]-prev[k+c])))
      if(delta)changed++
      peak=Math.max(peak,delta)
    }
    const png=await sharp(raw,{raw:{width,height,channels:3}}).png().toBuffer()
    const line=i<2?(i?'本次比较基准':'Classic'):'与 R85 相差 '+changed.toLocaleString('en-US')+' 像素 · 峰值 '+peak
    stats.push({stem:stems[i],sha:frame.sha,changed:i<2?null:changed,peak:i<2?null:peak})
    images.push('<figure>'+image(png,names[i]+title+description)+'<figcaption><b>'+names[i]+'</b>'+line+'</figcaption></figure>')
  }
  sections.push({arm,id,box:[left,top,width,height],stats,html:'<article><h3>'+title+' · '+description+'</h3><small>'+id+'　起点 ('+left+', '+top+')　'+width+' × '+height+'</small><div class="grid">'+images.join('')+'</div></article>'})
}
const intro=(number,title,copy)=>'<header><span>'+number+'</span><div><h2>'+title+'</h2><p>'+copy+'</p></div></header>'
const photos=[['B','庭院'],['E','阶地住宅'],['G','果园步道']].map(([key,name])=>{
  const path=join(v,dir,'lens/boards',key+'.png')
  return '<article class="lens"><h3>'+name+'</h3>'+image(readFileSync(path),name+'的两个补充机位')+'</article>'
})
const groups=[
  intro('01','近距离与斜向构图','每景补拍两个视角。左列玩家实机来自其他存档。后三列锁定存档、相机和时钟，补充图不参与原 32 个机位的评分。')+photos.join(''),
  intro('02','树冠内部的光照','试验 A 按叶片的局部受光调节明暗，试验 B 考虑上层树冠的遮挡。比较枝团交界，并留意果实和树干。')+sections.filter(x=>x.arm==='canopy').map(x=>x.html).join(''),
  intro('03','雾中的云影','查看草坡、树列和远景屋檐的层次。花市路口作为地面材质对照。')+sections.filter(x=>x.arm==='depth').map(x=>x.html).join(''),
  intro('04','两段水面的交界','近、中、侧三个视角对准同一处瀑口。重点看水面转入白沫前的亮度跳变。')+sections.filter(x=>x.arm==='banks').map(x=>x.html).join(''),
]
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>PetitMaker · R86 近景与局部对照</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f6f4ea;color:#193d35;font:16px/1.55 system-ui,sans-serif}main{width:min(1480px,94%);margin:auto;padding-bottom:62px}
.top{background:#153c34;color:#fffdf3;padding:42px max(calc((100% - 1480px)/2),3%)}strong,span{color:#e8b470;font-weight:700;letter-spacing:2px}h1,h2,h3,p{margin:0}h1{font-size:clamp(28px,4vw,48px);letter-spacing:.04em;margin:10px 0}.top p{max-width:66ch;color:#daebe5}nav{display:flex;gap:8px;position:sticky;top:0;padding:15px 0;background:#f6f4eafa;z-index:2;border-bottom:1px solid #c6d3c9}
button{border:1px solid #bacbc1;color:inherit;background:none;border-radius:24px;padding:8px 17px;cursor:pointer;font:inherit}button[aria-pressed=true]{background:#195447;color:white;border-color:#195447}
header{display:flex;gap:18px;align-items:baseline;margin:34px 0 26px}header span{font-size:28px;color:#a46028}p,small{color:#557167}article{padding:18px 0;border-top:1px solid #ccd6cd}.grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:13px}figure{margin:0;min-width:0}img{display:block;width:100%;cursor:zoom-in}figcaption{display:flex;justify-content:space-between;gap:8px;font-size:.87rem;margin:6px 0;color:#536960}b{color:#143c30}.lens h3{margin-bottom:10px}dialog{padding:0;background:transparent;border:none;width:max-content;max-width:98vw;max-height:98vh}dialog img{width:auto;min-width:min(900px,96vw);cursor:zoom-out}dialog::backdrop{background:#0b1917ed}@media(max-width:660px){.grid{grid-template-columns:1fr}button{font-size:.9rem;padding:7px 11px}header{gap:10px}h2{font-size:21px}}
</style>
<div class="top"><strong>PETITMAKER　 /　 R86</strong><h1>近景与局部对照</h1><p>点击原图放大，按 Esc 关闭。单项试验列独立于正式版本。像素统计取自 1280 × 720 原帧，峰值为 RGB 单通道最大差值。</p></div>
<main><nav>${['补充机位','树冠','雾光','瀑口'].map((label,i)=>'<button aria-pressed="'+(i===0)+'">'+label+'</button>').join('')}</nav>
${groups.map((g,i)=>'<section '+(i?'hidden':'')+'>'+g+'</section>').join('')}</main>
<dialog aria-label="放大对照图"></dialog>
<script>
const buttons=[...document.querySelectorAll('nav button')],panels=[...document.querySelectorAll('section')]
buttons.forEach((b,k)=>b.onclick=()=>{buttons.forEach((v,i)=>{v.setAttribute('aria-pressed',i===k);panels[i].hidden=i!==k});document.querySelector('nav').scrollIntoView()})
const modal=document.querySelector('dialog')
for(const img of document.images){
 img.tabIndex=0
 img.onclick=()=>{const photo=img.cloneNode();photo.loading='eager';modal.replaceChildren(photo);modal.showModal()}
 img.onkeydown=e=>{if(e.key==='Enter')img.click()}
}
modal.onclick=()=>modal.close()
</script></html>`
writeFileSync(join(v,'trials86/effects.json'),JSON.stringify(sections.map(({html,...row})=>row),null,2))
writeFileSync('artifacts/PetitMaker-R86-effects.html',html)
console.log(photos.length,'close boards,',sections.length,'regions')
