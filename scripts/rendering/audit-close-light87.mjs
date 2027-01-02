// Native crops retain the recorded RGB pixels. The offline page embeds both the
// player comparison boards and the unmodified parts of the controlled frames.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
import {checkClose87,localReview,readCanopy87} from './verify-canopy87.mjs'

const root=process.env.REVIEW_ROOT||'artifacts/visual-regression'
const probes='trials87/probes'
const review=localReview(root)
const canopy=await readCanopy87(root)
const lenses=checkClose87(review,canopy.versions)
const paths=['audit51','audit86',probes+'/crown','audit87']
const names=['R51 原版','R86 高清','树冠单项试拍','R87 高清']
const image=(png,alt)=>'<img loading="lazy" alt="'+alt+'" src="data:image/png;base64,'+png.toString('base64')+'">'
const intro=(number,title,copy)=>'<header><span>'+number+'</span><div><h2>'+title+'</h2><p>'+copy+'</p></div></header>'
const photos=[['F','大型街区'],['J','花市广场'],['K','溪谷栈桥']].map(([key,name])=>{
  const pair=lenses.filter(lens=>lens.name.startsWith(key+'-'))
  const png=readFileSync(join(root,probes,'lens/boards',key+'.png'))
  const labels=pair.map(({name,ref,changed})=>{
    assert.match(ref,/^[A-Za-z0-9_-]+$/)
    return name+' · '+({A:'P1',B:'P7'}[ref]||ref)+' · '+(changed?'两版高清帧有差异':'两版高清帧相同')
  })
  return '<article class="lens"><h3>'+name+'</h3><small>'+labels.join('　 /　')+'</small>'+image(png,name+'的近景与斜向机位')+'</article>'
})
const regions=[
  ['C-player','crown','密林','银杏上、中、下三层的亮带',442,297,313,304],
  ['C-medium','crown','密林','中景金叶与相邻树冠',371,222,390,319],
  ['G-focus','crown','果园步道','枝叶重叠处与上层受光',306,191,388,326],
  ['G-focus','crown','果园步道','右侧苹果树与果实',889,191,381,377],
  ['G-medium','crown','果园步道','后排树列与两侧草坡',264,24,752,254],
  ['B-player','crown','庭院','左侧树冠与屋前光照',0,42,364,236],
  ['C-player','control','密林','果实和树干',176,283,286,330],
  ['J-focus','control','花市广场','铺石与丁字路口',212,370,836,337],
  ['J-focus','control','花市广场','门面、招牌与柜台',447,73,591,308],
]
const count=n=>n.toLocaleString('zh-CN')
const sections=[]
for(const [id,arm,title,description,left,top,width,height] of regions){
  const stems=paths.map((path,i)=>path+'/'+id+'-'+(i?'hq':'classic'))
  const images=[],stats=[]
  let prev
  for(const [i,stem] of stems.entries()){
    const frame=review.vis(stem)
    const raw=await sharp(join(root,stem+'.png')).extract({left,top,width,height}).removeAlpha().raw().toBuffer()
    assert.equal(raw.length,width*height*3)
    if(i===1)prev=raw
    let changed=0,peak=0
    if(i>=2)for(let k=0;k<raw.length;k+=3){
      const delta=Math.max(Math.abs(raw[k]-prev[k]),Math.abs(raw[k+1]-prev[k+1]),Math.abs(raw[k+2]-prev[k+2]))
      if(delta)changed++
      peak=Math.max(peak,delta)
    }
    const png=await sharp(raw,{raw:{width,height,channels:3}}).png().toBuffer()
    const line=i<2?(i?'比较基准':'Classic'):'与 R86 相差 '+count(changed)+' 像素 · 峰值 '+peak
    stats.push({stem,sha:frame.sha,changed:i<2?null:changed,peak:i<2?null:peak})
    images.push('<figure>'+image(png,names[i]+title+description)+'<figcaption><b>'+names[i]+'</b>'+line+'</figcaption></figure>')
  }
  sections.push({arm,id,box:[left,top,width,height],stats,html:'<article><h3>'+title+' · '+description+'</h3><small>'+id+'　起点 ('+left+', '+top+')　'+width+' × '+height+'</small><div class="grid">'+images.join('')+'</div></article>'})
}
const table=(heading,columns,rows)=>'<h3>'+heading+'</h3><div class="scroll"><table><thead><tr>'+columns.map(col=>'<th>'+col+'</th>').join('')+'</tr></thead><tbody>'+
  rows.map(row=>'<tr>'+row.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
const areas={
  top:'上冠',lower:'低冠',appleTop:'右树上冠',appleLower:'右树低冠',fan:'金叶',fanMiddle:'金叶中层',fanLower:'金叶下层',
  pink:'粉花',fruit:'果实',trunk:'树干',road:'路面',wall:'墙',cross:'横路',junction:'路口',garden:'花园',door:'门面',sign:'招牌',counter:'柜台',
}
const label=r=>r.lens+' · '+areas[r.name]
const values=s=>s.mean.toFixed(3)+' / '+s.columnSd.toFixed(3)
const focus=canopy.rows.filter(r=>!r.locked&&areas[r.name]).map(r=>[
  label(r),r.box.join(', '),values(r.baseline),values(r.isolated),values(r.release),
])
const locked=canopy.rows.filter(r=>r.locked).map(r=>[
  label(r),r.box.join(', '),count(r.baseline.pixels),count(r.isolated.changed),count(r.release.changed),
])
const {gap,rightGap}=canopy
const layerTable=table('逐区亮度均值 / 横向离散度',['区域','左上和右下坐标','R86','单项','R87'],focus)
const controls=table('锁定区域相对 R86 的变化像素数',['区域','左上和右下坐标','总像素','单项变化','R87 变化'],locked)
const verdict=canopy.warnings.length?'检测到 '+canopy.warnings.length+' 项锁定区变化或近黑像素增量，请查看核验记录。':
  '两组对照的锁定区域均与 R86 相同，所有取样区域的近黑像素数均未增加。'
const street=lenses.map(({name,street:{path,preset,delta}})=>{
  const caption=name+'　视野 '+preset.fov+'°　俯角 '+preset.pitch.toFixed(2)+'°　方位 '+preset.azimuth.toFixed(2)+'°　距离 '+preset.distance.toFixed(2)+' 格'
  return '<article class="lens"><h3>'+caption+'</h3><small>还原最大坐标或视野偏差 '+delta.toExponential(1)+'</small>'+
    image(readFileSync(join(root,path+'.png')),caption)+'</article>'
})
const groups=[
  intro('01','三个场景，六个补充机位','每张图左列为玩家在其他存档拍摄的实机画面。后三列锁定相机、存档与时钟。新增机位用于检查局部构图，不计入常规评分。')+photos.join(''),
  intro('02','同一树冠的不同受光面','观察金叶的亮带、果树的枝叶分层和同排树木之间的差异。单项试拍与正式版分别对照 R86。')+sections.filter(x=>x.arm==='crown').map(x=>x.html).join(''),
  intro('03','果实、树干与花市地面','裁剪图保留周围环境。锁定范围仅限下表列出的矩形。'+verdict)+controls+sections.filter(x=>x.arm==='control').map(x=>x.html).join(''),
  intro('04','亮度与横向变化','亮度按 RGB 加权 0.299、0.587、0.114 计算。先求矩形内每列的平均亮度，再求这些均值的总体标准差。数值增大可能来自层次，也可能来自暗斑，需对照图片判断。')+
    '<p>果园左树上冠减低冠的亮度差为 R86 '+gap.baseline+'、单项 '+gap.isolated+'、R87 '+gap.release+'。右树对应差值为 R86 '+rightGap.baseline+'、单项 '+rightGap.isolated+'、R87 '+rightGap.release+'。玩家实机 P10 的取样差为 '+gap.reference+'，仅供参考。矩形不含右下端点。</p>'+layerTable+
    '<p>单项试拍 '+canopy.candidate.slice(0,10)+'　 /　 R86 '+canopy.versions[0].slice(0,10)+'　 /　 R87 '+canopy.versions[1].slice(0,10)+'</p>',
  intro('05','从六个观察点切换到街巷视角','固定地面中心，优先保留朝向。前景受阻时可调整俯角和方位。本栏单独记录新预设的实际画面，未用于评分。')+street.join(''),
]
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>PetitMaker · R87 近景与局部对照</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f6f4ea;color:#193d35;font:16px/1.55 system-ui,sans-serif}main{width:min(1480px,94%);margin:auto;padding-bottom:62px}
.top{background:#153c34;color:#fffdf3;padding:42px max(calc((100% - 1480px)/2),3%)}strong,span{color:#e8b470;font-weight:700;letter-spacing:2px}h1,h2,h3,p{margin:0}h1{font-size:clamp(28px,4vw,48px);letter-spacing:.04em;margin:10px 0}.top p{max-width:66ch;color:#daebe5}nav{display:flex;gap:8px;position:sticky;top:0;padding:15px 0;background:#f6f4eafa;z-index:2;border-bottom:1px solid #c6d3c9}
button{border:1px solid #bacbc1;color:inherit;background:none;border-radius:24px;padding:8px 17px;cursor:pointer;font:inherit}button[aria-pressed=true]{background:#195447;color:white;border-color:#195447}
header{display:flex;gap:18px;align-items:baseline;margin:34px 0 26px}header span{font-size:28px;color:#a46028}p,small{color:#557167}article{padding:18px 0;border-top:1px solid #ccd6cd}.grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:13px}figure{margin:0;min-width:0}img{display:block;width:100%;cursor:zoom-in}figcaption{display:flex;justify-content:space-between;gap:8px;font-size:.87rem;margin:6px 0;color:#536960}b{color:#143c30}.lens h3{margin-bottom:10px}dialog{padding:0;background:transparent;border:none;width:max-content;max-width:98vw;max-height:98vh}dialog img{width:auto;min-width:min(900px,96vw);cursor:zoom-out}dialog::backdrop{background:#0b1917ed}@media(max-width:660px){.grid{grid-template-columns:1fr}button{font-size:.9rem;padding:7px 11px}header{gap:10px}h2{font-size:21px}}
.scroll{overflow:auto;margin:12px 0 24px}table{width:100%;font:14px/1.5 system-ui;font-variant-numeric:tabular-nums;white-space:nowrap;border-collapse:collapse}td,th{padding:9px 11px;text-align:right;border-bottom:1px solid #ccd6cd}td:first-child,th:first-child{text-align:left}th{color:white;background:#195447}tbody tr:nth-child(even){background:#e7eee4}nav{overflow-x:auto}button{white-space:nowrap}.lens img{margin-top:10px}section{padding-bottom:30px}dialog{overflow:auto}dialog img{max-width:none}dialog::backdrop{cursor:zoom-out}
</style>
<div class="top"><strong>PETITMAKER　 /　 R87</strong><h1>近景与局部对照</h1><p>点击原图放大，按 Esc 关闭。单项试验列独立于正式版本。像素统计取自 1280 × 720 原帧，峰值为 RGB 单通道最大差值。</p></div>
<main><nav>${['补充机位','树冠','锁定区域','亮度量测','街巷视角'].map((label,i)=>'<button aria-pressed="'+(i===0)+'">'+label+'</button>').join('')}</nav>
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
const records={lenses,canopy,sections:sections.map(({html,...row})=>row)}
writeFileSync(join(root,'trials87/effects.json'),JSON.stringify(records,null,2)+'\n')
writeFileSync(process.env.EFFECTS_HTML||'artifacts/PetitMaker-R87-effects.html',html)
console.log(photos.length,'close boards,',lenses.length,'lenses,',sections.length,'regions,',canopy.warnings.length,'warnings')
if(canopy.warnings.length)process.exitCode=1
