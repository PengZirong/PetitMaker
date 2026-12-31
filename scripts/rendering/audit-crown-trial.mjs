// Fixed windows on the original 1280x720 C camera. A high-contrast step
// counts any boundary, including painted leaves. Review the images too.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'

const root=process.env.ARTIFACTS||'artifacts'
const windows={
  ginkgo:[519,371,665,497], left:[398,296,483,379], right:[959,374,1084,487],
  grass:[421,505,490,594], trunk:[321,546,368,562]
}
function metrics(data,[x0,y0,x1,y1]){
  const gray=i=>.299*data[i]+.587*data[i+1]+.114*data[i+2]
  let sum=0,squares=0,sat=0,jumps=0
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const i=3*(1280*y+x)
    const v=gray(i)
    sum+=v
    squares+=v*v
    const [r,g,b]=data.subarray(i,i+3)
    const hi=Math.max(r,g,b)
    if(hi)sat+=255*(hi-Math.min(r,g,b))/hi
    if(y>y0&&Math.abs(v-gray(i-3840))>=15)jumps++
  }
  const count=(x1-x0)*(y1-y0),adjacent=count-(x1-x0),mean=sum/count
  return {count,mean,sd:Math.sqrt(squares/count-mean*mean),saturation:sat/count,
    adjacent,jumps,jumpPercent:100*jumps/adjacent}
}

const results=[]
let reference
const end=Number(process.argv[2]||70)
assert(end===70||end===72)
for(const label of (end===70?['69','70-facets','70']:['70','71','72'])){
  const prefix=join(root,'visual-regression','audit'+label,'C-player-hq')
  const meta=JSON.parse(readFileSync(prefix+'.json'))
  reference??=meta
  for(const k of ['map','view','mode','matrix','projection','width','height','time','objects']){
    assert.notEqual(meta[k],undefined)
    assert.deepEqual(meta[k],reference[k])
  }
  const bytes=readFileSync(prefix+'.png')
  const {data,info}=await sharp(bytes).removeAlpha().raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
  const regions=Object.fromEntries(Object.entries(windows).map(([k,w])=>[k,metrics(data,w)]))
  results.push({label,sha:meta.sha,png:createHash('sha256').update(bytes).digest('hex'),regions,
    fruitContrast:Math.abs(regions.left.mean-regions.right.mean)})
  console.log(label,regions.ginkgo.jumpPercent,regions.ginkgo.saturation,results.at(-1).fruitContrast)
}
writeFileSync(join(root,'catalog-audit','crown-trial-R'+end+'.json'),JSON.stringify({windows,results},null,2))
