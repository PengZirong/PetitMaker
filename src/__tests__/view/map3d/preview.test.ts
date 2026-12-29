import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { fitSquare } from '../../../state/display/preview-camera';
import { emptyMesh } from '../../../view/map3d/geometry/mesh-emit';
import { CAP_RADIUS, roundedCap } from '../../../view/map3d/geometry/terrain/rounded-cap';
import { previewMaterial } from '../../../view/map3d/draw/preview-material';

describe('3D preview', () => {
  it('recovers a known pose from projected edges at two depths', () => {
    for (const [pitch, fov, distance] of [[42, 44, 12], [20, 52, 18], [60, 28, 24]] as const) {
      const elevation = pitch * Math.PI / 180, focal = 540 / Math.tan(fov * Math.PI / 360);
      const near = 4 * focal / (distance - 2 * Math.cos(elevation));
      const far = 4 * focal / (distance + 2 * Math.cos(elevation));
      const pose = fitSquare(4, near, far, (near + far) * Math.sin(elevation) / 2, 1080);
      expect(pose?.distance).toBeCloseTo(distance, 6);
      expect(pose?.fov).toBeCloseTo(fov, 6);
      expect(pose?.pitch).toBeCloseTo(pitch, 6);
    }
  });

  it('rejects impossible or ambiguous measurements', () => {
    for (const near of [NaN, Infinity, 0, 299, 300]) expect(fitSquare(4, near, 300, 200, 1080)).toBeNull();
    expect(fitSquare(4, 400, 300, 380, 1080)).toBeNull();
  });

  it('keeps all sixteen edge combinations within the original cell and free of degenerate triangles', () => {
    for (let mask = 0; mask < 16; mask++) {
      const mesh = emptyMesh();
      const sides = [1, 2, 4, 8].map(bit => !!(mask & bit));
      roundedCap(mesh, [-1, 3, 2], [.4, .8, .3], { exposed: sides, seal: [true, true, true, true] });
      expect(mesh.colors.length).toBe(mesh.positions.length);
      const points = mesh.positions;
      const vertices = Array.from({ length: points.length / 3 }, (_, i) => new THREE.Vector3().fromArray(points, i * 3));
      const box = new THREE.Box3().setFromPoints(vertices);
      expect(box.min.toArray()).toEqual([-1, mask ? 3 - CAP_RADIUS : 3, 2]);
      expect(box.max.toArray()).toEqual([0, 3, 3]);
      for (let i = 0; i < mesh.index.length; i += 3) {
        const vertex = (j: number) => vertices[mesh.index[i + j]!]!;
        expect(new THREE.Triangle(vertex(0), vertex(1), vertex(2)).getArea()).toBeGreaterThan(0);
      }
    }
  });

  it('limits winter tint to snow and preserves offshore foam after fine glints fade', () => {
    const compile = (surface: 'water' | 'ground') => {
      const m = new THREE.MeshLambertMaterial();
      const undo = previewMaterial(m, surface, { value: 0 });
      const shader = { ...THREE.ShaderLib.lambert, uniforms: {} };
      m.onBeforeCompile(shader as Parameters<typeof m.onBeforeCompile>[0], {} as THREE.WebGLRenderer);
      undo();
      return shader.fragmentShader;
    };
    expect(compile('ground')).toMatch(/if \(uSceneStyle\.y > 0\.\) \{\s+float upness/);
    const sea = compile('water');
    expect(sea).toMatch(/if \(fine > 0\.\) \{\s+float ripple/);
    expect(sea).toContain('float coastDetail = 1.-smoothstep(.16,.42,footprint)');
    expect(sea).toContain('foam = mix(foam,clamp(surf,0.,1.)*coastDetail,sea)');
    expect(sea).toContain('surf = mix(surf,front,smoothstep(.56,1.08,nearBeach))');
  });

  it('restores the original material and its shader cache identity on repeated comparisons', () => {
    const m = new THREE.MeshLambertMaterial();
    const compile = m.onBeforeCompile, key = m.customProgramCacheKey();
    for (const kind of ['ground', 'water', 'fall', 'object'] as const) {
      const undo = previewMaterial(m, kind, { value: 0 });
      expect(m.customProgramCacheKey()).not.toBe(key);
      undo();
      expect(m.onBeforeCompile).toBe(compile);
      expect(m.customProgramCacheKey()).toBe(key);
    }
  });
});
