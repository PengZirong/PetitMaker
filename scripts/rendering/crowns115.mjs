// Retain R112's seven measurement windows.
import {measureCrownPair} from './crowns112.mjs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const rounds=[114,115]
const versions=['920905478ec86f51877a7d762885ce8aa4ed8db4','aa5f8f1e98355118a7a5be8793d945f881499f1d']
const baseline={
  C:'437d426c9c2e04f38ae25417ade7d31ba0372425cfa3129c93212867742dbeae',
  G:'fa83e61c9fec6a594a7917e2afc58fce9a71f6405272d9d11ebb684e0498e9d3',
  K:'2852e10a727a0ba70139ff98396e1f886f35c85e3bfeb64e410a4719f11e6bee',
  F:'59b24fbe8450afda07fd94c6b2d7609e73b0c928508a146c43e743c31a93e527',
  I:'56ecb06f4f7836946cb36d7bf5b391e05bc4ca0b12a323307b22eb98360b3b1e',
}
// Freeze R114's two lighting regressions independently of the original
// crown samples. The small canvas tent is a control outside the boughs.
const additional={
  views:{F:'medium',I:'focus'},
  panels:{
    F:[215,385,520,335,'大型街区   /   临路银杏'],
    I:[68,220,520,400,'林间营地   /   林下投影']
  },
  windows:{
    boulevard:['F',293,485,591,635],
    clearing:['I',178,389,356,533],
    tent:['I',453,269,526,326]
  }
}
export function measureCrowns(root,output){
  return measureCrownPair(root,output,{rounds,versions,baseline,additional})
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  console.log(JSON.stringify(await measureCrowns(process.argv[2],process.argv[3]),null,2))
}
