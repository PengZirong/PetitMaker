// Reconstruct the auxiliary vertex lookup from the actual stock positions
// and archived instance matrices. No Three, browser or renderer dependency.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'

const hash=data=>createHash('sha256').update(data).digest('hex')
const keys=o=>Object.keys(o).sort()
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/
function bytes(raw,length){
  assert.equal(typeof raw,'string')
  const data=Buffer.from(raw,'base64')
  assert(data.length===length&&data.toString('base64')===raw,'Invalid grove buffer')
  return data
}
function floats(raw,count,digest){
  const data=bytes(raw,4*count)
  assert.equal(hash(data),digest,'Grove input differs from original')
  const values=new Float32Array(data.buffer,data.byteOffset,count)
  assert(values.every(Number.isFinite))
  return values
}

function readPlants(hq,transforms,trees,width,height){
  const plants=[]
  for(const key of trees){
    const {positions,matrices,count,visible}=hq.grove.groups[key]
    const pos=hq.geometries[hq.models[key].source].attributes.position
    assert.deepEqual([pos.size,pos.format,pos.normalized],[3,'Float32Array',false])
    const p=floats(positions,3*pos.count,pos.sha256)
    const min=[Infinity,Infinity,Infinity],max=min.map(v=>-v)
    for(let i=0;i<p.length;i++){
      min[i%3]=Math.min(p[i],min[i%3])
      max[i%3]=Math.max(p[i],max[i%3])
    }
    assert.equal(visible,true)
    assert(Number.isSafeInteger(count)&&count>0)
    const m=floats(matrices,16*count,transforms[key])
    for(let i=0;i<m.length;i+=16){
      const x=m[i+12],y=m[i+13],z=m[i+14]
      const u=Math.floor(x)+(width>>1),v=Math.floor(z)+(height>>1)
      assert(u>=0&&u<width&&v>=0&&v<height)
      const scale=m[i+5]
      assert(scale>0)
      const top=y+scale*max[1],base=y+scale*min[1]
      const dx=(max[0]-min[0])*Math.hypot(m[i],m[i+2])
      const dz=(max[2]-min[2])*Math.hypot(m[i+8],m[i+10])
      plants.push({x,z,top,eye:base+.63*(top-base),radius:(dx+dz)/4,index:v*width+u})
    }
  }
  return plants
}

function ramp(a,b,x){
  const t=Math.min(1,Math.max(0,(x-a)/(b-a)))
  return t*t*(3-2*t)
}
// Brute force for the fixed public maps. No spatial buckets, geometry cache
// or reuse of the renderer implementation, even for an unchanged planting.
function project(plants,width,height){
  const rgba=Buffer.alloc(width*height*4)
  const count=new Map()
  for(const p of plants)count.set(p.index,(count.get(p.index)??0)+1)
  for(const a of plants){
    if(count.get(a.index)>1)continue
    for(const b of plants){
      const x=b.x-a.x,z=b.z-a.z
      const r2=x*x+z*z
      if(r2<.0001||r2>=36)continue
      const d=Math.sqrt(r2)
      const gap=1-ramp(-.65,2.05,d-a.radius-b.radius)
      const above=ramp(-.35,.85+.12*d,b.top-a.eye)
      const size=Math.min(1,2.4*b.radius/d)
      const w=255*gap*above*size*(1-ramp(4.8,6,d))/r2
      for(const [axis,value] of [[0,x],[2,z]]){
        const i=4*a.index+axis+(value<0?1:0)
        rgba[i]=Math.max(rgba[i],Math.round(w*value*value))
      }
    }
  }
  return rgba
}

const vertex=[
  'uniform highp sampler2D uGrove;',
  'uniform bool uGroveReady;',
  'if (uGroveReady && uSnowDust == 0. && vLeafPaint.z > 0. &&',
  'ivec2 extent = textureSize(uGrove,0);',
  'vec4 mask = texelFetch(uGrove,clamp(cell,ivec2(0),extent-1),0);',
]
function checkSampler(t,width,height,expected){
  const {source,version,sha256,...settings}=t
  assert.match(source,uuid)
  assert(Number.isSafeInteger(version)&&version>0)
  assert.deepEqual(settings,{
    mapping:300,wrapS:1001,wrapT:1001,magFilter:1003,minFilter:1003,anisotropy:1,
    colorSpace:'',flipY:false,premultiplyAlpha:false,unpackAlignment:1,type:1009,format:1023,
    internalFormat:null,channel:0,rotation:0,matrixAutoUpdate:true,generateMipmaps:false,
    offset:[0,0],repeat:[1,1],center:[0,0],matrix:[1,0,0,0,1,0,0,0,1],
    image:{width,height,format:'Uint8Array',sha256:hash(expected)},
  })
  assert.equal(sha256,hash(JSON.stringify(settings)))
}

export function verifyGrove97(record,transforms){
  const hq=record.surfaces[2]
  assert.equal(hq.phase,'hq')
  const trees=keys(hq.models).filter(key=>key.startsWith('m:tree-'))
  if(!trees.length){
    assert.equal(hq.grove,undefined)
    return {trees:0,bindings:0,bytes:0,nonzero:0}
  }
  assert(hq.grove,record.map+' missing crown proof')
  const {groups,width,height,bindings,id}=hq.grove
  assert.deepEqual(keys(hq.grove),['bindings','bytes','groups','height','id','width'])
  // The twelve saves use the original hexia frame.
  assert.deepEqual([width,height],[169,140])
  assert.deepEqual(keys(groups),trees)
  assert.match(id,uuid)
  const nx=width+4,nz=height+4
  const plants=readPlants(hq,transforms,trees,nx,nz)
  const expected=project(plants,nx,nz)
  assert(expected.equals(bytes(hq.grove.bytes,expected.length)),record.map+' crown bytes')
  const nonzero=expected.reduce((n,x)=>n+Number(x!==0),0)
  const texture=hq.textures[id]
  assert(texture)
  checkSampler(texture,nx,nz,expected)
  const owners=new Set(trees.flatMap(key=>hq.models[key].materials))
  assert.deepEqual(keys(bindings),[...owners].sort())
  for(const material of owners){
    const m=hq.materials[material]
    assert(m.linked&&m.uniforms.uGrove===id&&m.uniforms.uLeafPaint)
    assert.deepEqual(bindings[material],{ready:nonzero>0,vertex,fragment:[],active:true})
  }
  for(const [key,row] of [...Object.entries(hq.models),...Object.entries(hq.terrain)]){
    assert(!owners.has(row.depth))
    if(!trees.includes(key))assert(!row.materials.some(x=>owners.has(x)))
  }
  assert.equal(hq.summary.textures,keys(hq.textures).length)
  // Only normalise the in-memory copy after verification. Preserve every
  // original uniform, material slot and texture in the R92 signature.
  for(const material of owners)delete hq.materials[material].uniforms.uGrove
  delete hq.grove
  delete hq.textures[id]
  hq.summary.textures--
  const rest=JSON.stringify(record.surfaces)
  assert(!rest.includes(id)&&!rest.includes(texture.source)&&!rest.includes('uGrove'))
  return {trees:plants.length,bindings:owners.size,bytes:expected.length,nonzero,sha256:hash(expected)}
}
