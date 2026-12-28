import { expect, it } from 'vitest';
import * as THREE from 'three';
import { makeState, setTerrain } from '../../_support/map-state';
import { TerrainType } from '../../../core/model/types';
import { Meadow } from '../../../view/map3d/vegetation/meadow';

it('keeps wind-bent meadow edges, clipped roots, and stable slots across lens changes', () => {
  const state = makeState(144,144);
  for (let z = 31; z < 42; z++) {
    for (let x = 36; x < 55; x++) setTerrain(state,x,z,TerrainType.Mountain,2);
  }
  const scene = new THREE.Scene(), mat = new THREE.MeshLambertMaterial();
  const grass = new Meadow(scene,mat);
  // Forest field pose from the fixed 1920×1080 orbit.
  const camera = new THREE.PerspectiveCamera(33,16/9,1.358,1500);
  const focus = new THREE.Vector3(-26.5,.08,-25);
  camera.position.set(-26.5,14.513298637791161,-8.396389235099015);
  camera.lookAt(focus);
  grass.update(state,focus);
  const batches = scene.children as THREE.InstancedMesh[];
  const read = (mesh: THREE.InstancedMesh) => Array.from({length:mesh.count},(_,i) => {
    const matrix = new THREE.Matrix4();
    mesh.getMatrixAt(i,matrix);
    return matrix;
  });
  const original = batches.map(read);
  const count = () => batches.reduce((n,m)=>n+m.count,0);
  const initial = count();
  let grazing = 0;
  const projection = new THREE.Matrix4(), frustum = new THREE.Frustum();
  function check() {
    grass.update(state,focus,camera);
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projection);
    for (const [i,mesh] of batches.entries()) {
      const seen = new Set(read(mesh).map(m => m.elements.join(',')));
      const geo = mesh.geometry, position = geo.getAttribute('position'), flex = geo.getAttribute('aFlex');
      const vertex = new THREE.Vector3(), root = new THREE.Vector3();
      let missed = 0, furthest = 0;
      for (const m of original[i]!) {
        root.setFromMatrixPosition(m);
        const present = seen.has(m.elements.join(','));
        for (let j = 0; j < position.count; j++) {
          for (const gust of [-1.33,1.33]) {
            vertex.fromBufferAttribute(position,j);
            vertex.x += .80 * gust * flex.getX(j);
            vertex.z += .31 * gust * flex.getX(j);
            vertex.applyMatrix4(m);
            furthest = Math.max(furthest,root.distanceTo(vertex));
            if (!frustum.containsPoint(vertex)) continue;
            if (!frustum.containsPoint(root)) grazing++;
            if (!present) missed++;
          }
        }
      }
      expect(furthest).toBeLessThan(1.25);
      expect(missed).toBe(0);
    }
  }
  check();
  expect(count()).toBeGreaterThan(0);
  expect(count()).toBeLessThan(initial*.55);
  const versions = () => batches.map(m=>m.instanceMatrix.version);
  const stable = versions();
  grass.update(state,focus,camera);
  expect(versions()).toEqual(stable);
  camera.near = 23;
  camera.updateProjectionMatrix();
  grass.update(state,focus,camera);
  expect(versions()).toEqual(stable);
  camera.near = .01;
  camera.aspect = .6;
  camera.fov = 64;
  camera.updateProjectionMatrix();
  camera.position.set(-21,3,-25);
  camera.lookAt(focus);
  check();
  expect(grazing).toBeGreaterThan(0);
  grass.update(state,focus);
  expect(batches.map(read)).toEqual(original);
  grass.dispose();
  mat.dispose();
});
