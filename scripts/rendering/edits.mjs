// Run in the disposable Scene A browser after camera placement, with the editor's frame loop active.
// No direct render calls. The edited and restored maps ride the editor's own invalidations.
export async function edits(page) {
  return page.evaluate(async () => {
    const [commands, { TerrainType }, { moveObject }, { serialize }, { parseSave },
      { loadParsedSave }, { canonicalize }, { worldToScreen, screenRay }, { pickSurface },
      { waterSurfaceY }, { viewportRect }] = await Promise.all([
      import('/src/core/model/command-build.ts'), import('/src/core/model/types.ts'),
      import('/src/tools/objects/actions.ts'), import('/src/io/save/json-codec.ts'),
      import('/src/io/save/parse.ts'), import('/src/io/save/open-save.ts'),
      import('/src/io/save/canonical.ts'), import('/src/view/map3d/camera/screen-ray.ts'),
      import('/src/view/map3d/geometry/terrain/pick.ts'), import('/src/view/map3d/geometry/coords.ts'),
      import('/src/platform/device/viewport/viewport-space.ts'),
    ])
    const scene = window.liveScene()
    const { commandExecutor: exec, gridState: map, layerVisibility, setLayerVisibility } = window.store.getState()
    const checks = []
    const ms = {}
    const check = (ok, name, details) => {
      if (!ok) throw Error('Editor regression: ' + name + ' ' + JSON.stringify(details ?? ''))
      checks.push(name)
    }
    check(scene?.running && scene.liveState === map && map.objects.get('A1')?.catalogId === 'bridge-plank'
      && !exec.canRedo() && !exec.canUndo() && !scene.hiddenLayers.size, 'clean Scene A')
    const depth = exec.historyDepth()
    const canonical = state => JSON.stringify(canonicalize(state))
    const before = canonical(map)
    const id = 'rendering-regression-fir'
    const pose = () => [...scene.camera.position.toArray(), ...scene.controls.target.toArray(), scene.camera.fov]
    const initialPose = pose()
    const shot = () => new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error('Editor frame timed out')), 60000)
      scene.onNextPaint(() => {
        clearTimeout(timeout)
        resolve()
      })
    })
    const stroke = (key, command) => {
      const start = performance.now()
      exec.transaction({}, tx => {
        const result = exec.execute(command)
        check(result.success, key + ' accepted', result.errors)
        const issues = tx.commit()
        check(!issues.length, key + ' committed', issues)
      })
      ms[key] = performance.now() - start
    }
    const at = (x, y) => map.cells[y][x].terrain
    const screen = (x, height, y) => worldToScreen(scene.camera, x - map.template.width / 2, height,
      y - map.template.height / 2, viewportRect(scene.renderer.domElement))
    const surface = (x, h, y, kind) => {
      const p = screen(x, h, y)
      const { ray } = screenRay(scene.camera, p.x, p.y, viewportRect(scene.renderer.domElement))
      const hit = pickSurface(scene.meshState(), ray.origin, ray.direction)
      check(hit?.kind === kind && hit.cell.x === x && hit.cell.y === y, kind + ' pick', hit)
    }
    const toggle = async visible => {
      setLayerVisibility(1, visible)
      const deadline = performance.now() + 30000
      while (scene.hiddenLayers.has(1) === visible && performance.now() < deadline) {
        await new Promise(resolve => setTimeout(resolve, 25))
      }
      check(scene.hiddenLayers.has(1) !== visible, visible ? 'layer shown' : 'layer hidden')
    }
    const started = performance.now()
    try {
      stroke('mountain', commands.paintTerrainCommand([{ x: 52, y: 49 }], TerrainType.Mountain, 1))
      stroke('cut', commands.trimTerrainCommand(52, 49, ['fan', 'square', 'square', 'square']))
      stroke('water', commands.paintTerrainCommand([{ x: 53, y: 51 }], TerrainType.Water, 0))
      check(at(52, 49)?.corners?.[0] === 'fan' && at(53, 51)?.type === TerrainType.Water, 'cut and water retained')
      const tree = { id, catalogId: 'tree-fir', position: { x: 62, y: 48 }, rotation: 0, elevation: 0 }
      stroke('tree', commands.placeObjectCommand(tree))
      const time = performance.now()
      const move = moveObject(exec, map, map.objects.get(id), 63, 49)
      ms.move = performance.now() - time
      check(move.ok && map.objects.get(id)?.position.y === 49, 'move', move.refusal)
      const moved = canonical(map)
      check(exec.undoEdit() && map.objects.get(id)?.position.y === 48, 'undo move')
      check(exec.redoEdit() && canonical(map) === moved, 'redo move')
      const invalid = moveObject(exec, map, map.objects.get(id), 58, 48)
      check(!invalid.ok && invalid.refusal && canonical(map) === moved, 'water rejects tree')
      const json = serialize(map, { view3d: scene.getCurrentAngle() })
      const parsed = parseSave(JSON.parse(json))
      const loaded = loadParsedSave(parsed)
      check(!loaded.unknownItems && loaded.historyHolds && canonical(loaded.state) === moved &&
        loaded.state.objects.has(id), 'edited JSON round trip')
      check(JSON.stringify(parsed.file.camera.view3d) === JSON.stringify(scene.getCurrentAngle()), 'camera round trip')
      const first = performance.now()
      await shot()
      ms.nextFrame = performance.now() - first
      ms.editsToPaint = performance.now() - started
      surface(52, 1, 49, 'terrain')
      surface(53, waterSurfaceY(0), 51, 'water')
      const pixel = screen(63.5, 2, 49.5)
      check(scene.pickObjectAt(pixel.x, pixel.y) === id, 'moved tree pick', pixel)
      await toggle(false)
      check(scene.meshState().cells[49][52].terrain?.elevation === 0 && at(52, 49)?.elevation === 1, 'peel leaves live grid intact')
      await toggle(true)
      check(scene.meshState().cells[49][52].terrain?.corners?.[0] === 'fan', 'peel restored cut')
      check(exec.historyDepth() === depth + 5, 'five undo steps')
    } finally {
      // Only the clean capture fixture reaches this point. Leave no regression steps on either stack.
      window.store.setState({ layerVisibility })
      if (exec.canRedo()) exec.redoEdit()
      while (exec.historyDepth() > depth && exec.discardEdit()) { /* discard exactly our edits */ }
      await shot()
    }
    check(canonical(map) === before && !exec.canRedo() && exec.historyDepth() === depth, 'map and history restored')
    check(!scene.hiddenLayers.size && !scene.objectBoundingBox(id), 'scene restored')
    check(pose().every((value, i) => Math.abs(value - initialPose[i]) < 1e-7), 'camera unchanged')
    return { checks, ms, highQuality: window.store.getState().highQualityPreview, objects: map.objects.size }
  })
}
