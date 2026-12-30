// Regression witness for the rejected R68 single-sided colour pass.
// A closed triangle soup alone cannot guarantee a matching render.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
const root=process.env.ARTIFACTS||'artifacts'
const trial=join(root,'visual-regression/audit68-trial/F-medium-')
const original=join(root,'visual-regression/audit67/F-medium-hq')
const read=file=>JSON.parse(readFileSync(file+'.json'))
const spec=read(trial+'hq'),reference=read(original)
for(const key of ['map','mode','time','view','width','height','renderer','lite','matrix','projection','profile','calls','triangles']){
  assert.notEqual(spec[key],undefined)
  assert.deepEqual(spec[key],reference[key],key)
}
const control=readFileSync(trial+'fade-control.png')
assert(control.equals(readFileSync(original+'.png')))
const [a,b]=await Promise.all([sharp(trial+'hq.png'),sharp(control)].map(img=>img.removeAlpha().raw().toBuffer()))
assert.equal(a.length,b.length)
assert.equal(a.length,spec.width*spec.height*3)
let changed=0,maxError=0,left=spec.width,right=-1,top=spec.height,bottom=-1
for(let i=0;i<a.length;i+=3){
  const diff=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
  if(!diff)continue
  const x=(i/3)%spec.width,y=Math.floor(i/3/spec.width)
  left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
  changed++
  maxError=Math.max(maxError,diff)
}
assert.equal(spec.fade.changed,changed)
assert.equal(spec.fade.maxError,maxError)
assert(changed&&spec.shells.length)
const audit=read(join(root,'catalog-audit/closed-R68'))
for(const draw of spec.shells){
  const record=audit.find(item=>'m:'+item.id===draw.key)
  assert(record&&record.faces*draw.instances===draw.triangles)
  for(const k of ['degenerate','open','miswound','inward'])assert.equal(record[k],0)
}
const report={trial:spec.sha,baseline:reference.sha,draws:spec.shells,controlIdentical:true,
  changed,maxError,boundsInclusive:[left,top,right,bottom],accepted:false}
writeFileSync(join(root,'catalog-audit/shell-rejection.json'),JSON.stringify(report,null,2))
console.log(changed,maxError,report.boundsInclusive)
