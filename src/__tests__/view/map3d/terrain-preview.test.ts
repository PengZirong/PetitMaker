import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { makeState, setTerrain, setZone } from '../../_support/map-state';
import { terrainOf } from '../../_support/terrain-walls';
import { TerrainType } from '../../../core/model/types';
import { OFF_MAP_ZONE } from '../../../core/game/zones';
import { buildChunkTerrain } from '../../../view/map3d/geometry/terrain/terrain-geometry';
import { createGridUniforms } from '../../../view/map3d/draw/grid-drape';
import { groundControls } from '../../../view/map3d/draw/ground-material';
import { TerrainLayer3D } from '../../../view/map3d/layers/terrain-layer';
import { RoadSurfaces3D } from '../../../view/map3d/layers/road-surfaces';
import type { MeshData } from '../../../view/map3d/geometry/types';

function vertices(mesh: MeshData): THREE.Vector3[] {
  return Array.from({ length: mesh.positions.length / 3 }, (_, i) => new THREE.Vector3().fromArray(mesh.positions, i * 3));
}

describe('terrain preview', () => {
  it('joins rolled caps, spherical corners and upright walls with no open edge above the slab', () => {
    const mesh = buildChunkTerrain(terrainOf(['M3']), 0, 0, true).solid;
    const points = vertices(mesh);
    const edges = new Map<string, number>();
    const key = (v: THREE.Vector3) => v.toArray().map(x => Math.round(x * 1e6)).join(',');
    for (let i = 0; i < mesh.index.length; i += 3) {
      const tri = mesh.index.slice(i, i + 3).map(j => points[j]!);
      expect(new THREE.Triangle(tri[0], tri[1], tri[2]).getArea()).toBeGreaterThan(1e-8);
      for (let j = 0; j < 3; j++) {
        const a = tri[j]!, b = tri[(j + 1) % 3]!;
        if (a.y === 0 && b.y === 0) continue;
        const edge = [key(a), key(b)].sort().join('/');
        edges.set(edge, (edges.get(edge) ?? 0) + 1);
      }
    }
    expect([...edges].filter(([, count]) => count !== 2)).toEqual([]);
    expect(mesh.uv?.length).toBe(points.length * 2);
    expect(mesh.uv?.every((v, i) => v === (i % 2 ? 0 : 3))).toBe(true);
  });

  it('limits landing grass to the lowest exposed tier at a raised step', () => {
    const state = terrainOf(['M3 M1']);
    const mesh = buildChunkTerrain(state, 0, 0, true).solid;
    const bases = vertices(mesh).filter((_, i) => mesh.uv![i*2+1]! < 0);
    expect(bases.length).toBe(4);
    expect(bases.every(p => p.y === 1 || p.y === 2)).toBe(true);
    expect(mesh.uv!.length).toBe(mesh.positions.length/3*2);
  });

  it('preserves manual cut geometry and the complete water and waterfall buffers', () => {
    const state = terrainOf(['M2[f/s/s/s] W2 W1 W0']);
    const classic = buildChunkTerrain(state, 0, 0);
    const preview = buildChunkTerrain(state, 0, 0, true);
    expect(preview.solid.positions).toEqual(classic.solid.positions);
    expect(preview.fall).toEqual(classic.fall);
    expect(preview.water).toEqual(classic.water);
    expect(preview.under).toEqual(classic.under);
    expect(classic.ground.uv).toBeUndefined();
    expect(classic.solid.uv).toBeUndefined();
  });

  it('matches bank weights at the shared edge of two independently meshed buckets', () => {
    const state = makeState(32, 16);
    setZone(state, 16, 7, OFF_MAP_ZONE);
    setTerrain(state, 16, 11, TerrainType.Water, 0);
    for (const cx of [0, 1]) {
      const { ground } = buildChunkTerrain(state, cx, 0, true);
      const weights = new Map<number, number>();
      vertices(ground).forEach(({ x, y, z }, i) => {
        if (x === 0 && y > 0) weights.set(z, ground.uv![2 * i + 1]!);
      });
      expect(weights.get(-1)).toBe(1);
      expect(weights.get(0)).toBe(1);
      expect(weights.get(1)).toBe(0);
      expect(weights.get(2.5)).toBe(1);
    }
  });

  it('changes texture and turf in place and rebuilds the mesh only for a bevel change', () => {
    const state = terrainOf(['M1']);
    const scene = new THREE.Scene();
    const layer = new TerrainLayer3D({
      scene, meshState: () => state, hiddenLayers: () => new Set(), numbersShown: () => false, gridUniforms: createGridUniforms(),
    });
    layer.drape();
    layer.buildAll(state);
    const key = layer.opaqueMat.customProgramCacheKey();
    const triangleCount = () => scene.children.reduce((n, obj) => n + (obj as THREE.Mesh).geometry.index!.count / 3, 0);
    const count = triangleCount();
    layer.setPreview(true, { value: 0 });
    expect(layer.flush()).toBe(true);
    expect(triangleCount()).toBeGreaterThan(count);
    layer.setTerrainOptions({ texture: false, turf: false });
    expect(layer.flush()).toBe(false);
    expect(groundControls(layer.opaqueMat).value.toArray()).toEqual([0, 0]);
    layer.setTerrainOptions({ bevel: false });
    expect(layer.flush()).toBe(true);
    expect(triangleCount()).toBe(count);
    layer.setPreview(false, { value: 0 });
    layer.flush();
    expect(layer.opaqueMat.customProgramCacheKey()).toBe(key);
    expect(triangleCount()).toBe(count);
    layer.dispose();
  });

  it('restores the original road feather after comparisons', () => {
    const layer = new RoadSurfaces3D({
      scene: new THREE.Scene(), state: makeState, hiddenLayers: () => new Set(), maxAnisotropy: () => 1,
      disposed: () => false, requestRender: () => {}, rebuildOwed: () => {},
    });
    const key = layer.material.customProgramCacheKey();
    layer.setPreview(true);
    expect(layer.material.customProgramCacheKey()).not.toBe(key);
    layer.setPreview(false);
    expect(layer.material.customProgramCacheKey()).toBe(key);
    layer.dispose();
  });
});
