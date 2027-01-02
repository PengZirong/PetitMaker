import {measureTerraces} from './measure-terraces104.mjs'
import {checkLanding104} from './check-landing104.mjs'
import {verifyHistory102} from './verify-history102.mjs'
// Both anonymous columns, 36 views and three Play cameras and two independent shader timing trials.
import {native104} from './details104.mjs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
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
  round:104,
  versions:['813835ff2af1143c284258e003f675976bc7daef','f3fc8e3812db6c9f30a0641fa199087663e4991e'],
  selection:'AFEGIBDJLKHC',repeat:'FCDG',
  orderHash:'28d437ad69da0273ee72528bf434cd0dc0f40037a056109d83ae146d7880f37d'
})
const {original,versions}=result.assets
// All twelve reversals are planned before recording.
result.followup=checkPairs(root,104,'AEIBJLKH',{count:8,reverse:true})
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
  for(const folder of ['audit-pairs104','audit-pairs104-reverse']){
    const {order,series:[prior,current]}=JSON.parse(readFileSync(join(root,folder,key+'.json')))
    current.forEach((ms,i)=>{
      const group=order[2*i]===104?first:second
      group.push(100*(ms/prior[i]-1))
    })
  }
  const all=summarize([...first,...second],16)
  assert.equal(all.wins,result.paired.results[key].wins+results[key].wins)
  result.byOrder[key]={first:summarize(first,8),second:summarize(second,8),all}
}
result.walk=await verifyTrail95(root,{51:original,95:'bf787bf4d88289d8a371f60094aa9524104a827f',103:versions[0],104:versions[1]},104)
const hash=file=>createHash('sha256').update(readFileSync(join(root,file))).digest('hex')
// Each isolated optimization must preserve the entire lossless source frame.
for(const [name,folder,trial,patch] of [
  ['screen','isolated','b6b7d9d557e56b427fb2591b62b308e34e81575b','74e0d756910666cc4e33671e44cdeb325b2a5fc8fc324322864d629015ab5ff0'],
  ['solar','compact','4c2852950419a6507863ed31c542cb7590ba6d77','42c8bc90db584662a647de7d6f37532505f68ee7474f77c1b7d865a5393a29d0']
]){
  assert.equal(hash('patches/'+name+'.patch'),patch)
  assert.notEqual(trial,versions[1])
  result[name]=checkPairs(root,104,'DCG',{count:6,control:versions[0],trialRef:'check',folder,trial})
  for(const scene of 'DCGJ'){
    const stem=scene+'-medium-hq'
    const ref='audit103/'+stem,probe=folder+'/check/'+stem
    const read=p=>JSON.parse(readFileSync(join(root,p+'.json')))
    const a=read(ref),b=read(probe)
    assert.equal(b.sha,trial)
    assert.equal(a.sha,versions[0])
    for(const k of ['profile','map','view','mode','trees','calls','triangles','matrix','projection','objects','replacements'])
      assert.deepEqual(a[k],b[k],scene+' '+k)
    assert.equal(hash(ref+'.png'),hash(probe+'.png'))
  }
}
const script=name=>fileURLToPath(new URL(name,import.meta.url))
// Keep the extra Play compositions out of fixed-camera scores.
result.play={}
for(const key of ['B','G','G-wide']){
  const dirs=[],poses=[]
  for(const [i,n] of [103,104].entries())for(const mode of ['classic','hq']){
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
assert.equal(hash('native-order.json'),'410c205f743cfd64d3a34d80ce457b9868f3e84d3a95d9826bd0310d5d077628')
assert.equal(hash('native-votes.json'),'71f67420dd8e25164a728c16687a90a4b19a4294cd6d31176af3469d0af0ff89')
const answers=JSON.parse(readFileSync(join(root,'native-votes.json')))
const labels=JSON.parse(readFileSync(join(root,'native-order.json')))
assert.deepEqual(Object.keys(answers),native104.map((_,i)=>String(i+1)))
assert.deepEqual(Object.keys(labels),native104)
result.native={}
for(const [i,[name,{order,hashes}]] of Object.entries(labels).entries()){
  assert.deepEqual([...order].sort((x,y)=>x-y),[103,104])
  assert.equal(hashes.length,3)
  const answer=answers[i+1]
  assert(['X','Y','tie'].includes(answer.preference))
  for(const text of [answer.reason,answer.issue])assert(typeof text==='string'&&text.trim().length>0)
  for(const [idx,n] of order.entries()){
    const prefix=name.endsWith('-trail95-trail')?'trials104/probes/lens/'+n:'audit'+n
    assert.equal(hash(join(prefix,name+'-hq.png')),hashes[idx+1])
  }
  result.native[name]={...answer,order,preferredRound:order['XY'.indexOf(answer.preference)]??null}
}
result.landing=await checkLanding104(root,versions[1])
result.terraces={103:await measureTerraces(root,103),104:await measureTerraces(root,104)}
result.history=verifyHistory102(root,versions[1],'EFCD',104)
checkMarket(result)
result.metrics=await measure95(root,result.frames,result.walk,104)
console.log(JSON.stringify(result,null,2))
