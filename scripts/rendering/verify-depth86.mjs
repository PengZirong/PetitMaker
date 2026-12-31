import assert from 'node:assert/strict'

// BEGIN CHECK-DEPTH-86
// vis and rgba must read through the verified archive manifest. The PNG
// decoder unfilters each RGBA row in place, retaining its initial filter byte.
export function checkDepth86({vis,rgba}){
  const dirs=['audit85/','trials86/probes/depth/','audit86/']
  const versions=['733c96e7b2ab135281e914de7f10ffb82e4b0236','602b2a2f0c2539d17e6374f952551d340e325c23']
  const regions={
    'E-medium':[['rearTurf',654,98,828,157],['leftHouse',381,104,487,190],['step',575,248,644,324,true],['bridge',643,373,828,442,true]],
    'G-medium':[['treeLine',471,78,717,191],['westField',10,110,194,188],['eastField',1040,112,1258,201],['gold',60,400,189,580,true]],
    'F-medium':[['rear',399,61,871,180],['channel',755,174,848,259],['gold',332,569,404,657,true]],
    'J-focus':[['farLeft',1,1,74,89],['door',880,105,998,166,true],['sign',490,292,550,311,true],
      ['counter',884,308,944,353,true],['garden',360,606,791,677,true],['cross',120,424,950,489,true],['junction',480,535,715,687,true]],
  }
  const width=1280,height=720,pitch=4*width+1
  const round=x=>Number(x.toFixed(4))
  // Match the original depthCheck probe's Rec.709 weights on encoded RGB.
  // RGB excursions count a pixel once even when multiple channels change.
  const luma=(p,i)=>.2126*p[i]+.7152*p[i+1]+.0722*p[i+2]
  function measure(lens,images,[name,x0,y0,x1,y1,protect=false]){
    assert(0<=x0&&x0<x1&&x1<=width&&0<=y0&&y0<y1&&y1<=height)
    const n=(x1-x0)*(y1-y0)
    const stats=images.map(()=>({sum:0,ss:0,changed:0,peak:0,brightened:0}))
    let releaseVsTrial=0
    const [base,trial,release]=images
    for(let y=y0;y<y1;y++){
      const start=pitch*y+1
      for(let i=start+4*x0;i<start+4*x1;i+=4){
        const reference=luma(base,i)
        for(let j=0;j<3;j++){
          const image=images[j],s=stats[j],v=j?luma(image,i):reference
          s.sum+=v
          s.ss+=v*v
          if(!j)continue
          const d=Math.max(Math.abs(base[i]-image[i]),Math.abs(base[i+1]-image[i+1]),Math.abs(base[i+2]-image[i+2]))
          if(d)s.changed++
          if(v>reference+.5)s.brightened++
          s.peak=Math.max(s.peak,d)
        }
        if(trial[i]!==release[i]||trial[i+1]!==release[i+1]||trial[i+2]!==release[i+2])releaseVsTrial++
      }
    }
    // The isolated haze trial owns these controls. Do not assume its
    // inclusion in R86 or impose its changes on the combined renderer.
    if(protect)assert.equal(stats[1].changed,0,lens+' '+name+' depth trial')
    if(name==='rearTurf')assert(stats[1].changed>0,'No daylight-air effect on the E rear slope')
    const results=stats.map(({sum,ss,changed,peak,brightened})=>({
      mean:round(sum/n),sd:round(Math.sqrt(Math.max(0,ss/n-(sum/n)**2))),changed,peak,brightened,
    }))
    return {lens,name,box:[x0,y0,x1,y1],protect,n,results,releaseVsTrial}
  }
  const rows=[],views=[]
  for(const key of 'EFGJ')for(const view of ['medium','focus','side']){
    const lens=key+'-'+view,stems=dirs.map(dir=>dir+lens+'-hq')
    const shots=stems.map(path=>vis(path)),base=shots[0]
    versions[2]??=shots[2].sha
    assert.match(versions[2],/^[0-9a-f]{40}$/)
    assert.notEqual(versions[2],versions[0])
    assert.deepEqual(shots.map(s=>s.sha),versions,lens)
    assert.deepEqual([base.map,base.view,base.mode,base.width,base.height,base.time,base.lite,base.replacements],
      [key,view,'hq',width,height,2,false,[]],lens)
    assert.deepEqual([base.profile.environment,base.profile.fog,base.profile.remodel],['day',true,false])
    for(const field of ['matrix','projection']){
      assert.equal(base[field].length,16)
      assert(base[field].every(Number.isFinite))
    }
    for(const [i,shot] of shots.entries()){
      const same=['map','view','mode','width','height','time','lite','replacements','matrix','projection','renderer','objects','profile']
      if(i===1)same.push('calls','triangles','trees')
      for(const field of same){
        assert.notEqual(base[field],undefined,lens+' '+field)
        assert.deepEqual(shot[field],base[field],stems[i]+' '+field)
      }
    }
    views.push(lens)
    if(!regions[lens])continue
    const images=stems.map(stem=>rgba('artifacts/visual-regression/'+stem))
    for(const image of images)assert.equal(image.length,pitch*height)
    for(const region of regions[lens])rows.push(measure(lens,images,region))
  }
  assert.equal(rows.length,18)
  assert.equal(rows.filter(r=>r.protect).length,10)
  return {order:['R85','depth','R86'],versions,views,rows}
}
// END CHECK-DEPTH-86
