import * as THREE from 'three';
import { expect, it } from 'vitest';
import { VisibleModels } from '../../../view/map3d/layers/visible-models';
import { writeMatrix, type InstanceGroup } from '../../../view/map3d/layers/object-layer';

const moved = (x: number) => new THREE.Matrix4().makeTranslation(x, 0, 0);

function fixture() {
  const cull = new VisibleModels();
  const camera = new THREE.PerspectiveCamera(36, 16/9, .1, 100);
  camera.position.z = 10;
  const scene = new THREE.Scene();
  const renderer = {} as THREE.WebGLRenderer;
  const geo = new THREE.BoxGeometry();
  const material = new THREE.MeshLambertMaterial();
  const mesh = new THREE.InstancedMesh(geo, material, 16);
  scene.add(mesh);
  for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, moved(i % 4 === 2 ? i/4 - 2 : 50 + i));
  const group: InstanceGroup = { geo, mesh, isModel: true, capacity: 16, instances: [], boundsStale: false };
  const groups = new Map([['m:decoration-laneway-streetlamp', group]]);
  const part = new THREE.Group();
  const colour = () => {
    const args: Parameters<typeof mesh.onBeforeRender> = [renderer, scene, camera, geo, material, part];
    mesh.onBeforeRender(...args);
    const positions = Array.from({length: mesh.count}, (_, i) => mesh.instanceMatrix.array[i*16+12]!);
    mesh.onAfterRender(...args);
    return positions;
  };
  const draw = () => {
    let result: number[] = [];
    cull.draw(groups, camera, () => { result = colour(); });
    return result;
  };
  return { cull, camera, scene, renderer, geo, material, mesh, group, groups, part, colour, draw };
}

it('uploads all casters once, trims interleaved models for colour and restores the original picking slots', () => {
  const { cull, camera, scene, renderer, geo, material, mesh, groups, part, colour, draw } = fixture();
  const original = mesh.instanceMatrix.array;
  const snapshot = original.slice();
  const before = mesh.onBeforeRender;
  const shadow: Parameters<typeof mesh.onBeforeShadow> = [renderer, scene, camera, new THREE.OrthographicCamera(), geo, material, part];
  cull.draw(groups, camera, () => {
    mesh.onBeforeShadow(...shadow);
    expect(mesh.count).toBe(16);
    const positions = Array.from({ length: mesh.count }, (_, i) => mesh.instanceMatrix.array[i*16+12]);
    expect(positions.slice(4)).toEqual([50,51,53,54,55,57,58,59,61,62,63,65]);
    mesh.onAfterShadow(...shadow);
    expect(colour()).toEqual([-1.5,-.5,.5,1.5]);
  });
  const version = mesh.instanceMatrix.version;
  expect(version).toBeGreaterThan(0);
  expect(mesh.onBeforeRender).toBe(before);
  expect(mesh.count).toBe(16);
  expect(mesh.instanceMatrix.array).toBe(original);
  expect(original).toEqual(snapshot);
  const ray = new THREE.Raycaster(new THREE.Vector3(50, 2, 0), new THREE.Vector3(0,-1,0));
  expect(ray.intersectObject(mesh)[0]?.instanceId).toBe(0);
  expect(draw()).toEqual([-1.5,-.5,.5,1.5]);
  expect(mesh.instanceMatrix.version).toBe(version);
  cull.reset(groups);
  expect(mesh.instanceMatrix.version).toBeGreaterThan(version);
  expect(colour()).toHaveLength(16);
});

it('tracks edits with unchanged visibility, changed camera and hidden slots without stale GPU uploads', () => {
  const { mesh, group, camera, draw } = fixture();
  draw();
  writeMatrix(group, 2, moved(-2));
  writeMatrix(group, 0, moved(66));
  expect(draw()).toEqual([-2,-.5,.5,1.5]);
  const version = mesh.instanceMatrix.version;
  camera.position.x = 58;
  expect(draw()).toEqual([51,53,54,55,57,58,59,61,62,63,65]);
  expect(mesh.instanceMatrix.version).toBeGreaterThan(version);
  writeMatrix(group, 1, new THREE.Matrix4().makeScale(0,0,0));
  expect(draw()).not.toContain(51);
  mesh.position.z = 80;
  expect(draw()).toHaveLength(0);
  expect(mesh.count).toBe(16);
});

it('restores slots and callbacks even after a failed draw and skips per-instance tints and small groups', () => {
  const { mesh, cull, camera, groups, colour, draw } = fixture();
  const original = mesh.instanceMatrix.array;
  let called = 0;
  const hook = mesh.onBeforeRender = () => { called++; };
  expect(() => cull.draw(groups, camera, () => { colour(); throw new Error('context lost'); })).toThrow('context lost');
  expect(called).toBe(1);
  expect(mesh.instanceMatrix.array).toBe(original);
  expect(mesh.count).toBe(16);
  expect(mesh.onBeforeRender).toBe(hook);
  const version = mesh.instanceMatrix.version;
  mesh.count = 9;
  expect(draw()).toHaveLength(9);
  expect(mesh.instanceMatrix.version).toBeGreaterThan(version);
  mesh.count = 16;
  mesh.setColorAt(0, new THREE.Color(0xff0000));
  expect(draw()).toHaveLength(16);
});

it('drops an obsolete permutation on sparse edits, mesh growth and return to a contiguous prefix', () => {
  const { mesh, group, groups, camera, cull, draw } = fixture();
  draw();
  const packed = mesh.instanceMatrix.version;
  mesh.instanceMatrix.addUpdateRange(0,16);
  expect(draw()).toHaveLength(16);
  expect(mesh.instanceMatrix.updateRanges).toHaveLength(0);
  expect(mesh.instanceMatrix.version).toBeGreaterThan(packed);
  expect(draw()).toEqual([-1.5,-.5,.5,1.5]);
  for (let i = 0; i < 16; i++) writeMatrix(group,i,moved(i < 3 ? i : i+50));
  expect(draw()).toEqual([0,1,2]);
  const replacement = new THREE.InstancedMesh(mesh.geometry,mesh.material,32);
  group.mesh = replacement;
  for (let i = 0; i < 32; i++) writeMatrix(group,i,moved(i === 30 ? 2 : 55));
  cull.draw(groups,camera,() => {
    replacement.onBeforeRender({} as THREE.WebGLRenderer,new THREE.Scene(),camera,replacement.geometry,replacement.material,new THREE.Group());
    expect(replacement.count).toBe(1);
    expect(replacement.instanceMatrix.array[12]).toBe(2);
  });
  expect(replacement.count).toBe(32);
  expect(replacement.instanceMatrix.array[12]).toBe(55);
});

it('culls an isolated expensive model while retaining the slot for shadow and picking', () => {
  const { mesh, group, draw } = fixture();
  mesh.count = 1;
  mesh.geometry = new THREE.SphereGeometry(2, 32, 24);
  const original = mesh.instanceMatrix.version;
  expect(draw()).toHaveLength(0);
  expect(mesh.count).toBe(1);
  expect(mesh.instanceMatrix.version).toBe(original);
  writeMatrix(group, 0, moved(1));
  expect(draw()).toEqual([1]);
  mesh.geometry.dispose();
});
