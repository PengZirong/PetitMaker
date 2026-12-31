// Isolated supplemental camera study. The 32 primary cameras and the score do not use these rows.
import assert from 'node:assert/strict'

const root='artifacts/visual-regression/',dir='trials88/probes/lens/'
const stock='e2a582f64681765fe6d34721b9de4ef37b0a43ae'
const prior='371dedf9f50b8a67626f240506c228695d1d95dd'
// Original R87 detail87 camera readbacks, in world units. Last three are yaw, pitch, vertical FOV.
const targets={
  F:['seq1xr','building-sunset-cabin','P16',[-22.09990345,5.17264575,-45.04273374,2,20,36]],
  J:['J29','furniture-food-stall','P15',[-24.05904537,4.08,-17.92466512,-3,17.62229723,32]],
  K:['K1','bridge-light-wood','P17',[-27.26483192,6.65555959,-21.39484171,-24,35,34]]
}
const rad=Math.PI/180
const xyz=p=>[p.x,p.y,p.z]
const coords=p=>[p.fov,...xyz(p.eye),...xyz(p.target)]
function error(a,b){
  assert.equal(a.length,b.length)
  assert(a.every(Number.isFinite)&&b.every(Number.isFinite))
  return Math.max(...a.map((v,i)=>Math.abs(v-b[i])))
}
function near(a,b,label){
  const delta=error(a,b)
  assert(delta<1e-7,label+' deviation '+delta)
}
function same(a,b,fields,name){
  for(const key of fields){
    assert.notEqual(a[key],undefined,name+' missing '+key)
    assert.deepEqual(a[key],b[key],name+' '+key)
  }
}

// Rebuild the inverse of the rigid matrixWorld by projecting onto its basis columns.
// The clipped height is the bounding box's share of the image, including empty corners.
// It does not estimate the number of mesh pixels visible through foreground objects.
function project({matrix:m,projection:p,width,height,fov,angle},{min,max}){
  const az=angle.az*rad,el=angle.el*rad
  const a=Math.sin(az),b=Math.cos(az),u=Math.sin(el),v=Math.cos(el)
  near(m.slice(0,12),[b,0,-a,0,-a*u,v,-b*u,0,a*v,u,b*v,0],'camera basis')
  assert.equal(m[15],1)
  const f=1/Math.tan(fov*rad/2)
  near(p,[f*height/width,0,0,0,0,f,0,0,0,0,p[10],-1,0,0,p[14],0],'perspective')
  assert(p[10]<-1&&p[14]<0)
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
  for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z]){
    const dot=i=>(x-m[12])*m[i]+(y-m[13])*m[i+1]+(z-m[14])*m[i+2]
    const depth=-dot(8)
    assert(depth>0&&Math.abs(p[14]/depth-p[10])<=1,'box beyond depth limits')
    const px=(1+p[0]*dot(0)/depth)*width/2,py=(1-p[5]*dot(4)/depth)*height/2
    left=Math.min(left,px);right=Math.max(right,px)
    top=Math.min(top,py);bottom=Math.max(bottom,py)
  }
  const margin=Math.min(left/width,1-right/width,top/height,1-bottom/height)
  const widthPct=100*(Math.min(width,right)-Math.max(0,left))/width
  const heightPct=100*(Math.min(height,bottom)-Math.max(0,top))/height
  assert(widthPct>0&&heightPct>0)
  return {bounds:[left,top,right,bottom],widthPct,heightPct,marginPct:100*margin,insideMargin:margin>=.07-1e-7}
}

function checkQuery(subject,id){
  assert.equal(subject.id,id)
  assert.equal(subject.queryMs.length,4)
  assert(subject.queryMs.every(x=>Number.isFinite(x)&&x>=0))
  assert(Object.hasOwn(subject,'centred'))
}

function checkPose(frame,expected,id,sha){
  const {subject:s,matrix:m,angle,fov}=frame
  assert.equal(s.id,id)
  assert(s.preset&&frame.settled&&frame.cut.identical)
  const {distance,pitch,azimuth,pivot}=s.preset
  assert(distance>0&&pitch>=3&&pitch<=40&&s.preset.fov===32)
  assert(distance*2*Math.tan(s.preset.fov*rad/2)>=7)
  const target=xyz(pivot),eye=target.map((x,i)=>x+distance*m[8+i])
  near([fov,angle.az,angle.el],[s.preset.fov,azimuth,pitch],id+' lens')
  near(coords(s.active),[fov,...eye,...target],id+' subject pose')
  near(m.slice(12,15),eye,id+' camera position')
  const delta=error(coords(s.before),coords(s.restored))
  assert.equal(s.error,delta)
  assert(delta<1e-7,id+' restore deviation '+delta)
  if(frame.sha===sha)checkQuery(s,id)
  else assert.equal(s.from,sha)
  assert.deepEqual(s.preset,expected.preset)
  near(coords(s.active),coords(expected.active),id+' replay')
  return delta
}

function rgbDiff(a,b){
  const pitch=a.length/720,offset=pitch-1280*4
  assert((offset===0||offset===1)&&b.length===a.length)
  let count=0,peak=0,last=-1
  for(let y=0;y<720;y++)for(let x=0;x<1280;x++){
    const i=y*pitch+offset+x*4
    const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
    if(d){count++;peak=Math.max(peak,d);last=y}
  }
  return {count,peak,last}
}

export function verifySubject88({vis,digests,rgba,read},versions=vis('audit-board88/J').evidence[0].versions){
  assert.equal(versions[0],prior)
  assert.match(versions[1],/^[a-f0-9]{40}$/)
  assert.notEqual(versions[1],prior)
  const sha={51:stock,87:prior,88:versions[1]}
  const geometry=vis(dir+'geometry')
  const rows=[],rejected=[]
  const hash=path=>{
    const digest=digests.get(root+path+'.png')
    assert.match(digest,/^[a-f0-9]{64}$/,path)
    return digest
  }
  for(const key of 'FJK'){
    const [id,catalog,ref,detail]=targets[key],geo=geometry[key]
    assert.equal(geo.id,id)
    const {min,max}=geo.box
    assert(xyz(max).every((x,i)=>Number.isFinite(x)&&x>xyz(min)[i]))
    const h=max.y-min.y
    assert.equal(h>=1&&2*h>=Math.max(max.x-min.x,max.z-min.z),key!=='K')
    const {objects}=read('twelve/'+key)
    assert.equal(objects.find(o=>o.id===id)?.catalogId,catalog)
    const counts={}
    for(const obj of objects)counts[obj.catalogId]=(counts[obj.catalogId]??0)+1
    const board=key==='K'?null:vis(dir+'boards/'+key)
    if(board){
      assert.equal(board.key,key)
      assert.deepEqual(board.counts,counts)
      assert.deepEqual(board.evidence.map(e=>e.view),['detail87','subject88'])
    }
    for(const view of ['detail87','subject88']){
      const name=key+'-'+view
      const path=(r,mode)=>dir+r+'/'+name+'-'+mode
      if(key==='K'&&view==='subject88'){
        assert.equal(geo.lens,null)
        for(const mode of ['classic','hq']){
          const stem=path(88,mode),f=vis(stem),s=f.subject
          assert.deepEqual([f.map,f.mode,f.sha,s.preset],[key,mode,sha[88],null])
          checkQuery(s,id)
          assert.deepEqual(s.active,s.before)
          assert(!digests.has(root+stem+'.png'))
          rejected.push({key,id,mode,queryMs:s.queryMs,centred:s.centred})
        }
        continue
      }
      const next=vis(path(88,'hq'))
      const hashes=[],errors=[]
      for(const round of key==='K'?[88]:[51,87,88]){
        for(const mode of round===51?['classic']:['classic','hq']){
          const stem=path(round,mode),shot=vis(stem),digest=hash(stem)
          assert.deepEqual([shot.map,shot.view,shot.mode,shot.sha,shot.lite,shot.width,shot.height,shot.time],
            [key,view,mode,sha[round],false,1280,720,2],stem)
          assert.deepEqual(shot.replacements,[])
          same(shot,next,['matrix','projection','time','fov','renderer','objects'],stem)
          assert.deepEqual(shot.inventory.counts,next.inventory.counts)
          assert(shot.inventory.strict&&shot.inventory.strictNormals)
          const model=shot.inventory.meshes['m:'+catalog]
          assert(model.sameSource&&model.positions&&model.colors&&model.normals,stem+' model')
          if(mode==='classic'){
            if(hashes.length)assert.equal(digest,hashes[0],stem+' changed Classic')
            else hashes.push(digest)
          }else{
            same(shot,next,['trees','inventory','calls','triangles','profile'],stem)
            assert.deepEqual([shot.profile.environment,shot.profile.remodel,shot.cut.identical],['day',false,true])
            hashes.push(digest)
          }
          if(view==='subject88')errors.push(checkPose(shot,next.subject,id,sha[88]))
        }
      }
      const saved={...next.inventory.counts}
      assert.equal(Object.values(saved).reduce((a,b)=>a+b,0),next.objects)
      for(const extra of ['__plaza__','facility-station'])if(!counts[extra]&&saved[extra]===1)delete saved[extra]
      assert.deepEqual(saved,counts)
      if(view==='detail87')near([...next.matrix.slice(12,15),next.angle.az,next.angle.el,next.fov],detail,name)
      if(!board)continue
      const ev=board.evidence.find(e=>e.view===view)
      assert.deepEqual([ev.ref,ev.versions,ev.previousReplacements],[ref,versions,[]])
      assert.deepEqual(ev.calls,[next.calls,next.calls])
      assert.deepEqual(ev.triangles,[next.triangles,next.triangles])
      const image=r=>rgba(root+path(r,'hq'))
      const box=project(next,geo.box),rgb=rgbDiff(image(87),image(88))
      if(rgb.count)assert.notEqual(hashes[1],hashes[2])
      const row={name,key,id,view,ref,box,hashes,rgb,changed:rgb.count>0}
      if(view==='subject88'){
        assert(box.insideMargin,name+' clipped')
        assert(box.heightPct>rows.at(-1).box.heightPct,name+' did not gain coverage')
        near([next.angle.az],[detail[3]],name+' changed heading')
        const {preset,queryMs,centred}=next.subject
        Object.assign(row,{preset,queryMs,centred,error:Math.max(...errors),restores:errors.length})
      }
      rows.push(row)
    }
  }
  assert.deepEqual([rows.length,rejected.length],[4,2])
  return {rows,rejected}
}
