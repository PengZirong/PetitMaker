import { expect, it } from 'vitest';
import * as THREE from 'three';
import { createProximityFade } from '../../../view/map3d/draw/proximity-fade';
import { outsideFade } from '../../../view/map3d/draw/solid-range';

it('checks every live placement and offset fade group before omitting the distance mask', () => {
  const geo = new THREE.BoxGeometry();
  geo.setAttribute('aObjFade', new THREE.Float32BufferAttribute([0,0,0,.1, 2,0,0,.5],4));
  const mat = new THREE.MeshLambertMaterial();
  const mesh = new THREE.InstancedMesh(geo, mat, 2);
  const fade = createProximityFade(), eye = new THREE.Vector3(15,0,0);
  expect(outsideFade(mesh, geo, fade)).toBe(false);
  expect(outsideFade(mesh, geo, fade, eye)).toBe(true);
  mesh.setMatrixAt(1, new THREE.Matrix4().makeScale(2,1,1).setPosition(8,0,0));
  expect(outsideFade(mesh, geo, fade, eye)).toBe(false);
  mesh.count = 1;
  expect(outsideFade(mesh, geo, fade, eye)).toBe(true);
  fade.atLens(1,3, new THREE.Vector3(0,0,-21));
  expect(outsideFade(mesh, geo, fade, eye)).toBe(false);
  fade.byObject();
  mesh.position.set(10,0,0);
  expect(outsideFade(mesh, geo, fade, eye)).toBe(false);
  geo.dispose();
  mesh.dispose();
  mat.dispose();
});
