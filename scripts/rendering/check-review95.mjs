// Test the local HTML with network disabled, including mobile overflow,
// both comparison layers, all optional close views and keyboard input.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'
import {trailArgs} from './render-review.mjs'

const {round,paths}=trailArgs(process.argv.slice(2))
const previous='R'+(round-1),current='R'+round
const html=readFileSync(paths[0]||'artifacts/PetitMaker-'+current+'-review.html','utf8')
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium'})
try{
  const page=await browser.newPage({offline:true,locale:'zh-CN'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.setContent(html)
  assert((await page.title()).endsWith(current))
  assert.deepEqual(await page.locator('#scores thead th').allTextContents(),['指标与权重',previous,current])
  assert.deepEqual(await page.locator('#bars .cost span:first-child').allTextContents(),['Classic',previous,current])
  const trail={C:'林间步行',D:'海岸步行',G:'果园步行',K:'溪谷步行'}
  const stage=page.locator('#stage')
  // Compare image rectangles relative to their own frame. Both the
  // single-column mobile layout and the split layers must stay aligned.
  async function aligned(scale){
    const rects=await stage.locator('img').evaluateAll(images=>images.map(img=>{
      const f=img.closest('figure').getBoundingClientRect(),r=img.getBoundingClientRect()
      return [r.width/f.width,r.height/f.height,(r.left-f.left)/f.width,(r.top-f.top)/f.height]
    }))
    assert(rects.length>=2)
    for(const [w,h,x,y] of rects){
      assert(Math.abs(w-scale)<.001&&Math.abs(h-scale)<.001)
      assert(Math.abs(x-rects[0][2])<.001&&Math.abs(y-rects[0][3])<.001)
      assert(x<=.001&&y<=.001&&x+w>=.999&&y+h>=.999)
    }
    return rects[0].slice(2)
  }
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
      assert.equal(await page.locator('#raw p').count(),(round===97?'ABCDEFGHIJKL':round===96?'FCDGAB':'FCDG').includes('ABCDEFGHIJKL'[i])?6:3)
      await page.locator('#modes button').first().click()
      const poses=page.locator('#views button')
      const count=await poses.count()
      const key='ABCDEFGHIJKL'[i]
      assert.equal(count,(i<4?2:3)+(trail[key]?1:0))
      if(trail[key])assert.equal(await poses.last().innerText(),trail[key])
      for(let v=0;v<count;v++){
        await poses.nth(v).click()
        assert.equal(await stage.getAttribute('data-zoom'),'1')
        const okay=await page.evaluate(async labels=>{
          const images=[...document.querySelectorAll('#stage img')]
          await Promise.all(images.map(img=>img.decode()))
          return images.length===4&&images.every((img,j)=>img.alt.endsWith(labels[j]))&&
            images.every(img=>img.naturalWidth>0&&img.currentSrc.startsWith('data:image/'))&&
            document.documentElement.scrollWidth<=innerWidth
        },['玩家实机','Classic · R51',previous,current])
        assert(okay,[width,i,v].join('/'))
        await page.locator('#modes button').nth(3).click()
        assert.equal(await page.locator('#stage img').count(),2)
        assert(await page.locator('#slide').isHidden())
        assert((await page.locator('#caption').innerText()).includes('921,600'))
        await page.locator('#stage img').last().evaluate(elem=>elem.decode())
        await page.locator('#modes button').first().click()
        views++
      }
      if(trail[key]){
        const frame=stage.locator('figure').last()
        await frame.click({position:{x:16,y:48}})
        const [x]=await aligned(2)
        assert(Math.abs(x)<.001)
        await stage.press('ArrowRight')
        assert((await aligned(2))[0]<-.09)
        await stage.press('=')
        await aligned(4)
        await stage.press('-')
        await aligned(2)
        await stage.press('Escape')
        await aligned(1)
        await page.locator('#zoom button').last().click()
        await stage.press('ArrowDown')
        const centre=await aligned(4)
        assert(centre[1]<-1.59)
        await page.locator('#modes button').nth(3).click()
        const map=await aligned(4)
        assert(map.every((n,j)=>Math.abs(n-centre[j])<.001))
      }
      for(const j of [1,2]){
        await page.locator('#modes button').nth(j).click()
        const slider=page.locator('#slide')
        assert.equal(await stage.locator('.overlay img').evaluate(img=>img.alt.split(' ').at(-1)),j===1?previous:'R51')
        if(trail[key]){
          const centre=await aligned(4)
          assert(centre[1]<-1.59)
        }
        await slider.press('Home')
        assert.equal(await page.locator('#divider').evaluate(elem=>elem.style.left),'0%')
        await slider.press('End')
        assert.equal(await page.locator('#divider').evaluate(elem=>elem.style.left),'100%')
        assert.equal(await page.locator('#stage img').count(),2)
        await slider.evaluate(input=>{
          input.value='35'
          input.dispatchEvent(new Event('input'))
        })
        assert.equal(await stage.locator('#divider').evaluate(el=>el.style.left),'35%')
        assert((await stage.locator('.overlay').evaluate(el=>el.style.clipPath)).includes('65%'))
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      }
      if(trail[key]){
        await poses.first().click()
        await aligned(1)
      }
    }
    assert.equal(views,36)
    console.log(width,height,views,'views and 24 split comparisons')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
