import { world } from '../../spec/_world';
import { RoadLandings } from '../../../view/map3d/geometry/roads/landings';
import { ROAD_DECAL_LIFT, surfaceY } from '../../../view/map3d/geometry/coords';
import { objectElevation } from '../../../state/objects/object-geometry';
import type { PlacedObject } from '../../../core/model/types';

import * as THREE from 'three';
import { expect, it } from 'vitest';
import { previewRoadSurface } from '../../../view/map3d/layers/road-surfaces';
import { roadFinish, softenRoadEdge } from '../../../view/map3d/draw/road-edge';

it('restricts garden and trail finishes to their stock road material and native repeat', () => {
  const image = 'path-garden-stone';
  expect(roadFinish(image, { kind: 'image', image, repeat: 2.5 })).toBe('garden');
  expect(roadFinish('path-rustic-dirt', { kind: 'image', image: 'path-rustic-dirt', repeat: 2 })).toBe('earth');
  expect(roadFinish(image, { kind: 'image', image, repeat: 3 })).toBeUndefined();
  expect(roadFinish(image, { kind: 'image', image: 'personal', repeat: 2.5 })).toBeUndefined();
  expect(roadFinish('personal', { kind: 'image', image, repeat: 2.5 })).toBeUndefined();
  expect(roadFinish(image, { kind: 'vector', paths: [], repeat: 2.5 })).toBeUndefined();
  expect(roadFinish(image)).toBeUndefined();
});

it('keeps the Classic shader and texture transform intact across catalog finish changes', () => {
  const texture = new THREE.Texture();
  texture.repeat.setScalar(.4);
  const mat = new THREE.MeshLambertMaterial({ map: texture });
  function source() {
    const shader = { ...THREE.ShaderLib.lambert };
    mat.onBeforeCompile(shader as Parameters<typeof mat.onBeforeCompile>[0], {} as THREE.WebGLRenderer);
    return [mat.customProgramCacheKey(), shader.vertexShader, shader.fragmentShader];
  }
  softenRoadEdge(mat);
  const classic = source();
  softenRoadEdge(mat, true, 'garden');
  const garden = source();
  expect(garden[1]).toContain('vRoadGrid = uv');
  expect(garden[2]).toContain('vec2 course');
  softenRoadEdge(mat, true, 'earth');
  const earth = source();
  expect(earth[0]).not.toBe(garden[0]);
  expect(earth[2]).toContain('vec2 pebble');
  softenRoadEdge(mat, true);
  expect(source()[2]).not.toContain('vRoadGrid');
  softenRoadEdge(mat, false, 'garden');
  expect(source()).toEqual(classic);
  expect(texture.repeat.toArray()).toEqual([.4, .4]);
  mat.dispose();
  texture.dispose();
});

it('widens only the inner feather of stock roads while preserving the original definition', () => {
  const id = 'path-garden-stone';
  const edge = { color: '#ffffff', pattern: { kind: 'image' as const, image: id, repeat: 2.5 } };
  const original = { feather: .065, edge, layers: [] };
  const first = previewRoadSurface(id, original);
  expect(first).toBe(previewRoadSurface(id, original));
  expect(first.edge).toBe(edge);
  expect(first.feather).toBeGreaterThan(original.feather);
  expect(original.feather).toBe(.065);
  expect(previewRoadSurface('personal', original)).toBe(original);
  const banded = { ...original, layers: [{ ...edge, inset: .15 }] };
  expect(previewRoadSurface(id, banded)).toBe(banded);
});

it('seals both bridge ends and the rotated porch only at the walkable level', () => {
  const { state } = world();
  const bridge: PlacedObject = { id: 'span', catalogId: 'bridge-plank', position: { x: 55, y: 46 }, spanLength: 6, rotation: 0, elevation: 0 };
  const villa: PlacedObject = { id: 'villa', catalogId: 'building-myhouse', position: { x: 56, y: 39 }, rotation: 90, elevation: 0 };
  state.objects.set(bridge.id, bridge);
  state.objects.set(villa.id, villa);
  const landings = new RoadLandings(state, { x: -50, z: -40 });
  const y = surfaceY(objectElevation(state, bridge)) + ROAD_DECAL_LIFT;
  expect(landings.coverage([5, 6.5], y)).toBe(1);
  expect(landings.coverage([11, 6.5], y)).toBe(1);
  expect(landings.coverage([5, 6.5], y + 1)).toBe(0);
  expect(landings.coverage([8, 6], y)).toBe(0);
  const porch = surfaceY(objectElevation(state, villa)) + ROAD_DECAL_LIFT;
  expect(landings.coverage([6, 1.5], porch)).toBe(1);
  expect(landings.coverage([11, 1.5], porch)).toBe(0);
  const stops = landings.stops([6, 5], [6, -5], porch);
  expect(stops.map(t => Math.round(landings.coverage([6, 5 - 10 * t], porch)))).toEqual([0, 1, 1, 0]);
});
