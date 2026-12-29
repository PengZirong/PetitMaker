import { expect, it } from 'vitest';
import * as THREE from 'three';
import { AssetLayer } from '../../../view/map3d/assets/layer';
import { detailedModel, structuralGroup } from '../../../view/map3d/assets/craft';
import { PLANTER } from '../../../view/map3d/assets/sprouting-pot';
import { PAVILION } from '../../../view/map3d/assets/district';
import { createProximityFade } from '../../../view/map3d/draw/proximity-fade';
import { groupModelGeometry } from '../../../view/map3d/models/build-model';
import { getSpec, loadModels } from '../../../view/map3d/models/registry';

const cabins = ['pine','forest','bamboo','peach','sunset','boat','plush','orchard','wave','starbay','fluorite']
  .map(name => 'building-' + name + '-cabin');
const lamp = 'decoration-laneway-streetlamp';

it('retains every cabin contact plane and places low stone landings within each plot', async () => {
  await loadModels(cabins);
  for (const id of cabins) {
    const key = 'm:' + id;
    const snapshot = JSON.stringify(getSpec(id));
    const original = groupModelGeometry(key, 'full')!;
    const detail = detailedModel(key)!;
    detail.computeBoundingBox();
    const bounds = detail.boundingBox!;
    expect(bounds.min.y, id).toBeCloseTo(original.boundingBox!.min.y, 4);
    expect(bounds.max.y, id).toBeCloseTo(original.boundingBox!.max.y, 4);
    const pos = detail.getAttribute('position'), landing = new THREE.Box3();
    for (let i=0; i<pos.count; i++) {
      if (pos.getZ(i)<-1.81 && pos.getY(i)<.1) landing.expandByPoint(new THREE.Vector3().fromBufferAttribute(pos,i));
    }
    expect(landing.min.z,id).toBeLessThan(-2.11);
    expect(landing.min.z,id).toBeGreaterThan(-2.5);
    expect(landing.min.x,id).toBeGreaterThan(-1);
    expect(landing.max.x,id).toBeLessThan(1);
    expect(detail.getAttribute('color').array.every(Number.isFinite)).toBe(true);
    expect(JSON.stringify(getSpec(id))).toBe(snapshot);
    detail.dispose();
  }
});

it('uses the original pick surface and restores the catalog at long range', async () => {
  const ids = [lamp,PAVILION,PLANTER,cabins[0]!];
  await loadModels(ids);
  for (const id of ids) {
    const key = 'm:' + id;
    expect(structuralGroup(key)).toBe(true);
    const layer = new AssetLayer({} as THREE.WebGLRenderer,createProximityFade(),()=>{});
    const geo = groupModelGeometry(key,'full')!;
    const mat = new THREE.MeshLambertMaterial();
    const mesh = new THREE.InstancedMesh(geo,mat,1);
    mesh.name = key;
    const pick = mesh.raycast;
    const groups = new Map([[key,{geo,mesh,isModel:true,capacity:1,instances:[],boundsStale:false}]]);
    layer.update(groups, id === lamp ? 12 : 38);
    expect(mesh.geometry).not.toBe(geo);
    expect(mesh.raycast).not.toBe(pick);
    if (id === lamp) {
      expect(mesh.geometry.getAttribute('position').count/3).toBeLessThan(400);
      expect(mesh.geometry.getAttribute('normal').array.every(Number.isFinite)).toBe(true);
    }
    layer.update(groups,55);
    expect(mesh.geometry).toBe(geo);
    layer.dispose();
    expect(mesh.raycast).toBe(pick);
    mesh.dispose();
    mat.dispose();
  }
});

it('bounds the curved slate and ceramic tessellation and keeps source data unchanged', async () => {
  await loadModels([PLANTER,PAVILION]);
  for (const id of [PLANTER,PAVILION]) {
    const key = 'm:' + id;
    const source = JSON.stringify(getSpec(id));
    const geo = detailedModel(key)!;
    const original = groupModelGeometry(key,'full')!;
    geo.computeBoundingBox();
    expect(geo.boundingBox!.min.y).toBeCloseTo(original.boundingBox!.min.y,4);
    expect(geo.boundingBox!.max.y).toBeCloseTo(original.boundingBox!.max.y,4);
    expect(geo.getAttribute('normal').array.every(Number.isFinite)).toBe(true);
    expect(geo.getAttribute('position').count/3).toBeLessThan(id===PLANTER ? 2400 : 6800);
    expect(JSON.stringify(getSpec(id))).toBe(source);
    geo.dispose();
  }
});
