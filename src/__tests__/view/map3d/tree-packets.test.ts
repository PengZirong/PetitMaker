import * as THREE from 'three';
import { expect, it } from 'vitest';
import { PlantShape } from '../../../view/map3d/vegetation/shapes';
import { crown } from '../../../view/map3d/vegetation/trees';

it('orders the leader first without exchanging shadow and colour triangles or changing their winding', () => {
  const shape = new PlantShape();
  const colour = new THREE.Color('#60905d');
  for (const caster of [true, false]) {
    shape.castsShadow = caster;
    // The last packet contains just one leaf.
    for (let i = 0; i < 13; i++) {
      const root = new THREE.Vector3(0, i + (caster ? 0 : 20), 0);
      shape.leaf(root, new THREE.Vector3(.3, 0, 0), .12, [colour, colour], [.03]);
    }
  }
  const before = shape.geometry();
  shape.orderCrown();
  const after = shape.geometry();
  const split = before.userData.shadowCount;
  expect(after.userData.shadowCount).toBe(split);
  const triangles = (geo: THREE.BufferGeometry, start: number, end: number) => {
    const indices = geo.index!.array;
    const result = [];
    for (let i = start; i < end; i += 3) result.push(indices.slice(i, i+3).join(','));
    return result.sort();
  };
  expect(after.index!.count).toBe(before.index!.count);
  for (const [start, end] of [[0, split], [split, before.index!.count]] as const) {
    expect(triangles(after, start, end)).toEqual(triangles(before, start, end));
    expect(after.index!.getX(start)).toBe(before.index!.getX(end - 6));
  }
  before.dispose();
  after.dispose();
});

it('keeps the R45 caster count while pruning interior blades from the medium colour mesh', () => {
  const bounds = new THREE.Box3(new THREE.Vector3(-1,0,-1), new THREE.Vector3(1,4,1));
  for (const [id, limit, casters] of [
    ['tree-apple', 1660, 884], ['tree-plum', 1650, 884], ['tree-mango', 1720, 938],
    ['tree-ginkgo', 1200, 717], ['tree-peach', 1690, 506], ['tree-fir', 920, 682],
  ] as const) {
    const mesh = crown(id, bounds, 2)!;
    expect(mesh.index!.count / 3, id).toBeLessThan(limit);
    expect(mesh.userData.shadowCount / 3, id).toBe(casters);
    mesh.dispose();
  }
});

it('ties both folded sepals to the same flower centre and sinks their bases into the bough', () => {
  const shape = new PlantShape();
  shape.castsShadow = false;
  shape.blossom(new THREE.Vector3(1,0,0), new THREE.Vector3(1,0,0), .75, .36,
    { bend: .08, close: false, bough: new THREE.Vector3() });
  const mesh = shape.geometry();
  const points = mesh.getAttribute('position');
  expect([...mesh.index!.array.slice(0,6)]).toEqual([0,1,2,0,2,3]);
  for (const i of [1,2,3]) {
    expect(new THREE.Vector3().fromBufferAttribute(points,i).length()).toBeLessThan(.65);
  }
  mesh.dispose();
});

it('gives the folded blossoms volume below the throat at every side angle', () => {
  const material = new THREE.MeshBasicMaterial({side: THREE.DoubleSide});
  for (const close of [true,false]) {
    const shape = new PlantShape();
    shape.blossom(new THREE.Vector3(), new THREE.Vector3(0,0,1), .24, 1,
      { bend: .03, close });
    const geometry = shape.geometry();
    const mesh = new THREE.Mesh(geometry,material);
    for (let i = 0; i < 20; i++) {
      const a = i * Math.PI / 10;
      const axis = new THREE.Vector3(Math.cos(a),Math.sin(a),0);
      const ray = new THREE.Raycaster(new THREE.Vector3(0,0,-.21).addScaledVector(axis,2),axis.negate());
      const hits = ray.intersectObject(mesh);
      expect(hits).toHaveLength(2);
      expect(hits[1]!.distance-hits[0]!.distance).toBeGreaterThan(.54);
    }
    geometry.dispose();
  }
  material.dispose();
});

it('closes each bud around the same five shoulders at both levels of detail', () => {
  const anchor = new THREE.Vector3(.7,.5,0);
  const axis = new THREE.Vector3(.6,.8,0);
  const point = new THREE.Vector3();
  const buds = [false,true].map(close => {
    const shape = new PlantShape();
    shape.flowerBud(anchor, axis, .86, .16, { bend: .05, close, bough: new THREE.Vector3() });
    const mesh = shape.geometry();
    const indices = mesh.index!.array, position = mesh.getAttribute('position');
    expect(indices.length / 3).toBe(close ? 20 : 10);
    expect(point.fromBufferAttribute(position,0).length()).toBeLessThan(anchor.length());
    const edges = new Set<string>();
    for (let i = 0; i < indices.length; i += 3) {
      for (let j = 0; j < 3; j++) {
        const a = indices[i+j], b = indices[i+(j+1)%3];
        if (!edges.delete(b + ',' + a)) edges.add(a + ',' + b);
      }
    }
    expect(edges.size).toBe(0);
    mesh.dispose();
    return position.array.slice(0,7*3);
  });
  expect(buds[1]).toEqual(buds[0]);
});
