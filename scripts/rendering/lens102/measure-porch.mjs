// Additional image-space measurement on the unmodified frames.
// Measures the dark band beneath the porch. Independent of the lot corner.
import {createRequire} from 'node:module'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const sharp=createRequire(join(process.cwd(),'package.json'))('sharp')
const [root,...shots]=process.argv.slice(2)
assert(root&&shots.length)
async function measure(path,matchHash) {
  const png=readFileSync(path)
  const digest=createHash('sha256').update(png).digest('hex')
  if(matchHash)assert.equal(digest,matchHash)
  const {data,info:{width,height,channels}}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true})
  assert.equal(channels,3)
  const leftEdges=[.39,.41,.43]
  const rows=leftEdges.map(start=>{
    const left=Math.round(width*start),right=Math.round(width*(start+.03))
    let min=Infinity,row
    for(let y=Math.floor(height*.215);y<Math.ceil(height*.345);y++){
      let sum=0
      for(let x=left;x<=right;x++){
        const i=(y*width+x)*3
        sum+=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2]
      }
      if(sum<min){min=sum;row=y}
    }
    return row
  })
  const medianY=rows.toSorted((a,b)=>a-b)[1]/height
  return {path,digest,width,height,rows,medianY}
}
const player=await measure(join(root,'players/B.png'),'1068e3083aa0d3702c6102c1076f81844ce7f8e0df9dda05482669c8524934f2')
const prior=await measure(join(root,'porch/100-hq/porch.png'))
const current=[]
for(const dir of shots) {
  const {key,mode,sha,pngHash}=JSON.parse(readFileSync(join(dir,'pose.json')))
  assert.equal(key,'B')
  const m=await measure(join(dir,'frame.png'),pngHash)
  current.push({sha,mode,...m})
}
console.log(JSON.stringify({player,prior,current},null,2))
