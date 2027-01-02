import { expect, it } from 'vitest';
import * as THREE from 'three';
import { DAISY_STAND, daisyStand } from '../../../view/map3d/assets/daisy-stand';
import { DAISIES, daisyBox } from '../../../view/map3d/assets/garden-craft';
import { AssetLayer } from '../../../view/map3d/assets/layer';
import { groupModelGeometry } from '../../../view/map3d/models/build-model';
import { getSpec, loadModels } from '../../../view/map3d/models/registry';
import { createProximityFade } from '../../../view/map3d/draw/proximity-fade';

it('keeps the four clumps on the shelf and uses the catalogue raycast and contact bounds', async () => {
  await loadModels([DAISY_STAND]);
  const key = 'm:'+DAISY_STAND;
  const source = getSpec(DAISY_STAND)!.parts;
  const snapshot = JSON.stringify(source);
  const parts = daisyStand(source);
  expect(parts.filter(p=>p.color==='#ffd65d')).toHaveLength(4);
  expect(parts.filter(p=>p.color==='#613a24')).toHaveLength(4);
  const geo = groupModelGeometry(key,'full')!;
  const mat = new THREE.MeshLambertMaterial();
  const mesh = new THREE.InstancedMesh(geo,mat,1);
  mesh.name = key;
  const pick = mesh.raycast;
  const groups = new Map([[key,{geo,mesh,isModel:true,capacity:1,instances:[],boundsStale:false}]]);
  const layer = new AssetLayer({} as THREE.WebGLRenderer,createProximityFade(),()=>{});
  layer.update(groups,14,undefined,55,true);
  const detail = mesh.geometry;
  expect(detail).not.toBe(geo);
  expect(mesh.raycast).not.toBe(pick);
  expect(detail.getAttribute('position').count).toBeLessThanOrEqual(geo.getAttribute('position').count);
  detail.computeBoundingBox();
  for (const edge of ['min','max'] as const) {
    expect(detail.boundingBox![edge].distanceTo(geo.boundingBox![edge])).toBeLessThan(.001);
  }
  layer.dispose();
  expect(mesh.raycast).toBe(pick);
  expect(mesh.geometry).toBe(geo);
  expect(JSON.stringify(source)).toBe(snapshot);
  mesh.dispose();
  mat.dispose();
});

it('extends the three low stems without changing their lateral reach or the pollen attachment', async () => {
  await loadModels([DAISIES]);
  const source = getSpec(DAISIES)!.parts;
  const parts = source.map(p=>({...p}));
  daisyBox(parts);
  expect(parts.slice(0,source.length).map(p=>p.color)).toEqual(source.map(p=>p.color));
  const raised = parts.filter((p,i)=>p.color==='#b98a52' && p.pos[1]>source[i]!.pos[1]);
  expect(raised).toHaveLength(3);
  for (let i=0;i<source.length;i++) {
    const stem = source[i]!;
    if (stem.color!=='#426b29') continue;
    const before = (stem.rotX??0)*Math.PI/180, after = (parts[i]!.rotX??0)*Math.PI/180;
    expect(stem.size[1]*Math.sin(before)).toBeCloseTo(parts[i]!.size[1]*Math.sin(after),6);
    const lift = parts[i]!.size[1]*Math.cos(after)-stem.size[1]*Math.cos(before);
    for (let j=i+1;j<=i+11;j++) expect(parts[j]!.pos[1]-source[j]!.pos[1]).toBeCloseTo(lift,6);
  }
});
