import { makeState, setTerrain } from '../../_support/map-state';
import { buildRoadTrimMeshes } from '../../../view/map3d/geometry/roads/road-mesh';
import { roadMaterialSettled } from '../../../view/shared/road/material';
import { trailOutline } from '../../../view/map3d/geometry/roads/trail';
import { area2 } from '../../../view/map3d/geometry/mesh-emit';
import type { Pt } from '../../../view/shared/terrain/quadrant-poly';
import { world } from '../../spec/_world';
import { RoadLandings } from '../../../view/map3d/geometry/roads/landings';
import { ROAD_DECAL_LIFT, surfaceY } from '../../../view/map3d/geometry/coords';
import { objectElevation } from '../../../state/objects/object-geometry';
import { TerrainType, type PlacedObject } from '../../../core/model/types';

import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { RoadSurfaces3D, remodelRoadSurface } from '../../../view/map3d/layers/road-surfaces';
import { roadFinish, softenRoadEdge } from '../../../view/map3d/draw/road-edge';

// CanvasTexture only needs a stable image; the tests compare uploaded
// geometry, texture identity and shader composition without decoding PNGs.
vi.mock('../../../view/shared/road/material-texture', () => ({
  roadMaterialTexture: () => ({width:512,height:512}),
}));

it('restricts garden and trail finishes to their stock road material and native repeat', () => {
  const image = 'path-garden-stone';
  expect(roadFinish(image, { kind: 'image', image, repeat: 2.5 })).toBe('garden');
  expect(roadFinish('path-rustic-dirt', { kind: 'image', image: 'path-rustic-dirt', repeat: 2 })).toBe('earth');
  expect(roadFinish(image, { kind: 'image', image, repeat: 3 })).toBeUndefined();
  expect(roadFinish(image, { kind: 'image', image: 'personal', repeat: 2.5 })).toBeUndefined();
  expect(roadFinish('personal', { kind: 'image', image, repeat: 2.5 })).toBeUndefined();
  expect(roadFinish(image, { kind: 'vector', paths: [], repeat: 2.5 })).toBeUndefined();
  expect(roadFinish(image)).toBeUndefined();
});

it.each([
  ['path-garden-stone', 2.5],
  ['path-rustic-dirt', 2],
  ['path-cobblestone', 3],
  ['path-urban-asphalt', 2],
  ['print-leaves-summer', 1],
] as const)('preserves the sampled %s artwork through HQ switches', (image, repeat) => {
  const texture = new THREE.Texture();
  texture.repeat.setScalar(1 / repeat);
  texture.flipY = false;
  const mat = new THREE.MeshLambertMaterial({ map: texture });
  const clock = { value: 12 };
  function source() {
    const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as Parameters<THREE.Material['onBeforeCompile']>[0];
    mat.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    return { key: mat.customProgramCacheKey(), ...shader };
  }
  softenRoadEdge(mat, false, undefined, clock);
  const classic = source();
  const finish = roadFinish(image, { kind: 'image', image, repeat });
  const plain = image === 'path-urban-asphalt' || image === 'print-leaves-summer';
  expect(!!finish).toBe(!plain);
  softenRoadEdge(mat, true, finish, clock);
  const hq = source();
  expect(hq.key).not.toBe(classic.key);
  expect(hq.uniforms.uRoadTime).toBe(clock);
  expect(hq.fragmentShader).toContain('#define CLOUD_TIME uRoadTime');
  expect(hq.fragmentShader).toContain('#include <map_fragment>');
  // The road hook runs after texture sampling. A map can remain bound even when
  // procedural paving completely overwrites its colour.
  const hook = hq.fragmentShader.split('#include <map_fragment>')[1]!.split('#include <alphamap_fragment>')[0]!;
  expect(hook).toContain('float roadOpacity = diffuseColor.a;');
  expect(hook.indexOf('float roadOpacity')).toBeLessThan(hook.indexOf('#include <color_fragment>'));
  expect(hook).toContain('float a = vColor.a;');
  expect(hook).toContain('diffuseColor.a = roadOpacity * smoothstep(0., 1., a);');
  expect(hook).not.toMatch(/diffuseColor(?!\.a\b)/);
  expect(hq.fragmentShader).not.toContain('roadNoise');
  expect(hq.vertexShader).toBe(classic.vertexShader);
  softenRoadEdge(mat, true, finish, clock, { remodel: true });
  const optional = source();
  if (plain) expect(optional).toEqual(hq);
  else {
    expect(optional.key).not.toBe(hq.key);
    const edge = optional.fragmentShader.split('#include <map_fragment>')[1]!;
    expect(edge).toContain('a >= .998 && a < 1.');
    expect(edge).toContain('a <= .024 && a > 0.');
    expect(edge.indexOf('diffuseColor.a = roadOpacity;')).toBeLessThan(edge.indexOf('roadNoise('));
  }
  softenRoadEdge(mat, true, finish, clock);
  expect(source()).toEqual(hq);
  expect(mat.map).toBe(texture);
  expect(texture.repeat.toArray()).toEqual([1 / repeat, 1 / repeat]);
  expect(texture.flipY).toBe(false);
  softenRoadEdge(mat, false, finish, clock);
  const returned = source();
  expect(returned).toEqual(classic);
  expect(returned.fragmentShader).not.toContain('uRoadTime');
  expect(returned.uniforms.uRoadTime).toBe(clock);
  clock.value = 2;
  expect(hq.uniforms.uRoadTime?.value).toBe(2);
  expect(returned.uniforms.uRoadTime?.value).toBe(2);
  mat.dispose();
  texture.dispose();
});

it('uses the moving sill frame solely for outgoing light on stock paved receivers', () => {
  const mat = new THREE.MeshLambertMaterial();
  const frame = {value:new THREE.Matrix4().makeTranslation(12,0,2)};
  function compile(preview: boolean, stock: 'garden' | undefined, remodel = false) {
    softenRoadEdge(mat,preview,stock,undefined,{ remodel, porch: frame });
    const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as Parameters<THREE.Material['onBeforeCompile']>[0];
    mat.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    return shader;
  }
  const stock = compile(true,'garden');
  expect(stock.uniforms.uRoadPorch).toBe(frame);
  const shader = stock.fragmentShader;
  const spill = shader.slice(shader.indexOf('if (uRoadPorch'),shader.indexOf('#include <opaque_fragment>'));
  expect(spill).toContain('abs(q.y) < .025');
  expect(spill).toContain('outgoingLight += diffuseColor.rgb');
  expect(spill).not.toMatch(/texture|diffuseColor\.a|discard|vMapUv/);
  const custom = compile(true,undefined);
  expect(custom.uniforms.uRoadPorch).not.toBe(frame);
  expect(custom.uniforms.uRoadPorch!.value.elements[15]).toBe(0);
  const classic = compile(false,'garden');
  expect(classic.uniforms.uRoadPorch).toBe(frame);
  expect(classic.fragmentShader).not.toContain('uRoadPorch');
  expect(compile(true,'garden',true).fragmentShader).not.toContain('uRoadPorch');
  mat.dispose();
});

it.each(['path-garden-stone','path-rustic-dirt','path-cobblestone'])(
  'keeps the full Classic %s mesh across lighting switches, rebuilds and remodel resets', async catalogId => {
    await roadMaterialSettled();
    const scene = new THREE.Scene(), state = makeState();
    const owed = vi.fn(), clock = {value:3};
    const layer = new RoadSurfaces3D({
      scene, state: () => state, hiddenLayers: () => new Set(), maxAnisotropy: () => 1,
      disposed: () => false, requestRender: () => {}, rebuildOwed: owed, clock,
    });
    for (const [x,y] of [[5,5],[6,5],[6,6],[7,6]] as const) {
      const id = x+','+y;
      state.objects.set(id,{id,catalogId,position:{x,y},rotation:0,elevation:0});
    }
    const span: PlacedObject = {id:'span',catalogId:'bridge-plank',position:{x:8,y:6},spanLength:4,rotation:0,elevation:0};
    state.objects.set(span.id,span);
    const mesh = () => scene.children[0] as THREE.Mesh<THREE.BufferGeometry,THREE.MeshLambertMaterial>;
    const snapshot = () => {
      const geo = mesh().geometry;
      return [geo.index!.array, ...['position','uv','color'].map(k=>geo.getAttribute(k).array)];
    };
    layer.rebuild();
    const original = snapshot(), first = mesh(), map = first.material.map;
    expect(map).toBeTruthy();
    expect(first.geometry.getAttribute('color').itemSize).toBe(4);
    layer.setPreview(true);
    expect(owed).not.toHaveBeenCalled();
    expect(mesh()).toBe(first);
    const key = mesh().material.customProgramCacheKey();
    expect(layer.affectsLandings({removed:['span']})).toBe(false);
    layer.rebuild();
    expect(snapshot()).toEqual(original);
    layer.setPreview(true,true);
    expect(owed).toHaveBeenCalledTimes(1);
    layer.rebuild();
    expect(layer.affectsLandings({removed:['span']})).toBe(true);
    expect(mesh().material.customProgramCacheKey()).not.toBe(key);
    expect(snapshot()).not.toEqual(original);
    layer.setPreview(true,true);
    expect(owed).toHaveBeenCalledTimes(1);
    layer.setPreview(true);
    expect(owed).toHaveBeenCalledTimes(2);
    layer.rebuild();
    expect(snapshot()).toEqual(original);
    expect(mesh().material.customProgramCacheKey()).toBe(key);
    expect(mesh().material.map).toBe(map);
    layer.setPreview(false);
    expect(owed).toHaveBeenCalledTimes(2);
    expect(snapshot()).toEqual(original);
    // Switching to Classic leaves the saved option enabled, but its
    // geometry and shader must both be restored for the comparison.
    layer.setPreview(true,true);
    layer.rebuild();
    layer.setPreview(false,true);
    expect(owed).toHaveBeenCalledTimes(4);
    layer.rebuild();
    expect(snapshot()).toEqual(original);
    expect(mesh().material.customProgramCacheKey()).toBe('road-edge');
    expect(layer.affectsLandings({added:[span]})).toBe(false);
    layer.clear();
    layer.dispose();
  },
);

it('keeps asphalt bands, grid phase and overlaid print rotation intact even in remodel', async () => {
  await roadMaterialSettled();
  const state = makeState();
  const asphalt = 'path-urban-asphalt', print = 'print-leaves-summer';
  for (let x = 3; x <= 5; x++) for (let y = 3; y <= 5; y++) {
    const id = x + ',' + y;
    state.objects.set(id, { id, catalogId: asphalt, position: { x, y }, rotation: 0, elevation: 0 });
  }
  state.objects.set('print', { id: 'print', catalogId: print, position: { x: 4, y: 4 }, rotation: 90, elevation: 0 });
  const classic = buildRoadTrimMeshes(state);
  const hq = buildRoadTrimMeshes(state, undefined, undefined, undefined, { surface: remodelRoadSurface });
  expect(hq).toEqual(classic);
  const bands = hq.filter(p => p.material === asphalt).map(p => p.pattern);
  expect(bands).toContain('slabs');
  expect(bands).toContain(undefined);
  expect(bands).toContainEqual({ kind: 'image', image: asphalt, repeat: 2 });
  const decal = hq.find(p => p.material === print)!;
  expect(decal.pattern).toEqual({ kind: 'image', image: print, repeat: 1 });
  expect(decal.mesh.alpha).toEqual([1, 1, 1, 1]);
  expect(decal.mesh.uv!.map(v => Math.round(v))).toEqual([0, 1, 1, 1, 1, 0, 0, 0]);
});

it('widens only the remodel feather of stock roads while preserving the original definition', () => {
  const id = 'path-garden-stone';
  const edge = { color: '#ffffff', pattern: { kind: 'image' as const, image: id, repeat: 2.5 } };
  const original = { feather: .065, edge, layers: [] };
  const first = remodelRoadSurface(id, original);
  expect(first).toBe(remodelRoadSurface(id, original));
  expect(first.edge).toBe(edge);
  expect(first.feather).toBeGreaterThan(original.feather);
  expect(original.feather).toBe(.065);
  expect(remodelRoadSurface('personal', original)).toBe(original);
  const banded = { ...original, layers: [{ ...edge, inset: .15 }] };
  expect(remodelRoadSurface(id, banded)).toBe(banded);
});

it('seals both bridge ends and the rotated porch only at the walkable level', () => {
  const { state } = world();
  const bridge: PlacedObject = { id: 'span', catalogId: 'bridge-plank', position: { x: 55, y: 46 }, spanLength: 6, rotation: 0, elevation: 0 };
  const villa: PlacedObject = { id: 'villa', catalogId: 'building-myhouse', position: { x: 56, y: 39 }, rotation: 90, elevation: 0 };
  state.objects.set(bridge.id, bridge);
  state.objects.set(villa.id, villa);
  const landings = new RoadLandings(state, { x: -50, z: -40 });
  const y = surfaceY(objectElevation(state, bridge)) + ROAD_DECAL_LIFT;
  expect(landings.coverage([5, 6.5], y)).toBe(1);
  expect(landings.coverage([11, 6.5], y)).toBe(1);
  expect(landings.coverage([5, 6.5], y + 1)).toBe(0);
  expect(landings.coverage([8, 6], y)).toBe(0);
  const porch = surfaceY(objectElevation(state, villa)) + ROAD_DECAL_LIFT;
  expect(landings.coverage([6, 1.5], porch)).toBe(1);
  expect(landings.coverage([11, 1.5], porch)).toBe(0);
  const stops = landings.stops([6, 5], [6, -5], porch);
  expect(stops.map(t => Math.round(landings.coverage([6, 5 - 10 * t], porch)))).toEqual([0, 1, 1, 0]);
});

it('rounds both sides of a stepped dirt path without leaking beyond its grid or inverting its feather', () => {
  const steps: Pt[] = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 1], [3, 1], [3, 2], [1, 2], [1, 1], [0, 1]];
  const rounded = trailOutline(steps, () => false)!;
  expect(rounded).toEqual(trailOutline(steps, () => false));
  const { outer, core } = rounded;
  expect(outer.length).toBe(core.length);
  expect(Math.min(...outer.map(([x, z]) => x + z))).toBeGreaterThan(.24);
  expect(core.some(([x, z]) => x < 1.36 && x > 1.12 && z < .89 && z > .64)).toBe(true);
  for (let i = 0; i < outer.length; i++) {
    const j = (i + 1) % outer.length;
    expect(area2(outer[i]!, outer[j]!, core[j]!)).toBeGreaterThan(0);
    expect(area2(outer[i]!, core[j]!, core[i]!)).toBeGreaterThan(0);
    for (const [x, z] of [outer[i]!, core[i]!]) {
      expect(x >= 0 && z >= 0 && x <= 3 && z <= 2).toBe(true);
      expect(x < 1 && z > 1 || x > 2 && z < 1).toBe(false);
    }
  }
});

it('leaves a half-cell flush at landings, varies straight grass margins and preserves authored cuts', () => {
  const strip: Pt[] = [[0, 0], [6, 0], [6, 1], [0, 1]];
  const { outer, core } = trailOutline(strip, p => p[0] === 0)!;
  const end = outer.filter(([x]) => x === 0).map(p => p[1]);
  expect(Math.max(...end) - Math.min(...end)).toBeCloseTo(.5);
  const margin = core.filter(([x, z]) => x > 1 && x < 5 && z < .5).map(p => p[1]);
  expect(Math.max(...margin) - Math.min(...margin)).toBeGreaterThan(.06);
  expect(trailOutline([[0, 0], [1, 0], [2, 1], [0, 1]], () => false)).toBeUndefined();
});

it('replaces the full square core only for remodel trail bends and keeps the stock tiling at the bridge', async () => {
  await roadMaterialSettled();
  const state = makeState();
  const catalogId = 'path-rustic-dirt';
  for (const [x, y] of [[5, 5], [6, 5], [6, 6], [7, 6]] as const) {
    const id = String(state.objects.size);
    state.objects.set(id, { id, catalogId, position: { x, y }, rotation: 0, elevation: 0 });
  }
  state.objects.set('bridge', { id: 'bridge', catalogId: 'bridge-plank', position: { x: 8, y: 6 }, spanLength: 4, rotation: 0, elevation: 0 });
  const classic = () => buildRoadTrimMeshes(state)[0]!;
  const original = classic();
  const hq = buildRoadTrimMeshes(state, undefined, undefined, undefined, { surface: remodelRoadSurface })[0]!;
  expect(hq.pattern).toEqual(original.pattern);
  expect(hq.pattern).toMatchObject({ image: catalogId, repeat: 2 });
  expect(classic()).toEqual(original);
  const { uv, alpha } = hq.mesh;
  const edge = alpha!.map((a, i) => ({ a, x: uv![i * 2]!, y: uv![i * 2 + 1]! }));
  expect(edge.some(p => p.a === 1 && p.x === 8 && p.y > 6 && p.y < 7)).toBe(true);
  expect(edge.some(p => p.x > 7 && p.y < 6)).toBe(false);
  expect(edge.some(p => p.x < 6 && p.y > 6)).toBe(false);
  expect(Math.min(...edge.map(p => p.x + 1 - p.y))).toBeGreaterThan(.22);
});

it('varies stone shoulders within the plot while preserving the bridge end and winding', () => {
  const strip: Pt[] = [[0,0],[5,0],[5,1],[0,1]];
  const {outer,core} = trailOutline(strip, p => p[0] === 0, true)!;
  const end = outer.filter(([x]) => x === 0).map(p => p[1]);
  expect(Math.max(...end) - Math.min(...end)).toBeGreaterThan(.8);
  for (let i=0;i<outer.length;i++) {
    const j = (i+1)%outer.length;
    expect(area2(outer[i]!,outer[j]!,core[j]!)).toBeGreaterThan(0);
    expect(area2(outer[i]!,core[j]!,core[i]!)).toBeGreaterThan(0);
    expect(core[i]![1]).toBeGreaterThan(0);
    expect(core[i]![1]).toBeLessThan(1);
  }
});

it('bridges only the uphill half-cell at a facing park stair, including rotations', () => {
  const state = makeState();
  const y = surfaceY(1) + ROAD_DECAL_LIFT;
  for (const rotation of [0,90,180,270] as const) {
    const vert = rotation % 180 === 0;
    const p = (a: number,b: number): Pt => vert ? [b,a] : [a,b];
    const [x,z] = p(4.5,6);
    state.objects.set('stair',{ id:'stair', catalogId:'ramp-park-steps', position:{x,y:z}, elevation:1, rotation });
    const edge = rotation < 180 ? 4 : 8;
    const gap = rotation < 180 ? .5 : -.5;
    const land = new RoadLandings(state,{x:0,z:0});
    const a = p(edge,6), b = p(edge,8), inner = p(edge-gap,6);
    expect(land.tread(a,b,inner,y)).toEqual([b,a,p(edge+gap,6),p(edge+gap,8)]);
    const left = p(edge,6.25), right = p(edge,7.75);
    expect(land.tread(left,right,inner,y)).toEqual([right,left,p(edge+gap,6),p(edge+gap,8)]);
    expect(land.tread(left,p(edge,6.75),inner,y)?.slice(2)).toEqual([p(edge+gap,6.25),p(edge+gap,6.75)]);
    expect(land.tread(a,b,inner, surfaceY(0)+ROAD_DECAL_LIFT)).toBeUndefined();
    expect(land.tread(a,b,p(edge+gap,6),y)).toBeUndefined();
    expect(land.tread(a,p(edge+.5,8),inner,y)).toBeUndefined();
    expect(land.tread(a,p(edge,9),inner,y)).toBeUndefined();
  }
});

it('meets the original park stair without adding a road solid over its buried tread', async () => {
  await roadMaterialSettled();
  for (const rotation of [0, 90, 180, 270] as const) {
    const state = makeState();
    const vertical = rotation % 180 === 0;
    const reverse = rotation >= 180;
    const position = (along: number, across: number) => vertical
      ? { x: across, y: along } : { x: along, y: across };
    for (let i = 0; i < 3; i++) for (let j = 6; j <= 8; j++) {
      const p = position(reverse ? 7+i : 5-i, j);
      setTerrain(state, p.x, p.y, TerrainType.Mountain, 1);
    }
    state.objects.set('flight', { id: 'flight', catalogId: 'ramp-park-steps',
      position: position(4.5,6), elevation: 1, rotation });
    for (const j of [6,7]) {
      const id = 'p'+j;
      state.objects.set(id, { id, catalogId: 'path-cobblestone',
        position: position(reverse ? 8 : 3,j), elevation: 1, rotation: 0 });
    }
    const build = (preview = true, hidden?: Set<number>) => buildRoadTrimMeshes(state, hidden,
      undefined, undefined, { surface: preview ? remodelRoadSurface : undefined });
    expect(build(false).some(p => p.mound)).toBe(false);
    expect(build(true,new Set([1]))).toHaveLength(0);
    const parts = build();
    expect(parts.map(p => p.material)).toEqual(['path-cobblestone']);
    expect(parts.some(p => p.mound)).toBe(false);
    const road = parts.find(p => p.material === 'path-cobblestone')!.mesh;
    const ends = road.alpha!.flatMap((a, i) => {
      const u = road.uv![2*i]!, v = road.uv![2*i+1]!;
      return a && (vertical ? v : u) === (reverse ? 7.5 : 4.5) ? [vertical ? u : v] : [];
    });
    expect([Math.min(...ends),Math.max(...ends)]).toEqual([6,8]);
  }
});

it('tucks the facing cobbles under both lightwood end boards only within the bridge width', () => {
  const state = makeState();
  const y = surfaceY(0) + ROAD_DECAL_LIFT;
  for (const rotation of [0,90] as const) {
    state.objects.set('span', { id: 'span', catalogId: 'bridge-light-wood', position: { x: 4, y: 4 },
      rotation, spanLength: 5, elevation: 0 });
    const p = (a: number, b: number): Pt => rotation === 0 ? [a,b] : [b,a];
    const land = new RoadLandings(state, { x: 0, z: 0 });
    for (const [plane, sign] of [[4,1],[9,-1]] as const) {
      const a = p(plane,4), b = p(plane,5), inset = p(plane-sign,4);
      const edge = plane + sign*.02;
      expect(land.coverage(p(plane,4.5), y)).toBe(1);
      expect(land.coverage(p(plane,3.5), y)).toBe(0);
      expect(land.tread(a,b,inset,y)).toEqual([b,a,p(edge,4),p(edge,5)]);
      expect(land.tread(a,b,inset,y+1)).toBeUndefined();
      expect(land.tread(a,p(plane,3),inset,y)).toBeUndefined();
    }
    expect(land).not.toHaveProperty('caps');
  }
});

it('draws only the authored dirt and prints without extra verge solids', async () => {
  await roadMaterialSettled();
  const state = makeState(20,20);
  const catalogId = 'path-rustic-dirt';
  for (let x=2; x<18; x++) {
    const id = String(x);
    state.objects.set(id, { id, catalogId, position: { x, y: 7 }, rotation: 0, elevation: 0 });
  }
  const build = (hidden?: Set<number>, offsets?: Map<string, { dx: number; dz: number }>) =>
    buildRoadTrimMeshes(state,hidden,offsets,undefined,{ surface: remodelRoadSurface });
  const moving = new Map([...state.objects.keys()].map(id => [id,{ dx: 0, dz: .4 }]));
  expect(build(new Set([0]))).toHaveLength(0);
  for (const parts of [buildRoadTrimMeshes(state),build(),build(undefined,moving)]) {
    expect(parts).toHaveLength(1);
    const road = parts[0]!;
    expect(road.mound).toBeFalsy();
    expect(road.pattern).toMatchObject({ kind:'image',image:catalogId,repeat:2 });
    expect(road.mesh.index.length).toBeGreaterThan(0);
    const y = surfaceY(0)+ROAD_DECAL_LIFT;
    expect(road.mesh.positions.every((v,i)=>i%3!==1 || v===y)).toBe(true);
  }
  for (let x=2; x<18; x++) {
    const id = 'print'+x;
    state.objects.set(id, { id, catalogId: 'print-leaves-summer', position: { x, y: 7 }, rotation: 0, elevation: 0 });
  }
  state.objectsVersion++;
  const printed = build();
  expect(printed.map(p=>p.material)).toEqual([catalogId,'print-leaves-summer']);
  expect(printed[1]!.mesh.index).toHaveLength(16*6);
  expect(printed[1]!.mesh.uv).toEqual(buildRoadTrimMeshes(state)[1]!.mesh.uv);
});

it('keeps the original coverage for every clamped remodel edge even at maximum noise', () => {
  const f = Math.fround;
  // Include 1 minus one float ULP, not just 8-bit alpha steps.
  const points = [f(.998), f(1 - 2 ** -24), f(.024), f(2 ** -24)];
  for (let i = 1; i < 65536; i++) points.push(f(i / 65536));
  let low = 0, high = 0;
  for (const a of points) {
    const margin = f(f(4 * a) * f(1 - a));
    if (a <= f(.024)) low = Math.max(low, f(a + f(margin * .52001)));
    if (a >= f(.998)) high = Math.max(high, 1 - f(a - f(margin * .85001)));
  }
  expect(low).toBeLessThan(.075);
  expect(1 - high).toBeGreaterThan(.99);
});
