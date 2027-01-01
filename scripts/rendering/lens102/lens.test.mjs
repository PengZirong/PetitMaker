import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {join} from 'node:path'
import views from './views.json' with {type:'json'}
import {entryFor,reconstruct} from './reconstruct.mjs'
import {playOrbit,lensFov,towardCamera,cameraRoom,trailLanding,pickSurface,WalkWorld,
  walkGround,WalkShapes,createGrid,rleDecode,tokenToCell} from './read-source.mjs'
const {Vector3,PerspectiveCamera}=createRequire(join(process.cwd(),'package.json'))('three')
const read=f=>JSON.parse(readFileSync(f))
const near=(a,b,tol=1e-10)=>assert(Math.abs(a-b)<tol,a+' vs '+b)
const vecNear=(a,b,tol)=>{assert.equal(a.length,b.length); a.forEach((x,i)=>near(x,b[i],tol))}
const template=read('src/config/maps/hexia.json')
const dir=process.env.SCENES||'artifacts/twelve'
const rad=Math.PI/180
const types={B1:'building-myhouse',G171:'tree-mango',G175:'tree-apple'}

for(const [key,plan] of Object.entries(views)) {
  const raw=read(join(dir,plan.source))
  const shot=reconstruct(plan)
  const {reach,pitch}=playOrbit(plan.ride)
  const dir3=towardCamera(plan.yawDegrees*rad,pitch)
  const pivot={x:plan.stand[0],y:plan.stand[1]+1.3,z:plan.stand[2]}
  test(key+' uses saved catalog anchors in world units',()=>{
    assert.equal(raw.templateId,template.id)
    for(const [id,point] of Object.entries(plan.anchors)){
      const obj=raw.objects.find(o=>o.id===id)
      assert.equal(obj.catalogId,types[id])
      assert.equal(obj.rotation,0)
      assert.equal(obj.elevation,0)
      const group=obj.catalogId.split('-')[0]
      const {width,height}=read('src/config/catalog/'+group+'/'+obj.catalogId+'.json')
      const z=obj.y+height*(id==='B1'?1:.5)-template.height/2
      vecNear(point,[obj.x+(width-template.width)/2,.08,z])
    }
  })
  test(key+' ground pick and trail entry on saved terrain and roads, no mesh collisions',()=>{
    const cells=createGrid(template),area=template.width*template.height
    const tokens=rleDecode(raw.cells,area)
    assert.equal(tokens.length,area)
    cells.forEach((row,y)=>row.forEach((cell,x)=>{row[x]=tokenToCell(tokens[y*template.width+x],cell.zone)}))
    const state={template,cells}, empty=new WalkShapes([])
    const world=new WalkWorld(walkGround(()=>state),empty,empty,[])
    const roads=new Set(raw.objects.filter(o=>o.catalogId.startsWith('path-')).map(o=>o.x+','+o.y))
    const paved=(x,z)=>roads.has(Math.floor(x+template.width/2)+','+Math.floor(z+template.height/2))
    const {pivot:aim,azimuth,pitch:el,distance}=entryFor(plan)
    const offset=towardCamera(azimuth*rad,el)
    const ray={x:-offset.x,y:-offset.y,z:-offset.z}
    const eye={x:aim.x-ray.x*distance,y:aim.y-ray.y*distance,z:aim.z-ray.z*distance}
    const hit=pickSurface(state,eye,ray)
    assert.equal(hit.kind,'ground')
    const result=trailLanding(hit.point,{bearing:azimuth*rad,lens:1,aspect:shot.aspect},world,paved)
    assert.ok(result)
    vecNear([result.at.x,result.at.y,result.at.z],plan.stand,.001)
    near(result.yaw,azimuth*rad)
    assert.equal(cameraRoom(world,[],{pivot,dir:dir3,reach},plan.stand[1]),1)
    const blocked=new Proxy(world,{get:(o,p)=>p==='standFresh'?()=>null:o[p]})
    assert.equal(trailLanding(hit.point,{bearing:azimuth*rad,lens:1,aspect:shot.aspect},blocked,paved),null)
  })
  test(key+' pinhole reconstruction agrees with Play source and Three.js',()=>{
    near(shot.fov,lensFov(plan.lens))
    near(shot.pitchDegrees,pitch)
    const c=new PerspectiveCamera(shot.fov,shot.aspect,.5,1500)
    c.position.set(pivot.x+reach*dir3.x,pivot.y+reach*dir3.y,pivot.z+reach*dir3.z)
    c.lookAt(pivot.x,pivot.y,pivot.z)
    c.updateMatrixWorld()
    vecNear(shot.eye,c.position.toArray())
    for(const [id,p] of Object.entries(shot.points)){
      const {x,y}=new Vector3(...p).project(c)
      vecNear(shot.uv[id],[(1+x)/2,(1-y)/2])
    }
  })
}
test('P10 scale and trunk framing are separately identified',()=>{
  const {uv:a}=reconstruct(views.G),{uv:b}=reconstruct(views['G-wide'])
  near(a.head[1],.394,.02)
  near(a.feet[1],.744,.01)
  vecNear(b.G171,[.32,.747],.015)
  vecNear(b.G175,[.766,.815],.015)
  assert(a.G175[0]-a.G171[0]>.70)
  assert(b.feet[1]-b.head[1]<.18)
})
test('P7 source aspect and framing proxy',()=>{
  const {uv,aspect}=reconstruct(views.B)
  near(aspect,1032/793)
  near(uv.B1[1],.25,.015)
  near(uv.feet[1]-uv.head[1],.32,.01)
})
test('R100 actual porch replay', {skip:!process.env.PORCH100},()=>{
  const {actual,plan,sha}=read(process.env.PORCH100)
  assert.equal(sha,'304698aead136ced2c931ac2f1d4466c5a730fa1')
  const shot=reconstruct({...plan,stand:actual.stand,anchors:{lotEdge:[-26,.08,-26],oneCellInside:[-26,.08,-27]}},actual.arm)
  near(shot.fov,actual.fov)
  vecNear(shot.eye,actual.eye)
  for(const [id,y] of Object.entries(actual.axisY))near(shot.uv[id][1],y)
})
test('refuse invalid optics',()=>{
  for(const bad of [{lens:2.1},{ride:-1.01},{yawDegrees:NaN}])assert.throws(()=>reconstruct({...views.G,...bad}))
})
