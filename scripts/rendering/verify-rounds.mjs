// Compare metadata from fixed editor captures. No image alignment or score estimation.
// node scripts/rendering/verify-rounds.mjs artifacts/visual-regression R9 R10 R11 R12 R13
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const [root, ...rounds] = process.argv.slice(2)
assert(root && rounds.length >= 2, 'Expected a directory followed by at least two rounds')
const load = path => JSON.parse(readFileSync(path, 'utf8'))
const first = new Map()
let movie
for(const round of rounds){
  const dir = join(root, round)
  let revision
  for(const map of 'ABCD'){
    const base = join(dir, map+'-medium-hq')
    const shot = load(base+'.json')
    assert(existsSync(base+'.png'), base)
    assert.equal(shot.map, map)
    assert.equal(shot.mode, 'hq')
    assert.equal(shot.view, 'medium')
    revision ??= shot.sha
    assert.equal(shot.sha, revision)
    if(!first.has(map)) first.set(map, shot)
    for(const key of ['width','height','time','objects','matrix','projection']){
      assert.notEqual(shot[key], undefined)
      assert.deepEqual(shot[key], first.get(map)[key], base+' changed '+key)
    }
    console.log(round, revision.slice(0,8), map, shot.objects, shot.calls, shot.triangles)
  }
  const name = 'A-medium-hq'
  const base = existsSync(join(dir,name+'-video.json')) ? join(dir,name) : join(dir,'movie',name)
  const clip = load(base+'-video.json')
  assert(existsSync(base+'.mp4'))
  assert.equal(clip.sha, revision)
  assert(clip.frames.length && clip.frames.length === clip.fps*clip.seconds)
  movie ??= clip
  for(const key of ['map','view','mode','width','height','fps','seconds','sweep','frames']){
    assert.deepEqual(clip[key], movie[key], base+' changed '+key)
  }
  console.log(round, clip.frames.length, 'matching video samples')
}
