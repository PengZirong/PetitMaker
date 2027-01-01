// Portable visual review. The pixel verifier only reads lossless capture files.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'

// The two trail review commands keep the original R95 positional arguments.
export function trailArgs(args){
  const option=args[0]?.startsWith('--round=')?args[0]:null
  if(option&&!/^--round=9[5-9]$/.test(option))throw Error('Expected --round=95, --round=96, --round=97, --round=98 or --round=99')
  return {round:option?Number(option.slice(8)):95,paths:option?args.slice(1):args}
}

export async function renderReview(round,[root,report,dir='artifacts']){
  if(![93,94,95,96,97,98,99].includes(round))throw Error('Unsupported review')
  const walking=round>=94,previous=round-1,trail=round>=95
  const templateRound=trail?95:round
  const {extra,suffix}={
    93:{extra:'CG',suffix:'-path'},
    94:{extra:'BEJ',suffix:'-photo'},
    95:{extra:'CDGK',suffix:'-trail'},
  }[templateRound]
  const data=JSON.parse(readFileSync(report))
  const read=path=>JSON.parse(readFileSync(join(root,path+'.json')))
  const order=read('order'), scenes=[],images={}
  const image=async path=>{
    if(!images[path]){
      const b=await sharp(join(root,path+'.png')).resize(960,540,{fit:'inside',withoutEnlargement:true})
        .webp({quality:90,effort:4}).toBuffer()
      images[path]='data:image/webp;base64,'+b.toString('base64')
    }
    return path
  }
  const output=join(dir,'visual-regression','audit-board'+round)
  mkdirSync(output,{recursive:true})
  function samples(tag,trial){
    if(trail&&(trial.rounds[0]!==previous||trial.rounds[1]!==round)){
      throw Error(trial.key+' unexpected timing rounds')
    }
    return [trial.classic.times,...trial.series].map((times,index)=>({
      name:tag+' · '+['Classic','R'+previous,'R'+round][index],times
    }))
  }
  // Use uncompressed evidence for every map. Pool each 2x2 area with max
  // before encoding the overlay, so a changed edge is never averaged away.
  async function difference(before,after,proof){
    const [x,y]=await Promise.all([before,after].map(key=>sharp(join(root,key+'.png')).removeAlpha().raw().toBuffer()))
    const width=640,height=360
    if(x.length!==y.length||x.length!==width*height*12)throw Error(after+' dimensions')
    const pixels=Buffer.alloc(width*height*3)
    let changed=0,large=0,peak=0
    for(let row=0;row<height;row++)for(let col=0;col<width;col++){
      let max=0,base=0
      for(const skip of [0,3,3840,3843]){
        const p=(row*2560+2*col)*3+skip
        const d=Math.max(...[0,1,2].map(j=>Math.abs(x[p+j]-y[p+j])))
        changed+=Number(d>0)
        large+=Number(d>=8)
        max=Math.max(max,d)
        base+=x[p+1]
      }
      peak=Math.max(peak,max)
      const c=10+(base>>4)
      pixels.set(max>=8?[255,197,71]:max?[32,169,161]:[c,c+6,c+7],(row*width+col)*3)
    }
    if(!proof||changed!==proof.changed||large!==proof.large||peak!==proof.peak)throw Error(after+' stats mismatch')
    const out=await sharp(pixels,{raw:{width,height,channels:3}}).webp({lossless:true}).toBuffer()
    return {changed,large,peak,url:'data:image/webp;base64,'+out.toString('base64')}
  }
  for(const k of 'ABCDEFGHIJKL'){
    const main=read('audit-board'+round+'/'+k)
    const row={key:k,name:main.name,score:data.scores[k],pair:data.paired.results[k],
      reverse:data.reverse.results[k]??data.followup?.results[k],views:[],cost:samples('首测',read('audit-pairs'+round+'/'+k))}
    if(row.reverse)row.cost.push(...samples(data.followup?.results[k]?'追加换序':'换序',read('audit-pairs'+round+'-reverse/'+k)))
    const ratings=read('ratings/'+k)
    row.review=(order[k][0]===previous?['X','Y']:['Y','X']).map(id=>ratings[id])
    for(const lens of (extra.includes(k)?[false,true]:[false])){
      const prefix=lens?'trials'+round+'/probes/lens/':''
      const board=lens?prefix+'boards/'+k:'audit-board'+round+'/'+k
      const {evidence}=read(board)
      if(trail&&lens&&(evidence.length!==1||!/^trail95-.+$/.test(evidence[0].view))){
        throw Error(board+' must contain one trail95 view')
      }
      await sharp(join(root,board+'.png')).webp({quality:96,effort:5}).toFile(join(output,k+(lens?suffix:'')+'.webp'))
      for(const {view,ref} of evidence){
        const file=(n,mode)=>(lens?prefix:'audit')+n+'/'+k+'-'+view+'-'+mode
        const source=ref.length===1?'players/':'extra-refs/'
        const paths=[source+ref,file(51,'classic'),file(previous,'hq'),file(round,'hq')]
        const frame={view,ref,images:await Promise.all(paths.map(image))}
        if(walking)frame.diff=await difference(paths[2],paths[3],lens?data.walk[k].pixels:data.frames[k+'-'+view])
        row.views.push(frame)
      }
    }
    scenes.push(row)
  }
  const fields=JSON.stringify({scenes,images:Object.fromEntries(Object.keys(images).sort().map(key=>[key,images[key]]))}).replaceAll('<','\\u003c')
  let template=readFileSync(new URL('./review'+templateRound+'.html',import.meta.url),'utf8')
  if(trail){
    const pairs=scenes[0].cost[1].times.length
    if(!pairs||scenes.some(s=>s.cost[1].times.length!==pairs||s.cost[2].times.length!==pairs)){
      throw Error('Inconsistent timing pair count')
    }
    template=template.replaceAll('{{previous}}','R'+previous).replaceAll('{{current}}','R'+round)
      .replaceAll('{{pairs}}',String(pairs)).replaceAll('{{samples}}',pairs===8?'八':String(pairs))
  }
  writeFileSync(join(dir,'PetitMaker-R'+round+'-review.html'),template.replace('/*DATA*/',()=>fields))
}
