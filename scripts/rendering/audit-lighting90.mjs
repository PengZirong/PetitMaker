import {crops104} from './details104.mjs'
// Show the scale of the changes on the official cameras separately
// from the isolated experiments. Only the third column is synthetic.
import {latestReview} from './review-range.mjs'
import {crops99} from './details99.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import sharp from 'sharp'

const end=Number(process.argv[2]??90)
assert(Number.isInteger(end)&&end>=90&&end<=latestReview)
const crops=end>=104?crops104:end>=99?crops99:end>=95?[
  ['C-player',372,310,'密林　·　银杏扇叶'],
  ['C-medium',340,268,'密林　·　视线远处'],
  ['G-focus',176,340,'果园步道　·　树行'],
  ['I-medium',0,280,'林间营地　·　近景树冠'],
  ['J-side',504,320,'花市广场　·　铺装复核'],
]:end===94?[
  ['E-medium',135,318,'阶地住宅　·　木屋与檐下'],
  ['F-medium',442,44,'大型街区　·　后排树下与屋面'],
  ['C-medium',410,73,'密林　·　远树间隙'],
  ['J-focus',785,49,'花市广场　·　门面与灯架'],
  ['J-side',504,320,'花市广场　·　铺装复核'],
]:end===93?[
  ['D-medium',0,520,'海岸　·　迎天树冠'],
  ['C-player',337,325,'密林　·　树冠交叠'],
  ['G-focus',176,340,'果园步道　·　近处绿冠'],
  ['G-medium',495,53,'果园步道　·　远处树列'],
  ['J-side',504,320,'花市广场　·　铺装复核'],
]:end===92?[
  ['G-focus',176,340,'果园步道　·　近处绿冠'],
  ['C-player',337,325,'密林　·　银杏与绿冠'],
  ['G-medium',495,53,'果园步道　·　远处树列'],
  ['D-medium',0,520,'海岸　·　开阔地冠顶偏暗'],
  ['J-side',504,320,'花市广场　·　侧面铺装检查'],
]:end===91?[
  ['G-side',40,520,'果园步道　·　树干与地面'],
  ['I-medium',0,280,'林间营地　·　近景树干'],
  ['B-player',880,280,'庭院　·　右侧树木'],
  ['J-side',504,320,'花市广场　·　侧面铺装检查'],
]:[
  ['B-player',519,53,'庭院　·　烟囱与青瓦'],
  ['E-medium',650,467,'阶地住宅　·　瓦片搭接'],
  ['G-side',40,517,'果园步道　·　树干与地面'],
  ['A-medium',320,430,'河谷　·　突岸与水面'],
]
const width=400,height=200
const layers=[]
const header='<rect width="100%" height="100%" fill="#122a26"/>'
let labels=''
function text(x,y,size,fill,value){
  labels+='<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+fill+'">'+value+'</text>'
}
const white='#f9f6e9',muted='#b6d0c7',gold='#ffcc76'
text(20,44,27,white,'PetitMaker　/　同机位受光细节')
text(20,80,18,muted,'左、中两列为高清实拍原像素。右列标出变化位置，蓝绿表示 RGB 最大通道差 1–7，金色表示至少 8。')
const columns=[20,430,840]
for(const [i,label] of ['R'+(end-1),'R'+end,'变化位置'].entries())text(columns[i],128,22,gold,label)
for(const [i,[camera,left,y,title]] of crops.entries()){
  const top=184+i*259
  const meta=[]
  const buffers=await Promise.all([end-1,end].map(async(round,j)=>{
    const path=(process.env.REVIEW_ROOT||'artifacts/visual-regression')+'/audit'+round+'/'+camera+'-hq'
    meta.push(JSON.parse(readFileSync(path+'.json')))
    const input=await sharp(path+'.png').extract({left,top:y,width,height}).removeAlpha().raw().toBuffer()
    layers.push({input,left:columns[j],top,raw:{width,height,channels:3}})
    return input
  }))
  for(const k of ['matrix','projection','time','map','width','height'])assert.deepEqual(meta[0][k],meta[1][k])
  assert.deepEqual([meta[1].width,meta[1].height],[1280,720])
  const [a,b]=buffers
  const mask=Buffer.alloc(width*height*3)
  let changed=0,large=0
  for(let p=0;p<a.length;p+=3){
    const d=Math.max(...[0,1,2].map(c=>Math.abs(a[p+c]-b[p+c])))
    if(d)changed++
    if(d>=8)large++
    mask.set(d>=8?[255,204,118]:d?[64,151,146]:[12,30,28],p)
  }
  layers.push({input:mask,left:columns[2],top,raw:{width,height,channels:3}})
  text(columns[0],top-14,19,white,title)
  text(columns[1],top-14,16,muted,camera+'　('+left+', '+y+')')
  text(columns[2],top-14,16,muted,'变化 '+changed+' 点　·　其中差值至少 8 的有 '+large+' 点')
  console.log(camera,changed,large)
}
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1260" height="'+(145+259*crops.length)+'" font-family="Noto Sans CJK SC">'+header+labels+'</svg>'
const file='artifacts/PetitMaker-R'+end+'-lighting.png'
await sharp(Buffer.from(svg)).composite(layers).png().toFile(file)
for(const {input,left,top} of layers){
  const result=await sharp(file).extract({left,top,width,height}).removeAlpha().raw().toBuffer()
  assert(result.equals(input))
}
