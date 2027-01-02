import assert from 'node:assert/strict'
import {renderStudy} from './verify-render-study.mjs'
import {verifyVegetation,checkMarketWindows} from './verify-vegetation92.mjs'
import {equal} from './verify-sources87.mjs'

const previous='ff5cba2f643e57066385b59936136e449720ceb1'
const current='d14a24559440608144d46322124fa6992a9a481e'
const revisions={51:'e2a582f64681765fe6d34721b9de4ef37b0a43ae',91:previous,92:current}
const pilot='0a1dc9b8b83b26fd1ceb98ab5cdf03071489a190'
const {verify,verifyTrials}=renderStudy({
  round:92,previous,trialCount:8,pilots:{cap:['GCJ',pilot]},
  paired:{select:['BFIL','5baa7322608287cc421469661c89057e99e9c63e']},
  supplement(context,versions){
    const {rgba,vis,hash}=context
    assert.deepEqual(versions,[previous,current])
    const meadow=verifyVegetation(context,92)
    assert(meadow.every(row=>row.before===0&&row.after===0))
    // With either the selected shader or its baseline, the finished image
    // must be identical to the isolated daylight experiment.
    for(const key of 'GCJ')for(const view of key==='C'?['medium','player']:['medium','focus','side']){
      const frame=key+'-'+view+'-hq'
      assert.equal(hash('trials92/probes/pilots/cap/'+frame),hash('audit92/'+frame),frame)
    }
    return {meadow,front:checkFront({vis,hash}),marketWindows:checkMarketWindows(rgba,92)}
  },
})
export {verify as verify92,verifyTrials}

// Supplementary low angles are never substituted for scored camera views.
export function checkFront({vis,hash}){
  const root='trials92/probes/lens/'
  const rows=[]
  for(const key of 'GC'){
    const board=vis(root+'boards/'+key)
    const poses=['detail92','oblique92']
    assert.deepEqual(board.evidence.map(x=>x.view),poses)
    for(const view of poses){
      const file=(n,mode)=>root+n+'/'+key+'-'+view+'-'+mode
      const actual=vis(file(92,'hq')),stock=hash(file(51,'classic'))
      for(const n of [51,91,92])for(const mode of n===51?['classic']:['classic','hq']){
        const stem=file(n,mode),frame=vis(stem)
        assert.deepEqual([frame.sha,frame.map,frame.view,frame.mode,frame.lite,frame.width,frame.height],
          [revisions[n],key,view,mode,false,1280,720])
        equal(frame,actual,['matrix','projection','time','objects','renderer','fov','angle'],stem)
        assert.deepEqual(frame.inventory.counts,actual.inventory.counts)
        if(mode==='classic')assert.equal(hash(stem),stock)
        else{
          equal(frame,actual,['profile','inventory','calls','triangles'],stem)
          assert.deepEqual(frame.replacements,[])
          assert(frame.cut.identical)
        }
      }
      const {el:pitch}=actual.angle
      assert(pitch>=15&&pitch<=22)
      rows.push({key,view,pitch,fov:actual.fov,eye:actual.matrix.slice(12,15),
        same:hash(file(91,'hq'))===hash(file(92,'hq'))})
    }
  }
  return rows
}
