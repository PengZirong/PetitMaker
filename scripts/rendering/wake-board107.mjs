// Native RGB excerpts from the timed editor buffers. All labels stay outside the crops.
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'

const [root,out]=process.argv.slice(2)
assert(out.endsWith('.png')&&!existsSync(out))
const times=[2,2.25,2.5,2.75],rounds=[106,107]
const views=[['H','池畔聚落',457,437],['K','溪谷栈桥',490,241]]
const width=336,height=224,gap=12,margin=24,gutter=164
const W=gutter+4*width+3*gap+margin,H=1216
const gold='#ffd58f',mint='#a7d4c6',ivory='#fcf6e8'
const parts=[],proof=[],labels=[]
const versions=['65ec5088b0d6633f06865c7b2df732f9ad9ef78b']
const x=i=>gutter+i*(width+gap)
function text(msg,left,base,size,fill=ivory,align='start'){
  labels.push('<text x="'+left+'" y="'+base+'" font-size="'+size+'" fill="'+fill+'" text-anchor="'+align+'">'+msg+'</text>')
}
function rule(y){
  labels.push('<path d="M'+margin+' '+y+'H'+(W-margin)+'" stroke="#3c6058" stroke-width="1"/>')
}
text('PetitMaker   /   瀑布落点与下游波纹',margin,51,33,gold)
text('晴天近景   ·   同一存档与机位   ·   每隔 0.25 秒取一帧',W-margin,49,20,mint,'end')
rule(80)
for(const [i,[map,name,left,top]] of views.entries()){
  const y=141+i*538
  text(map+'   '+name,margin,y-21,22,gold)
  for(const [j,time] of times.entries())text(time.toFixed(2)+' 秒',x(j)+width/2,y-21,21,mint,'middle')
  let anchor
  for(const [k,n] of rounds.entries()){
    const row=y+k*(height+gap)
    text('R'+n,margin,row+height/2+9,28,k?gold:ivory)
    for(const [j,time] of times.entries()){
      const file=join(root,'trials107/probes/wake',String(n),String(time),map+'-focus-hq')
      const frame=JSON.parse(readFileSync(file+'.json'))
      versions[k]??=frame.sha
      assert.match(versions[k],/^[0-9a-f]{40}$/)
      assert.deepEqual([frame.map,frame.view,frame.mode,frame.motion,frame.lite,frame.time,frame.width,frame.height,frame.sha],
        [map,'focus','hq',true,false,time,1280,720,versions[k]],file)
      anchor??=frame
      for(const key of ['matrix','projection','fov','angle','profile','renderer']){
        assert.notEqual(frame[key],undefined,file+' '+key)
        assert.deepEqual(frame[key],anchor[key],file+' '+key)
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
  rule(y+2*height+gap+17)
}
assert.notEqual(versions[0],versions[1])
text('每格 '+width+' × '+height+' 像素，按原尺寸裁自 1280 × 720 高清画面。',margin,1192,19,mint)
text('裁切左上角     '+views.map(([key,,left,top])=>key+'   ('+left+', '+top+')').join('         '),W-margin,1192,19,mint,'end')
const svg='<svg width="'+W+'" height="'+H+'" font-family="Noto Sans CJK SC" font-weight="600">'+labels.join('')+'</svg>'
parts.unshift({input:Buffer.from(svg),left:0,top:0})
await sharp({create:{width:W,height:H,channels:3,background:'#102723'}}).composite(parts).png().toFile(out)
// Decode the published PNG once. Compare every RGB row with the source crop.
const rgb=await sharp(out).removeAlpha().raw().toBuffer()
assert.equal(rgb.length,W*H*3)
assert.equal(proof.length,16)
for(const {input,left,top,file} of proof){
  for(let j=0;j<height;j++){
    const p=3*((top+j)*W+left),q=3*j*width
    assert(rgb.subarray(p,p+width*3).equals(input.subarray(q,q+width*3)),file+' row '+j)
  }
}
console.log(JSON.stringify({versions,views,times,width,height,verifiedCrops:proof.length,verifiedPixels:proof.length*width*height}))
