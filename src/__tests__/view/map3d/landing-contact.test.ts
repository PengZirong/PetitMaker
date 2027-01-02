import * as THREE from 'three';
import { expect, it } from 'vitest';
import { makeState } from '../../_support/map-state';
import { ROAD_DECAL_LIFT, surfaceY } from '../../../view/map3d/geometry/coords';
import { objectInstance } from '../../../view/map3d/geometry/objects/object-meshes';
import { composeInstance, writeMatrix, type InstanceGroup } from '../../../view/map3d/layers/object-layer';
import { ContactLayer } from '../../../view/map3d/lighting/contact';
import { groupModelGeometry } from '../../../view/map3d/models/build-model';
import { loadModels } from '../../../view/map3d/models/registry';

it.each(['ramp-park-steps','building-myhouse'])('anchors the contact to the fitted %s edge at every yaw', async catalogId => {
  await loadModels([catalogId]);
  const steps = catalogId === 'ramp-park-steps', state = makeState();
  const scene = new THREE.Scene(), layer = new ContactLayer(scene), focus = new THREE.Vector3();
  const key = 'm:'+catalogId, geo = groupModelGeometry(key,'full')!;
  const mesh = new THREE.InstancedMesh(geo,new THREE.MeshLambertMaterial(),1);
  const group: InstanceGroup = {geo,mesh,capacity:1,isModel:true,instances:[],boundsStale:false};
  const groups = new Map([[key,group]]);
  const batch = scene.children[0] as THREE.InstancedMesh;
  const kind = batch.geometry.getAttribute('footprint');
  const contact = new THREE.Matrix4();
  for (const rotation of [0,90,180,270] as const) {
    const elevation = steps ? 2 : 0;
    const { inst } = objectInstance(state,{id:'a',catalogId,position:{x:5,y:6.5},elevation,rotation})!;
    const world = composeInstance(new THREE.Matrix4(),inst);
    writeMatrix(group,0,world);
    const original = mesh.instanceMatrix.array.slice();
    layer.update(groups,focus,true);
    expect(mesh.instanceMatrix.array).toEqual(original);
    expect(scene.children).toHaveLength(1);
    expect(batch.count).toBe(steps ? 1 : 2);
    expect(kind.getX(0)).toBe(29);
    if (!steps) expect(kind.getX(1)).toBe(2);
    batch.getMatrixAt(0,contact);
    if (steps) expect(layer.roadToPorch.elements[15]).toBe(0);
    else {
      const toRoad = new THREE.Vector3(.22,-.006,-1.75).applyMatrix4(contact);
      const q = toRoad.applyMatrix4(layer.roadToPorch);
      expect(q.x).toBeCloseTo(.22,5);
      expect(q.y).toBeCloseTo(-.006,5);
      expect(q.z).toBeCloseTo(-1.75,5);
      layer.update(groups,focus,true,true);
      expect(layer.roadToPorch.elements[15]).toBe(0);
      layer.update(groups,focus,true);
      expect(layer.roadToPorch.elements[15]).toBeCloseTo(1);
    }
    expect(contact.elements[13]).toBeCloseTo(surfaceY(elevation)+ROAD_DECAL_LIFT+.006,5);
    expect(new THREE.Vector3().setFromMatrixColumn(contact,2).length()).toBeCloseTo(.48,5);
    // Outer ends of the four top stones and the villa's third slab,
    // respectively. Check in model space after yaw, translation and span.
    const local = world.clone().invert().multiply(contact);
    for (const sign of [-1,1]) {
      const end = new THREE.Vector3(sign*.93/2,0,0).applyMatrix4(local);
      expect(end.x).toBeCloseTo(sign*(steps ? .4965 : 2.21),3);
      expect(end.z).toBeCloseTo(steps ? .49805 : -2.4175,3);
    }
  }
  const alt = new THREE.BoxGeometry();
  mesh.geometry = alt;
  layer.update(groups,focus,true);
  expect(batch.count).toBe(steps ? 0 : 1);
  expect(layer.roadToPorch.elements[15]).toBe(0);
  mesh.geometry = geo;
  layer.update(groups,focus,true);
  expect(batch.count).toBe(steps ? 1 : 2);
  expect(kind.getX(0)).toBe(29);
  layer.update(groups,new THREE.Vector3(100,0,0),true);
  expect(batch.count).toBe(0);
  layer.update(groups,focus,true);
  layer.update(groups,focus,false);
  expect(batch.count).toBe(0);
  expect(layer.roadToPorch.elements[15]).toBe(0);
  writeMatrix(group,0,new THREE.Matrix4().makeScale(0,0,0));
  layer.update(groups,focus,true);
  expect(batch.count).toBe(0);
  layer.dispose();
  alt.dispose();
  mesh.dispose();
  mesh.material.dispose();
});
