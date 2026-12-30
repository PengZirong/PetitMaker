import { expect, it } from 'vitest';
import * as THREE from 'three';
import { finishMaterial, surfaceOf } from '../../../view/map3d/assets/finish';
import { detailedModel } from '../../../view/map3d/assets/craft';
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
    expect(shader.fragmentShader.includes('bool wax = false')).toBe(market);
    expect(shader.fragmentShader.includes('if (wax)')).toBe(market);
    expect(shader.fragmentShader.includes('float overhead =')).toBe(market);
    expect(shader.fragmentShader.includes('shop.y < .841')).toBe(market);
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
    stall(parts,i===1,true);
    return parts;
  });
  const vase = food!.find(p=>p.color==='#41a9af')!;
  expect(vase.pos[1]).toBeCloseTo(.8333);
  expect(vase.mesh!.triangles.length).toBe(120);
  const stripe = cloth!.filter(p=>p.color==='#87b497' && p.mesh);
  expect(stripe).toHaveLength(8);
  for (const panel of stripe) {
    const [,,z] = panel.mesh!.vertices[0]!;
    expect(z*panel.size[2]).toBeCloseTo(-.48335);
    expect(panel.size[1]+panel.pos[1]).toBeLessThan(2.1667);
  }
});

it('rounds fruit and pottery normals while leaving an open handle and a sharp lip', async () => {
  const id = 'furniture-food-stall';
  await loadModels([id]);
  const geo = detailedModel('m:'+id,false,true)!;
  const mat = new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  const mesh = new THREE.Mesh(geo,mat);
  const ray = (x: number)=>new THREE.Raycaster(
    new THREE.Vector3(x,1.057,-.5),new THREE.Vector3(0,0,1),0,.7).intersectObject(mesh,false);
  expect(ray(.677)).toHaveLength(0);
  expect(ray(.75).length).toBeGreaterThan(0);
  const positions = geo.getAttribute('position'), normals = geo.getAttribute('normal');
  const parts = getSpec(id)!.parts.map(p=>({...p}));
  stall(parts,false,true);
  let end = positions.count;
  for (const part of parts.slice(-8).reverse()) {
    const start = end-3*part.mesh!.triangles.length;
    const splits = new Map<string,THREE.Vector3>();
    for (let i=start;i<end;i++) {
      const position = new THREE.Vector3().fromBufferAttribute(positions,i).toArray().join(',');
      const normal = new THREE.Vector3().fromBufferAttribute(normals,i);
      expect(normal.length()).toBeCloseTo(1,5);
      const other = splits.get(position);
      if (other) expect(other.equals(normal)).toBe(true);
      splits.set(position,normal);
    }
    end = start;
  }
  // The flat top of the gold-rimmed opening must not inherit the
  // adjacent smooth normals from the shoulder or the fruit.
  expect(Math.abs(normals.getY(end-1))).toBeCloseTo(1);
  mat.dispose();
  geo.dispose();
});

it('caps each stone with six upward triangles above the mortar', async () => {
  const id = 'building-pine-cabin';
  await loadModels([id]);
  const parts = getSpec(id)!.parts.map(p=>({...p}));
  cabin(parts);
  const stones = parts.filter(p=>p.mesh && p.size[1]===.015 && p.pos[2]<-.8);
  // The pine landing uses the alternating short-long-short bond.
  expect(stones).toHaveLength(7);
  expect([.104,.080,.056].map(y => stones.filter(p => Math.abs(p.pos[1]+.015-y)<.001).length))
    .toEqual([2,3,2]);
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

it('uses separate shoulders for the lime, apple and pomegranate within the old display budget', async () => {
  const id = 'furniture-food-stall';
  await loadModels([id]);
  const parts = getSpec(id)!.parts.map(p=>({...p}));
  stall(parts,false,true);
  const front = parts.slice(-8,-2).filter(p=>p.pos[2]<0);
  expect(front).toHaveLength(3);
  expect(front.map(p=>p.mesh!.triangles.length)).toEqual([81,81,81]);
  expect(new Set(front.map(p=>p.size[1])).size).toBe(3);
  for (const p of front) {
    expect(p.pos[1]).toBeCloseTo(.9013);
    expect(p.mesh!.vertices[0]![1]).toBe(0);
  }
  const shoulders = front.map(p=>p.mesh!.vertices[18]![1]);
  expect(new Set(shoulders).size).toBe(3);
});


it('fits three distinct rear fruit above the tray without increasing the display budget', async () => {
  const id = 'furniture-food-stall';
  await loadModels([id]);
  const parts = getSpec(id)!.parts.map(p=>({...p}));
  stall(parts,false,true);
  const rear = parts.slice(-8,-2).filter(p=>p.pos[2]>0);
  const front = parts.slice(-8,-2).filter(p=>p.pos[2]<0);
  const mouth = parts.at(-9)!.mesh!;
  expect(mouth.triangles).toHaveLength(7);
  expect(rear).toHaveLength(3);
  expect(new Set(rear.map(p=>p.size[1])).size).toBe(3);
  let cost = mouth.triangles.length+8; // Extra leaf on the avocado
  for (const fruit of rear) {
    cost += fruit.mesh!.triangles.length;
    expect(fruit.pos[2]+fruit.size[2]/2).toBeLessThanOrEqual(.28);
    expect(fruit.pos[1]).toBeCloseTo(.9023);
    for (const neighbour of [...front,...rear]) {
      if (neighbour===fruit) continue;
      const gap = Math.hypot(fruit.pos[0]-neighbour.pos[0],fruit.pos[2]-neighbour.pos[2]);
      expect(gap).toBeGreaterThan((fruit.size[2]+neighbour.size[2])/2);
    }
  }
  expect(cost).toBeLessThanOrEqual(3*30+36); // R49 rear row and closed cylinder
});
