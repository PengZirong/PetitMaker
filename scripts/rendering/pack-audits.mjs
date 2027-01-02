// Keep the review data portable without duplicating the pictures and
// movies already embedded in the separate offline pages.
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,readdirSync,renameSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const end=Number(process.argv[2]||72)
assert(Number.isInteger(end)&&end>=62)
// A single round archive reuses the preceding archive for history.
const single=process.argv.includes('--single')
if(single)assert(end>=73)
const files=new Set()
const add=(path)=>{
  assert(existsSync(path),path)
  files.add(path)
}
const collect=(dir,filter)=>{
  for(const file of readdirSync(dir,{recursive:true}))if(filter.test(file))add(join(dir,file))
}
const base='artifacts/visual-regression'
function checkPairWork(record,first,count){
  const {rounds,order,series,intervals,work,classic,comparisons}=record
  const median=xs=>{
    assert.equal(xs.length,count)
    assert(xs.every(t=>t>0&&Number.isFinite(t)))
    const sorted=xs.slice().sort((a,b)=>a-b)
    return (sorted[count/2-1]+sorted[count/2])/2
  }
  assert.deepEqual(record.rounds,first.rounds)
  assert.deepEqual(record.sha,first.sha)
  assert.deepEqual(record.launch,first===record?rounds:rounds.slice().reverse())
  assert.deepEqual(record.medians,series.map(median))
  assert.equal(classic.median,median(classic.times))
  assert.equal(order.length,2*count)
  for(let i=0;i<count;i++){
    const pair=first.order.slice(0,2)
    if((i%2===0)!==(first===record))pair.reverse()
    assert.deepEqual(order.slice(2*i,2*i+2),pair)
  }
  for(const i of [0,1]){
    assert.equal(intervals[i].length,count)
    for(const [j,{submitMs,readMs}] of intervals[i].entries()){
      assert(submitMs>=0&&readMs>=0&&Math.abs(series[i][j]-submitMs-readMs)<1e-6)
    }
    assert.equal(work[i].identical,true)
    assert.equal(work[i].calls,first.calls[i])
    assert.equal(work[i].triangles,first.triangles[i])
    assert.deepEqual([work[i].width,work[i].height],[1280,720])
    assert.deepEqual(record.materials[i].changes,[])
  }
  assert.equal(comparisons[0].wins,series[1].filter((t,i)=>t<series[0][i]).length)
  assert.equal(comparisons[0].changePct,100*(record.medians[1]/record.medians[0]-1))
}
collect('artifacts/twelve',/\.json$/)
if(!single)collect('artifacts/catalog-audit',/^(?:catalog|dry-land-R\d+|seam-R\d+|banks-R\d+|water-R\d+|falls-R\d+)\.json$/)
collect('artifacts/catalog-audit',new RegExp('-60-61-'+end+'[.]png$'))
if(single){
  add('artifacts/catalog-audit/catalog.json')
  for(const kind of ['dry-land','seam','banks','water','falls','details']){
    add('artifacts/catalog-audit/'+kind+'-R'+end+'.json')
  }
  collect('artifacts/catalog-audit',new RegExp('-pair-'+end+'[.]png$'))
  for(const n of [72,end])add('artifacts/catalog-audit/road-alpha-R'+n+'.json')
  collect(join(base,'audit'+(end-1)),/\.json$/)
}else if(end>=63){
  for(let n=63;n<=end;n++){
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
for(const n of single?[51]:[51,57])collect(join(base,'audit'+n),/\.json$/)
for(let n=single?end:58;n<=end;n++){
  add('artifacts/PetitMaker-R'+n+'-review.json')
  const timing=n<=60?58:n===64?63:n===66?65:n===68?67:n===72?71:n
  const pairs=join(base,'audit-pairs'+timing)
  const retry=join(base,'audit-pairs'+n+'-reverse')
  if(existsSync(retry))collect(retry,/^[A-L](?:-bindings)?[.]json$/)
  for(const key of 'ABCDEFGHIJKL'){
    add('artifacts/judge'+n+'/'+key+'.json')
    if(n>=87&&n<=92){
      add('artifacts/judge'+(n-1)+'/'+key+'.json')
      add('artifacts/judge'+n+'/prior/'+key+'.json')
      for(const version of [n-1,n])collect(join(base,'audit'+version),new RegExp('^'+key+'-(?:medium|side|player|focus)-hq[.]png$'))
    }
    add(join(base,'audit-board'+n,key+'.json'))
    add(join(pairs,key+'.json'))
    add(join(pairs,key+'-bindings.json'))
    if(n>=85&&n<=92)add(join(pairs,key+'-pan.json'))
    if(n>=86&&n<=92){
      add(join(pairs,key+'-settle.json'))
      for(const path of [pairs,retry])for(const rev of [n-1,n]){
        add(join(path,'R'+rev,key+'-medium-hq.json'))
      }
    }
    const raw=JSON.parse(readFileSync(join(pairs,key+'.json')))
    if(n>=76){
      checkPairWork(raw,raw,8)
      const reverse=join(retry,key+'.json')
      assert.equal(existsSync(reverse),raw.comparisons[0].changePct>2||(n===81&&'DK'.includes(key))||(n===82&&'FIJKL'.includes(key))||(n===83&&'ACDFGHJKL'.includes(key))||n===84||n>=85&&n<=92,key+' reverse run')
      if(existsSync(reverse))checkPairWork(JSON.parse(readFileSync(reverse)),raw,12)
    }
    if(n>=73){
      const get=(round,mode)=>JSON.parse(readFileSync(join(pairs,'R'+round,key+'-medium-'+mode+'-roads.json')))
      const source=get(n-1,'classic')
      const preview=get(n,'hq')
      const streams=r=>r.roads.map(x=>[x.id,x.sha256,x.footprint]).sort(([a],[b])=>a.localeCompare(b))
      assert(preview.roads.every(r=>r.footprint?.attributes?.color))
      assert.deepEqual(streams(preview),streams(source))
      const alpha=JSON.parse(readFileSync('artifacts/catalog-audit/road-alpha-R'+n+'.json'))
      const rows=alpha.rows.filter(r=>r.map===key)
      assert(rows.length>0)
      assert(rows.every(r=>key==='D'?r.batch==='no roads':r.changed===0&&r.classic>0&&r.hq===r.classic))
    }
    const samples=raw.series[raw.rounds.indexOf(n)]
    const count=[63,65,67,71].includes(timing)?6:8
    assert.equal(samples.length,count)
    assert.equal(raw.classic.times.length,count)
    if(n>=69&&count===8){
      assert.deepEqual(raw.rounds,[n-1,n])
      assert.equal(raw.order.length,2*count)
      for(let i=0;i<2*count;i+=4){
        const [a,b,c,d]=raw.order.slice(i,i+4)
        assert.deepEqual([a,b].sort((x,y)=>x-y),raw.rounds)
        assert.deepEqual([d,c],[a,b])
      }
    }
    if(count===6){
      assert.deepEqual(raw.rounds,[timing-1,timing,timing+1])
      assert.equal(raw.order.length,3*count)
      const orders=Array.from({length:count},(_,i)=>raw.order.slice(i*3,i*3+3))
      for(const order of orders)assert.deepEqual([...order].sort((a,b)=>a-b),raw.rounds)
      assert.equal(new Set(orders.map(order=>order.join(','))).size,6)
    }
    if(count===6||n>=69){
      for(const round of raw.rounds)add(join(pairs,'R'+round,key+'-medium-hq-roads.json'))
      add(join(pairs,'R'+(timing-1),key+'-medium-classic-roads.json'))
    }
  }
  if(n>=74){
    const manifest='artifacts/catalog-audit/native-R'+n+'.json'
    add(manifest)
    const frames=JSON.parse(readFileSync(manifest))
    assert.equal(frames.length,96)
    const page=readFileSync('artifacts/PetitMaker-R'+n+'-HD.html','utf8')
    const embedded=new Map()
    for(const [,id,jpeg] of page.matchAll(/"([0-9a-f]{64})":"data:image\/jpeg;base64,([A-Za-z0-9+/=]+)"/g)){
      embedded.set(id,createHash('sha256').update(Buffer.from(jpeg,'base64')).digest('hex'))
    }
    const seen=new Set()
    for(const f of frames){
      assert([51,n-1,n].includes(f.round))
      assert.deepEqual([f.mode,f.width,f.height],[f.round===51?'classic':'hq',1920,1080])
      const id=f.map+'-'+f.view+'-'+f.mode
      const orig=JSON.parse(readFileSync(join(base,'audit'+f.round,id+'.json')))
      for(const k of ['sha','matrix','projection','renderer','time'])assert.deepEqual(f[k],orig[k])
      for(const [src,encoded] of [[f.digest,f.jpeg],[f.player,f.playerJpeg]]){
        assert(embedded.has(src))
        assert.equal(embedded.get(src),encoded)
      }
      seen.add(f.round+'-'+id)
    }
    assert.equal(seen.size,96)
  }
  if(n>=76){
    const dir=join(base,'trials'+n)
    const load=p=>JSON.parse(readFileSync(p+'.json'))
    const verify=(file,digest)=>{
      assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'),digest,file)
      add(file)
    }
    const ramps=load('artifacts/catalog-audit/highlight-ramp-R'+n)
    assert.equal(ramps.length,16)
    for(const r of ramps){
      assert.equal(r.ramps,12)
      assert(r.error<=1&&!r.reversed&&!r.below)
      assert.equal(r.changed>0,r.hdr&&r.variant==='day')
    }
    add('artifacts/catalog-audit/highlight-ramp-R'+n+'.json')
    const highlights=load('artifacts/catalog-audit/highlights-R'+n)
    assert.equal(highlights.length,8)
    for(const row of highlights){
      assert.equal(row.shots.length,4)
      for(const [i,r] of row.shots.entries()){
        assert(r.near>=r.red&&r.near<=r.n)
        const stem=join(base,'audit'+[51,74,n-1,n][i],row.lens+'-'+r.mode)
        assert.equal(load(stem).sha,r.sha)
        verify(stem+'.png',r.hash)
      }
    }
    add('artifacts/catalog-audit/highlights-R'+n+'.json')
    const summary=load(join(dir,'source','summary'))
    assert.deepEqual(summary.map(row=>row.key),[...'ABCDEFGHIJKL'])
    const local=load(join(dir,'source','local'))
    assert.deepEqual(local.palette,{grass:'#b1e291',sand:'#ffe793'})
    assert.deepEqual(local.results.map(row=>row.key),summary.map(row=>row.key))
    for(const [i,r] of local.results.entries()){
      assert.equal(r.sha,summary[i].sha)
      verify(join(dir,'source',r.key+'-sources.json'),r.capture)
      verify(join('artifacts','twelve',r.key+'.json'),r.save)
      const checked=r.checked.grass+r.checked.sand
      assert(r.checked.grass>0&&r.checked.sand>0)
      assert.equal(checked+Object.values(r.omitted).reduce((a,b)=>a+b,0),r.width*r.height)
      assert.deepEqual(r.passes.map(p=>p.phases),[['baseline','classic','restored'],['hq']])
      for(const p of r.passes){
        assert.equal(p.control.rejected,2)
        assert.equal(p.wrong,0)
        assert.equal(p.triangles,2*checked)
      }
    }
    for(const row of summary){
      const {surfaces,sha,identical}=load(join(dir,'source',row.key+'-sources'))
      assert.equal(sha,row.sha)
      assert.equal(sha,load(join(base,'audit'+n,row.key+'-medium-hq')).sha)
      assert.deepEqual(surfaces.map(s=>s.phase),['baseline','classic','hq','restored'])
      assert.deepEqual(surfaces.map(s=>s.summary),row.phases)
      assert(identical&&row.identical&&!row.extra.length)
      assert.deepEqual(surfaces.flatMap(s=>s.review).sort(),row.resolved.map(r=>r.note).sort())
      for(const s of surfaces)assert.deepEqual(s.errors,[])
    }
    if(n>=77){
      const margin=load(join(dir,'source','margin'))
      assert.deepEqual(margin.palette,{grass:'#b1e291',sand:'#ffe793',rim:'#f7c68c',floor:'#3f9ec9'})
      assert.deepEqual(margin.results.map(r=>r.key),summary.map(r=>r.key))
      for(const [i,r] of margin.results.entries()){
        const flat=local.results[i]
        for(const field of ['key','sha','save','capture','width','height','total'])assert.equal(r[field],flat[field])
        assert.deepEqual(r.coverage,{...flat.omitted,flat:flat.checked.grass+flat.checked.sand})
        assert.deepEqual(r.passes.map(p=>p.phases),flat.passes.map(p=>p.phases))
        for(const [j,p] of r.passes.entries()){
          assert.equal(p.batches,flat.passes[j].batches)
          assert.equal(p.cells,flat.total)
          assert.equal(p.wrong,0)
          assert.equal(p.control.rejected,2)
          assert.equal(Object.values(p.faces).reduce((a,b)=>a+b,0),p.triangles)
          assert.equal(Object.values(p.corners).reduce((a,b)=>a+b,0),3*p.triangles)
        }
      }
      const shore=load(join(dir,'shore'))
      const seen=new Set()
      for(const {id,shots,region} of shore){
        seen.add(id)
        assert.equal(shots.length,3)
        for(const [i,shot] of shots.entries()){
          const path=join(base,'audit'+[51,n-1,n][i],id+'-'+(i?'hq':'classic'))
          assert.equal(shot.sha,load(path).sha)
          if(region)verify(path+'.png',shot.hash)
        }
        if(id==='L-side'||id==='D-player')assert.equal(region.rgb,0)
      }
      assert.equal(seen.size,32)
      assert.equal(shore.filter(r=>r.region).length,4)
    }
    if(n>=78){
      const blades=load(join(dir,'blades'))
      assert.deepEqual(blades.sets.map(set=>set.height),[720,1080])
      for(const set of blades.sets){
        assert.equal(set.rows.length,32)
        assert.equal(set.pairs.classic.changed+set.pairs.classic.alpha,0)
        for(const {lens,layers} of set.rows){
          assert.equal(layers.classic51.pngSha256,layers['classic'+n].pngSha256,lens)
          for(const [id,layer] of Object.entries(layers)){
            assert.equal(layer.sha,blades.versions[id.slice(-2)])
            if(set.height===720&&['F-medium','J-focus','E-focus'].includes(lens)&&id!=='classic'+n){
              const stem=join(base,'audit'+id.slice(-2),lens+'-'+id.slice(0,-2))
              verify(stem+'.png',layer.pngSha256)
            }
          }
        }
      }
    }
    if(n>=81&&n<=92){
      // Bind the separate video players to their frame logs and actual MP4s.
      const html=readFileSync('artifacts/PetitMaker-R'+n+'-review.html','utf8')
      const movies=[...html.matchAll(/data:video\/mp4;base64,([A-Za-z0-9+/=]+)/g)]
      const review=load('artifacts/PetitMaker-R'+n+'-review')
      assert.equal(movies.length,24)
      for(const [i,{key,movieHashes}] of review.list.entries()){
        for(const [j,version] of [n-1,n].entries()){
          const mp4=readFileSync(join(base,'audit'+version,key+'-medium-hq.mp4'))
          assert(mp4.equals(Buffer.from(movies[2*i+j][1],'base64')))
          assert.equal(movieHashes[j],createHash('sha256').update(mp4).digest('hex'))
        }
      }
    }
    if(n>=89&&n<=92){
      if(n===90)add('artifacts/catalog-audit/water-R89.json')
      const trial=join(dir,'probes')
      for(const name of ['verify-study'+n,'verify-render-study','verify-sources87','verify-motion86','verify-visibility88',...(n===89?['verify-camera89']:[]),...(n>=91?['verify-vegetation92']:[]),'verify-pixels']){
        const path=join('artifacts',name+'.mjs')
        writeFileSync(path,readFileSync(new URL('./'+name+'.mjs',import.meta.url)))
        add(path)
      }
      collect(trial,/\.(md|mjs|log|patch|png|py|bundle)$/)
      add(join(base,'trials85/probes/terrain.json'))
      add(join(base,'trials87/probes/range-study/prediction.json'))
      // Keep one exact Classic image for each official camera. The
      // previous and new Classic shots must match it byte for byte.
      const classic=readdirSync(join(base,'audit'+n)).filter(x=>x.endsWith('-classic.png')).sort()
      assert.equal(classic.length,32)
      const hashes={}
      for(const file of classic){
        const ref=join(base,'audit51',file)
        add(ref)
        const bytes=readFileSync(ref)
        for(const dir of ['audit'+(n-1),'audit'+n])assert(readFileSync(join(base,dir,file)).equals(bytes),dir+'/'+file)
        hashes[file]=createHash('sha256').update(bytes).digest('hex')
      }
      const file=join(trial,'classic.json')
      writeFileSync(file,JSON.stringify(hashes,null,2)+'\n')
      add(file)
      for(const key of 'ABCDEFGHIJKL'){
        add(join(base,'trials'+(n-1)+'/source',key+'-sources.json'))
        add(join(base,'audit-pairs'+(n-1),key+'-pan.json'))
      }
    }
    if(n===88){
      const trial=join(dir,'probes')
      for(const name of ['verify-study88','verify-pixels','verify-sources87','verify-motion86','verify-subject88','verify-leaves88','verify-visibility88']){
        const path=join('artifacts',name+'.mjs')
        writeFileSync(path,readFileSync(new URL('./'+name+'.mjs',import.meta.url)))
        add(path)
      }
      collect(trial,/\.(md|mjs|patch|png|bundle)$/)
      add(join(base,'trials85/probes/terrain.json'))
      add(join(base,'trials87/probes/range-study/prediction.json'))
      add(join(base,'audit51/J-medium-classic.png'))
      for(const key of 'ABCDEFGHIJKL'){
        add(join(base,'trials87/source',key+'-sources.json'))
        add(join(base,'audit-pairs87',key+'-pan.json'))
      }
    }
    if(n===87){
      const trial=join(dir,'probes')
      for(const name of ['verify-study87.mjs','verify-sources87.mjs','verify-motion86.mjs','verify-canopy87.mjs']){
        writeFileSync(join('artifacts',name),readFileSync(new URL('./'+name,import.meta.url)))
        add(join('artifacts',name))
      }
      const bundle=join(trial,'candidates.bundle')
      const heads=execFileSync('git',['bundle','list-heads',bundle],{encoding:'utf8'})
      assert.deepEqual(heads.trim().split('\n').map(x=>x.slice(0,8)).sort(),['518bb551','a144275c','af153f64'])
      add(bundle)
      collect(trial,/\.(md|mjs|patch|png)$/)
      add('artifacts/PetitMaker-R87-effects.html')
      add(join(base,'extra-refs/P10.png'))
      add(join(base,'trials85/probes/terrain.json'))
      add(join(base,'trials86/source/summary.json'))
      for(const key of 'ABCDEFGHIJKL'){
        add(join(base,'trials86/source',key+'-sources.json'))
        add(join(base,'audit-pairs86',key+'-pan.json'))
        for(const r of [86,87])add(join(base,'audit'+r,key+'-medium-hq.png'))
      }
      add(join(base,'audit51/J-medium-classic.png'))
      for(const lens of ['G-focus','G-medium','C-medium','B-player','C-player','J-focus']){
        add(join(base,'audit51',lens+'-classic.png'))
        for(const r of [86,87])for(const mode of ['classic','hq'])add(join(base,'audit'+r,lens+'-'+mode+'.png'))
      }
      for(const stem of readdirSync(join(trial,'marine/1')).filter(f=>f.endsWith('.png'))){
        const ref=join(base,'audit86',stem)
        for(const k of ['baseline','1'])assert(readFileSync(ref).equals(readFileSync(join(trial,'marine',k,stem))))
      }
    }
    if(n===86){
      const trial=join(dir,'probes')
      for(const file of ['study','motion','depth','falls','canopy']){
        const name='verify-'+file+'86.mjs'
        writeFileSync(join('artifacts',name),readFileSync(new URL('./'+name,import.meta.url)))
        add(join('artifacts',name))
      }
      const bundle=join(trial,'candidates.bundle')
      const heads=execFileSync('git',['bundle','list-heads',bundle],{encoding:'utf8'})
      assert.deepEqual(heads.trim().split('\n').map(x=>x.slice(0,8)).sort(),['602b2a2f','7338fc87','cb0a012a','e1595533','fabc6df4'])
      add(bundle)
      add('artifacts/PetitMaker-R86-effects.html')
      add(join(base,'extra-refs/P10.png'))
      for(const lens of ['G-focus','G-medium','C-medium','B-player','C-player','J-focus']){
        for(const prefix of [join(trial,'canopy'),join(trial,'tier'),join(base,'audit85'),join(base,'audit86')]){
          add(join(prefix,lens+'-hq.png'))
        }
      }
      add(join(base,'trials85/probes/terrain.json'))
      collect(trial,/\.(json|md|mjs|cjs|sh|patch)$/)
      for(const key of 'ABCDEFGHIJKL'){
        add(join(base,'trials85/source',key+'-sources.json'))
        add(join(base,'audit-pairs85',key+'-pan.json'))
        for(const r of [85,86])add(join(base,'audit'+r,key+'-medium-hq.png'))
      }
      for(const r of [85,86]){
        for(const id of ['K-side','K-focus','J-focus'])add(join(base,'audit'+r,id+'-hq.png'))
        collect(join(trial,'weather',String(r)),/\.png$/)
      }
      for(const view of ['medium','focus','side'])add(join(base,'audit51/K-'+view+'-classic.png'))
      for(const arm of ['depth','banks']){
        for(const stem of readdirSync(join(trial,arm)).filter(f=>f.endsWith('-hq.png'))){
          if(arm==='depth'&&!/^(?:[EFG]-medium|J-focus)-hq/.test(stem))continue
          for(const dir of [join(trial,arm),join(base,'audit85'),join(base,'audit86')])add(join(dir,stem))
        }
      }
      collect(join(trial,'lens'),/\.png$/)
      collect(join(trial,'sun'),/\.png$/)
      add(join(base,'audit51/J-medium-classic.png'))
    }
    if(n>=81&&n<=85){
      const trial=join(dir,'probes')
      for(const key of 'ABCDEFGHIJKL')add(join(base,'trials'+(n-1),'source',key+'-sources.json'))
      const heads=execFileSync('git',['bundle','list-heads',join(trial,'candidates.bundle')],{encoding:'utf8'})
      const commits=new Set(heads.trim().split('\n').map(s=>s.split(' ')[0]))
      if(n===85){
        // Keep unselected probes and independent controls, including evidence
        // outside the selected crops and any unsampled views.
        assert(commits.size>0)
        for(const entry of readdirSync(dir,{recursive:true,withFileTypes:true})){
          if(entry.isDirectory())continue
          assert(entry.isFile(),entry.name+' unexpected trial link or device')
          add(join(entry.parentPath,entry.name))
        }
      }else assert.deepEqual(heads.trim().split('\n').map(s=>s.slice(0,8)).sort(),
        n===84 ? ['0247363c','54581e02','6d746027','952322bb','ef661343','f45cfc99'] :
        n===83 ? ['11cd0e2c','e3d750c8'] :
        n===82 ? ['9539e18f','a9689328','bf99595a'] : ['321806e9','4220bacd','66d0e8e3','7b215584','83251a5c','d198bc92'])
      add('artifacts/PetitMaker-R'+n+'-effects.html')
      // Include every control, even when the crop comparison uses a
      // different camera or the batch classifier left the scene untouched.
      if(n===83)collect(join(trial,'control'),/\.json$/)
      const arms=n===85?readdirSync(trial).filter(arm=>{
        const f=join(trial,arm,'results')
        if(!existsSync(f+'.json'))return false
        const rows=load(f)
        return Array.isArray(rows)&&rows.some(r=>r.png&&r.versions&&Array.isArray(r.hashes))
      }):n===84?['edge','shade','depth','fallsc']:n===83?['bough','cost']:n===81?['cost','perf']:['shoal','eaves','fast']
      for(const arm of arms){
        if(n===85){
          const folder=join(trial,arm)
          for(const file of readdirSync(folder)){
            if(!/^[A-L]-(medium|focus|side|player)-hq[.]png$/.test(file))continue
            const probe=load(join(folder,file.slice(0,-4)))
            assert(commits.has(probe.sha),file+' candidate revision')
            add(join(base,'audit84',file))
          }
        }
        for(const {png,hashes} of load(join(trial,arm,'results'))){
          verify(join(base,'audit'+(n-1),png),hashes[0])
          verify(join(trial,arm,png),hashes[1])
        }
      }
      if(n===84){
        for(const lens of ['E-medium','E-focus','E-side','C-medium','D-medium','J-focus','K-focus']){
          for(const dir of ['audit83','trials84/probes/depth','audit84']){
            const stem=join(base,dir,lens+'-hq')
            add(stem+'.png')
            add(stem+'.json')
          }
        }
      }
      collect(trial,/\.(png|sh|mjs|md|cjs|bundle)$/)
      for(const {frames} of load(join(dir,'effects')).rows){
        for(const row of frames){
          const stem=join(base,row.stem)
          verify(stem+'.png',row.hash)
          assert.equal(load(stem).sha,row.sha)
          add(stem+'.json')
        }
      }
      if(n===85)add(join(base,'audit84','D-player-hq.png'))
      if(n===85)for(const r of [84,85])add(join(base,'audit'+r,'J-focus-hq.png'))
      for(const {mode,hashes} of load(join(trial,'weather','stats'))){
        for(const [i,version] of [n-1,n].entries()){
          verify(join(trial,'weather',String(version),'J-focus-'+mode+'.png'),hashes[i])
        }
      }
    }
    if(n===80){
      for(const version of [76,79]){
        for(const key of 'ABCDEFGHIJKL')add(join(base,'trials'+version,'source',key+'-sources.json'))
      }
      const trial=join(dir,'probes')
      const bundle=join(trial,'candidates.bundle')
      const heads=execFileSync('git',['bundle','list-heads',bundle],{encoding:'utf8'})
      assert.deepEqual(heads.trim().split('\n').map(s=>s.slice(0,8)).sort(),['6dec310f','72d30607','8814cd96'])
      add(bundle)
      collect(trial,/\.(png|sh|mjs|md)$/)
      add('artifacts/PetitMaker-R80-terrace.html')
      for(const key of ['B','C','J']){
        const stem=key+'-medium-hq.png'
        const sample=join(trial,key==='J'?'market':'canopy',stem)
        assert(readFileSync(sample).equals(readFileSync(join(base,'audit79',stem))))
        add(join(base,'audit79',stem))
      }
      const frames=load(join(dir,'terrace')).scenes
      assert.deepEqual(frames.map(f=>f.lens),['E-focus','F-focus','J-focus'])
      for(const f of frames){
        for(const row of [...f.frames,f.wall,f.basket].filter(Boolean)){
          verify(row.stem+'.png',row.hash)
          assert.equal(load(row.stem).sha,row.sha)
        }
      }
      const weather=load(join(trial,'weather','stats'))
      for(const {mode,hashes} of weather){
        for(const [i,n] of [79,80].entries())verify(join(trial,'weather',String(n),'J-focus-'+mode+'.png'),hashes[i])
      }
    }
    if(n===79){
      const trial=join(dir,'control')
      add('artifacts/PetitMaker-R79-stone.html')
      collect(join(dir,'basket'),/\.(mjs|sh|md)$/)
      const bridge=load(join(dir,'bridge'))
      for(const {path,png} of bridge.sources)verify(join(base,path+'.png'),png)
      const stone=load(join(dir,'stone'))
      for(const {n,mode,png} of stone.shots)verify(join(base,'audit'+n,'J-focus-'+mode+'.png'),png)
      const bundle=join(trial,'variants.bundle')
      const heads=execFileSync('git',['bundle','list-heads',bundle],{encoding:'utf8'})
      assert.equal(heads.trim().split('\n').length,4)
      add(bundle)
      add(join(trial,'order','order.py'))
      collect(trial,/\.(png|html)$/)
      for(const name of ['river','mixed'])add(join(dir,name,name+'.html'))
      const river=load(join(dir,'river','river'))
      assert.deepEqual(river.scenes.map(s=>s.lens),['F-side','K-focus'])
      for(const {lens,shots} of river.scenes){
        for(const f of shots){
          const stem=join(base,'audit'+f.round,lens+'-'+f.mode)
          verify(stem+'.png',f.pngSha256)
          verify(stem+'.json',f.jsonSha256)
          assert(f.inventory)
        }
      }
      const light=load(join(dir,'mixed','mixed'))
      assert(light.summary.strict)
      for(const shot of light.shots){
        verify(shot.path+'.png',shot.hash)
        verify(shot.path+'.json',shot.metadataHash)
      }
      for(const family of ['slab','perf']){
        const repo=join(trial,family+'-pairs')
        for(const k of family==='slab'?'BAEK':'CGHK'){
          const raw=load(join(repo,k))
          checkPairWork(raw,raw,8)
          assert.equal(raw.key,k)
          assert.deepEqual(raw.rounds,[78,79])
          assert.equal(raw.sha[0],load(join(base,'audit78',k+'-medium-hq')).sha)
          assert.equal(raw.sha[1],load(join(trial,family==='slab'?'stable':'tree',k+'-medium-hq')).sha)
        }
      }
    }
    if(n===78){
      const controls=join(dir,'controls.bundle')
      const heads=execFileSync('git',['bundle','list-heads',controls],{encoding:'utf8'})
      assert.deepEqual(heads.trimEnd().split('\n').map(line=>line.slice(0,8)).sort(),['b39d1495','b65adda4'])
      add(controls)
      const samples=load(join(dir,'facades'))
      for(const shot of samples.shots)verify(shot.path+'.png',shot.hash)
      const trial=join(dir,'solar')
      const cfg=load(join(trial,'config'))
      verify(join(trial,'ab.mjs'),cfg.scriptHash)
      for(const key of cfg.maps){
        const run=load(join(trial,key))
        for(const mode of ['classic','hq']){
          verify(join(base,'audit77',key+'-medium-'+mode+'.png'),run.hashes[mode])
        }
      }
      add(join(trial,'frames.ndjson'))
      add(join(dir,'blade','F-medium-hq.png'))
    }
    if(n===77){
      const trial=join(dir,'offset')
      const results=load(join(trial,'results'))
      const textures=load(join(trial,'offsets'))
      assert.equal(textures.length,6)
      for(const [i,r] of textures.entries()){
        const span=1024<<Math.floor(i/2)
        assert.deepEqual([r.w,r.h],i%2?[4,span]:[span,4])
        assert.equal(r.cells,(r.w+1)*(r.h+1))
        assert.equal(r.mismatches,0)
      }
      assert.deepEqual(results.map(r=>r.key),[...'HECBG'])
      for(const {key,results:shots} of results){
        const raw=load(join(trial,'audit-pairs77',key))
        checkPairWork(raw,raw,8)
        assert.deepEqual(shots.map(x=>x.sha),raw.sha)
        assert.deepEqual(raw.sha.map(x=>x.slice(0,8)),['b3a9a5f7','8b670736'])
        assert.deepEqual(shots.map(x=>x.median),raw.medians)
        assert(shots.every(x=>x.hash===shots[0].hash&&x.changed===0))
        verify(join(base,'audit76',key+'-medium-hq.png'),shots[0].hash)
      }
    }else if(n===76){
      for(const name of ['edge','fog']){
        const trial=join(dir,name)
        const results=load(join(trial,'results'))
        assert.deepEqual(results.map(r=>r.key),[...'EBCG'])
        for(const {key,results:shots} of results){
          const raw=load(join(trial,'audit-pairs76',key))
          assert.deepEqual(shots.map(x=>x.sha),raw.sha)
          assert.deepEqual(raw.sha.map(x=>x.slice(0,8)),['32c784c4',name==='fog'?'5cbf6bee':'a0519b55'])
          assert.deepEqual(shots.map(x=>x.median),raw.medians)
          assert(shots.every(x=>x.hash===shots[0].hash&&x.changed===0))
          // All trial and control PNGs are identical. Preserve just one
          // archive entry for each view, with the independent metadata.
          const file=key+'-medium-hq.png'
          verify(join(base,'audit75',file),shots[0].hash)
        }
      }
      const fire=load(join(dir,'fire','results'))
      assert(fire.checks.complete&&fire.frames.length===12)
      for(const f of fire.frames){
        const path=join(dir,'fire',f.name)
        assert.equal(f.sha,load(path).sha)
        verify(path+'.png',f.pngSHA256)
        verify(path+'.json',f.metadataSHA256)
      }
    }
    collect(dir,/\.(json|patch)$/)
  }
  if(n===75){
    const trials=join(base,'trials75')
    const load=file=>JSON.parse(readFileSync(file))
    const verify=(file,digest)=>{
      assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'),digest)
      add(file)
    }
    const timing=join(trials,'timing')
    const cases=load(join(timing,'results.json'))
    assert.deepEqual(cases.map(r=>r.key),[...'CABGK'])
    for(const {key,results} of cases){
      const raw=load(join(timing,'audit-pairs75',key+'.json'))
      assert.deepEqual(results.map(r=>r.sha),raw.sha)
      assert.deepEqual(results.map(r=>r.median),raw.medians)
      for(const [i,r] of results.entries()){
        assert.equal(r.changed,0)
        const file=key+'-medium-hq.png'
        verify(join(timing,'audit-pairs75','R'+raw.rounds[i],file),r.hash)
        if(i)verify(join(timing,'audit'+raw.rounds[i],file),r.hash)
      }
    }
    const clips='artifacts/catalog-audit/highlights-R75.json'
    const ramp='artifacts/catalog-audit/highlight-ramp-R75.json'
    add(clips)
    add(ramp)
    for(const [path,file] of [[join(base,'audit75'),clips],...['sun','shared'].map(tag=>[join(trials,tag),join(trials,tag,'clips.json')])]){
      const samples=load(file)
      assert.equal(samples.length,7)
      for(const {lens,shots} of samples){
        assert.equal(shots.length,3)
        for(const [i,shot] of shots.entries()){
          verify(join([join(base,'audit51'),join(base,'audit74'),path][i],lens+'-'+shot.mode+'.png'),shot.hash)
        }
      }
    }
    for(const file of [ramp,join(trials,'shared','ramp.json')]){
      const rows=load(file)
      assert.equal(rows.length,16)
      for(const r of rows){
        assert(r.error<=1&&r.below===0&&r.reversed===0)
        assert.equal(r.changed>0,r.hdr&&r.variant==='day')
      }
    }
    for(const tag of ['sun','shared']){
      const dir=join(trials,tag)
      const shots=readdirSync(dir).filter(f=>f.endsWith('-hq.png'))
      assert.equal(shots.length,tag==='sun'?32:15)
      for(const f of shots){
        const file=f.replace('.png','.json')
        const trial=load(join(dir,file)),original=load(join(base,'audit74',file))
        for(const k of ['map','view','width','height','time','renderer','projection','matrix','objects','profile','calls','triangles']){
          assert.deepEqual(trial[k],original[k])
        }
        assert.deepEqual(trial.replacements,[])
        assert.equal(trial.sha.slice(0,8),tag==='sun'?'17566eb8':'27a4ec61')
      }
    }
    for(const key of 'JI'){
      const file=mode=>join(trials,'switch',key+'-medium-'+mode)
      const initial=load(file('hq')+'.json')
      for(const mode of ['night','sunset','snow','classic','day']){
        const frame=load(file(mode)+'.json')
        for(const k of ['sha','map','view','renderer','width','height','objects','matrix','projection','time','lite']){
          assert.deepEqual(frame[k],initial[k])
        }
        assert.deepEqual(frame.replacements,[])
        if(mode!=='classic')assert.equal(frame.profile.environment,mode)
      }
      const png=mode=>readFileSync(file(mode)+'.png')
      assert(png('hq').equals(png('day')))
      assert(png('classic').equals(readFileSync(join(base,'audit51',key+'-medium-classic.png'))))
      for(const mode of ['night','sunset','snow'])assert(!png(mode).equals(png('hq')))
    }
    for(const {view,images} of load(join(trials,'sand','regions.json'))){
      for(const [i,dir] of ['audit51','audit74','audit75','trials75/sand'].entries()){
        verify(join(base,dir,view+(i===0?'-classic':'-hq')+'.png'),images[i].hash)
      }
    }
    for(const id of ['c3f6c631','263ce186','ad1f5df5','17566eb8','27a4ec61'])add(join(trials,id+'.patch'))
    collect(trials,/\.(png|json)$/)
  }
  if(n===74){
    for(const key of 'ABKCG'){
      const name=key+'-medium-hq'
      const path=join(base,'trials74','draw',name)
      const orig=JSON.parse(readFileSync(join(base,'audit74',name+'.json')))
      const frame=JSON.parse(readFileSync(path+'.json'))
      for(const k of ['sha','view','map','mode','profile','time','renderer','projection','matrix','lite','width','height','calls','triangles']){
        assert.deepEqual(frame[k],orig[k])
      }
      const trial=JSON.parse(readFileSync(path+'-groups.json'))
      assert.equal(trial.sha,orig.sha)
      assert.equal(trial.rows.length,36)
      for(const group of ['full','land','trees','otherModels','roads','contacts']){
        const s=trial.rows.filter(r=>r.omit===group)
        assert.equal(s.length,6)
        for(const r of s)assert.equal(r.calls+r.skipped,orig.calls)
        const times=s.map(r=>r.ms).sort((a,b)=>a-b)
        assert.equal(trial.medians[group],(times[2]+times[3])/2)
      }
      add(path+'.json')
      add(path+'-groups.json')
      add(path+'.png')
    }
    for(const run of ['depth','light']){
      const dir=join(base,'trials74',run)
      const result=JSON.parse(readFileSync(join(dir,'results.json')))
      assert.deepEqual(result.rows.map(r=>r.key),['C','G'])
      for(const rev of result.revisions.slice(1))add(join(dir,rev+'.patch'))
      for(const {key,shots} of result.rows){
        for(const mode of ['classic','hq']){
          for(const [i,shot] of shots[mode].entries()){
            const file=join(dir,'audit'+(73+i),key+'-medium-'+mode+'.png')
            assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'),shot.hash)
          }
        }
      }
      collect(dir,/\.(?:png|json|patch)$/)
    }
  }
  if(n>=73){
    const proof='artifacts/catalog-audit/road-landings-R'+n+'.json'
    add(proof)
    for(const {lens,samples} of JSON.parse(readFileSync(proof))){
      for(const {n,mode,hash} of samples){
        const file=join(base,'audit'+n,lens+'-'+mode+'.png')
        assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'),hash)
        add(file)
      }
    }
  }
  if(n>=73&&!single)add('artifacts/catalog-audit/road-alpha-R'+n+'.json')
  if(n===72){
    add('artifacts/catalog-audit/road-alpha-R72.json')
    add('artifacts/catalog-audit/crown-trial-R72.json')
    for(const id of [71,72])add(join(base,'audit'+id,'C-player-hq.png'))
  }
  if(n===71){
    add("artifacts/catalog-audit/tree-motion-R71.json")
    for(const id of [70,71])collect(join(base,"audit"+id+"-raw"),/^[A-L]-medium-hq(?:-raw-[0-7][.]png|-video[.]json|[.]mp4|[.]png)$/)
    const dir=join(base,'audit71-components')
    const trials=JSON.parse(readFileSync(join(dir,'results.json')))
    assert.deepEqual(trials.rows.map(r=>r.key),['C','G'])
    for(const row of trials.rows){
      assert.equal(row.medians.length,4)
      for(const frame of row.tests){
        for(const [i,metric] of frame.metrics.entries()){
          const name=join(dir,'audit'+(70+i),frame.name+'.png')
          assert.equal(createHash('sha256').update(readFileSync(name)).digest('hex'),metric.digest)
        }
      }
    }
    collect(dir,/\.(?:json|png|patch)$/)
    add(join(dir,'both.patch'))
  }
  if(n>=70){
    const baseline=JSON.parse(readFileSync('artifacts/catalog-audit/capture-hashes-R'+n+'.json'))
    const originals=baseline.filter(x=>x.original)
    assert.equal(originals.length,32)
    for(const x of originals){
      assert(x.name.endsWith('-classic.png'))
      assert.equal(x.original.digest,x.current,x.name+' differs from Classic R51')
    }
  }
  if(n===70){
    for(const dir of ['audit70-coverage','audit70-warm-coverage']){
      for(const ext of ['.json','.png'])add(join(base,dir,'K-medium-classic'+ext))
      if(dir.includes('warm'))for(const mode of ['classic','hq'])add(join(base,dir,'A-medium-'+mode+'.json'))
      const sha=file=>JSON.parse(readFileSync(join(base,file))).sha
      const control=sha(dir+'/K-medium-classic.json'),capture=sha('audit70/K-medium-classic.json')
      if(control!==capture){
        for(const id of [control,capture])assert.match(id,/^[a-f0-9]{40}$/)
        execFileSync('git',['diff','--quiet',control,capture,'--','.',':(exclude)src/__tests__'])
      }
    }
    add('artifacts/catalog-audit/edge-coverage-R70.json')
    add('artifacts/catalog-audit/crown-trial-R70.json')
    add('artifacts/judge70-facets/C.json')
    collect(join(base,'audit70-facets'),/^C-.*(?:[.]json|[.]png|[.]mp4)$/)
    for(const id of [69,70])add(join(base,'audit'+id,'C-player-hq.png'))
  }
  if(n===69){
    for(const id of [68,69])add('artifacts/catalog-audit/light-R'+id+'.json')
    const checks=[51,69].map(id=>{
      const probe=join(base,'audit'+id+'-coverage','K-medium-classic')
      add(probe+'.json')
      add(probe+'.png')
      const shot=JSON.parse(readFileSync(probe+'.json'))
      const frame=JSON.parse(readFileSync(join(base,'audit'+id,'K-medium-classic.json')))
      for(const k of ['sha','view','mode','matrix','projection','renderer','time','calls','triangles'])assert.deepEqual(shot[k],frame[k])
      return shot.coverage
    })
    assert(checks[0]&&checks[1])
    assert.deepEqual(checks[0],checks[1])
    for(const id of [51,69]){
      const dir=join(base,'audit'+id+'-warm-coverage')
      for(const capture of ['A-medium-classic','A-medium-hq','K-medium-classic'])add(join(dir,capture+'.json'))
      add(join(dir,'K-medium-classic.png'))
    }
    for(const ext of ['.json','.png'])add(join(base,'audit69-order-coverage','K-medium-classic'+ext))
    add('artifacts/catalog-audit/edge-coverage-R69.json')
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
  if(n>=65)add('artifacts/catalog-audit/tree-geometry-R'+n+'.json')
  collect(join(base,'audit'+n),/\.json$/)
}
const stem='artifacts/PetitMaker-'+(single?'':'R58-')+'R'+end+'-data'
if(single&&end>=77){
  const tool=stem+'-verify.mjs'
  writeFileSync(tool,readFileSync(new URL('./verify-packed-review.mjs',import.meta.url)))
  add(tool)
}
const entries=[...files].sort()
writeFileSync(stem+'.sha256',entries.map(file=>createHash('sha256').update(readFileSync(file)).digest('hex')+'  '+file+'\n').join(''))
// Build afresh to avoid stale entries if a source was removed on a rerun.
const tmp=stem+'-'+process.pid+'.zip'
assert(!existsSync(tmp))
execFileSync('zip',['-q','-X',tmp,'-@'],{input:[...entries,stem+'.sha256'].join('\n')+'\n'})
execFileSync('unzip',['-tq',tmp])
renameSync(tmp,stem+'.zip')
console.log(entries.length,'files checked',stem+'.zip')
