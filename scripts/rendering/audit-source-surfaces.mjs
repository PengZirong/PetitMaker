// Pass directly to page.evaluate four times on the same, fully loaded scene.
// Compare CPU source data, not Three's program IDs, texture units or upload versions.
// This probe never draws, compiles, changes materials or asks Three to build a cache.
export default async function inspectSource({phase}) {
  const errors = [], review = [], allowed = []
  const models = {}, terrain = {}, geometries = {}, materials = {}, textures = {}
  const result = {phase,errors,review,allowed,models,terrain,geometries,materials,textures}
  const s = window.liveScene?.()
  if (!s) return {...result,errors:['Missing liveScene']}
  const hq = phase === 'hq', start = phase === 'baseline'
  const token = Symbol.for('PetitMaker.surfaceAudit')
  const sessions = window[token] ??= new WeakMap()
  if (start) sessions.delete(s)
  const saved = sessions.get(s)
  const base = saved?.snapshot
  const originals = new Set()
  if (!['baseline','classic','hq','restored'].includes(phase)) errors.push('Unknown phase '+phase)
  if (!start && !base) errors.push('Missing baseline for this scene')
  if (!!s.original?.length !== hq) errors.push('Unexpected preview mode for '+phase)
  if (s.profile?.remodel) errors.push('Remodel enabled')
  const layer = s.terrain
  if (layer.dirty?.size) errors.push('Terrain rebuild pending')
  const hash = async bytes => {
    const d = await crypto.subtle.digest('SHA-256',bytes)
    return Array.from(new Uint8Array(d),x=>x.toString(16).padStart(2,'0')).join('')
  }
  const digest = value => hash(new TextEncoder().encode(JSON.stringify(value)))
  const same = (a,b) => JSON.stringify(a) === JSON.stringify(b)
  const list = x => Array.isArray(x) ? x : [x]
  const guard = async (key,job) => {
    try { return await job() }
    catch (e) { errors.push(key+': '+String(e)) }
  }
  // Scope every cache to one call: neither identity nor version proves that
  // the underlying typed array or a canvas wasn't edited in place.
  const memo = fn => {
    const seen = new WeakMap()
    return x => {
      if (!seen.has(x)) seen.set(x,fn(x))
      return seen.get(x)
    }
  }
  const describeImage = async image => {
    if (!image) return null
    if (Array.isArray(image)) return Promise.all(image.map(x=>describeImage(x.image ?? x)))
    const {width,height,depth} = image
    if (ArrayBuffer.isView(image.data)) return {width,height,depth,format:image.data.constructor.name,sha256:await hash(image.data)}
    const url = image.currentSrc || image.src
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth || width
    canvas.height = image.naturalHeight || height
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image,0,0)
    return {width:canvas.width,height:canvas.height,url,sha256:await hash(ctx.getImageData(0,0,canvas.width,canvas.height).data)}
  }
  const texture = memo(async t => {
    const fields = ['mapping','wrapS','wrapT','magFilter','minFilter','anisotropy','colorSpace','flipY',
      'premultiplyAlpha','unpackAlignment','type','format','internalFormat','channel','rotation','matrixAutoUpdate','generateMipmaps']
    const data = Object.fromEntries(fields.map(k=>[k,t[k]]))
    for (const k of ['offset','repeat','center','matrix']) data[k] = t[k]?.toArray()
    data.image = t.isRenderTargetTexture ? 'render target' : await guard('image '+t.uuid,()=>describeImage(t.image))
    if (t.mipmaps?.length) data.mips = await guard('mips '+t.uuid,()=>describeImage(t.mipmaps))
    textures[t.uuid] = {source:t.source?.uuid,version:t.version,...data,sha256:await digest(data)}
    return t.uuid
  })
  // Collect the optional vertex table after all original texture and material
  // promises settle. Preserve the original resource order for the R92 digest.
  const grove = new Map()
  const material = memo(async m => {
    const slots = {}, uniforms = {}
    const fields = ['type','vertexColors','flatShading','side','shadowSide','transparent','opacity','alphaTest',
      'premultipliedAlpha','blending','colorWrite','depthWrite','depthTest','visible','emissiveIntensity']
    const surface = Object.fromEntries(fields.map(k=>[k,m[k]]))
    surface.color = m.color?.toArray()
    surface.emissive = m.emissive?.toArray()
    // Include all own map slots (also null slots) and nonstandard textures.
    for (const key of Object.keys(m).sort()) {
      const v = m[key]
      if (v?.isTexture) slots[key] = await texture(v)
      else if (/^(map|.*Map)$/.test(key) && v == null) slots[key] = null
    }
    // Only read existing shader tables. Off-camera or disposed variants
    // can lack a linked program. A stale table is not an active map slot.
    const props = s.renderer.properties
    const cached = props.has(m) ? props.get(m) : null
    const table = cached?.uniforms ?? m.uniforms ?? {}
    for (const [key,u] of Object.entries(table)) {
      const v = u?.value
      if (key==='uGrove') {
        grove.set(m,{texture:v,ready:table.uGroveReady?.value,program:cached?.currentProgram})
        continue
      }
      if (v?.isTexture) uniforms[key] = await texture(v)
      else if (Array.isArray(v) && v.some(x=>x?.isTexture)) {
        uniforms[key] = await Promise.all(v.map(x=>x?.isTexture ? texture(x) : null))
      }
    }
    materials[m.uuid] = {surface,slots,uniforms,linked:!!cached?.currentProgram}
    return m.uuid
  })
  const compareMaterial = (name,oldId,id,ocean=false) => {
    const before = base.materials[oldId], after = materials[id]
    const wanted = {...before.surface}
    if (hq && ocean) Object.assign(wanted,{depthWrite:layer.wetMat.depthWrite,alphaTest:1/255})
    for (const k of Object.keys(wanted)) {
      if (!same(wanted[k],after.surface[k])) errors.push(name+': material '+k+' '+JSON.stringify([wanted[k],after.surface[k]]))
    }
    for (const slot of new Set([...Object.keys(before.slots),...Object.keys(after.slots)])) {
      const a = before.slots[slot], b = after.slots[slot]
      if (!a && !b) continue
      if (!a || !b || base.textures[a].sha256 !== textures[b].sha256) errors.push(name+': texture changed '+slot)
      else if (a !== b || base.textures[a].source !== textures[b].source) review.push(name+': new texture identity, same bytes and sampler '+slot)
    }
  }
  const geometry = memo(async g => {
    if (start) originals.add(g)
    const entries = {...g.attributes}
    if (g.index) entries['#index'] = g.index
    for (const [key,attrs] of Object.entries(g.morphAttributes)) {
      attrs.forEach((a,i)=>{ entries['#morph:'+key+':'+i] = a })
    }
    const attributes = Object.fromEntries(await Promise.all(Object.keys(entries).sort().map(async k=>{
      const a = entries[k]
      return [k,{format:a.array.constructor.name,size:a.itemSize,count:a.count,normalized:a.normalized,
        stride:a.data?.stride,offset:a.offset,sha256:await hash(a.array)}]
    })))
    const data = {attributes,groups:g.groups.map(x=>({...x})),range:[g.drawRange.start,String(g.drawRange.count)]}
    geometries[g.uuid] = {...data,sha256:await digest(data)}
    return g.uuid
  })
  // Original trees are non-indexed. HQ can add an index selecting
  // bit-identical corners; verify every original stream in face order.
  const checkTree = (name,source,g) => {
    const before = geometries[source.uuid], after = geometries[g.uuid]
    const helpers = ['aTreeLight','aCrownAxis','aLeafPaint','aFlex']
    for (const k of Object.keys(g.attributes)) {
      if (!source.attributes[k] && !helpers.includes(k)) errors.push(name+': unexpected tree stream '+k)
    }
    const count = x=>x.index?.count ?? x.attributes.position.count
    if (count(source)!==count(g) || !same(before.groups,after.groups) || !same(before.range,after.range) ||
      Object.keys(g.morphAttributes).length) throw Error('Tree topology changed')
    for (const [k,a] of Object.entries(source.attributes)) {
      if (!same(before.attributes[k],after.attributes[k])) throw Error('Changed tree attribute '+k)
      for (let i=0;i<count(g);i++) {
        const u=source.index?.getX(i)??i, v=g.index?.getX(i)??i
        if (u===v) continue
        if (v>=a.count || u>=a.count) throw Error('Invalid tree corner '+i)
        for (let c=0;c<a.itemSize;c++) {
          if (!Object.is(a.array[u*a.itemSize+c],a.array[v*a.itemSize+c])) throw Error('Changed tree corner '+i+'/'+k)
        }
      }
    }
  }
  const describe = async mesh => ({
    geometry:await geometry(mesh.geometry),
    materials:await Promise.all(list(mesh.material).map(material)),
    depth:mesh.customDepthMaterial ? await material(mesh.customDepthMaterial) : null,
  })
  const compare = (name,old,row,ocean=false) => {
    if (old.materials.length!==row.materials.length) errors.push(name+': material count changed')
    else row.materials.forEach((id,i)=>compareMaterial(name,old.materials[i],id,ocean))
    if (old.depth!==row.depth) {
      if (hq && !old.depth && /^m:tree-(fir|ginkgo|mango|apple|plum|peach|flame|avocado)$/.test(name)
        && row.depth && materials[row.depth].surface.type==='MeshDepthMaterial') allowed.push(name+': canopy shadow pass')
      else errors.push(name+': unexpected custom depth material')
    }
  }
  const jobs = []
  for (const [key,{geo,mesh}] of s.instances.groups) jobs.push(guard(key,async()=>{
    const row = models[key] = {...await describe(mesh),source:await geometry(geo)}
    const old = base?.models[key]
    if (old) {
      compare(key,old,row)
      if (base.geometries[old.source].sha256!==geometries[row.source].sha256) errors.push(key+': original geometry changed')
    } else if (base) errors.push(key+': new group')
    if (geo!==mesh.geometry) {
      if (!hq || !key.startsWith('m:tree-')) throw Error('Unexpected geometry variant')
      checkTree(key,geo,mesh.geometry)
      allowed.push(key+': verified tree copy')
    }
    if (old && !same(old.materials,row.materials)) {
      if (hq) allowed.push(key+': lighting variant')
      else review.push(key+': material identity changed')
    }
  }))
  // Chunk remeshing replaces BufferGeometry instances. Classify opaque,
  // underlay and water separately, preserving ordinal within each family.
  // Classic batches water then fall with wetMat. HQ splits out fallMat.
  // Track exact linear RGB triples independently of tessellation. Keep the
  // alpha stream in the full attribute hash. A new palette deserves review
  // even when changed positions are expected (bevels, stairs or surf).
  const palette = (key,color) => {
    const colors = new Set()
    if (!color || color.itemSize < 3) throw Error('Missing terrain RGB')
    for (let i=0;i<color.count;i++) {
      const j = i*color.itemSize, a = color.array
      colors.add(a[j]+','+a[j+1]+','+a[j+2])
      if (colors.size>128) {
        review.push(key+': over 128 distinct terrain colours')
        break
      }
    }
    return [...colors].sort()
  }
  const add = (key,role,mesh) => jobs.push(guard(key,async()=>{
    const row = terrain[key] = {role,...await describe(mesh)}
    const old = base?.terrain[key]
    if (hq && role==='splash') {
      if (mesh.material.type!=='ShaderMaterial' || !mesh.material.transparent || mesh.material.depthWrite ||
        Object.values(materials[row.materials[0]].slots).some(Boolean)) errors.push(key+': unexpected splash surface')
      else allowed.push(key+': waterfall spray')
      return
    }
    row.palette = palette(key,mesh.geometry.attributes.color)
    if (!old) {
      if (base) (hq ? review : errors).push(key+': new terrain batch')
      return
    }
    compare(key,old,row,role==='ocean')
    const a = base.geometries[old.geometry], b = geometries[row.geometry]
    if (a.sha256===b.sha256) return
    const changed = [...new Set([...Object.keys(a.attributes),...Object.keys(b.attributes)])]
      .filter(k=>!same(a.attributes[k],b.attributes[k]))
    const note = key+': '+changed.join(',')
    if (!hq || role==='floor') errors.push(note+' geometry changed')
    else if (row.geometry===old.geometry) errors.push(note+' in-place terrain change')
    else {
      // Changes to reshaped cliffs, banks and water are visible for
      // review. Don't equate arbitrary new paint with a topology change.
      if (changed.includes('color') && !changed.includes('position')) review.push(note+' colour changed without reshaping')
      else allowed.push(note+' terrain rebuild')
    }
  }))
  for (const [key,chunk] of layer.chunks) {
    const counts = {}
    for (const mesh of chunk.meshes) {
      const m = mesh.material
      const role = m===layer.opaqueMat || m===layer.inland ? 'land' : m===layer.underMat ? 'under' :
        m===layer.wetMat || m===layer.fallMat ? 'water' : m===layer.splash ? 'splash' : 'unknown'
      if (role==='unknown') errors.push(key+': unknown terrain material')
      const i = counts[role] ?? 0
      counts[role] = i+1
      add(key+'/'+role+'/'+i,role,mesh)
    }
  }
  if (layer.outerWater) add('frame/ocean','ocean',layer.outerWater)
  // The companion sea floor has no public reference on TerrainLayer3D.
  const floors = s.scene.children.filter(m=>m.isMesh && m.renderOrder===-1 && m.material?.isMeshLambertMaterial)
  floors.forEach((m,i)=>add('frame/floor/'+i,'floor',m))
  // Keep the baseline buffers until Classic is restored, including the
  // frame and previous chunk buffers detached by setPreview(). This detects
  // an in-place edit even if a fresh geometry is installed in the same step.
  if (saved) for (const g of saved.originals) jobs.push(guard('original '+g.uuid,async()=>{
    const id = await geometry(g)
    if (geometries[id].sha256!==base.geometries[id]?.sha256) errors.push(id+': original buffer mutated')
  }))
  await Promise.all(jobs)
  if (grove.size) await guard('grove',async()=>{
    if (!hq) throw Error('Lighting table outside HQ')
    const gl = s.renderer.getContext()
    const encode = a => {
      const bytes = new Uint8Array(a.buffer,a.byteOffset,a.byteLength)
      let raw = ''
      for (let i=0;i<bytes.length;i+=8192) raw+=String.fromCharCode(...bytes.subarray(i,i+8192))
      return btoa(raw)
    }
    const {width,height} = window.store.getState().gridState.template
    const groups = {}, bindings = {}
    const table = grove.values().next().value.texture
    if (!table?.isDataTexture || table.name!=='catalog-crown-neighbours' || textures[table.uuid])
      throw Error('Expected a separate crown DataTexture')
    const id = await texture(table)
    const owners = new Set()
    for (const [key,{geo,mesh}] of s.instances.groups) if (key.startsWith('m:tree-')) {
      owners.add(mesh)
      const positions = geo.getAttribute('position')
      groups[key] = {visible:mesh.visible,count:mesh.count,positions:encode(positions.array),
        matrices:encode(mesh.instanceMatrix.array.subarray(0,16*mesh.count))}
    }
    // Check uses outside the object-layer groups too, including custom
    // depth and distance passes not represented by the colour material.
    s.scene.traverse(node=>{
      for (const m of [...list(node.material),node.customDepthMaterial,node.customDistanceMaterial]) {
        if (!m) continue
        const props = s.renderer.properties
        const uniforms = (props.has(m) && props.get(m)?.uniforms) || m.uniforms || {}
        for (const [key,u] of Object.entries(uniforms)) {
          if (key!=='uGrove' && !list(u?.value).includes(table)) continue
          if (key!=='uGrove' || !owners.has(node) || !grove.has(m) || !list(node.material).includes(m))
            throw Error('Unexpected crown binding '+node.name+' '+key)
        }
      }
    })
    for (const [m,{texture:t,ready,program}] of grove) {
      if (t!==table || !program) throw Error('Missing or inconsistent crown binding')
      const lines = shader => gl.getShaderSource(shader).split('\n').filter(line=>line.includes('uGrove')).map(line=>line.trim())
      const vertex = lines(program.vertexShader), fragment = lines(program.fragmentShader)
      bindings[m.uuid] = {ready,vertex,fragment,active:gl.getUniformLocation(program.program,'uGrove')!==null}
      materials[m.uuid].uniforms.uGrove = id
    }
    result.grove = {width,height,groups,bindings,id,bytes:encode(table.image.data)}
  })
  if (base && hq) {
    const palettes = new Map()
    for (const {role,palette} of Object.values(base.terrain)) {
      if (!palettes.has(role)) palettes.set(role,new Set())
      for (const rgb of palette??[]) palettes.get(role).add(rgb)
    }
    for (const [key,row] of Object.entries(terrain)) {
      const added = row.palette?.filter(rgb=>!palettes.get(row.role)?.has(rgb))
      if (added?.length) review.push(key+': new '+row.role+' RGB '+added.slice(0,3).join('; '))
    }
  }
  if (base) {
    for (const k of Object.keys(base.models)) if (!models[k]) errors.push(k+': missing model')
    for (const k of Object.keys(base.terrain)) if (!terrain[k]) {
      (hq && !k.startsWith('frame/') ? review : errors).push(k+': missing terrain batch')
    }
  }
  if (!Object.keys(models).length || !layer.chunks.size) errors.push('Empty model or terrain inventory')
  for (const [id,m] of Object.entries(materials)) {
    for (const [k,v] of Object.entries(m.uniforms)) {
      if (m.slots[k]===v || /ShadowMap$/.test(k)) continue
      if (hq && k==='uGrove' && result.grove?.id===v && result.grove.bindings[id]) continue // separately checked
      if (hq && ['uCoast','uLattice','uLeafPaint','uCanopy'].includes(k)) allowed.push(id+': auxiliary '+k)
      else review.push(id+': check cached uniform '+k)
    }
  }
  result.summary = {models:Object.keys(models).length,terrain:Object.keys(terrain).length,
    geometries:Object.keys(geometries).length,materials:Object.keys(materials).length,
    textures:Object.keys(textures).length,errors:errors.length,review:review.length,allowed:allowed.length}
  if (start) sessions.set(s,{snapshot:result,originals})
  if (phase==='restored') sessions.delete(s)
  return result
}
