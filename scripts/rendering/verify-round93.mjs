import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {checkPairs} from './verify-paired-cost.mjs'

// Run against a restored twelve-scene evidence directory.
import {checkMarket,verifyReview} from './verify-review.mjs'
const root=process.argv[2]||'artifacts/visual-regression'
const load=path=>readFileSync(join(root,path))
const read=path=>JSON.parse(load(path+'.json'))
const keyList='ABCDEFGHIJKL'
const versions=['d14a24559440608144d46322124fa6992a9a481e','5809be3b1fd1cccd5170577f2641638bf3d4420a']
const result=await verifyReview(root,{
  round:93,versions,selection:'DFGLABIJHEKC',repeat:'LGFD',
  orderHash:'00f135d6c065e279f22b7c62d479c8b031881fb205a56e8d743be4c4c6959773'
})
checkMarket(result)
const {assets}=result
result.trial=checkPairs(root,93,'DFGL',{count:4,trial:'504a201936ab2039531e5c90eedc2748776a66c0'})
let pilot=0
for(const key of keyList){
  if('DCG'.includes(key))for(const {view} of read('audit-board93/'+key).evidence){
    const id=key+'-'+view
    assert.equal(read('control/'+id+'-hq').sha,'3d80705a8db1ae79f6f877260357d536ca37dafd')
    assert(load('control/'+id+'-hq.png').equals(load('audit93/'+id+'-hq.png')),id+' canopy control')
    pilot++
  }
  if('CG'.includes(key))for(const view of ['detail92','oblique92']){
    const stem=n=>'trials93/probes/lens/'+n+'/'+key+'-'+view+'-'
    const ref=read(stem(51)+'classic')
    assert.equal(ref.sha,assets.original)
    for(const n of [92,93]){
      for(const m of ['classic','hq']){
        const f=read(stem(n)+m)
        assert.equal(f.sha,versions[n-92])
        for(const field of ['matrix','projection','angle','fov','time','objects','map','view','width','height','renderer']){
          assert.deepEqual(f[field],ref[field],stem(n)+m+' '+field)
        }
        assert.deepEqual(f.replacements,[])
        assert.deepEqual(f.inventory.counts,ref.inventory.counts)
        if(m==='classic')assert(load(stem(n)+m+'.png').equals(load(stem(51)+'classic.png')))
      }
    }
  }
}
assert.equal(pilot,7)
console.log(JSON.stringify(result,null,2))
