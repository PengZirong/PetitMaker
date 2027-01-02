// Two isolated changes, each applied to the same R107 source. Fixed-capture
// cost is meaningful only when the original draw workload and output survive.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {checkPairs} from './verify-paired-cost.mjs'

const control='b50bfb0b4511160308c1f7abbfb28e36df0bdffe'
const trials={
  sort:['c70884a6c42c3787c5ad51e5c702365f45c021a9','4bdb5f256504915c4ab125d2d60ac75987f9c717864cdf2adbff039767efde33'],
  mask:['3f9aa17c6b5009145024a2a6d946dc68154008a3','1cb3182fb62835c0ef93689647c9d67d5c3c5c8200b8a69bd50933c58cd60ddc'],
}
const digest=raw=>createHash('sha256').update(raw).digest('hex')
function median(values){
  const n=values.length/2
  assert(Number.isInteger(n)&&n>0)
  const ordered=values.slice().sort((a,b)=>a-b)
  return (ordered[n-1]+ordered[n])/2
}
export function verifyCanopyTrial(root,folder){
  const [trial,patch]=trials[folder]
  const raw=name=>readFileSync(join(root,name))
  const meta=name=>JSON.parse(raw(name+'.json'))
  assert.equal(digest(raw('patches/'+folder+'.patch')),patch)
  const frames={}
  const prefix=folder+'/check/'
  for(const view of ['medium','player'])for(const mode of ['classic','hq']){
    const name='C-'+view+'-'+mode
    const a=meta('audit107/'+name),b=meta(prefix+name)
    assert.deepEqual([a.sha,b.sha,b.map,b.view,b.mode,b.width,b.height,b.lite,b.replacements],
      [control,trial,'C',view,mode,1280,720,false,[]])
    for(const k of ['matrix','projection','time','profile','objects','renderer','calls','triangles','inventory']){
      assert.notEqual(b[k],undefined,name+' '+k)
      assert.deepEqual(b[k],a[k],name+' '+k)
    }
    const png=raw(prefix+name+'.png')
    assert(png.equals(raw('audit107/'+name+'.png')),name+' colour')
    frames[name]=digest(png)
  }
  const film='C-medium-hq'
  const original=meta('audit107/'+film+'-video')
  assert.deepEqual([original.sha,original.frames.length,original.fps,original.seconds],[control,8,4,2])
  assert.deepEqual(meta(prefix+film+'-video'),{...original,sha:trial})
  const video=raw(prefix+film+'.mp4')
  assert(video.equals(raw('audit107/'+film+'.mp4')),folder+' sweep')
  const options={control,trial,folder,trialRef:'check',count:8}
  const batches=[false,true].map(reverse=>checkPairs(root,108,'C',{...options,reverse}).results.C)
  const samples=['','-reverse'].map(suffix=>meta(folder+'/audit-pairs108'+suffix+'/C').series)
  const [a,b]=[0,1].map(i=>samples.flatMap(batch=>batch[i]))
  const before=median(a),after=median(b)
  const paired=a.map((v,i)=>100*(b[i]/v-1))
  return {control,trial,patch,frames,video:digest(video),batches,before,after,change:100*(after/before-1),
    pairedMedian:median(paired),wins:paired.filter(v=>v<0).length}
}
export function verifyTrees108(root){
  return Object.fromEntries(Object.keys(trials).map(name=>[name,verifyCanopyTrial(root,name)]))
}
