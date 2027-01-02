// node scripts/rendering/sun-board110.mjs ROOT OUTPUT.png
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
import {verifySun110} from './verify-sun110.mjs'

const [root,out]=process.argv.slice(2)
assert(root&&out?.endsWith('.png'),'Expected ROOT OUTPUT.png')
const views=[
  ['solar','C-player','密林近景',339,146],
  ['solar','G-medium','果园步道',368,251],
  ['solar','I-medium','营地杉林',26,125],
  ['reef','D-trail95-trail','沙滩视角',84,176],
  ['reef','L-medium','海岸步道',152,0],
  ['reef','D-medium','海湾远景',233,0]
]
const versions=[109,110].map(n=>JSON.parse(readFileSync(join(root,'audit'+n,'C-player-hq.json'))).sha)
const report=await verifySun110(root,versions)
const columns=['R109　基线','独立试验','R110　正式版']
const width=400,height=240,gap=12,margin=26,gutter=202,top=134
const W=gutter+columns.length*(width+gap)-gap+margin,H=top+views.length*(height+gap)+74
const gold='#ffd588',mint='#aadacb',ivory='#fff7e8'
const labels=[],parts=[],proof=[]
const x=j=>gutter+j*(width+gap)
function text(msg,left,base,size,fill=ivory,align='start'){
  labels.push('<text x="'+left+'" y="'+base+'" font-size="'+size+'" fill="'+fill+'" text-anchor="'+align+'">'+msg+'</text>')
}
function rule(y){
  labels.push('<path d="M'+margin+' '+y+'H'+(W-margin)+'" stroke="#44665f"/>')
}
text('PetitMaker   /   树冠光照与远礁明暗',margin,49,32,gold)
text('两项试验分别以 R109 为基线',W-margin,48,20,mint,'end')
rule(76)
for(const [j,title] of columns.entries())text(title,x(j)+width/2,114,22,j===1?gold:ivory,'middle')
for(const [i,[folder,key,name,left,originY]] of views.entries()){
  const row=top+i*(height+gap)
  text(folder==='solar'?'01   树冠光照':'02   远礁明暗',margin,row+73,19,mint)
  text(name,margin,row+111,24,gold)
  text(key,margin,row+146,18)
  text('('+left+', '+originY+')',margin,row+175,17,mint)
  const {sources}=report[folder].rows[key]
  assert.equal(sources.length,columns.length)
  for(const [j,{path,png}] of sources.entries()){
    const bytes=readFileSync(join(root,path+'.png'))
    assert.equal(createHash('sha256').update(bytes).digest('hex'),png,path)
    const rgb=await sharp(bytes).removeAlpha().raw().toBuffer()
    assert.equal(rgb.length,1280*720*3,path)
    const input=Buffer.alloc(width*height*3)
    for(let y=0;y<height;y++){
      const p=3*((originY+y)*1280+left)
      rgb.copy(input,y*width*3,p,p+width*3)
    }
    parts.push({input,raw:{width,height,channels:3},left:x(j),top:row})
    proof.push({path,rgb,left,originY,x:x(j),row})
  }
}
rule(H-61)
text('每格 '+width+' × '+height+' 像素，原尺寸裁自 1280 × 720 高清画面。左栏坐标为裁片左上角。',margin,H-24,19,mint)
text('固定时间  2 秒',W-margin,H-24,19,mint,'end')
const svg='<svg width="'+W+'" height="'+H+'" font-family="Noto Sans CJK SC" font-weight="600">'+labels.join('')+'</svg>'
parts.unshift({input:Buffer.from(svg),left:0,top:0})
const board=await sharp({create:{width:W,height:H,channels:3,background:'#102723'}}).composite(parts).png().toBuffer()
writeFileSync(out,board,{flag:'wx'})
// Check the saved file against the full source frames, not the crop buffers.
const rgb=await sharp(out).removeAlpha().raw().toBuffer()
assert.equal(rgb.length,W*H*3)
assert.equal(proof.length,18)
for(const crop of proof){
  for(let y=0;y<height;y++){
    const p=3*((crop.row+y)*W+crop.x),q=3*((crop.originY+y)*1280+crop.left)
    assert(rgb.subarray(p,p+width*3).equals(crop.rgb.subarray(q,q+width*3)),crop.path+' row '+y)
  }
}
console.log(JSON.stringify({versions,views,columns,width,height,verifiedCrops:proof.length,
  verifiedPixels:proof.length*width*height}))
