// Independent unscored motion replay. Rectangles are [left, top, right, bottom)
// in the archived 1280x720 focus compositions. Keep the R107 windows
// and add a strip straddling the top of lowerPool (-20 to +24 rows)
// to include detached foam just below the impact. These boxes overlap.
// Highlights include all bright material, not a segmentation of foam.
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
    lowerFringe:[540,542,735,586],upstream:[490,64,560,150],bank:[800,314,934,384]},
  K:{upper:[606,124,838,168],upperPool:[665,171,800,221],
    lower:[526,307,726,366],lowerPool:[511,368,673,441],
    // Keep the original window. A second fall on the north side
    // projects across its top edge. Also test the pool below it.
    lowerFringe:[511,348,673,392],upstream:[595,27,713,78],clearPool:[595,41,713,78],bank:[221,200,385,287]},
}
const saves={
  H:"105a5dfb7fcf2efb3ccd071439e38ddc7c73da99217bc825ef7e6c06989d495b",
  K:"14bf9f9cf021931086e8bf8b8512c2af559c549a963b99138978083b2cc9b0df",
}
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const fields=['matrix','projection','angle','fov','objects','trees','inventory','profile','renderer','replacements']

// Use integer coefficients so a neutral pixel at exactly 220 counts.
// A second vertical run needs at least one darker pixel between runs.
// These counts describe the projected image, not the number of waves.
const cutoff=220
function highlights(rgb,[x,y,r,d]){
  let brightPixels=0,brightRuns=0,multiRunColumns=0
  for(let i=x;i<r;i++){
    let lit=false,runs=0
    for(let j=y;j<d;j++){
      const p=(1280*j+i)*3
      const next=2126*rgb[p]+7152*rgb[p+1]+722*rgb[p+2]>=10000*cutoff
      if(next){
        brightPixels++
        if(!lit)runs++
      }
      lit=next
    }
    brightRuns+=runs
    if(runs>=2)multiRunColumns++
  }
  return {brightPixels,brightRuns,multiRunColumns}
}

export async function verifyWater108(root,versions){
  const load=file=>readFileSync(join(root,file))
  assert.equal(versions.length,2)
  for(const sha of versions)assert.match(sha,/^[a-f0-9]{40}$/)
  assert.notEqual(versions[0],versions[1])
  const results={}
  for(const [map,boxes] of Object.entries(windows)){
    const stem=map+'-focus-hq'
    const anchor=JSON.parse(load('audit107/'+stem+'.json'))
    assert.deepEqual([anchor.sha,anchor.map,anchor.view,anchor.mode],[versions[0],map,'focus','hq'])
    assert.deepEqual([anchor.width,anchor.height,anchor.lite],[1280,720,false])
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
      for(const [i,n] of [107,108].entries()){
        const path='trials108/probes/wake/'+n+'/'+time+'/'+stem
        const json=load(path+'.json'),m=JSON.parse(json),png=load(path+'.png')
        assert.deepEqual([m.sha,m.map,m.view,m.mode,m.lite,m.width,m.height,m.motion,m.time],
          [versions[i],map,'focus','hq',false,1280,720,true,time],path)
        for(const field of fields){
          assert.notEqual(m[field],undefined,path+' '+field)
          assert.deepEqual(m[field],anchor[field],path+' '+field)
        }
        const counts={calls:m.calls,triangles:m.triangles,
          geometries:m.memory.geometries,textures:m.memory.textures}
        for(const [key,value] of Object.entries(counts)){
          assert(Number.isSafeInteger(value)&&value>0,path+' '+key)
        }
        assert.equal((await sharp(png).metadata()).format,'png')
        const {info,data}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true})
        assert.deepEqual([info.width,info.height,info.channels],[1280,720,3],path)
        const rgb=hash(data)
        assert(!seen[i].has(rgb),path+" repeated frame")
        seen[i].add(rgb)
        sources.push({path,png:hash(png),json:hash(json),...counts})
        pair.push(data)
      }
      for(const field of ['calls','triangles','geometries','textures']){
        assert.equal(sources[0][field],sources[1][field],stem+' '+time+' '+field)
      }
      const diff=Object.fromEntries(Object.entries(boxes).map(([key,box])=>[key,compare(pair,box)]))
      assert.equal(diff.bank.changed,0,stem+' '+time+' bank')
      assert.equal(diff.upstream.changed,0,stem+' '+time+' upstream')
      if(map==='K')assert.equal(diff.clearPool.changed,0,stem+' '+time+' clear pool')
      const counts=Object.fromEntries(Object.entries(boxes).map(([key,box])=>
        [key,pair.map(rgb=>highlights(rgb,box))]))
      frames.push({time,sources,whole:compare(pair),diff,highlights:counts})
      // Keep signed RGB deltas. Comparing them across a time step cancels
      // shared motion and any constant, additive colour offset.
      const residual=new Int16Array(pair[0].length)
      for(let p=0;p<residual.length;p++)residual[p]=pair[1][p]-pair[0][p]
      if(prev){
        const regions={}
        for(const [key,box] of Object.entries(boxes)){
          const motion=pair.map((rgb,i)=>compare([prev[i],rgb],box).meanAbsLuma)
          const delta=compare([prevResidual,residual],box)
          if(['upper','upperPool','lower','lowerPool'].includes(key)){
            assert(motion.every(x=>x>0),stem+' '+time+' no motion in '+key)
          }
          regions[key]={motion,residualMeanAbsLuma:delta.meanAbsLuma,residualLarge:delta.large}
        }
        intervals.push({from:frames.at(-2).time,to:time,regions})
      }
      prev=pair
      prevResidual=residual
    }
    // Count repeated screen positions separately at each timestamp.
    const totals={}
    for(const key of Object.keys(boxes)){
      totals[key]=[0,1].map(i=>{
        const rows=frames.map(f=>f.highlights[key][i])
        return Object.fromEntries(Object.keys(rows[0]).map(name=>
          [name,rows.reduce((sum,row)=>sum+row[name],0)]))
      })
    }
    results[map].highlightTotals=totals
  }
  return {versions,times,cutoff,results}
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const [root,sha,prior='b50bfb0b4511160308c1f7abbfb28e36df0bdffe']=process.argv.slice(2)
  console.log(JSON.stringify(await verifyWater108(root,[prior,sha]),null,2))
}
