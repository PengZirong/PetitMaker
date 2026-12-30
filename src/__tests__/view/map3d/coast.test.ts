import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { makeState, setZone, setTerrain } from '../../_support/map-state';
import { TerrainType } from '../../../core/model/types';
import { GRASS_ZONE, OFF_MAP_ZONE, RIM_ZONE, SAND_ZONE } from '../../../core/game/zones';
import { createGridUniforms } from '../../../view/map3d/draw/grid-drape';
import { TerrainLayer3D } from '../../../view/map3d/layers/terrain-layer';
import { CoastField } from '../../../view/map3d/water/coast';

it('carries a continuous signed shelf beyond the outer cells, without uploads for inland river edits', () => {
  const state = makeState(32, 16);
  for (let x=0; x<32; x++) setZone(state,x,15,OFF_MAP_ZONE);
  const field = new CoastField(state);
  const { width, height, data } = field.texture.image;
  expect(field.texture.format).toBe(THREE.RGBAFormat);
  const value = (x: number,y: number) => data[4*((y+(height-16)/2)*width+x+(width-32)/2)]!;
  expect(value(16,12)).toBeLessThan(value(16,14));
  expect(value(16,14)).toBeLessThan(128);
  expect(value(16,15)).toBeGreaterThan(128);
  expect(value(16,15)).toBeLessThan(value(16,16));
  expect(value(16,16)).toBeLessThan(value(16,20));
  expect(value(16,15)).toBe(value(15,15));
  const version = field.texture.version;
  setTerrain(state,17,5,TerrainType.Water,0);
  field.updateBucket(state,1,0);
  field.flush();
  expect(field.texture.version).toBe(version);
  setZone(state,16,14,OFF_MAP_ZONE);
  field.updateBucket(state,1,0);
  field.flush();
  expect(field.texture.version).toBe(version+1);
  expect(value(16,14)).toBeGreaterThan(128);
  field.dispose();
});

it('shares one texture per scene and releases it once on each exit and direct HQ disposal', () => {
  const state = makeState(8,8);
  const layer = new TerrainLayer3D({
    scene: new THREE.Scene(), meshState: () => state, hiddenLayers: () => new Set(),
    numbersShown: () => false, gridUniforms: createGridUniforms(),
  });
  layer.drape();
  layer.buildAll(state);
  const key = layer.wetMat.customProgramCacheKey();
  const compile = (material: THREE.Material) => {
    const shader = { ...THREE.ShaderLib.lambert, uniforms:{} } as Parameters<THREE.Material['onBeforeCompile']>[0];
    material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    return shader.uniforms.uCoast?.value as THREE.DataTexture | undefined;
  };
  expect(compile(layer.wetMat)).toBeUndefined();
  const clock = { value: 0 };
  for (let i=0;i<3;i++) {
    layer.setPreview(true,clock);
    const texture = compile(layer.wetMat)!;
    expect(texture).toBeInstanceOf(THREE.DataTexture);
    expect(compile(layer.opaqueMat)).toBe(texture);
    const dispose = vi.spyOn(texture,'dispose');
    if (i === 2) layer.dispose();
    else layer.setPreview(false,clock);
    expect(dispose).toHaveBeenCalledOnce();
    expect(layer.wetMat.customProgramCacheKey()).toBe(key);
    expect(compile(layer.wetMat)).toBeUndefined();
  }
});

it('preserves water depth, lighting and open-sea samples across the HQ frame seam', () => {
  const state = makeState(8,8);
  state.template.chunkGrid = { origin: { x: -4, y: -4 }, columns: 1, rows: 1 };
  for (let x = 0; x < 8; x++) setZone(state,x,7,OFF_MAP_ZONE);
  const scene = new THREE.Scene();
  const layer = new TerrainLayer3D({
    scene, meshState: () => state, hiddenLayers: () => new Set(),
    numbersShown: () => false, gridUniforms: createGridUniforms(),
  });
  layer.drape();
  layer.buildAll(state);
  const frame = scene.children.find(m => m instanceof THREE.Mesh &&
    m.material.customProgramCacheKey().includes('sea-edge') && m.geometry.hasAttribute('aWaterField')) as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  const time = { value: 0 };
  const original = frame.geometry;
  for (const enabled of [false, true, false, true]) {
    layer.setPreview(enabled,time);
    layer.flush();
    const inner = scene.children.find(m => m instanceof THREE.Mesh && m.material === layer.wetMat) as THREE.Mesh;
    expect(frame.geometry === original).toBe(!enabled);
    if (enabled) {
      const p = frame.geometry.getAttribute('position');
      const xs = new Set<number>();
      for (let i = 0; i < p.count; i++) if (p.getZ(i) === 4) xs.add(p.getX(i));
      for (let x = -4; x <= 4; x++) expect(xs.has(x)).toBe(true);
    }
    expect(frame.receiveShadow).toBe(inner.receiveShadow);
    expect(frame.material.depthWrite).toBe(enabled && layer.wetMat.depthWrite);
    expect(frame.material.alphaTest).toBe(enabled ? 1 / 255 : 0);
    if (!enabled) continue;
    const pos = inner.geometry.getAttribute('position');
    const samples = Array.from({ length: pos.count }, (_, i) => i).filter(i => pos.getZ(i) === 4);
    expect(samples.length).toBeGreaterThan(0);
    const sample = (geometry: THREE.BufferGeometry, i: number) => {
      const field = geometry.getAttribute('aWaterField');
      return [field.getX(i),field.getY(i),field.getZ(i),field.getW(i)];
    };
    const openSea = sample(frame.geometry,0);
    expect(openSea).toEqual([0,0,1,1]);
    for (const i of samples) expect(sample(inner.geometry,i)).toEqual(openSea);
  }
  layer.dispose();
});

it('blends grass quarters into sand across bucket seams without changing the waterline', () => {
  const state = makeState(32, 16);
  for (let y = 0; y < 16; y++) {
    setZone(state, 16, y, RIM_ZONE);
    for (let x = 17; x < 32; x++) setZone(state, x, y, SAND_ZONE);
  }
  const field = new CoastField(state);
  const { width, height, data } = field.texture.image;
  const offset = (x: number) => 4 * ((height / 2) * width + x + (width - 32) / 2);
  const land = (x: number) => data[offset(x) + 1]!;
  expect(land(14)).toBe(0);
  expect(land(15)).toBeGreaterThan(0);
  expect(land(15)).toBeLessThan(128);
  expect(land(16)).toBe(128);
  expect(data[offset(16)+2]).toBe(255);
  expect(data[offset(17)+2]).toBe(0);
  expect(land(17)).toBeGreaterThan(128);
  expect(land(18)).toBe(255);
  const previous = data.slice();
  const version = field.texture.version;
  setZone(state, 16, 8, GRASS_ZONE);
  field.updateBucket(state, 1, 0);
  expect(data).toEqual(previous);
  field.flush();
  expect(field.texture.version).toBe(version + 1);
  expect(land(15)).toBeLessThan(previous[offset(15)+1]!);
  expect(land(16)).toBeLessThan(128);
  expect(data[offset(16)+2]).toBe(0);
  expect(data.every((v, i) => i % 4 !== 0 || v === previous[i])).toBe(true);
  field.updateBucket(state, 1, 0);
  field.flush();
  expect(field.texture.version).toBe(version + 1);
  field.dispose();
});

it('keeps the offshore sand mask uniform along edited beach tips and bucket seams', () => {
  const state = makeState(32,16);
  for (let y=0;y<16;y++) for (let x=0;x<32;x++) setZone(state,x,y,OFF_MAP_ZONE);
  setZone(state,16,8,SAND_ZONE);
  const field = new CoastField(state);
  const {width,height,data} = field.texture.image;
  const mark = (x: number,y: number) => 255-data[4*((y+(height-16)/2)*width+x+(width-32)/2)+1]!;
  // No decorative directions packed into the offshore samples.
  expect([mark(15,8),mark(17,8),mark(16,7),mark(16,9)]).toEqual([0,0,0,0]);
  expect([mark(15,7),mark(17,9),mark(16,8)]).toEqual([0,0,0]);
  setZone(state,16,9,SAND_ZONE);
  field.updateBucket(state,1,0);
  field.flush();
  expect(mark(15,8)).toBe(0);
  setZone(state,15,7,SAND_ZONE);
  field.updateBucket(state,0,0);
  field.flush();
  // The same sea cell now has a cove opening towards the lower left.
  expect(mark(15,8)).toBe(0);
  setZone(state,14,8,SAND_ZONE);
  field.updateBucket(state,0,0);
  field.flush();
  expect(mark(15,8)).toBe(0);
  field.dispose();
});

it('only bypasses the shelf past its last possible contribution including river mouths', () => {
  const layer = new TerrainLayer3D({
    scene: new THREE.Scene(), meshState: () => state, hiddenLayers: () => new Set(),
    numbersShown: () => false, gridUniforms: createGridUniforms(),
  });
  const state = makeState(8,8);
  layer.drape();
  layer.buildAll(state);
  layer.setPreview(true, { value: 0 });
  const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as Parameters<THREE.Material['onBeforeCompile']>[0];
  layer.wetMat.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  const source = shader.fragmentShader;
  const threshold = Number(/if \(nearBeach >= ([\d.]+)\)/.exec(source)?.[1]);
  // Both signed wave trains and the filtered normal can line up at their minima.
  const minX = -.5-.057-.115, minY = -.5-.162-.081;
  const coast = threshold + .22*minX + .09*minY;
  expect(threshold).toBeLessThan(12);
  expect(coast+1.08*minX+.38*minY).toBeGreaterThan(10.4);
  expect(coast+.33*minX+.24*minY).toBeGreaterThan(1.74);
  expect(coast).toBeGreaterThan(6.4);
  expect(threshold+.052*minX+.039*minY).toBeGreaterThan(.85);
  expect(source).toContain('nearBeach < 1.48 || apron > 0.');
  expect(source.match(/foamRaft\(p,t,footprint\)/g)).toHaveLength(1);
  layer.dispose();
});
