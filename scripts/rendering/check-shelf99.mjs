// No tree instances on E. R97 has the same haze as R99, so we can
// distinguish the terrace change from the concurrent haze rollback.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
import {compare} from './verify-review.mjs'

export async function checkShelf99(root,sha){
  const read=(round,ext)=>readFileSync(join(root,'audit'+round,'E-focus-hq.'+ext))
  for(const [ext,digest] of [
    ['json','3c81de145b7512647333f4547c7390ff7c8ec7148b431cc0f2274dbde999c061'],
    ['png','c351c3ee040db8d60946844d97d6ce6f22f84862ea1253489e0005150e795f69']
  ])assert.equal(createHash('sha256').update(read(97,ext)).digest('hex'),digest)
  const rounds=[97,99]
  const [before,after]=rounds.map(n=>JSON.parse(read(n,'json')))
  assert.equal(before.sha,'8a653984f0f18ef0b2d1ae4fc0ec34367044eac7')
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
  assert(stats.wall.large>0 && stats.wall.meanLumaShift<0)
  return {rounds,frame,...stats}
}

// Preserve native pixels, including the two shadow samples beside the stairs.
export async function shelfStrip99(root,destination){
  const layers=[]
  const width=1060,height=176
  let text=''
  const reference=JSON.parse(readFileSync(join(root,'audit97/E-focus-hq.json')))
  for(const [i,[round,title]] of [[97,'原雾色'],[98,'方向雾色'],[99,'原雾色与断面反光调整']].entries()){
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
