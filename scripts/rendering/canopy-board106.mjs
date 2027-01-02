// Use the same player panels as the blind review and pixel-exact crops of
// the original frames. The player views show a different map.
import {join} from 'node:path'
import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const [root,current,out,flag]=process.argv.slice(2)
assert(!flag||flag==='--trials')
const trials=flag==='--trials'
assert(out.endsWith('.png')&&!existsSync(out))
const width=448,height=252,gap=16,W=4*(width+gap)+gap,H=1192
const parts=[],proof=[],gold='#ffd58f',mint='#abd4c7'
const x=i=>gap+i*(width+gap)
function text(msg,left,top,size,fill='#fcf6e8'){
  const input=Buffer.from('<svg width="'+(W-left)+'" height="'+(size+20)+'"><text x="0" y="'+(size+1)+
    '" font-size="'+size+'" font-family="Noto Sans CJK SC" font-weight="600" fill="'+fill+'">'+msg+'</text></svg>')
  parts.push({input,left,top})
}
const labels=trials
  ? ['R105   /   高清','全场云影   /   未采用','全树冠补光   /   未采用','R106   /   树冠侧光']
  : ['玩家实机   /   异图参考','R51   /   Classic','R105   /   高清','R106   /   高清']
const rows=[
  ['C','密林','medium',370,154],['G','果园步道','medium',356,353],
  trials?['J','花市广场','focus',374,390]:['I','林间营地','medium',24,64]
]
text('PetitMaker   /   '+(trials?'三种光照方案与花市铺装':'树冠侧光与叶层阴影'),gap,18,35,gold)
text(trials
  ? 'R106     ·     四列使用同一存档、同一机位和时刻。中间两列仅供试验，花市一行观察路口是否保持原貌。'
  : 'R106     ·     后三列是同一存档、同一机位的原尺寸局部，裁切自 1280 × 720 实拍。第一列保留玩家原构图。',gap,77,21,mint)
for(const [i,t] of labels.entries())text(t,x(i),127,24,i===3?gold:undefined)
for(const [i,[key,name,view,left,top]] of rows.entries()){
  const y=179+i*321
  if(trials)text(key+'   '+name,x(0),y,23,gold)
  else{
    const file=join(root,'audit-board106',key)
    const {evidence}=JSON.parse(readFileSync(file+'.json'))
    const row=evidence.findIndex(r=>r.view===view)
    assert(row>=0)
    text(key+'   '+name+'     /     '+(evidence[row].ref),x(0),y,23,gold)
    const panel=await sharp(file+'.png').extract({left:16,top:146+416*row,width:640,height:360}).resize(width,height).png().toBuffer()
    parts.push({input:panel,left:x(0),top:y+43})
  }
  let first
  for(const [j,n] of (trials?[105,'cloud','flank',106]:[51,105,106]).entries()){
    const folder=typeof n==='number'?'audit'+n:n+'/check'
    const stem=join(root,folder,key+'-'+view+(n===51?'-classic':'-hq'))
    const shot=JSON.parse(readFileSync(stem+'.json'))
    if(n===106)assert.equal(shot.sha,current)
    if(n===105)assert.equal(shot.sha,'2dfa4b5ce14febcbb2ab5efce91c6ed67562ee95')
    if(n==='cloud')assert.equal(shot.sha,'7441b9a2a75f363a67ed4da85c13375cfd7c6a3e')
    if(n==='flank')assert.equal(shot.sha,'d02964dcf2d60339b481d05b2c6bd945ad53fea4')
    first??=shot
    for(const field of ['time','map','matrix','projection','width','height'])assert.deepEqual(shot[field],first[field])
    const crop=await sharp(stem+'.png').extract({left,top,width,height}).removeAlpha().raw().toBuffer()
    const part={input:crop,raw:{width,height,channels:3},left:x(trials?j:j+1),top:y+43}
    proof.push(part)
    parts.push(part)
  }
  const a=proof.at(trials?-4:-2).input,b=proof.at(-1).input
  let changed=0,delta=0,peak=0
  for(let i=0;i<a.length;i+=3){
    const d=Math.max(...[0,1,2].map(c=>Math.abs(a[i+c]-b[i+c])))
    if(d>0)changed++
    delta+=d
    peak=Math.max(d,peak)
  }
  const mean=(delta/(width*height)).toFixed(2)
  console.log(JSON.stringify({key,view,left,top,width,height,changed,peak,mean}))
  text('取景起点  ('+left+', '+top+')       R105 → R106   变化像素  '+changed+
    '      平均差  '+mean+'      最大差  '+peak,x(1),y,21,mint)
}
text('每格 448 × 252 像素。逐像素取 RGB 三通道绝对差的最大值，再对整个窗口统计。差值仅表示变化幅度。',gap,1148,19,mint)
await sharp({create:{width:W,height:H,channels:3,background:'#102723'}}).composite(parts).png().toFile(out)
for(const {input,left,top} of proof){
  const pixels=await sharp(out).extract({left,top,width,height}).removeAlpha().raw().toBuffer()
  assert(pixels.equals(input))
}
console.log(proof.length,'original crops checked')
