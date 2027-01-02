// A second still-only inspection at native resolution. No numerical votes
// enter the fixed-camera score from this supplemental comparison.
import {join} from 'node:path'
import {copyFileSync,existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash,randomInt} from 'node:crypto'
import assert from 'node:assert/strict'
import sharp from 'sharp'

const [root,destination]=process.argv.slice(2)
const record=join(root,'native-order.json')
const inputs=['C-player','G-focus',...'CDGK'.split('').map(key=>key+'-trail95-trail')]
const saved=existsSync(record)?JSON.parse(readFileSync(record)):null
const evidence={}
mkdirSync(destination,{recursive:true})
const digest=file=>createHash('sha256').update(readFileSync(file)).digest('hex')
for(const [index,view] of inputs.entries()){
  const key=view[0], close=index>=2
  const stem=join(root,close?'trials97/probes/lens/boards':'audit-board97',key)
  const row=JSON.parse(readFileSync(stem+'.json')).evidence.findIndex(e=>key+'-'+e.view===view)
  assert(row>=0)
  const file=label=>join(destination,String(index+1)+'-'+label+'.png')
  await sharp(stem+'.png').extract({left:16,top:146+416*row,width:640,height:360}).png().toFile(file('reference'))
  const order=saved?.[view]?.order??(randomInt(2)?[96,97]:[97,96])
  assert.deepEqual([...order].sort(),[96,97])
  for(const [i,n] of order.entries()){
    const src=join(root,close?'trials97/probes/lens/'+n:'audit'+n,view+'-hq.png')
    copyFileSync(src,file('XY'[i]))
  }
  evidence[view]={order,hashes:['reference','X','Y'].map(k=>digest(file(k)))}
}
if(saved)assert.deepEqual(evidence,saved)
else writeFileSync(record,JSON.stringify(evidence,null,2)+'\n',{flag:'wx'})
console.log(digest(record))
