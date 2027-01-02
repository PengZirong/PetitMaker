import * as THREE from 'three';
import { expect, it } from 'vitest';
import { eraseCmd, makeState, setTerrain } from '../../_support/map-state';
import { EventBus } from '../../../core/commands/event-bus';
import { TERRAIN_GRID } from '../../../core/game/profile';
import { cellsOn } from '../../../core/grid/grid-convert';
import { TerrainType } from '../../../core/model/types';
import { createDefaultRegistry } from '../../../rules/index';
import type { EditorEvents } from '../../../state/editing/events';
import { createExecutor } from '../../../state/executor';
import { dirtyChunksFor } from '../../../view/shared/terrain/chunk-dirty';
import { createGridUniforms } from '../../../view/map3d/draw/grid-drape';
import { waterSurfaceY } from '../../../view/map3d/geometry/coords';
import { waterInLine } from '../../../view/map3d/geometry/terrain/chunk-dirty';
import { TerrainLayer3D } from '../../../view/map3d/layers/terrain-layer';
import { waterField } from '../../../view/map3d/water/fields';
import { impactCentres, updateWakes } from '../../../view/map3d/water/wake';

function basin() {
  const state = makeState(16,16);
  for (let x=8; x<12; x++) for (let y=8; y<13; y++) setTerrain(state,x,y,TerrainType.Water,0);
  const level = waterSurfaceY(0);
  const pool = new THREE.BufferGeometry();
  pool.setAttribute('position',new THREE.Float32BufferAttribute([2.5,level,1.5, 1.5,level,3.5],3));
  waterField(pool,state);
  const chunks = new Map([['0,0',{ pool, impacts:[{ x:0, z:0, level, dx:1, dz:0 }] }]]);
  const wake = pool.getAttribute('aWake') as THREE.BufferAttribute;
  return { state, pool, wake, update: () => updateWakes(state,chunks) };
}

it('stops at the dry part of a cut water tile and restores the uncut path', () => {
  const { state, pool, wake, update } = basin();
  const tile = state.cells[9]![9]!.terrain!;
  update();
  const clear = wake.getX(0);
  expect(clear).toBeGreaterThan(0);
  tile.corners = ['tri-SE','square','square','square'];
  update();
  expect(wake.getX(0)).toBe(0);
  tile.corners = ['square','square','square','square'];
  update();
  expect(wake.getX(0)).toBe(clear);
  pool.dispose();
});

it('keeps the open water behind the cut corner of an islet', () => {
  const { state, pool, wake, update } = basin();
  update();
  const clear = wake.getX(0);
  expect(clear).toBeGreaterThan(0);
  state.cells[8]![9]!.terrain = {
    type:TerrainType.None, elevation:0, corners:['square','square','tri-NE','square'],
  };
  update();
  expect(wake.getX(0)).toBe(clear);
  pool.dispose();
});

it('detects short crossings of a solid bank even between half-cell samples', () => {
  const { state, pool, wake, update } = basin();
  update();
  expect(wake.getX(1)).toBeGreaterThan(0);
  setTerrain(state,9,9,TerrainType.Mountain,1);
  update();
  expect(wake.getX(1)).toBe(0);
  pool.dispose();
});

function waterfall() {
  const state = makeState(32,32);
  for (const y of [14,17]) setTerrain(state,14,y,TerrainType.Mountain,1);
  for (const y of [15,16]) {
    setTerrain(state,13,y,TerrainType.Mountain,1);
    setTerrain(state,14,y,TerrainType.Water,1);
    for (let x=15; x<=20; x++) setTerrain(state,x,y,TerrainType.Water,0);
  }
  const scene = new THREE.Scene(), time = { value: 17 };
  const layer = new TerrainLayer3D({
    scene, meshState: () => state, hiddenLayers: () => new Set(),
    numbersShown: () => false, gridUniforms: createGridUniforms(),
  });
  layer.drape();
  layer.buildAll(state);
  const meshes = () => scene.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh);
  const wet = () => meshes().filter(m => m.material === layer.wetMat);
  return { state, time, layer, meshes, wet };
}

it('clears both untouched downstream buckets on cap erase, undo and redo using editor events', () => {
  const { state, time, layer, wet } = waterfall();
  const classic = () => wet().map(m => Array.from(m.geometry.getAttribute('position').array));
  const initial = classic(), key = layer.wetMat.customProgramCacheKey();
  layer.setPreview(true,time);
  layer.flush();
  const bus = new EventBus<EditorEvents>();
  const editor = createExecutor(state,createDefaultRegistry(),bus);
  const off = bus.on('cells-changed', data => {
    const edits = cellsOn(data.cells,TERRAIN_GRID);
    for (const k of dirtyChunksFor([...edits,...waterInLine(state,edits)],32,32)) layer.dirty.add(k);
  });
  const receivers = wet().filter(m => (m.geometry.boundingBox ?? new THREE.Box3().setFromBufferAttribute(
    m.geometry.getAttribute('position') as THREE.BufferAttribute)).min.x >= -.5);
  expect(receivers).toHaveLength(2);
  const values = () => receivers.map(m => Array.from(m.geometry.getAttribute('aWake').array));
  const original = values();
  const versions = () => receivers.map(m => (m.geometry.getAttribute('aWake') as THREE.BufferAttribute).version);
  const before = versions();
  expect(original.every(v => v.some(x => x > 0))).toBe(true);
  const check = (enabled: boolean, n: number) => {
    expect(layer.flush()).toBe(true);
    for (const mesh of receivers) expect(wet()).toContain(mesh);
    expect(values()).toEqual(enabled ? original : original.map(v => v.map(() => 0)));
    expect(versions()).toEqual(before.map(v => v+n));
    expect(layer.flush()).toBe(false);
    expect(versions()).toEqual(before.map(v => v+n));
  };
  expect(editor.execute(eraseCmd([{ x:14, y:14 }])).success).toBe(true);
  check(false,1);
  expect(editor.undo()).toBe(true);
  check(true,2);
  expect(editor.redo()).toBe(true);
  check(false,3);
  expect(editor.undo()).toBe(true);
  check(true,4);
  off();
  layer.setPreview(false,time);
  layer.flush();
  expect(layer.wetMat.customProgramCacheKey()).toBe(key);
  expect(classic()).toEqual(initial);
  expect(wet().every(m => !m.geometry.hasAttribute('aWake'))).toBe(true);
  layer.dispose();
});

it('shares curtain phase across a chunk seam and freezes splash, sheet and pool together', () => {
  const { time, layer, meshes } = waterfall();
  layer.setPreview(true,time);
  layer.flush();
  const falls = meshes().filter(m => m.geometry.hasAttribute('aSprayRise'));
  expect(falls).toHaveLength(2);
  const seam = falls.map(m => {
    const p = m.geometry.getAttribute('position'), pulse = m.geometry.getAttribute('aPulse');
    const field = m.geometry.getAttribute('aWaterField');
    const samples = new Set<string>();
    for (let i=0; i<p.count; i++) {
      if (p.getZ(i) !== -.5) continue;
      samples.add([p.getX(i),p.getY(i),field.getY(i),field.getZ(i),field.getW(i),pulse.getX(i),pulse.getY(i)].join(','));
    }
    return [...samples].sort();
  });
  expect(seam[0]!.length).toBeGreaterThan(5);
  expect(seam[0]).toEqual(seam[1]);
  const spray = meshes().filter(m => m.geometry.hasAttribute('aDrop'));
  expect(spray).toHaveLength(2);
  const compile = (material: THREE.Material) => {
    const shaders = { ...THREE.ShaderLib.lambert, uniforms:{} } as Parameters<typeof material.onBeforeCompile>[0];
    material.onBeforeCompile(shaders, {} as THREE.WebGLRenderer);
    return shaders;
  };
  const sheet = compile(falls[0]!.material as THREE.Material);
  const pool = compile(layer.wetMat);
  const splash = spray[0]!.material as THREE.ShaderMaterial;
  for (const shader of [sheet,pool,splash]) {
    expect(shader.uniforms.uStreamTime).toBe(time);
    expect(shader.fragmentShader).toContain('uStreamTime * uWaterFlags.y');
  }
  expect(splash.vertexShader).toContain('uStreamTime * uWaterFlags.y');
  layer.setWaterOptions({dynamic:false});
  expect(layer.flush()).toBe(false);
  time.value = 601;
  for (const shader of [sheet,pool,splash]) expect(shader.uniforms.uWaterFlags!.value.y).toBe(0);
  layer.setWaterOptions({dynamic:true});
  for (const shader of [sheet,pool,splash]) expect(shader.uniforms.uWaterFlags!.value.y).toBe(1);
  layer.dispose();
});

it('checks cuts inside the near-jet radius, including a rounded corner', () => {
  const { state, pool, update } = basin();
  pool.setAttribute('position',new THREE.Float32BufferAttribute([.5,waterSurfaceY(0),.5],3));
  for (const corner of ['tri-NW','fan'] as const) {
    state.cells[8]![8]!.terrain!.corners = ['square','square','square',corner];
    waterField(pool,state);
    update();
    expect(pool.getAttribute('aWake').getX(0)).toBe(0);
  }
  pool.dispose();
});

it('allows the pierced upper tile at a recessed lip but keeps the adjoining bank solid', () => {
  const state = makeState(16,16), level = waterSurfaceY(1);
  setTerrain(state,8,8,TerrainType.Water,2);
  setTerrain(state,8,9,TerrainType.Mountain,1);
  for (const x of [9,10]) for (const y of [8,9]) setTerrain(state,x,y,TerrainType.Water,1);
  const pool = new THREE.BufferGeometry();
  pool.setAttribute('position',new THREE.Float32BufferAttribute([1.5,level,.5, .5,level,1.5],3));
  waterField(pool,state);
  const impacts = impactCentres([{
    a:[.29,-.5], b:[.29,.5], out:[1,0], source:.54, top:waterSurfaceY(2), landing:level,
    foot:[[.35,-.5],[.35,.5]], start:0, end:0,
  }]);
  updateWakes(state,new Map([['0,0',{pool,impacts}]]));
  const wake = pool.getAttribute('aWake');
  expect(wake.getX(0)).toBeGreaterThan(0);
  expect(wake.getX(1)).toBe(0);
  pool.dispose();
});
