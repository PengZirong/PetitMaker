// Compare R51 and a candidate under the SAME sequence before comparing
// sequences. Input PNGs are uncompressed to RGB; no resize, no threshold.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import sharp from 'sharp'

const n=Number(process.argv[2]||69)
const root=process.env.ARTIFACTS||'artifacts'
const sha=b=>createHash('sha256').update(b).digest('hex')
const cases=[]
let reference
for(const round of [51,n])for(const warm of [false,true]){
  const dir=join(root,'visual-regression','audit'+round+(warm?'-warm':'')+'-coverage')
  const read=file=>JSON.parse(readFileSync(join(dir,file+'.json')))
  const shot=read('K-medium-classic'),key='R'+round+(warm?'-AK':'-K')
  if(warm)for(const mode of ['classic','hq']){
    const previous=read('A-medium-'+mode)
    assert.deepEqual([previous.map,previous.mode,previous.sha],['A',mode,shot.sha])
  }
  reference??=shot
  for(const k of ['map','mode','view','renderer','time','width','height','matrix','projection','objects','calls','triangles']){
    assert.notEqual(shot[k],undefined)
    assert.deepEqual(shot[k],reference[k],key+' '+k)
  }
  const bytes=readFileSync(join(dir,'K-medium-classic.png'))
  const data=await sharp(bytes).removeAlpha().raw().toBuffer()
  assert.equal(data.length,shot.width*shot.height*3)
  const {x,y,restored,msaa,singleSample}=shot.coverage
  assert.deepEqual([msaa.samples,singleSample.samples],[4,0])
  const i=(y*shot.width+x)*3
  assert.deepEqual(restored,[...data.subarray(i,i+3)])
  assert.deepEqual(restored,msaa.all)
  cases.push({key,sha:shot.sha,coverage:shot.coverage,png:sha(bytes),data})
}
const pairs=[]
for(const [a,b] of [[0,2],[1,3],[0,1],[2,3]]){
  const left=cases[a],right=cases[b]
  let changed=0,maxError=0,worst
  for(let i=0;i<left.data.length;i+=3){
    let error=0
    for(let j=i;j<i+3;j++)error=Math.max(error,Math.abs(left.data[j]-right.data[j]))
    if(!error)continue
    changed++
    if(error>maxError){
      maxError=error
      worst=[i/3%reference.width,Math.floor(i/3/reference.width)]
    }
  }
  pairs.push({keys:[left.key,right.key],sameBytes:left.png===right.png,changed,maxError,worst})
}
// For the release controls, identify draw order by species rather than
// object IDs, which differ between editor sessions. 0 = fir, 1 = ginkgo.
if(n===69||n===70){
  const dir=join(root,'visual-regression',n===69?'audit69-order-coverage':'audit70-warm-coverage')
  const probe=JSON.parse(readFileSync(join(dir,'K-medium-classic.json')))
  const warm=cases[3]
  assert.equal(probe.sha,warm.sha)
  assert.equal(sha(readFileSync(join(dir,'K-medium-classic.png'))),warm.png)
  const {before,reset,upload,firFirst,ginkgoFirst}=probe.coverage.order
  assert.equal(before.materials[0],before.materials[1])
  assert.deepEqual(before.order,[0,0])
  assert.deepEqual(firFirst.sequence,[0,1])
  assert.deepEqual(ginkgoFirst.sequence,[1,0])
  assert.deepEqual(firFirst.rgb,reference.coverage.restored)
  assert.notDeepEqual(firFirst.rgb,ginkgoFirst.rgb)
  assert.deepEqual(reset,upload)
  assert.deepEqual(reset.sequence,firFirst.sequence)
  assert.deepEqual(reset.rgb,firFirst.rgb)
  if(n===69){
    assert.deepEqual(before.sequence,ginkgoFirst.sequence)
    assert.deepEqual(before.rgb,ginkgoFirst.rgb)
    assert.notDeepEqual(before.bounds,reset.bounds)
  }else{
    assert.deepEqual(before,reset)
    assert(pairs.every(pair=>pair.sameBytes&&pair.changed===0))
  }
}
const report={cases:cases.map(({data,...x})=>x),pairs}
writeFileSync(join(root,'catalog-audit','edge-coverage-R'+n+'.json'),JSON.stringify(report,null,2))
console.log(pairs)
