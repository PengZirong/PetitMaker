import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {createServer} from 'node:http'
import {createReadStream,existsSync} from 'node:fs'

const n=Number(process.argv[2])
assert(Number.isInteger(n)&&n>=74)
const file=resolve('artifacts/PetitMaker-R'+n+'-HD.html')
assert(existsSync(file))
const server=createServer((req,res)=>{
  if(req.url!=='/'){res.writeHead(404);res.end();return}
  res.writeHead(200,{'content-type':'text/html; charset=utf-8'})
  createReadStream(file).pipe(res)
})
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium'})
try {
  await new Promise(done=>server.listen(0,'127.0.0.1',done))
  const page=await browser.newPage({viewport:{width:1440,height:1040}})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.goto('http://127.0.0.1:'+server.address().port+'/',{timeout:90000})
  await page.locator('#slide').waitFor()
  const checks=await page.evaluate(async()=>{
    const el=id=>document.getElementById(id)
    const buttons=id=>Array.from(el(id).querySelectorAll('button'))
    let count=0
    for(let i=0;i<12;i++){
      buttons('scenes')[i].click()
      for(let j=0;j<(i<4?2:3);j++){
        buttons('views')[j].click()
        const pictures=Array.from(el('thumbs').querySelectorAll('img'))
        if(pictures.length!==4)throw Error('source count')
        await Promise.all(pictures.map(pic=>pic.decode()))
        if(!pictures.slice(1).every(f=>f.naturalWidth===1920&&f.naturalHeight===1080))throw Error('resolution')
        for(const k of [0,1]){
          el('prior').value=String(k)
          el('prior').dispatchEvent(new Event('change'))
          const lhs=el('front'),rhs=el('back')
          await Promise.all([lhs.decode(),rhs.decode()])
          if(lhs.src!==pictures[k+1].src||rhs.src!==pictures[3].src)throw Error('wrong comparison')
          count++
        }
      }
    }
    buttons('scenes')[4].click()
    buttons('views')[1].click()
    el('slide').value=34
    el('slide').dispatchEvent(new Event('input'))
    if(el('screen').style.getPropertyValue('--pos')!=='34%')throw Error('slider')
    el('reset').click()
    if(el('slide').value!=='50')throw Error('reset')
    el('zoom').click()
    if(el('screen').offsetWidth!==1920)throw Error('zoom')
    el('zoom').click()
    el('thumbs').querySelector('img').click()
    if(!el('full').open)throw Error('detail dialog')
    el('full').close()
    return count
  })
  assert.equal(checks,64)
  await page.screenshot({path:file.replace('.html','-preview.png'),fullPage:true})
  await page.setViewportSize({width:390,height:840})
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert.deepEqual(errors,[])
  console.log('HD pairs verified',checks,'slider, source, reset, zoom, detail view, mobile layout OK')
} finally {server.close();await browser.close()}
