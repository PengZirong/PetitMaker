// Same source-only technique as scripts/rendering/audit-tree-geometry.mjs.
// Keep resolution local to the checked-out TypeScript modules. No model, Vite or renderer writes.
import { registerHooks,stripTypeScriptTypes } from 'node:module'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { existsSync,readFileSync } from 'node:fs'
const src=pathToFileURL(resolve('src')+'/').href
const hooks=registerHooks({
  resolve(specifier,context,nextResolve) {
    if(specifier.startsWith('.') && context.parentURL?.startsWith(src) &&
        existsSync(new URL(specifier+'.ts',context.parentURL))) return nextResolve(specifier+'.ts',context)
    return nextResolve(specifier,context)
  },
  load(url,context,nextLoad) {
    if(!url.startsWith(src)||!url.endsWith('.ts'))return nextLoad(url,context)
    const source=stripTypeScriptTypes(readFileSync(new URL(url),'utf8'),{mode:'transform'})
    return {shortCircuit:true,format:'module',source}
  }
})
const geo=src+'view/map3d/geometry/'
export const {playOrbit,lensFov,towardCamera,cameraRoom}=await import(geo+'walk/scene-view-rules.ts')
export const {trailLanding}=await import(src+'view/map3d/camera/trail-landing.ts')
export const {pickSurface}=await import(geo+'terrain/pick.ts')
export const {WalkWorld,walkGround}=await import(geo+'walk/walk.ts')
export const {WalkShapes}=await import(geo+'walk/walk-shapes.ts')
export const {createGrid}=await import(src+'core/model/grid-model.ts')
export const {rleDecode}=await import(src+'core/base/rle.ts')
export const {tokenToCell}=await import(src+'io/save/records/terrain-token.ts')
hooks.deregister()
