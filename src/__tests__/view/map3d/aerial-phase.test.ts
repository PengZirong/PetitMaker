import { expect, it } from 'vitest';
import * as THREE from 'three';
import { addLights } from '../../../view/map3d/scene/environment';

it('keeps the clear-air colour independent of the angle between the sun and the camera', () => {
  addLights(new THREE.Scene());
  const fog = THREE.ShaderChunk.fog_fragment;
  // View-space position is still needed for height. Camera direction
  // and the sun vector must not add a second, rotating tint.
  expect(fog).not.toMatch(/geometryViewDir|directionalLights\[\d+\]\.direction/);
  const haze = fog.match(/petitHaze\s*[*+/-]?=[^;]+;/g);
  expect(haze).toEqual([
    'petitHaze = fogColor;',
    'petitHaze *= 1.-vec3(6.6,5.8,4.8)*(petitCloud*clearAir*clearAir);',
    'petitHaze *= 1.-mix(21.,12.,petitCloud)*petitShelter*localAir*localAir;',
  ]);
  expect(fog).toContain('mix( gl_FragColor.rgb, petitHaze, fogFactor )');
});
