// Full-frame four-way supplemental comparison. Requires both Classic captures to match.
import {execFileSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import views from './views.json' with {type:'json'}

const [key,previous,current,root,referenceRoot,dest]=process.argv.slice(2)
assert(Object.hasOwn(views,key) && /^\d+$/.test(previous) && /^\d+$/.test(current) && +current>+previous)
assert(dest.endsWith('.webp')&&!existsSync(dest),'Expected a new .webp file')
const sharp=createRequire(join(process.cwd(),'package.json'))('sharp')
const dirs=[previous,current].flatMap(n=>['classic','hq'].map(mode=>join(root,n+'-'+key+'-'+mode)))
execFileSync(process.execPath,[fileURLToPath(new URL('./check-pair.mjs',import.meta.url)),...dirs],{stdio:'inherit'})
const shots=dirs.map(dir=>JSON.parse(readFileSync(join(dir,'pose.json'))))
for(const [i,shot] of shots.entries()){
  assert.equal(shot.key,key)
  assert.equal(shot.mode,i%2?'hq':'classic')
  assert.equal(shot.sha,shots[i&2].sha)
}
assert.notEqual(shots[0].sha,shots[2].sha)
const {ref,viewport}=views[key]
const refs=JSON.parse(readFileSync(new URL('./projections.json',import.meta.url))).references
const player=readFileSync(join(referenceRoot,refs[ref].file))
assert.equal(createHash('sha256').update(player).digest('hex'),refs[ref].sha256)
const [w,h]=key==='B'?[viewport.width,viewport.height]:[960,540]
const pad=24,header=105,stride=h+65,W=2*w+3*pad,H=header+2*stride+pad
const chunks=[],bg='#112925'
function label(text,left,top,size,color='#f5f4e8'){
  const input=Buffer.from('<svg width="'+(W-left)+'" height="'+(size+14)+'"><text x="0" y="'+(size+1)+'" font-family="Noto Sans CJK SC" font-weight="600" font-size="'+size+'" fill="'+color+'">'+text+'</text></svg>')
  chunks.push({input,left,top})
}
const title={B:'庭院 · 门廊与站位',G:'果园 · 人物尺度','G-wide':'果园 · 双树间距'}[key]
label(title,pad,12,35,'#f9c979')
label('独立补拍   /   同一存档与相机   /   原比例整幅   /   固定白天与水流时钟   /   不计分',pad,62,23,'#c5dec9')
const titles=['玩家实机 · 异图参考 '+ref,'Classic · 两版原图一致','R'+previous+' 高清 · '+shots[1].sha.slice(0,8),'R'+current+' 高清 · '+shots[3].sha.slice(0,8)]
for(const [i,input] of [player,...[0,1,3].map(j=>join(dirs[j],'frame.png'))].entries()){
  const left=pad+(i%2)*(w+pad),top=header+Math.floor(i/2)*stride
  label(titles[i],left,top+8,25)
  const m=await sharp(input).metadata()
  assert.equal(m.width*h,m.height*w)
  const frame=await sharp(input).resize(w,h,{fit:'contain',background:bg}).png().toBuffer()
  chunks.push({left,top:top+53,input:frame})
}
await sharp({create:{width:W,height:H,channels:3,background:bg}}).composite(chunks).webp({quality:96}).toFile(dest)
