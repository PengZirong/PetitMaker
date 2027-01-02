import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'

// Use the archive's manifest-aware vis and rgba helpers. rgba returns decoded
// PNG scanlines with a leading filter byte. WebGL readPixels is bottom-up.
export function checkMotion86({vis,rgba},options={}){
  const {
    stableRange=false,round=88,range=false,unchanged=false,trial=true,visual=!trial,defer=true,cut=true,reverse=false,
    keys='ABCDEFGHIJKL',batches=trial?['G','FEDJCKLBHAI']:undefined,
    pairs=trial?'trials86/probes/settle/':'audit-pairs86/',
    shots=trial?pairs:'audit86/',retry='audit-pairs86-reverse/',
    revision=trial?'7338fc87345cf0db4a2f002027958e910ba6112f':undefined,
    lookup=vis,decode=rgba,includeTrialPng=false,
  }=options
  const sha85='733c96e7b2ab135281e914de7f10ffb82e4b0236'
  const sha84='ebd894b19ebef7a0e91001b795a118726e5e3511'
  const sha51='e2a582f64681765fe6d34721b9de4ef37b0a43ae'
  const sha86='bf9a4602f89f4d5c1552e91e83e7203c5c4e3e01'
  if(stableRange)assert(range&&!trial)
  const sha87='371dedf9f50b8a67626f240506c228695d1d95dd'
  const released={84:sha84,85:sha85,86:sha86,87:sha87,88:'4072bc5a67591e7d583a057946e659d2ce2dfbe8',89:'2f3b0ee6323f8c263239f15f5e7473fe949009ca',90:'a01eab3300ebbdc80bd78d817b4d5468df65a730',91:'ff5cba2f643e57066385b59936136e449720ceb1'}
  const end=stableRange?round:range?87:86
  if(stableRange)assert([88,89,90,91,92].includes(end))
  const ids=[end-1,end],shas=[released[end-1],revision],steps=[.25,.25,.25,.25,-.25,-.25,-.25,-.25]
  assert.match(revision,/^[0-9a-f]{40}$/)
  assert.notEqual(revision,shas[0])
  assert.match(keys,/^[A-L]+$/)
  assert.equal(new Set(keys).size,keys.length)
  assert(!trial||(!visual&&defer),'terrain trial must preserve all pixels and defer compaction')
  const offsets=new Map()
  if(batches){
    assert.deepEqual([...batches.join('')].sort(),[...keys].sort())
    for(const group of batches)[...group].forEach((key,i)=>offsets.set(key,i%2))
  }
  // R87 admits delayed restores during a pan. Bind each of them to
  // independently replayed per-chunk events, including the two stop frames.
  const expectedRange=range?lookup('trials87/probes/range-study/prediction'):null
  const records=lookup('trials85/probes/terrain')
  assert.equal(records.length,32)
  assert.equal(new Set(records.map(r=>r.name)).size,32)
  const int=(x,min=0)=>Number.isSafeInteger(x)&&x>=min
  const positive=x=>Number.isFinite(x)&&x>0
  const median=xs=>{
    assert(xs.length>0&&xs.length%2===0&&xs.every(positive))
    const s=xs.slice().sort((a,b)=>a-b)
    return (s[s.length/2-1]+s[s.length/2])/2
  }
  const sum=(xs,get)=>xs.reduce((a,b)=>a+get(b),0)
  const ordered=(n,offset)=>Array.from({length:n},(_,j)=>(j+offset)%2?ids.slice().reverse():ids).flat()
  function time(ms,{submitMs,readMs}){
    assert(positive(ms)&&[submitMs,readMs].every(v=>Number.isFinite(v)&&v>=0))
    assert(Math.abs(ms-submitMs-readMs)<1e-6)
  }
  function pixels(stem){
    const raw=decode('artifacts/visual-regression/'+stem)
    assert.equal(raw.length,720*5121)
    const h=createHash('sha256')
    for(let i=719;i>=0;i--)h.update(raw.subarray(5121*i+1,5121*(i+1)))
    return h.digest('hex')
  }
  function fields(a,b,names,label){
    for(const name of names){
      assert.notEqual(a[name],undefined,label+' '+name)
      assert.deepEqual(a[name],b[name],label+' '+name)
    }
  }
  const scene=['objects','time','renderer','width','height','angle','fov','matrix','projection','lite']
  const camera=['matrix','projection','calls']
  const fixedShots=['map','mode','view','profile','replacements','trees','triangles','calls',...scene]
  function staticBatch(path,key,frames,classic,offset,back){
    const raw=lookup(path+key),bound=lookup(path+key+'-bindings'),count=back?12:8
    assert.equal(raw.key,key)
    assert.deepEqual(raw.rounds,ids)
    assert.deepEqual(raw.sha,shas)
    assert.deepEqual(raw.launch,back?ids.slice().reverse():ids)
    assert.deepEqual(raw.order,ordered(count,offset))
    assert.deepEqual(raw.calls,frames.map(f=>f.calls))
    assert.deepEqual(raw.triangles,frames.map(f=>f.triangles))
    fields(raw.classic,classic,[...scene,'calls','triangles','trees','replacements'],key+' Classic')
    assert.equal(raw.classic.sha,shas[0])
    assert.equal(raw.classic.times.length,count)
    assert.equal(raw.classic.median,median(raw.classic.times))
    for(const group of [raw.series,raw.intervals,raw.materials,raw.work,bound.hq])assert.equal(group.length,2)
    assert.deepEqual(raw.materials,bound.materials)
    for(const i of [0,1]){
      assert.equal(raw.series[i].length,count)
      assert.equal(raw.intervals[i].length,count)
      raw.series[i].forEach((ms,j)=>time(ms,raw.intervals[i][j]))
      const m=raw.materials[i],h=bound.hq[i],w=raw.work[i]
      assert.equal(m.round,ids[i])
      assert.deepEqual(m.changes,[])
      assert.equal(m.groups,Object.keys(bound.stockPaint).length)
      assert(m.groups>0)
      assert.deepEqual(h.bindings,bound.stockPaint)
      assert.deepEqual(m.meadow,h.meadow)
      assert.deepEqual(h.work,w)
      assert.equal(w.identical,true)
      fields(w,frames[i],['width','height','calls','triangles'],key+' work')
      assert.equal(w.draws,w.calls+1)
      assert.deepEqual([w.shadowDraws,w.allocations,w.textureWrites],[0,0,0])
      assert.deepEqual([w.uploads,w.uploadBytes],[0,0])
      assert.equal(w.blits.length,1)
      assert(w.blits[0].color&&w.blits[0].depth)
    }
    const medians=raw.series.map(median)
    assert.deepEqual(raw.medians,medians)
    const wins=raw.series[1].filter((x,i)=>x<raw.series[0][i]).length
    const changePct=100*(medians[1]/medians[0]-1)
    assert.deepEqual(raw.comparisons,[{from:ids[0],to:ids[1],changePct,wins}])
    const result={classic:raw.classic.median,medians,wins,changePct,calls:raw.calls}
    if(!trial){
      // Retain both orders separately. With 8 or 12 observations both
      // nearest-rank percentiles are maxima, not robust tail estimates.
      assert.equal(raw.resources.length,2)
      result.profiles=ids.map((id,i)=>{
        const record=lookup(path+'R'+id+'/'+key+'-medium-hq')
        fields(record,frames[i],[...fixedShots,'sha'],key+' timing capture R'+id)
        const {memory,loadMs,switchMs,triangles}=record
        assert.deepEqual(raw.resources[i],{memory,loadMs,switchMs})
        assert(int(loadMs)&&int(switchMs)&&int(memory.geometries,1)&&int(memory.textures,1))
        const sorted=raw.series[i].slice().sort((a,b)=>a-b)
        return {id,memory,loadMs,switchMs,triangles,count,
          fps:1000*count/sorted.reduce((a,b)=>a+b,0),
          p95:sorted[Math.ceil(.95*count)-1],p99:sorted[Math.ceil(.99*count)-1]}
      })
    }
    return result
  }
  function groupStats(group){
    return {ms:sum(group,f=>f.ms),writes:sum(group,f=>f.writes),bytes:sum(group,f=>f.indexBytes)}
  }
  function row(key){
    const file=key+'-medium-hq'
    const stems=['audit'+ids[0]+'/'+file,shots+file]
    const frames=stems.map(p=>lookup(p))
    const classic=lookup('audit51/'+key+'-medium-classic')
    assert.equal(classic.sha,sha51)
    const terrain=records.find(r=>r.name===file)
    assert(terrain&&int(terrain.indicesBytes,1)&&terrain.indicesBytes%6===0)
    assert.equal(terrain.predicted,terrain.base-terrain.saved)
    assert.equal(terrain.saved,sum(terrain.groups,g=>g.delta))
    assert.equal(terrain.groups.length,new Set(terrain.groups.map(g=>[...g.chunk,g.role].join('/'))).size)
    for(const group of terrain.groups){
      assert(int(group.delta,96)&&int(group.kept,3)&&group.kept%3===0)
      assert.equal(group.delta,(group.stop-group.start-group.kept)/3)
      assert.match(group.digest,/^[0-9a-f]{64}$/)
    }
    for(const [i,f] of frames.entries()){
      assert.equal(f.sha,shas[i])
      assert.deepEqual([f.map,f.view,f.mode,f.width,f.height,f.time,f.lite],[key,'medium','hq',1280,720,2,false])
      assert.deepEqual(f.replacements,[])
      assert.deepEqual(f.profile,{...classic.profile,remodel:false})
      assert(int(f.calls,1)&&f.triangles===terrain.predicted)
      for(const m of [f.matrix,f.projection])assert(m.length===16&&m.every(Number.isFinite))
      fields(f,classic,scene,key+' lens')
    }
    fields(frames[1],frames[0],fixedShots,key+' HQ')
    if(cut){
      const f=frames[1],probe=f.cut
      assert(probe&&positive(probe.ms)&&probe.identical===true)
      assert.equal(probe.calls,f.calls)
      assert(int(probe.triangles,f.triangles)&&probe.triangles<=terrain.base)
    }
    const offset=offsets.get(key)??ids.indexOf(lookup(pairs+key).order[0])
    assert(offset===0||offset===1)
    const fixed=staticBatch(pairs,key,frames,classic,offset,false)
    const repeat=reverse?staticBatch(retry,key,frames,classic,1-offset,true):null
    const p=lookup(pairs+key+'-pan'),s=lookup(pairs+key+'-settle')
    for(const sample of [p,s]){
      assert.equal(sample.key,key)
      assert.deepEqual(sample.rounds,ids)
      assert.deepEqual(sample.sha,shas)
    }
    assert.deepEqual(p.steps,steps)
    assert.deepEqual(p.sequence,ordered(8,offset))
    assert.deepEqual(s.settleOrder,ordered(2,offset))
    assert.deepEqual(p.framesByVersion.map(xs=>xs.length),[8,8])
    assert.deepEqual(s.settle.map(xs=>xs.length),[2,2])
    const prior=lookup('audit-pairs'+ids[0]+'/'+key+'-pan')
    if(range){
      assert.equal(expectedRange[key].length,10)
      assert.equal(expectedRange[key][8].tested,0)
      assert(expectedRange[key][8].baselineTested>0)
      assert.equal(expectedRange[key][9].tested,0)
    }
    assert.equal(prior.key,key)
    assert.deepEqual(prior.sha,[released[end-2],released[end-1]])
    assert.deepEqual(prior.rounds,[end-2,end-1])
    assert.deepEqual(prior.steps,steps)
    assert.deepEqual(prior.framesByVersion.map(xs=>xs.length),[8,8])
    const refHash=pixels(stems[0])
    const hashes=[refHash,trial&&!includeTrialPng?refHash:pixels(stems[1])]
    if(!visual)assert.equal(hashes[1],hashes[0])
    const paths=p.framesByVersion.map((pan,i)=>pan.concat(s.settle[i]))
    const compare=['dx',...camera,'triangles','writes','indexBytes','hash']
    const summary=paths.map((all,i)=>{
      const pan=p.framesByVersion[i],stop=s.settle[i]
      let x=frames[i].matrix[12]
      for(const [j,f] of all.entries()){
        const dx=steps[j]??0
        assert.equal(f.dx,dx)
        x+=dx
        const expected=frames[i].matrix.slice()
        expected[12]=x
        assert.deepEqual(f.matrix,expected,key+' trajectory '+j)
        assert.deepEqual(f.projection,frames[i].projection)
        assert.match(f.hash,/^[0-9a-f]{64}$/)
        time(f.ms,f)
        assert(int(f.calls,1)&&int(f.triangles,1))
        assert(int(f.writes)&&int(f.indexBytes)&&f.indexBytes%6===0)
        assert((f.writes===0)===(f.indexBytes===0)&&f.indexBytes>=6*f.writes)
        if(range){
          const forecast=expectedRange[key][j]
          if(stableRange){
            // Both versions keep the compacted R87 index spans even when
            // their leaf lighting (and thus their output pixels) differs.
            fields(f,forecast,['triangles','writes','indexBytes'],key+' range '+j)
          }else if(unchanged&&i===1){
            fields(f,paths[0][j],compare,key+' identical work '+j)
          }else if(i===1){
            fields(f,forecast,['triangles','writes','indexBytes'],key+' replay '+j)
            assert(int(forecast.reduction))
            assert.equal(paths[0][j].triangles-f.triangles,forecast.reduction)
          }
          if(j<8){
            const baseline=prior.framesByVersion[1][j]
            fields(f,baseline,camera,key+' R'+ids[0]+' step '+j)
            if(i===0)fields(f,baseline,compare,key+' baseline step '+j)
            if(!visual)assert.equal(f.hash,paths[0][j].hash,key+' range pixels '+j)
            if(j<3)assert.equal(f.hash,pan[6-j].hash,key+' retrace '+j)
          }
        }else if(j<8){
          const [wide,tight]=prior.framesByVersion.map(v=>v[j])
          fields(f,wide,camera,key+' R84 step '+j)
          fields(f,tight,camera,key+' R85 step '+j)
          if(i===0)fields(f,tight,compare,key+' baseline step '+j)
          if(!visual)assert.equal(f.hash,paths[0][j].hash,key+' moving pixels '+j)
          if(j<3)assert.equal(f.hash,pan[6-j].hash,key+' retrace '+j)
          if(i===1&&defer){
            assert(f.triangles>=tight.triangles&&f.triangles<=wide.triangles)
            // One restoration of the original buffers at departure. This
            // short path is expected to have no further index writes until
            // the first stationary draw. A newly packed chunk would be a
            // reason to inspect the evidence, not to discard that frame.
            const departing=j===0?[terrain.groups.length,terrain.indicesBytes]:[0,0]
            assert.deepEqual([f.writes,f.indexBytes],departing,key+' moving uploads '+j)
          }else fields(f,tight,['triangles','writes','indexBytes'],key+' compact '+j)
        }
        if(j>=7){
          fields(f,frames[i],camera,key+' return '+j)
          assert.equal(f.hash,hashes[i],key+' return pixels '+j)
          if(j>=8||(!range&&i===0)||!defer)assert.equal(f.triangles,frames[i].triangles)
        }
        if(range&&j===8){
          const moving=groupStats(pan)
          assert.deepEqual([f.writes,f.indexBytes],[moving.writes,moving.bytes],key+' restore')
          assert(moving.writes<=terrain.groups.length&&moving.bytes<=terrain.indicesBytes)
        }else if(j>=8){
          const resume=i===1&&defer&&j===8
          const expected=resume?[terrain.groups.length,terrain.indicesBytes]:[0,0]
          assert.deepEqual([f.writes,f.indexBytes],expected,key+' settle '+j)
        }
      }
      const moving=groupStats(pan)
      const extra=range?{triangles:sum(pan,f=>f.triangles),submit:sum(all,f=>f.submitMs)}:{}
      return {...moving,...extra,median:median(pan.map(f=>f.ms)),first:groupStats([pan[0]]),
        continuous:groupStats(pan.slice(1)),settle:stop.map(f=>groupStats([f])),total:groupStats(all)}
    })
    const mismatched=p.framesByVersion[0].filter((f,j)=>f.hash!==p.framesByVersion[1][j].hash).length
    return {key,fixed,repeat,summary,mismatched}
  }
  const pan=[...keys].map(row)
  const totals=[0,1].map(i=>{
    const combine=get=>Object.fromEntries(['ms','writes','bytes'].map(k=>[k,sum(pan,r=>get(r.summary[i])[k])]))
    return {fixed:sum(pan,r=>r.fixed.medians[i]),classic:sum(pan,r=>r.fixed.classic),
      reverse:reverse?sum(pan,r=>r.repeat.medians[i]):null,median:sum(pan,r=>r.summary[i].median),
      first:combine(s=>s.first),continuous:combine(s=>s.continuous),moving:combine(s=>s),
      settle:[0,1].map(j=>combine(s=>s.settle[j])),total:combine(s=>s.total)}
  })
  const pct=(a,b)=>100*(b/a-1)
  const [a,b]=totals
  return {pan,totals,fixedSamples:pan.length*(24+(reverse?36:0)),movingSamples:pan.length*16,
    settleSamples:pan.length*4,fixedWins:sum(pan,r=>r.fixed.wins),reverseWins:reverse?sum(pan,r=>r.repeat.wins):null,
    fixedPct:pct(a.fixed,b.fixed),reversePct:reverse?pct(a.reverse,b.reverse):null,
    medianPct:pct(a.median,b.median),tenFramePct:pct(a.total.ms,b.total.ms),
    indexBytesPct:pct(a.total.bytes,b.total.bytes),mismatched:sum(pan,r=>r.mismatched)}
}
