import assert from 'node:assert/strict'

// Count RGB changes between corresponding editor frames only. An image hash
// alone cannot distinguish a one-level shading change from a large change.
export function frameChanges({vis,rgba},versions,round){
  const rows=[]
  for(const key of 'ABCDEFGHIJKL'){
    for(const {view} of vis('audit-board'+round+'/'+key).evidence){
      const paths=[round-1,round].map(n=>'audit'+n+'/'+key+'-'+view+'-hq')
      const [prev,next]=paths.map(vis)
      assert.deepEqual([prev.sha,next.sha],versions)
      for(const field of ['map','matrix','projection','time','width','height']){
        assert.notEqual(prev[field],undefined)
        assert.deepEqual(prev[field],next[field],paths[1]+' '+field)
      }
      const [a,b]=paths.map(p=>rgba('artifacts/visual-regression/'+p))
      const {width,height}=prev,pitch=width*4+1
      assert.equal(a.length,pitch*height)
      assert.equal(a.length,b.length)
      let changed=0,atLeast8=0,peak=0,alpha=0
      // rgba() retains the PNG filter byte at the beginning of each row.
      for(let row=0;row<a.length;row+=pitch){
        for(let i=row+1;i<row+pitch;i+=4){
          const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
          if(d)changed++
          if(d>=8)atLeast8++
          if(d>peak)peak=d
          if(a[i+3]!==b[i+3])alpha++
        }
      }
      rows.push({key,view,pixels:width*height,changed,atLeast8,peak,alpha})
    }
  }
  assert.equal(new Set(rows.map(r=>r.key+'-'+r.view)).size,32)
  assert.equal(rows.length,32)
  return rows
}
