// node scripts/rendering/audit-mixed-light.mjs 79 [candidate] [output]
// Test a trial or the full release against the same R78 daylight frames.
// Invalid inputs abort. A failed visual threshold is recorded as evidence.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'

const n=Number(process.argv[2])
assert.equal(n,79,'R79 uses the fixed daylight observations from R78')
const root='artifacts/visual-regression'
const current=process.argv[3]??join(root,'audit'+n)
const out=process.argv[4]??join(root,'trials'+n,'mixed')
const dirs=[join(root,'audit51'),join(root,'audit78'),current]
const labels=['R51 Classic','R78 高清','候选高清']
const revisions=['e2a582f64681765fe6d34721b9de4ef37b0a43ae','e2abc10a27e944624152eb51182f3781319cefa1']
const hash=data=>createHash('sha256').update(data).digest('hex')
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const archive=read('artifacts/catalog-audit/capture-hashes-R78.json')
const saves=read(join(root,'trials78/source/margin.json')).results
const width=1280,height=720
const limits={gain:[2,8],sdRatio:.95,hot:220,p99:1}
const keys=['angle','fov','matrix','projection','renderer','objects','trees']
const scenes=[
  {lens:'K-focus',title:'溪谷栈桥 · 近景',areas:[
    ['竖栏',[422,548,435,598],'gain','contrast'],
    ['桥侧梁',[788,680,841,692]],
    ['亮桥板',[529,595,589,616],'highlight'],
    ['桥板阴影交界',[730,654,793,683],'contrast'],
    ['路面',[1030,552,1200,618],'exact'],
  ]},
  {lens:'B-player',title:'庭院 · 玩家机位',areas:[
    ['门廊',[705,208,769,294],'gain','contrast'],
    ['门灯',[718,170,744,196],'highlight','contrast'],
    ['树荫',[907,310,1018,346],'exact'],
    ['铺石',[533,378,618,450],'exact'],
  ]},
  {lens:'J-focus',title:'花市广场 · 近景',areas:[
    ['门框',[880,105,998,166]],
    ['右柜板',[884,308,944,353],'gain','contrast'],
    ['左柜板',[137,269,200,305]],
    ['印刷招牌',[490,292,550,311],'exact'],
    ['横向铺石',[120,424,950,489],'exact'],
    ['丁字口',[480,535,715,687],'exact'],
  ]},
]
const result={round:n,labels,revisions,limits,shots:[],samples:[],method:{
  baseline:'R78 HQ. R51 Classic shown for context only. Day, full quality, time=2s.',
  rect:'[x0,y0,x1,y1) in the original 1280x720 buffer. Origin at upper left.',
  stats:'Encoded RGB Y=0.299R+0.587G+0.114B. Population SD. Clipping if any channel equals 255.',
  highlight:'Nearest-rank P99 of max absolute RGB delta where any R78 channel >=220. No new clipped pixels across the ROI.',
  inputs:'Stored save verified against R78. Trial captures may lack live inventory. Compare tree draws, counts and camera in all cases.',
}}
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
function checkRevision(sha){
  assert.match(sha,/^[0-9a-f]{40}$/)
  assert.equal(git('cat-file','-t',sha),'commit')
  const files=git('diff','--name-only',revisions[1],sha,'--','src','public').split('\n').filter(Boolean)
  assert(!files.some(f=>/^(public|src\/assets|src\/config\/catalog)\//.test(f)),'Changed source assets')
  result.changedFiles=files
  result.waterCodeChanged=files.some(f=>f.startsWith('src/view/map3d/water/'))
  return sha
}
async function framesFor(lens){
  const [map,view]=lens.split('-')
  const save=readFileSync('artifacts/twelve/'+map+'.json')
  const saveHash=hash(save)
  assert.equal(saveHash,saves.find(s=>s.key===map).save)
  const counts={__plaza__:1,'facility-station':1}
  for(const {catalogId:id} of JSON.parse(save).objects)counts[id]=(counts[id]??0)+1
  const frames=[]
  for(const [i,dir] of dirs.entries()){
    const mode=i===0?'classic':'hq'
    const stem=lens+'-'+mode
    const path=join(dir,stem)
    const meta=readFileSync(path+'.json')
    const m=JSON.parse(meta)
    if(i===2)revisions[2]??=checkRevision(m.sha)
    assert.deepEqual([m.sha,m.map,m.view,m.mode,m.width,m.height,m.time,m.lite,m.replacements],
      [revisions[i],map,view,mode,width,height,2,false,[]],path)
    for(const key of keys){
      assert.notEqual(m[key],undefined,path+' '+key)
      if(i)assert.deepEqual(m[key],frames[0].m[key],path+' '+key)
    }
    if(i)assert.deepEqual([m.profile.environment,m.profile.grade,m.profile.remodel,m.profile.ultra],['day',true,false,false])
    if(i===2)for(const key of ['profile','calls','triangles'])assert.deepEqual(m[key],frames[1].m[key],path+' '+key)
    if(i<2||m.inventory){
      assert.deepEqual(m.inventory.counts,counts,path+' inventory')
      assert.equal(m.objects,Object.values(counts).reduce((a,b)=>a+b,0))
      if(i===1){
        const basic=Object.fromEntries(Object.entries(m.inventory.meshes).map(([k,{name,count,vertices,material}])=>
          [k,{name,count,vertices,material}]))
        assert.deepEqual(basic,frames[0].m.inventory.meshes,path+' original mesh counts')
      }
      if(i===2)assert.deepEqual(m.inventory.meshes,frames[1].m.inventory.meshes,path+' mesh inputs')
    }
    const png=readFileSync(path+'.png')
    const digest=hash(png)
    if(i<2){
      const record=archive.find(x=>x.name===stem+'.png')
      assert.equal(digest,i?record.current:record.original.digest)
      assert.equal(m.sha,i?record.versions[1]:record.original.sha)
    }
    const {data,info}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true})
    assert.deepEqual([info.width,info.height,info.channels],[width,height,3])
    if(i===2&&m.sha===revisions[1])assert(data.equals(frames[1].data),path+' changed at unchanged SHA')
    frames.push({m,data})
    result.shots.push({lens,path,mode,role:labels[i],sha:m.sha,hash:digest,metadataHash:hash(meta),saveHash,
      inventory:!!m.inventory,strict:!!m.inventory?.strict,strictNormals:!!m.inventory?.strictNormals,
      calls:m.calls,triangles:m.triangles,width,height,time:m.time,objects:m.objects})
  }
  return frames
}

function measure(lens,frames,[label,rect,...rules]){
  const [left,top,right,bottom]=rect
  const pixels=(right-left)*(bottom-top)
  const hotDifferences=[]
  let changed=0,peak=0,newClips=0
  const base=frames[1].data
  const stats=frames.map(({data},index)=>{
    let sum=0,sum2=0,clipped=0
    for(let y=top;y<bottom;y++)for(let x=left,i=3*(y*width+left);x<right;x++,i+=3){
      const r=data[i],g=data[i+1],b=data[i+2]
      const lum=.299*r+.587*g+.114*b
      sum+=lum
      sum2+=lum*lum
      const clip=Math.max(r,g,b)===255
      if(clip)clipped++
      if(index!==2)continue
      const high=Math.max(base[i],base[i+1],base[i+2])
      const delta=Math.max(Math.abs(base[i]-r),Math.abs(base[i+1]-g),Math.abs(base[i+2]-b))
      if(delta)changed++
      if(clip&&high!==255)newClips++
      if(high>=limits.hot)hotDifferences.push(delta)
      peak=Math.max(peak,delta)
    }
    const mean=sum/pixels
    return {mean,sd:Math.sqrt(Math.max(0,sum2/pixels-mean*mean)),clipped}
  })
  const gain=stats[2].mean-stats[1].mean
  const sdRatio=stats[1].sd?stats[2].sd/stats[1].sd:null
  const maskPixels=hotDifferences.length
  const p99=hotDifferences.sort((a,b)=>a-b)[Math.ceil(.99*maskPixels)-1]??null
  const criteria={exact:changed===0,gain:gain>=limits.gain[0]&&gain<=limits.gain[1],
    contrast:sdRatio!==null&&sdRatio>=limits.sdRatio,highlight:p99!==null&&p99<=limits.p99&&newClips===0}
  const checks=Object.fromEntries(rules.map(rule=>[rule,criteria[rule]]))
  return {lens,label,rect,pixels,stats,changed,peak,newClips,gain,sdRatio,maskPixels,p99,checks}
}

const format=v=>v===null?'—':v.toFixed(2)
const ruleLabel={exact:'RGB 一致',gain:'亮度增幅',contrast:'标准差',highlight:'高光'}
const sections=[]
async function panel(sample,frames){
  const {label,rect,pixels,stats,changed,peak,newClips,gain,sdRatio,maskPixels,p99,checks}=sample
  const [left,top,right,bottom]=rect
  const w=right-left,h=bottom-top
  const images=[]
  for(const [i,{data}] of frames.entries()){
    // Extract directly from the RGB bytes used in the table. No tint,
    // resampling, overlays, browser JPEG or simulated daylight.
    const png=await sharp(data,{raw:{width,height,channels:3}}).extract({left,top,width:w,height:h}).png().toBuffer()
    const s=stats[i]
    images.push(`<figure><img alt="${labels[i]} · ${label}" src="data:image/png;base64,${png.toString('base64')}">
      <figcaption>${labels[i]} · ${format(s.mean)} / ${format(s.sd)} / ${s.clipped}</figcaption></figure>`)
  }
  const marks=Object.entries(checks).map(([rule,ok])=>
    `<span class="${ok?'good':'bad'}">${ruleLabel[rule]}${ok?'符合':'未达'}</span>`).join('')
  return `<article><h3>${label} <small>[${rect.join(', ')})</small> ${marks||'<small>仅记录</small>'}</h3>
  <div class="scroll"><div class="row" style="--w:${Math.min(360,w*5)}px">${images.join('')}</div></div>
  <div>亮度变化 ${gain>0?'+':''}${format(gain)}　标准差保留 ${sdRatio===null?'—':format(sdRatio*100)+'%'}　RGB 变化 ${changed} / ${pixels}　最大通道差 ${peak}
  ${checks.highlight===undefined?'':`　高光样本 ${maskPixels}　P99 ${p99??'无样本'}　新增截顶 ${newClips}`}</div></article>`
}
for(const {lens,title,areas} of scenes){
  const frames=await framesFor(lens)
  sections.push(`<h2>${title} · ${lens}</h2>`)
  for(const area of areas){
    const sample=measure(lens,frames,area)
    result.samples.push(sample)
    sections.push(await panel(sample,frames))
  }
  if(lens==='J-focus'){
    // The narrow cabinet samples exclude the flower baskets.
    // Show the entire boards as well, including the occluded joints.
    result.cabinets=[
      measure(lens,frames,['左柜全景',[56,230,232,336]]),
      measure(lens,frames,['右柜全景',[796,265,962,384]]),
    ]
    for(const full of result.cabinets)sections.push(await panel(full,frames))
  }
  if(lens==='K-focus'){
    result.water=measure(lens,frames,['水帘对照',[744,247,839,313]])
    sections.push(await panel(result.water,frames))
  }
}
const failures=result.samples.flatMap(s=>Object.keys(s.checks).filter(k=>!s.checks[k]).map(rule=>
  ({lens:s.lens,label:s.label,rule})))
const self=revisions[1]===revisions[2]
const strict=result.shots.filter(s=>s.role===labels[2]).every(s=>s.strict&&s.strictNormals)
result.summary={self,strict,failures,criteriaMet:failures.length===0}
const verdict=self?'R78 自对照，未验证新效果':failures.length?'局部指标未全部达到':'局部数值符合，仍需目视复评'
const water=`候选${result.waterCodeChanged?'包含':'未包含'}水体代码变动。K 水帘对照区 ${result.water.changed} 个像素变化。${result.water.changed?'该区与木桥分别记录，无法仅凭本次截图分离水体、遮挡和补光的影响。':''}`
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>R79 日间受光核验</title><style>
body{margin:36px auto;max-width:1200px;padding:0 16px;background:#f5f5ee;color:#152f29;font:16px/1.65 system-ui;font-variant-numeric:tabular-nums}
article{background:white;border-radius:12px;padding:16px;margin:16px auto}h2{border-top:2px solid #174a36;padding-top:20px}h3{margin:0}small{font-weight:400}
.row{display:grid;grid-template-columns:repeat(3,minmax(255px,1fr));gap:12px;min-width:800px;text-align:center}
figure{margin:16px 0}img{width:min(100%,var(--w));image-rendering:pixelated}figcaption{font-size:14px}.scroll{overflow-x:auto}
span{padding:3px 9px;border-radius:4px;font-size:14px;margin-right:4px}.good{background:#e1f5e6;color:#135539}.bad{background:#ffe8db;color:#843710}
</style><h1>R79 日间受光 · ${verdict}</h1>
<p>${labels.map((label,i)=>label+' '+revisions[i].slice(0,8)).join('　')}。固定存档参照、同机位、2 秒，1280 × 720 原色 PNG 局部。图注依次列出亮度均值、总体标准差、任一通道达到 255 的像素数。使用 0.299 R + 0.587 G + 0.114 B。矩形左上为原点，不含右下界。所有差异以 R78 高清为基准。</p>
<p>竖栏、门廊、右柜板期望平均亮度增加 2 至 8 级。以上三处、门灯和桥板阴影交界要求标准差保留至少 95%。亮桥板和门灯使用 R78 任一通道不低于 220 的高光样本，最大通道差的 P99 须不超过 1，整区不得新增截顶点。标为 RGB 一致的六处要求逐像素相同。其余只作观察。柜面全景包含遮挡物，七道缝线中部分被花篮遮住。</p>
<p>${strict?'候选三机位均有严格模型及法线清单。':'候选缺少完整严格清单，只核对了现有采集字段，仍需正式资产检查。'}${water}这组日间局部无法代替其他天气、转镜、七条柜缝的目视检查与性能实测。</p>
${sections.join('\n')}</html>`
mkdirSync(out,{recursive:true})
writeFileSync(join(out,'mixed.json'),JSON.stringify(result,null,2)+'\n')
writeFileSync(join(out,'mixed.html'),html)
console.log(verdict,JSON.stringify(result.summary))
for(const s of result.samples)console.log(s.lens,s.label,format(s.gain),format(s.sdRatio),s.changed,s.maskPixels,s.p99,s.newClips)
console.log(water)
