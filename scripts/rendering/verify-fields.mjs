// Run from the repository root after the field passes. The original medium
// track is retained alongside the independently calibrated player framing.
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
const [last,root='artifacts/visual-regression']=process.argv.slice(2)
assert(Number.isInteger(+last) && +last>=16,'Expected last field round number')
const read=s=>JSON.parse(readFileSync(s+'.json','utf8'))
const path=(n,m,v='player')=>root+'/'+(n===16&&v==='medium'?'R16':'field'+n)+'/'+m+'-'+v+'-hq'
for(let i=16;i<=Number(last);i++) {
 let sha
 for(const key of 'ABCD'){
  for(const v of ['player','medium',...(i>=19 && key==='D'?['pier','surf']:[]),...(i>=23 ? ({B:['house'],D:['shore']}[key]??[]) : [])]){
   const s=read(path(i,key,v)),p=read(path(({pier:19,surf:19,house:23,shore:23}[v]??16),key,v))
   if(v==='player')sha??=s.sha
   if(i>16)assert.equal(sha,s.sha)
   if(i>=23){
     const rock='m:decoration-stone-garden-mossy-rock', bench='m:furniture-park-bench'
     assert.deepEqual(s.replacements.slice().sort(),[
       ...(key==='D'?[rock]:[]),...(i===23 && 'BD'.includes(key)?[bench]:[])
     ],i+' '+key+' '+v+' active local models')
   }
   assert(existsSync(path(i,key,v)+'.png'))
   for(const k of ['width','height','time','objects','map','matrix','projection','profile']){
     assert.notEqual(p[k],undefined)
     assert.deepEqual(s[k],p[k],i+' '+key+' '+v+' '+k)
   }
  }
  const clip=read(path(i,key)+'-video')
  assert.equal(clip.sha,sha)
  assert(existsSync(path(i,key)+'.mp4'))
  assert.equal(clip.frames.length,12)
  const original=read(path(16,key)+'-video')
  for(const k of ['map','view','mode','width','height','fps','seconds','sweep','frames']){
    assert.deepEqual(clip[k],original[k],i+' '+key+' clip '+k)
  }
  const base=read(path(i,key))
  console.log(i,key,sha.slice(0,8),'paired',base.width,base.height,'all',clip.frames.length,'poses',base.calls,base.triangles)
  if(i>=23 || (i>=20 && 'BC'.includes(key))){
    const fixed=read(path(i,key)+'-wind-video')
    assert.equal(fixed.sha,sha)
    assert(existsSync(path(i,key)+'-wind.mp4'))
    if(i>=21)assert(existsSync(path(i,key)+'-wind-first.png'))
    assert.equal(fixed.frames.length,8)
    assert.deepEqual(fixed.frames,read(path('BC'.includes(key)?20:23,key)+'-wind-video').frames)
    for(const [k,m] of [['pose','matrix'],['projection','projection']]){
      fixed.frames[0][k].forEach((v,j)=>assert(Math.abs(v-base[m][j])<1e-9,'Wind / still mismatch'))
    }
    for(const f of fixed.frames){
      for(const k of ['pose','projection'])f[k].forEach((v,j)=>{
        assert(Math.abs(v-fixed.frames[0][k][j])<1e-9,'Wind sample moved')
      })
    }
    console.log(i,key,'wind',fixed.frames.length,'stationary frames')
  }
 }
}
