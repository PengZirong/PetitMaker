import {checkComponents113} from "./verify-components113.mjs"
import sharp from 'sharp'
import {measureRoots,panels} from './roots113.mjs'
import {verifyHistory102} from './verify-history102.mjs'
// Both anonymous columns, 36 views and three Play cameras and fixed root windows.
import {native104} from './details104.mjs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {checkPairs} from './verify-paired-cost.mjs'
import {checkMarket,compare,regions,verifyReview} from './verify-review.mjs'
import {verifyTrail95} from './verify-trail95.mjs'
import {measure95} from './measure-frame95.mjs'

const root=process.argv[2]||'artifacts/visual-regression'
const result=await verifyReview(root,{
  round:113,
  versions:['e4c0d1aa1102ceb7b90a1fbe72b9bf08af258f9e','c2bb7162a7b6dfac6afe31ab8af3add008833582'],
  selection:'AFEGIBDJLKHC',repeat:'FCDG',
  orderHash:'babf028555398c6aec469b7efd1635b7f577a1af135c9e93891387a696bd8728'
})
const {original,versions}=result.assets
result.components=checkComponents113(root)
// All twelve reversals are planned before recording.
result.followup=checkPairs(root,113,'AEIBJLKH',{count:8,reverse:true})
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
  for(const folder of ['audit-pairs113','audit-pairs113-reverse']){
    const {order,series:[prior,current]}=JSON.parse(readFileSync(join(root,folder,key+'.json')))
    current.forEach((ms,i)=>{
      const group=order[2*i]===113?first:second
      group.push(100*(ms/prior[i]-1))
    })
  }
  const all=summarize([...first,...second],16)
  assert.equal(all.wins,result.paired.results[key].wins+results[key].wins)
  result.byOrder[key]={first:summarize(first,8),second:summarize(second,8),all}
}
result.walk=await verifyTrail95(root,{51:original,95:'bf787bf4d88289d8a371f60094aa9524104a827f',112:versions[0],113:versions[1]},113)
const hash=file=>createHash('sha256').update(readFileSync(join(root,file))).digest('hex')
result.roots=await measureRoots(root)
const script=name=>fileURLToPath(new URL(name,import.meta.url))
// Keep the extra Play compositions out of fixed-camera scores.
result.play={}
for(const key of ['B','G','G-wide']){
  const dirs=[],poses=[]
  for(const [i,n] of [112,113].entries())for(const mode of ['classic','hq']){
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
// The third, cropped ballot compares the retained baseline with this
// version. Never merge it with the full-scene or native-picture votes.
// Check the last retained render too. R112 was only a trial.
const paving={
  medium:'1f08e16027a1cf89ef64157c5e3e36e2ad85d31585f257d3b1b07e91e22a8bdd',
  focus:'e51180bd3350f44d01ff5ea1fd94c4e94952c231287ddd06f51907b35cd2bb58',
  side:'88b3b2523c37c64cf9efea9b86819d4551e985c89176c738c0a3c8e22529cea6'
}
result.retainedMarket=[]
for(const [view,digest] of Object.entries(paving)){
  const files=[111,113].map(n=>'audit'+n+'/J-'+view+'-hq')
  const [a,b]=files.map(f=>JSON.parse(readFileSync(join(root,f+'.json'))))
  assert.equal(a.sha,'395f01bad1add08b7d3bb15130c0c59308081569')
  assert.equal(b.sha,versions[1])
  assert.equal(hash(files[0]+'.png'),digest)
  for(const field of ['map','objects','matrix','projection','time','width','height','profile','view','mode','lite'])
    assert.deepEqual(a[field],b[field])
  const pair=await Promise.all(files.map(f=>sharp(join(root,f+'.png')).removeAlpha().raw().toBuffer()))
  for(const box of regions[view]){
    const sample=compare(pair,box)
    assert.equal(sample.changed,0,view+' vs retained paving')
    result.retainedMarket.push({view,box,...sample})
  }
}
assert.equal(result.retainedMarket.reduce((n,r)=>n+r.size,0),99274)
assert.equal(hash('contact-key.json'),'44819c6b3f2251d8e946da0f053f8384ab1d12729af165efba383469b996d53b')
assert.equal(hash('contact-votes.json'),'8a7125cc62caebfa3ca35e0281956a544c7c287004f8ae881e9e13309dbc26a8')
const keyMap=JSON.parse(readFileSync(join(root,'contact-key.json')))
const votes=JSON.parse(readFileSync(join(root,'contact-votes.json')))
result.contactVotes={}
for(const [i,k] of [...'CGK'].entries()){
  const [left,top,width,height]=panels[k]
  const order=keyMap[i+1],answer=votes[i+1]
  assert.deepEqual([...order].sort(),[111,113])
  for(const [j,n] of order.entries()){
    const original=join(root,'trials113/probes/lens',String(n),k+'-trail95-trail-hq.png')
    const pixels=await sharp(original).extract({left,top,width,height}).raw().toBuffer()
    const crop=sharp(join(root,'contact-blind',(i+1)+'-'+'XY'[j]+'.png'))
    const meta=await crop.metadata()
    assert.deepEqual([meta.width,meta.height],[width,height])
    assert(pixels.equals(await crop.raw().toBuffer()))
  }
  result.contactVotes[k]={...answer,order,preferredRound:order['XY'.indexOf(answer.preference)]??null}
}
assert.equal(hash('native-order.json'),'3cb26188da76504a730b9be3633efb6e42e4b0bf3d9e1e6ea39b6302f6c19637')
assert.equal(hash('native-votes.json'),'ed194ad775760e1ad5f7083f1aee12875976e795cbdedae190309d4d88377bcc')
const answers=JSON.parse(readFileSync(join(root,'native-votes.json')))
const labels=JSON.parse(readFileSync(join(root,'native-order.json')))
assert.deepEqual(Object.keys(answers),native104.map((_,i)=>String(i+1)))
assert.deepEqual(Object.keys(labels),native104)
result.native={}
for(const [i,[name,{order,hashes}]] of Object.entries(labels).entries()){
  assert.deepEqual([...order].sort((x,y)=>x-y),[112,113])
  assert.equal(hashes.length,3)
  const answer=answers[i+1]
  assert(['X','Y','tie'].includes(answer.preference))
  for(const text of [answer.reason,answer.issue])assert(typeof text==='string'&&text.trim().length>0)
  for(const [idx,n] of order.entries()){
    const prefix=name.endsWith('-trail95-trail')?'trials113/probes/lens/'+n:'audit'+n
    assert.equal(hash(join(prefix,name+'-hq.png')),hashes[idx+1])
  }
  result.native[name]={...answer,order,preferredRound:order['XY'.indexOf(answer.preference)]??null}
}
result.history=verifyHistory102(root,versions[1],'EFCD',113)
checkMarket(result)
result.metrics=await measure95(root,result.frames,result.walk,113)
console.log(JSON.stringify(result,null,2))
