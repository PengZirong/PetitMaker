// Read RGB after the coast and terrain hooks, before Lambert irradiance.
// Run against the live editor. This includes the overlap between grass,
// rim and sand as a separate three-way mix, not as single-colour pixels.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const url=new URL('/bank-paint',process.env.EDITOR_URL||'http://127.0.0.1:5173').href
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Bank paint</title>'}))
  await page.goto(url)
  // LIGHT=1 measures the rendered wall after Lambert instead. Compare
  // two runs with a reference file, holding the camera and sky fixed.
  const lit=process.env.LIGHT==='1'
  const result=await page.evaluate(async lit=>{
    const THREE=await import('/node_modules/three/build/three.module.js')
    const {PALETTE,ZONES}=await import('/src/core/game/profile.ts')
    const {SAND_ZONE,RIM_ZONE}=await import('/src/core/game/zones.ts')
    const {GROUND_SLAB_Y:slab,WATER_RECESS:cut}=await import('/src/view/map3d/geometry/coords.ts')
    const {previewMaterial,sceneStyle}=await import('/src/view/map3d/draw/preview-material.ts')
    const {addGridOverlay,createGridUniforms}=await import('/src/view/map3d/draw/grid-drape.ts')
    const {CoastField}=await import('/src/view/map3d/water/coast.ts')
    const N=128,renderer=new THREE.WebGLRenderer({antialias:false})
    renderer.setSize(N,N)
    const gl=renderer.getContext(),scene=new THREE.Scene()
    const camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,100)
    const geom=new THREE.PlaneGeometry(1,1)
    const colors=new THREE.BufferAttribute(new Float32Array(12),3)
    geom.setAttribute('color',colors)
    const mat=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true})
    const texture=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1,THREE.RGBAFormat)
    addGridOverlay(mat,createGridUniforms())
    const clock={value:2}
    const restore=previewMaterial(mat,'ground',clock)
    CoastField.prototype.bind.call({texture,size:new THREE.Vector2(64,64)},mat,false)
    const compile=mat.onBeforeCompile
    mat.onBeforeCompile=(shader,r)=>{
      compile.call(mat,shader,r)
      const marker='#include <alphatest_fragment>'
      if(shader.fragmentShader.indexOf(marker)<shader.fragmentShader.indexOf('float beachBlend')||!shader.fragmentShader.includes('float beachBlend'))throw Error('Missing coast/alpha hooks')
      if(!lit)shader.fragmentShader=shader.fragmentShader.replace(marker,marker+'\ngl_FragColor = linearToOutputTexel(diffuseColor);return;\n')
    }
    const mesh=new THREE.Mesh(geom,mat)
    scene.add(mesh)
    const samples=[]
    function draw(kind,paint,top,height,width,bank,field,angle=0){
      const vertical=height>0
      mesh.rotation.set(vertical?0:-Math.PI/2,angle,0)
      mesh.position.y=top-height/2
      mesh.scale.set(width,height||width,1)
      camera.left=-width/2
      camera.right=width/2
      camera.top=(height||width)/2
      camera.bottom=-camera.top
      camera.position.set(10*Math.sin(angle),mesh.position.y+(vertical?0:10),vertical?10*Math.cos(angle):0)
      camera.up.set(0,vertical?1:0,vertical?0:-1)
      camera.lookAt(mesh.position)
      camera.updateProjectionMatrix()
      texture.image.data.set(field)
      texture.needsUpdate=true
      const c=new THREE.Color(paint)
      for(let i=0;i<4;i++){
        colors.setXYZ(i,c.r,c.g,c.b)
        geom.attributes.uv.setXY(i,top,bank)
      }
      colors.needsUpdate=geom.attributes.uv.needsUpdate=true
      renderer.render(scene,camera)
      const out=new Uint8Array(N*N*4)
      gl.readPixels(0,0,N,N,gl.RGBA,gl.UNSIGNED_BYTE,out)
      if(gl.getError()!==gl.NO_ERROR||gl.isContextLost()||out[3]!==255)throw Error('Invalid readback')
      return out
    }
    function compare(kind,width,paint,out,reference){
      let changed=0,maxError=0
      for(let i=0;i<out.length;i+=4){
        let diff=0
        for(let j=0;j<3;j++)diff=Math.max(diff,Math.abs(out[i+j]-reference[(reference.length===3?0:i)+j]))
        if(diff)changed++
        maxError=Math.max(maxError,diff)
      }
      samples.push({kind,width,paint,pixels:N*N,changed,maxError})
    }
    function check(kind,paint,top,height,width,bank,field){
      compare(kind,width,paint,draw(kind,paint,top,height,width,bank,field),[1,3,5].map(i=>parseInt(paint.slice(i,i+2),16)))
    }
    if(lit){
      const {addLights,previewDaylight}=await import('/src/view/map3d/scene/environment.ts')
      const sun=addLights(scene)
      for(const environment of ['day','sunset','night','snow']){
        const reset=previewDaylight(scene,sun,{environment})
        sceneStyle(clock).value.y=Number(environment==='snow')
        for(const [i,paint] of PALETTE.elevation.slice(1).entries()){
          for(const [face,angle] of [['top',0],['north',Math.PI],['south',0],['west',-Math.PI/2],['east',Math.PI/2]]){
            const rgba=draw(face,paint,i+1,face==='top'?0:1,2,i?-i:-slab,[0,0,0],angle)
            const digest=await crypto.subtle.digest('SHA-256',rgba)
            const hash=[...new Uint8Array(digest)].map(v=>v.toString(16).padStart(2,'0')).join('')
            // Stay below the turf and above the landing. Average in sRGB
            // to compare with the review images, not as radiometric data.
            const rgb=[0,0,0]
            let clipped=0,pixels=0
            for(let j=N*N;j<2*N*N;j+=4){
              for(let c=0;c<3;c++)rgb[c]+=rgba[j+c]
              if(Math.max(rgba[j],rgba[j+1],rgba[j+2])===255)clipped++
              pixels++
            }
            samples.push({environment,level:i+1,paint,face,hash,pixels,clipped,rgb:rgb.map(v=>v/pixels)})
          }
        }
        reset()
      }
    }else{
      const sand=ZONES[SAND_ZONE].color,rim=ZONES[RIM_ZONE].color
      for(const width of [1.5,8,48]){
        const [grass,...tiers]=PALETTE.elevation
        for(const [i,tint] of tiers.entries()){
          check('terrace',tint,i+1,1,width,i?-i:-slab,[0,0,0])
          check('pool',tint,i+1,cut,width,-(i+1-cut),[0,0,0])
        }
        check('riverbank',grass,slab,cut,width,.8,[0,0,0])
        for(const [id,paint] of [['sand',sand],['rim',rim]])for(const red of [104,124,130]){
          check(id+'-'+red,paint,slab,0,width,.7,[red,255,Number(id==='rim')*255])
        }
        const a=draw('seam',grass,slab,0,width,0,[0,148,255])
        const b=draw('seam',rim,slab,0,width,0,[0,148,255])
        const c=draw('seam',sand,slab,0,width,0,[0,148,0])
        compare('same-rim-coverage',width,rim,a,b)
        compare('distinct-rim-pigment',width,sand,b,c)
      }
    }
    restore()
    mat.dispose()
    geom.dispose()
    texture.dispose()
    renderer.dispose()
    return samples
  },lit)
  console.log(JSON.stringify(result))
  assert.deepEqual(errors,[])
  if(lit){
    assert.equal(result.length,180)
    if(process.env.REFERENCE){
      const {readFileSync}=await import('node:fs')
      const original=JSON.parse(readFileSync(process.env.REFERENCE,'utf8'))
      assert.equal(original.length,result.length)
      for(const [i,row] of result.entries()){
        const prev=original[i]
        for(const k of ['environment','level','paint','face','pixels'])assert.equal(row[k],prev[k])
        if(row.face==='top'||row.environment==='night'||row.environment==='snow')assert.deepEqual(row,prev)
        if(row.environment==='day'&&row.face!=='top'){
          assert(row.rgb.every((c,k)=>c>=prev.rgb[k]),JSON.stringify(row))
          assert.equal(row.clipped,0,JSON.stringify(row))
        }
      }
    }
  }else{
    assert.equal(result.length,81)
    assert(result.filter(s=>s.kind!=='distinct-rim-pigment').every(s=>s.changed===0),'Side or wet-surface pigment changed')
    assert(result.filter(s=>s.kind==='distinct-rim-pigment').every(s=>s.changed>0),'Boundary and beach pigments collapsed')
  }
}finally{await browser.close()}
