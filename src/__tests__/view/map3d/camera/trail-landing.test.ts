import { expect, it } from 'vitest';
import { trailLanding } from '../../../../view/map3d/camera/trail-landing';
import { WalkWorld } from '../../../../view/map3d/geometry/walk/walk';
import { WalkShapes } from '../../../../view/map3d/geometry/walk/walk-shapes';
import { deckOf } from '../../../../view/map3d/geometry/walk/walk-deck';
import { lensFov } from '../../../../view/map3d/geometry/walk/scene-view-rules';
import { SCENE_VIEWS } from '../../../../core/game/profile';

const aim = { x: 0, z: 0, y: 0 };
const view = { bearing: 0, aspect: 16 / 9, lens: 1 };
const noRoad = () => false;
const dry = () => ({ y: 0, drawn: false, deck: null });
const flat = {
  groundAt: () => ({ wet: false, sea: false, h: 0 }),
  drawnBetween: () => false,
  roofed: () => false,
  floorAt: dry, standFresh: dry, standAt: dry,
};

it('keeps the requested patch of ground in frame across photo zoom settings, with a bounded approach', () => {
  const ranges = [.5, 1, 2].map(lens => {
    const v = { ...view, lens, aspect: .55 };
    const plan = trailLanding(aim, v, flat, noRoad)!;
    expect(plan).toEqual(trailLanding(aim, v, flat, noRoad));
    expect(plan.yaw).toBe(0);
    expect(plan.at.y).toBe(0);
    const down = Math.atan2(SCENE_VIEWS.photo.eye, plan.at.z) * 180 / Math.PI;
    expect((down - plan.pitch) / lensFov(lens)).toBeCloseTo(.32);
    expect(plan.at.z).toBeLessThanOrEqual(6);
    return plan.at.z;
  });
  expect(ranges[0]!).toBeLessThan(ranges[1]!);
  expect(ranges[1]!).toBeLessThan(ranges[2]!);
});

it('follows the saved path through open grass even if the initial bearing crosses it', () => {
  const plan = trailLanding(aim, view, flat, (_x, z) => Math.abs(z) < .48)!;
  expect(Math.abs(plan.yaw)).toBeCloseTo(Math.PI / 2);
  expect(plan.at.z).toBeCloseTo(0);
});

it('finds a gap between trees and rejects an approach separated by a fence or abrupt step', () => {
  const tree = { ...flat, drawnBetween: (x: number, z: number) => Math.abs(x) < .3 && z > .8 && z < 1.3 };
  expect(Math.abs(trailLanding(aim, view, tree, noRoad)!.yaw)).toBeGreaterThan(.2);
  for (const barrier of [null, { ...dry(), y: 1 }]) {
    const fence = { ...flat, standAt: (x: number, z: number) => Math.hypot(x, z) < .5 ? barrier : dry() };
    expect(trailLanding(aim, view, fence, noRoad)).toBeNull();
  }
});

it('uses the middle of the actual deck, choosing the nearer aligned heading over a sideways entry', () => {
  const deck = deckOf({ minX: -6, maxX: 6, minZ: -1, maxZ: 1, alongX: true }, () => [1], () => 1);
  const deckFloor = (x: number, z: number) => Math.abs(x) < 6 && Math.abs(z) < 1 ? { deck, drawn: true, y: 1 } : null;
  const bridge = { ...flat, floorAt: deckFloor, standAt: deckFloor, standFresh: deckFloor,
    groundAt: () => ({ wet: true, sea: false, h: 0 }) };
  const plan = trailLanding({ ...aim, z: .85 }, { ...view, bearing: .15 }, bridge, noRoad)!;
  expect(plan.at.z).toBeCloseTo(0);
  expect(plan.at.y).toBe(1);
  expect(plan.yaw).toBeCloseTo(Math.PI / 2);
});

it('looks back at water from dry land, including a vertical water face below its upper pool', () => {
  const shore = (_x: number, z: number) => z > 2 ? dry() : null;
  const bank = { ...flat, standAt: shore, standFresh: shore, floorAt: shore,
    groundAt: (_x: number, z: number) => ({ wet: z <= 2, sea: false, h: z <= 0 ? 2 : 0 }) };
  const plan = trailLanding({ ...aim, y: 1.2 }, view, bank, noRoad)!;
  expect(plan.at.z).toBeGreaterThan(2);
  expect(plan.yaw).toBe(0);
  expect(plan.pitch).toBeLessThan(0);
  const water = { ...bank, groundAt: () => ({ wet: true, sea: true, h: 0 }), floorAt: () => null };
  expect(trailLanding(aim, view, water, noRoad)).toBeNull();
});

it('declines off-map, blocked, roofed and malformed requests without a remote fallback', () => {
  for (const map of [{ ...flat, groundAt: () => null }, { ...flat, roofed: () => true },
    { ...flat, drawnBetween: () => true }, { ...flat, standFresh: () => null }]) {
    expect(trailLanding(aim, view, map, noRoad)).toBeNull();
  }
  expect(trailLanding(aim, { ...view, lens: NaN }, flat, noRoad)).toBeNull();
  expect(trailLanding(aim, { ...view, aspect: 0 }, flat, noRoad)).toBeNull();
});

it('walks to the middle of a real deck with collision checks and never jumps the water to do so', () => {
  const empty = new WalkShapes([]);
  const groundAt = (x: number) => ({ h: Math.abs(x) < 3 ? -.2 : 0, wet: Math.abs(x) < 3, sea: false });
  const deck = deckOf({ minX: -3, maxX: 3, minZ: -.65, maxZ: .65, alongX: true }, () => [], () => 0);
  const world = new WalkWorld(groundAt, empty, empty, [deck]);
  const plan = trailLanding({ ...aim, z: .6 }, view, world, noRoad)!;
  expect(world.onDeck(plan.at.x, plan.at.z, plan.at.y)).toBe(true);
  const step = world.walk(plan.at, -Math.sin(plan.yaw), -Math.cos(plan.yaw), Math.abs(plan.at.x));
  expect(step.jump).toBeNull();
  expect(step.at.x).toBeCloseTo(0);
  expect(step.at.z).toBeCloseTo(0);
});

it('requires a walkable first step even on a tiny island with perfect visibility', () => {
  const tiny = (x: number, z: number) => Math.abs(x) < .15 && Math.abs(z - 4.35) < .15;
  const stand = (x: number, z: number) => tiny(x, z) ? dry() : null;
  const island = { ...flat, standAt: stand, standFresh: stand, floorAt: stand,
    groundAt: (x: number, z: number) => ({ h: 0, wet: !tiny(x, z), sea: false }) };
  expect(trailLanding(aim, view, island, noRoad)).toBeNull();
});
