// Separate the two changes on the same medium view. Publish the strongest
// crown response per scene, including controls with no detectable response.
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {compare} from './verify-review.mjs'

const root=process.argv[2], output=process.argv[3]
const focus=process.argv[4]??'grove'
assert(['trunk','grove'].includes(focus))
const bark=focus==='trunk'
const width=384,height=192,rows=[],draw=[]
const ink='#f6f3e5',light='#9edbd3'
const text=(x,y,size,value,fill=ink)=>rows.push(`<text x="${x}" y="${y}" fill="${fill}" font-size="${size}">${value}</text>`)
text(20,36,24,(bark?'树干近地处':'树冠遮光')+'　 /　四景同机位拆分')
text(20,66,16,'每行选取'+(bark?'树根着色':'邻树遮光')+'前后差异最大的 384 × 192 区域。右侧数值表示整帧中任一通道相差至少 8 级的像素数。',light)
const x=[20,420,820]
;['R96　完整档','仅移除树根着色','R97　加入邻树遮光'].forEach((label,i)=>text(x[i],104,19,label))
const samples={}
for(const [i,key] of [...'GCFJ'].entries()){
  const records=['audit96','isolated/check','audit97'].map(dir=>join(root,dir,key+'-medium-hq'))
  const data=records.map(p=>JSON.parse(readFileSync(p+'.json')))
  for(const record of data)for(const field of ['map','mode','matrix','projection','time','width','height','calls','triangles']){
    assert.deepEqual(record[field],data[0][field])
  }
  const all=await Promise.all(records.map(path=>sharp(path+'.png').removeAlpha().raw().toBuffer()))
  const [a,b]=bark?all:all.slice(1)
  const stride=1281, sum=new Uint32Array(721*stride)
  for(let j=0;j<720;j++){
    let line=0
    for(let k=0;k<1280;k++){
      const t=(j*1280+k)*3,p=(j+1)*stride+k+1
      for(let c=0;c<3;c++)line+=Math.abs(a[t+c]-b[t+c])
      sum[p]=line+sum[p-stride]
    }
  }
  let best=0,left=448,top=264
  for(let j=0;j<=720-height;j+=8)for(let k=0;k<=1280-width;k+=8){
    const p=j*stride+k,q=p+stride*height
    const value=sum[q+width]-sum[q]-sum[p+width]+sum[p]
    if(value>best){best=value;left=k;top=j}
  }
  const y=158+i*252
  const trunk=compare(all),grove=compare(all.slice(1))
  samples[key]={trunk,grove,left,top}
  const label={G:'果园步道',C:'密林',F:'大型街区',J:'花市广场'}[key]
  text(20,y-13,18,key+'  '+label+'　('+left+', '+top+')')
  text(816,y-13,16,'树根变化 '+trunk.large+'　 /　 邻树变化 '+grove.large,light)
  for(const [col,path] of records.entries()){
    draw.push({input:await sharp(path+'.png').extract({left,top,width,height}).png().toBuffer(),left:x[col],top:y})
  }
}
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1224" height="1130" font-family="Noto Sans CJK SC"><rect width="100%" height="100%" fill="#102c28"/>'+rows.join('')+'</svg>'
await sharp(Buffer.from(svg)).composite(draw).png().toFile(output)
console.log(JSON.stringify(samples,null,2))
