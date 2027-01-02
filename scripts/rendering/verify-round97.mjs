// Both anonymous columns, 36 views and all four independent trunk ablations.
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
  round:97,
  versions:['3f7d214f2dddbb07d6b1eb5968c6e9ec1299e746','8a653984f0f18ef0b2d1ae4fc0ec34367044eac7'],
  selection:'AFEGIBDJLKHC',repeat:'FCDG',
  orderHash:'eec65ccccb199f152ab60a64fa456aa7e6e140acb6066a1c3ff81f52cf49abcd'
})
const {original,versions}=result.assets
// The four planned reversals and eight added later cover all maps.
result.followup=checkPairs(root,97,'AEIBJLKH',{count:8,reverse:true})
const a=result.reverse,b=result.followup
assert.equal(a.count,b.count)
const total=a.total.map((value,i)=>value+b.total[i])
const results={...a.results,...b.results}
assert.deepEqual(Object.keys(results).sort(),[...'ABCDEFGHIJKL'])
result.allReverse={selection:a.selection+b.selection,reverse:true,count:a.count,
  total,wins:a.wins+b.wins,change:100*(total[2]/total[1]-1),results}
result.walk=await verifyTrail95(root,{51:original,95:'bf787bf4d88289d8a371f60094aa9524104a827f',96:versions[0],97:versions[1]},97)
assert.equal(createHash('sha256').update(readFileSync(join(root,'patches/trunk.patch'))).digest('hex'),
  'f90a622bec37f04ca4ad6371954392af31887d5e0971f4b1bde6b51bbdc80a49')
result.trial=checkPairs(root,97,'GCFJ',{count:6,control:versions[0],trialRef:'check',
  trial:'99457f21291a69048737429dc3e37153bc663a14'})
const hash=file=>createHash('sha256').update(readFileSync(join(root,file))).digest('hex')
assert.equal(hash('native-order.json'),'2e6cbebc26dcf95f0b9782bbc300acf624578f47dd80fdec7d18fb4c14f89934')
assert.equal(hash('native-votes.json'),'6c539435c71a6179ce95794933f062b88c6ca74844c822909aeeda5be0dd610b')
const answers=JSON.parse(readFileSync(join(root,'native-votes.json')))
const labels=JSON.parse(readFileSync(join(root,'native-order.json')))
assert.deepEqual(Object.keys(answers),['1','2','3','4','5','6'])
result.native={}
for(const [i,[name,{order,hashes}]] of Object.entries(labels).entries()){
  const answer=answers[i+1]
  assert(['X','Y','tie'].includes(answer.preference))
  for(const text of [answer.reason,answer.issue])assert(typeof text==='string'&&text.trim().length>0)
  for(const [idx,n] of order.entries()){
    const prefix=i>=2?'trials97/probes/lens/'+n:'audit'+n
    assert.equal(hash(join(prefix,name+'-hq.png')),hashes[idx+1])
  }
  result.native[name]={...answer,order,preferredRound:order['XY'.indexOf(answer.preference)]??null}
}
checkMarket(result)
result.metrics=await measure95(root,result.frames,result.walk,97)
console.log(JSON.stringify(result,null,2))
