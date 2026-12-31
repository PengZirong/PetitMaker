// Re-read actual unmodified editor pixels. The closer look at the dry
// sand uses the historical reviewer's (.299, .587, .114) luma weights.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import sharp from 'sharp'

const base='artifacts/visual-regression'
const trials=join(base,'trials75')
const labels=['R51 Classic','R74 高清','R75 高清','沙地候选']
const output=[]
let html=''
for(const [label,view,rect] of [
  ['海岸 · 绿伞旁的沙地','D-player',[42,391,158,518]],
  ['海滨花街 · 沙地','L-side',[22,413,112,513]],
  ['大型街区 · 土路','F-medium',[677,491,746,528]],
  ['密林 · 土路','C-player',[818,628,903,710]],
  ['果园步道 · 土路','G-focus',[724,428,812,479]],
  ['密林 · 银杏','C-player',[519,371,665,497]],
  ['池畔聚落 · 花冠','H-focus',[1147,6,1269,123]],
  ['庭院 · 门灯','B-player',[718,170,744,196]],
]){
  const [left,top,right,bottom]=rect
  const width=right-left,height=bottom-top,n=width*height
  const images=[]
  let reference,pose
  html+='<section><h2>'+label+'</h2><small>'+view+'　['+rect.join(', ')+')</small><div>'
  for(const [i,id] of ['audit51','audit74','audit75','trials75/sand'].entries()){
    const stem=join(base,id,view+(i===0?'-classic':'-hq'))
    const meta=JSON.parse(readFileSync(stem+'.json'))
    pose??=meta
    for(const k of ['objects','renderer','time','view','width','height','matrix','map','projection','lite']){
      assert.deepEqual(meta[k],pose[k])
    }
    assert.equal(meta.sha.slice(0,8),['e2a582f6','d5dc62da','32c784c4','c3f6c631'][i])
    assert.deepEqual(meta.replacements,[])
    const buf=readFileSync(stem+'.png')
    const crop=sharp(buf).extract({left,top,width,height}).removeAlpha()
    const pixels=await crop.clone().raw().toBuffer()
    assert.equal(pixels.length,3*n)
    if(i===1)reference=pixels
    let red=0,total=0,squared=0,changed=0
    for(let k=0;k<pixels.length;k+=3){
      const r=pixels[k],g=pixels[k+1],b=pixels[k+2]
      const y=.299*r+.587*g+.114*b
      total+=y;squared+=y*y;red+=Number(r===255)
      if(reference&&(reference[k]!==r||reference[k+1]!==g||reference[k+2]!==b))changed++
    }
    const sd=Math.sqrt(Math.max(0,squared/n-(total/n)**2))
    const rate=red/n*100
    images.push({sha:meta.sha,hash:createHash('sha256').update(buf).digest('hex'),red,n,rate,sd,changed:i===0?null:changed})
    const png=await crop.png().toBuffer()
    html+='<figure><b>'+labels[i]+'</b><img alt="'+label+' '+labels[i]+'" src="data:image/png;base64,'+png.toString('base64')+'"><figcaption>到顶 '+rate.toFixed(2)+'%　标准差 '+sd.toFixed(2)+'</figcaption></figure>'
  }
  output.push({label,view,rect,images})
  html+='</div><p>候选与 R74 有 '+images[3].changed+' / '+n+' 个像素不同。</p></section>'
  console.log(view,images[3].changed,images.map(s=>s.sd.toFixed(2)))
}
writeFileSync(join(trials,'sand','regions.json'),JSON.stringify(output,null,2))
writeFileSync('artifacts/PetitMaker-R75-sand.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>R75 · 干沙与亮部复核</title>
<style>
*{box-sizing:border-box}body{margin:auto;max-width:1300px;padding:2vw 3vw;background:#f5f4ec;color:#152f2d;font:16px/1.5 system-ui,sans-serif}section{border-top:1px solid #b6c9b7;padding:20px 0}h2{margin:0}div{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:12px 0}figure{margin:0}figure:last-child{color:#096a55}img{display:block;margin:5px 0;width:100%;height:205px;object-fit:contain;image-rendering:pixelated;background:#203939}figcaption,small{font-size:14px}p{max-width:72em}@media(max-width:800px){div{grid-template-columns:repeat(2,minmax(0,1fr))}img{height:160px}}
</style><h1>干沙与亮部复核</h1><p>候选恢复两处干沙纹理，也让部分花冠和灯光重新达到红色通道上限。此项试验未合入 R75，尚未完成十二景评审及性能复测。</p>
<p>从各版同机位的 1280 × 720 无损图按原像素裁切，用最近邻放大。坐标不含右、下边界。到顶比例统计红通道等于 255 的像素，标准差取亮度 0.299 R + 0.587 G + 0.114 B。两项指标不单独决定分数。</p>
${html}</html>`)
