import { expect, it } from 'vitest';
import * as THREE from 'three';
import { groupModelGeometry } from '../../../view/map3d/models/build-model';
import { stockLight } from '../../../view/map3d/assets/stock-light';
import { loadModels, getSpec } from '../../../view/map3d/models/registry';
import { addProximityFade, createProximityFade } from '../../../view/map3d/draw/proximity-fade';
import { previewMaterial } from '../../../view/map3d/draw/preview-material';
import { daylightReturn } from '../../../view/map3d/lighting/daylight-return';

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
  const hot = frame.filter(p=>new THREE.Color(p.color).r>.8);
  expect(hot).toEqual(frame.filter(p=>p.seg===5));
  // The emitter phase is constant on each of the five sticks.
  expect(new Set(hot.map(p=>new THREE.Color(p.color).g)).size).toBe(5);
});

it('locates the original door and lamp without catching the rear vent or adjacent canvas', async () => {
  const id = 'decoration-meadow-nap-tent';
  await loadModels([id]);
  const {parts} = getSpec(id)!;
  const panel = parts[2]!, opening = parts[3]!, lamp = parts[27]!;
  expect(lamp.pos[1]+lamp.size[1]/2).toBeCloseTo(1.692);
  expect(lamp.pos[2]).toBeCloseTo(-1.29);
  const geo = groupModelGeometry('m:'+id,'full')!;
  const points = geo.getAttribute('position'), colors = geo.getAttribute('color');
  const p = new THREE.Vector3(), c = new THREE.Color();
  let doorCount = 0, panelCount = 0;
  for (let i=0; i<points.count; i++) {
    p.fromBufferAttribute(points,i).multiplyScalar(2.09253/2.212);
    c.fromBufferAttribute(colors,i);
    if (Math.abs(p.z+.708)<.0015 && Math.abs(p.x)<.223 && p.y<1.03) {
      expect(c.getHexString()).toBe(opening.color.slice(1));
      doorCount++;
    }
    if (Math.abs(p.z+.704)<.0015 && Math.abs(p.x)<.621 && p.y<1.481) {
      expect(c.getHexString()).toBe(panel.color.slice(1));
      panelCount++;
    }
  }
  expect(doorCount).toBe(3*opening.mesh!.triangles.length);
  expect(panelCount).toBe(3*panel.mesh!.triangles.length);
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
    expect(variant.opacity).toBe(source.opacity);
    expect(variant.transparent).toBe(source.transparent);
    expect(variant.map).toBe(source.map);
    expect(variant.flatShading).toBe(source.flatShading);
    const shader = compile(variant);
    expect(shader.fragmentShader.includes('#define HQ_RIGID_SUN')).toBe(bridge);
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
    } else if (id==='decoration-wildwood-bonfire') {
      const vertex = shader.vertexShader;
      expect(vertex).toContain('varying float vHearthSeed;');
      expect(vertex).toContain('#ifdef USE_INSTANCING');
      expect(vertex).toContain('float seed = fract(dot(instanceMatrix[3].xz,vec2(.228,.541)));');
      expect(vertex).toContain('vHearthSeed = seed;');
      expect(vertex).toContain('vHearthSeed = fract(dot(modelMatrix[3].xz,vec2(.228,.541)));');
      const stockVertex = vertex.replace('varying float vHearthSeed;\n','')
        .replace('varying vec3 vStockLocal;\n','')
        .replace(/\n\n +vStockLocal = position;[\s\S]*?#endif\n +/,'');
      expect(stockVertex).toBe(stock.vertexShader);
    } else expect(shader.vertexShader.replace('varying vec3 vStockLocal;\n','')
      .replace('\nvStockLocal = position;','')).toBe(stock.vertexShader);
    expect(shader.uniforms.uSkyTime).toBe(time);
    expect(shader.uniforms.uFadeMode).toBe(fade.uniforms.uFadeMode);
    const light = shader.fragmentShader.split('vec3 p = vStockLocal;')[1]!.split('#include <opaque_fragment>')[0]!;
    expect(light).toContain('outgoingLight *=');
    expect(light).not.toMatch(/diffuseColor(\.\w+)?\s*[*+\-/]?=|texture2D|discard|vColor|outgoingLight\s*=/);
    expect(light.includes('indexX/13.')).toBe(id==='bridge-plank');
    expect(light.includes(daylightReturn)).toBe(id==='bridge-light-wood');
    if (id==='bridge-light-wood') {
      expect(light).toContain('if (!deck) {'+daylightReturn+'}');
      expect(light.indexOf('if (!deck)')).toBeGreaterThan(light.indexOf('float lip = smoothstep'));
    }
    if (id==='decoration-wildwood-bonfire') {
      expect(shader.uniforms.uStockBreeze).toBe(breeze);
      expect(shader.fragmentShader).toContain('varying float vHearthSeed;');
      expect(light).toContain('uStockBreeze.x*uStockBreeze.y + vHearthSeed*8.');
      expect(light).toContain('float pulse = .89+.08*gust+.067*sin(8.7*t);');
      expect(light).toContain('float front = height-p.y');
      expect(light).toContain('pulse*axial*flicker');
      // At a fixed axial location the same pulse that lights the grass
      // must drive the wood, with no independent phase or negative gain.
      const gain = /float flicker = ([\d.]+)\*pulse-([\d.]+);/.exec(light)!;
      const reflected = (pulse: number) => pulse*(Number(gain[1])*pulse-Number(gain[2]));
      expect(reflected(.89)).toBeCloseTo(.81,2);
      expect(reflected(.89-.08-.067)).toBeGreaterThan(.35);
      expect(reflected(.89+.08+.067)).toBeLessThan(1.4);
      expect(reflected(.89+.08+.067)-reflected(.89-.08-.067)).toBeGreaterThan(.9);
      expect(light).not.toMatch(/gl_FragColor|opacity|transformed|position/);
    } else expect(shader.uniforms.uStockBreeze).toBeUndefined();
    if (id==='decoration-meadow-nap-tent') {
      expect(light).toContain('float inward = max(0.,jamb)/reach;');
      expect(light).toContain('c*lantern*spill');
      expect(light).toContain('abs(abs(p.z)-.383)');
    }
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
  expect(stockLight('m:bridge-light-wood',print,breeze)).toBe(print);
  print.map!.dispose();
  print.dispose();
  reset();
  source.dispose();
});
