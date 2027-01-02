// Run against a restored twelve-scene evidence directory.
import {checkMarket,verifyReview} from './verify-review.mjs'
import {verifyPhoto94} from './verify-photo94.mjs'
import {isolation94} from './verify-isolation94.mjs'
import {checkPairs} from './verify-paired-cost.mjs'
const root=process.argv[2]||'artifacts/visual-regression'
const result=await verifyReview(root,{
  round:94,
  versions:['5809be3b1fd1cccd5170577f2641638bf3d4420a','4ea6a439b2913eb0021d0a16b1cdff89d0fe8837'],
  selection:'AFEGIBDJLKHC',repeat:'GEFA',
  orderHash:'1ebbe7483bc762eec1d63ab3b39c3a39bffef3f36f0bf06811429556397aff9e'
})
const {original,versions}=result.assets
result.walk=await verifyPhoto94(root,{51:original,93:versions[0],94:versions[1]})
result.trial=checkPairs(root,94,'AFEG',{count:4,trial:'648ba1dbabb932a00dc9ed3f7b337fa2a394b669'})
result.isolation=await isolation94(root,result)
checkMarket(result,result.isolation.doors)
console.log(JSON.stringify(result,null,2))
