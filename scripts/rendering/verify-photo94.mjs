// Independent of the capture harness. Recheck the recorded first-person
// camera in each older build, including the R51 Classic pixels.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
import {compare} from './verify-review.mjs'

export async function verifyPhoto94(root,pins){
  const load=name=>readFileSync(join(root,'trials94/probes/lens',name))
  const rows={}
  for(const [key,target,catalog] of [['B','B1','building-myhouse'],['E','E5','building-pine-cabin'],['J','J29','furniture-food-stall']]){
    const read=(round,mode)=>round+'/'+key+'-photo94-'+mode
    const ref=read(51,'classic')
    const fixed=JSON.parse(load(ref+'.json'))
    const current=JSON.parse(load(read(94,'classic')+'.json'))
    const views=[],images=[]
    for(const [round,mode] of [[51,'classic'],[93,'classic'],[94,'classic'],[93,'hq'],[94,'hq']]){
      const stem=read(round,mode)
      const shot=JSON.parse(load(stem+'.json'))
      const {photo:p}=shot
      assert.deepEqual([shot.sha,shot.map,shot.view,shot.mode,shot.width,shot.height,shot.lite,shot.replacements,shot.cut.identical],
        [pins[round],key,'photo94',mode,1280,720,false,[],true],stem)
      assert.deepEqual([p.target,p.catalog,p.plan],[target,catalog,current.photo.plan])
      assert.deepEqual(p.before,p.restored,stem+' exit')
      assert.equal(p.error,0)
      const {eye}=p.active
      const {at}=p.plan
      assert(Math.abs(eye.x-at.x)<1e-7 && Math.abs(eye.z-at.z)<1e-7 && Math.abs(eye.y-at.y-1.3)<1e-7)
      for(const field of ['matrix','projection']){
        assert.equal(shot[field].length,16)
        assert(shot[field].every((v,i)=>Math.abs(v-fixed[field][i])<1e-7),stem+' '+field)
      }
      for(const field of ['objects','time','renderer','fov'])assert.deepEqual(shot[field],fixed[field])
      assert.deepEqual(shot.inventory.counts,fixed.inventory.counts)
      assert.equal(shot.inventory.strict,true)
      assert.equal(shot.inventory.strictNormals,true)
      const png=load(stem+'.png')
      if(mode==='classic')assert(png.equals(load(ref+'.png')),stem+' Classic differs')
      else{
        const {data,info}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true})
        assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
        images.push(data)
        views.push(shot)
      }
      if(round===94){
        assert.deepEqual(shot.angle,p.before.angle)
        assert.equal(p.queryMs.length,3)
        assert(p.queryMs.every(n=>Number.isFinite(n)&&n>=0))
      }
    }
    for(const field of ['inventory','profile','calls','triangles'])assert.deepEqual(views[0][field],views[1][field])
    rows[key]={target,catalog,pitch:current.photo.plan.pitch,stand:current.photo.plan.at,eye:current.photo.active.eye,
      fov:current.fov,classic:current.photo.queryMs,hq:views[1].photo.queryMs,pixels:compare(images)}
  }
  return rows
}
