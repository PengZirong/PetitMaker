// In an already built R87 checkout, serve with vite preview --host 127.0.0.1 --port 5187 --strictPort.
// Then run from the repository root: node scripts/rendering/check-street-production.mjs > /tmp/prod87 2>&1
// Expect 20 original lens lines, four quality checks, lens restored, and STREET87_COMPLETE.
// Playwright opens a fresh ephemeral context. No imported map, saved profile or external account.
import {latestReview} from './review-range.mjs'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { chromium } from 'playwright'
import fs from 'node:fs'
const round=Number(process.env.PROD_ROUND??87)
assert(Number.isInteger(round)&&round>=87&&round<=latestReview)
const root='artifacts/production'+round
fs.mkdirSync(root,{recursive:true})
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({viewport:{width:1350,height:800},reducedMotion:'reduce',locale:'en-US'})
p.setDefaultTimeout(300000)
const errors=[]
p.on('pageerror',err=>{console.error(err);errors.push(err.message)})
p.on('console',m=>{if(m.type()==='error' && /WebGL|shader/i.test(m.text()))errors.push(m.text())})
try{
const tour=Number(fs.readFileSync('src/state/onboarding/tour-version.ts','utf8').match(/TOUR_VERSION = (\d+)/)[1])
await p.addInitScript(tour=>{localStorage.setItem('petit-planet-tour-seen',String(tour));localStorage.setItem('petit-planet-map-start','flat')},tour)
await p.goto('http://127.0.0.1:5187/')
await p.locator('#root canvas').first().waitFor({state:'attached'})
const ui=()=>p.evaluate(()=>[...document.querySelectorAll('button')].map(b=>[b.textContent.slice(0,25),b.title,b.ariaLabel].join(' ')).filter(x=>/3D|classic|quality|preview|ultra/i.test(x)))
await p.getByTestId("boot-splash").waitFor({state:"hidden"})
await p.waitForFunction(()=>document.querySelectorAll('button').length>10)
console.log("loaded",await ui())
const intro=p.locator('button:has-text("Got it")').first()
try{await intro.waitFor({timeout:90000});await intro.click();console.log("intro dismissed")}catch{if(await intro.isVisible())throw Error('Intro still visible')}
await p.screenshot({path:root+'/editor.png'});await p.locator('[aria-label^="Switch view"]').first().click()
const button=name=>p.getByRole('button',{name,exact:true})
const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
// Compare the scenery only, excluding the rail, popup and top bar. Small changes in waves,
// shadows and particles are allowed. This catches a status update without an actual camera move.
const region=png=>sharp(png).extract({left:260,top:215,width:485,height:375}).removeAlpha().raw().toBuffer()
function difference(a,b){
 assert.equal(a.length,b.length)
 let total=0
 for(let i=0;i<a.length;i++) total+=Math.abs(a[i]-b[i])
 return total/a.length
}
async function street(mode,original){
 const title=button('Calibrate camera')
 await title.click()
 const panel=p.getByRole('form',{name:'Calibrate camera'})
 const action=panel.getByTestId('preview-street'), status=panel.getByRole('status')
 await action.waitFor({timeout:30000})
 assert.equal(await action.innerText(),'Street view')
 console.log('STREET87_BUTTON',mode)
 const shot=async phase=>{
   await settle()
   return p.screenshot({path:root+'/street-'+mode+'-'+phase+'.png',timeout:120000})
 }
 if(round>=95){
   const trail=panel.getByTestId('preview-trail')
   assert.equal(await trail.innerText(),'Walk here')
   assert(await trail.isEnabled())
   console.log('TRAIL95_AVAILABLE',mode)
 }
 if(round>=94){
   const walk=panel.getByTestId('preview-photo')
   assert.equal(await walk.innerText(),'Walk up')
   assert(await walk.isEnabled())
   if(mode==='Classic'){
     await walk.click()
     await status.filter({hasText:/No clear landing/}).waitFor({timeout:30000})
     assert.equal(await p.getByTestId('preview-photo-back').count(),0)
     console.log('WALK94_EMPTY',mode)
   }
 }
 if(round>=91){
   const front=panel.getByTestId('preview-front')
   assert.equal(await front.innerText(),'Front detail')
   await front.click()
   await status.filter({hasText:/Select or centre a taller object|FOV/}).waitFor({timeout:30000})
   console.log('FRONT'+round,mode,await status.innerText())
 }
 if(round>=88){
   const object=panel.getByTestId('preview-subject')
   assert.equal(await object.innerText(),'Frame object')
   await object.click()
   await status.filter({hasText:/Select a taller object|FOV/}).waitFor({timeout:30000})
   console.log('OBJECT'+round,mode,await status.innerText())
 }
 await action.click()
 await status.filter({hasText:/FOV|No clear view|Check free camera/}).waitFor({timeout:30000})
 const lens=await status.innerText()
 const active=await shot('active')
 assert.match(lens,/^FOV 32\.0° · Pitch (?:17|24|31)\.6° · 13\.2 cells · Bearing -?(?:0|12|24)\.0°$/)
 const before=await region(original)
 const moved=difference(before,await region(active))
 assert(moved>3,mode+' did not reframe the scene, RGB MAE '+moved)
 console.log('STREET87_ACTIVE',JSON.stringify({mode,lens,moved}))
 await panel.getByRole('button',{name:'Restore',exact:true}).click()
 await status.filter({hasText:/^Camera restored$/}).waitFor({timeout:30000})
 await title.click()
 await panel.waitFor({state:'hidden'})
 const restored=difference(before,await region(await shot('restored')))
 assert(restored<moved*.45,mode+' did not restore the original view: '+JSON.stringify({moved,restored}))
 console.log('STREET87_RESTORED',JSON.stringify({mode,restored}))
}
for(const [n,name] of ['Classic','HQ','Ultra','Classic'].entries()){
 const button=p.getByRole('button',{name,exact:true})
 await button.waitFor()
 if(n)await button.click()
 await p.locator('button[aria-pressed="true"]').filter({hasText:new RegExp('^'+name+'$')}).first().waitFor()
 await settle()
 const original=await p.screenshot({path:root+'/'+n+name+'.png',timeout:120000})
 console.log(name,'passed')
 if(n<2||round>=91) await street(n===3 ? name+"-return" : name,original)
 if(n===1) console.log('STREET87_MODE_SWITCH Classic->HQ')
}
await button('Calibrate camera').click()
for (const name of ['River','Courtyard','Forest','Coast']) {
 await button(name).click()
 await p.getByRole('status').filter({hasText:'FOV'}).waitFor()
 console.log(name,await p.getByRole('status').filter({hasText:'FOV'}).innerText())
}
await p.screenshot({path:root+'/lens.png',timeout:120000})
const sections=p.locator('summary').filter({hasText:'Neighbourhoods'})
await sections.click()
const settings=JSON.parse(fs.readFileSync('src/state/display/district-lenses.json','utf8'))
for(const [key,label] of Object.entries({E:'Terrace',G:'Orchard',H:'Pond',F:'District'})){
 for(const view of ['focus','side']){
   const name=label+' '+(view==='focus'?'Near':'Side')
   const {distance}=settings[key][view]
   await button(name).click()
   const status=p.getByRole('status').filter({hasText:distance.toFixed(1)+' cells'})
   await status.waitFor({timeout:120000})
   console.log(name,await status.innerText())
 }
}
await p.screenshot({path:root+'/neighbourhoods.png'})
await sections.click()
await p.locator('summary').filter({hasText:'Close-ups'}).click()
for(const [name,distance] of [['House',13],['Beach',16],['Pier',17],['Surf',16],['Approach',16.85],['Entrance',10.6],['Inlet',12.4],['Landing',13.3]]){
 await button(name).click()
 const status=p.getByRole('status').filter({hasText:distance.toFixed(1)+' cells'})
 await status.waitFor({timeout:120000})
 console.log(name,await status.innerText())
}
if(round>=93){
 for(const [name,fov] of [['Woodland path',36],['Orchard row',34]]){
   await button(name).click()
   const status=p.getByRole('status').filter({hasText:'FOV '+fov+'.0° · Pitch 17.6° · 11.6 cells'})
   await status.waitFor({timeout:120000})
   console.log(name,await status.innerText())
 }
}
await p.screenshot({path:root+'/closeups.png'})
await button('Restore').click()
await p.getByText('Camera restored',{exact:true}).waitFor()
console.log('lens restored')
if(errors.length)throw Error(errors.join('\n'))
console.log('STREET87_COMPLETE')
}finally{await b.close()}
