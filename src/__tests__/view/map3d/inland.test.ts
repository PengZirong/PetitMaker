import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { makeState, setZone } from '../../_support/map-state';
import { GRASS_ZONE, OFF_MAP_ZONE, RIM_ZONE, SAND_ZONE } from '../../../core/game/zones';
import { CoastField } from '../../../view/map3d/water/coast';
import { TerrainLayer3D } from '../../../view/map3d/layers/terrain-layer';
import { createGridUniforms } from '../../../view/map3d/draw/grid-drape';
import { groundControls } from '../../../view/map3d/draw/ground-material';

it('rejects a sand seam and the wash of a nearby sea cell beyond the bucket', () => {
  const state = makeState(64,64);
  const field = new CoastField(state);
  const bounds = new THREE.Box3(new THREE.Vector3(-16,0,-16),new THREE.Vector3(0,1,0));
  expect(field.inland(bounds)).toBe(true);
  for (const [x,zone] of [[32,SAND_ZONE],[33,RIM_ZONE],[37,OFF_MAP_ZONE]] as const) {
    setZone(state,x,23,zone);
    field.updateBucket(state,2,1);
    expect(field.inland(bounds)).toBe(false);
    field.flush();
    expect(field.inland(bounds)).toBe(false);
    setZone(state,x,23,GRASS_ZONE);
    field.updateBucket(state,2,1);
    field.flush();
    expect(field.inland(bounds)).toBe(true);
  }
  expect(field.inland(new THREE.Box3())).toBe(false);
  expect(field.inland(bounds.translate(new THREE.Vector3(64,0,0)))).toBe(false);
  field.dispose();
});

it('reclassifies unchanged neighbours after edits and undo and shares live land uniforms', () => {
  const state = makeState(64,64);
  const scene = new THREE.Scene();
  const gridUniforms = createGridUniforms();
  const layer = new TerrainLayer3D({
    scene, meshState: () => state, hiddenLayers: () => new Set(),
    numbersShown: () => false, gridUniforms,
  });
  layer.drape();
  layer.buildAll(state);
  const atCentre = () => scene.children.find(m => {
    if (!(m instanceof THREE.Mesh) || !m.castShadow) return false;
    const g: THREE.BufferGeometry = m.geometry;
    g.computeBoundingBox();
    const box = g.boundingBox!;
    return box.min.x < -8 && box.max.x > -8 && box.min.z < -8 && box.max.z > -8;
  }) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  const clock = { value: 2 };
  expect(atCentre().material).toBe(layer.opaqueMat);
  layer.setPreview(true,clock);
  layer.flush();
  const centre = atCentre(), inland = centre.material;
  expect(inland).not.toBe(layer.opaqueMat);
  expect(inland.customProgramCacheKey()).not.toEqual(layer.opaqueMat.customProgramCacheKey());
  const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as Parameters<THREE.Material['onBeforeCompile']>[0];
  inland.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
  expect(shader.uniforms.uCoast).toBeUndefined();
  expect(shader.uniforms.uGrid).toBe(gridUniforms.uGrid);
  expect(shader.uniforms.uStreamTime).toBe(clock);
  expect(shader.uniforms.uLand!.value).toBe(groundControls(layer.opaqueMat).value);
  layer.setTerrainOptions({turf:false,texture:false});
  expect(groundControls(inland).value.toArray()).toEqual([0,0]);
  for (const zone of [SAND_ZONE,GRASS_ZONE,OFF_MAP_ZONE,GRASS_ZONE]) {
    setZone(state,32,23,zone);
    layer.dirty.add('2,1');
    expect(layer.flush()).toBe(true);
    expect(atCentre()).toBe(centre);
    expect(centre.material).toBe(zone === GRASS_ZONE ? inland : layer.opaqueMat);
  }
  const dispose = vi.spyOn(inland,'dispose');
  layer.setPreview(false,clock);
  layer.flush();
  expect(dispose).toHaveBeenCalledOnce();
  expect(atCentre().material).toBe(layer.opaqueMat);
  layer.dispose();
});
