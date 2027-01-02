// Separate differences at rasterization from differences after H.264 decoding.
// A rerun is evidence for the published sweep only if the same video is produced.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import sharp from 'sharp'

const root='artifacts/visual-regression/audit'
const digest=file=>createHash('sha256').update(readFileSync(file)).digest('hex')
const png=path=>sharp(path).removeAlpha().raw().toBuffer()
function delta(a,b,w,h){
  assert.equal(a.length,w*h*3)
  assert.equal(b.length,a.length)
  let pixels=0,peak=0,at=null
  for(let i=0;i<a.length;i+=3){
    const error=Math.max(...[0,1,2].map(c=>Math.abs(a[i+c]-b[i+c])))
    if(error)pixels++
    if(error>peak){
      peak=error
      at=[i/3%w,Math.floor(i/3/w)]
    }
  }
  return {pixels,peak,at}
}
const names=readdirSync(root+71).filter(f=>/-(hq|classic)\.(mp4|png)$/.test(f))
assert.equal(names.length,76)
const changed=names.filter(f=>digest(root+'70/'+f)!==digest(root+'71/'+f))
const results=[]
for(const key of new Set(changed.map(f=>f[0]))){
  const stem='/'+key+'-medium-hq'
  let first
  const versions=[70,71].map(n=>{
    const path=root+n+'-raw'+stem
    const source=root+n+stem
    const read=base=>JSON.parse(readFileSync(base+'-video.json'))
    const meta=read(path)
    assert.deepEqual(meta,read(source))
    const {sha,...camera}=meta
    if(!first)first=camera
    assert.deepEqual(camera,first)
    assert.deepEqual([meta.width,meta.height,meta.frames.length],[768,432,8])
    for(const ext of ['.mp4','.png'])assert.equal(digest(path+ext),digest(source+ext))
    const video=execFileSync('ffmpeg',['-v','error','-threads','1','-i',path+'.mp4','-f','rawvideo','-pix_fmt','rgb24','-'],{maxBuffer:12000000})
    assert.equal(video.length,8*768*432*3)
    return {path,sha,video,mp4:digest(path+'.mp4')}
  })
  const still=delta(...await Promise.all(versions.map(v=>png(v.path+'.png'))),1280,720)
  const frames=[]
  const size=768*432*3
  for(let i=0;i<8;i++){
    const files=versions.map(v=>v.path+'-raw-'+i+'.png')
    const raw=delta(...await Promise.all(files.map(png)),768,432)
    const decoded=delta(...versions.map(v=>v.video.subarray(i*size,(i+1)*size)),768,432)
    frames.push({i,raw,decoded,hashes:files.map(digest)})
  }
  results.push({key,versions:versions.map(({sha,mp4})=>({sha,mp4})),still,frames})
  console.log(key,still,frames.filter(f=>f.raw.pixels||f.decoded.pixels).map(({hashes,...f})=>f))
}
writeFileSync('artifacts/catalog-audit/tree-motion-R71.json',JSON.stringify({changed,results},null,2))
