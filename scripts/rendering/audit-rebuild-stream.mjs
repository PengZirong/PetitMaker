// Rebuild the one changed K batch without starting a scene or reading its
// rendered objects. Each Vite root provides its own saved-map geometry code.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
const v=process.env.REVIEW_ROOT||'artifacts/visual-regression'
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const save=read(join(process.env.SCENES||'artifacts/twelve','K.json'))
const key='3,2/water/1',frames=[]
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium'})
try{
  for(const [n,url] of [[83,process.env.PREVIOUS_URL],[84,process.env.EDITOR_URL]]){
    const page=await browser.newPage()
    const host=new URL('/rebuild-stream',url).href
    await page.route(host,r=>r.fulfill({contentType:'text/html',body:'<title>Check cascade</title>'}))
    await page.goto(host)
    const proof=await page.evaluate(async raw=>{
      const {parseSave}=await import('/src/io/save/parse.ts')
      const {loadParsedSave}=await import('/src/io/save/open-save.ts')
      const {buildChunkTerrain}=await import('/src/view/map3d/geometry/terrain/terrain-geometry.ts')
      const {toGeometry}=await import('/src/view/map3d/draw/mesh-upload.ts')
      const {fallField}=await import('/src/view/map3d/water/fields.ts')
      const {state}=loadParsedSave(parseSave(raw))
      const make=hq=>{
        const sheets=[]
        const {fall}=buildChunkTerrain(state,3,2,hq,hq,hq?s=>sheets.push(s):undefined)
        const geo=toGeometry(fall,'waterfall proof')
        if(hq)fallField(geo,sheets)
        const attrs={...geo.attributes,'#index':geo.index}
        const result=Object.fromEntries(Object.entries(attrs).map(([k,a])=>{
          const bytes=new Uint8Array(a.array.buffer,a.array.byteOffset,a.array.byteLength)
          return [k,btoa(String.fromCharCode(...bytes))]
        }))
        geo.dispose()
        return result
      }
      return {classic:make(false),hq:make(true)}
    },save)
    const source=read(join(v,'trials'+n,'source','K-sources.json'))
    frames.push({round:n,sha:source.sha,...proof})
    await page.close()
  }
}finally{await browser.close()}
assert.deepEqual(frames[0].classic,frames[1].classic)
writeFileSync(join(v,'trials84','rebuilt.json'),JSON.stringify({key,frames}))
console.log(key,frames.map(f=>[f.round,f.sha,Object.keys(f.hq)]))
