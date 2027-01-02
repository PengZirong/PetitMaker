import { SCENE_VIEWS } from '../../../core/game/profile';
import type { PreviewCamera } from '../../../state/display/preview-camera';
import type { WorldPoint } from '../../../state/display/view-camera';
import { lensFov, towardCamera } from '../geometry/walk/scene-view-rules';
import { closestOrbitDistance } from './camera-pose';
import { GROUND_LIFT, liftOrbit } from './ground-lift';

type Box = { min: WorldPoint; max: WorldPoint };
const RAD = Math.PI / 180;

/** Keep low spans and horizontal surfaces in their existing overhead composition. */
function uprightSubject({ min, max }: Box): boolean {
  const h = max.y - min.y;
  return h >= 1 && h * 2 >= Math.max(max.x - min.x, max.z - min.z);
}

/** A close look at the entrance, not the full silhouette. Aim at standing height
 * on the near face of the drawn bounds. Continue the same ray through the
 * subject to check visibility, then on to its base plane for normal orbit. */
export function frontLens(
  box: Box, aspect: number, azimuth: number,
  height: (x: number, z: number) => number,
  clear: (eye: WorldPoint, aim: WorldPoint) => boolean,
): PreviewCamera | null {
  const { min, max } = box;
  const h = max.y - min.y, width = max.x - min.x, depth = max.z - min.z;
  if (![h, width, depth, aspect, azimuth].every(Number.isFinite)
    || !uprightSubject(box) || width <= 0 || depth <= 0 || aspect <= 0) return null;
  const fov = lensFov(.8), distance = closestOrbitDistance(fov, aspect) + .001;
  if (!Number.isFinite(distance)) return null;
  const x = min.x + width / 2, z = min.z + depth / 2;
  const level = Math.min(SCENE_VIEWS.play.aim, h / 2);
  for (const rise of [GROUND_LIFT + .1, SCENE_VIEWS.play.rest.up]) {
    const tilt = Math.asin(rise / distance);
    if (!(tilt >= 3 * RAD && tilt <= 40 * RAD)) continue;
    for (const turn of [0, -12, 12]) {
      const bearing = azimuth + turn, theta = bearing * RAD;
      const s = Math.sin(theta), c = Math.cos(theta);
      // Horizontal run from the model centre to the first box face on this
      // bearing. A zero component leaves the parallel pair of planes out.
      const run = Math.min(width / Math.abs(s), depth / Math.abs(c)) / 2;
      const aim = { x, y: min.y + level - run * Math.tan(tilt), z };
      if (aim.y <= min.y) continue;
      const arm = (rise - level) / Math.tan(tilt) + run;
      // Keep even the nearest corner outside the free camera fade radius.
      if (arm - (width * Math.abs(s) + depth * Math.abs(c)) / 2 < 3.05) continue;
      const eye = { x: x + arm * s, y: min.y + rise, z: z + arm * c };
      const tail = arm - distance * Math.cos(tilt);
      const pivot = { x: x + tail * s, y: min.y, z: z + tail * c };
      const want = { radius: distance, theta, phi: Math.PI / 2 - tilt };
      if (liftOrbit(pivot, want, height, { minPolar: 0, maxRadius: distance }).phi !== want.phi) continue;
      if (clear(eye, aim)) return { pivot, distance, pitch: tilt / RAD, fov, azimuth: bearing };
    }
  }
  return null;
}

/** Frame an upright object from the current side. The optical axis crosses the upper half
 * of the subject and continues behind it to its base plane. No zoom or terrain override.
 * Retain a margin on all four sides for the complete, transformed model, including eaves. */
export function subjectLens(
  box: Box, aspect: number, azimuth: number,
  height: (x: number, z: number) => number,
  clear: (eye: WorldPoint, aim: WorldPoint) => boolean,
): PreviewCamera | null {
  const { min, max } = box;
  const h = max.y - min.y, width = max.x - min.x, depth = max.z - min.z;
  if (![h, width, depth, aspect, azimuth].every(Number.isFinite)
    || !uprightSubject(box) || width <= 0 || depth <= 0 || aspect <= 0) return null;
  const fov = lensFov(1);
  const first = closestOrbitDistance(fov, aspect) + .001;
  if (!Number.isFinite(first)) return null;
  const x = min.x + width / 2, z = min.z + depth / 2;
  const theta = azimuth * RAD;
  const frame = { s: Math.sin(theta), c: Math.cos(theta), tan: Math.tan(fov * RAD / 2), aspect };
  const radius = Math.hypot(h, width, depth) / 2;
  // Prefer a low viewpoint, but allow extra height near a bank. Keep the chosen bearing.
  let probes = 0, checks = 0;
  for (let step = 0; step <= 48; step++) {
    const distance = first + .5 * step;
    for (const extra of [0, .6, 1.2, 2]) {
      const rise = Math.max(GROUND_LIFT + .08, h * .92) + extra;
      const pitch = Math.asin(rise / distance) / RAD;
      if (!(pitch >= 3 && pitch <= 40)) continue;
      const dir = towardCamera(theta, pitch);
      for (const fraction of [.62, .56, .5]) {
        const aim = { x, y: min.y + fraction * h, z };
        const tail = fraction * h / dir.y;
        const pivot = { x: x - dir.x * tail, y: min.y, z: z - dir.z * tail };
        const eye = { x: pivot.x + dir.x * distance, y: min.y + rise, z: pivot.z + dir.z * distance };
        // Retain the free view's three-cell fade margin around the subject.
        if (Math.hypot(x - eye.x, min.y + h / 2 - eye.y, z - eye.z) < radius + 3.05) continue;
        if (!fits(box, eye, pitch * RAD, frame)) continue;
        const want = { radius: distance, theta, phi: Math.PI / 2 - pitch * RAD };
        if (++checks > 24) return null;
        if (liftOrbit(pivot, want, height, { minPolar: 0, maxRadius: distance }).phi !== want.phi) continue;
        if (++probes > 6) return null;
        if (clear(eye, aim)) return { pivot, distance, pitch, fov, azimuth };
      }
    }
  }
  return null;
}

function fits(
  { min, max }: Box, eye: WorldPoint, pitch: number,
  { s, c, tan, aspect }: { s: number; c: number; tan: number; aspect: number },
): boolean {
  const up = Math.sin(pitch), across = Math.cos(pitch);
  for (const x of [min.x, max.x]) for (const z of [min.z, max.z]) {
    const dx = x - eye.x, dz = z - eye.z;
    const line = dx * s + dz * c, side = dx * c - dz * s;
    for (const y of [min.y, max.y]) {
      const dy = y - eye.y;
      const room = -(line * across + dy * up) * tan * .86;
      if (Math.abs(side) > room * aspect || Math.abs(dy * across - line * up) > room) return false;
    }
  }
  return true;
}

/** A clear ray through a window alone cannot prove that the object is visible. When the
 * centre is open, require a hit on the model itself at counter or roof height. */
export function subjectVisible(
  { min, max }: Box, aim: WorldPoint,
  trace: (point: WorldPoint) => 'blocked' | 'subject' | 'open',
): boolean {
  const centre = trace(aim);
  if (centre !== 'open') return centre === 'subject';
  return [.25, .82].some(level => trace({ ...aim, y: min.y + level * (max.y - min.y) }) === 'subject');
}
