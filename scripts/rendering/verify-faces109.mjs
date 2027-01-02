// Isolated face-order experiment. R109 in the two timing directories is
// the trial checkout, independent of the release used by verifyReview.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
import {checkPairs} from './verify-paired-cost.mjs'
import {compare} from './verify-review.mjs'

const original='e2a582f64681765fe6d34721b9de4ef37b0a43ae'
const control='9b3354f1dc591529d66533a8aba81e6c5f780631'
const trial='6d6c4b7a6c47b1a16bad6e4cdc5fe974f3c2d985'
const patch='230ca7d6c14d5e23da6aca9ed14c523bf05fb1f99c28f162b03bcadb88925fa1'
const digest=data=>createHash('sha256').update(data).digest('hex')
const camera=['map','view','angle','fov','matrix','projection','time','width','height','renderer','lite','objects','trees']
const bases=['audit108/','faces/check/']
const film='C-medium-hq'

async function rgb(png){
  const {data,info}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
  return data
}

function difference(pair,width,height){
  // compare() has a fixed 1280-pixel stride. Pad only the storage for
  // smaller frames and exclude all padding from its region and divisor.
  const padded=pair.map(data=>{
    assert.equal(data.length,width*height*3)
    if(width===1280)return data
    const out=Buffer.alloc(1280*height*3)
    for(let y=0;y<height;y++)data.copy(out,y*1280*3,y*width*3,(y+1)*width*3)
    return out
  })
  const metrics=compare(padded,[0,0,width,height])
  const [a,b]=pair
  const grid=()=>Array.from({length:3},()=>Array(4).fill(0))
  const changed=grid(),large=grid()
  let left=width,top=height,right=0,bottom=0,peakAt=null
  for(let i=0;i<a.length;i+=3){
    const delta=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
    if(!delta)continue
    const x=i/3%width,y=Math.floor(i/3/width)
    const row=Math.floor(3*y/height),col=Math.floor(4*x/width)
    changed[row][col]++
    if(delta>=8)large[row][col]++
    if(delta===metrics.peak&&!peakAt)peakAt=[x,y]
    left=Math.min(left,x)
    top=Math.min(top,y)
    right=Math.max(right,x+1)
    bottom=Math.max(bottom,y+1)
  }
  const sum=matrix=>matrix.flat().reduce((s,n)=>s+n,0)
  assert.deepEqual([sum(changed),sum(large)],[metrics.changed,metrics.large])
  return {...metrics,bounds:metrics.changed?[left,top,right,bottom]:null,peakAt,tiles:{changed,large}}
}

function decode(file,track){
  const {width,height,frames,fps}=track
  const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries',
    'stream=codec_name,pix_fmt,width,height,avg_frame_rate:frame=best_effort_timestamp_time','-of','json',file]))
  assert.equal(probe.streams.length,1)
  const s=probe.streams[0]
  assert.deepEqual([s.codec_name,s.pix_fmt,s.width,s.height,s.avg_frame_rate],['h264','yuv420p',width,height,fps+'/1'])
  assert.deepEqual(probe.frames.map(f=>Number(f.best_effort_timestamp_time)),frames.map(f=>f.t))
  const size=width*height*3
  const data=execFileSync('ffmpeg',['-nostdin','-v','error','-xerror','-threads','1','-i',file,
    '-map','0:v:0','-vsync','0','-pix_fmt','rgb24','-threads','1','-f','rawvideo','pipe:1'],
    {maxBuffer:size*(frames.length+1)})
  assert.equal(data.length,size*frames.length)
  return frames.map((_,i)=>data.subarray(size*i,size*(i+1)))
}

function median(values){
  const sorted=values.slice().sort((a,b)=>a-b),mid=sorted.length/2
  assert(mid>0&&Number.isInteger(mid)&&values.every(Number.isFinite))
  return (sorted[mid-1]+sorted[mid])/2
}

function timings(root,meta){
  const options={control,trial,folder:'faces',trialRef:'check',count:8}
  const batches=[false,true].map(reverse=>checkPairs(root,109,'C',{...options,reverse}).results.C)
  const samples=['','-reverse'].map(suffix=>meta('faces/audit-pairs109'+suffix+'/C'))
  for(const row of samples)assert.equal(row.classic.sha,control)
  const [a,b]=[0,1].map(i=>samples.flatMap(row=>row.series[i]))
  const before=median(a),after=median(b)
  const paired=a.map((v,i)=>100*(b[i]/v-1))
  const order=samples.flatMap(row=>row.order.filter((_,i)=>i%2===0))
  function group(first){
    const values=paired.filter((_,i)=>order[i]===first)
    assert.equal(values.length,8)
    return {count:values.length,pairedMedian:median(values),wins:values.filter(v=>v<0).length}
  }
  const wins=paired.filter(v=>v<0).length
  assert.equal(wins,batches[0].wins+batches[1].wins)
  return {batches,before,after,change:100*(after/before-1),pairedMedian:median(paired),wins,
    byOrder:{controlFirst:group(108),trialFirst:group(109)}}
}

export async function verifyFaces109(root){
  const raw=name=>readFileSync(join(root,name))
  const meta=name=>JSON.parse(raw(name+'.json'))
  assert.equal(digest(raw('patches/faces.patch')),patch)
  const frames={}
  for(const view of ['medium','player']){
    const stock='audit51/C-'+view+'-classic'
    const ref=meta(stock)
    assert.deepEqual([ref.sha,ref.map,ref.view,ref.mode,ref.width,ref.height,ref.time,ref.lite,ref.replacements],
      [original,'C',view,'classic',1280,720,2,false,[]])
    for(const mode of ['classic','hq']){
      const name='C-'+view+'-'+mode
      const [a,b]=bases.map(base=>meta(base+name))
      assert.deepEqual([a.sha,b.sha,a.mode,b.mode,a.replacements,b.replacements],[control,trial,mode,mode,[],[]])
      for(const key of camera){
        assert.notEqual(ref[key],undefined,name+' '+key)
        assert.deepEqual(a[key],ref[key],name+' control '+key)
        assert.deepEqual(b[key],ref[key],name+' trial '+key)
      }
      for(const key of ['profile','calls','triangles','inventory','memory']){
        assert.notEqual(a[key],undefined,name+' '+key)
        assert.deepEqual(b[key],a[key],name+' '+key)
      }
      assert.deepEqual(a.profile,{...ref.profile,remodel:false})
      assert.deepEqual([a.inventory.strict,a.inventory.strictNormals,a.inventory.counts],[true,true,ref.inventory.counts])
      assert.deepEqual(Object.keys(a.inventory.meshes).sort(),Object.keys(ref.inventory.meshes).sort())
      const png=bases.map(base=>raw(base+name+'.png'))
      if(mode==='classic'){
        assert.deepEqual([a.calls,a.triangles],[ref.calls,ref.triangles])
        assert(png[0].equals(raw(stock+'.png'))&&png[1].equals(png[0]),name+' Classic pixels')
      }else{
        for(const shot of [a,b]){
          assert.deepEqual([shot.cut.identical,shot.cut.calls,shot.cut.triangles],[true,shot.calls,shot.triangles])
        }
      }
      const pair=await Promise.all(png.map(rgb))
      frames[name]={sha256:png.map(digest),calls:a.calls,triangles:a.triangles,...difference(pair,1280,720)}
    }
  }
  const [track,candidate]=bases.map(base=>meta(base+film+'-video'))
  const still=meta(bases[0]+film)
  const {map,view,mode,width,height,fps,seconds,sweep}=track
  assert.deepEqual([track.sha,map,view,mode,width,height,fps,seconds,sweep,track.frames.length],
    [control,'C','medium','hq',768,432,4,2,8,8])
  assert.deepEqual(candidate,{...track,sha:trial})
  assert.deepEqual(track.frames[0].pose,still.matrix)
  for(const [i,f] of track.frames.entries()){
    assert.deepEqual([f.t,f.pose.length,f.projection],[i/fps,16,still.projection])
    assert(f.pose.every(Number.isFinite))
    const az=(still.angle.az+sweep*Math.sin(2*Math.PI*f.t/seconds))*Math.PI/180
    assert(Math.abs(f.pose[0]-Math.cos(az))<1e-10&&Math.abs(f.pose[2]+Math.sin(az))<1e-10)
  }
  const names=bases.map(base=>base+film+'.mp4')
  const clips=names.map(name=>decode(join(root,name),track))
  // The encoder inputs were not retained. These are differences between
  // decoded, independently compressed clips, including compression noise.
  const decoded=track.frames.map(({t},i)=>({i,t,...difference(clips.map(clip=>clip[i]),width,height)}))
  const video={sha256:names.map(name=>digest(raw(name))),width,height,fps,seconds,sweep,
    source:'decoded H.264 yuv420p to rgb24',decoded}
  return {control,trial,patch,frames,video,...timings(root,meta)}
}
