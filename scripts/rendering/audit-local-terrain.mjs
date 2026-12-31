// EDITOR_URL=http://127.0.0.1:5230 node scripts/rendering/audit-local-terrain.mjs artifacts/visual-regression/trials76/source [J]
// Rebuild the CPU meshes from each save using Vite, without a renderer.
// Bind those meshes to the live captures before checking which pigment
// each flat cell received. Equal palettes alone cannot detect swapped cells.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {chromium} from 'playwright'

const [dir,keys='ABCDEFGHIJKL']=process.argv.slice(2)
assert(dir && /^[A-L]+$/.test(keys) && new Set(keys).size===keys.length)
const scenes=process.env.SCENES||'artifacts/twelve'
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex')
// Sourced from 17e7b239 src/core/game/profile.ts, independent of both mesh
// builders, the current palette lookup and the current vertex upload code.
const palette={grass:'#b1e291',sand:'#ffe793'}
const phases=['baseline','classic','hq','restored']
const results=[]
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium'})
try{
  const page=await browser.newPage()
  const url=new URL('/check-local-terrain',process.env.EDITOR_URL||'http://127.0.0.1:5173').href
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!DOCTYPE html><title>Ground cells</title>'}))
  await page.goto(url)
  for(const key of keys){
    const save=readFileSync(join(scenes,key+'.json'))
    const capture=readFileSync(join(dir,key+'-sources.json'))
    const {sha,map,view,surfaces,identical}=JSON.parse(capture)
    assert.deepEqual([map,view,identical],[key,'medium',true])
    assert.match(sha,/^[0-9a-f]{40}$/)
    assert.deepEqual(surfaces.map(s=>s.phase),phases)
    const snapshots={}
    for(const s of surfaces){
      assert.deepEqual(s.errors,[])
      snapshots[s.phase]=Object.fromEntries(Object.entries(s.terrain).filter(([,row])=>row.role==='land')
        .map(([name,row])=>[name,s.geometries[row.geometry].attributes]))
    }
    const proof=await page.evaluate(async({raw,snapshots,palette})=>{
      const {parseSave}=await import('/src/io/save/parse.ts')
      const {loadParsedSave}=await import('/src/io/save/open-save.ts')
      const {TerrainType}=await import('/src/core/model/types.ts')
      const {GRASS_ZONE,SAND_ZONE,RIM_ZONE}=await import('/src/core/game/zones.ts')
      const {bucketCounts}=await import('/src/core/grid/buckets.ts')
      const {buildChunkTerrain}=await import('/src/view/map3d/geometry/terrain/terrain-geometry.ts')
      const {toGeometry}=await import('/src/view/map3d/draw/mesh-upload.ts')
      const {Color}=await import('/node_modules/three/build/three.module.js')
      const {state}=loadParsedSave(parseSave(raw))
      const {width,height}=state.template
      const total=width*height
      const {cols,rows}=bucketCounts(width,height)
      const paint=Object.fromEntries(Object.entries(palette).map(([name,hex])=>
        [name,new Color(hex).toArray().map(Math.fround)]))
      const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
        b=>b.toString(16).padStart(2,'0')).join('')
      const requireMatch=(ok,message)=>{if(!ok)throw Error(message)}
      const omitted={sea:0,rim:0,edgeOrTransition:0,terrainOrCut:0}
      const checked={grass:0,sand:0}
      const target=new Array(total)
      // Select on the saved grid, never on the emitted colour or whether
      // a triangle survived. Require a homogeneous 3x3 zone neighbourhood.
      // The terrain grid is offset by half a cell in both axes.
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const zone=state.cells[y][x].zone
        if(zone===RIM_ZONE){omitted.rim++;continue}
        if(zone!==GRASS_ZONE && zone!==SAND_ZONE){omitted.sea++;continue}
        let edge=false,occupied=false
        for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++){
          const cell=state.cells[j]?.[i]
          if(cell?.zone!==zone)edge=true
          const t=cell?.terrain
          if(t && (t.type!==TerrainType.None || t.corners || t.patchOnly))occupied=true
        }
        if(edge){omitted.edgeOrTransition++;continue}
        if(occupied){omitted.terrainOrCut++;continue}
        const kind=zone===GRASS_ZONE?'grass':'sand'
        target[y*width+x]=kind
        checked[kind]++
      }
      const cells=checked.grass+checked.sand
      requireMatch(cells>0 && cells+Object.values(omitted).reduce((a,b)=>a+b,0)===total,'Cell inventory')
      const passes=[]
      for(const hq of [false,true]){
        const phases=hq?['hq']:['baseline','classic','restored']
        const found=new Uint8Array(total)
        const example={}
        let batches=0,triangles=0,wrong=0
        const errors=[]
        const fail=(x,y,reason)=>{
          wrong++
          if(errors.length<8)errors.push({x,y,reason})
        }
        const matches=(x,y,rgb)=>paint[target[y*width+x]].every((c,k)=>c===rgb[k])
        for(let cy=0;cy<rows;cy++)for(let cx=0;cx<cols;cx++){
          const {ground,solid}=buildChunkTerrain(state,cx,cy,hq,hq,hq?()=>{}:undefined)
          const bucket=cx+','+cy+'/land/'
          const name=bucket+Number(!!solid.positions.length)
          const expectedCount=Number(!!solid.positions.length)+Number(!!ground.positions.length)
          for(const phase of phases)for(let i=0;i<=2;i++)
            requireMatch(!!snapshots[phase][bucket+i]===(i<expectedCount),phase+' batch count '+bucket)
          if(!ground.positions.length)continue
          const geometry=toGeometry(ground,'local terrain')
          try{
            const {position,color}=geometry.attributes
            const index=geometry.index
            for(const [slot,a] of Object.entries({position,color,'#index':index})){
              const digest=await hash(a.array)
              for(const phase of phases){
                const saved=snapshots[phase][name][slot]
                requireMatch(saved?.sha256===digest && saved.size===a.itemSize && saved.count===a.count &&
                  saved.format===a.array.constructor.name && saved.normalized===a.normalized,
                  phase+' '+name+' '+slot+' differs from live capture')
              }
            }
            batches++
            // The centred object grid uses unshifted unit cells. Rebuild
            // its addressing here rather than asking the terrain emitter.
            for(let i=0;i<index.count;i+=3){
              const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
              if(position.getY(a)!==Math.fround(.08) || position.getY(b)!==Math.fround(.08) ||
                 position.getY(c)!==Math.fround(.08))continue
              const x=Math.floor((position.getX(a)+position.getX(b)+position.getX(c))/3+width/2)
              const y=Math.floor((position.getZ(a)+position.getZ(b)+position.getZ(c))/3+height/2)
              if(x<0 || x>=width || y<0 || y>=height)continue
              const id=y*width+x,kind=target[id]
              if(!kind)continue
              let corners=0
              for(const v of [a,b,c]){
                const dx=position.getX(v)+width/2-x,dz=position.getZ(v)+height/2-y
                if((dx!==0 && dx!==1)||(dz!==0 && dz!==1))fail(x,y,'non-grid corner')
                corners=corners*4+2*dx+dz
                const rgb=[color.getX(v),color.getY(v),color.getZ(v)]
                if(!matches(x,y,rgb))fail(x,y,{expected:kind,actual:rgb})
                example[kind]??={x,y,rgb}
              }
              // NW,SW,SE and NW,SE,NE. Require each exactly once.
              const bit=corners===7?1:corners===14?2:0
              if(!bit || (found[id]&bit))fail(x,y,'unexpected triangle')
              found[id]|=bit
              triangles++
            }
          }finally{geometry.dispose()}
        }
        for(let id=0;id<total;id++)if(target[id] && found[id]!==3)
          fail(id%width,Math.floor(id/width),'missing triangle')
        // Negative control uses copies of two real corner samples. The
        // unordered colour set is unchanged by swapping their locations.
        const {grass,sand}=example
        const control=grass && sand ? {
          grass,sand,rejected:Number(!matches(grass.x,grass.y,sand.rgb))+Number(!matches(sand.x,sand.y,grass.rgb)),
        } : null
        passes.push({phases,batches,triangles,wrong,errors,control})
      }
      return {width,height,total,checked,omitted,passes}
    },{raw:JSON.parse(save),snapshots,palette})
    results.push({key,sha,save:sha256(save),capture:sha256(capture),...proof})
  }
}finally{await browser.close()}
console.log(JSON.stringify({palette,results},null,2))
for(const r of results)for(const p of r.passes){
  assert.equal(p.wrong,0,r.key+' '+p.phases+' '+JSON.stringify(p.errors))
  assert.equal(p.triangles,2*(r.checked.grass+r.checked.sand))
  assert.equal(p.control?.rejected,2,r.key+' grass/sand swap not verified')
}
