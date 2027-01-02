// Matched native crops. The isolated attempts below belong to R81 only.
// The full-size inputs are also archived for independent decoding.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import sharp from 'sharp'

const n=Number(process.argv[2])
assert.equal(n,81)
sharp.cache(false)
sharp.concurrency(1)
const root='artifacts/visual-regression/', dir=root+'trials81/'
const useTrees=process.env.CROWNS!=='0'
const groups=[
 ['D-player','salt','海岸 · 外浪',[52,80,244,213],'wave'],
 ['D-medium','salt','海岸 · 沙岬',[187,305,219,324],'dry'],
 ['D-medium','salt','海岸 · 远浪',[368,208,490,249],'wave'],
 ['L-medium','salt','花街 · 码头外浪',[336,186,454,218],'wave'],
 ['K-focus','mist','栈桥 · 帘面交界',[777,260,786,273],'seam'],
 ['K-focus','mist','栈桥 · 下方衔接',[782,275,783,285],'seam'],
 ['H-focus','mist','池畔 · 左下岸角',[509,507,532,522],'dry'],
 ['J-focus','depth','花市 · 丁字路口',[480,535,715,687],'road'],
 ['C-player','depth','密林 · 果树交界',[144,285,316,413],'crown'],
 ['G-focus','depth','果园 · 同一树冠左侧',[378,282,443,410],'crown'],
 ['G-focus','depth','果园 · 同一树冠右侧',[476,282,541,410],'crown'],
 ['H-focus','depth','池畔 · 右上角粉花',[1140,7,1278,98],'petals'],
 ['H-focus','petals','池畔 · 抑制花瓣迎光增量',[1140,7,1278,98],'petals'],
 ['I-focus','depth','营地 · 营火左侧的杉树',[12,188,169,412],'crown'],
]
const names=['R51 Classic','R80 高清','单项试验','R81 高清']
const stats={round:n,useTrees,rows:[]}
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const r3=v=>Math.round(v*1000)/1000
const yAt=(f,x,y)=>{
 const i=3*(y*1280+x)
 return .299*f[i]+.587*f[i+1]+.114*f[i+2]
}
function measure(a,b,[x,y,X,Y]){
 let changed=0,peak=0,white=0,high=0,dark=0,sum=0,run=0,longest=0,run2=0,longest2=0
 let jump=0,edge=0,worst=0,count=0,square=0
 for(let i=x;i<X;i++){
   let top=0
   for(let j=y;j<Y;j++){
     const k=(1280*j+i)*3
     const l=yAt(b,i,j),next=yAt(b,i+1,j),left=yAt(b,i-1,j)
     const d=Math.abs(l-next)
     if(a.readUIntBE(k,3)!==b.readUIntBE(k,3))changed++
     white+=Number(Math.min(b[k],b[k+1],b[k+2])>=240)
     high+=Number(Math.max(b[k],b[k+1],b[k+2])>=254)
     dark+=Number(l<24)
     sum+=l;square+=l*l;count++
     top=Math.max(top,l)
     peak=Math.max(peak,Math.abs(l-yAt(a,i,j)))
     jump+=d;edge=Math.max(edge,d)
     worst=Math.max(worst,(left+next)*.5-l)
   }
   run=top>209?run+1:0
   longest=Math.max(longest,run)
   run2=top>193?run2+1:0
   longest2=Math.max(longest2,run2)
 }
 const mean=sum/count
 return {count,changed,peak:r3(peak),white,high,dark,mean:r3(mean),sd:r3(Math.sqrt(Math.max(0,square/count-mean*mean))),
   longest,longest2,step:r3(jump/count),maxStep:r3(edge),dip:r3(worst)}
}
let body=''
for(const [lens,arm,title,box,kind] of groups){
 const stems=['audit51/'+lens+'-classic','audit80/'+lens+'-hq','trials81/probes/'+arm+'/'+lens+'-hq','audit81/'+lens+'-hq']
 const shots=stems.map(stem=>JSON.parse(readFileSync(root+stem+'.json')))
 for(const [i,shot] of shots.entries()){
   assert.deepEqual([shot.width,shot.height,shot.time,shot.lite],[1280,720,2,false])
   for(const k of ['map','view','matrix','projection','renderer','objects'])assert.deepEqual(shot[k],shots[1][k])
   if(i){
     assert.deepEqual(shot.profile,shots[1].profile)
     assert.deepEqual(shot.replacements,[])
   }
 }
 const frames=[]
 for(const stem of stems){
   const bytes=readFileSync(root+stem+'.png')
   const raw=await sharp(bytes).removeAlpha().raw().toBuffer()
   frames.push({raw,bytes})
 }
 const values=frames.map(({raw})=>measure(frames[1].raw,raw,box))
 const record={title,kind,box,lens,arm,frames:stems.map((stem,i)=>({stem,sha:shots[i].sha,hash:digest(frames[i].bytes),...values[i]}))}
 const [x,y,X,Y]=box
 if(kind==='dry'||kind==='road')assert.equal(values[2].changed,0,lens)
 if(kind==='wave'){
   assert(values[2].longest<values[1].longest)
   assert(values[2].longest2>=.95*values[1].longest2)
 }
 const pad=kind==='seam'?16:kind==='dry'?20:0
 const crop={left:x-pad,top:y-pad,width:X-x+2*pad,height:Y-y+2*pad}
 record.crop=crop
 const figs=[]
 for(const [i,{bytes}] of frames.entries()){
   const uri=(await sharp(bytes).extract(crop).png().toBuffer()).toString('base64')
   const t=values[i]
   const metric=kind==='petals'?'近白 '+t.white+'，单通道高亮 '+t.high:kind==='seam'?'平均跳变 '+t.step+'，最大 '+t.maxStep:kind==='wave'?'强白带 '+t.longest+'，浅白带 '+t.longest2:
     kind==='crown'?'平均亮度 '+t.mean+'，标准差 '+t.sd:'对 R80 变化 '+t.changed+' 点'
   figs.push('<figure><b>'+names[i]+'</b><img alt="'+title+'" src="data:image/png;base64,'+uri+'"><figcaption>'+metric+'</figcaption></figure>')
 }
 stats.rows.push(record)
 body+='<section><h2>'+title+'</h2><p>'+lens+' · 统计区域 ['+[x,y,X,Y].join(', ')+')'+(pad?'，显示时四周另留 '+pad+' 像素。':'。')+
  '整合后相对 R80 改变 '+values[3].changed+' / '+values[3].count+' 像素。</p><div class="grid">'+figs.join('')+'</div></section>'
 console.log(lens,kind,values.map(f=>[f.changed,kind==='wave'?f.longest:kind==='seam'?f.step:f.sd]))
}
writeFileSync(dir+'effects.json',JSON.stringify(stats,null,2))
writeFileSync('artifacts/PetitMaker-R81-effects.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>R81 · 离岸浪尖、水帘和树冠</title>
<style>
body{margin:auto;padding:3vw;max-width:1500px;font:16px/1.6 system-ui;background:#f3f5ee;color:#163a36}
h1{font-size:clamp(25px,4vw,46px);margin:.25em 0}h2{margin-bottom:0}p{max-width:80ch;margin:.45em 0 1em}section{border-top:1px solid #b5c7b9;margin:2em 0}
.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1vw}figure{margin:0}img{width:100%;display:block;image-rendering:pixelated;margin:.4em auto}
b{color:#226d5c}figcaption{font-size:14px}@media(max-width:930px){.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}}
</style><main><b>PETITMAKER · R81</b><h1>浪尖、水帘和树冠</h1>
<p>同存档和同一机位的原生截图，固定在第 2 秒。第三列依次试验离岸浪尖、水帘散射和树冠受光。树冠试验${useTrees?'已纳入本轮。':'未纳入本轮。'}第四列为最终整合效果。</p>
<p>以左上为原点，不计右下边界。亮度取 0.299R + 0.587G + 0.114B。强白带与浅白带为每列最高亮度超过 209 和 193 的最长连续列数。水帘跳变取每点与右邻亮度差的绝对值。近白指三个通道都不低于 240，单通道高亮指至少一个通道达到 254。各项用于定位变化，独立评审另行评分。</p>${body}</main></html>`)
