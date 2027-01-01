// Fixed daylight and camera. The path and grass checks are outside the
// selected terrace, including the foot of the stairs.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
import {compare} from './verify-review.mjs'

export async function checkShelf100(root,sha){
  const read=(round,ext)=>readFileSync(join(root,'audit'+round,'E-focus-hq.'+ext))
  for(const [ext,digest] of [
    ['json','108a07449284d46418005e6aa6832a90ff2d9a2327a22417709267e7e9559d00'],
    ['png','3d231aab5c250b3f07d9da7711c9c3274e413490733d108056d2fe61f9cd70cb']
  ])assert.equal(createHash('sha256').update(read(99,ext)).digest('hex'),digest)
  const rounds=[99,100]
  const [before,after]=rounds.map(n=>JSON.parse(read(n,'json')))
  assert.equal(before.sha,'778b561bf90baf884efe6a008e43204dc4c09070')
  assert.equal(after.sha,sha)
  for(const k of ['map','mode','view','width','height','matrix','projection','time','profile',
    'objects','lite','calls','triangles','trees','replacements']){
    assert.deepEqual(after[k],before[k],k)
  }
  const images=await Promise.all(rounds.map(n=>sharp(read(n,'png')).removeAlpha().raw().toBuffer()))
  const boxes={wall:[332,268,732,468],path:[32,566,324,632],grass:[39,447,205,520]}
  const frame=compare(images)
  const stats=Object.fromEntries(Object.entries(boxes).map(([k,box])=>[k,{box,...compare(images,box)}]))
  assert.equal(stats.path.changed,0)
  assert.equal(stats.grass.changed,0)
  assert(stats.wall.large>0 && stats.wall.meanLumaShift>0)
  return {rounds,frame,...stats}
}

// Preserve native pixels, including the two shadow samples beside the stairs.
export async function shelfStrip100(root,destination){
  const layers=[]
  const width=1060,height=176
  let text=''
  const reference=JSON.parse(readFileSync(join(root,'audit97/E-focus-hq.json')))
  assert.equal(createHash('sha256').update(readFileSync(join(root,'audit97/E-focus-hq.png'))).digest('hex'),'c351c3ee040db8d60946844d97d6ce6f22f84862ea1253489e0005150e795f69')
  for(const [i,[round,title]] of [[97,'早期断面对照'],[99,'断面反光衰减'],[100,'分离投影与坡面朝向']].entries()){
    const name=join(root,'audit'+round,'E-focus-hq')
    const meta=JSON.parse(readFileSync(name+'.json'))
    for(const k of ['matrix','projection','time','width','height'])assert.deepEqual(meta[k],reference[k])
    const top=63+i*228
    text+='<text x="18" y="'+(top-14)+'" font-size="22" fill="#fff2d4">R'+round+'　'+title+'</text>'
    const input=await sharp(name+'.png').extract({left:80,top:250,width,height}).removeAlpha().raw().toBuffer()
    layers.push({input,left:18,top,raw:{width,height,channels:3}})
  }
  const frame='<svg xmlns="http://www.w3.org/2000/svg" width="1096" height="714" font-family="Noto Sans CJK SC"><rect width="100%" height="100%" fill="#132924"/>'+text+'</svg>'
  await sharp(Buffer.from(frame)).composite(layers).png().toFile(destination)
  for(const {input,left,top} of layers){
    const copy=await sharp(destination).extract({left,top,width,height}).removeAlpha().raw().toBuffer()
    assert(copy.equals(input))
  }
}
