import assert from 'node:assert/strict'

// Supply vis and rgba from verify-packed-review.mjs. The latter reconstructs
// RGBA bytes in place, retaining the leading PNG filter byte on every row.
// Pack .json and .png for three audit51/K-{focus,medium,side}-classic and
// all eleven HQ lenses below in audit85, trials86/probes/banks and audit86.
export function checkFalls86({vis,rgba}){
  const sha={
    classic51:'e2a582f64681765fe6d34721b9de4ef37b0a43ae',
    hq85:'733c96e7b2ab135281e914de7f10ffb82e4b0236',
    banks:'cb0a012ad5416d80f2aa23d69e58fc474e4e39db',
    hq86:vis('audit86/K-focus-hq').sha
  }
  assert.match(sha.hq86,/^[a-f0-9]{40}$/)
  const dirs={classic51:'audit51',hq85:'audit85',banks:'trials86/probes/banks',hq86:'audit86'}
  const width=1280,height=720,stride=1+4*width
  function changed(a,b){
    let count=0
    for(let row=0;row<a.length;row+=stride){
      for(let i=row+1;i<row+stride;i+=4){
        if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])count++
      }
    }
    return count
  }
  function seam({matrix:m,projection:p},pixels){
    // Three stores the camera-to-world matrix column first. Invert its
    // rigid orientation with a transpose, then project the translated
    // point. Never use a separate crop coordinate for each rendition.
    assert.deepEqual(m.slice(3).filter((_,i)=>i%4===0),[0,0,0,1])
    for(const i of [0,4,8])for(const j of [0,4,8]){
      const product=m[i]*m[j]+m[i+1]*m[j+1]+m[i+2]*m[j+2]
      assert(Math.abs(product-Number(i===j))<1e-8,'camera is not rigid')
    }
    function luminance(x,z){
      const dot=i=>m[i]*(x-m[12])+m[i+1]*(.75-m[13])+m[i+2]*(z-m[14])
      const a=dot(0),b=dot(4),c=dot(8)
      const clip=i=>p[i]*a+p[i+4]*b+p[i+8]*c+p[i+12]
      const w=clip(3)
      assert(w>0)
      const u=Math.floor((1+clip(0)/w)*width/2),v=Math.floor((1-clip(1)/w)*height/2)
      assert(u>=0&&u<width&&v>=0&&v<height)
      const i=v*stride+1+4*u
      return .299*pixels[i]+.587*pixels[i+1]+.114*pixels[i+2]
    }
    // The K lower pool ends at z=-30.50 beside a lip set back to
    // -30.75. Span the T junction and a wider strip around it to check
    // for a step merely migrating sideways. World samples can hit the
    // same pixel under foreshortening. Keep them in their original order.
    const cross=[],wide=[]
    for(const z of [-30.83,-30.79,-30.75,-30.71,-30.67,-30.63,-30.59,-30.55,-30.51]){
      cross.push(Math.abs(luminance(-22.04,z)-luminance(-21.96,z)))
      for(let j=0;j<16;j++){
        const x=-22.52+j*.04
        wide.push(Math.abs(luminance(x,z)-luminance(x+.04,z)))
      }
    }
    const mean=values=>values.reduce((a,b)=>a+b,0)/values.length
    return {mean:mean(cross),peak:Math.max(...cross),samples:cross,wideMean:mean(wide),widePeak:Math.max(...wide)}
  }
  const rows=[]
  for(const map of 'KFHD')for(const view of map==='D'?['medium','player']:['focus','medium','side']){
    const lens=map+'-'+view
    const row={lens,changed:{},seam:map==='K'?{}:null}
    let previous,reference
    for(const id of ['hq85','banks','hq86',...(row.seam?['classic51']:[])]){
      const mode=id==='classic51'?'classic':'hq'
      const path=dirs[id]+'/'+lens+'-'+mode
      const f=vis(path)
      assert.deepEqual([f.sha,f.map,f.view,f.mode,f.width,f.height,f.time,f.lite,f.profile.environment,f.replacements],
        [sha[id],map,view,mode,width,height,2,false,'day',[]],path)
      for(const a of [f.matrix,f.projection])assert(a.length===16&&a.every(Number.isFinite),path)
      reference??=f
      for(const field of ['matrix','projection','objects','renderer']){
        assert.notEqual(f[field],undefined,path)
        assert.deepEqual(f[field],reference[field],path+' '+field)
      }
      if(mode==='hq')assert.deepEqual(f.profile,reference.profile,path)
      if(id==='banks'){
        // The isolated shader trial has no mesh changes. An integrated
        // release may independently change draw ranges or batching.
        for(const field of ['calls','triangles','trees']){
          assert.notEqual(f[field],undefined,path)
          assert.deepEqual(f[field],reference[field],path+' '+field)
        }
      }
      const pixels=rgba('artifacts/visual-regression/'+path)
      assert.equal(pixels.length,stride*height,path)
      if(id==='hq85')previous=pixels
      if(id==='banks'||id==='hq86')row.changed[id]=changed(previous,pixels)
      if(row.seam)row.seam[id]=seam(f,pixels)
    }
    rows.push(row)
  }
  // Report every control and all four versions, including negative trials.
  return {sha,rows}
}
