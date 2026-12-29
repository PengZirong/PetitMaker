import * as THREE from 'three';
import { expect, it } from 'vitest';
import { loadModels, getSpec } from '../../../view/map3d/models/registry';
import { groupModelGeometry } from '../../../view/map3d/models/build-model';
import { createProximityFade } from '../../../view/map3d/draw/proximity-fade';
import { AssetLayer } from '../../../view/map3d/assets/layer';
import { detailedModel } from '../../../view/map3d/assets/craft';
import { flowerGeometry } from '../../../view/map3d/assets/flowers';
import { finishMaterial, type Surface } from '../../../view/map3d/assets/finish';

it('keeps the coastal footprint and chair bearing plane at both distances', async () => {
  const ids = ['decoration-green-street-patio-umbrella','furniture-sunflower-lounger','facility-station','furniture-park-bench'];
  await loadModels(ids);
  for (const id of ids) {
    const key = 'm:'+id;
    const catalog = JSON.stringify(getSpec(id));
    const close = detailedModel(key)!;
    const middle = detailedModel(key,true)!;
    close.computeBoundingBox();
    middle.computeBoundingBox();
    expect(middle.getAttribute('position').count).toBeLessThan(close.getAttribute('position').count*.90);
    expect(middle.boundingBox!.min.y).toBeCloseTo(close.boundingBox!.min.y,4);
    expect(close.boundingBox!.clone().expandByScalar(.005).containsBox(middle.boundingBox!)).toBe(true);
    expect(JSON.stringify(getSpec(id))).toBe(catalog);
    close.dispose();
    middle.dispose();
  }
});

it('separates constant surface shaders and preserves the wake cutout only on the pier', () => {
  const atlas = new THREE.Texture();
  const keys = new Set<string>();
  for (const [kind, value] of [['pier',9],['canvas',6],['lounger',8],['bench',12]] as [Surface,number][]) {
    const m = finishMaterial(undefined,atlas,kind);
    keys.add(m.customProgramCacheKey());
    const s = { ...THREE.ShaderLib.lambert, uniforms: {} } as Parameters<typeof m.onBeforeCompile>[0];
    m.onBeforeCompile(s,{} as THREE.WebGLRenderer);
    for (const stage of [s.vertexShader,s.fragmentShader]) {
      expect(stage).toContain('const float uFinish = '+value+'.;');
      expect(stage).not.toContain('uniform float uFinish;');
    }
    expect(s.fragmentShader.includes('#define HQ_PIER')).toBe(kind==='pier');
    expect(s.fragmentShader.includes('float crest =')).toBe(kind==='pier');
    m.dispose();
  }
  expect(keys.size).toBe(4);
  atlas.dispose();
});

it('keeps the three flowering shoots in both meshes and restores the fade near the lens', async () => {
  const ids = ['flower-daisy-yellow','flower-rose','flower-violet'];
  await loadModels(ids);
  for (const id of ids) {
    const key = 'm:'+id, close = flowerGeometry(key)!, middle = flowerGeometry(key,true)!;
    expect(middle.index!.count).toBeLessThan(close.index!.count*.85);
    expect(new Set(middle.getAttribute('aShoot').array)).toEqual(new Set(close.getAttribute('aShoot').array));
    expect(middle.getAttribute('normal').array.every(Number.isFinite)).toBe(true);
    close.dispose();
    middle.dispose();
    const layer = new AssetLayer({} as THREE.WebGLRenderer,createProximityFade(),()=>{});
    const geo = groupModelGeometry(key,'full')!;
    const material = new THREE.MeshLambertMaterial();
    const mesh = new THREE.InstancedMesh(geo,material,1);
    mesh.name = key;
    mesh.setMatrixAt(0,new THREE.Matrix4());
    const groups = new Map([[key,{geo,mesh,isModel:true,capacity:1,instances:[],boundsStale:false}]]);
    layer.update(groups,18,new THREE.Vector3(0,18,0));
    const mid = mesh.geometry;
    expect(mesh.material.customProgramCacheKey()).toBe('solid-garden-flower-v4');
    layer.update(groups,2,new THREE.Vector3(0,1,0));
    expect(mesh.geometry).not.toBe(mid);
    expect(mesh.material.customProgramCacheKey()).toBe('garden-flower-v4');
    layer.update(groups,18,new THREE.Vector3(0,18,0));
    expect(mesh.geometry).toBe(mid);
    layer.dispose();
    expect(mesh.geometry).toBe(geo);
    expect(mesh.material).toBe(material);
    mesh.dispose();
    material.dispose();
  }
});
