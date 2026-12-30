import { describe, expect, it } from 'vitest';
import { makeState, setTerrain, setZone } from '../../_support/map-state';
import { TerrainType } from '../../../core/model/types';
import { OFF_MAP_ZONE, SAND_ZONE } from '../../../core/game/zones';
import { buildChunkTerrain } from '../../../view/map3d/geometry/terrain/terrain-geometry';
import { surfaceAt } from '../../../view/map3d/geometry/terrain/pick';
import { SEA_Y, GROUND_SLAB_Y } from '../../../view/map3d/geometry/coords';

describe('preview shore profile', () => {
  it('uses the same bank profile across chunks and keeps the river grid intact', () => {
    const state = makeState(32,16);
    for (let x=12; x<=20; x++) setTerrain(state,x,6,TerrainType.Water,0);
    const edge = (cx: number) => {
      const classic = buildChunkTerrain(state,cx,0);
      const { ground, water } = buildChunkTerrain(state,cx,0,true);
      expect(water).toEqual(classic.water);
      expect(ground.colors.length).toBe(ground.positions.length);
      expect(ground.uv?.length).toBe(ground.positions.length / 3 * 2);
      const points = new Set<string>();
      for (let i=0; i<ground.positions.length; i+=3) {
        const x = ground.positions[i]!, y = ground.positions[i+1]!, z = ground.positions[i+2]!;
        if (x === 0 && y < GROUND_SLAB_Y && z >= -2.5 && z <= -2.36) points.add([y,z].join(','));
      }
      return [...points].sort();
    };
    const before = surfaceAt(state,0,-2.49);
    expect(before?.kind).toBe('water');
    const a = edge(0);
    expect(a.length).toBeGreaterThan(2);
    expect(edge(1)).toEqual(a);
    expect(surfaceAt(state,0,-2.49)).toEqual(before);
  });

  it('keeps the original coastline top while varying the shallow toe by at most .14 cells', () => {
    const state = makeState(12,12);
    for (let x=0; x<12; x++) setZone(state,x,6,OFF_MAP_ZONE);
    const classic = buildChunkTerrain(state,0,0);
    const { ground } = buildChunkTerrain(state,0,0,true);
    const toe = new Set<number>();
    for (let i=0; i<ground.positions.length; i+=3) {
      const y = ground.positions[i+1]!, z = ground.positions[i+2]!;
      if (z >= 0 && z < .5 && y === SEA_Y - .033) toe.add(z);
      if (y === GROUND_SLAB_Y && z >= 0 && z < .5) expect(z).toBe(0);
    }
    expect(toe.size).toBeGreaterThan(4);
    expect(Math.max(...toe)).toBeLessThan(.14);
    expect(classic.ground.positions.length).toBeLessThan(ground.positions.length);
    expect(buildChunkTerrain(state,0,0,false,true).ground.positions).toEqual(classic.ground.positions);
    expect(buildChunkTerrain(state,0,0,true).ground).toEqual(ground);
  });
});

it('rolls empty river bends, sea banks and an isolated sand tip without adding stone meshes', () => {
  const state = makeState(16,16);
  for (let x=2; x<10; x++) setTerrain(state,x,4,TerrainType.Water,0);
  for (let y=5; y<9; y++) setTerrain(state,9,y,TerrainType.Water,0);
  for (let x=0; x<16; x++) for (let y=10; y<16; y++) setZone(state,x,y,OFF_MAP_ZONE);
  setZone(state,7,12,SAND_ZONE);
  const classic = buildChunkTerrain(state,0,0);
  const rounded = buildChunkTerrain(state,0,0,true);
  // Both kinds of shore stone used to be buried in the ground buffer
  // with their own pigments, invisible to scene object enumeration.
  const palette = (colors: number[]) => {
    const result = new Set<string>();
    for (let i=0; i<colors.length; i+=3) result.add(colors.slice(i,i+3).join());
    return result;
  };
  expect(rounded.ground.index.length).toBeGreaterThan(classic.ground.index.length);
  expect(palette(rounded.ground.colors)).toEqual(palette(classic.ground.colors));
  expect(rounded.water).toEqual(classic.water);
  expect(state.objects.size).toBe(0);
});

it('adds overhanging turf at a right-angle river bend without rounding the editable water polygon', () => {
  const state = makeState(12,12);
  setTerrain(state,6,6,TerrainType.Water,0);
  const classic = buildChunkTerrain(state,0,0);
  const preview = buildChunkTerrain(state,0,0,true);
  expect(preview.water).toEqual(classic.water);
  const pos = preview.ground.positions;
  const bends = new Set<string>();
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i]!, y = pos[i+1]!, z = pos[i+2]!;
    if (y > .068 && y < .077 && Math.abs(x)<.45 && Math.abs(z)<.45) {
      bends.add(Math.sign(x)+','+Math.sign(z));
      expect(surfaceAt(state,x,z)?.kind).toBe('water');
    }
  }
  expect(bends.size).toBe(4);
});

it('rolls beach corners into open water without altering the saved shoreline, picking or chunk joins', () => {
  const state = makeState(32,16);
  for (let x=0; x<32; x++) {
    setZone(state,x,7,SAND_ZONE);
    setZone(state,x,8,OFF_MAP_ZONE);
    setZone(state,x,9,SAND_ZONE);
  }
  setZone(state,14,7,OFF_MAP_ZONE);
  const before = surfaceAt(state,0,.25);
  const slope = (cx: number) => {
    const classic = buildChunkTerrain(state,cx,0);
    const { ground, water } = buildChunkTerrain(state,cx,0,true);
    expect(water).toEqual(classic.water);
    expect(ground.uv?.length).toBe(ground.positions.length/3*2);
    const h = new Map<number,number>();
    for (let i = 0; i < ground.positions.length; i += 3) {
      const x = ground.positions[i]!, z = ground.positions[i+2]!, y = ground.positions[i+1]!;
      if (x === 0 && z>=0 && z<=1) h.set(z,Math.max(h.get(z) ?? -Infinity,y));
    }
    expect(h.get(0)).toBe(GROUND_SLAB_Y);
    expect(h.get(.25)).toBeGreaterThan(SEA_Y);
    expect(h.get(.25)).toBeLessThan(GROUND_SLAB_Y);
    expect(h.get(.5)).toBeLessThan(SEA_Y);
    return h;
  };
  expect(slope(0)).toEqual(slope(1));
  expect(surfaceAt(state,0,.25)).toEqual(before);
  expect(buildChunkTerrain(state,0,0,false,true).ground.positions).toEqual(buildChunkTerrain(state,0,0).ground.positions);
});

it('wraps all four corners of a single sand cell at a chunk crossing without covering any sea centre', () => {
  const state = makeState(32,32);
  for (let y=13; y<=17; y++) for (let x=13; x<=17; x++) setZone(state,x,y,OFF_MAP_ZONE);
  setZone(state,15,15,SAND_ZONE);
  const heights = new Map<string,number>();
  for (const cx of [0,1]) for (const cy of [0,1]) {
    const mesh = buildChunkTerrain(state,cx,cy,true).ground;
    for (let i=0; i<mesh.positions.length; i+=3) {
      const [x,y,z] = mesh.positions.slice(i,i+3) as [number,number,number];
      const key = x+','+z;
      heights.set(key,Math.max(y,heights.get(key) ?? -Infinity));
    }
  }
  for (const x of [-1.25,.25]) for (const z of [-1.25,.25]) {
    const shoulder = heights.get(x+','+z);
    expect(shoulder).toBeGreaterThan(SEA_Y);
    expect(shoulder).toBeLessThan(GROUND_SLAB_Y);
  }
  for (const x of [-1.5,-.5,.5]) for (const z of [-1.5,-.5,.5]) {
    if (x === -.5 && z === -.5) continue;
    expect(heights.get(x+','+z)).toBeLessThan(SEA_Y);
  }
});

it('closes the river skirt around four exposed corners with no loose edges along the waterline', () => {
  const state = makeState(12,12);
  for (let x=5;x<=7;x++) for (let y=5;y<=7;y++) {
    if (x!==6 || y!==6) setTerrain(state,x,y,TerrainType.Water,0);
  }
  const classic = buildChunkTerrain(state,0,0);
  const { ground, water } = buildChunkTerrain(state,0,0,true);
  expect(water).toEqual(classic.water);
  const perimeter = new Map<string,number>();
  const corners = new Set<string>();
  const roots = new Set<number>();
  const toe = (i: number) => {
    const [x,y,z] = ground.positions.slice(i*3,i*3+3) as [number,number,number];
    if (y!==SEA_Y-.033 || Math.max(Math.abs(x),Math.abs(z)) > .65) return;
    if (Math.abs(x)>.501 && Math.abs(z)>.501) corners.add(Math.sign(x)+','+Math.sign(z));
    roots.add(ground.uv![2*i]!);
    return [x.toFixed(5),z.toFixed(5)].join(',');
  };
  for (let i=0;i<ground.index.length;i+=3) {
    const ends = ground.index.slice(i,i+3).map(toe).filter(Boolean);
    if (ends.length!==2) continue;
    const k = ends.sort().join('/');
    perimeter.set(k,1+(perimeter.get(k) ?? 0));
  }
  expect(corners.size).toBe(4);
  expect(roots.size).toBeGreaterThan(8);
  expect(perimeter.size).toBeGreaterThanOrEqual(32);
  expect([...perimeter.values()].every(n=>n===2)).toBe(true);
});

it('starts an outward river turn before the dry grid corner and keeps the toe outside the slab', () => {
  const state = makeState(12,12);
  for (let y=5;y<=7;y++) for (let x=5;x<=7;x++) {
    if (x!==6 || y!==6) setTerrain(state,x,y,TerrainType.Water,0);
  }
  const before = surfaceAt(state,.49,.49);
  const { ground, water } = buildChunkTerrain(state,0,0,true);
  expect(water).toEqual(buildChunkTerrain(state,0,0).water);
  const pos = ground.positions;
  for (const sx of [-1,1]) for (const sz of [-1,1]) {
    const arc = new Map<number,number>();
    for (let i=0;i<pos.length;i+=3) {
      if (pos[i+1] !== SEA_Y-.033) continue;
      const x = sx*pos[i]!, z = sz*pos[i+2]!;
      if (Math.min(x,z)>.35 && Math.max(x,z)<.65) arc.set(x,z);
    }
    const samples = [...arc].sort(([a],[b])=>a-b);
    // The same four facets as before now cover a wider approach.
    expect(samples).toHaveLength(5);
    expect(samples[0]![0]).toBeLessThan(.4);
    expect(samples[4]![1]).toBeLessThan(.4);
    expect(samples[2]![0]).toBeCloseTo(samples[2]![1],5);
    expect(samples[2]![0]).toBeLessThan(.565);
    for (const [x,z] of samples) {
      expect(Math.max(x,z)).toBeGreaterThan(.5);
      expect(Math.max(x,z)).toBeLessThan(.64);
    }
  }
  expect(surfaceAt(state,.49,.49)).toEqual(before);
});

it('backs the beach slope with a single vertical wall instead of an intersecting second bevel', () => {
  const state = makeState(16,16);
  for (let x=0; x<16; x++) {
    setZone(state,x,7,SAND_ZONE);
    setZone(state,x,8,OFF_MAP_ZONE);
  }
  const preview = buildChunkTerrain(state,0,0,true);
  const points = preview.ground.positions;
  let wall = 0, slope = 0;
  for (let i=0; i<points.length; i+=3) {
    const x = points[i]!, y = points[i+1]!, z = points[i+2]!;
    if (Math.abs(x)>6 || z<0 || z>.25) continue;
    if (z===0 && y<SEA_Y) wall++;
    if (z===.125 && y>SEA_Y) slope++;
    expect(y).not.toBe(SEA_Y-.033);
  }
  expect(wall).toBeGreaterThan(10);
  expect(slope).toBeGreaterThan(10);
  expect(preview.water).toEqual(buildChunkTerrain(state,0,0).water);
});

it('matches all six beach segments at both sides of a chunk join, keeping classic shores straight', () => {
  const state = makeState(32,16);
  for (let y=5;y<=9;y++) for (let x=14;x<=17;x++) setZone(state,x,y,OFF_MAP_ZONE);
  setZone(state,15,7,SAND_ZONE);
  const before = [surfaceAt(state,-.01,-.5),surfaceAt(state,.01,-.5)];
  const seam = (cx: number,rounded: boolean) => {
    const {positions:p,index} = buildChunkTerrain(state,cx,0,rounded).ground;
    const segments = new Set<string>();
    for (let i=0;i<index.length;i+=3) {
      const ends = index.slice(i,i+3).filter(k => p[3*k]===0 && p[3*k+1]===GROUND_SLAB_Y)
        .map(k => p[3*k+2]!+1).filter(t => t>=0 && t<=1).sort();
      if (ends.length === 2) segments.add(ends.join('/'));
    }
    return [...segments].sort();
  };
  const edge = seam(0,true);
  expect(edge).toHaveLength(6);
  expect(seam(1,true)).toEqual(edge);
  expect(seam(0,false)).toEqual(['0/1']);
  expect(seam(1,false)).toEqual([]);
  expect([surfaceAt(state,-.01,-.5),surfaceAt(state,.01,-.5)]).toEqual(before);
});

it('keeps the curved grass edge below the dry crown, including both sides of narrow inlets', () => {
  const state = makeState(16,16);
  for (let i=3; i<12; i++) {
    setTerrain(state,i,7,TerrainType.Water,0);
    setTerrain(state,7,i,TerrainType.Water,0);
  }
  const { ground, water } = buildChunkTerrain(state,0,0,true);
  expect(water).toEqual(buildChunkTerrain(state,0,0).water);
  let blades = 0;
  for (let i=0; i<ground.positions.length; i+=3) {
    const [r,g,b] = ground.colors.slice(i,i+3);
    if (g! <= Math.max(r!,b!)) continue;
    const h = ground.positions[i+1]!;
    expect(h).toBeLessThanOrEqual(GROUND_SLAB_Y);
    if (h > 0 && h < GROUND_SLAB_Y) blades++;
  }
  expect(blades).toBeGreaterThan(0);
});

it('matches both edges of a rounded river wall where its bend and run meet across a bucket', () => {
  const state = makeState(32,32);
  for (let y=16; y<19; y++) for (let x=16; x<19; x++) setTerrain(state,x,y,TerrainType.Water,0);
  const seam = (cx: number) => {
    const { ground, water } = buildChunkTerrain(state,cx,0,true);
    expect(water).toEqual(buildChunkTerrain(state,cx,0).water);
    const { positions, index } = ground;
    const edges = [];
    for (let i=0; i<index.length; i+=3) {
      const points = index.slice(i,i+3).map(k=>positions.slice(3*k,3*k+3) as [number,number,number]);
      const ends = points.filter(([x,,z]) => x===0 && z>-.5 && z<-.35);
      if (ends.length!==2 || !ends.some(([,y]) => y===SEA_Y-.033) || !ends.some(([,y]) => y>0)) continue;
      // Either side arrives at the seam nearly tangent to the +X run.
      const [x,y,z] = points.find(([px]) => px!==0)!;
      const near = ends.find(([,py]) => Math.abs(py-y)<.05)!;
      expect(Math.abs(z-near[2])/Math.abs(x)).toBeLessThan(.15);
      edges.push(ends.sort((a,b)=>a[1]-b[1]));
    }
    return edges;
  };
  const bend = seam(0);
  expect(bend).toHaveLength(1);
  expect(bend).toEqual(seam(1));
});

it('bridges a run of single-cell steps with a diagonal and two watertight fillets', () => {
  const state = makeState(32,32);
  for (let row=-7; row<=7; row++) for (let x=-2; x<=2; x++) {
    setTerrain(state,16-row+x,16+row,TerrainType.Water,0);
  }
  const skirt = new Map<string,number>();
  const bends = new Set<number>();
  for (const cx of [0,1]) for (const cz of [0,1]) {
    const { ground, water } = buildChunkTerrain(state,cx,cz,true);
    expect(water).toEqual(buildChunkTerrain(state,cx,cz).water);
    const { positions:p, index } = ground;
    for (let i=0;i<index.length;i+=3) {
      const ends = index.slice(i,i+3).filter(k => p[3*k+1]===SEA_Y-.033)
        .map(k => p[3*k]!.toFixed(5)+','+p[3*k+2]!.toFixed(5));
      if (ends.length!==2) continue;
      const edge = ends.sort().join('/');
      skirt.set(edge,1+(skirt.get(edge) ?? 0));
    }
    for (let i=0;i<p.length;i+=3) {
      // Left-hand bank, away from the two ends. Every step has a
      // half-grid root and a diagonal centre just under the dry crest.
      const x = p[i]!, y = p[i+1]!, z = p[i+2]!;
      const row = Math.round(z+.5);
      if (Math.abs(row)>5 || Math.abs(y-(GROUND_SLAB_Y-.011))>1e-7) continue;
      const dx = x+row+2.5, dz = z-row+.5;
      if (Math.abs(dx-dz)<1e-6 && dx>.18 && dx<.21) bends.add(row);
    }
  }
  expect(bends.size).toBe(11);
  expect(skirt.size).toBeGreaterThan(0);
  expect([...skirt.values()].every(n=>n===2)).toBe(true);
});
