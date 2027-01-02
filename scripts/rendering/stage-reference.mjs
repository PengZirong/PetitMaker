// Save lossless 640 x 360 reference panels at their actual review size.
import assert from 'node:assert/strict'
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'

export async function stageReference(source,target,round) {
  assert(Number.isSafeInteger(round) && round>=93)
  const panels=new Map()
  for(const key of 'ABCDEFGHIJKL'){
    const stem=join(source,'audit-board'+round,key)
    const {evidence}=JSON.parse(readFileSync(stem+'.json'))
    for(const [i,{ref}] of evidence.entries()){
      assert(/^(?:[A-D]|P\d+)$/.test(ref))
      const rectangle={left:16,top:146+i*416,width:640,height:360}
      const panel=await sharp(stem+'.png').extract(rectangle).png().toBuffer()
      if(panels.has(ref)){
        assert(panel.equals(panels.get(ref)),ref)
        continue
      }
      const dir=join(target,ref.length===1?'players':'extra-refs')
      mkdirSync(dir,{recursive:true})
      writeFileSync(join(dir,ref+'.png'),panel,{flag:'wx'})
      panels.set(ref,panel)
    }
  }
  console.log(panels.size,'distinct in-board player references')
}
