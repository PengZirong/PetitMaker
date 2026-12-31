import * as THREE from 'three';
import { expect, it } from 'vitest';
import { makeState, setTerrain, setZone } from '../../_support/map-state';
import { TerrainType } from '../../../core/model/types';
import { GRASS_ZONE, SAND_ZONE } from '../../../core/game/zones';
import { createGridUniforms } from '../../../view/map3d/draw/grid-drape';
import { slabSummit } from '../../../view/map3d/draw/ground-material';
import { TerrainLayer3D } from '../../../view/map3d/layers/terrain-layer';

it('requires the slab summit even on vertices outside the current view', () => {
  const g = new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(9),3));
  g.setDrawRange(0,2);
  expect(slabSummit(g)).toBe(false);
  const field = new THREE.Float32BufferAttribute([.08,0,.08,.57,.08,1],2);
  g.setAttribute('uv',field);
  expect(slabSummit(g)).toBe(true);
  for (const value of [-.056,0,.081,.5,1,Number.NaN]) {
    field.setX(2,value);
    expect(slabSummit(g)).toBe(false);
  }
  field.setX(2,.08);
  field.normalized = true;
  expect(slabSummit(g)).toBe(false);
  g.dispose();
});

it('restores the full shared coastal program on a cut, zone change or map change', () => {
  let state = makeState(64,64);
  const scene = new THREE.Scene();
  const layer = new TerrainLayer3D({
    scene, meshState: () => state, hiddenLayers: () => new Set(),
    numbersShown: () => false, gridUniforms: createGridUniforms(),
  });
  const mat = layer.opaqueMat;
  const classic = mat.defines;
  const clock = {value:0};
  const check = (slab: boolean, key: string) => {
    layer.dirty.add(key);
    expect(layer.flush()).toBe(true);
    expect(layer.opaqueMat).toBe(mat);
    expect(!!mat.defines?.HQ_COAST_SLAB).toBe(slab);
    const version = mat.version;
    expect(layer.flush()).toBe(false);
    expect(mat.version).toBe(version);
  };
  layer.drape();
  layer.buildAll(state);
  layer.setPreview(true,clock);
  check(true,'0,0');
  const variant = mat.defines;
  const version = mat.version;
  // This raised shelf belongs to the separate inland program. Changing a
  // neighbouring bucket's zone moves it into the coastal draw list.
  setTerrain(state,31,23,TerrainType.Mountain,2);
  check(true,'1,1');
  expect(mat.version).toBe(version);
  setZone(state,32,23,SAND_ZONE);
  check(false,'2,1');
  setZone(state,32,23,GRASS_ZONE);
  check(true,'2,1');
  expect(mat.defines).toBe(variant);
  // A partial remesh elsewhere must not remove the first cut from the set.
  setTerrain(state,3,7,TerrainType.Mountain,2);
  check(false,'0,0');
  check(false,'1,1');
  setTerrain(state,3,7,TerrainType.None,0);
  check(true,'0,0');
  layer.setPreview(false,clock);
  check(false,'0,0');
  expect(mat.defines).toBe(classic);
  state = makeState(64,64);
  setTerrain(state,6,3,TerrainType.Mountain,1);
  layer.setPreview(true,clock);
  check(false,'0,0');
  layer.setPreview(false,clock);
  state = makeState(64,64);
  layer.setPreview(true,clock);
  check(true,'0,0');
  layer.dispose();
  expect(mat.defines).toBe(classic);
});
