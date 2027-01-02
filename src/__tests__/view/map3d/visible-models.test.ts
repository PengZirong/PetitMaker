import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { disposeCrownGeometry } from '../../../view/map3d/vegetation/crown-faces';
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
  const mesh = new THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>(geo, material, 16);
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

it('keeps the Classic sort centre when HQ packs slots before the first draw', () => {
  const { mesh, cull, groups, camera } = fixture();
  mesh.frustumCulled = false;
  // Non-collinear instances make sphere union sensitive to slot order.
  mesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(20, 40, 0));
  mesh.computeBoundingSphere();
  const canonical = mesh.boundingSphere!.clone();
  mesh.boundingSphere = null;
  const source = mesh.instanceMatrix.array;
  const compute = vi.spyOn(mesh, 'computeBoundingSphere');
  const render = () => {
    expect(mesh.instanceMatrix.array).not.toBe(source);
    // Mirror WebGLRenderer.projectObject, before onBeforeRender trims count.
    if (mesh.boundingSphere === null) mesh.computeBoundingSphere();
  };
  cull.draw(groups, camera, render);
  cull.draw(groups, camera, render);
  cull.reset(groups);
  expect(mesh.instanceMatrix.array).toBe(source);
  expect(mesh.boundingSphere).toEqual(canonical);
  expect(compute).toHaveBeenCalledTimes(1);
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

it('reuses a stationary selection until a lens, world transform, slot or bound changes', () => {
  const { camera, group, mesh, draw } = fixture();
  writeMatrix(group, 2, moved(-2));
  writeMatrix(group, 14, moved(2));
  // Measure selection independently of Three's one-time sort sphere pass,
  // which now runs before packing. Cold bounds are tested above.
  mesh.computeBoundingSphere();
  const reads = vi.spyOn(mesh, 'getMatrixAt');
  expect(draw()).toHaveLength(4);
  expect(reads).toHaveBeenCalledTimes(16);
  reads.mockClear();
  expect(draw()).toHaveLength(4);
  expect(reads).not.toHaveBeenCalled();
  camera.zoom = 25;
  camera.updateProjectionMatrix();
  expect(draw()).toEqual([-.5,.5]);
  mesh.position.x = 1.5;
  expect(draw()).toEqual([-2,-.5]);
  writeMatrix(group, 2, moved(-3.5));
  expect(draw()).toEqual([-.5]);
  mesh.geometry = new THREE.BoxGeometry(7,1,1);
  expect(draw()).toHaveLength(4);
  mesh.geometry.dispose();
});

it('clips interleaved trees at the wind envelope and rechecks it after a change of detail', () => {
  const { mesh, group, draw, camera } = fixture();
  const canopy = (flex: number) => {
    const geo = new THREE.BoxGeometry(1,1,1).translate(0,1,0);
    const n = geo.getAttribute('position').count;
    geo.setAttribute('aFlex', new THREE.BufferAttribute(new Float32Array(n).fill(flex), 1));
    geo.setAttribute('aLeafPaint', new THREE.BufferAttribute(new Float32Array(3*n), 3));
    return geo;
  };
  // Slot 0 can bend into the right edge. Slot 1 sits inside the generic
  // sphere around the foot, beyond the reach of a full gust.
  const half = Math.atan(1/camera.projectionMatrix.elements[0]!);
  const edge = (distance: number) => 10*Math.tan(half)+distance/Math.cos(half);
  writeMatrix(group,0,moved(edge(1.02)));
  writeMatrix(group,1,moved(edge(1.72)));
  const detailed = canopy(.25), still = canopy(0);
  mesh.geometry = detailed;
  expect(draw()).toEqual([Math.fround(edge(1.02)),-1.5,-.5,.5,1.5]);
  mesh.geometry = still;
  expect(draw()).toEqual([-1.5,-.5,.5,1.5]);
  expect(mesh.count).toBe(16);
  expect(mesh.instanceMatrix.array[28]).toBe(Math.fround(edge(1.72)));
  detailed.dispose();
  still.dispose();
});

it('submits nearer crowns first and reuses stationary uploads without renumbering pick slots', () => {
  const { mesh, group, draw, camera } = fixture();
  const geo = mesh.geometry;
  const n = geo.getAttribute('position').count;
  geo.setAttribute('aFlex', new THREE.BufferAttribute(new Float32Array(n), 1));
  geo.setAttribute('aLeafPaint', new THREE.BufferAttribute(new Float32Array(3*n), 3));
  for (const [i, z] of [-2,1,1,0].entries()) {
    writeMatrix(group, 4*i+2, new THREE.Matrix4().makeTranslation(i-1.5,0,z));
  }
  const slots = mesh.instanceMatrix.array.slice();
  expect(draw()).toEqual([-.5,.5,1.5,-1.5]);
  const version = mesh.instanceMatrix.version;
  camera.position.z = 11;
  expect(draw()).toEqual([-.5,.5,1.5,-1.5]);
  expect(mesh.instanceMatrix.version).toBe(version);
  camera.position.z = -11;
  camera.lookAt(0,0,0);
  expect(draw()).toEqual([-1.5,1.5,-.5,.5]);
  expect(mesh.instanceMatrix.version).toBeGreaterThan(version);
  expect(mesh.instanceMatrix.array).toEqual(slots);
  expect(mesh.count).toBe(16);
  const ray = new THREE.Raycaster(new THREE.Vector3(-.5,2,1), new THREE.Vector3(0,-1,0));
  expect(ray.intersectObject(mesh)[0]?.instanceId).toBe(6);
  geo.dispose();
});

it('clips only rigid finishes at a side plane and keeps a turned projecting roof in view', () => {
  const { mesh, group, draw, camera } = fixture();
  const geo = new THREE.BoxGeometry(1,5,4).translate(0,2.5,0);
  mesh.geometry = geo;
  // The right edge is ~5.78 at z=0 and ~6.93 at z=-2. At x=7.6
  // a narrow end is clear, but a turned long wall reaches the lens.
  const x = 10 / camera.projectionMatrix.elements[0]! + 1.82;
  writeMatrix(group,0,moved(x));
  writeMatrix(group,1,new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(x,0,0));
  expect(draw()).toHaveLength(6);
  mesh.material.userData.rigidCatalog = true;
  expect(draw()).toEqual([Math.fround(x),-1.5,-.5,.5,1.5]);
  expect(mesh.count).toBe(16);
  expect(draw()).toHaveLength(5);
  mesh.position.x = -.5;
  expect(draw()).toHaveLength(6);
  mesh.position.x = 0;
  expect(draw()).toHaveLength(5);
  // Reusing a slot with a moving material must invalidate the tighter test.
  mesh.material.userData.rigidCatalog = false;
  expect(draw()).toHaveLength(6);
  geo.dispose();
});

it('clips narrow swept trees only when a common plane rejects every sector', () => {
  for (const [width, flex, expected] of [[1,0,4], [1,1,5], [30,0,5]] as const) {
    const { geo, mesh, draw } = fixture();
    geo.scale(width,6,1);
    const n = geo.getAttribute('position').count;
    geo.setAttribute('aFlex', new THREE.BufferAttribute(new Float32Array(n).fill(flex), 1));
    geo.setAttribute('aLeafPaint', new THREE.BufferAttribute(new Float32Array(n*3), 3));
    mesh.setMatrixAt(0, moved(6.8));
    mesh.instanceMatrix.needsUpdate = true;
    expect(draw()).toHaveLength(expected);
    expect(mesh.count).toBe(16);
  }
});

it('rejects empty sector corners without losing wind reach, casters or edits at the lens', () => {
  const { camera, mesh, group, groups, cull, draw, colour } = fixture();
  // On the right plane the box corner (-1,-1) reaches inside, while
  // neither extremum of the triangular crown does, even in the same sector.
  const tree = new THREE.BufferGeometry();
  tree.setAttribute('position', new THREE.Float32BufferAttribute([
    -1,0,-.1, -.1,0,-1, -.1,.1,-.1, 1,1,1, 1,-1,1, 1,0,0,
  ], 3));
  const flex = new THREE.Float32BufferAttribute(new Float32Array(6),1);
  tree.setAttribute('aFlex',flex);
  tree.setAttribute('aLeafPaint',new THREE.Float32BufferAttribute(new Float32Array(18),3));
  mesh.geometry = tree;
  const half = Math.atan(1 / camera.projectionMatrix.elements[0]!);
  const edge = 10*Math.tan(half) + 1.16/Math.cos(half);
  writeMatrix(group,0,moved(edge));
  const source = mesh.instanceMatrix.array.slice();
  cull.draw(groups,camera,() => {
    expect(mesh.count).toBe(16); // shadow pass still has every caster
    expect(colour()).toHaveLength(4);
  });
  expect(mesh.count).toBe(16);
  expect(mesh.instanceMatrix.array).toEqual(source);
  camera.position.x = 1;
  expect(draw()).toHaveLength(5);
  camera.position.x = 0;
  expect(draw()).toHaveLength(4);
  flex.setX(0,.3);
  flex.needsUpdate = true;
  expect(draw()).toHaveLength(5);
  tree.setAttribute('aFlex',new THREE.Float32BufferAttribute(new Float32Array(6),1));
  expect(draw()).toHaveLength(4);
  writeMatrix(group,0,moved(0));
  expect(draw()).toHaveLength(5);
  tree.dispose();
});

it('retains exact world spheres across moving lenses and invalidates on placement and bound changes', () => {
  const { camera, group, mesh, draw, cull, groups } = fixture();
  mesh.computeBoundingSphere();
  const reads = vi.spyOn(mesh, 'getMatrixAt');
  expect(draw()).toHaveLength(4);
  expect(reads).toHaveBeenCalledTimes(16);
  reads.mockClear();
  camera.position.x = 58;
  expect(draw()).toEqual([51,53,54,55,57,58,59,61,62,63,65]);
  expect(reads).not.toHaveBeenCalled();
  // A changed rigid support still uses the live transform of every
  // surviving slot. Packed matrices must never become the input.
  mesh.material.userData.rigidCatalog = true;
  camera.position.x = 0;
  expect(draw()).toEqual([-1.5,-.5,.5,1.5]);
  expect(reads).toHaveBeenCalledTimes(4);
  reads.mockClear();
  writeMatrix(group,0,moved(.1));
  expect(draw()).toHaveLength(5);
  expect(reads).toHaveBeenCalledTimes(16);
  mesh.position.x = 50;
  expect(draw()).toHaveLength(0);
  mesh.position.x = 0;
  mesh.material.userData.rigidCatalog = false;
  mesh.geometry.boundingSphere!.radius = 100;
  expect(draw()).toHaveLength(16);
  cull.reset(groups);
  reads.mockRestore();
});

it('temporarily draws whole crown faces near first, reuses the index and leaves the caster and pick order intact', () => {
  const { cull, camera, scene, renderer, mesh, groups, group, material, part } = fixture();
  const tree = new THREE.BufferGeometry();
  const p = new THREE.Float32BufferAttribute([
    0,0,-1, 1,0,-1, 0,1,-1,
    0,0,1, 1,0,1, 0,1,1,
    0,0,1, 0,1,1, -1,0,1,
  ],3);
  tree.setAttribute('position',p);
  tree.setAttribute('aFlex',new THREE.Float32BufferAttribute(new Float32Array(p.count),1));
  tree.setAttribute('aLeafPaint',new THREE.Float32BufferAttribute(new Float32Array(p.count*3),3));
  mesh.geometry = tree;
  for (let i = 0; i < mesh.count; i++) writeMatrix(group,i,moved(i/8-1));
  material.userData.solidCrown = true;
  const args: Parameters<typeof mesh.onBeforeRender> = [renderer,scene,camera,tree,material,part];
  const saved = p.array.slice(), after = mesh.onAfterRender;
  const drawIndex = () => {
    let index: THREE.BufferAttribute | undefined;
    cull.draw(groups,camera,() => {
      expect(tree.index).toBeNull();
      mesh.onBeforeRender(...args);
      index = tree.index ?? undefined;
      mesh.onAfterRender(...args);
      expect(tree.index).toBeNull();
    });
    expect(mesh.onAfterRender).toBe(after);
    return index;
  };
  const index = drawIndex()!;
  expect([...index.array]).toEqual([3,4,5,6,7,8,0,1,2]);
  const version = index.version;
  expect(drawIndex()).toBe(index);
  expect(index.version).toBe(version);
  camera.position.z = -10;
  camera.lookAt(0,0,0);
  expect(drawIndex()).toBe(index);
  expect(index.version).toBeGreaterThan(version);
  expect([...index.array]).toEqual([0,1,2,3,4,5,6,7,8]);
  expect(() => cull.draw(groups,camera,() => {
    mesh.onBeforeRender(...args);
    expect(tree.index).toBe(index);
    throw Error('draw failed');
  })).toThrow('draw failed');
  expect(tree.index).toBeNull();
  expect(mesh.onAfterRender).toBe(after);
  expect(p.array).toEqual(saved);
  tree.setDrawRange(0,6);
  expect(drawIndex()).toBeUndefined();
  tree.setDrawRange(0,Infinity);
  material.userData.solidCrown = false;
  expect(drawIndex()).toBeUndefined();
  material.userData.solidCrown = true;
  mesh.count = 7;
  expect(drawIndex()).toBeUndefined();
  let disposed: THREE.BufferAttribute | null = null;
  tree.addEventListener('dispose', () => { disposed = tree.index; });
  disposeCrownGeometry(tree);
  expect(disposed).toBe(index);
  expect(tree.index).toBeNull();
});
