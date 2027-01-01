// Both anonymous columns, 36 views and two independent timing trials.
import {native99} from './details99.mjs'
import {checkShelf99} from './check-shelf99.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {checkPairs} from './verify-paired-cost.mjs'
import sharp from 'sharp'
import {compare,checkMarket,verifyReview} from './verify-review.mjs'
import {verifyTrail95} from './verify-trail95.mjs'
import {measure95} from './measure-frame95.mjs'

const root=process.argv[2]||'artifacts/visual-regression'
const result=await verifyReview(root,{
  round:99,
  versions:['0e43d051ae820782c009918d4c2e7ca176d9ef46','778b561bf90baf884efe6a008e43204dc4c09070'],
  selection:'AFEGIBDJLKHC',repeat:'FCDG',
  orderHash:'f9a3b5949b78ef7a36c3b43675924b54d5803382364cba4d276ccbad8c3f7b58'
})
const {original,versions}=result.assets
// All twelve reversals are planned before recording.
result.followup=checkPairs(root,99,'AEIBJLKH',{count:8,reverse:true})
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
  for(const folder of ['audit-pairs99','audit-pairs99-reverse']){
    const {order,series:[prior,current]}=JSON.parse(readFileSync(join(root,folder,key+'.json')))
    current.forEach((ms,i)=>{
      const group=order[2*i]===99?first:second
      group.push(100*(ms/prior[i]-1))
    })
  }
  const all=summarize([...first,...second],16)
  assert.equal(all.wins,result.paired.results[key].wins+results[key].wins)
  result.byOrder[key]={first:summarize(first,8),second:summarize(second,8),all}
}
result.walk=await verifyTrail95(root,{51:original,95:'bf787bf4d88289d8a371f60094aa9524104a827f',98:versions[0],99:versions[1]},99)
const hash=file=>createHash('sha256').update(readFileSync(join(root,file))).digest('hex')
assert.equal(hash('patches/phase.patch'),'3cef7305bda1a12aca141e6b9c1dc386a114d3cae8588869e6c436a691aaff74')
assert.equal(hash('patches/canopy.patch'),'512544ee88c12fffdc5132be7126eacceccc3820bded384066db060a06e7b113')
const phase='b898bdc2e932c9ee5c0608de3402f879200f0add',canopy='9206a6dd363662b2c5c5e3c8c3eecf91c379a4f4'
assert.equal(new Set([...versions,phase,canopy]).size,4)
const trial={count:6,control:versions[0],trialRef:'check'}
result.phase=checkPairs(root,99,'GECJ',{...trial,folder:'isolated',trial:phase})
result.canopy=checkPairs(root,99,'GECJ',{...trial,folder:'compact',trial:canopy})
// E contains no trees. Its no-phase picture should match the archived
// R97 image. Reverting just the crown code must leave the R98 picture intact.
assert.equal(result.assets.grove.E.trees,0)
result.shelf=await checkShelf99(root,versions[1])
assert.equal(hash('isolated/check/E-medium-hq.png'),
  'e18612c2aab896730559929e0ab018e52fb5a8eea5800e5a6162b5a4d3fc96bf')
assert.equal(hash('compact/check/E-medium-hq.png'),hash('audit98/E-medium-hq.png'))
result.ablation={}
for(const key of result.phase.selection){
  const [baseline,noPhase,noCanopy]=await Promise.all(
    ['audit98','isolated/check','compact/check'].map(folder=>
      sharp(join(root,folder,key+'-medium-hq.png')).removeAlpha().raw().toBuffer()))
  const phase=compare([baseline,noPhase]),canopy=compare([baseline,noCanopy])
  assert(phase.changed>0)
  assert.equal(canopy.changed===0,key==='E')
  result.ablation[key]={phase,canopy}
}
assert.equal(hash('native-order.json'),'bf457c20cac7984ddf19678034747e477db46653e7b7f06731717d5272908a5f')
assert.equal(hash('native-votes.json'),'64afcacd4bc8d03831015f4cd5224b635a93fad4e885a41198ebe159e97d5aee')
const answers=JSON.parse(readFileSync(join(root,'native-votes.json')))
const labels=JSON.parse(readFileSync(join(root,'native-order.json')))
assert.deepEqual(Object.keys(answers),native99.map((_,i)=>String(i+1)))
assert.deepEqual(Object.keys(labels),native99)
result.native={}
for(const [i,[name,{order,hashes}]] of Object.entries(labels).entries()){
  assert.deepEqual([...order].sort(),[98,99])
  assert.equal(hashes.length,3)
  const answer=answers[i+1]
  assert(['X','Y','tie'].includes(answer.preference))
  for(const text of [answer.reason,answer.issue])assert(typeof text==='string'&&text.trim().length>0)
  for(const [idx,n] of order.entries()){
    const prefix=name.endsWith('-trail95-trail')?'trials99/probes/lens/'+n:'audit'+n
    assert.equal(hash(join(prefix,name+'-hq.png')),hashes[idx+1])
  }
  result.native[name]={...answer,order,preferredRound:order['XY'.indexOf(answer.preference)]??null}
}
checkMarket(result)
result.metrics=await measure95(root,result.frames,result.walk,99)
console.log(JSON.stringify(result,null,2))
