// Compare the actual editor buffers. Bounds are in 720p source pixels,
// excluding the right and lower edges. No image registration or grading.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {readFileSync,writeFileSync} from 'node:fs'
import sharp from 'sharp'

const n=Number(process.argv[2])
assert(Number.isInteger(n)&&n>=77)
const root=process.env.REVIEW_ROOT||'artifacts/visual-regression'
const folder=join(root,'trials'+n)
const masks={
  'D-medium':{name:'海岸内湾',box:[150,235,312,330]},
  'L-medium':{name:'花街左岸',box:[26,220,297,271]},
  'D-player':{name:'海岸干沙',box:[42,391,158,518],dry:true},
  'L-side':{name:'花街干沙',box:[22,413,112,513],dry:true},
}
const read=p=>JSON.parse(readFileSync(p+'.json'))
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const strips=[], records=[]
const stat=(a,b,[x0,y0,x1,y1])=>{
  let rgb=0,peak=0,strong=0,sum=0,point
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const p=3*(y*1280+x)
    const d=Math.max(...[0,1,2].map(i=>Math.abs(a[p+i]-b[p+i])))
    if(d){rgb++;sum+=d}
    if(d>6)strong++
    if(d>peak){peak=d;point=[x,y]}
  }
  return {pixels:(x1-x0)*(y1-y0),rgb,strong,peak,point,meanPeak:sum/((x1-x0)*(y1-y0))}
}
const extract=async(stem,reference)=>{
  const meta=read(stem), png=readFileSync(stem+'.png')
  if(reference)for(const k of ['map','view','objects','width','height','projection','matrix','renderer','time']){
    assert.deepEqual(meta[k],reference[k],stem+' '+k)
  }
  const {data,info}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
  return {meta,png,data,hash:digest(png)}
}
const keys=process.argv[3]||'ABCDEFGHIJKL'
for(const key of keys){
  for(const view of 'ABCD'.includes(key)?['medium','player']:['medium','focus','side']){
    const id=key+'-'+view
    const src=(r,m='hq')=>join(root,'audit'+r,id+'-'+m)
    const classic=await extract(src(51,'classic'))
    const before=await extract(src(n-1),classic.meta)
    const after=await extract(src(n),classic.meta)
    assert.equal(digest(readFileSync(src(n,'classic')+'.png')),classic.hash)
    for(const shot of [before,after]){
      assert.equal(shot.meta.lite,false)
      assert.equal(shot.meta.profile.remodel,false)
      assert.deepEqual(shot.meta.replacements,[])
    }
    const images=[classic,before,after]
    const record={id,shots:images.map(x=>({hash:x.hash,sha:x.meta.sha})),all:stat(before.data,after.data,[0,0,1280,720])}
    if(Object.hasOwn(masks,id)){
      const {box,name,dry}=masks[id]
      const [left,top,right,bottom]=box
      const region=stat(before.data,after.data,box)
      if(dry)assert.equal(region.rgb,0,id+' dry control')
      record.region={name,box,...region}
      const width=right-left,height=bottom-top
      const cuts=await Promise.all(images.map(({png})=>sharp(png).extract({left,top,width,height})
        .png().toBuffer().then(buf=>'<img width="'+(width*2)+'" height="'+(height*2)+'" alt="'+name+'" src="data:image/png;base64,'+buf.toString('base64')+'">')))
      strips.push('<section><h2>'+name+' · '+id+'</h2><p>矩形 ['+box.join(', ')+')，共 '+region.pixels+' 像素。R'+n+' 与上轮有 '+region.rgb+
        ' 处 RGB 不同，其中 '+region.strong+' 处最大通道差超过 6。最大差值 '+region.peak+'。</p><div>'+
        cuts.map((image,i)=>'<figure><figcaption>'+['Classic','R'+(n-1),'R'+n][i]+'</figcaption>'+image+'</figure>').join('')+'</div></section>')
    }
    console.log(id,record.all.rgb,record.all.strong,record.region?.rgb??'-')
    records.push(record)
  }
}
if(!process.argv[3]){
  assert.equal(records.length,32)
  assert.equal(strips.length,4)
  writeFileSync(join(folder,'shore.json'),JSON.stringify(records,null,2))
  const html='<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<title>R'+n+' 湿沙与干沙</title><style>body{background:#f4f2e9;color:#143a36;max-width:1720px;margin:2vw auto;padding:16px;font:16px/1.6 system-ui,sans-serif}section{border-top:1px solid #bac6be;margin-top:32px}div{display:flex;gap:12px;overflow:auto;background:#133e3b;padding:16px}figure{margin:0;flex:1;text-align:center;color:white}img{image-rendering:pixelated;display:block;margin:auto}figcaption{padding-bottom:10px}</style>'+
    '<h1>R'+n+' · 湿沙与干沙</h1><p>相同存档、相机和时钟。原始 1280 × 720 画面的无损裁切，按最近邻放大两倍。坐标从左上起算，不含右边与下边。变化像素数反映影响范围，不参与评分。</p>'+strips.join('')+'</html>'
  writeFileSync('artifacts/PetitMaker-R'+n+'-shore.html',html)
}
