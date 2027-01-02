import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {createReadStream,existsSync} from 'node:fs'
const end=Number(process.argv[2]||60)
assert(Number.isInteger(end)&&end>=52)
const path=(process.env.ARTIFACTS||'artifacts')+'/PetitMaker-R51-R'+end+'.html'
assert(existsSync(path),path)
const local=createServer((req,res)=>{res.writeHead(200,{'content-type':'text/html; charset=utf-8'}); createReadStream(path).pipe(res)})
await new Promise(done=>local.listen(0,'127.0.0.1',done))
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium'})
const errors=[]
try {
 const page=await browser.newPage({viewport:{width:1400,height:1000}})
 page.on('pageerror',e=>errors.push(String(e)))
 await page.goto('http://127.0.0.1:'+local.address().port+'/')
 await page.waitForSelector('#grid img',{timeout:15000})
 await page.screenshot({path:path.replace('.html','-preview.png')})
 const checks=await page.evaluate(async end=>{
  const buttons=id=>[...document.querySelectorAll('#'+id+' button')]
  let total=0
  for(let k=0;k<12;k++){
   buttons('tabs')[k].click()
   const n='ABCD'.includes('ABCDEFGHIJKL'[k])?2:3
   for(let i=0;i<n;i++){
    const select=document.querySelector('#angle')
    select.value=i;select.dispatchEvent(new Event('change'))
    for(let j=0;j<end-51;j++){
     buttons('versions')[j].click()
     const imgs=[...document.images]
     const decode=(img)=>img.decode()
     await Promise.all(imgs.map(decode))
     const shot=scenes[k].shots[i]
     if(imgs.length!==4||imgs.some((img,t)=>img.src!==(j+52===67&&t===2?shot.fixed:shot.files[[0,1,j+2,j+3][t]])||img.naturalWidth!==800))throw Error('Invalid image')
     if(document.querySelectorAll('#reasons details').length!==9||document.querySelectorAll('tr.on').length!==1||!document.querySelector('tr.on').textContent.startsWith('R'+(j+52)))throw Error('Invalid metrics')
     if(j+52===66){
      for(const [mode,expected] of [[1,shot.direct],[2,shot.fixed],[0,shot.files[j+3]]]){
       buttons('modes')[mode].click()
       const img=document.images[3]
       await img.decode()
       if(img.src!==expected||img.naturalWidth!==800||!document.querySelector('#change').textContent.includes('RGB'))throw Error('Invalid mode comparison')
      }
     }
     total++
    }
   }
  }
  return total
 },end)
 assert.equal(checks,32*(end-51))
 await page.setViewportSize({width:390,height:850})
 assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
 assert.deepEqual(errors,[])
 console.log(checks, 'scenes × views × rounds verified, mobile width OK')
}finally{await browser.close();local.close()}
