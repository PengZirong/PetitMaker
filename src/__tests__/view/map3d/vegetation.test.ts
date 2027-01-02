import { expect, it } from 'vitest';
import * as THREE from 'three';
import { makeState, setTerrain } from '../../_support/map-state';
import { TerrainType } from '../../../core/model/types';
import { objectOccupancyMask } from '../../../state/objects/object-geometry';
import { createProximityFade } from '../../../view/map3d/draw/proximity-fade';
import { VegetationLayer } from '../../../view/map3d/vegetation/layer';
import { grassHeight } from '../../../view/map3d/vegetation/meadow';
import { crown, treeDetail } from '../../../view/map3d/vegetation/trees';

it('respects half-grid footprints, water, steps, cuts and the boundary', () => {
  const state = makeState();
  state.objects.set('a', { id: 'a', catalogId: 'path-garden-stone', position: { x: 6, y: 7 }, rotation: 0, elevation: 0 });
  const blocked = objectOccupancyMask(state);
  for (const x of [6, 7]) for (const y of [7, 8]) expect(grassHeight(state, blocked, x, y)).toBeNull();
  expect(grassHeight(state, blocked, 0, 0)).toBeNull();
  setTerrain(state, 4, 4, TerrainType.Water, 2);
  expect(grassHeight(state, blocked, 4, 4)).toBeNull();
  setTerrain(state, 4, 4, TerrainType.Mountain, 2);
  expect(grassHeight(state, blocked, 4, 4)).toBe(2);
  state.cells[4]![4]!.terrain!.corners = ['fan', 'square', 'square', 'square'];
  expect(grassHeight(state, blocked, 4, 4)).toBeNull();
});

it('keeps the same authored height and valid indices at every LOD', () => {
  const box = new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 4, 1));
  for (const id of ['tree-fir', 'tree-peach', 'tree-apple']) {
    let last = Infinity;
    for (const dist of [9, 20, 43, 160]) {
      const g = crown(id, box, treeDetail(dist))!;
      expect(g.boundingBox!.max.y).toBeCloseTo(4);
      expect(g.index!.count).toBeLessThan(last);
      last = g.index!.count;
      expect(Math.max(...g.index!.array)).toBeLessThan(g.getAttribute('position').count);
      expect(g.getAttribute('normal').array.every(Number.isFinite)).toBe(true);
      g.dispose();
    }
  }
  expect(crown('tree-bamboo', box, 2)).toBeNull();
});

it('restores the existing tree group, preserves hit ids and never picks ground details', () => {
  const scene = new THREE.Scene();
  const layer = new VegetationLayer(scene, createProximityFade(), { value: 0 });
  const state = makeState();
  const geo = new THREE.BoxGeometry(2, 4, 2).translate(0, 2, 0);
  const material = new THREE.MeshLambertMaterial();
  const mesh = new THREE.InstancedMesh(geo, material, 1);
  mesh.name = 'm:tree-apple';
  const group = { geo, mesh, isModel: true, capacity: 1, instances: [], boundsStale: false };
  const groups = new Map([[mesh.name, group]]);
  const focus = new THREE.Vector3();
  const before = mesh.onBeforeShadow, after = mesh.onAfterShadow;
  const ray = new THREE.Raycaster(new THREE.Vector3(0, 6, 0), new THREE.Vector3(0, -1, 0));
  layer.update(state, groups, focus, 9, { grass: true, trees: true, remodel: true, wind: true });
  expect(layer.animated).toBe(true);
  expect(mesh.renderOrder).toBeLessThan(-1);
  expect(mesh.geometry).not.toBe(geo);
  const camera = new THREE.PerspectiveCamera();
  const args: Parameters<typeof mesh.onBeforeShadow> = [
    {} as THREE.WebGLRenderer, scene, camera, camera, mesh.geometry, mesh.material, new THREE.Group(),
  ];
  const full = mesh.geometry.drawRange.count;
  mesh.onBeforeShadow(...args);
  expect(mesh.geometry.drawRange.count).toBeGreaterThan(0);
  expect(mesh.geometry.drawRange.count).toBeLessThan(mesh.geometry.index!.count * .72);
  mesh.onAfterShadow(...args);
  expect(mesh.geometry.drawRange.count).toBe(full);
  expect(ray.intersectObject(mesh)[0]?.instanceId).toBe(0);
  expect(scene.children.length).toBeGreaterThan(0);
  expect(ray.intersectObjects(scene.children)).toHaveLength(0);
  layer.update(state, groups, focus, 9, { grass: false, trees: false, wind: false });
  expect(layer.animated).toBe(false);
  expect(mesh.renderOrder).toBe(0);
  expect(mesh.geometry).toBe(geo);
  expect(mesh.material).toBe(material);
  expect(mesh.onBeforeShadow).toBe(before);
  expect(mesh.onAfterShadow).toBe(after);
  expect(scene.children).toHaveLength(0);
  layer.dispose();
  mesh.dispose();
  material.dispose();
  geo.dispose();
});

it('preserves pink Hexia flowers and orange Tafa flowers at every camera scale', () => {
  const box = new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 4, 1));
  for (const id of ['tree-peach', 'tree-flame', 'tree-apple', 'tree-ginkgo']) {
    for (const detail of [0, 1, 2, 3] as const) {
      const g = crown(id, box, detail)!;
      const color = g.getAttribute('color'), bend = g.getAttribute('aFlex');
      const sum = new THREE.Vector3();
      const mask = g.getAttribute('aLeafPaint');
      let pink = 0, stamens = 0;
      for (let i = 0; i < color.count; i++) {
        if (mask.getZ(i) < 0) {
          const [r, green, b] = new THREE.Vector3().fromBufferAttribute(color, i).toArray();
          if (r > b && b > green) pink++;
          if (r > green && green > b) stamens++;
        } else if (bend.getX(i) > 0) sum.add(new THREE.Vector3().fromBufferAttribute(color, i));
      }
      const [r, green, b] = sum.toArray();
      if (id === 'tree-peach') {
        expect(green).toBeGreaterThan(r);
        expect(pink).toBeGreaterThan(0);
        expect(stamens).toBeGreaterThan(0);
      } else if (id === 'tree-apple') {
        expect(green).toBeGreaterThan(r);
        expect(green).toBeGreaterThan(b);
      } else {
        expect(r).toBeGreaterThan(green);
        expect(green).toBeGreaterThan(b);
      }
      g.dispose();
    }
  }
});

it('uses the same tree variants across slot orders and restores canonical and hidden matrices', async () => {
  const { varyTrees } = await import('../../../view/map3d/vegetation/variation');
  const { composeInstance } = await import('../../../view/map3d/layers/object-layer');
  const geo = new THREE.BoxGeometry(2, 4, 2).translate(0, 2, 0);
  const material = new THREE.MeshLambertMaterial();
  const mesh = new THREE.InstancedMesh(geo, material, 3);
  const instances = [0, 4, 8].map(x => ({x, y: 0, z: 2, rotationY: 0, scaleX: 1, scaleY: 1, scaleZ: 1,
    color: [1, 1, 1] as const}));
  const group = { geo, mesh, isModel: true, capacity: 3, instances, boundsStale: false };
  instances.forEach((inst, i) => mesh.setMatrixAt(i, composeInstance(new THREE.Matrix4(), inst)));
  mesh.setMatrixAt(2, new THREE.Matrix4().makeScale(0, 0, 0));
  const original = mesh.instanceMatrix.array.slice();
  varyTrees(group);
  const varied = mesh.instanceMatrix.array.slice();
  expect(varied[0]).not.toEqual(varied[16]);
  expect(varied.slice(32)).toEqual(original.slice(32));
  varyTrees(group);
  expect(mesh.instanceMatrix.array).toEqual(varied);
  varyTrees(group, true);
  expect(mesh.instanceMatrix.array).toEqual(original);
  instances.reverse();
  mesh.setMatrixAt(2, composeInstance(new THREE.Matrix4(), instances[2]!));
  varyTrees(group);
  expect(mesh.instanceMatrix.array.slice(32)).toEqual(varied.slice(0,16));
  mesh.dispose();
  material.dispose();
  geo.dispose();
});

it('paints fan-leaf fans with finite local coordinates and a mipmapped tile', async () => {
  const { leafPaint } = await import('../../../view/map3d/vegetation/leaves');
  const texture = leafPaint();
  expect(texture.generateMipmaps).toBe(true);
  expect(texture.image.data).toEqual(leafPaint().image.data);
  const box = new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 4, 1));
  const g = crown('tree-ginkgo', box, 2)!;
  expect(g.getAttribute('aLeafPaint').count).toBe(g.getAttribute('position').count);
  expect(g.getAttribute('aLeafPaint').array.every(Number.isFinite)).toBe(true);
  expect(g.index!.count / 3).toBeLessThan(2000);
  g.dispose();
  texture.dispose();
});

it('restores the same crown after layer changes and releases cached LODs on teardown', async () => {
  const { writeInstance, writeMatrix } = await import('../../../view/map3d/layers/object-layer');
  const scene = new THREE.Scene();
  const layer = new VegetationLayer(scene, createProximityFade(), { value: 0 });
  const state = makeState();
  const geo = new THREE.BoxGeometry(2, 4, 2).translate(0, 2, 0);
  const material = new THREE.MeshLambertMaterial();
  const mesh: THREE.InstancedMesh = new THREE.InstancedMesh(geo, material, 1);
  mesh.name = 'm:tree-ginkgo';
  const inst = { x: 4, y: 2, z: -3, rotationY: Math.PI / 2, scaleX: 1, scaleY: 1, scaleZ: 1,
    color: [1, 1, 1] as const };
  const group = { geo, mesh, isModel: true, capacity: 1, instances: [inst], boundsStale: false };
  const groups = new Map([[mesh.name, group]]);
  writeInstance(group, 0, inst);
  const canonical = mesh.instanceMatrix.array.slice();
  const update = (distance: number) => layer.update(state, groups, new THREE.Vector3(), distance,
    { trees: true, remodel: true, wind: false, grass: false });
  update(20);
  const variant = mesh.instanceMatrix.array.slice();
  const medium = mesh.geometry;
  writeMatrix(group, 0, new THREE.Matrix4().makeScale(0, 0, 0));
  update(20);
  expect(mesh.instanceMatrix.array[5]).toBe(0);
  writeInstance(group, 0, inst);
  update(20);
  expect(mesh.instanceMatrix.array).toEqual(variant);
  let released = 0;
  medium.addEventListener('dispose', () => released++);
  update(10);
  expect(mesh.geometry).not.toBe(medium);
  mesh.geometry.addEventListener('dispose', () => released++);
  update(20);
  expect(mesh.geometry).toBe(medium);
  layer.dispose();
  expect(mesh.instanceMatrix.array).toEqual(canonical);
  expect(mesh.geometry).toBe(geo);
  expect(released).toBe(2);
  mesh.dispose();
  geo.dispose();
  material.dispose();
});

it('keeps only wind-blown blades in an empty meadow and clears optional props on reset', () => {
  const scene = new THREE.Scene(), state = makeState(64,64);
  const plants = new VegetationLayer(scene, createProximityFade(), { value: 0 });
  const flags = { trees: false, wind: true, grass: true };
  const focus = new THREE.Vector3();
  const batches = () => scene.children.map(m=>m.name).sort();
  const mesh = (kind: string) => scene.getObjectByName('meadow:'+kind) as THREE.InstancedMesh;
  plants.update(state,new Map(),focus,12,flags);
  expect(batches()).toEqual(['meadow:grass','meadow:sedge']);
  expect(plants.animated).toBe(true);
  const grass = ['grass','sedge'].map(kind=>{
    const batch = mesh(kind);
    expect(batch.count).toBeGreaterThan(0);
    expect(batch.geometry.getAttribute('aFlex').array.some(v=>v>0)).toBe(true);
    // Positive paint.x selects the optional flower palette in long grass.
    const paint = batch.geometry.getAttribute('aLeafPaint');
    for (let i=0; i<paint.count; i++) expect(paint.getX(i)).toBe(0);
    return batch.instanceMatrix.array.slice(0,16*batch.count);
  });
  plants.update(state,new Map(),focus,12,{...flags,remodel:true});
  let released = 0;
  for (const kind of ['flowers','shrub','litter']) {
    const batch = mesh(kind);
    expect(batch.count).toBeGreaterThan(0);
    batch.geometry.addEventListener('dispose',()=>released++);
  }
  plants.update(state,new Map(),focus,12,flags);
  expect(released).toBe(3);
  expect(batches()).toEqual(['meadow:grass','meadow:sedge']);
  for (const [i,kind] of ['grass','sedge'].entries()) {
    const batch = mesh(kind);
    expect(batch.instanceMatrix.array.slice(0,16*batch.count)).toEqual(grass[i]);
  }
  expect(state.objects.size).toBe(0);
  plants.dispose();
});

it('confines rim tufts to exposed mountain faces and drops them with their hidden layer', () => {
  const state = makeState();
  setTerrain(state, 5, 5, TerrainType.Mountain, 2);
  setTerrain(state, 6, 5, TerrainType.Mountain, 2);
  const scene = new THREE.Scene();
  const plants = new VegetationLayer(scene, createProximityFade(), { value: 0 });
  const flags = { trees: false, wind: false, grass: true };
  plants.update(state, new Map(), new THREE.Vector3(), 10, flags);
  const rim = scene.getObjectByName('meadow:rim') as THREE.InstancedMesh;
  expect(rim.count).toBe(6);
  plants.update(state, new Map(), new THREE.Vector3(), 10, { ...flags, grass: false });
  expect(scene.getObjectByName('meadow:rim')).toBeUndefined();
  plants.dispose();
});

it('keeps the same meadow placements while zooming, then retires the faded batch', () => {
  const state = makeState();
  const scene = new THREE.Scene();
  const plants = new VegetationLayer(scene, createProximityFade(), { value: 0 });
  const flags = { trees: false, wind: false, grass: true };
  const focus = new THREE.Vector3();
  plants.update(state, new Map(), focus, 12, flags);
  const grass = scene.getObjectByName('meadow:grass') as THREE.InstancedMesh;
  const version = grass.instanceMatrix.version;
  const paint = grass.geometry.getAttribute('aLeafPaint');
  expect(paint.getZ(0)).toBe(-2);
  plants.update(state, new Map(), focus, 33, flags);
  expect(grass.instanceMatrix.version).toBe(version);
  expect(scene.getObjectByName('meadow:grass')).toBe(grass);
  plants.update(state, new Map(), focus, 34, flags);
  expect(scene.children).toHaveLength(0);
  plants.dispose();
});

it('keeps the upper ginkgo canopy more amber than its lower fans across detail levels', () => {
  const box = new THREE.Box3(new THREE.Vector3(-1,0,-1),new THREE.Vector3(1,4,1));
  for (const detail of [0,1,2,3] as const) {
    const g = crown('tree-ginkgo', box, detail)!;
    const color = g.getAttribute('color'), position = g.getAttribute('position'), flex = g.getAttribute('aFlex');
    const lower = new THREE.Vector3(), upper = new THREE.Vector3(), rgb = new THREE.Vector3();
    for (let i = 0; i < color.count; i++) {
      if (flex.getX(i) <= 0) continue;
      const y = position.getY(i);
      if (y < 2.6) lower.add(rgb.fromBufferAttribute(color, i));
      if (y > 3.45) upper.add(rgb.fromBufferAttribute(color, i));
    }
    expect(lower.y / lower.x).toBeGreaterThan(upper.y / upper.x);
    g.dispose();
  }
});

it('uses opaque depth rejection only when every tree is clear of the free-view fade', () => {
  const scene = new THREE.Scene(), fade = createProximityFade(), camera = new THREE.PerspectiveCamera();
  const layer = new VegetationLayer(scene, fade, { value: 0 });
  const geo = new THREE.BoxGeometry(2, 4, 2).translate(0, 2, 0);
  const original = new THREE.MeshLambertMaterial();
  const mesh = new THREE.InstancedMesh(geo, original, 2);
  mesh.name = 'm:tree-apple';
  mesh.setMatrixAt(1, new THREE.Matrix4().makeTranslation(0,0,20));
  const group = { geo, mesh, isModel:true, capacity:2, instances:[], boundsStale:false };
  const groups = new Map([[mesh.name, group]]);
  const focus = new THREE.Vector3(), state = makeState();
  const update = () => layer.update(state, groups, focus, 15, { camera, trees:true, remodel:true, grass:false, wind:true });
  camera.position.set(0,2,10);
  update();
  const solid = mesh.material;
  const crown = mesh.geometry;
  const source = () => {
    const shader = { uniforms:{}, vertexShader:'#include <project_vertex>', fragmentShader:'#include <clipping_planes_fragment>' };
    mesh.material.onBeforeCompile(shader as THREE.WebGLProgramParametersWithUniforms, {} as THREE.WebGLRenderer);
    return shader;
  };
  expect(source().fragmentShader).not.toContain('discard');
  expect(source().vertexShader).toContain('aDepthRank');
  camera.position.z = 19;
  update();
  expect(mesh.geometry).toBe(crown);
  expect(source().fragmentShader).toContain('discard');
  camera.position.z = 10;
  fade.atLens(.2,1,new THREE.Vector3(0,0,-12));
  update();
  expect(mesh.material).not.toBe(solid);
  fade.byObject();
  update();
  expect(mesh.material).toBe(solid);
  mesh.position.z = 10;
  update();
  expect(mesh.material).not.toBe(solid);
  layer.dispose();
  expect(mesh.material).toBe(original);
  mesh.dispose();
  geo.dispose();
  original.dispose();
});

it('samples tuft paint only in snow and keeps both solid and fading meadow lighting', () => {
  const scene = new THREE.Scene(), state = makeState(64,64);
  const fade = createProximityFade();
  const layer = new VegetationLayer(scene, fade, { value: 3 });
  const focus = new THREE.Vector3(), camera = new THREE.PerspectiveCamera(55, 1.5, .1, 100);
  camera.position.set(0, 15, 12);
  camera.lookAt(focus);
  const update = (snow = false, remodel = false) => layer.update(state, new Map(), focus, 16,
    { grass: true, trees: false, wind: true, camera, snow, remodel });
  const compile = () => {
    const mesh = scene.getObjectByName('meadow:grass') as THREE.InstancedMesh;
    const mat = mesh.material as THREE.Material;
    const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as Parameters<THREE.Material['onBeforeCompile']>[0];
    mat.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    return { ...shader, key: mat.customProgramCacheKey() };
  };
  update();
  const tags = new Set<number>();
  for (const mesh of scene.children as THREE.InstancedMesh[]) {
    const paint = mesh.geometry.getAttribute('aLeafPaint');
    for (let i=0; i<paint.count; i++) tags.add(paint.getZ(i));
  }
  expect(tags).toEqual(new Set([-2,-3]));
  const solid = compile();
  expect(solid.fragmentShader).not.toContain('fadeDither');
  fade.atLens(.95, 3);
  update(true);
  const fading = compile();
  expect(fading.key).not.toBe(solid.key);
  expect(fading.fragmentShader).toContain('fadeDither');
  for (const shader of [solid, fading]) {
    expect(shader.uniforms.uSnowDust!.value).toBe(1);
    expect(shader.vertexShader).toContain('vLeafPaint.z = 0.0');
    expect(shader.vertexShader + shader.fragmentShader).not.toMatch(/vSolarHeight|returnWeight/);
    for (const stage of [shader.vertexShader, shader.fragmentShader]) {
      expect(stage).toContain('centroid varying vec3 vColor;');
      expect(stage).toContain('centroid varying vec4 vColor;');
    }
    const body = shader.fragmentShader;
    const snow = body.match(/if \(uSnowDust > 0\.\) \{([^}]*)\}/)?.[1];
    expect(snow).toContain('texture2D(uLeafPaint,vLeafPaint.xy)');
    expect(snow).toContain('vFoliage * uSnowDust * powdered');
    expect(body.match(/texture2D\(uLeafPaint/g)).toHaveLength(1);
    expect(body).not.toMatch(/float groove|float chip|vec3 transmitted/);
    expect(body).toContain('rim * rim * transmission');
    expect(body).toContain('gl_FrontFacing');
  }
  update(false, true);
  expect(solid.uniforms.uSnowDust!.value).toBe(0);
  const shared = compile();
  expect(shared.key).not.toBe(fading.key);
  expect(shared.vertexShader).toContain('#include <color_pars_vertex>');
  expect(shared.fragmentShader).toContain('#include <color_pars_fragment>');
  expect(shared.fragmentShader).toContain('vec3 transmitted');
  expect(shared.vertexShader + shared.fragmentShader).not.toMatch(/vSolarHeight|returnWeight/);
  update();
  expect(compile().key).toBe(fading.key);
  layer.dispose();
});
