// Repackage the existing matched frames. The upper row is always static.
// Run after audit-board, with ffmpeg and ffprobe on PATH.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawn, execFileSync } from 'node:child_process'
import sharp from 'sharp'

const n=Number(process.argv[2]), keys=process.argv[3]||'ABCDEFGHIJKL'
assert(Number.isInteger(n)&&n>=83&&/^[A-L]+$/.test(keys))
const root=process.env.REVIEW_ROOT||'artifacts/visual-regression'
const target=process.argv[4]||'artifacts/PetitMaker-R'+n+'-reel.mp4'
const read=f=>JSON.parse(readFileSync(f+'.json'))
const W=1920,H=1080,w=832,h=468,background='#102723'
const encoder=spawn('ffmpeg',['-v','error','-n','-f','rawvideo','-pixel_format','rgb24','-video_size',W+'x'+H,
  '-framerate','4','-i','pipe:0','-an','-c:v','libx264','-threads','2','-preset','veryfast','-crf','16',
  '-pix_fmt','yuv420p','-movflags','+faststart',target],{stdio:['pipe','ignore','inherit']})
const done=once(encoder,'exit')
const pipe=async buffer=>{if(!encoder.stdin.write(buffer))await once(encoder.stdin,'drain')}
const arg={raw:{width:W,height:H,channels:3}}
const text=(title,left,top,size=24,fill='#ebfff1')=>({left,top,input:Buffer.from(
  '<svg width="'+(W-left)+'" height="44"><text x="0" y="'+(size+1)+'" font-family="Noto Sans CJK SC" font-size="'+size+'" font-weight="600" fill="'+fill+'">'+title+'</text></svg>')})
const still=async(path,left,top,fit='fill')=>({left,top,input:await sharp(path+'.png')
  .resize(w,h,{fit,background}).removeAlpha().raw().toBuffer(),raw:{width:w,height:h,channels:3}})
const decode=path=>execFileSync('ffmpeg',['-v','error','-threads','1','-i',path+'.mp4','-f','rawvideo','-pix_fmt','rgb24','pipe:1'],{maxBuffer:10*1024*1024})
try{
 for(const key of keys){
  const board=read(join(root,'audit-board'+n,key))
  assert.equal(board.key,key)
  const versions=[n-1,n]
  for(const i of [1,0]){
   const {ref,view}=board.evidence[i]
   const stem=key+'-'+view+'-'
   const source=(v,mode)=>join(root,'audit'+v,stem+mode)
   const pair=versions.map(v=>source(v,'hq'))
   const shots=[source(51,'classic'),...pair].map(read)
   for(const s of shots.slice(1))for(const k of ['time','projection','matrix']){
     assert.notEqual(s[k],undefined)
     assert.deepEqual(s[k],shots[0][k])
   }
   const items=[text(key+'   '+board.name,96,6,28,'#ffd592'),
    text(i?(view==='player'?'玩家构图   /   同机位静帧':'近景   /   同机位静帧'):'中景   /   下排同步转镜   ·   4 帧每秒',400,10,22),
    text('PetitMaker     R'+n,1600,10,21,'#bfded3'),
    text('玩家实机   /   其他存档',96,48),text('Classic   /   R51 原版静帧',992,48),
    await still(join(root,ref.length===1?'players':'extra-refs',ref),96,84,'contain'),
    await still(source(51,'classic'),992,84),
    text('R'+(n-1)+'   /   高清',96,560),text('R'+n+'   /   高清',992,560,24,'#ffd592')]
   if(i){
     items.push(await still(pair[0],96,596),await still(pair[1],992,596))
     const frame=await sharp({create:{width:W,height:H,channels:3,background}}).composite(items).removeAlpha().raw().toBuffer()
     for(let j=0;j<10;j++)await pipe(frame)
   }else{
     const info=pair.map(p=>read(p+'-video'))
     for(const d of info)assert.deepEqual([d.width,d.height,d.fps,d.frames.length],[768,432,4,8])
     assert.deepEqual(info[0].frames,info[1].frames)
     const canvas=await sharp({create:{width:W,height:H,channels:3,background}}).composite(items).removeAlpha().raw().toBuffer()
     const raw={width:768,height:432,channels:3},size=768*432*3
     const clips=pair.map(decode)
     for(const c of clips)assert.equal(c.length,size*8)
     for(let j=0;j<8;j++){
       const row=await Promise.all(clips.map(async(c,k)=>({left:k?992:96,top:596,raw:{...raw,width:w,height:h},
         input:await sharp(c.subarray(j*size,(j+1)*size),{raw}).resize(w,h).raw().toBuffer()})))
       await pipe(await sharp(canvas,arg).composite(row).removeAlpha().raw().toBuffer())
     }
   }
  }
  console.log(key,board.name)
 }
}finally{encoder.stdin.end()}
assert.equal((await done)[0],0)
const data=JSON.parse(execFileSync('ffprobe',['-v','error','-count_frames','-show_entries','stream=width,height,nb_read_frames,duration','-of','json',target]))
assert.equal(data.streams.length,1)
const s=data.streams[0]
assert.deepEqual([s.width,s.height,+s.nb_read_frames,+s.duration],[W,H,keys.length*18,keys.length*4.5])
console.log(target,s)
