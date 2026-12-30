import { expect, it } from 'vitest';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createProximityFade } from '../../../view/map3d/draw/proximity-fade';
import { groupModelGeometry } from '../../../view/map3d/models/build-model';
import { loadModels, getSpec } from '../../../view/map3d/models/registry';
import { AssetLayer } from '../../../view/map3d/assets/layer';
import { cottageRoof, plankBridge } from '../../../view/map3d/assets/joinery';
import { detailedModel } from '../../../view/map3d/assets/craft';
import { fitReplacement } from '../../../view/map3d/assets/gltf';
import { finishMaterial, finishOf, surfaceOf } from '../../../view/map3d/assets/finish';

it('keeps group transforms and original calibration through changes in distance and quality', async () => {
  const ids = ['building-myhouse', 'bridge-plank', 'furniture-park-bench', 'decoration-laneway-streetlamp'];
  await loadModels(ids);
  const layer = new AssetLayer({} as THREE.WebGLRenderer, createProximityFade(), () => {});
  const mat = new THREE.MeshLambertMaterial();
  const groups = new Map(ids.map(id => {
    const key = 'm:' + id;
    const geo = groupModelGeometry(key, 'full')!;
    const mesh = new THREE.InstancedMesh(geo, mat, 1);
    mesh.name = key;
    return [key, { geo, mesh, isModel: true, capacity: 1, instances: [], boundsStale: false }];
  }));
  layer.update(groups, 12,undefined,55,true);
  for (const { mesh, geo } of groups.values()) {
    expect(mesh.geometry).not.toBe(geo);
    if (mesh.name === 'm:furniture-park-bench') {
      // Five slats, two exposed six-triangle stud heads per slat.
      expect(mesh.geometry.getAttribute('position').count - geo.getAttribute('position').count).toBe(10 * 6 * 3);
    }
    if (mesh.name === 'm:building-myhouse') expect(mesh.geometry.getAttribute('position').count / 3).toBeLessThan(10500);
    if (mesh.name === 'm:decoration-laneway-streetlamp') {
      // The profiled post and open shade strips omit all internal cylinder caps.
      expect(geo.getAttribute('position').count/3).toBe(420);
      expect(mesh.geometry.getAttribute('position').count/3).toBeLessThan(390);
    } else expect(mesh.geometry.getAttribute('position').count).toBeGreaterThan(geo.getAttribute('position').count);
    mesh.geometry.computeBoundingBox();
    expect(mesh.geometry.boundingBox!.min.y).toBeCloseTo(geo.boundingBox!.min.y, 3);
    expect(mesh.geometry.boundingBox!.max.y).toBeCloseTo(geo.boundingBox!.max.y, 2);
    expect(mesh.geometry.hasAttribute('aObjFade')).toBe(true);
    expect(mesh.material).not.toBe(mat);
  }
  expect(surfaceOf('m:decoration-hedge-fence|E')).toBe('hedge');
  expect(surfaceOf('m:decoration-hedge-fence')).toBe('hedge');
  expect(finishOf('m:bridge-plank')).toBe('timber');
  expect(finishOf('m:decoration-laneway-streetlamp')).toBe('metal');
  layer.update(groups, 91,undefined,55,true);
  for (const { mesh } of groups.values()) expect(mesh.geometry.hasAttribute('aObjFade')).toBe(true);
  layer.dispose();
  for (const { mesh, geo } of groups.values()) {
    expect(mesh.geometry).toBe(geo);
    expect(mesh.material).toBe(mat);
    mesh.dispose();
  }
  mat.dispose();
});

it('reads an embedded GLB triangle, retaining its UVs, normals and authored contact box', async () => {
  const data = new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 1, 0, 0, 1, 0, 1, 1]);
  const json = JSON.stringify({
    asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, TEXCOORD_0: 1 } }] }],
    buffers: [{ byteLength: data.byteLength }],
    bufferViews: [{ buffer: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 24 }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 1] },
      { bufferView: 1, componentType: 5126, count: 3, type: 'VEC2' },
    ],
  });
  const header = new TextEncoder().encode(json.padEnd(Math.ceil(json.length / 4) * 4));
  const file = new ArrayBuffer(28 + header.length + data.byteLength);
  new Uint32Array(file, 0, 5).set([0x46546c67, 2, file.byteLength, header.length, 0x4e4f534a]);
  new Uint8Array(file, 20).set(header);
  new Uint32Array(file, 20 + header.length, 2).set([data.byteLength, 0x004e4942]);
  new Float32Array(file, 28 + header.length).set(data);
  const gltf = await new GLTFLoader().parseAsync(file, '');
  const bounds = new THREE.Box3(new THREE.Vector3(-2, -0.25, -1), new THREE.Vector3(2, 3, 1));
  const asset = fitReplacement(gltf.scene, bounds, createProximityFade());
  expect(asset.geometry.boundingBox?.equals(bounds)).toBe(true);
  expect(asset.geometry.hasAttribute('normal')).toBe(true);
  expect(asset.geometry.hasAttribute('uv')).toBe(true);
  asset.dispose();
  expect(() => fitReplacement(new THREE.Group(), bounds, createProximityFade())).toThrow('single static');
});

it('keeps the roof, lamp, bridge and parasol inside their calibrated envelopes', async () => {
  const ids = ['building-myhouse', 'bridge-plank', 'decoration-laneway-streetlamp', 'decoration-green-street-patio-umbrella', 'furniture-sunflower-lounger', 'decoration-stone-garden-mossy-rock'];
  await loadModels(ids);
  for (const id of ids) {
    const key = 'm:' + id;
    const spec = JSON.stringify(getSpec(id));
    const original = groupModelGeometry(key, 'full')!;
    const detail = detailedModel(key,false,id==='decoration-stone-garden-mossy-rock')!;
    const points = detail.getAttribute('position');
    expect(points.count / 3).toBeLessThan(12000);
    expect(points.array.every(Number.isFinite)).toBe(true);
    detail.computeBoundingBox();
    const envelope = original.boundingBox!.clone().expandByScalar(.005);
    if (id === 'building-myhouse') {
      // Only the low central threshold may extend toward the edge of the five-cell plot.
      const nose = new THREE.Box3();
      const vertex = new THREE.Vector3();
      for (let i = 0; i < points.count; i++) {
        vertex.fromBufferAttribute(points, i);
        if (!envelope.containsPoint(vertex)) nose.expandByPoint(vertex);
      }
      expect(nose.isEmpty()).toBe(false);
      expect(nose.min.z).toBeGreaterThanOrEqual(-2.5);
      expect(nose.min.z).toBeLessThan(-2.48);
      expect(nose.max.y).toBeLessThan(.051);
      expect(Math.max(Math.abs(nose.min.x), Math.abs(nose.max.x))).toBeLessThan(1.5);
      envelope.min.z = -2.5;
    }
    expect(envelope.containsBox(detail.boundingBox!), JSON.stringify([id,original.boundingBox,detail.boundingBox])).toBe(true);
    expect(JSON.stringify(getSpec(id))).toBe(spec);
    detail.dispose();
  }
  expect(detailedModel('m:tree-fir')).toBeNull();
  expect(detailedModel('m:bridge-plank|corner')).toBeNull();
});

it('rounds the raised porch corners without cutting into the straight landing', async () => {
  await loadModels(['building-myhouse']);
  const parts = cottageRoof(getSpec('building-myhouse')!.parts);
  const porch = parts.filter(p => p.pos[2] < -.94 && p.pos[1] === 0 && p.size[2] === .485);
  const rows = [-1.185,-1.68,-2.175].map(z => porch.filter(p => p.pos[2] === z));
  expect(rows.map(row => row.length)).toEqual([6,7,6]);
  for (const row of rows) {
    expect(row.every(p => p.shape === 'mesh' && p.size[1] === .145)).toBe(true);
    expect(row.reduce((w,p) => w + p.size[0] + .012, 0)).toBeCloseTo(4.42);
    expect(row[0]!.pos[0]-row[0]!.size[0]/2).toBeCloseTo(-2.204);
  }
  expect(rows[1]![0]!.size[0]).toBeLessThan(rows[0]![0]!.size[0] * .51);
  const step = parts.find(p => p.pos[2] === -1.16 && p.size[0] === 1.46)!;
  expect(step.size[1]).toBeCloseTo(.224);
  const paving = parts.filter(p => p.pos[2] < -.94 && p.pos[1] === 0 && p.shape === 'mesh' && p.size[1] <= .145);
  expect(paving).toHaveLength(20); // nineteen stones and the bed
  expect(paving.reduce((n,p) => n+p.mesh!.triangles.length,0)).toBeLessThanOrEqual(378);
  const vertices = paving.flatMap(p => p.mesh!.vertices.map(([x,,z]) => ({
    x: p.pos[0]+x*p.size[0], z: p.pos[2]+z*p.size[2],
  })));
  for (const sign of [-1,1]) {
    const outside = vertices.filter(v => v.x*sign > 1.878 && v.z < -2.0915);
    expect(outside.length).toBeGreaterThan(0);
    expect(outside.every(v => Math.hypot(v.x*sign-1.878,v.z+2.0915) <= .32601)).toBe(true);
    expect(vertices.some(v => v.x*sign >= 1.87 && Math.abs(v.z+2.4175) < 1e-5)).toBe(true);
  }
});

it('connects the sixteen deck logs to both landings without extending beyond the unit span', async () => {
  await loadModels(['bridge-plank']);
  const parts = getSpec('bridge-plank')!.parts.map(p => ({ ...p }));
  plankBridge(parts);
  const logs = parts.filter(p => p.rotX === 90 && p.size[1] > .8);
  expect(logs).toHaveLength(16);
  for (const sign of [-1, 1]) {
    const end = Math.max(...logs.map(p => p.pos[0] * sign + p.size[0] / 2));
    const boards = parts.filter(p => p.shape === 'wedge' && p.rotY === -sign * 90);
    expect(boards).toHaveLength(3);
    for (const p of boards) {
      expect(p.pos[0] * sign + p.size[2] / 2).toBeCloseTo(.5);
      expect(p.pos[0] * sign - p.size[2] / 2).toBeLessThan(end);
    }
  }
});

it('isolates the animated pier cutout from the other catalog materials', () => {
  const atlas = new THREE.Texture();
  for (const [key, expected] of [
    ['m:decoration-green-street-patio-umbrella', 6],
    ['m:decoration-hedge-fence|N', 7],
    ['m:facility-station', 9],
    ['m:furniture-park-bench', 12],
    ['m:decoration-moonlit-crane-plum-pavilion', 13],
    ['m:decoration-stone-garden-mossy-rock', 10],
  ] as const) {
    const mat = finishMaterial(createProximityFade(), atlas, surfaceOf(key));
    const shader = {
      uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader,
      fragmentShader: THREE.ShaderLib.lambert.fragmentShader,
    } as Parameters<typeof mat.onBeforeCompile>[0];
    mat.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    expect(shader.uniforms.uFinish!.value).toBe(expected);
    expect(shader.fragmentShader.includes('float crest =')).toBe(expected === 9);
    expect(mat.customProgramCacheKey().includes('pier')).toBe(expected === 9);
    expect(shader.fragmentShader).toContain('uFinish == ' + expected + '.');
    mat.dispose();
  }
  atlas.dispose();
});

it('keeps the coastal station pick surface and calibration under the detailed deck and ramp', async () => {
  const id = 'facility-station', key = 'm:' + id;
  await loadModels([id]);
  const geo = groupModelGeometry(key, 'full')!;
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(geo, mat, 1);
  mesh.name = key;
  const group = { geo, mesh, isModel: true, capacity: 1, instances: [], boundsStale: false };
  const layer = new AssetLayer({} as THREE.WebGLRenderer, createProximityFade(), () => {});
  const ray = new THREE.Raycaster(new THREE.Vector3(0, 10, 9.65), new THREE.Vector3(0, -1, 0));
  const original = ray.intersectObject(mesh)[0]!;
  const picker = mesh.raycast;
  layer.update(new Map([[key, group]]), 43, undefined, 55, true);
  const deck = mesh.geometry;
  expect(deck).not.toBe(geo);
  expect(deck.getAttribute('position').count / 3).toBeLessThan(7000);
  deck.computeBoundingBox();
  expect(geo.boundingBox!.clone().expandByScalar(.005).containsBox(deck.boundingBox!), JSON.stringify(deck.boundingBox)).toBe(true);
  // The visible ramp descends while selection follows the original deck.
  const ramp = new THREE.Mesh(deck, mat);
  expect(ray.intersectObject(ramp)[0]!.distance).toBeGreaterThan(original.distance + .2);
  expect(ray.intersectObject(mesh)[0]?.distance).toBe(original.distance);
  expect(mesh.geometry).toBe(deck);
  layer.dispose();
  expect(mesh.geometry).toBe(geo);
  expect(mesh.raycast).toBe(picker);
  mesh.dispose();
  mat.dispose();
});

it('uses projected size for the HQ lens and invalidates a changed shadow silhouette only once', async () => {
  await loadModels(['building-myhouse']);
  const key = 'm:building-myhouse';
  const geo = groupModelGeometry(key,'full')!;
  const mat = new THREE.MeshLambertMaterial();
  const mesh = new THREE.InstancedMesh(geo,mat,1);
  mesh.castShadow = true;
  mesh.name = key;
  const house = { x: 0, y: 0, z: 0, rotationY: 0, scaleX: 1, scaleY: 1, scaleZ: 1, color: [1,1,1] as const };
  const groups = new Map([[key,{ geo, mesh, isModel: true, capacity: 1, instances: [house], boundsStale: false }]]);
  let changes = 0;
  const layer = new AssetLayer({} as THREE.WebGLRenderer, createProximityFade(), () => { changes++; });
  const eye = new THREE.Vector3(0,0,32);
  layer.update(groups,32,eye,55,true);
  expect(mesh.geometry).toBe(geo);
  layer.update(groups,32,eye,29,true);
  layer.update(groups,32,eye,29,true);
  expect(mesh.geometry).not.toBe(geo);
  expect(changes).toBe(1);
  layer.update(groups,32,eye,55,true);
  expect(mesh.geometry).toBe(geo);
  expect(changes).toBe(2);
  layer.dispose();
  mesh.dispose();
  mat.dispose();
});

it('ships a self-contained vertex-coloured moss stone inside the editable catalog bounds', async () => {
  const { readFileSync, existsSync } = await import('node:fs');
  const library = 'src/view/map3d/assets/library/';
  expect(existsSync(library + 'furniture-park-bench.glb')).toBe(false);
  const id = 'decoration-stone-garden-mossy-rock';
  const bytes = readFileSync(library + id + '.glb');
  const gltf = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  await loadModels([id]);
  const geo = groupModelGeometry('m:' + id, 'full')!;
  geo.computeBoundingBox();
  const bounds = geo.boundingBox!;
  const asset = fitReplacement(gltf.scene, bounds, createProximityFade());
  expect(asset.geometry.getAttribute('color').count).toBe(asset.geometry.getAttribute('position').count);
  expect(asset.material.vertexColors).toBe(true);
  expect(asset.material.map).toBeNull();
  const faces = asset.geometry.index!.array;
  expect(faces.length / 3).toBeLessThanOrEqual(400);
  // Each edge belongs to two faces. Two closed stones without holes
  // have Euler characteristic four after export and index welding.
  const edges = new Map<string,number>();
  for (let i=0;i<faces.length;i+=3) for (let j=0;j<3;j++) {
    const a=faces[i+j]!, b=faces[i+(j+1)%3]!;
    const key = Math.min(a,b) + ':' + Math.max(a,b);
    edges.set(key,(edges.get(key) ?? 0)+1);
  }
  expect(new Set(edges.values())).toEqual(new Set([2]));
  expect(asset.geometry.getAttribute('position').count - edges.size + faces.length/3).toBe(4);
  expect(asset.geometry.boundingBox!.min.distanceTo(bounds.min)).toBeLessThan(1e-5);
  expect(asset.geometry.boundingBox!.max.distanceTo(bounds.max)).toBeLessThan(1e-5);
  asset.dispose();
});

it('keeps original assemblies by default and restores their pickers even when culled', async () => {
  const ids = ['facility-station', 'decoration-sprouting-star-large-planter',
    'decoration-moonlit-crane-plum-pavilion', 'decoration-stone-garden-mossy-rock'];
  await loadModels(ids);
  const mat = new THREE.MeshLambertMaterial();
  const layer = new AssetLayer({} as THREE.WebGLRenderer, createProximityFade(), () => {});
  layer.setBreeze(1,true);
  for (const id of ids) {
    const key = 'm:'+id;
    const geo = groupModelGeometry(key,'full')!;
    const mesh = new THREE.InstancedMesh(geo,mat,1);
    mesh.name = key;
    const pick = mesh.raycast;
    const group = {geo,mesh,isModel:true,capacity:1,instances:[],boundsStale:false};
    const groups = new Map([[key,group]]);
    for (const range of [9,38,86]) {
      layer.update(groups,range);
      expect(detailedModel(key)).toBeNull();
      expect(mesh.geometry).toBe(geo);
      expect(mesh.material).toBe(mat);
      expect(mesh.raycast).toBe(pick);
      expect(layer.animated).toBe(false);
    }
    if (id !== 'decoration-stone-garden-mossy-rock') {
      layer.update(groups,12,undefined,55,true);
      expect(mesh.geometry).not.toBe(geo);
      expect(mesh.raycast).not.toBe(pick);
      mesh.count = 0;
      group.boundsStale = false;
      layer.update(groups,12);
      expect(mesh.geometry).toBe(geo);
      expect(mesh.material).toBe(mat);
      expect(mesh.raycast).toBe(pick);
      expect(group.boundsStale).toBe(true);
      expect(layer.animated).toBe(false);
    }
    mesh.dispose();
  }
  layer.dispose();
  mat.dispose();
});

it('keeps the streetlamp catalogue palette at the base, shade, glass and finial', async () => {
  const id = 'decoration-laneway-streetlamp';
  await loadModels([id]);
  const expected = new Set(getSpec(id)!.parts.map(p => p.color.slice(1)));
  const detail = detailedModel('m:'+id)!;
  const colors = detail.getAttribute('color');
  const actual = new Set<string>();
  for (let i=0; i<colors.count; i++) {
    actual.add(new THREE.Color().fromBufferAttribute(colors as THREE.BufferAttribute,i).getHexString());
  }
  expect(actual).toEqual(expected);
  detail.dispose();
});

it('keeps authored geometry at all distances and restores hidden opt-in variants and depth casters', async () => {
  const ids = ['bridge-plank','flower-rose','flower-violet','flower-daisy-yellow','building-myhouse',
    'building-peach-cabin','decoration-laneway-streetlamp','decoration-green-street-patio-umbrella',
    'greenery-colorful-daisy-box','furniture-daisy-flower-stand','furniture-bazaar-stall',
    'furniture-park-bench','decoration-wildwood-bonfire','decoration-floradise-tent','decoration-meadow-nap-tent'];
  await loadModels(ids);
  const layer = new AssetLayer({} as THREE.WebGLRenderer, createProximityFade(), () => {});
  const mat = new THREE.MeshLambertMaterial({vertexColors:true});
  const depth = new THREE.MeshDepthMaterial();
  const groups = new Map(ids.map(id => {
    const key = 'm:'+id;
    const geo = groupModelGeometry(key,'full')!;
    const mesh = new THREE.InstancedMesh(geo,mat,1);
    mesh.name = key;
    mesh.customDepthMaterial = depth;
    return [key,{geo,mesh,isModel:true,capacity:1,instances:[],boundsStale:false,pick:mesh.raycast}];
  }));
  for (const range of [10,32,96,10]) {
    layer.update(groups,range);
    for (const {mesh,geo,pick} of groups.values()) {
      expect(mesh.geometry).toBe(geo);
      expect(mesh.customDepthMaterial).toBe(depth);
      expect(mesh.raycast).toBe(pick);
    }
  }
  layer.update(groups,9,undefined,55,true);
  for (const {mesh} of groups.values()) mesh.count = 0;
  layer.update(groups,9);
  for (const {mesh,geo,pick} of groups.values()) {
    expect(mesh.geometry).toBe(geo);
    expect(mesh.material).toBe(mat);
    expect(mesh.customDepthMaterial).toBe(depth);
    expect(mesh.raycast).toBe(pick);
    mesh.dispose();
  }
  layer.dispose();
  mat.dispose();
  depth.dispose();
});
