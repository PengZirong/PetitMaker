// Retain R112's seven measurement windows. R113 uses the retained renderer.
import {measureCrownPair} from './crowns112.mjs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const rounds=[113,114]
const versions=['fa8a81ce250aa11c3987593cc082abbb07f17ae9','920905478ec86f51877a7d762885ce8aa4ed8db4']
const baseline={
  C:'af4ec1c5ab21c7b93e122ab3eecb757512a0a0216c9d3e767b99dc8e26394484',
  G:'7f666484660e607eb2fbc9b5fe6513a0c94b6d583df9b9df92c9ff86e64768ce',
  K:'5d350bc7f531dd1034878ed4d49e22edcbc18cf86aea610a1c9d9d978f464d83',
}
export function measureCrowns(root,output){
  return measureCrownPair(root,output,{rounds,versions,baseline})
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  console.log(JSON.stringify(await measureCrowns(process.argv[2],process.argv[3]),null,2))
}
