// Build a portable, offline gallery from the editor captures, never from stand-in images.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const last=Number(process.argv[2]), root=process.argv[3]||'artifacts'
assert(Number.isInteger(last) && last>32)
const path=(file)=>join(root,'visual-regression',file)
const scenes={
  E:['阶地住宅','P2','P2','P15','P2'],
  G:['果园步道','P10','P10','P18','P18'],
  H:['池畔聚落','P17','A','P6','P17'],
  F:['大型街区','P19','P16','P21','P19'],
  A:['河谷','A','A'],B:['庭院','B','B','R2'],C:['密林','C','P9'],D:['海岸','D','P12','D','D','P12'],
  I:['林间营地','C','P18','P17'], J:['花市广场','P15','B','P6'],
}
if(last>=46)Object.assign(scenes,{
  K:['溪谷栈桥','A','P17','P2'], L:['海滨花街','D','P15','P12'],
})
const first=last>=48?47:last>=46?45:last>=43?42:last>=41?40:32
if(first===32){delete scenes.I;delete scenes.J}
const title=first>=45?'十二景复拍':first>=40?'十景复拍':'八景复拍'
const rounds=Array.from({length:last-first},(_,i)=>last-i)
const pairs=rounds.map(n=>[n-1,n,String(n)])
if(last>first+1)pairs.splice(1,0,[first,last,'base'])
const data={},scores={}
for(const review of ['district-review','four-scene-review',...(first>=40?['outing-review']:[]),...(first>=45?['excursion-review']:[])]){
  let current
  for(const line of readFileSync('docs/rendering/'+review+'.md','utf8').split('\n')){
    if(line.startsWith('## '))current=line.match(/^## (?:field|R)(\d+)\b/)?.[1]
    const row=line.match(/^\| ([A-L])\b.*?\*\*(\d+\.\d+)\*\*/)
    if(current&&row)scores[current+row[1]]=row[2]
  }
}
const names={medium:'原中景',focus:'近景',side:'侧视',probe:'局部复测',player:'参考构图',house:'屋前',shore:'滩面',surf:'碎浪',pier:'栈桥'}
for (const [prev,n,id] of pairs) for(const [key,[name,...sources]] of Object.entries(scenes)){
  const core='ABCD'.includes(key), outing='IJKL'.includes(key), excursion='KL'.includes(key), dir=core?'field':excursion?'excursion':outing?'outing':'district'
  const views=core?['player','medium',...({B:['house'],D:['shore','surf','pier']}[key]||[])]:['medium','focus','side',...(prev>=35 && !outing?['probe']:[])]
  const pair=(view,ext)=>[prev,n].map(i=>dir+i+'/'+key+'-'+view+'-hq.'+ext)
  const clips=pair(core?'player':'focus','mp4')
  const side=[prev,n].map(i=>'district'+i+'/canal/F-side-hq.mp4')
  const canal=key==='F' && side.every(file=>existsSync(path(file)))
  const waterView=({K:'side',L:'medium',D:'pier'})[key]
  const fixedWater=[prev,n].map(i=>'waterline'+i+'/'+key+'-'+waterView+'-hq.mp4')
  const water=waterView&&fixedWater.every(file=>existsSync(path(file)))?fixedWater:null
  const wind=core?clips.map(file=>file.replace('.mp4','-wind.mp4')):canal?side:null
  if(canal){
    const tracks=side.map(file=>JSON.parse(readFileSync(path(file.replace('.mp4','-video.json')))))
    assert.deepEqual(tracks[0].frames,tracks[1].frames)
    assert.equal(tracks[0].frames.length,8)
    assert(tracks.every(t=>t.sweep===0))
  }
  for(const file of wind??[])assert(existsSync(path(file)),file)
  const shots=views.map((view,i)=>{
    const ref=sources[i]
    const player=(ref.length===1?'players/':'extra-refs/')+ref+'.png'
    let photos=pair(view,'png'), json=pair(view,'json')
    const hd=photos.map(file=>file.replace(/^district/,'hd'))
    // High resolution replays and the original scoring set must agree
    // about the view and the preset before either can stand in a pair.
    const full=!core && !outing && process.env.REVIEW_HD==='1' && hd.every(file=>existsSync(path(file))) && existsSync(path('hd32/'+key+'-medium-classic.json'))
    if(full) {
      const replay=hd.map(file=>file.replace(/\.png$/,'.json'))
      for(const [i,file] of replay.entries()){
        const a=JSON.parse(readFileSync(path(file))), b=JSON.parse(readFileSync(path(json[i])))
        assert(a.width===1920 && a.height===1080)
        for(const k of ['map','view','objects','matrix','projection','time','mode','profile'])
          assert.deepEqual(a[k],b[k],file+' '+k)
      }
      photos=hd
      json=replay
    }
    const title=names[view], code=({A:'P1',B:'P7',C:'P8',D:'P11'}[ref]||ref)
    for(const file of [player,...photos,...json,...clips])assert(existsSync(path(file)),file)
    const metrics=json.map(file=>JSON.parse(readFileSync(path(file))))
    for(const k of ['map','view','objects','matrix','projection','time','mode','width','height','profile'])
      assert.deepEqual(metrics[0][k],metrics[1][k],key+' '+k)
    const cost=metrics.map(m=>[m.calls,m.triangles])
    let classic
    if(i===0){
      const base=(core?'field16/':excursion?'excursion45/':outing?'outing41/':full?'hd32/':'extra32/')+key+'-'+view+'-classic'
      const stock=JSON.parse(readFileSync(path(base+'.json')))
      assert(existsSync(path(base+'.png')))
      for(const k of ['map','view','objects','matrix','projection','time','width','height'])
        assert.deepEqual(stock[k],metrics[1][k],'Classic '+key+' '+k)
      classic={photo:base+'.png',json:base+'.json',cost:[stock.calls,stock.triangles]}
    }
    return {title,code,player,photos,json,cost,classic,size:metrics[1].width+' × '+metrics[1].height}
  })
  data[id+key]={name,prev,n,shots,clips,wind,water,scores:[scores[prev+key],scores[n+key]],board:'district'+n+'/'+key+'-board.png',objects:JSON.parse(readFileSync(path(shots[0].json[1]))).objects}
}
// The timing pass runs separately from the scored stills on a fixed
// 720p canvas. Link to the actual sample arrays for every table entry.
function timingTable(){
 if(first<40)return ''
 const rows=Object.entries(scenes).map(([key,[name]])=>{
   const rounds=[32,...Array.from({length:last-first+1},(_,i)=>first+i)]
   const times=[]
   const columns=rounds.map(n=>{
     if('IJKL'.includes(key)&&n===32)return '<td>—</td>'
     const file=('KL'.includes(key)&&n===45?'exploreSpeed':'eight')+n+'/'+key+'-medium-hq.json'
     const record=JSON.parse(readFileSync(path(file)))
     assert.equal(record.times.length,5)
     assert.equal(record.width,1280)
     assert.equal(record.height,720)
     assert.equal(record.lite,false)
     assert(record.times.every(v=>Number.isFinite(v)&&v>0))
     const t=[...record.times].sort((a,b)=>a-b)[2]
     times[n]=t
     return '<td><a href="visual-regression/'+file+'">'+t.toFixed(1)+'</a></td>'
   })
   const delta=100*(times[last]/times[first]-1)
   return '<tr><th>'+name+'</th>'+columns.join('')+'<td>'+(delta>0?'+':'')+delta.toFixed(1)+'%</td></tr>'
 })
 return '<h2>完整档中景帧时</h2><small>单位为毫秒，越低越快。1280 × 720，SwiftShader 软件渲染，预热一次后测五帧，取中位数。点击数值可查看每帧记录。小幅波动受主机负载影响。</small>'+
  '<div class="scroll"><table><thead><tr><th>场景</th><th>R32</th>'+[first,...[...rounds].reverse()].map(n=>'<th>R'+n+'</th>').join('')+
  '<th>相对 R'+first+'</th></tr></thead><tbody>'+rows.join('')+'</tbody></table></div>'
}
function pairedTable(n,baseline=n-1,steady=false){
 const direct=baseline!==n-1
 const count=steady?12:6
 const dir=direct?(steady?'steady':'direct')+baseline+'-'+n+'/':'paired'+n+'/'
 if(direct&&!existsSync(path(dir)))return ''
 const rows=Object.entries(scenes).map(([key,[name]])=>{
   const file=dir+key+'.json'
   if(steady){
     const {medians}=JSON.parse(readFileSync(path('direct'+baseline+'-'+n+'/'+key+'.json')))
     if(medians[1]<=medians[0])return ''
   }
   const {rounds,series,medians,order,sha}=JSON.parse(readFileSync(path(file)))
   assert.deepEqual(rounds,[baseline,n])
   assert.equal(order.length,count*2)
   for(let j=0;j<count*2;j+=2){
     assert.deepEqual([...order.slice(j,j+2)].sort((a,b)=>a-b),rounds)
     if(j)assert.notEqual(order[j],order[j-2])
   }
   const ms=series.map((times,i)=>{
     const shot=(i?(direct?dir+'current/':'eight'+n+'/'):dir+'previous/')+key+'-medium-hq.json'
     const r=JSON.parse(readFileSync(path(shot)))
     assert(r.paired&&r.width===1280&&r.height===720&&!r.lite&&times.length===count)
     assert.deepEqual(times,r.times)
     assert.equal(sha[i],r.sha)
     const original=JSON.parse(readFileSync(path('eight'+rounds[i]+'/'+key+'-medium-hq.json')))
     for(const k of ['profile','time','mode','map','view','matrix','projection','renderer','objects','triangles','calls'])
       assert.deepEqual(original[k],r[k],key+' '+k)
     const sorted=times.slice().sort((a,b)=>a-b)
     assert.equal(medians[i],(sorted[count/2-1]+sorted[count/2])/2)
     return '<td><a href="visual-regression/'+shot+'">'+medians[i].toFixed(1)+'</a></td>'
   })
   const delta=(medians[1]/medians[0]-1)*100
   const wins=series[1].filter((v,i)=>v<series[0][i]).length
   return '<tr><th>'+name+'</th>'+ms.join('')+'<td>'+(delta>0?'+':'')+delta.toFixed(1)+'%</td><td><a href="visual-regression/'+file+'">'+wins+' / '+count+'</a></td></tr>'
 })
 return '<h2>R'+baseline+' 与 R'+n+ (steady?' 加长复测':' 完整档中景帧时')+'</h2><small>每轮在同机重跑两个版本。SwiftShader 软件渲染，1280 × 720。' + (steady?'对首尾六对中耗时上升的地图各预热四次，再交替测十二对。':'各预热一次，再交替先后顺序测六对。')+'点击中位数查看记录，点击胜场查看绘制顺序。小幅差异可能来自负载波动。</small>'+
   '<div class="scroll"><table><thead><tr><th>场景</th><th>R'+baseline+' 毫秒</th><th>R'+n+' 毫秒</th><th>耗时变化</th><th>新版更快</th></tr></thead><tbody>'+rows.join('')+'</tbody></table></div>'
}

function interleavedTable(round, adjacent=false){
 const dir=(adjacent?'adjacent':'interleaved')+round+'/'
 const keys=adjacent?'JL':round>=46?'DCE':round>=45?'ABCDEGHF':'ABCDEH'
 if(!existsSync(path(dir+keys[0]+'.json')))return ''
 const [baseline,previous]=adjacent?[round-2,round-1]:[32,first]
 const rows=[...keys].map(key=>{
   const file=dir+key+'.json'
   const {rounds,series,medians,order}=JSON.parse(readFileSync(path(file)))
   assert.deepEqual(rounds,[baseline,previous,round])
   assert.equal(order.length,27)
   for(const [i,samples] of series.entries()){
     assert.equal(samples.length,9)
     assert.equal(medians[i],[...samples].sort((a,b)=>a-b)[4])
     for(let n=0;n<3;n++)assert.equal(order.filter((r,j)=>j%3===n && r===rounds[i]).length,3)
   }
   return '<tr><th><a href="visual-regression/'+file+'">'+scenes[key][0]+'</a></th>'+
     medians.map(t=>'<td>'+t.toFixed(1)+'</td>').join('')+
     '<td>'+series[2].filter((t,j)=>t<series[0][j]).length+' / 9</td>'+
     '<td>'+series[2].filter((t,j)=>t<series[1][j]).length+' / 9</td></tr>'
 })
 return '<h2>R'+round+(adjacent?' 花市与花街补测':' 交错复测')+'</h2><small>三个版本各用独立的编辑器窗口，按轮次轮换绘制顺序。每版每景九次，表中为中位帧时（毫秒）。末两列统计同轮用时更短的次数。点击场景查看全部样本。</small>'+
  '<div class="scroll"><table><thead><tr><th>场景</th><th>R'+baseline+'</th><th>R'+previous+'</th><th>R'+round+'</th><th>优于 R'+baseline+'</th><th>优于 R'+previous+'</th></tr></thead><tbody>'+rows.join('')+'</tbody></table></div>'
}
const html=`<!doctype html><html lang="zh-CN"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PetitMaker · ${title}</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#112522;color:#eff6e9;font:16px/1.55 system-ui,sans-serif}
main{max-width:1680px;margin:auto;padding:24px 3vw 64px}header,nav,.controls,.meta,footer{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center}
header{justify-content:space-between}h1{font-size:clamp(24px,3.4vw,48px);letter-spacing:-.04em;margin:.3em 0}h2{font-size:22px;margin:24px 0 8px}p,small{color:#becfc7}
a{color:#f2d699;text-underline-offset:.26em}button,select{font:inherit;padding:.52em .94em;background:#203c36;border:1px solid #607769;border-radius:8px;color:inherit;cursor:pointer;max-width:100%}
[aria-pressed=true]{color:#172b23;background:#ffe2a5;border-color:#ffe2a5;font-weight:650}nav{margin:14px 0}
.grid,.movies{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2.2fr);gap:1.2rem;margin:16px 0}
.movies{grid-template-columns:repeat(2,minmax(0,1fr))}img,video{display:block;width:100%;border-radius:6px}
#source{object-fit:contain;max-height:400px}#stage{position:relative;touch-action:pan-y;cursor:ew-resize;user-select:none}
#stage img{aspect-ratio:16/9;pointer-events:none}#before{position:absolute;inset:0;clip-path:inset(0 50% 0 0)}
#edge{position:absolute;top:0;bottom:0;left:50%;width:2px;background:white;box-shadow:0 0 4px #14221c}
#edge:before{position:absolute;top:46%;left:-17px;content:'↔';width:36px;text-align:center;line-height:36px;background:white;color:#203c36;border-radius:50%}
#slider{width:100%;margin:10px 0;accent-color:#ffdc92}.meta{justify-content:space-between;margin:8px 0 14px;font-size:15px}
footer{gap:18px;border-top:1px solid #42675d;margin-top:34px;padding-top:18px}small{display:block;margin:8px 0}
.scroll{overflow-x:auto}table{width:100%;border-spacing:0;font-variant-numeric:tabular-nums}
td,th{text-align:center;white-space:nowrap;padding:6px;border-bottom:1px solid #34574e}
th:first-child{position:sticky;left:0;background:#112522}td button{background:none;border:1px solid transparent}
td button[aria-current=true]{border-color:#ffe2a5;color:#ffe2a5}
@media(max-width:780px){.grid,.movies{grid-template-columns:100%}#source{max-height:215px}button,select{font-size:14px}main{padding-top:12px}}
</style>
<main>
<header><h1>PetitMaker · ${title}</h1><a id="board">查看多机位对照图</a></header>
<nav>${Object.entries(scenes).map(([k,[name]])=>'<button data-scene="'+k+'">'+name+'</button>').join('')}</nav>
<div class="controls"><select id="round" aria-label="版本">${pairs.map(([prev,n,id])=>'<option value="'+id+'">R'+prev+' → R'+n+(id==='base'?' · 全程':'')+'</option>').join('')}</select><select id="view" aria-label="机位"></select><label id="toggle"><input type="checkbox" id="stock"> 左侧换为 Classic</label><small id="count"></small></div>
<div class="grid">
<section><div class="meta"><a id="ref">参考图</a></div><img id="source" alt="参考原图"><small>参考图来自不同存档。只比较相近物件、构图与材质。R2 为官方图，其余为玩家实拍。</small></section>
<section><div class="meta"><a id="older"></a><a id="newer"></a></div>
<div id="stage"><img id="after" alt="当前版"><img id="before" alt="上一版"><div id="edge"></div></div>
<input type="range" min="0" max="100" id="slider" value="50" aria-label="拖动比较前后版本">
<div class="meta"><a id="left"></a><a id="right"></a></div><small>同一存档、时钟、相机与投影。计数仅含主场景。点击上方版本查看原图，点击下方数字查看采集记录。</small></section></div>
<h2>同轨迹转镜</h2><div class="controls"><label id="water"><input type="checkbox" id="stillWater"> <span id="waterView"></span></label><label id="wind"><input type="checkbox" id="fixed"> <span id="motion">固定镜头看风动</span></label><button id="sync">从头同步播放</button><small id="hint"></small></div>
<div class="movies"><video controls playsinline muted></video><video controls playsinline muted></video></div>
<h2>逐景评分</h2><small>${first>=47?'十二景分别验收。R47 的溪谷栈桥、海滨花街仍为探索评分。':first>=45?'原十景分别验收，溪谷栈桥和海滨花街单独探索。':first>=42?'十景分别验收。':first>=40?'前八景各自验收。林间营地与花市广场单列探索。':''}选分数可查看该轮对照。评分只覆盖有参考依据的项目，不同场景的分母有差异。分值为独立智能体按量表评估，不能解释为像素相似度。</small>
<div class="scroll"><table><thead><tr><th>版本</th>${Object.values(scenes).map(([name])=>'<th>'+name+'</th>').join('')}</tr></thead>
<tbody>${[...rounds,first].map(n=>'<tr><th>R'+n+'</th>'+Object.keys(scenes).map(k=>'<td>'+(n===first?scores[n+k]:'<button data-score="'+n+k+'">'+(scores[n+k]??'待评')+'</button>')+'</td>').join('')+'</tr>').join('')}</tbody></table></div>
${last>=48?(last>48?pairedTable(last,47)+pairedTable(last,47,true):'')+rounds.map(n=>pairedTable(n)).join(''):timingTable()+interleavedTable(last)+(last===47?interleavedTable(47,true)+interleavedTable(46):'')}
<footer>${first>=45?'<a href="docs/rendering/twelve-scenes.md">十二景实测</a><a href="docs/rendering/excursion-review.md">溪谷与花街评分</a>':''}${first>=40?'<a href="docs/rendering/ten-scenes.md">十景实测</a><a href="docs/rendering/outing-review.md">营地与花市评分</a><a href="docs/rendering/catalog-r41.md">陶盆与门闩</a>'+(first>=42?'<a href="docs/rendering/catalog-r43.md">展台与陶器</a>':''):''}${existsSync(join(root,'PetitMaker-R'+last+'-quality.html'))?'<a href="PetitMaker-R'+last+'-quality.html">完整档与轻量档</a>':''}<a href="docs/rendering/eight-scenes.md">八景汇总与性能</a><a href="docs/rendering/district-review.md">扩展四景评分</a><a href="docs/rendering/four-scene-review.md">原四景复评</a><a href="docs/rendering/district-views.md">机位与参考</a><a href="docs/rendering/catalog-r33.md">模型试装</a><a href="docs/rendering/benchmarks.md">性能记录</a></footer>
</main>
<script>
const db=${JSON.stringify(data)},by=id=>document.getElementById(id),root='visual-regression/'
const movies=[...document.querySelectorAll('video')],buttons=[...document.querySelectorAll('[data-scene]')]
let scene='E'
function render(reset=true){
 const id=by('round').value,item=db[id+scene],{prev,n}=item
 by('water').hidden=!item.water
 by('waterView').textContent=({D:'码头定镜',K:'瀑布定镜',L:'海面定镜'})[scene]||''
 by('wind').hidden=!item.wind
 by('motion').textContent=scene==='F'?'固定侧面镜头看瀑口':'固定镜头看风动'
 const still=item.water && by('stillWater').checked
 const fixed=still || (item.wind && by('fixed').checked)
 const paths=still?item.water:fixed?item.wind:item.clips
 for(const cell of document.querySelectorAll('[data-score]'))cell.setAttribute('aria-current',String(cell.dataset.score===id+scene))
 buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.scene===scene)))
 if(reset){by('view').replaceChildren(...item.shots.map((v,i)=>new Option(v.title,i)))}
 const shot=item.shots[Number(by('view').value)]
 by('toggle').hidden=!shot.classic
 const classic=shot.classic&&by('stock').checked
 by('count').textContent='独立复评 '+item.scores.map(v=>v||'待评').join(' → ')+'  ·  '+item.objects.toLocaleString()+' 个场景对象 · HQ 完整档 · '+shot.size
 by('board').href=root+item.board
 by('board').textContent='查看 R'+(n-1)+' 与 R'+n+' 多机位对照图'
 by('ref').textContent=(shot.code==='R2'?'官网':'玩家实机')+' · '+shot.code+' 参考原图'
 by('ref').href=by('source').src=root+shot.player
 for(const i of [0,1]){
   const label=by(i?'newer':'older'),meter=by(i?'right':'left')
   const ref=!i&&classic?shot.classic:null
   label.textContent=ref?'左 · Classic':(i?'右 · R':'左 · R')+(i?n:prev)
   label.href=by(i?'after':'before').src=root+(ref?ref.photo:shot.photos[i])
   meter.href=root+(ref?ref.json:shot.json[i])
   const counts=ref?ref.cost:shot.cost[i]
   meter.textContent=counts[0]+' 次绘制 / '+counts[1].toLocaleString()+' 个三角形'
   if(movies[i].getAttribute('src')!==root+paths[i]){movies[i].pause();movies[i].src=root+paths[i]}
 }
 by('hint').textContent='HQ  R'+prev+' / R'+n+' · '+item.name+(fixed?' · 固定镜头 · 8 帧':'ABCD'.includes(scene)?' · 参考构图 · 12 帧':' · 近景 · 8 帧')+' · 每秒采样 4 帧，播放速度不代表实时帧率'
}
buttons.forEach(b=>b.onclick=()=>{scene=b.dataset.scene;render()})
by('fixed').onchange=()=>{by('stillWater').checked=false;render(false)}
by('stillWater').onchange=()=>{by('fixed').checked=false;render(false)}
for(const cell of document.querySelectorAll('[data-score]'))cell.onclick=()=>{
 const code=cell.dataset.score
 by('round').value=code.slice(0,-1)
 scene=code.slice(-1)
 by('stock').checked=false
 render()
 by('round').focus()
 window.scrollTo(0,0)
}
by('stock').onchange=()=>render(false)
by('view').onchange=()=>render(false)
by('round').onchange=()=>{
 const prev=by('view').selectedIndex
 render()
 if(prev>0&&prev<by('view').options.length){by('view').selectedIndex=prev;render(false)}
}
by('sync').onclick=()=>{for(const m of movies){m.currentTime=0;m.play()}}
function split(){const f=Number(by('slider').value);by('before').style.clipPath='inset(0 '+(100-f)+'% 0 0)';by('edge').style.left=f+'%'}
by('slider').oninput=split
function drag(e){const box=by('stage').getBoundingClientRect();by('slider').value=100*(e.clientX-box.left)/box.width;split()}
by('stage').onpointerdown=e=>{by('stage').setPointerCapture(e.pointerId);drag(e)}
by('stage').onpointermove=e=>{if(by('stage').hasPointerCapture(e.pointerId))drag(e)}
render()
</script></html>`
writeFileSync(join(root,'district.html'),html)
