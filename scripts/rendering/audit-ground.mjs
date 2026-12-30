// Run against the Vite editor. Isolate dry flat land colour from scene lighting.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/chromium', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  const url = new URL('/terrain-pigment-check', process.env.EDITOR_URL || 'http://127.0.0.1:5173').href
  await page.route(url, route => route.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><title>Land colour</title>' }))
  await page.goto(url)
  const checks = await page.evaluate(async () => {
    const THREE = await import('/node_modules/three/build/three.module.js')
    const { previewMaterial } = await import('/src/view/map3d/draw/preview-material.ts')
    const { addGridOverlay, createGridUniforms } = await import('/src/view/map3d/draw/grid-drape.ts')
    const { PALETTE, ZONES } = await import('/src/core/game/profile.ts')
    const { SAND_ZONE } = await import('/src/core/game/zones.ts')
    const { GROUND_SLAB_Y } = await import('/src/view/map3d/geometry/coords.ts')
    const renderer = new THREE.WebGLRenderer({ antialias: false })
    const size = 128
    renderer.setSize(size,size)
    const gl = renderer.getContext()
    const scene = new THREE.Scene()
    const camera = new THREE.OrthographicCamera(-1,1,1,-1,.01,100)
    camera.position.y = 30
    camera.up.set(0,0,-1)
    camera.lookAt(0,0,0)
    const geometry = new THREE.PlaneGeometry(64,64).rotateX(-Math.PI/2)
    const colors = new THREE.BufferAttribute(new Float32Array(12),3)
    geometry.setAttribute('color',colors)
    const samples = []
    for (const hq of [false,true]) {
      const mat = new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true})
      addGridOverlay(mat,createGridUniforms())
      const reset = hq && previewMaterial(mat,'ground',{value:0})
      const compile = mat.onBeforeCompile
      mat.onBeforeCompile = (shader, renderer) => {
        compile.call(mat,shader,renderer)
        const marker = '#include <alphamap_fragment>'
        if(!shader.fragmentShader.includes(marker)) throw Error('Missing albedo boundary')
        // Inspect the rendered albedo after the land hook. Exclude light,
        // fog, wet shoreline coverage, the editing grid and tone mapping.
        shader.fragmentShader = shader.fragmentShader.replace(marker,
          marker+'\n gl_FragColor = linearToOutputTexel(diffuseColor); return;\n')
      }
      const mesh = new THREE.Mesh(geometry,mat)
      scene.add(mesh)
      const paints = [...PALETTE.elevation,ZONES[SAND_ZONE].color,Object.values(ZONES).find(x=>x.rim).color]
      for (const [tier,paint] of paints.entries()) {
        const color = new THREE.Color(paint)
        const y = tier>0 && tier<PALETTE.elevation.length ? tier : GROUND_SLAB_Y
        for (let i=0;i<colors.count;i++) {
          colors.setXYZ(i,color.r,color.g,color.b)
          geometry.attributes.uv.setXY(i,y,0)
        }
        geometry.attributes.uv.needsUpdate = colors.needsUpdate = true
        mesh.position.y=y
        for (const width of [1.5,8,48]) {
          camera.zoom = 2/width
          camera.updateProjectionMatrix()
          renderer.render(scene,camera)
          const out = new Uint8Array(size*size*4)
          gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,out)
          if(gl.getError()!==gl.NO_ERROR||gl.isContextLost()) throw Error('Readback failed')
          const rgb = [1,3,5].map(i=>parseInt(paint.slice(i,i+2),16))
          let changed = 0, maxError = 0
          for(let j=0;j<out.length;j+=4){
            const d = Math.max(...rgb.map((c,i)=>Math.abs(c-out[j+i])))
            if(d)changed++
            maxError=Math.max(d,maxError)
          }
          samples.push({hq,tier,paint,width,pixels:size*size,changed,maxError})
        }
      }
      scene.remove(mesh)
      if(reset)reset()
      mat.dispose()
    }
    geometry.dispose()
    renderer.dispose()
    return samples
  })
  assert.deepEqual(errors,[])
  console.log(JSON.stringify(checks))
  assert(checks.length>=72)
  assert.equal(checks.filter(x=>x.changed).length,0,'Flat dry ground no longer matches the source palette')
} finally {
  await browser.close()
}
