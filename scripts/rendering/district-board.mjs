// Usage: node scripts/rendering/district-board.mjs 33 [artifacts/visual-regression] [EGHF|ABCD|IJ]
import assert from 'node:assert/strict'
import { readFileSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

const [arg, root='artifacts/visual-regression', selection='EGHFABCD'] = process.argv.slice(2)
const round = Number(arg)
assert(Number.isInteger(round) && round >= 32)
const hasPair = round > 32
const rows = {
  K:['溪谷栈桥','A','P17','P2'], L:['海滨花街','D','P15','P12'],
  I:['林间营地','C','P18','P17'], J:['花市广场','P15','B','P6'],
  E:['阶地住宅','P2','P2','P15','P2'],
  G:['果园步道','P10','P10','P18','P18'],
  H:['池畔聚落','P17','A','P6','P17'],
  F:['大型街区','P19','P16','P21','P19'],
  A:['河谷','A','A'], B:['庭院','B','B','R2'], C:['密林','C','P9'], D:['海岸','D','P12','D','D','P12'],
}
const read = path => JSON.parse(readFileSync(path+'.json','utf8'))
const background = '#142625', width = 704, height = 396, pad = 16
const font = 'Noto Sans CJK SC'
const target = join(root,'district'+round)
mkdirSync(target,{recursive:true})
function text(input,left,top,size=23,colour='#eff9f3') {
  const label = '<text x="0" y="'+(size+3)+'" fill="'+colour+'" font-family="'+font+'" font-size="'+size+'" font-weight="bold">'+input+'</text>'
  return {input:Buffer.from('<svg width="'+width+'" height="'+(size+12)+'">'+label+'</svg>'),left,top}
}
const left = i => pad + i*(width+pad)
const sheet = (columns,count) => sharp({create:{width:left(columns),height:69+(height+54)*count,channels:3,background}})
const verify = (a,b,keys,id) => {
  for(const k of keys){
    assert.notEqual(a[k],undefined)
    assert.deepEqual(a[k],b[k],id+' '+k+' mismatch')
  }
}
const load = async (path,ref) => {
  const im=sharp(path+'.png')
  return im.resize(width,height,{fit:ref?'contain':'fill',background}).png().toBuffer()
}
const refs = key => join(root,key.length>1?'extra-refs':'players',key)
const labels = {medium:'原中景',focus:'近景',side:'侧视',probe:'局部复测',player:'参考构图',house:'屋前',shore:'滩面',surf:'碎浪',pier:'栈桥'}
const classic = process.env.SHOW_CLASSIC==='1'
const headings = ['玩家实机  /  异图参考',...(classic?['Classic  /  原版']:[]),...(hasPair?['R'+(round-1)+'  /  HQ']:[]),'R'+round+'  /  HQ']
const header = () => headings.map((h,i)=>text(h,left(i),13,28,i===headings.length-1?'#f5d18b':undefined))
for (const group of ['EGHF','ABCD','IJ','KL']){
  const maps = [...group].filter(k=>selection.includes(k))
  if(!maps.length) continue
  const core = group==='ABCD'
  const series = core?'field':group==='IJ'?'outing':group==='KL'?'excursion':'district'
  const views = core?['player','medium']:['medium','focus','side',...(round>=36 && series==='district'?['probe']:[])]
  const all = header()
  const board = classic?headings.filter(h=>!h.startsWith('Classic')).map((h,i)=>text(h,left(i),13,28,i===2?'#f5d18b':undefined)):header()
  for(const [i,k] of maps.entries()){
    const angles = views.concat(({B:['house'],D:['shore','surf','pier']})[k]??[])
    const items = [...board]
    if(k==='B')items[0]=text('玩家实机  /  R2 为官网参考',pad,13,28)
    for(const [j,v] of angles.entries()){
      const key = k+'-'+v+'-hq'
      const base = n => join(root,series+n,key)
      const versions = hasPair?[round-1,round]:[round]
      const cur = read(base(round))
      for(const n of versions){
        verify(cur,read(base(n)),['mode','map','view','objects','time','profile','matrix','projection','width','height','lite'],key)
        if(v===(core?'player':'focus')){
          const clip = read(base(n)+'-video')
          assert(existsSync(base(n)+'.mp4'))
          assert.equal(clip.frames.length,core?12:8)
          verify(clip,read(base(round)+'-video'),['view','mode','map','width','height','frames','sweep','seconds','fps'],key+' clip')
        }
      }
      const ref = rows[k][j+1]
      const paths = [refs(ref),...versions.map(base)]
      const caption = k+'  '+rows[k][0]+'   ·   '+labels[v]+'   /   '+({A:'P1',B:'P7',C:'P8',D:'P11'}[ref]||ref)
      const add = (list,id,images) => {
        const top=60+id*(height+54)
        list.push(text(caption,pad,top))
        list.push(...images.map((input,c)=>({input,left:left(c),top:top+38})))
      }
      const images = await Promise.all(paths.map((p,c)=>load(p,c===0)))
      add(items,j,images)
      if(!j){
        if(classic){
          const stock=join(root,core?'field16':group==='IJ'?'outing41':group==='KL'?'excursion45':'extra32',k+'-'+v+'-classic')
          verify(cur,read(stock),['map','view','objects','time','matrix','projection','width','height'],key)
          images.splice(1,0,await load(stock,false))
        }
        add(all,i,images)
      }
      console.log(key,cur.sha.slice(0,8),cur.width,cur.height,cur.calls,cur.triangles)
    }
    await sheet(board.length,angles.length).composite(items).png().toFile(join(target,k+'-board.png'))
  }
  if(maps.length===group.length)await sheet(headings.length,group.length).composite(all).png().toFile(join(target,series+'-board.png'))
}
