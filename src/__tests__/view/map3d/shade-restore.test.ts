import { expect, it } from 'vitest';
import * as THREE from 'three';
import { addLights, previewDaylight } from '../../../view/map3d/scene/environment';
import { defaultProfile } from '../../../state/display/render-profile';
import { ContactLayer } from '../../../view/map3d/lighting/contact';
import type { InstanceGroup } from '../../../view/map3d/layers/object-layer';

it('retains the shadow range, supports simultaneous scenes and restores the exact sun', () => {
  const scene = new THREE.Scene(), other = new THREE.Scene();
  const sun = addLights(scene), classic = addLights(other);
  const original = sun.position.clone();
  for (const environment of ['day', 'night', 'snow'] as const) {
    const stop = previewDaylight(scene, sun, { ...defaultProfile, environment, sky: false });
    expect(sun.position.x).toBeLessThan(0);
    expect(sun.position.length()).toBeCloseTo(original.length(), 9);
    expect(classic.position).toEqual(original);
    stop();
    expect(sun.position).toEqual(original);
    expect(scene.children.length).toBe(other.children.length);
  }
});

it('uses the visible footprint for contacts, independently of scale and without picking faces', () => {
  const scene = new THREE.Scene(), contacts = new ContactLayer(scene);
  const geo = new THREE.BoxGeometry(4, 2, 3), mat = new THREE.MeshLambertMaterial();
  const mesh = new THREE.InstancedMesh(geo, mat, 2);
  mesh.setMatrixAt(1,new THREE.Matrix4().makeScale(0,0,0));
  const group = { geo, mesh } as InstanceGroup;
  const list = new Map(['m:tree-apple','m:bridge-plank','m:building-home'].map(k => [k,group]));
  contacts.update(list, new THREE.Vector3(), true);
  const footprints = scene.children[0] as THREE.InstancedMesh;
  expect(footprints.count).toBe(3);
  expect(Array.from(footprints.geometry.getAttribute('footprint').array.slice(0,3))).toEqual([0,1,2]);
  const deck = new THREE.Matrix4();
  footprints.getMatrixAt(1, deck);
  expect(deck.elements[12]).toBeGreaterThan(.2);
  expect(deck.elements[14]).toBeLessThan(0);
  expect(deck.elements[14] / deck.elements[12]).toBeCloseTo(.23 / -.94);
  expect(deck.elements[13]).toBeGreaterThan(-.28);
  const ray = new THREE.Raycaster(new THREE.Vector3(0,2,0),new THREE.Vector3(0,-1,0));
  expect(ray.intersectObject(footprints)).toEqual([]);
  list.set('m:outdoor-rustic-wooden-fence|N',group);
  list.set('m:decoration-laneway-streetlamp',group);
  contacts.update(list, new THREE.Vector3(), true, true);
  expect(footprints.count).toBe(6);
  expect(Array.from(footprints.geometry.getAttribute('footprint').array.slice(3,6))).toEqual([3,4,0]);
  contacts.update(list, new THREE.Vector3(), true);
  expect(footprints.count).toBe(6);
  expect(footprints.geometry.getAttribute('footprint').getX(4)).toBe(5);
  const stem = new THREE.Matrix4();
  footprints.getMatrixAt(4, stem);
  expect(stem.elements[12]).toBeCloseTo(.94 / 2.46);
  expect(stem.elements[14]).toBeCloseTo(-.23 / 2.46);
  list.set('m:furniture-sunflower-lounger', group);
  contacts.update(list, new THREE.Vector3(), true);
  expect(footprints.count).toBe(7);
  expect(footprints.geometry.getAttribute('footprint').getX(6)).toBe(3);
  contacts.update(list, new THREE.Vector3(), false);
  expect(footprints.count).toBe(0);
  contacts.dispose();
  expect(scene.children).toHaveLength(0);
  mesh.dispose();
  geo.dispose();
  mat.dispose();
});

it('does not upload identical contact slots while the wind moves, but follows a changed slot', () => {
  const scene = new THREE.Scene(), contacts = new ContactLayer(scene);
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1), new THREE.MeshBasicMaterial(), 1);
  const groups = new Map([['m:tree-apple', { mesh, geo:mesh.geometry } as InstanceGroup]]);
  const focus = new THREE.Vector3();
  contacts.update(groups,focus,true);
  const footprints = scene.children[0] as THREE.InstancedMesh;
  const before = footprints.instanceMatrix.version;
  contacts.update(groups,focus,true);
  expect(footprints.instanceMatrix.version).toBe(before);
  mesh.setMatrixAt(0,new THREE.Matrix4().makeTranslation(12,0,1));
  mesh.instanceMatrix.needsUpdate = true;
  contacts.update(groups,focus,true);
  expect(footprints.instanceMatrix.version).toBeGreaterThan(before);
  expect(footprints.instanceMatrix.array[12]).toBe(12);
  mesh.visible = false;
  contacts.update(groups,focus,true);
  expect(footprints.count).toBe(0);
  contacts.dispose();
  mesh.geometry.dispose();
  mesh.material.dispose();
  mesh.dispose();
});
