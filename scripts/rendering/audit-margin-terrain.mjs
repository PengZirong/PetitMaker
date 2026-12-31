// EDITOR_URL=<matching Vite> node scripts/rendering/audit-margin-terrain.mjs <source dir> [J]
// Replay only the ground stream. Per-cell index ranges retain provenance even
// for skirts and bends that extend into another cell. Bind to the recorded
// upload, then check pigment by position independently of the mesher's paint.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {chromium} from 'playwright'

const [dir,keys='ABCDEFGHIJKL']=process.argv.slice(2)
assert(dir && /^[A-L]+$/.test(keys) && new Set(keys).size===keys.length)
const scenes=process.env.SCENES||'artifacts/twelve'
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
// 17e7b239 core/game/profile.ts and view/map3d/draw/palette.ts.
const palette={grass:'#b1e291',sand:'#ffe793',rim:'#f7c68c',floor:'#3f9ec9'}
const results=[]
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium'})
try{
  const page=await browser.newPage()
  const url=new URL('/check-margin-ground',process.env.EDITOR_URL||'http://127.0.0.1:5173').href
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Ground margins</title>'}))
  await page.goto(url)
  for(const key of keys){
    const save=readFileSync(join(scenes,key+'.json'))
    const capture=readFileSync(join(dir,key+'-sources.json'))
    const {sha,map,view,surfaces,identical}=JSON.parse(capture)
    assert.deepEqual([map,view,identical],[key,'medium',true])
    assert.match(sha,/^[a-f0-9]{40}$/)
    assert.deepEqual(surfaces.map(s=>s.phase),['baseline','classic','hq','restored'])
    const snapshots={}
    for(const s of surfaces){
      assert.deepEqual(s.errors,[])
      snapshots[s.phase]=Object.fromEntries(Object.entries(s.terrain).filter(([,row])=>row.role==='land')
        .map(([name,row])=>[name,s.geometries[row.geometry].attributes]))
    }
    const result=await page.evaluate(async({raw,palette,snapshots})=>{
      const {parseSave}=await import('/src/io/save/parse.ts')
      const {loadParsedSave}=await import('/src/io/save/open-save.ts')
      const {TerrainType}=await import('/src/core/model/types.ts')
      const {GRASS_ZONE,SAND_ZONE,RIM_ZONE,OFF_MAP_ZONE}=await import('/src/core/game/zones.ts')
      const {mapFrame}=await import('/src/core/grid/map-chunks.ts')
      const {bucketCounts,bucketSpan}=await import('/src/core/grid/buckets.ts')
      const {emptyMesh}=await import('/src/view/map3d/geometry/mesh-emit.ts')
      const {groundWaterSurfaces}=await import('/src/view/map3d/geometry/terrain/ground-water.ts')
      const {emitLand,emitSea}=await import('/src/view/map3d/geometry/terrain/terrain-ground.ts')
      const {toGeometry}=await import('/src/view/map3d/draw/mesh-upload.ts')
      const {Color}=await import('/node_modules/three/build/three.module.js')
      const {state}=loadParsedSave(parseSave(raw))
      const {width,height}=state.template
      const {cols,rows}=bucketCounts(width,height)
      const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a)),
        b=>b.toString(16).padStart(2,'0')).join('')
      const paint=Object.fromEntries(Object.entries(palette).map(([k,hex])=>[k,new Color(hex).toArray().map(Math.fround)]))
      const matches=(kind,rgb)=>paint[kind].every((c,i)=>rgb[i]===c)
      const zoneAt=(x,y)=>state.cells[y]?.[x]?.zone
      const kindOf={[GRASS_ZONE]:'grass',[SAND_ZONE]:'sand',[RIM_ZONE]:'rim',[OFF_MAP_ZONE]:'sea'}
      const slab=Math.fround(.08),floor=Math.fround(-.28)
      // Per 17e7b239, a rim's nearest corner inherits grass if any of
      // the four touching cells is grass, except for enclosed holes.
      function grassCorners(x,y){
        const corners=[]
        for(const v of [y,y+1])for(const u of [x,x+1]){
          corners.push([zoneAt(u,v),zoneAt(u-1,v),zoneAt(u,v-1),zoneAt(u-1,v-1)].includes(GRASS_ZONE))
        }
        return corners.every(Boolean)||!corners.some(Boolean)?null:corners
      }
      const full=(x,y)=>{
        const t=state.cells[y]?.[x]?.terrain
        return t?.type===TerrainType.Mountain&&t.elevation>=1&&!t.corners&&!t.patchOnly
      }
      // Mutually exclusive bins mirror the previous homogeneous flat audit.
      function scopeOf(x,y,kind){
        if(kind==='rim'||kind==='sea')return kind
        let relief=false
        for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++){
          if(zoneAt(i,j)!==zoneAt(x,y))return 'edgeOrTransition'
          const t=state.cells[j][i].terrain
          if(t&&(t.type!==TerrainType.None||t.corners||t.patchOnly))relief=true
        }
        return relief?'terrainOrCut':'flat'
      }
      const coverage={sea:0,rim:0,edgeOrTransition:0,terrainOrCut:0,flat:0}
      const passes=[]
      for(const hq of [false,true]){
        const phases=hq?['hq']:['baseline','classic','restored']
        const stats={phases,batches:0,cells:0,buried:0,riverCuts:0,splitRims:0,slopeCells:0,
          triangles:0,faces:{dry:0,floor:0,bank:0,slope:0},corners:{grass:0,sand:0,rim:0,floor:0},
          wrong:0,errors:[],control:null}
        const fail=(x,y,reason)=>{
          stats.wrong++
          if(stats.errors.length<8)stats.errors.push({x,y,reason})
        }
        for(let cy=0;cy<rows;cy++)for(let cx=0;cx<cols;cx++){
          const {x0,y0,x1,y1}=bucketSpan(cx,cy,width,height)
          const ground=emptyMesh(),solid=emptyMesh()
          if(hq)solid.uv=[]
          const r={state,frame:mapFrame(state.template),rounded:hq,beds:true,ground,solid,
            riverbed:groundWaterSurfaces(state),water:emptyMesh(),fall:emptyMesh(),under:emptyMesh()}
          const ranges=[]
          for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
            const zone=zoneAt(x,y),kind=kindOf[zone]
            if(!kind)throw Error('Unknown saved zone '+zone)
            if(!hq)coverage[scopeOf(x,y,kind)]++
            stats.cells++
            const gx0=x-width/2,gz0=y-height/2
            const at={x,y,gx0,gz0,x0:gx0-.5,z0:gz0-.5}
            const buried=hq&&kind==='grass'&&full(x,y)&&full(x+1,y)&&full(x,y+1)&&full(x+1,y+1)
            const cut=kind!=='sea'&&!!r.riverbed.pieces(x,y)
            const quarters=kind==='rim'&&!cut?grassCorners(x,y):null
            const start=ground.index.length
            if(kind==='sea')emitSea(r,at)
            else emitLand(r,zone,at)
            if(buried)stats.buried++
            if(cut)stats.riverCuts++
            if(quarters)stats.splitRims++
            const end=ground.index.length
            if(start===end&&!buried)fail(x,y,'missing ground')
            ranges.push({x,y,gx0,gz0,kind,cut,quarters,buried,start,end})
          }
          // Opaque solid masses, when present, precede the slab batch.
          // The independent buried-batch audit handles fully occluded chunks.
          const prefix=cx+','+cy+'/land/'
          if(!ground.positions.length){
            for(const phase of phases)if(snapshots[phase][prefix+1])throw Error('Unexpected slab '+prefix)
            continue
          }
          const geo=toGeometry(ground,'ground margins')
          try{
            const {position:p,color}=geo.attributes,index=geo.index
            for(const [slot,a] of Object.entries({position:p,color,'#index':index})){
              const sha=await hash(a.array)
              for(const phase of phases){
                const batches=snapshots[phase]
                const row=batches[prefix+1]??batches[prefix+0]
                const saved=row?.[slot]
                if(saved?.sha256!==sha||saved.format!==a.array.constructor.name||saved.size!==a.itemSize||
                   saved.count!==a.count||saved.normalized!==a.normalized)throw Error(phase+' '+prefix+' '+slot+' differs from live upload')
              }
            }
            stats.batches++
            for(const {x,y,gx0,gz0,kind,cut,quarters,buried,start,end} of ranges){
              let area=0,slope=false
              const sample={},areas=quarters?[0,0,0,0]:null
              for(let i=start;i<end;i+=3){
                const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)]
                const [a,b,c]=ids
                const bottom=ids.every(v=>p.getY(v)===floor)
                const top=kind!=='sea'&&ids.every(v=>p.getY(v)===slab)
                const face=bottom?'floor':kind==='sea'?'slope':top?'dry':'bank'
                stats.faces[face]++
                stats.triangles++
                let pigment=kind
                if(bottom){
                  if(kind!=='sea'&&!cut)fail(x,y,'unrequested submerged floor')
                  pigment='floor'
                }else if(kind==='sea'){
                  slope=true
                  pigment='sand'
                }
                if(bottom||top||kind==='sea'){
                  const u=v=>p.getX(v)-gx0,w=v=>p.getZ(v)-gz0
                  if(ids.some(v=>u(v)<0||u(v)>1||w(v)<0||w(v)>1))fail(x,y,'triangle outside cell')
                  const size=.5*Math.abs((u(b)-u(a))*(w(c)-w(a))-(w(b)-w(a))*(u(c)-u(a)))
                  if(top||bottom)area+=size
                  // The cut can have both wet and dry triangles within a
                  // quarter. Classify their centroids on the terrain grid,
                  // rather than trusting the chosen draw height alone.
                  if(cut&&size>0&&r.riverbed.submergedAt(gx0+(u(a)+u(b)+u(c))/3,
                    gz0+(w(a)+w(b)+w(c))/3)!==bottom)fail(x,y,'cut floor misplaced')
                  if(top&&quarters){
                    const east=u(a)+u(b)+u(c)>1.5,south=w(a)+w(b)+w(c)>1.5
                    const q=Number(east)+2*Number(south)
                    if(ids.some(v=>(east?u(v)<.5:u(v)>.5)||(south?w(v)<.5:w(v)>.5)))fail(x,y,'rim quarter crossed')
                    areas[q]+=size
                    pigment=quarters[q]?'grass':'rim'
                    sample[pigment]??={q,rgb:[color.getX(a),color.getY(a),color.getZ(a)]}
                  }
                }
                for(const v of ids){
                  const rgb=[color.getX(v),color.getY(v),color.getZ(v)]
                  stats.corners[pigment]++
                  if(!matches(pigment,rgb))fail(x,y,{face,pigment,rgb,index:i})
                }
              }
              if(Math.abs(area-(buried?0:1))>1e-4)fail(x,y,{area,buried})
              if(areas?.some(a=>a!==.25))fail(x,y,{areas})
              if(slope){
                stats.slopeCells++
                let near=false
                for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++)if(zoneAt(i,j)===SAND_ZONE)near=true
                if(!near||!hq)fail(x,y,'unrequested sand slope')
              }
              if(!stats.control&&sample.grass&&sample.rim){
                // Exchange the two sampled corners of the very same rim
                // cell. Global AND per-cell colour inventories still agree.
                const {grass,rim}=sample
                const rejected=Number(!matches('grass',rim.rgb))+Number(!matches('rim',grass.rgb))
                stats.control={x,y,grass,rim,rejected}
              }
            }
          }finally{geo.dispose()}
        }
        passes.push(stats)
      }
      return {width,height,total:width*height,coverage,passes}
    },{raw:JSON.parse(save),palette,snapshots})
    results.push({key,sha,save:digest(save),capture:digest(capture),...result})
  }
}finally{await browser.close()}
console.log(JSON.stringify({palette,results},null,2))
for(const r of results){
  assert.equal(Object.values(r.coverage).reduce((a,b)=>a+b,0),r.total)
  for(const p of r.passes){
    assert.equal(p.wrong,0,r.key+' '+p.phases+' '+JSON.stringify(p.errors))
    assert.equal(p.cells,r.total)
    assert.equal(Object.values(p.corners).reduce((a,b)=>a+b,0),p.triangles*3)
    assert.equal(p.control?.rejected,2,r.key+' quarter swap')
  }
}
