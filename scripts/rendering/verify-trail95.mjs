// Independent of the capture harness. Recheck the recorded first-person
// camera in each older build, including the R51 Classic pixels.
import {latestReview} from './review-range.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
import {compare} from './verify-review.mjs'

export async function verifyTrail95(root,pins,latest=95){
  assert(Number.isInteger(latest)&&latest>=95&&latest<=latestReview)
  const previous=latest-1
  const load=name=>readFileSync(join(root,'trials'+latest+'/probes/lens',name))
  const rows={}
  const target=null,catalog=null
  for(const key of 'CDGK'){
    const read=(round,mode)=>round+'/'+key+'-trail95-trail-'+mode
    const ref=read(51,'classic')
    const fixed=JSON.parse(load(ref+'.json'))
    const current=JSON.parse(load(read(latest,'classic')+'.json'))
    const views=[],images=[]
    for(const [round,mode] of [[51,'classic'],[previous,'classic'],[latest,'classic'],[previous,'hq'],[latest,'hq']]){
      const stem=read(round,mode)
      const shot=JSON.parse(load(stem+'.json'))
      const {photo:p}=shot
      assert.deepEqual([shot.sha,shot.map,shot.view,shot.mode,shot.width,shot.height,shot.lite,shot.replacements,shot.cut.identical],
        [pins[round],key,'trail95-trail',mode,1280,720,false,[],true],stem)
      assert.equal(p.fromView,'trail')
      // Reuse the verified Classic replay. R95 and later builds
      // independently determine the landing, only R51 needs a replay.
      assert.equal(shot.scriptSha,round>=95?pins[round]:pins[95])
      assert.equal(shot.source,round>=95?undefined:pins[95])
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
      if(round>=95){
        assert.deepEqual(shot.angle,p.before.angle)
        assert.equal(p.queryMs.length,3)
        assert(p.queryMs.every(n=>Number.isFinite(n)&&n>=0))
      }
    }
    // The final lint refactor only groups sightline inputs. Require
    // byte-identical production-source shots and independently queried
    // positions, rather than replaying the original landing in this build.
    if(latest===95)for(const mode of ['classic','hq']){
      const final=join(root,'final-photos',key+'-trail95-trail-'+mode)
      const proof=JSON.parse(readFileSync(final+'.json'))
      const baseline=JSON.parse(load(read(95,mode)+'.json'))
      assert.equal(proof.sha,'7eaf0db08292eceb11039f510d93be03fe764eea')
      assert.equal(proof.scriptSha,pins[95])
      assert.equal(proof.source,undefined)
      assert.deepEqual(proof.photo.before,proof.photo.restored)
      assert.equal(proof.photo.error,0)
      assert.equal(proof.photo.queryMs.length,3)
      assert.deepEqual(proof.photo.plan,baseline.photo.plan)
      for(const field of ['map','view','mode','matrix','projection','profile','inventory','replacements','calls','triangles','time']){
        assert.deepEqual(proof[field],baseline[field],key+' final '+field)
      }
      assert(readFileSync(final+'.png').equals(load(read(95,mode)+'.png')),key+' final pixels')
    }
    for(const field of ['inventory','profile','calls','triangles'])assert.deepEqual(views[0][field],views[1][field])
    rows[key]={start:current.photo.before.angle,yaw:current.photo.plan.yaw,pitch:current.photo.plan.pitch,stand:current.photo.plan.at,eye:current.photo.active.eye,
      fov:current.fov,classic:current.photo.queryMs,hq:views[1].photo.queryMs,pixels:compare(images)}
  }
  return rows
}
