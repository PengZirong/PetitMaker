// Independent blinded lighting tests. R109 may include either a lighting
// change or just the ordering optimization, so measure both distances.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
import {compare,regions,weatherBoxes} from './verify-review.mjs'

const control='9b3354f1dc591529d66533a8aba81e6c5f780631'
const views=['C-medium','C-player','G-medium','J-focus','H-focus']
const experiments={
  trial:{
    sha:'6f9e6bcd168e32f163c9edd98ce60c9f65682571',
    patchFile:'patches/crown.patch',patch:'e7f4c178df9c6c2f8d251d80ef05a86214e9e2230e03eeeff98f058da3a6f7fd',
    labelsHash:'f28eb71a69077366ba3bce43d49b3f9414556d7e405a1d4f9ba558ad28e2e1d6',
    votesFile:'pilot-votes.json',votesHash:'e273d02e1ca6a61dccc4e4829331a975524ffa8712b9431b34355f32ac2b9f58'
  },
  tiers:{
    sha:'d96bc5b7434b94443e9fdabcdd68004b47dfadcb',
    patchFile:'patches/tiers.patch',patch:'c921c36b57d535d7e36c16b0d868587f55b3f4f64f5e3adf6d5123950d410548',
    labelsHash:'48b01e790f2f820a74b7677fc30e00c169cbc7b2b30794ad96572ef4a61a10aa',
    votesFile:'tiers-votes.json',votesHash:'3a0132595dacb733858643c8b70239b0802ffc562a1e7727861430586a05de8b'
  }
}
const hash=data=>createHash('sha256').update(data).digest('hex')
const fixed=['angle','fov','matrix','projection','objects','trees','profile','renderer','calls','triangles']

function unblind(read,folder,spec){
  function verified(file,digest){
    const data=read(file)
    assert.equal(hash(data),digest,file)
    return data
  }
  assert.match(spec.sha,/^[0-9a-f]{40}$/)
  verified(spec.patchFile,spec.patch)
  const labels=JSON.parse(verified(folder+'-labels.json',spec.labelsHash))
  const votes=JSON.parse(verified(spec.votesFile,spec.votesHash))
  assert.deepEqual(Object.keys(labels),views)
  assert.deepEqual(Object.keys(votes),views.map((_,i)=>String(i+1)))
  const tally={audit108:0,[folder]:0,tie:0},rows={}
  for(const [i,name] of views.entries()){
    const order=labels[name],{preference,reason}=votes[i+1]
    assert.deepEqual([...order].sort(),['audit108',folder],name)
    assert(['X','Y','tie'].includes(preference),name)
    assert(typeof reason==='string'&&reason.trim().length>0,name)
    const preferred=preference==='tie'?'tie':order['XY'.indexOf(preference)]
    tally[preferred]++
    rows[name]={number:i+1,order,preference,preferred,reason}
  }
  return {...spec,tally,rows}
}

async function frame(read,path,sha,name,base){
  const json=read(path+'.json'),m=JSON.parse(json)
  assert.deepEqual([m.sha,m.map,m.view,m.mode,m.width,m.height,m.time,m.lite,m.replacements],
    [sha,...name.split('-'),'hq',1280,720,2,false,[]],path)
  for(const key of fixed){
    assert.notEqual(m[key],undefined,path+' '+key)
    if(base)assert.deepEqual(m[key],base[key],path+' '+key)
  }
  // capture.mjs permits a larger first draw if it produced identical pixels.
  assert.deepEqual([m.cut.identical,m.cut.calls],[true,m.calls],path)
  assert(m.cut.triangles>=m.triangles,path)
  const png=read(path+'.png')
  const {data,info}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.width,info.height,info.channels],[1280,720,3],path)
  return {meta:m,rgb:data,source:{path,sha,png:hash(png),json:hash(json)}}
}

function protectedAreas(pair,path){
  function check(box){
    const {changed}=compare(pair,box)
    assert.equal(changed,0,path+' J-focus '+box)
    return {box,changed}
  }
  const ground=regions.focus.map(check)
  const weather=Object.fromEntries(Object.entries(weatherBoxes).map(([key,box])=>[key,check(box)]))
  return {ground,weather}
}

export async function verifyLeaves109(root,versions){
  assert.equal(versions.length,2)
  assert.equal(versions[0],control)
  assert.match(versions[1],/^[0-9a-f]{40}$/)
  const read=file=>readFileSync(join(root,file))
  const result={}
  for(const [folder,spec] of Object.entries(experiments))result[folder]=unblind(read,folder,spec)
  for(const name of views){
    const suffix='/'+name+'-hq'
    const before=await frame(read,'audit108'+suffix,control,name)
    const after=await frame(read,'audit109'+suffix,versions[1],name,before.meta)
    const pair=[before.rgb,after.rgb],release=compare(pair)
    if(name==='J-focus')release.protected=protectedAreas(pair,'audit109')
    for(const [folder,{sha,rows}] of Object.entries(result)){
      const test=await frame(read,folder+suffix,sha,name,before.meta)
      const candidate=[before.rgb,test.rgb],pilot=compare(candidate)
      if(name==='J-focus')pilot.protected=protectedAreas(candidate,folder)
      rows[name]={...rows[name],sources:[before.source,test.source,after.source],
        calls:before.meta.calls,triangles:before.meta.triangles,
        pilot,release,difference:compare([test.rgb,after.rgb])}
    }
  }
  for(const [folder,{rows}] of Object.entries(result)){
    assert(Object.values(rows).some(row=>row.pilot.changed>0),folder+' had no visible effect')
  }
  return result
}
