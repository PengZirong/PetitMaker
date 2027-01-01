import assert from 'node:assert/strict'
import {verifyVegetation,checkMarketWindows} from './verify-vegetation92.mjs'
import {renderStudy} from './verify-render-study.mjs'
import {equal} from './verify-sources87.mjs'

const previous='a01eab3300ebbdc80bd78d817b4d5468df65a730'
const current='ff5cba2f643e57066385b59936136e449720ceb1'
const targets={B:['detail86','B1'],J:['detail87','J29']}
// [changed RGB pixels, pixels changing by at least 8, maximum channel change]
const wood={
  "F": [
    16557,
    1540,
    16
  ],
  "A": [
    17456,
    1777,
    15
  ],
  "G": [
    26845,
    3433,
    20
  ],
  "B": [
    6341,
    492,
    13
  ],
  "I": [
    27736,
    2804,
    16
  ],
  "L": [
    9419,
    1240,
    16
  ]
}

export const {verify:verify91}=renderStudy({
  round:91,previous,trialCount:0,pilots:{},supplement:checkRelease,
  paired:{
    search:['FAGBIL','535d6bf1cc9a9f1681e76a87c4d1ec0f1fec4e7b'],
    wood:['FAGBIL','3a8911afadd105cc1de22a37b00f3af8615e3e18',wood],
  },
})

function checkRelease({vis,rgba,read,hash},versions){
  assert.deepEqual(versions,[previous,current])
  const meadow=verifyVegetation({vis,read},91)
  assert(meadow.some(row=>row.before>row.after))
  return {front:checkFront({vis,hash}),marketWindows:checkMarketWindows(rgba,91),meadow}
}

// Compare the two established supplementary angles and both new poses.
// An old build does not have to implement the command to replay its camera.
export function checkFront({vis,hash}){
  const root='trials91/probes/lens/'
  const rows=[]
  const revisions={51:'e2a582f64681765fe6d34721b9de4ef37b0a43ae',90:previous,91:current}
  for(const [key,[first,id]] of Object.entries(targets)){
    const board=vis(root+'boards/'+key)
    assert.deepEqual(board.evidence.map(x=>x.view),[first,'front91'])
    for(const view of [first,'front91']){
      const file=(n,mode)=>root+n+'/'+key+'-'+view+'-'+mode
      const actual=vis(file(91,'hq'))
      const stock=hash(file(51,'classic'))
      for(const n of [51,90,91])for(const mode of n===51?['classic']:['classic','hq']){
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
        if(view==='front91'){
          const {subject}=frame
          assert.equal(subject.id,id)
          assert(subject.error>=0&&subject.error<1e-7)
          assert.deepEqual(subject.active,actual.subject.active)
          assert.deepEqual(subject.preset,actual.subject.preset)
          if(n===91){
            assert.equal(subject.queryMs.length,4)
            assert(subject.queryMs.every(ms=>Number.isFinite(ms)&&ms>=0))
          }else assert.equal(subject.from,current)
        }
      }
      const angle=actual.angle
      rows.push({key,view,pitch:angle.el,fov:actual.fov,eye:actual.matrix.slice(12,15),
        same:hash(file(90,'hq'))===hash(file(91,'hq'))})
    }
  }
  return rows
}
