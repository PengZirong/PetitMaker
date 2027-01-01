// Reproject the interiors chosen in the isolated water test onto the
// published medium camera sweep. H.264 and moving highlights contribute
// to these short-term differences. They cannot establish GPU stability.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {Matrix4,Vector3} from 'three'

const end=Number(process.argv[2]??89)
assert([89,90,91,92].includes(end))
const read=stem=>JSON.parse(readFileSync(stem+'.json'))
const root='artifacts/visual-regression/audit'
const rects={
  A:[[546,457,629,517],[679,267,737,289],[702,207,763,219],[727,152,793,161]],
  K:[[428,508,551,553],[845,261,948,282],[860,160,989,201]],
}
const w=768,h=432
const matrix=a=>new Matrix4().fromArray(a)
function samples(meta,tier,[l,t,r,b]){
  const camera=matrix(meta.matrix),eye=new Vector3().setFromMatrixPosition(camera)
  const inv=camera.multiply(matrix(meta.projection).invert())
  const points=[]
  const y=(tier||.08)-.25
  for(let j=t+1;j<b;j+=2)for(let i=l+1;i<r;i+=2){
    const ray=new Vector3(i/640-1,1-j/360,0).applyMatrix4(inv).sub(eye)
    points.push(ray.multiplyScalar((y-eye.y)/ray.y).add(eye))
  }
  return points
}
function track(video,frames,points){
  const sequence=frames.map(({pose,projection},f)=>{
    const vp=matrix(projection).multiply(matrix(pose).invert())
    const at=(x,y)=>{
      const offset=3*((f*h+y)*w+x)
      return .299*video[offset]+.587*video[offset+1]+.114*video[offset+2]
    }
    return points.map(p=>{
      const {x,y,z}=p.clone().applyMatrix4(vp)
      const u=(x+1)*w/2-.5,v=(1-y)*h/2-.5
      const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j
      assert(z>=-1&&z<=1&&i>=0&&j>=0&&i<w-1&&j<h-1)
      return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b
    })
  })
  const means=sequence.map(values=>values.reduce((s,x)=>s+x,0)/values.length)
  const jumps=means.slice(1).map((x,i)=>Math.abs(x-means[i]))
  const diffs=sequence.slice(1).flatMap((values,i)=>values.map((x,j)=>Math.abs(x-sequence[i][j]))).sort((a,b)=>a-b)
  return {means,maxMeanStep:Math.max(...jumps),p95:diffs[Math.floor(.95*diffs.length)],points:points.length}
}
const result={}
for(const [key,boxes] of Object.entries(rects)){
  let previous
  result[key]=[end-1,end].map(version=>{
    const stem=root+version+'/'+key+'-medium-hq'
    const meta=read(stem),{sha,frames,width,height,fps}=read(stem+'-video')
    assert.deepEqual([width,height,fps,frames.length,sha],[w,h,4,8,meta.sha])
    const pose=[meta.matrix,meta.projection,frames]
    if(previous)assert.deepEqual(pose,previous)
    previous=pose
    const video=execFileSync('ffmpeg',['-v','error','-threads','1','-i',stem+'.mp4','-f','rawvideo','-pix_fmt','rgb24','-'],{maxBuffer:12000000})
    assert.equal(video.length,8*w*h*3)
    return {version,sha,tiers:boxes.map((box,i)=>track(video,frames,samples(meta,i,box)))}
  })
}
console.log(JSON.stringify(result,null,2))
