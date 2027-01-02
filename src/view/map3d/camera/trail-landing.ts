import { CHARACTER, SCENE_VIEWS } from '../../../core/game/profile';
import type { WorldPoint } from '../../../state/display/view-camera';
import { lensFov } from '../geometry/walk/scene-view-rules';
import type { WalkWorld } from '../geometry/walk/walk';
import type { PhotoLanding } from './photo-landing';

type Ground = Pick<WalkWorld, 'groundAt' | 'floorAt' | 'standFresh' | 'standAt' | 'roofed' | 'drawnBetween'>;
type Point = Pick<WorldPoint, 'x' | 'z'>;
type Paved = (x: number, z: number) => boolean;
const RAD = Math.PI / 180;
const gap = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);

/** The player chose a spot on the ground. Keep it in the lower third of
 * the photo so both the route and the shopfronts ahead remain visible.
 * In water, use a dry bank from which one can step along the shore. */
export function trailLanding(
  hit: WorldPoint, { bearing, lens, aspect }: { bearing: number; lens: number; aspect: number },
  world: Ground, paved: Paved,
): PhotoLanding | null {
  if (![hit.x, hit.y, hit.z, bearing, lens, aspect].every(Number.isFinite) || aspect <= 0 || lens <= 0) return null;
  const ground = world.groundAt(hit.x, hit.z);
  if (!ground) return null;
  const deck = world.floorAt(hit.x, hit.z)?.deck;
  const bank = ground.wet && !deck;
  // A blocked endpoint would invalidate every path. Avoid trying the
  // whole search when the crosshair is inside a house or trunk.
  if (!bank && !deck && !world.standFresh(hit.x, hit.z)) return null;
  const road = !bank && !deck && paved(hit.x, hit.z);
  const target = { ...hit };
  if (deck) {
    // A rail under the crosshair is a request to walk along the crossing.
    if (deck.alongX) target.z = deck.z0;
    else target.x = deck.x0;
    target.y = world.floorAt(target.x, target.z)?.y ?? hit.y;
  }
  const fov = lensFov(lens);
  const ideal = Math.min(6, Math.max(3, SCENE_VIEWS.photo.eye / Math.tan(.52 * fov * RAD)));
  const spread = Math.min(.55, aspect * Math.tan(RAD * fov / 2));
  const candidates: Array<{ x: number; z: number; yaw: number; cost: number }> = [];
  const angles = deck ? (deck.alongX ? [Math.PI / 2, -Math.PI / 2] : [0, Math.PI])
    : [0, -12, 12, -24, 24, -40, 40, -60, 60, -75, 75, -90, 90, ...(bank ? [-120, 120, -150, 150, 180] : [])]
      .map(turn => bearing + RAD * turn);
  for (const yaw of angles) {
    const sx = Math.sin(yaw), sz = Math.cos(yaw);
    const turn = Math.abs(Math.atan2(Math.sin(bearing - yaw), Math.cos(bearing - yaw)));
    for (const run of [ideal, ideal * .78, ideal * 1.23, 2.55, ...(deck ? [1.8] : bank ? [6.75] : [])]) {
      const x = target.x + sx * run, z = target.z + sz * run;
      const land = world.groundAt(x, z);
      if (!land || (land.wet && (bank || !world.floorAt(x, z)?.deck))) continue;
      let cost = turn + Math.abs(run - ideal) * .36;
      if (deck && world.floorAt(x, z)?.deck !== deck) cost += 1.35;
      if (road) {
        // Read the saved road cells solely to favour following the route.
        for (const t of [.25, .5, .75, 1]) if (!paved(target.x + sx * run * t, target.z + sz * run * t)) cost += .6;
      }
      candidates.push({ x, z, yaw, cost });
    }
  }
  candidates.sort((a, b) => a.cost - b.cost);
  // Bound the number of body sweeps even in a very crowded market.
  let sweeps = 0;
  for (const { x, z, yaw } of candidates) {
    const floor = world.standFresh(x, z);
    if (!floor || (bank && floor.deck)) continue;
    const at = { x, y: floor.y, z }, eye = floor.y + SCENE_VIEWS.photo.eye;
    if (world.roofed(x, z, eye - .2)) continue;
    const run = gap(at, target), down = Math.atan2(eye - target.y, run) / RAD;
    const pitch = Math.max(-SCENE_VIEWS.photo.tilt, Math.min(SCENE_VIEWS.photo.tilt, down - fov * (bank ? .18 : .32)));
    if (Math.abs(down - pitch) > .44 * fov) continue;
    const sx = Math.sin(yaw), sz = Math.cos(yaw);
    if (!visible(world, at, target, { pitch, spread, sx, sz })) continue;
    if (++sweeps > 16) break;
    if (bank) {
      // At a water's edge a first step may only be possible sideways.
      if (!passage(world, at, sx, sz, .6) && !passage(world, at, sz, -sx, .6)
        && !passage(world, at, -sz, sx, .6)) continue;
    } else if (!passage(world, at, sx, sz, run)) continue;
    return { at, yaw, pitch };
  }
  return null;
}

/** No hop, gap or rail on the line the player intends to follow. */
function passage(world: Ground, from: WorldPoint, sx: number, sz: number, run: number): boolean {
  let y = from.y;
  const steps = Math.ceil(run / .2);
  for (let i = 1; i <= steps; i++) {
    const r = run * i / steps;
    const floor = world.standAt(from.x - sx * r, from.z - sz * r, y);
    if (!floor || Math.abs(floor.y - y) > CHARACTER.step) return false;
    if (!floor.deck && world.groundAt(from.x - sx * r, from.z - sz * r)?.wet) return false;
    y = floor.y;
  }
  return true;
}

/** Check the line to the chosen surface as well as the centre of the lens.
 * Test the shoulders at eye level within the nearest two cells. */
function visible(
  world: Ground, at: WorldPoint, to: WorldPoint,
  { pitch, spread, sx, sz }: { pitch: number; spread: number; sx: number; sz: number },
): boolean {
  const eye = at.y + SCENE_VIEWS.photo.eye, run = gap(at, to), slope = Math.tan(RAD * pitch);
  for (let r = 0; r < run - .05; r += .2) {
    const x = at.x - sx * r, z = at.z - sz * r;
    const near = eye + (to.y + .1 - eye) * r / run;
    const y = eye - slope * r;
    const g = world.groundAt(x, z);
    const low = Math.min(near, y), high = Math.max(near, y);
    if (!g || g.h >= low || world.drawnBetween(x, z, low, high + .14)) return false;
    if (r > 2) continue;
    for (const side of [-1, 1]) {
      const offset = side * (.12 + r * spread * .58);
      const px = x + sz * offset, pz = z - sx * offset;
      const ground = world.groundAt(px, pz);
      if (!ground || ground.h > y - .18 || world.drawnBetween(px, pz, y - .2, y + .2)) return false;
    }
  }
  return true;
}
