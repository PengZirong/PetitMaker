import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { makeState, setZone, setTerrain } from '../../_support/map-state';
import { TerrainType } from '../../../core/model/types';
import { OFF_MAP_ZONE } from '../../../core/game/zones';
import { createGridUniforms } from '../../../view/map3d/draw/grid-drape';
import { TerrainLayer3D } from '../../../view/map3d/layers/terrain-layer';
import { CoastField } from '../../../view/map3d/water/coast';

it('carries a continuous signed shelf beyond the outer cells, without uploads for inland river edits', () => {
  const state = makeState(32, 16);
  for (let x=0; x<32; x++) setZone(state,x,15,OFF_MAP_ZONE);
  const field = new CoastField(state);
  const { width, height, data } = field.texture.image;
  const value = (x: number,y: number) => data[(y+(height-16)/2)*width+x+(width-32)/2]!;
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
