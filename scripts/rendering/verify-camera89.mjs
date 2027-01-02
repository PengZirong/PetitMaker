// Node only. Run "node verify.mjs OUT" independently after capture.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,existsSync,readdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
export const digest=b=>createHash('sha256').update(b).digest('hex')
const read=path=>JSON.parse(readFileSync(path))
const baseline='4072bc5a67591e7d583a057946e659d2ce2dfbe8'
const targets={F:'seq1xr',J:'J29',K:'K1'}
export function sequence(keys,pairs,mode){
  assert(/^[FJK]+$/.test(keys)&&new Set(keys).size===keys.length)
  assert(Number.isInteger(pairs)&&pairs>=2&&pairs<=24&&pairs%2===0,'use an even pair count from 2 through 24')
  assert(['classic','hq'].includes(mode))
  const jobs=[]
  for(let i=0;i<pairs;i++)for(let j=0;j<keys.length;j++){
    const key=keys[(j+i)%keys.length]
    const order=(keys.indexOf(key)+i)%2?[89,88]:[88,89]
    for(const version of order)jobs.push({tag:(i+1)+'-'+key+'-'+version,pair:i+1,key,version})
  }
  return jobs
}
export function files(key,mode){
  const detail=key+'-detail87-'+mode,subject=key+'-subject88-'+mode
  return [detail+'.png',detail+'.json',subject+'.json',...(key==='K'?[]:[subject+'.png'])]
}
const median=xs=>{
  const s=xs.slice().sort((a,b)=>a-b)
  assert(s.length&&s.every(Number.isFinite))
  return (s[(s.length-1)>>1]+s[s.length>>1])/2
}
const equal=(a,b,keys,label)=>{
  for(const k of keys){
    assert(Object.hasOwn(a,k)&&Object.hasOwn(b,k),label+' missing '+k)
    assert.deepEqual(a[k],b[k],label+' '+k)
  }
}
const pose=p=>[p.fov,...[p.eye,p.target].flatMap(q=>[q.x,q.y,q.z])]
const valid=x=>Number.isFinite(x)&&x>=0
function shotCheck(f,ref,name){
  equal(f,ref,['map','mode','view','time','objects','width','height','matrix','projection','angle','fov',
    'renderer','lite','profile','inventory','replacements','trees'],name)
  assert.deepEqual([f.width,f.height,f.time,f.lite,f.replacements,f.profile.remodel,
    f.profile.environment,f.inventory.strict,f.inventory.strictNormals],[1280,720,2,false,[],false,'day',true,true],name)
  assert(f.calls>0&&f.triangles>0&&f.times.length===1)
  if(f.mode==='hq'||f.view==='subject88')assert.equal(f.cut.identical,true,name)
}
export function checkRecord({detail,subject,state},ref,job,pin,mode){
  const {version,key,tag}=job
  for(const part of [detail,subject,state])assert.deepEqual([part.map,part.mode,part.sha],[key,mode,pin[version].sha],tag)
  assert.equal(detail.view,'detail87')
  shotCheck(detail,ref.detail,tag+' detail')
  const s=subject.subject
  assert.equal(s.id,targets[key])
  assert(!('from' in s),'replay cannot be timed as a solve')
  equal(s,ref.subject.subject,['id','before','preset','active','centred'],tag+' solved pose')
  assert(s.queryMs.length===4&&s.queryMs.every(valid),tag)
  if(key==='K'){
    assert.equal(s.preset,null)
    assert.deepEqual(s.before,s.active)
  }else{
    assert.equal(subject.view,'subject88')
    assert.equal(subject.settled,true)
    shotCheck(subject,ref.subject,tag+' subject')
    equal(s,ref.subject.subject,['restored','error'],tag+' restore')
    const a=pose(s.before),b=pose(s.restored)
    const error=Math.max(...a.map((v,i)=>Math.abs(v-b[i])))
    assert.equal(error,s.error)
    assert(error<1e-7)
  }
  const {before,after}=state
  assert.deepEqual([before.built,before.solids,before.partialApi,before.waiting,after.waiting],
    [false,false,version===89,0,0],tag+' cold state')
  assert.equal(before.origin,after.origin)
  assert.equal(before.objects,detail.objects)
  assert(before.groups>=Object.keys(detail.inventory.meshes).length)
  const full=key!=='K'&&version===88,part=key!=='K'&&version===89
  assert.deepEqual([after.built,after.solids,after.reusedFull,after.reusedSolids,after.retained,after.cleared],
    [full,part,full,part,true,true],tag+' world reuse')
  assert.deepEqual(after.before,after.after)
  assert.deepEqual(after.before,s.restored??s.before)
  assert(valid(after.ms))
  const [cold,...warm]=s.queryMs
  return {tag,pair:job.pair,version,cold,warm,laterWorld:after.ms,sum:cold+after.ms,error:s.error??null}
}
function compare(rows,field){
  const split=[88,89].map(v=>rows.filter(r=>r.version===v))
  const values=split.map(group=>group.map(r=>r[field]))
  const ms=values.map(median)
  const wins=values[0].filter((x,i)=>values[1][i]<x).length
  const pct=([a,b])=>a>0?100*(b/a-1):null
  const byOrder=[88,89].map(first=>{
    const filtered=rows.filter(r=>rows.find(x=>x.pair===r.pair).version===first)
    const medians=[88,89].map(v=>median(filtered.filter(r=>r.version===v).map(r=>r[field])))
    return {first,ms:medians,pct:pct(medians)}
  })
  return {ms,pct:pct(ms),wins,byOrder}
}
export function verify(root,partial=false){
  const plan=read(join(root,'plan.json'))
  const {keys,pairs,mode,pin,reference}=plan
  assert.deepEqual(sequence(keys,pairs,mode),plan.jobs)
  assert.equal(pin[88].src,'dd7781cbfd35de0c92f1db82cd82273a5e8f3503')
  assert.notEqual(pin[89].src,pin[88].src)
  assert.equal(pin[89].public,pin[88].public)
  assert.equal(plan.scripts['capture.mjs'],'866b9b2483fd663e713fcf1b27d9c3190c9f76ed9e483346bb6a3a8a6c0af262')
  assert.equal(plan.scripts['audit-subject.mjs'],'a7e506d46613bfe3c6bd710da82e8bbeed3682b49e00f98c33f2ee182d4fa125')
  assert.deepEqual(plan.env,{QUALITY:'full',WIDTH:'1280',HEIGHT:'720',SAMPLES:'1',START_POSED:'1',WARM_SMALL:'1',
    STRICT_CATALOG:'1',STRICT_NORMALS:'1',CHECK_SETTLE:'1',CHECK_SUBJECT:'1',MODES:mode})
  const references={},frames=new Set(),origins=new Set(),data={},worlds={},images={}
  const load=(file,sha)=>{
    const bytes=readFileSync(file)
    assert.equal(digest(bytes),sha,file)
    return JSON.parse(bytes)
  }
  for(const key of keys){
    const source=name=>load(join(root,'ref',name),reference[name])
    const detail=source(key+'-detail87-'+mode+'.json'),subject=source(key+'-subject88-'+mode+'.json')
    assert.equal(detail.sha,baseline);assert.equal(subject.sha,baseline)
    references[key]={detail,subject}
    data[key]=[]
  }
  let end=0,browser
  for(const job of plan.jobs){
    const {key,version,tag}=job
    const marker=join(root,'ok',tag+'.json')
    if(partial&&!existsSync(marker))return
    const entry=read(marker)
    equal(job,entry,Object.keys(job),tag)
    assert(entry.start>=end&&entry.end>entry.start)
    end=entry.end
    assert(entry.attempt.startsWith(tag+'-')&&/^[a-zA-Z0-9-]+$/.test(entry.attempt))
    const base=join(root,'raw',entry.attempt)
    const raw=name=>load(join(base,name),entry.captured[name])
    assert.deepEqual(Object.keys(entry.captured).sort(),[...files(key,mode),'state.json','capture.log'].sort())
    assert.equal(digest(readFileSync(join(base,'capture.log'))),entry.captured['capture.log'])
    const state=raw('state.json')
    assert.equal(state.pid,entry.pid)
    assert(!origins.has(state.before.origin))
    origins.add(state.before.origin)
    browser??=state.browser
    assert.equal(browser,state.browser)
    const detail=raw(key+'-detail87-'+mode+'.json'),subject=raw(key+'-subject88-'+mode+'.json')
    const row=checkRecord({detail,subject,state},references[key],job,pin,mode)
    worlds[key]??=state.after.world
    assert.deepEqual(state.after.world,worlds[key],tag+' world')
    for(const file of files(key,mode).filter(x=>x.endsWith('.png'))){
      const sha=entry.captured[file]
      assert.match(sha,/^[a-f0-9]{64}$/)
      if(!frames.has(sha)){
        assert.equal(digest(readFileSync(join(root,'frames',sha+'.png'))),sha)
        frames.add(sha)
      }
      if(version===88||mode==='classic')assert.equal(sha,reference[file],tag+' '+file)
      const label=version+'/'+file
      images[label]??=sha
      assert.equal(sha,images[label],tag+' image stability')
    }
    data[key].push(row)
  }
  assert.equal(readdirSync(join(root,'ok')).length,plan.jobs.length)
  const scenes={}
  for(const key of keys){
    const rows=data[key]
    const rejected=key==='K'
    scenes[key]={id:targets[key],rejected,cold:compare(rows,'cold'),laterWorld:compare(rows,'laterWorld'),
      sum:compare(rows,'sum'),warmMs:[88,89].map(v=>median(rows.filter(r=>r.version===v).flatMap(r=>r.warm))),
      error:rejected?null:Math.max(...rows.map(r=>r.error)),decks:worlds[key].decks.length,halls:worlds[key].halls.length}
  }
  return {mode,pairs,pin,browser,coldLoads:origins.size,distinctFrames:frames.size,scenes,images,data}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  console.log(JSON.stringify(verify(resolve(process.argv[2])),null,2))
}
