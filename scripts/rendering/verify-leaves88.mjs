// Recompute the same six local views from the packed HQ frames. The caller
// verifies the SHA-256 manifest and supplies JSON + unfiltered PNG scanlines.
// No browser or image library is needed. Classic is checked separately.
import assert from 'node:assert/strict'

const prefix='artifacts/visual-regression/'
const previous='371dedf9f50b8a67626f240506c228695d1d95dd'
const crown='08ee64219c0c4fe6a08d8f250b26efb4241b89e8'
const soft='99af5b456343c22be6781c2de5cfaea0c0fe4663'
const regions={
  'C-player':{fan:[551,357,648,411],fanMiddle:[530,436,674,473],fanLower:[530,507,674,524],
    apple:[277,367,347,411],overlap:[245,404,359,476],fruit:[252,515,261,523],trunk:[328,553,340,565],
    pink:[375,66,421,103],fir:[695,100,740,158]},
  'C-medium':{apple:[856,579,943,672],fan:[519,363,573,413]},
  'G-focus':{top:[428,278,552,332],lower:[393,368,528,399],join:[450,405,525,437],
    appleTop:[1072,249,1187,308],appleLower:[980,368,1122,414],fruit:[944,367,966,383],
    trunk:[1042,492,1066,546],road:[774,461,863,581]},
  'G-medium':{distant:[471,78,717,191],mango:[473,403,609,597]},
  'B-player':{apple:[22,131,104,201],wall:[720,191,844,281]},
  'J-focus':{cross:[120,424,950,489],junction:[480,535,715,687],garden:[360,606,791,677],
    door:[880,105,998,166],sign:[490,292,550,311],counter:[884,308,944,353]}
}
const locked=new Set(['pink','fir','fruit','trunk','road','wall','cross','junction','garden','door','sign','counter'])
const round=x=>Number(x.toFixed(3))

// Rectangles have exclusive right and bottom edges. Compare RGB in the
// original encoded space. verticalRms4 and edgePct use pairs four rows
// apart in the same column. A horizontal band cannot inflate columnSd.
function measure(data,[x,y,X,Y],ref){
  assert(0<=x&&x<X&&X<=1280&&0<=y&&y+4<Y&&Y<=720)
  const pitch=data.length/720,offset=pitch-4*1280
  assert((offset===0||offset===1)&&data.length===ref.length)
  const lum=k=>.299*data[k]+.587*data[k+1]+.114*data[k+2]
  let sum=0,sq=0,columns=0,vertical=0,edges=0,changed=0,peak=0,black=0,clip=0
  for(let u=x;u<X;u++){
    let col=0
    for(let v=y;v<Y;v++){
      const k=v*pitch+offset+4*u,l=lum(k)
      sum+=l
      sq+=l*l
      col+=l
      if(v>=y+4){
        const d=l-lum(k-4*pitch)
        vertical+=d*d
        if(Math.abs(d)>=24)edges++
      }
      const diff=Math.max(Math.abs(data[k]-ref[k]),Math.abs(data[k+1]-ref[k+1]),Math.abs(data[k+2]-ref[k+2]))
      if(diff)changed++
      peak=Math.max(peak,diff)
      const hi=Math.max(data[k],data[k+1],data[k+2])
      if(hi<=5)black++
      if(hi===255)clip++
    }
    columns+=(col/(Y-y))**2
  }
  const n=(X-x)*(Y-y),pairs=(X-x)*(Y-y-4)
  return {n,mean:round(sum/n),sd:round(Math.sqrt(Math.max(0,sq/n-(sum/n)**2))),
    columnSd:round(Math.sqrt(Math.max(0,columns/(X-x)-(sum/n)**2))),
    verticalRms4:round(Math.sqrt(vertical/pairs)),edgePct:round(100*edges/pairs),
    changed,peak,black,clip}
}

function checkFrame(f,ref,sha,lens,path){
  const [map,view]=lens.split('-')
  assert.deepEqual([f.sha,f.map,f.view,f.mode,f.width,f.height,f.time,f.lite,f.replacements],
    [sha,map,view,'hq',1280,720,2,false,[]],path)
  assert.deepEqual([f.inventory.strict,f.inventory.strictNormals,f.cut.identical,f.profile.remodel,f.profile.environment],
    [true,true,true,false,'day'],path)
  for(const matrix of [f.projection,f.matrix])assert(matrix.length===16&&matrix.every(Number.isFinite),path)
  for(const field of ['angle','fov','matrix','projection','objects','renderer','trees','profile','inventory','calls','triangles']){
    assert.notEqual(f[field],undefined,path+' missing '+field)
    assert.deepEqual(f[field],ref[field],path+' '+field)
  }
}

export function checkLeaves88({vis,rgba,digests},versions,{trialOnly=false}={}){
  assert.equal(versions.length,trialOnly?1:2)
  assert.equal(versions[0],previous)
  const stages={baseline:'audit87',crown:'trials88/probes/crown',soft:'trials88/probes/soft'}
  const revisions={baseline:previous,crown,soft}
  if(!trialOnly){
    assert.match(versions[1],/^[a-f0-9]{40}$/)
    assert(!Object.values(revisions).includes(versions[1]))
    stages.release='audit88'
    revisions.release=versions[1]
  }
  const views=[],rows=[],contrast={},warnings=[]
  const controls={regions:0,comparisons:0}
  for(const [lens,areas] of Object.entries(regions)){
    const images={},hashes={}
    const ref=vis('audit87/'+lens+'-hq')
    for(const [stage,dir] of Object.entries(stages)){
      if(stage==='soft'&&!['C','G'].includes(lens[0]))continue
      const stem=dir+'/'+lens+'-hq'
      const f=stage==='baseline'?ref:vis(stem)
      checkFrame(f,ref,revisions[stage],lens,stem)
      hashes[stage]=digests.get(prefix+stem+'.png')
      assert.match(hashes[stage],/^[a-f0-9]{64}$/,stem)
      images[stage]=rgba(prefix+stem)
    }
    views.push({lens,hashes})
    for(const [name,box] of Object.entries(areas)){
      const row={lens,name,box,locked:locked.has(name)}
      if(row.locked)controls.regions++
      for(const [stage,data] of Object.entries(images)){
        const stats=measure(data,box,images.baseline)
        row[stage]=stats
        if(stage==='baseline')continue
        const tag=lens+' '+name+' '+stage
        if(row.locked){
          assert.equal(stats.changed,0,tag+' control changed')
          controls.comparisons++
        }
        if(stats.black>row.baseline.black)warnings.push(tag+' near-black increased')
      }
      rows.push(row)
    }
  }
  for(const stage of Object.keys(stages)){
    const mean=name=>rows.find(row=>row.lens==='G-focus'&&row.name===name)[stage].mean
    contrast[stage]={left:round(mean('top')-mean('lower')),right:round(mean('appleTop')-mean('appleLower'))}
  }
  return {revisions,views,rows,contrast,controls,warnings}
}
