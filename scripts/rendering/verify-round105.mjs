import {verifyCrownCost105,verifyComponents} from './verify-crown-cost105.mjs'
import {verifyHistory102} from './verify-history102.mjs'
// Both anonymous columns, 36 views and three Play cameras and a separate tree shader trial.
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
  round:105,
  versions:['f3fc8e3812db6c9f30a0641fa199087663e4991e','2dfa4b5ce14febcbb2ab5efce91c6ed67562ee95'],
  selection:'AFEGIBDJLKHC',repeat:'FCDG',
  orderHash:'a2da8484ac6620feb1903ada311ebea0f581c7d459a7b31fee4f1304221ac34b'
})
const {original,versions}=result.assets
// All twelve reversals are planned before recording.
result.followup=checkPairs(root,105,'AEIBJLKH',{count:8,reverse:true})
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
  for(const folder of ['audit-pairs105','audit-pairs105-reverse']){
    const {order,series:[prior,current]}=JSON.parse(readFileSync(join(root,folder,key+'.json')))
    current.forEach((ms,i)=>{
      const group=order[2*i]===105?first:second
      group.push(100*(ms/prior[i]-1))
    })
  }
  const all=summarize([...first,...second],16)
  assert.equal(all.wins,result.paired.results[key].wins+results[key].wins)
  result.byOrder[key]={first:summarize(first,8),second:summarize(second,8),all}
}
result.walk=await verifyTrail95(root,{51:original,95:'bf787bf4d88289d8a371f60094aa9524104a827f',104:versions[0],105:versions[1]},105)
const hash=file=>createHash('sha256').update(readFileSync(join(root,file))).digest('hex')
// Each isolated optimization must preserve the entire lossless source frame.
{
  const trial='58b7f76814a3c30bca7abcf931dc351b1024377e',patch='f1129fe85aac77527b7f98781737ff9d8de776b34a07ff77f40c102e6f01ae01',folder='isolated',name='simple'
  assert.equal(hash('patches/'+name+'.patch'),patch)
  assert.notEqual(trial,versions[1])
  result[name]=checkPairs(root,105,'CGI',{count:8,control:versions[0],trialRef:'check',folder,trial})
  for(const scene of 'CGIJ'){
    const stem=scene+'-medium-hq'
    const ref='audit104/'+stem,probe=folder+'/check/'+stem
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
  for(const [i,n] of [104,105].entries())for(const mode of ['classic','hq']){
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
assert.equal(hash('native-order.json'),'505eff7446e928c3a1a07bc59fdce4c50f1d0f63e95c9a6ae659507b6c2ad835')
assert.equal(hash('native-votes.json'),'857f638f0283bf895cb390bca6607ca454d598e59787d0cfc56d56823bc28982')
const answers=JSON.parse(readFileSync(join(root,'native-votes.json')))
const labels=JSON.parse(readFileSync(join(root,'native-order.json')))
assert.deepEqual(Object.keys(answers),native104.map((_,i)=>String(i+1)))
assert.deepEqual(Object.keys(labels),native104)
result.native={}
for(const [i,[name,{order,hashes}]] of Object.entries(labels).entries()){
  assert.deepEqual([...order].sort((x,y)=>x-y),[104,105])
  assert.equal(hashes.length,3)
  const answer=answers[i+1]
  assert(['X','Y','tie'].includes(answer.preference))
  for(const text of [answer.reason,answer.issue])assert(typeof text==='string'&&text.trim().length>0)
  for(const [idx,n] of order.entries()){
    const prefix=name.endsWith('-trail95-trail')?'trials105/probes/lens/'+n:'audit'+n
    assert.equal(hash(join(prefix,name+'-hq.png')),hashes[idx+1])
  }
  result.native[name]={...answer,order,preferredRound:order['XY'.indexOf(answer.preference)]??null}
}
result.cost=verifyCrownCost105(root,versions[0])
result.components=verifyComponents(root,versions[0])
result.history=verifyHistory102(root,versions[1],'EFCD',105)
checkMarket(result)
result.metrics=await measure95(root,result.frames,result.walk,105)
console.log(JSON.stringify(result,null,2))
