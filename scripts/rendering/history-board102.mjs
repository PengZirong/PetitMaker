// Insert R32's independently recorded frame into the fixed review row.
// Run after rebuilding audit-board102 so that references can be replayed
// from the same saved 640 x 360 panels as the full review.
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
import {verifyHistory102} from './verify-history102.mjs'

const [root,current,out,version='102']=process.argv.slice(2)
const round=Number(version)
assert(out.endsWith('.webp')&&!existsSync(out))
const {results}=verifyHistory102(root,current,'EFCD',round)
const w=640,h=360,pad=24,width=5*w+6*pad,height=208+4*(h+85)+72
const card=[],cream='#fcf6e8',mint='#abd4c7',accent='#f9ce85'
const x=col=>pad+(w+pad)*col
function label(text,left,top,size,fill=cream){
  const svg='<svg width="'+(width-left)+'" height="'+(size+18)+'"><text x="0" y="'+(size+1)+'" '+
    'font-family="Noto Sans CJK SC" font-weight="600" font-size="'+size+'" fill="'+fill+'">'+text+'</text></svg>'
  card.push({input:Buffer.from(svg),left,top})
}
label('PetitMaker     /     四景完整档复测',pad,18,45,accent)
label('1280 × 720      ·      晴天中景      ·      每景交替绘制 6 对      ·      SwiftShader 软件渲染和同步读回',pad,89,30,mint)
for(const [j,title] of ['玩家实机 · 异图参考','R51 · Classic','R32 · 高清','R'+(round-1)+' · 高清','R'+round+' · 高清'].entries())
  label(title,x(j),151,32,j===4?accent:cream)
for(const [i,k] of [...'EFCD'].entries()){
  const t=results[k],base=join(root,'audit-board'+round,k)
  const info=JSON.parse(readFileSync(base+'.json'))
  assert.equal(info.evidence[0].view,'medium')
  const top=208+(h+85)*i
  label(k+'   '+info.name,x(0),top+9,31,accent)
  label('R32   '+t.before.toFixed(2)+' ms',x(2),top+9,28)
  const time='R'+round+'   '+t.after.toFixed(2)+' ms'
  const difference=(t.change>0?'+':'')+t.change.toFixed(2)+'%    ·    '+t.wins+' / 6 对更快'
  if(round===102){
    // Preserve the published layout when regenerating the original R102 board.
    label(time,x(3),top+9,28)
    label(difference,x(4),top+9,28,mint)
  }else{
    label('仅作画面对照',x(3),top+9,28,mint)
    label(time+'    '+difference,x(4),top+9,25,mint)
  }
  for(let j=0;j<5;j++){
    const panel=j===2
      ?sharp(join(root,'history'+round,'R32',k+'-medium-hq.png')).resize(w,h)
      :sharp(base+'.png').extract({left:16+656*(j>2?j-1:j),top:146,width:w,height:h})
    card.push({input:await panel.png().toBuffer(),left:x(j),top:top+60})
  }
}
label('后四列固定存档、相机与时间。耗时变化按 R'+round+' 相对 R32 的中位数计算。R32 海岸使用了替代苔石，R'+round+' 保留存档原模型。',pad,height-62,28,mint)
await sharp({create:{width,height,channels:3,background:'#102723'}}).composite(card).webp({quality:96,effort:5}).toFile(out)
