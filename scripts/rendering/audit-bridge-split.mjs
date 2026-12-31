// Compare the two independent R79 experiments with the integrated
// K close-up. Fail on overlapping or unexplained RGB changes.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import sharp from 'sharp'

const root='artifacts/visual-regression/'
const directories=['audit78','trials79/control/rails','trials79/control/spray','audit79']
const sources=[], frames=[]
let previous
for(const [i,dir] of directories.entries()){
  const path=dir+'/K-focus-hq'
  const shot=JSON.parse(readFileSync(root+path+'.json'))
  assert.equal(shot.sha.slice(0,8),['e2abc10a','b6a7f348','9d4a376b','d298fe64'][i])
  assert.deepEqual([shot.width,shot.height],[1280,720])
  if(!previous)previous=shot
  for(const field of ['matrix','projection','time','profile','objects','triangles','calls'])assert.deepEqual(shot[field],previous[field])
  const png=readFileSync(root+path+'.png')
  sources.push({path,sha:shot.sha,png:createHash('sha256').update(png).digest('hex')})
  frames.push(await sharp(png).removeAlpha().raw().toBuffer())
}
function classify(rect){
  const [x0,y0,x1,y1]=rect
  const result={rect,light:0,water:0,full:0,both:0,unexplained:0}
  const [a,b,c,d]=frames
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const i=3*(y*1280+x)
    const old=a.readUIntBE(i,3),light=b.readUIntBE(i,3),water=c.readUIntBE(i,3),full=d.readUIntBE(i,3)
    if(light!==old)result.light++
    if(water!==old)result.water++
    if(full!==old)result.full++
    if(light!==old&&water!==old)result.both++
    if(full!==(light!==old?light:water))result.unexplained++
  }
  assert.deepEqual([result.both,result.unexplained],[0,0])
  return result
}
const regions={whole:classify([0,0,1280,720]),deck:classify([607,586,765,638]),jets:classify([744,247,839,313])}
assert(regions.deck.light>0&&regions.deck.water===0)
assert(regions.jets.water>0&&regions.jets.light===0)
writeFileSync(root+'trials79/bridge.json',JSON.stringify({sources,regions},null,2))
console.log(regions)
