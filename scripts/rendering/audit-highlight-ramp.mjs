// Independent linear-light ramp through the same resolve shader as the
// editor. The numerical oracle accounts for source quantization and sRGB.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  const url=new URL('/highlight-check',process.env.EDITOR_URL||'http://127.0.0.1:5173').href
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Highlight ramp</title>'}))
  await page.goto(url)
  const results=await page.evaluate(async shared=>{
    const T=await import('/node_modules/three/build/three.module.js')
    const {Finish}=await import('/src/view/map3d/postprocessing/finish.ts')
    const {defaultProfile}=await import('/src/state/display/render-profile.ts')
    const renderer=new T.WebGLRenderer()
    const w=1025,h=4
    renderer.setSize(w,h)
    const gl=renderer.getContext()
    const result=[]
    const geo=new T.PlaneGeometry(2,2)
    const camera=new T.OrthographicCamera(-1,1,1,-1,0,2)
    camera.position.z=1
    const vectors=[[1,.53,.16],[.3,1,.27],[.16,.39,1],[1,1,1]]
    const encode=x=>Math.round(255*Math.min(1,x<=.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055))
    for(const type of [T.HalfFloatType,T.UnsignedByteType]){
      const hdr=type===T.HalfFloatType
      const values=hdr?new Uint16Array(w*h*4):new Uint8Array(w*h*4)
      for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let c=0;c<4;c++){
        const value=c===3?1:vectors[y][c]*x/256
        values[4*(y*w+x)+c]=hdr?T.DataUtils.toHalfFloat(value):Math.round(255*Math.min(1,value))
      }
      const tex=new T.DataTexture(values,w,h,T.RGBAFormat,type)
      tex.needsUpdate=true
      const target=new T.WebGLRenderTarget(w,h,{type})
      const mat=new T.MeshBasicMaterial({map:tex,depthTest:false,depthWrite:false,toneMapped:false})
      const scene=new T.Scene()
      scene.add(new T.Mesh(geo,mat))
      const finish=new Finish(target,mat)
      let ungraded
      for(const variant of ['off','day','night','sunset','snow','classic','day','post-off']){
        const roll=variant==='day'&&hdr
        const profile={...defaultProfile,post:variant!=='post-off',grade:variant!=='off',environment:['sunset','snow','night'].includes(variant)?variant:'day',
          ao:false,contact:false,bloom:false,exposure:1}
        finish.configure(variant==='classic'?undefined:profile)
        finish.frame(camera,{width:w,height:h})
        renderer.render(scene,camera)
        const bytes=new Uint8Array(values.length)
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
        if(gl.getError()!==gl.NO_ERROR)throw Error('Invalid ramp')
        ungraded??=bytes
        let error=0,changed=0,below=0,reversed=0
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){
          const start=4*(y*w+x)
          const peak=x/256
          for(let c=0;c<4;c++){
            const i=start+c
            const src=hdr?T.DataUtils.fromHalfFloat(values[i]):values[i]/255
            const k=shared ? .82 : .76
            const v=shared?peak:src
            const high=v-k
            const scale=roll&&high>0?(k+(1-k)*high/(1-k+high))/v:1
            error=Math.max(error,Math.abs(bytes[i]-encode(c===3?1:src*scale)))
            if(bytes[i]!==ungraded[i]){changed++;if(v<=k)below++}
          }
          const i=start+y%3
          if(x&&bytes[i]<bytes[i-4])reversed++
        }
        result.push({hdr,variant,roll,error,below,changed,reversed})
      }
      finish.configure()
      tex.dispose();mat.dispose();target.dispose()
    }
    geo.dispose();renderer.dispose()
    return result
  },process.argv.includes('--shared'))
  assert.deepEqual(errors,[])
  for(const r of results){
    assert(r.error<=1,JSON.stringify(r))
    assert.equal(r.below+r.reversed,0)
    assert.equal(r.changed>0,r.roll)
  }
  console.log(JSON.stringify(results,null,2))
}finally{await browser.close()}
