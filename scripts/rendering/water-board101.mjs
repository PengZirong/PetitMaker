// Render only the recorded pixels at their original size, with labels in the margins.
import {join} from 'node:path'
import sharp from 'sharp'
import {checkWater101} from './check-water101.mjs'

const [root,output]=process.argv.slice(2)
const results=await checkWater101(root)
const rows=[
  ['H','池畔聚落',300,180],
  ['K','溪谷栈桥',310,52],
]
const w=620,h=536,width=2*w+72,height=2*h+248,parts=[]
function caption(left,top,copy,size=20,fill='#edf9eb'){
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+(width-left)+'" height="'+(size+12)+'">'+
    '<text x="0" y="'+size+'" font-family="Noto Sans CJK SC" font-size="'+size+'" font-weight="500" fill="'+fill+'">'+copy+'</text></svg>'
  parts.push({input:Buffer.from(svg),left,top})
}
caption(24,13,'上池与下游　/　原尺寸近景',28)
caption(862,21,'同存档 · 同机位 · 晴天 · 2 秒 · 完整档',19,'#9cc9bd')
for(const [i,[k,name,left,top]] of rows.entries()){
  const y=60+i*(h+76)
  const {gap,lower,upper}=results[k]
  for(const [j,version] of [100,101].entries()){
    const x=24+j*(w+24)
    caption(x,y,k+'　'+name+'　·　R'+version,21,j?'#f5cf87':'#edf9eb')
    caption(x+300,y+2,'上下游绿蓝差　'+gap[j].toFixed(2),18,'#b9dacc')
    const input=await sharp(join(root,'audit'+version,k+'-focus-hq.png')).extract({left,top,width:w,height:h}).png().toBuffer()
    parts.push({input,left:x,top:y+34})
    caption(x,y+h+39,'上池亮度跨度　'+upper.samples[j].spread.toFixed(2)+'　　　下游检查区　'+lower.size.toLocaleString('en-US')+' 像素',17,'#b9dacc')
  }
}
caption(24,height-37,'绿蓝差为上下游窗口平均 G−B 的差值绝对值。亮度跨度取第 90 与第 10 百分位之差。两处下游检查区均无像素变化。',17,'#9cc9bd')
await sharp({create:{width,height,channels:3,background:'#102928'}}).composite(parts).webp({lossless:true,effort:4}).toFile(output)
