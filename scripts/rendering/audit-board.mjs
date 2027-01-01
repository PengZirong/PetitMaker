// Usage: SCENES=artifacts/twelve node scripts/rendering/audit-board.mjs 52 [ABCDEFGHIJKL]
import {latestReview} from './review-range.mjs'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

const [round='52', selection='ABCDEFGHIJKL'] = process.argv.slice(2)
const current = Number(round)
const previous = current===67?'66c':current-1
assert(Number.isInteger(current) && current > 51)
const root = process.env.REVIEW_ROOT || 'artifacts/visual-regression'
const maps = process.env.SCENES || 'artifacts/twelve'
const close=process.argv.includes('--close')
const trailRound=current>=95&&current<=latestReview
const lens=join(root,'trials'+round,'probes','lens')
if(close)assert((trailRound && /^[CDGK]+$/.test(selection))||(current===94 && /^[BEJ]+$/.test(selection))||([92,93].includes(current) && /^[CG]+$/.test(selection))||(current===86 && /^[BEG]+$/.test(selection))||(current===87 && /^[FJK]+$/.test(selection))||(current===88 && /^[FJ]+$/.test(selection))||(current===91 && /^[BJ]+$/.test(selection)))
const output = close?join(lens,'boards'):join(root, 'audit-board'+round)
mkdirSync(output,{recursive:true})
const read = path => JSON.parse(readFileSync(path+'.json','utf8'))
const scenes = {
  A:['河谷','A','A'], B:['庭院','B','B'], C:['密林','P9','C'], D:['海岸','P12','D'],
  E:['阶地住宅','P2','P2','P15'], F:['大型街区','P19','P16','P21'],
  G:['果园步道','P10','P10','P18'], H:['池畔聚落','P17','A','P6'],
  I:['林间营地','C','P18','P17'], J:['花市广场','P15','B','P6'],
  K:['溪谷栈桥','A','P17','P2'], L:['海滨花街','D','P15','P12'],
}
const labels={'trail95-trail':'沿路步行视角',photo94:'门前步行视角',detail92:'沿路低视角',oblique92:'林下斜视',front91:'门前近景',subject88:'主体特写',detail87:'贴近主体',oblique87:'斜向观察',detail86:'贴近主体',oblique86:'斜向观察',medium:'中景',focus:'近景',player:'玩家构图',side:'侧视'}
const bg='#102723',gap=16,w=640,h=360,W=4*(w+gap)+gap
const x=i=>gap+(w+gap)*i
const label=(s,left,top,size=23,fill='#e9f6ed')=>({left,top,input:Buffer.from(
  '<svg width="'+(W-left)+'" height="'+(size+14)+'"><text x="0" y="'+(size+1)+'" font-size="'+size+'" font-weight="600" font-family="Noto Sans CJK SC" fill="'+fill+'">'+s+'</text></svg>')})
const thumb=(path,ref)=>sharp(path+'.png').resize(w,h,{fit:ref?'contain':'fill',background:bg}).png().toBuffer()
const equal=(a,b,fields,id)=>{
  for(const key of fields){
    assert.notEqual(a[key],undefined)
    assert.deepEqual(a[key],b[key],id+' '+key)
  }
}
for(const key of selection){
  const [name,...refs]=scenes[key]
  // The references in the two extra rows follow the subject, not the original view order.
  if(close&&current>=87){
    const extra={C:['C','P9'],G:['P10','P18'],B:['B','B'],F:['P16','P19'],J:['P15','B'],K:['P17','A']}
    const walking={B:['B'],E:['P2'],J:['P15']}
    const trail={C:['C'],D:['D'],G:['P10'],K:['P17']}
    refs.splice(0,refs.length,...(trailRound?trail:current===94?walking:extra)[key])
  }
  if(close&&current===88)refs[1]=refs[0]
  const shots=close&&trailRound?['trail95-trail']
    :close&&current===94?['photo94']
    :close&&current===93?['detail92','oblique92']
    :close&&current===91?[key==='B'?'detail86':'detail87','front91']
    :close&&current===88?['detail87','subject88']:close?['detail'+current,'oblique'+current]:'ABCD'.includes(key)?['medium','player']:['medium','focus','side']
  const sheet=[label(key+'   '+name,x(0),15,31,'#ffd592'),label('玩家来自其他存档    /    后三列为同存档、同机位、同一时刻',x(1),22,22,'#bed5cc')]
  const saved=read(join(maps,key)).objects
  const counts={}
  for(const o of saved)counts[o.catalogId]=(counts[o.catalogId]??0)+1
  const evidence=[]
  const headings=['玩家实机  ·  异图参考','Classic  ·  原版','R'+previous+'  ·  高清','R'+current+'  ·  高清']
  headings.forEach((s,i)=>sheet.push(label(s,x(i),68,26,i===3?'#ffd592':'#e9f6ed')))
  for(const [i,view] of shots.entries()){
    const ref=refs[i], base=key+'-'+view+'-'
    const path=(n,mode)=>close?join(lens,String(n),base+mode):join(root,'audit'+n,base+mode)
    const stock=path(51,'classic'), prior=path(previous,'hq'), next=path(current,'hq')
    const [classic,before,after]=[stock,prior,next].map(read)
    if(close){
      for(const frame of [classic,before,after])assert(frame.inventory?.counts,base+' missing live inventory '+frame.sha)
      for(const id of [previous,current]){
        const original=readFileSync(stock+'.png')
        assert(original.equals(readFileSync(path(id,'classic')+'.png')),base+'Classic changed')
      }
      assert.deepEqual(before.inventory,after.inventory)
      assert.deepEqual([before.calls,before.triangles],[after.calls,after.triangles])
      assert.equal(after.cut.identical,true)
    }
    assert.equal(classic.mode,'classic')
    assert.equal(after.mode,'hq')
    assert.equal(after.lite,false)
    assert.equal(after.profile.remodel,false)
    assert.deepEqual(after.replacements,[])
    assert.deepEqual({...before.profile,remodel:false},after.profile)
    const fields=['map','objects','view','time','matrix','projection','width','height','lite','renderer']
    const frames=[classic,before]
    if(existsSync(path(current,'classic')+'.json'))frames.push(read(path(current,'classic')))
    for(const f of frames) {
      equal(after,f,fields,base)
      assert.deepEqual(after.inventory.counts,f.inventory.counts)
    }
    const runtime={...after.inventory.counts}
    for(const extra of ['__plaza__','facility-station'])if(!counts[extra] && runtime[extra]===1)delete runtime[extra]
    assert.deepEqual(runtime,counts)
    if(current>=54)assert.equal(after.inventory.strict,true)
    const groups=Object.entries(after.inventory.meshes)
    if(current>=54)for(const [id,m] of groups)assert(m.sameSource||id.startsWith('m:tree-'),id+' switched geometry')
    const trees=groups.filter(([id])=>id.startsWith('m:tree-'))
    for(const [id,m] of trees)assert(m.colors&&m.positions,id+' palette or shape mismatch')
    const top=110+i*(h+56)
    sheet.push(label(labels[view]+'    /    '+({A:'P1',B:'P7',C:'P8',D:'P11'}[ref]||ref),gap,top,21,'#bed5cc'))
    const files=[join(root,ref.length===1?'players':'extra-refs',ref),stock,prior,next]
    const row=await Promise.all(files.map((p,j)=>thumb(p,j===0)))
    row.forEach((input,j)=>sheet.push({input,left:x(j),top:top+36}))
    evidence.push({view,ref,assets:groups.length,trees:trees.length,
      originalGeometry:groups.filter(([,m])=>m.sameSource).map(([k])=>k),
      enhancedGeometry:groups.filter(([,m])=>!m.sameSource).map(([k])=>k),
      previousReplacements:before.replacements,calls:[before.calls,after.calls],triangles:[before.triangles,after.triangles],
      versions:[before.sha,after.sha]})
  }
  await sharp({create:{width:W,height:110+shots.length*(h+56),channels:3,background:bg}})
    .composite(sheet).png().toFile(join(output,key+'.png'))
  writeFileSync(join(output,key+'.json'),JSON.stringify({key,name,counts,evidence},null,2))
  console.log(key,name,saved.length,evidence.length,'angles verified')
}
