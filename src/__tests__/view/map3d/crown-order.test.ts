import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import type { InstanceGroup } from '../../../view/map3d/layers/object-layer';
import { VisibleModels } from '../../../view/map3d/layers/visible-models';

function grove() {
  const camera = new THREE.PerspectiveCamera(50, 16/9, .1, 100);
  camera.position.z = 13;
  const scene = new THREE.Scene();
  const groups = new Map<string, InstanceGroup>();
  const cull = new VisibleModels();
  function species(name: string, z: number) {
    const geo = new THREE.BoxGeometry(2,2,2);
    const n = geo.getAttribute('position').count;
    geo.setAttribute('aFlex', new THREE.BufferAttribute(new Float32Array(n),1));
    geo.setAttribute('aLeafPaint', new THREE.BufferAttribute(new Float32Array(3*n),3));
    const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, flatShading: true, vertexColors: true });
    material.userData.solidCrown = true;
    const mesh = new THREE.InstancedMesh(geo, material, 16);
    mesh.renderOrder = -2;
    mesh.name = 'm:tree-' + name;
    scene.add(mesh);
    groups.set(mesh.name, { geo, mesh, capacity: 16, instances: [], boundsStale: false, isModel: true });
    // Four interleaved offscreen casters force the temporary packed
    // upload. The visible 4 by 3 rows overlap along the viewing axis.
    function place(depth: number) {
      let k = 0;
      for (let i = 0; i < 16; i++) {
        const m = new THREE.Matrix4();
        if (i % 4 === 0) m.makeTranslation(100+i,0,depth);
        else {
          m.makeTranslation(2*(k%4)-3,2*Math.floor(k/4)-2,depth);
          k++;
        }
        mesh.setMatrixAt(i,m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
    place(z);
    return { mesh, material, place };
  }
  // Three orders by material ID before depth. Use two materials and
  // deliberately give the farther species the lower ID.
  const back = species('ginkgo', -2), front = species('fir', 2);
  const orders = () => [back.mesh.renderOrder, front.mesh.renderOrder];
  function draw() {
    let result: number[] = [];
    cull.draw(groups,camera,() => { result = orders(); });
    expect(orders()).toEqual([-2,-2]);
    return result;
  }
  return { camera, scene, groups, cull, back, front, orders, draw };
}

it('moves the nearer solid species ahead of the earlier material only while submitting the frame', () => {
  const { draw, back, front, camera, scene, cull, groups, orders } = grove();
  expect(back.material.id).toBeLessThan(front.material.id);
  const original = front.mesh.instanceMatrix.array;
  const snapshot = original.slice();
  const hook = front.mesh.onBeforeRender;
  const active = draw();
  expect(active[1]!).toBeLessThan(active[0]!);
  expect(active[0]!).toBeLessThan(-1); // terrain
  const version = front.mesh.instanceMatrix.version;
  expect(draw()).toEqual(active);
  expect(front.mesh.instanceMatrix.version).toBe(version);
  const failure = new Error('interrupted colour pass');
  expect(() => cull.draw(groups,camera,() => {
    expect(orders()).toEqual(active);
    for (const { mesh, material } of [back, front]) {
      expect(mesh.count).toBe(16);
      mesh.onBeforeRender({} as THREE.WebGLRenderer,scene,camera,mesh.geometry,material,new THREE.Group());
      expect(mesh.count).toBe(12);
    }
    expect(front.mesh.instanceMatrix.array).not.toBe(original);
    throw failure;
  })).toThrow(failure);
  expect(orders()).toEqual([-2,-2]);
  expect(front.mesh.onBeforeRender).toBe(hook);
  expect(front.mesh.instanceMatrix.array).toBe(original);
  expect(original).toEqual(snapshot);
  expect([front.mesh.count,back.mesh.count]).toEqual([16,16]);
  expect(draw()).toEqual(active);
});

it('rechecks eligibility even when a stationary camera and unchanged slots could reuse the previous order', () => {
  const { front, draw, cull, groups, camera, orders } = grove();
  const active = draw();
  expect(active[1]!).toBeLessThan(active[0]!);
  for (const key of ['transparent','visible','depthTest','depthWrite','colorWrite'] as const) {
    const prior = front.material[key];
    front.material[key] = !prior;
    expect(draw(),key).toEqual([-2,-2]);
    front.material[key] = prior;
    expect(draw(),key).toEqual(active);
  }
  // Camera layers can change without touching camera matrices or slots.
  front.mesh.layers.set(1);
  expect(draw()).toEqual([-2,-2]);
  camera.layers.enable(1);
  expect(draw()).toEqual(active);
  front.mesh.layers.set(0);
  camera.layers.disable(1);
  front.mesh.visible = false;
  expect(draw()).toEqual([-2,-2]);
  front.mesh.visible = true;
  front.material.userData.solidCrown = false;
  expect(draw()).toEqual([-2,-2]);
  front.material.userData.solidCrown = true;
  front.mesh.renderOrder = 9;
  cull.draw(groups,camera,() => expect(orders()).toEqual([-2,9]));
  expect(orders()).toEqual([-2,9]);
  front.mesh.renderOrder = -2;
  expect(draw()).toEqual(active);
});

it('invalidates projected coverage after reversing the lens, moving slots or the world transform, and resetting', () => {
  const { front, camera, draw, cull, groups } = grove();
  const active = draw();
  expect(active[1]!).toBeLessThan(active[0]!);
  camera.position.z = -13;
  camera.lookAt(0,0,0);
  expect(draw()).toEqual([-2,-2]);
  camera.position.z = 13;
  camera.lookAt(0,0,0);
  expect(draw()).toEqual(active);
  front.place(-5);
  expect(draw()).toEqual([-2,-2]);
  front.place(2);
  expect(draw()).toEqual(active);
  front.mesh.position.z = -7;
  expect(draw()).toEqual([-2,-2]);
  front.mesh.position.z = 0;
  expect(draw()).toEqual(active);
  const read = vi.spyOn(front.mesh,'getMatrixAt');
  expect(draw()).toEqual(active);
  expect(read).not.toHaveBeenCalled();
  const version = front.mesh.instanceMatrix.version;
  cull.reset(groups);
  expect(front.mesh.instanceMatrix.version).toBeGreaterThan(version);
  expect(draw()).toEqual(active);
  expect(read).toHaveBeenCalled();
  read.mockRestore();
});
