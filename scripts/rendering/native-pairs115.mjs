// A second still-only inspection at native resolution. No numerical votes
// enter the fixed-camera score from this supplemental comparison.
import {lightingViews115} from './lighting-views115.mjs'
import {native104} from './details104.mjs'
import {join} from 'node:path'
import {copyFileSync,linkSync,existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash,randomInt} from 'node:crypto'
import assert from 'node:assert/strict'
import sharp from 'sharp'

const [root,destination,option]=process.argv.slice(2)
assert(option===undefined||option==='--lighting')
const views=option?lightingViews115:native104
const record=join(root,option?'lighting-order.json':'native-order.json')
const saved=existsSync(record)?JSON.parse(readFileSync(record)):null
const evidence={}
mkdirSync(destination,{recursive:true})
const digest=file=>createHash('sha256').update(readFileSync(file)).digest('hex')
for(const [index,view] of views.entries()){
  const key=view[0], close=view.endsWith('-trail95-trail')
  const stem=join(root,close?'trials115/probes/lens/boards':'audit-board115',key)
  const row=JSON.parse(readFileSync(stem+'.json')).evidence.findIndex(e=>key+'-'+e.view===view)
  assert(row>=0)
  const file=label=>join(destination,String(index+1)+'-'+label+'.png')
  await sharp(stem+'.png').extract({left:16,top:146+416*row,width:640,height:360}).png().toFile(file('reference'))
  const order=saved?.[view]?.order??(randomInt(2)?[114,115]:[115,114])
  assert.deepEqual([...order].sort((x,y)=>x-y),[114,115])
  for(const [i,n] of order.entries()){
    const src=join(root,close?'trials115/probes/lens/'+n:'audit'+n,view+'-hq.png')
    const target=file('XY'[i])
    // Only opt in for immutable archive replays in a scratch tree.
    if(saved && process.env.REPLAY_IMMUTABLE==='1') linkSync(src,target)
    else copyFileSync(src,target)
  }
  evidence[view]={order,hashes:['reference','X','Y'].map(k=>digest(file(k)))}
}
if(saved)assert.deepEqual(evidence,saved)
else writeFileSync(record,JSON.stringify(evidence,null,2)+'\n',{flag:'wx'})
console.log(digest(record))
