import assert from 'node:assert/strict'
import {sample} from './verify-render-study.mjs'

// Check the cached solar search and re-run the same material decision on
// each recorded camera, with the live matrix reads captured outside timing.
export function verifyVegetation({read,vis},round){
  const optics=read('catalog-audit/water-R'+round)
  assert.equal(optics.samples,3932160)
  assert.deepEqual(optics.errors,[0,0,0])
  const meadow=[]
  for(const key of 'ABCDEFGHIJKL'){
    const times=[]
    for(const suffix of ['','-reverse']){
      const pair=vis('audit-pairs'+round+suffix+'/'+key)
      const lookups=pair.work.map((w,i)=>{
        const {eye,mode,rows}=w.meadowReads
        const frame=vis('audit'+(round-1+i)+'/'+key+'-medium-hq')
        assert.deepEqual(eye,frame.matrix.slice(12,15))
        assert.equal(mode,0)
        const groups=pair.materials[i].meadow
        assert.deepEqual(Object.keys(rows).sort(),Object.keys(groups).sort())
        let visible=0,reads=0
        for(const [kind,row] of Object.entries(rows)){
          assert.equal(row.visible,groups[kind].visible)
          assert(Number.isSafeInteger(row.reads)&&row.reads>=0&&row.reads<=row.visible)
          assert.equal(typeof row.solid,'boolean')
          visible+=row.visible
          reads+=row.reads
        }
        return {visible,reads}
      })
      const [a,b]=pair.work.map(w=>w.meadowReads)
      for(const [kind,row] of Object.entries(a.rows)){
        assert.equal(b.rows[kind].solid,row.solid)
        assert.equal(b.rows[kind].visible,row.visible)
        assert(b.rows[kind].reads<=row.reads)
      }
      times.push(lookups)
    }
    assert.deepEqual(...times)
    const [before,after]=times[0]
    meadow.push({key,visible:before.visible,before:before.reads,after:after.reads})
  }
  return meadow
}

// Additional fixed windows from the R89 ground experiment. In particular,
// its side paving failed even though the six close-up controls passed.
export function checkMarketWindows(rgba,round){
  const windows={
    medium:{sun:[480,520,549,584],road:[687,486,766,536],shade:[315,524,348,584]},
    focus:{paving:[343,402,729,491],cross:[469,536,718,664],grass:[1084,628,1213,690]},
    side:{sun:[1038,487,1143,523],paving:[626,349,768,421],shade:[1115,311,1150,331]},
  }
  const rows=[]
  for(const [view,boxes] of Object.entries(windows)){
    const [a,b]=[round-1,round].map(r=>rgba('artifacts/visual-regression/audit'+r+'/J-'+view+'-hq'))
    for(const [name,box] of Object.entries(boxes)){
      const {changed,max,n}=sample(a,b,box)
      assert.equal(changed,0,view+' '+name)
      rows.push({view,name,box,n,changed,max})
    }
  }
  return rows
}
