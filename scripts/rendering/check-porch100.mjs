// Additional B walk, after the fixed scoring viewpoints. Verify both renderer
// modes before comparing individual receivers on the original house.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
import {compare} from './verify-review.mjs'

export async function checkPorch100(root,versions){
  const shots={}
  let reference
  for(const [index,n] of [99,100].entries())for(const mode of ['classic','hq']){
    const name=n+'-'+mode,dir=join(root,'porch',name)
    const {sha,plan,entry,actual,mode:rendered}=JSON.parse(readFileSync(join(dir,'pose.json')))
    assert.equal(sha,versions[index])
    assert.equal(rendered,mode)
    assert.equal(actual.time,2)
    assert.equal(actual.matrix.length,16)
    assert.equal(actual.projection.length,16)
    assert.equal(actual.arm,1)
    assert.deepEqual(plan.viewport,{width:1280,height:720})
    assert.equal(plan.subject,'B1')
    assert.equal(plan.source,'B.json')
    reference??={plan,entry,actual}
    assert.deepEqual({plan,entry,actual},reference)
    const png=readFileSync(join(dir,'porch.png'))
    const {width,height}=await sharp(png).metadata()
    assert.deepEqual([width,height],[1280,720])
    shots[name]=png
  }
  assert(shots['99-classic'].equals(shots['100-classic']))
  const frames=await Promise.all([99,100].map(n=>sharp(shots[n+'-hq']).removeAlpha().raw().toBuffer()))
  const boxes={door:[475,12,625,147],landing:[435,147,665,206],path:[451,379,550,496]}
  const regions=Object.fromEntries(Object.entries(boxes).map(([k,box])=>[k,{box,...compare(frames,box)}]))
  assert.equal(regions.path.changed,0)
  for(const area of [regions.door,regions.landing])assert(area.large>0 && area.meanLumaShift>0)
  return {actual:reference.actual,classicEqual:true,frame:compare(frames),...regions}
}

export async function porchBoard100(root,destination){
  const w=640,h=360,pad=18,W=2*w+3*pad,H=2*h+185
  const bg='#112925',chunks=[]
  function label(str,left,top,size,fill='#f2f3e6'){
    chunks.push({input:Buffer.from('<svg width="'+(W-left)+'" height="'+(size+13)+'"><text x="0" y="'+(size+1)+'" font-family="Noto Sans CJK SC" font-weight="600" font-size="'+size+'" fill="'+fill+'">'+str+'</text></svg>'),left,top})
  }
  label('庭院 · 门前步行构图',pad,9,28,'#f9c979')
  label('附加观察   /   固定存档、相机和环境时钟   /   不计分',W-555,15,20,'#c5dec9')
  for(const [i,title] of ['玩家实机 · 异图参考 P7','Classic · R99 与 R100 相同','R99 · 高清','R100 · 高清'].entries()){
    const left=pad+(i%2)*(pad+w),top=99+Math.floor(i/2)*(h+65)
    label(title,left,top-39,22)
    const name=[null,'100-classic','99-hq','100-hq'][i]
    const panel=name?sharp(join(root,'porch',name,'porch.png')).resize(w,h):
      sharp(join(root,'audit-board100/B.png')).extract({left:16,top:146,width:w,height:h})
    chunks.push({left,top,input:await panel.png().toBuffer()})
  }
  await sharp({create:{width:W,height:H,channels:3,background:bg}}).composite(chunks).webp({quality:96}).toFile(destination)
}
