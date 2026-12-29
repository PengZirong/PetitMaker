import { expect, it } from 'vitest';
import * as THREE from 'three';
import { reefs } from '../../../view/map3d/atmosphere/reefs';

it('keeps distant reefs beyond both editable axes, facing up and out of picking', () => {
  const layer = reefs(169, 93, 'day');
  const {mesh} = layer;
  const p = mesh.geometry.getAttribute('position');
  for (let i=0;i<p.count;i++) {
    expect(Math.max(Math.abs(p.getX(i))-84.5, Math.abs(p.getZ(i))-46.5)).toBeGreaterThan(8);
  }
  mesh.geometry.computeVertexNormals();
  const normals = mesh.geometry.getAttribute('normal');
  for (let i=0;i<p.count;i++) expect(normals.getY(i)).toBeGreaterThan(0);
  const eye = new THREE.Vector3(p.getX(0), 42, p.getZ(0));
  expect(new THREE.Raycaster(eye,new THREE.Vector3(0,-1,0)).intersectObject(mesh)).toEqual([]);
  expect(mesh.castShadow).toBe(false);
  layer.dispose();
});

it('fades the offshore batch for a map overview or a steep shot and detaches on cleanup', () => {
  const layer = reefs(78, 186, 'snow');
  const scene = new THREE.Scene();
  scene.add(layer.mesh);
  const camera = new THREE.PerspectiveCamera(55,16/9);
  camera.rotation.x = -.49;
  camera.updateMatrixWorld();
  layer.update(camera,22);
  expect(layer.mesh.visible).toBe(true);
  layer.update(camera,60);
  expect(layer.mesh.visible).toBe(false);
  camera.rotation.x = -.93;
  camera.updateMatrixWorld();
  layer.update(camera,22);
  expect(layer.mesh.visible).toBe(false);
  layer.dispose();
  expect(scene.children).toHaveLength(0);
});
