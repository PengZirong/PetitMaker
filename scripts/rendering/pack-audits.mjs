// Keep the review data portable without duplicating the pictures and
// movies already embedded in the separate offline pages.
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,readdirSync,renameSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const end=Number(process.argv[2]||62)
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
for(const n of [51,57])collect(join(base,'audit'+n),/\.json$/)
for(let n=58;n<=end;n++){
  add('artifacts/PetitMaker-R'+n+'-review.json')
  const timing=n<=60?58:n
  const pairs=join(base,'audit-pairs'+timing)
  if(existsSync(pairs+'-reverse'))collect(pairs+'-reverse',/^[A-L](?:-bindings)?[.]json$/)
  for(const key of 'ABCDEFGHIJKL'){
    add('artifacts/judge'+n+'/'+key+'.json')
    add(join(base,'audit-board'+n,key+'.json'))
    add(join(pairs,key+'.json'))
    add(join(pairs,key+'-bindings.json'))
    const raw=JSON.parse(readFileSync(join(pairs,key+'.json')))
    const samples=raw.series[raw.rounds.indexOf(n)]
    assert.equal(samples.length,8)
    assert.equal(raw.classic.times.length,8)
  }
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
