import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { VisibleModels } from '../../../view/map3d/layers/visible-models';
import { makeState } from '../../_support/map-state';
import { createProximityFade } from '../../../view/map3d/draw/proximity-fade';
import { VegetationLayer } from '../../../view/map3d/vegetation/layer';

it('trims only trailing trees during a colour draw and keeps the complete shadow and pick slots', () => {
  const scene = new THREE.Scene();
  const layer = new VegetationLayer(scene, createProximityFade(), { value: 0 });
  const state = makeState();
  const geo = new THREE.BoxGeometry(2, 4, 2).translate(0, 2, 0);
  const material = new THREE.MeshLambertMaterial();
  const mesh = new THREE.InstancedMesh(geo, material, 3);
  mesh.name = 'm:tree-apple';
  const group = { geo, mesh, isModel: true, capacity: 3, instances: [], boundsStale: false };
  const groups = new Map([[mesh.name, group]]);
  const before = mesh.onBeforeRender, after = mesh.onAfterRender;
  const camera = new THREE.PerspectiveCamera(34, 16 / 9, .1, 150);
  camera.position.set(0, 2, 12);
  const focus = new THREE.Vector3();
  const renderer = {} as THREE.WebGLRenderer;
  const part = new THREE.Group();
  const update = (distance: number, trees = true) => {
    layer.update(state, groups, focus, distance, { grass: false, trees, remodel:true, wind: true, camera });
  };
  const draw = () => {
    const m = group.mesh;
    camera.updateMatrixWorld();
    const args: Parameters<typeof m.onBeforeRender> = [renderer, scene, camera, m.geometry, m.material, part];
    m.onBeforeRender(...args);
    const count = m.count;
    m.onAfterRender(...args);
    expect(m.count).toBe(3);
    return count;
  };
  // The hidden first slot cannot be removed without renumbering the visible second slot.
  mesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(-42, 0, 0));
  mesh.setMatrixAt(1, new THREE.Matrix4());
  mesh.setMatrixAt(2, new THREE.Matrix4().makeTranslation(42, 0, 0));
  const matrices = mesh.instanceMatrix.array.slice();
  update(22);
  expect(draw()).toBe(2);
  // The scene's packed colour pass can remove the first slot too.
  // A second static frame must not rescan the already-rejected suffix.
  const visible = new VisibleModels();
  visible.draw(groups, camera, () => expect(draw()).toBe(1));
  const reads = vi.spyOn(mesh, 'getMatrixAt');
  visible.draw(groups, camera, () => expect(draw()).toBe(1));
  expect(reads).not.toHaveBeenCalled();
  reads.mockRestore();
  visible.reset(groups);
  expect(draw()).toBe(2);
  const shadowArgs: Parameters<typeof mesh.onBeforeShadow> = [
    renderer, scene, camera, new THREE.OrthographicCamera(), mesh.geometry, mesh.material, part,
  ];
  mesh.onBeforeShadow(...shadowArgs);
  expect(mesh.count).toBe(3);
  mesh.onAfterShadow(...shadowArgs);
  const ray = new THREE.Raycaster(new THREE.Vector3(42, 6, 0), new THREE.Vector3(0, -1, 0));
  expect(ray.intersectObject(mesh)[0]?.instanceId).toBe(2);
  camera.lookAt(42, 2, 0);
  expect(draw()).toBe(3);
  camera.lookAt(0, 2, 24);
  expect(draw()).toBe(0);
  expect(mesh.instanceMatrix.array).toEqual(matrices);

  // Model growth replaces a mesh without replacing its group.
  const next = new THREE.InstancedMesh(geo, material, 6);
  next.name = mesh.name;
  next.count = 3;
  next.instanceMatrix.array.set(matrices);
  group.mesh = next;
  group.capacity = 6;
  camera.lookAt(0, 2, 0);
  update(22);
  expect(mesh.onBeforeRender).toBe(before);
  expect(mesh.onAfterRender).toBe(after);
  expect(draw()).toBe(2);
  // Live editing across the near plane, including wind just outside the static bound.
  next.setMatrixAt(2, new THREE.Matrix4().makeTranslation(0, 0, 12));
  for (const distance of [9, 22, 40, 80]) {
    update(distance);
    expect(draw()).toBe(3);
  }
  update(22);
  const sphere = next.geometry.boundingSphere!;
  next.setMatrixAt(2, new THREE.Matrix4().makeTranslation(0, 0, 12 - camera.near + sphere.radius - sphere.center.z + .005));
  expect(draw()).toBe(3);
  next.position.z = 32;
  next.updateMatrixWorld();
  expect(draw()).toBe(0);
  update(22, false);
  expect(next.onBeforeRender).toBe(before);
  expect(next.onAfterRender).toBe(after);
  expect(next.material).toBe(material);
  expect(next.geometry).toBe(geo);
  expect(draw()).toBe(3);
  layer.dispose();
  next.dispose();
  mesh.dispose();
  material.dispose();
  geo.dispose();
});

it('keeps one shared LOD for a distant grove and recovers detail for nearby and telephoto views', () => {
  const scene = new THREE.Scene();
  const layer = new VegetationLayer(scene, createProximityFade(), { value: 0 });
  const state = makeState();
  const geo = new THREE.BoxGeometry(2, 4, 2).translate(0, 2, 0);
  const material = new THREE.MeshLambertMaterial();
  const mesh: THREE.InstancedMesh = new THREE.InstancedMesh(geo, material, 40);
  mesh.name = 'm:tree-plum';
  const group = { geo, mesh, isModel: true, capacity: 40, instances: [], boundsStale: false };
  const groups = new Map([[mesh.name, group]]);
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, .1, 160);
  camera.position.y = 2;
  const update = () => {
    layer.update(state, groups, new THREE.Vector3(), 19, { trees: true, remodel: true, wind: true, grass: false, camera });
    expect(mesh.count).toBe(40);
    return mesh.geometry;
  };
  for (let j = 0; j < mesh.count; j++) mesh.setMatrixAt(j, new THREE.Matrix4().makeTranslation(j * 2 - 40, 0, -48));
  const far = update();
  camera.fov = 28;
  camera.updateProjectionMatrix();
  const close = update();
  expect(close.index!.count).toBeGreaterThan(far.index!.count);
  camera.fov = 55;
  camera.updateProjectionMatrix();
  mesh.setMatrixAt(9, new THREE.Matrix4().makeTranslation(34, 0, -10));
  expect(update()).toBe(far);
  mesh.setMatrixAt(9, new THREE.Matrix4().makeTranslation(0, 0, -10));
  expect(update()).toBe(close);
  mesh.setMatrixAt(9, new THREE.Matrix4().makeScale(0, 0, 0));
  expect(update()).toBe(far);
  layer.dispose();
  expect(mesh.geometry).toBe(geo);
  mesh.dispose();
  material.dispose();
  geo.dispose();
});
