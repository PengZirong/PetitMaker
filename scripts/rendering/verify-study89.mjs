import assert from 'node:assert/strict'
import {join} from 'node:path'
import {verify as verifyCamera} from './verify-camera89.mjs'
import {renderStudy} from './verify-render-study.mjs'

const previous='4072bc5a67591e7d583a057946e659d2ce2dfbe8'
const path='trials89/probes/'
const base='artifacts/visual-regression/'
const pilots={
  bank:['AKEF','d68332ec9be98e8c0168ab88188c3d26e0db823a'],
  pool:['AKF','80185475edeed0e69f006860789de70dcf7090ec','bank'],
  sky:['ACFJ','7826231e18933b215d80c65e945ffabf11b83cd6',null,{door:6402,counter:1417,sign:431,garden:0,cross:0,junction:1}],
  leaf:['CGBJ','9e90d3f09e2bcb1ce244cf93dbbb41d2e119e6c1'],
  ground:['JCA','f7297a42b3e4422cbb4d96154829a0873a8d0003'],
}
function cold({root,vis,digests},versions){
  const dir=path+'subject-cold'
  const result=verifyCamera(join(root,base,dir))
  assert.deepEqual(result,vis(dir+'/summary'))
  const plan=vis(dir+'/plan')
  assert.deepEqual([plan.keys,plan.mode],['FJK','classic'])
  assert.deepEqual([plan.pin[88].sha,plan.pin[89].sha],versions)
  assert.equal(result.coldLoads,6*plan.pairs)
  for(const [file,hash] of Object.entries(plan.driver))assert.equal(digests.get(base+path+'driver/'+file),hash)
  for(const [file,hash] of Object.entries(plan.maps))assert.equal(digests.get('artifacts/twelve/'+file),hash)
  const lite=vis(path+'lite')
  assert.equal(lite.mapHash,plan.maps['J.json'])
  assert.equal(lite.checks.length,6)
  for(const c of lite.checks){
    if(c.entered){
      assert.equal(c.changed,24)
      assert.equal(c.expected,false)
      assert.equal(c.after,c.negative)
      assert.equal(c.cleared,!c.negative)
    }else assert.equal(c.expected,c.after)
  }
  return {scenes:result.scenes,pairs:plan.pairs,coldLoads:result.coldLoads,lite:lite.checks}
}

export const {verify:verify89,verifyTrials}=renderStudy({
  round:89,previous,pilots,trialCount:46,
  paired:{bark:['CGJ','b8aa04befa91dc8e2dccc8839f375583277eb296']},
  supplement:(context,versions)=>({subject:cold(context,versions)}),
})
