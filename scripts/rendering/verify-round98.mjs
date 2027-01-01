// Both anonymous columns, 36 views and two independent timing trials.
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
  round:98,
  versions:['8a653984f0f18ef0b2d1ae4fc0ec34367044eac7','0e43d051ae820782c009918d4c2e7ca176d9ef46'],
  selection:'AFEGIBDJLKHC',repeat:'FCDG',
  orderHash:'7346505ab2bc3573ea25f9a467f6322dfe18f9847ee6fee7949027522363676b'
})
const {original,versions}=result.assets
// All twelve reversals are planned before recording.
result.followup=checkPairs(root,98,'AEIBJLKH',{count:8,reverse:true})
const a=result.reverse,b=result.followup
assert.equal(a.count,b.count)
const total=a.total.map((value,i)=>value+b.total[i])
const results={...a.results,...b.results}
assert.deepEqual(Object.keys(results).sort(),[...'ABCDEFGHIJKL'])
result.allReverse={selection:a.selection+b.selection,reverse:true,count:a.count,
  total,wins:a.wins+b.wins,change:100*(total[2]/total[1]-1),results}
result.walk=await verifyTrail95(root,{51:original,95:'bf787bf4d88289d8a371f60094aa9524104a827f',97:versions[0],98:versions[1]},98)
const hash=file=>createHash('sha256').update(readFileSync(join(root,file))).digest('hex')
assert.equal(hash('patches/projection.patch'),'08ad2a5754f7099c72f89b9689fc48168782b099e6fc11548f4f76f80c6fd902')
assert.equal(hash('patches/cardinal.patch'),'52ef08de2e2bccd195e92eac0b32702a072814cd86b8f4bb1ccc4c16b13a2317')
result.projection=checkPairs(root,98,'GCFKE',{count:6,control:versions[0],trial:'1fdffaa75a365a96b6368027dca638735f2be5c7'})
result.cardinal=checkPairs(root,98,'EFJI',{count:6,folder:'compact',control:versions[0],trial:'1d99cb9e8a73ae01cae77b07ceeaefb26a6ffe57'})
assert.equal(hash('native-order.json'),'035a44899360b1ca335029689293b5037d64d2509c3da633b0ca4c549f080c4e')
assert.equal(hash('native-votes.json'),'a2a82c79ea0b3eb4065ad1d8bf2f016b2f36b765a6abc9e5e46c23afbcbf0ee4')
const answers=JSON.parse(readFileSync(join(root,'native-votes.json')))
const labels=JSON.parse(readFileSync(join(root,'native-order.json')))
assert.deepEqual(Object.keys(answers),['1','2','3','4','5','6'])
result.native={}
for(const [i,[name,{order,hashes}]] of Object.entries(labels).entries()){
  const answer=answers[i+1]
  assert(['X','Y','tie'].includes(answer.preference))
  for(const text of [answer.reason,answer.issue])assert(typeof text==='string'&&text.trim().length>0)
  for(const [idx,n] of order.entries()){
    const prefix=i>=2?'trials98/probes/lens/'+n:'audit'+n
    assert.equal(hash(join(prefix,name+'-hq.png')),hashes[idx+1])
  }
  result.native[name]={...answer,order,preferredRound:order['XY'.indexOf(answer.preference)]??null}
}
checkMarket(result)
result.metrics=await measure95(root,result.frames,result.walk,98)
console.log(JSON.stringify(result,null,2))
