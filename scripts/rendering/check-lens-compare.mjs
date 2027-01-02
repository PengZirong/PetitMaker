// From the checkout: node scripts/rendering/check-lens-compare.mjs DEST.html [103]
// PAGE_PREVIEW=path/prefix optionally records desktop and mobile previews.
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'

const [file,n='103']=process.argv.slice(2)
assert(file && ['102','103','104','105','106','107','108','109','110','111','112','113','114','115'].includes(n))
assert(statSync(file).size<=15*1024*1024)
const {chromium}=createRequire(resolve('package.json'))('playwright')
const html=readFileSync(file,'utf8')
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium'})
try{
  for(const [width,height,mobile] of [[1376,884,false],[390,844,true]]){
    const context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,offline:true})
    const page=await context.newPage()
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    page.on('request',r=>{if(!r.url().startsWith('data:'))errors.push(r.url().slice(0,100))})
    page.setDefaultTimeout(12000)
    const stage=page.locator('#stage')
    const split=async()=>Number(await stage.getAttribute('aria-valuenow'))
    const selected=id=>page.locator('#'+id+' button[aria-pressed=true]').getAttribute('value')
    const fit=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page overflow')
    const ready=()=>page.locator('#pair[aria-busy=false]').waitFor()
    async function choose(id,value){
      const button=page.locator('#'+id+' button[value="'+value+'"]')
      if(mobile)await button.tap()
      else await button.click()
      await ready()
      assert.equal(await selected(id),String(value))
    }
    // Rebuild the selected rectangle directly from the full images, then
    // compare every displayed RGBA value, including nearest-neighbour zoom.
    async function pixels(zoom,changed){
      const result=await page.evaluate(zoom=>{
        const el=id=>document.getElementById(id)
        const [x,y,w,h]=el('coords').textContent.match(/\d+/g).map(Number)
        const a=el('cropA'),b=el('cropB')
        const values=[]
        for(const [crop,src] of [[a,el('left')],[b,el('right')]]){
          if(!src.src.startsWith('data:image/webp;base64,')||!src.naturalWidth)throw Error('Missing embedded frame')
          if(crop.width!==w*zoom||crop.height!==h*zoom||crop.clientWidth!==crop.width||crop.clientHeight!==crop.height)
            throw Error('Unexpected crop scale')
          const expected=document.createElement('canvas')
          expected.width=w
          expected.height=h
          const ctx=expected.getContext('2d')
          ctx.drawImage(src,-x,-y)
          const source=ctx.getImageData(0,0,w,h).data
          const actual=crop.getContext('2d').getImageData(0,0,crop.width,crop.height).data
          for(let row=0;row<crop.height;row++)for(let col=0;col<crop.width;col++){
            const from=4*(Math.floor(row/zoom)*w+Math.floor(col/zoom)),to=4*(row*crop.width+col)
            for(let i=0;i<4;i++)if(source[from+i]!==actual[to+i])throw Error('Crop pixel mismatch')
          }
          values.push(actual)
        }
        return values[0].some((v,i)=>v!==values[1][i])
      },zoom)
      if(changed!==undefined)assert.equal(result,changed,'expected visible pixel difference')
    }
    await page.setContent(html)
    await ready()
    await fit()
    assert.equal(await selected('scene'),'B')
    assert.equal(await selected('mode'),'hq')
    assert.equal(await selected('spots'),'1')
    assert.equal(await selected('zoom'),'1')
    assert.equal(await split(),42)
    assert.equal(await page.locator('#aLabel').innerText(),'R'+(n-1)+' 高清')
    assert.equal(await page.locator('#bLabel').innerText(),'R'+n+' 高清')
    await pixels(1,n!=='102'&&n!=='106'&&n!=='107'&&n!=='108'&&n!=='109'&&n!=='110'&&n!=='111'&&n!=='112'&&n!=='113'&&n!=='114'&&n!=='115')
    const bottom=await page.locator('#cropB').boundingBox()
    assert(bottom.y+bottom.height<=height,'Both landing crops should be visible on entry')
    if(process.env.PAGE_PREVIEW)
      await page.screenshot({path:process.env.PAGE_PREVIEW+'-'+width+'.png',fullPage:true})
    await stage.scrollIntoViewIfNeeded()
    const rect=await stage.boundingBox()
    const point=t=>({x:Math.round(rect.x+t*rect.width),y:Math.round(rect.y+.61*rect.height)})
    if(mobile){
      const session=await context.newCDPSession(page)
      const send=(type,t)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:t?[point(t)]:[]})
      await send('touchStart',.42)
      for(const t of [.51,.61,.73])await send('touchMove',t)
      await send('touchEnd')
      await session.detach()
    }else{
      const p=point(.42),q=point(.73)
      await page.mouse.move(p.x,p.y)
      await page.mouse.down()
      await page.mouse.move(q.x,q.y,{steps:5})
      await page.mouse.up()
    }
    assert(Math.abs(await split()-73)<=1,'drag did not move the divider')
    const value=await split()
    await stage.press('ArrowLeft')
    assert.equal(await split(),value-1)
    await stage.press('Shift+ArrowRight')
    assert.equal(await split(),value+9)
    await stage.press('Home')
    assert.equal(await split(),0)
    await stage.press('Space')
    assert.equal(await split(),100)
    assert(await page.locator('#line').isHidden())
    await stage.press('Enter')
    assert.equal(await split(),42)
    await choose('show','left')
    assert.equal(await split(),100)
    await choose('show','right')
    assert.equal(await split(),0)
    await choose('show','both')
    assert.equal(await split(),42)
    const position={x:rect.width*.8,y:rect.height*.72}
    if(mobile)await stage.tap({position})
    else await stage.click({position})
    assert.equal(await page.locator('#spots button[aria-pressed=true]').count(),0)
    await pixels(1)
    await choose('spots',0)
    await choose('zoom',2)
    await pixels(2,n!=='102'&&n!=='106'&&n!=='107'&&n!=='108'&&n!=='109'&&n!=='110'&&n!=='111'&&n!=='112'&&n!=='113'&&n!=='114'&&n!=='115')
    await choose('spots',2)
    await choose('zoom',3)
    await pixels(3,n!=='102'&&n!=='106'&&n!=='107'&&n!=='108'&&n!=='109'&&n!=='110'&&n!=='111'&&n!=='112'&&n!=='113'&&n!=='114'&&n!=='115'&&n!=='105')
    await choose('zoom',1)
    for(const [key,ref,sourceWidth,frameWidth] of [['B','P7',1032,1032],['G','P10',1920,1280],['G-wide','P10',1920,1280]]){
      await choose('scene',key)
      await fit()
      await pixels(1,n==='115'?key==='G-wide':n==='110'||n==='111'||n==='112'||n==='113'||n==='114'?key!=='B':n==='107'||n==='108'||n==='109'?false:n==='106'?key!=='B':n==='103'||n==='105'?true:undefined)
      if(n==='103'&&key!=='B'){
        await choose('zoom',3)
        await pixels(3,true)
        await choose('spots',2)
        await pixels(3,false)
        await choose('zoom',1)
      }
      await choose('mode','classic')
      assert.equal(await page.locator('#aLabel').innerText(),'Classic')
      await pixels(1,true)
      await choose('mode','hq')
      await page.locator('#open').click()
      const dialog=page.locator('dialog[open]')
      await dialog.waitFor()
      assert.match(await dialog.innerText(),/地图布局和机位不同/)
      assert((await page.locator('#source').innerText()).includes(ref))
      const sizes=await dialog.locator('img').evaluateAll(async images=>Promise.all(images.map(async image=>{
        await image.decode()
        return image.naturalWidth
      })))
      assert.deepEqual(sizes,[sourceWidth,frameWidth])
      assert(await dialog.evaluate(node=>node.scrollWidth<=node.clientWidth))
      if(mobile)await page.locator('#close').tap()
      else await page.keyboard.press('Escape')
      await dialog.waitFor({state:'hidden'})
    }
    await fit()
    assert.deepEqual(errors,[])
    await context.close()
    console.log('Verified offline',width,height,'R'+n)
  }
}finally{await browser.close()}
