// This only reads the existing scene. It does not draw, invoke material callbacks or rebuild anything.
// The expected palette below is for the four road types in artifacts/twelve, not arbitrary user saves.
export default async function inspect() {
  const s = window.liveScene(), grid = window.store.getState().gridState
  const errors = [], review = [], roads = [], transforms = {}, programs = {}
  const gl = s.renderer.getContext(), seen = new Set()
  const sha = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    v => v.toString(16).padStart(2, '0')).join('')
  const digest = canvas => sha(canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data)
  const program = m => {
    const p = s.renderer.properties.get(m)?.currentProgram
    if (!p?.fragmentShader || !p.vertexShader) return null // may never have been in frame
    if (!(p.id in programs)) {
      const vs = gl.getShaderSource(p.vertexShader), fs = gl.getShaderSource(p.fragmentShader)
      // Review leads only. Includes stock Three code and inactive #ifdefs. Light writes are separate.
      if (!vs || !fs) programs[p.id] = null
      else programs[p.id] = {
        faceModes:[vs,fs].map(text=>({
          flat:/^\s*#define\s+FLAT_SHADED\b/m.test(text),
          double:/^\s*#define\s+DOUBLE_SIDED\b/m.test(text),
          undo:/^\s*#undef\s+(?:FLAT_SHADED|DOUBLE_SIDED)\b/m.test(text),
        })),
        color: (vs + '\n' + fs).split('\n').filter(line =>
          /\b(?:vColor|diffuseColor)(?:\.[rgba]{1,4})?\s*[-+*/]?=(?!=)/.test(line)).map(l=>l.trim()),
        lighting: fs.split('\n').filter(line => /\boutgoingLight\s*=(?!=)/.test(line)).map(l=>l.trim()),
      }
    }
    return p.id
  }
  const modelPrograms = {}, surfaces = {}
  for (const [key, {mesh}] of s.instances.groups) {
    seen.add(mesh)
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    modelPrograms[key] = mats.map(program)
    surfaces[key] = mats.map(m => ({
      side:m.side, flatShading:m.flatShading, transparent:m.transparent, alphaTest:m.alphaTest,
      blending:m.blending, visible:mesh.visible && m.visible, emissive:m.emissive?.toArray(),
      maps:['map','alphaMap','emissiveMap','lightMap','aoMap','normalMap','displacementMap']
        .filter(k => !!m[k]), opacity:m.opacity, world:mesh.matrixWorld.toArray()
    }))
    if (mesh.instanceMatrix) {
      transforms[key] = await sha(mesh.instanceMatrix.array.subarray(0, mesh.count*16))
    }
  }
  if (s.hiddenLayers?.size) errors.push('Show all elevations first')
  if (s.profile.remodel) errors.push('Remodel enabled')
  const palette = {
    'path-garden-stone': [2.5,'ffffff'], 'path-rustic-dirt':[2,'ffffff'],
    'path-cobblestone':[3,'ffffff'], 'path-urban-asphalt':[2,'ffffff'],
    slabs:[1,'9d9f90'], plain:[0,'515653','e3e3d7'],
  }
  const expected = new Set()
  for (const o of grid.objects.values()) {
    if (o.catalogId.startsWith('path-')) expected.add(o.catalogId)
    if (o.catalogId === 'path-urban-asphalt') { expected.add('slabs'); expected.add('plain') }
  }
  const byHash = new Map()
  for (const id of expected) {
    if (id === 'plain') continue
    if (id === 'slabs') {
      // A procedural F shoulder has no original file. Recreate via an independent module cache.
      const {roadMaterialTexture} = await import('/src/view/shared/road/material-texture.ts?pm64-reference')
      byHash.set(await digest(roadMaterialTexture('slabs')), id)
    } else {
      const image = new Image()
      image.src = '/src/assets/surfaces/' + id + '.png'
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 512
      canvas.getContext('2d').drawImage(image,0,0,512,512)
      byHash.set(await digest(canvas), id)
    }
  }
  const linear = h => h.match(/../g).map(hex => {
    const x = parseInt(hex,16)/255
    return x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4
  })
  for (const mesh of s.roads.meshes) {
    seen.add(mesh)
    const m = mesh.material, t = m.map, g = mesh.geometry
    const {uv, position, color} = g.attributes
    const r = {triangles:g.index.count/3, program:program(m), cache:m.customProgramCacheKey()}
    const props=s.renderer.properties.get(m)
    const active=props?.currentProgram?.program
    if(active && gl.getProgramParameter(active,gl.LINK_STATUS)){
      const loc=gl.getUniformLocation(active,'uRoadTime')
      r.clock={scene:s.streamTime.value,bound:props.uniforms?.uRoadTime===s.streamTime,
        gpu:loc===null ? null : gl.getUniform(active,loc)}
    }
    roads.push(r)
    if (!uv || !color || color.itemSize !== 4 || !m.transparent) {
      r.extraSolid = true
      errors.push('Unexpected solid on road layer (' + r.triangles + ' triangles)')
      continue
    }
    r.sha256 = t?.image instanceof HTMLCanvasElement ? await digest(t.image) : null
    const id = r.id = t ? byHash.get(r.sha256) : 'plain'
    if (!id || !expected.delete(id)) { errors.push('Unexpected/duplicate road: '+JSON.stringify(r)); continue }
    const [repeat,...hexes] = palette[id], allowed = hexes.map(linear)
    if (!mesh.visible || !m.visible || !m.vertexColors || m.opacity !== 1 || m.color.toArray().some(x=>x!==1)
        || m.alphaMap || m.alphaTest) errors.push(id + ': material')
    if (t) {
      const scale = 1/repeat
      if (t.flipY || t.wrapS!==1000 || t.wrapT!==1000 || t.colorSpace!=='srgb' || t.channel!==0 ||
          t.repeat.x!==scale || t.repeat.y!==scale || t.rotation || t.offset.x || t.offset.y ||
          t.center.x || t.center.y || !t.matrixAutoUpdate) errors.push(id+': sampler')
    }
    let maxUvError = 0, badRgb = 0, full = 0, partial = 0
    for (let i=0; i<position.count; i++) {
      maxUvError = Math.max(maxUvError,
        Math.abs(uv.getX(i)-position.getX(i)-grid.template.width/2),
        Math.abs(uv.getY(i)-position.getZ(i)-grid.template.height/2))
      if (!allowed.some(v=>v.every((x,c)=>Math.abs(color.array[4*i+c]-x)<1e-5))) badRgb++
      const alpha = color.getW(i)
      if (alpha===1) full++
      else if (alpha>0 && alpha<1) partial++
      else if (alpha!==0) errors.push(id+': invalid coverage')
    }
    // Integrate the piecewise-linear vertex alpha on the horizontal plane.
    // This counts overlapping triangles separately. It deliberately excludes
    // the artwork alpha and the fragment shader's subsequent edge modulation.
    let area=0, weighted=0
    for(let j=0;j<g.index.count;j+=3){
      const a=g.index.getX(j), b=g.index.getX(j+1), c=g.index.getX(j+2)
      const x=position.getX(a), z=position.getZ(a)
      const triangle=.5*Math.abs((position.getX(b)-x)*(position.getZ(c)-z)
        -(position.getX(c)-x)*(position.getZ(b)-z))
      area+=triangle
      weighted+=triangle*(color.getW(a)+color.getW(b)+color.getW(c))/3
    }
    const attributes={}
    for(const [k,attr] of Object.entries({position,uv,color,index:g.index})){
      attributes[k]=await sha(attr.array)
    }
    r.footprint={area,weighted,attributes,world:mesh.matrixWorld.toArray()}
    Object.assign(r,{maxUvError,badRgb,full,partial})
    if (!(maxUvError<.00003) || badRgb || !full) errors.push(id+': UV, tint or full coverage')
  }
  for (const id of expected) errors.push('Missing road batch '+id)
  const meadow = {}
  for (const [id, b] of s.vegetation?.meadow?.batches ?? []) {
    seen.add(b.mesh)
    meadow[id] = {placed:b.count, visible:b.mesh.count}
    if (b.count && !['grass','sedge','rim'].includes(id)) errors.push('Unexpected meadow geometry '+id)
  }
  for (const c of s.terrain.chunks.values()) for (const m of c.meshes) seen.add(m)
  const layers = {contact:s.contacts?.shadows?.count ?? 0, offshore:!!s.offshore, particles:!!s.floating}
  for (const m of [s.contacts?.shadows, s.terrain.outerWater, s.offshore?.mesh]) seen.add(m)
  // Expect sea-floor, offshore depth and weather here. Diff the inventory; don't label each item a replacement.
  s.scene.traverseVisible(o => {
    if (seen.has(o) || !(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return
    review.push({name:o.name,type:o.type,material:o.material?.type,count:o.count,
      vertices:o.geometry?.attributes.position?.count,order:o.renderOrder})
  })
  return {errors, roads, transforms, surfaces, modelPrograms, programs, meadow, layers, review}
}

export function compare(hq, classic) {
  const keys = new Set([...Object.keys(hq.transforms), ...Object.keys(classic.transforms)])
  const changedTransforms = [...keys].filter(k => hq.transforms[k] !== classic.transforms[k])
  // FrontSide + smoothed normals on the closed catalog crowns are expected differences in R63.
  const changedSurfaces = [...keys].filter(k=>JSON.stringify(hq.surfaces[k])!==JSON.stringify(classic.surfaces[k]))
  return {errors:[...hq.errors,...classic.errors], changedTransforms, changedSurfaces,
    otherLayers:{hq:hq.review,classic:classic.review}}
}
