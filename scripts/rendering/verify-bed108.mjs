// The wide daylight caustic test is excluded from the release. Compare it
// with the older and final frames without using it in scores or timings.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
import {compare} from './verify-review.mjs'

const trial='2d9ae5aefd98de27e0331ee7022bbede7f351c25'
const hash=buf=>createHash('sha256').update(buf).digest('hex')
export async function verifyBed108(root,versions){
  const read=key=>readFileSync(join(root,key))
  const patch=hash(read('patches/foam.patch'))
  assert.equal(patch,'aa4126ea1613e833d71f872ab0ee5e315e8ef17d227f2be27355fda3055c0383')
  const vote=read('foam-order.json')
  assert.equal(hash(vote),'704ff583edbda725e8d021ca42b3cd847a0b41cf0bc986d953587d2de57f0747')
  const rows={}
  async function check(paths,map,view,mode,time=2){
    const sources=[],rgb=[]
    let first
    const name=map+'-'+view+'-'+mode
    for(const [i,folder] of paths.entries()){
      const path=folder+'/'+name
      const bytes=read(path+'.json'),m=JSON.parse(bytes),png=read(path+'.png')
      assert.deepEqual([m.sha,m.map,m.view,m.mode,m.lite,m.width,m.height,m.time,m.replacements],
        [[versions[0],trial,versions[1]][i],map,view,mode,false,1280,720,time,[]],path)
      first??=m
      for(const key of ['matrix','projection','angle','fov','objects','trees','renderer','profile','calls','triangles']){
        assert.notEqual(m[key],undefined,path+' '+key)
        assert.deepEqual(m[key],first[key],path+' '+key)
      }
      const {data,info}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true})
      assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
      rgb.push(data)
      sources.push({path,png:hash(png),json:hash(bytes)})
    }
    const pilot=compare(rgb),release=compare([rgb[0],rgb[2]]),difference=compare(rgb.slice(1))
    if(map==='E'||map==='D')assert.equal(pilot.changed,0,name)
    if(mode==='night')assert.equal(difference.changed,0,name)
    if(map==='A')assert(pilot.changed>0)
    rows[name+'@'+time]={sources,pilot,release,difference}
  }
  for(const k of 'AD')await check(['audit107','foam','audit108'],k,'medium','hq')
  for(const k of 'EK')await check(['night/107','night/108','night/release'],k,'focus','night')
  for(const time of [2,2.25,2.5,2.75])for(const k of 'HK'){
    const f='trials108/probes/wake/'
    await check([f+'107/'+time,'foam/'+time,f+'108/'+time],k,'focus','hq',time)
  }
  return {trial,patch,order:JSON.parse(vote),rows}
}
