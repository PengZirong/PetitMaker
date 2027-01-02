import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import sharp from 'sharp'
import {compare} from './verify-review.mjs'

// Post-hoc windows around the three groups of changed pixels. Test the
// return sheet in isolation before assigning the change to a material.
export async function verifyReturn108(root,versions){
  const boxes={left:[384,480,480,640],flowers:[992,640,1024,704],right:[1120,672,1216,720]}
  const raw=file=>readFileSync(join(root,file))
  const sources=[],rgb=[]
  let anchor
  for(const [i,prefix] of ['audit107','return-control','audit108'].entries()){
    const stem=prefix+'/F-side-hq'
    const m=JSON.parse(raw(stem+'.json')),png=raw(stem+'.png')
    anchor??=m
    assert.deepEqual([m.sha,m.map,m.view,m.mode,m.width,m.height,m.time,m.lite,m.replacements,m.returnControl],
      [versions[i?1:0],'F','side','hq',1280,720,2,false,[],i===1?'nearby=0':undefined])
    for(const key of ['matrix','projection','angle','fov','profile','calls','triangles','inventory','renderer','objects']){
      assert.notEqual(m[key],undefined,key)
      assert.deepEqual(m[key],anchor[key],stem+' '+key)
    }
    const {data,info}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true})
    assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
    sources.push({stem,hash:createHash('sha256').update(png).digest('hex')})
    rgb.push(data)
  }
  const results={}
  for(const [name,box] of Object.entries({...boxes,whole:undefined})){
    const [before,control,after]=rgb
    results[name]={all:compare([before,after],box),withoutReturn:compare([before,control],box),
      returnOnly:compare([control,after],box)}
  }
  const changed=Object.keys(boxes).reduce((total,name)=>total+results[name].all.changed,0)
  assert.equal(changed,results.whole.all.changed)
  assert.equal(results.whole.withoutReturn.changed,0)
  assert.equal(sources[0].hash,sources[1].hash)
  return {sources,boxes,results}
}
