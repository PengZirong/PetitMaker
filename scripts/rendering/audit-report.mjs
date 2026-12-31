// Generate an offline review and machine-readable metrics from checked captures.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import sharp from 'sharp'
import {auditPrograms} from './audit-programs.mjs'
import {compare as compareRoads} from './audit-road-bindings.mjs'

const [version,selection='ABCDEFGHIJKL']=process.argv.slice(2)
const n=Number(version)
const prior=n===67?'66c':n-1
assert(n>=52 && Number.isInteger(n))
const root=process.env.REVIEW_ROOT || 'artifacts/visual-regression'
const stage=process.env.ARTIFACTS || 'artifacts'
const read=path=>JSON.parse(readFileSync(path+'.json','utf8'))
const dims=['地形与草皮','植被与树木','水体与瀑布','建筑与物体','光照与阴影','色彩与材质','相机与空间','环境氛围','动态表现']
const weights=[15,20,15,15,15,8,5,4,3]
function dryLand(round){
  const rows=read(join(stage,'catalog-audit','dry-land-R'+round))
  const summarize=hq=>{
    const group=rows.filter(x=>x.hq===hq)
    assert.equal(new Set(group.map(x=>x.tier+'/'+x.width)).size,36)
    assert.equal(group.length,36)
    return {pixels:group.reduce((s,x)=>s+x.pixels,0),changed:group.reduce((s,x)=>s+x.changed,0),
      maxError:Math.max(...group.map(x=>x.maxError))}
  }
  let seam
  const samples=join(stage,'catalog-audit','seam-R'+round)
  if(existsSync(samples+'.json')){
    const region=read(samples)
    assert.equal(new Set(region.map(x=>x.width+'/'+x.field)).size,15)
    seam={pixels:region.reduce((s,x)=>s+x.pixels,0),changed:region.reduce((s,x)=>s+x.changed,0),
      maxError:Math.max(...region.map(x=>x.maxError))}
  }
  return {round,classic:summarize(false),hq:summarize(true),seam}
}
function bankStats(round){
  const rows=read(join(stage,'catalog-audit','banks-R'+round))
  assert.equal(rows.length,81)
  assert.equal(new Set(rows.map(x=>[x.kind,x.width,x.paint].join('/'))).size,81)
  const summary=group=>{
    const rowsInGroup=rows.filter(group)
    assert(rowsInGroup.length)
    return {pixels:rowsInGroup.reduce((s,r)=>s+r.pixels,0),changed:rowsInGroup.reduce((s,r)=>s+r.changed,0),
      maxError:Math.max(...rowsInGroup.map(r=>r.maxError))}
  }
  return {round,land:summary(x=>!x.kind.includes('-rim-')),
    blended:summary(x=>x.kind==='same-rim-coverage'),distinct:summary(x=>x.kind==='distinct-rim-pigment')}
}
const banks=n>=61?[bankStats(n-1),bankStats(n)]:[]
const optics=n>=61?read(join(stage,'catalog-audit','water-R'+n)):null
const bankNote=!optics?'':'<h2>断面、潮湿地表与水色</h2>'+
  banks.map(({round,land,blended,distinct})=>'<p>R'+round+'　九级阶地、池壁、河岸及潮湿的沙滩和边界地面共 '+land.pixels+
    ' 个照明前采样点。偏离原色 '+land.changed+' 点，最大通道误差 '+land.maxError+'。在边界带相同覆盖率下，两侧有 '+blended.changed+
    ' / '+blended.pixels+' 点不一致。只切换边界和沙滩的原色时，有 '+distinct.changed+' / '+distinct.pixels+' 点能分出两种颜色。</p>').join('')+
  '<p>固定噪声、岸距与光照，只提高输入色的绿色通道。'+optics.source.map(x=>({pool:'池水',sea:'海水',fall:'瀑布'})[x.kind]+
    '输出 '+x.green.join(' → ')+'，输入透明度为零时输出透明度为 '+x.alpha[2]).join('。')+'。测的是着色主体，另以原尺寸画面检查整条渲染路径。'+
    '焦散与九点穷举对照 '+optics.samples+' 次，各项差异数 '+optics.errors.join('、')+'，平均访问 '+optics.meanSites.toFixed(2)+' 个候选点。不能据此直接推算整帧加速。</p>'
const terrain=n>=58?[dryLand(n-1),dryLand(n)]:[]
const terrainNote=!terrain.length?'':'<h2>干燥平面的底色复核</h2><p>十级地形、沙地和边界色，在三个尺度读回照明前的 RGB。未包括海浪、土层断面、岸边混合或道路。最终画面的明暗和饱和度仍需看图评估。</p>'+
  terrain.map(({round,classic,hq,seam})=>'<p>R'+round+'　每档 '+hq.pixels+' 个采样点。偏离原版色表的点数，Classic 为 '+classic.changed+'，高清为 '+hq.changed+'。高清最大通道误差 '+hq.maxError+'。'+
    (seam?'另测沙草过渡带中心，同一位置分别从草地和沙地的三角形受光，'+seam.pixels+' 个点有 '+seam.changed+' 个不同，最大通道误差 '+seam.maxError+'。':'')+'</p>').join('')
function rating(list){
  assert.equal(list.length,9)
  let total=0,weight=0
  list.forEach((v,i)=>{
    if(v===null)return
    assert(Number.isFinite(v)&&v>=0&&v<=10)
    total+=Math.round(100*v)*weights[i]
    weight+=weights[i]
  })
  assert(weight>0)
  return Math.round(10*total/weight)/100
}
function summary(times){
  const seq=times.slice().sort((a,b)=>a-b)
  const quantile=q=>seq[Math.ceil(seq.length*q)-1]
  return {times,fps:times.length*1000/times.reduce((x,y)=>x+y),p95:quantile(.95),p99:quantile(.99)}
}
async function metrics(path,baseline){
  const {data:p,info:{width:w}}=await sharp(path).removeAlpha().raw().toBuffer({resolveWithObject:true})
  const c=baseline&&await sharp(baseline).removeAlpha().raw().toBuffer()
  if(c)assert.equal(c.length,p.length)
  const count=p.length/3,values=new Float32Array(count)
  let sum=0,m2=0,sat=0,edge=0,shadow=0,green=0,high=0,changed=0,maxError=0,worst
  let black=0,peak=0,baselinePeak=0
  const hist=Array(16).fill(0)
  for(let i=0;i<count;i++){
    const [r,g,b]=[p[3*i],p[3*i+1],p[3*i+2]]
    const l=.2126*r+.7152*g+.0722*b
    values[i]=l
    hist[Math.min(15,l>>4)]++
    sum+=l
    m2+=l*l
    const max=Math.max(r,g,b)
    if(max===0)black++
    if(max===255)peak++
    if(c&&Math.max(c[3*i],c[3*i+1],c[3*i+2])===255)baselinePeak++
    sat+=max?(max-Math.min(r,g,b))/max:0
    if(l<80)shadow++
    if(g>1.1*r&&g>1.16*b)green++
    if(i%w&&i>=w){
      const dx=l-values[i-1],dy=l-values[i-w]
      if(dx*dx+dy*dy>24*24)edge++
      high+=Math.abs(dx+dy)
    }
    if(c&&(r!==c[3*i]||g!==c[3*i+1]||b!==c[3*i+2])){
      changed++
      const d=Math.max(Math.abs(r-c[3*i]),Math.abs(g-c[3*i+1]),Math.abs(b-c[3*i+2]))
      if(d>maxError){
        maxError=d
        worst={x:i%w,y:Math.floor(i/w),rgb:[r,g,b],baseline:[...c.subarray(3*i,3*i+3)]}
      }
    }
  }
  return {hist,black,peak,baselinePeak:c?baselinePeak:undefined,luma:sum/count,contrast:Math.sqrt(m2/count-(sum/count)**2),saturation:sat/count,
    dark:shadow/count,green:green/count,edge:edge/count,high:high/count,changed:c?changed:undefined,maxError:c?maxError:undefined,worst}
}
const catalog=read(join(stage,'catalog-audit/catalog'))
const list=[]
const nativeSets=n>=82&&!process.env.PRELIMINARY?read(join(root,'trials'+n,'blades')).sets:null
if(nativeSets)assert.deepEqual(nativeSets.map(set=>set.height),[720,1080])
const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const line=items=>'<tr>'+items.map(t=>'<td>'+t+'</td>').join('')+'</tr>'
let cards='',rows=''
for(const key of selection){
  const board=join(root,'audit-board'+n,key)
  const {counts,name,evidence}=read(board)
  assert.deepEqual(catalog.scenes[key].counts,counts)
  const {roadCells,trees,modeled}=catalog.scenes[key]
  const variants=new Map()
  let groups=0,stock=0,checkedTrees=0
  for(const {view} of evidence){
    const current=read(join(root,'audit'+n,key+'-'+view+'-hq'))
    assert.deepEqual(current.replacements,[])
    if(n>=70)assert(current.inventory.strict&&current.inventory.strictNormals,key+' '+view+' missing strict stream audit')
    for(const [id,m] of Object.entries(current.inventory.meshes)){
      if(n>=70)assert(m.normals,key+' '+view+' normal mismatch '+id)
      groups++
      if(m.sameSource){stock++;continue}
      if(n>=54){
        assert(current.inventory.strict&&id.startsWith('m:tree-')&&m.positions&&m.colors)
        checkedTrees++
      }
      const status=m.positions&&m.colors?(n>=70?'原坐标、法线与顶点色':'原坐标与顶点色'):'细化或分级网格'
      const row=variants.get(id)||{id,views:{}}
      row.views[view]=status
      variants.set(id,row)
    }
  }
  const audit={roadCells,trees,modeled,groups,stock,checkedTrees,variants:[...variants.values()]}
  const describe=({id,views})=>{
    const name=catalog.entries[id.replace(/^m:/,'').split('|')[0]]?.name||''
    return line([esc(name)+' <small>'+esc(id)+'</small>',...evidence.map(e=>views[e.view]||'—')])
  }
  const inventory='<details><summary>核对存档与实际绘制　道路 '+roadCells+' 格 · 模型 '+modeled+' 件（树 '+trees+' 棵）</summary>'+
    (n>=54?'<p>共 '+groups+' 条跨机位物件组记录。'+stock+' 条沿用原网格引用，'+checkedTrees+' 条树木记录逐角核对通过。重复机位分别计入，记录数不同于存档件数。</p>':'')+
    (n>=70?'<p>以上 '+groups+' 条记录均核对了原法线。非原引用的树木另按三角形顺序核对坐标、颜色、法线、深度和淡入淡出属性。风动和受光可改变最终画面。</p>':'')+
    '<p>仅列出与原网格引用不同的组，含本帧被裁剪的缓存。坐标和顶点色相同仍可能有不同的法线、着色或风动。细化或分级网格的顶点流有别于原版，需逐项核对。横线代表该机位没有记录到不同的网格。</p>'+
    '<div class="scroll"><table><thead><tr><th>物件与组 ID</th>'+evidence.map(e=>'<th>'+({medium:'中景',player:'玩家构图',focus:'近景',side:'侧视'}[e.view])+'</th>').join('')+
    '</tr></thead><tbody>'+audit.variants.map(describe).join('')+'</tbody></table></div></details>'
  const review=read(join(stage,'judge'+n,key))
  const score=rating(review.scores)
  assert(review.observations.length&&review.priorities.length)
  const timing=join(root,'audit-pairs'+(process.env.TIMING||n),key)
  let perf,paintNote=''
  if(!process.env.PRELIMINARY){
    const raw=read(timing)
    const i=raw.rounds.indexOf(n)
    assert(i>0&&raw.rounds[i-1]===n-1)
    const a=raw.medians[i-1],b=raw.medians[i]
    if(n>=58){
      assert.equal(raw.key,key)
      // A subsequent docs / test commit can identify the very same
      // renderer. Accept that only if the complete runtime tree agrees.
      for(const [j,revision] of evidence[0].versions.entries()){
        const timed=raw.sha[i-1+j]
        if(timed===revision)continue
        for(const id of [timed,revision])assert.match(id,/^[a-f0-9]{40}$/)
        execFileSync('git',['diff','--exit-code','--quiet',revision,timed,'--','.',':(exclude)docs/rendering',':(exclude)scripts/rendering'])
      }
      for(const field of ['calls','triangles'])assert.deepEqual(raw[field].slice(i-1,i+1),evidence[0][field])
      assert(raw.materials)
      const count=raw.classic.times.length
      assert(count>=4&&count%2===0)
      for(const [j,samples] of raw.series.entries()){
        assert.equal(samples.length,count)
        assert(samples.every(v=>v>0&&Number.isFinite(v)))
        const sorted=samples.slice().sort((x,y)=>x-y)
        assert.equal(raw.medians[j],(sorted[count/2-1]+sorted[count/2])/2)
      }
    }
    if(raw.materials){
      const material=raw.materials.find(x=>x.round===n)
      assert(material)
      audit.materials=material
      if(material.meadow){
        audit.meadow=raw.materials.slice(i-1,i+1).map(({round,meadow})=>({round,meadow}))
      }
      paintNote='<p>中景另查 '+material.groups+' 组材质，比较基础色、贴图引用、顶点色开关、实例染色、透明度及材质类型。与 Classic 有差异的组数为 '+material.changes.length+
        (material.changes.length?'（'+material.changes.map(x=>esc(x.id)).join('、')+'）':'')+'。此项不检查光照着色器的最终输出。</p>'
    }
    if(audit.meadow){
      paintNote+='<p>草地程序生成的额外装饰（中景，已分配 / 视锥筛选后）。与存档花卉、风动细草分开计数。</p>'
      for(const {round,meadow} of audit.meadow){
        paintNote+='<p>R'+round+'　'+Object.entries({flowers:'花丛',shrub:'灌木',litter:'散落物'}).map(([kind,name])=>{
          const row=meadow[kind]
          return name+' '+(row?.placed??0)+' / '+(row?.visible??0)
        }).join(' · ')+'</p>'
      }
    }
    if(n>=67){
      const check=auditPrograms(root,n,key)
      if(n>=70){
        assert.equal(check.changed+check.unobserved,0,key+' unverified colour sources')
        assert(check.models.every(m=>m.faceModesVerified),key+' face programs')
        paintNote+='<p>核对 '+check.models.length+' 组中景物件的双面和平面着色。两个模式的材质字段与链接着色器的顶点、片段阶段定义均通过。</p>'
      }
      audit.programs=check
      paintNote+='<p>检查链接着色器中记录到的顶点色与漫反射颜色赋值行。'+check.equalModels+' 组物件和 '+check.equalRoads+' 批道路与 Classic 一致，差异 '+check.changed+' 项，未观测 '+check.unobserved+' 项。道路边缘覆盖率单独处理。源代码行比较不检查实际分支、受光和最终像素。</p>'
    }
    if(n>=63){
      const live=(round,mode)=>{
        const file=join(root,'audit-pairs'+(process.env.TIMING||n),'R'+round,key+'-medium-'+mode)
        const record=read(file+'-roads')
        assert.equal(record.sha,raw.sha[raw.rounds.indexOf(round)])
        assert.deepEqual([record.map,record.view,record.mode],[key,'medium',mode])
        return record
      }
      const hq=live(n,'hq'),classic=live(raw.rounds[0],'classic')
      const result=compareRoads(hq,classic)
      const ids=x=>x.roads.filter(r=>r.id).map(r=>[r.id,r.sha256]).sort()
      assert.deepEqual(ids(hq),ids(classic),key+' road images')
      const solid=hq.roads.filter(r=>r.extraSolid).reduce((sum,r)=>sum+r.triangles,0)
      if(n>=70){
        assert.deepEqual(audit.materials.changes,[],key+' paint differences')
        assert.deepEqual(result.errors,[],key+' texture, sampling or coverage errors')
        assert.deepEqual(result.changedTransforms,[],key+' placement differences')
        assert.deepEqual(result.changedSurfaces,[],key+' surface differences')
        assert.equal(solid,0,key+' unexpected road solids')
      }
      const alt=join(root,'audit'+n,key+'-medium-hq-roads')
      if(existsSync(alt+'.json')){
        const frame=read(alt)
        assert.equal(frame.sha,hq.sha)
        assert.deepEqual(ids(frame),ids(hq))
        assert.deepEqual(frame.errors,hq.errors)
      }
      if(n>=67){
        const clocked=hq.roads.filter(r=>r.clock?.gpu!=null)
        const shot=read(join(root,'audit'+n,key+'-medium-hq'))
        for(const r of clocked){
          assert.equal(r.clock.bound,true)
          assert.equal(r.clock.gpu,shot.time)
        }
        audit.roadClocks={measured:clocked.length,total:hq.roads.length,expected:shot.time}
        paintNote+='<p>中景读取道路着色器的云影时钟，'+clocked.length+' / '+hq.roads.length+' 批读到场景时间 '+shot.time+' 秒。</p>'
      }
      const flags=new Set()
      for(const id of result.changedSurfaces){
        const a=hq.surfaces[id]||[],b=classic.surfaces[id]||[]
        for(let j=0;j<Math.max(a.length,b.length);j++){
          for(const prop of new Set([...Object.keys(a[j]||{}),...Object.keys(b[j]||{})])){
            if(JSON.stringify(a[j]?.[prop])!==JSON.stringify(b[j]?.[prop]))flags.add(prop)
          }
        }
      }
      if(n>=72){
        const {rows,pixelsPerCell}=read(join(stage,'catalog-audit','road-alpha-R'+n))
        const samples=rows.filter(row=>row.map===key)
        assert.equal(pixelsPerCell,32)
        assert.deepEqual(samples.map(x=>x.batch).sort(),hq.roads.length?['all',...key==='F'?hq.roads.map(x=>x.id):[]].sort():['no roads'])
        audit.roadAlpha=samples
        if(hq.roads.length){
          const control=n>=73?read(join(stage,'catalog-audit','road-alpha-R72')).rows:[]
          for(const row of samples){
            if(n>=73){
              const ref=control.find(r=>r.map===key&&r.batch===row.batch)
              assert.equal(row.classic,ref.classic)
              assert(row.classic>0&&row.pixels>row.classic)
              assert.equal(row.hq,row.classic)
              assert.equal(row.changed+row.maxDelta,0,key+' coverage')
            }
            assert.equal(row.changed,row.lost+row.gained)
            assert(row.pixels>=row.changed&&row.maxDelta<=255)
          }
          paintNote+='<details open><summary>道路透明度复查 · '+samples.find(r=>r.batch==='all').changed+' 个采样点不同</summary>'+
            '<p>按每格 32 像素分别俯视 Classic 与高清的整幅道路，保留实际贴图和混合，关闭抗锯齿，排除场景遮挡。all 为合并结果，各材质另测时可能重叠。非零覆盖数包含半透明边缘。'+(n===72?'此项差异仍未解决。':'已与 R72 的 Classic 非零覆盖数交叉核对。')+'</p>'+
            '<div class="scroll"><table><thead><tr><th>批次</th><th>非零覆盖数</th><th>透明度值变化</th><th>Alpha 降低</th><th>Alpha 增加</th><th>最大级差</th></tr></thead><tbody>'+
            samples.map(x=>line([esc(x.batch),x.classic+' → '+x.hq,x.changed,x.lost,x.gained,x.maxDelta])).join('')+'</tbody></table></div></details>'
        }
      }
      if(n>=71&&hq.roads.length){
        const changes=[]
        for(const r of hq.roads){
          const c=classic.roads.find(v=>v.id===r.id)
          const a=c.footprint,b=r.footprint
          assert.deepEqual(a.world,b.world)
          for(const x of [a,b])assert(x.area>0&&x.weighted>0&&x.weighted<=x.area+1e-6)
          const fields=Object.keys(a.attributes).filter(k=>a.attributes[k]!==b.attributes[k])
          if(n>=73){
            assert.deepEqual(b,a,key+' '+r.id+' changed geometry')
            const own=read(join(root,'audit'+n,key+'-medium-classic-roads'))
            const preview=read(join(root,'audit'+n,key+'-medium-hq-roads'))
            for(const capture of [own,preview])assert.deepEqual(capture.roads.find(x=>x.id===r.id).footprint,a)
          }
          changes.push({id:r.id,fields,triangles:[c.triangles,r.triangles],weighted:[a.weighted,b.weighted]})
        }
        audit.roadGeometry=changes
        paintNote+='<details open><summary>道路轮廓 · '+changes.filter(x=>x.fields.length).length+' 批顶点或索引有变化</summary>'+
          '<p>对比同批 Classic 与本版高清的地面投影面积，按顶点透明度积分，单位为格²。重叠部分逐三角形累计，不计贴图透明度和片元边缘扰动。顶点位置、颜色、UV 和索引按缓冲区字节核对，顶点顺序改变也会计入。</p>'+
          '<div class="scroll"><table><thead><tr><th>路面</th><th>三角形</th><th>加权面积</th><th>变化的缓冲区</th></tr></thead><tbody>'+
          changes.map(x=>line([esc(x.id),x.triangles.join(' → '),x.weighted.map(v=>v.toFixed(2)).join(' → '),x.fields.join(' / ')||'无'])).join('')+
          '</tbody></table></div></details>'
      }
      audit.roads={...result,solid,flags:[...flags],batches:hq.roads,classic:classic.roads}
      paintNote+='<p>道路层独立检查　中景原画与采样参数检查 '+ids(hq).length+' 批，额外实体 '+solid+' 个三角形。'+
        (result.errors.length?'需复查 '+result.errors.map(esc).join(' · ')+'。':'未发现贴图、采样、着色或额外实体异常。')+
        (n>=73?'另查原始轮廓和边缘覆盖率。':'此项允许高清轮廓和边缘覆盖率变化。')+'</p><p>另查物件实例矩阵，差异 '+result.changedTransforms.length+' 组。扩展材质与世界变换检查有 '+
        result.changedSurfaces.length+' 组差异'+(flags.size?'，涉及 '+[...flags].map(esc).join('、'):'')+'。</p>'
    }
    perf={a,b,classic:raw.classic,resources:raw.resources,versions:raw.rounds,medians:raw.medians,previousTimes:raw.series[i-1],delta:100*(b/a-1),...summary(raw.series[i]),wins:raw.comparisons[i-1].wins}
  }
  let repeat=''
  const supplement=join(root,'audit-pairs'+n+'-reverse',key)
  if(perf&&existsSync(supplement+'.json')){
    const extra=read(supplement)
    const baseline=extra.rounds[0]
    const baseLabel=baseline===66&&n>=67?'66c':baseline
    assert(Number.isInteger(baseline)&&baseline>=51&&baseline<n)
    assert.deepEqual(extra.rounds,[baseline,n])
    assert.deepEqual(extra.launch,[n,baseline])
    assert.equal(extra.key,key)
    for(const field of ['calls','triangles']){
      const first=read(join(root,'audit'+baseLabel,key+'-medium-hq'))
      assert.deepEqual(extra[field],[first[field],evidence[0][field][1]])
      if(baseline!==n-1){
        const timed=read(timing)
        const idx=timed.rounds.indexOf(baseline)
        const revision=idx>=0?timed.sha[idx]:first.sha
        assert.deepEqual(extra.sha,[revision,evidence[0].versions[1]])
        if(revision!==first.sha){
          for(const id of [revision,first.sha])assert.match(id,/^[a-f0-9]{40}$/)
          execFileSync('git',['diff','--exit-code','--quiet',first.sha,revision,'--','.',':(exclude)docs/rendering',':(exclude)scripts/rendering'])
        }
      }
    }
    assert.equal(extra.series[0].length,extra.series[1].length)
    const [a,b]=extra.medians
    const change=100*(b/a-1)
    perf.reverse=extra
    repeat='<p>另批复测 · 反转进程启动及首对顺序<br>R'+baseLabel+' 中位 '+a.toFixed(1)+' 毫秒　R'+n+' 中位 '+b.toFixed(1)+
      ' 毫秒<br>变化 '+(change>0?'+':'')+change.toFixed(1)+'%　'+extra.comparisons[0].wins+'/'+extra.series[0].length+' 次更快。两批分别统计。</p>'
  }
  const data=[]
  for(const frame of evidence){
    const {view}=frame
    const file=round=>join(root,'audit'+round,key+'-'+view+'-hq.png')
    const stock=round=>join(root,'audit'+round,key+'-'+view+'-classic')
    let classicPixels
    if(existsSync(stock(n)+'.json')){
      const original=read(stock(51)),current=read(stock(n))
      for(const field of ['map','view','mode','objects','time','renderer','width','height','matrix','projection','lite','calls','triangles']){
        assert.notEqual(original[field],undefined)
        assert.deepEqual(current[field],original[field],key+' '+view+' Classic '+field)
      }
      assert.equal(current.sha,frame.versions[1])
      classicPixels=(await metrics(stock(n)+'.png',stock(51)+'.png')).changed
    }
    const current=read(join(root,'audit'+n,key+'-'+view+'-hq'))
    const comparePixels=async(a,b)=>{
      const {changed,maxError,worst}=await metrics(a,b)
      return {pixels:current.width*current.height,changed,maxError,worst}
    }
    let direct,shelf
    if(n===66){
      const path=join(root,'audit66-direct',key+'-'+view+'-hq')
      const other=read(path)
      for(const k of ['sha','map','view','mode','objects','time','renderer','width','height','matrix','projection','profile','lite','calls','triangles']){
        assert.notEqual(current[k],undefined)
        assert.deepEqual(other[k],current[k],key+' '+view+' direct '+k)
      }
      assert.deepEqual(other.fade.keys.slice().sort(),current.fade.keys.slice().sort())
      direct={previous:await comparePixels(path+'.png',file(n-1)),switched:await comparePixels(file(n),path+'.png'),fade:other.fade}
    }
    if(n===65 && 'DL'.includes(key)){
      const path=join(root,'audit65-shelf-control',key+'-'+view+'-hq')
      const control=read(path)
      assert.equal(control.shelfControl,true)
      for(const k of ['sha','map','view','mode','objects','time','renderer','width','height','matrix','projection','lite','calls','triangles']){
        assert.notEqual(current[k],undefined)
        assert.deepEqual(control[k],current[k],key+' '+view+' shelf '+k)
      }
      shelf=await comparePixels(file(n),path+'.png')
    }
    const {inland,fade}=current
    if(n===66||fade){
      assert.equal(current.sha,frame.versions[1])
      assert.equal(fade.pixels,current.width*current.height)
      assert(Array.isArray(fade.keys)&&fade.keys.every(k=>k.startsWith('m:')&&!/^m:(bridge|ramp)-/.test(k)))
      assert.equal(new Set(fade.keys).size,fade.batches)
      assert(Number.isInteger(fade.changed)&&fade.changed>=0&&fade.changed<=fade.pixels)
      assert(Number.isInteger(fade.maxError)&&fade.maxError>=0&&fade.maxError<=255)
      assert.equal(!fade.changed,!fade.maxError)
      if(fade.changed){
        const control=join(root,'audit'+n,key+'-'+view+'-fade-control.png')
        assert.equal((await metrics(file(n),control)).changed,fade.changed)
      }
    }
    if(inland || n===63){
      assert.equal(current.sha,frame.versions[1])
      assert.equal(inland.pixels,current.width*current.height)
      assert(Number.isInteger(inland.batches)&&inland.batches>=0)
      assert(Number.isInteger(inland.changed)&&inland.changed>=0&&inland.changed<=inland.pixels)
      assert(Number.isInteger(inland.maxError)&&inland.maxError>=0&&inland.maxError<=255)
      assert.equal(!inland.changed,!inland.maxError)
      if(inland.changed){
        const control=join(root,'audit'+n,key+'-'+view+'-coast-control.png')
        assert.equal((await metrics(file(n),control)).changed,inland.changed)
      }
    }
    data.push({view,ref:frame.ref,calls:frame.calls,triangles:frame.triangles,classicPixels,inland,shelf,fade,direct,stats:await metrics(file(n),file(prior))})
  }
  if(n===66)paintNote+='<p>本轮主图先开 Classic，再切高清。另按 R65 顺序直接打开高清。各机位依次为直接打开两版的差异像素数、本版两种顺序的差异像素数和最大通道差。<br>'+
    data.map(({view,direct:d})=>view+'　'+d.previous.changed+' / '+d.switched.changed+' / '+d.switched.maxError).join('　·　')+'。</p>'
  const coast=data.filter(x=>x.shelf)
  if(coast.length)paintNote+='<p>取消远海浅滩与浪沫的跳算后重绘，各机位 RGB 差异像素数　'+
    coast.map(({view,shelf:c})=>view+' '+c.changed+' / '+c.pixels).join(' · ')+'。</p>'
  const fades=data.filter(x=>x.fade)
  if(fades.length)paintNote+='<p>强制全部目录物件恢复近镜淡出运算后重绘。各机位依次列出切换组数、RGB 差异像素数、最大通道差。<br>'+
    fades.map(({view,fade:c})=>view+'　'+c.batches+' / '+c.changed+' / '+c.maxError).join('　·　')+'。</p>'
  const controls=data.filter(x=>x.inland)
  if(controls.length)paintNote+='<p>将内陆地块恢复为完整岸线着色后重绘。各机位依次列出切换批次数、RGB 差异像素数、最大通道差。此项不计入性能采样。<br>'+
    controls.map(({view,inland:c})=>view+'　'+c.batches+' / '+c.changed+' / '+c.maxError).join('　·　')+'。</p>'
  if(n>=76){
    if(perf){
      const timed=read(timing)
      const rows=timed.intervals.map((parts,i)=>{
        assert.equal(parts.length,timed.series[i].length)
        for(const [j,{submitMs,readMs}] of parts.entries())assert(Math.abs(timed.series[i][j]-submitMs-readMs)<1e-6)
        const mid=k=>{
          const xs=parts.map(p=>p[k]).sort((a,b)=>a-b)
          return ((xs[xs.length/2-1]+xs[xs.length/2])/2).toFixed(2)
        }
        return line(['R'+timed.rounds[i],mid('submitMs'),mid('readMs')])
      })
      audit.intervals=timed.intervals
      audit.work=timed.work
      if(n>=77){
        const byOrder=(run,label)=>{
          const [before,after]=run.series
          assert.equal(run.order.length,2*before.length)
          const changes=before.map((a,i)=>100*(after[i]/a-1))
          const group=first=>changes.filter((_,i)=>run.order[2*i]===first)
          const mid=values=>{
            assert(values.length>0&&values.length%2===0)
            const xs=values.slice().sort((a,b)=>a-b)
            return (xs[xs.length/2-1]+xs[xs.length/2])/2
          }
          const stats={pairs:changes.length,median:mid(changes),oldFirst:mid(group(n-1)),newFirst:mid(group(n))}
          return {label,...stats}
        }
        audit.order=[byOrder(timed,'首测')]
        if(perf.reverse)audit.order.push(byOrder(perf.reverse,'复测'))
        const groupRows=audit.order.map(({label,pairs,median,oldFirst,newFirst})=>
          line([label,pairs,...[median,oldFirst,newFirst].map(v=>(v>0?'+':'')+v.toFixed(2)+'%')]))
        paintNote+='<details><summary>先画哪一版会影响判断吗</summary>'+
          '<p>每对分别计算 R'+n+' 相对 R'+(n-1)+' 的耗时变化，再取中位数。总表先取两版各自的中位数再计算变化，两种算法的结果可能不同。按顺序拆开后只有 4 或 6 对，供辨别波动。</p>'+
          '<div class="scroll"><table><thead><tr><th>批次</th><th>对数</th><th>全部</th><th>先画 R'+(n-1)+'</th><th>先画 R'+n+'</th></tr></thead><tbody>'+
          groupRows.join('')+'</tbody></table></div></details>'
      }
      const counts=timed.work.map((w,i)=>{
        assert.equal(w.calls,timed.calls[i])
        assert.equal(w.triangles,timed.triangles[i])
        return line(['R'+timed.rounds[i],w.draws,w.shadowDraws,w.blits.length,w.uploads,w.allocations,w.textureWrites,w.identical?'相同':'有差异'])
      })
      paintNote+='<details><summary>计时后复查一帧的 WebGL 调用</summary><p>固定时钟和机位，每版额外绘制一帧。绘制总数含最终输出，与常规场景绘制统计分开。逐字节比较该帧与计时前的 PNG。</p><div class="scroll"><table><thead><tr><th>版本</th><th>绘制</th><th>太阳阴影</th><th>缓冲区拷贝</th><th>局部上传</th><th>整块上传</th><th>纹理写入</th><th>PNG</th></tr></thead><tbody>'+counts.join('')+'</tbody></table></div></details>'
      paintNote+='<details><summary>指令提交与剩余同步耗时</summary><p>中位毫秒。提交阶段可能包含驱动等待，读回阶段包含尚未完成的工作。两个中位数不能直接相加，也不能据此推算硬件 GPU 耗时。</p><table><thead><tr><th>版本</th><th>绘制提交</th><th>同步读回</th></tr></thead><tbody>'+rows.join('')+'</tbody></table></details>'
    }
    const dir=join(root,'trials'+n)
    const inputs=read(join(dir,'source','summary')).find(s=>s.key===key)
    assert.equal(inputs.sha,evidence[0].versions[1])
    assert(inputs.identical&&inputs.extra.length===0)
    audit.surfaces=inputs
    const base=inputs.phases[0],high=inputs.phases[2]
    const beds=inputs.resolved.filter(r=>r.under).length
    const slabs=inputs.resolved.length-beds
    const ground=read(join(dir,'source','local')).results.find(r=>r.key===key)
    assert.equal(ground.sha,inputs.sha)
    assert(ground.passes.every(p=>p.wrong===0&&p.control.rejected===2))
    audit.groundCells=ground
    paintNote+='<details open><summary>同一编辑器内检查原资产与模式恢复</summary>'+
      '<p>加载、Classic、高清和恢复 Classic 四个阶段各自核验。原模型 '+base.models+' 组，原地形 '+base.terrain+' 批，高清地形 '+high.terrain+' 批。对照原几何、模型颜色、纹理槽和已加载的贴图。恢复后的中景与切换前完全一致。</p>'+
      '<p>按存档逐格检查平地。草地 '+ground.checked.grass+' 格，沙地 '+ground.checked.sand+' 格，每格两个三角形的顶点位置和底色均匹配。另在内存中对调一对草沙样本，两版都检出了两处错色。</p>'+
      '<p>本项未覆盖海面 '+ground.omitted.sea+' 格、外缘 '+ground.omitted.rim+' 格、交界或边缘 '+ground.omitted.edgeOrTransition+' 格、带地形或切角的区域 '+ground.omitted.terrainOrCut+' 格。检查的是底色，受光、岸色混合和道路铺装会改变屏幕颜色。</p>'+
      '<p>按存档重建已验证 '+slabs+' 批完全埋在山体下的底板、'+beds+' 批圆角水底。高清仍使用专用的光照和树叶着色，并在岸边混合原始地表色。这些差异保留在报告中。</p></details>'
    audit.highlights=read(join(stage,'catalog-audit','highlights-R'+n)).filter(r=>r.lens[0]===key)
    if(audit.highlights.length){
      const tab=audit.highlights.map(({label,shots,lens,rect})=>{
        assert.deepEqual(shots.slice(-2).map(s=>s.sha),evidence[0].versions)
        return line([label+' · '+lens+'<br>'+rect.join(', '),...shots.map(s=>s.nearPct.toFixed(2)+'%<br>'+s.sd.toFixed(2))])
      }).join('')
      paintNote+='<h3>亮色区域</h3><p>上行显示红通道达到 254 或 255 的占比，下行显示亮度标准差（0.2126 R + 0.7152 G + 0.0722 B）。两项均不直接计分。</p>'+
        '<div class="scroll"><table><thead><tr><th>样区</th><th>Classic</th><th>R74</th><th>R'+(n-1)+'</th><th>R'+n+'</th></tr></thead><tbody>'+tab+'</tbody></table></div>'
    }
    if(n>=77){
      const margin=read(join(dir,'source','margin')).results.find(r=>r.key===key)
      assert.equal(margin.capture,ground.capture)
      assert.deepEqual(margin.coverage,{...ground.omitted,flat:ground.checked.grass+ground.checked.sand})
      assert(margin.passes.every(p=>p.wrong===0&&p.control.rejected===2))
      audit.margin=margin
      const batches=margin.passes.map((p,i)=>line([i?'高清':'Classic',p.cells,p.triangles,p.splitRims,p.slopeCells,p.riverCuts,p.buried,p.wrong])).join('')
      paintNote+='<details open><summary>补查全图底板和边界分色</summary>'+
        '<p>逐格重建地面、岸壁和海底。按位置核对底色，单列完全被挡住的底板。对调同一格两个分区的颜色，两版均检出两处错色。此项不包括山体上层、地图之外的海框和着色后的颜色。</p>'+
        '<div class="scroll"><table><thead><tr><th>模式</th><th>格数</th><th>三角形</th><th>分色格</th><th>沙坡格</th><th>水面切割格</th><th>埋藏略过</th><th>异常</th></tr></thead><tbody>'+
        batches+'</tbody></table></div></details>'
      const shore=read(join(dir,'shore')).filter(x=>x.id.startsWith(key+'-'))
      assert.deepEqual(shore.map(x=>x.id),evidence.map(e=>key+'-'+e.view))
      for(const row of shore)assert.deepEqual(row.shots.slice(1).map(s=>s.sha),evidence[0].versions)
      audit.shore=shore
      const tab=shore.map(({id,all,region})=>line([id,all.rgb,all.strong,all.peak,
        region?region.name+' '+region.rgb+' / '+region.pixels:'—'])).join('')
      paintNote+='<details open><summary>同机位像素变化 · R'+(n-1)+' 与 R'+n+'</summary>'+
        '<p>逐像素比较 1280 × 720 原图。像素数用于检查变化范围，不直接计分。最后一列为指定区域内不同像素数与总数。</p>'+
        '<div class="scroll"><table><thead><tr><th>画面</th><th>RGB 有变化</th><th>通道差超过 6</th><th>最大差值</th><th>局部检查</th></tr></thead><tbody>'+
        tab+'</tbody></table></div></details>'
    }
    if(n>=78){
      const detail=read(join(dir,'blades'))
      const rows=detail.sets.flatMap(set=>set.rows.filter(r=>r.lens.startsWith(key+'-')).map(row=>{
        const {lens,layers,hq,classic}=row
        assert.equal(classic.changed+classic.alpha,0)
        assert.equal(layers['hq'+n].sha,inputs.sha)
        if(set.height===720)assert.equal(hq.changed,audit.shore.find(r=>r.id===lens).all.rgb)
        return {height:set.height,lens,near:[layers['hq'+(n-1)].near,layers['hq'+n].near],changed:hq.changed,
          added:hq.newNear,removed:hq.removedNear,peak:hq.peak}
      }))
      assert.equal(rows.length,2*evidence.length)
      audit.blades=rows
      paintNote+='<details><summary>两种分辨率的细边与近黑点</summary>'+
        '<p>近黑指三个通道都不超过 5。新增和消失按同坐标追踪，变化数也包含受光和水体。两种分辨率的 Classic 均与 R51 逐像素一致。</p>'+
        '<div class="scroll"><table><thead><tr><th>机位</th><th>高度</th><th>R'+(n-1)+' 近黑</th><th>R'+n+' 近黑</th><th>新增</th><th>消失</th><th>RGB 有变化</th></tr></thead><tbody>'+
        rows.map(r=>line([r.lens,r.height,...r.near,r.added,r.removed,r.changed])).join('')+'</tbody></table></div></details>'
    }
    if(n===77&&'HECBG'.includes(key)){
      const trial=read(join(dir,'offset','results')).find(r=>r.key===key)
      const [control,test]=trial.results
      assert.equal(control.sha,evidence[0].versions[0])
      assert.equal(test.hash,control.hash)
      assert.equal(test.changed,0)
      audit.trials=[trial]
      paintNote+='<details open><summary>独立试验 · 太阳阴影的九次采样</summary>'+
        '<p>R76 '+control.median.toFixed(1)+' 毫秒，固定偏移候选 '+test.median.toFixed(1)+' 毫秒，变化 '+
        test.pct.toFixed(2)+'%，较快 '+test.wins+'/8 次。中景 PNG 完全相同。候选提交 '+test.sha.slice(0,8)+
        '，独立计时不计入上表。</p></details>'
    }
    if(n===76&&'EBCG'.includes(key)){
      audit.trials=['fog','edge'].map(k=>read(join(dir,k,'results')).find(r=>r.key===key))
      const tab=audit.trials.map(({results:[control,test]})=>{
        assert.equal(control.sha,evidence[0].versions[0])
        return line([test.name==='fog'?'雾效深度复用':'采样边界简化',control.median.toFixed(1),test.median.toFixed(1),test.pct.toFixed(2)+'%',test.wins+'/8',test.changed])
      }).join('')
      paintNote+='<details><summary>独立性能试验</summary><p>分两批测试，每批单独采集 R75。两候选均未合入。</p><div class="scroll"><table><thead><tr><th>试验</th><th>R75 毫秒</th><th>候选毫秒</th><th>耗时变化</th><th>较快次数</th><th>差异像素</th></tr></thead><tbody>'+tab+'</tbody></table></div></details>'
    }
    if(n===76&&key==='I'){
      const fire=read(join(dir,'fire','results'))
      assert(fire.checks.complete&&fire.checks.frames===12)
      const tab=['hq','night'].flatMap(mode=>['grassNear','logFront','controlGrass'].map((region,i)=>{
        const row=fire.modes[mode].regions[region].full
        return line([mode==='hq'?'日间':'夜间',['近草','圆木前梁','远草'][i],...['75','76'].map(v=>row[v].temporal[0].madY.toFixed(2))])
      })).join('')
      paintNote+='<h3>固定近景投光</h3><p>第 0 秒到第 1 秒的逐像素亮度绝对差均值，按 0.299 R + 0.587 G + 0.114 B 计算。日间存在高光曲线影响，夜间为独立对照。</p>'+
        '<div class="scroll"><table><thead><tr><th>环境</th><th>样区</th><th>R75</th><th>R76</th></tr></thead><tbody>'+tab+'</tbody></table></div>'
    }
  }
  if(n===75){
    paintNote+='<p>到达通道上限的像素数（任一 RGB 分量等于 255）　'+data.map(({view,stats})=>
      view+'　'+stats.baselinePeak+' → '+stats.peak).join('　·　')+'。单通道到顶不等于全白，不以此计分。</p>'
    const dir=join(root,'trials75')
    const cost=read(join(dir,'timing','results')).find(r=>r.key===key)
    if(cost){
      audit.cost=cost
      assert.equal(cost.results[0].sha,evidence[0].versions[0])
      const labels={R74:'R74 对照',land:'陆地分支',vertex:'树顶点预计算'}
      paintNote+='<details><summary>独立性能试验 · 陆地和树木</summary><p>六种先后顺序各一次，均与同批 R74 比较。两项候选均未合入。</p>'+
        '<div class="scroll"><table><thead><tr><th>候选</th><th>中位毫秒</th><th>变化</th><th>较快次数</th><th>差异像素</th></tr></thead><tbody>'+
        cost.results.map(({name,median,wins,pct,changed},i)=>line([labels[name],median.toFixed(2),i?pct.toFixed(2)+'%':'—',i?wins+'/6':'—',changed])).join('')+
        '</tbody></table></div></details>'
    }
    const rows=read(join(stage,'catalog-audit','highlights-R75')).filter(r=>r.lens[0]===key)
    if(rows.length){
      const candidates=['sun','shared'].map(name=>read(join(dir,name,'clips')))
      const table=[]
      audit.highlights=[]
      for(const row of rows){
        const [classic,prior,current]=row.shots
        assert.deepEqual([prior.sha,current.sha],evidence[0].versions)
        const trials=candidates.map(list=>{
          const item=list.find(r=>r.label===row.label)
          assert.deepEqual([item.lens,item.rect,...item.shots.slice(0,2)],[row.lens,row.rect,classic,prior])
          return item.shots[2]
        })
        const shots=[classic,prior,...trials,current]
        audit.highlights.push({...row,shots})
        table.push(line([row.label+' · '+row.lens+'<br>['+row.rect.join(', ')+')',...shots.map(s=>s.redPct.toFixed(2)+'%<br>'+s.mean.toFixed(2)+' / '+s.sd.toFixed(2))]))
      }
      paintNote+='<h3>固定亮部样区</h3><p>第一行是红通道到顶比例，第二行是亮度均值及标准差。坐标为左、上、右、下，右和下不计入。亮度按编码值乘以 0.2126、0.7152、0.0722 后相加。独立评审沿用另一组权重。日照和统一压缩只用于对照。干沙区域由本轮复核新增。</p>'+
        '<div class="scroll"><table><thead><tr><th>区域</th><th>Classic</th><th>R74</th><th>日照</th><th>统一压缩</th><th>R75</th></tr></thead><tbody>'+
        table.join('')+'</tbody></table></div>'
    }
  }
  if(n===74&&'ABKCG'.includes(key)){
    const path=join(root,'trials74','draw',key+'-medium-hq')
    const trial=read(path+'-groups')
    assert.equal(trial.sha,evidence[0].versions[1])
    assert.equal(trial.rows.length,36)
    audit.drawGroups=trial
    const names={full:'全部绘制',land:'陆地',trees:'树木',otherModels:'其余存档模型',roads:'道路',contacts:'接触阴影'}
    paintNote+='<details><summary>独立诊断 · 逐组跳过绘制</summary><p>每种条件测 6 次。除首行外，每次只跳过一组。省略模型会改变后方像素的遮挡，差额不能相加，也不代表可实现的优化幅度。</p>'+
      '<div class="scroll"><table><thead><tr><th>跳过的内容</th><th>少绘制次数</th><th>中位毫秒</th><th>相对首行耗时变化</th></tr></thead><tbody>'+
      Object.entries(names).map(([group,label])=>{
        const rows=trial.rows.filter(r=>r.omit===group)
        assert.equal(rows.length,6)
        const t=trial.medians[group]
        return line([label,rows[0].skipped,t.toFixed(1),group==='full'?'—':(100*(t/trial.medians.full-1)).toFixed(1)+'%'])
      }).join('')+'</tbody></table></div></details>'
  }
  if(n===74&&'CG'.includes(key)){
    const labels={R73:'R73',near:'每批最近三棵',all:'全部可见树',light:'跳过零贡献运算'}
    audit.costTrials={}
    for(const [run,label] of [['depth','树冠深度预写'],['light','树冠受光分支']]){
      const {rows,revisions,names}=read(join(root,'trials74',run,'results'))
      const sample=rows.find(r=>r.key===key)
      assert.equal(revisions[0],evidence[0].versions[0])
      assert.deepEqual(sample.summary.map(s=>s.name),names)
      audit.costTrials[run]={...sample,revisions}
      const attempts=run==='depth'?6:8
      paintNote+='<details><summary>独立试验 · '+label+'</summary><p>本批逐版本轮换，各测 '+attempts+' 帧。每个版本与同批 R73 中景对比。方案均未启用。</p>'+
        '<div class="scroll"><table><thead><tr><th>方案</th><th>中位毫秒</th><th>耗时变化</th><th>更快次数</th><th>绘制次数</th><th>三角形</th><th>高清差异像素</th></tr></thead><tbody>'+
        sample.summary.map(({name,median,pct,faster,calls,triangles},i)=>line([labels[name],median.toFixed(1),
          i?pct.toFixed(2)+'%':'—',i?faster+'/'+attempts:'—',calls,triangles,sample.shots.hq[i].changed])).join('')+
        '</tbody></table></div></details>'
    }
  }
  if(n===74&&'EKJI'.includes(key)){
    const probe=read(join(stage,'catalog-audit','road-landings-R74')).find(x=>x.lens[0]===key)
    assert.deepEqual(probe.samples.slice(1).map(x=>x.sha),evidence[0].versions)
    audit.landing=probe
    const desc={E:'第 606、625、655 列中，G 减 R 大于 12 的像素数',
      K:'第 615 行第 947 至 949 列的 G 减 R',
      J:'第 638 行非绿色路面首尾位置',I:'第 569、614 行非绿色路面首尾位置'}
    paintNote+='<p>近景接缝复核 · '+desc[key]+'。'+probe.samples.map(sample=>{
      const values=sample.values.map(p=>p.rgb?p.rgb[1]-p.rgb[0]:p.x?p.count:p.first+'–'+p.last)
      return 'R'+sample.n+' '+sample.mode+'（'+values.join('，')+'）'
    }).join('、')+'。颜色阈值受光照影响，原路面范围另由俯视透明度和顶点数据核实。</p>'
  }
  if(n===71&&'CG'.includes(key)){
    const {experiments,rows}=read(join(root,'audit71-components','results'))
    const split=rows.find(row=>row.key===key)
    assert.deepEqual(experiments.map(e=>e.name),['control','shade','cloud','both'])
    assert.deepEqual(experiments.slice(0,2).map(e=>e.sha),evidence[0].versions)
    assert.equal(split.tests.length,2*data.length)
    const names=['R70','仅树冠','仅云影','两者同时']
    paintNote+='<details><summary>独立试验 · 树冠和云影的耗时</summary><p>四种方案轮换顺序，各测 8 帧。下表以同批 R70 为基线，与十二景首测分开。单位为毫秒，负变化更快。</p>'+
      '<div class="scroll"><table><thead><tr><th>方案</th><th>中位耗时</th><th>变化</th><th>更快次数</th><th>像素差异总数</th></tr></thead><tbody>'+
      names.map((name,i)=>line([name,split.medians[i].toFixed(1),i?split.changePct[i].toFixed(2)+'%':'—',i?split.wins[i]+'/8':'—',
        split.tests.reduce((s,f)=>s+f.metrics[i].changed,0)])).join('')+
      '</tbody></table></div><p>逐像素检查以上机位的 Classic 和高清静帧。只将树冠优化纳入 R71。</p></details>'
    audit.treeTrials={experiments,...split}
  }
  if(n===71){
    const motion=read(join(stage,'catalog-audit','tree-motion-R71')).results.find(r=>r.key===key)
    if(motion){
      assert.deepEqual(motion.versions.map(v=>v.sha),evidence[0].versions)
      assert.equal(motion.frames.length,8)
      audit.motion=motion
      paintNote+='<details><summary>转镜差异 · 编码前与解码后</summary><p>独立录制的机位、时刻和输出视频已与正式录制核对。以下分别统计 768 × 432 的无损帧和视频解码帧，坐标原点为左上角。高清中景静帧有 '+motion.still.pixels+' 个像素变化。</p>'+
        '<div class="scroll"><table><thead><tr><th>帧序号</th><th>编码前差异像素</th><th>最大通道差</th><th>峰值坐标</th><th>解码后差异像素</th><th>最大通道差</th></tr></thead><tbody>'+
        motion.frames.map(({i,raw,decoded})=>line([i+1,raw.pixels,raw.peak,raw.at?.join(', ')||'—',decoded.pixels,decoded.peak])).join('')+
        '</tbody></table></div></details>'
    }
  }
  if(n===72&&key==='C'){
    const {results}=read(join(stage,'catalog-audit','crown-trial-R72'))
    assert.deepEqual(results.slice(1).map(r=>r.sha),evidence[0].versions)
    audit.crown=results
    paintNote+='<p>玩家机位中央银杏，取横向 519 至 664、纵向 371 至 496 的无损像素。上下相邻灰度差至少 15 级的比例依次为 '+
      results.map(r=>'R'+r.label+' 的 '+r.regions.ginkgo.jumpPercent.toFixed(2)+'%').join('、')+'。叶片纹理也会产生跳变，需结合画面判读。</p>'
  }
  // Keep the independent verdict alongside a measure of actual frame changes.
  // A new reviewer can rate a pixel-identical frame differently.
  if(nativeSets){
    const fields=['medium','player','focus','side']
    const labels=['中景','玩家构图','近景','侧视']
    const comparison=evidence.map(({view})=>{
      const lens=key+'-'+view
      const stats=nativeSets.map(set=>{
        const {hq}=set.rows.find(r=>r.lens===lens)
        return {pixels:hq.pixels,changed:hq.changed,peak:hq.peak}
      })
      return {view,stats}
    })
    audit.nativeComparison=comparison
    const same=comparison.every(r=>r.stats.every(s=>s.changed===0))
    const caption=same?'两个分辨率的所有实拍机位都与上版相同。评分变化只表示本次独立评审的判断。':
      '本表统计相对 R'+prior+' 的高清原图变化。变化范围与画质提升幅度没有直接对应关系。'
    paintNote+='<div class="native"><p>'+caption+'</p><div class="scroll"><table><thead><tr><th>机位</th>'+
      nativeSets.map(set=>'<th>'+set.height+'p 变化像素</th><th>占比</th><th>最大通道差</th>').join('')+
      '</tr></thead><tbody>'+comparison.map(({view,stats})=>line([labels[fields.indexOf(view)]??view,
        ...stats.flatMap(({changed,pixels,peak})=>[changed.toLocaleString('zh-CN'),changed&&changed/pixels<.00001?'&lt;0.001%':(100*changed/pixels).toFixed(3)+'%',peak])])).join('')+
      '</tbody></table></div></div>'
  }
  const classicChanged=data.find(x=>x.view==='medium').classicPixels
  const matches=data.filter(x=>x.classicPixels!==undefined)
  if(matches.length)paintNote+='<p>本版 Classic 与 R51 Classic 的 RGB 差异像素数（每张 921600 像素）　'+
    matches.map(x=>x.view+' '+x.classicPixels).join(' · ')+'。</p>'
  const count=Object.values(counts).reduce((x,y)=>x+y)
  const previous=n>52?rating(read(join(stage,'judge'+(n-1),key)).scores):null
  let paired,alignment=''
  if(n===87||n===88){
    const {scores,note}=read(join(stage,'judge'+n+'/prior',key))
    const repeated=rating(scores)
    const identical=data.filter(({view})=>{
      const shot=id=>readFileSync(join(root,'audit'+id,key+'-'+view+'-hq.png'))
      return shot(prior).equals(shot(n))
    }).map(d=>d.view)
    assert.equal(typeof note,'string')
    paired={scores,note,repeated,identical}
    alignment='<p>R'+prior+' 历史评分 '+previous.toFixed(2)+'。本轮同一评审看两版，R'+prior+' 为 '+repeated.toFixed(2)+
      '，R'+n+' 为 '+score.toFixed(2)+'。两版有 '+identical.length+' / '+data.length+' 张高清静帧逐字节相同。'+esc(note)+'</p>'
  }
  list.push({key,name,count,score,previous,classicChanged,audit,perf,data,...review,paired})
  rows+=line(['<a href="#'+key+'">'+key+' · '+name+'</a>',count,previous?.toFixed(2)??'—',...(paired?[paired.repeated.toFixed(2)]:[]),'<b>'+score.toFixed(2)+'</b>',perf?.classic?.median.toFixed(1)??'—',perf?perf.a.toFixed(1):'—',perf?perf.b.toFixed(1):'—',perf?(perf.delta>0?'+':'')+perf.delta.toFixed(1)+'%':'—',data[0].calls.join(' → '),data[0].triangles.join(' → ')])
  const thumb=await sharp(board+'.png').jpeg({quality:91,chromaSubsampling:'4:4:4'}).toBuffer()
  const shot=join(root,'audit'+n,key+'-medium-hq')
  const clip=readFileSync(shot+'.mp4').toString('base64')
  const track=read(shot+'-video')
  assert.equal(track.frames.length,8)
  const video=(src,label)=>'<div><b>'+label+'</b><video aria-label="'+label+'" controls muted playsinline preload="none" src="data:video/mp4;base64,'+src+'"></video></div>'
  let movies=video(clip,'R'+n)
  if(n>=81){
    const previousShot=join(root,'audit'+prior,key+'-medium-hq')
    const earlier=read(previousShot+'-video')
    for(const field of ['map','view','mode','width','height','fps','seconds','sweep','frames'])assert.deepEqual(track[field],earlier[field],key+' movie '+field)
    assert.equal(track.fps,4)
    const older=readFileSync(previousShot+'.mp4').toString('base64')
    list.at(-1).movieHashes=[older,clip].map(src=>createHash('sha256').update(src,'base64').digest('hex'))
    movies='<div class="compare"><div class="movies">'+video(older,'R'+prior+' 高清')+video(clip,'R'+n+' 高清')+'</div>'+
      '<label>两版逐帧对照 <input type="range" min="0" max="7" value="0" step="1" aria-label="'+name+'两版转镜帧"><output>1 / 8</output></label></div>'
  }
  const parts=review.scores.map((v,i)=>'<div>'+dims[i]+'<small> × '+weights[i]+'</small><strong>'+(v===null?'—':v.toFixed(1))+'</strong></div>').join('')
  cards+='<section id="'+key+'"><a class="back" href="#top">回到总表 ↑</a><h2>'+key+'　'+name+'　'+score.toFixed(2)+'</h2>'+
    alignment+'<div class="strip">'+parts+'</div><figure><img loading="lazy" alt="'+name+'多机位对比，可点击放大" src="data:image/jpeg;base64,'+thumb.toString('base64')+'"></figure>'+
    '<p>点击图片切换原尺寸。转镜为确定时钟下采集的 8 帧，不能反映实时帧率。</p>'+
    paintNote+inventory+(n>=81?movies:'')+'<div class="body"><div>'+(n>=81?'':movies)+
    (perf?'<p>完整档同步读回（毫秒）<br>Classic　'+perf.classic.times.map(t=>t.toFixed(1)).join(' · ')+
    '<br>R'+prior+'　'+perf.previousTimes.map(t=>t.toFixed(1)).join(' · ')+
    '<br>R'+n+'　'+perf.times.map(t=>t.toFixed(1)).join(' · ')+'<br>平均 '+perf.fps.toFixed(3)+' FPS　P95 / P99　'+perf.p95.toFixed(1)+' / '+perf.p99.toFixed(1)+' 毫秒<br>与上版同轮对照，'+perf.wins+' 次更快</p>':'')+
    repeat+'<h3>优先调整</h3><ul>'+review.priorities.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul></div><ul>'+review.observations.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul></div></section>'
}
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PetitMaker · R${n} 原资产复核</title><style>
*{box-sizing:border-box}html{background:#e8efeb;color:#18332d;font-family:system-ui,"Noto Sans CJK SC",sans-serif}body{max-width:1720px;margin:auto;padding:2.8vw}table{width:100%;border-collapse:collapse;background:#fff}td,th{text-align:right;padding:10px 14px;border-bottom:1px solid #d8e3df;white-space:nowrap}th,figure{background:#102723;color:#fff}td:first-child,th:first-child{text-align:left}a{color:#097462;text-decoration:none}p,li{line-height:1.65}li{margin-bottom:7px}section{margin:48px auto;padding:2vw;background:#fff}h1,h2{letter-spacing:.02em}h3{font-weight:600}.back{float:right}figure,.scroll{overflow:auto;margin:0}img,video{display:block;width:100%}img{cursor:zoom-in}img.zoom{width:auto;max-width:none;cursor:zoom-out}.strip{display:flex;gap:16px;flex-wrap:wrap;margin:18px auto}.strip div{flex:1;white-space:nowrap}small{color:#597369}strong{display:block;font-size:1.45rem}.body{display:grid;grid-template-columns:39% auto;gap:2vw}.body>ul{margin-top:0}details{padding:14px;background:#f3f7f4;margin:14px 0 24px}summary{cursor:pointer;color:#17624b}video{background:#122c27;aspect-ratio:16/9}@media(max-width:820px){.body{display:block}section{padding:16px}h1{font-size:1.6rem}.strip div{flex:1 1 27%;font-size:.77rem}}
.compare{margin:20px auto;background:#102723;color:white;padding:16px}.movies{display:grid;grid-template-columns:1fr 1fr;gap:12px}.compare label{display:flex;align-items:center;gap:8px;margin-top:14px}.compare input{flex:1;accent-color:#b2e5ac}.compare output{min-width:45px}.movies b{display:block;margin-bottom:6px}@media(max-width:700px){.movies{grid-template-columns:1fr}}
</style><main id="top"><small>PETITMAKER　/　R${n}　·　资产一致性复核</small><h1>原版、玩家实机与高清预览</h1>
<p>已复评 ${list.length} 景，${list.filter(d=>d.score>=95).length} 景达到 95 分。九项独立目测评分按项目权重汇总，缺测项不计入分母。评分反映本轮内部判断。玩家图来自其他存档，仅供构图、光影和细节参考。后三列来自相同地图、相机矩阵、投影、时钟与分辨率。</p>
<p>完整档 · 1280 × 720 · Chromium / SwiftShader 软件渲染。耗时单位为毫秒。${process.env.PRELIMINARY?'独占计时尚未完成。':'每版预热后轮换顺序，同步读回'+list[0].perf.times.length+'次中景，表内取中位数。高清交替结束后，同机位切回 Classic 再预热和计时。样本较少，P95 与 P99 均为最大样本，无法推断硬件 GPU 帧率。'}</p>
<div class="scroll"><table><thead><tr>${['场景','存档对象',...(n>=87?['R'+prior+' 历史','R'+prior+' 同评审']:['上轮分数']),'本轮分数','Classic 耗时','R'+prior+' 耗时','R'+n+' 耗时','耗时变化','绘制调用','三角形'].map(t=>'<th>'+t+'</th>').join('')}</tr></thead><tbody>${rows}</tbody></table></div>
${terrainNote}${bankNote}${cards}</main><script>document.addEventListener('click',e=>{if(e.target.tagName==='IMG')e.target.classList.toggle('zoom')})
for(const pair of document.querySelectorAll('.compare')){
  const slider=pair.querySelector('input')
  slider.addEventListener('input',()=>{
    const frame=slider.valueAsNumber
    pair.querySelector('output').textContent=(frame+1)+' / 8'
    for(const clip of pair.querySelectorAll('video')){
      clip.pause()
      // Seek inside the selected sample so rounding at a boundary
      // cannot show a neighbouring frame on one of the two players.
      const seek=()=>{clip.currentTime=(slider.valueAsNumber+.5)/4}
      if(clip.readyState)seek()
      else{
        clip.addEventListener('loadedmetadata',seek,{once:true})
        if(clip.preload==='none'){clip.preload='auto';clip.load()}
      }
    }
  })
}
</script></html>`
const target=join(stage,'PetitMaker-R'+n+(process.env.PRELIMINARY?'-progress':'-review'))
writeFileSync(target+'.json',JSON.stringify({weights,dims,terrain,banks,optics,list},null,2))
writeFileSync(target+'.html',html)
console.table(list.map(({key,name,score,classicChanged,perf})=>({key,name,score,classicChanged,ms:perf?.b})))
