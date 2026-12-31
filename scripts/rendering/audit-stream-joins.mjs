// node scripts/rendering/audit-stream-joins.mjs 84
// All coordinates are native pixels. The fifth input is always the actual release.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import sharp from 'sharp'

assert.equal(Number(process.argv[2]),84)
const root='artifacts/visual-regression/'
const dirs=['audit51','audit83','trials84/probes/falls','trials84/probes/fallsb','trials84/probes/fallsc','audit84']
const titles=['R51 原版','R83 完整档','A · 提前合拢','B · 仅共享边','C · 重排弧段','R84 正式版']
const revisions=[
  'e2a582f64681765fe6d34721b9de4ef37b0a43ae',
  'dea2e7566a4ccbe6ffc34cc2c87372715ba4dfde',
  '952322bb6582fe37a9c2438566dcf7bed0188640',
  'ef66134301b88087e0d35c377c7f0f69d944a249',
  '54581e02f398a0130313ecbedd7deb7e8d73f5c7'
]
const cases=[
  ['K-focus','lip','近景 · 上肩',[777,260,786,273],[752,241,812,291]],
  ['K-focus','line','近景 · 中段接缝',[782,275,783,285],[755,255,811,305]],
  ['K-focus','area','近景 · 中段扩围',[778,274,790,285],[740,244,836,316]],
  ['K-focus','foam','近景 · 入水白沫',[775,285,791,310],[747,263,823,325]],
  ['K-focus','upper','对照 · 上层水帘',[580,113,815,141],[550,79,889,167]],
  ['K-focus','bridge','对照 · 桥板',[607,586,765,638],[566,557,808,664]],
  ['K-medium','area','中景 · 右侧水帘',[840,315,851,329],[814,292,879,353]],
  ['K-side','area','侧视 · 右侧水帘',[920,330,935,349],[890,307,966,373]],
  // Extend the original shoulder probe through the two rows before the centre.
  ['K-focus','transition','近景 · 上肩至中段',[777,265,790,275],[757,250,809,292]]
]
const raw={width:1280,height:720,channels:3}
sharp.concurrency(1)
sharp.cache(false)

async function load(lens,i){
  const mode=i===0?'classic':'hq',stem=dirs[i]+'/'+lens+'-'+mode
  const meta=JSON.parse(readFileSync(root+stem+'.json','utf8'))
  assert.match(meta.sha,/^[0-9a-f]{40}$/,stem)
  revisions[i]??=meta.sha
  assert.deepEqual([meta.sha,meta.map+'-'+meta.view,meta.mode,meta.width,meta.height,meta.time,
    meta.lite,meta.profile.environment,meta.replacements],[revisions[i],lens,mode,1280,720,2,false,'day',[]],stem)
  const bytes=readFileSync(root+stem+'.png')
  const hash=createHash('sha256').update(bytes).digest('hex')
  const {data,info}=await sharp(bytes).removeAlpha().raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.width,info.height,info.channels],[raw.width,raw.height,3],stem)
  return {stem,meta,hash,data}
}

const round=v=>Math.round(1000*v)/1000
const luma=(buf,i)=>.299*buf[i]+.587*buf[i+1]+.114*buf[i+2]
function measure({stem,meta,hash,data},ref,[x,y,X,Y]){
  let changed=0,sum=0,max=-1,position
  const rows=[]
  for(let j=y;j<Y;j++){
    let total=0
    for(let i=x;i<X;i++){
      const k=3*(j*raw.width+i)
      if(data.readUIntBE(k,3)!==ref.readUIntBE(k,3))changed++
      // Include the right neighbour of the last sample even for a one-column box.
      const step=Math.abs(luma(data,k)-luma(data,k+3))
      if(step>max){max=step;position=[i,j]}
      total+=step
      sum+=step
    }
    rows.push(round(total/(X-x)))
  }
  return {stem,hash,sha:meta.sha,changed,mean:round(sum/((X-x)*(Y-y))),max:round(max),position,rows}
}

const rows=[],sections=[],failures=[]
for(const lens of new Set(cases.map(c=>c[0]))){
  const shots=[]
  for(const i of dirs.keys())shots.push(await load(lens,i))
  const ref=shots[1]
  for(const [i,shot] of shots.entries()){
    const fields=['matrix','projection','objects','trees','renderer']
    if(i)fields.push('profile')
    // Other R84 changes can alter draw batches, even with identical water.
    if(i>=2&&i<=4)fields.push('calls','triangles')
    for(const key of fields){
      assert.notEqual(ref.meta[key],undefined,key)
      assert.deepEqual(shot.meta[key],ref.meta[key],shot.stem+' '+key)
    }
  }
  for(const [id,[view,kind,label,box,crop]] of cases.entries()){
    if(view!==lens)continue
    const [x,y,X,Y]=box,[left,top,right,bottom]=crop,width=right-left,height=bottom-top
    assert(left<=x&&x<X&&X<right&&top<=y&&y<Y&&Y<=bottom)
    const frames=shots.map(shot=>measure(shot,ref.data,box))
    rows[id]={lens,kind,label,box,crop,frames}
    const control=kind==='upper'||kind==='bridge'
    if(control)for(const i of [2,3,4])if(frames[i].changed)failures.push(frames[i].stem+' '+label)
    const overlay='left:'+100*(x-left)/width+'%;top:'+100*(y-top)/height+'%;width:'+100*(X-x)/width+'%;height:'+100*(Y-y)/height+'%'
    let figures=''
    for(const [i,frame] of frames.entries()){
      const png=await sharp(shots[i].data,{raw}).extract({left,top,width,height}).png().toBuffer()
      figures+=`<figure><b>${titles[i]}</b>
        <div class="crop"><img width="${width}" height="${height}" alt="${label} · ${titles[i]}" src="data:image/png;base64,${png.toString('base64')}"><i style="${overlay}"></i></div>
        <figcaption>变化 ${frame.changed} / ${(X-x)*(Y-y)} 像素<br>均值 ${frame.mean.toFixed(3)} · 峰值 ${frame.max.toFixed(3)}<br>峰值左点 (${frame.position.join(', ')})</figcaption></figure>`
    }
    const scale=Math.max(.001,...frames.flatMap(f=>f.rows))
    const chart=frames[1].rows.map((_,j)=>'<tr><th scope="row">'+(y+j)+'</th>'+frames.map(f=>
      '<td style="--fill:'+100*f.rows[j]/scale+'%">'+f.rows[j].toFixed(3)+'</td>').join('')+'</tr>').join('')
    sections[id]=`<section id="s${id}"><h2>${label} <small>${lens}</small></h2>
      <p>统计范围 [${box.join(', ')}) · 裁图范围 [${crop.join(', ')})</p>
      <div class="scroll"><div class="grid">${figures}</div></div>
      <details${kind==='line'||kind==='transition'?' open':''}><summary>逐行平均阶差 · 条形以本组选区最大行均值为满宽</summary>
      <div class="scroll"><table class="bars"><thead><tr><th>图像行 y</th>${titles.map(t=>'<th>'+t+'</th>').join('')}</tr></thead>
      <tbody>${chart}</tbody></table></div></details></section>`
  }
}
const summary=rows.map(({label,frames},i)=>'<tr><th scope="row"><a href="#s'+i+'">'+label+'</a></th>'+
  frames.map(f=>'<td>'+f.mean.toFixed(3)+' / '+f.max.toFixed(3)+'</td>').join('')+'</tr>').join('')
const controls=rows.filter(row=>['upper','bridge'].includes(row.kind)).map(row=>
  row.label.split(' · ')[1]+' '+row.frames[5].changed+' 个像素').join('、')
const range=rows.find(row=>row.kind==='line').frames
writeFileSync(root+'trials84/effects.json',JSON.stringify({round:84,rows},null,2)+'\n')
writeFileSync('artifacts/PetitMaker-R84-effects.html',`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PetitMaker R84 · 溪谷栈桥水帘接缝</title>
<style>
body{margin:auto;padding:3vw;max-width:1500px;background:#f4f6f2;color:#183631;font:16px/1.55 system-ui;font-variant-numeric:tabular-nums}
h1{font-size:clamp(28px,4vw,46px);margin:.2em 0}h2{margin:0}p{max-width:82ch;margin:.5em 0 1em}
b,a,summary{color:#155f52}small,figcaption{font-size:14px;color:#49635d}
.scroll{overflow-x:auto}table{width:100%;min-width:850px;border-collapse:collapse;font-size:14px}
th,td{text-align:right;border-bottom:1px solid #c8d6ce;padding:.45em .8em;white-space:nowrap}
th:first-child{text-align:left}td:last-child{color:#08574a;font-weight:650}
section{margin:2em 0;padding-top:1.3em;border-top:1px solid #aec5ba;break-inside:avoid}
.grid{display:grid;grid-template-columns:repeat(6,minmax(210px,1fr));gap:1vw}
figure{margin:0;min-width:0}.crop{position:relative;margin:.6em 0}
img{display:block;width:100%;height:auto;image-rendering:pixelated}
i{position:absolute;outline:1px solid #fff5b1;box-shadow:0 0 0 2px #112f31ac;pointer-events:none}
#boxes:not(:checked)~section i{display:none}
label,summary{cursor:pointer}label{margin-left:.4em}details{margin-top:1em}
.bars{table-layout:fixed}.bars td{background:linear-gradient(90deg,#cde4d9 var(--fill),transparent var(--fill))}
</style></head><body>
<b>PETITMAKER · R84</b><h1>溪谷栈桥 · 水帘接缝</h1>
<p>近景中段沿 x = 782 与 783 比较十行。R83 的平均亮度阶差为 ${range[1].mean.toFixed(3)}，R84 为 ${range[5].mean.toFixed(3)}。正式版相对 R83 的对照区变化为${controls}。</p>
<p>六列均来自同存档、同机位的日间画面，场景时间为 2 秒。A 稿提前合拢两束水帘，B 稿仅调整共享边中段，C 稿只移动第 4 个采样点。最后一列独立读取正式版截图。</p>
<p>下表每格为平均阶差 / 峰值。点击选区查看原图局部。阶差取当前像素与右邻的亮度差绝对值，亮度为 0.299R + 0.587G + 0.114B。峰值并列时记录从上到下、从左到右的首个位置。</p>
<div class="scroll"><table><thead><tr><th>选区</th>${titles.map((t,i)=>'<th>'+t+'<br><small>'+revisions[i].slice(0,8)+'</small></th>').join('')}</tr></thead>
<tbody>${summary}</tbody></table></div>
<p>选区坐标以 1280 × 720 原图左上角为原点，右下边界不计入。最右列仍与框外右邻比较。变化数只统计框内 RGB 与 R83 有差异的像素。选区有重叠，不能相加。水花和反光也会形成峰值，请结合局部画面判断。</p>
<p>每幅局部图均以内嵌 PNG 保留原始像素，按列宽显示。窄屏可左右滑动。选区框可关闭，不会改动图像数据。</p>
<input type="checkbox" id="boxes" checked><label for="boxes">显示统计范围</label>
${sections.join('')}</body></html>`)
console.log(rows.length,'matched regions.',controls)
assert.equal(failures.length,0,'Changed trial controls: '+failures.join(', '))
