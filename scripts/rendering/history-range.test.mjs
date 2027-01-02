import {test} from 'node:test'
import assert from 'node:assert/strict'
import {latestReview} from './review-range.mjs'
import {historyRuns,summarizeHistory} from './verify-history102.mjs'

test('historical captures keep the R102 default and reject unverified rounds',()=>{
  assert.deepEqual(historyRuns(),[32,102])
  for(const value of [101,103.1,latestReview+1,'103',NaN])
    assert.throws(()=>historyRuns(value),/Unsupported/)
})

test('R32 pair analysis pins both rounds and the order of each paired draw',()=>{
  for(let n=102;n<=latestReview;n++){
    const samples=Array.from({length:12},(_,i)=>{
      const current=(Math.floor(i/2)+i)%2===1
      const ms=current?80:100
      return {round:current?n:32,ms,submitMs:10,readMs:ms-10}
    })
    const result=summarizeHistory(samples,0,n)
    assert.equal(result.before,100)
    assert.equal(result.after,80)
    assert.equal(result.wins,6)
    assert.throws(()=>summarizeHistory(samples,1,n),/AB\/BA/)
    if(n!==102)assert.throws(()=>summarizeHistory(samples,0),/AB\/BA/)
    samples[0].readMs++
    assert.throws(()=>summarizeHistory(samples,0,n))
  }
})
