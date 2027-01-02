import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'

const probe='b5e73cf47f6dc34af5b41090c4a6a219c4606f6f'
const release='b50bfb0b4511160308c1f7abbfb28e36df0bdffe'
const missing='5,4/land/1'
const note=missing+': missing terrain batch'

// The half-cell offset puts the right and lower edges in adjacent buckets.
// Fingerprints of the four buckets whose uploaded y=1 triangles were found
// to cover the entire 16x16 slab. Include the draw ranges and stream layouts.
const plainHash='f8c7ee60135da653157923af31944fe9642185e85edf30a17c4336225802dc2d'
const hqHash='8c7bc59eb07bdd24be76aed579965578381e12516ac9a538bcf7b2f9f2cabaf9'
function geometry(s,k){
  const batch=s.terrain[k]
  assert.equal(batch.role,'land',k)
  return s.geometries[batch.geometry]
}
function streams(s){
  return Object.keys(s.terrain).filter(k=>/^[56],[45]\/land\//.test(k)).sort().map(k=>{
    const {attributes,groups,range}=geometry(s,k)
    return [k,Object.keys(attributes).sort().map(name=>{
      const {format,size,count,normalized,sha256}=attributes[name]
      return [name,format,size,count,normalized,sha256]
    }),groups,range]
  })
}
function colorsAndPositions(s,k){
  const {color,position}=geometry(s,k).attributes
  return {position:position.sha256,color:color.sha256}
}

export function checkBuried107(root){
  const read=file=>JSON.parse(readFileSync(join(root,file),'utf8'))
  const dir='trials107/source/'
  const summary=read(dir+'summary.json')
  const result={}
  for(const key of 'CEHJ'){
    const file=key+'-sources.json'
    const isolated=read('isolated/check/'+file), official=read(dir+file)
    const rows=summary.filter(r=>r.key===key)
    assert.equal(rows.length,1,key+' burial record')
    const [row]=rows
    assert.deepEqual([row.sha,row.identical,row.extra,row.phases],
      [release,true,[],official.surfaces.map(s=>s.summary)],key+' audit provenance')
    for(const [record,sha] of [[isolated,probe],[official,release]]){
      const {surfaces}=record
      assert.deepEqual([record.map,record.view,record.sha,record.identical],[key,'medium',sha,true])
      assert.deepEqual(surfaces.map(s=>s.phase),['baseline','classic','hq','restored'])
      const [base,,hq]=surfaces
      for(const s of surfaces){
        assert.deepEqual(s.errors,[])
        assert.deepEqual(Object.keys(base.terrain).filter(k=>!Object.hasOwn(s.terrain,k)),s===hq?[missing]:[])
        assert.deepEqual(s.review.filter(n=>n.endsWith(': missing terrain batch')),s===hq?[note]:[])
      }
      assert.deepEqual(row.resolved,[{note,cx:5,cy:4,buried:256,cells:256,shaded:null,
        plain:colorsAndPositions(base,missing),top:colorsAndPositions(hq,'5,4/land/0')}],key+' buried slab')
    }
    for(const [i,s] of isolated.surfaces.entries()){
      const actual=streams(s), label=key+' '+s.phase+' terrain'
      assert.deepEqual(actual,streams(official.surfaces[i]),label)
      const digest=createHash('sha256').update(JSON.stringify(actual)).digest('hex')
      assert.equal(digest,s.phase==='hq'?hqHash:plainHash,label+' reference')
    }
    result[key]={batch:missing,buried:row.resolved[0].buried,cells:row.resolved[0].cells,plainHash,hqHash}
  }
  return result
}
