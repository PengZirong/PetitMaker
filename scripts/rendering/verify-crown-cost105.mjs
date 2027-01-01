// These are isolated diagnostic omissions. They change overdraw, so the
// marginal time saved by each omission must not be added to the others.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {baseline32} from './verify-history102.mjs'

const groups=['full','land','trees','otherModels','roads','contacts']
const median=values=>{
  const a=values.slice().sort((a,b)=>a-b)
  assert(a.length===6 && a.every(v=>Number.isFinite(v)&&v>0))
  return (a[2]+a[3])/2
}

export function summarizePasses(rows,frame) {
  assert.equal(rows.length,36)
  const byName=Object.fromEntries(groups.map(k=>[k,[]]))
  for(const [i,row] of rows.entries()) {
    const j=Math.floor(i/6)
    assert.equal(row.round,j)
    assert.equal(row.omit,groups[(j+[0,1,5,2,4,3][i%6])%6])
    const full=row.omit==='full'
    assert(Number.isInteger(row.skipped)&&row.skipped>=0&&row.skipped<frame.calls)
    assert.equal(row.skipped===0,full)
    assert.equal(row.calls+row.skipped,frame.calls)
    assert(Number.isInteger(row.triangles)&&row.triangles>0&&row.triangles<=frame.triangles)
    if(full)assert.equal(row.triangles,frame.triangles)
    byName[row.omit].push(row)
  }
  const medians={},omissions={}
  for(const [k,samples] of Object.entries(byName)) {
    medians[k]=median(samples.map(s=>s.ms))
    assert.equal(new Set(samples.map(s=>s.skipped)).size,1)
    if(k!=='full')omissions[k]={draws:samples[0].skipped,ms:medians.full-medians[k],
      percent:100*(1-medians[k]/medians.full)}
  }
  return {medians,omissions}
}

export function verifyCrownCost105(root,before) {
  const output={}
  const read=path=>JSON.parse(readFileSync(join(root,path+'.json')))
  const image=path=>createHash('sha256').update(readFileSync(join(root,path+'.png'))).digest('hex')
  const source='audit104/C-medium-hq'
  const original=read(source)
  for(const name of ['32','104','104solo']) {
    const base='cost/'+name+'/C-medium-hq'
    const frame=read(base)
    const probe=read(base+'-groups')
    const rev=name==='32'?baseline32:before
    assert.deepEqual([probe.map,probe.view,probe.sha,frame.sha],['C','medium',rev,rev])
    assert.deepEqual(frame.replacements,[])
    const reference=name==='32'?'history105/R32/C-medium-hq':source
    const known=read(reference)
    for(const k of ['map','view','mode','width','height','matrix','projection','objects','lite','renderer','time'])
      assert.deepEqual(frame[k],original[k],name+' '+k)
    for(const k of ['profile','trees','calls','triangles','sha'])assert.deepEqual(frame[k],known[k],name+' '+k)
    assert.equal(image(base),image(reference),name)
    const stats=summarizePasses(probe.rows,frame)
    assert.deepEqual(stats.medians,probe.medians)
    output[name]={...stats,sha:rev,frame:image(base),concurrentInventory:name==='104'}
  }
  return output
}

// Isolate last round's two changes, using all six rendering orders. These
// four views have matching pixels throughout, even where a road is present.
export function verifyComponents(root,before) {
  const files=name=>readFileSync(join(root,name))
  const json=name=>JSON.parse(files(name+'.json'))
  const refs=['813835ff2af1143c284258e003f675976bc7daef','4c2852950419a6507863ed31c542cb7590ba6d77',before]
  assert.equal(createHash('sha256').update(files('patches/solar.patch')).digest('hex'),
    '42c8bc90db584662a647de7d6f37532505f68ee7474f77c1b7d865a5393a29d0')
  const triples=[[0,1,2],[2,1,0],[1,2,0],[0,2,1],[2,0,1],[1,0,2]]
  const output={}
  // The third client exited during district loading. Two fresh paired
  // runs compare the adjacent commits, each with its own solar baseline.
  // R103/R104 in the two subdirectories are slots. Verify the actual SHA.
  for(const [key,j,part] of [['A',0],['E',1],['C',0],['F',0,'solar'],['F',0,'porch']]){
    const path=part?'components/'+part+'/audit-pairs104/':'components/audit-pairs104-components/'
    const expected=part?[[0,1],[1,0],[0,1],[1,0],[0,1],[1,0]]:triples
    const rounds=part?[103,104]:[103,'intermediate',104]
    const versions=part?part==='solar'?refs.slice(0,2):refs.slice(1):refs
    const rec=json(path+key)
    assert.equal(rec.key,key)
    assert.deepEqual(rec.sha,versions)
    assert.deepEqual(rec.rounds,rounds)
    assert.deepEqual(rec.launch,rounds)
    assert.deepEqual(rec.order,
      expected.flatMap((_,i)=>expected[(i+j)%6].map(n=>rounds[n])))
    const stem=key+'-medium-',ref='audit104/'+stem+'hq',fields=['map','view','mode','matrix','projection','time','objects','angle','fov','lite','width','height','renderer','calls','triangles','profile','trees','replacements']
    const source=json(ref)
    const binding=json(path+key+'-bindings')
    assert.deepEqual(binding.materials,rec.materials)
    assert.deepEqual(binding.materials.map(m=>[m.round,m.changes]),rounds.map(n=>[n,[]]))
    for(const [i,n] of rounds.entries()) {
      const file=path+'R'+n+'/'+stem+'hq',frame=json(file)
      assert.equal(frame.sha,versions[i])
      for(const k of fields)assert.deepEqual(frame[k],source[k],file+' '+k)
      assert(files(file+'.png').equals(files(ref+'.png')),file)
      assert.equal(rec.intervals[i].length,6)
      for(const [k,{submitMs,readMs}] of rec.intervals[i].entries()){
        assert(submitMs>=0&&readMs>=0&&Math.abs(submitMs+readMs-rec.series[i][k])<1e-6)
      }
    }
    const stock='audit51/'+stem+'classic',base=json(stock)
    assert(files(path+'R103/'+stem+'classic.png').equals(files(stock+'.png')))
    for(const k of ['matrix','projection','time','objects','calls','triangles','width','height'])
      assert.deepEqual(rec.classic[k],base[k])
    const medians=rec.series.map(median)
    assert.equal(medians.length,rounds.length)
    assert.deepEqual(rec.medians,medians)
    const changes=rounds.slice(1).map((to,i)=>({from:rounds[i],to,
      changePct:100*(medians[i+1]/medians[i]-1),
      wins:rec.series[i+1].filter((v,k)=>v<rec.series[i][k]).length}))
    assert.deepEqual(changes,rec.comparisons)
    output[part?'F-'+part:key]={medians,changes,versions,classic:median(rec.classic.times)}
  }
  return output
}
