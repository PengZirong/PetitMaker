// Both anonymous columns, 36 views and an independent animated caustics trial.
import {native99} from './details99.mjs'
import {checkWater101} from './check-water101.mjs'
import {checkCanopy101} from './check-canopy101.mjs'
import {verifyMotion} from './verify-motion101.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {checkPairs} from './verify-paired-cost.mjs'
import {checkMarket,verifyReview} from './verify-review.mjs'
import {verifyTrail95} from './verify-trail95.mjs'
import {measure95} from './measure-frame95.mjs'

const root=process.argv[2]||'artifacts/visual-regression'
const result=await verifyReview(root,{
  round:101,
  versions:['304698aead136ced2c931ac2f1d4466c5a730fa1','b6a42ef8532fa594ff521c2a60341faa7a7d8cb6'],
  selection:'AFEGIBDJLKHC',repeat:'FCDG',
  orderHash:'22bbd19b47ddbe9cdef16a9b4953b9ae38be0b57547a1ba20813587761328a48'
})
const {original,versions}=result.assets
// All twelve reversals are planned before recording.
result.followup=checkPairs(root,101,'AEIBJLKH',{count:8,reverse:true})
const a=result.reverse,b=result.followup
assert.equal(a.count,b.count)
const total=a.total.map((value,i)=>value+b.total[i])
const results={...a.results,...b.results}
assert.deepEqual(Object.keys(results).sort(),[...'ABCDEFGHIJKL'])
result.allReverse={selection:a.selection+b.selection,reverse:true,count:a.count,
  total,wins:a.wins+b.wins,change:100*(total[2]/total[1]-1),results}
// The median of the two series can be sensitive to drift during the run.
// Also report within-pair relative changes, stratified by who rendered first.
// checkPairs above validates execution order, synchronization and frame identity.
result.byOrder={}
function summarize(changes,count){
  assert.equal(changes.length,count)
  assert(changes.every(Number.isFinite))
  const sorted=[...changes].sort((x,y)=>x-y)
  const mid=sorted.length/2
  return {count,wins:changes.filter(x=>x<0).length,medianPct:(sorted[mid-1]+sorted[mid])/2}
}
for(const key of Object.keys(results).sort()){
  const first=[],second=[]
  for(const folder of ['audit-pairs101','audit-pairs101-reverse']){
    const {order,series:[prior,current]}=JSON.parse(readFileSync(join(root,folder,key+'.json')))
    current.forEach((ms,i)=>{
      const group=order[2*i]===101?first:second
      group.push(100*(ms/prior[i]-1))
    })
  }
  const all=summarize([...first,...second],16)
  assert.equal(all.wins,result.paired.results[key].wins+results[key].wins)
  result.byOrder[key]={first:summarize(first,8),second:summarize(second,8),all}
}
result.walk=await verifyTrail95(root,{51:original,95:'bf787bf4d88289d8a371f60094aa9524104a827f',100:versions[0],101:versions[1]},101)
const hash=file=>createHash('sha256').update(readFileSync(join(root,file))).digest('hex')
assert.equal(hash('patches/motion.patch'),'81772c04c5be592c208d078fab6e0a2ef76a36ec1643f9d6daed5d8a0c10e91e')
const motion='6af3bd0db038b37cdfedcd5fd6e9f9e3ec70dbd9'
assert.notEqual(motion,versions[1])
result.motion=checkPairs(root,101,'HKAD',{
  count:6,control:versions[0],trialRef:'check',folder:'isolated',trial:motion
})
// Same checks as the timed pairs, plus a strict byte comparison against
// the independently recorded R100 still in each scene.
for(const key of result.motion.selection){
  const file=key+'-medium-hq.png'
  assert.equal(hash('isolated/check/'+file),hash('audit100/'+file))
}
assert.equal(result.assets.grove.E.trees,0)
result.work=verifyMotion(join(root,'isolated'))
result.water=await checkWater101(root)
result.canopy=checkCanopy101(root,result.assets)
assert.deepEqual(result.canopy.changes,{})
// A negative control with no trees and no raised pool in frame.
for(const angle of ['medium','focus','side']){
  const frame='E-'+angle+'-hq.png'
  assert.equal(hash('audit101/'+frame),hash('audit100/'+frame),frame)
}
assert.equal(hash('native-order.json'),'2936d45514b1c86a6f9750d5bca99d6adff5b83b81517876b8060f739d546ade')
assert.equal(hash('native-votes.json'),'fb025304ce78a1459c099ce670bd0f8cc831eb0ceb1cda3b5ed0a9bf10608aaa')
const answers=JSON.parse(readFileSync(join(root,'native-votes.json')))
const labels=JSON.parse(readFileSync(join(root,'native-order.json')))
assert.deepEqual(Object.keys(answers),native99.map((_,i)=>String(i+1)))
assert.deepEqual(Object.keys(labels),native99)
result.native={}
for(const [i,[name,{order,hashes}]] of Object.entries(labels).entries()){
  assert.deepEqual([...order].sort((x,y)=>x-y),[100,101])
  assert.equal(hashes.length,3)
  const answer=answers[i+1]
  assert(['X','Y','tie'].includes(answer.preference))
  for(const text of [answer.reason,answer.issue])assert(typeof text==='string'&&text.trim().length>0)
  for(const [idx,n] of order.entries()){
    const prefix=name.endsWith('-trail95-trail')?'trials101/probes/lens/'+n:'audit'+n
    assert.equal(hash(join(prefix,name+'-hq.png')),hashes[idx+1])
  }
  result.native[name]={...answer,order,preferredRound:order['XY'.indexOf(answer.preference)]??null}
}
checkMarket(result)
result.metrics=await measure95(root,result.frames,result.walk,101)
console.log(JSON.stringify(result,null,2))
