// Both anonymous columns, 36 views and an independent fog-depth trial.
import {native99} from './details99.mjs'
import {checkPorch100} from './check-porch100.mjs'
import {checkShelf100} from './check-shelf100.mjs'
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
  round:100,
  versions:['778b561bf90baf884efe6a008e43204dc4c09070','304698aead136ced2c931ac2f1d4466c5a730fa1'],
  selection:'AFEGIBDJLKHC',repeat:'FCDG',
  orderHash:'40a19f72050b09c3f8f8f536be0f909b71f9c2b0c5ed7f692b3a9d1bbc12ab6c'
})
const {original,versions}=result.assets
// All twelve reversals are planned before recording.
result.followup=checkPairs(root,100,'AEIBJLKH',{count:8,reverse:true})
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
  for(const folder of ['audit-pairs100','audit-pairs100-reverse']){
    const {order,series:[prior,current]}=JSON.parse(readFileSync(join(root,folder,key+'.json')))
    current.forEach((ms,i)=>{
      const group=order[2*i]===100?first:second
      group.push(100*(ms/prior[i]-1))
    })
  }
  const all=summarize([...first,...second],16)
  assert.equal(all.wins,result.paired.results[key].wins+results[key].wins)
  result.byOrder[key]={first:summarize(first,8),second:summarize(second,8),all}
}
result.walk=await verifyTrail95(root,{51:original,95:'bf787bf4d88289d8a371f60094aa9524104a827f',99:versions[0],100:versions[1]},100)
const hash=file=>createHash('sha256').update(readFileSync(join(root,file))).digest('hex')
assert.equal(hash('patches/fog.patch'),'6ca21bf376aec3a76aa63642c65c8972739885d2b130c15fc76487577aa8a95f')
const fog='82fffdb9ac7c454de006ab0e7852d25e61dee81c'
assert.notEqual(fog,versions[1])
result.fog=checkPairs(root,100,'GECJ',{
  count:6,control:versions[0],trialRef:'check',folder:'isolated',trial:fog
})
// Same checks as the timed pairs, plus a strict byte comparison against
// the independently recorded R99 still in each scene.
for(const key of result.fog.selection){
  const file=key+'-medium-hq.png'
  assert.equal(hash('isolated/check/'+file),hash('audit99/'+file))
}
assert.equal(result.assets.grove.E.trees,0)
result.porch=await checkPorch100(root,versions)
result.shelf=await checkShelf100(root,versions[1])
assert.equal(hash('native-order.json'),'9b1efd5624ad6d52224454855b198cae6cbc9c5155adf6a24acc2c78cbdd48b0')
assert.equal(hash('native-votes.json'),'45898efa8a2830862dc5634a2b235b0bd9e24fa8e1852d64ce4e4b30bfa518f6')
const answers=JSON.parse(readFileSync(join(root,'native-votes.json')))
const labels=JSON.parse(readFileSync(join(root,'native-order.json')))
assert.deepEqual(Object.keys(answers),native99.map((_,i)=>String(i+1)))
assert.deepEqual(Object.keys(labels),native99)
result.native={}
for(const [i,[name,{order,hashes}]] of Object.entries(labels).entries()){
  assert.deepEqual([...order].sort((x,y)=>x-y),[99,100])
  assert.equal(hashes.length,3)
  const answer=answers[i+1]
  assert(['X','Y','tie'].includes(answer.preference))
  for(const text of [answer.reason,answer.issue])assert(typeof text==='string'&&text.trim().length>0)
  for(const [idx,n] of order.entries()){
    const prefix=name.endsWith('-trail95-trail')?'trials100/probes/lens/'+n:'audit'+n
    assert.equal(hash(join(prefix,name+'-hq.png')),hashes[idx+1])
  }
  result.native[name]={...answer,order,preferredRound:order['XY'.indexOf(answer.preference)]??null}
}
checkMarket(result)
// The offset lamp is on the small house next to the last market stall.
// Gate the entire frame outside the two receiver windows identified
// during the pilot, in addition to the previous nine pavement checks.
result.lampWindows={}
assert.equal(result.frames['J-focus'].changed,0)
for(const [id,box] of Object.entries({'J-medium':[832,196,855,231],'J-side':[729,122,776,170]})){
  const pair=await Promise.all([99,100].map(n=>sharp(join(root,'audit'+n,id+'-hq.png')).removeAlpha().raw().toBuffer()))
  const window=compare(pair,box)
  assert.equal(window.changed,result.frames[id].changed)
  assert(window.changed>0 && window.meanLumaShift>0)
  result.lampWindows[id]={box,...window}
}
result.metrics=await measure95(root,result.frames,result.walk,100)
console.log(JSON.stringify(result,null,2))
