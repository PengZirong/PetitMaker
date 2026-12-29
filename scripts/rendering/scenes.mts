// npx vite-node scripts/rendering/scenes.mts /tmp/scenes
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { DEFAULT_MAP } from '../../src/config/maps';
import { createGridState } from '../../src/core/model/planet/template';
import { placeObjectCommand } from '../../src/core/model/command-build';
import { TerrainType } from '../../src/core/model/types';
import { __setSequentialIds } from '../../src/core/model/object-id';
import { createDefaultRegistry } from '../../src/rules';
import { createExecutor } from '../../src/state/executor';
import { buildSaveFile } from '../../src/io/save/json-codec';
import { loadParsedSave } from '../../src/io/save/open-save';
import { parseSave } from '../../src/io/save/parse';
import { islandBounds } from '../../src/view/map3d/camera/controls';

import { generateTerrain } from '../../src/tools/generation';
import { defaultConfig } from '../../src/tools/generation/recipe';
import { MAP_FILE_FORMAT } from '../../src/io/save/format';

__setSequentialIds();
const out = process.argv[2] ?? '/tmp/scenes';
mkdirSync(out, { recursive: true });
const views: Record<string, unknown> = {};
const bounds = islandBounds(DEFAULT_MAP, 0);
const trees = ['tree-fir', 'tree-apple', 'tree-peach', 'tree-ginkgo', 'tree-plum'];
const flowers = ['flower-daisy-yellow', 'flower-violet', 'flower-rose', 'decoration-wildgrass'];

for (const key of process.env.EXCURSIONS ? 'KL' : process.env.OUTINGS ? 'IJ' : process.env.EXTRA_SCENES ? 'GH' : 'ABCDEF') {
  const state = createGridState(DEFAULT_MAP);
  const registry = createDefaultRegistry();
  const exec = createExecutor(state, registry);
  const stroke = exec.beginStroke();
  const coast = key === 'D' || key === 'L';
  const cx = coast ? 68 : 58;
  const cy = coast ? 128 : 45;
  const tx = cx - DEFAULT_MAP.width / 2 - (bounds.centerX ?? 0);
  const tz = cy - DEFAULT_MAP.height / 2 - (bounds.centerZ ?? 0);
  const cameras = {
    overview: { az: 0, el: 89, dist: 1.13, tx: 0, tz: 0 },
    build: { az: 0, el: 65, dist: 0.25, tx, tz },
    medium: { az: 21, el: 34, dist: 0.15, tx, tz },
    play: { az: -12, el: 23, dist: 0.102, tx, tz },
    close: { az: 16, el: 28, dist: 0.065, tx, tz },
  };
  // Look along the shore, with open water behind the parasols.
  if (key === 'D') {
    for (const shot of [cameras.medium, cameras.play, cameras.close]) shot.az += 130;
  }
  if (key === 'G') {
    cameras.medium = { az: -6, el: 28, dist: .102, tx, tz: tz + 1 };
  }
  if (key === 'H') {
    cameras.medium = { az: 30, el: 33, dist: .121, tx, tz: tz - 1.5 };
  }
  views[key] = cameras;
  let seq = 0;
  const place = (catalogId: string, x: number, y: number) => {
    x += cx; y += cy;
    const elevation = state.cells[Math.floor(y)]![Math.floor(x)]!.terrain?.elevation ?? 0;
    const id = key + ++seq;
    return exec.execute(placeObjectCommand({ id, catalogId, position: { x, y }, rotation: 0, elevation })).success;
  };
  if (key === 'A') {
    for (let y = -19; y <= 19; y++) for (let x = -19; x <= 19; x++) {
      const water = Math.abs(x - (y > 6 ? Math.round(3 * Math.sin((y - 6) / 4)) : 0)) <= 2 && y >= -16;
      const edge = y - Math.floor(Math.max(0, Math.abs(x) - 4) * 0.54);
      const elevation = edge < -12 ? 3 : edge < -8 ? 2 : edge < -4 ? 1 : 0;
      if (water || elevation) state.cells[cy + y]![cx + x]!.terrain = {
        type: water ? TerrainType.Water : TerrainType.Mountain, elevation,
      };
    }
    state.cellsVersion++;
    for (let y = 1; y < 4; y += 0.5) {
      if (place('bridge-plank', 0, y)) break;
    }
    for (let x = -14; x <= 14; x++) if (Math.abs(x) > 2) place('path-garden-stone', x, 1);
    for (let i = 0; i < 130; i++) {
      const x = (i * 19 % 33) - 16, y = (i * 7 % 23) - 14;
      if (Math.abs(x) < 4 || (y > 0 && Math.abs(x) < 8)) continue;
      place(trees[i % trees.length]!, x, y);
      place(i % 4 ? flowers[i % flowers.length]! : 'decoration-hedge-fence', x + 1, y + 1);
    }
  }

  const lamp = 'decoration-laneway-streetlamp';
  const bench = 'furniture-park-bench';
  if (key === 'B') {
    place('building-myhouse', -2, -6);
    for (let x = -10; x <= 10; x++) {
      if (Math.abs(x) > 1) place('outdoor-rustic-wooden-fence', x, 6);
      for (const y of [1, 2]) place('path-garden-stone', x, y);
    }
    for (let y = -1; y <= 11; y++) {
      for (const x of [-1, 0, 1]) place('path-garden-stone', x, y);
    }
    for (const sign of [-1, 1]) {
      place(lamp, sign * 3, 3);
      place(bench, sign * 6, -1);
      place('tree-peach', sign * 8, -4);
      place('tree-fir', sign * 4, -7);
      place('tree-apple', sign * 10, 4);
      for (let i = 0; i < 12; i++) place(flowers[i % 3]!, sign * (4 + i % 6), 4 + Math.floor(i / 6));
    }
  }
  if (key === 'C') {
    for (let y = -18; y <= 18; y++) {
      const trail = Math.round(2 * Math.sin(y / 4));
      place('path-rustic-dirt', trail, y);
      place('path-rustic-dirt', trail + 1, y);
      if (y % 2) continue;
      for (let x = -16; x <= 16; x += 2) {
        if (Math.abs(x - trail) < 2) continue;
        const n = (x + 16) * 23 + (y + 18) * 13;
        place(trees[n % trees.length]!, x + (n % 7 < 3 ? 0 : 1), y);
        place(flowers[(n >> 1) % flowers.length]!, x, y + 1);
      }
    }
  }
  if (key === 'D') {
    for (let x = -13; x <= 13; x += 6) {
      place('decoration-green-street-patio-umbrella', x, 0);
      place('furniture-sunflower-lounger', x + 2, 1);
      place('decoration-stone-garden-mossy-rock', x, 4 + Math.round(Math.sin(x)));
      place(bench, x, -4);
      place('tree-mango', x, -7);
    }
  }
  if (key === 'E') {
    for (let y = -15; y <= 16; y++) for (let x = -20; x <= 20; x++) {
      if (y <= -5) state.cells[cy + y]![cx + x]!.terrain = { type: TerrainType.Mountain, elevation: 1 };
      else if (x >= 2 && x <= 5) state.cells[cy + y]![cx + x]!.terrain = { type: TerrainType.Water, elevation: 0 };
    }
    state.cellsVersion++;
    place('bridge-light-wood', 3, 1);
    for (let y = -6; y < 0; y += 0.5) if (place('ramp-park-steps', -4, y)) break;
    const cabins = ['bamboo', 'pine', 'sunset', 'peach', 'plush', 'forest', 'wave', 'boat'];
    for (const y of [-12, 5]) for (const x of [-16, -9, 7, 14]) place('building-' + cabins.shift() + '-cabin', x, y);
    for (let x = -18; x <= 18; x++) {
      for (const y of [0, 1]) place('path-cobblestone', x, y);
      if (x % 4 === 0) {
        place(lamp, x, -2);
        place(bench, x, 3);
        place('greenery-colorful-daisy-box', x + 2, 3);
      }
    }
    for (let y = -15; y <= 15; y++) for (const x of [-4, -3, 12, 13]) place('path-cobblestone', x, y);
  }
  if (key === 'F') {
    generateTerrain({ state, execute: cmd => exec.execute(cmd), reg: registry },
      defaultConfig('designed', { mode: 'mixed', maxElevation: 3, seed: 42, richness: 0.8 }));
  }
  if (key === 'G') {
    // Orchard walk. Leave a clear corridor through two staggered rows.
    for (let y = -19; y <= 17; y++) {
      const turn = Math.round(1.23 * Math.sin(y / 5));
      for (const x of [turn, turn+1]) place('path-rustic-dirt',x,y);
      if (y%3 === 0) for (const side of [-1,1]) {
        const edge = turn + side*3;
        place(side > 0 ? 'tree-apple' : 'tree-mango', edge, y);
        place(flowers[(y+24+side)%4]!, edge, y+1);
        place('decoration-wildgrass',edge+side,y-1);
        place(trees[(y+26-side)%5]!,edge+side*4,y+1);
      }
      if (y%5 === 0) {
        place('outdoor-rustic-wooden-fence', turn-2, y+1);
        place('greenery-colorful-daisy-box',turn+3,y+2);
      }
    }
    for (let x = -15; x <= 14; x+=3) place('tree-peach', x, -21);
  }
  if (key === 'H') {
    // Curved pond with a small cascade, terraced cottages and a picnic lawn.
    for (let y=-22; y<=16; y++) for (let x=-22; x<=23; x++) {
      const e = y < -10 ? 2 : y < -6 ? 1 : 0;
      const water = ((x-2)/6.6)**2 + ((y+1)/4.7)**2 < 1 || (y<-2 && y>=-18 && x>=1 && x<=3);
      if (water || e) state.cells[cy+y]![cx+x]!.terrain =
        { type: water ? TerrainType.Water : TerrainType.Mountain, elevation:e };
    }
    state.cellsVersion++;
    place('building-pine-cabin',-7,-18);
    place('building-peach-cabin',10,-18);
    place('furniture-afternoon-garden-table',-6,2);
    place(bench, -6, 4);
    for (let x=-16;x<=16;x++) {
      const curve = Math.round(Math.cos(x/4)*1.45)+5;
      place('path-garden-stone',x,curve);
      if (x%3===0) {
        place(flowers[(x+16)%4]!,x,curve+1);
        if (Math.abs(x-2)>2) place('tree-peach',x,-9);
        if (Math.abs(x-2)>6) place(trees[(x+17)%5]!,x,-4);
      }
    }
    for (let j=0;j<86;j++) {
      const x=(j*11%35)-16, y=(j*13%17)-8;
      if (Math.abs(x-2)>8 || y>3) place(flowers[j%4]!,x,y);
    }
  }
  if (key === 'I') {
    // Creek-side clearing between a broken ridge and two clusters of firs.
    cameras.medium = { az: 23, el: 32, dist: .106, tx, tz: tz - 1 };
    for (let y=-21; y<=16; y++) for (let x=-22; x<=21; x++) {
      const bank = y < -5 ? 5 : Math.round(6.4 + 1.65*Math.sin(y*.36));
      const bed = x >= bank && x < bank+3;
      const height = Number(y < -9 + (x < 2 ? Math.sin(x*.5)*1.8 : 0)) + Number(y < -15);
      if (bed || height) state.cells[cy+y]![cx+x]!.terrain = {
        type: bed ? TerrainType.Water : TerrainType.Mountain, elevation: height,
      };
    }
    state.cellsVersion++;
    place('decoration-meadow-nap-tent', -5, -5);
    place('decoration-floradise-tent', 1, -4);
    place('decoration-wildwood-bonfire', -1, 0);
    place('furniture-daisy-stool', -3, 1);
    place(bench, 2, 1);
    place('decoration-stone-garden-mossy-rock', 4, -1);
    for (let j=0; j<155; j++) {
      const x = (j*17%35)-17, y = (j*13%29)-18;
      if (x >= -7 && x < 8 && y >= -6) continue;
      place(j%5 < 3 ? 'tree-fir' : trees[j%5]!, x, y);
      place(flowers[j%4]!, x+1, y+1);
    }
    for (let y=3; y<16; y++) {
      const x = Math.round(2*Math.cos(y*.4));
      place('path-rustic-dirt', x, y);
      place('path-rustic-dirt', x-1, y);
      place(flowers[y%4]!, x+2, y);
    }
  }
  if (key === 'J') {
    // Market square. A paved aisle and open corners keep the shopfronts readable.
    cameras.medium = { az: -18, el: 30, dist: .115, tx, tz: tz - 1 };
    for (const x of [-12,-5,2,9]) place('building-'+(x===-5?'peach':x===2?'pine':x===9?'wave':'forest')+'-cabin',x,-12);
    for (let x=-13; x<=12; x+=5) {
      place(x%2 ? 'furniture-bazaar-stall' : 'furniture-food-stall', x, -4);
      place('furniture-daisy-flower-stand', x+2,-4);
      place('decoration-sprouting-star-large-planter', x+3,-3);
      place('greenery-colorful-daisy-box', x,-3);
      place(lamp, x-1,-3);
      place(x%2 ? 'tree-peach':'tree-plum',x+3,-7);
      if (Math.abs(x)>3) {
        place('decoration-green-street-patio-umbrella',x,3);
        place(bench,x,5);
        place('decoration-food-fair-cart',x+2,3);
      }
    }
    for (let y=-2; y<=1; y++) for(let x=-16; x<=16; x++) place('path-garden-stone',x,y);
    for (let y=2; y<14; y++) for(let x=-1; x<=1; x++) place('path-garden-stone',x,y);
    for (let x=-15;x<=16;x++) {
      if (Math.abs(x)>2) place(flowers[(x+16)%4]!,x,6);
      if (x%3===0) place(trees[(x+15)%5]!,x,-15+Math.round(Math.cos(x)));
    }
  }
  if (key === 'K') {
    // The stream cuts across the terraces. Keep a straight reach at the bridge.
    cameras.medium = { az: 21, el: 30, dist: .122, tx, tz: tz - 1 };
    for (let y=-23; y<=19; y++) for (let x=-24; x<=24; x++) {
      const center = y < -3 ? Math.min(6,-3-y) : y > 4 ? Math.max(-8,4-y) : 0;
      const wet = Math.abs(x-center) <= (y<-11 ? 3 : 2);
      const bank = Math.floor(Math.max(0,Math.abs(x-2)-10)*.51);
      const elevation = y < -11+bank ? 2 : y < -5+bank ? 1 : 0;
      if (wet || elevation) state.cells[cy+y]![cx+x]!.terrain = {
        type: wet ? TerrainType.Water : TerrainType.Mountain, elevation,
      };
    }
    state.cellsVersion++;
    place('bridge-light-wood',0,1);
    for (const x of [-13,12]) place('building-'+(x<0?'forest':'peach')+'-cabin',x,-17);
    for (let x=-16;x<=16;x++) if (Math.abs(x)>2) {
      for (const y of [1,2]) place('path-cobblestone',x,y);
      if (x%5===0) place(lamp,x,3);
      if (x%3===0) place(flowers[(x+18)%4]!,x,0);
    }
    for (let i=0;i<272;i++) {
      const x=(i*23%39)-19, y=(i*13%31)-18;
      if (y>=-3 && y<=4 || y>=-13 && Math.abs(x)<8) continue;
      place(trees[(i*7+Math.abs(y))%5]!,x,y);
      place(flowers[i%4]!,x+1,y+1);
    }
  }
  if (key === 'L') {
    // Boardwalk from the town to the beach. Repeat two façades intentionally.
    cameras.medium = { az: 152, el: 30, dist: .136, tx, tz: tz - 5 };
    for (const x of [-16,-9,-2,5,12]) {
      place('building-'+(x%2?'pine':'peach')+'-cabin',x,-15);
      place('tree-peach',x+5,-13);
      place('greenery-colorful-daisy-box',x+1,-9);
      place('furniture-daisy-flower-stand',x+3,-9);
      place(lamp,x,-9);
    }
    for (let x=-19;x<=19;x++) {
      for (const y of [-7,-6]) place('path-garden-stone',x,y);
      if (x%3===0) place(x%2?'tree-plum':'tree-mango',x,-4);
      if (x%4===0) place(bench,x+1,-5);
      if (x%6===0) {
        place('decoration-green-street-patio-umbrella',x,0);
        place('furniture-sunflower-lounger',x+2,1);
        place('decoration-stone-garden-mossy-rock',x,4);
      }
      if (x%2===0) place(trees[(x+20)%5]!,x,-18+Math.round(Math.sin(x)));
    }
    for (const x of [-12,-3,6,13]) place(x%2?'furniture-food-stall':'furniture-bazaar-stall',x,-3);
  }
  const violations = stroke.commit();
  assert.deepEqual(violations, []);
  const save = buildSaveFile(state, { view3d: cameras.medium });
  save.metadata.savedAt = '2026-01-01T00:00:00.000Z';
  // Synthetic test data has no editor history. Omit wall-clock provenance for repeatable bytes.
  delete save.provenance;
  save.format = MAP_FILE_FORMAT;
  const json = JSON.stringify(save);
  const loaded = loadParsedSave(parseSave(JSON.parse(json)));
  assert(loaded.historyHolds && !loaded.unknownItems, key + ': import required repairs');
  assert.deepEqual(registry.validatePostStroke(loaded.state), []);
  const ids = new Set(save.objects.map(o => o.catalogId));
  const required: Record<string, string[]> = {
    K: ['bridge-light-wood','tree-fir','path-cobblestone','building-peach-cabin'],
    L: ['building-pine-cabin','building-peach-cabin','tree-mango','decoration-green-street-patio-umbrella','path-garden-stone'],
    A: ['bridge-plank', 'tree-fir', 'decoration-hedge-fence'],
    B: ['building-myhouse', 'outdoor-rustic-wooden-fence', lamp, bench, 'path-garden-stone'],
    C: [...trees, 'path-rustic-dirt', 'decoration-wildgrass'],
    D: ['decoration-green-street-patio-umbrella', 'decoration-stone-garden-mossy-rock'],
    E: ['ramp-park-steps', 'bridge-light-wood', 'building-peach-cabin', 'path-cobblestone'],
    F: ['building-myhouse', 'tree-fir'],
    G: ['tree-apple', 'tree-mango', 'path-rustic-dirt'],
    I: ['decoration-meadow-nap-tent', 'decoration-wildwood-bonfire', 'tree-fir', 'path-rustic-dirt'],
    J: ['decoration-sprouting-star-large-planter', 'furniture-bazaar-stall', 'furniture-food-stall', 'furniture-daisy-flower-stand', 'path-garden-stone'],
    H: ['building-pine-cabin', 'building-peach-cabin', 'path-garden-stone'],
  };
  for (const id of required[key]!) assert(ids.has(id), key + ': missing ' + id);
  if (key === 'F') assert(save.objects.length > 3000);
  console.log(key, save.objects.length, 'objects,', ids.size, 'types, no repairs');
  writeFileSync(join(out, key + '.json'), json);
}
writeFileSync(join(out, 'views.json'), JSON.stringify(views, null, 2));
