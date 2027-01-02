// Run via vite-node from R84 or the candidate checkout. Defaults to its own
// artifacts directory. Supply ARTIFACTS to point at captured scenes elsewhere.
// Neither terrain-range.ts nor TerrainLayer3D is used to predict the savings.
import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import * as T from 'three'
import {parseSave} from '/src/io/save/parse.ts'
import {loadParsedSave} from '/src/io/save/open-save.ts'
import {buildChunkTerrain} from '/src/view/map3d/geometry/terrain/terrain-geometry.ts'
import {StairSeats} from '/src/view/map3d/geometry/terrain/stair-seats.ts'
import {toGeometry} from '/src/view/map3d/draw/mesh-upload.ts'
const root=process.env.ARTIFACTS||'artifacts', prev=join(root,'visual-regression/audit84')
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8'))
const results=[]
for(const key of process.env.KEYS||'ABCDEFGHIJKL'){
 const file=join(root,'twelve',key+'.json')
 const save=createHash('sha256').update(readFileSync(file)).digest('hex')
 const {state}=loadParsedSave(parseSave(read(file)))
 const seats=new StairSeats()
 seats.update(state,state.objects.values(),new Set(),new Set())
 const snapshots=readdirSync(prev).filter(f=>f.startsWith(key+'-')&&f.endsWith('-hq.json')).map(f=>{
   const r=read(join(prev,f))
   assert.equal(r.sha.slice(0,8),'ebd894b1')
   const clip=new T.Matrix4().fromArray(r.projection).multiply(new T.Matrix4().fromArray(r.matrix).invert())
   return {name:f.slice(0,-5),fr:new T.Frustum().setFromProjectionMatrix(clip),r,save,saved:0,indicesBytes:0,groups:[] as object[]}
 })
 const box=new T.Box3()
 for(let i=0;i<state.template.height;i+=16) for(let j=0;j<state.template.width;j+=16){
   const {solid,ground,water}=buildChunkTerrain(state,j/16,i/16,true,true,()=>{})
   seats.apply(solid,j/16+','+i/16)
   for(const [role,mesh] of Object.entries({solid,ground,water})){
    if(mesh.index.length<=96*3)continue
    const g=toGeometry(mesh,'')
    g.computeBoundingSphere()
    const index=g.index!
    const points=Array.from({length:g.attributes.position!.count},(_,v)=>new T.Vector3().fromBufferAttribute(g.attributes.position!,v))
    for(const rec of snapshots){
      const fr=rec.fr
      if(!fr.intersectsSphere(g.boundingSphere!))continue
      // R84 retained every triangle from its first to last surviving 16-triangle block.
      const planes=fr.planes.slice(0,4).map(p=>{const q=p.clone();q.constant+=.01;return q})
      let start=index.count,stop=0
      for(let k=0;k<index.count;k+=48){
        box.makeEmpty()
        const end=Math.min(k+48,index.count)
        for(let u=k;u<end;u++)box.expandByPoint(points[index.getX(u)]!)
        if(planes.some(p=>(p.distanceToPoint(box.getCenter(new T.Vector3())) + p.normal.clone().set(Math.abs(p.normal.x),Math.abs(p.normal.y),Math.abs(p.normal.z)).dot(box.getSize(new T.Vector3()))*.5<0)))continue
        start=Math.min(k,start)
        stop=end
      }
      if(stop-start<=96*3)continue
      // For each triangle test the maximum projected vertex along every side normal.
      const kept=[]
      for(let k=start;k<stop;k+=3){
        const a=index.getX(k),b=index.getX(k+1),c=index.getX(k+2)
        if(planes.some(p=>Math.max(p.distanceToPoint(points[a]!),p.distanceToPoint(points[b]!),p.distanceToPoint(points[c]!))<0))continue
        kept.push(a,b,c)
      }
      const delta=(stop-start-kept.length)/3
      if(delta<96||!kept.length)continue
      rec.saved+=delta
      rec.indicesBytes+=index.array.byteLength
      const digest=createHash('sha256').update(JSON.stringify(kept)).digest('hex')
      rec.groups.push({chunk:[j/16,i/16],role,start,stop,kept:kept.length,delta,digest})
    }
    g.dispose()
   }
 }
 for(const {fr,r,...s} of snapshots){
   const predicted=r.triangles-s.saved
   if(process.env.CANDIDATE){
     const frame=read(join(process.env.CANDIDATE,s.name+'.json'))
     for(const field of ['calls','matrix','projection','width','height','objects'])assert.deepEqual(frame[field],r[field],s.name+' '+field)
     assert.equal(frame.triangles,predicted,s.name+' triangle count')
   }
   results.push({...s,base:r.triangles,predicted})
 }
}
console.log(JSON.stringify(results,null,2))
