// Run from the repository root. --round=78..99 compares the prior HQ
// round and R51 Classic with that round. --native[=ROOT] adds real 1080p
// captures. --trial exercises only the archived R78 F-medium experiment.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'

sharp.concurrency(1)
sharp.cache(false)
const root='artifacts/visual-regression'
const args=process.argv.slice(2)
const trial=args.includes('--trial')
const native=args.find(x=>x==='--native'||x.startsWith('--native='))
const selection=args.find(x=>x.startsWith('--round='))
assert(args.length===Number(trial)+Number(!!native)+Number(!!selection),'use [--round=78..99] [--native[=ROOT]] or --trial')
const current=selection?selection.slice('--round='.length):'78'
assert(/^\d{2}$/.test(current)&&Number(current)>=78,'--round must be 78 through 99')
assert(!trial||(current==='78'&&!native),'--trial requires R78 at 720p')
assert(native!=='--native=','provide a capture root or use --native')
const previous=Number(current)-1
const currentClassic='classic'+current,currentHQ='hq'+current,previousHQ='hq'+previous
const out=join(root,'trials'+current), page='artifacts/PetitMaker-R'+current+'-blades.html'
const lenses=trial?['F-medium']:[...'ABCDEFGHIJKL'].flatMap(map=>
  (map<'E'?['medium','player']:['focus','medium','side']).map(v=>map+'-'+v))
const hash=data=>createHash('sha256').update(data).digest('hex')
const read=path=>JSON.parse(readFileSync(path+'.json'))
const versions={}
const thresholds={near:5,delta:[8,16,32,64],greenMargin:8,edge:16}
const report={trial,versions,thresholds,sets:[],method:{
  near:'max(R,G,B) <= near, inclusive of black. Coordinates are zero-based from top left.',
  delta:'Max absolute channel change per RGB pixel. Thresholds inclusive. Alpha compared separately.',
  edge:'Prior RGB G >= max(R,B)+greenMargin, with a 4-neighbour differing by at least edge in any RGB channel. Screen-space proxy only.',
  peak:'First row-major maximum RGB difference, null if identical.',
  rect:'[left,top,right,bottom) in native pixels. J uses the highest HQ delta in the garden, centre if unchanged.'
}}
const fields=['map','view','time','objects','renderer','angle','fov','matrix','projection']
function pose(meta){
  for(const k of fields)assert.notEqual(meta[k],undefined,k)
  return Object.fromEntries(fields.map(k=>[k,meta[k]]))
}
const labels={
  classic51:'R51 Classic',
  [currentClassic]:trial?'试拍 Classic':'R'+current+' Classic',
  [previousHQ]:'R'+previous+' HQ',
  [currentHQ]:trial?'试拍 HQ':'R'+current+' HQ',
}
async function load(path,id,lens,width,height,reference){
  const mode=id.slice(0,-2),round=id.slice(-2)
  const m=read(path)
  assert.deepEqual([m.map+'-'+m.view,m.mode,m.width,m.height,m.time,m.lite],[lens,mode,width,height,2,false],path)
  assert.match(m.sha,/^[a-f0-9]{40}$/)
  versions[round]??=m.sha
  assert.equal(versions[round],m.sha,path+' mixed revisions')
  if(reference)assert.deepEqual(pose(m),reference,path+' camera or scene')
  if(mode==='hq')assert.equal(m.profile.remodel,false)
  assert.deepEqual(m.replacements,[])
  const image=readFileSync(path+'.png')
  const {data,info}=await sharp(image).ensureAlpha().raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.width,info.height,info.channels],[width,height,4],path)
  const stats={path,sha:m.sha,pngSha256:hash(image),calls:m.calls,triangles:m.triangles,black:0,near:0,nearPoints:[]}
  for(let i=0;i<data.length;i+=4){
    const max=Math.max(data[i],data[i+1],data[i+2])
    if(max>thresholds.near)continue
    stats.black+=max===0
    stats.near++
    if(stats.nearPoints.length<64)stats.nearPoints.push({xy:[i/4%width,Math.floor(i/4/width)],rgba:[...data.subarray(i,i+4)]})
  }
  stats.omitted=stats.near-stats.nearPoints.length
  return {data,stats,pose:pose(m),profile:m.profile}
}
function delta(a,i,b,j){
  return Math.max(Math.abs(a[i]-b[j]),Math.abs(a[i+1]-b[j+1]),Math.abs(a[i+2]-b[j+2]))
}
const counters=['pixels','changed','alpha','greenEdges','changedGreenEdges','newBlack','removedBlack','newNear','removedNear']
function empty(){
  return {...Object.fromEntries(counters.map(k=>[k,0])),
    atLeast:Object.fromEntries(thresholds.delta.map(t=>[t,0])),peak:0,point:null}
}
function compare(a,b,width,rect){
  const [left,top,right,bottom]=rect,s=empty()
  const stride=width*4
  s.pixels=(right-left)*(bottom-top)
  for(let y=top;y<bottom;y++)for(let x=left,i=(y*width+left)*4;x<right;x++,i+=4){
    const edge=a[i+1]>=Math.max(a[i],a[i+2])+thresholds.greenMargin&&(
      (x>0&&delta(a,i,a,i-4)>=thresholds.edge)||(x+1<width&&delta(a,i,a,i+4)>=thresholds.edge)||
      (i>=stride&&delta(a,i,a,i-stride)>=thresholds.edge)||(i+stride<a.length&&delta(a,i,a,i+stride)>=thresholds.edge))
    s.greenEdges+=edge
    s.alpha+=a[i+3]!==b[i+3]
    const d=delta(a,i,b,i)
    if(!d)continue
    s.changed++
    s.changedGreenEdges+=edge
    const oldMax=Math.max(a[i],a[i+1],a[i+2]),newMax=Math.max(b[i],b[i+1],b[i+2])
    s.newBlack+=newMax===0
    s.removedBlack+=oldMax===0
    s.newNear+=oldMax>thresholds.near&&newMax<=thresholds.near
    s.removedNear+=oldMax<=thresholds.near&&newMax>thresholds.near
    for(const t of thresholds.delta)if(d>=t)s.atLeast[t]++
    if(d>s.peak){
      s.peak=d
      s.point={xy:[x,y],before:[...a.subarray(i,i+3)],after:[...b.subarray(i,i+3)]}
    }
  }
  return s
}
function add(total,s,lens){
  for(const k of counters)total[k]+=s[k]
  for(const t of thresholds.delta)total.atLeast[t]+=s.atLeast[t]
  if(s.peak>total.peak){total.peak=s.peak;total.point={lens,...s.point}}
}
function cropPoint(lens,width,hq,frames){
  const scale=width/1280
  if(lens==='J-focus'){
    // Same screen region as the garden check in audit-details.mjs.
    const rect=[360,606,791,677].map(k=>Math.round(k*scale))
    const garden=compare(frames[previousHQ].data,frames[currentHQ].data,width,rect)
    return {label:'花市地面 · 区域峰值或中心',xy:garden.point?.xy??[Math.floor(575*scale),Math.floor(641*scale)],garden:{rect,...garden}}
  }
  const point={'F-medium':[500,214],'E-focus':[518,697]}[lens]
  if(point)return {label:lens==='F-medium'?'街区 · 莎草候选点':'阶地 · 720p 两档既有黑点位置',
    xy:point.map(k=>Math.floor((k+.5)*scale))}
  return hq.point?{label:'HQ 全图峰值',xy:hq.point.xy}:null
}
async function crop(frames,p,width,height){
  const [x,y]=p.xy
  const dx=width===1280?32:48,dy=width===1280?22:33
  const left=Math.min(Math.max(x-dx,0),width-2*dx-1),top=Math.min(Math.max(y-dy,0),height-2*dy-1)
  const w=2*dx+1,h=2*dy+1
  p.rect=[left,top,left+w,top+h]
  p.rgb={}
  const figs=[]
  for(const [id,{data}] of Object.entries(frames)){
    const offset=(y*width+x)*4
    p.rgb[id]=[...data.subarray(offset,offset+3)]
    const png=await sharp(data,{raw:{width,height,channels:4}}).extract({left,top,width:w,height:h}).png().toBuffer()
    figs.push(`<figure><div><img alt="${labels[id]} 原色裁切" src="data:image/png;base64,${png.toString('base64')}"><i style="left:${100*(x-left+.5)/w}%;top:${100*(y-top+.5)/h}%"></i></div><figcaption>${labels[id]} · ${p.rgb[id].join(' ')}</figcaption></figure>`)
  }
  return `<div class="strip" style="--n:${figs.length}">${figs.join('')}</div>`
}
const strips=new Map()
async function audit(dir,width){
  const hd=width===1920,height=hd?1080:720
  const classicCount=hd?lenses.filter(l=>existsSync(join(dir,'audit'+current,l+'-classic.png'))).length:lenses.length
  assert(classicCount===0||classicCount===lenses.length,'incomplete Classic R'+current+' set')
  const ids=Object.keys(labels).filter(id=>id!==currentClassic||classicCount)
  const layers=Object.fromEntries(ids.map(id=>[id,{black:0,near:0}]))
  const pairs={hq:empty()}
  if(classicCount)pairs.classic=empty()
  const set={dir,width,height,layers,pairs,rows:[]}
  for(const [index,lens] of lenses.entries()){
    const row={lens,layers:{}},frames={}
    const history=hd?report.sets[0].rows[index]:null
    for(const id of ids){
      const round=id.slice(-2)
      const folder=trial&&round===current?join(out,'blade'):join(dir,'audit'+round)
      const path=join(folder,lens+'-'+id.slice(0,-2))
      const frame=await load(path,id,lens,width,height,row.pose??history?.pose)
      row.pose??=frame.pose
      frames[id]=frame
      row.layers[id]=frame.stats
      for(const k of ['black','near'])layers[id][k]+=frame.stats[k]
    }
    assert.deepEqual(frames[previousHQ].profile,frames[currentHQ].profile,lens+' HQ profile')
    for(const key of Object.keys(pairs)){
      const before=key==='hq'?frames[previousHQ]:frames.classic51
      const after=frames[key+current]
      row[key]=compare(before.data,after.data,width,[0,0,width,height])
      if(key==='classic'){
        assert.equal(row.classic.changed+row.classic.alpha,0,lens+' Classic RGBA')
        if(!trial)assert.equal(before.stats.pngSha256,after.stats.pngSha256,lens+' Classic PNG')
      }
      assert.equal(after.stats.black-before.stats.black,row[key].newBlack-row[key].removedBlack)
      assert.equal(after.stats.near-before.stats.near,row[key].newNear-row[key].removedNear)
      add(pairs[key],row[key],lens)
    }
    row.probe=cropPoint(lens,width,row.hq,frames)
    if(row.probe)strips.set(width+lens,await crop(frames,row.probe,width,height))
    set.rows.push(row)
  }
  report.sets.push(set)
}
await audit(root,1280)
if(native)await audit(native==='--native'?'/dev/shm/native74':native.slice(9),1920)

const count=x=>x.toLocaleString('en-US')
function section({width,height,layers,pairs,rows}){
  const ids=Object.keys(layers)
  const title=`${width} × ${height} · ${rows.length} 机位`
  const tally=ids.map(k=>`<span>${labels[k]} <b>${layers[k].black} / ${layers[k].near}</b></span>`).join('')
  const panels=rows.filter(r=>r.probe).sort((a,b)=>{
    const order=['F-medium','E-focus','J-focus']
    const rank=r=>order.includes(r.lens)?order.indexOf(r.lens):3
    return rank(a)-rank(b)||b.hq.peak-a.hq.peak
  }).map(({lens,probe:p},i)=>`<details id="p${height}${lens}" ${i<3?'open':''}>
    <summary>${lens} · ${p.label}　(${p.xy.join(', ')})</summary>
    ${strips.get(width+lens)}
    ${p.garden?`<small>花市区域 [${p.garden.rect}]　HQ 变化 ${p.garden.changed} / ${p.garden.pixels}　峰值 ${p.garden.peak}</small>`:''}
    </details>`).join('')
  const stats=s=>`<td>${count(s.changed)}</td>${thresholds.delta.map(t=>`<td>${count(s.atLeast[t])}</td>`).join('')}<td>${s.peak}</td><td>${count(s.changedGreenEdges)} / ${count(s.greenEdges)}</td>`
  const body=rows.map(r=>`<tr><th>${r.probe?`<a href="#p${height}${r.lens}">${r.lens}</a>`:r.lens}</th>${stats(r.hq)}<td>${r.classic?.changed??'—'}</td><td>${ids.map(k=>r.layers[k].near).join(' / ')}</td></tr>`).join('')
  const s=pairs.hq
  return `<section id="r${height}"><h2>${title}</h2>
    ${!pairs.classic?'<p>此分辨率未采集 R'+current+' Classic。仅显示三层实拍，Classic 变化留空。</p>':''}
    <p>纯黑 / 近黑</p><div class="counts">${tally}</div>
    <small>HQ 同坐标逐点核对　纯黑新增 ${s.newBlack}、消失 ${s.removedBlack}　近黑新增 ${s.newNear}、消失 ${s.removedNear}</small>
    <p>每层 ${count(s.pixels)} 像素　HQ 峰值 ${s.peak} ${s.point?`· ${s.point.lens} (${s.point.xy})`:''}　Alpha 变化 ${s.alpha}${pairs.classic?'　Classic Alpha 变化 '+pairs.classic.alpha:''}</p>
    <div class="scroll"><table><thead><tr><th>机位</th><th>HQ 变化</th>${thresholds.delta.map(t=>`<th>≥ ${t}</th>`).join('')}<th>峰值</th><th>绿边变化 / 总量</th><th>Classic 变化</th><th>各层近黑</th></tr></thead>
    <tbody><tr><th>合计</th>${stats(s)}<td>${pairs.classic?.changed??'—'}</td><td>${ids.map(k=>layers[k].near).join(' / ')}</td></tr>${body}</tbody></table></div>
    <small>近黑列按本节上方图层顺序排列。点击机位查看裁切。${height===1080?'F、E 按 720p 像素中心等比例映射，采样点可能不同。':''}</small>
    ${panels}</section>`
}
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>PetitMaker · 细草与黑点核对</title>
<style>
body{margin:auto;padding:22px 3vw 60px;max-width:1400px;background:#f3f6ef;color:#173933;font:16px/1.6 system-ui,sans-serif}
h1,h2,p{margin:8px 0}h1{font-size:clamp(22px,3vw,36px)}h2{margin-top:30px}a{color:#006452}
nav,.counts{display:flex;gap:8px;flex-wrap:wrap}nav a,.counts span{padding:6px 12px;border:1px solid #b4cabf;border-radius:6px;background:#fff}
.scroll{max-height:350px;overflow:auto;border:1px solid #c4d4cc}table{border-collapse:collapse;background:#fff;width:100%;font:14px/1.5 system-ui;font-variant-numeric:tabular-nums}
td,th{padding:6px 10px;text-align:right;white-space:nowrap;border-bottom:1px solid #e4ece8}th:first-child{text-align:left}
thead{position:sticky;top:0;background:#163e36;color:white}tbody tr:first-child{font-weight:bold;background:#dbece2}
small{display:block;color:#425f53;overflow-wrap:anywhere}details{margin-top:14px;border-top:1px solid #afc9bd;padding:9px 0}summary{font-weight:650;cursor:pointer}
.strip{display:grid;grid-template-columns:repeat(var(--n),1fr);gap:10px;margin-top:10px}figure{margin:0}figure div{position:relative}img{display:block;width:100%;image-rendering:pixelated}
figcaption{font-size:14px;padding:4px 0;font-variant-numeric:tabular-nums}i{display:none;position:absolute;width:15px;height:15px;transform:translate(-50%,-50%);border:2px solid #fff;outline:1px solid #17251c}
#mark:checked~section i{display:block}@media(max-width:840px){.strip{grid-template-columns:repeat(2,1fr)}}
</style>
<h1>PetitMaker · ${trial?'F 中景试拍':'R'+current}细草与黑点核对</h1>
<nav>${report.sets.map(s=>`<a href="#r${s.height}">${s.height}p</a>`).join('')}</nav>
<p>HQ 对比 R${previous} 与本轮。Classic 对比 R51 与本轮。每组均已核对相机、投影、时刻、对象数和渲染器。</p>
<small>以 RGB 三通道最大绝对差计变化。近黑为全部通道 ≤ 5，含纯黑。绿边指旧图中 G 比 R、B 均高至少 8 且与四邻之一有通道相差至少 16 的像素。该指标可能包含其他植被和物件。</small>
<small>左上角为 (0,0)。各图为 PNG 直接裁切，图下为选点 RGB。F、E 固定位置，J 取花市地面区域内最大差异处。其余机位取 HQ 全图峰值，完全一致时省略裁切。</small>
<input type="checkbox" id="mark"><label for="mark">标出选点</label>
${report.sets.map(section).join('')}
<h2>采集版本</h2>${Object.entries(versions).map(([k,v])=>`<small>${trial&&k===current?'试拍':'R'+k}　${v}</small>`).join('')}
<script>function openPanel(){const el=document.getElementById(location.hash.slice(1));if(el?.tagName==='DETAILS')el.open=true}addEventListener('hashchange',openPanel);openPanel()</script></html>`
if(!trial){
  mkdirSync(out,{recursive:true})
  writeFileSync(join(out,'blades.json'),JSON.stringify(report,null,2))
  writeFileSync(page,html)
}
console.log(JSON.stringify({trial,versions,htmlBytes:Buffer.byteLength(html),sets:report.sets.map(({width,layers,pairs,rows})=>
  ({width,layers,pairs,probes:rows.filter(r=>['F-medium','E-focus','J-focus'].includes(r.lens)).map(r=>[r.lens,r.probe])}))},null,2))
