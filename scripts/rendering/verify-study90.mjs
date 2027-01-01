import assert from 'node:assert/strict'
import {renderStudy,sample} from './verify-render-study.mjs'

export const {verify:verify90,verifyTrials}=renderStudy({
  round:90,previous:'2f3b0ee6323f8c263239f15f5e7473fe949009ca',
  trialCount:32,supplement:checkRelease,
  pilots:{
    canopy:['JFBGC','9be462460fe275eeb10aa36d6a3e758947fd9b64'],
    relief:['JEBF','45cdbc748db69beafa55dba55824fbde1cba3636'],
    bend:['KEA','cc5d13ad4cd361332e55e49f70d56204fe62bfe9'],
  },
  paired:{
    river:['EKA','a6277dbf1aefd216c351a5dd303174c248db4605'],
    quiet:['EKA','d0d15180d9f60146d3d5def1f2d5829cc099cfac'],
  },
})

// The pair timings use identical images, but cannot on their own prove
// an earlier exit preserves the active support of the caustic pattern.
function checkRelease({read,vis,rgba},versions){
  assert.equal(versions[1],'a01eab3300ebbdc80bd78d817b4d5468df65a730')
  const runs=[89,90].map(n=>read('catalog-audit/water-R'+n))
  assert.deepEqual(runs[1],vis('trials90/probes/river-probe'))
  const [before,after]=runs.map(run=>{
    const bins=run.histogram
    assert.deepEqual(run.errors,[0,0,0])
    assert.deepEqual(run.blurs,[0,.05,.1,.15,.2])
    assert.equal(run.samples,3932160)
    assert.equal(bins.length,10)
    assert.equal(bins[0],0)
    assert(bins.every(x=>Number.isSafeInteger(x)&&x>=0))
    assert.equal(bins.reduce((s,n)=>s+n,0),run.samples)
    const visits=bins.reduce((s,n,i)=>s+n*i,0)
    assert.equal(run.meanSites,visits/run.samples)
    return visits
  })
  assert(after<before)
  assert.deepEqual(runs[1].source,runs[0].source)
  return {search:{before,after,samples:runs[1].samples},marketWindows:checkMarketWindows(rgba)}
}

// Additional fixed windows from the R89 ground experiment. In particular,
// its side paving failed even though the six close-up controls passed.
export function checkMarketWindows(rgba){
  const windows={
    medium:{sun:[480,520,549,584],road:[687,486,766,536],shade:[315,524,348,584]},
    focus:{paving:[343,402,729,491],cross:[469,536,718,664],grass:[1084,628,1213,690]},
    side:{sun:[1038,487,1143,523],paving:[626,349,768,421],shade:[1115,311,1150,331]},
  }
  const rows=[]
  for(const [view,boxes] of Object.entries(windows)){
    const [a,b]=[89,90].map(r=>rgba('artifacts/visual-regression/audit'+r+'/J-'+view+'-hq'))
    for(const [name,box] of Object.entries(boxes)){
      const {changed,max,n}=sample(a,b,box)
      assert.equal(changed,0,view+' '+name)
      rows.push({view,name,box,n,changed,max})
    }
  }
  return rows
}
