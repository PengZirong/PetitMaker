// Native RGB excerpts from the timed editor buffers. All labels stay outside the crops.
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'

const [root,out]=process.argv.slice(2)
assert(out.endsWith('.png')&&!existsSync(out))
const columns=[
  ['audit108','R108'], ['trial','试验一 · 树冠背光'],
  ['tiers','试验二 · 下垂叶簇'], ['audit109','R109']
]
const views=[
  ['C-medium','密林中景',716,316],
  ['C-player','林下近景',379,83],
  ['G-medium','果园步道',370,330],
  ['J-focus','花市广场',520,0],
  ['H-focus','池畔聚落',0,0]
]
const width=336,height=224,gap=12,margin=24,gutter=184
const W=gutter+4*width+3*gap+margin,H=1435
const gold='#ffd58f',mint='#a7d4c6',ivory='#fcf6e8'
const parts=[],proof=[],labels=[]
const versions=[]
const x=i=>gutter+i*(width+gap)
function text(msg,left,base,size,fill=ivory,align='start'){
  labels.push('<text x="'+left+'" y="'+base+'" font-size="'+size+'" fill="'+fill+'" text-anchor="'+align+'">'+msg+'</text>')
}
function rule(y){
  labels.push('<path d="M'+margin+' '+y+'H'+(W-margin)+'" stroke="#3c6058" stroke-width="1"/>')
}
text('PetitMaker   /   树冠明暗与层次',margin,51,33,gold)
text('相同机位   ·   完整档   ·   两项调光试验均从 R108 单独运行',W-margin,49,20,mint,'end')
rule(80)
for(const [j,[,title]] of columns.entries())text(title,x(j)+width/2,122,22,j===3?gold:ivory,'middle')
for(const [i,[key,name,left,top]] of views.entries()){
  const row=146+i*248
  text(key[0]+'    '+name,margin,row+106,22,gold)
  text('('+left+', '+top+')',margin,row+138,17,mint)
  let anchor
  for(const [j,[folder]] of columns.entries()){
    const file=join(root,folder,key+'-hq')
    const frame=JSON.parse(readFileSync(file+'.json'))
    versions[j]??=frame.sha
    assert.match(versions[j],/^[0-9a-f]{40}$/)
    assert.deepEqual([frame.map,frame.view,frame.mode,frame.lite,frame.width,frame.height,frame.sha],
      [...key.split('-'),'hq',false,1280,720,versions[j]],file)
    anchor??=frame
    for(const field of ['matrix','projection','fov','angle','profile','renderer','time','trees']){
      assert.notEqual(frame[field],undefined,file+' '+field)
      assert.deepEqual(frame[field],anchor[field],file+' '+field)
    }
    const image=sharp(file+'.png')
    const info=await image.metadata()
    assert.deepEqual([info.format,info.width,info.height],['png',1280,720],file)
    const input=await image.extract({left,top,width,height}).removeAlpha().raw().toBuffer()
    const part={input,raw:{width,height,channels:3},left:x(j),top:row}
    parts.push(part)
    proof.push({...part,file})
  }
}
rule(1378)
text('每格 '+width+' × '+height+' 像素，按原尺寸裁自 1280 × 720 高清画面。左栏列出裁切起点。',margin,1414,19,mint)
text('花市地表另做全分辨率检查',W-margin,1414,19,mint,'end')
const svg='<svg width="'+W+'" height="'+H+'" font-family="Noto Sans CJK SC" font-weight="600">'+labels.join('')+'</svg>'
parts.unshift({input:Buffer.from(svg),left:0,top:0})
await sharp({create:{width:W,height:H,channels:3,background:'#102723'}}).composite(parts).png().toFile(out)
// Decode the published PNG once. Compare every RGB row with the source crop.
const rgb=await sharp(out).removeAlpha().raw().toBuffer()
assert.equal(rgb.length,W*H*3)
assert.equal(proof.length,20)
for(const {input,left,top,file} of proof){
  for(let j=0;j<height;j++){
    const p=3*((top+j)*W+left),q=3*j*width
    assert(rgb.subarray(p,p+width*3).equals(input.subarray(q,q+width*3)),file+' row '+j)
  }
}
console.log(JSON.stringify({versions,views,columns,width,height,verifiedCrops:proof.length,verifiedPixels:proof.length*width*height}))
