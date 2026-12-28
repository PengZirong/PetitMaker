// Join real editor frames after checking the camera. Player screenshots are
// independent visual references supplied locally and never used by the engine.
import assert from 'node:assert/strict'
import { readFileSync, existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
const [root,current,previous] = process.argv.slice(2)
const old = previous || current
const load = name => JSON.parse(readFileSync(name+'.json','utf8'))
const sheet = [], records = []
const labels = ['A  河谷', 'B  庭院', 'C  密林', 'D  海岸']
const columns = ['玩家实机  ·  异图参考','Classic',...(previous?['R'+previous+'  ·  HQ']:[]),'R'+current+'  ·  HQ']
const w=640,h=360,g=8,p=20,head=64
const width=2*p+(w+g)*columns.length-g
const height=head+(h+g)*4+p-g
const background='#152626'
const headers=columns.map((name,i)=>'<text x="'+(p+i*(w+g))+'" y="42" fill="'+(i===columns.length-1?'#ffce81':'white')+'">'+name+'</text>').join('')
sheet.push({input:Buffer.from('<svg width="'+width+'" height="'+head+'"><g font-family="Noto Sans CJK SC" font-size="26" font-weight="700">'+headers+'</g></svg>'),left:0,top:0})
for(const [row,key] of [...'ABCD'].entries()){
 const frame=(r,mode='hq')=>join(root,'field'+r,key+'-player-'+mode)
 const sources=[join(root,'players',key),frame(16,'classic'),...(previous?[frame(old)]:[]),frame(current)]
 const meta=sources.slice(1).map(load)
 const prime=meta.at(-1)
 for(const m of meta)for(const item of ['map','objects','width','height','time','view','matrix','projection']){
   assert.notEqual(m[item],undefined)
   assert.deepEqual(m[item],prime[item],item+' mismatch in '+key)
 }
 for(const m of meta.slice(1))assert.deepEqual(m.profile,prime.profile)
 const prior=frame(old)+'-video', now=frame(current)+'-video'
 if(existsSync(now+'.json')){
   const clip=load(now),other=load(prior)
   assert.equal(clip.sha,prime.sha)
   assert.equal(clip.frames.length,clip.fps*clip.seconds)
   for(const k of ['fps','seconds','sweep','width','height','frames'])assert.deepEqual(clip[k],other[k])
   console.log(key,clip.frames.length,'matched orbit samples')
 }
 records.push(meta)
 const top=head+row*(h+g)
 for(const [i,name] of sources.entries()){
   const input=await sharp(name+'.png').resize(w,h,{fit:'contain',background}).png().toBuffer()
   sheet.push({input,top,left:p+(w+g)*i})
 }
 // Label the reference column only. All comparison columns are unobstructed.
 const tag='<svg width="126" height="40"><rect width="126" height="40" fill="#152626"/><text x="12" y="29" font-family="Noto Sans CJK SC" font-weight="700" font-size="24" fill="#ffffff">'+labels[row]+'</text></svg>'
 sheet.push({input:Buffer.from(tag),top,left:p})
 console.log(key,meta.map(m=>[m.sha.slice(0,8),m.calls,m.triangles,Math.round(m.p95)]))
}
const board=join(root,'field'+current,'board')
await sharp({create:{width,height,channels:3,background}}).composite(sheet).png().toFile(board+'.png')
writeFileSync(board+'.json',JSON.stringify(records,null,2))
