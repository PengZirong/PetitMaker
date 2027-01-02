// These mutations are in memory only. Require an unmodified replay to pass
// first, then check that each specific edit was actually reached and rejected.
import {latestReview} from './review-range.mjs'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {verifyOriginals} from './verify-originals.mjs'

const [root,round='93']=process.argv.slice(2),n=Number(round)
const capture='audit'+n+'/A-medium-'
const sources='trials'+n+'/source/A-sources.json'
const original=verifyOriginals(root,n)
const rejected=[]
function challenge(name,path,modify){
  const target=join(root,path)
  let changed=false
  function edited(file){
    const data=readFileSync(file)
    if(file!==target)return data
    const object=file.endsWith('.png')?Buffer.from(data):JSON.parse(data)
    const before=JSON.stringify(object)
    modify(object)
    const after=JSON.stringify(object)
    changed=before!==after
    return Buffer.isBuffer(object)?object:Buffer.from(after)
  }
  assert.throws(()=>verifyOriginals(root,n,edited),{name:'AssertionError'},name)
  assert(changed,name+' did not change its target')
  rejected.push(name)
}
for(const [key,change] of Object.entries({
  paint:m=>{m.surface.opacity=.25},
  texture:m=>{m.slots.map='other'},
  normals:m=>{m.surface.flatShading=!m.surface.flatShading},
  vertex:m=>{m.surface.vertexColors=!m.surface.vertexColors},
})){
  challenge(key,sources,record=>{
    const hq=record.surfaces[2]
    const model=Object.values(hq.models)[0]
    change(hq.materials[model.materials[0]])
  })
}
challenge('tree geometry',sources,record=>{
  const hq=record.surfaces[2]
  const tree=Object.entries(hq.models).find(([key])=>key.startsWith('m:tree-'))[1]
  hq.geometries[tree.geometry].attributes.position.sha256='0'.repeat(64)
})
challenge('restore',sources,record=>{record.identical=false})
challenge('unresolved terrain',sources,record=>{record.surfaces[2].review.push('missing terrain batch')})
const road=capture+'hq-roads.json'
challenge('paving',road,record=>{record.roads[0].sha256='0'.repeat(64)})
challenge('UV',road,record=>{record.roads[0].maxUvError=.1})
challenge('placement',road,record=>{delete record.transforms[Object.keys(record.transforms)[0]]})
challenge('time',capture+'hq.json',f=>{f.time+=1})
challenge('camera',capture+'hq.json',f=>{f.matrix[12]+=.5})
challenge('replacement',capture+'hq.json',f=>{f.replacements.push('another asset')})
challenge('classic',capture+'classic.png',b=>{b[50]^=1})
if(n===95 || n===96){
  challenge('cluster proof','crown.json',p=>{p.rows.find(r=>r.anchor).anchor.centres++})
  challenge('cluster geometry digest','trials'+n+'/source/C-sources.json',record=>{
    const hq=record.surfaces[2]
    hq.geometries[hq.models['m:tree-ginkgo'].geometry].sha256='0'.repeat(64)
  })
  for(const name of ['tree-peach','tree-ginkgo']){
    challenge(name+' light stream','trials'+n+'/source/C-sources.json',record=>{
      const hq=record.surfaces[2], model=hq.models['m:'+name]
      const mesh=hq.geometries[model.geometry]
      mesh.attributes.aTreeLight.sha256='0'.repeat(64)
      // A self-consistent aggregate must not conceal a bad lane.
      const {attributes,groups,range}=mesh
      mesh.sha256=createHash('sha256').update(JSON.stringify({attributes,groups,range})).digest('hex')
    })
  }
}
if(n>=97&&n<=latestReview){
  const hash=data=>createHash('sha256').update(data).digest('hex')
  const replaceByte=s=>{
    const b=Buffer.from(s,'base64')
    b[0]^=1
    return b.toString('base64')
  }
  for(const [name,edit] of Object.entries({
    envelope:({groups})=>{groups['m:tree-fir'].positions=replaceByte(groups['m:tree-fir'].positions)},
    placement:({groups})=>{groups['m:tree-fir'].matrices=replaceByte(groups['m:tree-fir'].matrices)},
    dimensions:g=>{g.height++},
    // Forge consistent image and sampler digests. Only an independent
    // reconstruction of the table can reject the changed texel itself.
    texel:(g,t)=>{
      g.bytes=replaceByte(g.bytes)
      t.image.sha256=hash(Buffer.from(g.bytes,'base64'))
    },
    filtering:(_,t)=>{t.magFilter=1006},
    fragment:({bindings})=>{Object.values(bindings)[0].fragment.push('uniform sampler2D uGrove;')},
    binding:({id},_,hq)=>{
      const key=Object.keys(hq.models).find(k=>!k.startsWith('m:tree-'))
      hq.materials[hq.models[key].materials[0]].uniforms.uGrove=id
    },
  })){
    challenge('grove '+name,sources,record=>{
      const hq=record.surfaces[2],t=hq.textures[hq.grove.id]
      edit(hq.grove,t,hq)
      const {source,version,sha256,...settings}=t
      t.sha256=hash(JSON.stringify(settings))
    })
  }
}
if(n>=107&&n<=latestReview){
  for(const [name,edit] of Object.entries({
    bytes:g=>{g.attributes.aWake.sha256='0'.repeat(64)},
    normalization:g=>{g.attributes.aWake.normalized=false},
    missing:g=>{delete g.attributes.aWake},
    original:g=>{g.attributes.aFlow.sha256='f'.repeat(64)},
  })){
    challenge('wake '+name,sources,record=>{
      const hq=record.surfaces[2]
      const mesh=Object.values(hq.geometries).find(g=>g.attributes.aWake)
      edit(mesh)
      const {attributes,groups,range}=mesh
      mesh.sha256=createHash('sha256').update(JSON.stringify({attributes,groups,range})).digest('hex')
    })
  }
}
console.log(JSON.stringify({versions:original.versions,rejected}))
