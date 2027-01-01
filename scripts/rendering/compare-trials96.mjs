// Independent trial boards. The right column is the actual image returned
// by the timed candidate, not a synthetic reconstruction of its geometry.
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {compactTrial,withoutClusters} from './verify-trials96.mjs'

const [root,study,destination]=process.argv.slice(2)
assert(['isolated','compact'].includes(study))
const compact=study==='compact'
const data=compact?compactTrial(root).timing:withoutClusters(root)
const title=compact?'地形顶点复用':'撤回树冠受光'
const bg='#112925',muted='#adc9be',gold='#ffe3a4'
const panels=[]
function label(text,left,top,size,fill=muted){
  const input=Buffer.from(`<svg width="534" height="44" xmlns="http://www.w3.org/2000/svg"><text x="0" y="30" font-size="${size}" font-family="Noto Sans CJK SC" fill="${fill}">${text}</text></svg>`)
  panels.push({input,left,top})
}
const x=i=>16+i*548
const names=['河谷','庭院','密林','海岸','阶地住宅','大型街区','果园步道','池畔聚落','林间营地','花市广场','溪谷栈桥','海滨花街']
for(const [i,text] of ['玩家实机 · 异图','Classic · 原版','R95 · 高清',title+' · 单项试验'].entries())label(text,x(i),8,25,i===3?gold:muted)
for(const [row,key] of [...data.selection].entries()){
  const y=56+row*358
  const r=data.results[key]
  const scene=JSON.parse(readFileSync(join(root,existsSync(join(root,'audit-board96',key+'.json'))?'audit-board96':'audit-board95',key+'.json')))
  const {ref,view}=scene.evidence[0]
  assert.equal(view,'medium')
  label(key+'  '+names[key.charCodeAt(0)-65]+'  /  '+(ref==='A'?'P1':ref==='D'?'P11':ref),x(0),y,23,gold)
  label('同存档、同机位、同一时刻  /  6 对',x(1),y,22)
  label('中位耗时  '+r.before.toFixed(2)+' ms',x(2),y,22)
  label(r.after.toFixed(2)+' ms    '+(r.change>0?'+':'')+r.change.toFixed(2)+'%    '+r.wins+'/6 对更快',x(3),y,22,gold)
  const timed=join(root,study,'audit-pairs96')
  const paths=[join(root,ref.length>1?'extra-refs':'players',ref+'.png'),join(root,'audit51',key+'-medium-classic.png'),
    ...[95,96].map(n=>join(timed,'R'+n,key+'-medium-hq.png'))]
  for(const [i,p] of paths.entries()){
    const input=await sharp(p).resize(528,297,{fit:i?'fill':'contain',background:bg}).png().toBuffer()
    panels.push({input,left:x(i),top:y+42})
  }
}
await sharp({create:{width:2204,height:1490,channels:3,background:bg}}).composite(panels).webp({quality:93}).toFile(destination)
