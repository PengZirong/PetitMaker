// Keep rejected lighting evidence apart from the scored frames. The
// camera, original asset selections and render work must stay fixed here.
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {regions,weatherBoxes,compare} from './verify-review.mjs'

export async function verifyCloud106(root) {
  const hash=f=>createHash('sha256').update(readFileSync(join(root,f))).digest('hex')
  assert.equal(hash('patches/cloud.patch'),'8c631f43029355b24a4464d38c97ddd5ee4a5dc180063fb6d44cd35dbb804f54')
  const views={}
  for(const [id,expected] of Object.entries({
    'J-medium':[770306,4393,3882,189],
    'J-focus':[861745,34338,31110,7998,4865,2478,1111,29858,53899,35083],
    'J-side':[875399,3780,10203,0],
    'C-medium':[744148],
    'G-medium':[757022]
  })){
    const files=['audit105/','cloud/check/'].map(dir=>join(root,dir+id+'-hq'))
    const [a,b]=files.map(f=>JSON.parse(readFileSync(f+'.json')))
    assert.deepEqual([a.sha,b.sha],['2dfa4b5ce14febcbb2ab5efce91c6ed67562ee95','7441b9a2a75f363a67ed4da85c13375cfd7c6a3e'])
    for(const name of ['profile','map','time','mode','view','matrix','projection','trees','renderer','calls','triangles','objects','width','height']){
      assert.notEqual(a[name],undefined)
      assert.deepEqual(a[name],b[name],id+' '+name)
    }
    assert.deepEqual([a.replacements,b.replacements],[[],[]])
    const pixels=await Promise.all(files.map(f=>sharp(f+'.png').removeAlpha().raw().toBuffer()))
    const boxes=id.startsWith('J-')?[...regions[b.view],...(b.view==='focus'?Object.values(weatherBoxes):[])]:[]
    const whole=compare(pixels)
    const changed=boxes.map(box=>compare(pixels,box).changed)
    assert.deepEqual([whole.changed,...changed],expected)
    views[id]={whole,changed}
  }
  return views
}

// Unscored art pilot. The order string maps [baseline, pilot] to labels.
export async function verifyFlank106(root) {
  const load=f=>readFileSync(join(root,f))
  const hash=f=>createHash('sha256').update(load(f)).digest('hex')
  assert.equal(hash('patches/flank.patch'),'8d8c6970556a1b59d4c472603581a0a67b4cd9572b24e434829ff70b5b7c8092')
  assert.equal(hash('pilot-order.json'),'46be8d7e47737e4830e3cc73ddf115a8985beec3567faaa6019a541c79fcaa6c')
  assert.equal(hash('pilot-votes.json'),'a41ba09efddd5b183158cd7dca3b04f6f80ca60c26a1fdc21fd6a12e55b139ae')
  const order=JSON.parse(load('pilot-order.json')),votes=JSON.parse(load('pilot-votes.json'))
  const result={}
  for(const [id,expected] of Object.entries({'C-medium':432848,'G-medium':442499,'I-medium':246535,
    'L-medium':83527,'J-medium':35316,'J-focus':41804,'J-side':41672})){
    const key=id[0]
    const stems=['audit105/','flank/check/'].map(dir=>dir+id+'-hq')
    const [a,b]=stems.map(stem=>JSON.parse(load(stem+'.json')))
    assert.deepEqual([a.sha,b.sha],['2dfa4b5ce14febcbb2ab5efce91c6ed67562ee95','d02964dcf2d60339b481d05b2c6bd945ad53fea4'])
    for(const field of ['profile','map','time','mode','view','matrix','projection','trees','renderer','calls','triangles','objects','width','height']){
      assert.notEqual(a[field],undefined)
      assert.deepEqual(a[field],b[field],id+' '+field)
    }
    assert.deepEqual([a.replacements,b.replacements],[[],[]])
    const pair=await Promise.all(stems.map(stem=>sharp(load(stem+'.png')).removeAlpha().raw().toBuffer()))
    const whole=compare(pair)
    assert.equal(whole.changed,expected)
    if(key==='J'){
      const boxes=[...regions[b.view],...(b.view==='focus'?Object.values(weatherBoxes):[])]
      for(const box of boxes)assert.equal(compare(pair,box).changed,0)
    }
    if(b.view==='medium'){
      const {reason,preference}=votes[key]
      assert(['XY','YX'].includes(order[key]))
      assert(['X','Y','tie'].includes(preference))
      const chosen=preference==='tie'?'tie':order[key][0]===preference?'baseline':'pilot'
      result[key]={whole,chosen,reason}
    }
  }
  return result
}
