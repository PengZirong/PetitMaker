// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { SCENE_VIEWS } from '../../../../core/game/profile';
import { photoLanding } from '../../../../view/map3d/camera/photo-landing';
import { stagedViews } from '../../../spec/interface/_scene-views';
import { world } from '../../../spec/_world';

const house = { min: { x: -2, y: 0, z: -2 }, max: { x: 2, y: 4, z: 2 } };
const flat = {
  standFresh: () => ({ y: 0, deck: null, drawn: false }),
  drawnBetween: () => false,
  groundAt: () => ({ h: 0, wet: false, sea: false }),
  roofed: () => false,
};
const clear = () => true;

it('enters Photo at standing height on the chosen side and respects the current lens', () => {
  const front = photoLanding(house, { aspect: 16 / 9, lens: 1, azimuth: 0 }, flat, (eye, aim) => {
    expect(eye.y).toBe(SCENE_VIEWS.photo.eye);
    expect(aim.x).toBe(0);
    expect(aim.y).toBeGreaterThan(eye.y);
    return true;
  })!;
  expect(front.at.z).toBeGreaterThan(house.max.z + 2);
  expect(front.yaw).toBe(0);
  expect(front.pitch).toBeLessThan(0);
  expect(front.pitch).toBeGreaterThan(-4);
  expect(photoLanding(house, { aspect: 16 / 9, lens: 2, azimuth: 0 }, flat, clear)!.at.z).toBeGreaterThan(front.at.z);
  const side = photoLanding(house, { aspect: 1, lens: 1, azimuth: 90 }, flat, clear)!;
  expect(side.at.x).toBeGreaterThan(house.max.x + 2);
  expect(side.yaw).toBeCloseTo(Math.PI / 2);
});

it('aims at the near face when standing on a different terrace', () => {
  const level = { ...flat, standFresh: () => ({ ...flat.standFresh(), y: 1 }), groundAt: () => ({ ...flat.groundAt(), h: 1 }) };
  const plan = photoLanding(house, { aspect: 1, lens: 1, azimuth: 0 }, level, clear)!;
  const slope = Math.tan(plan.pitch * Math.PI / 180);
  expect(plan.at.y).toBe(1);
  expect((plan.at.z - house.max.z) * slope).toBeCloseTo(1, 7);
});

it('tries nearby bearings for shoulder obstructions and rejects walls, roofs and unwalkable ground', () => {
  const trunk = { ...flat, drawnBetween: (x: number) => x > .2 && x < .5 };
  const around = photoLanding(house, { aspect: 1, lens: 1, azimuth: 0 }, trunk, clear)!;
  expect(around.yaw).toBeLessThan(0);
  expect(photoLanding(house, { aspect: 1, lens: 1, azimuth: 0 }, flat, () => false)).toBeNull();
  expect(photoLanding(house, { aspect: 1, lens: 1, azimuth: 0 }, { ...flat, roofed: () => true }, clear)).toBeNull();
  expect(photoLanding(house, { aspect: 1, lens: 1, azimuth: 0 }, { ...flat, standFresh: () => null }, clear)).toBeNull();
  expect(photoLanding(house, { aspect: 1, lens: 1, azimuth: 0 }, { ...flat, drawnBetween: () => true }, clear)).toBeNull();
  expect(photoLanding(house, { aspect: 0, lens: 1, azimuth: 0 }, flat, clear)).toBeNull();
  expect(photoLanding(house, { aspect: 1, lens: 1, azimuth: NaN }, flat, clear)).toBeNull();
  expect(photoLanding({ ...house, max: { ...house.max, y: .2 } }, { aspect: 1, lens: 1, azimuth: 0 }, flat, clear)).toBeNull();
});

it('cuts directly into the walk, keeps the saved orbit and returns to the previous free pose', () => {
  const scene = stagedViews(world());
  const views = scene.camera.sceneViews!;
  try {
    expect(scene.camera.calibrate({ fov: 36, pitch: 34, distance: 11.4, azimuth: 17,
      pivot: { x: -29.500000000000007, y: .08000000000000002, z: -28 } })).toBe(true);
    const before = scene.pose(), angle = scene.camera.getCurrentAngle();
    const at = { x: 2, y: 1, z: 3 };
    views.setView('photo', { at, yaw: 0, pitch: 10 });
    views.tick(performance.now());
    [2, 1 + SCENE_VIEWS.photo.eye, 3].forEach((x, i) => expect(scene.pose().at[i]).toBeCloseTo(x, 7));
    expect(scene.pose().looks[1]).toBeCloseTo(-Math.sin(Math.PI / 18), 6);
    expect(scene.camera.controls.getDistance()).toBeCloseTo(6, 7);
    expect(scene.camera.getCurrentAngle()).toEqual(angle);
    scene.go('free');
    expect(views.owns()).toBe(false);
    scene.pose().at.forEach((x, i) => expect(x).toBeCloseTo(before.at[i]!, 7));
    scene.pose().looks.forEach((x, i) => expect(x).toBeCloseTo(before.looks[i]!, 7));
    expect(scene.pose()).toEqual(before);
    expect(scene.camera.getCurrentAngle()).toEqual(angle);
    expect(views.guidedOrbit()).toBeNull();
    scene.go('photo');
    expect(views.guidedOrbit()).toBeNull();
  } finally {
    views.dispose();
    scene.camera.dispose();
  }
});
