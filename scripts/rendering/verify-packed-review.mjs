// Run in an extracted single-round archive, no browser or npm dependencies.
// This checks archived measurements, not whether a fresh machine is as fast.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,existsSync} from 'node:fs'
import {resolve,join,relative} from 'node:path'

const n=Number(process.argv[2])
assert(Number.isInteger(n)&&n>=76,'Expected a round number, e.g. 77')
const root=resolve(process.argv[3]||'.')
const lines=readFileSync(join(root,'artifacts/PetitMaker-R'+n+'-data.sha256'),'utf8').trimEnd().split('\n')
const digests=new Map()
for(const line of lines){
  const [,expected,path]=/^([0-9a-f]{64})  (.+)$/.exec(line)??[]
  assert(path&&path.startsWith('artifacts/')&&relative(root,resolve(root,path))===path&&!digests.has(path),line)
  digests.set(path,expected)
  assert.equal(createHash('sha256').update(readFileSync(join(root,path))).digest('hex'),expected,path)
}
function read(path){
  const file='artifacts/'+path+'.json'
  assert(digests.has(file),file+' not in manifest')
  return JSON.parse(readFileSync(join(root,file)))
}
const vis=name=>read('visual-regression/'+name)
// Re-read the captured bindings. Compare the original attributes individually:
// a tree may carry additional vertex streams for wind and light in HQ.
const assets={groups:0,treeStreams:0,lightingBindings:0,roadBatches:0,cells:0,swapTests:0}
function checkSources(row,sha){
  const {key,audit}=row
  const dir='trials'+n+'/source/'
  const {surfaces,identical,sha:sourceSha}=vis(dir+key+'-sources')
  assert(identical&&sourceSha===sha)
  assert.deepEqual(surfaces.map(s=>s.phase),['baseline','classic','hq','restored'])
  const [base,classic,hq,restored]=surfaces
  assert.deepEqual(classic.models,base.models)
  assert.deepEqual(restored.models,base.models)
  assert.deepEqual(Object.keys(hq.models).sort(),Object.keys(base.models).sort())
  for(const phase of surfaces)assert.deepEqual(phase.errors,[])
  assert.deepEqual(surfaces.flatMap(s=>s.review).sort(),audit.surfaces.resolved.map(r=>r.note).sort())
  const treeExtras=['aCrownAxis','aFlex','aLeafPaint','aTreeLight']
  for(const [id,m] of Object.entries(base.models)){
    const label=key+' '+id
    assert.equal(m.geometry,m.source,label)
    const stock=base.geometries[m.source]
    for(const frame of [classic,hq,restored]){
      const binding=frame.models[id]
      assert.equal(binding.source,m.source,label)
      const geom=frame.geometries[binding.geometry]
      if(binding.geometry!==m.geometry){
        assert(frame===hq&&id.startsWith('m:tree-'),label)
        assert.deepEqual(geom.groups,stock.groups,label)
        assert.deepEqual(geom.range,stock.range,label)
        for(const [name,attr] of Object.entries(stock.attributes)){
          assert.deepEqual(geom.attributes[name],attr,label+' '+name)
        }
        const extra=Object.keys(geom.attributes).filter(name=>!Object.hasOwn(stock.attributes,name))
        assert(extra.every(name=>treeExtras.includes(name)),label+' '+extra)
        assets.treeStreams++
      }else assert.deepEqual(geom,stock,label)
      assert.equal(binding.materials.length,m.materials.length,label)
      for(const [i,uuid] of binding.materials.entries()){
        const orig=base.materials[m.materials[i]],lit=frame.materials[uuid]
        assert.deepEqual(lit.surface,orig.surface,label)
        assert.deepEqual(lit.slots,orig.slots,label)
        for(const tex of Object.values(orig.slots)){
          if(tex)assert.deepEqual(frame.textures[tex],base.textures[tex],label)
        }
        if(uuid!==m.materials[i])assets.lightingBindings++
      }
    }
    assets.groups++
  }
  const roads=mode=>{
    const capture=vis('audit'+n+'/'+key+'-medium-'+mode+'-roads')
    assert.deepEqual([capture.map,capture.mode,capture.sha,capture.errors],[key,mode,sha,[]])
    return capture.roads.map(({id,sha256,triangles,footprint})=>({id,sha256,triangles,footprint}))
      .sort((a,b)=>a.id.localeCompare(b.id))
  }
  const originals=roads('classic')
  assert.deepEqual(roads('hq'),originals,key+' paving')
  assert.equal(originals.length===0,key==='D')
  assets.roadBatches+=originals.length
  const margin=vis(dir+'margin').results.find(r=>r.key===key)
  assert.deepEqual(margin,audit.margin)
  assert.equal(margin.sha,sha)
  assert.equal(margin.capture,digests.get('artifacts/visual-regression/'+dir+key+'-sources.json'))
  assert.equal(margin.save,digests.get('artifacts/twelve/'+key+'.json'))
  assert.equal(margin.total,margin.width*margin.height)
  assert.equal(Object.values(margin.coverage).reduce((a,b)=>a+b,0),margin.total)
  assert.deepEqual(margin.passes.map(p=>p.phases),[['baseline','classic','restored'],['hq']])
  for(const p of margin.passes){
    assert.deepEqual([p.cells,p.wrong,p.errors,p.control.rejected],[margin.total,0,[],2])
    assert.equal(Object.values(p.faces).reduce((a,b)=>a+b,0),p.triangles)
    assert.equal(Object.values(p.corners).reduce((a,b)=>a+b,0),3*p.triangles)
    assets.swapTests++
  }
  assets.cells+=margin.total
}

const report=read('PetitMaker-R'+n+'-review')
const weights=[15,20,15,15,15,8,5,4,3]
assert.deepEqual(report.weights,weights)
assert.deepEqual(report.list.map(row=>row.key),[...'ABCDEFGHIJKL'])
const results=[]
let total=0,wins=0,before=0,after=0,sum=0,views=0
for(const row of report.list){
  const {key,perf}=row
  const judge=read('judge'+n+'/'+key)
  assert.deepEqual(row.scores,judge.scores)
  assert.equal(judge.scores.length,weights.length)
  let score=0,weight=0
  for(const [i,value] of judge.scores.entries()){
    if(value===null)continue
    assert(Number.isFinite(value)&&value>=0&&value<=10)
    score+=Math.round(value*100)*weights[i]
    weight+=weights[i]
  }
  assert(weight>0)
  score=Math.round(score*10/weight)/100
  assert.equal(score,row.score,key+' rating')
  sum+=score
  assert.equal(row.classicChanged,0)
  const board=vis('audit-board'+n+'/'+key)
  const versions=board.evidence[0].versions
  assert.equal(board.evidence.length,'ABCD'.includes(key)?2:3)
  for(const {view} of board.evidence){
    const shot=(id,mode)=>vis('audit'+id+'/'+key+'-'+view+'-'+mode)
    const source=shot(51,'classic')
    const hq=shot(n,'hq')
    for(const f of [shot(n,'classic'),shot(n-1,'hq'),hq]){
      for(const field of ['matrix','projection','time','objects','width','height','renderer']){
        assert.notEqual(source[field],undefined)
        assert.deepEqual(f[field],source[field],key+' '+view+' '+field)
      }
    }
    assert.deepEqual(hq.replacements,[])
    assert.equal(hq.lite,false)
    assert.equal(hq.profile.remodel,false)
    assert.equal(hq.sha,versions[1])
    views++
  }
  if(n===77)checkSources(row,versions[1])
  const pairs='audit-pairs'+n
  const raw=vis(pairs+'/'+key)
  function measure(data,count,reverse){
    const median=series=>{
      assert.equal(series.length,count)
      assert(series.every(x=>Number.isFinite(x)&&x>0))
      const a=[...series].sort((x,y)=>x-y)
      return (a[count/2-1]+a[count/2])/2
    }
    assert.equal(data.key,key)
    assert.deepEqual(data.rounds,[n-1,n])
    assert.deepEqual(data.launch,reverse?[n,n-1]:[n-1,n])
    assert.deepEqual(data.sha,versions)
    assert.deepEqual(data.medians,data.series.map(median))
    assert.equal(data.classic.median,median(data.classic.times))
    assert.equal(data.order.length,2*count)
    assert.deepEqual(raw.order.slice(0,2).sort((a,b)=>a-b),data.rounds)
    for(let j=0;j<count;j++){
      const pair=raw.order.slice(0,2)
      if(Boolean(j%2)!==reverse)pair.reverse()
      assert.deepEqual(data.order.slice(2*j,2*j+2),pair)
    }
    for(const i of [0,1]){
      assert.equal(data.work[i].identical,true)
      assert.deepEqual(data.materials[i].changes,[])
      assert.equal(data.intervals[i].length,count)
      for(const [j,p] of data.intervals[i].entries()){
        assert(Math.abs(p.submitMs+p.readMs-data.series[i][j])<1e-6)
      }
    }
    total+=3*count
    const [a,b]=data.medians, delta=(b/a-1)*100
    const faster=data.series[1].filter((t,i)=>t<data.series[0][i]).length
    assert.equal(data.comparisons[0].wins,faster)
    assert.equal(data.comparisons[0].changePct,delta)
    return {a,b,delta,faster}
  }
  const {a,b,delta,faster}=measure(raw,8,false)
  assert.deepEqual([a,b,faster,raw.classic.median],[perf.a,perf.b,perf.wins,perf.classic.median])
  assert.equal(delta,perf.delta)
  before+=a; after+=b; wins+=faster
  const extra=pairs+'-reverse/'+key
  assert.equal(existsSync(join(root,'artifacts/visual-regression/'+extra+'.json')),delta>2)
  let repeat=null
  if(delta>2){
    const second=vis(extra)
    assert.deepEqual(second,perf.reverse)
    repeat=measure(second,12,true).delta
  }
  results.push({key,score,classic:raw.classic.median,previous:a,current:b,delta,faster,repeat})
}
assert.equal(views,32)
console.log(JSON.stringify({files:digests.size,round:n,assets:n===77?assets:undefined,views,total,wins,before,after,delta:100*(after/before-1),
  mean:sum/results.length,passed:results.filter(r=>r.score>=95).length,results},null,2))
