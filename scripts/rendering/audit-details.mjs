// Measurements are for the named fixed cameras. Rectangles use half-open pixel bounds.
// Only use the original PNGs for colour measurements. MP4 frames are a visual aid.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'

const root=process.env.ARTIFACTS||'artifacts'
const out=join(root,'catalog-audit')
const end=Number(process.argv[2]||63)
assert(Number.isInteger(end)&&end>=63)
const stem=(round,lens)=>join(root,'visual-regression','audit'+round,lens+'-hq')
const read=file=>JSON.parse(readFileSync(file+'.json'))
const results=[]
const details=end>=65 ? [
  ['E-medium',[574,240,677,299],[]],
  ['C-player',[321,546,368,562],[]],
  ['B-player',[457,145,481,194],[]],
  ['G-side',[466,442,507,475],[]],
  ['D-player',[42,391,158,518],[],'sand'],
  ['D-player',[294,530,345,565],[],'shade'],
  ['D-player',[899,369,979,509],[],'tree'],
  ['I-focus',[763,337,791,391],[],'logs'],
] : []
for(const [lens,rect,points,region] of [
  ...details,
  ['E-focus',[556,262,715,374],[]],
  ['K-focus',[732,126,888,347],[[829,160],[834,160],[839,160],[782,286],[783,286],[782,299],[783,299]]],
  ['K-side',[846,128,1024,472],[]],
  ['H-focus',[626,166,756,289],[[664,228],[666,228],[668,228],[670,228],[672,228]]],
  ['I-focus',[436,295,462,339],[]],
  ['J-focus',[910,111,970,170],[]],
]){
  const inputs=[],samples=[]
  const [x0,y0,x1,y1]=rect
  const left=x0-32,top=y0-32,width=x1-x0+64,height=y1-y0+64
  let previous,base,changed=0,maxError=0
  for(const [i,n] of [end-1,end].entries()){
    const file=stem(n,lens),meta=read(file)
    assert(meta.width===1280&&meta.height===720&&!meta.lite&&meta.mode==='hq')
    if(previous)for(const k of ['map','objects','view','time','matrix','projection','renderer','profile']){
      assert.notEqual(meta[k],undefined)
      assert.deepEqual(meta[k],previous[k],lens+' '+k)
    }
    previous=meta
    const img=sharp(file+'.png').removeAlpha()
    const {data,info}=await img.clone().raw().toBuffer({resolveWithObject:true})
    assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
    const rgb=(x,y)=>[...data.subarray(3*(y*info.width+x),3*(y*info.width+x+1))]
    let sum=0,sum2=0,pixels=0
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const [r,g,b]=rgb(x,y),luma=.299*r+.587*g+.114*b
      sum+=luma;sum2+=luma*luma;pixels++
      if(base){
        const j=3*(y*info.width+x)
        const d=Math.max(Math.abs(r-base[j]),Math.abs(g-base[j+1]),Math.abs(b-base[j+2]))
        maxError=Math.max(maxError,d)
        changed+=Number(d>0)
      }
    }
    base=data
    samples.push({n,sha:meta.sha,pixels,mean:sum/pixels,std:Math.sqrt(sum2/pixels-(sum/pixels)**2),
      probes:points.map(([x,y])=>({x,y,rgb:rgb(x,y)}))})
    if(end>=65 && lens.startsWith('E-')){
      const [x,first,last]=lens==='E-focus'?[600,301,322]:[610,260,269]
      let grass=0
      for(let y=first;y<=last;y++){
        const [r,g]=rgb(x,y)
        grass+=Number(g>r+15)
      }
      samples.at(-1).stair={x,first,last,grass}
    }
    inputs.push({input:await img.extract({left,top,width,height}).resize(width*2,height*2,{kernel:'nearest'}).png().toBuffer(),
      left:i*(width*2+4),top:0})
  }
  await sharp({create:{width:width*4+4,height:height*2,channels:3,background:'#102723'}}).composite(inputs)
    .png().toFile(join(out,lens+(region?'-'+region:'')+'-pair-'+end+'.png'))
  results.push({lens,region,rect,samples,changed,maxError})
  console.log(lens,changed,maxError,samples.map(s=>[s.mean.toFixed(2),s.std.toFixed(2),s.probes.map(p=>p.rgb[2])]))
}

// In the original Classic the upper flight is partly buried in the grass.
// Keep the grass gap visible in the evidence when removing the synthetic cap.
const steps=[]
const original=stem(51,'E-focus').replace(/-hq$/,'-classic')
for(const [i,file] of [original,stem(end-1,'E-focus'),stem(end,'E-focus')].entries()){
  const meta=read(file)
  for(const k of ['objects','matrix','projection','width','height','time','renderer']){
    assert.deepEqual(meta[k],read(original)[k])
  }
  steps.push({input:await sharp(file+'.png').extract({left:536,top:248,width:194,height:185})
    .resize(388,370,{kernel:'nearest'}).png().toBuffer(),left:i*392,top:0})
}
await sharp({create:{width:1172,height:370,channels:3,background:'#102723'}})
  .composite(steps).png().toFile(join(out,'E-stair-pair-'+end+'.png'))

const clips=[]
let track
for(const [i,n] of [end-1,end].entries()){
  const file=stem(n,'I-medium')
  const {sha,...meta}=read(file+'-video')
  assert.equal(sha,read(file).sha)
  assert.deepEqual([meta.width,meta.height,meta.frames.length],[768,432,8])
  if(track)assert.deepEqual(meta,track)
  track=meta
  const raw=execFileSync('ffmpeg',['-v','error','-threads','1','-i',file+'.mp4','-vf','crop=62:68:328:202','-f','rawvideo','-pix_fmt','rgb24','-'])
  const size=62*68*3
  assert.equal(raw.length,size*8)
  for(let j=0;j<8;j++)clips.push({left:j*126,top:i*140,input:raw.subarray(j*size,(j+1)*size),
    raw:{width:62,height:68,channels:3}})
}
await sharp({create:{width:1006,height:276,channels:3,background:'#102723'}})
  .composite(await Promise.all(clips.map(async({input,raw,...pos})=>({...pos,
    input:await sharp(input,{raw}).resize(124,136,{kernel:'nearest'}).png().toBuffer()}))))
  .png().toFile(join(out,'I-motion-pair-'+end+'.png'))
writeFileSync(join(out,'details-R'+end+'.json'),JSON.stringify(results,null,2))
