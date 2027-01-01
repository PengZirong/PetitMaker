// Read already captured R100 matrices and unmodified reference sizes. No rendering.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {entryFor,reconstruct} from './reconstruct.mjs'
import plans from './views.json' with {type:'json'}
const {Vector3,Matrix4}=createRequire(join(process.cwd(),'package.json'))('three')
const root=process.argv[2]
assert(root,'Pass the R100 evidence root with audit100, players, extra-refs and porch')
const load=file=>readFileSync(join(root,file))
const sha=b=>createHash('sha256').update(b).digest('hex')
const raw=(file,width,height,digest)=>{
  const bytes=load(file)
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[width,height])
  assert.equal(sha(bytes),digest)
  return {file,width,height,sha256:digest}
}
// Rounded visual estimates on two different maps. Never ground truth for the assets.
const references={
  P7:{...raw('players/B.png',1032,793,'1068e3083aa0d3702c6102c1076f81844ce7f8e0df9dda05482669c8524934f2'),
      approximate:{head:.43,feet:.75,porchY:.25}},
  P10:{...raw('extra-refs/P10.png',1920,1080,'ecf149f9c189e788030038c6a87bd6690d5c90691dbe95021a703a6fbad8d52f'),
       approximate:{head:.394,feet:.744,left:[.320,.747],right:[.766,.815]}}
}
const r100='304698aead136ced2c931ac2f1d4466c5a730fa1'
const shot=(file,points)=>{
  const data=JSON.parse(load(file))
  assert.equal(data.sha,r100)
  const a=data.actual||data
  const m=new Matrix4().fromArray(a.projection).multiply(new Matrix4().fromArray(a.matrix).invert())
  const uv=Object.fromEntries(Object.entries(points).map(([id,p])=>{
    const {x,y,z}=new Vector3(...p).applyMatrix4(m)
    assert(Math.abs(z)<1)
    return [id,[(1+x)/2,(1-y)/2]]
  }))
  return {file,angle:data.angle||data.plan,fov:a.fov,points,uv,markerSpan:uv.feet[1]-uv.head[1]}
}
const Bpoints=reconstruct(plans.B).points
const porchFile='porch/100-hq/pose.json'
const r100porch=JSON.parse(load(porchFile))
const baseline={
  B:shot('audit100/B-player-hq.json',Bpoints),
  porch:shot(porchFile,reconstruct({...plans.B,stand:r100porch.actual.stand}).points),
  G:shot('audit100/G-focus-hq.json',{head:[-25.2,1.83,-18.8],feet:[-25.2,.08,-18.8],
    G127:[-28,.08,-18.5],G131:[-22,.08,-18.5]})
}
const projected=Object.fromEntries(Object.entries(plans).map(([key,p])=>{
  const q=reconstruct(p)
  return [key,{plan:p,entry:entryFor(p),...q,markerSpan:q.uv.feet[1]-q.uv.head[1]}]
}))
console.log(JSON.stringify({references,r100,baseline,projected},null,2))
