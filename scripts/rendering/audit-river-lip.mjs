// node scripts/rendering/audit-river-lip.mjs 79 [candidate audit directory] [output directory]
// Capture both lenses with one revision. Standalone development shots lack the
// inventory written by capture.mjs in audit mode, so label those as provisional.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import sharp from 'sharp'

sharp.cache(false)
sharp.concurrency(1)
const n=Number(process.argv[2])
assert(Number.isSafeInteger(n)&&n>=79)
const root=join(process.env.ARTIFACTS||'artifacts','visual-regression')
const audit=round=>join(root,'audit'+round)
const candidate=process.argv[3]||audit(n)
const full=resolve(candidate)===resolve(audit(n))
const out=process.argv[4]||join(root,'trials'+n,'river')
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const width=1280,height=720
const frames=[51,77,78,n]
const revisions={51:'e2a582f64681765fe6d34721b9de4ef37b0a43ae',
  77:'4659796fc28ec1accfcb0d0ee84e58503596d9ba',78:'e2abc10a27e944624152eb51182f3781319cefa1'}
const scenes=[
  {lens:'F-side',title:'F 大型街区 · 顺流侧视',regions:[
    ['fall','左下河床与水帘',[333,469,452,604]],
    ['opposed','右下双向落水',[1045,630,1165,688]],
    ['pool','上游水色对照',[313,530,356,592],true],
    ['path','铺石对照',[733,298,780,311],true],
  ]},
  {lens:'K-focus',title:'K 溪谷栈桥 · 下层水帘',regions:[
    ['jets','帘面与落点',[744,247,839,313]],
    ['mist','竖缝附近的暗部',[765,269,800,284]],
    ['pool','上游水色对照',[654,184,798,236],true],
    ['deck','桥面木纹对照',[607,586,765,638],true],
  ]},
]
const report={round:n,revisions,method:{
  coordinates:'1280 by 720, origin top left. Rectangles exclude right and bottom. Samples use decoded RGB8, Y=.299R+.587G+.114B.',
  comparison:'Changes are against R78 in the same region. The four controls are observations, not a claim of universal pixel equality.',
  downstream:'Four fixed rows. Bed B(s-2)-B(s+1), lip G(s+1)-G(s-2). At each row from 510 through 585, scan 9 adjacent pairs around the interpolated s and retain the largest absolute channel jump. Wide scan covers bed x-18 through lip x+2 and measures the blue undershoot below the two endpoints.',
  opposed:'R67 lower-right diagnostics. Absolute blue difference to the next row.',
  jets:'Absolute horizontal differences from x to x+1. Maximum uses first row-major occurrence. Narrow x=782 y=275..284. Wide x=780..784 y=266..284.',
},scenes:[]}
const index=(x,y)=>3*(y*width+x)
const rgb=(data,x,y)=>[...data.subarray(index(x,y),index(x,y)+3)]
const Y=([r,g,b])=>.299*r+.587*g+.114*b
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length
function region(data,base,[x0,y0,x1,y1]){
  let changed=0,peak=0,sum=0,squares=0,clipped=0
  const pixels=(x1-x0)*(y1-y0),channels=[0,0,0]
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const i=index(x,y)
    let d=0
    for(let c=0;c<3;c++){
      channels[c]+=data[i+c]
      d=Math.max(d,Math.abs(data[i+c]-base[i+c]))
    }
    if(d)changed++
    peak=Math.max(peak,d)
    const v=.299*data[i]+.587*data[i+1]+.114*data[i+2]
    sum+=v
    squares+=v*v
    if(Math.max(data[i],data[i+1],data[i+2])===255)clipped++
  }
  const avg=sum/pixels
  return {pixels,changed,peak,mean:avg,std:Math.sqrt(Math.max(0,squares/pixels-avg*avg)),rgbMean:channels.map(v=>v/pixels),clipped}
}
function distribution(samples){
  const peak=samples.reduce((a,b)=>b.delta>a.delta?b:a)
  return {count:samples.length,mean:mean(samples.map(p=>p.delta)),peak,samples}
}
function downstream(data){
  const rows=[[510,364,377],[535,377,390],[560,390,403],[585,402,417]]
  const at=(s,y)=>({s,left:rgb(data,s-2,y),right:rgb(data,s+1,y)})
  const fixed=rows.map(([y,s,t])=>{
    const bed=at(s,y),lip=at(t,y)
    return {y,bed,lip,blueDrop:bed.left[2]-bed.right[2],greenRise:lip.right[1]-lip.left[1]}
  })
  // Include neighbouring scanlines to expose a discontinuity that has simply moved.
  function scan(column,channel){
    const samples=[]
    for(let y=510;y<=585;y++){
      const i=Math.min(2,Math.floor((y-510)/25))
      const a=rows[i],b=rows[i+1]
      const s=Math.round(a[column]+(b[column]-a[column])*(y-a[0])/(b[0]-a[0]))
      let peak
      for(let x=s-4;x<=s+4;x++){
        const j=index(x,y)+channel
        const delta=Math.abs(data[j]-data[j+3])
        if(!peak||delta>peak.delta)peak={x,y,delta}
      }
      samples.push(peak)
    }
    return distribution(samples)
  }
  const wide=[],undershoot=[]
  for(let y=510;y<=585;y++){
    const i=Math.min(2,Math.floor((y-510)/25)),a=rows[i],b=rows[i+1]
    const at=j=>Math.round(a[j]+(b[j]-a[j])*(y-a[0])/(b[0]-a[0]))
    const start=at(1)-18,end=at(2)+2
    const blue=x=>data[index(x,y)+2]
    const floor=Math.min(blue(start),blue(end))
    let peak={x:start,y,delta:0},dip={x:start,y,delta:0}
    for(let x=start;x<end;x++){
      const delta=Math.abs(blue(x+1)-blue(x))
      if(delta>peak.delta)peak={x,y,delta}
      if(floor-blue(x)>dip.delta)dip={x,y,delta:floor-blue(x)}
    }
    wide.push(peak)
    undershoot.push(dip)
  }
  const opposed=[[1085,684],[1110,672],[1130,662],[1110,676]].map(([x,y])=>{
    const top=rgb(data,x,y),bottom=rgb(data,x,y+1)
    return {x,y,top,bottom,blue:Math.abs(top[2]-bottom[2])}
  })
  return {fixed,bedScan:scan(1,2),lipScan:scan(2,1),wide:distribution(wide),undershoot:distribution(undershoot),opposed}
}
function jets(data){
  function sweep(x0,x1,y0,y1){
    const samples=[]
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const left=rgb(data,x,y),right=rgb(data,x+1,y)
      samples.push({x,y,left,right,delta:Math.abs(Y(left)-Y(right)),blue:Math.abs(left[2]-right[2])})
    }
    return {...distribution(samples),peakBlue:Math.max(...samples.map(s=>s.blue))}
  }
  return {narrow:sweep(782,782,275,284),wide:sweep(780,784,266,284)}
}

async function load(lens,round,reference,hq){
  const mode=round===51?'classic':'hq'
  const file=join(round===n?candidate:audit(round),lens+'-'+mode)
  const json=readFileSync(file+'.json'),m=JSON.parse(json)
  assert.match(m.sha,/^[a-f0-9]{40}$/)
  revisions[round]??=m.sha
  assert.equal(m.sha,revisions[round],file+' revision')
  assert.deepEqual([m.map+'-'+m.view,m.mode,m.width,m.height,m.time,m.lite,m.replacements],
    [lens,mode,width,height,2,false,[]],file)
  for(const k of ['matrix','projection','angle','fov','renderer','objects','trees']){
    assert.notEqual(m[k],undefined,file+' '+k)
    if(reference)assert.deepEqual(m[k],reference[k],file+' '+k)
  }
  if(mode==='hq'){
    assert.equal(m.profile.remodel,false)
    if(hq)for(const k of ['profile','calls','triangles'])assert.deepEqual(m[k],hq[k],file+' '+k)
  }
  if(!m.inventory)assert(round===n&&!full,file+' missing audit inventory')
  else if(reference){
    assert.deepEqual(m.inventory.counts,reference.inventory.counts,file+' catalogue')
    // The original stock inventory predates the strict flags and tree streams.
    const meshes={}
    for(const [key,mesh] of Object.entries(m.inventory.meshes)){
      const {name,count,vertices,material,positions,colors,normals}=mesh
      meshes[key]={name,count,vertices,material}
      assert.deepEqual([positions,colors,normals],[true,true,true],key+' source attributes')
    }
    assert.deepEqual(meshes,reference.inventory.meshes,file+' meshes')
    assert(m.inventory.strict&&m.inventory.strictNormals,file+' strict inventory')
    if(hq)assert.deepEqual(m.inventory,hq.inventory,file+' HQ source')
  }
  const png=readFileSync(file+'.png')
  const {data,info}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.width,info.height,info.channels],[width,height,3])
  const record={round,mode,sha:m.sha,pngSha256:digest(png),jsonSha256:digest(json),inventory:!!m.inventory,
    calls:m.calls,triangles:m.triangles,metrics:lens==='F-side'?downstream(data):jets(data)}
  return {record,m,data}
}

const number=x=>x.toFixed(3)
const summary=s=>number(s.mean)+' / '+number(s.peak.delta)
const html=[]
for(const {lens,title,regions} of scenes){
  const shots=[]
  for(const r of frames)shots.push(await load(lens,r,shots[0]?.m,shots[1]?.m))
  const origin=shots[0].m
  const pose=Object.fromEntries(['map','view','angle','fov','matrix','projection','time','objects','renderer'].map(k=>[k,origin[k]]))
  const item={lens,pose,shots:shots.map(s=>s.record),regions:[]}
  report.scenes.push(item)
  const labels=shots.map(({record:r})=>'R'+r.round+(r.mode==='classic'?' Classic':' 高清'))
  const header=labels.map(label=>'<th>'+label+'</th>').join('')
  const row=(name,cells)=>'<tr><th>'+name+'</th>'+cells.map(value=>'<td>'+value+'</td>').join('')+'</tr>'
  const table=(unit,rows)=>'<div class="scroll"><table><thead><tr><th>'+unit+'</th>'+header+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>'
  const stat=(name,f)=>row(name,item.shots.map(s=>f(s.metrics)))
  html.push('<section><h2>'+title+'</h2>')
  if(lens==='F-side'){
    html.push('<p>上游至水帘方向横向取样。河床测蓝通道降幅，唇端测绿通道升幅。为免接缝移出单点，另在 76 行中逐行取附近最大的相邻色差。扩区从河床前 18 像素扫到唇端后 2 像素，记录整行最大相邻蓝差及最低蓝值比两端较暗处低多少。右下角沿用 R67 双向落水四个诊断点。</p>',
      table('通道差',[
        stat('河床蓝降幅',s=>s.fixed.map(p=>p.blueDrop).join(' · ')),
        stat('唇端绿升幅',s=>s.fixed.map(p=>p.greenRise).join(' · ')),
        stat('河床扫描均值 / 峰值',s=>summary(s.bedScan)),
        stat('唇端扫描均值 / 峰值',s=>summary(s.lipScan)),
        stat('扩区蓝相邻差均值 / 峰值',s=>summary(s.wide)),
        stat('扩区蓝低于两端的均值 / 峰值',s=>summary(s.undershoot)),
        stat('右下蓝差绝对值',s=>s.opposed.map(p=>p.blue).join(' · ')),
      ]))
  }else{
    html.push('<p>竖缝横向取 10 对相邻像素，往两边扩大至 95 对再测一次。对照帘面的亮度标准差和水面颜色，检查平滑是否也抹去亮丝或抬高暗部。</p>',
      table('横向绝对差',[
        stat('竖缝亮度均值 / 峰值',s=>summary(s.narrow)),
        stat('竖缝蓝通道峰值',s=>s.narrow.peakBlue),
        stat('扩大亮度均值 / 峰值',s=>summary(s.wide)),
        stat('扩大峰值左点',s=>s.wide.peak.x+', '+s.wide.peak.y),
      ]))
  }
  for(const [id,label,rect,control=false] of regions){
    const [left,top,right,bottom]=rect
    const samples=shots.map(s=>region(s.data,shots[2].data,rect))
    item.regions.push({id,label,rect,control,samples})
    const tiles=[]
    for(const [i,{data}] of shots.entries()){
      const png=await sharp(data,{raw:{width,height,channels:3}}).extract({left,top,width:right-left,height:bottom-top}).png().toBuffer()
      tiles.push('<figure><figcaption>'+labels[i]+'</figcaption><img src="data:image/png;base64,'+png.toString('base64')+'" alt="'+label+' '+labels[i]+'"></figure>')
    }
    html.push('<h3>'+label+' <small>['+rect.join(', ')+')</small></h3><div class="tiles">'+tiles.join('')+'</div>',
      table('原图像素',[
        row('亮度均值 / 标准差',samples.map(s=>number(s.mean)+' / '+number(s.std))),
        row('RGB 均值',samples.map(s=>s.rgbMean.map(v=>v.toFixed(1)).join(' · '))),
        row('通道到顶像素',samples.map(s=>s.clipped)),
        row('相对 R78 变化点 / 峰差',samples.map(s=>s.changed+' / '+s.peak)),
      ]))
  }
  html.push('</section>')
}
const checked=report.scenes.every(s=>s.shots.at(-1).inventory)
const label=full?'R'+n+' 高清':'R'+n+' 试验'
const page=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${label} · 河床与水帘</title><style>
body{max-width:1130px;margin:32px auto;padding:0 14px;background:#f5f6f1;color:#173731;font:16px/1.6 system-ui}
section{border-top:2px solid #267565;margin-top:28px}h3{margin:26px 0 8px}small{color:#546d68;font-weight:400}
.tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}figure{margin:0;background:#152f2d;color:#fff}figcaption{padding:5px 10px}
img{display:block;width:100%;image-rendering:pixelated}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}
th,td{border-bottom:1px solid #d0dfd8;white-space:nowrap;text-align:right;padding:6px}th:first-child{text-align:left}
thead{background:#e0ebe3}.scroll{overflow:auto;margin-top:8px}@media(max-width:720px){.tiles{grid-template-columns:repeat(2,1fr)}}
</style><h1>${label} · 河床与水帘</h1>
<p>末列提交 ${revisions[n].slice(0,8)}。四列的相机、时钟与物件数量一致。${checked?'已核对原始模型清单、顶点属性检查结果和替换记录。':'试验帧未附完整模型清单，须在正式采集后再次核验。'}</p>
<p>固定 1280 × 720 的 PNG 原色裁切，坐标从左上角起算，矩形不含右下界。亮度采用 0.299 R + 0.587 G + 0.114 B。通道到顶指至少一个色值等于 255。采样点针对高清水帘选取，Classic 的水面轮廓不同，仅供定位。</p>
${html.join('')}</html>`
mkdirSync(out,{recursive:true})
writeFileSync(join(out,'river.json'),JSON.stringify(report,null,2)+'\n')
writeFileSync(join(out,'river.html'),page)
for(const {lens,shots,regions} of report.scenes){
  for(const {round,metrics:m} of shots)console.log(lens,round,m.fixed?
    [m.fixed.map(p=>p.blueDrop),m.fixed.map(p=>p.greenRise),summary(m.bedScan),summary(m.lipScan),summary(m.wide),summary(m.undershoot),m.opposed.map(p=>p.blue)]:
    [summary(m.narrow),summary(m.wide),number(regions[0].samples[frames.indexOf(round)].std)])
  for(const r of regions)console.log(lens,r.id,r.samples.at(-1).changed,'/',r.samples.at(-1).pixels)
}
