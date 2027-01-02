import {lightingViews115} from './lighting-views115.mjs'
import {measureCrowns} from './crowns115.mjs'
import {verifyHistory102} from './verify-history102.mjs'
// Both anonymous columns, 36 views and three Play cameras and fixed crown windows.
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
  round:115,
  versions:['920905478ec86f51877a7d762885ce8aa4ed8db4','aa5f8f1e98355118a7a5be8793d945f881499f1d'],
  selection:'AFEGIBDJLKHC',repeat:'FCDG',
  orderHash:'7d039b80bbab5b706e7172555954c1e7ea1d41ddf8edf5c4bf7afc1cafa1b7e6'
})
const {original,versions}=result.assets
// A separate shader-only run has to match R114 byte-for-byte.
// Keep these 36 pairs out of the 192 pairs measured for the release.
result.program=checkPairs(root,115,'CIG',{count:6,trial:'d2f59119e5af1a1d298873cb83b57c32b803fac6'})
result.programReverse=checkPairs(root,115,'CIG',{count:6,reverse:true,trial:'d2f59119e5af1a1d298873cb83b57c32b803fac6'})
// All twelve reversals are planned before recording.
result.followup=checkPairs(root,115,'AEIBJLKH',{count:8,reverse:true})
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
  for(const folder of ['audit-pairs115','audit-pairs115-reverse']){
    const {order,series:[prior,current]}=JSON.parse(readFileSync(join(root,folder,key+'.json')))
    current.forEach((ms,i)=>{
      const group=order[2*i]===115?first:second
      group.push(100*(ms/prior[i]-1))
    })
  }
  const all=summarize([...first,...second],16)
  assert.equal(all.wins,result.paired.results[key].wins+results[key].wins)
  result.byOrder[key]={first:summarize(first,8),second:summarize(second,8),all}
}
result.walk=await verifyTrail95(root,{51:original,95:'bf787bf4d88289d8a371f60094aa9524104a827f',114:versions[0],115:versions[1]},115)
const hash=file=>createHash('sha256').update(readFileSync(join(root,file))).digest('hex')
result.crowns=await measureCrowns(root)
const script=name=>fileURLToPath(new URL(name,import.meta.url))
// Keep the extra Play compositions out of fixed-camera scores.
result.play={}
for(const key of ['B','G','G-wide']){
  const dirs=[],poses=[]
  for(const [i,n] of [114,115].entries())for(const mode of ['classic','hq']){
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
assert.equal(hash('native-order.json'),'ce82e790962693ae605a5b991c127f4accbcaa74013398e3af5d87bd05e6a8cf')
assert.equal(hash('native-votes.json'),'63c952954e235c06a0b10f3cf9bec8a027a4c16751253604fc05604b9d222fc3')
assert.equal(hash('lighting-order.json'),'7fe0370c2424c1fde80b30337dae4f7ea8a2db170857f9641257f3a617b7099e')
assert.equal(hash('lighting-votes.json'),'d8a4affde6e92a995cb6da4875a5022da6abb2f7e791e3e908c3073fcd6ddd36')
function checkedVotes(prefix,views){
  const answers=JSON.parse(readFileSync(join(root,prefix+'-votes.json')))
  const labels=JSON.parse(readFileSync(join(root,prefix+'-order.json')))
  assert.deepEqual(Object.keys(answers),views.map((_,i)=>String(i+1)))
  assert.deepEqual(Object.keys(labels),views)
  const checked={}
  for(const [i,[name,{order,hashes}]] of Object.entries(labels).entries()){
    assert.deepEqual([...order].sort((x,y)=>x-y),[114,115])
    assert.equal(hashes.length,3)
    const answer=answers[i+1]
    assert(['X','Y','tie'].includes(answer.preference))
    for(const text of [answer.reason,answer.issue])assert(typeof text==='string'&&text.trim().length>0)
    for(const [idx,n] of order.entries()){
      const frameDir=name.endsWith('-trail95-trail')?'trials115/probes/lens/'+n:'audit'+n
      assert.equal(hash(join(frameDir,name+'-hq.png')),hashes[idx+1])
    }
    checked[name]={...answer,order,preferredRound:order['XY'.indexOf(answer.preference)]??null}
  }
  return checked
}
result.native=checkedVotes('native',native104)
result.lightingReview=checkedVotes('lighting',lightingViews115)
result.history=verifyHistory102(root,versions[1],'EFCD',115)
checkMarket(result)
result.metrics=await measure95(root,result.frames,result.walk,115)
console.log(JSON.stringify(result,null,2))
