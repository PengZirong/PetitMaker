// Recompute both blind score columns, the camera checks, the asset checks,
// 384 release samples, 48 follow-up samples and the two separate 72-sample experiments.
import {checkPairs} from './verify-paired-cost.mjs'
import {checkMarket,verifyReview} from './verify-review.mjs'
import {verifyTrail95} from './verify-trail95.mjs'
import {withoutClusters,compactTrial} from './verify-trials96.mjs'
import {measure95} from './measure-frame95.mjs'

const root=process.argv[2]||'artifacts/visual-regression'
const result=await verifyReview(root,{
  round:96,
  versions:['bf787bf4d88289d8a371f60094aa9524104a827f','3f7d214f2dddbb07d6b1eb5968c6e9ec1299e746'],
  selection:'AFEGIBDJLKHC',repeat:'FCDG',
  orderHash:'7c3a4162411562f607426eec90399eddd2fe102d664705bb696303960178e65b'
})
const {original,versions}=result.assets
result.walk=await verifyTrail95(root,{51:original,95:versions[0],96:versions[1]},96)
// The preselected four-map replication stays separate from the two
// extra maps selected after observing the first seven medians.
result.followup=checkPairs(root,96,'AB',{count:8,reverse:true})
result.trial=withoutClusters(root)
result.compact=compactTrial(root)
checkMarket(result)
result.metrics=await measure95(root,result.frames,result.walk,96)
console.log(JSON.stringify(result,null,2))
