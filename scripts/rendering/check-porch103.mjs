// Diagnostic only. Run from the checkout on two lens102 B HQ captures.
// For isolated porch changes, require unchanged pixels outside the landing.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {join,resolve} from 'node:path'
const sharp=createRequire(resolve('package.json'))('sharp')
const args=process.argv.slice(2)
const isolated=args[0]==='--isolated'
if(isolated)args.shift()
assert.equal(args.length,2,'node check-porch103.mjs [--isolated] BEFORE-B-hq AFTER-B-hq')
const W=1032,H=793
let ref
const frames=[]
for(const dir of args){
  const pose=JSON.parse(readFileSync(join(dir,'pose.json')))
  const {key,mode,sourceHash,plan,entry,landing,actual,pngHash}=pose
  assert.deepEqual([key,mode,actual.time],['B','hq',2])
  const stamp={key,mode,sourceHash,plan,entry,landing,actual}
  ref??=stamp
  assert.deepEqual(stamp,ref)
  const png=readFileSync(join(dir,'frame.png'))
  assert.equal(createHash('sha256').update(png).digest('hex'),pngHash)
  const {info,data}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.width,info.height,info.channels],[W,H,3])
  frames.push(data)
}
function measure([x0,y0,x1,y1]){
  let count=0,peak=0,dy=0,drb=0
  const size=(x1-x0)*(y1-y0)
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const i=3*(y*W+x)
    const r=frames[1][i]-frames[0][i]
    const g=frames[1][i+1]-frames[0][i+1]
    const b=frames[1][i+2]-frames[0][i+2]
    if(r||g||b) count++
    peak=Math.max(peak,Math.abs(r),Math.abs(g),Math.abs(b))
    dy+=.2126*r+.7152*g+.0722*b
    drb+=r-b
  }
  return {size,count,peak,meanLumaShift:dy/size,meanRedMinusBlueShift:drb/size}
}
const boxes={
  frame:[0,0,W,H],landingBounds:[165,117,707,218],
  left:[202,165,290,189],centre:[382,159,484,181],right:[580,154,662,177],
  door:[365,15,491,111],path:[315,227,575,282],grass:[46,229,221,291],
}
const stats=Object.fromEntries(Object.entries(boxes).map(([key,box])=>[key,{box,...measure(box)}]))
console.log(JSON.stringify(stats,null,2))
assert(stats.centre.count>0 && stats.centre.meanRedMinusBlueShift>0,'no warm return')
assert(stats.left.meanLumaShift<0 && stats.right.meanLumaShift<0,'no falloff on the flanks')
if(isolated){
  assert.equal(stats.frame.count,stats.landingBounds.count,'changes outside landing bounds')
  for(const key of ['door','path','grass'])assert.equal(stats[key].count,0,key)
}
