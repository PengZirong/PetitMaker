import {test} from 'node:test'
import assert from 'node:assert/strict'
import {latestReview,trailRoundOption} from './review-range.mjs'
import {trailArgs} from './render-review.mjs'

test('trail reviews retain the R95 default and accept every supported round',()=>{
  const paths=['root','data','output']
  assert.deepEqual(trailArgs(paths),{round:95,paths})
  for(let round=95;round<=latestReview;round++)
    assert.deepEqual(trailArgs(['--round='+round,...paths]),{round,paths})
})

test('reject values outside the verified range and noncanonical inputs',()=>{
  for(const n of ['94',latestReview+1,'','0100','1e2','+102','100.0','100 ','100\n'])
    assert.throws(()=>trailRoundOption('--round='+n),/Expected --round/)
})
