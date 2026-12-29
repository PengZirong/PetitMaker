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

it('uses the actual radius on unit, stretched and sheared placements', () => {
  const geo = new THREE.BoxGeometry();
  geo.setAttribute('aObjFade', new THREE.Float32BufferAttribute([0,0,0,3, 0,0,0,3],4));
  const mat = new THREE.MeshLambertMaterial();
  const mesh = new THREE.InstancedMesh(geo, mat, 1);
  const fade = createProximityFade(), eye = new THREE.Vector3(7,0,0);
  expect(outsideFade(mesh,geo,fade,eye)).toBe(true);
  mesh.setMatrixAt(0,new THREE.Matrix4().makeScale(1,1.5,.7));
  expect(outsideFade(mesh,geo,fade,eye)).toBe(false);
  const shear = new THREE.Matrix4();
  shear.elements[4] = 1;
  mesh.setMatrixAt(0,shear);
  // The longest column is now sqrt(2), making the threshold 7.293...
  expect(outsideFade(mesh,geo,fade,eye)).toBe(false);
  eye.x = 7.4;
  expect(outsideFade(mesh,geo,fade,eye)).toBe(true);
  geo.dispose();
  mesh.dispose();
  mat.dispose();
});

it('follows a rotating group rather than inflating the entire model', () => {
  const geo = new THREE.BoxGeometry();
  geo.setAttribute('aObjFade', new THREE.Float32BufferAttribute([0,0,0,-1, 5,0,0,.5],4));
  const mat = new THREE.MeshLambertMaterial();
  const mesh = new THREE.InstancedMesh(geo, mat, 1);
  const fade = createProximityFade(), eye = new THREE.Vector3(4,0,0);
  expect(outsideFade(mesh,geo,fade,eye)).toBe(false);
  mesh.setMatrixAt(0,new THREE.Matrix4().makeRotationY(Math.PI));
  expect(outsideFade(mesh,geo,fade,eye)).toBe(true);
  geo.dispose();
  mesh.dispose();
  mat.dispose();
});
