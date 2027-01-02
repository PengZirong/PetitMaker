// Native-resolution measurements fixed against R112 before examining R113.
// Measure each save separately. These windows do not feed the blind scores.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import sharp from 'sharp'
import {summarizeWindow} from './crowns112.mjs'

const rounds=[111,112,113]
const versions=['395f01bad1add08b7d3bb15130c0c59308081569','e4c0d1aa1102ceb7b90a1fbe72b9bf08af258f9e','c2bb7162a7b6dfac6afe31ab8af3add008833582']
// Pin both input sets. R112 was withdrawn, so retain the accepted
// R111 as a third column to separate its appearance from the trial.
const baseline={
  C:["e0eb136e16fe3ecf1ce79be3e4f55a809566f2d05577480c6d54bd55800474c4", "c6b45140151ab5baa7588c73f40a846f168afc83c3a6f3f11f9014fb5e69eb05"],
  G:["5f14ba98127b22d1e093e4998a95f721b289c1b91e8b210ed6b8a3f1606a3816", "d0a4c6122e2ff2e5efec90eb2025434170a7d61848684fd5b8fccd1c739549ca"],
  K:["be20e84a594be510dc0d0f16441719a2fe1a068bb39c0bb23c41d1bf8aa32ddc", "f2af2737bca668985709ab014d9d588bd0c117b5019dd20901a16cc3c19c23a5"],
}
const windows={
  collar:['C',764,527,1085,625],
  trunk:['C',842,334,993,470],
  grass:['C',742,635,944,689],
  orchard:['G',806,383,952,463],
  path:['G',604,418,774,550],
  ginkgo:['K',122,443,255,512],
  deck:['K',426,493,700,562]
}
export const panels={
  C:[634,307,520,396,'密林   /   近处银杏'],
  G:[570,214,520,350,'果园步道   /   右侧树脚'],
  K:[0,222,520,344,'溪谷栈桥   /   左侧银杏']
}
const byteHash=raw=>createHash('sha256').update(raw).digest('hex')
export function compareRoot(a,b,box){
  const [,left,top,right,bottom]=box
  assert.equal(a.length,1280*720*3)
  assert.equal(b.length,a.length)
  assert(box.slice(1).every(Number.isInteger))
  assert(left>=0&&right<=1280&&left<right&&top>=0&&bottom<=720&&bottom>top)
  let changed=0,darker=0,lighter=0,peak=0,delta=0
  for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
    const p=3*(1280*y+x)
    const r=b[p]-a[p], g=b[p+1]-a[p+1], blue=b[p+2]-a[p+2]
    if(!r&&!g&&!blue)continue
    changed++
    const diff=299*r+587*g+114*blue
    peak=Math.max(peak,Math.abs(r),Math.abs(g),Math.abs(blue))
    if(diff<0)darker++
    if(diff>0)lighter++
    delta+=diff
  }
  return {changed,darker,lighter,peak,meanDelta:Math.round(delta/((right-left)*(bottom-top)))/1000}
}

export async function measureRoots(root,output){
  const report={rounds,versions,windows,frames:{},samples:{},fromAccepted:{},fromTrial:{}}
  const tiles=[]
  let top=16
  for(const k of Object.keys(baseline)){
    const [left,y,width,height,title]=panels[k]
    const view='trail95-trail'
    const previous=[]
    let ref
    const hashes=[]
    for(const [i,n] of rounds.entries()){
      const dir=join(root,'trials113/probes/lens',String(n))
      const stem=join(dir,k+'-'+view+'-hq')
      const meta=JSON.parse(readFileSync(stem+'.json'))
      assert.deepEqual([meta.sha,meta.map,meta.view,meta.mode,meta.time,meta.lite,meta.replacements],
        [versions[i],k,view,'hq',2,false,[]])
      ref??=meta
      for(const field of ['matrix','projection','fov','objects','angle','calls','triangles']){
        assert(meta[field]!=null,field)
        assert.deepEqual(meta[field],ref[field],field)
      }
      const png=readFileSync(stem+'.png')
      hashes.push(byteHash(png))
      if(i<2)assert.equal(hashes[i],baseline[k][i])
      const {data,info}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true})
      assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
      for(const [name,box] of Object.entries(windows))if(k===box[0]){
        report.samples[name]??=[]
        report.samples[name].push(summarizeWindow(data,box))
        if(i===2){
          report.fromAccepted[name]=compareRoot(previous[0],data,box)
          report.fromTrial[name]=compareRoot(previous[1],data,box)
        }
      }
      if(i<2)previous.push(data)
      if(output){
        const svg='<svg xmlns="http://www.w3.org/2000/svg" width="520" height="40"><text x="0" y="26" font-family="Noto Sans CJK SC" font-size="20" fill="#f5df9e">R'+n+'　'+title+'</text><text x="518" y="26" text-anchor="end" font-family="sans-serif" font-size="16" fill="#d5e4e1">2 s   /   1:1</text></svg>'
        const x=16+536*i
        tiles.push({left:x,top,input:Buffer.from(svg)})
        tiles.push({left:x,top:top+40,input:await sharp(png).extract({left,top:y,width,height}).png().toBuffer()})
      }
    }
    top+=height+56
    report.frames[k]=hashes
  }
  if(output){
    await sharp({create:{width:1624,height:top,channels:3,background:'#102621'}}).composite(tiles).png().toFile(output)
    for(const t of tiles.filter((_,i)=>i%2)){
      const {width,height}=await sharp(t.input).metadata()
      const copy=await sharp(output).extract({left:t.left,top:t.top,width,height}).removeAlpha().raw().toBuffer()
      assert(copy.equals(await sharp(t.input).removeAlpha().raw().toBuffer()))
    }
  }
  return report
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  console.log(JSON.stringify(await measureRoots(process.argv[2],process.argv[3]),null,2))
}
