// The R113 trial included a canopy shortcut later removed. Verify the
// accepted branch separately against R111. Store timings as captured.
// Identical PNGs can use the signed-off image from the public archive.
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,symlinkSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname,join,resolve} from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {verifyHistory102} from './verify-history102.mjs'
import {checkPairs} from './verify-paired-cost.mjs'

const [archive,record,live]=process.argv.slice(2)
assert(archive&&record&&process.argv.length<6,'Expected EVIDENCE RETAINED.json [NEW_CAPTURE_DIR]')
const baseline='395f01bad1add08b7d3bb15130c0c59308081569'
const trial='c2bb7162a7b6dfac6afe31ab8af3add008833582'
const retained='fa8a81ce250aa11c3987593cc082abbb07f17ae9'
assert.match(retained,/^[0-9a-f]{40}$/)
const sequence='CGIAFHEJKDLB'
const digest=b=>createHash('sha256').update(b).digest('hex')
const source=live?{}:JSON.parse(readFileSync(record))
const data={baseline,trial,retained,sha256:{},measurements:{}}
const dir='audit-pairs113-reverse/'
const scratch=mkdtempSync(join(tmpdir(),'check-retained113-'))
const read=file=>JSON.parse(readFileSync(file))
function measurement(name){
  const key=name+'.json'
  const value=live?read(join(live,key)):source.measurements[key]
  assert(value)
  data.measurements[key]=value
  const path=join(scratch,key)
  mkdirSync(dirname(path),{recursive:true})
  writeFileSync(path,JSON.stringify(value,null,2))
  return value
}
function match(name,ref,suffix='.png'){
  const path=resolve(archive,ref+suffix)
  const key=name+suffix
  const hash=live?digest(readFileSync(join(live,key))):source.sha256[key]
  assert.equal(hash,digest(readFileSync(path)),key+' differs from '+ref)
  data.sha256[key]=hash
  mkdirSync(dirname(join(scratch,key)),{recursive:true})
  symlinkSync(path,join(scratch,key))
}
try{
  for(const n of [51,111])symlinkSync(resolve(archive,'audit'+n),join(scratch,'audit'+n))
  for(const key of sequence){
    const id=key+'-medium-hq'
    for(const view of ('ABCD'.includes(key)?['medium','player']:['medium','focus','side'])){
      for(const mode of ['classic','hq']){
        const home='audit113/'+key+'-'+view+'-'+mode
        const reference=read(resolve(archive,home+'.json'))
        const saved=measurement(home)
        assert.equal(reference.sha,trial)
        assert.equal(saved.sha,retained)
        for(const field of ['mode','view','time','matrix','projection','profile','map','objects','renderer','width','height','calls','triangles','trees','replacements']){
          assert.deepEqual(saved[field],reference[field],home+' '+field)
        }
        match(home,home)
      }
    }
    const video='audit113/'+id
    const clip=measurement(video+'-video')
    const prior=read(resolve(archive,video+'-video.json'))
    assert.equal(prior.sha,trial)
    assert.deepEqual(clip,{...prior,sha:retained})
    match(video,video,'.mp4')
    const run=measurement(dir+key)
    assert.deepEqual(run.sha,[baseline,retained])
    measurement(dir+key+'-bindings')
    for(const n of [111,113]){
      const prefix=dir+'R'+n+'/'+id
      measurement(prefix)
      match(prefix,'audit'+n+'/'+id)
    }
    match(dir+'R111/'+key+'-medium-classic','audit51/'+key+'-medium-classic')
  }
  data.summary=checkPairs(scratch,113,sequence,{count:6,baseline:111,reverse:true})
  symlinkSync(resolve(archive,'twelve'),join(scratch,'twelve'))
  for(const key of 'EFCD'){
    measurement('history113/'+key)
    for(const n of [32,113]){
      const shot='history113/R'+n+'/'+key+'-medium-hq'
      measurement(shot)
      match(shot,shot)
    }
  }
  data.summary.history=verifyHistory102(scratch,retained,'EFCD',113)
  if(live)writeFileSync(record,JSON.stringify(data,null,2),{flag:'wx'})
  else assert.deepEqual(data,source)
  console.log(JSON.stringify(data.summary,null,2))
}finally{
  rmSync(scratch,{recursive:true})
}
