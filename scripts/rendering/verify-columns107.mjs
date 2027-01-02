import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {inflateSync} from 'node:zlib'
import {checkPairs} from './verify-paired-cost.mjs'

const control='65ec5088b0d6633f06865c7b2df732f9ad9ef78b'
const trial='b5e73cf47f6dc34af5b41090c4a6a219c4606f6f'
const digest=data=>createHash('sha256').update(data).digest('hex')
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/

// The archived Chromium PNGs use the Up filter on every scanline.
// Undo it top to bottom, then hash in GL readPixels order, including alpha.
function readbackHash(png){
  assert.equal(png.toString('hex',0,16),'89504e470d0a1a0a0000000d49484452')
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20),...png.subarray(24,29)],[1280,720,8,6,0,0,0])
  const chunks=[]
  for(let i=8;i<png.length;){
    const n=png.readUInt32BE(i)
    assert(i+n+12<=png.length)
    if(png.toString('ascii',i+4,i+8)==='IDAT')chunks.push(png.subarray(i+8,i+8+n))
    i+=n+12
  }
  const pitch=1280*4+1,size=pitch*720
  const data=inflateSync(Buffer.concat(chunks),{maxOutputLength:size})
  assert.equal(data.length,size)
  for(let row=0;row<size;row+=pitch){
    assert.equal(data[row],2)
    if(row)for(let i=row+1;i<row+pitch;i++)data[i]+=data[i-pitch]
  }
  const hash=createHash('sha256')
  for(let row=size-pitch;row>=0;row-=pitch)hash.update(data.subarray(row+1,row+pitch))
  return hash.digest('hex')
}

function checkSources(record,shot,tiles){
  const {map,view,sha,identical,surfaces}=record
  assert.deepEqual([map,view,sha,identical],[shot.map,'medium',trial,true])
  assert.deepEqual(surfaces.map(s=>s.phase),['baseline','classic','hq','restored'])
  const [base,classic,hq,restored]=surfaces
  for(const s of surfaces){
    assert.deepEqual(s.errors,[])
    if(s!==hq){
      assert.deepEqual(s.review,[])
      assert.deepEqual(s.models,base.models)
      assert(!s.textures[tiles.target.uuid])
    }
  }
  const models=Object.keys(shot.inventory.meshes).sort()
  assert.deepEqual(Object.keys(base.models).sort(),models)
  assert.deepEqual(Object.keys(hq.models).sort(),models)
  for(const id of models){
    const model=base.models[id],stock=base.geometries[model.source]
    assert.equal(model.geometry,model.source,id)
    for(const s of [classic,hq,restored]){
      const m=s.models[id],g=s.geometries[m.geometry]
      assert.equal(m.source,model.source,id)
      if(m.geometry!==m.source)assert(s===hq && id.startsWith('m:tree-'),id)
      for(const k of ['range','groups'])assert.deepEqual(g[k],stock[k],id)
      for(const [name,a] of Object.entries(stock.attributes))assert.deepEqual(g.attributes[name],a,id+' '+name)
      assert.equal(m.materials.length,model.materials.length,id)
      for(const [i,ref] of m.materials.entries()){
        const src=base.materials[model.materials[i]],dst=s.materials[ref]
        for(const k of ['surface','slots'])assert.deepEqual(dst[k],src[k],id+' '+k)
        for(const t of Object.values(src.slots))if(t)assert.deepEqual(s.textures[t],base.textures[t],id+' texture')
      }
    }
  }
  // Cross-check cached source uniforms against the actual linked GL draws.
  const target=hq.textures[tiles.target.uuid]
  assert.deepEqual([target.image,target.type,target.format,target.generateMipmaps,target.minFilter,target.magFilter],
    ['render target',1015,1023,false,1003,1003])
  const cached=Object.entries(hq.materials).filter(([,m])=>m.uniforms.uSunTiles)
  assert(cached.length>0)
  for(const [id,m] of cached){
    assert(tiles.stages[0].linkedMaterials.includes(id))
    assert.deepEqual([m.linked,m.uniforms.uSunTiles,m.uniforms.directionalShadowMap],
      [true,tiles.target.uuid,[tiles.source.uuid]])
  }
  const flags=cached.map(([id])=>id+': check cached uniform uSunTiles')
  assert.deepEqual([...hq.review].sort(),['5,4/land/1: missing terrain batch',...flags].sort())
  return cached.length
}

function checkTiles(record,shot,png){
  const {map,sha,tiles,released}=record
  assert.deepEqual([map,sha,tiles.phase,tiles.layout,tiles.errors],[shot.map,trial,'hq','columns-107',[]])
  assert.deepEqual(released,{phase:'restored',errors:[],detached:true,deleted:true,released:true})
  const {source:a,target:b,bytes,depth:d,stages}=tiles
  for(const t of [a,b])assert.match(t.uuid,uuid)
  assert.notEqual(a.uuid,b.uuid)
  assert.deepEqual([a.width,a.height,a.format,a.type,b.width,b.height,b.format,b.type],
    [2048,2048,1023,1009,2051,1025,1023,1015])
  assert.equal(d.lanes,4*b.width*b.height)
  assert.equal(bytes,4*d.lanes)
  assert.equal(d.overlaps,2*b.width*(b.height-1))
  assert.deepEqual([d.tolerance,d.outside,d.overlapErrors],[2**-22,0,0])
  assert(Number.isFinite(d.maxAbs)&&d.maxAbs>=0&&d.maxAbs<=d.tolerance)
  assert(Number.isFinite(d.minimum)&&Number.isFinite(d.maximum)&&0<=d.minimum&&d.minimum<d.maximum&&d.maximum<=1)
  assert.deepEqual(stages.map(s=>s.name),['stable','rebake','reuse'])
  const [first,bake]=stages
  assert.equal(first.rgba,readbackHash(png),map+' GL pixels')
  for(const id of [first.shadow,first.tiles])assert.match(id,/^[0-9a-f]{64}$/)
  assert.notEqual(first.shadow,first.tiles)
  // Main-scene triangle draws exclude lines and the separate shadow/atlas passes.
  const counts={C:[49,43,14,12,116],E:[62,56,21,15,126],H:[66,55,17,16,128],J:[66,60,26,21,129]}
  assert.deepEqual([first.ordered.length,first.receivers,first.linkedMaterials.length,first.programs.length,bake.casters],
    counts[map],map+' scene draws, receivers, materials, programs and casters')
  assert.equal(new Set(first.linkedMaterials).size,first.linkedMaterials.length)
  for(const id of first.linkedMaterials)assert.match(id,uuid)
  for(const draw of first.ordered){
    assert.equal(draw.length,5)
    assert(draw.every(n=>Number.isSafeInteger(n)&&n>=0)&&draw[4]>0)
  }
  for(const [i,s] of stages.entries()){
    const ready=i!==1
    assert.deepEqual([s.calls,s.triangles,s.ready,s.casters,s.decodes,s.tiles],
      [shot.calls,shot.triangles,ready,ready?0:bake.casters,Number(i===2),ready?first.tiles:null])
    for(const k of ['rgba','shadow','ordered','linkedMaterials','receivers','linked'])
      assert.deepEqual(s[k],first[k],map+' '+s.name+' '+k)
    assert.equal(new Set(s.programs.map(p=>p.id)).size,s.programs.length)
    assert.deepEqual(s.programs,first.programs.map(p=>({...p,active:ready,bound:ready})))
    for(const p of s.programs){
      assert(Number.isSafeInteger(p.id)&&p.id>=0&&Number.isSafeInteger(p.draws)&&p.draws>0)
      assert.deepEqual([p.source,p.tileReads,p.fallbackReads,p.receivers],[true,3,9,p.draws])
    }
    assert.equal(s.programs.reduce((n,p)=>n+p.draws,0),s.linked)
    assert.equal(s.programs.reduce((n,p)=>n+p.receivers,0),s.receivers)
  }
  return {bytes,lanes:d.lanes,overlaps:d.overlaps,maxAbs:d.maxAbs,receivers:first.receivers,
    programs:first.programs.length,materials:first.linkedMaterials.length,casters:bake.casters}
}

export function verifyColumnsFrames(root){
  const load=path=>readFileSync(join(root,path))
  const read=path=>JSON.parse(load(path+'.json'))
  assert.equal(digest(load('patches/sun.patch')),'54ff763ba8b01696b8fdb075cf56429ccf4054e9f3b7b181dc2ff807bb5624cd')
  const frames={}
  for(const key of 'CEHJ'){
    const prefix='isolated/check/'+key,pixels={}
    for(const mode of ['classic','hq']){
      const stem=key+'-medium-'+mode
      const [ref,probe]=['audit106/','isolated/check/'].map(dir=>dir+stem)
      const [a,b]=[read(ref),read(probe)]
      assert.deepEqual([a.sha,b.sha],[control,trial])
      for(const field of ['map','mode','view','width','height','time','lite','profile','renderer','trees',
        'objects','inventory','angle','fov','matrix','projection','calls','triangles','replacements']){
        assert.notEqual(a[field],undefined)
        assert.deepEqual(a[field],b[field],stem+' '+field)
      }
      assert.deepEqual([b.map,b.mode,b.view,b.width,b.height,b.time,b.lite,b.profile.remodel,b.profile.ultra,
        b.inventory.strict,b.inventory.strictNormals,b.replacements],[key,mode,'medium',1280,720,2,false,false,false,true,true,[]])
      const png=load(probe+'.png')
      assert(png.equals(load(ref+'.png')),stem+' changed PNG')
      pixels[mode]=digest(png)
      if(mode==='hq'){
        for(const f of [a,b])assert.deepEqual([f.cut.identical,f.cut.calls,f.cut.triangles],[true,f.calls,f.triangles])
        const record=read(prefix+'-tiles')
        const gl=checkTiles(record,b,png)
        const cached=checkSources(read(prefix+'-sources'),b,record.tiles)
        frames[key]={pixels,...gl,cached}
      }
    }
  }
  return frames
}

export function verifyColumns107(root){
  const frames=verifyColumnsFrames(root)
  const options={count:8,control,trial,folder:'isolated',trialRef:'check'}
  const forward=checkPairs(root,107,'CEH',options)
  const reverse=checkPairs(root,107,'HEC',{...options,reverse:true})
  return {frames,forward,reverse,recast:verifyRecast(root)}
}

// One independent ten-frame edit sequence per version. Not a warm-frame
// comparison: samples 0 and 1 include the shadow bake and its conversion.
function verifyRecast(root){
  const raw=file=>readFileSync(join(root,file))
  const rows={}
  for(const id of 'CE'){
    const stem=id+'-medium-hq'
    const original=JSON.parse(raw('audit106/'+stem+'.json'))
    rows[id]=[106,107].map((n,i)=>{
      const file='isolated/recast/'+n+'/'+stem
      const meta=JSON.parse(raw(file+'.json'))
      const shot=JSON.parse(raw(file+'-recast.json'))
      assert.equal(meta.sha,i?trial:control)
      for(const key of ['map','profile','objects','time','view','projection','matrix','calls','triangles','width','height','mode','renderer'])
        assert.deepEqual(meta[key],original[key],key)
      assert(raw(file+'.png').equals(raw('audit106/'+stem+'.png')))
      assert.deepEqual([shot.sha,shot.map,shot.mode,shot.view,shot.identical,shot.samples.length],
        [meta.sha,id,'hq','medium',true,10])
      assert.deepEqual(shot.size,i?[2051,1025]:[1026,1026])
      const times=shot.samples.map(({ms,calls,triangles,active},index)=>{
        assert(Number.isFinite(ms)&&ms>0)
        assert(calls>0&&triangles>0&&active===(index>0))
        return ms
      })
      return {times,sum:times.reduce((x,y)=>x+y),bytes:shot.size[0]*shot.size[1]*16}
    })
  }
  return rows
}
