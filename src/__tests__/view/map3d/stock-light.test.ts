import { expect, it } from 'vitest';
import * as THREE from 'three';
import { stockLight } from '../../../view/map3d/assets/stock-light';
import { loadModels, getSpec } from '../../../view/map3d/models/registry';
import { addProximityFade, createProximityFade } from '../../../view/map3d/draw/proximity-fade';
import { previewMaterial } from '../../../view/map3d/draw/preview-material';

const ids = ['bridge-plank','bridge-light-wood','decoration-wildwood-bonfire','decoration-meadow-nap-tent','decoration-floradise-tent'];

function compile(mat: THREE.Material) {
  const shader = {...THREE.ShaderLib.lambert,uniforms:{}} as Parameters<THREE.Material['onBeforeCompile']>[0];
  mat.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
  return shader;
}

it('matches the actual thirteen cross-logs, six frame logs and five pieces of kindling', async () => {
  await loadModels(ids);
  const bridge = getSpec('bridge-plank')!.parts;
  const logs = bridge.filter(p=>p.shape==='cylinder' && p.size[1]===.89 && p.rotX===90);
  expect(logs).toHaveLength(13);
  for (const [i,p] of logs.entries()) expect(p.pos[0]).toBeCloseTo((i-6)/13,3);
  expect(bridge.filter(p=>p.color==='#c5a36c')).toHaveLength(26);
  const garden = getSpec('bridge-light-wood')!.parts;
  const materials = new Set<string>();
  const groups = [0,0,0];
  for (const part of garden) {
    const ends = [-1,1].map(sign=>Math.abs(part.pos[2]+sign*part.size[2]/2));
    const tags = ends.map(z=>Math.abs(z-.44)<.0003 ? 1 :
      Math.min(Math.abs(Math.abs(z-.43)-.032),Math.abs(Math.abs(z-.43)-.0215))<.0003 ? 2 : 0);
    expect(tags[0]).toBe(tags[1]);
    const tag = tags[0]!;
    groups[tag] = groups[tag]! + 1;
    if (tag===1) materials.add(part.color);
  }
  expect(groups).toEqual([10,14,14]);
  expect(materials.size).toBeGreaterThan(1);
  const frame = getSpec('decoration-wildwood-bonfire')!.parts;
  expect(frame.filter(p=>p.size[1]===1.84)).toHaveLength(6);
  expect(frame.filter(p=>p.seg===5)).toHaveLength(5);
});

it('changes light only and retains source depth, fade, colour and shadow coordinates', () => {
  const source = new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
  const fade = createProximityFade(), time = {value:2};
  addProximityFade(source,fade);
  const reset = previewMaterial(source,'object',time);
  const stock = compile(source);
  const breeze = {value:new THREE.Vector2(2,1)};
  const programs = new Set<string>();
  for (const id of ids) {
    const key = 'm:'+id;
    const variant = stockLight(key,source,breeze) as THREE.MeshLambertMaterial;
    expect(variant).not.toBe(source);
    const bridge = id.startsWith('bridge-');
    expect(variant.onBeforeRender === source.onBeforeRender).toBe(!bridge);
    expect(variant.color).toEqual(source.color);
    expect(variant.flatShading).toBe(source.flatShading);
    const shader = compile(variant);
    programs.add(variant.customProgramCacheKey());
    if (id==='bridge-light-wood') {
      expect(shader.vertexShader).toContain('vTimber = vec3(slat');
      expect(shader.fragmentShader).toContain('bool deck = vTimber.x');
      expect(shader.fragmentShader).not.toContain('&& c.r>.5 &&');
    }
    if (bridge) {
      expect(shader.vertexShader).toContain('abs(cameraPosition-middle)-extent');
      expect(shader.vertexShader).not.toContain('aObjFade.w * fadeScale');
      expect(shader.uniforms.uFadeHalf).toBeDefined();
      expect(shader.uniforms.uFadeMode).toBe(fade.uniforms.uFadeMode);
    } else expect(shader.vertexShader.replace('varying vec3 vStockLocal;\n','')
      .replace('\nvStockLocal = position;','')).toBe(stock.vertexShader);
    expect(shader.uniforms.uSkyTime).toBe(time);
    expect(shader.uniforms.uFadeMode).toBe(fade.uniforms.uFadeMode);
    const light = shader.fragmentShader.split('vec3 p = vStockLocal;')[1]!.split('#include <opaque_fragment>')[0]!;
    expect(light).toContain('outgoingLight *=');
    expect(light).not.toMatch(/diffuseColor(\.\w+)?\s*[*+\-/]?=|texture2D|discard|vColor|outgoingLight\s*=/);
    expect(light.includes('indexX/13.')).toBe(id==='bridge-plank');
    if (id==='decoration-wildwood-bonfire') {
      expect(shader.uniforms.uStockBreeze).toBe(breeze);
      expect(light).toContain('uStockBreeze.x*uStockBreeze.y');
    } else expect(shader.uniforms.uStockBreeze).toBeUndefined();
    expect(stockLight(key+':2',source,breeze)).toBe(source);
    variant.dispose();
  }
  expect(programs.size).toBe(ids.length);
  expect(compile(source).fragmentShader).toBe(stock.fragmentShader);
  expect(stockLight('m:bridge-unknown',source,breeze)).toBe(source);
  const array = [source];
  expect(stockLight('m:bridge-plank',array,breeze)).toBe(array);
  const print = new THREE.MeshLambertMaterial({map:new THREE.Texture(),vertexColors:true});
  expect(stockLight('m:bridge-plank',print,breeze)).toBe(print);
  print.map!.dispose();
  print.dispose();
  reset();
  source.dispose();
});
