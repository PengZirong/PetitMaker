// Daylight isolation. Compare decoded RGB in the same protected
// rectangles used for the regular market and ground audits, in five modes.
import {latestReview} from './review-range.mjs'
import sharp from 'sharp'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const base=process.argv[2]??'artifacts/visual-regression/trials79/control/weather'
const visual=process.env.REVIEW_ROOT||'artifacts/visual-regression'
const last=Number(process.argv[3]??79)
assert(Number.isInteger(last)&&last>=79)
const rounds=[last-1,last]
const revisions=rounds.map(n=>JSON.parse(readFileSync(visual+'/audit'+n+'/J-focus-hq.json')).sha)
if(last===79)assert.deepEqual(revisions.map(s=>s.slice(0,8)),['e2abc10a','d298fe64'])
assert.notEqual(revisions[0],revisions[1])
sharp.cache(false)
sharp.concurrency(1)
const rows=[]
for(const mode of ['night','sunset','snow','ungraded','hq']){
 const stems=rounds.map(n=>base+'/'+n+'/J-focus-'+mode)
 const meta=stems.map(s=>JSON.parse(readFileSync(s+'.json')))
 const [a,b]=meta
 assert.deepEqual([a.mode,a.map,a.view,a.width,a.height],[mode,'J','focus',1280,720])
 assert.deepEqual(meta.map(m=>m.sha),revisions)
 for(const k of ['matrix','projection','renderer','time','mode','width','height','objects','profile','calls'])assert.deepEqual(a[k],b[k])
 if(last>=85&&last<=latestReview){
   for(const [i,f] of meta.entries()){
     const ref=JSON.parse(readFileSync(visual+'/audit'+rounds[i]+'/J-focus-hq.json'))
     assert.equal(f.mode,mode)
     assert.deepEqual(f.replacements,[])
     for(const field of ['map','view','matrix','projection','time','objects','calls','trees','lite','renderer','width','height']){
       assert.deepEqual(f[field],ref[field],mode+' '+field)
     }
     assert.equal(f.triangles,ref.triangles-(mode==='night'?8:0),mode)
     assert.deepEqual(f.profile,{...ref.profile,grade:mode!=='ungraded',environment:['ungraded','hq'].includes(mode)?'day':mode})
   }
 }
 if(last===84){
   const ref=JSON.parse(readFileSync('artifacts/visual-regression/audit83/J-focus-hq.json'))
   for(const k of ['matrix','projection','time','objects','calls'])assert.deepEqual(a[k],ref[k])
   const {groups,rejected,predictedSavedTriangles:saved}=ref.edgeStudy
   assert.equal(saved,rejected.reduce((sum,r)=>sum+r.triangles,0))
   assert.equal(saved,groups.reduce((sum,g)=>sum+g.delta*g.trianglesPerInstance,0))
   assert.equal(a.triangles,ref.triangles-(mode==='night'?8:0))
   assert.equal(a.triangles-b.triangles,saved)
 }else if(last===85){
   const terrain=JSON.parse(readFileSync('artifacts/visual-regression/trials85/probes/terrain.json'))
   const plan=terrain.find(t=>t.name==='J-focus-hq')
   assert.equal(plan.saved,plan.groups.reduce((sum,g)=>sum+(g.stop-g.start-g.kept)/3,0))
   assert.equal(a.triangles-b.triangles,plan.saved)
 }else assert.equal(a.triangles,b.triangles)
 assert.equal(a.profile.grade,mode!=='ungraded')
 assert.equal(a.profile.environment,['ungraded','hq'].includes(mode)?'day':mode)
 const hashes=stems.map(s=>createHash('sha256').update(readFileSync(s+'.png')).digest('hex'))
 if(mode==='hq'){
   for(const [i,n] of rounds.entries()){
     const fixed=readFileSync(visual+'/audit'+n+'/J-focus-hq.png')
     assert.equal(hashes[i],createHash('sha256').update(fixed).digest('hex'))
   }
 }
 const [f,g]=await Promise.all(stems.map(s=>sharp(s+'.png').removeAlpha().raw().toBuffer()))
 const count=(x,y,X,Y)=>{
   let changed=0
   for(let j=y;j<Y;j++)for(let i=x;i<X;i++){
     const k=3*(j*a.width+i)
     if(f[k]!==g[k]||f[k+1]!==g[k+1]||f[k+2]!==g[k+2])changed++
   }
   return changed
 }
 const row={mode,hashes,total:count(0,0,a.width,a.height),door:count(880,105,998,166),counter:count(884,308,944,353),sign:count(490,292,550,311),garden:count(360,606,791,677),
   cross:count(120,424,950,489),junction:count(480,535,715,687)}
 if(last>=85&&last<=latestReview){
   if(last>=100)assert.equal(row.door,0,mode+' door')
   for(const field of ['cross','junction','garden','sign','counter'])assert.equal(row[field],0,mode+' '+field)
 }
 console.log(row)
 rows.push(row)
}
writeFileSync(base+'/stats.json',JSON.stringify(rows,null,2))
