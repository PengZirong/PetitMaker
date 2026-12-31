// Compare representative canopy layers at native resolutions. The player image
// supplies an independent luminance range, not a target for pixel matching.
import assert from 'node:assert/strict'
const boxes={
  'G-focus':{top:[428,278,552,332],lower:[393,368,528,399],join:[450,405,525,437],
    appleTop:[1072,249,1187,308],appleLower:[980,368,1122,414],
    fruit:[944,367,966,383],trunk:[1042,492,1066,546],road:[774,461,863,581]},
  'G-medium':{distant:[471,78,717,191],mango:[473,403,609,597]},
  'B-player':{apple:[22,131,104,201],wall:[720,191,844,281]},
  'C-player':{apple:[277,367,347,411],fan:[551,357,648,411],overlap:[245,404,359,476],
    fruit:[252,515,261,523],trunk:[328,553,340,565],pink:[375,66,421,103],fir:[695,100,740,158]},
  'C-medium':{apple:[856,579,943,672],fan:[519,363,573,413]},
  'J-focus':{cross:[120,424,950,489],junction:[480,535,715,687],garden:[360,606,791,677],
    door:[880,105,998,166],sign:[490,292,550,311],counter:[884,308,944,353]}
}
const locked=new Set(['pink','fruit','trunk','road','wall','cross','junction','garden','door','sign','counter'])
const round=x=>Number(x.toFixed(3))
function measure({data,width,channels=4},[x,y,X,Y],ref=data){
  const n=(Y-y)*(X-x)
  const hist=[0,1,2].map(()=>new Uint32Array(256))
  let sum=0,sq=0,changed=0,black=0,peak=0
  for(let j=y;j<Y;j++)for(let i=x;i<X;i++){
    const k=j*(width*channels+1)+1+i*channels
    const l=.299*data[k]+.587*data[k+1]+.114*data[k+2]
    sum+=l
    sq+=l*l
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
  return {median,pixels:n,mean:round(sum/n),sd:round(Math.sqrt(Math.max(0,sq/n-(sum/n)**2))),changed,peak,black}
}
const refs={top:[433,27,688,84],lower:[303,442,529,527],right:[1270,487,1554,567]}

export function checkCanopy86({vis,rgba},versions){
  const player={width:1920,channels:3,data:rgba('artifacts/visual-regression/extra-refs/P10',true)}
  const reference=Object.fromEntries(Object.entries(refs).map(([name,box])=>[name,{box,...measure(player,box)}]))
  const rows=[],warnings=[]
  const trial='trials86/probes/canopy'
  const candidate=vis(trial+'/G-focus-hq').sha
  assert.equal(candidate,'e15955339b22b6d8b6e295ea8c36054298f262f7')
  const tier='fabc6df4a814add76c593e37fd36e67f890b1d84'
  assert(!versions.includes(candidate)&&!versions.includes(tier))
  for(const [lens,areas] of Object.entries(boxes)){
    const stems=['audit85',trial,'trials86/probes/tier','audit86'].map(dir=>dir+'/'+lens+'-hq')
    const frames=stems.map(stem=>vis(stem))
    assert.deepEqual(frames.map(f=>f.sha),[versions[0],candidate,tier,versions[1]])
    for(const f of frames){
      assert(f.inventory.strict&&f.inventory.strictNormals)
      assert.deepEqual([f.mode,f.lite,f.profile.remodel,f.replacements],['hq',false,false,[]])
      for(const field of ['map','view','mode','matrix','projection','renderer','time','objects','width',
        'height','trees','calls','triangles','profile','inventory'])assert.deepEqual(f[field],frames[0][field],lens+' '+field)
    }
    const images=stems.map(stem=>({data:rgba('artifacts/visual-regression/'+stem),width:1280}))
    for(const [name,box] of Object.entries(areas)){
      const [baseline,isolated,layered,release]=images.map(img=>measure(img,box,images[0].data))
      if(locked.has(name)){
        if(isolated.changed)warnings.push(lens+' '+name+' trial changed')
        if(layered.changed)warnings.push(lens+' '+name+' layered changed')
        if(release.changed)warnings.push(lens+' '+name+' release changed')
      }
      if(isolated.black>baseline.black||layered.black>baseline.black||release.black>baseline.black)warnings.push(lens+' '+name+' new near-black')
      rows.push({lens,name,box,baseline,isolated,layered,release})
    }
  }
  const focus=name=>rows.find(r=>r.lens==='G-focus'&&r.name===name)
  const contrast=layer=>round(focus('top')[layer].mean-focus('lower')[layer].mean)
  const gap={reference:round(reference.top.mean-reference.lower.mean),
    baseline:contrast('baseline'),isolated:contrast('isolated'),layered:contrast('layered'),release:contrast('release')}
  return {candidate,tier,reference,gap,rows,warnings}
}
