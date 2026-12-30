import * as THREE from 'three';
import { expect, it } from 'vitest';
import { terrainOf } from '../../_support/terrain-walls';
import { setZone } from '../../_support/map-state';
import { OFF_MAP_ZONE } from '../../../core/game/zones';
import { WATER_COLOR } from '../../../core/game/palette';
import { buildChunkTerrain } from '../../../view/map3d/geometry/terrain/terrain-geometry';
import { toGeometry } from '../../../view/map3d/draw/mesh-upload';
import { FALL_OPACITY, RAISED_WATER_OPACITY, WATER_OPACITY } from '../../../view/map3d/draw/palette';
import { softenSeaEdge } from '../../../view/map3d/draw/sea-edge';
import { previewMaterial } from '../../../view/map3d/draw/preview-material';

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
