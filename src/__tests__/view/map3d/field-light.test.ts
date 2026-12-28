import { it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { makeState } from '../../_support/map-state';
import { acquireLattice } from '../../../view/map3d/draw/noise-lattice';
import { Meadow, MEADOW_REACH, SEDGE_REACH } from '../../../view/map3d/vegetation/meadow';

it('owns one repeatable linear R8 lattice per live scene until the last material restores', () => {
  const scene = {}, a = acquireLattice(scene), b = acquireLattice(scene);
  const other = acquireLattice({});
  expect(a.texture).toBe(b.texture);
  expect(a.texture).not.toBe(other.texture);
  expect(a.texture.image.data).toBe(other.texture.image.data);
  expect(a.texture.wrapS).toBe(THREE.RepeatWrapping);
  expect(a.texture.minFilter).toBe(THREE.LinearFilter);
  const dispose = vi.fn();
  a.texture.addEventListener('dispose', dispose);
  a.release();
  a.release();
  expect(dispose).not.toHaveBeenCalled();
  b.release();
  expect(dispose).toHaveBeenCalledOnce();
  other.release();
});

it('keeps distant sprays out of occupied ground and leaves their batch stable while panning', () => {
  const scene = new THREE.Scene(), state = makeState(112,112);
  const material = new THREE.MeshLambertMaterial();
  const field = new Meadow(scene,material);
  field.update(state,new THREE.Vector3());
  const mesh = scene.getObjectByName('meadow:sedge') as THREE.InstancedMesh;
  const positions = () => Array.from({length: mesh.count}, (_,i) => {
    const m = new THREE.Matrix4();
    mesh.getMatrixAt(i,m);
    return new THREE.Vector3().setFromMatrixPosition(m);
  });
  const original = positions();
  expect(original.some(v => v.length() > MEADOW_REACH && v.length() < SEDGE_REACH)).toBe(true);
  field.update(state,new THREE.Vector3(1,0,1));
  expect(positions()).toEqual(original);
  const {x,z} = original[0]!;
  state.objects.set('a', { id:'a', catalogId:'path-garden-stone',
    position:{ x: Math.round(x)+56, y: Math.round(z)+56 }, rotation:0, elevation:0 });
  state.objectsVersion++;
  field.update(state,new THREE.Vector3());
  expect(positions().find(v => v.distanceTo(original[0]!) < .2)).toBeUndefined();
  field.dispose();
  expect(scene.children).toHaveLength(0);
  material.dispose();
});
