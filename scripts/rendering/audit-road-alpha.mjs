// Run against the Vite tree being checked. SCENES contains A.json ... L.json.
// node scripts/rendering/audit-road-alpha.mjs [JF]
// EXPECT_DIFFERENCES=1 is the positive control against the R72 server only.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'

const maps = process.argv[2] ?? 'ABCDEFGHIJKL'
assert.match(maps, /^[A-L]+$/)
const pixelsPerCell = Number(process.env.PIXELS_PER_CELL ?? 32)
assert(Number.isInteger(pixelsPerCell) && pixelsPerCell >= 8 && pixelsPerCell <= 128)
const saves = [...new Set(maps)].map(map => ({
  map, raw: JSON.parse(readFileSync((process.env.SCENES || 'artifacts/twelve') + '/' + map + '.json', 'utf8')),
}))
const url = new URL('/road-alpha-check', process.env.EDITOR_URL || 'http://127.0.0.1:5173').href
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium', args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await page.route(url, route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Road coverage</title>' }))
  await page.goto(url)
  const rows = await page.evaluate(async ({ saves, pixelsPerCell: scale }) => {
    const THREE = await import('/node_modules/three/build/three.module.js')
    const { parseSave } = await import('/src/io/save/parse.ts')
    const { loadParsedSave } = await import('/src/io/save/open-save.ts')
    const { getCatalogItem } = await import('/src/state/catalog/catalog.ts')
    const { RoadSurfaces3D } = await import('/src/view/map3d/layers/road-surfaces.ts')
    const { roadMaterialSettled, roadMaterialReady } = await import('/src/view/shared/road/material.ts')
    const { roadMaterialTexture } = await import('/src/view/shared/road/material-texture.ts')
    const { surfaceImagesReady } = await import('/src/view/shared/road/surface-image.ts')
    await roadMaterialSettled()
    if (!roadMaterialReady()) throw Error('Road band clipper unavailable')

    // Keep the actual material hooks, alpha blending and draw order. Against
    // transparent black, destination alpha is the final coverage of all draws.
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false })
    const gl = renderer.getContext()
    const limit = 1024, block = Math.floor(limit / scale)
    renderer.setSize(limit, limit, false)
    renderer.setClearColor(0, 0)
    const pair = [new Uint8Array(limit * limit * 4), new Uint8Array(limit * limit * 4)]
    const results = []

    function build(state, preview, sources) {
      const scene = new THREE.Scene()
      const layer = new RoadSurfaces3D({
        scene, state: () => state, hiddenLayers: () => new Set(), clock: { value: 2 },
        maxAnisotropy: () => renderer.capabilities.getMaxAnisotropy(),
        disposed: () => false, requestRender() {}, rebuildOwed() {},
      })
      layer.setPreview(preview)
      layer.rebuild()
      const meshes = new Map()
      for (const mesh of scene.children) {
        const m = mesh.material
        const id = sources.get(m.map?.image ?? null)
        if (!id || meshes.has(id) || !mesh.visible || !m.visible || !m.transparent || !mesh.geometry.index?.count) {
          throw Error('Missing, duplicate or unrecognised road surface: ' + id)
        }
        if (m.customProgramCacheKey().startsWith('road-edge-ground-') !== preview) {
          throw Error('Unexpected lighting program for ' + id)
        }
        meshes.set(id, mesh)
      }
      for (const id of sources.values()) if (!meshes.has(id)) throw Error('Missing road surface: ' + id)
      scene.add(new THREE.AmbientLight(0xffffff, Math.PI))
      return { scene, meshes, layer }
    }

    function compare(map, scenes, batch) {
      // Include the union, not just the Classic footprint. A misplaced
      // extension outside a saved road must count as gained coverage.
      const box = new THREE.Box3()
      for (const { meshes } of scenes) for (const [id, mesh] of meshes) {
        mesh.visible = batch === 'all' || batch === id
        if (mesh.visible) box.expandByObject(mesh)
      }
      if (box.isEmpty()) throw Error('Empty road bounds')
      const left = Math.floor(box.min.x) - 1, top = Math.floor(box.min.z) - 1
      const right = Math.ceil(box.max.x) + 1, bottom = Math.ceil(box.max.z) + 1
      const row = { map, batch, pixels: 0, classic: 0, hq: 0, changed: 0, lost: 0, gained: 0, maxDelta: 0 }
      for (let z = top; z < bottom; z += block) for (let x = left; x < right; x += block) {
        const cols = Math.min(block, right - x), lines = Math.min(block, bottom - z)
        const w = cols * scale, h = lines * scale
        const camera = new THREE.OrthographicCamera(0, cols, 0, -lines, .1, 100)
        camera.up.set(0, 0, -1)
        camera.position.set(x, 50, z)
        camera.lookAt(x, 0, z)
        renderer.setViewport(0, 0, w, h)
        for (const [i, { scene }] of scenes.entries()) {
          renderer.render(scene, camera)
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pair[i])
          if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error('Road alpha readback failed')
        }
        row.pixels += w * h
        for (let i = 3; i < w * h * 4; i += 4) {
          const a = pair[0][i], b = pair[1][i]
          if (a) row.classic++
          if (b) row.hq++
          if (a === b) continue
          row.changed++
          if (b < a) row.lost++
          else row.gained++
          row.maxDelta = Math.max(row.maxDelta, Math.abs(a - b))
        }
      }
      if (!row.classic || !row.hq || row.classic === row.pixels || row.hq === row.pixels) {
        throw Error(map + '/' + batch + ': invalid coverage or missing alpha channel')
      }
      results.push(row)
    }

    try {
      for (const { map, raw } of saves) {
        const { state, unknownItems } = loadParsedSave(parseSave(raw))
        if (unknownItems) throw Error(map + ': unrecognised items')
        const ids = new Set(raw.objects.map(o => o.catalogId).filter(id => id.startsWith('path-')))
        if (!ids.size && map !== 'D') throw Error(map + ': missing roads in the source fixture')
        const items = [...ids].map(getCatalogItem)
        await surfaceImagesReady(items)
        // The twelve fixtures use opaque image roads, plus the asphalt
        // shoulder and its solid bands. Test transparent prints in road-art.
        const sources = new Map()
        for (const { roadMaterial } of items) for (const { pattern } of [roadMaterial.edge, ...roadMaterial.layers]) {
          const image = pattern ? roadMaterialTexture(pattern) : null
          sources.set(image, typeof pattern === 'object' ? pattern.image : pattern ?? 'plain')
        }
        const scenes = [build(state, false, sources), build(state, true, sources)]
        try {
          if (!ids.size) results.push({ map, batch: 'no roads' })
          else {
            compare(map, scenes, 'all')
            // Adjacent asphalt bands can conceal each other's errors.
            if (sources.size > 1) for (const id of sources.values()) compare(map, scenes, id)
          }
        } finally {
          for (const { layer } of scenes) { layer.clear(); layer.dispose() }
        }
      }
      return results
    } finally {
      renderer.dispose()
    }
  }, { saves, pixelsPerCell })
  console.log(JSON.stringify({ url, pixelsPerCell, rows }, null, 2))
  assert.deepEqual(errors, [])
  const roads = rows.filter(r => r.pixels)
  if (process.env.EXPECT_DIFFERENCES === '1') {
    assert(roads.some(r => r.changed > 0), 'Expected nonzero coverage differences in the control')
    for (const id of 'JF') if (maps.includes(id)) {
      assert(roads.some(r => r.map === id && r.batch === 'all' && r.changed > 0), id + ': missing positive control')
    }
  } else {
    for (const row of roads) assert.equal(row.changed, 0, row.map + '/' + row.batch + ': road alpha changed')
  }
} finally {
  await browser.close()
}
