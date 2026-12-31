// Run with vite-node from the project root. Inspect the authored stair and the
// default road mesher, without enabling optional road remodeling.
import assert from 'node:assert/strict'
import {Matrix4,Vector3} from 'three'
import {readFileSync} from 'node:fs'
import {parseSave} from '/src/io/save/parse.ts'
import {loadParsedSave} from '/src/io/save/open-save.ts'
import {roadMaterialSettled} from '/src/view/shared/road/material.ts'
import {buildRoadTrimMeshes} from '/src/view/map3d/geometry/roads/road-mesh.ts'
import {loadModels} from '/src/view/map3d/models/registry.ts'
import {groupModelGeometry} from '/src/view/map3d/models/build-model.ts'
import {objectInstance} from '/src/view/map3d/geometry/objects/object-meshes.ts'
import {objectRect} from '/src/state/objects/object-geometry.ts'
const {state}=loadParsedSave(parseSave(JSON.parse(readFileSync('artifacts/twelve/E.json','utf8'))))
const stairs=state.objects.get('E3')
await loadModels([stairs.catalogId])
await roadMaterialSettled()
const {inst,groupKey}=objectInstance(state,stairs)
const geometry=groupModelGeometry(groupKey,'full')
geometry.computeBoundingBox()
assert.equal(stairs.catalogId,'ramp-park-steps')
assert.equal(stairs.rotation,0)
const rect=objectRect(stairs)
assert.deepEqual(rect,{x:54,y:39.5,w:2,h:3})
const road=[...state.objects.values()].filter(o=>o.catalogId==='path-cobblestone' &&
  o.position.x>=rect.x&&o.position.x<rect.x+rect.w&&o.position.y<rect.y&&o.elevation===stairs.elevation)
const end=Math.max(...road.map(o=>o.position.y+1))
const tiles=road.filter(o=>o.position.y+1===end)
assert.deepEqual(tiles.map(o=>o.position.x).sort((a,b)=>a-b),[54,55])
const {mesh}=buildRoadTrimMeshes(state).find(z=>z.material==='path-cobblestone')
const upper=mesh.alpha.flatMap((a,i)=>{
  const u=mesh.uv[2*i],v=mesh.uv[2*i+1]
  return u>=rect.x&&u<=rect.x+rect.w&&v>=end-1&&v<rect.y+1&&mesh.positions[i*3+1]>1?
    [mesh.positions[3*i+2]]:[]
})
assert(upper.length)
const offset=state.template.height/2
const meshEnd=Math.max(...upper)+offset
assert.equal(meshEnd,end)
const top=inst.z-geometry.boundingBox.max.z*inst.scaleZ+offset
const physical=top-meshEnd
assert(Math.abs(physical-.5)<.001)
const sample=(file:string)=>{
  const f=JSON.parse(readFileSync(file+'.json','utf8'))
  assert.equal(f.map,'E')
  const view=new Matrix4().fromArray(f.matrix).invert()
  const clip=new Matrix4().fromArray(f.projection).multiply(view)
  function project(z:number){
    const p=new Vector3(inst.x,stairs.elevation,z-offset).applyMatrix4(clip)
    assert(Math.abs(p.x)<1&&Math.abs(p.y)<1&&Math.abs(p.z)<1)
    return [(1+p.x)*f.width/2,(1-p.y)*f.height/2]
  }
  // This is the nominal footprint at plateau height, before perspective
  // occlusion, alpha feathering, antialiasing or contact shadows.
  return [project(meshEnd),project((meshEnd+top)/2),project(top)]
}
const lenses={}
for(const lens of ['detail86','oblique86']){
  const rows=['51','85','86'].map(r=>sample('artifacts/visual-regression/trials86/probes/lens/'+r+'/E-'+lens+(r==='51'?'-classic':'-hq')))
  assert.deepEqual(rows[1],rows[0])
  assert.deepEqual(rows[2],rows[0])
  lenses[lens]=rows[0]
}
console.log(JSON.stringify({stair:stairs.id,tiles:tiles.map(o=>o.id),end,meshEnd,rect,top,physical,lenses},null,2))
