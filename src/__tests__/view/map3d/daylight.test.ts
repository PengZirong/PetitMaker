import { it, expect } from 'vitest';
import { hazeRange } from '../../../view/map3d/render-profiles/daylight';
import { courtyardLens, riverLens } from '../../../state/display/preview-camera';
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
