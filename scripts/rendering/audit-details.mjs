// Measurements are for the named fixed cameras. Rectangles use half-open pixel bounds.
// Only use the original PNGs for colour measurements. MP4 frames are a visual aid.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'

const root=process.env.ARTIFACTS||'artifacts'
const out=join(root,'catalog-audit')
const end=Number(process.argv[2]||63)
assert(Number.isInteger(end)&&end>=63)
const stem=(round,lens)=>join(root,'visual-regression','audit'+round,lens+'-hq')
const read=file=>JSON.parse(readFileSync(file+'.json'))
const results=[]
const prior=end===67?'66c':end-1
// Keep the sample rectangles separate from the padded comparison crops.
// The two orchard crowns share one camera, the tide crosses the left edge.
const relief=end>=69?[
  ['E-focus',[401,353,521,364],[],'terrace'],
  ['G-focus',[950,154,1031,250],[],'far-crown'],
  ['G-focus',[989,335,1111,434],[],'near-crown'],
  ['D-medium',[150,235,312,330],[],'breaker'],
  ['D-player',[30,62,325,238],[],'tide'],
  ['L-medium',[26,220,297,271],[],'tide'],
]:[]
const jets=end>=67?[
  ['F-side',[1045,630,1165,688],[[1085,684],[1085,685],[1110,672],[1110,673],[1130,662],[1130,663],[1110,676],[1110,677]],'lip'],
  ['K-focus',[744,247,839,313],Array.from({length:10},(_,i)=>[[782,275+i],[783,275+i]]).flat(),'jets'],
  ['J-focus',[430,252,574,335],[],'stall'],
  ['J-focus',[884,308,944,353],[],'panel'],
  ['J-focus',[810,305,878,356],[],'basket'],
  ['G-focus',[832,318,905,370],[],'basket'],
  ['L-focus',[517,586,709,688],[],'food'],
]:[]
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
  ...(end>=74?[
    ['A-player',[671,427,697,458],[],'deck'],
    ['B-player',[636,316,770,365],[[710,347]],'sill'],
    ['E-focus',[592,268,667,290],[[625,273],[625,276],[625,280],[625,284]],'stephead'],
  ]:[]),
  ...(end>=73?[
    ['J-focus',[360,606,791,677],[],'garden'],
    ['K-focus',[892,549,990,648],[[947,615],[948,615],[949,615]],'landing'],
    ['F-focus',[751,119,961,277],[],'stairs'],
    ['E-focus',[523,252,733,416],[],'crossing'],
  ]:[]),
  ...(end>=72?[
    ['C-player',[519,371,665,497],[],'ginkgo'],
    ['J-focus',[80,5,309,135],[],'tiles'],
    ['F-focus',[316,439,531,566],[],'feet'],
    ['E-focus',[321,104,433,222],[],'arch'],
    ['A-player',[533,313,834,493],[],'logs'],
    ['K-focus',[249,479,1025,719],[],'bridge'],
  ]:[]),
  ...relief,
  ...jets,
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
  assert(x0>=0&&x1<=1280&&x0<x1&&y0>=0&&y1<=720&&y0<y1)
  const left=Math.max(0,x0-32),top=Math.max(0,y0-32)
  const width=Math.min(1280,x1+32)-left,height=Math.min(720,y1+32)-top
  let previous,base,changed=0,maxError=0
  for(const [i,n] of [prior,end].entries()){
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
    const rgbSum=[0,0,0]
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const [r,g,b]=rgb(x,y),luma=.299*r+.587*g+.114*b
      sum+=luma;sum2+=luma*luma;pixels++
      rgbSum[0]+=r;rgbSum[1]+=g;rgbSum[2]+=b
      if(base){
        const j=3*(y*info.width+x)
        const d=Math.max(Math.abs(r-base[j]),Math.abs(g-base[j+1]),Math.abs(b-base[j+2]))
        maxError=Math.max(maxError,d)
        changed+=Number(d>0)
      }
    }
    base=data
    samples.push({n,sha:meta.sha,pixels,rgbMean:rgbSum.map(v=>v/pixels),mean:sum/pixels,std:Math.sqrt(sum2/pixels-(sum/pixels)**2),
      probes:points.map(([x,y])=>({x,y,rgb:rgb(x,y)}))})
    if(end>=65 && !region && lens.startsWith('E-')){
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
for(const [i,file] of [original,stem(prior,'E-focus'),stem(end,'E-focus')].entries()){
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


// Store content digests before any resizing, compression or layout. A
// byte difference is a prompt for RGB or frame analysis, not a score.
if(end>=67){
  const folder=n=>join(root,'visual-regression','audit'+n)
  const digest=(n,f)=>createHash('sha256').update(readFileSync(join(folder(n),f))).digest('hex')
  const records=[]
  for(const suffix of ['-classic.png','-hq.png','-hq.mp4']){
    const video=suffix.endsWith('mp4')
    const from=video?end-1:prior
    const files=n=>readdirSync(folder(n)).filter(name=>name.endsWith(suffix)).sort()
    const names=files(end)
    assert.deepEqual(names,files(from))
    assert.equal(names.length,video?12:32)
    for(const name of names){
      const meta=name.slice(0,-4)+(video?'-video':'')
      const {sha:a,...before}=read(join(folder(from),meta))
      const {sha:b,...after}=read(join(folder(end),meta))
      // Captures have different performance metadata. Video frame
      // poses and sample times, on the other hand, must all match.
      if(video)assert.deepEqual(after,before,name)
      else for(const k of ['map','view','mode','time','width','height','matrix','projection','profile']){
        assert.notEqual(after[k],undefined)
        assert.deepEqual(after[k],before[k],name+' '+k)
      }
      const previous=digest(from,name),current=digest(end,name)
      const record={name,from,end,versions:[a,b],previous,current,identical:current===previous}
      if(end>=70&&suffix==='-classic.png'){
        const stock=read(join(folder(51),meta))
        for(const k of ['map','view','mode','time','width','height','matrix','projection','objects','renderer','calls','triangles']){
          assert.notEqual(stock[k],undefined)
          assert.deepEqual(after[k],stock[k],name+' R51 '+k)
        }
        record.original={sha:stock.sha,digest:digest(51,name)}
        record.original.identical=current===record.original.digest
      }
      records.push(record)
    }
  }
  writeFileSync(join(out,'capture-hashes-R'+end+'.json'),JSON.stringify(records,null,2))
}
