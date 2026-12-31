// A chunk can lose its second opaque batch if every ground quad lies
// underneath four full-height columns. Rebuild both inputs from the save
// and verify the actual upload streams before classifying an omission.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {chromium} from 'playwright'
const [dir,keys='ABCDEFGHIJKL']=process.argv.slice(2)
const read=f=>JSON.parse(readFileSync(f,'utf8'))
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium'})
try{
  const page=await browser.newPage()
  const url=new URL('/check-terrain-uploads',process.env.EDITOR_URL||'http://127.0.0.1:5173').href
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!DOCTYPE html><title>Terrain uploads</title>'}))
  await page.goto(url)
  const output=[]
  for(const key of keys){
    const {sha,map,view,surfaces,identical}=read(join(dir,key+'-sources.json'))
    assert.deepEqual([map,view,identical],[key,'medium',true])
    assert.deepEqual(surfaces.map(s=>s.phase),['baseline','classic','hq','restored'])
    for(const s of surfaces)assert.deepEqual(s.errors,[],key+' '+s.phase)
    const [baseline,,hq]=surfaces
    const notes=surfaces.flatMap(s=>s.review)
    const extra=[],missing=[],resolved=[]
    for(const note of notes){
      const match=/^(\d+),(\d+)\/(land\/1: missing|under\/0: new) terrain batch$/.exec(note)
      if(match)missing.push({note,under:match[3].startsWith('under'),cx:Number(match[1]),cy:Number(match[2])})
      else extra.push(note)
    }
    if(missing.length){
      const raw=read(join(process.env.SCENES||'artifacts/twelve',key+'.json'))
      const findings=await page.evaluate(async({raw,missing})=>{
        const {parseSave}=await import('/src/io/save/parse.ts')
        const {loadParsedSave}=await import('/src/io/save/open-save.ts')
        const {getCell}=await import('/src/core/model/grid-model.ts')
        const {TerrainType}=await import('/src/core/model/types.ts')
        const {GRASS_ZONE}=await import('/src/core/game/zones.ts')
        const {bucketSpan}=await import('/src/core/grid/buckets.ts')
        const {buildChunkTerrain}=await import('/src/view/map3d/geometry/terrain/terrain-geometry.ts')
        const {toGeometry}=await import('/src/view/map3d/draw/mesh-upload.ts')
        const {state}=loadParsedSave(parseSave(raw))
        const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a)),b=>b.toString(16).padStart(2,'0')).join('')
        const streams=async data=>{
          if(!data.positions.length)return null
          const g=toGeometry(data,'terrain probe')
          try{
            return {position:await hash(g.attributes.position.array),color:await hash(g.attributes.color.array)}
          }finally{g.dispose()}
        }
        const out=[]
        for(const {note,cx,cy,under} of missing){
          const {x0,y0,x1,y1}=bucketSpan(cx,cy,state.template.width,state.template.height)
          let buried=0
          for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
            if(getCell(state.cells,x,y)?.zone!==GRASS_ZONE)continue
            const cover=[[x,y],[x+1,y],[x,y+1],[x+1,y+1]].every(([a,b])=>{
              const t=getCell(state.cells,a,b)?.terrain
              return t?.type===TerrainType.Mountain&&t.elevation>=1&&!t.patchOnly&&!t.corners
            })
            if(cover)buried++
          }
          const plain=buildChunkTerrain(state,cx,cy,false,false)
          const shaded=buildChunkTerrain(state,cx,cy,true,true)
          if(under){
            out.push({note,cx,cy,under,plain:await streams(plain.under),shaded:await streams(shaded.under)})
            continue
          }
          out.push({note,cx,cy,buried,cells:(x1-x0)*(y1-y0),plain:await streams(plain.ground),
            shaded:await streams(shaded.ground),top:await streams(shaded.solid)})
        }
        return out
      },{raw,missing})
      for(const row of findings){
        const root=row.cx+','+row.cy+'/land/'
        const matches=(s,i,streams)=>streams&&Object.entries(streams).every(([k,h])=>
          s.geometries[s.terrain[root+i]?.geometry]?.attributes[k]?.sha256===h)
        if(row.under){
          const batch=row.cx+','+row.cy+'/under/0'
          const item=hq.terrain[batch]
          const src=Object.values(baseline.terrain).filter(t=>t.role==='under')
          const id=item.materials[0]
          const original=src.some(t=>t.materials[0]===id)
          const known=item.palette.every(color=>src.some(t=>t.palette.includes(color)))
          if(!row.plain&&row.shaded&&original&&known&&
            Object.entries(row.shaded).every(([k,h])=>hq.geometries[item.geometry].attributes[k].sha256===h)){
            assert.deepEqual(hq.materials[id].surface,baseline.materials[id].surface)
            assert.deepEqual(hq.materials[id].slots,baseline.materials[id].slots)
            resolved.push(row)
          }else extra.push(row)
          continue
        }
        if(row.cells===row.buried&&!row.shaded&&matches(baseline,1,row.plain)&&matches(hq,0,row.top))resolved.push(row)
        else extra.push(row)
      }
    }
    const record={key,sha,identical,phases:surfaces.map(s=>s.summary),resolved,extra}
    output.push(record)
    console.log(key,'verified terrain',resolved.length,'needs review',extra.length,extra.slice(0,2))
  }
  writeFileSync(join(dir,'summary.json'),JSON.stringify(output,null,2))
  if(output.some(o=>o.extra.length))process.exitCode=1
}finally{await browser.close()}
