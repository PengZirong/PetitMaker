// Standalone diagnostic for the district side view. Run with Node 24
// in the R108 render checkout. Never point the main audit at this output.
import {registerHooks} from 'node:module'
import assert from 'node:assert/strict'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {existsSync} from 'node:fs'

const render='9b3354f1dc591529d66533a8aba81e6c5f780631'
assert.equal(execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),render)
execFileSync('git',['diff','--exit-code','HEAD','--','src','public'])
const folder=join(resolve(process.argv[2]),'return-control')
assert(!existsSync(folder))
assert(process.env.EDITOR_URL)
Object.assign(process.env,{MODES:'hq',QUALITY:'full',WIDTH:'1280',HEIGHT:'720',WARM_SMALL:'1',
  CHECK_SETTLE:'1',START_POSED:'1',SAMPLES:'1',STRICT_CATALOG:'1',STRICT_NORMALS:'1'})
const capture=new URL('./capture.mjs',import.meta.url).href
// Keep the pinned capture source and the live Vite service untouched.
const hooks=registerHooks({
  load(url,context,next){
    const mod=next(url,context)
    if(url!==capture)return mod
    const code=Buffer.from(mod.source).toString()
    assert.equal(createHash('sha256').update(code).digest('hex'),
      '70c96fdf76746d29b7a2f20672e9bbfc085be49a702b25eb2cc6bb9e9ee59dab')
    const probe=`
      let returning=false
      await page.route('**/map3d/water/splash.ts*',async route=>{
        const response=await route.fetch()
        const body=await response.text()
        const token='float nearby = 1.-smoothstep(.027,.069,pixel);'
        if(body.split(token).length!==2)throw Error('Unexpected return shader')
        await route.fulfill({response,body:body.replace(token,'float nearby = 0.;')})
        returning=true
      })
    `
    const source=code.replace('let shelfControl=false',probe+'\nlet shelfControl=false')
      .replace("if(views==='audit'||closeViews||inspectSource)data.inventory=await inventory()",
        "data.inventory=await inventory()")
      .replace('const {png,...metrics}=data',`const {png,...metrics}=data
        if(!returning)throw Error('No return control')
        metrics.returnControl='nearby=0'`)
    return {...mod,source}
  },
})
process.argv.splice(2,Infinity,folder,'F','side')
try{await import(capture)}finally{hooks.deregister()}
