// The accepted baseline predates the withdrawn R112 trial. Keep these
// three-way diagnostics separate from the two-way, twelve-save series.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'

const commits=['395f01bad1add08b7d3bb15130c0c59308081569','bb7144ab5f403aa5d39fd552b2fb0c06b170cd5d','c2bb7162a7b6dfac6afe31ab8af3add008833582']
const labels=[111,'intermediate',113]
const fields=['width','height','time','matrix','projection','objects','renderer','lite']
function median(a){
  assert(a.length===6&&a.every(v=>Number.isFinite(v)&&v>0))
  const sorted=[...a].sort((x,y)=>x-y)
  return (sorted[2]+sorted[3])/2
}
export function checkComponents113(root){
  const read=p=>JSON.parse(readFileSync(join(root,p+'.json')))
  const image=p=>readFileSync(join(root,p+'.png'))
  const dir='audit-pairs113-components-reverse/'
  const results={}
  for(const key of 'CGI'){
    const prefix=dir+key
    const run=read(prefix)
    const binding=read(prefix+'-bindings')
    assert.equal(run.key,key)
    assert.deepEqual(run.rounds,labels)
    assert.deepEqual(run.launch,[...labels].reverse())
    assert.deepEqual(run.sha,commits)
    assert.equal(run.order.length,18)
    const orders=new Set()
    for(let i=0;i<18;i+=3){
      const row=run.order.slice(i,i+3).map(n=>labels.indexOf(n))
      orders.add(row.join(''))
      assert.deepEqual(row.sort(),[0,1,2])
    }
    assert.equal(orders.size,6)
    const lens=key+'-medium-'
    const original='audit51/'+lens+'classic'
    const stock=read(original)
    for(const k of [...fields,'calls','triangles'])assert.deepEqual(run.classic[k],stock[k])
    assert(image(dir+'R111/'+lens+'classic').equals(image(original)))
    assert.equal(run.classic.median,median(run.classic.times))
    assert.deepEqual(binding.materials,run.materials)
    assert.deepEqual(run.work,binding.hq.map(x=>x.work))
    const ref='audit111/'+lens+'hq'
    const accepted=read(ref)
    assert(image('initial/cost/'+lens+'hq').equals(image(ref)),key+' isolated shader changed pixels')
    for(const [i,label] of labels.entries()){
      const stem=dir+'R'+label+'/'+lens+'hq'
      const control=['audit111','initial/cost','audit113'][i]+'/'+lens+'hq'
      const frame=read(stem)
      const master=read(control)
      assert.equal(frame.sha,commits[i])
      assert.equal(master.sha,commits[i])
      for(const k of [...fields,'map','view','mode','profile','trees','triangles','calls']){
        assert.deepEqual(frame[k],master[k],stem+' '+k)
        assert.deepEqual(frame[k],accepted[k],stem+' vs accepted '+k)
      }
      assert.deepEqual([frame.lite,frame.profile.remodel,frame.profile.ultra,frame.width,frame.height,frame.cut.identical],
        [false,false,false,1280,720,true])
      assert(image(stem).equals(image(control)),stem+' pixels')
      assert.deepEqual(frame.replacements,[])
      assert.deepEqual(binding.hq[i].bindings,binding.stockPaint)
      assert.equal(run.materials[i].round,label)
      assert.deepEqual(run.materials[i].changes,[])
      const work=run.work[i]
      assert.deepEqual([work.identical,work.calls,work.triangles],[true,frame.calls,frame.triangles])
      assert.deepEqual([run.calls[i],run.triangles[i]],[frame.calls,frame.triangles])
      assert.equal(run.intervals[i].length,6)
      for(const [j,{submitMs,readMs}] of run.intervals[i].entries()){
        assert(submitMs>=0&&readMs>=0&&Math.abs(submitMs+readMs-run.series[i][j])<1e-6)
      }
    }
    assert.equal(run.series.length,3)
    const medians=run.series.map(median)
    assert.deepEqual(run.medians,medians)
    function compare(a,b){
      return {from:labels[a],to:labels[b],changePct:100*(medians[b]/medians[a]-1),
        wins:run.series[b].filter((t,j)=>t<run.series[a][j]).length}
    }
    assert.deepEqual(run.comparisons,[compare(0,1),compare(1,2)])
    results[key]={medians,isolated:compare(0,1),contact:compare(1,2),combined:compare(0,2)}
  }
  return {commits,count:6,results}
}
