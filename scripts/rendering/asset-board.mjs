// Crops only. No lighting, alignment or image enhancement after rendering.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const last=Number(process.argv[2]||25)
const rounds=[22,23,24,...(last>25?[25,last]:[25])]
const root='artifacts/visual-regression/'
const base='#112928', gap=9, w=428, h=300, pad=22
const cols=rounds.length, width=cols*(w+gap)-gap+2*pad
const layers=[]
const text=(content,x,y,size=22,ink='#f6f6db')=>layers.push({input:Buffer.from('<svg width="'+w+'" height="50"><text x="0" y="32" font-size="'+size+'" font-weight="600" font-family="Noto Sans CJK SC" fill="'+ink+'">'+content+'</text></svg>'),left:x,top:y})
for(const [i,r] of rounds.entries())text('R'+r+'    '+({22:'程序模型',23:'两件 CC0 试装',24:'板条椅与单石',25:'板条椅与双石'}[r]||'当前版本'),pad+i*(w+gap),10,24,r===last?'#ffd895':'white')
const shots=[['B-player','庭院   /   公园长凳',1430,516],['D-surf','海岸   /   石园青苔石',737,775],['D-player','沙滩   /   躺椅与伞影',465,479]]
for(const [row,[view,title,left,top]] of shots.entries()){
 const y=52+(h+58)*row
 text(title,pad,y)
 let basis
 for(const [i,r] of rounds.entries()){
   const name=root+'field'+r+'/'+view+'-hq'
   const m=JSON.parse(readFileSync(name+'.json'))
   const data=[m.matrix,m.projection,m.map,m.time,m.objects,m.width,m.height]
   basis??=data
   assert.deepEqual(data,basis)
   layers.push({input:await sharp(name+'.png').extract({left,top,width:w,height:h}).png().toBuffer(),left:pad+i*(w+gap),top:y+45})
 }
}
await sharp({create:{width,height:52+(h+58)*shots.length+10,channels:3,background:base}}).composite(layers).png().toFile('artifacts/asset-review.png')
