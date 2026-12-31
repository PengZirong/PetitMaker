// R85. Read native frames only. Coordinates are half-open, origin top left.
// Keep these rectangles fixed across the controls and single-effect trials.
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import sharp from 'sharp'

const root='artifacts/visual-regression/'
const cases=[
 ['E-medium','后坡',[654,98,828,157]],
 ['E-medium','左坡',[37,140,242,241]],
 ['E-medium','高台',[722,208,880,271]],
 ['E-focus','近景后坡',[526,19,722,69]],
 ['E-side','侧视后坡',[344,46,665,99]],
 ['G-focus','芒果树上层',[428,278,552,332]],
 ['G-focus','芒果树下缘',[393,368,528,399]],
 ['G-focus','两冠相接处',[450,405,525,437]],
 ['G-focus','苹果树下缘',[980,368,1122,414]],
 ['G-focus','步道路面',[774,461,863,581]],
 ['G-medium','远处树列',[471,78,717,191]],
 ['B-player','庭院苹果树',[22,131,104,201]],
 ['B-player','住宅墙面',[720,191,844,281]],
 ['C-medium','密林银杏',[519,363,573,413]],
 ['F-medium','街区银杏',[332,569,404,657]],
 ['F-medium','水帘上游',[755,174,848,259]],
 ['D-medium','海面',[422,198,619,245]],
 ['J-focus','横向铺石',[120,424,950,489]],
 ['J-focus','路口',[480,535,715,687]]
]
assert.equal(Number(process.argv[2]),85)
const titles={classic:'R51 原版',prior:'R84 完整档',cover:'草坡受光',relief:'枝团遮光',skirt:'保留冠顶天光',coast:'焦散复用',release:'R85 正式版'}
const dirs={classic:'audit51',prior:'audit84',release:'audit85'}
const versions={classic:'e2a582f6',prior:'ebd894b1',cover:'29455767',relief:'d260835b',skirt:'d5354175',coast:'7b786e6a'}
const rows=[],sections=[]
const raw={width:1280,height:720,channels:3}
sharp.cache(false)
sharp.concurrency(1)
const round=n=>Number(n.toFixed(3))
function measure({data,stem,hash,meta},ref,[x,y,X,Y]){
  let sum=0,sum2=0,changed=0,peak=0
  for(let j=y;j<Y;j++)for(let i=x;i<X;i++){
    const k=(j*raw.width+i)*3
    const v=.299*data[k]+.587*data[k+1]+.114*data[k+2]
    sum+=v
    sum2+=v*v
    const delta=Math.max(...[0,1,2].map(c=>Math.abs(data[k+c]-ref[k+c])))
    if(delta)changed++
    peak=Math.max(delta,peak)
  }
  const pixels=(Y-y)*(X-x),mean=sum/pixels
  return {stem,hash,sha:meta.sha,changed,peak,mean:round(mean),sd:round(Math.sqrt(Math.max(0,sum2/pixels-mean*mean)))}
}
async function read(lens,arm){
  const mode=arm==='classic'?'classic':'hq'
  const stem=(dirs[arm]??'trials85/probes/'+arm)+'/'+lens+'-'+mode
  const bytes=readFileSync(root+stem+'.png'),meta=JSON.parse(readFileSync(root+stem+'.json'))
  versions[arm]??=meta.sha
  assert.match(meta.sha,/^[a-f0-9]{40}$/)
  assert(meta.sha.startsWith(versions[arm]))
  assert.deepEqual([meta.map+'-'+meta.view,meta.width,meta.height,meta.mode,meta.time,meta.lite,meta.replacements],
    [lens,1280,720,mode,2,false,[]])
  const {data,info}=await sharp(bytes).removeAlpha().raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
  return {data,meta,stem,hash:createHash('sha256').update(bytes).digest('hex')}
}
for(const lens of new Set(cases.map(c=>c[0]))){
  const keys=['classic','prior']
  if('EGBJ'.includes(lens[0]))keys.push('cover')
  if('GBCFE'.includes(lens[0]))keys.push('relief','skirt')
  if(['D-medium','F-medium'].includes(lens))keys.push('coast')
  keys.push('release')
  const shots=await Promise.all(keys.map(key=>read(lens,key)))
  for(const {meta} of shots){
    for(const field of ['projection','matrix','objects','time'])assert.deepEqual(meta[field],shots[1].meta[field],lens+': '+field)
  }
  for(const [view,label,box] of cases){
    if(view!==lens)continue
    const [x,y,X,Y]=box
    const frames=shots.map(shot=>measure(shot,shots[1].data,box))
    if(lens==='J-focus')for(const f of frames.slice(2))assert.equal(f.changed,0,f.stem)
    rows.push({lens,label,box,frames})
    const left=Math.max(x-12,0),top=Math.max(y-12,0)
    const width=Math.min(X+12,1280)-left,height=Math.min(Y+12,720)-top
    let figures=''
    for(const [i,f] of frames.entries()){
      const png=await sharp(shots[i].data,{raw}).extract({left,top,width,height}).png().toBuffer()
      const style='left:'+100*(x-left)/width+'%;top:'+100*(y-top)/height+'%;width:'+100*(X-x)/width+'%;height:'+100*(Y-y)/height+'%'
      figures+='<figure><b>'+titles[keys[i]]+'</b><div><img alt="'+label+'" src="data:image/png;base64,'+png.toString('base64')+'"><i style="'+style+'"></i></div><figcaption>均值 '+f.mean+'　标准差 '+f.sd+'<br>变化 '+f.changed+' 像素　最大差 '+f.peak+'</figcaption></figure>'
    }
    sections.push('<section><h2>'+label+' <small>'+lens+'　'+box.join(' · ')+'</small></h2><article>'+figures+'</article></section>')
  }
}
writeFileSync(root+'trials85/effects.json',JSON.stringify({round:85,rows},null,2)+'\n')
writeFileSync('artifacts/PetitMaker-R85-effects.html',`<!doctype html>
<html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>PetitMaker R85 · 地表与树冠受光</title>
<style>
*{box-sizing:border-box}body{margin:3vw auto;padding:0 3vw;background:#f2f3ec;color:#173633;max-width:1620px;font:16px/1.6 system-ui}
strong,small{color:#59756b;letter-spacing:.08em}h1{margin:0;font-size:clamp(26px,4vw,52px)}p{max-width:58em}h2{font-size:21px}small{font-size:13px}
section{border-top:1px solid #bfcfc6;margin-top:28px}article{display:flex;gap:12px;overflow:auto;padding-bottom:8px}
figure{margin:0;flex:1;min-width:210px}div{position:relative;margin:8px 0}img{width:100%;display:block;image-rendering:pixelated}
i{position:absolute;outline:1px solid #ffed98}figcaption{font-variant-numeric:tabular-nums;color:#426459;font-size:14px}
</style><strong>PETITMAKER　/　R85</strong><h1>地表与树冠受光</h1>
<p>黄框对应原图 1280 × 720 中的固定取样区。左起为原版、上一版、独立试验和本轮结果。每项试验只启用一项改动。窄屏可横向浏览。</p>
<p>均值和标准差按亮度计算。变化像素和 RGB 单通道最大差均以 R84 为准。原版用于核验来源，调色差异也会计入。标准差增加只表示明暗分布更分散。</p>
${sections.join('')}</html>`)
console.log(rows.length,'regions')
