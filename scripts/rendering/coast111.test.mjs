import {test} from 'node:test'
import assert from 'node:assert/strict'
import {summarizeWindow} from './coast111.mjs'

test('crest runs use strict column maxima and stop at the open upper bounds',()=>{
  const rgb=Buffer.alloc(1280*720*3)
  const stripe=[220,216,215,216,220,216,200,0,0,255,255,255]
  for(const [x,y] of stripe.entries()){
    const offset=3*((25+x%2)*1280+50+x)
    rgb.fill(y,offset,offset+3)
  }
  rgb.fill(255,3*(27*1280+50),3*(27*1280+65))
  const result=summarizeWindow(rgb,['D',50,25,60,27,215])
  assert.deepEqual([result.pixels,result.columns,result.longest,result.above193],[20,6,3,8])
  assert.equal(result.medianPeak,216)
  assert.equal(result.meanGap8,(220+39)/4)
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
  assert(!('longest' in result))
})
