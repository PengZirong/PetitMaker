import * as THREE from 'three';
import { expect, it } from 'vitest';
import { makeState, setTerrain } from '../../_support/map-state';
import { TerrainType } from '../../../core/model/types';
import { createGridUniforms } from '../../../view/map3d/draw/grid-drape';
import { waterSurfaceY } from '../../../view/map3d/geometry/coords';
import { TerrainLayer3D } from '../../../view/map3d/layers/terrain-layer';
import { waterField } from '../../../view/map3d/water/fields';
import { updateWakes } from '../../../view/map3d/water/wake';
import { bindWater } from '../../../view/map3d/water/material';

it('propagates through a shared edge, clears an untouched receiver, and restores Classic', () => {
  const state = makeState(32,16);
  for (const [x,z] of [[13,7],[14,6],[14,8]] as const) setTerrain(state,x,z,TerrainType.Mountain,1);
  const source = (tier: number) => setTerrain(state,14,7,TerrainType.Water,tier);
  source(1);
  for (let x=15;x<=21;x++) setTerrain(state,x,7,TerrainType.Water,0);
  const scene = new THREE.Scene(), time = { value: 2 };
  const layer = new TerrainLayer3D({
    scene, meshState: () => state, hiddenLayers: () => new Set(),
    numbersShown: () => false, gridUniforms: createGridUniforms(),
  });
  const pools = () => scene.children.flatMap(o =>
    o instanceof THREE.Mesh && o.material === layer.wetMat ? [o.geometry as THREE.BufferGeometry] : []);
  const read = (g: THREE.BufferGeometry, x: number) => {
    const p = g.getAttribute('position'), wake = g.getAttribute('aWake');
    const samples = new Set<number>();
    for (let i=0;i<p.count;i++) {
      if (p.getX(i) === x && Math.abs(p.getY(i)-waterSurfaceY(0)) < .001) samples.add(wake.getX(i));
    }
    return [...samples].sort();
  };
  layer.drape();
  layer.buildAll(state);
  const classic = () => pools().map(g => Array.from(g.getAttribute('position').array));
  const initial = classic();
  layer.setPreview(true,time);
  layer.flush();
  const all = pools();
  expect(all).toHaveLength(2);
  const receiver = all.find(g => read(g,1.5).length)!;
  const seam = read(receiver,-.5);
  expect(seam).toEqual(read(all.find(g => g !== receiver)!,-.5));
  expect(seam[0]).toBeGreaterThan(read(receiver,1.5)[0]!);
  expect(read(receiver,1.5)[0]).toBeGreaterThan(0);
  expect(read(receiver,4.5)).toEqual([0]);
  for (const tier of [0,1]) {
    source(tier);
    layer.dirty.add('0,0');
    layer.flush();
    expect(pools()).toContain(receiver);
    expect(read(receiver,-.5)).toEqual(tier ? seam : [0]);
  }
  layer.setWaterOptions({ waterfall:false });
  layer.flush();
  for (const g of pools()) expect(g.getAttribute('aWake').array.every(v => v === 0)).toBe(true);
  layer.setPreview(false,time);
  layer.flush();
  expect(classic()).toEqual(initial);
  for (const g of pools()) expect(g.hasAttribute('aWake')).toBe(false);
  layer.dispose();
});

it('blocks a pulse at dry ground, another tier and the rear of the fall in all directions', () => {
  for (const [dx,dz] of [[0,1],[1,0],[0,-1],[-1,0]] as const) {
    const state = makeState(16,16);
    for (let i=-2;i<=3;i++) setTerrain(state,8+i*dx,8+i*dz,TerrainType.Water,0);
    const level = waterSurfaceY(0);
    const pool = new THREE.BufferGeometry();
    pool.setAttribute('position',new THREE.Float32BufferAttribute([
      2*dx,level,2*dz, 2*dx,waterSurfaceY(1),2*dz, -2*dx,level,-2*dz,
    ],3));
    waterField(pool,state);
    const chunks = new Map([['0,0',{ pool,impacts:[{ x:0,z:0,level,dx,dz }] }]]);
    const wake = pool.getAttribute('aWake') as THREE.BufferAttribute;
    updateWakes(state,chunks);
    expect(wake.getX(0)).toBeGreaterThan(0);
    expect(wake.getX(1)).toBe(0);
    expect(wake.getX(2)).toBe(0);
    const version = wake.version;
    updateWakes(state,chunks);
    expect(wake.version).toBe(version);
    setTerrain(state,8+dx,8+dz,TerrainType.Mountain,1);
    updateWakes(state,chunks);
    expect(wake.getX(0)).toBe(0);
    expect(wake.version).toBe(version+1);
    pool.dispose();
  }
});

it('uses the existing pool samples and clock, leaving the ocean and curtain independent', () => {
  const fragment = (fall: boolean, ocean = false) => {
    const material = new THREE.MeshLambertMaterial();
    const shader = { ...THREE.ShaderLib.lambert,uniforms:{} } as Parameters<typeof bindWater>[1];
    bindWater(material,shader,fall,ocean);
    material.dispose();
    return shader.fragmentShader;
  };
  const pool = fragment(false);
  expect(pool).toContain('float t = uStreamTime * uWaterFlags.y;');
  expect(pool).toContain('if (vWake > 0. && uWaterFlags.z > .5');
  const wake = pool.slice(pool.indexOf('if (vWake'),pool.indexOf('outgoingLight = mix(pool,'));
  expect(wake).toContain('bubbleNet*air');
  expect(wake).not.toMatch(/meadowNoise|riverCells|texture|sin\(|cos\(/);
  expect(fragment(false,true)).toContain('const float vWake = 0.;');
  expect(fragment(true)).not.toContain('vWake');
});
