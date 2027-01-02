import * as THREE from 'three';
import { expect, it } from 'vitest';
import { terrainOf } from '../../_support/terrain-walls';
import { setZone } from '../../_support/map-state';
import { OFF_MAP_ZONE } from '../../../core/game/zones';
import { WATER_COLOR } from '../../../core/game/palette';
import { buildChunkTerrain } from '../../../view/map3d/geometry/terrain/terrain-geometry';
import { SLAB_BED_Y } from '../../../view/map3d/geometry/terrain/terrain-water-faces';
import { toGeometry } from '../../../view/map3d/draw/mesh-upload';
import { FALL_OPACITY, RAISED_WATER_OPACITY, WATER_OPACITY } from '../../../view/map3d/draw/palette';
import { softenSeaEdge } from '../../../view/map3d/draw/sea-edge';
import { previewMaterial } from '../../../view/map3d/draw/preview-material';

// Frozen 1280 × 720 camera positions and observed row boundaries from the
// R61 captures. Project the upstream bed independently from the curtain,
// using the renderer's bed height. Pixel centres are at x + 0.5.
it('locates the diagonal behind the A and K falls at the upstream bed edge', () => {
  const fixtures = [
    { view: 'A-player', eye: [-37.80994765,16.55826516,-10.26058926], yaw: -37.5, pitch: 42, fov: 29,
      edgeZ: -29.5, samples: [[500,229], [528,217], [555,205], [581,194]] },
    { view: 'K-focus', eye: [-28.70451116,6.84393835,-15.74766366], yaw: -17, pitch: 26, fov: 36,
      edgeZ: -30.5, samples: [[651,312]] },
  ] as const;
  for (const {view, eye, yaw, pitch, fov, edgeZ, samples} of fixtures) {
    const camera = new THREE.PerspectiveCamera(fov, 16/9, .5, 1500);
    camera.position.fromArray(eye);
    camera.rotation.set(THREE.MathUtils.degToRad(-pitch), THREE.MathUtils.degToRad(yaw), 0, 'YXZ');
    camera.updateMatrixWorld();
    const project = (x: number) => {
      const ndc = new THREE.Vector3(x, SLAB_BED_Y, edgeZ).project(camera);
      return new THREE.Vector2((1+ndc.x)*640, (1-ndc.y)*360);
    };
    const a = project(-27.5), b = project(-23.5);
    for (const [x, boundary] of samples) {
      const row = THREE.MathUtils.lerp(a.y, b.y, (x+.5-a.x)/(b.x-a.x));
      expect(Math.abs(row-boundary), view + ' x=' + x).toBeLessThan(.5);
    }
  }
});

it('uploads the actual sea, raised pool and fall with the source palette and distinct opacities', () => {
  const state = terrainOf(['M2 M2 M2 M2 M2', 'M2 M2 W2 M2 M2', 'M2 M2 W2 M2 M2', '. . W0 . .', '. . W0 . .']);
  setZone(state, 0, 4, OFF_MAP_ZONE);
  const meshes = buildChunkTerrain(state, 0, 0, true, true, () => {});
  const source = new THREE.Color(WATER_COLOR);
  for (const kind of ['water', 'fall'] as const) {
    const geometry = toGeometry(meshes[kind], kind);
    const colors = geometry.getAttribute('color');
    const opacity = new Set<number>();
    const actual = new THREE.Color();
    for (let i = 0; i < colors.count; i++) {
      actual.setRGB(colors.getX(i), colors.getY(i), colors.getZ(i));
      expect(actual.getHex()).toBe(source.getHex());
      opacity.add(Number((WATER_OPACITY * colors.getW(i)).toFixed(6)));
    }
    expect(opacity).toEqual(new Set(kind === 'fall' ? [FALL_OPACITY] : [WATER_OPACITY, RAISED_WATER_OPACITY]));
    geometry.dispose();
  }
});

it.each(['water', 'ocean', 'fall'] as const)('filters lit %s while leaving the Lambert source intact', kind => {
  const material = new THREE.MeshLambertMaterial({ transparent: true, vertexColors: true, opacity: WATER_OPACITY });
  if (kind === 'ocean') softenSeaEdge(material, terrainOf(['. .', '. .']).template);
  const original = material.onBeforeCompile;
  const undo = previewMaterial(material, kind, { value: 1 });
  const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as Parameters<typeof material.onBeforeCompile>[0];
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  const body = shader.fragmentShader;
  expect(body).not.toMatch(/^\s*diffuseColor(?:\.rgb)?\s*[-+*/]?=/m);
  expect(body).not.toContain('cobbleWash');
  const input = body.indexOf('float waterOpacity = diffuseColor.a;');
  const filter = body.indexOf('vec3 litWater = outgoingLight;');
  expect(input).toBeGreaterThan(body.indexOf('#include <color_fragment>'));
  expect(input).toBeLessThan(body.indexOf('#include <alphatest_fragment>'));
  if (kind === 'ocean') expect(body.indexOf('diffuseColor.a *= 1.0 - smoothstep')).toBeGreaterThan(input);
  expect(filter).toBeGreaterThan(body.indexOf('#include <lights_fragment_end>'));
  expect(filter).toBeLessThan(body.indexOf('#include <opaque_fragment>'));
  expect(body).toContain('throughWater(litWater,');
  expect(body).toContain('spillTint(litWater,');
  expect(body).toContain('diffuseColor.a *= opacityGain(waterOpacity,layers)');
  undo();
  expect(material.onBeforeCompile).toBe(original);
  material.dispose();
});

it('rejects gravel shading only beyond both the filtered surface and its displaced shadow', () => {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const undo = previewMaterial(material, 'water', { value: 1 });
  const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as Parameters<typeof material.onBeforeCompile>[0];
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  const gravel = shader.fragmentShader.split('float gravel(')[1]!.split('return clamp(variation')[0]!;
  const cull = gravel.indexOf('if (d > size+blur+.001 && d+light*.27 > size+.045+blur+.001) continue;');
  expect(cull).toBeGreaterThan(gravel.indexOf('float d = length(q)'));
  expect(cull).toBeLessThan(gravel.indexOf('float surface ='));
  expect(gravel).toContain('smoothstep(size*.69-blur,size+blur,d)');
  expect(gravel).toContain('smoothstep(size*.67-blur,size+.045+blur,d+light*.27)');
  undo();
  material.dispose();

  // Probe the smallest and largest stones, including the zone where
  // a surface-only rejection would erase the upstream contact shadow.
  const smooth = THREE.MathUtils.smoothstep;
  let rejected = 0, shadowOnly = 0, error = 0;
  for (const size of [.116,.304,.492]) for (const blur of [0,.041,.115]) {
    for (let i=-24; i<=24; i++) for (let j=-24; j<=24; j++) {
      const x = i/24, y = j/24;
      const d = Math.hypot(x,y), light = -.91*x+.24*y;
      const surface = 1-smooth(d,size*.69-blur,size+blur);
      const shadow = 1-smooth(d+light*.27,size*.67-blur,size+.045+blur);
      if (d > size+blur+.001 && d+light*.27 > size+.045+blur+.001) {
        rejected++;
        error = Math.max(error,surface,shadow);
      } else if (surface === 0 && shadow > 0 && light < 0) shadowOnly++;
    }
  }
  expect(rejected).toBeGreaterThan(0);
  expect(shadowOnly).toBeGreaterThan(0);
  expect(error).toBe(0);
});
