// vite-node scripts/rendering/audit-wake107.mts <review-root> [scenes] > wake107.json
// Rebuild every terrain bucket from the saves, before consulting the captured inventory.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bucketCounts } from '../../src/core/grid/buckets';
import { chunkKey } from '../../src/core/grid/rect';
import { loadParsedSave } from '../../src/io/save/open-save';
import { parseSave } from '../../src/io/save/parse';
import { toPlainGeometry } from '../../src/view/map3d/draw/mesh-upload';
import { buildChunkTerrain } from '../../src/view/map3d/geometry/terrain/terrain-geometry';
import type { FallSheet } from '../../src/view/map3d/geometry/terrain/terrain-water';
import { waterField } from '../../src/view/map3d/water/fields';
import { impactCentres, updateWakes, type WakeBucket } from '../../src/view/map3d/water/wake';

const sha = 'b50bfb0b4511160308c1f7abbfb28e36df0bdffe';
const hash = (data: Uint8Array) => createHash('sha256').update(data).digest('hex');
const [root = process.env.REVIEW_ROOT, scenes = process.env.SCENES ?? 'artifacts/twelve'] = process.argv.slice(2);
assert(root, 'Supply the root containing trials107/source');

function audit(key: string, dir: string) {
  const raw = readFileSync(join(scenes, key+'.json'));
  const { state } = loadParsedSave(parseSave(JSON.parse(raw.toString('utf8'))));
  const { cols, rows } = bucketCounts(state.template.width, state.template.height);
  const chunks = new Map<string, WakeBucket>();
  const waterKeys: string[] = [];
  for (let cy=0; cy<rows; cy++) for (let cx=0; cx<cols; cx++) {
    const id = chunkKey(cx,cy), sheets: FallSheet[] = [];
    const { water, fall } = buildChunkTerrain(state,cx,cy,true,true,sheet => sheets.push(sheet));
    const bucket: WakeBucket = {};
    if (water.positions.length) {
      // waterField and updateWakes only consume the Float32 positions and derived fields.
      bucket.pool = toPlainGeometry({ positions: water.positions });
      waterField(bucket.pool,state);
      waterKeys.push(id+'/water/0');
    }
    if (fall.positions.length) waterKeys.push(id+'/water/'+Number(!!bucket.pool));
    if (sheets.length) bucket.impacts = impactCentres(sheets);
    if (bucket.pool || bucket.impacts) chunks.set(id,bucket);
  }
  // All neighbouring impacts, including any in a bucket without a pool, must be available.
  updateWakes(state,chunks);

  const record = JSON.parse(readFileSync(join(dir,key+'-sources.json'),'utf8'));
  assert.deepEqual([record.map,record.view,record.sha,record.identical],[key,'medium',sha,true]);
  assert.deepEqual(record.surfaces.map((s: {phase: string}) => s.phase),['baseline','classic','hq','restored']);
  const hq = record.surfaces[2];
  const batches: [string,string,number,number][] = [];
  let bytes=0, nonzero=0;
  for (const [id,{pool}] of chunks) {
    if (!pool) continue;
    const name = id+'/water/0', label = key+' '+name;
    const captured = hq.terrain[name];
    assert.equal(captured?.role,'water',label);
    const attrs = hq.geometries[captured.geometry].attributes;
    const p = pool.getAttribute('position'), wake = pool.getAttribute('aWake');
    const a = wake.array;
    assert(a instanceof Uint8Array && a.length===p.count && wake.normalized && wake.itemSize===1,label);
    assert.deepEqual(attrs.position,{format:'Float32Array',size:3,count:p.count,normalized:false,
      sha256:hash(new Uint8Array(p.array.buffer,p.array.byteOffset,p.array.byteLength))},label+' position');
    const digest = hash(a);
    assert.deepEqual(attrs.aWake,{format:'Uint8Array',size:1,count:a.length,normalized:true,sha256:digest},label+' aWake');
    let active=0;
    for (const value of a) if (value) active++;
    batches.push([name,digest,a.length,active]);
    bytes+=a.length;
    nonzero+=active;
    pool.dispose();
  }
  assert.deepEqual(Object.keys(hq.terrain).filter(k=>k.includes('/water/')).sort(),waterKeys.sort(),key+' water');
  for (const s of record.surfaces) {
    const names = Object.keys(s.terrain).filter(k => Object.hasOwn(s.geometries[s.terrain[k].geometry].attributes,'aWake'));
    assert.deepEqual(names.sort(),s===hq ? batches.map(b=>b[0]).sort() : [],key+' '+s.phase+' wake locations');
  }
  return {key,save:hash(raw),bytes,nonzero,batches};
}

const maps = Array.from('ABCDEFGHIJKL',key=>audit(key,join(root,'trials107/source')));
console.log(JSON.stringify({sha,columns:['terrain','sha256','bytes','nonzero'],maps}));
