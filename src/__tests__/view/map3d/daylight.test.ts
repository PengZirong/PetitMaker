import { PerspectiveCamera, Texture } from 'three';
import { aimSky } from '../../../view/map3d/atmosphere/weather';

import { it, expect } from 'vitest';
import { hazeRange } from '../../../view/map3d/render-profiles/daylight';
import { courtyardLens, riverLens, sceneLenses } from '../../../state/display/preview-camera';
import { closestOrbitDistance } from '../../../view/map3d/camera/camera-pose';

it('keeps the centre of interest inside the light end of the haze at every scale', () => {
  for (const d of [6, 12, 26, 125, 320]) {
    const [near, far] = hazeRange(d);
    expect(near).toBeLessThan(d);
    expect((d - near) / (far - near)).toBeLessThan(.15);
  }
});

it('allows the courtyard composition in portrait and landscape', () => {
  for (const aspect of [9 / 16, 16 / 9]) {
    expect(courtyardLens.distance).toBeGreaterThan(closestOrbitDistance(courtyardLens.fov, aspect));
  }
});

it('keeps the measured river lens inside the free orbit limits', () => {
  for (const aspect of [9/16, 4/3, 16/9]) {
    expect(riverLens.distance).toBeGreaterThan(closestOrbitDistance(riverLens.fov, aspect));
  }
  expect(riverLens.pitch).toBeCloseTo(41.64, 0);
  expect(riverLens.fov).toBeCloseTo(28.62, 0);
});

it('tracks yaw and wind on the sky strip without sliding during a pan', () => {
  const camera = new PerspectiveCamera(55, 16 / 9), sky = new Texture();
  const sample = (t: number) => {
    camera.updateMatrixWorld();
    aimSky(sky, camera, t);
    return sky.offset.clone();
  };
  const first = sample(0);
  camera.position.set(9, 6, 4);
  expect(sample(0)).toEqual(first);
  camera.rotation.y = Math.PI / 2;
  expect(sample(0).x - first.x).toBeCloseTo(.25);
  expect(sample(2).x).toBeGreaterThan(sample(0).x);
  camera.rotation.set(-1, 0, 0);
  const y = sample(0).y;
  expect(y).toBeGreaterThanOrEqual(0);
  expect(y + sky.repeat.y).toBeLessThanOrEqual(1);
});

it('fits all field shots on both axes without relying on an orbit clamp', () => {
  for (const lens of Object.values(sceneLenses)) {
    expect(Number.isFinite(lens.azimuth)).toBe(true);
    for (const aspect of [9/16, 1, 16/9]) {
      expect(lens.distance).toBeGreaterThan(closestOrbitDistance(lens.fov, aspect));
    }
  }
});

it('keeps the stock soft shadow function behind the HQ sun branch on repeat installs', async () => {
  const { filterSun } = await import('../../../view/map3d/lighting/solar-penumbra');
  const { ShaderChunk } = await import('three');
  const filtered = filterSun(ShaderChunk.shadowmap_pars_fragment);
  expect(filtered).toContain('#ifdef HQ_SUN // PETIT_SUN_FILTER');
  expect(filtered).toContain('vec3 horizontal');
  const sun = filtered.split('// PETIT_SUN_FILTER')[1]!.split('#else')[0]!;
  expect(sun.match(/texelFetch\(shadowMap/g)).toHaveLength(9);
  expect(sun.match(/unpackRGBAToDepth/g)).toHaveLength(9);
  for (const row of 'xyz') for (const col of 'xyz') {
    expect(sun).toContain(`ivec2(col.${col},row.${row})`);
  }
  expect(sun).toContain('int(shadowMapSize.x)-1');
  expect(sun).toContain('int(shadowMapSize.y)-1');
  expect(filtered).toContain('uv + vec2( 2.0 * dx, 2.0 * dy )');
  expect(filterSun(filtered)).toBe(filtered);
  expect(filterSun('other shader')).toBe('other shader');
});

it('keeps cloud silhouettes out of a downward coastal lens and clears the distant pier', () => {
  const camera = new PerspectiveCamera(37, 16/9), sky = new Texture();
  camera.rotation.x = -24 * Math.PI / 180;
  camera.updateMatrixWorld();
  aimSky(sky, camera, 0);
  expect((1 - sky.repeat.y - sky.offset.y) * 512).toBeGreaterThan(72);
  expect(hazeRange(16,37)[1]).toBeGreaterThan(hazeRange(16)[1]);
  expect(hazeRange(16,37)[0]).toBe(hazeRange(16)[0]);
  expect(hazeRange(100,37)).toEqual(hazeRange(100));
});
