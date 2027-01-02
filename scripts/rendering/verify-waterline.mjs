// Extra fixed tracks for details outside the three standard orbits.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const [arg='50',root='artifacts/visual-regression']=process.argv.slice(2)
const end=Number(arg)
assert(Number.isInteger(end)&&end>=47)
const read=p=>JSON.parse(readFileSync(p+'.json','utf8'))
for(const [key,view] of Object.entries({K:'side',L:'medium',D:'pier'})){
  let prior
  const shot=key+'-'+view+'-hq'
  for(let n=47;n<=end;n++){
    const base=join(root,'waterline'+n,shot)
    const still=read(base),track=read(base+'-video')
    const ref=read(join(root,(key==='D'?'field':'excursion')+n,shot))
    assert.equal(track.sha,still.sha)
    for(const k of ['map','view','mode','profile','time','objects','matrix','projection','renderer','lite'])
      assert.deepEqual(still[k],ref[k],base+' '+k)
    assert.deepEqual([track.map,track.view,track.mode,track.fps,track.seconds,track.sweep],[key,view,'hq',4,2,0])
    if(prior)assert.deepEqual(track.frames,prior)
    prior=track.frames
    assert.equal(prior.length,8)
    for(const [i,frame] of prior.entries()){
      assert.equal(frame.t,i/4)
      for(const [a,b] of [['pose','matrix'],['projection','projection']]){
        assert.equal(frame[a].length,16)
        assert(frame[a].every((v,j)=>Math.abs(v-ref[b][j])<1e-6),base+' '+a)
      }
    }
    const stream=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-count_frames',
      '-show_entries','stream=width,height,nb_read_frames','-of','json',base+'.mp4'])).streams[0]
    assert.deepEqual([stream.width,stream.height,Number(stream.nb_read_frames)],[768,432,8])
    console.log(n,shot,track.sha.slice(0,8),prior.length,'frames')
  }
}
