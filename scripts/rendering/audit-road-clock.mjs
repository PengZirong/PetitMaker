// Capture IEJC in this order, Classic then HQ at the same medium lens.
// I initializes the first scene. The remaining maps open in the preceding
// HQ mode before the explicit Classic -> HQ switch reuses their programs.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import sharp from 'sharp'
const root=process.env.ARTIFACTS||'artifacts'
const read=(path,ext='.json')=>JSON.parse(readFileSync(path+ext))
const base=(name,key,mode)=>join(root,'visual-regression','audit'+name,key+'-medium-'+mode)
const rows=[]
for(const key of 'IEJC'){
  const original=base('66-direct',key,'hq')
  for(const version of [66,67]){
    const shot=base(version+'-clock',key,'hq')
    const stock=base(version+'-clock',key,'classic')
    const candidate=read(shot),direct=read(original),classic=read(stock)
    for(const field of ['map','view','time','objects','renderer','matrix','projection','width','height','lite','calls','triangles']){
      assert.notEqual(direct[field],undefined)
      assert.deepEqual(candidate[field],direct[field])
    }
    assert.equal(candidate.time,2)
    assert.equal(candidate.sha,classic.sha)
    const road=path=>{
      const binding=read(path,'-roads.json')
      assert.equal(binding.sha,read(path).sha)
      assert.deepEqual(binding.errors,[])
      assert.equal(binding.roads.length,1)
      return binding.roads[0]
    }
    const live=road(shot),before=road(stock)
    assert.equal(live.id,before.id)
    assert.equal(live.sha256,before.sha256)
    assert.equal(live.sha256,road(original).sha256)
    assert.equal(before.clock.gpu,null)
    assert.equal(live.clock.scene,2)
    const expected=version===67||key==='I'
    assert.equal(live.clock.gpu,expected?2:0)
    assert.equal(live.clock.bound,expected)
    const file=path=>readFileSync(path+'.png')
    const hash=path=>createHash('sha256').update(file(path)).digest('hex')
    const [a,b]=await Promise.all([shot,original].map(path=>sharp(file(path)).removeAlpha().raw().toBuffer()))
    assert.equal(a.length,b.length)
    let changed=0,maxError=0
    for(let i=0;i<a.length;i+=3){
      const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
      if(d)changed++
      maxError=Math.max(maxError,d)
    }
    assert.equal(changed===0,expected)
    assert.equal(hash(stock),hash(base(51,key,'classic')))
    rows.push({key,version,sha:candidate.sha,baseline:direct.sha,id:live.id,texture:live.sha256,
      hq:live.clock,classic:before.clock,pixels:a.length/3,changed,maxError,switched:hash(shot),direct:hash(original)})
    console.log(key,version,live.clock.gpu,changed,maxError)
  }
}
writeFileSync(join(root,'catalog-audit','road-clock-66-67.json'),JSON.stringify(rows,null,2))

// Optional full editor replay, keeping the four-map diagnosis independent.
if(process.argv.includes('--all')){
  const full=[]
  const changes=async (a,b)=>{
    const [first,second]=await Promise.all([a,b].map(f=>sharp(f+'.png').removeAlpha().raw().toBuffer()))
    assert.equal(first.length,1280*720*3)
    assert.equal(first.length,second.length)
    let count=0,peak=0,at
    for(let i=0;i<first.length;i+=3){
      const d=Math.max(Math.abs(first[i]-second[i]),Math.abs(first[i+1]-second[i+1]),Math.abs(first[i+2]-second[i+2]))
      count+=Number(d>0)
      if(d>peak){peak=d;at=[i/3%1280,Math.floor(i/3840)]}
    }
    return {count,peak,at}
  }
  for(const key of 'ABCDEFGHIJKL'){
    const prefix=(n,view,m)=>join(root,'visual-regression','audit'+n,key+'-'+view+'-'+m)
    for(const {view} of read(join(root,'visual-regression','audit-board66',key)).evidence){
      const files=['66-direct',66,'66c'].map(n=>prefix(n,view,'hq'))
      const [ref,previous,now]=files.map(p=>read(p))
      const stock=prefix('66c',view,'classic')
      const original=prefix(51,view,'classic')
      for(const field of ['map','view','time','objects','renderer','matrix','projection','width','height','lite','calls','triangles']){
        assert.notEqual(now[field],undefined)
        assert.deepEqual(now[field],ref[field])
        assert.deepEqual(now[field],previous[field])
        assert.deepEqual(read(stock)[field],read(original)[field])
      }
      assert.equal(now.inventory.strict,true)
      assert.deepEqual(now.inventory.counts,ref.inventory.counts)
      assert.deepEqual(now.inventory.counts,read(stock).inventory.counts)
      assert.deepEqual(now.replacements,[])
      for(const [id,m] of Object.entries(now.inventory.meshes)){
        assert(m.sameSource||(id.startsWith('m:tree-')&&m.colors&&m.positions),id)
      }
      const before=await changes(files[1],files[0])
      const after=await changes(files[2],files[0])
      const classic=await changes(stock,original)
      let roads
      if(view==='medium'){
        const rendered=read(files[2],'-roads.json')
        assert.equal(rendered.sha,now.sha)
        assert.deepEqual(rendered.errors,[])
        roads=rendered.roads
        const ids=a=>a.map(r=>[r.id,r.sha256]).sort()
        assert.deepEqual(ids(roads),ids(read(files[0],'-roads.json').roads))
        assert.deepEqual(ids(roads),ids(read(stock,'-roads.json').roads))
        for(const r of roads)if(r.clock?.gpu!=null){
          assert.equal(r.clock.gpu,now.time)
          assert(r.clock.bound)
        }
      }
      full.push({key,view,sha:now.sha,previous:previous.sha,before,after,classic,roads})
      console.log(key,view,before.count,after.count,after.peak,classic.count)
    }
  }
  assert.equal(full.length,32)
  assert.equal(new Set(full.map(r=>r.sha)).size,1)
  writeFileSync(join(root,'catalog-audit','road-clock-66c.json'),JSON.stringify(full,null,2))
}
