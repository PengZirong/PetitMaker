import {checkInterpolation} from './check-interpolation103.mjs'
import {verifyHistory102} from './verify-history102.mjs'
// Both anonymous columns, 36 views and three Play cameras and an isolated ginkgo lighting trial.
import {native99} from './details99.mjs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {checkCanopy101} from './check-canopy101.mjs'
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
  round:103,
  versions:['9ccecafc900f389218c2fe216243d6cde926e1d3','813835ff2af1143c284258e003f675976bc7daef'],
  selection:'AFEGIBDJLKHC',repeat:'FCDG',
  orderHash:'4e152f0c94289baaa53ecce3da9d918037a317da2f8fb245c92bcbfefc2907f4'
})
const {original,versions}=result.assets
// All twelve reversals are planned before recording.
result.followup=checkPairs(root,103,'AEIBJLKH',{count:8,reverse:true})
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
  for(const folder of ['audit-pairs103','audit-pairs103-reverse']){
    const {order,series:[prior,current]}=JSON.parse(readFileSync(join(root,folder,key+'.json')))
    current.forEach((ms,i)=>{
      const group=order[2*i]===103?first:second
      group.push(100*(ms/prior[i]-1))
    })
  }
  const all=summarize([...first,...second],16)
  assert.equal(all.wins,result.paired.results[key].wins+results[key].wins)
  result.byOrder[key]={first:summarize(first,8),second:summarize(second,8),all}
}
result.walk=await verifyTrail95(root,{51:original,95:'bf787bf4d88289d8a371f60094aa9524104a827f',102:versions[0],103:versions[1]},103)
const hash=file=>createHash('sha256').update(readFileSync(join(root,file))).digest('hex')
assert.equal(hash('patches/fruit.patch'),'8190b2ca312eb7b69bf560f25db2b3d84c24b040f9395c483222b88925f03139')
const fruit='c7939e286d9ca2b3323d46eaca0006bc24adcf65'
assert.notEqual(fruit,versions[1])
result.fruit=checkPairs(root,103,'CGK',{
  count:6,control:versions[0],trialRef:'check',folder:'isolated',trial:fruit
})
const flat='310e51749373dc29d4438fda3cb26d18e6c4764a'
assert.equal(hash('patches/flat.patch'),'68d0cf727e28cedcddf33b8a43f631d169b0be46904967144e12daacee3e941b')
result.flat=checkPairs(root,103,'CGK',{
  count:6,control:fruit,trialRef:'check',folder:'compact',controlFolder:'isolated',trial:flat
})
result.flatPixels=await checkInterpolation(root,fruit,flat)
assert.equal(result.assets.grove.E.trees,0)
result.canopy=checkCanopy101(root,result.assets,103)
assert.deepEqual(result.canopy.changes,{})
const script=name=>fileURLToPath(new URL(name,import.meta.url))
// Keep the extra Play compositions out of fixed-camera scores.
result.play={}
for(const key of ['B','G','G-wide']){
  const dirs=[],poses=[]
  for(const [i,n] of [102,103].entries())for(const mode of ['classic','hq']){
    const path=join(root,'lens',n+'-'+key+'-'+mode)
    const pose=JSON.parse(readFileSync(join(path,'pose.json')))
    assert.deepEqual([pose.key,pose.mode,pose.sha],[key,mode,versions[i]])
    dirs.push(path)
    poses.push(pose)
  }
  execFileSync(process.execPath,[script('./lens102/check-pair.mjs'),...dirs],
    {env:{...process.env,SCENES:join(root,'twelve')}})
  result.play[key]={actual:poses[0].actual,hashes:poses.map(p=>p.pngHash)}
}
result.porch=JSON.parse(execFileSync(process.execPath,[script('./check-porch103.mjs'),'--isolated',
  ...[102,103].map(n=>join(root,'lens',n+'-B-hq'))],{encoding:'utf8'}))
assert.equal(hash('native-order.json'),'fad8f5f936fbb0e0d5a3c5e77f44c280d016e94c083a17ce11c19321a0d4bd5b')
assert.equal(hash('native-votes.json'),'ac4ae12bbe291f519c026454a2659f4f3fed8295c58f9032e45ffb6f0f46ee5c')
const answers=JSON.parse(readFileSync(join(root,'native-votes.json')))
const labels=JSON.parse(readFileSync(join(root,'native-order.json')))
assert.deepEqual(Object.keys(answers),native99.map((_,i)=>String(i+1)))
assert.deepEqual(Object.keys(labels),native99)
result.native={}
for(const [i,[name,{order,hashes}]] of Object.entries(labels).entries()){
  assert.deepEqual([...order].sort((x,y)=>x-y),[102,103])
  assert.equal(hashes.length,3)
  const answer=answers[i+1]
  assert(['X','Y','tie'].includes(answer.preference))
  for(const text of [answer.reason,answer.issue])assert(typeof text==='string'&&text.trim().length>0)
  for(const [idx,n] of order.entries()){
    const prefix=name.endsWith('-trail95-trail')?'trials103/probes/lens/'+n:'audit'+n
    assert.equal(hash(join(prefix,name+'-hq.png')),hashes[idx+1])
  }
  result.native[name]={...answer,order,preferredRound:order['XY'.indexOf(answer.preference)]??null}
}
result.history=verifyHistory102(root,versions[1],'EFCD',103)
checkMarket(result)
result.metrics=await measure95(root,result.frames,result.walk,103)
console.log(JSON.stringify(result,null,2))
