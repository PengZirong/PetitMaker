import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import views from './views.json' with {type:'json'}
import {reconstruct,entryFor} from './reconstruct.mjs'

const roots=process.argv.slice(2)
const single=roots[0]==='--single'
if(single) roots.shift()
assert(single?roots.length===1:roots.length>=2,'Pass two or more matching capture directories, or --single and one directory')
const hash=buf=>createHash('sha256').update(buf).digest('hex')
const seen=new Set(), originals=new Set()
let ref
for (const root of roots) {
  const record=JSON.parse(readFileSync(join(root,'pose.json')))
  const {key,sha,mode,sourceHash,pngHash,plan,entry,landing,expected,actual}=record
  assert(Object.hasOwn(views,key))
  assert.match(sha,/^[a-f0-9]{40}$/)
  assert(['classic','hq'].includes(mode))
  assert(!seen.has(sha+'-'+mode),'Duplicate version and mode')
  seen.add(sha+'-'+mode)
  const frame=readFileSync(join(root,'frame.png'))
  assert.equal(hash(frame),pngHash)
  assert.deepEqual([frame.readUInt32BE(16),frame.readUInt32BE(20)], [plan.viewport.width,plan.viewport.height])
  assert.equal(sourceHash,hash(readFileSync(join(process.env.SCENES||'artifacts/twelve',plan.source))))
  assert.deepEqual(plan,views[key])
  assert.deepEqual(entry,entryFor(plan))
  assert.deepEqual(expected,reconstruct(plan))
  assert.equal(actual.arm,1)
  assert.equal(actual.time,2)
  assert.equal(actual.matrix.length,16)
  assert.equal(actual.projection.length,16)
  assert.deepEqual(landing,actual.stand)
  assert(Math.hypot(...landing.map((v,i)=>v-plan.stand[i]))<.002)
  const pose=reconstruct({...plan,stand:landing})
  assert(Math.abs(actual.fov-pose.fov)<1e-7&&Math.abs(actual.aspect-pose.aspect)<1e-7)
  assert(pose.eye.every((x,i)=>Math.abs(x-actual.eye[i])<1e-7))
  for(const [id,point] of Object.entries(pose.uv))
    assert(point.every((u,i)=>Math.abs(u-actual.uv[id][i])<1e-7))
  ref??={key,plan,entry,landing,actual,sourceHash}
  assert.deepEqual({key,plan,entry,landing,actual,sourceHash},ref,'Version or profile camera mismatch')
  if(mode==='classic')originals.add(pngHash)
  console.log(key,sha,mode,pngHash)
}
assert(originals.size<=1,'Classic frame changed')
console.log(single?'Checked one frame and reconstructed its camera. No cross-version comparison.':'Equal camera matrices and scene hash, compared '+roots.length+' frames')
