// Run from PetitMaker with Node 24. Read-only, no rendering or builds.
const fs=require('node:fs'), assert=require('node:assert/strict'), crypto=require('node:crypto')
const root=process.cwd(), req=require('node:module').createRequire(root+'/package.json')
const T=req('three'), sharp=req('sharp')
const {FALL_PROUD,landingOffset,fallPulse}=req('./src/view/map3d/geometry/terrain/fall-profile.ts')
const save=fs.readFileSync('artifacts/twelve/F.json'), map=JSON.parse(save)
assert.equal(map.templateId,'hexia')
const cells=map.cells.split(',').flatMap(run=>{
 const [n,t]=run.split('*')
 return t===undefined?[n]:Array(+n).fill(t)
})
assert.equal(cells.length,169*140)
const at=(x,y)=>cells[169*y+x]
console.log('F.json',crypto.createHash('sha256').update(save).digest('hex'))
for(let row=29;row<=34;row++)console.log('x 59..63 y',row,...[59,60,61,62,63].map(x=>at(x,row)))
assert.deepEqual([59,60,61,62,63].map(x=>at(x,31)),['t1:2','t2:2','t2:2','t2:2','t1:2'])
assert.deepEqual([60,61,62].map(x=>at(x,32)),['t1:1','t1:1','t1:1'])
assert.deepEqual([60,61,62].map(x=>at(x,33)),['t2:1','t2:1','t1:1'])
for(const o of map.objects.filter(o=>o.x>=58&&o.x<=64&&o.y>=26&&o.y<=33))console.log(o.id,o.catalogId,o.x,o.y,o.elevation)
const frame=(v,m)=>'artifacts/visual-regression/audit'+v+'/F-medium-'+m
const read=(v,m)=>JSON.parse(fs.readFileSync(frame(v,m)+'.json'))
const current=read(85,'hq')
for(const [v,m] of [[84,'hq'],[85,'classic'],[51,'classic']]){
 const r=read(v,m)
 for(const k of ['matrix','projection','width','height'])assert.deepEqual(r[k],current[k])
}
const clip=new T.Matrix4().fromArray(current.projection).multiply(new T.Matrix4().fromArray(current.matrix).invert())
const pixel=(x,y,z)=>{
 const p=new T.Vector3(x-84.5,y,z-70).applyMatrix4(clip)
 return [current.width*(1+p.x)/2,current.height*(1-p.y)/2].map(x=>+x.toFixed(2))
}
// South edge 31.5 minus 0.25 recession. R85 terrain-water.ts uses
// the unrecessed coordinate for fallPulse, but the recessed one for tuck.
const lip=31.25,top=1.75,landing=1,source=31.5-70+FALL_PROUD
const seed=top*4.18+(lip-70+FALL_PROUD)*1.82
const feet=[]
for(const x of [60,61,62])for(let col=0;col<=4;col++){
 const u=col/4,px=x+.5-u,end=x===60?-u:x===62?1-u:0
 const z=lip+FALL_PROUD+landingOffset(top-landing,fallPulse(px-84.5,source,top))*(1-.45*Math.abs(end))
 const xf=px-end*(.19+.08*Math.sin(seed))
 feet.push([xf,z,pixel(xf,landing,z)])
}
const span=xs=>[+Math.min(...xs).toFixed(3),+Math.max(...xs).toFixed(3)]
console.log('lip',pixel(59.5,top,lip),pixel(62.5,top,lip))
console.log('foot',feet[4],feet[7],feet[10],'row range',span(feet.map(p=>p[1])),'separation from row 32.5',span(feet.map(p=>32.5-p[1])))
console.log('land',pixel(61,1,32),'channel',pixel(61,.75,33))
;(async()=>{
 for(const [v,m] of [[51,'classic'],[84,'hq'],[85,'hq']]){
  const {data,info}=await sharp(frame(v,m)+'.png').removeAlpha().raw().toBuffer({resolveWithObject:true})
  const samples=[[61,1.4,31.4],[61,1,32],[61,.75,33.45]].map(site=>{
   const [x,y]=pixel(...site).map(Math.floor),i=3*(x+y*info.width)
   return [x,y,...data.subarray(i,i+3)]
  })
  console.log('pixel x y RGB',v,m,JSON.stringify(samples))
 }
})()
