import * as THREE from 'three';
import { expect, it } from 'vitest';
import { makeObject, makeState } from '../../../_support/map-state';
import { WalkShapes } from '../../../../view/map3d/geometry/walk/walk-shapes';
import { walkSolidsOf, walkWorldOf } from '../../../../view/map3d/geometry/walk/walk-world';
import type { DrawnSlot } from '../../../../view/map3d/layers/object-layer';
import { SceneWalk } from '../../../../view/map3d/scene/scene-walk';

it('indexes repeated placements from one local scan, or from the supplied geometry bounds', () => {
  let reads = 0;
  const positions = new Proxy([-.2, 1, -.2, .2, 1, -.2, 0, 1, .2], {
    get(data, key) {
      if (key === '0') reads++;
      return Reflect.get(data, key);
    },
  });
  const source = { positions, index: null };
  const shapes = [0, 3, 6].map(x => ({ source, matrix: new THREE.Matrix4().makeTranslation(x, 0, 0).elements }));
  new WalkShapes([shapes[0]!]);
  const once = reads;
  expect(once).toBeGreaterThan(0);
  reads = 0;
  const withoutBox = new WalkShapes(shapes);
  expect(reads).toBe(once);
  const known = { ...source, box: { min: { x: -.2, z: -.2 }, max: { x: .2, z: .2 } } };
  reads = 0;
  const withBox = new WalkShapes(shapes.map(s => ({ ...s, source: known })));
  expect(reads).toBe(0);
  for (const index of [withoutBox, withBox]) {
    for (const x of [0, 3, 6]) expect(index.solidBetween(x, 0, 0, 2)).toBe(true);
    expect(index.solidBetween(1, 0, 0, 2)).toBe(false);
  }
});

it('skips ground cover and crossings until a full world needs the bridge', () => {
  const state = makeState();
  const body = makeObject('furniture-food-stall', 4, 4);
  const bridge = { ...makeObject('bridge-light-wood', 9, 9), spanLength: 6 };
  for (const obj of [body, bridge, makeObject('flower-rose', 6, 6), makeObject('unknown-subject', 2, 2)]) {
    state.objects.set(obj.id, obj);
  }
  const reads: string[] = [];
  const draw = (o: { id: string }) => { reads.push(o.id); return []; };
  const solids = walkSolidsOf(state, draw);
  expect(reads).toEqual([body.id]);
  walkWorldOf(state, draw, [], solids);
  expect(reads).toEqual([body.id, bridge.id]);
});

it('reuses roof clearance without reading hall bounds and invalidates either cache after an edit', () => {
  const state = makeState(), obj = makeObject('furniture-food-stall', 4, 4);
  state.objects.set(obj.id, obj);
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.computeBoundingBox();
  const material = new THREE.MeshBasicMaterial();
  const mesh = new THREE.InstancedMesh(geo, material, 1);
  const inst = { x: 0, y: 3, z: 0, scaleX: 1, scaleY: 1, scaleZ: 1, rotationY: 0, color: [1, 1, 1] as const };
  const slot: DrawnSlot = {
    inst, slot: 0, group: { geo, mesh, instances: [inst], capacity: 1, isModel: true, boundsStale: false },
  };
  let present = false, boxes = 0, draws = 0;
  const scene = new SceneWalk({
    state: () => state,
    drawn: () => { draws++; return present ? [slot] : []; },
    boundingBox: () => { boxes++; return null; },
  });
  try {
    expect(scene.roofed(0, 0, 1)).toBe(false);
    present = true;
    scene.stale();
    expect(scene.roofed(0, 0, 1)).toBe(true);
    expect(scene.roofed(0, 0, -62)).toBe(false);
    expect(scene.roofed(0, 0, 4)).toBe(false);
    expect(boxes).toBe(0);
    expect(draws).toBe(2);
    const world = scene.world();
    expect(world.roofed(0, 0, 1)).toBe(true);
    expect(scene.roofed(0, 0, 1)).toBe(true);
    expect(draws).toBe(2);
    expect(boxes).toBe(1);
    present = false;
    scene.stale();
    expect(scene.world().roofed(0, 0, 1)).toBe(false);
    expect(scene.roofed(0, 0, 1)).toBe(false);
  } finally {
    mesh.dispose();
    material.dispose();
    geo.dispose();
  }
});
