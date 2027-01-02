// Cross-check each archived placement against its own source, including the
// non-image layers in asphalt. Never infer identity from translated names.
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {readFileSync,readdirSync,mkdirSync,writeFileSync} from 'node:fs'
import {join,basename} from 'node:path'
import assert from 'node:assert/strict'
const root=process.env.SCENES||'artifacts/twelve'
const out=process.argv[2]||'artifacts/catalog-audit'
const catalog='src/config/catalog'
const source=process.env.BASELINE||'e2a582f6'
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const digest=path=>createHash('sha256').update(readFileSync(path)).digest('hex')
// Pin the original project too. R51 alone cannot detect an older file
// substitution. Include untracked sources picked up by Vite's glob.
const directories=[catalog,'src/assets']
const revisions={}
for(const ref of new Set([source,'17e7b239'])){
  execFileSync('git',['diff','--exit-code','--quiet',ref,'--',...directories])
  revisions[ref]=Object.fromEntries(directories.map(path=>[path,
    execFileSync('git',['rev-parse',ref+':'+path],{encoding:'utf8'}).trim()]))
}
assert.equal(execFileSync('git',['ls-files','--others','--exclude-standard','--',...directories],{encoding:'utf8'}),'')
const index=new Map()
for(const file of readdirSync(catalog,{recursive:true})){
  if(!file.endsWith('.json')||file.endsWith('.model.json')||!file.includes('/'))continue
  const key=basename(file,'.json')
  assert(!index.has(key),'Ambiguous catalog key '+key)
  index.set(key,join(catalog,file))
}
const entries={},scenes={}
mkdirSync(out,{recursive:true})
for(const key of 'ABCDEFGHIJKL'){
  const path=join(root,key+'.json')
  const save=read(path),counts={},ids=new Set()
  let roads=0,trees=0,custom=0
  for(const object of save.objects){
    assert(!ids.has(object.id),'Duplicate '+key+'/'+object.id)
    ids.add(object.id)
    const id=object.catalogId
    const file=index.get(id)
    assert(file,'Missing '+id)
    counts[id]=(counts[id]||0)+1
    if(object.color)custom++
    if(id.startsWith('tree-'))trees++
    if(!entries[id]){
      const item=read(file)
      assert.equal(item.id,id)
      const entry={name:item.name.zh,file,sha256:digest(file),placed:{}}
      if(item.roadMaterial){
        const {edge,layers}=item.roadMaterial
        entry.patterns=[edge,...layers].map(({pattern,color})=>{
          if(pattern?.kind!=='image')return {color,pattern}
          const asset='src/assets/surfaces/'+pattern.image+'.png'
          return {color,pattern,asset,sha256:digest(asset)}
        })
      }else{
        const sidecar=file.replace(/\.json$/,'.model.json')
        const model=read(sidecar)
        assert(model.model3d.parts.length,id)
        entry.model={sidecar,sha256:digest(sidecar),parts:model.model3d.parts.length,
          palette:Array.from(new Set(model.model3d.parts.map(p=>p.color))),joined:!!model.joinShapes}
      }
      entries[id]=entry
    }
    if(entries[id].patterns)roads++
    entries[id].placed[key]=counts[id]
  }
  scenes[key]={objects:ids.size,roadCells:roads,modeled:ids.size-roads,trees,custom,distinct:Object.keys(counts).length,sha256:digest(path),counts}
}
const sum=k=>Object.values(scenes).reduce((s,a)=>s+a[k],0)
const totals={distinct:Object.keys(entries).length,objects:sum('objects'),roadCells:sum('roadCells'),modeled:sum('modeled'),trees:sum('trees'),custom:sum('custom')}
writeFileSync(join(out,'catalog.json'),JSON.stringify({source,revisions,totals,scenes,entries},null,2))
console.table(totals)
