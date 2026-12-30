import { expect, it } from 'vitest';
import * as THREE from 'three';
import { AssetLayer } from '../../../view/map3d/assets/layer';
import { bonfireKey, dressOuting } from '../../../view/map3d/assets/outings';
import { createProximityFade } from '../../../view/map3d/draw/proximity-fade';
import { groupModelGeometry } from '../../../view/map3d/models/build-model';
import { getSpec, loadModels } from '../../../view/map3d/models/registry';

const tent = 'decoration-meadow-nap-tent';
const fire = bonfireKey.slice(2);

it('opens the flap under a pinned ridge and keeps the ember bed in the log frame', async ()=>{
  await loadModels([tent,fire]);
  const dressed = (id: string)=>dressOuting('m:'+id,getSpec(id)!.parts.map(p=>({...p})));
  const cloth = dressed(tent);
  const fly = cloth.find(p=>p.color==='#dcb763')!.mesh!;
  const old = getSpec(tent)!.parts[0]!.mesh!;
  for (let strip=0;strip<25;strip++) {
    const top = strip*38+9;
    expect(fly.vertices[top]).toEqual(old.vertices[top]);
  }
  const canopy = cloth.find(p=>p.color==='#e3bb63')!.mesh!;
  expect(canopy.triangles.some(t=>t.every(i=>i<5))).toBe(false);
  const opening = cloth.find(p=>p.color==='#75603a' && p.mesh?.vertices.length===10)!.mesh!;
  expect(new Set(opening.vertices.map(v=>v[2]))).toEqual(new Set([-.7,-.31]));
  const logs = dressed(fire);
  const flames = logs.filter(p=>p.shape==='cylinder' && p.seg===5);
  expect(flames).toHaveLength(5);
  expect(flames).toEqual(getSpec(fire)!.parts.filter(p=>p.shape==='cylinder' && p.seg===5));
});

it('uses one campsite program, suspends idle motion and restores the shadow material at distance', async ()=>{
  await loadModels([tent,fire]);
  const count = (geo: THREE.BufferGeometry)=>geo.getAttribute('position').count;
  const groups = new Map([fire,tent].map(id=>{
    const key = 'm:'+id;
    const geo = groupModelGeometry(key,'full')!;
    const mesh = new THREE.InstancedMesh(geo,new THREE.MeshLambertMaterial(),1);
    mesh.name = key;
    return [key,{geo,mesh,isModel:true,capacity:1,instances:[],boundsStale:false}];
  }));
  const renderer = {} as THREE.WebGLRenderer;
  const layer = new AssetLayer(renderer,createProximityFade(),()=>{});
  const {geo,mesh} = groups.get(bonfireKey)!;
  const prior = new THREE.MeshDepthMaterial();
  mesh.customDepthMaterial = prior;
  layer.setBreeze(3,true);
  layer.update(groups,12,undefined,55,true);
  expect(layer.animated).toBe(true);
  expect(count(mesh.geometry)).toBeLessThan(count(geo));
  expect(mesh.customDepthMaterial).not.toBe(prior);
  expect(groups.get('m:'+tent)!.mesh.material.customProgramCacheKey()).toBe(mesh.material.customProgramCacheKey());
  const shader = {uniforms:{},vertexShader:THREE.ShaderLib.lambert.vertexShader,
    fragmentShader:THREE.ShaderLib.lambert.fragmentShader} as Parameters<typeof mesh.material.onBeforeCompile>[0];
  mesh.material.onBeforeCompile(shader,renderer);
  expect(shader.uniforms.uHearth!.value).toBe(true);
  // The original five sticks remain rigid. Only the light moves from
  // the centre to the inner faces of the surrounding logs.
  expect(shader.vertexShader).not.toMatch(/transformed\.[xyz]+\s*\+=/);
  expect(shader.fragmentShader).toContain('float plume =');
  expect(shader.fragmentShader).toContain('pulse*firelight');
  const lighting = shader.fragmentShader.split('if (uHearth) {')[1]!;
  expect(lighting).not.toMatch(/outgoingLight\s*=/);
  const motion = shader.uniforms.uAssetWind!.value as THREE.Vector2;
  expect(motion.toArray()).toEqual([3,1]);
  layer.setBreeze(4,false);
  layer.update(groups,12,undefined,55,true);
  expect(layer.animated).toBe(false);
  expect(motion.toArray()).toEqual([4,0]);
  layer.setBreeze(5,true);
  layer.update(groups,31,undefined,55,true);
  expect(mesh.customDepthMaterial).toBe(prior);
  expect(layer.animated).toBe(false);
  layer.update(groups,12,undefined,55,true);
  layer.dispose();
  expect(mesh.customDepthMaterial).toBe(prior);
  for (const {mesh} of groups.values()) {
    mesh.material.dispose();
    mesh.dispose();
  }
  prior.dispose();
});
