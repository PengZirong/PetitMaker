import * as THREE from 'three';
import { expect, it } from 'vitest';
import { GRASS_ZONE, OFF_MAP_ZONE } from '../../../core/game/zones';
import { TerrainType } from '../../../core/model/types';
import { createGridUniforms } from '../../../view/map3d/draw/grid-drape';
import { TerrainLayer3D } from '../../../view/map3d/layers/terrain-layer';
import { specializeFreshWater } from '../../../view/map3d/water/fields';
import { makeState, setTerrain, setZone } from '../../_support/map-state';

type Sheet = THREE.Mesh<THREE.BufferGeometry, THREE.Material>;

function draw(mesh: Sheet, material = mesh.material) {
  const camera = new THREE.PerspectiveCamera();
  camera.position.y = 8;
  camera.updateMatrixWorld();
  const args: Parameters<typeof mesh.onBeforeRender> =
    [{} as THREE.WebGLRenderer, new THREE.Scene(), camera, mesh.geometry, material, new THREE.Group()];
  const defines = material.defines, side = material.side;
  mesh.onBeforeRender(...args);
  const selected = material.defines?.HQ_FRESH_WATER;
  mesh.onAfterRender(...args);
  expect(material.defines).toBe(defines);
  expect(material.side).toBe(side);
  return selected;
}

it('keeps the shared water material and rechecks sea coverage when a bucket is remeshed', () => {
  const state = makeState(16,16), scene = new THREE.Scene(), clock = { value: 0 };
  setTerrain(state,7,7,TerrainType.Water,0);
  const layer = new TerrainLayer3D({
    scene, meshState: () => state, hiddenLayers: () => new Set(),
    numbersShown: () => false, gridUniforms: createGridUniforms(),
  });
  const water = layer.wetMat;
  const inner = () => scene.children.find(o => o instanceof THREE.Mesh && o.material === water) as Sheet;
  layer.drape();
  layer.buildAll(state);
  expect(draw(inner())).toBeUndefined();
  layer.setPreview(true,clock);
  layer.flush();
  expect(draw(inner())).toBe(1);
  expect(layer.waterAnimated).toBe(true);
  for (const zone of [OFF_MAP_ZONE,GRASS_ZONE]) {
    setZone(state,2,2,zone);
    layer.dirty.add('0,0');
    layer.flush();
    expect(draw(inner())).toBe(zone === OFF_MAP_ZONE ? undefined : 1);
  }
  layer.setPreview(false,clock);
  layer.flush();
  expect(draw(inner())).toBeUndefined();
  layer.dispose();
});

it('requires a wholly fresh, unmodified field including vertices outside the draw range', () => {
  const mat = new THREE.MeshLambertMaterial({ transparent: true, side: THREE.DoubleSide });
  const sheet = (last: number) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0, 1,0,0, 1,0,1, 0,0,1],3));
    geo.setIndex([0,1,2,0,2,3]);
    geo.setDrawRange(0,3);
    const field = new THREE.Float32BufferAttribute([0,0,0,last].flatMap(z => [.25,-.5,z,1]),4);
    geo.setAttribute('aWaterField',field);
    const mesh = new THREE.Mesh(geo,mat);
    specializeFreshWater(mesh,() => true);
    return { mesh, field };
  };
  for (const z of [1, .25, 1e-8, NaN]) expect(draw(sheet(z).mesh)).toBeUndefined();
  const {mesh,field} = sheet(0);
  expect(draw(mesh)).toBe(1);
  expect(draw(mesh,new THREE.MeshDepthMaterial())).toBeUndefined();
  mat.defines = { KEEP: 1 };
  expect(draw(mesh)).toBeUndefined();
  mat.defines = undefined;
  expect(draw(mesh)).toBe(1);
  field.setZ(3,.25);
  field.needsUpdate = true;
  expect(draw(mesh)).toBeUndefined();
  const replaced = sheet(0).mesh;
  replaced.geometry.setAttribute('aWaterField',sheet(1).field);
  expect(draw(replaced)).toBeUndefined();
});
