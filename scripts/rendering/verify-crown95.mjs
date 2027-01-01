// Pin the separately built, byte-compared CPU streams. A matching model
// name or an extra attribute alone cannot waive a change to any other lane.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'

export function crownProof95(bytes){
  const proof=JSON.parse(bytes)
  assert.equal(createHash('sha256').update(bytes).digest('hex'),
    '4380c031f48734e843718ed707d1ec770112b4e68e8f6816ab931655f10bae5f','Crown proof mismatch')
  assert.equal(proof.ok,true)
  assert.equal(proof.rows.length,52)
  for(const [quality,size] of [['full',26304],['lite',22992]]){
    const selected=proof.rows.filter(row=>row.quality===quality)
    assert.equal(new Set(selected.map(row=>row.id)).size,26)
    const expanded=selected.filter(row=>row.anchor)
    assert.deepEqual(expanded.map(row=>[row.id,row.anchor.centres]),[['tree-ginkgo',30],['tree-peach',56]])
    assert.equal(expanded.reduce((n,row)=>n+row.anchor.bytesAdded,0),size)
  }
  return proof
}

export function checkCrownStreams(source,proof,expanded){
  const hq=source.surfaces[2]
  assert.equal(hq.phase,'hq')
  for(const row of proof.rows){
    if(row.quality!=='full'||!row.anchor)continue
    const id='m:'+row.id, model=hq.models[id]
    if(!model)continue
    const mesh=hq.geometries[model.geometry]
    const recorded=mesh.attributes.aTreeLight
    const checksum=()=>createHash('sha256').update(JSON.stringify({
      attributes:mesh.attributes,groups:mesh.groups,range:mesh.range,
    })).digest('hex')
    assert.equal(mesh.sha256,checksum(),id+' full geometry digest')
    const lane=row.attributes.aTreeLight
    const original={format:lane.array,size:lane.itemSize,count:lane.count,normalized:lane.normalized,sha256:lane.sharedSha256}
    const next={...original,size:lane.candidate.itemSize,sha256:lane.candidate.sha256}
    assert.deepEqual(recorded,expanded?next:original,source.map+' '+id+' live attribute')
    // Canonicalise the verified copy for the legacy R92 signature only.
    // The archive still contains the original four-lane hash and item size.
    if(expanded){
      Object.assign(recorded,original)
      mesh.sha256=checksum()
    }
  }
}
