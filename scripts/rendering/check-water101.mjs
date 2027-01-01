// Native 1280 x 720 rectangles, in [left,top,right,bottom) order.
// Same two reaches in R100 and R101. G-B measures the blue cast, not quality.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import sharp from 'sharp'
import {compare} from './verify-review.mjs'

const picks={
  H:{upper:[536,292,622,392],lower:[536,604,622,692],edge:[476,319,501,391],lip:[546,415,628,467]},
  K:{upper:[654,184,798,236],lower:[468,400,580,464],edge:[585,215,619,248],lip:[631,252,732,284]},
}
function sample(bytes,[left,top,right,bottom]){
  const light=[]
  let gb=0
  for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
    const p=3*(1280*y+x)
    gb+=bytes[p+1]-bytes[p+2]
    light.push(.2126*bytes[p]+.7152*bytes[p+1]+.0722*bytes[p+2])
  }
  light.sort((a,b)=>a-b)
  const q=t=>light[Math.floor((light.length-1)*t)]
  return {greenMinusBlue:gb/light.length,median:q(.5),spread:q(.9)-q(.1)}
}
export async function checkWater101(root,current='audit101'){
  const output={}
  for(const [key,boxes] of Object.entries(picks)){
    const pair=await Promise.all(['audit100',current].map(async name=>{
      const {data,info}=await sharp(join(root,name,key+'-focus-hq.png')).removeAlpha().raw().toBuffer({resolveWithObject:true})
      assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
      return data
    }))
    const data=output[key]={}
    for(const [name,box] of Object.entries(boxes)){
      data[name]={box,samples:pair.map(buf=>sample(buf,box)),...compare(pair,box)}
    }
    data.gap=[0,1].map(i=>Math.abs(data.upper.samples[i].greenMinusBlue-data.lower.samples[i].greenMinusBlue))
    assert.equal(data.lower.changed,0,key+' downstream changed')
    assert(data.gap[1]<data.gap[0],key+' upper / lower colour gap grew')
    assert(data.upper.samples[1].spread>=.95*data.upper.samples[0].spread,key+' lost upper pool contrast')
  }
  return output
}
