// Attribute the changed facade to direct light independently of distant
// haze and the final depth resolve. Never exempt paving or mask changes.
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {compare,weatherBoxes,regions} from './verify-review.mjs'

const pilots={
  air:'742f42411c5f9129ff367656d796106d02cfb1c3',
  rigid:'4960e633c92a726f57f2a8506cf5c5da28681ca4',
  both:'752b859a600e2fd77835ae1297f62ed37156ea79'
}
export async function isolation94(root,result){
  const input=async stem=>{
    const raw=join(root,stem)
    const f=JSON.parse(readFileSync(raw+'.json'))
    const {data,info}=await sharp(raw+'.png').removeAlpha().raw().toBuffer({resolveWithObject:true})
    assert.deepEqual([info.width,info.height,info.channels,f.cut.identical,f.replacements],[1280,720,3,true,[]],stem)
    return {f,data}
  }
  const stats={},doors={}
  for(const shot of ['B-medium','E-medium','F-medium','C-medium','J-focus','J-side','J-medium','J-ungraded']){
    const ungraded=shot==='J-ungraded'
    const stem=ungraded?'J-focus-ungraded':shot+'-hq'
    const frame=n=>input((ungraded?'trials94/probes/weather/'+n:'audit'+n)+'/'+stem)
    const old=await frame(93),next=await frame(94)
    const selected=shot.startsWith('J-')&&shot!=='J-focus'?['air','rigid']:Object.keys(pilots)
    const tests={};stats[shot]={}
    for(const id of selected){
      const {data,f}=await input(id+'/'+stem)
      assert.equal(f.sha,pilots[id])
      for(const field of ['map','view','mode','matrix','projection','time','objects','profile','calls','triangles','renderer','height','width']){
        assert.deepEqual(f[field],old.f[field],shot+' '+field)
        assert.deepEqual(f[field],next.f[field],shot+' '+field)
      }
      tests[id]=data
      stats[shot][id]=compare([old.data,data])
    }
    if(tests.both)assert(tests.both.equals(next.data),shot+' combined control')
    if(!shot.startsWith('J-'))continue
    const view=old.f.view
    for(const rect of regions[view]){
      for(const sample of [...Object.values(tests),next.data])assert.equal(compare([old.data,sample],rect).changed,0,shot+' paving')
    }
    if(view!=='focus')continue
    for(const [name,rect] of Object.entries(weatherBoxes)){
      assert.equal(compare([old.data,tests.air],rect).changed,0,shot+' haze '+name)
      if(name!=='door')assert.equal(compare([old.data,tests.rigid],rect).changed,0,shot+' direct '+name)
      assert.equal(compare([next.data,tests.rigid],rect).changed,0,shot+' release vs direct '+name)
    }
    doors[old.f.mode]=compare([old.data,tests.rigid],weatherBoxes.door)
  }
  for(const row of result.weather){
    if(!doors[row.mode])assert.equal(row.total,0,row.mode)
  }
  return {stats,doors}
}
