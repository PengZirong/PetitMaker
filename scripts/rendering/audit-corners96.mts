// In the isolated compact candidate checkout, run with vite-node. Check every
// emitted corner before clipping. Compare raw components, including Int16 flow
// and the sign of zero, in the original order. No rendering code is mocked.
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {parseSave} from '/src/io/save/parse.ts'
import {loadParsedSave} from '/src/io/save/open-save.ts'
import {StairSeats} from '/src/view/map3d/geometry/terrain/stair-seats.ts'
import {buildChunkTerrain} from '/src/view/map3d/geometry/terrain/terrain-geometry.ts'
import {buildSeaFrame} from '/src/view/map3d/geometry/terrain/terrain-ground.ts'
import {toGeometry} from '/src/view/map3d/draw/mesh-upload.ts'
import {shareTerrainCorners} from '/src/view/map3d/draw/terrain-corners.ts'
import {waterField} from '/src/view/map3d/water/fields.ts'

const results=[]
for(const key of 'ABCDEFGHIJKL'){
  const file=readFileSync(join(process.env.ARTIFACTS||'artifacts','twelve',key+'.json'))
  const {state}=loadParsedSave(parseSave(JSON.parse(file.toString())))
  const seats=new StairSeats()
  seats.update(state,state.objects.values(),new Set(),new Set())
  const stats={key,save:createHash('sha256').update(file).digest('hex'),
    meshes:0,changed:0,vertices:0,retained:0,corners:0,components:0,
    bytesBefore:0,bytesAfter:0,indexBytes:0,buildMs:0,shareMs:0}
  const inspect=(role:string,mesh:Parameters<typeof toGeometry>[0])=>{
    if(!mesh.positions.length)return
    const start=performance.now()
    const g=toGeometry(mesh,'')
    if(role==='water'||role==='ocean')waterField(g,role==='water'?state:undefined)
    const built=performance.now()
    const first={...g.attributes},before=g.index!.array.slice()
    const tick=performance.now()
    shareTerrainCorners(g)
    stats.shareMs+=performance.now()-tick
    stats.buildMs+=built-start
    const after=g.index!.array
    assert.equal(before.constructor,after.constructor)
    assert.equal(before.length,after.length)
    assert.equal(after.length%3,0)
    assert.deepEqual(Object.keys(g.attributes),Object.keys(first))
    stats.meshes++
    stats.corners+=after.length
    stats.indexBytes+=after.byteLength
    stats.vertices+=first.position!.count
    stats.retained+=g.attributes.position!.count
    if(first.position!==g.attributes.position)stats.changed++
    for(const [name,a] of Object.entries(first)){
      const b=g.attributes[name]!
      assert.deepEqual([a.array.constructor,a.itemSize,a.normalized],[b.array.constructor,b.itemSize,b.normalized])
      stats.bytesBefore+=a.array.byteLength
      stats.bytesAfter+=b.array.byteLength
      stats.components+=a.itemSize*before.length
      for(let i=0;i<before.length;i++){
        const x=before[i]!,y=after[i]!
        assert(x<a.count && y<b.count)
        for(let j=0;j<a.itemSize;j++)if(!Object.is(a.array[x*a.itemSize+j],b.array[y*b.itemSize+j])){
          throw Error([key,role,name,i,j].join(' '))
        }
      }
    }
    g.dispose()
  }
  inspect('ocean',buildSeaFrame(state,true).water)
  for(let y=0;y<state.template.height;y+=16)for(let x=0;x<state.template.width;x+=16){
    const {ground,solid,water}=buildChunkTerrain(state,x/16,y/16,true,true,()=>{})
    seats.apply(solid,x/16+','+y/16)
    inspect('solid',solid)
    inspect('ground',ground)
    inspect('water',water)
  }
  assert(stats.retained<stats.vertices && stats.bytesAfter<stats.bytesBefore)
  results.push(stats)
}
console.log(JSON.stringify(results,null,2))
