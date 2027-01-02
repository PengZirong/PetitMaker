// node verify-coast-stop87.mjs <directory containing main/ and followup/>
// The two follow-ups remain separate from the twelve-scene comparison.
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const base=process.argv[2]??'.'
const sha=['bf9a4602f89f4d5c1552e91e83e7203c5c4e3e01','371dedf9f50b8a67626f240506c228695d1d95dd']
const median=xs=>{
  const s=xs.slice().sort((a,b)=>a-b)
  assert(s.length&&s.every(Number.isFinite))
  return (s[Math.floor((s.length-1)/2)]+s[Math.floor(s.length/2)])/2
}
const diff=([a,b])=>100*(b/a-1)
const sum=(xs,key)=>xs.reduce((n,v)=>n+v[key],0)
function timed({ms,submitMs,readMs}){
  assert(ms>0&&submitMs>=0&&readMs>=0&&Math.abs(ms-submitMs-readMs)<1e-6)
}
const batches=[]
let reference
for(const group of ['main','followup']){
  for(const rev of [0,1]){
    const path=join(base,group,'audit-pairs87'+(rev?'-reverse':''))
    const read=name=>JSON.parse(readFileSync(join(path,'D'+name+'.json')))
    const raw=read('')
    const count=group==='followup'?16:rev?12:8
    const first=rev^Number(group==='main')
    const order=n=>Array.from({length:n},(_,j)=>(first+j)%2?[87,86]:[86,87]).flat()
    const metadata=a=>assert.deepEqual([a.key,a.rounds,a.sha],['D',[86,87],sha])
    metadata(raw)
    assert.deepEqual(raw.launch,rev?[87,86]:[86,87])
    assert.deepEqual(raw.order,order(count))
    assert.deepEqual(raw.calls,[36,36])
    assert.deepEqual(raw.triangles,[48933,48933])
    assert.deepEqual(raw.work[0],raw.work[1])
    const {draws,width,height,uploads,textureWrites,identical}=raw.work[0]
    assert.deepEqual([draws,width,height,uploads,textureWrites,identical],[37,1280,720,0,0,true])
    for(const i of [0,1]){
      assert.deepEqual(raw.materials[i].changes,[])
      assert.equal(raw.series[i].length,count)
      assert.equal(raw.intervals[i].length,count)
      raw.series[i].forEach((ms,j)=>timed({ms,...raw.intervals[i][j]}))
    }
    const staticMs=raw.series.map(median)
    assert.deepEqual(staticMs,raw.medians)
    const differences=raw.series[0].map((x,j)=>100*(raw.series[1][j]/x-1))
    const byOrder=[86,87].map(id=>median(differences.filter((_,j)=>raw.order[j*2]===id)))
    const costs=raw.intervals.map(xs=>({
      submit:median(xs.map(x=>x.submitMs)),read:median(xs.map(x=>x.readMs))
    }))
    const batch={group,rev,count,staticMs,delta:diff(staticMs),byOrder,costs,wins:differences.filter(x=>x<0).length}
    assert.deepEqual(raw.comparisons,[{from:86,to:87,changePct:batch.delta,wins:batch.wins}])
    batches.push(batch)
    if(group==='main'&&rev)continue

    const pan=read('-pan'),stop=read('-settle')
    metadata(pan)
    metadata(stop)
    assert.deepEqual(pan.steps,[.25,.25,.25,.25,-.25,-.25,-.25,-.25])
    assert.deepEqual(pan.sequence,order(8))
    assert.deepEqual(stop.settleOrder,order(2))
    const frames=[0,1].map(i=>[...pan.framesByVersion[i],...stop.settle[i]])
    for(const [i,track] of frames.entries()){
      assert.deepEqual(track.map(f=>f.dx),[...pan.steps,0,0])
      for(const [j,f] of track.entries()){
        timed(f)
        assert.match(f.hash,/^[a-f0-9]{64}$/)
        assert.equal(f.calls,frames[0][j].calls)
        for(const key of ['hash','projection','matrix'])assert.deepEqual(f[key],frames[0][j][key])
        assert.equal(f.indexBytes,j===0||j===8?(i?7404:36228):0)
        assert.equal(f.writes,j===0||j===8?(i?2:5):0)
        if(j>=8){
          assert.equal(f.hash,track[7].hash)
          assert.equal(f.triangles,48933)
        }
      }
    }
    const replay=frames.map(xs=>xs.map(({ms,submitMs,readMs,...f})=>f))
    reference??=replay
    assert.deepEqual(replay,reference)
    batch.motion=frames.map(xs=>Object.fromEntries(
      ['ms','submitMs','readMs','writes','indexBytes','triangles'].map(key=>[key,sum(xs,key)])))
    batch.tenFramePct=diff(batch.motion.map(x=>x.ms))
  }
}
console.log(JSON.stringify(batches,null,2))
