import * as THREE from 'three';
import { expect, it } from 'vitest';
import { AssetLayer } from '../../../view/map3d/assets/layer';
import { CatalogLighting } from '../../../view/map3d/assets/catalog-light';
import { addProximityFade, createProximityFade } from '../../../view/map3d/draw/proximity-fade';
import { previewMaterial } from '../../../view/map3d/draw/preview-material';
import { groupModelGeometry } from '../../../view/map3d/models/build-model';
import { loadModels } from '../../../view/map3d/models/registry';

const ids = ['facility-station','decoration-sprouting-star-large-planter',
  'decoration-stone-garden-mossy-rock','decoration-moonlit-crane-plum-pavilion',
  'furniture-park-bench','greenery-colorful-daisy-box','furniture-daisy-flower-stand'];

function compile(mat: THREE.Material) {
  const shader = { ...THREE.ShaderLib.lambert,uniforms:{} } as Parameters<THREE.Material['onBeforeCompile']>[0];
  mat.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
  return shader;
}

it('lights only catalog surfaces and preserves the stock fade, shader hooks, and depth rank', () => {
  const source = new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
  const fade = createProximityFade(), time = {value:2};
  addProximityFade(source,fade);
  const reset = previewMaterial(source,'object',time);
  const stock = compile(source);
  const pool = new CatalogLighting();
  const keys = new Set<string>();
  for (const id of ids) {
    const name = 'm:'+id;
    const mat = pool.material(name,source) as THREE.Material;
    expect(mat).not.toBe(source);
    expect(mat).toBe(pool.material(name,source));
    const shader = compile(mat);
    keys.add(mat.customProgramCacheKey());
    expect(shader.uniforms.uSkyTime).toBe(time);
    expect(shader.uniforms.uFadeMode).toBe(fade.uniforms.uFadeMode);
    expect(shader.vertexShader).toContain('vCatalogLocal = position;');
    const curved = id.endsWith('-planter') || id.endsWith('-rock');
    expect((mat as THREE.MeshLambertMaterial).flatShading).toBe(!curved);
    expect(source.flatShading).toBe(true);
    const normal = shader.vertexShader.match(/#include <beginnormal_vertex>\n(\{[\s\S]*?\n\})/u)?.[1] ?? '';
    expect(Boolean(normal)).toBe(curved);
    if (curved) {
      expect(normal).toContain('objectNormal');
      expect(normal).not.toMatch(/(transformed|vColor|position\s*[*+\-/]?=|color\s*[*+\-/]?=)/);
    }
    expect(shader.vertexShader.replace('varying vec3 vCatalogLocal;\n','')
      .replace('\nvCatalogLocal = position;','').replace(normal ? '\n'+normal : '','')).toBe(stock.vertexShader);
    expect(shader.fragmentShader.includes('#define HQ_PIER')).toBe(id==='facility-station');
    const light = shader.fragmentShader.split('vec3 p = vCatalogLocal;')[1]!.split('#include <opaque_fragment>')[0]!;
    expect(light).toContain('outgoingLight *=');
    expect(light).not.toMatch(/(diffuseColor(\.\w+)?\s*[*+\-/]?=|texture2D|discard|vColor)/);
    expect(shader.fragmentShader).toContain('#define HQ_SUN');
    expect(shader.fragmentShader.includes('float chassis =')).toBe(id==='facility-station');
    expect(shader.fragmentShader.includes('float arch =')).toBe(id==='decoration-sprouting-star-large-planter');
    expect(pool.material(name+':2',source)).toBe(source);
  }
  expect(keys.size).toBe(ids.length);
  expect(compile(source).fragmentShader).toBe(stock.fragmentShader);
  const print = source.clone();
  print.map = new THREE.Texture();
  expect(pool.material('m:facility-station',print)).toBe(print);
  print.map.dispose();
  print.dispose();
  pool.dispose();
  reset();
  source.dispose();
});

it('keeps the catalog buffers and picker on the actual models when lighting changes', async () => {
  await loadModels(ids);
  const source = new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
  const layer = new AssetLayer({} as THREE.WebGLRenderer,createProximityFade(),()=>{});
  const groups = new Map(ids.map(id=>{
    const key = 'm:'+id;
    const geo = groupModelGeometry(key,'full')!;
    const mesh = new THREE.InstancedMesh(geo,source,1);
    mesh.name = key;
    return [key,{mesh,geo,pick:mesh.raycast,isModel:true,capacity:1,instances:[],boundsStale:false}];
  }));
  const color = [...groups.values()].map(g=>g.geo.getAttribute('color').array.slice());
  let disposed = 0;
  layer.update(groups,12);
  const near = [...groups.values()].map(({mesh,geo,pick})=>{
    expect(mesh.geometry).toBe(geo);
    expect(mesh.material).not.toBe(source);
    expect(mesh.raycast).toBe(pick);
    mesh.material.addEventListener('dispose',()=>{ disposed++; });
    return mesh.material;
  });
  layer.update(groups,100);
  for (const {mesh} of groups.values()) expect(mesh.material).toBe(source);
  layer.update(groups,38);
  expect([...groups.values()].every(({mesh},i)=>mesh.material===near[i])).toBe(true);
  layer.dispose();
  expect(disposed).toBe(ids.length);
  for (const [i,{mesh,geo,pick}] of [...groups.values()].entries()) {
    expect(mesh.geometry).toBe(geo);
    expect(mesh.geometry.getAttribute('color').array).toEqual(color[i]);
    expect(mesh.material).toBe(source);
    expect(mesh.raycast).toBe(pick);
    mesh.dispose();
  }
  source.dispose();
});
