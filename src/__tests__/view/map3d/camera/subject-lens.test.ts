// @vitest-environment jsdom
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { frontLens, subjectLens, subjectVisible } from '../../../../view/map3d/camera/subject-lens';
import { SceneCamera } from '../../../../view/map3d/camera/scene-camera';
import { closestOrbitDistance } from '../../../../view/map3d/camera/camera-pose';
import { towardCamera } from '../../../../view/map3d/geometry/walk/scene-view-rules';

const stall = { min: { x: -1, y: 0, z: -.5 }, max: { x: 1, y: 2.25, z: .5 } };
const flat = () => 0;

it('centres the upper half of the chosen model without changing the free zoom or terrain limits', () => {
  for (const aspect of [16 / 9, .5]) {
    const lens = subjectLens(stall, aspect, -27, flat, (eye, aim) => {
      expect(eye.y).toBeGreaterThanOrEqual(3);
      expect(aim.y).toBeGreaterThanOrEqual(stall.max.y / 2);
      expect(aim.x).toBeCloseTo(0);
      expect(aim.z).toBeCloseTo(0);
      return true;
    })!;
    const dir = towardCamera(-27 * Math.PI / 180, lens.pitch);
    expect(lens.azimuth).toBe(-27);
    expect(lens.distance).toBeGreaterThanOrEqual(closestOrbitDistance(lens.fov, aspect));
    expect(lens.pivot!.y).toBeCloseTo(0);
    expect(dir.x * lens.pivot!.z - dir.z * lens.pivot!.x).toBeCloseTo(0);
    expect(lens.pivot!.y + dir.y * lens.distance).toBeGreaterThanOrEqual(3);
  }
});

it('rejects a horizontal span, invalid bounds and an obstructed subject with bounded scene queries', () => {
  let probes = 0;
  const blocked = () => { probes++; return false; };
  for (const max of [{ ...stall.max, x: 8 }, { ...stall.max, y: .2 }, { ...stall.max, z: NaN }]) {
    expect(subjectLens({ ...stall, max }, 1, 0, flat, blocked)).toBeNull();
  }
  expect(subjectLens(stall, 0, 0, flat, blocked)).toBeNull();
  expect(subjectLens(stall, 1, NaN, flat, blocked)).toBeNull();
  expect(probes).toBe(0);
  expect(subjectLens(stall, 1, 0, flat, blocked)).toBeNull();
  expect(probes).toBeGreaterThan(0);
  expect(probes).toBeLessThanOrEqual(6);
});

it('recognises an open stall with a visible counter or awning and rejects an obstructed centre', () => {
  const aim = { x: 0, y: 1.2, z: 0 };
  expect(subjectVisible(stall, aim, () => 'open')).toBe(false);
  expect(subjectVisible(stall, aim, p => p.y > 1 ? 'open' : 'subject')).toBe(true);
  expect(subjectVisible(stall, aim, p => p.y < 1.6 ? 'open' : 'subject')).toBe(true);
  expect(subjectVisible(stall, aim, p => p === aim ? 'blocked' : 'subject')).toBe(false);
  expect(subjectVisible(stall, aim, p => p === aim ? 'subject' : 'blocked')).toBe(true);
});

it('keeps the eaves in frame after orbit controls settle and restores the original position, focus and lens', () => {
  const box = { min: { x: -6, y: 1, z: -12 }, max: { x: -1, y: 4.5, z: -8 } };
  for (const [aspect, heading] of [[16 / 9, 2], [.5, -38], [1, 121]] as const) {
    const cam = new SceneCamera(aspect, document.createElement('div'), {
      requestRender() {}, viewportChanged() {}, template() { throw Error('No pan expected'); },
      viewHeight: () => 720, groundAt: flat,
    });
    try {
      cam.frame({ halfX: 50, halfZ: 40, maxY: 3 });
      cam.beginIntro(false);
      const initial = cam.pose(), fov = cam.camera.fov;
      const lens = subjectLens(box, aspect, heading, flat, () => true)!;
      expect(cam.calibrate(lens)).toBe(true);
      expect(cam.controls.target.distanceTo(lens.pivot!)).toBeLessThan(1e-8);
      expect(cam.restsFramed()).toBe(false);
      expect(cam.keepAboveGround()).toBe(false);
      cam.camera.updateMatrixWorld();
      for (const { x } of [box.min, box.max]) for (const { y } of [box.min, box.max]) for (const { z } of [box.min, box.max]) {
        const p = new THREE.Vector3(x, y, z).project(cam.camera);
        expect(Math.max(Math.abs(p.x), Math.abs(p.y))).toBeLessThanOrEqual(.86 + 1e-8);
        expect(Math.abs(p.z)).toBeLessThan(1);
      }
      const posed = cam.pose();
      expect(cam.calibrate({ ...lens, pivot: { ...box.min, y: NaN } })).toBe(false);
      expect(cam.pose()).toEqual(posed);
      // Ordinary presets still aim at the terrain and share the original restore point.
      expect(cam.calibrate({ fov: 40, pitch: 30, distance: 30 })).toBe(true);
      expect(cam.pose().target.y).toBe(0);
      expect(cam.calibrate(null)).toBe(true);
      expect(cam.camera.fov).toBe(fov);
      expect(cam.controls.target.distanceTo(initial.target)).toBeLessThan(1e-8);
      expect(cam.restsFramed()).toBe(true);
      expect(cam.camera.position.distanceTo(initial.eye)).toBeLessThan(1e-8);
      expect(cam.calibrate(null)).toBe(false);
    } finally {
      cam.dispose();
    }
  }
});

it('remembers the requested tilt when restoring a camera lifted over a bank', () => {
  let ground = 4;
  const cam = new SceneCamera(1.6, document.createElement('div'), {
    requestRender() {}, viewportChanged() {}, template() { throw Error('No pan expected'); },
    viewHeight: () => 720, groundAt: () => ground,
  });
  try {
    cam.frame({ halfX: 50, halfZ: 40, maxY: 4 });
    cam.beginIntro(false);
    cam.applyCameraAngle({ az: 0, el: 12, dist: .1 });
    const want = cam.pose();
    expect(cam.keepAboveGround()).toBe(true);
    const lifted = cam.pose();
    const lens = subjectLens(stall, 1.6, 0, flat, () => true)!;
    expect(cam.calibrate(lens)).toBe(true);
    expect(cam.calibrate(null)).toBe(true);
    expect(cam.camera.position.distanceTo(lifted.eye)).toBeLessThan(1e-8);
    expect(cam.restsFramed()).toBe(false);
    ground = 0;
    expect(cam.keepAboveGround()).toBe(true);
    expect(cam.camera.position.distanceTo(want.eye)).toBeLessThan(1e-8);
  } finally {
    cam.dispose();
  }
});

it('puts the near face at standing height, keeps orbit constraints and restores the original camera', () => {
  const house = { min: { x: 4, y: 1, z: -4 }, max: { x: 9, y: 5.5, z: 1 } };
  for (const aspect of [16 / 9, .6]) {
    const cam = new SceneCamera(aspect, document.createElement('div'), {
      requestRender() {}, viewportChanged() {}, template() { throw Error('No pan expected'); },
      viewHeight: () => 720, groundAt: flat,
    });
    try {
      cam.frame({ halfX: 50, halfZ: 40, maxY: 3 });
      cam.beginIntro(false);
      const before = cam.pose(), fov = cam.camera.fov;
      const lens = frontLens(house, aspect, 0, flat, () => true)!;
      expect(lens.azimuth).toBe(0);
      expect(lens.pitch).toBeLessThan(20);
      expect(lens.distance).toBeGreaterThanOrEqual(closestOrbitDistance(lens.fov, aspect));
      expect(cam.calibrate(lens)).toBe(true);
      expect(cam.keepAboveGround()).toBe(false);
      cam.camera.updateMatrixWorld();
      const centre = new THREE.Vector3(6.5, 2.3, 1).project(cam.camera);
      expect(centre.x).toBeCloseTo(0, 7);
      expect(centre.y).toBeCloseTo(0, 7);
      expect(cam.camera.position.z - house.max.z).toBeGreaterThan(3);
      expect(cam.calibrate(null)).toBe(true);
      expect(cam.camera.fov).toBe(fov);
      expect(cam.controls.target.distanceTo(before.target)).toBeLessThan(1e-8);
      expect(cam.camera.position.distanceTo(before.eye)).toBeLessThan(1e-8);
    } finally {
      cam.dispose();
    }
  }
});

it('looks at the chosen side of a stall and never forces an obstructed front view', () => {
  const lens = frontLens(stall, 1.6, 90, flat, (eye, aim) => {
    expect(eye.x).toBeGreaterThan(stall.max.x + 3);
    expect(aim.y).toBeGreaterThan(0);
    expect(aim.y).toBeLessThan(stall.max.y / 2);
    return true;
  })!;
  expect(lens.azimuth).toBe(90);
  let probes = 0;
  const blocked = () => { probes++; return false; };
  expect(frontLens(stall, 1.6, 0, flat, blocked)).toBeNull();
  expect(probes).toBe(6);
  expect(frontLens(stall, 1.6, 0, () => 6, () => true)).toBeNull();
  expect(frontLens(stall, 0, 0, flat, () => true)).toBeNull();
  expect(frontLens(stall, 1, NaN, flat, () => true)).toBeNull();
  expect(frontLens({ ...stall, max: { ...stall.max, y: .5 } }, 1, 0, flat, () => true)).toBeNull();
});
