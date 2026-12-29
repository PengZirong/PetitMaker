import { expect, it } from 'vitest';
import * as THREE from 'three';
import { AssetLayer } from '../../../view/map3d/assets/layer';
import { detailedModel, structuralGroup } from '../../../view/map3d/assets/craft';
import { dressOuting } from '../../../view/map3d/assets/outings';
import { createProximityFade } from '../../../view/map3d/draw/proximity-fade';
import { groupModelGeometry } from '../../../view/map3d/models/build-model';
import { getSpec, loadModels } from '../../../view/map3d/models/registry';

const ids = ['furniture-bazaar-stall','furniture-food-stall','decoration-meadow-nap-tent','decoration-wildwood-bonfire','decoration-floradise-tent'];

it.each(ids)('keeps the native contact plane, silhouette bounds and catalog pick for %s', async id => {
  await loadModels([id]);
  const key = 'm:' + id, spec = getSpec(id)!;
  const snapshot = JSON.stringify(spec);
  const geo = groupModelGeometry(key,'full')!;
  const mat = new THREE.MeshLambertMaterial();
  const mesh = new THREE.InstancedMesh(geo,mat,1);
  mesh.name = key;
  const raycast = mesh.raycast;
  const groups = new Map([[key,{geo,mesh,isModel:true,capacity:1,instances:[],boundsStale:false}]]);
  const layer = new AssetLayer({} as THREE.WebGLRenderer, createProximityFade(), () => {});
  expect(structuralGroup(key)).toBe(true);
  layer.update(groups,14);
  const detail = mesh.geometry;
  expect(detail).not.toBe(geo);
  expect(mesh.raycast).not.toBe(raycast);
  detail.computeBoundingBox();
  const old = geo.boundingBox!, bounds = detail.boundingBox!;
  for (const edge of ['min','max'] as const) {
    expect(bounds[edge].distanceTo(old[edge])).toBeLessThan(.001);
  }
  for (const attr of ['position','normal','color','aObjFade']) {
    expect(detail.getAttribute(attr).array.every(Number.isFinite)).toBe(true);
  }
  const faceCount = (g: THREE.BufferGeometry) => g.getAttribute('position').count/3;
  const budget = id.startsWith('furniture-') ? 80 : 100;
  expect(faceCount(detail)).toBeLessThanOrEqual(faceCount(geo)+budget);
  layer.update(groups,31);
  expect(mesh.geometry).toBe(geo);
  layer.update(groups,14);
  expect(mesh.geometry).toBe(detail);
  layer.dispose();
  expect(mesh.raycast).toBe(raycast);
  expect(mesh.geometry).toBe(geo);
  expect(JSON.stringify(spec)).toBe(snapshot);
  expect(detailedModel(key+'|lone|-')).toBeNull();
  mesh.dispose();
  mat.dispose();
});

it('binds both valances, reshapes only the upper fly and exposes every cut log', async () => {
  await loadModels(ids);
  const [bazaar,food,tent,fire] = ids.map(id=>dressOuting('m:'+id,getSpec(id)!.parts.map(p=>({...p}))));
  expect(bazaar!.filter(p=>p.color==='#f5c777')).toHaveLength(8);
  expect(food!.filter(p=>p.color==='#c8d657' || p.color==='#e7ac5c')).toHaveLength(7);
  const fly = tent!.find(p=>p.color==='#dcb763')!.mesh!;
  const thread = tent!.find(p=>p.color==='#bb7137')!.mesh!;
  const original = getSpec('decoration-meadow-nap-tent')!.parts.find(p=>p.color==='#dcb763')!.mesh!;
  expect(thread.vertices).toBe(fly.vertices);
  expect(thread.triangles.length).toBeGreaterThan(100);
  expect(new Set([...thread.triangles,...fly.triangles])).toEqual(new Set(original.triangles));
  for (let i=0;i<original.vertices.length;i++) {
    if (i%38===0 || i%38>=18) expect(fly.vertices[i]).toEqual(original.vertices[i]);
  }
  expect(fire!.filter(p=>p.color==='#9f5f35')).toHaveLength(12);
});
