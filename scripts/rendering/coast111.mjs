// Native-resolution measurements fixed against R110 before examining R111.
// The beach and bridge use different saves. Never infer a score from these windows.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import sharp from 'sharp'

const rounds=[110,111]
const versions=['3c9ac19ac3adca6b751130501001b268946b5345','395f01bad1add08b7d3bb15130c0c59308081569']
const baseline={
  D:'532c8df6e0ef0a171aedfe4343fdd68fb5230e137518476985fbf2c8d01fdfa0',
  K:'e4a6b410feaa5db8248af51a405f2dc929ed04a3bf5bd61d499d2c2e95c6ed08'
}
const windows={
  island:['D',32,319,900,354,215],
  water:['D',80,355,860,374],
  crest:['D',160,389,490,406,209],
  gold:['K',74,233,302,285],
  trunk:['K',155,341,221,450]
}
const byteHash=raw=>createHash('sha256').update(raw).digest('hex')
const rounded=x=>Math.round(1000*x)/1000
function percentile(sorted,q){
  const t=(sorted.length-1)*q,lo=Math.floor(t)
  return sorted[lo]+(t-lo)*(sorted[Math.ceil(t)]-sorted[lo])
}
export function summarizeWindow(raw,box){
  const [,left,top,right,bottom,threshold]=box
  assert(raw.length===1280*720*3)
  const pixels=[],peaks=[]
  let sum=0,gap=0,redGreen=0,run=0,longest=0
  for(let x=left;x<right;x++){
    let peak=0
    for(let y=top;y<bottom;y++){
      const pos=3*(1280*y+x)
      const value=(299*raw[pos]+587*raw[pos+1]+114*raw[pos+2])/1000
      peak=Math.max(peak,value)
      redGreen+=raw[pos]-raw[pos+1]
      sum+=value
      if(x-left>=8)gap+=Math.abs(value-pixels[pixels.length-8*(bottom-top)])
      pixels.push(value)
    }
    peaks.push(peak)
    if(threshold!==undefined){
      run=peak>threshold?run+1:0
      longest=Math.max(run,longest)
    }
  }
  peaks.sort((a,b)=>a-b)
  pixels.sort((a,b)=>a-b)
  const out={pixels:pixels.length,mean:rounded(sum/pixels.length),
    p95:rounded(percentile(pixels,.95)),redMinusGreen:rounded(redGreen/pixels.length),
    meanGap8:rounded(gap/((right-left-8)*(bottom-top)))}
  if(threshold!==undefined)Object.assign(out,{
    longest,columns:peaks.filter(v=>v>threshold).length,
    above193:peaks.filter(v=>v>193).length,medianPeak:rounded(percentile(peaks,.5)),
    peakSpread:rounded(percentile(peaks,.9)-percentile(peaks,.1))
  })
  return out
}

export async function measureCoast(root,output){
  const report={rounds,versions,windows,frames:{},samples:{}}
  const tiles=[]
  for(const k of Object.keys(baseline)){
    let ref
    const hashes=[]
    for(const [i,n] of rounds.entries()){
      const stem=join(root,'trials111/probes/lens',String(n),k+'-trail95-trail-hq')
      const meta=JSON.parse(readFileSync(stem+'.json'))
      assert.deepEqual([meta.sha,meta.map,meta.view,meta.mode,meta.time,meta.lite,meta.replacements],
        [versions[i],k,'trail95-trail','hq',2,false,[]])
      ref??=meta
      for(const field of ['matrix','projection','fov','objects','angle','calls','triangles']){
        assert(meta[field]!=null,field)
        assert.deepEqual(meta[field],ref[field],field)
      }
      const png=readFileSync(stem+'.png')
      hashes.push(byteHash(png))
      if(!i)assert.equal(hashes[i],baseline[k])
      const {data,info}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true})
      assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
      for(const [name,box] of Object.entries(windows))if(k===box[0]){
        report.samples[name]??=[]
        report.samples[name].push(summarizeWindow(data,box))
      }
      if(output){
        const area=k==='D'?{left:32,top:218,width:868,height:256}:{left:0,top:44,width:868,height:400}
        tiles.push({left:16,top:(k==='D'?54:658)+i*(area.height+44),
          input:await sharp(png).extract(area).png().toBuffer()})
      }
    }
    report.frames[k]=hashes
  }
  const a=report.samples
  assert.deepEqual([a.island[0].longest,a.crest[0].longest,a.crest[0].above193],[868,223,255])
  assert.equal(a.water[0].meanGap8,.193)
  if(output){
    const labels=[['D  海岸 · 岛脚与近浪',34],['D  海岸 · 岛脚与近浪',334],
      ['K  栈桥 · 黄叶与树干',638],['K  栈桥 · 黄叶与树干',1082]]
    for(const [i,[name,y]] of labels.entries()){
      const svg='<svg xmlns="http://www.w3.org/2000/svg" width="868" height="38"><text x="0" y="27" font-family="Noto Sans CJK SC" font-size="20" fill="#f5df9e">R'+rounds[i%2]+'　'+name+'</text><text x="868" y="27" text-anchor="end" font-family="sans-serif" font-size="16" fill="#d5e4e1">1280 × 720   /   2 s   /   1:1</text></svg>'
      tiles.push({left:16,top:y-27,input:Buffer.from(svg)})
    }
    await sharp({create:{width:900,height:1518,channels:3,background:'#102621'}}).composite(tiles).png().toFile(output)
    for(const t of tiles.filter(x=>x.top>=54&&[54,354,658,1102].includes(x.top))){
      const {width,height}=await sharp(t.input).metadata()
      const copy=await sharp(output).extract({left:t.left,top:t.top,width,height}).removeAlpha().raw().toBuffer()
      assert(copy.equals(await sharp(t.input).removeAlpha().raw().toBuffer()))
    }
  }
  return report
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  console.log(JSON.stringify(await measureCoast(process.argv[2],process.argv[3]),null,2))
}
