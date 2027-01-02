// Join untouched frame pixels. Never align, warp, repaint or silently resize mismatched inputs.
import sharp from 'sharp'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { basename } from 'node:path'
const [out,...files]=process.argv.slice(2)
assert(files.length>=2,'compare.mjs output.png source1.png source2.png [...]')
const meta=files.map(file=>JSON.parse(readFileSync(file.replace(/\.png$/,'.json'),'utf8')))
const {width,height}=meta[0]
const columns=files.length===4?2:files.length
const reports=[]
for(const [i,file] of files.entries()){
 const info=meta[i]
 for(const key of ['map','width','height','time','matrix','projection'])assert.deepEqual(info[key],meta[0][key],key+' differs: '+file)
 const {data,info:shape}=await sharp(file).removeAlpha().raw().toBuffer({resolveWithObject:true})
 assert.equal(shape.width,width)
 assert.equal(shape.height,height)
 const hist=Array(256).fill(0)
 let sum=0,squared=0,saturation=0,edges=0,contrast=0
 const prev=new Float32Array(width)
 for(let p=0;p<width*height;p++){
   const r=data[3*p],g=data[3*p+1],b=data[3*p+2]
   const y=.2126*r+.7152*g+.0722*b
   sum+=y
   squared+=y*y
   hist[Math.round(y)]++
   const hi=Math.max(r,g,b)
   saturation+=hi?(hi-Math.min(r,g,b))/hi:0
   const x=p%width
   if(p>=width && x){
     const delta=Math.hypot(y-prev[x],y-prev[x-1])
     if(delta>20)edges++
     contrast+=delta
   }
   prev[x]=y
 }
 const n=width*height
 reports.push({source:basename(file),...info,mean:sum/n,sd:Math.sqrt(squared/n-(sum/n)**2),saturation:saturation/n,
   edgeFraction:edges/n,meanGradient:contrast/n,hist})
}
await sharp({create:{width:width*columns,height:height*Math.ceil(files.length/columns),channels:3,background:'white'}})
 .composite(files.map((input,i)=>({input,left:(i%columns)*width,top:Math.floor(i/columns)*height}))).png().toFile(out)
writeFileSync(out+'.json',JSON.stringify(reports,null,2))
