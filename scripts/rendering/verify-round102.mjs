import {checkTurfFrames} from './check-turf102.mjs'
import {verifyHistory102} from './verify-history102.mjs'
// Both anonymous columns, 36 views and three Play cameras and a single-level noise trial.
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
  round:102,
  versions:['b6a42ef8532fa594ff521c2a60341faa7a7d8cb6','9ccecafc900f389218c2fe216243d6cde926e1d3'],
  selection:'AFEGIBDJLKHC',repeat:'FCDG',
  orderHash:'452b99c8b1535a488dbc7ff5e06a28a01259ee735e9db3cd03fcec9645e47f4f'
})
const {original,versions}=result.assets
// All twelve reversals are planned before recording.
result.followup=checkPairs(root,102,'AEIBJLKH',{count:8,reverse:true})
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
  for(const folder of ['audit-pairs102','audit-pairs102-reverse']){
    const {order,series:[prior,current]}=JSON.parse(readFileSync(join(root,folder,key+'.json')))
    current.forEach((ms,i)=>{
      const group=order[2*i]===102?first:second
      group.push(100*(ms/prior[i]-1))
    })
  }
  const all=summarize([...first,...second],16)
  assert.equal(all.wins,result.paired.results[key].wins+results[key].wins)
  result.byOrder[key]={first:summarize(first,8),second:summarize(second,8),all}
}
result.walk=await verifyTrail95(root,{51:original,95:'bf787bf4d88289d8a371f60094aa9524104a827f',101:versions[0],102:versions[1]},102)
const hash=file=>createHash('sha256').update(readFileSync(join(root,file))).digest('hex')
assert.equal(hash('patches/lattice.patch'),'a7af53bfed6eeec504ba57fc7ef0e6f786262efaddc0155c2c1657fd0c967961')
const lattice='bbe47dfb20bd7cb015e841782b0e13d9dfa93e24'
assert.notEqual(lattice,versions[1])
result.lattice=checkPairs(root,102,'EFHD',{
  count:6,control:versions[0],trialRef:'check',folder:'isolated',trial:lattice
})
// Same checks as the timed pairs, plus a strict byte comparison against
// the independently recorded R101 still in each scene.
for(const key of result.lattice.selection){
  const file=key+'-medium-hq.png'
  assert.equal(hash('isolated/check/'+file),hash('audit101/'+file))
}
// Second isolated choice: bind constants for the fully enabled terrain shader.
assert.equal(hash('patches/turf.patch'),'285d57ad68a3c01a1e34ac2c5dc08b934be4bf5421744fd2db38360278c3f60f')
const turf='4879417f57f91621365007bbf58458d468448add'
assert.notEqual(turf,versions[1])
result.turf=checkPairs(root,102,'EFHD',{
  count:6,control:versions[0],trialRef:'check',folder:'compact',trial:turf
})
result.turfPixels=await checkTurfFrames(root)
assert.equal(result.assets.grove.E.trees,0)
result.canopy=checkCanopy101(root,result.assets,102)
assert.deepEqual(result.canopy.changes,{})
const script=name=>fileURLToPath(new URL(name,import.meta.url))
result.edge=JSON.parse(execFileSync(process.execPath,[script('./check-edge102.mjs'),
  join(root,'audit101'),join(root,'audit102')],{encoding:'utf8'}))
assert.deepEqual([result.edge.prior,result.edge.current],versions)
// Keep the extra Play compositions out of fixed-camera scores.
result.play={}
for(const key of ['B','G','G-wide']){
  const dirs=[],poses=[]
  for(const [i,n] of [101,102].entries())for(const mode of ['classic','hq']){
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
assert.equal(hash('native-order.json'),'045d0ccf6865422f082d41cca1bc09db626fbddc1e3189ab2979d52b9658aea2')
assert.equal(hash('native-votes.json'),'674b9779eb9afe12685243598520bbb2fb48c1480ad18a1fbf01ff93e145f60d')
const answers=JSON.parse(readFileSync(join(root,'native-votes.json')))
const labels=JSON.parse(readFileSync(join(root,'native-order.json')))
assert.deepEqual(Object.keys(answers),native99.map((_,i)=>String(i+1)))
assert.deepEqual(Object.keys(labels),native99)
result.native={}
for(const [i,[name,{order,hashes}]] of Object.entries(labels).entries()){
  assert.deepEqual([...order].sort((x,y)=>x-y),[101,102])
  assert.equal(hashes.length,3)
  const answer=answers[i+1]
  assert(['X','Y','tie'].includes(answer.preference))
  for(const text of [answer.reason,answer.issue])assert(typeof text==='string'&&text.trim().length>0)
  for(const [idx,n] of order.entries()){
    const prefix=name.endsWith('-trail95-trail')?'trials102/probes/lens/'+n:'audit'+n
    assert.equal(hash(join(prefix,name+'-hq.png')),hashes[idx+1])
  }
  result.native[name]={...answer,order,preferredRound:order['XY'.indexOf(answer.preference)]??null}
}
result.history=verifyHistory102(root,versions[1],'EFCD')
checkMarket(result)
result.metrics=await measure95(root,result.frames,result.walk,102)
console.log(JSON.stringify(result,null,2))
