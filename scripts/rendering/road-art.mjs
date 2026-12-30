// Run against the Vite editor. Isolate the opaque surface from scene lighting and feathering.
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
    const { surfaceImage, surfaceImageReady } = await import('/src/view/shared/road/surface-image.ts')
    const size = 512
    const renderer = new THREE.WebGLRenderer()
    renderer.setSize(size, size)
    const gl = renderer.getContext()
    const scene = new THREE.Scene()
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 10)
    camera.position.z = 2
    scene.add(new THREE.AmbientLight(0xffffff, Math.PI))
    const plane = new THREE.PlaneGeometry(2, 2)
    const checks = []
    for (const id of ['path-garden-stone', 'path-rustic-dirt', 'path-cobblestone']) {
      const { default: item } = await import('/src/config/catalog/road/' + id + '.json')
      const { pattern } = item.roadMaterial.edge
      const finish = roadFinish(id, pattern)
      if (!finish) throw Error('Unrecognised road ' + id)
      await surfaceImageReady(pattern)
      const canvas = surfaceImage(pattern)
      const original = canvas.getContext('2d').getImageData(0, 0, size, size).data
      const texture = new THREE.CanvasTexture(canvas)
      texture.colorSpace = THREE.SRGBColorSpace
      texture.flipY = false
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping
      texture.repeat.setScalar(1 / pattern.repeat)
      const uv = plane.attributes.uv
      // One complete tile at its catalog scale, from the first to the last texel.
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (i % 2) * pattern.repeat, Math.floor(i / 2) * pattern.repeat)
      uv.needsUpdate = true
      const material = new THREE.MeshLambertMaterial({ map: texture })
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
      let maxError = 0
      for (let y = 0; y < size; y++) {
        for (let i = 0; i < size * 4; i++) {
          const src = original[y * size * 4 + i]
          const dst = rgba[(size - 1 - y) * size * 4 + i]
          maxError = Math.max(maxError, Math.abs(src - dst))
        }
      }
      checks.push({ id, colors: new Set(classic).size, pixels: classic.length, changed, maxError })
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
    assert(check.colors > 256, check.id + ' missing or flat')
    assert.equal(check.changed, 0, check.id + ' changed in HQ')
    // Allow rounding in the GPU's sRGB conversion.
    assert(check.maxError <= 1, check.id + ' diverges from the source PNG')
  }
} finally {
  await browser.close()
}
