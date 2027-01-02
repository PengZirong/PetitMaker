import {test} from 'node:test'
import assert from 'node:assert/strict'
import {summarizeWindow} from './crowns112.mjs'

test('exclusive bounds, eight-pixel separation and percentile ranks',()=>{
  const rgb=Buffer.alloc(1280*720*3,255)
  for(let i=0;i<20;i++)rgb.fill(i,3*(1290+i),3*(1291+i))
  const result=summarizeWindow(rgb,['C',10,1,30,2])
  assert.deepEqual(result,{pixels:20,mean:9.5,p05:0,p95:18,redMinusGreen:0,meanGap8:8})
  assert.throws(()=>summarizeWindow(rgb,['G',10,1,18,2]))
  assert.throws(()=>summarizeWindow(rgb,['K',1230,0,1281,1]))
})

test('eight-pixel gap stays within a row and colour is signed',()=>{
  const rgb=Buffer.alloc(1280*720*3)
  const green=3*1280
  rgb.fill(255,0,green)
  for(let x=0;x<1280;x++)rgb[green+3*x+1]=100
  const result=summarizeWindow(rgb,['K',0,0,25,2])
  assert.equal(result.redMinusGreen,-50)
  assert.equal(result.meanGap8,0)
  assert.equal(result.mean,156.85)
  assert.equal(result.p05,58.7)
})
