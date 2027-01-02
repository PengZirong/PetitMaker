// node scripts/rendering/audit-motion-page.mjs <verified-json> <output.html>
// Input comes from checkMotion86 or the portable review verifier's study field.
// Smoke test: node --check scripts/rendering/audit-motion-page.mjs
// Generate both a standalone trial and a combined report. Open #trial-G-bytes
// offline, verify 342,876 -> 106,896 in the ten-frame table, then switch study
// with the arrow keys. The scene and unit must stay selected.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'

const [input,output]=process.argv.slice(2)
assert(input&&output&&resolve(input)!==resolve(output),'Expected two different paths for verified JSON and output HTML')
const data=JSON.parse(readFileSync(input,'utf8'))
const {trial,release}=data.study??{trial:data}
const round=data.round??86
assert([86,87,88,89,90,91,92].includes(round))
assert(trial||release)
if(round>=87)assert(release&&!trial)
const names={A:'河谷',B:'庭院',C:'密林',D:'海岸',E:'阶地住宅',F:'大型街区',G:'果园步道',H:'池畔聚落',I:'林间营地',J:'花市广场',K:'溪谷栈桥',L:'海滨花街'}
const keys=Object.keys(names)
const add=xs=>xs.reduce((n,x)=>n+x,0)
const positive=x=>Number.isFinite(x)&&x>0
const count=x=>Number.isSafeInteger(x)&&x>=0
function equalSum(value,parts){
  assert(Number.isFinite(value)&&Math.abs(value-add(parts))<1e-5,'Inconsistent motion totals')
}
function validate(batch){
  const {pan,totals}=batch
  assert.deepEqual(pan.map(s=>s.key).sort(),keys)
  assert.equal(totals.length,2)
  const reverse=batch.reverseWins!=null
  for(const s of pan){
    assert.equal(s.summary.length,2)
    assert.equal(s.repeat!=null,reverse)
    assert(count(s.mismatched)&&s.mismatched<=8)
    for(const [fixed,n] of [[s.fixed,8],[s.repeat,12]]){
      if(!fixed&&n===12)continue
      assert(positive(fixed.classic)&&count(fixed.wins)&&fixed.wins<=n)
      assert(fixed.medians.length===2&&fixed.medians.every(positive))
    }
    for(const r of s.summary){
      assert(positive(r.median)&&r.settle.length===2)
      for(const step of [r,r.first,r.continuous,...r.settle,r.total]){
        assert(positive(step.ms)&&count(step.bytes)&&count(step.writes))
      }
      for(const k of ['ms','bytes','writes']){
        equalSum(r[k],[r.first[k],r.continuous[k]])
        equalSum(r.total[k],[r[k],r.settle[0][k],r.settle[1][k]])
      }
    }
  }
  for(const [i,t] of totals.entries()){
    equalSum(t.fixed,pan.map(s=>s.fixed.medians[i]))
    if(reverse)equalSum(t.reverse,pan.map(s=>s.repeat.medians[i]))
    equalSum(t.median,pan.map(s=>s.summary[i].median))
    for(const k of ['ms','bytes','writes'])equalSum(t.total[k],pan.map(s=>s.summary[i].total[k]))
  }
  assert.equal(batch.fixedWins,add(pan.map(s=>s.fixed.wins)))
  if(reverse)assert.equal(batch.reverseWins,add(pan.map(s=>s.repeat.wins)))
  assert.equal(batch.mismatched,add(pan.map(s=>s.mismatched)))
  assert.deepEqual([batch.fixedSamples,batch.movingSamples,batch.settleSamples],[reverse?720:288,192,48])
}
if(trial)validate(trial)
if(release)validate(release)

// This function runs entirely in the generated document. Use only validated
// numbers, scene keys and the fixed labels above when constructing markup.
function interactive({trial,release,names,round}){
  const byId=id=>document.getElementById(id)
  const versions=['R'+(round-1),'R'+round],keys=Object.keys(names)
  const units={ms:'毫秒',bytes:'字节',writes:'次'}
  const modes=trial&&release?{trial,release}:release?{release}:{trial}
  const modeNames={trial:'地形试验',release:'正式版'}
  const decimals=new Intl.NumberFormat('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})
  const integers=new Intl.NumberFormat('zh-CN')
  const format=(n,unit='ms')=>unit==='ms'?decimals.format(n):integers.format(n)
  const value=(n,unit='ms')=>format(n,unit)+' '+units[unit]
  const delta=([a,b])=>{
    if(a===b)return '0.00%'
    if(!a)return '新增'
    const pct=Math.abs((b/a-1)*100)
    return (b>a?'+':'−')+(pct<.005?'&lt;0.01':decimals.format(pct))+'%'
  }
  const difference=values=>'<strong class="change '+(values[0]===values[1]?'same':values[0]>values[1]?'down':'up')+'">'+delta(values)+'</strong>'
  const states={mode:release?'release':'trial',scene:'A',unit:'ms'}
  function fromHash(){
    const match=/^#(trial|release)-([A-L])-(ms|bytes|writes)$/.exec(location.hash)
    if(match&&modes[match[1]])[states.mode,states.scene,states.unit]=match.slice(1)
  }
  fromHash()
  const groups={mode:Object.keys(modes),scene:keys,unit:Object.keys(units)}
  function mark(){
    for(const id of Object.keys(groups)){
      for(const button of byId(id).querySelectorAll('button')){
        const active=button.dataset.value===states[id]
        button.setAttribute('aria-pressed',String(active))
        button.tabIndex=active?0:-1
      }
    }
  }
  function select(id,v){
    if(states[id]===v)return
    states[id]=v
    const hash='#'+states.mode+'-'+states.scene+'-'+states.unit
    try{history.replaceState(null,'',hash)}catch{location.hash=hash}
    render(id)
  }
  for(const [id,values] of Object.entries(groups)){
    const group=byId(id)
    group.addEventListener('click',event=>{
      const button=event.target.closest('button')
      if(button)select(id,button.dataset.value)
    })
    group.addEventListener('keydown',event=>{
      if(event.altKey||event.ctrlKey||event.metaKey)return
      const index=values.indexOf(states[id])
      const row=id==='scene'?Math.max(1,Math.round((group.clientWidth+8)/(group.firstElementChild.offsetWidth+8))):1
      const target={ArrowRight:index+1,ArrowLeft:index-1,ArrowDown:index+row,ArrowUp:index-row,Home:0,End:values.length-1}[event.key]
      if(target===undefined)return
      event.preventDefault()
      const next=(target+values.length)%values.length
      select(id,values[next])
      group.children[next].focus()
    })
  }
  function buttons(id,items){
    byId(id).innerHTML=groups[id].map(key=>'<button type="button" data-value="'+key+'">'+items(key)+'</button>').join('')
  }
  buttons('mode',key=>modeNames[key])
  if(!release||!trial)byId('mode').hidden=true
  buttons('unit',key=>({ms:'耗时',bytes:'索引字节',writes:'写入次数'})[key])
  buttons('scene',key=>'<span><b>'+key+'</b>'+names[key]+'</span><small id="diff-'+key+'"></small>')
  function advance(n){
    const key=keys[(keys.indexOf(states.scene)+n+keys.length)%keys.length]
    select('scene',key)
  }
  byId('previous').onclick=()=>advance(-1)
  byId('next').onclick=()=>advance(1)
  function card(title,values,unit='ms',note=''){
    return '<article><h3>'+title+'</h3>'+difference(values)+
      '<dl>'+values.map((n,i)=>'<div><dt>'+versions[i]+'</dt><dd>'+value(n,unit)+'</dd></div>').join('')+'</dl>'+
      (note?'<p>'+note+'</p>':'')+'</article>'
  }
  function overview(batch){
    const {totals,pan,fixedSamples,movingSamples,settleSamples}=batch
    byId('batch').textContent=round>=88
      ?'原始存档在固定光照下沿同一路线往返两格，分别核对两版的相机、索引更新、提交和读回时间。'
      :round===87
      ?'短距离横移试用更宽的地形索引范围，返回原机位时复用上一次裁剪结果。表中仅列两版正式渲染的交错实测。'
      :states.mode==='trial'
      ?'地形试验单独调整了地形索引的更新时间。移动时保留完整索引，停稳后再筛选。'
      :'正式版与 R85 在同批次交错实测。切换到地形试验可查看单项改动，两批耗时各自比较。'
    byId('overview').innerHTML=card('固定首测 · 中位数之和',totals.map(r=>r.fixed))+
      (batch.reverseWins==null?'':card('反向复测 · 中位数之和',totals.map(r=>r.reverse)))+
      card('横移八步 · 中位数之和',totals.map(r=>r.median))+
      card('十帧耗时之和',totals.map(r=>r.total.ms))+
      card('十帧索引上传之和',totals.map(r=>r.total.bytes),'bytes')
    byId('counts').textContent='每景十帧合计包含八步横移和两帧停稳，总览再将十二景相加。固定读回 '+fixedSamples+' 次（含 Classic），横移 '+movingSamples+' 次，停稳 '+settleSamples+' 次。两版在 96 对横移帧中有 '+batch.mismatched+' 对 RGBA 摘要不同。'
    for(const s of pan)byId('diff-'+s.key).innerHTML=difference(s.summary.map(r=>r.total.ms))
  }
  function detail(s){
    byId('scope').textContent=versions[1]+'　'+modeNames[states.mode]
    byId('name').textContent=s.key+'　'+names[s.key]
    byId('identical').textContent='横移画面摘要相同 '+(8-s.mismatched)+'/8'
    const staticCard=(title,r,n)=>card(title,r.medians,'ms',versions[1]+' 耗时较短 '+r.wins+'/'+n+' 对<br>Classic 中位 '+value(r.classic))
    byId('sceneMetrics').innerHTML=staticCard('固定首测 · 中位耗时',s.fixed,8)+
      (s.repeat?staticCard('反向复测 · 中位耗时',s.repeat,12):'')+
      card('横移八步 · 中位耗时',s.summary.map(r=>r.median),'ms','四步向前，四步返回<br>不含停稳后的两帧')
    byId('order').textContent=s.repeat?'反向复测调换两个进程的启动顺序和第一对的绘制顺序。':'本批没有反向复测。'
    const records=[
      ['起步',r=>r.first],['连续七步',r=>r.continuous],['横移八步',r=>r],
      ['停稳第 1 帧',r=>r.settle[0]],['停稳第 2 帧',r=>r.settle[1]],['十帧合计',r=>r.total],
    ]
    byId('rows').innerHTML=records.map(([label,get])=>s.summary.map((r,i)=>{
      const m=get(r)
      return '<tr>'+(i?'':'<th rowspan="2" scope="rowgroup">'+label+'</th>')+'<th scope="row">'+versions[i]+'</th><td>'+format(m.ms)+'</td><td>'+format(m.bytes,'bytes')+'</td><td>'+format(m.writes,'writes')+'</td></tr>'
    }).join('')).join('')
  }
  function chart(s,unit){
    const phases=[
      ['起步','第 1 步',r=>r.first],
      ['连续横移','第 2 至 8 步合计',r=>r.continuous],
      ['停稳首帧','第 9 帧',r=>r.settle[0]],
      ['停稳次帧','第 10 帧',r=>r.settle[1]],
    ].map(([label,note,get])=>({label,note,values:s.summary.map(r=>get(r)[unit])}))
    const max=Math.max(1,...phases.flatMap(p=>p.values))
    byId('axis').textContent='同一量尺，最长条为 '+value(max,unit)+'。连续横移一行合计七帧。'
    byId('chart').innerHTML=phases.map(p=>'<div class="phase"><div class="phaseLabel"><b>'+p.label+'</b><small>'+p.note+'</small></div>'+
      '<div class="bars">'+p.values.map((n,i)=>'<div><span>'+versions[i]+'</span><div class="track" aria-hidden="true"><i style="width:'+(100*n/max)+'%"></i></div><b>'+format(n,unit)+'</b></div>').join('')+'</div>'+difference(p.values)+'</div>').join('')
    byId('sums').innerHTML=[
      ['横移八步合计',s.summary.map(r=>r[unit])],
      ['含停稳的十帧合计',s.summary.map(r=>r.total[unit])],
    ].map(([label,v])=>'<div><b>'+label+'</b>'+difference(v)+'<span>'+versions[0]+'　'+value(v[0],unit)+'</span><span>'+versions[1]+'　'+value(v[1],unit)+'</span></div>').join('')
  }
  function render(changed='mode'){
    const batch=modes[states.mode],s=batch.pan.find(r=>r.key===states.scene)
    mark()
    if(changed==='mode')overview(batch)
    if(changed!=='unit')detail(s)
    chart(s,states.unit)
    byId('status').textContent=modeNames[states.mode]+'，'+names[s.key]+'，'+units[states.unit]+'。十帧合计 '+versions[0]+' '+value(s.summary[0].total[states.unit],states.unit)+'，'+versions[1]+' '+value(s.summary[1].total[states.unit],states.unit)
  }
  window.addEventListener('hashchange',()=>{fromHash();render()})
  render()
}

const payload=JSON.stringify({trial,release,names,round}).replaceAll('<','\\u003c')
writeFileSync(output,`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>横移与停稳实测 · PetitMaker R${round}</title>
<style>
:root{--ink:#183f35;--quiet:#53695f;--paper:#faf6eb;--line:#dcdccd;--green:#146652;--amber:#9f4e22;--white:#fffdf6}
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.58 system-ui,"PingFang SC","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
main,header>div,footer{width:min(1160px,92%);margin:auto}
button{background:none;color:inherit;cursor:pointer;font:inherit;border:0;min-height:44px;touch-action:manipulation}
button:focus-visible,summary:focus-visible{outline:3px solid #c17630;outline-offset:3px}
button:hover{background:#eee9db}
button[aria-pressed=true]{color:#fffdf6;background:var(--ink);border-color:var(--ink)}
h1,h2,h3,p,dl,dd{margin:0}
h1,h2{font-family:"Songti SC","Noto Serif CJK SC","Source Han Serif SC",serif;letter-spacing:.02em}
h1{font-size:clamp(2rem,4.6vw,3.65rem);line-height:1.22;margin:16px 0}
h2{font-size:clamp(1.3rem,2.4vw,1.68rem);line-height:1.4}
h3{font-size:.88rem;font-weight:600}
header{background:var(--ink);color:var(--paper);overflow:hidden}
header>div{position:relative;padding:32px 0 35px}
header .series{font-size:13px;color:#eed2a3;letter-spacing:.17em;text-transform:uppercase;font-weight:700}
header p{color:#dae4d4}
header svg{position:absolute;right:0;bottom:0;width:48%;height:100%;pointer-events:none}
header p,h1{position:relative}
.study,.heading,.pick,.arrows,.tabs{display:flex;align-items:center;gap:12px}
.study{margin:24px 0;gap:20px}
.heading,.pick{justify-content:space-between;flex-wrap:wrap}
.heading{margin:0 0 14px}
.heading p,.study p,.note,details p,footer,article p{color:var(--quiet);font-size:.86rem}
.note{margin-top:12px}
.tabs,.arrows{background:var(--white);border:1px solid var(--line);border-radius:13px;padding:4px;gap:3px;flex:none}
.tabs button,.arrows button{font-weight:600;border-radius:9px;padding:8px 16px;font-size:.91rem}
.arrows button{width:46px;font-size:19px;padding:0}
.panel{padding:25px 0;border-top:1px solid var(--line)}
.metric{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(min(171px,100%),1fr))}
article,.sums>div{background:var(--white);border:1px solid var(--line);border-radius:14px;padding:17px}
.change{font-weight:700;letter-spacing:-.01em;white-space:nowrap}
article>.change{display:block;font-size:clamp(1.54rem,3vw,2.1rem);margin:4px 0 10px;line-height:1.34}
.down{color:var(--green)}
.up{color:var(--amber)}
.same{color:var(--quiet)}
dl>div{display:flex;justify-content:space-between;gap:4px;font-size:.86rem}
dt,small{color:var(--quiet)}
dd{text-align:right}
article p{border-top:1px solid var(--line);padding-top:9px;margin-top:10px}
#scene{display:grid;gap:8px;grid-template-columns:repeat(6,minmax(0,1fr))}
#scene button{border:1px solid var(--line);border-radius:12px;padding:11px 12px;display:grid;text-align:left;gap:5px;font-weight:600}
#scene button[aria-pressed=false]:not(:hover){background:var(--white)}
#scene b{font-size:.8rem;margin-right:8px;font-weight:700;color:var(--amber)}
#scene small{font-size:1rem}
#scene button[aria-pressed=true] b,#scene button[aria-pressed=true] .change{color:#f5d7a3}
#scope{margin:24px 0 5px;letter-spacing:.08em;font-size:.82rem;color:var(--amber);font-weight:700}
.pick{margin:0 0 14px;scroll-margin-top:16px}
.pick>div:first-child{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center}
#identical{font-size:.8rem;border-radius:20px;background:#e6ebde;padding:5px 12px}
.graph{border:1px solid var(--line);border-radius:18px;background:var(--white);padding:clamp(14px,3vw,28px);margin:25px 0}
.graph .heading{margin-bottom:8px}
.phase{display:grid;grid-template-columns:138px 1fr 86px;align-items:center;gap:16px;padding:17px 0;border-top:1px solid var(--line)}
#chart{margin-top:18px}
.phaseLabel small{display:block;margin-top:3px}
.phase>.change{text-align:right}
.bars>div{display:grid;grid-template-columns:33px 1fr 98px;align-items:center;gap:12px;font-size:.88rem}
.bars b{text-align:right;font-weight:600}
.bars>div+div{margin-top:5px}
.track{height:12px;border-radius:4px;overflow:hidden;background:#f0eee3}
.track i{display:block;height:100%;background:#ba7945;border-radius:4px}
.bars>div+div i{background:var(--green)}
.sums{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.sums>div{display:grid;grid-template-columns:1fr auto;gap:5px 10px;background:var(--paper)}
.sums>div:last-child{background:#eaf0e5}
.sums span{font-size:.88rem}
.sums span:last-child{text-align:right}
.sums .change{text-align:right}
details{margin-top:20px}
summary{cursor:pointer;font-weight:600;min-height:44px;line-height:44px}
table{width:100%;border-collapse:collapse;background:var(--white);font-size:.9rem}
th,td{text-align:right;padding:8px 5px;border-bottom:1px solid var(--line)}
th[scope=rowgroup],th[scope=col]:first-child{text-align:left}
tbody tr:nth-child(4n-3),tbody tr:nth-child(4n-2){background:var(--paper)}
.method{display:grid;grid-template-columns:repeat(2,1fr);gap:18px 32px;margin:16px 0}
.method p{font-size:.9rem;color:var(--quiet);margin-top:5px}
footer{padding:18px 0 32px;border-top:1px solid var(--line)}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@media(max-width:980px){
 #scene{grid-template-columns:repeat(4,minmax(0,1fr))}
 .sums span{grid-column:1/-1}
 .sums span:last-child{text-align:left}
 .metric{grid-template-columns:repeat(2,minmax(0,1fr))}
 .metric>article:last-child:nth-child(odd){grid-column:1/-1}
 #sceneMetrics{grid-template-columns:repeat(auto-fit,minmax(190px,1fr))}
}
@media(max-width:700px){
 header>div{padding:25px 0}
 header svg{width:62%;opacity:.32;right:-16%}
 header p{font-size:.83rem}
 .study{flex-wrap:wrap;gap:8px;margin:14px 0}
 .panel{padding:18px 0}
 .tabs button{padding:6px 12px}
 #scene{grid-template-columns:repeat(3,minmax(0,1fr))}
 #scene button{padding:8px;font-size:.84rem;gap:3px}
 #scene b{margin-right:5px}
 #scene small{font-size:.92rem}
 .phase{grid-template-columns:1fr auto;gap:9px}
 .phaseLabel small{display:inline;margin-left:8px}
 .bars{grid-column:1/-1;grid-row:2}
 .bars>div{grid-template-columns:30px 1fr 82px;gap:6px;font-size:.81rem}
 .method,.sums{grid-template-columns:1fr}
 #sceneMetrics{grid-template-columns:repeat(2,minmax(0,1fr))}
 .pick>div:first-child{display:block}
 #identical{display:inline-block;margin-top:4px}
 dl>div{font-size:.8rem}
 article{padding:12px}
 article p{font-size:.8rem}
 h3{font-size:.83rem}
 table{font-size:.77rem}
 th,td{padding:8px 3px}
}
@media(max-width:470px){
 #scene button{padding:8px 6px;text-align:center}
 #scene b{display:block;margin-right:0;font-size:.74rem}
 .metric{gap:7px}
 article{padding:10px}
 article>.change{font-size:1.32rem}
 dl>div{display:block;margin-top:4px;line-height:1.43}
 dd{text-align:left}
 .graph{padding:12px}
 .pick{gap:4px}
 .pick h2{font-size:1.2rem}
 .tabs button{padding:6px 9px}
 th,td{font-size:.7rem;padding:8px 2px}
 th[scope=rowgroup]{max-width:4.3em}
}
@media(max-width:350px){
 #scene{grid-template-columns:repeat(2,minmax(0,1fr))}
 .tabs button{font-size:.83rem}
 .arrows button{width:42px}
 .sums>div{padding:10px;font-size:.84rem}
}
@media print{
 header,.graph,article{background:white;color:var(--ink)}
 header p,header .series{color:var(--ink)}
 header svg,.arrows,.tabs,#choose,footer{display:none}
 .metric{grid-template-columns:repeat(3,1fr)}
 .phase,.metric,table{break-inside:avoid}
 .bars,.sums{print-color-adjust:exact}
}
</style></head>
<body>
<header><div>
<svg viewBox="0 0 540 225" aria-hidden="true" preserveAspectRatio="xMaxYMax meet">
<circle cx="402" cy="64" r="33" fill="#e3af72"/>
<path d="M28 156L155 62L201 98L270 36L414 151L497 87L540 112V225H28Z" fill="#356355"/>
<path d="M0 181L159 105L224 138L341 86L483 162L540 141V225H0Z" fill="#62856b"/>
<path d="M115 225Q218 123 318 157T540 123V225Z" fill="#315948"/>
<g stroke="#f5d7a3" fill="none" stroke-width="1.7">
<path d="M138 164H458M453 159L458 164L453 169M458 183H138M143 178L138 183L143 188"/>
<path d="M138 155V192M218 161V186M298 161V186M378 161V186M458 155V192" stroke-dasharray="3 3"/>
</g>
<g fill="#fae8bc"><circle cx="138" cy="164" r="4"/><circle cx="218" cy="164" r="4"/><circle cx="298" cy="164" r="4"/><circle cx="378" cy="164" r="4"/><circle cx="458" cy="164" r="4"/></g>
</svg>
<p class="series">PetitMaker　 /　 R${round-1} → R${round}</p>
<h1>横移与停稳实测</h1>
<p>完整档　·　1280 × 720　·　Chromium SwiftShader</p>
</div></header>
<main>
<noscript>请启用 JavaScript 后打开本地报告。全部数据已内嵌，无需联网。</noscript>
<div class="study"><div class="tabs" id="mode" role="group" aria-label="选择测试批次"></div><p id="batch"></p></div>
<section class="panel" aria-labelledby="globalTitle">
<div class="heading"><h2 id="globalTitle">十二景总览</h2><p>变化相对 R${round-1} 计算。负值表示耗时或上传量减少。</p></div>
<div class="metric" id="overview"></div>
<p class="note" id="counts"></p>
</section>
<section class="panel" aria-labelledby="chooseTitle">
<div id="choose">
<div class="heading"><h2 id="chooseTitle">选择场景</h2><p>各景下方显示八步横移和两帧停稳的总耗时变化。</p></div>
<div id="scene" role="group" aria-labelledby="chooseTitle"></div>
</div>
<p id="scope"></p>
<div class="pick">
<div><h2 id="name"></h2><span id="identical"></span></div>
<div class="arrows"><button type="button" id="previous" aria-label="上一景">←</button><button type="button" id="next" aria-label="下一景">→</button></div>
</div>
<div class="metric" id="sceneMetrics"></div>
<p class="note" id="order"></p>
<div class="graph">
<div class="heading"><h2>分阶段对比</h2><div class="tabs" id="unit" role="group" aria-label="选择指标"></div></div>
<p class="note" id="axis"></p>
<div id="chart"></div>
<div class="sums" id="sums"></div>
<details>
<summary>查看各阶段数值</summary>
<table><caption class="sr">两版各阶段的耗时、索引上传字节和写入次数</caption>
<thead><tr><th scope="col">阶段</th><th scope="col">版本</th><th scope="col">毫秒</th><th scope="col">索引字节</th><th scope="col">次数</th></tr></thead>
<tbody id="rows"></tbody></table>
<p class="note">横移八步已经包含起步和连续七步。加上停稳两帧，便是十帧合计。</p>
</details>
</div>
</section>
<section class="panel" aria-labelledby="methodTitle"><h2 id="methodTitle">读数说明</h2>
<div class="method">
<div><h3>相机与时间</h3><p>中景固定时钟为 2 秒。相机和目标沿世界横轴每次平移四分之一格，四步后原路返回。回到原点后保持相机静止，再测两帧。每景只记录一轮往返。</p></div>
<div><h3>固定机位</h3><p>两版交替提交，首测每景 8 对。若有反向复测，每景另测 12 对。Classic 在 R${round-1} 进程中另测相同帧数。中位数之和按十二景分别求中位数再相加，耗时较长的场景影响更大。</p></div>
<div><h3>上传与画面</h3><p>只统计 WebGL 索引缓冲区的部分更新。首个停稳帧的写入计入十帧合计。若基线为零且本版有写入，则显示“新增”。RGBA 摘要只检验同机位像素是否一致，不衡量画质优劣。</p></div>
<div><h3>实测范围</h3><p>计时从发起绘制到同步读回一个像素，另行读取整张画面并计算摘要。软件渲染的结果不能推算独立显卡的帧率。百分比根据未舍入的读数计算，上传量下降也可能伴随耗时上升。</p></div>
</div></section>
<div class="sr" id="status" role="status" aria-live="polite"></div>
</main>
<footer>PetitMaker　·　键盘可用方向键切换选项，Home 和 End 跳至首尾。地址栏保留所选批次、场景和指标。</footer>
<script>(${interactive.toString()})(${payload})</script>
</body></html>
`)
