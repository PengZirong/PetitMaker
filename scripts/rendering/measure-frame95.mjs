// Descriptors for the uncompressed same-camera material. These are NOT
// segmentation masks, perceptual similarity scores or inputs to the jury.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import sharp from 'sharp'

function describe(rgb,width,height){
  const total=width*height
  assert.equal(rgb.length,3*total)
  const bins=()=>Array(16).fill(0)
  const histogram={red:bins(),green:bins(),blue:bins(),luma:bins(),saturation:bins()}
  const y=new Float32Array(total)
  let light=0,saturation=0,edges=0,contrast=0,detail=0,green=0
  for(let i=0;i<total;i++){
    const r=rgb[3*i],g=rgb[3*i+1],b=rgb[3*i+2]
    const hi=Math.max(r,g,b)
    const s=hi?(hi-Math.min(r,g,b))/hi:0
    const l=(2126*r+7152*g+722*b)/10000
    histogram.red[r>>4]++
    histogram.green[g>>4]++
    histogram.blue[b>>4]++
    histogram.luma[l>>4]++
    histogram.saturation[Math.min(15,Math.floor(s*16))]++
    y[i]=l
    light+=l
    saturation+=s
    if(g>r+8&&g>b+8)green++
  }
  for(let row=1;row<height-1;row++)for(let col=1;col<width-1;col++){
    const i=row*width+col
    const dx=y[i+1]-y[i-1],dy=y[i+width]-y[i-width]
    if(dx*dx+dy*dy>=24*24)edges++
    contrast+=Math.abs(dx)+Math.abs(dy)
    detail+=Math.abs(y[i]-.25*(y[i-1]+y[i+1]+y[i-width]+y[i+width]))
  }
  const count=(width-2)*(height-2)
  return {width,height,histogram,meanLuma:light/total,meanSaturation:saturation/total,
    greenFraction:green/total,edgeFraction:edges/count,localContrast:contrast/(2*count),highFrequency:detail/count}
}

export async function measure95(root,frames,walk,round=95){
  const output={}
  async function measure(id,stem){
    const row={}
    for(const n of [51,round-1,round]){
      const path=join(root,stem(n),id+'-'+(n===51?'classic':'hq')+'.png')
      const {data,info}=await sharp(path).removeAlpha().raw().toBuffer({resolveWithObject:true})
      assert.deepEqual([info.width,info.height,info.channels],[1280,720,3])
      row[n]=describe(data,info.width,info.height)
    }
    output[id]=row
  }
  for(const id of Object.keys(frames))await measure(id,n=>'audit'+n)
  for(const k of Object.keys(walk))await measure(k+'-trail95-trail',n=>'trials'+round+'/probes/lens/'+n)
  assert.equal(Object.keys(output).length,36)
  return output
}
