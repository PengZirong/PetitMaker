import {chromium} from 'playwright'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const [file,expected='2']=process.argv.slice(2)
assert(file&&['1','2'].includes(expected))
const html=readFileSync(file)
const server=createServer((req,res)=>{
  if(req.url!=='/')return res.writeHead(404).end()
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
  res.end(html)
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const origin='http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium'})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('request',r=>{if(!r.url().startsWith(origin))errors.push(r.url())})
  const initial=process.env.RELEASE_ONLY==='1'?'release':'trial'
  await page.goto(origin+'#'+initial+'-G-bytes')
  const selected=group=>page.locator('#'+group+' button[aria-pressed="true"]').getAttribute('data-value')
  assert.equal(await selected('scene'),'G')
  assert.equal(await selected('unit'),'bytes')
  assert.equal(await selected('mode'),initial)
  assert.equal(await page.locator('#mode button').count(),Number(expected))
  assert.equal(await page.locator('#unit button').count(),3)
  assert.equal(await page.locator('#scene button').count(),12)
  assert.match(await page.locator('#name').textContent(),/果园步道/)
  await page.locator('#next').click()
  assert.equal(await selected('scene'),'H')
  await page.locator('#previous').click()
  assert.equal(await selected('scene'),'G')
  await page.locator('#scene button[data-value="G"]').press('ArrowLeft')
  assert.equal(await selected('scene'),'F')
  for(const [width,height] of [[1376,884],[390,820]]){
    await page.setViewportSize({width,height})
    if(expected==='2')await page.locator('#mode button[data-value="release"]').click()
    for(const id of ['A','C','F','G','J','L']){
      await page.locator('#scene button[data-value="'+id+'"]').click()
      for(const unit of await page.locator('#unit button').all()){
        await unit.click()
        assert.equal(await selected('scene'),id)
        assert.equal(await selected('unit'),await unit.getAttribute('data-value'))
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        assert((await page.locator('#chart').innerText()).length>10)
      }
    }
    await page.locator('#scene button[data-value="G"]').click()
    await page.locator('#unit button[data-value="bytes"]').click()
    if(process.env.PAGE_PREVIEW){
      await page.evaluate(()=>window.scrollTo(0,0))
      await page.screenshot({path:process.env.PAGE_PREVIEW+'-'+width+'.png',fullPage:true})
    }
  }
  assert.deepEqual(errors,[])
  console.log('verified',file,expected,'batches, desktop and mobile')
}finally{server.close();await browser.close()}
