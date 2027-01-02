// Independent geometric check of the north outlet in the archived K focus lens.
// No file access, renderer, image data or dependencies. Coordinates are zero-based
// pixel centres (origin at the top left). An "ok" result verifies the geometry
// and framing only. It makes no claim about actual pixels or accepted differences.
export function checkNorth(save, frame) {
  const width = 169, height = 140 // src/config/maps/hexia.json
  const west = 61, east = 67, north = 22, south = 33
  const checks = {
    template: save?.version === 3 && save?.templateId === 'hexia',
    frame: frame?.map === 'K' && frame.view === 'focus' && frame.mode === 'hq'
      && frame.width === 1280 && frame.height === 720 && frame.profile?.falls === true
      && frame.profile?.water === true,
    matrices: [frame?.matrix, frame?.projection].every(m =>
      Array.isArray(m) && m.length === 16 && m.every(Number.isFinite)),
  }
  // For this particular save, '_' is empty and t1:2 / t2:2 mean a square
  // mountain / water column at tier two. Verify the entire RLE length.
  const cells = []
  if (typeof save?.cells === 'string') {
    for (const token of save.cells.split(',')) {
      const pair = token.split('*')
      const count = pair.length === 1 ? 1 : Number(pair[0])
      if (pair.length > 2 || !pair.at(-1) || !Number.isSafeInteger(count)
          || count < 1 || cells.length + count > width * height) {
        return {ok:false, checks:{...checks, rle:false}}
      }
      for (let n=0; n<count; n++) cells.push(pair.at(-1))
    }
  }
  checks.rle = cells.length === width * height
  if (!Object.values(checks).every(Boolean)) return {ok:false, checks}

  const strip = (y, x0, x1) => cells.slice(y*width+x0, y*width+x1+1)
  const spill = strip(north,west-1,east+1)
  const outside = strip(north-1,west,east)
  checks.capped = spill[0] === 't1:2' && spill.at(-1) === 't1:2'
  checks.drop = outside.every(c => c === '_')
  checks.upperPool = true
  for (let y=north; y<=south; y++) {
    if (!strip(y,west,east).every(c => c === 't2:2')) checks.upperPool = false
  }
  const terrain = {west,east,north,south,spill,outside}
  if (!Object.values(checks).every(Boolean)) return {ok:false, checks, terrain}

  // Terrain cell centres are integers, north faces -Z. A drop onto dry
  // ground leaves the upper bed recessed by WATER_RECESS at the cliff.
  // Project that opaque occlusion edge, not the curved sheet's footprint.
  const tier = 2, recess = .25, bed = tier-1, water = tier-recess
  const lip = north-.5+recess
  const m = frame.matrix, p = frame.projection
  const project = (x,h) => {
    const v = [x-width/2-m[12],h-m[13],lip-height/2-m[14]]
    // Camera.matrixWorld is a rigid column-major transform.
    const eye = [0,4,8].map(i => m[i]*v[0]+m[i+1]*v[1]+m[i+2]*v[2])
    const clip = i => p[i]*eye[0]+p[i+4]*eye[1]+p[i+8]*eye[2]+p[i+12]
    const w = clip(3)
    if (!(w>0)) return {x:NaN,y:NaN}
    return {x:(1+clip(0)/w)*frame.width/2-.5, y:(1-clip(1)/w)*frame.height/2-.5}
  }
  const points = {
    westBed:project(west-.5,bed), eastBed:project(east+.5,bed),
    westLip:project(west-.5,water), eastLip:project(east+.5,water),
  }
  const {westBed:a,eastBed:b,eastLip:e} = points
  const bedAt = [595,620,645,670,695].map(x =>
    ({x,y:a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x)}))
  checks.projected = Object.values(points).every(pt => Number.isFinite(pt.x) && Number.isFinite(pt.y))
  checks.eastEdge = b.x >= 695 && b.x < 696 && e.x >= 695 && e.x < 696
  checks.bedEdge = a.x < 595 && bedAt[0].y >= 39 && bedAt[0].y < 40
    && bedAt.at(-1).y > 33 && bedAt.at(-1).y < 34
    && bedAt.every(({y}) => y < 40)
  return {ok:Object.values(checks).every(Boolean),checks,terrain,
    geometry:{lip,bed,water},points,bedAt}
}
