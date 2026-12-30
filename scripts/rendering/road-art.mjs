// Run against the Vite editor. Isolate road colour, ink opacity and edge coverage from scene lighting.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/chromium', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  const url = new URL('/road-art-check', process.env.EDITOR_URL || 'http://127.0.0.1:5173').href
  await page.route(url, route => route.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html><title>Road art</title>' }))
  await page.goto(url)
  const checks = await page.evaluate(async () => {
    const THREE = await import('/node_modules/three/build/three.module.js')
    const { roadFinish, softenRoadEdge } = await import('/src/view/map3d/draw/road-edge.ts')
    const { surfaceImageReady } = await import('/src/view/shared/road/surface-image.ts')
    const { roadMaterialTexture } = await import('/src/view/shared/road/material-texture.ts')
    const { roadPatternRepeat } = await import('/src/view/shared/road/pattern.ts')
    const renderer = new THREE.WebGLRenderer({ alpha: true, premultipliedAlpha: false })
    const gl = renderer.getContext()
    const scene = new THREE.Scene()
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 10)
    camera.position.z = 2
    scene.add(new THREE.AmbientLight(0xffffff, Math.PI))
    const plane = new THREE.PlaneGeometry(2, 2)
    const checks = []
    // Asphalt has a patterned shoulder plus image bands. Exercise the shoulder
    // at half geometric coverage to catch the former brown tint on partial alpha.
    for (const sample of ['path-garden-stone', 'path-rustic-dirt', 'path-cobblestone',
      'path-urban-asphalt', 'path-urban-asphalt/edge', 'print-leaves-summer']) {
      const [id, edge] = sample.split('/')
      const { default: item } = await import('/src/config/catalog/road/' + id + '.json')
      const road = item.roadMaterial
      const pattern = edge ? road.edge.pattern : item.surfacePrint ??
        [road.edge, ...road.layers].find(layer => layer.pattern?.kind === 'image').pattern
      const finish = roadFinish(id, pattern)
      if (!edge) {
        if (pattern.image !== id) throw Error('Wrong source image for ' + id)
        await surfaceImageReady(pattern)
      }
      const canvas = roadMaterialTexture(pattern)
      const size = canvas.width
      renderer.setSize(size, size)
      const repeat = roadPatternRepeat(pattern)
      const original = canvas.getContext('2d').getImageData(0, 0, size, size).data
      const texture = new THREE.CanvasTexture(canvas)
      texture.colorSpace = THREE.SRGBColorSpace
      texture.flipY = false
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping
      texture.repeat.setScalar(1 / repeat)
      const uv = plane.attributes.uv
      // One complete tile at its catalog scale, from the first to the last texel.
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (i % 2) * repeat, Math.floor(i / 2) * repeat)
      uv.needsUpdate = true
      const color = new THREE.Color(edge ? road.edge.color : '#ffffff')
      const vertices = new Float32Array(uv.count * 4)
      for (let i = 0; i < uv.count; i++) vertices.set([color.r, color.g, color.b, edge ? .5 : 1], 4 * i)
      plane.setAttribute('color', new THREE.BufferAttribute(vertices, 4))
      // Keep the shader output before blending with a background.
      const material = new THREE.MeshLambertMaterial({
        map: texture, vertexColors: true, transparent: true, blending: THREE.NoBlending,
      })
      const mesh = new THREE.Mesh(plane, material)
      scene.add(mesh)
      function draw(hq) {
        softenRoadEdge(material, hq, finish)
        material.needsUpdate = true
        renderer.render(scene, camera)
        const pixels = new Uint8Array(size * size * 4)
        gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        return new Uint32Array(pixels.buffer)
      }
      const classic = draw(false), hq = draw(true)
      let changed = 0
      for (let i = 0; i < classic.length; i++) if (classic[i] !== hq[i]) changed++
      // WebGL reads from the bottom row. Check against the decoded PNG as well
      // so a shared override or UV flip in both modes cannot pass the comparison.
      const rgba = new Uint8Array(hq.buffer)
      let maxError = 0, alphaError = 0, translucent = 0
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const src = (y * size + x) * 4, dst = ((size - 1 - y) * size + x) * 4
          const alpha = original[src + 3]
          if (alpha > 0 && alpha < 255) translucent++
          alphaError = Math.max(alphaError, Math.abs(alpha * (edge ? .5 : 1) - rgba[dst + 3]))
          // A tinted procedural shoulder is compared to Classic. For images,
          // suppress unpremultiplication rounding at nearly transparent pixels.
          if (!edge) for (let c = 0; c < 3; c++) {
            maxError = Math.max(maxError, Math.abs(original[src + c] - rgba[dst + c]) * alpha / 255)
          }
        }
      }
      checks.push({ id: sample, colors: new Set(classic).size, pixels: classic.length,
        translucent, changed, maxError: edge ? null : maxError, alphaError })
      scene.remove(mesh)
      material.dispose()
      texture.dispose()
    }
    plane.dispose()
    renderer.dispose()
    return checks
  })
  console.table(checks)
  assert.deepEqual(errors, [])
  for (const check of checks) {
    assert(check.colors > (check.id.endsWith('/edge') ? 16 : 256), check.id + ' missing or flat')
    // Classic applies smoothstep to ink opacity. HQ must preserve the actual
    // decal alpha instead. Opaque tiles and the shoulder must still agree.
    if (check.id.startsWith('print-')) assert(check.translucent > 0, 'missing translucent ink')
    else assert.equal(check.changed, 0, check.id + ' changed in HQ')
    assert(check.alphaError <= 1, check.id + ' changed alpha')
    if (check.maxError !== null) assert(check.maxError <= 1, check.id + ' diverges from the source PNG')
  }
} finally {
  await browser.close()
}
