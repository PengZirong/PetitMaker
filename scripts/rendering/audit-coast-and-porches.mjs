// Native, matched crops. Keep the evidence for an isolated experiment
// separate from the image that ultimately entered the reviewed build.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import sharp from 'sharp'

assert.equal(Number(process.argv[2]),82)
const root='artifacts/visual-regression/'
const cases=[
 ['D-medium','海岸 · 凸出的湿沙',[187,305,219,324],'cape',[158,283,238,343]],
 ['L-medium','花街 · 同一沙岬',[168,251,192,271],'cape',[133,232,213,292]],
 ['D-player','海岸 · 干沙',[42,391,158,518]],
 ['L-side','花街 · 干沙',[22,413,112,513]],
 ['D-player','海岸 · 远浪',[52,80,244,213]],
 ['D-medium','海岸 · 中景浪尖',[368,208,490,249]],
 ['L-medium','花街 · 码头外浪',[336,186,454,218]],
 ['B-player','庭院 · 门柱',[686,209,709,300],'relief',[646,149,777,337]],
 ['B-player','庭院 · 窗檐下沿',[801,291,854,326],'relief',[778,231,876,341]],
 ['J-focus','花市 · 红门',[880,105,998,166],'relief',[828,61,1063,267]],
 ['J-focus','花市 · 右侧墙',[986,158,1023,224],'relief',[947,137,1046,247]],
 ['J-focus','花市 · 左侧拱门',[111,74,220,138],'relief',[96,54,236,176]],
 ['J-focus','花市 · 丁字口',[480,535,715,687]],
 ['J-focus','花市 · 下方铺石',[360,606,791,677]],
 ['J-focus','花市 · 横向铺石',[120,424,950,489]],
 ['J-focus','花市 · 招牌',[490,292,550,311]],
 ['J-focus','花市 · 柜台',[884,308,944,353]]
]
sharp.cache(false)
sharp.concurrency(1)
const round=v=>Math.round(v*1000)/1000
const y=(p,k)=>.299*p[k]+.587*p[k+1]+.114*p[k+2]
function sample(a,b,[x,y0,X,Y]){
 const count=(X-x)*(Y-y0)
 let sum=0,squared=0,changed=0,dark=0,peak=0,steep=0,vertical=0
 for(let j=y0;j<Y;j++)for(let i=x;i<X;i++){
   const k=3*(1280*j+i),v=y(b,k)
   sum+=v;squared+=v*v;dark+=Number(v<24)
   if(a.readUIntBE(k,3)!==b.readUIntBE(k,3))changed++
   if(j+1<Y){
     const jump=Math.abs(v-y(b,k+3840))
     peak=Math.max(peak,jump);steep+=Number(jump>45);vertical+=jump
   }
 }
 const mean=sum/count
 return {count,mean:round(mean),sd:round(Math.sqrt(Math.max(0,squared/count-mean*mean))),dark,changed,
   peak:round(peak),steep,vertical:round(vertical/((X-x)*(Y-y0-1)))}
}
const labels=['R51 Classic','R81 高清','独立试验','R82 高清']
const rows=[],cache=new Map()
async function load(stem){
 if(!cache.has(stem)){
   const meta=JSON.parse(readFileSync(root+stem+'.json'))
   const bytes=readFileSync(root+stem+'.png')
   const {data,info}=await sharp(bytes).removeAlpha().raw().toBuffer({resolveWithObject:true})
   assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
   assert.deepEqual([meta.width,meta.height,meta.time,meta.lite],[1280,720,2,false])
   cache.set(stem,{meta,bytes,data,hash:createHash('sha256').update(bytes).digest('hex')})
 }
 return cache.get(stem)
}
let body=''
for(const [lens,title,box,kind='control',crop=box] of cases){
 const arm='DL'.includes(lens[0])?'shoal':'eaves'
 const stems=['audit51/'+lens+'-classic','audit81/'+lens+'-hq','trials82/probes/'+arm+'/'+lens+'-hq','audit82/'+lens+'-hq']
 const ref=await load(stems[1]),frames=[]
 const [x,y0,X,Y]=crop
 const parts=[]
 for(const [i,stem] of stems.entries()){
   const {meta,bytes,data,hash}=await load(stem)
   for(const k of ['map','view','matrix','projection','renderer','objects'])assert.deepEqual(meta[k],ref.meta[k])
   if(i){
     for(const k of ['profile','calls','triangles'])assert.deepEqual(meta[k],ref.meta[k])
     assert.deepEqual(meta.replacements,[])
   }
   const stats=sample(ref.data,data,box)
   if(kind==='control'&&i>=2)assert.equal(stats.changed,0,title+' '+stem)
   if(kind!=='control'&&i===2)assert(stats.changed>0,title)
   frames.push({stem,hash,sha:meta.sha,...stats})
   const img=await sharp(bytes).extract({left:x,top:y0,width:X-x,height:Y-y0}).png().toBuffer()
   const text=kind==='control'?'与 R81 相差 '+stats.changed+' 点':kind==='cape'?'峰值 '+stats.peak+' · 陡变 '+stats.steep+' 对':
    '均值 '+stats.mean+' · 标准差 '+stats.sd
   parts.push('<figure><b>'+labels[i]+'</b><img alt="'+title+'" src="data:image/png;base64,'+img.toString('base64')+'"><figcaption>'+text+'</figcaption></figure>')
 }
 rows.push({lens,title,box,crop,kind,arm,frames})
 body+='<section><h2>'+title+'</h2><p>'+lens+' · 测量范围 ['+box.join(', ')+') · 相对 R81，整合版变化 '+frames[3].changed+' / '+frames[3].count+' 点。</p><div>'+parts.join('')+'</div></section>'
}
writeFileSync(root+'trials82/effects.json',JSON.stringify({round:82,rows},null,2))
writeFileSync('artifacts/PetitMaker-R82-effects.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>R82 · 湿沙、门廊和花市原路面</title>
<style>
body{margin:auto;max-width:1500px;background:#f3f5ef;color:#143532;font:16px/1.6 system-ui;padding:3vw}
h1{font-size:clamp(28px,4vw,50px);margin:8px 0}p{max-width:80ch;margin:.5em 0 1.2em}h2{margin-bottom:0}
section{border-top:1px solid #b5c7b9;margin:2em 0}div{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1.3vw}
figure{margin:0}img{display:block;width:100%;image-rendering:pixelated;margin:.6em auto}b{color:#236953}
figcaption{font-size:14px}@media(max-width:900px){div{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style><main><b>PETITMAKER · R82</b><h1>湿沙、门廊与花市原路面</h1>
<p>四列使用同一存档、相机和时间。第三列是单独调整湿沙反射或门廊受光的试验，第四列是实际交付的整合版。局部图取自 1280 × 720 原图，部分额外保留周边环境。统计范围以左上角为原点，不含右下边界。</p>
<p>亮度按 0.299R + 0.587G + 0.114B 计算。沙岬峰值取垂直相邻点的最大亮度差，陡变统计差值大于 45 的点对。控制区直接比对 RGB 三通道。各项仅用于核对变化范围。</p>
${body}</main></html>`)
console.log(rows.length,'matched crops')
