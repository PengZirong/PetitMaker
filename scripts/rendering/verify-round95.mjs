// Recompute both score columns, asset checks, all 384 timings and the
// isolated trial. The pre-trial browser crash yielded no observations.
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {checkMarket,verifyReview} from './verify-review.mjs'
import {verifyTrail95} from './verify-trail95.mjs'
import {checkPairs} from './verify-paired-cost.mjs'
import {crownProof95} from './verify-crown95.mjs'
import {measure95} from './measure-frame95.mjs'

const root=process.argv[2]||'artifacts/visual-regression'
const result=await verifyReview(root,{
  round:95,
  versions:['4ea6a439b2913eb0021d0a16b1cdff89d0fe8837','bf787bf4d88289d8a371f60094aa9524104a827f'],
  selection:'AFEGIBDJLKHC',repeat:'FCDG',
  orderHash:'20f7be38e358a49893a051834f281c405c778259a2ad557a746e52637a63f432'
})
const {original,versions}=result.assets
result.walk=await verifyTrail95(root,{51:original,94:versions[0],95:versions[1]})
result.trial=checkPairs(root,95,'FEGC',{count:4,trial:'7fb71f2e0c0eeef31227da58e95855796098cac0'})
result.crowns=crownProof95(readFileSync(join(root,'crown.json'))).totals
checkMarket(result)
result.metrics=await measure95(root,result.frames,result.walk)
console.log(JSON.stringify(result,null,2))
