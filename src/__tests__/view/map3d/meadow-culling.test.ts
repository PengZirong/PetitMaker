import { expect, it, vi } from 'vitest';
import { createProximityFade } from '../../../view/map3d/draw/proximity-fade';
import { outsideFade } from '../../../view/map3d/draw/solid-range';
import * as THREE from 'three';
import { makeState, setTerrain } from '../../_support/map-state';
import { TerrainType } from '../../../core/model/types';
import { Meadow, MEADOW_REACH, SEDGE_REACH } from '../../../view/map3d/vegetation/meadow';

it('keeps wind-bent meadow edges, clipped roots, and stable slots across lens changes', () => {
  const state = makeState(144,144);
  for (let z = 31; z < 42; z++) {
    for (let x = 36; x < 55; x++) setTerrain(state,x,z,TerrainType.Mountain,2);
  }
  const scene = new THREE.Scene(), mat = new THREE.MeshLambertMaterial();
  const grass = new Meadow(scene,mat);
  // Forest field pose from the fixed 1920×1080 orbit.
  const camera = new THREE.PerspectiveCamera(33,16/9,1.358,1500);
  const focus = new THREE.Vector3(-26.5,.08,-25);
  camera.position.set(-26.5,14.513298637791161,-8.396389235099015);
  camera.lookAt(focus);
  grass.update(state,focus);
  const batches = scene.children as THREE.InstancedMesh[];
  const read = (mesh: THREE.InstancedMesh) => Array.from({length:mesh.count},(_,i) => {
    const matrix = new THREE.Matrix4();
    mesh.getMatrixAt(i,matrix);
    return matrix;
  });
  const original = batches.map(read);
  const count = () => batches.reduce((n,m)=>n+m.count,0);
  const initial = count();
  let grazing = 0;
  const projection = new THREE.Matrix4(), frustum = new THREE.Frustum();
  function check() {
    grass.update(state,focus,camera);
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projection);
    for (const [i,mesh] of batches.entries()) {
      const seen = new Set(read(mesh).map(m => m.elements.join(',')));
      const geo = mesh.geometry, position = geo.getAttribute('position'), flex = geo.getAttribute('aFlex');
      const vertex = new THREE.Vector3(), root = new THREE.Vector3();
      let missed = 0, furthest = 0;
      for (const m of original[i]!) {
        root.setFromMatrixPosition(m);
        const reach = geo.getAttribute('aLeafPaint').getZ(0) < -2.5 ? SEDGE_REACH : MEADOW_REACH;
        if (Math.hypot(root.x-focus.x,root.z-focus.z) > reach + .001) continue;
        const present = seen.has(m.elements.join(','));
        for (let j = 0; j < position.count; j++) {
          for (const gust of [-1.33,1.33]) {
            vertex.fromBufferAttribute(position,j);
            vertex.x += .80 * gust * flex.getX(j);
            vertex.z += .31 * gust * flex.getX(j);
            vertex.applyMatrix4(m);
            furthest = Math.max(furthest,root.distanceTo(vertex));
            if (!frustum.containsPoint(vertex)) continue;
            if (!frustum.containsPoint(root)) grazing++;
            if (!present) missed++;
          }
        }
      }
      expect(furthest).toBeLessThan(1.25);
      expect(missed).toBe(0);
    }
  }
  check();
  expect(count()).toBeGreaterThan(0);
  expect(count()).toBeLessThan(initial*.55);
  const versions = () => batches.map(m=>m.instanceMatrix.version);
  const stable = versions();
  grass.update(state,focus,camera);
  expect(versions()).toEqual(stable);
  camera.near = 23;
  camera.updateProjectionMatrix();
  grass.update(state,focus,camera);
  expect(versions()).toEqual(stable);
  camera.near = .01;
  camera.aspect = .6;
  camera.fov = 64;
  camera.updateProjectionMatrix();
  camera.position.set(-21,3,-25);
  camera.lookAt(focus);
  check();
  expect(grazing).toBeGreaterThan(0);
  grass.update(state,focus);
  expect(batches.map(read)).toEqual(original);
  grass.dispose();
  mat.dispose();
});

it('keeps optional wildflowers inside their tile in a full gust and clears edited ground', () => {
  const state = makeState(144,144);
  const scene = new THREE.Scene(), mat = new THREE.MeshLambertMaterial();
  const grass = new Meadow(scene,mat,true);
  const focus = new THREE.Vector3();
  grass.update(state,focus);
  const matrix = new THREE.Matrix4(), tip = new THREE.Vector3();
  const flowers = scene.getObjectByName('meadow:flowers') as THREE.InstancedMesh;
  const sedge = scene.getObjectByName('meadow:sedge') as THREE.InstancedMesh;
  // Resolve five folded petals per head within the original patch budget.
  expect(flowers.geometry.index!.count/3).toBeLessThanOrEqual(36);
  expect(sedge.geometry.index!.count/3).toBeLessThanOrEqual(14);
  const tiles = () => {
    const roots = new Set<number>();
    for (let i = 0; i < flowers.count; i++) {
      flowers.getMatrixAt(i,matrix);
      roots.add(72 + Math.round(matrix.elements[12]) + 144*(72 + Math.round(matrix.elements[14])));
    }
    return roots;
  };
  let displaced = 0;
  for (let i = 0; i < flowers.count; i++) {
    flowers.getMatrixAt(i,matrix);
    const [x,z] = [matrix.elements[12],matrix.elements[14]];
    if (Math.hypot(x-Math.round(x),z-Math.round(z)) > .12) displaced++;
  }
  expect(displaced).toBeGreaterThan(.25*flowers.count);
  const neighbours = tiles();
  const roots = [...neighbours];
  const grouped = roots.filter(id => [1,-1,144,-144].some(offset => neighbours.has(id+offset)));
  expect(grouped.length).toBeGreaterThan(.85*roots.length);
  expect(roots.some(id => Math.hypot(id%144-72,Math.floor(id/144)-72) > 27)).toBe(true);
  for (const mesh of [flowers,sedge]) {
    const pos = mesh.geometry.getAttribute('position'), flex = mesh.geometry.getAttribute('aFlex');
    const paint = mesh.geometry.getAttribute('aLeafPaint');
    expect(paint.getZ(0)).toBe(-3);
    let extent = 0;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i,matrix);
      const x = Math.round(matrix.elements[12]), z = Math.round(matrix.elements[14]);
      const scale = Math.hypot(matrix.elements[0],matrix.elements[2]);
      for (let j = 0; j < pos.count; j++) {
        tip.fromBufferAttribute(pos,j).applyMatrix4(matrix);
        // Wind stays in world space even when the patch is rotated.
        const gust = 1.33*scale*flex.getX(j);
        extent = Math.max(extent,Math.abs(tip.x-x)+.8*gust,Math.abs(tip.z-z)+.31*gust);
      }
    }
    expect(extent).toBeLessThan(.47);
  }

  const a = roots[0]!, b = roots[1]!, c = roots[2]!;
  setTerrain(state,a % 144,Math.floor(a / 144),TerrainType.Water,0);
  setTerrain(state,b % 144,Math.floor(b / 144),TerrainType.Mountain,1);
  state.cells[Math.floor(b / 144)]![b % 144]!.terrain!.corners = ['fan','square','square','square'];
  state.cellsVersion++;
  state.objects.set('path', { id:'path', catalogId:'path-garden-stone',
    position:{ x:c % 144, y:Math.floor(c / 144) }, rotation:0, elevation:0 });
  state.objectsVersion++;
  grass.update(state,focus);
  const updated = tiles();
  expect(updated.size).toBeGreaterThan(0);
  for (const id of [a,b,c]) expect(updated.has(id)).toBe(false);
  grass.dispose();
  mat.dispose();
});

it('reselects fully faded sprays on focus changes with a stationary lens', () => {
  const state = makeState(144,144), scene = new THREE.Scene(), mat = new THREE.MeshLambertMaterial();
  const field = new Meadow(scene,mat);
  const camera = new THREE.PerspectiveCamera(90,1,.1,1500);
  camera.position.set(0,80,0);
  camera.lookAt(0,0,0);
  const focus = new THREE.Vector3(), point = new THREE.Vector3(), matrix = new THREE.Matrix4();
  field.update(state,focus);
  const sedge = scene.getObjectByName('meadow:sedge') as THREE.InstancedMesh;
  const read = () => Array.from({length:sedge.count},(_,i) => {
    sedge.getMatrixAt(i,matrix);
    return point.setFromMatrixPosition(matrix).clone();
  });
  const all = read();
  for (const x of [-3,3,0]) {
    focus.x = x;
    field.update(state,focus,camera);
    const expected = all.filter(p=>Math.hypot(p.x-x,p.z) <= SEDGE_REACH+.001);
    expect(expected.length).toBeLessThan(all.length);
    expect(read()).toEqual(expected);
  }
  field.dispose();
  mat.dispose();
});

it('clears high meadow views without per-slot reads and rechecks low, edited and moving views', () => {
  const scene = new THREE.Scene(), regular = new THREE.MeshLambertMaterial(), solid = regular.clone();
  const state = makeState(112,112), focus = new THREE.Vector3();
  const field = new Meadow(scene,regular,true), fade = createProximityFade();
  const camera = new THREE.PerspectiveCamera(48,1,.1,175);
  camera.position.set(0,9,8);
  camera.lookAt(focus);
  const check = (eye?: THREE.Vector3, skip = false) => {
    const meshes = scene.children as THREE.InstancedMesh[];
    const reference = meshes.map(mesh => outsideFade(mesh,mesh.geometry,fade,eye) ? solid : regular);
    const spies = meshes.map(mesh => vi.spyOn(mesh,'getMatrixAt'));
    try {
      field.selectMaterial(fade,solid,eye);
      for (const [i,mesh] of meshes.entries()) {
        expect(mesh.material).toBe(reference[i]);
        if (skip) expect(spies[i]).not.toHaveBeenCalled();
      }
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
  };
  for (const x of [0,.25,9]) {
    focus.x = x;
    camera.position.x = x;
    field.update(state,focus,camera);
    check(camera.position,true);
    check();
    fade.atLens(.5,3,focus);
    check(camera.position,true);
    fade.byObject();
    scene.position.y = 1;
    check(camera.position);
    scene.position.y = 0;
  }
  // Rebuild an existing batch at a different elevation. The eye is over
  // three cells above the old list but within fade range of the new one.
  for (let z = 47; z < 69; z++) for (let x = 54; x < 76; x++) {
    setTerrain(state,x,z,TerrainType.Mountain,5);
  }
  state.cellsVersion++;
  field.update(state,focus);
  const grass = scene.getObjectByName('meadow:grass') as THREE.InstancedMesh;
  const m = new THREE.Matrix4(), eye = new THREE.Vector3();
  for (let i = 0; i < grass.count; i++) {
    grass.getMatrixAt(i,m);
    eye.setFromMatrixPosition(m);
    if (eye.y > 1.) break;
  }
  expect(eye.y).toBeGreaterThan(1.);
  eye.y += 2.99;
  check(eye);
  expect(grass.material).toBe(regular);
  eye.y += 2.;
  check(eye,true);
  expect(grass.material).toBe(solid);
  fade.uniforms.uFadeRange.value.y = 6;
  check(eye);
  expect(grass.material).toBe(regular);
  field.dispose();
  regular.dispose();
  solid.dispose();
});
