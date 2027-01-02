// node scripts/rendering/audit-leaf-relief.mjs 83
// R82 daylight rectangles were selected before inspecting the bough experiment.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import sharp from 'sharp'

assert.equal(Number(process.argv[2]),83)
const root='artifacts/visual-regression/'
const width=1280,height=720
const views={
  'C-player':{
    title:'密林 · 玩家视角',
    leaf:[['银杏黄冠',[551,357,648,411]],['果树绿冠',[277,367,347,411]]],
    layers:[['银杏黄冠',[519,371,665,497]],['果树绿冠',[245,404,359,476]]],
    control:[['果实',[252,515,261,523]],['树干',[328,553,340,565]],
      ['粉花',[375,66,421,103]],['杉树',[695,100,740,158]]]
  },
  'C-medium':{
    title:'密林 · 中景',
    leaf:[['中距黄冠',[524,333,571,355]],['中距绿冠',[618,350,652,375]],
      ['近处黄冠',[876,472,942,508]],['近处绿冠',[865,565,932,601]]],
    layers:[['中距黄冠',[510,348,570,424]],['近处绿冠',[836,587,938,653]]],
    control:[['粉花',[251,606,343,661]],['草地',[284,520,481,549]]]
  },
  'G-focus':{
    title:'果园步道 · 近景',
    leaf:[['芒果树',[404,463,557,549]],['苹果树',[1073,244,1189,299]]],
    layers:[['芒果树',[378,282,541,410]],['苹果树',[1047,291,1180,378]]],
    control:[['芒果',[687,536,702,561]],['苹果',[1086,564,1114,587]],
      ['树干',[697,107,720,166]],['土路',[722,439,832,500]]]
  },
  'J-focus':{
    title:'花市广场 · 近景',
    leaf:[['远处黄冠',[868,13,950,32]],['远处绿冠',[1033,27,1112,67]]],
    control:[['横向铺石',[120,424,950,489]],['丁字口铺石',[480,535,715,687]],
      ['粉花',[663,58,766,126]],['招牌',[490,292,550,311]]]
  }
}
const groups={leaf:'树冠内部',layers:'枝叶叠层',control:'对照区'}
const names=['R51 原版','R82 完整档','bough 独立候选','R83 完整档']
const dirs=['audit51','audit82','trials83/probes/bough','audit83']
const revisions=[]
const raw={width,height,channels:3}
sharp.concurrency(1)
sharp.cache(false)

async function load(lens,index){
  const mode=index===0?'classic':'hq'
  const stem=dirs[index]+'/'+lens+'-'+mode
  const meta=JSON.parse(readFileSync(root+stem+'.json','utf8'))
  const bytes=readFileSync(root+stem+'.png')
  const hash=createHash('sha256').update(bytes).digest('hex')
  assert.match(meta.sha,/^[0-9a-f]{40}$/,stem)
  revisions[index]??=meta.sha
  assert.equal(meta.sha,revisions[index],stem)
  assert.deepEqual([meta.map+'-'+meta.view,meta.mode,meta.width,meta.height,meta.time,meta.lite,
    meta.profile.environment,meta.replacements],[lens,mode,width,height,2,false,'day',[]],stem)
  const {data,info}=await sharp(bytes).removeAlpha().raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.width,info.height,info.channels],[width,height,3],stem)
  return {stem,hash,meta,data}
}

const round=v=>Math.round(v*1000)/1000
function measure({stem,hash,meta,data},reference,[x,y,X,Y]){
  let changed=0,sum=0,squared=0
  for(let j=y;j<Y;j++)for(let k=3*(j*width+x);k<3*(j*width+X);k+=3){
    if(data.readUIntBE(k,3)!==reference.readUIntBE(k,3))changed++
    const v=.299*data[k]+.587*data[k+1]+.114*data[k+2]
    sum+=v
    squared+=v*v
  }
  const count=(X-x)*(Y-y),mean=sum/count
  return {stem,hash,sha:meta.sha,changed,sd:round(Math.sqrt(Math.max(0,squared/count-mean*mean))),mean:round(mean)}
}

// Compare candidate and release pixels directly. Equal change counts or rounded
// means do not establish identical crops. Never substitute the trial for R83.
const rows=[],failures=[]
let body='',candidateMatches=0,candidateChanges=0,releaseChanges=0
for(const [lens,view] of Object.entries(views)){
  const shots=[]
  for(const i of dirs.keys())shots.push(await load(lens,i))
  const ref=shots[1]
  for(const [i,shot] of shots.entries()){
    for(const key of ['matrix','projection','renderer','objects','trees',...(i?['profile']:[])]){
      assert.notEqual(ref.meta[key],undefined,key)
      assert.deepEqual(shot.meta[key],ref.meta[key],shot.stem+' '+key)
    }
  }
  body+='<section id="'+lens+'"><h2>'+view.title+' <small>'+lens+'</small></h2>'
  for(const kind of Object.keys(groups))for(const [label,box] of view[kind]??[]){
    const [x,y,X,Y]=box,w=X-x,h=Y-y
    const frames=shots.map(shot=>measure(shot,ref.data,box))
    rows.push({lens,kind,label,box,frames})
    const same=measure(shots[3],shots[2].data,box).changed===0
    const changed=frames[3].changed
    const title=groups[kind]+' · '+label
    let status
    if(kind==='control'){
      const failed=frames[2].changed||changed
      if(failed)failures.push(lens+' '+label)
      status=failed?'对照区出现变化，需复核':'候选与本版均与 R82 相同'
    }else{
      if(frames[2].changed)candidateChanges++
      if(changed)releaseChanges++
      if(same&&changed)candidateMatches++
      status=!changed?'与 R82 相同':same?'与候选相同':'与候选及 R82 均有差异'
    }
    body+='<article><h3>'+title+'</h3><p>['+box.join(', ')+') · '+w+' × '+h+' 像素 · '+status+'</p><div class="grid">'
    for(const [i,frame] of frames.entries()){
      const crop=await sharp(shots[i].data,{raw}).extract({left:x,top:y,width:w,height:h}).png().toBuffer()
      const alt=view.title+' · '+title+' · '+names[i]
      body+='<figure><b>'+names[i]+'</b><div class="tile"><img alt="'+alt+'" width="'+w+'" height="'+h+
        '" src="data:image/png;base64,'+crop.toString('base64')+'"></div><figcaption>变化 '+frame.changed+' / '+(w*h)+
        ' 像素<br>均值 '+frame.mean.toFixed(3)+' · 标准差 '+frame.sd.toFixed(3)+'</figcaption></figure>'
    }
    body+='</div></article>'
  }
  body+='</section>'
}
const controls=rows.filter(row=>row.kind==='control').length
const count=rows.length-controls
const nav=Object.entries(views).map(([lens,v])=>'<a href="#'+lens+'">'+v.title+'</a>').join(' ')
const summary=failures.length?'对照区出现差异，请复核 '+failures.join('、')+'。':
  controls+' 个对照区内，候选与本版相对 R82 的变化像素均为 0。'
writeFileSync(root+'trials83/effects.json',JSON.stringify({round:83,rows},null,2)+'\n')
writeFileSync('artifacts/PetitMaker-R83-effects.html',`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PetitMaker R83 · 叶冠局部对照</title>
<style>
body{margin:auto;max-width:1440px;background:#f4f6f0;color:#19362e;font:16px/1.6 system-ui;padding:3vw}
h1{font-size:clamp(28px,4vw,48px);margin:.2em 0}h2{margin:1.7em 0 .3em}h3{margin:0}
small,figcaption{font-size:14px;color:#425f55;font-variant-numeric:tabular-nums}
p{max-width:80ch;margin:.35em 0 1em}a,b{color:#165f4e}a{margin-right:1.3em}
article{padding:1.2em 0;border-top:1px solid #becfc2;break-inside:avoid}
.grid{display:grid;grid-template-columns:repeat(4,minmax(220px,1fr));gap:1vw;overflow-x:auto}
figure{margin:0;min-width:0}.tile{background:#e3ebe0;margin:.5em 0;min-height:92px;display:grid;grid-template-columns:minmax(0,1fr);place-items:center}
img{display:block;max-width:100%;height:auto;image-rendering:pixelated}
input:checked~section img{width:100%}
nav{margin:1.5em 0 .7em}label{cursor:pointer}
</style></head><body>
<b>PETITMAKER · R83</b><h1>树冠内部与叠层边缘</h1>
<p>以 R82 完整档为基准。共 ${count} 个树冠与叠层选区，独立候选改变了 ${candidateChanges} 个，本版改变了 ${releaseChanges} 个。其中 ${candidateMatches} 个选区在本版与候选中逐像素相同且均有变化。${summary}</p>
<p>四列依次为 ${names.map((name,i)=>name+' '+revisions[i].slice(0,8)).join('、')}。第三列单独展示叶片受光试验，第四列取自实际交付画面。局部相同只能说明该选区的显示结果一致。</p>
<p>图像按原始分辨率裁自 1280 × 720 的同机位白天截图，场景时间为 2 秒。坐标从左上角起算，不含右、下边界。RGB 任一通道与 R82 不同即计一个变化像素。亮度取 0.299R + 0.587G + 0.114B，标准差按选区全部像素计算。</p>
<p>选区可能包含背景、阴影和光晕。标准差升高也可能源于锯齿，静帧无法判断转镜闪烁。勾选下方选项可放大小选区，宽图随列宽缩放。窄屏可左右滑动比较四列。</p>
<nav>${nav}</nav>
<input type="checkbox" id="zoom"><label for="zoom">放大小选区至列宽</label>
${body}</body></html>`)
console.log(rows.length,'matched crops.',summary)
assert.equal(failures.length,0,summary)
