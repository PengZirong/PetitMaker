// Screen-space diagnostics on the first pair of releases with different
// road trim. The alpha-only orthographic probe is the source of truth for
// coverage. Colour thresholds here can also count grass painted on the road.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import sharp from 'sharp'

const end=Number(process.argv[2]||73)
assert(Number.isInteger(end)&&end>=73)
const output=[]
for(const lens of ['E-focus','K-focus','J-focus','I-focus']){
  let control
  const samples=[]
  for(const [n,mode] of [[51,'classic'],[end-1,'hq'],[end,'hq']]){
    const base='artifacts/visual-regression/audit'+n+'/'+lens+'-'+mode
    const meta=JSON.parse(readFileSync(base+'.json'))
    control??=meta
    for(const k of ['matrix','projection','map','view','width','height','time','objects'])assert.deepEqual(meta[k],control[k])
    const png=readFileSync(base+'.png')
    const {data,info}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true})
    assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
    const rgb=(x,y)=>[...data.subarray((1280*y+x)*3,(1280*y+x)*3+3)]
    const range=xs=>({first:xs.at(0)??null,last:xs.at(-1)??null,count:xs.length})
    const road=(y,start,end)=>{
      const columns=[]
      for(let x=start;x<=end;x++){
        const [r,g,b]=rgb(x,y)
        if(g<=Math.max(r,b))columns.push(x)
      }
      return {y,start,end,...range(columns)}
    }
    const landing=(x)=>{
      const rows=[]
      for(let y=267;y<=289;y++){
        const [r,g]=rgb(x,y)
        if(g-r>12)rows.push(y)
      }
      return {x,...range(rows)}
    }
    const values=lens==='E-focus'?[606,625,655].map(landing)
      :lens==='K-focus'?[947,948,949].map(x=>({x,y:615,rgb:rgb(x,615)}))
      :lens==='J-focus'?[road(638,330,860)]:[road(569,712,1064),road(614,712,1064)]
    samples.push({n,mode,sha:meta.sha,hash:createHash('sha256').update(png).digest('hex'),values})
    console.log(lens,n,values.map(v=>v.rgb?v.rgb[1]-v.rgb[0]:[v.first,v.last,v.count]))
  }
  output.push({lens,samples})
}
writeFileSync('artifacts/catalog-audit/road-landings-R'+end+'.json',JSON.stringify(output,null,2))
