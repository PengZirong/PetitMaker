// Test the local HTML with network disabled, including mobile overflow,
// both comparison layers, all optional close views and keyboard input.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'

const html=readFileSync(process.argv[2]||'artifacts/PetitMaker-R94-review.html','utf8')
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium'})
try{
  const page=await browser.newPage({offline:true,locale:'zh-CN'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.setContent(html)
  const scenes=page.locator('#scene button')
  assert.equal(await scenes.count(),12)
  for(const [width,height] of [[1350,880],[375,770]]){
    await page.setViewportSize({width,height})
    let views=0
    for(let i=0;i<12;i++){
      await scenes.nth(i).click()
      assert((await page.locator('#title').innerText()).startsWith('ABCDEFGHIJKL'[i]))
      assert.equal(await page.locator('#scores tbody tr').count(),9)
      assert.equal(await page.locator('#bars .cost').count(),3)
      assert.equal(await page.locator('#raw p').count(),'GEFA'.includes('ABCDEFGHIJKL'[i])?6:3)
      await page.locator('#modes button').first().click()
      const poses=page.locator('#views button')
      const count=await poses.count()
      assert.equal(count,(i<4?2:3)+([1,4,9].includes(i)?1:0))
      for(let v=0;v<count;v++){
        await poses.nth(v).click()
        const okay=await page.evaluate(async()=>{
          const images=[...document.querySelectorAll('#stage img')]
          await Promise.all(images.map(img=>img.decode()))
          return images.length===4&&images.every(img=>img.naturalWidth>0&&img.currentSrc.startsWith('data:image/'))&&
            document.documentElement.scrollWidth<=innerWidth
        })
        assert(okay,[width,i,v].join('/'))
        await page.locator('#modes button').nth(3).click()
        assert.equal(await page.locator('#stage img').count(),2)
        assert(await page.locator('#slide').isHidden())
        assert((await page.locator('#caption').innerText()).includes('921,600'))
        await page.locator('#stage img').last().evaluate(elem=>elem.decode())
        await page.locator('#modes button').first().click()
        views++
      }
      for(const j of [1,2]){
        await page.locator('#modes button').nth(j).click()
        const slider=page.locator('#slide')
        await slider.press('Home')
        assert.equal(await page.locator('#divider').evaluate(elem=>elem.style.left),'0%')
        await slider.press('End')
        assert.equal(await page.locator('#divider').evaluate(elem=>elem.style.left),'100%')
        assert.equal(await page.locator('#stage img').count(),2)
      }
    }
    assert.equal(views,35)
    console.log(width,height,views,'views and 24 split comparisons')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
