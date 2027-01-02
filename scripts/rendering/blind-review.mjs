// Shuffle the two rendered versions independently for every scene.
// Keep the reference columns fixed. Frames are copied, never recoloured.
import {randomInt, createHash} from 'node:crypto'
import {readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import sharp from 'sharp'

const [root,round,folder,mapFile,selection='ABCDEFGHIJKL']=process.argv.slice(2)
const n=Number(round), keys='ABCDEFGHIJKL'
assert(Number.isInteger(n)&&n>=93&&/^[A-L]+$/.test(selection))
if(!existsSync(mapFile)){
  const order=Object.fromEntries([...keys].map(k=>[k,randomInt(2)?[n,n-1]:[n-1,n]]))
  writeFileSync(mapFile,JSON.stringify(order,null,2)+'\n',{flag:'wx'})
}
const order=JSON.parse(readFileSync(mapFile))
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
console.log('Order SHA-256',sha(readFileSync(mapFile)))
mkdirSync(folder,{recursive:true})
const w=640, x=i=>16+i*656
for(const key of selection){
  assert.deepEqual([...order[key]].sort((a,b)=>a-b),[n-1,n])
  const input=join(root,'audit-board'+n,key+'.png')
  const {height,width}=await sharp(input).metadata()
  assert(width===2640&&height===110+416*('ABCD'.includes(key)?2:3))
  const parts=[], clips=[], poses=[]
  for(const [i,version] of order[key].entries()){
    const label=i?'Y':'X', left=x(i+2)
    const column={left:x(2+version-(n-1)),top:110,width:w,height:height-110}
    parts.push({input:Buffer.from('<svg width="640" height="46"><rect width="640" height="46" fill="#102723"/>'+
      '<text x="0" y="32" font-size="26" fill="#ffd592">'+label+'</text></svg>'),left,top:64})
    parts.push({input:await sharp(input).extract(column).png().toBuffer(),left,top:110})
    const stem=join(root,'audit'+version,key+'-medium-hq')
    const clip=join(folder,key+'-'+label+'.mp4')
    const {frames}=JSON.parse(readFileSync(stem+'-video.json'))
    assert.equal(frames.length,8)
    poses.push(frames)
    copyFileSync(stem+'.mp4',clip)
    clips.push(sha(readFileSync(clip)))
  }
  assert.deepEqual(...poses)
  const output=join(folder,key+'.png')
  await sharp(input).composite(parts).png().toFile(output)
  for(const [i,version] of order[key].entries()){
    const pixels=(file,left)=>sharp(file).extract({left,top:110,width:w,height:height-110}).removeAlpha().raw().toBuffer()
    assert((await pixels(input,x(2+version-(n-1)))).equals(await pixels(output,x(i+2))))
  }
  const board=sha(readFileSync(output))
  if(process.env.CHECK_BLIND_HASHES==='1'){
    const expected=JSON.parse(readFileSync(join(root,'blind-hashes.json')))[key]
    assert.deepEqual({board,X:clips[0],Y:clips[1]},expected,key+' blind evidence')
  }
  console.log(key,board,...clips)
}
