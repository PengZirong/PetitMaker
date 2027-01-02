// Optional, independent approach point for a walking study. No existing
// survey view or saved orbit is overwritten by an environment override.
import assert from 'node:assert/strict'

export function readTrailView(){
  const view=JSON.parse(process.env.TRAIL_VIEW_JSON||'null')
  const fields=['tx','tz','azimuth','pitch','distance','fov']
  assert(view&&typeof view==='object'&&fields.every(k=>Number.isFinite(view[k])),
    'Set TRAIL_VIEW_JSON to a finite {tx,tz,azimuth,pitch,distance,fov} object')
  assert.deepEqual(Object.keys(view).sort(),fields.sort(),'Unexpected trail camera property')
  assert(view.distance>0&&view.fov>0&&view.fov<180,'Invalid trail camera')
  return view
}
