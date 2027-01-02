// Reconstruct timings from the individual waits, not the printed percentages.
// A trial may reuse a reference camera but must opt in to a distinct commit.
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

function median(series) {
  const a=[...series].sort((x,y)=>x-y)
  assert(a.length && a.every(x=>Number.isFinite(x)&&x>0))
  return (a[Math.floor(a.length/2)]+a[Math.floor((a.length-1)/2)])/2
}

export function checkPairs(root, n, selection, {count, reverse=false, baseline=n-1, trial, control, trialRef=n-1, folder='isolated', controlFolder, extraWork}={}) {
  assert(Number.isInteger(count)&&count>=4&&count%2===0)
  assert(Number.isSafeInteger(n)&&n>51)
  assert(/^[A-L]+$/.test(selection)&&new Set(selection).size===selection.length)
  // A depth-only trial submits additional geometry. Verify the exact
  // extra work separately from its identical image and source bindings.
  if(extraWork){
    assert(trial && control && trialRef==='check' && folder==='isolated')
    assert.deepEqual(Object.keys(extraWork).sort(),[...selection].sort())
    for(const {calls,triangles} of Object.values(extraWork))
      assert([calls,triangles].every(x=>Number.isSafeInteger(x)&&x>0))
  }
  assert(Number.isInteger(baseline)&&baseline>=51&&baseline<n)
  const adjacent=baseline===n-1
  if(!adjacent)assert(reverse&&!trial&&!control)
  const runs=[baseline,n], directory='audit-pairs'+n
  if(trial){
    assert.match(trial,/^[a-f0-9]{40}$/)
    if(control)assert.match(control,/^[a-f0-9]{40}$/)
    assert(['isolated','compact','sort','mask','faces'].includes(folder))
    // A lighting ablation has no matching older release. Require a
    // second standalone capture from its pinned checkout instead.
    if(trialRef==='check')assert(control && trial!==control)
    else assert(Number.isInteger(trialRef)&&trialRef>=51&&trialRef<n)
  }else assert(!control)
  // An additional isolated change can use the first trial as its baseline.
  // Both versions have independently captured, commit-pinned reference frames.
  if(controlFolder!==undefined)
    assert(trial && trialRef==='check' && folder==='compact' && controlFolder==='isolated')
  const baselineRef=controlFolder?controlFolder+'/check':'audit'+baseline
  const rel=join(trial?folder:'',directory+(reverse?'-reverse':''))
  const read=path=>JSON.parse(readFileSync(join(root,path+'.json')))
  const image=path=>readFileSync(join(root,path+'.png'))
  const results={}
  const total=[0,0,0]
  let wins=0
  for(const [index,key] of [...selection].entries()){
    const path=join(rel,key)
    const pair=read(path)
    const {launch,sha,series,intervals,order,classic}=pair
    assert.deepEqual(pair.key,key)
    assert.deepEqual(pair.rounds,runs)
    assert.deepEqual(launch,reverse?[...runs].reverse():runs)
    assert.equal(series.length,2)
    assert.equal(intervals.length,2)
    const first=reverse&&adjacent?read(join(trial?folder:'',directory,key)):null
    if(first)assert.deepEqual(first.sha,sha)
    const start=first?1-runs.indexOf(first.order[0]):(index+Number(reverse))%2
    assert.deepEqual(order,Array.from({length:count},(_,j)=>[(j+start)%2,1-(j+start)%2].map(k=>runs[k])).flat())
    const fields=['width','height','time','matrix','projection','objects','renderer','lite','calls','triangles']
    const lens=key+'-medium-'
    const stock='audit51/'+lens+'classic'
    const old=read(stock)
    for(const k of fields)assert.deepEqual(old[k],classic[k],path+' Classic '+k)
    assert(image(stock).equals(image(join(rel,'R'+baseline,lens+'classic'))))
    assert.equal(classic.times.length,count)
    assert.equal(classic.median,median(classic.times))
    const bindings=read(path+'-bindings')
    assert.deepEqual(bindings.materials,pair.materials)
    assert.deepEqual(pair.work,bindings.hq.map(h=>h.work))
    const pinned=[]
    for(const [i,r] of runs.entries()){
      const stem=join(rel,'R'+r,lens+'hq')
      const shot=read(stem)
      // Compare each trial with its own standalone capture or pinned historic image.
      const standalone=trial&&i&&trialRef==='check'
      const reference=i===0?baselineRef:standalone?folder+'/check':'audit'+(trial?trialRef:r)
      const master=reference+'/'+lens+'hq'
      const f=read(master)
      if(standalone){
        assert.equal(f.sha,trial)
        const baseline=read(baselineRef+'/'+lens+'hq')
        assert.equal(baseline.sha,control)
        const expected={...baseline}
        if(extraWork){
          expected.calls+=extraWork[key].calls
          expected.triangles+=extraWork[key].triangles
          assert(image(master).equals(image(baselineRef+'/'+lens+'hq')),master+' depth trial changed colour')
        }
        for(const k of [...fields,'profile','map','view','mode','trees'])assert.deepEqual(f[k],expected[k],master+' '+k)
      }
      pinned.push(trial?(i?trial:control??f.sha):f.sha)
      assert.equal(shot.sha,pinned[i])
      for(const k of [...fields,'profile','map','view','mode','trees']){
        assert.deepEqual(shot[k],f[k],stem+' '+k)
      }
      assert.deepEqual([shot.lite,shot.profile.remodel,shot.profile.ultra,shot.width,shot.height,shot.cut.identical],
        [false,false,false,1280,720,true])
      assert(shot.cut.triangles>=shot.triangles)
      assert(image(stem).equals(image(master)),stem+' pixels differ')
      assert.deepEqual(shot.replacements,[])
      assert.deepEqual(bindings.hq[i].bindings,bindings.stockPaint)
      assert.deepEqual(pair.materials[i].changes,[])
      const work=pair.work[i]
      assert.deepEqual([work.identical,work.calls,work.triangles],[true,f.calls,f.triangles])
      assert.deepEqual([pair.calls[i],pair.triangles[i]],[f.calls,f.triangles])
      assert.equal(intervals[i].length,count)
      assert.equal(series[i].length,count)
      for(const [j,{submitMs,readMs}] of intervals[i].entries()){
        assert(submitMs>=0&&readMs>=0&&Math.abs(submitMs+readMs-series[i][j])<1e-6,path+' readback')
      }
    }
    assert.deepEqual(sha,pinned)
    const [before,after]=series.map(median)
    assert.deepEqual([before,after],pair.medians)
    const change=100*(after/before-1)
    const faster=series[1].filter((t,j)=>t<series[0][j]).length
    assert.deepEqual(pair.comparisons,[{from:baseline,to:n,changePct:change,wins:faster}])
    const omit=series[0].map((_,j)=>{
      const [a,b]=series.map(s=>median(s.filter((_,k)=>k!==j)))
      return 100*(b/a-1)
    })
    results[key]={classic:classic.median,before,after,change,wins:faster,range:[Math.min(...omit),Math.max(...omit)]}
    total[0]+=classic.median
    total[1]+=before
    total[2]+=after
    wins+=faster
  }
  return {count,selection,reverse,results,total,change:100*(total[2]/total[1]-1),wins}
}
