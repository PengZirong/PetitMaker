// Fixed coordinates in the editor captures. Use the measured R61 controls;
// a dark line can disappear from average luminance but remain in chroma.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
const root=process.env.ARTIFACTS||'artifacts'
const end=Number(process.argv[2]||62)
assert(Number.isInteger(end)&&end>=62)
const result=[]
const scenes=[
  ['K-focus',[100,157,294,170],[[651,311]],[68,114,762,289]],
  ['A-player',null,[[500,228],[528,216],[555,204],[581,193]],[373,132,350,179]],
  ['H-focus',null,[[714,469]],[364,401,455,165]],
  ['E-focus',[401,353,521,364],[],[215,273,615,164]],
  ['A-medium',[1020,322,1034,331],[],[930,289,220,126]],
]
for(const [lens,patch,edges,[left,top,width,height]] of scenes){
  const inputs=[]
  let previous
  for(const [i,round] of [60,61,end].entries()){
    const file=join(root,'visual-regression','audit'+round,lens+'-hq')
    const meta=JSON.parse(readFileSync(file+'.json','utf8'))
    assert(meta.width===1280&&meta.height===720&&!meta.lite)
    if(previous)for(const field of ['map','objects','view','time','matrix','projection','renderer','profile']){
      assert.notEqual(meta[field],undefined)
      assert.deepEqual(meta[field],previous[field],lens+' '+field)
    }
    previous=meta
    const img=sharp(file+'.png').removeAlpha()
    const {data,info}=await img.clone().raw().toBuffer({resolveWithObject:true})
    assert.equal(info.channels,3)
    assert.equal(info.width,1280)
    assert.equal(info.height,720)
    const rgb=(x,y)=>Array.from(data.subarray(3*(y*info.width+x),3*(y*info.width+x+1)))
    const samples=edges.map(([x,y])=>{
      const from=rgb(x,y),to=rgb(x,y+1)
      return {x,y,from,to,blueDrop:from[2]-to[2]}
    })
    let wall
    if(patch){
      let sum=0,squares=0,n=0
      for(let y=patch[1];y<patch[3];y++)for(let x=patch[0];x<patch[2];x++){
        const [r,g,b]=rgb(x,y),v=.299*r+.587*g+.114*b
        n++;sum+=v;squares+=v*v
      }
      wall={patch,mean:sum/n,std:Math.sqrt(squares/n-(sum/n)**2)}
    }
    result.push({lens,round,sha:meta.sha,wall,samples})
    inputs.push({input:await img.extract({left,top,width,height}).png().toBuffer(),left:0,top:i*(height+3)})
  }
  await sharp({create:{width,height:height*3+6,channels:3,background:'#102723'}})
    .composite(inputs).png().toFile(join(root,'catalog-audit',lens+'-60-61-'+end+'.png'))
}
writeFileSync(join(root,'catalog-audit','falls-R'+end+'.json'),JSON.stringify(result,null,2))
console.table(result.map(({lens,round,wall,samples})=>({lens,round,mean:wall?.mean.toFixed(2),
  std:wall?.std.toFixed(2),blueDrop:samples.map(s=>s.blueDrop).join(', ')})))
