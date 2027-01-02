// Archive original-pixel comparisons of the wall and the occluded basket.
// Run from the repository after the trial frames and the full capture exist.
import assert from 'node:assert/strict'
import {readFileSync, writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import sharp from 'sharp'

const n=Number(process.argv[2])
assert.equal(n,80)
const root='artifacts/visual-regression/', dir=root+'trials80/', controls=dir+'probes/'
const read=path=>JSON.parse(readFileSync(path+'.json'))
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const stats={version:n,scenes:[],banks:[]}
const toURL=png=>'data:image/png;base64,'+png.toString('base64')
const rgb=(frame,x,y)=>[...frame.subarray(3*(y*1280+x),3*(y*1280+x+1))]
sharp.concurrency(1)
sharp.cache(false)
async function shot(stem,reference){
  const meta=read(stem)
  assert.deepEqual([meta.width,meta.height,meta.time,meta.lite],[1280,720,2,false])
  if(reference)for(const key of ['map','view','matrix','projection','time','objects','renderer'])assert.deepEqual(meta[key],reference[key])
  const png=readFileSync(stem+'.png')
  return {meta,png,data:await sharp(png).removeAlpha().raw().toBuffer(),record:{stem,sha:meta.sha,hash:digest(png)}}
}
function diff(a,b,box){
  const [x0,y0,x1,y1]=box
  let count=0,peak=0,sum=0
  const examples=[],means=[0,0,0]
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const i=3*(y*1280+x)
    if(a[i]===b[i]&&a[i+1]===b[i+1]&&a[i+2]===b[i+2])continue
    count++
    if(examples.length<4)examples.push({x,y,a:rgb(a,x,y),b:rgb(b,x,y)})
    for(let k=0;k<3;k++){
      const d=b[i+k]-a[i+k]
      means[k]+=d
      peak=Math.max(peak,Math.abs(d))
      sum+=Math.abs(d)
    }
  }
  return {box,count,peak,examples,total:sum,meanRGB:means.map(v=>v/Math.max(count,1))}
}
const full=[0,0,1280,720]
const frames=[
  ['E-focus','阶地住宅',[
    ['阶梯与土壁',[255,235,765,448]],
    ['正面土层',[401,353,521,364]],
    ['前屋与花箱投影',[484,679,553,716]],
  ]],
  ['F-focus','大型街区',[
    ['草檐与下层土壁',[676,405,1278,718]],
    ['右下方断面',[935,514,1265,716]],
  ]],
  ['J-focus','花市广场',[
    ['横向铺石',[120,424,950,489]],
    ['丁字路口',[480,535,715,687]],
    ['摊位与招牌',[440,248,590,346]],
  ]],
]
let html=''
for(const [lens,name,boxes] of frames){
  const stock=await shot(root+'audit51/'+lens+'-classic')
  const prior=await shot(root+'audit79/'+lens+'-hq',stock.meta)
  const current=await shot(root+'audit80/'+lens+'-hq',stock.meta)
  assert.equal(prior.meta.sha.slice(0,8),'d298fe64')
  assert.deepEqual(current.meta.profile,prior.meta.profile)
  assert.deepEqual(current.meta.replacements,[])
  const versions=[stock,prior,current]
  const scene={lens,frames:versions.map(f=>f.record),all:diff(prior.data,current.data,full),regions:[]}
  stats.scenes.push(scene)
  if(lens!=='J-focus'){
    const terrace=await shot(controls+'terrace/'+lens+'-hq',stock.meta)
    assert.equal(terrace.meta.sha.slice(0,8),'8814cd96')
    scene.wall=terrace.record
    scene.terrace=diff(prior.data,terrace.data,full)
    scene.residual=diff(terrace.data,current.data,full)
    if(lens==='E-focus'){
      const basket=await shot(controls+'daisy/E-focus-hq',stock.meta)
      assert.equal(basket.meta.sha.slice(0,8),'6dec310f')
      scene.basket=basket.record
      scene.isolated=diff(prior.data,basket.data,full)
      assert.deepEqual(scene.isolated,scene.residual)
      scene.sample=versions.map(f=>rgb(f.data,518,697))
      assert.deepEqual(scene.sample.slice(1),[[0,0,0],[172,127,76]])
      assert.equal(scene.residual.count,2)
    }else assert.equal(scene.residual.count,0)
  }
  html+='<section><h2>'+name+' · 近景</h2>'
  for(const [title,box] of boxes){
    const comparison=diff(prior.data,current.data,box)
    scene.regions.push({title,...comparison})
    if(lens==='J-focus')assert.equal(comparison.count,0,title)
    const [left,top,right,bottom]=box
    html+='<h3>'+title+'</h3><div class="grid">'
    for(const [i,f] of versions.entries()){
      const png=await sharp(f.png).extract({left,top,width:right-left,height:bottom-top}).png().toBuffer()
      html+='<figure><figcaption>'+['R51 Classic','R79 高清','R80 高清'][i]+'</figcaption><img alt="'+title+'" src="'+toURL(png)+'"></figure>'
    }
    html+='</div><p>左上 ('+left+', '+top+')，右下边界 ('+right+', '+bottom+')。R79 到 R80 共 '+comparison.count+
      ' 点变化，最大通道差 '+comparison.peak+'。</p>'
  }
  if(scene.sample)html+='<p>以左上为零，取 (518,697) 处 RGB。'+scene.sample.map(v=>'('+v.join(', ')+')').join(' → ')+
    '。单独启用花箱保护只改两点，第二点 (517,689) 最大通道差为 5。两点与合入后的断面试验残差一致。Classic 保留原输出。</p>'
  html+='</section>'
  console.log(lens,scene.all.count,scene.residual?.count,scene.regions.map(r=>r.count))
}
const [a,b]=[79,80].map(n=>read(controls+'terrace/banks'+n))
assert.equal(a.length,180)
assert.equal(b.length,180)
let changed=0
for(const [i,r] of b.entries()){
  const s=a[i]
  for(const field of ['level','face','environment','paint','pixels'])assert.equal(r[field],s[field])
  if(r.environment!=='day'||r.face==='top')assert.deepEqual(r,s)
  else{
    assert.notEqual(r.hash,s.hash)
    assert.equal(r.clipped,0)
    changed++
  }
}
assert.equal(changed,36)
for(const face of ['north','south','east','west']){
  const ids=b.flatMap((r,i)=>r.face===face&&r.environment==='day'?[i]:[])
  assert.equal(ids.length,9)
  stats.banks.push({face,delta:[0,1,2].map(c=>ids.reduce((sum,i)=>sum+b[i].rgb[c]-a[i].rgb[c],0)/ids.length)})
}
writeFileSync(dir+'terrace.json',JSON.stringify(stats,null,2))
writeFileSync('artifacts/PetitMaker-R80-terrace.html',`<!doctype html><html lang="zh"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>R80 · 阶地与花箱</title>
<style>
body{background:#eff1e9;color:#163931;max-width:1480px;padding:28px 4vw;margin:auto;font:16px/1.6 system-ui}
section{border-top:1px solid #a6b9a6;margin-top:32px}h1{font-size:clamp(24px,4vw,46px)}h2{font-size:24px}h3{margin-bottom:6px}
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}figure{margin:0}
figcaption{color:#31776a;font-weight:600;padding-bottom:6px}img{display:block;width:100%;image-rendering:pixelated}
p{color:#445f58}table{border-collapse:collapse;text-align:right}td,th{padding:6px 16px;border-bottom:1px solid #b3c7b6}
@media(max-width:720px){.grid{grid-template-columns:1fr}}
</style>
<b>PETITMAKER · R80</b><h1>阶地断面、花箱与原铺石</h1>
<p>三列均为 1280 × 720 编辑器原图的同位置裁切。近景固定在第 2 秒，页面放大时保留像素边缘。</p>
<h2>四向受光变化</h2>
<p>五种朝向、九层地形、四种环境共 180 组。36 组日间侧壁变化，未检出高光裁切。其余 144 组相同。以下为每个朝向九层样区的平均色阶变化。</p>
<table><tr><th>朝向</th><th>红</th><th>绿</th><th>蓝</th></tr>
${stats.banks.map((r,i)=>'<tr><td>'+['北','南','东','西'][i]+'</td>'+r.delta.map(x=>'<td>'+x.toFixed(2)+'</td>').join('')+'</tr>').join('')}</table>
${html}</html>`)
