// Fixed rectangles chosen from the R74 originals prior to the highlight
// trial. R=255 is a channel-endpoint statistic, not a measure of white.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import sharp from 'sharp'

const [dir,output,prior=dir?.endsWith('/audit76')?'75':'74']=process.argv.slice(2)
const extended=Number(prior)>=75
assert(Number.isInteger(Number(prior))&&Number(prior)>=74)
assert(dir&&output)
const root='artifacts/visual-regression'
const rows=[]
for(const [label,lens,rect] of [
  ['街区土路','F-medium',[677,491,746,528]],
  ['密林土路','C-player',[818,628,903,710]],
  ['果园土路','G-focus',[724,428,812,479]],
  ['银杏','C-player',[519,371,665,497]],
  ['花冠','H-focus',[1147,6,1269,123]],
  ['门灯','B-player',[718,170,744,196]],
  // Added after the first visual review to check for lost texture on dry sand.
  ['干沙','D-player',[42,391,158,518]],
  ...(extended?[['街边干沙','L-side',[22,413,112,513]]]:[]),
]){
  const shots=[]
  const [left,top,x1,y1]=rect,width=x1-left,height=y1-top
  let ref
  for(const [path,mode] of [[join(root,'audit51'),'classic'],[join(root,'audit74'),'hq'],...(extended?[[join(root,'audit'+prior),'hq']]:[]),[dir,'hq']]){
    const base=join(path,lens+'-'+mode)
    const meta=JSON.parse(readFileSync(base+'.json'))
    ref??=meta
    for(const k of ['map','view','width','height','time','objects','renderer','matrix','projection']){
      assert.deepEqual(meta[k],ref[k])
    }
    assert.deepEqual([meta.width,meta.height,meta.mode,meta.lite],[1280,720,mode,false])
    if(mode==='hq')assert.equal(meta.profile.remodel,false)
    const image=readFileSync(base+'.png')
    const data=await sharp(image).extract({left,top,width,height}).removeAlpha().raw().toBuffer()
    let sum=0,sum2=0,red=0,near=0,clip=0,maxR=0,minR=255
    const n=width*height
    assert.equal(data.length,n*3)
    for(let i=0;i<data.length;i+=3){
      const r=data[i],g=data[i+1],b=data[i+2],y=.2126*r+.7152*g+.0722*b
      sum+=y;sum2+=y*y
      near+=r>=254
      red+=r===255
      clip+=Math.max(r,g,b)===255
      maxR=Math.max(r,maxR);minR=Math.min(r,minR)
    }
    shots.push({mode,sha:meta.sha,hash:createHash('sha256').update(image).digest('hex'),
      n,red,clip,...(extended?{near,nearPct:100*near/n}:{}),redPct:100*red/n,minR,maxR,mean:sum/n,sd:Math.sqrt(Math.max(0,sum2/n-(sum/n)**2))})
  }
  rows.push({label,lens,rect,shots})
  console.log(label,shots.map(s=>[s.redPct,s.mean,s.sd].map(a=>a.toFixed(2)).join('/')).join(' → '))
}
writeFileSync(output,JSON.stringify(rows,null,2))
