// Use the same player panels as the blind review and pixel-exact crops of
// the original frames. The player views show a different map.
import {join} from 'node:path'
import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {checkLanding104} from './check-landing104.mjs'
import {measureTerraces} from './measure-terraces104.mjs'

const [root,current,out]=process.argv.slice(2)
assert(out.endsWith('.png')&&!existsSync(out))
const landing=await checkLanding104(root,current)
const a=await measureTerraces(root,103),b=await measureTerraces(root,104)
const width=448,height=252,gap=16,W=4*(width+gap)+gap,H=1192
const parts=[],proof=[],gold='#ffd58f',mint='#abd4c7'
const x=i=>gap+i*(width+gap)
function text(msg,left,top,size,fill='#fcf6e8'){
  const input=Buffer.from('<svg width="'+(W-left)+'" height="'+(size+20)+'"><text x="0" y="'+(size+1)+
    '" font-size="'+size+'" font-family="Noto Sans CJK SC" font-weight="600" fill="'+fill+'">'+msg+'</text></svg>')
  parts.push({input,left,top})
}
text('PetitMaker   /   门前铺装与阶地断面',gap,18,35,gold)
text('R104     ·     后三列是同一存档、同一机位的原尺寸局部，裁切自 1280 × 720 实拍。第一列保留玩家原构图。',gap,77,21,mint)
for(const [i,t] of ['玩家实机   /   异图参考','R51   /   Classic','R103   /   高清','R104   /   高清'].entries())
  text(t,x(i),127,24,i===3?gold:undefined)
for(const [i,[key,name,view,left,top]] of [
  ['B','庭院','player',456,262],['E','阶地住宅','focus',48,236],['K','溪谷栈桥','focus',19,196]
].entries()){
  const file=join(root,'audit-board104',key)
  const {evidence}=JSON.parse(readFileSync(file+'.json'))
  const row=evidence.findIndex(r=>r.view===view)
  assert(row>=0)
  const y=179+i*321
  text(key+'   '+name+'     /     '+(key==='B'?'P7':evidence[row].ref),x(0),y,23,gold)
  const summary=key==='B'?'门前石路亮度变化均值     中央 +'+landing.player.centre.meanLumaShift.toFixed(2)+
      '     左侧 '+landing.player.left.meanLumaShift.toFixed(2)+'     右侧 '+landing.player.right.meanLumaShift.toFixed(2)
    :'露土宽度中位数  '+a[key].medianWidth+' → '+b[key].medianWidth+' px       坡顶跳变  '+a[key].top.jumps+' → '+
      b[key].top.jumps+'       坡脚跳变  '+a[key].bottom.jumps+' → '+b[key].bottom.jumps
  text(summary,x(1),y,21,mint)
  const panel=await sharp(file+'.png').extract({left:16,top:146+416*row,width:640,height:360}).resize(width,height).png().toBuffer()
  parts.push({input:panel,left:x(0),top:y+43})
  let first
  for(const [j,n] of [51,103,104].entries()){
    const stem=join(root,'audit'+n,key+'-'+view+(n===51?'-classic':'-hq'))
    const shot=JSON.parse(readFileSync(stem+'.json'))
    if(n===104)assert.equal(shot.sha,current)
    first??=shot
    for(const field of ['time','map','matrix','projection','width','height'])assert.deepEqual(shot[field],first[field])
    const crop=await sharp(stem+'.png').extract({left,top,width,height}).removeAlpha().raw().toBuffer()
    const part={input:crop,raw:{width,height,channels:3},left:x(j+1),top:y+43}
    proof.push(part)
    parts.push(part)
  }
}
text('断面按预设区间沿横向逐列测量。相邻列边界高度差达到 2 px 计一次跳变。统计取自完整帧。',gap,1148,19,mint)
await sharp({create:{width:W,height:H,channels:3,background:'#102723'}}).composite(parts).png().toFile(out)
for(const {input,left,top} of proof){
  const pixels=await sharp(out).extract({left,top,width,height}).removeAlpha().raw().toBuffer()
  assert(pixels.equals(input))
}
console.log(proof.length,'original crops checked')
