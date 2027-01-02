import { expect, it } from 'vitest';
import * as THREE from 'three';
import { DAISIES, daisyBox } from '../../../view/map3d/assets/garden-craft';
import { AssetLayer } from '../../../view/map3d/assets/layer';
import { groupModelGeometry } from '../../../view/map3d/models/build-model';
import { getSpec, loadModels } from '../../../view/map3d/models/registry';
import { createProximityFade } from '../../../view/map3d/draw/proximity-fade';

it('encloses all eighty basket petals and winds each shared edge in opposite directions', async () => {
  await loadModels([DAISIES]);
  const parts = getSpec(DAISIES)!.parts.map(p=>({...p}));
  daisyBox(parts);
  const petals = parts.filter(p=>p.mesh?.triangles.length===12 && p.mesh.vertices.length===8 && p.pos[1]>.43);
  expect(petals).toHaveLength(80);
  for (const petal of petals) {
    const edges = new Set<string>();
    for (const [a,b,c] of petal.mesh!.triangles) {
      edges.add(a+'-'+b).add(b+'-'+c).add(c+'-'+a);
    }
    expect(edges.size).toBe(36);
    for (const key of edges) expect(edges.has(key.split('-').reverse().join('-'))).toBe(true);
  }
});

it('poses the bouquet identically for colour and depth, leaving the wooden base and pick fixed', async () => {
  await loadModels([DAISIES]);
  const key = 'm:'+DAISIES, geo = groupModelGeometry(key,'full')!;
  const mat = new THREE.MeshLambertMaterial();
  const mesh = new THREE.InstancedMesh(geo,mat,1);
  mesh.name = key;
  const shadow = new THREE.MeshDepthMaterial();
  mesh.customDepthMaterial = shadow;
  const groups = new Map([[key,{geo,mesh,isModel:true,capacity:1,instances:[],boundsStale:false}]]);
  const layer = new AssetLayer({} as THREE.WebGLRenderer,createProximityFade(),()=>{});
  layer.update(groups,14,undefined,55,true);
  const detail = mesh.geometry;
  const p = detail.getAttribute('position'), n = detail.getAttribute('normal');
  const tag = detail.getAttribute('aBouquet');
  expect(tag.count).toBe(p.count);
  expect(detail.index).not.toBeNull();
  expect(detail.index!.count/3).toBeLessThanOrEqual(2332);
  const shoots = new Set<number>();
  let petals = 0;
  for (let i=0;i<tag.count;i++) {
    if (tag.getX(i)!==0) shoots.add(tag.getX(i));
    if (p.getY(i)<.31) expect(tag.getX(i)).toBe(0);
    if (tag.getY(i)===1) {
      petals++;
      expect(new THREE.Vector3().fromBufferAttribute(n,i).length()).toBeCloseTo(1,4);
    }
  }
  expect(petals).toBe(80*12*3);
  expect(shoots.size).toBe(8);
  for (const [material,shader] of [[mesh.material,THREE.ShaderLib.lambert],[mesh.customDepthMaterial,THREE.ShaderLib.depth]] as const) {
    const s = {...shader,uniforms:{}} as Parameters<THREE.Material['onBeforeCompile']>[0];
    material.onBeforeCompile(s,{} as THREE.WebGLRenderer);
    expect(s.vertexShader).toContain('if (aBouquet.x>.5)');
    expect(s.vertexShader).toContain('turn*transformed.xz');
    expect(s.vertexShader).toContain('.497/max(.497,length(transformed.xz))');
  }
  layer.update(groups,35,undefined,55,true);
  expect(mesh.geometry).toBe(geo);
  expect(mesh.customDepthMaterial).toBe(shadow);
  layer.update(groups,14,undefined,55,true);
  layer.dispose();
  expect(mesh.customDepthMaterial).toBe(shadow);
  expect(mesh.material).toBe(mat);
  mesh.dispose();
  mat.dispose();
  shadow.dispose();
});
