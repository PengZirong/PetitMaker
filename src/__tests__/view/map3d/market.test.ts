import { expect, it } from 'vitest';
import * as THREE from 'three';
import { finishMaterial, surfaceOf } from '../../../view/map3d/assets/finish';
import { cabin } from '../../../view/map3d/assets/district';
import { stall } from '../../../view/map3d/assets/market';
import { createProximityFade } from '../../../view/map3d/draw/proximity-fade';
import { getSpec, loadModels } from '../../../view/map3d/models/registry';

it('shares one awning and pottery program without changing other timber finishes', () => {
  const texture = new THREE.Texture();
  const keys = ['furniture-food-stall','furniture-bazaar-stall','decoration-sprouting-star-large-planter','furniture-park-bench'];
  for (const [i,key] of keys.entries()) {
    const market = i<3;
    const material = finishMaterial(createProximityFade(),texture,surfaceOf('m:'+key));
    const shader = {uniforms:{},
      vertexShader:THREE.ShaderLib.lambert.vertexShader,
      fragmentShader:THREE.ShaderLib.lambert.fragmentShader,
    } as Parameters<typeof material.onBeforeCompile>[0];
    material.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
    expect(material.customProgramCacheKey()==='catalog-market').toBe(market);
    expect(shader.uniforms.uFinish!.value).toBe([14,14,15,12][i]);
    expect(shader.fragmentShader.includes('float aaShop')).toBe(market);
    expect(shader.vertexShader.includes('front*hem')).toBe(market);
    expect(material.userData.rigidCatalog).toBe(!market);
    expect(shader.vertexShader.includes('vec2(.267,.432)')).toBe(market);
    material.dispose();
  }
  texture.dispose();
});

it('rests the vase on the display and joins the awning to the front seam', async () => {
  const ids = ['furniture-food-stall','furniture-bazaar-stall'];
  await loadModels(ids);
  const [food,cloth] = ids.map((id,i)=>{
    const parts = getSpec(id)!.parts.map(p=>({...p}));
    stall(parts,i===1);
    return parts;
  });
  const vase = food!.find(p=>p.color==='#41a9af')!;
  expect(vase.pos[1]).toBeCloseTo(.8333);
  expect(vase.mesh!.triangles.length).toBe(90);
  const stripe = cloth!.filter(p=>p.color==='#9ce2c5' || p.color==='#449ea2');
  expect(stripe).toHaveLength(8);
  for (const panel of stripe) {
    const [,,z] = panel.mesh!.vertices[0]!;
    expect(z*panel.size[2]).toBeCloseTo(-.48335);
    expect(panel.size[1]+panel.pos[1]).toBeLessThan(2.1667);
  }
});

it('caps each stone with six upward triangles above the mortar', async () => {
  const id = 'building-pine-cabin';
  await loadModels([id]);
  const parts = getSpec(id)!.parts.map(p=>({...p}));
  cabin(parts);
  const stones = parts.filter(p=>p.mesh && p.size[1]===.015 && p.pos[2]<-.8);
  expect(stones).toHaveLength(8);
  for (const p of stones) {
    const {vertices,triangles} = p.mesh!;
    expect(triangles.length).toBe(22);
    const up = triangles.filter(face=>face.every(i=>vertices[i]![1]===1));
    expect(up.length).toBe(6);
    for (const [a,b,c] of up) {
      const edge = (i: number)=>new THREE.Vector3(...vertices[i]!).sub(new THREE.Vector3(...vertices[a]!));
      expect(edge(b).cross(edge(c)).y).toBeGreaterThan(0);
    }
  }
});
