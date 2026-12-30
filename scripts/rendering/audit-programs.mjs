// Audit changes in the assignment lines actually recorded from linked
// WebGL programs. This is a check on shader source, not runtime branches,
// intermediate values, final lighting, or a general GLSL equivalence test.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'

const coverage=new Set([
  'diffuseColor.a = smoothstep( 0.0, 1.0, diffuseColor.a );',
  'diffuseColor.a = roadOpacity;',
  'diffuseColor.a = 0.;',
  'diffuseColor.a = roadOpacity * smoothstep(0., 1., a);',
  'diffuseColor.a = roadOpacity * smoothstep(.075, .99, a + margin * (.91*tuft + .46*(cloud-.5) - .165));'
])
const hash=lines=>createHash('sha256').update(JSON.stringify(lines)).digest('hex')
export function auditPrograms(root,n,key){
  const load=mode=>{
    const file=join(root,'audit'+n,key+'-medium-'+mode)
    const read=suffix=>JSON.parse(readFileSync(file+suffix+'.json'))
    const live=read('-roads')
    assert.deepEqual([live.map,live.mode,live.view],[key,mode,'medium'])
    assert.equal(live.sha,read('').sha)
    assert.deepEqual(live.errors,[])
    return live
  }
  const classic=load('classic'),preview=load('hq')
  assert.equal(preview.sha,classic.sha)
  const keys=d=>Object.keys(d.modelPrograms).sort()
  assert.deepEqual(keys(classic),keys(preview))
  const lines=(shot,id)=>{
    const color=shot.programs[id]?.color
    if(id==null||!color?.length)return null
    return color
  }
  const compare=(a,b,id)=>{
    const missing=!a.length||!b.length||a.includes(null)||b.includes(null)
    return {id,classic:missing?null:hash(a),preview:missing?null:hash(b),
      status:missing?'unobserved':hash(a)===hash(b)?'same':'changed'}
  }
  const models=keys(preview).map(id=>{
    const fields=d=>d.modelPrograms[id].map(p=>lines(d,p))
    const row=compare(fields(classic),fields(preview),id)
    if(Number(n)>=70){
      // Read the actual program prefixes as well as the material flags.
      for(const d of [classic,preview]){
        assert.equal(d.surfaces[id].length,d.modelPrograms[id].length)
        for(const [i,p] of d.modelPrograms[id].entries()){
          const m=d.surfaces[id][i]
          assert.equal(m.side,2,id)
          assert.equal(m.flatShading,true,id)
          const modes=d.programs[p]?.faceModes
          assert.equal(modes?.length,2,id+' missing linked stages')
          assert(modes.every(stage=>stage.flat&&stage.double&&!stage.undo),id+' face path')
        }
      }
      row.faceModesVerified=true
    }
    return row
  })
  const roads=preview.roads.map(({id,program,sha256})=>{
    const original=classic.roads.find(t=>t.id===id)
    assert(original&&original.sha256===sha256,id)
    // Coverage intentionally changes. Exclude only the specific coverage
    // writes, retaining texture reads, colour multiplication and alphaMap.
    const fields=(d,p)=>lines(d,p)?.filter(line=>!coverage.has(line))??null
    return compare([fields(classic,original.program)],[fields(preview,program)],id)
  })
  assert.equal(roads.length,classic.roads.length)
  const count=(rows,status)=>rows.filter(r=>r.status===status).length
  return {sha:preview.sha,models,roads,equalModels:count(models,'same'),equalRoads:count(roads,'same'),
    changed:count([...models,...roads],'changed'),unobserved:count([...models,...roads],'unobserved')}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [n,selection='ABCDEFGHIJKL']=process.argv.slice(2)
  for(const key of selection){
    const result=auditPrograms(process.env.REVIEW_ROOT||'artifacts/visual-regression',n,key)
    console.log(key,result.equalModels,result.equalRoads,result.changed,result.unobserved)
    if(result.changed||result.unobserved)process.exitCode=1
  }
}
