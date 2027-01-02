// Compare the daytime courtyard approach. Run from the checkout on restored
// evidence, independently of the material identity and Classic frame checks.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const sharp=createRequire(resolve('package.json'))('sharp')
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const json=file=>JSON.parse(readFileSync(file))
const before='813835ff2af1143c284258e003f675976bc7daef'
// Pin the two projection matrices and the actual pixels, not capture timing.
const pins={
  player:['72f4b43b183cf3939b11e34d04a05eaebfe1ad13e55d1e2b70eb674fe1cba4f6','f0210cbd5b7c12b8b56f9231965387cabf28ac008f9d6f132bd957b5284acdb3'],
  play:['2e498653739d70e2e454289a82e0457e8b8a6cddbdcb94411286dc7467a58431','41d236ec3e292212d5be71cb796e8113d58c7bc4583e9ddb1fe6ff690401a7c3'],
  medium:['9d86475849187c6e2b77bdf82ca8d56d14e51f9424f244132af41a255a1c53ef','4c0df4b4b923f98292afafc9bb3feb1d51ef645568440d71f58837c5eed73426']
}

function footprint(root){
  const source=readFileSync(join(process.env.SCENES||join(root,'twelve'),'B.json'))
  const sourceHash=hash(source)
  assert.equal(sourceHash,'a439d795fbccf0e3a0c3b09cb81c73413939266c69c350ff407a0991a2154e60')
  const {objects}=JSON.parse(source)
  const villa=objects.find(o=>o.catalogId==='building-myhouse')
  assert.deepEqual([villa.rotation,villa.elevation],[0,0])
  const path='src/config/catalog/building/'+villa.catalogId
  const {width,height}=json(path+'.json')
  const {parts}=json(path+'.model.json').model3d
  // Frontmost bottom box of the three stock tread slabs, as verified in
  // landing-contact.test.ts. This villa has no model-to-world size change.
  const edge=p=>p.pos[2]-p.size[2]/2
  const slab=parts.filter(p=>p.shape==='box'&&p.pos[1]===0).sort((a,b)=>edge(a)-edge(b))[0]
  assert.deepEqual([slab.pos[0],slab.rotY],[0,180])
  const half=slab.size[0]/2, gap=height/2+edge(slab)
  const plan=json('scripts/rendering/lens102/views.json').B
  const [x,y,z]=plan.anchors[villa.id]
  const roads=new Set(objects.filter(o=>o.catalogId==='path-garden-stone'&&o.elevation===villa.elevation)
    .map(o=>o.x+','+o.y))
  const paved=(across,run)=>roads.has(Math.floor(villa.x+width/2+across)+','+Math.floor(villa.y+height+run-gap))
  // Same-level coating height from geometry/coords, in cell units.
  return {sourceHash,plan,x,y:y+.02,z:z-gap,half,gap,paved}
}

function compare(view,frame,camera,w,h,[a,b]){
  const {matrix:m,projection:p}=camera
  // Ray through a pixel centre to the actual road plane. Exclude the
  // unpaved shoulders of the approach, even inside the door's full span.
  const allowed=new Uint8Array(w*h),changed=[]
  const stats={}
  for(const name of ['frame','support','centre','left','right','junction','door','grassLeft','grassRight','farRoad']){
    stats[name]={size:0,count:0,peak:0,meanLumaShift:0,meanRedMinusBlueShift:0}
  }
  function add(s,r,g,b){
    ++s.size
    if(r||g||b) ++s.count
    s.peak=Math.max(s.peak,Math.abs(r),Math.abs(g),Math.abs(b))
    s.meanLumaShift+=.2126*r+.7152*g+.0722*b
    s.meanRedMinusBlueShift+=r-b
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x,k=3*i
    const dr=b[k]-a[k],dg=b[k+1]-a[k+1],db=b[k+2]-a[k+2]
    add(stats.frame,dr,dg,db)
    if(dr||dg||db)changed.push(i)
    const u=(2*(x+.5)/w-1+p[8])/p[0],v=(1-2*(y+.5)/h+p[9])/p[5]
    const t=(frame.y-m[13])/(u*m[1]+v*m[5]-m[9])
    if(t<=0)continue
    const dx=m[12]+t*(u*m[0]+v*m[4]-m[8])-frame.x
    const run=m[14]+t*(u*m[2]+v*m[6]-m[10])-frame.z
    const lateral=Math.abs(dx)
    if(lateral>3)continue
    if(run>0&&run<3.6&&lateral<frame.half&&frame.paved(dx,run)){
      allowed[i]=1
      add(stats.support,dr,dg,db)
      if(run>.25&&run<1.45){
        if(lateral<.45)add(stats.centre,dr,dg,db)
        if(lateral>1&&lateral<1.35)add(dx<0?stats.left:stats.right,dr,dg,db)
      }
      if(run>2.25&&run<3.15&&lateral<1.4)add(stats.junction,dr,dg,db)
    }
    // Windows are defined on the same plane. The door window projects
    // behind the sill and the outer road window sits beyond the crossing.
    if(run< -1.4&&run> -2.4&&lateral<.5)add(stats.door,dr,dg,db)
    if(run>.55&&run<1.5&&lateral>2.1&&lateral<2.65)add(dx<0?stats.grassLeft:stats.grassRight,dr,dg,db)
    if(run>4.45&&run<5.15&&lateral<1.2)add(stats.farRoad,dr,dg,db)
  }
  for(const [name,s] of Object.entries(stats)){
    assert(s.size>0,view+' '+name)
    s.meanLumaShift/=s.size
    s.meanRedMinusBlueShift/=s.size
  }
  // MSAA, bilinear taps and the .008 * height bloom ring can affect
  // pixels outside the projected road. Report this fringe separately.
  const radius=Math.ceil(.008*h)+2
  function near(i){
    const x=i%w,y=Math.floor(i/w)
    for(let v=Math.max(0,y-radius);v<=Math.min(h-1,y+radius);v++)
      for(let u=Math.max(0,x-radius);u<=Math.min(w-1,x+radius);u++)
        if((u-x)**2+(v-y)**2<=radius**2&&allowed[v*w+u])return true
    return false
  }
  const outside=changed.filter(i=>!allowed[i]&&!near(i))
  const fringe=changed.length-stats.support.count-outside.length
  return {radius,fringe,outside:outside.length,...stats}
}

export async function checkLanding104(root,current,{isolated=true,auditOnly=false}={}){
  assert.match(current,/^[0-9a-f]{40}$/)
  assert.notEqual(current,before)
  const frame=footprint(root)
  const output={before,current,half:frame.half,gap:frame.gap}
  for(const view of auditOnly?['player','medium']:['player','play','medium']){
    const play=view==='play',frames=[],hashes=[]
    let prior
    const {width:w,height:h}=play?frame.plan.viewport:{width:1280,height:720}
    for(const n of [103,104]){
      const base=play?join(root,'lens',n+'-B-hq'):join(root,'audit'+n,'B-'+view+'-hq')
      const meta=json(play?join(base,'pose.json'):base+'.json')
      const png=readFileSync(play?join(base,'frame.png'):base+'.png')
      hashes.push(hash(png))
      const camera=play?meta.actual:meta
      assert.equal(meta.sha,n===103?before:current)
      assert.equal(meta.mode,'hq')
      assert.equal(camera.time,2)
      assert.equal(hash(JSON.stringify([camera.matrix,camera.projection])),pins[view][0])
      if(n===103)assert.equal(hashes[0],pins[view][1])
      if(play){
        assert.deepEqual([meta.key,meta.sourceHash,meta.plan,meta.pngHash],['B',frame.sourceHash,frame.plan,hashes.at(-1)])
        if(prior)for(const key of ['actual','entry','landing'])assert.deepEqual(meta[key],prior[key])
      }else{
        assert.deepEqual([meta.map,meta.view,meta.width,meta.height,meta.lite,meta.replacements],['B',view,w,h,false,[]])
        assert.equal(meta.profile.remodel,false)
        if(prior)for(const key of ['profile','angle','objects','fov'])assert.deepEqual(meta[key],prior[key])
      }
      prior=meta
      const {info,data}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true})
      assert.deepEqual([info.width,info.height,info.channels],[w,h,3])
      frames.push(data)
    }
    const result=output[view]={hashes,...compare(view,frame,play?prior.actual:prior,w,h,frames)}
    const {centre,left,right,junction}=result
    assert(centre.meanLumaShift>0&&centre.meanRedMinusBlueShift>0,view+' missing warm spill')
    assert(left.meanLumaShift<0&&right.meanLumaShift<0,view+' missing falloff')
    assert(junction.count>0,view+' crossing unchanged')
    for(const key of ['door','grassLeft','grassRight','farRoad'])assert.equal(result[key].count,0,view+' '+key)
    if(isolated)assert.equal(result.outside,0,view+' outside projected paving and bloom')
  }
  return output
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const [root,current,...flags]=process.argv.slice(2)
  assert(root&&current&&flags.every(f=>['--combined','--audit-only'].includes(f)),
    'node check-landing104.mjs ROOT R104_SHA [--combined] [--audit-only]')
  console.log(JSON.stringify(await checkLanding104(root,current,{
    isolated:!flags.includes('--combined'),auditOnly:flags.includes('--audit-only')
  }),null,2))
}
