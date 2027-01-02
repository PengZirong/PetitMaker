// Recalculate each published score from its nine component columns.
// Missing evidence is excluded only where already documented for that map.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const end=Number(process.argv[2]||47)
assert(Number.isInteger(end)&&end>=45)
const weights=[15,20,15,15,15,8,5,4,3]
const missing={B:[2],C:[2],E:[1],F:[6,7],G:[2],J:[2]}
for(const [name,keys] of Object.entries({'four-scene':'ABCD',district:'EGHF',outing:'IJ',excursion:'KL'})){
  const rows=new Map()
  let version
  for(const line of readFileSync('docs/rendering/'+name+'-review.md','utf8').split('\n')){
    if(line.startsWith('## '))version=Number(line.match(/^## (?:field|R)(\d+)\b/)?.[1])
    if(!(version>=45&&version<=end))continue
    const match=line.match(/^\| ([A-L])\b.*?\*\*(\d+\.\d+)\*\*/)
    if(!match)continue
    const [,key,score]=match, id=version+key
    assert(keys.includes(key)&&!rows.has(id),id)
    const cells=line.split('|').map(x=>x.trim())
    let total=0, scale=0
    for(const [i,w] of weights.entries()){
      const raw=cells[i+2]
      if(missing[key]?.includes(i)){
        assert(['—','缺证'].includes(raw),id+' evidence '+i)
        continue
      }
      assert(raw && Number(raw)>=0 && Number(raw)<=10,id+' component '+i)
      total+=Math.round(Number(raw)*10)*w
      scale+=w
    }
    assert.equal(cells[11].replaceAll(' ',''),(total/100).toFixed(2)+'/'+scale,id)
    assert.equal(score,(Math.round(total*100/scale)/100).toFixed(2),id)
    rows.set(id,score)
  }
  for(let n=45;n<=end;n++)for(const key of keys){
    assert(rows.has(n+key),'Missing '+n+key)
    console.log(n+key,rows.get(n+key),n>=48?'acceptance':keys==='KL'?'exploration':'original')
  }
}
