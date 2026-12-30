import * as THREE from 'three';
import { expect, it } from 'vitest';
import { createProximityFade } from '../../../view/map3d/draw/proximity-fade';
import { groupModelGeometry } from '../../../view/map3d/models/build-model';
import { loadModels } from '../../../view/map3d/models/registry';
import { AssetLayer } from '../../../view/map3d/assets/layer';
import { flowerGeometry, gardenFlower } from '../../../view/map3d/assets/flowers';

it('keeps garden flowers rooted, deterministic and inside the original plot across LOD changes', async () => {
  const ids = [
    'flower-rose','flower-rose-blue','flower-rose-cyan',
    'flower-violet','flower-violet-pink','flower-violet-cyan',
    'flower-daisy','flower-daisy-yellow','flower-daisy-cyan',
  ];
  await loadModels(ids);
  expect(gardenFlower('m:flower-rose-blue')).toBe(true);
  expect(gardenFlower('m:tree-apple')).toBe(false);
  const layer = new AssetLayer({} as THREE.WebGLRenderer,createProximityFade(),() => {});
  const mat = new THREE.MeshLambertMaterial();
  const groups = new Map(ids.map(id => {
    const key = 'm:'+id;
    const geo = groupModelGeometry(key,'full')!;
    const mesh = new THREE.InstancedMesh(geo,mat,1);
    mesh.name = key;
    return [key,{ geo,mesh,isModel: true,capacity: 1,instances: [],boundsStale: false }];
  }));
  layer.update(groups,10,undefined,55,true);
  expect(layer.animated).toBe(false);
  layer.setBreeze(2, true);
  layer.update(groups,10,undefined,55,true);
  expect(layer.animated).toBe(true);
  for (const [key,{geo,mesh}] of groups) {
    for (const [mat, source] of [[mesh.material, THREE.ShaderLib.lambert],[mesh.customDepthMaterial!, THREE.ShaderLib.depth]] as const) {
      const shader = { ...source, uniforms: {} } as Parameters<THREE.Material['onBeforeCompile']>[0];
      mat.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
      if (mat === mesh.material) {
        expect(shader.vertexShader).toContain('vVein = aVein;');
        expect(shader.vertexShader).toContain('mat2 windToLocal');
        expect(shader.fragmentShader).toContain('fwidth(vVein.x)');
      }
      expect(shader.vertexShader).toContain('mat2 turn');
      expect(shader.vertexShader).toContain('turn*transformed.xz');
      expect(shader.vertexShader).toContain('attribute float aShoot;');
      expect(shader.vertexShader).toContain('transformed.xz += lean*transformed.y;');
      expect(shader.vertexShader).toContain('.5/max(.5,length(transformed.xz))');
    }
    const g = mesh.geometry;
    expect(g).not.toBe(geo);
    const second = flowerGeometry(key)!;
    const pos = g.getAttribute('position');
    expect(pos.array.every(Number.isFinite)).toBe(true);
    expect(pos.array).toEqual(second.getAttribute('position').array);
    expect(g.hasAttribute('aObjFade')).toBe(true);
    const shoots = g.getAttribute('aShoot');
    expect(shoots.count).toBe(pos.count);
    expect(shoots.array).toEqual(second.getAttribute('aShoot').array);
    // Three independent stalks and a single rooted crown.
    expect(new Set(shoots.array).size).toBe(4);
    expect(shoots.normalized).toBe(true);
    expect(g.index!.count / 3).toBeLessThan(800);
    expect(pos.count).toBeLessThan(g.index!.count * .4);
    expect(Math.max(...g.index!.array)).toBeLessThan(pos.count);
    expect(g.getAttribute('normal').array.every(Number.isFinite)).toBe(true);
    const veins = g.getAttribute('aVein');
    expect(veins.count).toBe(pos.count);
    expect(veins.normalized).toBe(true);
    expect(veins.array).toEqual(second.getAttribute('aVein').array);
    const width = Array.from({ length: pos.count }, (_, i) => veins.getX(i));
    expect(Math.min(...width)).toBeLessThan(-.9);
    expect(Math.max(...width)).toBeGreaterThan(.9);
    const tissue = g.getAttribute('aTissue');
    expect(tissue.count).toBe(pos.count);
    expect(tissue.normalized).toBe(true);
    expect(Math.max(...tissue.array)).toBeGreaterThan(100);
    expect(Math.min(...tissue.array)).toBeLessThan(-100);
    expect(tissue.array).toEqual(second.getAttribute('aTissue').array);
    const phases = new Map<number, number>();
    for (let i = 0; i < pos.count; i++) {
      const phase = shoots.getX(i);
      phases.set(phase, Math.max(phases.get(phase) ?? 0, pos.getY(i)));
    }
    const heights = [...phases.values()].sort((a, b) => a - b);
    expect(heights[0]!).toBeLessThan(.1);
    expect(heights[1]!).toBeLessThan(heights[3]! * .8);
    expect(heights[2]!).toBeGreaterThan(heights[1]!);
    expect(new Set(g.getAttribute('color').array).size).toBeGreaterThan(45);
    g.computeBoundingBox();
    geo.computeBoundingBox();
    expect(g.boundingBox!.min.y).toBeCloseTo(geo.boundingBox!.min.y,3);
    expect(g.boundingBox!.max.y).toBeCloseTo(geo.boundingBox!.max.y,3);
    const radius = Array.from({length:pos.count},(_,i)=>Math.hypot(pos.getX(i),pos.getZ(i)));
    expect(Math.max(...radius)).toBeLessThan(.50001);
    second.dispose();
  }
  layer.update(groups,38,undefined,55,true);
  expect(layer.animated).toBe(false);
  for (const {geo,mesh} of groups.values()) {
    expect(mesh.geometry).toBe(geo);
    expect(mesh.material).toBe(mat);
    expect(mesh.customDepthMaterial).toBeUndefined();
  }
  layer.setBreeze(5, false);
  layer.update(groups,10,undefined,55,true);
  expect(layer.animated).toBe(false);
  layer.dispose();
  for (const {geo,mesh} of groups.values()) {
    expect(mesh.geometry).toBe(geo);
    expect(mesh.material).toBe(mat);
    expect(mesh.customDepthMaterial).toBeUndefined();
    mesh.dispose();
  }
  mat.dispose();
});
