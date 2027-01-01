import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {checkPairs} from './verify-paired-cost.mjs'

export function verifyDepth106(root) {
  const trial='069cc803260acce2312441c043e98c6f2c434394'
  const control='2dfa4b5ce14febcbb2ab5efce91c6ed67562ee95'
  const extraWork={
    C:{calls:5,triangles:153496},
    G:{calls:3,triangles:59688},
    I:{calls:3,triangles:44416}
  }
  const load=path=>readFileSync(join(root,path))
  const sha=path=>createHash('sha256').update(load(path)).digest('hex')
  assert.equal(sha('patches/depth.patch'),'f60815b4c4f326b4be4943b02912db5ddb934b64fa0c37fd5cd6d340a811b0f2')
  const frames={}
  for(const key of 'CGIJ'){
    const stem=key+'-medium-hq'
    const [ref,probe]=['audit105/','isolated/check/'].map(dir=>dir+stem)
    const [a,b]=[ref,probe].map(path=>JSON.parse(load(path+'.json')))
    assert.deepEqual([a.sha,b.sha],[control,trial])
    for(const field of ['profile','time','renderer','trees','map','mode','view','width','height','objects','matrix','projection']){
      assert.notEqual(a[field],undefined)
      assert.deepEqual(a[field],b[field],key+' '+field)
    }
    assert.deepEqual([a.replacements,b.replacements],[[],[]])
    const added={calls:b.calls-a.calls,triangles:b.triangles-a.triangles}
    assert.deepEqual(added,extraWork[key]??{calls:0,triangles:0})
    const pixels=sha(ref+'.png')
    assert.equal(sha(probe+'.png'),pixels)
    frames[key]={pixels,added}
  }
  return {...checkPairs(root,106,'CGI',{count:8,control,trialRef:'check',trial,extraWork}),frames}
}
