import { expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { CrownNeighbours } from '../../../view/map3d/vegetation/crown-neighbours';
import type { InstanceGroup } from '../../../view/map3d/layers/object-layer';

import { makeObject, makeState, setTerrain } from '../../_support/map-state';
import { TerrainType } from '../../../core/model/types';
import { objectInstance } from '../../../view/map3d/geometry/objects/object-meshes';
import { modelGeometry } from '../../../view/map3d/models/build-model';
import { loadModels } from '../../../view/map3d/models/registry';
import { writeInstance } from '../../../view/map3d/layers/object-layer';
import { createProximityFade } from '../../../view/map3d/draw/proximity-fade';
import { VegetationLayer } from '../../../view/map3d/vegetation/layer';

function grove() {
  const geo = new THREE.BoxGeometry(3,4,3).translate(0,2,0);
  const material = new THREE.MeshLambertMaterial();
  const mesh = new THREE.InstancedMesh(geo,material,3);
  const group: InstanceGroup = {geo,mesh,capacity:3,isModel:true,instances:[],boundsStale:false};
  const groups = new Map([['m:tree-apple',group]]);
  const field = new CrownNeighbours();
  const place = (i: number, x: number, z: number, y = 0) =>
    mesh.setMatrixAt(i,new THREE.Matrix4().makeTranslation(x,y,z));
  place(0,0,0);
  place(1,3,0);
  place(2,-3,0);
  const update = () => field.update(groups,112,112);
  const read = (x=0,z=0) => {
    const {width,height,data} = field.table.value!.image;
    const offset = 4*(Math.floor(x)+(width>>1) + width*(Math.floor(z)+(height>>1)));
    return Array.from((data as Uint8Array).slice(offset,offset+4));
  };
  const dispose = () => {
    field.dispose();
    mesh.dispose();
    geo.dispose();
    material.dispose();
  };
  return {mesh,geo,groups,field,place,update,read,dispose};
}

it('keeps both neighbours in an avenue and excludes lower, hidden and coincident plants', () => {
  const {mesh,field,place,update,read,dispose} = grove();
  update();
  const east = read()[0]!;
  expect(east).toBeGreaterThan(0);
  expect(read()).toEqual([east,east,0,0]);
  expect(read(3)).toEqual([0,east,0,0]);
  place(1,0,3);
  place(2,-3,0,-3);
  update();
  expect(read()).toEqual([0,0,east,0]);
  mesh.setMatrixAt(1,new THREE.Matrix4().makeScale(0,0,0));
  update();
  expect(read()).toEqual([0,0,0,0]);
  place(1,3,0);
  place(2,.15,.15);
  update();
  expect(read()).toEqual([0,0,0,0]);
  mesh.count = 1;
  update();
  expect(field.ready.value).toBe(false);
  expect(read()).toEqual([0,0,0,0]);
  dispose();
});

it('reuses the lookup on camera upload changes and preserves it exactly on a permutation', () => {
  const {mesh,geo,field,place,update,dispose} = grove();
  const positions = geo.getAttribute('position').array.slice();
  const transforms = mesh.instanceMatrix.array.slice();
  update();
  expect(mesh.instanceMatrix.array).toEqual(transforms);
  expect(geo.getAttribute('position').array).toEqual(positions);
  const texture = field.table.value!, version = texture.version;
  const initial = (texture.image.data as Uint8Array).slice();
  mesh.instanceMatrix.needsUpdate = true;
  update();
  expect(field.table.value).toBe(texture);
  expect(texture.version).toBe(version);
  place(2,3,0);
  place(1,-3,0);
  update();
  expect(initial.every((n,i)=>n === (texture.image.data as Uint8Array)[i])).toBe(true);
  const released = vi.fn();
  texture.addEventListener('dispose',released);
  mesh.visible = false;
  update();
  expect(field.table.value).toBeNull();
  expect(field.ready.value).toBe(false);
  dispose();
  expect(released).toHaveBeenCalledOnce();
});

it('projects catalog trees from placement coordinates and live terrain heights, even with a stale saved rise', async () => {
  await loadModels(['tree-apple']);
  const state = makeState(32,24);
  const a = {...makeObject('tree-apple',6,7),id:'a'};
  const b = {...makeObject('tree-apple',8,7),id:'b'};
  state.objects.set(a.id,a);
  state.objects.set(b.id,b);
  const geo = modelGeometry('tree-apple')!.clone();
  const material = new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true,side:THREE.DoubleSide});
  const mesh = new THREE.InstancedMesh(geo,material,2);
  mesh.name = 'm:tree-apple';
  const group: InstanceGroup = {geo,mesh,capacity:2,isModel:true,instances:[],boundsStale:false};
  const groups = new Map([[mesh.name,group]]);
  const field = new CrownNeighbours();
  const update = () => {
    const resolved = [a,b].map(obj=>objectInstance(state,obj)!);
    for (const [i,{groupKey,inst}] of resolved.entries()) {
      expect(groupKey).toBe(mesh.name);
      group.instances[i] = inst;
      writeInstance(group,i,inst);
    }
    field.update(groups,state.template.width,state.template.height);
    return resolved.map(r => r.inst);
  };
  const lookup = (ix: number, iz: number) => {
    const {data,width,height} = field.table.value!.image;
    expect([width,height]).toEqual([36,28]);
    const base = 4*(ix + iz*width);
    return Array.from((data as Uint8Array).slice(base,base+4));
  };
  const original = update();
  expect(original.map(({x,y,z})=>[x,y,z])).toEqual([[-9.5,.08,-4.5],[-7.5,.08,-4.5]]);
  const first = lookup(8,9)[0]!;
  expect(first).toBeGreaterThan(0);
  expect(lookup(10,9)).toEqual([0,first,0,0]);
  expect(lookup(9,9)).toEqual([0,0,0,0]);
  const texture = field.table.value!, version = texture.version;
  update();
  expect(texture.version).toBe(version);
  for (const x of [8,9]) for (const z of [7,8]) setTerrain(state,x,z,TerrainType.Mountain,6);
  expect(update()[1]!.y).toBe(6);
  expect(texture.version).toBeGreaterThan(version);
  expect(lookup(8,9)[0]).toBeGreaterThanOrEqual(first);
  expect(lookup(10,9)).toEqual([0,0,0,0]);
  b.position = {x:20,y:7};
  update();
  expect(field.ready.value).toBe(false);
  expect(lookup(8,9)).toEqual([0,0,0,0]);
  expect(lookup(10,9)).toEqual([0,0,0,0]);
  field.dispose();
  mesh.dispose();
  material.dispose();
  geo.dispose();
});

it('uses the whole half-open table without wrapping, and clears oversized and resized maps', () => {
  const {mesh,groups,field,place,update,read,dispose} = grove();
  mesh.count = 2;
  place(0,-58,-58);
  place(1,-56,-58);
  update();
  expect(read(-58,-58)[0]).toBeGreaterThan(0);
  place(0,57.75,57);
  place(1,55.75,57);
  update();
  expect(read(57,57)[1]).toBeGreaterThan(0);
  expect(read(-58,-58)).toEqual([0,0,0,0]);
  place(0,58,57);
  update();
  expect(field.ready.value).toBe(false);
  const first = field.table.value!, released = vi.fn();
  first.addEventListener('dispose',released);
  field.update(groups,113,115);
  expect(field.table.value).not.toBe(first);
  expect(released).toHaveBeenCalledOnce();
  field.update(groups,509,112);
  expect(field.table.value).toBeNull();
  expect(field.ready.value).toBe(false);
  dispose();
});

it('bounds the four directional weights, ignores the six-cell horizon and resolves an elevated diagonal', () => {
  const {mesh,field,place,update,read,dispose} = grove();
  mesh.count = 2;
  place(1,6,0,9);
  update();
  expect(field.ready.value).toBe(false);
  place(1,-2,-2,5);
  update();
  const diagonal = read();
  expect(diagonal[1]).toBeGreaterThan(0);
  expect(diagonal[1]).toBe(diagonal[3]);
  expect(diagonal[0]!+diagonal[2]!).toBe(0);
  expect(read(-2,-2)).toEqual([0,0,0,0]);
  for (const y of [-.5,0,.08,1,4,9]) for (const d of [.5,1,2,3,4,5,6,10]) {
    place(1,d,0,y);
    update();
    const east = read()[0]! / 255;
    expect(east).toBeGreaterThanOrEqual(0);
    expect(east).toBeLessThanOrEqual(1);
    if (d >= 6) expect(east).toBe(0);
    if (y >= 4 && d === 1) expect(east).toBe(1);
    for (const height of [.0,.039,.065,.087,.092]) for (const sun of [-.5,0,.5]) {
      const shadow = east*(1-THREE.MathUtils.smoothstep(height,.039,.087))*(.90-.20*sun);
      expect(shadow).toBeGreaterThanOrEqual(0);
      expect(shadow).toBeLessThanOrEqual(1);
      if (height >= .087) expect(shadow).toBe(0);
    }
  }
  dispose();
});

it('keeps the neighbour lookup out of fragment and shadow shaders and releases it on a weather switch', async () => {
  await loadModels(['tree-apple']);
  const geo = modelGeometry('tree-apple')!.clone();
  const stock = new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true,side:THREE.DoubleSide});
  const mesh = new THREE.InstancedMesh(geo,stock,2);
  mesh.name = 'm:tree-apple';
  mesh.setMatrixAt(0,new THREE.Matrix4().makeTranslation(-1,.08,0));
  mesh.setMatrixAt(1,new THREE.Matrix4().makeTranslation(1,.08,0));
  const groups = new Map([[mesh.name,{geo,mesh,capacity:2,isModel:true,instances:[],boundsStale:false}]]);
  const state = makeState(), layer = new VegetationLayer(new THREE.Scene(),createProximityFade(),{value:0});
  const sun = new THREE.DirectionalLight();
  const update = (daySun?: THREE.DirectionalLight) => layer.update(state,groups,new THREE.Vector3(),10,
    {trees:true,grass:false,wind:false,daySun});
  const renderer = {} as THREE.WebGLRenderer;
  const shader = { ...THREE.ShaderLib.lambert, uniforms:{} } as Parameters<THREE.Material['onBeforeCompile']>[0];
  const depth = { ...THREE.ShaderLib.depth, uniforms:{} } as Parameters<THREE.Material['onBeforeCompile']>[0];
  update(sun);
  mesh.material.onBeforeCompile(shader,renderer);
  mesh.customDepthMaterial!.onBeforeCompile(depth,renderer);
  expect(shader.vertexShader.match(/texelFetch\(uGrove,/g)).toHaveLength(1);
  expect(shader.vertexShader).toContain('ivec2(floor(plant))');
  const leaf = shader.vertexShader;
  const gate = leaf.indexOf('vTreeLight.z == 0. && aFlex < .066)');
  expect(gate).toBeGreaterThan(leaf.indexOf('if (uGroveReady'));
  expect(gate).toBeLessThan(leaf.indexOf('texelFetch(uGrove'));
  expect(leaf).toContain('float openSky = smoothstep(.05,.76,aCrownAxis.y) * aTreeLight.x;');
  expect(leaf).toContain('float low = 1.-smoothstep(.031,.066,aFlex);');
  expect(leaf).toContain('facing * low * (1.-openSky) * vLeafPaint.z');
  expect(shader.fragmentShader).not.toContain('uGrove');
  expect(depth.vertexShader+depth.fragmentShader).not.toContain('uGrove');
  const table = shader.uniforms.uGrove!, ready = shader.uniforms.uGroveReady!;
  const current = table.value as THREE.DataTexture;
  expect(ready.value).toBe(true);
  expect(current.format).toBe(THREE.RGBAFormat);
  expect(current.type).toBe(THREE.UnsignedByteType);
  expect(current.generateMipmaps).toBe(false);
  const released = vi.fn();
  current.addEventListener('dispose',released);
  update();
  expect(ready.value).toBe(false);
  expect(table.value).toBeNull();
  expect(released).toHaveBeenCalledOnce();
  update(sun);
  expect(table.value).not.toBe(current);
  expect(ready.value).toBe(true);
  layer.dispose();
  expect(mesh.material).toBe(stock);
  expect(mesh.geometry).toBe(geo);
  expect(mesh.customDepthMaterial).toBeUndefined();
  expect(table.value).toBeNull();
  expect(ready.value).toBe(false);
  geo.dispose();
  stock.dispose();
  mesh.dispose();
});
