// Keep the review data portable without duplicating the pictures and
// movies already embedded in the separate offline pages.
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,readdirSync,renameSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const end=Number(process.argv[2]||68)
assert(Number.isInteger(end)&&end>=62)
const files=new Set()
const add=(path)=>{
  assert(existsSync(path),path)
  files.add(path)
}
const collect=(dir,filter)=>{
  for(const file of readdirSync(dir,{recursive:true}))if(filter.test(file))add(join(dir,file))
}
const base='artifacts/visual-regression'
collect('artifacts/twelve',/\.json$/)
collect('artifacts/catalog-audit',/^(?:catalog|dry-land-R\d+|seam-R\d+|banks-R\d+|water-R\d+|falls-R\d+)\.json$/)
collect('artifacts/catalog-audit',new RegExp('-60-61-'+end+'[.]png$'))
if(end>=63){
  for(let n=63;n<=Math.min(end,68);n++){
    add('artifacts/catalog-audit/details-R'+n+'.json')
    collect('artifacts/catalog-audit',new RegExp('-pair-'+n+'[.]png$'))
  }
  for(const key of 'AE'){
    const path=join(base,'audit-pairs62-components',key)
    const raw=JSON.parse(readFileSync(path+'.json'))
    assert.deepEqual(raw.rounds,[61,'intermediate',62])
    assert.deepEqual(raw.series.map(s=>s.length),[12,12,12])
    assert.equal(raw.classic.times.length,12)
    add(path+'.json')
    add(path+'-bindings.json')
    for(const round of raw.rounds)add(join(base,'audit-pairs62-components','R'+round,key+'-medium-hq.json'))
  }
}
for(const n of [51,57])collect(join(base,'audit'+n),/\.json$/)
for(let n=58;n<=end;n++){
  add('artifacts/PetitMaker-R'+n+'-review.json')
  const timing=n<=60?58:n===64?63:n===66?65:n===68?67:n
  const pairs=join(base,'audit-pairs'+timing)
  const retry=join(base,'audit-pairs'+n+'-reverse')
  if(existsSync(retry))collect(retry,/^[A-L](?:-bindings)?[.]json$/)
  for(const key of 'ABCDEFGHIJKL'){
    add('artifacts/judge'+n+'/'+key+'.json')
    add(join(base,'audit-board'+n,key+'.json'))
    add(join(pairs,key+'.json'))
    add(join(pairs,key+'-bindings.json'))
    const raw=JSON.parse(readFileSync(join(pairs,key+'.json')))
    const samples=raw.series[raw.rounds.indexOf(n)]
    const count=[63,65,67].includes(timing)?6:8
    assert.equal(samples.length,count)
    assert.equal(raw.classic.times.length,count)
    if(count===6){
      assert.deepEqual(raw.rounds,[timing-1,timing,timing+1])
      const orders=Array.from({length:count},(_,i)=>raw.order.slice(i*3,i*3+3).join(','))
      assert.equal(new Set(orders).size,6)
      for(const round of raw.rounds)add(join(pairs,'R'+round,key+'-medium-hq-roads.json'))
      add(join(pairs,'R'+(timing-1),key+'-medium-classic-roads.json'))
    }
  }
  if(n===68){
    collect(join(base,'audit68-trial'),/^F-medium-(?:hq\.json|hq\.png|fade-control\.png)$/)
    collect('artifacts/catalog-audit',/^closed-R68(?:-trial\.patch|-probe\.patch|\.json)$/)
    add('artifacts/catalog-audit/shell-rejection.json')
    add(join(base,'audit67','F-medium-hq.png'))
  }
  if(n>=67)add('artifacts/catalog-audit/capture-hashes-R'+n+'.json')
  if(n===66){
    collect(join(base,'audit66-direct'),/\.json$/)
    for(const trial of [66,67])collect(join(base,'audit'+trial+'-clock'),/\.json$/)
    add('artifacts/catalog-audit/road-clock-66-67.json')
    collect(join(base,'audit66c'),/\.json$/)
    add('artifacts/catalog-audit/road-clock-66c.json')
  }
  if(n===65)collect(join(base,'audit65-shelf-control'),/\.json$/)
  if(n>=65&&n<=68)add('artifacts/catalog-audit/tree-geometry-R'+n+'.json')
  collect(join(base,'audit'+n),/\.json$/)
}
const stem='artifacts/PetitMaker-R58-R'+end+'-data'
const entries=[...files].sort()
writeFileSync(stem+'.sha256',entries.map(file=>createHash('sha256').update(readFileSync(file)).digest('hex')+'  '+file+'\n').join(''))
// Build afresh to avoid stale entries if a source was removed on a rerun.
const tmp=stem+'-'+process.pid+'.zip'
assert(!existsSync(tmp))
execFileSync('zip',['-q','-X',tmp,'-@'],{input:[...entries,stem+'.sha256'].join('\n')+'\n'})
execFileSync('unzip',['-tq',tmp])
renameSync(tmp,stem+'.zip')
console.log(entries.length,'files checked',stem+'.zip')
