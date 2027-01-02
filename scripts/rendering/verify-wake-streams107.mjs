// Compare only after authenticating the added one-byte HQ stream. Each digest
// covers the complete sorted list of [water batch, SHA-256 of the typed array].
// The rest of the geometry, including order and aliasing, stays pinned by R92.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const digest=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex')
const still='f292d42d82d8c1e96803316e4d694d56196a290b1b4a0e5b91cc4d9849636bab'
export const wakeDigests={
  A:'8412d87a36b80c8b42bbfcf475d3aded13198fc5a3f592d185efdc50ef097939',
  B:still,C:still,D:still,
  E:'4d40dcf994232ea24ef8e976d6c7ec4d9c9231caeb7e15bd6ba53ca0ad1650e3',
  F:'359875961839258c5fd1693dda385da41ee91d367abe4f1e11d5ce242f8b5701',
  G:still,
  H:'7a8d9d53127fb8988c701ffb6248939ab8f7daba1f8b0243b08215f15c19fd45',
  I:'748c77b89eac05746ccef9122bd45d9d6616471016c32d0833c77e8e2cf161e2',
  J:still,
  K:'a244be2c87a9b8d069e666c83075218beb85d7fd39a79b42919128a3820c6c4b',
  L:still,
}

// Only called on a freshly decoded copy of the audit JSON, never on live buffers.
export function checkWakeStreams107({map,surfaces}){
  const hq=surfaces[2],rows=[]
  let bytes=0
  assert.equal(hq.phase,'hq')
  for(const id of Object.keys(hq.terrain).sort()){
    const batch=hq.terrain[id]
    const g=hq.geometries[batch.geometry],a=g.attributes.aWake
    if(!a)continue
    assert.equal(batch.role,'water')
    assert.match(id,/^\d+,\d+\/water\/0$/)
    assert.equal(g.attributes.aWaterField.count,g.attributes.position.count)
    assert.deepEqual(a,{format:'Uint8Array',size:1,count:g.attributes.position.count,normalized:true,sha256:a.sha256})
    const checksum=()=>digest({attributes:g.attributes,groups:g.groups,range:g.range})
    assert.equal(g.sha256,checksum(),id+' full water geometry')
    const index=hq.allowed.findIndex(line=>line.startsWith(id+': '))
    assert(index>=0,id)
    const note=hq.allowed[index].slice(id.length+2)
    assert.match(note,/^(#index,color,normal,position,)?aFlow,aWake,aWaterField terrain rebuild$/)
    rows.push([id,a.sha256])
    bytes+=a.count
    delete g.attributes.aWake
    g.sha256=checksum()
    hq.allowed[index]=hq.allowed[index].replace(',aWake,',',')
  }
  assert.equal(digest(rows),wakeDigests[map],map+' water batches')
  return {batches:rows.length,bytes,digest:wakeDigests[map]}
}
