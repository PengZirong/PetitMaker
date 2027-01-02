// Native-resolution measurements fixed against R111 before examining R112.
// Measure each save separately. These windows do not feed the blind scores.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import sharp from 'sharp'

const rounds=[111,112]
const versions=['395f01bad1add08b7d3bb15130c0c59308081569','e4c0d1aa1102ceb7b90a1fbe72b9bf08af258f9e']
// All windows are right/bottom exclusive. Controls cover the trunks below the crowns.
const baseline={
  C:'6fc3e410905f18414621cc75b949a44489233b29997b5f0e34a37c601d7f0c5e',
  G:'5f14ba98127b22d1e093e4998a95f721b289c1b91e8b210ed6b8a3f1606a3816',
  K:'be20e84a594be510dc0d0f16441719a2fe1a068bb39c0bb23c41d1bf8aa32ddc'
}
const baseWindows={
  yellow:['C',536,424,662,499],
  fruit:['C',730,390,818,480],
  blossom:['C',760,112,898,166],
  orchard:['G',0,18,365,145],
  shade:['G',108,241,170,343],
  gold:['K',74,233,302,285],
  trunk:['K',155,341,221,450]
}
const basePanels={
  C:[440,52,520,500,'密林   /   混合树冠'],
  G:[0,0,520,350,'果园步道   /   逆光侧枝'],
  K:[0,44,520,408,'溪谷栈桥   /   银杏下缘']
}
const byteHash=raw=>createHash('sha256').update(raw).digest('hex')
export function summarizeWindow(raw,box){
  const [,left,top,right,bottom]=box
  assert.equal(raw.length,1280*720*3)
  assert(box.slice(1).every(Number.isInteger))
  assert(left>=0&&right<=1280&&right-left>8&&top>=0&&bottom<=720&&bottom>top)
  const luma=(i)=>(299*raw[i]+587*raw[i+1]+114*raw[i+2])/1000
  const sorted=[]
  let sum=0,gap=0,redGreen=0
  for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
    const i=3*(1280*y+x),value=luma(i)
    sorted.push(value)
    redGreen+=raw[i]-raw[i+1]
    sum+=value
    if(x-left>=8)gap+=Math.abs(value-luma(i-24))
  }
  sorted.sort((a,b)=>a-b)
  const round=v=>Math.round(1000*v)/1000
  const pct=q=>round(sorted[Math.floor((sorted.length-1)*q)])
  return {pixels:sorted.length,mean:round(sum/sorted.length),p05:pct(.05),p95:pct(.95),
    redMinusGreen:round(redGreen/sorted.length),meanGap8:round(gap/((right-left-8)*(bottom-top)))}
}

export function measureCrowns(root,output){
  return measureCrownPair(root,output,{rounds,versions,baseline})
}

// Reuse the same crops and controls across rounds without moving the windows.
export async function measureCrownPair(root,output,{rounds,versions,baseline,additional={}}){
  const panels={...basePanels,...additional.panels}
  const windows={...baseWindows,...additional.windows}
  const views={C:'player',G:'trail95-trail',K:'trail95-trail',...additional.views}
  assert.deepEqual(Object.keys(views),Object.keys(panels))
  for(const [key,l,y,r,b] of Object.values(windows)){
    const [x,top,w,h]=panels[key]
    assert(l>=x && y>=top && r<=x+w && b<=top+h,'Window must fit in displayed crop')
  }
  assert.equal(rounds.length,2)
  assert.equal(rounds[1],rounds[0]+1)
  assert.deepEqual(Object.keys(baseline),Object.keys(panels))
  const report={rounds,versions,windows,frames:{},samples:{}}
  const tiles=[]
  let top=16
  for(const k of Object.keys(baseline)){
    const [left,y,width,height,title]=panels[k]
    const view=views[k]
    let ref
    const hashes=[]
    for(const [i,n] of rounds.entries()){
      const dir=view!=='trail95-trail'?join(root,'audit'+n):join(root,'trials'+rounds[1]+'/probes/lens',String(n))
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
      if(!i)assert.equal(hashes[i],baseline[k])
      const {data,info}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true})
      assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
      for(const [name,box] of Object.entries(windows))if(k===box[0]){
        report.samples[name]??=[]
        report.samples[name].push(summarizeWindow(data,box))
      }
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
    await sharp({create:{width:1088,height:top,channels:3,background:'#102621'}}).composite(tiles).png().toFile(output)
    for(const t of tiles.filter((_,i)=>i%2)){
      const {width,height}=await sharp(t.input).metadata()
      const copy=await sharp(output).extract({left:t.left,top:t.top,width,height}).removeAlpha().raw().toBuffer()
      assert(copy.equals(await sharp(t.input).removeAlpha().raw().toBuffer()))
    }
  }
  return report
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  console.log(JSON.stringify(await measureCrowns(process.argv[2],process.argv[3]),null,2))
}
