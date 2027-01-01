// Independent normalized pinhole projection. Coordinates use the untouched, full frame.
export function reconstruct({stand, yawDegrees, ride, lens, viewport, anchors}, arm=1) {
  if (![...stand,yawDegrees,ride,lens,arm,viewport.width,viewport.height].every(Number.isFinite)
      || stand.length!==3 || Math.abs(ride)>1 || lens<.5 || lens>2 || arm<=0 || arm>1
      || viewport.width<=0 || viewport.height<=0) throw Error('invalid camera input')
  const rad=Math.PI/180, yaw=yawDegrees*rad
  const fov=32-(lens<1?20:16)*Math.log2(lens)
  const f=1/(2*Math.tan(rad*fov/2)), aspect=viewport.width/viewport.height
  const up=2.7+4.5*ride+ride*ride, back=8.5+1.75*ride-1.25*ride*ride
  const tilt=Math.atan2(up,back), cp=Math.cos(tilt), sp=Math.sin(tilt), sy=Math.sin(yaw), cy=Math.cos(yaw)
  const [sx,h,sz]=stand, eye=[sx+back*sy*arm,h+1.3+up*arm,sz+back*cy*arm]
  function project([x,y,z]) {
    const dx=x-eye[0],dy=y-eye[1],dz=z-eye[2]
    const line=sy*dx+cy*dz, depth=-cp*line-sp*dy
    if(depth<=0) throw Error('anchor behind camera')
    return [.5+f*(cy*dx-sy*dz)/(aspect*depth),.5-f*(cp*dy-sp*line)/depth]
  }
  const points={head:[sx,h+1.75,sz],feet:stand,...anchors}
  const uv=Object.fromEntries(Object.entries(points).map(([k,p])=>[k,project(p)]))
  return {eye,fov,pitchDegrees:tilt/rad,aspect,points,uv}
}

// Inverse of the first point considered by trailLanding for a level, dry tile at natural zoom.
export function entryFor({stand:[x,y,z],entryAzimuth:azimuth}) {
  const heading=azimuth*Math.PI/180
  const step=1.3/Math.tan(.52*32*Math.PI/180)
  return {fov:34,pitch:42,distance:15,azimuth,pivot:{x:x-step*Math.sin(heading),y,z:z-step*Math.cos(heading)}}
}
