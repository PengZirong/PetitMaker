// Offline comparison. Run from the PetitMaker checkout using two capture directories.
// Default only needs the E-focus-hq PNG/JSON pair. --suite requires further captures.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const [before,after,scope]=process.argv.slice(2)
assert(before && after && (!scope || scope==='--suite'),
  'Usage: node check-edge.mjs /path/audit101 /path/audit102 [--suite]')
const sharp=createRequire(resolve('package.json'))('sharp')
const {compare,regions}=await import(pathToFileURL(resolve('scripts/rendering/verify-review.mjs')))
const dirs=[before,after]
const read=(dir,name,ext)=>readFileSync(join(dir,name+'.'+ext))
const metadata=(dir,name)=>JSON.parse(read(dir,name,'json'))
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const key='E-focus-hq'
const prior='b6a42ef8532fa594ff521c2a60341faa7a7d8cb6'
const current=metadata(after,key).sha
assert.match(current,/^[a-f0-9]{40}$/)
assert.equal(digest(read(before,key,'png')),'9aa5f91a073102ebf8cdfc91f09b82c415758a0ae845a8e62c944eab63144120')
const result={prior,current,scope:scope?'suite':'focus',frames:{}}
const captured=async name=>{
  const [a,b]=dirs.map(dir=>metadata(dir,name))
  assert.deepEqual([a.sha,b.sha],[prior,current],name)
  assert.deepEqual([a.map,a.view,a.mode],name.split('-'))
  for(const field of ['map','view','mode','time','width','height','matrix','projection','profile',
    'trees','objects','calls','triangles','renderer','lite','replacements']){
    assert.deepEqual(a[field],b[field],name+' '+field)
  }
  assert.deepEqual(b.replacements,[])
  const pixels=await Promise.all(dirs.map(async dir=>{
    const {info,data}=await sharp(read(dir,name,'png')).removeAlpha().raw().toBuffer({resolveWithObject:true})
    assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
    return data
  }))
  result.frames[name]=compare(pixels)
  return pixels
}
const pair=await captured(key)
// Upper fringe on opposite sides of the stair. The tan mineral and lower
// foot controls are deliberately separated from the antialiased turf boundary.
const boxes={left:[375,310,570,355],right:[710,287,885,328],
             path:[32,566,324,632],grass:[39,447,205,520],stair:[600,320,628,382],
             lowerCut:[420,358,479,385],crestPath:[558,200,617,249]}
result.samples={}
const faults=[]
for(const [name,box] of Object.entries(boxes)){
  const s=compare(pair,box)
  result.samples[name]={box,...s}
  if(name==='left'||name==='right'){
    if(!s.large || s.meanLumaShift<=0) faults.push(name+' no marked light response')
  }else if(s.changed) faults.push(name+' control moved')
}
if(scope){
  // For an isolated shader build. Combined experimental patches should
  // still run the mandatory review script and its weather/market checks.
  for(const name of ['E-side-hq','E-medium-hq','E-focus-classic','E-side-classic','E-medium-classic',
    'B-medium-hq','B-player-hq','D-medium-hq','D-player-hq','J-medium-hq','J-focus-hq','J-side-hq']){
    const pixels=await captured(name)
    if(name.startsWith('E-') && name.endsWith('-hq')){
      if(!result.frames[name].changed) faults.push(name+' no response')
    }else if(result.frames[name].changed) faults.push(name+' control moved')
    if(name.startsWith('J-')){
      for(const box of regions[name.split('-')[1]]){
        if(compare(pixels,box).changed) faults.push(name+' market guard '+box.join(','))
      }
    }
  }
  result.roads={}
  for(const scene of 'BEJ'){
    let reference
    for(const [i,dir] of dirs.entries())for(const mode of ['classic','hq']){
      const name=scene+'-medium-'+mode+'-roads'
      const data=metadata(dir,name)
      assert.deepEqual([data.map,data.view,data.mode,data.sha,data.errors,data.roads.length],
        [scene,'medium',mode,i?current:prior,[],1])
      const [{id,sha256,footprint,triangles,cache,badRgb,maxUvError,full,partial}]=data.roads
      assert.equal(id,scene==='E'?'path-cobblestone':'path-garden-stone')
      assert.equal(cache,mode==='hq'?'road-edge-ground-plain':'road-edge')
      assert.equal(badRgb,0)
      assert(maxUvError<=.000004)
      const info={id,sha256,footprint,triangles,badRgb,maxUvError,full,partial}
      reference??=info
      assert.deepEqual(info,reference,name)
    }
    const source=readFileSync(resolve('src/assets/surfaces',reference.id+'.png'))
    assert.equal(digest(source),scene==='E'
      ?'832863f9bf6b2ed3a729b7effbe01f7d0ceed397107993950a483b9bf1fc2fac'
      :'f031b8471332ebd15ced854553534396cd3a958e592fa969633c2b37bb19de8b')
    assert.equal(digest(await sharp(source).ensureAlpha().raw().toBuffer()),reference.sha256)
    result.roads[scene]=reference
  }
}
console.log(JSON.stringify({...result,faults},null,2))
assert.deepEqual(faults,[])
