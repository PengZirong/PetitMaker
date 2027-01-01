// Isolated changes only. Compare each full image and pin both render inputs.
// The main asset, market, and camera guards remain independent.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'

export async function checkInterpolation(root,control,trial){
  assert.notEqual(control,trial)
  const changes={}
  for(const [key,count] of Object.entries({C:2,G:4,K:0,J:0})){
    const prefix=['isolated','compact'].map(dir=>join(root,dir,'check',key+'-medium-hq'))
    const [a,b]=prefix.map(p=>JSON.parse(readFileSync(p+'.json')))
    assert.deepEqual([a.sha,b.sha],[control,trial])
    assert.deepEqual([a.map,a.mode,a.view,a.time,a.width,a.height,a.replacements],[key,'hq','medium',2,1280,720,[]])
    for(const field of ['map','mode','view','time','width','height','matrix','projection','objects','calls','triangles',
      'trees','profile','renderer','replacements','lite'])assert.deepEqual(a[field],b[field],field)
    const bytes=prefix.map(stem=>readFileSync(stem+'.png'))
    if(count===0)assert(bytes[0].equals(bytes[1]))
    const [x,y]=await Promise.all(bytes.map(async image=>{
      const {data,info}=await sharp(image).removeAlpha().raw().toBuffer({resolveWithObject:true})
      assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
      return data
    }))
    const different=new Set(),list=changes[key]=[]
    for(let m=0;m<x.length;m++){
      if(x[m]===y[m])continue
      assert.equal(Math.abs(x[m]-y[m]),1)
      const p=Math.floor(m/3)
      different.add(p)
      assert(different.size<=count)
      list.push([p%1280,Math.floor(p/1280),m%3,x[m],y[m]])
    }
    assert.equal(different.size,count)
  }
  return changes
}
