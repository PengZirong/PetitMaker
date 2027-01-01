// Scan two unobstructed sections selected on the previous round. Screen-space
// measurements describe the visible soil band, not changes to world height.
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import sharp from 'sharp'

const sections={
  E:{from:80,to:278,intercept:383,slope:-.104},
  K:{from:32,to:416,intercept:350,slope:-.117}
}
function quantile(values,q){
  const a=values.slice().sort((a,b)=>a-b)
  assert(a.length)
  return a[Math.floor((a.length-1)*q)]
}
function edgeStats(samples,name,slope){
  const offsets=[],steps=[]
  for(const [i,column] of samples.entries()){
    offsets.push(column[name]-slope*column.x)
    const previous=samples[i-1]
    if(previous?.x===column.x-1)steps.push(Math.abs(column[name]-previous[name]))
  }
  return {adjacent:steps.length,jumps:steps.filter(s=>s>=2).length,
    spread90:quantile(offsets,.95)-quantile(offsets,.05)}
}

export async function measureTerraces(root,n){
  const out={}
  for(const [key,bounds] of Object.entries(sections)){
    const {from,to,intercept,slope}=bounds
    const file=join(root,'audit'+n,key+'-focus-hq')
    const meta=JSON.parse(readFileSync(file+'.json'))
    const {data,info}=await sharp(file+'.png').removeAlpha().raw().toBuffer({resolveWithObject:true})
    assert.deepEqual([meta.map,meta.mode,meta.view,info.width,info.height,info.channels],[key,'hq','focus',1280,720,3])
    const samples=[]
    for(let x=from;x<to;x++){
      const origin=Math.round(intercept+slope*x)
      function soil(y){
        const i=(y*info.width+x)*3
        return data[i]>=data[i+1]-3 && data[i+1]>data[i+2]+14
      }
      let a=origin+18,b=a
      if(!soil(a))continue
      while(a>origin-15 && soil(a-1))a--
      while(b<origin+58 && soil(b+1))b++
      if(a===origin-15||b===origin+58)continue
      samples.push({x,top:a,bottom:b,width:b-a+1})
    }
    assert(samples.length>=(to-from)*.90,key+' insufficient continuous exposed soil')
    out[key]={bounds,columns:samples.length,medianWidth:quantile(samples.map(s=>s.width),.5),
      top:edgeStats(samples,'top',slope),bottom:edgeStats(samples,'bottom',slope)}
  }
  return out
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const [root,...rounds]=process.argv.slice(2)
  for(const n of rounds)console.log(JSON.stringify({round:Number(n),...await measureTerraces(root,n)}))
}
