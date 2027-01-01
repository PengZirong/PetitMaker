// Portable visual review. The pixel verifier only reads lossless capture files.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'

const [root,report,dir='artifacts']=process.argv.slice(2)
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
const output=join(dir,'visual-regression','audit-board93')
mkdirSync(output,{recursive:true})
function samples(tag,trial){
  return [trial.classic.times,...trial.series].map((times,index)=>({
    name:tag+' · '+['Classic','R92','R93'][index],times
  }))
}
for(const k of 'ABCDEFGHIJKL'){
  const main=read('audit-board93/'+k)
  const row={key:k,name:main.name,score:data.scores[k],pair:data.paired.results[k],
    reverse:data.reverse.results[k],views:[],cost:samples('首测',read('audit-pairs93/'+k))}
  if(row.reverse)row.cost.push(...samples('换序',read('audit-pairs93-reverse/'+k)))
  const ratings=read('ratings/'+k)
  row.review=(order[k][0]===92?['X','Y']:['Y','X']).map(id=>ratings[id])
  for(const lens of ('CG'.includes(k)?[false,true]:[false])){
    const prefix=lens?'trials93/probes/lens/':''
    const board=lens?prefix+'boards/'+k:'audit-board93/'+k
    await sharp(join(root,board+'.png')).webp({quality:96,effort:5}).toFile(join(output,k+(lens?'-path':'')+'.webp'))
    for(const {view,ref} of read(board).evidence){
      const file=(n,mode)=>(lens?prefix:'audit')+n+'/'+k+'-'+view+'-'+mode
      const source=ref.length===1?'players/':'extra-refs/'
      const paths=[source+ref,file(51,'classic'),file(92,'hq'),file(93,'hq')]
      row.views.push({view,ref,images:await Promise.all(paths.map(image))})
    }
  }
  scenes.push(row)
}
const fields=JSON.stringify({scenes,images}).replaceAll('<','\\u003c')
const template=readFileSync(new URL('./review93.html',import.meta.url),'utf8')
writeFileSync(join(dir,'PetitMaker-R93-review.html'),template.replace('/*DATA*/',()=>fields))
