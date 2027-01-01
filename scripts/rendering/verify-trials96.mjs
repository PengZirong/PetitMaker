// R95 used bf787bf4 for photographs and shipped the sightline parameter
// refactor. Trials use the release checkout. Both must reproduce the stills.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {checkPairs} from './verify-paired-cost.mjs'

const control='6dc460e8a542141c4fc70cbec3aeb7c5540bad00'
const release95='bf787bf4d88289d8a371f60094aa9524104a827f'
const release94='4ea6a439b2913eb0021d0a16b1cdff89d0fe8837'

export function withoutClusters(root){
  const selection='FCGA'
  for(const key of selection){
    for(const [round,pin] of [[94,release94],[95,release95]]){
      const reference=JSON.parse(readFileSync(join(root,'audit'+round,key+'-medium-hq.json')))
      assert.equal(reference.sha,pin)
      assert.deepEqual([reference.map,reference.view,reference.mode],[key,'medium','hq'])
    }
  }
  return checkPairs(root,96,selection,{control,count:6,trialRef:94,
    trial:'40d8b3bd6111317f58ba611bb9f188b495e08631'})
}

export function cornerWork(root){
  const bytes=readFileSync(join(root,'corners.json'))
  const hash=b=>createHash('sha256').update(b).digest('hex')
  const input=JSON.parse(bytes)
  const totals={}
  assert.deepEqual(input.map(row=>row.key),[...'ABCDEFGHIJKL'])
  for(const row of input){
    assert.equal(row.save,hash(readFileSync(join(root,'twelve',row.key+'.json'))))
    for(const name of ['meshes','changed','vertices','retained','corners','components','indexBytes','bytesBefore','bytesAfter']){
      assert(Number.isSafeInteger(row[name]) && row[name]>0)
      totals[name]=(totals[name]||0)+row[name]
    }
    assert(row.retained<row.vertices && row.bytesAfter<row.bytesBefore)
  }
  assert.deepEqual(totals,{meshes:1857,changed:1756,vertices:2131150,retained:1209780,corners:4339014,
    components:48757104,indexBytes:8678028,bytesBefore:95709384,bytesAfter:54003228})
  return totals
}

export function compactTrial(root){
  const work=cornerWork(root)
  const timing=checkPairs(root,96,'EKDF',{count:6,control,folder:'compact',
    trial:'96151ac400ba7ee46d5681aab95ea8e8a750d999'})
  return {work,timing}
}
