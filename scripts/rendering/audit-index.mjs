// Offline navigation for the R51 asset review campaign. Use only validated
// captures. Preserve player aspect ratios and keep timing batches independent.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'

const end=Number(process.argv[2]||60)
assert(Number.isInteger(end)&&end>=52)
const root=process.env.ARTIFACTS||'artifacts'
const visual=join(root,'visual-regression')
const read=path=>JSON.parse(readFileSync(path+'.json'))
const reviews=Array.from({length:end-51},(_,i)=>read(join(root,'PetitMaker-R'+(52+i)+'-review')))
const banks=new Map(reviews.flatMap(x=>x.banks??[]).map(b=>[b.round,b]))
const patched=end>=66?read(join(root,'catalog-audit','road-clock-66c')):[]
const scenes=[]
async function thumb(file,ref=false) {
  const bytes=await sharp(file+'.png').resize(800,450,{fit:ref?'contain':'fill',background:'#102521'})
    .jpeg({quality:91,chromaSubsampling:'4:4:4'}).toBuffer()
  return 'data:image/jpeg;base64,'+bytes.toString('base64')
}
for(const key of 'ABCDEFGHIJKL'){
  const {name,evidence}=read(join(visual,'audit-board'+end,key))
  const shots=[]
  for (const {view,ref} of evidence) {
    const files=[]
    const shot=(n,mode)=>join(visual,'audit'+n,key+'-'+view+'-'+mode)
    const classic=shot(51,'classic'), baseline=read(classic)
    const player=join(visual,ref.length===1?'players':'extra-refs',ref)
    files.push(await thumb(player,true),await thumb(classic))
    const ids=[]
    for(let n=51;n<=end;n++){
      const file=shot(n,'hq'), actual=read(file)
      for(const f of ['matrix','projection','time','map','view','width','height','objects','renderer']){
        assert.notEqual(baseline[f],undefined)
        assert.deepEqual(actual[f],baseline[f],key+' '+n+' '+f)
      }
      assert.equal(actual.lite,false)
      if(n>51){
        const board=read(join(visual,'audit-board'+n,key))
        const entry=board.evidence.find(v=>v.view===view)
        assert.equal(entry.ref,ref)
        assert.equal(entry.versions[1],actual.sha)
        assert.equal(entry.versions[0],n===67?read(join(visual,'audit66c',key+'-'+view+'-hq')).sha:ids.at(-1))
      }
      ids.push(actual.sha)
      files.push(await thumb(file))
    }
    const direct=end>=66?await thumb(join(visual,'audit66-direct',key+'-'+view+'-hq')):undefined
    const check=patched.find(x=>x.key===key&&x.view===view)
    let fixed
    if(end>=66){
      const patch=join(visual,'audit66c',key+'-'+view+'-hq')
      assert.equal(check.sha,read(patch).sha)
      assert.equal(check.previous,ids[66-51])
      fixed=await thumb(patch)
    }
    shots.push({view,ref,ids,files,direct,fixed,patch:check?.sha,after:check?.after.count})
  }
  const rows=reviews.map(({list,terrain},i)=>{
    const {score,scores,perf,observations,audit,data}=list.find(x=>x.key===key)
    const {a,b,delta,wins,classic}=perf
    assert([score,a,b,delta,wins,classic.median].every(Number.isFinite))
    const material=audit.materials
    const dry=terrain?.find(x=>x.round===i+52)?.hq
    const check=material&&dry?{groups:material.groups,changed:material.changes.length,dry,banks:banks.get(i+52)}:undefined
    if(check&&audit.programs){
      const {equalModels,equalRoads,changed,unobserved}=audit.programs
      check.programs={equalModels,equalRoads,changed,unobserved,clocks:audit.roadClocks}
    }
    if(check&&audit.roads){
      const {solid,flags,batches,errors,changedTransforms}=audit.roads
      check.roads={solid,flags,batches:batches.length,errors:errors.length,changedTransforms:changedTransforms.length}
    }
    const inland=Object.fromEntries(data.filter(x=>x.inland).map(x=>[x.view,x.inland]))
    const switches=Object.fromEntries(data.filter(x=>x.direct).map(x=>[x.view,{
      previous:x.direct.previous.changed,switched:x.direct.switched.changed,peak:x.direct.switched.maxError,
      classic:x.classicPixels,fade:x.fade.changed,batches:x.fade.batches
    }]))
    return {n:52+i,switches,score,scores,a,b,delta,wins,samples:perf.times.length,classic:classic.median,observations,reverse:perf.reverse,check,inland}
  })
  scenes.push({key,name,shots,rows})
}
assert.equal(scenes.reduce((n,s)=>n+s.shots.length,0),32)
const page=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>PetitMaker · 逐景复核 R51–R${end}</title>
<style>
*{box-sizing:border-box}body{background:#0d211e;color:#e7f0eb;font:15px/1.6 system-ui,'PingFang SC',sans-serif;margin:auto;padding:24px clamp(12px,3vw,54px);max-width:1920px}
h1{font-size:clamp(24px,3vw,44px);margin:0;letter-spacing:-.04em}small,p{color:#b5ccc3}small{font-size:13px}h2{font-size:19px;margin:26px 0 8px}b,strong{color:#ffda9c}p{margin:4px 0 14px}
nav,header{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:12px 0}
button,select{border:1px solid #47625a;border-radius:6px;background:#193630;padding:7px 12px;color:inherit;font:inherit;cursor:pointer}
button[aria-pressed=true],tr.on{background:#ffda9c;color:#13241e;border-color:transparent}button:hover,button:focus-visible,select:focus-visible{outline:2px solid #8ed3b5}
#grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 15px}figure{margin:0}img{width:100%;display:block;border-radius:4px;background:#102521}figcaption{font-weight:650;margin-bottom:5px}
table{border-collapse:collapse;width:100%;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}th,td{padding:6px 12px;border-bottom:1px solid #36534a}th:first-child,td:first-child{text-align:left}
section{overflow:auto}summary{cursor:pointer;padding:4px 0}#reasons{margin:12px 0}details p{margin-left:1em}#angle{margin-right:auto}
@media(max-width:690px){#grid{grid-template-columns:1fr}body{padding-top:12px}button,select{font-size:14px;padding:6px 9px}td,th{padding:5px}}
#modes,#versions{display:flex;gap:4px;flex-wrap:wrap}#proof{color:#d1e6d0}
</style>
<small>PETITMAKER　 /　原始资产复核　 /　12 景 · 32 机位</small>
<h1>从 R51 到 R${end}</h1>
<p>原版与两轮高清采用同一份存档、机位和游戏时刻。玩家画面取自其他地图，仅用于观察材质、光照与构图。点击轮次查看对应的上一版。</p>
<nav id="tabs" aria-label="场景"></nav>
<header><select id="angle" aria-label="机位"></select><div id="versions"></div></header>
<div id="path" hidden><div id="modes"></div><small id="change"></small></div>
<div id="grid"></div><small id="source"></small>
<h2 id="heading"></h2>
<section><table><thead><tr><th>轮次</th><th>独立评分</th><th>Classic</th><th>上轮高清</th><th>本轮高清</th><th>中位耗时变化</th><th>本轮更快</th></tr></thead><tbody id="timing"></tbody></table></section>
<p>1280 × 720 完整档中景，Chromium SwiftShader 软件渲染。各行按最后一列的样本数取热帧中位毫秒数，负值代表耗时下降。只在同一行比较，不代表硬件 GPU 帧率。评分结合该景全部机位和转镜，缺测项不参与加权。目标为每景 95 分。</p>
<p id="repeat"></p><p id="proof"></p><div id="reasons"></div>
<small>R52–53 仍有本地重建部件。R54 起严格校验默认物件原网格与树木位置、色值。光照、风动和后处理会影响最终画面。此页使用预览图，逐轮报告另附转镜与每帧耗时。</small>
<script>
const scenes=${JSON.stringify(scenes).replaceAll('<','\\u003c')};
const el=id=>document.getElementById(id);
const labels={focus:'近景',side:'侧视',player:'玩家构图',medium:'中景'};
let mode=0,idx=9,angle=1,round=${end};
function button(target,label,selected,fn){
 const b=document.createElement('button');b.textContent=label;b.setAttribute('aria-pressed',selected);b.onclick=fn;target.append(b)
}
function show(){
 const scene=scenes[idx],shot=scene.shots[angle],review=scene.rows[round-52];
 el('tabs').replaceChildren();el('versions').replaceChildren();el('angle').replaceChildren();
 scenes.forEach((s,i)=>button(el('tabs'),s.key+' '+s.name,i===idx,()=>{idx=i;angle=Math.min(angle,s.shots.length-1);show()}));
 scene.shots.forEach((s,i)=>el('angle').add(new Option(labels[s.view],i,false,i===angle)));
 el('angle').onchange=e=>{angle=+e.target.value;show()};
 scene.rows.forEach(r=>button(el('versions'),'R'+r.n,r.n===round,()=>{round=r.n;show()}));
 el('path').hidden=round!==66;
 if(round===66){
  const proof=review.switches[shot.view];
  el('modes').replaceChildren();
  ['Classic 切高清','直接打开高清','修复后切高清'].forEach((name,i)=>button(el('modes'),name,i===mode,()=>{mode=i;show()}));
  el('change').textContent='原始 RGB 差异　两种打开方式 '+proof.switched+' 像素，最大通道差 '+proof.peak+'。直开与 R65 差 '+proof.previous+' 像素。修复后与直开差 '+shot.after+' 像素。评分和耗时取自修复前。';
 }
 el('grid').replaceChildren();
 const titles=['玩家实机 · 异图参考 '+shot.ref,'Classic · 原版','R'+(round-1)+' · 上一版','R'+round+' · 本轮'];
 if(round===67)titles[2]='R66c · 上一版';
 [0,1,round-50,round-49].forEach((j,i)=>{
  const f=document.createElement('figure'),cap=document.createElement('figcaption'),img=new Image();
  if(i===3&&round===66)titles[i]=['R66 · Classic 切高清','R66 · 直开高清','R66c · 时钟修复后切高清'][mode];
  cap.textContent=titles[i];img.src=i===2&&round===67?shot.fixed:i===3&&round===66?[shot.files[j],shot.direct,shot.fixed][mode]:shot.files[j];img.alt=scene.name+' '+labels[shot.view]+' '+titles[i];f.append(cap,img);el('grid').append(f)
 });
 el('source').textContent='高清渲染提交　'+(round===67?shot.patch:shot.ids[round-52]).slice(0,8)+'　→　'+shot.ids[round-51].slice(0,8);
 el('heading').textContent=scene.name+' · R'+round+'　'+review.score.toFixed(2)+' / 100';
 el('timing').replaceChildren();
 for(const r of scene.rows){
  const row=el('timing').insertRow();if(r.n===round)row.className='on';
  for(const value of ['R'+r.n,r.score.toFixed(2),r.classic.toFixed(1),r.a.toFixed(1),r.b.toFixed(1),(r.delta>0?'+':'')+r.delta.toFixed(1)+'%',r.wins+'/'+r.samples])row.insertCell().textContent=value;
 }
 const test=review.reverse;
 const check=review.check;
 el('proof').textContent=check?'原资产复核　中景 '+check.groups+' 组物件，材质绑定差异 '+check.changed+' 组。另在十级地形、沙地和边界色上读取照明前底色，'+check.dry.pixels+' 个点中 '+check.dry.changed+' 个偏离色表。这个测试不覆盖岸边混合与断面。':'';
 if(check?.banks){
   const {land,distinct}=check.banks;
   el('proof').textContent+='　追加检查中，断面与湿地有 '+land.changed+' / '+land.pixels+' 点偏色。切换边界和沙滩专色后有 '+distinct.changed+' / '+distinct.pixels+' 点可分辨。';
 }
 const control=review.inland[shot.view];
 if(check?.roads){
   const {solid,batches,errors,flags,changedTransforms}=check.roads;
   el('proof').textContent+='　中景道路层 '+batches+' 批，额外实体 '+solid+' 个三角形，异常 '+errors+' 项。物件实例矩阵差异 '+changedTransforms+' 组。'+(flags.length?'扩展检查差异字段 '+flags.join('、')+'。':'');
 }
 if(check?.programs){
   const {equalModels,equalRoads,changed,unobserved,clocks}=check.programs;
   el('proof').textContent+='　着色器颜色赋值行相同的物件有 '+equalModels+' 组，道路有 '+equalRoads+' 批，差异 '+changed+' 项，未观测 '+unobserved+' 项。道路云影时钟读数与场景时间相符 '+clocks.measured+' / '+clocks.total+' 批。';
 }
 if(control)el('proof').textContent+='　'+labels[shot.view]+'将 '+control.batches+' 批内陆地块切回完整岸线着色重绘，'+control.pixels+' 个像素中有 '+control.changed+' 个不同。最大通道差为 '+control.maxError+'。';
 if(round===66){
  const proof=review.switches[shot.view];
  el('proof').textContent+='　恢复 '+proof.batches+' 组目录物件的近镜淡出计算，差异 '+proof.fade+' 像素。R66 Classic 与 R51 Classic 差 '+proof.classic+' 像素。切换模式会使部分道路云影停在旧时刻，单项修复另见报告。';
 }
 el('repeat').textContent=test?'另批复测，反转进程启动与首对顺序。R'+(test.rounds[0]===66&&round>=67?'66c':test.rounds[0])+' 和 R'+test.rounds[1]+' 的中位耗时分别为 '+test.medians.map(n=>n.toFixed(1)).join('、')+' 毫秒。本轮 '+test.comparisons[0].wins+'/'+test.series[0].length+' 次更快。':'';
 el('reasons').replaceChildren();
 review.observations.forEach((o,i)=>{
  const d=document.createElement('details'),summary=document.createElement('summary'),p=document.createElement('p');
  summary.textContent=${JSON.stringify(reviews.at(-1).dims)}[i]+'　'+(review.scores[i]===null?'缺测':review.scores[i].toFixed(1)+' / 10');
  p.textContent=o;d.append(summary,p);el('reasons').append(d)
 })
}
show()
</script></html>`
const path=join(root,'PetitMaker-R51-R'+end+'.html')
writeFileSync(path,page)
console.log(path,scenes.length,Buffer.byteLength(page))
