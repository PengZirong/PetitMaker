// Sample the same live editor at deterministic timestamps, including camera motion.
// Frame stepping is deliberately decoupled from the host GPU's refresh rate.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { writeFileSync, renameSync } from 'node:fs'

export async function video(page,base,angle,metadata,fixed=false){
 const fps=Number(process.env.VIDEO_FPS||12)
 const seconds=fixed ? 2 : Number(process.env.VIDEO_SECONDS||10)
 const sweep=fixed ? 0 : Number(process.env.SWEEP||0)
 // A rerun must never truncate a byte-identical archived clip sharing its inode.
 const target=base+'.mp4'
 const temp=base+'.'+process.pid+'.part.mp4'
 const encoder=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-i','-','-an','-c:v','libx264','-threads','2','-preset','veryfast','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',temp],{stdio:['pipe','ignore','inherit']})
 const closed=once(encoder,'close')
 const frames=[]
 try{
  await page.evaluate(()=>{
   const s=liveScene()
   s.stopWater()
   cancelAnimationFrame(s.raf)
   s.raf=0
   s.scheduleFrame=()=>{}
  })
  // Calibrated shots pivot on the terrain. applyCameraAngle would reintroduce
  // the whole-map target height and jump on the very first frame.
  const orbit=['focus','side','player','pier','surf','courtyard','river'].includes(metadata.view)?await page.evaluate(()=>{
    const {camera,controls}=liveScene().cam
    return {eye:camera.position.clone().sub(controls.target).toArray(),pivot:controls.target.toArray()}
  }):null
  for(let i=0;i<fps*seconds;i++){
   const t=i/fps
   const progress=(1-Math.cos(i*Math.PI/(fps*seconds-1)))/2
   const fly=process.env.TOUR && metadata.map==='F'
   const shot=fly?{...angle,dist:1.08-.86*progress,tx:angle.tx*progress,tz:angle.tz*progress,el:62-32*progress}:angle
   const az=angle.az+sweep*(process.env.TOUR?progress-.5:Math.sin(2*Math.PI*t/seconds))
   const frame=await page.evaluate(({angle,t,az,orbit})=>{
    const s=liveScene()
    if(orbit){
      const {camera,controls}=s.cam
      const [x,y,z]=orbit.eye
      const a=(az-angle.az)*Math.PI/180
      controls.target.fromArray(orbit.pivot)
      camera.position.set(x*Math.cos(a)+z*Math.sin(a),y,z*Math.cos(a)-x*Math.sin(a)).add(controls.target)
      controls.update()
    }else s.applyCameraAngle({...angle,az})
    s.cam.keepAboveGround()
    s.streamTime.value=t
    s.renderFrame()
    return {t,pose:s.camera.matrixWorld.elements,projection:s.camera.projectionMatrix.elements,
      image:s.renderer.domElement.toDataURL('image/png')}
   },{angle:shot,t,az,orbit})
   const {image,...pose}=frame
   frames.push(pose)
   // Keep the actual uncompressed input to the encoder at half-second
   // intervals. Useful for tracking subpixel leaf edges and their shade.
   if(process.env.WIND_SAMPLES && sweep===0 && i%Math.max(1,Math.round(fps/2))===0)
     writeFileSync(base+'-frame-'+i+'.png',Buffer.from(image.split(',')[1],'base64'))
   if(fixed && i===0)writeFileSync(base+'-first.png',Buffer.from(image.split(',')[1],'base64'))
   const png=Buffer.from(image.split(',')[1],'base64')
   if(process.env.RAW_SWEEP==='1')writeFileSync(base+'-raw-'+i+'.png',png)
   if(!encoder.stdin.write(png))await once(encoder.stdin,'drain')
   if(i%fps===0)console.log(base,t,'s')
  }
 }finally{encoder.stdin.end()}
 const [code]=await closed
 if(code!==0)throw Error('Video encoder exited '+code)
 renameSync(temp,target)
 writeFileSync(base+'-video.json',JSON.stringify({...metadata,fps,seconds,sweep,frames}))
}
