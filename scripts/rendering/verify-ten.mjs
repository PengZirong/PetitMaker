// Validate the two adjacent review sets even in a portable archive without R16–R41 history.
// node scripts/rendering/verify-ten.mjs 43 [artifacts/visual-regression]
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'

const [arg,root='artifacts/visual-regression']=process.argv.slice(2)
const last=Number(arg)
assert(Number.isInteger(last)&&last>42)
const read=file=>JSON.parse(readFileSync(file+'.json','utf8'))
function same(a,b,keys,label){
  for(const k of keys){
    assert.notEqual(b[k],undefined,label+' missing '+k)
    assert.deepEqual(a[k],b[k],label+' '+k)
  }
}
const match=['map','view','mode','objects','matrix','projection','profile','time','renderer','lite']
let count=0,clips=0,frames=0
const commits=new Set()
for(const key of last>=46?'ABCDEGHFIJKL':'ABCDEGHFIJ'){
  const core='ABCD'.includes(key), outing='IJKL'.includes(key), excursion='KL'.includes(key)
  const folder=core?'field':excursion?'excursion':outing?'outing':'district'
  const views=core?['player','medium',...({B:['house'],D:['shore','surf','pier']}[key]||[])]:
    ['medium','focus','side',...(outing?[]:['probe'])]
  const paths=(name,suffix)=>[last-1,last].map(i=>join(root,(excursion && name==='eight' && i===45?'exploreSpeed':name)+i,suffix))
  for(const view of [...views,'timing']){
    const shot=key+'-'+(view==='timing'?'medium':view)+'-hq'
    const folders=view==='timing'?['eight']:folder==='district'?['district','hd']:[folder]
    let prior
    for(const name of folders){
      const [left,right]=paths(name,shot)
      const a=read(left), b=read(right)
      assert.equal(b.map,key)
      assert.equal(b.mode,'hq')
      assert.equal(b.lite,false)
      assert.equal(b.time,2)
      same(a,b,[...match,'width','height'],right)
      if(prior)same(prior,b,match,right)
      prior=b
      const width=['eight','district'].includes(name)?1280:1920
      for(const file of [left,right]){
        const png=await sharp(file+'.png').metadata()
        assert.deepEqual([png.width,png.height,b.width,b.height],[width,width*9/16,width,width*9/16])
      }
      if(name==='eight'){
        assert.equal(b.times.length,b.paired?6:5)
        if(b.paired){
          const dir=join(root,'paired'+last)
          const old=read(join(dir,'previous',shot)), pair=read(join(dir,key))
          same(a,old,[...match,'width','height','calls','triangles'],left)
          assert.deepEqual(pair.rounds,[last-1,last])
          assert.deepEqual(pair.sha,[old.sha,b.sha])
          assert.deepEqual(pair.series,[old.times,b.times])
          assert.equal(pair.order.length,12)
          for(let i=0;i<6;i++){
            const order=pair.order.slice(i*2,i*2+2)
            assert.deepEqual([...order].sort((a,b)=>a-b),pair.rounds)
            if(i)assert.notEqual(order[0],pair.order[i*2-2])
          }
          for(const [i,row] of pair.series.entries()){
            assert(row.length===6&&row.every(t=>Number.isFinite(t)&&t>0))
            const sorted=[...row].sort((a,b)=>a-b)
            assert.equal(pair.medians[i],(sorted[2]+sorted[3])/2)
          }
        }
        assert(b.times.every(t=>Number.isFinite(t)&&t>0))
        assert(b.firstDrawMs>0)
        same(read(join(root,folder+last,shot)),b,match,right)
      }
      commits.add(b.sha)
      count++
    }
  }
  const movies=core?[key+'-player-hq',key+'-player-hq-wind']:[key+'-focus-hq']
  if(key==='F')movies.push('canal/F-side-hq')
  for(const movie of movies){
    const [left,right]=paths(folder,movie)
    const a=read(left+'-video'),b=read(right+'-video')
    same(a,b,['map','mode','view','width','height','frames','fps','seconds','sweep'],right)
    for(const file of [left,right]){
      const stream=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-count_frames',
        '-show_entries','stream=width,height,nb_read_frames','-of','json',file+'.mp4'])).streams[0]
      assert.deepEqual([stream.width,stream.height,Number(stream.nb_read_frames)],[b.width,b.height,b.frames.length])
    }
    commits.add(b.sha)
    clips++
    frames+=b.frames.length
  }
  console.log(key,views.join(','),movies.length,'videos')
}
const trial=join(root,'verify'+last,'A-medium-hq')
const scene=read(trial), edits=read(trial+'-edits'), transitions=read(trial+'-quality')
assert.match(scene.sha,/^[a-f0-9]{40}$/)
commits.add(scene.sha)
assert.equal(edits.objects,scene.objects)
assert.equal(edits.highQuality,true)
assert.equal(new Set(edits.checks).size,27)
assert.equal(edits.checks.at(-1),'camera unchanged')
assert.equal(read(trial+'-context'),'restored')
assert.deepEqual(transitions.map(t=>t.high),[false,true,false,true,false,true])
for(const [i,t] of transitions.entries()){
  same(t,transitions[i%2],['geometries','textures','programs'],'repeat switch')
}
console.log(edits.checks.length,'editor checks, six stable switches, WebGL restored')
assert.equal(commits.size,1,'Each round must come from one source revision')
console.log({count,clips,frames,sha:[...commits][0]})
