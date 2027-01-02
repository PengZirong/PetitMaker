import { SCENE_VIEWS } from '../../../core/game/profile';
import type { WorldPoint } from '../../../state/display/view-camera';
import { lensFov } from '../geometry/walk/scene-view-rules';
import type { WalkWorld } from '../geometry/walk/walk';

type Ground = Pick<WalkWorld, 'standFresh' | 'drawnBetween' | 'groundAt' | 'roofed'>;
type Bounds = { min: WorldPoint; max: WorldPoint };
const RAD = Math.PI / 180;

/** Yaw in radians and pitch in degrees, as used by SceneViews. */
export interface PhotoLanding { at: WorldPoint; yaw: number; pitch: number }

/** Position the walking camera on the chosen side, with the face of the model
 * at eye level. Keep the user's photo zoom, and seek a dry, accessible landing
 * before testing the selected model's exact silhouette. Only runs on request. */
export function photoLanding(
  { min, max }: Bounds, { aspect, lens, azimuth }: { aspect: number; lens: number; azimuth: number },
  world: Ground, visible: (eye: WorldPoint, aim: WorldPoint) => boolean,
): PhotoLanding | null {
  const w = max.x - min.x, h = max.y - min.y, d = max.z - min.z;
  if (![w, h, d, aspect, lens, azimuth].every(Number.isFinite)
    || aspect <= 0 || lens <= 0 || w <= 0 || d <= 0 || h < 1 || h * 2 < Math.max(w, d)) return null;
  const x = min.x + w / 2, z = min.z + d / 2;
  const tan = Math.tan(lensFov(lens) * RAD / 2);
  // Fit the lower storey or counter. This is a walk up to the facade,
  // not a request to fit the roof or a wide plaza into the frame.
  const span = Math.max(3.1, Math.min(3.8, h), Math.min(w, d, 2) / aspect);
  const ideal = Math.min(10, span / (2 * tan));
  for (const turn of [0, -10, 10, -20, 20, -30, 30]) {
    const yaw = (azimuth + turn) * RAD, s = Math.sin(yaw), c = Math.cos(yaw);
    const edge = Math.min(w / Math.abs(s), d / Math.abs(c)) / 2;
    for (const scale of [1, .78, 1.22, .57]) {
      const gap = Math.max(2.6, ideal * scale);
      const px = x + s * (edge + gap), pz = z + c * (edge + gap);
      const floor = world.standFresh(px, pz);
      if (!floor) continue;
      const eye = { x: px, y: floor.y + SCENE_VIEWS.photo.eye, z: pz };
      // Give a tall facade a little headroom. Looking up a terrace
      // already opens the sky above it, so fade this bias with level change.
      const rise = Math.max(0, Math.min(.35 - .45 * Math.abs(floor.y - min.y), (h - 3.2) * .73));
      const face = min.y + Math.min(h / 2, SCENE_VIEWS.photo.eye + rise);
      const slope = (eye.y - face) / gap;
      const pitch = Math.atan(slope) / RAD;
      if (Math.abs(pitch) > SCENE_VIEWS.photo.tilt || world.roofed(px, pz, eye.y - .2)) continue;
      // Sample a widening corridor close to the lens. A clear centre alone
      // can leave most of the foreground filled with a nearby trunk.
      if (!openApproach(world, eye, { s, c, slope, spread: Math.min(.55, tan * aspect) })) continue;
      if (visible(eye, { x, y: face - edge * slope, z })) return { at: { x: px, y: floor.y, z: pz }, yaw, pitch };
    }
  }
  return null;
}

function openApproach(
  world: Ground, eye: WorldPoint, { s, c, slope, spread }: { s: number; c: number; slope: number; spread: number },
): boolean {
  for (let i = 0; i <= 10; i++) {
    const run = i * .2, y = eye.y - run * slope;
    for (const side of [0, -1, 1]) {
      const shift = side * (.12 + run * spread * .72);
      const x = eye.x - s * run + c * shift, z = eye.z - c * run - s * shift;
      const ground = world.groundAt(x, z);
      if (!ground || ground.h > y - .2 || world.drawnBetween(x, z, y - .32, y + .42)) return false;
    }
  }
  return true;
}
