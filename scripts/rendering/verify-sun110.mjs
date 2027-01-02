// Two independent R109 experiments. No assumption about which patches shipped
// or whether a given camera sees any difference at all.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
import {compare,regions,weatherBoxes} from './verify-review.mjs'

const control='da8c8e9e24cb6c74e9777b4667f61f8cc3d22438'
const trail='D-trail95-trail'
const experiments={
  solar:{
    views:['C-medium','C-player','G-medium','I-medium','J-focus','H-focus'],
    sha:'13a1505e4445d62622bbacf543dfd7ff46ce88f9',patch:'48fb28105db515078f391b5119d2d6f4df195e1620be0416a9f7faf1f34ab66a',
    labelsHash:'82bdf45298fc711fc271f55f4a0691be93bd54290d135d8309ac958173c7e021',votesHash:'99a503165fcd96c990c13c545a004787bcd28e07011b37f5d588519b98975bfe'
  },
  reef:{
    views:['D-medium','D-player','L-medium','L-side',trail,'J-medium'],
    sha:'f65fa14f4c47dfe9d4c7a5a3a8f03ee58c9bc594',patch:'3a5f1193b184e44815ea8fa697d82107444d6e2f2f8633658a1484c2ef9c8313',
    labelsHash:'8de5a40e08cccd47b557026b488a1a09acf9a1f7267346452fed565b9a21e8ab',votesHash:'2251f8b69fba6cfcd8bdef14e306564d2a09c16778842261afb1472b83939bc4'
  }
}
const hash=data=>createHash('sha256').update(data).digest('hex')

function unblind(read,folder,spec){
  function verified(file,digest){
    const data=read(file)
    assert.equal(hash(data),digest,file)
    return data
  }
  const patchFile='patches/'+folder+'.patch',labelsFile=folder+'-labels.json',votesFile=folder+'-votes.json'
  assert.match(spec.sha,/^[0-9a-f]{40}$/)
  verified(patchFile,spec.patch)
  const labels=JSON.parse(verified(labelsFile,spec.labelsHash))
  const votes=JSON.parse(verified(votesFile,spec.votesHash))
  assert.deepEqual(Object.keys(labels),spec.views,labelsFile)
  assert.deepEqual(Object.keys(votes),spec.views.map((_,i)=>String(i+1)),votesFile)
  const tally={audit109:0,[folder]:0,tie:0},rows={}
  for(const [i,name] of spec.views.entries()){
    // The original randomized labels named the previous archive's lens path.
    // Preserve that order verbatim and count this control with the other five.
    const baseline=name===trail?'trials109/probes/lens/109':'audit109'
    const order=labels[name],{preference,reason}=votes[i+1]
    assert.deepEqual(order.slice().sort(),[baseline,folder].sort(),name)
    assert(['X','Y','tie'].includes(preference),name)
    assert(typeof reason==='string'&&reason.trim().length>0,name)
    const chosen=preference==='tie'?'tie':order['XY'.indexOf(preference)]
    const preferred=chosen===baseline?'audit109':chosen
    tally[preferred]++
    rows[name]={number:i+1,order,preference,preferred,reason}
  }
  return {...spec,patchFile,labelsFile,votesFile,tally,rows}
}

function checkTrail(m,base,path){
  const p=m.photo
  assert.deepEqual([m.scriptSha,p.fromView,p.target,p.catalog,p.error],[m.sha,'trail',null,null,0],path)
  assert.deepEqual(p.before,p.restored,path+' exit')
  assert.deepEqual(p.before.angle,m.angle,path+' orbit')
  assert.equal(p.active.fov,m.fov,path+' fov')
  const {eye}=p.active,{at}=p.plan
  assert(Math.hypot(eye.x-at.x,eye.y-at.y-1.3,eye.z-at.z)<1e-7,path+' eye')
  if(base)for(const key of ['before','plan','active'])assert.deepEqual(p[key],base.photo[key],path+' '+key)
}

async function frame(read,dir,sha,name,base){
  const path=dir+'/'+name+'-hq',pilot=dir in experiments
  const json=read(path+'.json'),m=JSON.parse(json)
  assert.deepEqual([m.sha,m.map,m.view,m.mode,m.width,m.height,m.time,m.lite,m.replacements],
    [sha,name[0],name.slice(2),'hq',1280,720,2,false,[]],path)
  for(const k of ['angle','fov','matrix','projection','objects','trees','profile','renderer','calls','triangles']){
    assert(m[k]!=null,path+' '+k)
    if(base)assert.deepEqual(m[k],base[k],path+' '+k)
  }
  for(const a of [m.matrix,m.projection])assert(a.length===16&&a.every(Number.isFinite),path)
  for(const n of [m.objects,m.calls,m.triangles])assert(Number.isSafeInteger(n)&&n>0,path)
  // Ordinary pilots omit inventory. Any supplied counts and meshes must
  // still agree, even if the pilot did not request strict stream checks.
  if(!pilot)assert.deepEqual([m.inventory.strict,m.inventory.strictNormals],[true,true],path)
  if(!pilot||m.inventory){
    for(const k of ['counts','meshes']){
      assert(m.inventory[k],path+' '+k)
      if(base)assert.deepEqual(m.inventory[k],base.inventory[k],path+' '+k)
    }
  }
  if(name===trail)checkTrail(m,base,path)
  if(!pilot||name!==trail||m.cut!=null){
    assert.deepEqual([m.cut.identical,m.cut.calls],[true,m.calls],path)
    assert(m.cut.triangles>=m.triangles,path)
  }
  const png=read(path+'.png')
  const source={path,sha,png:hash(png),json:hash(json)}
  if(!base&&name===trail){
    // Match the exact R109 PNG used by the blind test, even after moving
    // the R109 control under trials110. Timing metadata may differ.
    assert.equal(source.png,'751efbe1290ffb3dddd1556d7fa2287f26704f754ababccc79fc12a771d61be8',path)
  }
  const image=sharp(png)
  assert.equal((await image.metadata()).format,'png',path)
  const {data,info}=await image.removeAlpha().raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.width,info.height,info.channels],[1280,720,3],path)
  return {meta:m,rgb:data,source}
}

function delta(before,after,name){
  const pair=[before.rgb,after.rgb],result=compare(pair)
  if(name[0]!=='J')return result
  function check(box){
    const {changed}=compare(pair,box)
    assert.equal(changed,0,after.source.path+' '+box)
    return {box,changed}
  }
  result.protected={ground:regions[name.slice(2)].map(check)}
  if(name==='J-focus'){
    result.protected.weather=Object.fromEntries(Object.entries(weatherBoxes).map(([k,box])=>[k,check(box)]))
  }
  return result
}

export async function verifySun110(root,versions){
  assert.equal(versions.length,2)
  assert.equal(versions[0],control)
  assert.match(versions[1],/^[0-9a-f]{40}$/)
  const read=file=>readFileSync(join(root,file))
  const result={}
  const classic=trail+'-classic'
  const classicMeta=JSON.parse(read('reef/'+classic+'.json'))
  const old=JSON.parse(read('trials110/probes/lens/109/'+classic+'.json'))
  assert.deepEqual([classicMeta.sha,classicMeta.map,classicMeta.view,classicMeta.mode],
    [experiments.reef.sha,'D','trail95-trail','classic'])
  checkTrail(classicMeta,old,'reef Classic')
  for(const field of ['angle','fov','matrix','projection','time','objects','calls','triangles','replacements']){
    assert.deepEqual(classicMeta[field],old[field],field)
  }
  assert(read('reef/'+classic+'.png').equals(read('trials110/probes/lens/51/'+classic+'.png')))
  for(const [folder,spec] of Object.entries(experiments)){
    const trial=result[folder]=unblind(read,folder,spec)
    for(const [name,row] of Object.entries(trial.rows)){
      const prefix=name===trail?'trials110/probes/lens/':'audit'
      const before=await frame(read,prefix+109,control,name)
      const pilot=await frame(read,folder,spec.sha,name,before.meta)
      const after=await frame(read,prefix+110,versions[1],name,before.meta)
      trial.rows[name]={...row,sources:[before.source,pilot.source,after.source],
        calls:before.meta.calls,triangles:before.meta.triangles,
        pilot:delta(before,pilot,name),release:delta(before,after,name),
        difference:compare([pilot.rgb,after.rgb])}
    }
  }
  return result
}
