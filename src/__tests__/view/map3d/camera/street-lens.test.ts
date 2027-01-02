import { expect, it } from 'vitest';
import { SCENE_VIEWS } from '../../../../core/game/profile';
import { streetLens } from '../../../../view/map3d/camera/street-lens';
import { lensFov, playOrbit, towardCamera } from '../../../../view/map3d/geometry/walk/scene-view-rules';

const pose = { eye: { x: 0, y: 19, z: 30 }, target: { x: 0, y: 5, z: 0 } };
const open = { roofed: () => false, drawnBetween: () => false };
const flat = () => 0;

it('reproduces the default Play eye and sightline on level ground without placing an avatar', () => {
  const lens = streetLens(pose, 16 / 9, flat, open)!;
  const { reach, pitch } = playOrbit(0), { rest, aim } = SCENE_VIEWS.play;
  const dir = towardCamera(0, pitch);
  expect(lens.azimuth).toBe(0);
  expect(lens.pitch).toBeCloseTo(pitch);
  expect(lens.fov).toBe(lensFov(1));
  expect(lens.distance * dir.y).toBeCloseTo(rest.up);
  expect((lens.distance - reach) * dir.y).toBeCloseTo(aim);
  expect(lens.distance * 2 * Math.tan(lens.fov * Math.PI / 360)).toBeGreaterThanOrEqual(7);
});

it('keeps the heading and minimum width on portrait screens', () => {
  const eye = { x: -12, y: 14, z: 0 };
  const lens = streetLens({ ...pose, eye }, .5, flat, open)!;
  expect(lens.azimuth).toBeCloseTo(-90);
  expect(lens.distance * Math.tan(lens.fov * Math.PI / 360)).toBeCloseTo(7);
});

it('turns around a narrow obstruction and avoids a tree in the near fade region', () => {
  const tree = (x: number, z: number) => Math.abs(x) < .5 && z > 7;
  const near = (x: number, z: number) => x > .8 && x < 1.2 && z > 11;
  for (const drawnBetween of [tree, near]) {
    const lens = streetLens(pose, 1, flat, { ...open, drawnBetween })!;
    expect(Math.abs(lens.azimuth!)).toBeCloseTo(12);
  }
});

it('keeps the current view if terrain or a roof blocks every candidate', () => {
  expect(streetLens(pose, 1, (_x, z) => z > 3 ? 10 : 0, open)).toBeNull();
  expect(streetLens(pose, 1, flat, { ...open, roofed: () => true })).toBeNull();
  expect(streetLens(pose, 0, flat, open)).toBeNull();
});
