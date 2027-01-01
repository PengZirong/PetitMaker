// Additive check after verifyOriginals. Count eligible *placements* on
// each save, not vertices in view or visibly changed pixels. Use the R51
// stock mesh records, never the candidate shader's own selectors.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'

export function checkCanopy101(root,assets,round=101){
  const eligible=new Set(['tree-ginkgo','tree-apple','tree-mango','tree-plum'])
  const placed=Object.fromEntries([...eligible].map(id=>[id,0]))
  const scenes={},changes={}
  let all=0,views=0,selected=0
  for(const key of 'ABCDEFGHIJKL'){
    const row=scenes[key]={total:0,eligible:0}
    for(const angle of 'ABCD'.includes(key)?['medium','player']:['medium','focus','side']){
      const id=key+'-'+angle
      const read=(n,mode)=>JSON.parse(readFileSync(join(root,'audit'+n,id+'-'+mode+'.json')))
      const stock=read(51,'classic')
      assert.equal(stock.sha,assets.original)
      const expected={}
      for(const [meshName,mesh] of Object.entries(stock.inventory.meshes)){
        if(!meshName.startsWith('m:tree-'))continue
        const name=meshName.slice(2)
        assert.equal(mesh.count,stock.inventory.counts[name])
        assert(mesh.vertices>0&&mesh.vertices%3===0)
        expected[name]={instances:mesh.count,triangles:mesh.vertices/3}
        if(angle!=='medium')continue
        row.total+=mesh.count
        if(eligible.has(name)){
          row.eligible+=mesh.count
          placed[name]+=mesh.count
        }
      }
      assert.deepEqual(stock.trees,expected,id+' stock tree counts')
      const pair=[round-1,round].map((n,i)=>{
        const [hq]=['hq','classic'].map(mode=>{
          const data=read(n,mode)
          assert.equal(data.sha,assets.versions[i])
          assert.deepEqual(data.trees,expected,id+' '+n+' '+mode)
          return data
        })
        const counts=[hq.calls,hq.triangles,hq.memory.geometries,hq.memory.textures]
        assert(counts.every(v=>Number.isSafeInteger(v)&&v>0))
        return counts
      })
      if(pair[0].some((x,i)=>x!==pair[1][i]))changes[id]=pair
      views++
    }
    assert.equal(row.total,assets.grove[key].trees)
    all+=row.total
    selected+=row.eligible
  }
  assert.deepEqual([views,all,selected],[32,850,359])
  assert.deepEqual(placed,{'tree-ginkgo':117,'tree-apple':79,'tree-mango':20,'tree-plum':143})
  return {views,all,selected,placed,scenes,changes}
}
