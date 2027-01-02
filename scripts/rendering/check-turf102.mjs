// This is a separate performance trial. Pin the two recorded one-code-value
// deltas as well as the unchanged images, without altering any release guard.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'

export async function checkTurfFrames(root){
  const changes={}
  const expected={E:[],F:[],H:[[1161,686,0,108,107]],D:[[1045,339,1,165,164]]}
  for(const [key,record] of Object.entries(expected)){
    const camera=key+'-medium-hq.png'
    const files=['audit101','compact/check'].map(dir=>readFileSync(join(root,dir,camera)))
    if(!record.length)assert(files[0].equals(files[1]),camera)
    const [a,b]=await Promise.all(files.map(async bytes=>{
      const {data,info}=await sharp(bytes).removeAlpha().raw().toBuffer({resolveWithObject:true})
      assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
      return data
    }))
    const pixels=changes[key]=[]
    for(let i=0;i<a.length;i++)if(a[i]!==b[i]){
      const pixel=Math.floor(i/3)
      pixels.push([pixel%1280,Math.floor(pixel/1280),i%3,a[i],b[i]])
      assert(pixels.length<=record.length,camera)
    }
    assert.deepEqual(pixels,record,camera)
  }
  return changes
}
