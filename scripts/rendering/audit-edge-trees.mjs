// Optional static diagnostic on a fully drawn paused HQ scene, before or after
// the candidate. No frame is drawn. Recomputes sector and vertex support from
// the canonical attributes without importing either version of wind.ts.
export default function probeEdgeTrees(){
  const s=window.liveScene(), cam=s.camera
  if(!s.original.length || !cam.isPerspectiveCamera)throw Error('Need a settled HQ perspective camera')
  const clip=cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse).elements
  const planes=[[0,-1],[0,1],[1,1],[1,-1],[2,-1],[2,1]].map(([k,sign])=>{
    const p=[0,4,8,12].map(j=>clip[j+3]+sign*clip[j+k])
    const n=Math.hypot(...p.slice(0,3))
    return p.map(x=>x/n)
  })
  const groups=[], rejected=[], skipped=[]
  let saved=0
  for(const [key,{mesh:m,isModel}] of s.instances.groups){
    const g=m.geometry,pos=g.getAttribute('position'),flex=g.getAttribute('aFlex'),paint=g.getAttribute('aLeafPaint')
    if(!flex || !paint || !isModel || !m.visible || !m.count)continue
    const size=g.index?.count??pos.count
    if(m.instanceColor||m.morphTexture||(m.count<12&&size*m.count<3072)||Array.isArray(m.material)||m.material.transparent||
      m.instanceMatrix.updateRanges.length||!g.boundingSphere||pos.count!==flex.count||paint.count!==flex.count){
      skipped.push(key);continue
    }
    const {center,radius}=g.boundingSphere, band=radius*.3
    const boxes=new Map(), margins=new Float64Array(pos.count)
    let reach=0
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
      const a=margins[i]=Math.max(0,flex.getX(i))*(1.33*Math.hypot(.80,.31)+Math.max(0,paint.getZ(i))*Math.hypot(.065,.166))
      reach=Math.max(reach,a)
      const sector=4*(y<center.y-band?0:y>center.y+band?2:1)+2*Number(x>center.x)+Number(z>center.z)
      const b=boxes.get(sector)??[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]
      boxes.set(sector,[Math.min(b[0],x-a),Math.min(b[1],y),Math.min(b[2],z-a),
        Math.max(b[3],x+a),Math.max(b[4],y),Math.max(b[5],z+a)])
    }
    const matrix=m.matrixWorld.clone()
    let baseline=0, delta=0, scans=0
    for(let slot=0;slot<m.count;slot++){
      m.getMatrixAt(slot,matrix)
      const sphere=g.boundingSphere.clone()
      sphere.radius+=reach+.002
      sphere.applyMatrix4(matrix).applyMatrix4(m.matrixWorld)
      const e=matrix.premultiply(m.matrixWorld).elements,c=sphere.center
      const ds=planes.map(([x,y,z,h])=>x*c.x+y*c.y+z*c.z+h)
      if(!(sphere.radius>0)||ds.some(d=>d< -sphere.radius))continue
      let old=true,reason
      for(let j=0;j<4;j++){
        if(ds[j]>=sphere.radius)continue
        const [x,y,z,h]=planes[j]
        const col=i=>x*e[i]+y*e[i+1]+z*e[i+2]
        const u=col(0),v=col(4),w=col(8),across=Math.abs(u)+Math.abs(w)
        const padded=h+col(12)+.01+.002*(across+Math.abs(v))
        if(![...boxes.values()].some(b=>padded+u*b[u<0?0:3]+v*b[v<0?1:4]+w*b[w<0?2:5]>=0)){
          old=false;break
        }
        if(ds[j]>=0||reason)continue
        scans++
        let maximum=-Infinity
        for(let i=0;i<pos.count;i++){
          maximum=Math.max(maximum,padded+u*pos.getX(i)+v*pos.getY(i)+w*pos.getZ(i)+across*margins[i])
          if(maximum>=0)break
        }
        if(maximum<0)reason={key,slot,plane:j,clearance:-maximum,triangles:size/3}
      }
      if(!old)continue
      baseline++
      if(reason){delta++;saved+=size/3;rejected.push(reason)}
    }
    groups.push({key,total:m.count,scans,baseline,delta,expected:baseline-delta,trianglesPerInstance:size/3})
  }
  return {groups,skipped,rejected,predictedSavedTriangles:saved,
    caveat:'CPU prediction for this settled main-camera view, not observed draw calls or time.'}
}
