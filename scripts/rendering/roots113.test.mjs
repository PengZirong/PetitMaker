import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compareRoot} from './roots113.mjs'

test('compare signed luminance per pixel and count changed colours only inside the window',()=>{
  const a=Buffer.alloc(1280*720*3,150), b=Buffer.from(a)
  b.set([100,150,150,150,250,150,0,0,0],3*(1280+10))
  b.fill(255,3*(2*1280+10))
  assert.deepEqual(compareRoot(a,b,['C',10,1,12,3]),
    {changed:4,darker:1,lighter:3,peak:105,meanDelta:63.438})
  assert.equal(compareRoot(a,b,['G',10,1,12,2]).peak,100)
  assert.equal(compareRoot(a,a,['K',0,0,1280,720]).changed,0)
})

test('reject clipped or empty pixel regions and mismatched channel counts',()=>{
  const a=Buffer.alloc(1280*720*3)
  for(const box of [['C',1,4,1,5],['G',0,0,1281,720],['K',0,0,1280,721],['C',1.5,0,10,10]]){
    assert.throws(()=>compareRoot(a,a,box))
  }
  assert.throws(()=>compareRoot(a,a.subarray(1),['C',1,1,2,2]))
})
