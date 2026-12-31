import * as THREE from 'three';
import { expect, it } from 'vitest';
import { AssetLayer } from '../../../view/map3d/assets/layer';
import { addProximityFade, createProximityFade, ensureFadeRadius, solidSphereMaterial } from '../../../view/map3d/draw/proximity-fade';
import { previewMaterial } from '../../../view/map3d/draw/preview-material';
import { groupModelGeometry } from '../../../view/map3d/models/build-model';
import { loadModels } from '../../../view/map3d/models/registry';

const renderer = {} as THREE.WebGLRenderer;
const far = new THREE.Vector3(100,10,0);
function compile(mat: THREE.Material) {
  const shader = {...THREE.ShaderLib.lambert,uniforms:{}} as Parameters<THREE.Material['onBeforeCompile']>[0];
  mat.onBeforeCompile(shader,renderer);
  return shader;
}

function group(key: string, geo: THREE.BufferGeometry, source: THREE.Material, capacity = 1) {
  const mesh = new THREE.InstancedMesh(geo,source,capacity);
  mesh.name = key;
  return {geo,mesh,capacity,isModel:true,instances:[],boundsStale:false};
}

it('omits only the sphere fade for full catalog lighting, retaining hooks, depth and both cache entries', async () => {
  const ids = ['building-myhouse','flower-rose','decoration-stone-garden-mossy-rock',
    'decoration-wildwood-bonfire','decoration-meadow-nap-tent'];
  await loadModels(ids);
  const fade = createProximityFade(), time = {value:3};
  const source = new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true,side:THREE.DoubleSide});
  addProximityFade(source,fade);
  const restore = previewMaterial(source,'object',time);
  const original = source.onBeforeCompile;
  source.onBeforeCompile = (shader,r) => {
    original.call(source,shader,r);
    shader.fragmentShader += '\n// extra source hook';
  };
  const layer = new AssetLayer(renderer,fade,()=>{});
  const groups = new Map(ids.map(id => {
    const key = 'm:'+id;
    const geo = groupModelGeometry(key,'full')!;
    ensureFadeRadius(geo);
    return [key,group(key,geo,source)];
  }));
  layer.update(groups,12);
  const faded = [...groups.values()].map(g=>g.mesh.material);
  layer.update(groups,12,far);
  const solids = [...groups.values()].map(g=>g.mesh.material);
  let disposed = 0;
  for (const [i,{geo,mesh}] of [...groups.values()].entries()) {
    const lit = faded[i]!, solid = solids[i]!;
    expect(lit).not.toBe(source);
    expect(solid).not.toBe(lit);
    expect(solid.customProgramCacheKey()).toBe(lit.customProgramCacheKey()+'|solid-sphere-v1');
    expect(solid.onBeforeRender).toBe(lit.onBeforeRender);
    expect(solid.userData.rigidCatalog).toBe(true);
    expect(mesh.geometry).toBe(geo);
    const near = compile(lit), full = compile(solid);
    expect(near.fragmentShader).toContain('fadeK <= fadeDither');
    expect(near.uniforms.uFadeMode).toBe(fade.uniforms.uFadeMode);
    expect(full.uniforms.uFadeMode).toBeUndefined();
    expect(full.uniforms.uSkyTime).toBe(time);
    expect(full.vertexShader).toContain('float rank = aDepthRank');
    expect(full.vertexShader).not.toMatch(/vFade|aObjFade|fadeOrigin/);
    expect(full.fragmentShader).not.toMatch(/uFade|vFade|fadeDither|discard/);
    // The entire lighting and source tail after clipping must survive.
    const tail = (s: string) => s.slice(s.indexOf('#include <clipping_planes_fragment>'));
    expect(tail(full.fragmentShader)).toBe(tail(near.fragmentShader));
    expect(full.fragmentShader).toContain('// extra source hook');
    if (i===0) {
      solid.onBeforeRender(renderer,new THREE.Scene(),new THREE.PerspectiveCamera(),geo,mesh,new THREE.Group());
      expect(full.uniforms.uHomeFull!.value).toBe(true);
    }
    for (const mat of [lit,solid]) mat.addEventListener('dispose',()=>{ disposed++; });
  }
  for (const mark of [undefined,new THREE.Vector3(0,0,-7)]) {
    fade.atLens(.3,1,mark);
    layer.update(groups,12,far);
    for (const [i,g] of [...groups.values()].entries()) expect(g.mesh.material).toBe(faded[i]);
  }
  fade.byObject();
  layer.update(groups,12,far);
  for (const [i,g] of [...groups.values()].entries()) expect(g.mesh.material).toBe(solids[i]);
  expect(disposed).toBe(0);
  layer.dispose();
  expect(disposed).toBe(ids.length*2);
  for (const {mesh} of groups.values()) {
    expect(mesh.material).toBe(source);
    mesh.dispose();
  }
  restore(); source.dispose();
});

it('requires all live placements and all fade origins to clear the safety margin', () => {
  const source = new THREE.MeshLambertMaterial({vertexColors:true});
  const geo = new THREE.BoxGeometry(), fade = createProximityFade();
  addProximityFade(source,fade);
  const data = new THREE.BufferAttribute(new Float32Array(geo.attributes.position!.count*4),4);
  for (let i=0;i<data.count;i++) data.setXYZW(i,0,0,0,.2);
  for (let i=0;i<4;i++) data.setXYZW(i,2,0,0,.5);
  geo.setAttribute('aObjFade',data);
  const key = 'm:furniture-park-bench', batch = group(key,geo,source,2);
  const groups = new Map([[key,batch]]);
  const layer = new AssetLayer(renderer,fade,()=>{});
  // The second origin is at 12 and its scaled radius is 1.
  batch.mesh.setMatrixAt(1,new THREE.Matrix4().makeScale(2,1,1).setPosition(8,0,0));
  const at = (x: number) => {
    layer.update(groups,20,new THREE.Vector3(x,0,0));
    return batch.mesh.material;
  };
  const near = at(16.04), clear = at(16.06);
  expect(compile(near).fragmentShader).toContain('fadeDither');
  expect(compile(clear).fragmentShader).not.toContain('fadeDither');
  expect(at(15)).toBe(near);
  batch.mesh.count = 1;
  expect(at(15)).toBe(clear);
  batch.mesh.position.setX(1);
  expect(at(15)).toBe(near);
  batch.mesh.position.setX(0);
  expect(at(Infinity)).toBe(near);
  batch.mesh.count = 0;
  expect(at(15)).toBe(source);
  layer.dispose(); batch.mesh.dispose(); geo.dispose(); source.dispose();
});

it('keeps span box fades and custom sources, and disposes replaced variants once', () => {
  const fade = createProximityFade();
  const source = new THREE.MeshLambertMaterial({vertexColors:true});
  addProximityFade(source,fade);
  const geo = new THREE.BoxGeometry();
  ensureFadeRadius(geo);
  const bridge = group('m:bridge-light-wood',geo,source);
  const key = 'm:decoration-meadow-nap-tent';
  const first = group(key,geo,source);
  const layer = new AssetLayer(renderer,fade,()=>{});
  const groups = new Map([[key,first],[bridge.mesh.name,bridge]]);
  layer.update(groups,12);
  const lit = first.mesh.material;
  layer.update(groups,12,far);
  expect(compile(bridge.mesh.material).vertexShader).toContain('uFadeHalf');
  const solid = first.mesh.material;
  expect(solid).not.toBe(lit);
  let disposed = 0;
  for (const mat of [lit,solid]) mat.addEventListener('dispose',()=>{ disposed++; });
  const printed = new THREE.MeshLambertMaterial({vertexColors:true,map:new THREE.Texture()});
  const second = group(key,geo,printed);
  groups.set(key,second);
  layer.update(groups,12,far);
  expect(second.mesh.material).toBe(printed);
  expect(disposed).toBe(2);
  layer.dispose();
  expect(disposed).toBe(2);
  for (const {mesh} of [first,second,bridge]) mesh.dispose();
  source.dispose(); printed.map!.dispose(); printed.dispose(); geo.dispose();
});

it('limits omission to the exact registered sphere and resets scope even on a failed compile', () => {
  const source = new THREE.MeshLambertMaterial(), lit = source.clone();
  const fade = createProximityFade();
  expect(solidSphereMaterial(source,lit,fade)).toBeUndefined();
  addProximityFade(source,fade,'box');
  expect(solidSphereMaterial(source,lit,fade)).toBeUndefined();
  addProximityFade(source,fade);
  expect(solidSphereMaterial(source,lit,createProximityFade())).toBeUndefined();
  const other = new THREE.MeshLambertMaterial();
  addProximityFade(other,fade);
  lit.onBeforeCompile = (shader,r) => {
    other.onBeforeCompile(shader,r);
    expect(shader.fragmentShader).toContain('fadeDither');
    throw Error('test failure');
  };
  const solid = solidSphereMaterial(source,lit,fade)!;
  const shader = {...THREE.ShaderLib.lambert,uniforms:{}} as Parameters<THREE.Material['onBeforeCompile']>[0];
  expect(()=>solid.onBeforeCompile(shader,renderer)).toThrow('test failure');
  Object.assign(shader,THREE.ShaderLib.lambert,{uniforms:{}});
  source.onBeforeCompile(shader,renderer);
  expect(shader.fragmentShader).toContain('fadeDither');
  solid.dispose(); source.dispose(); lit.dispose(); other.dispose();
});

it.each(['m:flower-rose','m:furniture-park-bench','m:decoration-meadow-nap-tent'])(
  'rechecks edited paint against both cached lighting passes for %s', key => {
    const fade = createProximityFade();
    const layer = new AssetLayer(renderer,fade,()=>{});
    const source = new THREE.MeshLambertMaterial({vertexColors:true});
    addProximityFade(source,fade);
    const geo = new THREE.BoxGeometry();
    ensureFadeRadius(geo);
    const batch = group(key,geo,source);
    const groups = new Map([[key,batch]]);
    const update = (eye?: THREE.Vector3) => {
      layer.update(groups,12,eye);
      expect(batch.mesh.geometry).toBe(geo);
      return batch.mesh.material;
    };
    let released = 0;
    const watch = (m: THREE.Material) => m.addEventListener('dispose',()=>{ released++; });
    const texture = new THREE.Texture();
    let expected = 0;
    for (const slot of ['map','lightMap','aoMap','emissiveMap','bumpMap','normalMap',
      'displacementMap','specularMap','alphaMap','envMap'] as const) {
      const near = update(), solid = update(far);
      expect(near).not.toBe(source);
      expect(solid).not.toBe(near);
      expect(update()).toBe(near);
      expect(update(far)).toBe(solid);
      watch(near);
      watch(solid);
      source[slot] = texture;
      expect(update(far)).toBe(source);
      expect(update()).toBe(source);
      expected += 2;
      expect(released).toBe(expected);
      source[slot] = null;
    }
    expect(update(far)).not.toBe(source);
    source.color.setHex(0x5a93e5);
    expect(update(far)).toBe(source);
    source.color.setHex(0xffffff);
    const old = update();
    expect(old).not.toBe(source);
    source.side = THREE.DoubleSide;
    expect(update()).not.toBe(old);
    expect(update(far).side).toBe(THREE.DoubleSide);
    layer.dispose();
    expect(released).toBe(expected);
    expect(batch.mesh.material).toBe(source);
    batch.mesh.dispose(); geo.dispose(); source.dispose(); texture.dispose();
  },
);

it('leaves externally replaced surfaces in place on update, buffer growth and disposal', () => {
  const key = 'm:furniture-park-bench';
  const layer = new AssetLayer(renderer,createProximityFade(),()=>{});
  const source = new THREE.MeshLambertMaterial({vertexColors:true});
  const edited = new THREE.MeshLambertMaterial({vertexColors:true,color:0x996633});
  const geo = new THREE.BoxGeometry();
  const batch = group(key,geo,source);
  const groups = new Map([[key,batch]]);
  const old = batch.mesh;
  layer.update(groups,12);
  expect(old.material).not.toBe(source);
  old.material = edited;
  layer.update(groups,12);
  expect(old.material).toBe(edited);
  old.material = source;
  layer.update(groups,12);
  expect(old.material).not.toBe(source);
  batch.mesh = group(key,geo,edited,2).mesh;
  layer.update(groups,12);
  expect(batch.mesh.material).toBe(edited);
  expect(old.material).toBe(source);
  batch.mesh.material = source;
  layer.update(groups,12);
  expect(batch.mesh.material).not.toBe(source);
  batch.mesh.material = edited;
  layer.dispose();
  expect(batch.mesh.material).toBe(edited);
  old.dispose(); batch.mesh.dispose(); geo.dispose(); edited.dispose(); source.dispose();
});
