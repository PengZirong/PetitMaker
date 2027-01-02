// Compare the isolated crown trial and the combined renderer independently.
// Packed verification supplies decoded PNG scanlines. Only the local CLI uses sharp.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'

const root='artifacts/visual-regression'
const stock='e2a582f64681765fe6d34721b9de4ef37b0a43ae'
const previous='bf9a4602f89f4d5c1552e91e83e7203c5c4e3e01'
const candidate='a144275c22bc243e0f93897a9295b39a931749a4'
const trial='trials87/probes/crown'
const boxes={
  'G-focus':{top:[428,278,552,332],lower:[393,368,528,399],join:[450,405,525,437],
    appleTop:[1072,249,1187,308],appleLower:[980,368,1122,414],
    fruit:[944,367,966,383],trunk:[1042,492,1066,546],road:[774,461,863,581]},
  'G-medium':{distant:[471,78,717,191],mango:[473,403,609,597]},
  'B-player':{apple:[22,131,104,201],wall:[720,191,844,281]},
  'C-player':{apple:[277,367,347,411],fan:[551,357,648,411],overlap:[245,404,359,476],
    fanMiddle:[530,436,674,473],fanLower:[530,507,674,524],
    fruit:[252,515,261,523],trunk:[328,553,340,565],pink:[375,66,421,103],fir:[695,100,740,158]},
  'C-medium':{apple:[856,579,943,672],fan:[519,363,573,413]},
  'J-focus':{cross:[120,424,950,489],junction:[480,535,715,687],garden:[360,606,791,677],
    door:[880,105,998,166],sign:[490,292,550,311],counter:[884,308,944,353]}
}
const locked=new Set(['pink','fruit','trunk','road','wall','cross','junction','garden','door','sign','counter'])
const refs={top:[433,27,688,84],lower:[303,442,529,527],right:[1270,487,1554,567]}
const round=x=>Number(x.toFixed(3))

// Upper bounds are exclusive. columnSd is the population deviation of
// vertical column means, so a horizontal band alone cannot drive it up.
function measure(data,[x,y,X,Y],ref=data,player=false){
  const [width,height,channels]=player?[1920,1080,3]:[1280,720,4]
  const pitch=data.length/height,offset=pitch-width*channels
  assert((offset===1||offset===0)&&data.length===ref.length)
  assert(0<=x&&x<X&&X<=width&&0<=y&&y<Y&&Y<=height)
  const n=(Y-y)*(X-x)
  const hist=[0,1,2].map(()=>new Uint32Array(256))
  const columns=new Float64Array(X-x)
  let sum=0,sq=0,changed=0,black=0,peak=0
  for(let j=y;j<Y;j++)for(let i=x;i<X;i++){
    const k=j*pitch+offset+i*channels
    const l=.299*data[k]+.587*data[k+1]+.114*data[k+2]
    sum+=l
    sq+=l*l
    columns[i-x]+=l
    let d=0
    for(let c=0;c<3;c++){
      hist[c][data[k+c]]++
      d=Math.max(d,Math.abs(data[k+c]-ref[k+c]))
    }
    if(d)changed++
    if(Math.max(data[k],data[k+1],data[k+2])<=5)black++
    peak=Math.max(peak,d)
  }
  function rank(channel,target){
    let count=0
    for(let i=0;i<256;i++)if((count+=channel[i])>target)return i
    assert.fail('missing channel sample')
  }
  const median=hist.map(channel=>(rank(channel,(n-1)>>1)+rank(channel,n>>1))/2)
  const columnSd=round(Math.sqrt(columns.reduce((s,v)=>s+(v/(Y-y)-sum/n)**2,0)/columns.length))
  return {median,pixels:n,mean:round(sum/n),sd:round(Math.sqrt(Math.max(0,sq/n-(sum/n)**2))),columnSd,changed,peak,black}
}

const camera=['map','view','matrix','projection','time','objects','width','height','renderer']
const geometry=['trees','calls','triangles','profile','inventory']
function equal(a,b,fields,label){
  for(const field of fields){
    assert.notEqual(a[field],undefined,label+' missing '+field)
    assert.deepEqual(a[field],b[field],label+' '+field)
  }
}

function checkFrames({vis,hash},name,dirs,shas){
  const [key,view]=name.split('-')
  const stem=(dir,mode)=>dir+'/'+name+'-'+mode
  const original=vis(stem(dirs[0],'classic'))
  assert.deepEqual([original.map,original.view,original.mode,original.sha,original.width,original.height,original.time],
    [key,view,'classic',stock,1280,720,2],name)
  const before=vis(stem(dirs[1],'hq'))
  const hashes=[hash(stem(dirs[0],'classic'))]
  for(const [i,dir] of dirs.slice(1).entries()){
    const hq=vis(stem(dir,'hq')),classic=vis(stem(dir,'classic'))
    assert.equal(hash(stem(dir,'classic')),hashes[0],name+' '+dir+' Classic')
    for(const f of [classic,hq]){
      equal(original,f,camera,name)
      assert.equal(f.sha,shas[i],dir+' '+name)
      assert.deepEqual(f.replacements,[])
    }
    equal(before,hq,geometry,name)
    assert.deepEqual([classic.mode,hq.mode,hq.lite,hq.profile.remodel,hq.cut.identical,hq.profile.environment],
      ['classic','hq',false,false,true,'day'])
    assert(hq.inventory.strict&&hq.inventory.strictNormals)
    hashes.push(hash(stem(dir,'hq')))
  }
  for(const value of hashes)assert.match(value,/^[a-f0-9]{64}$/)
  return hashes
}

export function checkClose87({vis,hash},versions){
  const lenses=[]
  const dir='trials87/probes/lens/'
  const refs={F:['P16','P19'],J:['P15','B'],K:['P17','A']}
  for(const key of 'FJK'){
    const board=vis(dir+'boards/'+key)
    assert.equal(board.key,key)
    assert.deepEqual(board.evidence.map(row=>row.ref),refs[key])
    assert.deepEqual(board.evidence.map(row=>row.view),['detail87','oblique87'])
    for(const {view,versions:pair,ref} of board.evidence){
      assert.deepEqual(pair,versions)
      const name=key+'-'+view
      const hashes=checkFrames({vis,hash},name,[51,86,87].map(n=>dir+n),versions)
      const path=dir+'87/'+name+'-hq'
      const saved=vis(path+'-street'),refFrame=vis(path)
      const {before,active,restored,preset,frame}=saved
      assert.deepEqual([saved.sha,saved.map,saved.view,saved.mode,saved.identical],
        [versions[1],key,view,'hq',true])
      equal(frame,refFrame,['objects','time','width','height','profile','lite','renderer','replacements'],path)
      const coords=p=>[p.fov,...Object.values(p.eye),...Object.values(p.target)]
      const delta=Math.max(...coords(before).map((v,i)=>Math.abs(v-coords(restored)[i])))
      assert(delta<1e-7&&delta===saved.difference,path+' camera restore')
      assert.equal(active.fov,preset.fov)
      for(const axis of ['x','z'])assert(Math.abs(before.target[axis]-active.target[axis])<1e-7)
      const {eye:e,target:t}=active
      const d=Math.hypot(e.x-t.x,e.y-t.y,e.z-t.z)
      assert(Math.abs(d-preset.distance)<1e-6)
      assert(Math.abs(Math.asin((e.y-t.y)/d)*180/Math.PI-preset.pitch)<1e-6)
      const theta=preset.azimuth*Math.PI/180
      assert(Math.abs(Math.sin(theta)*(e.z-t.z)-Math.cos(theta)*(e.x-t.x))<1e-6)
      assert(Math.cos(theta)*(e.z-t.z)+Math.sin(theta)*(e.x-t.x)>0)
      const street={path:path+'-street',sha256:hash(path+'-street'),preset,delta}
      lenses.push({name,ref,hashes,changed:hashes[1]!==hashes[2],street})
    }
  }
  return lenses
}

export function checkCanopy87({vis,rgba,digests,hash},versions,{trialOnly=false}={}){
  const digest=hash??(stem=>digests.get(root+'/'+stem+'.png'))
  assert.equal(versions[0],previous)
  assert.equal(versions.length,trialOnly?1:2)
  if(!trialOnly)assert.match(versions[1],/^[a-f0-9]{40}$/)
  const dirs=['audit51','audit86',trial],shas=[previous,candidate]
  if(!trialOnly){
    dirs.push('audit87')
    shas.push(versions[1])
  }
  const player=rgba(root+'/extra-refs/P10',true)
  const reference=Object.fromEntries(Object.entries(refs).map(([name,box])=>[name,{box,...measure(player,box,player,true)}]))
  const rows=[],views=[],warnings=[]
  const layers=trialOnly?['baseline','isolated']:['baseline','isolated','release']
  for(const [lens,areas] of Object.entries(boxes)){
    const hashes=checkFrames({vis,hash:digest},lens,dirs,shas)
    views.push({lens,hashes})
    const images=dirs.slice(1).map(dir=>rgba(root+'/'+dir+'/'+lens+'-hq'))
    for(const [name,box] of Object.entries(areas)){
      const row={lens,name,box,locked:locked.has(name)}
      for(const [i,layer] of layers.entries()){
        const stats=measure(images[i],box,images[0])
        row[layer]=stats
        if(row.locked&&stats.changed)warnings.push(lens+' '+name+' '+layer+' control changed')
        if(stats.black>row.baseline.black)warnings.push(lens+' '+name+' '+layer+' new near-black')
      }
      if(!trialOnly)row.releaseVsTrial=measure(images[2],box,images[1]).changed
      rows.push(row)
    }
  }
  const find=(lens,name)=>rows.find(r=>r.lens===lens&&r.name===name)
  const top=find('G-focus','top'),lower=find('G-focus','lower')
  const gap={reference:round(reference.top.mean-reference.lower.mean)}
  const rightGap={}
  for(const layer of layers){
    gap[layer]=round(top[layer].mean-lower[layer].mean)
    rightGap[layer]=round(find('G-focus','appleTop')[layer].mean-find('G-focus','appleLower')[layer].mean)
  }
  assert.deepEqual([gap.baseline,lower.baseline.columnSd,find('C-player','fanLower').baseline.columnSd],[14.995,4.303,13.6])
  const cautions=[]
  for(const layer of layers.slice(1)){
    if(Math.abs(top[layer].mean-top.baseline.mean)>2)cautions.push(layer+' G top shifted by more than 2')
    if(gap[layer]<gap.baseline-1)cautions.push(layer+' G contrast fell by more than 1')
    for(const [lens,names] of [['G-focus',['lower','appleLower']],['C-player',['fanMiddle','fanLower']]]){
      if(names.every(name=>find(lens,name)[layer].columnSd<=find(lens,name).baseline.columnSd)){
        cautions.push(layer+' '+lens+' neither lower region gained lateral contrast')
      }
    }
  }
  return {versions,candidate,reference,gap,rightGap,views,rows,warnings,cautions}
}

// The standalone path uses the same checks on unpacked images. REVIEW_ROOT
// names the visual-regression directory rather than its parent.
export function localReview(dir=root){
  const vis=stem=>JSON.parse(readFileSync(join(dir,stem+'.json')))
  const hash=stem=>createHash('sha256').update(readFileSync(join(dir,stem+'.png'))).digest('hex')
  return {vis,hash}
}

export async function readCanopy87(dir=root,{trialOnly=false}={}){
  const {default:sharp}=await import('sharp')
  const ctx=localReview(dir)
  const versions=[previous]
  const dirs=['audit86',trial]
  if(!trialOnly){
    versions.push(ctx.vis('audit87/G-focus-hq').sha)
    dirs.push('audit87')
  }
  const images=new Map()
  const stems=['extra-refs/P10',...Object.keys(boxes).flatMap(lens=>dirs.map(d=>d+'/'+lens+'-hq'))]
  for(const stem of stems){
    const player=stem==='extra-refs/P10'
    const {data,info}=await sharp(join(dir,stem+'.png')).raw().toBuffer({resolveWithObject:true})
    assert.deepEqual([info.width,info.height,info.channels],player?[1920,1080,3]:[1280,720,4],stem)
    images.set(root+'/'+stem,data)
  }
  return checkCanopy87({...ctx,rgba:stem=>images.get(stem)},versions,{trialOnly})
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const report=await readCanopy87(process.env.REVIEW_ROOT,{trialOnly:process.argv.includes('--trial-only')})
  console.log(JSON.stringify(report,null,2))
  if(report.warnings.length)process.exitCode=1
}
