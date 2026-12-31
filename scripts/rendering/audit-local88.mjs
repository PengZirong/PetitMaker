// node scripts/rendering/audit-local88.mjs verified.json
// All scene images come from the editor. PNG crops keep the original pixels.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
const data=JSON.parse(readFileSync(process.argv[2]))
const {subject,leaves}=data.study??data
assert(subject&&leaves)
const root=process.env.REVIEW_ROOT||'artifacts/visual-regression'
const trial='trials88/probes'
const src=bytes=>'data:image/png;base64,'+bytes.toString('base64')
const get=stem=>readFileSync(join(root,stem+'.png'))
const row=cells=>'<tr>'+cells.map(x=>'<td>'+x+'</td>').join('')+'</tr>'
const table=(fields,rows)=>'<div class="scroll"><table><thead><tr>'+fields.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row).join('')+'</tbody></table></div>'
const img=(bytes,alt)=>'<button class="image" aria-label="放大'+alt+'"><img src="'+src(bytes)+'" alt="'+alt+'"></button>'
const pct=x=>x.toFixed(2)+'%'
const camera=['J','F'].map(key=>{
 const [a,b]=subject.rows.filter(r=>r.key===key)
 assert(a.view==='detail87'&&b.view==='subject88')
 const name=key==='J'?'花市广场':'大型街区'
 const p=b.preset
 return '<article><h2>'+key+'　'+name+'</h2><p>主体包围盒占画高 <strong>'+pct(a.box.heightPct)+' → '+pct(b.box.heightPct)+'</strong>　视野 '+p.fov+'°　俯角 '+p.pitch.toFixed(2)+'°　回位误差 '+b.error.toExponential(1)+'</p>'+
 img(get(trial+'/lens/boards/'+key),name+'两种构图的四列对照')+
 '<p>'+(key==='J'?'摊位开口可以看到后排房屋。左下花箱仍遮住柜台一角。':'屋顶和台阶都在画内。左侧台地断面和右侧树干仍显得规整。')+'</p></article>'
}).join('')
const stages=['baseline','crown','soft','release']
const labels=['R87 高清','强对比试拍','柔和试拍','R88 高清']
const folders=['audit87',trial+'/crown',trial+'/soft','audit88']
const trees=[]
for(const [stem,title,region] of [
 ['C-player','密林 · 金叶与果树',[216,232,522,350]],
 ['G-focus','果园 · 左侧低枝',[230,167,400,336]],
 ['G-focus','果园 · 右侧叶缘',[894,154,386,364]],
 ['G-medium','果园 · 远排树冠',[376,28,477,252]],
]){
 const [left,top,width,height]=region
 const samples=[]
 for(const [i,folder] of folders.entries()){
   const crop=await sharp(get(folder+'/'+stem+'-hq')).extract({left,top,width,height}).png().toBuffer()
   samples.push('<figure>'+img(crop,title+' '+labels[i])+'<figcaption>'+labels[i]+'</figcaption></figure>')
 }
 trees.push('<article><h2>'+title+'</h2><div class="grid">'+samples.join('')+'</div></article>')
}
const names={fan:'金叶上层',fanMiddle:'金叶中层',fanLower:'金叶下层',top:'左上树冠',lower:'左下树冠',appleTop:'右上树冠',appleLower:'右下树冠'}
const values=leaves.rows.filter(r=>['C-player','G-focus'].includes(r.lens)&&names[r.name]).map(r=>[r.lens+' '+names[r.name],...stages.map(s=>r[s].verticalRms4.toFixed(2))])
for(const [side,name] of [['left','果园左侧上下层'],['right','果园右侧上下层']])values.push([name,...stages.map(s=>leaves.contrast[s][side].toFixed(2))])
const parts={fruit:'果实',trunk:'树干',pink:'花树',fir:'针叶',road:'道路',wall:'墙面',cross:'铺石',junction:'路口',garden:'花坛',door:'门面',sign:'招牌',counter:'柜台'}
const locks=leaves.rows.filter(r=>r.locked).map(r=>[r.lens+' '+parts[r.name],r.box.join(', '),r.release.n.toLocaleString('zh-CN'),r.release.changed,r.release.peak])
const pair=[]
for(const [left,top,width,height,sub] of [[212,370,836,337,'铺石与路口'],[447,73,591,308,'摊位与门面']]){
 const shots=[]
 for(const i of [0,3]){
   const frame=await sharp(get(folders[i]+'/J-focus-hq')).extract({left,top,width,height}).png().toBuffer()
   shots.push('<figure>'+img(frame,'J '+sub+' '+labels[i])+'<figcaption>'+labels[i]+'</figcaption></figure>')
 }
 pair.push('<article><h2>花市 · '+sub+'</h2><div class="pair">'+shots.join('')+'</div></article>')
}
const title='R88　取景与受光实测'
const sections=[
 ['主体特写','先选中物件，或将它置于画心。左列玩家实机来自其他存档。后三列在同一高度、方位和时钟重拍。第一行为原有近景，第二行为主体特写。包围盒包括轮廓外的空白，未减去遮挡。两行均不计分。',camera],
 ['树冠试拍','四张局部图按相同像素坐标裁剪。强对比与柔和两项试验单独调整叶缘受光。正式版继续调整果树下层的遮光。',trees.join('')],
 ['资产检查','表中只统计各矩形内 R87 与 R88 变化的 RGB 像素。局部图包含周边区域。原始材质和存档的一致性由分阶段资源检查另行核验。',pair.join('')+table(['固定机位','矩形范围','采样像素','变化像素','最大通道差'],locks)],
 ['局部测量','前七行是同列相距四像素的亮度差均方根，末两行是上层减下层的亮度均值差。以 0.299 R + 0.587 G + 0.114 B 计算。数值增大表示反差增强，不能直接换算画质分。',table(['区域',...labels],values)+'<p>近黑像素增加的检查项共 '+leaves.warnings.length+' 项。</p>'],
]
writeFileSync('artifacts/PetitMaker-R88-effects.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f3f0e6;color:#193b34;font:16px/1.7 system-ui,"Noto Sans CJK SC",sans-serif}header{background:#12382e;color:#fff9e4;padding:28px max(5vw,calc(50% - 720px)) 0}small,strong{color:#f8c678;letter-spacing:.12em;font-weight:700}strong{color:#974323;letter-spacing:0}h1{font:600 clamp(25px,4vw,43px)/1.4 serif;margin:10px 0 20px}h2{margin:.2em 0;font-size:21px}nav{display:flex;flex-wrap:wrap;gap:4px}button{cursor:pointer;color:inherit;font:inherit;background:none;border:0}nav button{padding:9px clamp(5px,2vw,22px);font-weight:600;border-bottom:4px solid transparent}nav [aria-pressed=true]{color:#ffcf85;border-color:#ffcf85}main{width:min(90vw,1440px);margin:26px auto 70px}p{max-width:78ch;margin:.5em 0 1em}article{border-top:1px solid #b4c3b8;padding:20px 0}button.image{display:block;width:100%;cursor:zoom-in;padding:0}img{display:block;width:100%}figure{margin:0}figcaption{font-size:14px;padding:.45em 0}.grid,.pair{display:grid;gap:14px;grid-template-columns:repeat(4,1fr)}.pair{grid-template-columns:repeat(2,1fr)}.scroll{overflow:auto}table{width:100%;text-align:right;white-space:nowrap;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{padding:11px;border-bottom:1px solid #ced6ca}th{background:#184337;color:white}tr>:first-child{text-align:left}dialog{width:fit-content;max-width:99vw;max-height:99vh;background:#102723;color:white;border:0;padding:8px}dialog img{width:auto;max-width:94vw;max-height:85vh;object-fit:contain}dialog::backdrop{background:#061915e6}dialog button{float:right}body:has(dialog[open]){overflow:hidden}@media(max-width:850px){.grid{grid-template-columns:repeat(2,1fr)}.pair{grid-template-columns:1fr}nav button{font-size:14px}}
</style><header><small>PETITMAKER　/　M7</small><h1>${title}</h1><nav>${sections.map(([name],i)=>'<button aria-pressed="'+(i===0)+'">'+name+'</button>').join('')}</nav></header><main>${sections.map(([,intro,html],i)=>'<section '+(i?'hidden':'')+'><p>'+intro+'</p>'+html+'</section>').join('')}</main>
<dialog><button aria-label="关闭">关闭 ×</button><p></p><img alt=""></dialog>
<script>
const panels=document.querySelectorAll('section'),tabs=document.querySelectorAll('nav button'),viewer=document.querySelector('dialog')
tabs.forEach((el,i)=>el.onclick=()=>tabs.forEach((item,j)=>{item.setAttribute('aria-pressed',i===j);panels[j].hidden=i!==j}))
document.querySelectorAll('button.image').forEach(el=>el.onclick=()=>{const pic=el.querySelector('img');viewer.querySelector('img').src=pic.src;viewer.querySelector('p').textContent=pic.alt;viewer.showModal()})
viewer.onclick=()=>viewer.close()
</script></html>`)
