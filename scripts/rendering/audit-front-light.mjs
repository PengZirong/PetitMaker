// Compare lossless editor buffers. Coordinates refer to the 720p J focus.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import sharp from 'sharp'

const n=Number(process.argv[2])
assert(Number.isInteger(n)&&n>=78)
const root='artifacts/visual-regression'
const dir=root+'/trials'+n
const areas=[
  ['门框',[880,105,998,166]],
  ['门扇右侧',[972,171,977,222]],
  ['柜板',[884,308,944,353]],
  ['花篮',[810,319,873,350],true],
  ['印刷招牌',[490,292,550,311],true],
  ['横向铺石',[120,424,950,489],true],
  ['路口铺石',[480,535,715,687],true],
]
const cuts=[
  ['门框与摊顶',[783,78,1014,249]],
  ['柜板与花篮',[783,251,1014,376]],
  ['招牌与铺石',[392,244,623,444]],
]
const result={shots:[],samples:[]},panels=[]
let reference
for(const [mode,title] of [['hq','白天'],['sunset','黄昏'],['night','夜间']]){
  const frames=[]
  let first
  // In the control only the stall shader is rolled back. Keep the
  // original basket rectangle, including its partially covered pixels.
  for(const rev of [n-1,n,'control']){
    const path=(mode==='hq'&&rev!=='control'?root+'/audit'+rev:dir+'/front/'+rev)+'/J-focus-'+mode
    const m=JSON.parse(readFileSync(path+'.json'))
    assert.deepEqual([m.width,m.height,m.mode,m.map,m.view,m.lite,m.profile.remodel,m.replacements],[1280,720,mode,'J','focus',false,false,[]])
    first??=m
    reference??=m
    for(const field of ['width','height','matrix','projection','renderer','objects','time'])assert.deepEqual(m[field],reference[field],field)
    for(const field of ['profile','calls','triangles'])assert.deepEqual(m[field],first[field],field)
    if(rev==='control')assert.equal(m.sha.slice(0,8),'b65adda4')
    else assert.equal(m.sha,JSON.parse(readFileSync(root+'/audit'+rev+'/J-focus-hq.json')).sha)
    const png=readFileSync(path+'.png')
    const {data,info}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true})
    assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
    const hash=createHash('sha256').update(png).digest('hex')
    result.shots.push({rev,mode,path,sha:m.sha,hash,calls:m.calls,triangles:m.triangles})
    frames.push({data,png,rev})
  }
  const table=[]
  for(const [label,rect,control=false] of areas){
    let different=0,peak=0,rolledBack=0,controlDelta=0
    const [x0,y0,x1,y1]=rect
    const pixels=(x1-x0)*(y1-y0)
    const stats=frames.map(({data},index)=>{
      let sum=0,sum2=0,clipped=0
      for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
        const i=(y*1280+x)*3
        const lum=.299*data[i]+.587*data[i+1]+.114*data[i+2]
        sum+=lum;sum2+=lum*lum
        if(Math.max(data[i],data[i+1],data[i+2])===255)clipped++
        if(index===1){
          const prior=frames[0].data
          const delta=Math.max(...[0,1,2].map(j=>Math.abs(data[i+j]-prior[i+j])))
          const unchanged=frames[2].data.subarray(i,i+3).equals(prior.subarray(i,i+3))
          if(!unchanged)controlDelta++
          if(delta){
            different++
            if(unchanged)rolledBack++
          }
          peak=Math.max(peak,delta)
        }
      }
      return {mean:sum/pixels,sd:Math.sqrt(Math.max(0,sum2/pixels-(sum/pixels)**2)),clipped}
    })
    result.samples.push({mode,label,control,rect,pixels,different,peak,stats,rolledBack,controlDelta})
    console.log(mode,label,different,peak,rolledBack,controlDelta,stats.map(s=>[s.mean.toFixed(2),s.sd.toFixed(2),s.clipped]))
    table.push('<tr><th>'+label+'</th><td>'+rect.join(', ')+'</td>'+stats.map(s=>'<td>'+s.mean.toFixed(2)+' / '+s.sd.toFixed(2)+' / '+s.clipped+'</td>').join('')+'<td>'+different+' / '+pixels+'</td><td>'+rolledBack+'</td><td>'+peak+'</td></tr>')
  }
  const media=[]
  for(const [label,[left,top,right,bottom]] of cuts){
    const imgs=[]
    for(const f of frames){
      const png=await sharp(f.png).extract({left,top,width:right-left,height:bottom-top}).png().toBuffer()
      imgs.push('<figure><img alt="'+label+' R'+f.rev+'" src="data:image/png;base64,'+png.toString('base64')+'"><figcaption>'+(f.rev==='control'?'仅还原柜板光照':'R'+f.rev)+' · '+label+'</figcaption></figure>')
    }
    media.push('<div class="pair">'+imgs.join('')+'</div>')
  }
  panels.push('<section><h2>'+title+'</h2>'+media.join('')+'<div class="scroll"><table><thead><tr><th>样区</th><th>范围</th><th>R'+(n-1)+'</th><th>R'+n+'</th><th>柜板对照</th><th>变化 / 总点数</th><th>还原后相同</th><th>最大通道差</th></tr></thead><tbody>'+table.join('')+'</tbody></table></div></section>')
}
writeFileSync(dir+'/facades.json',JSON.stringify(result,null,2))
writeFileSync('artifacts/PetitMaker-R'+n+'-front.html',`<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>花市 · 门框与摊位受光</title><style>
body{max-width:980px;margin:36px auto;background:#f6f4eb;color:#162e2a;font:16px/1.6 system-ui;padding:0 12px}
section{border-top:2px solid #216450;margin-top:32px}.pair{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}figure{margin:8px 0}img{width:100%;image-rendering:pixelated}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
th,td{padding:7px;white-space:nowrap;text-align:right;border-bottom:1px solid #ccd7cb}thead{background:#163a32;color:white}.scroll{overflow:auto}
</style><h1>花市广场 · 原门框和摊位的受光</h1>
<p>同一存档与近景镜头，按原始像素裁切。表中依次为亮度均值、总体标准差和任意通道达到 255 的像素数。采用 0.299 R + 0.587 G + 0.114 B。矩形不含右下界。第三张只把柜板的着色代码改回上版，保留本轮草叶和住宅光照。「还原后相同」是在本轮发生变化、还原柜板后又与上版完全一致的像素数。</p>
${panels.join('')}</html>`)
assert(result.samples.filter(r=>r.control).every(r=>r.controlDelta===0&&r.rolledBack===r.different),'Inspect the unchanged control regions')
