import * as THREE from 'three';
import { expect, it } from 'vitest';
import { ContactLayer } from '../../../view/map3d/lighting/contact';
import { groupModelGeometry } from '../../../view/map3d/models/build-model';
import { getSpec, loadModels } from '../../../view/map3d/models/registry';
import { daylight } from '../../../view/map3d/render-profiles/daylight';
import type { InstanceGroup } from '../../../view/map3d/layers/object-layer';
import { ROAD_DECAL_LIFT, SPAN_DECK_CLEARANCE, WATER_RECESS } from '../../../view/map3d/geometry/coords';

it('uses original log and board stations, and projects the fitted deck, independent of span yaw', async () => {
  const ids = ['bridge-plank', 'bridge-light-wood', 'bridge-iron'];
  await loadModels(ids);
  const scene = new THREE.Scene(), layer = new ContactLayer(scene);
  const material = new THREE.MeshLambertMaterial();
  const groups = new Map(ids.map((id): [string, InstanceGroup] => {
    const geo = groupModelGeometry('m:' + id, 'full')!;
    const mesh = new THREE.InstancedMesh(geo, material, 1);
    mesh.setMatrixAt(0, new THREE.Matrix4().makeRotationY(Math.PI / 2).scale(new THREE.Vector3(6,1,2)));
    return ['m:' + id, { geo, mesh, capacity: 1, isModel: true, instances: [], boundsStale: false }];
  }));
  const focus = new THREE.Vector3();
  const shadows = scene.children[0] as THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  layer.update(groups, focus, true);
  expect(shadows.count).toBe(7);
  const shape = shadows.geometry.getAttribute('footprint');
  expect(Array.from(shape.array.slice(0,7))).toEqual([1,32,32,26,33,33,28]);
  const logs = getSpec('bridge-plank')!.parts.filter(p => p.shape === 'cylinder' && p.size[1] === .89);
  const boards = getSpec('bridge-light-wood')!.parts.filter(p => p.shape === 'mesh' && p.size[2] === .88);
  expect(logs).toHaveLength(13);
  expect(boards).toHaveLength(14);
  for (const [i,p] of logs.entries()) expect(p.pos[0]*13).toBeCloseTo(i-6,2);
  for (const [i,p] of boards.entries()) expect(p.pos[0]*14).toBeCloseTo(i-6.5,2);
  expect(shadows.material.fragmentShader).toContain('span.x*13.+.5 : span.x*14.');
  const [x,y,z] = daylight.direction, deck = new THREE.Matrix4();
  for (const [i,rise] of [0,.22*1.544/.7975].entries()) {
    const height = SPAN_DECK_CLEARANCE + WATER_RECESS + rise;
    shadows.getMatrixAt(i*3, deck);
    expect(deck.elements[12]).toBeCloseTo(-height*x/y,3);
    expect(deck.elements[14]).toBeCloseTo(-height*z/y,3);
  }
  // Both banks follow the original span after yaw. They do not shift
  // with the solar projection or the crown of the arch.
  for (const [i,stop] of [.5,.498].entries()) {
    for (const [j,sign] of [1,-1].entries()) {
      shadows.getMatrixAt(3*i+1+j,deck);
      expect(deck.elements[12]).toBeCloseTo(0,5);
      expect(deck.elements[14]).toBeCloseTo(sign*6*stop,5);
      expect(deck.elements[13]).toBeCloseTo(ROAD_DECAL_LIFT+.003-SPAN_DECK_CLEARANCE,5);
      expect(Math.abs(deck.elements[2])).toBeCloseTo(.5,5);
    }
  }
  const group = groups.get('m:bridge-plank')!;
  const alternative = new THREE.BoxGeometry();
  group.mesh.geometry = alternative;
  layer.update(groups, focus, true);
  expect(shape.getX(0)).toBe(27);
  expect(shadows.count).toBe(5);
  expect(shape.getX(1)).toBe(26);
  group.mesh.geometry = group.geo;
  layer.update(groups, focus, true);
  expect(shape.getX(0)).toBe(1);
  layer.dispose();
  alternative.dispose();
  for (const {mesh} of groups.values()) mesh.dispose();
  material.dispose();
});
