// Independent unscored motion replay. Rectangles are [left, top, right, bottom)
// in the archived 1280x720 focus compositions, chosen on the R106 stills.
import {checkNorth} from './check-north107.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import sharp from 'sharp'
import {compare} from './verify-review.mjs'

const times=[2,2.25,2.5,2.75]
const windows={
  H:{upper:[468,244,668,302],upperPool:[500,306,666,382],
    lower:[520,486,738,558],lowerPool:[540,562,735,654],
    upstream:[490,64,560,150],bank:[800,314,934,384]},
  K:{upper:[606,124,838,168],upperPool:[665,171,800,221],
    lower:[526,307,726,366],lowerPool:[511,368,673,441],
    // Keep the original window. A second fall on the north side
    // projects across its top edge. Also test the pool below it.
    upstream:[595,27,713,78],clearPool:[595,41,713,78],bank:[221,200,385,287]},
}
const saves={
  H:"105a5dfb7fcf2efb3ccd071439e38ddc7c73da99217bc825ef7e6c06989d495b",
  K:"14bf9f9cf021931086e8bf8b8512c2af559c549a963b99138978083b2cc9b0df",
}
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const fields=['matrix','projection','angle','fov','objects','trees','inventory','profile','renderer','replacements']

export async function verifyWake107(root,versions){
  const load=file=>readFileSync(join(root,file))
  assert.equal(versions[0],'65ec5088b0d6633f06865c7b2df732f9ad9ef78b')
  assert.match(versions[1],/^[a-f0-9]{40}$/)
  assert.notEqual(versions[0],versions[1])
  const results={}
  for(const [map,boxes] of Object.entries(windows)){
    const stem=map+'-focus-hq'
    const anchor=JSON.parse(load('audit106/'+stem+'.json'))
    assert.deepEqual([anchor.sha,anchor.map,anchor.view,anchor.mode],[versions[0],map,'focus','hq'])
    assert.deepEqual([anchor.profile.environment,anchor.profile.falls,anchor.profile.waves,
      anchor.profile.water,anchor.inventory.strict,anchor.inventory.strictNormals],['day',true,true,true,true,true])
    const frames=[],intervals=[]
    results[map]={boxes,save:hash(load('twelve/'+map+'.json')),frames,intervals}
    assert.equal(results[map].save,saves[map],map+" save")
    if(map==='K'){
      const north=checkNorth(JSON.parse(load('twelve/K.json')),anchor)
      assert(north.ok,'K north outlet projection')
      results[map].north=north
    }
    const seen=[new Set(),new Set()]
    let prev,prevResidual
    for(const time of times){
      const sources=[]
      const pair=[]
      for(const [i,n] of [106,107].entries()){
        const path='trials107/probes/wake/'+n+'/'+time+'/'+stem
        const json=load(path+'.json'),m=JSON.parse(json),png=load(path+'.png')
        assert.deepEqual([m.sha,m.map,m.view,m.mode,m.lite,m.width,m.height,m.motion,m.time],
          [versions[i],map,'focus','hq',false,1280,720,true,time],path)
        for(const field of fields){
          assert.notEqual(m[field],undefined,path+' '+field)
          assert.deepEqual(m[field],anchor[field],path+' '+field)
        }
        assert(m.calls>0 && m.triangles>0)
        assert.equal((await sharp(png).metadata()).format,'png')
        const {info,data}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true})
        assert.deepEqual([info.width,info.height,info.channels],[1280,720,3],path)
        const rgb=hash(data)
        assert(!seen[i].has(rgb),path+" repeated frame")
        seen[i].add(rgb)
        sources.push({path,png:hash(png),json:hash(json),calls:m.calls,triangles:m.triangles})
        pair.push(data)
      }
      for(const field of ['calls','triangles'])assert.equal(sources[0][field],sources[1][field],stem+' '+time+' '+field)
      const diff=Object.fromEntries(Object.entries(boxes).map(([key,box])=>[key,compare(pair,box)]))
      assert.equal(diff.bank.changed,0,stem+' '+time+' bank')
      if(map==='K'){
        assert.equal(diff.clearPool.changed,0,stem+' '+time+' clear pool')
        assert.equal(diff.upstream.large,0,stem+' '+time+' unexpected upstream contrast')
      }else assert.equal(diff.upstream.changed,0,stem+' '+time+' upstream')
      frames.push({time,sources,whole:compare(pair),diff})
      // Keep signed RGB deltas. Comparing them across a time step cancels
      // shared motion and any constant, additive colour offset.
      const residual=new Int16Array(pair[0].length)
      for(let p=0;p<residual.length;p++)residual[p]=pair[1][p]-pair[0][p]
      if(prev){
        const regions={}
        for(const key of ['upper','upperPool','lower','lowerPool']){
          const box=boxes[key]
          const motion=pair.map((rgb,i)=>compare([prev[i],rgb],box).meanAbsLuma)
          const delta=compare([prevResidual,residual],box)
          assert(motion.every(x=>x>0)&&delta.large>0,stem+' '+time+' no distinct motion in '+key)
          regions[key]={motion,residualMeanAbsLuma:delta.meanAbsLuma,residualLarge:delta.large}
        }
        intervals.push({from:frames.at(-2).time,to:time,regions})
      }
      prev=pair
      prevResidual=residual
    }
  }
  return {versions,times,results}
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const [root,sha]=process.argv.slice(2)
  console.log(JSON.stringify(await verifyWake107(root,['65ec5088b0d6633f06865c7b2df732f9ad9ef78b',sha]),null,2))
}

// A separate experiment on the wake-only checkout reverted the curtain
// fragment code, leaving the moving pool and spray intact.
export async function verifyCurtain107(root,wake){
  const read=p=>readFileSync(join(root,p))
  assert.equal(hash(read('patches/wake.patch')),'9af6b06b1fc53768abf1b3ccc1c1e9c1b8deda99219b41bcd11519c5096e6e59')
  assert.equal(hash(read('patches/curtain-off.patch')),'87b145f565b91c6171250865224b3a0655b2225a4b8b03a9a8c5b67a1346a965')
  const rows=[]
  for(const {time,sources,diff} of wake.results.K.frames){
    const paths=[...sources.map(x=>x.path),'curtain-off/'+time+'/K-focus-hq']
    const metadata=paths.map(path=>JSON.parse(read(path+'.json')))
    assert.equal(metadata[2].sha,'2b89b7a8d5084c11d2fa6373f4bc0b594ee65927')
    for(const field of [...fields,'mode','width','height','map','view','time','motion','calls','triangles'])
      assert.deepEqual(metadata[2][field],metadata[0][field],field)
    const [base,release,off]=await Promise.all(paths.map(p=>sharp(read(p+'.png')).removeAlpha().raw().toBuffer()))
    assert.equal(off.length,1280*720*3)
    const {upstream,lowerPool,lower}=wake.results.K.boxes
    const north=compare([base,off],upstream)
    const channel=compare([release,off],lowerPool)
    assert.equal(north.changed,0)
    assert.equal(channel.changed,0)
    assert(diff.upstream.changed>0 && diff.lowerPool.large>0 && compare([release,off],lower).large>0)
    rows.push({time,north,channel,curtain:compare([release,off],lower),image:hash(read(paths[2]+'.png'))})
  }
  return rows
}
