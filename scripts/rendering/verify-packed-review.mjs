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
const paths=new Set()
for(const line of lines){
  const [,expected,path]=/^([0-9a-f]{64})  (.+)$/.exec(line)??[]
  assert(path&&path.startsWith('artifacts/')&&relative(root,resolve(root,path))===path&&!paths.has(path),line)
  paths.add(path)
  assert.equal(createHash('sha256').update(readFileSync(join(root,path))).digest('hex'),expected,path)
}
function read(path){
  const file='artifacts/'+path+'.json'
  assert(paths.has(file),file+' not in manifest')
  return JSON.parse(readFileSync(join(root,file)))
}
const vis=name=>read('visual-regression/'+name)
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
console.log(JSON.stringify({files:paths.size,round:n,views,total,wins,before,after,delta:100*(after/before-1),
  mean:sum/results.length,passed:results.filter(r=>r.score>=95).length,results},null,2))
