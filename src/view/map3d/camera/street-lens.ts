import { SCENE_VIEWS } from '../../../core/game/profile';
import type { PreviewCamera } from '../../../state/display/preview-camera';
import type { WorldPoint } from '../../../state/display/view-camera';
import { lensFov, playOrbit, towardCamera } from '../geometry/walk/scene-view-rules';
import type { WalkWorld } from '../geometry/walk/walk';
import { closestOrbitDistance } from './camera-pose';
import { liftOrbit } from './ground-lift';

const DEG = Math.PI / 180;
type Height = (x: number, z: number) => number;
type Obstacles = Pick<WalkWorld, 'drawnBetween' | 'roofed'>;

/** On demand only. Extend Play's resting sightline to the ground so free orbit keeps its
 * pivot and minimum seven-cell span. Start with the current bearing. Never move the subject,
 * alter fade distances or change the walking views to clear a foreground obstruction. */
export function streetLens(
  { eye, target }: { eye: WorldPoint; target: WorldPoint },
  aspect: number, height: Height, world: Obstacles,
): PreviewCamera | null {
  const { x, z } = target;
  const az = Math.atan2(eye.x - x, eye.z - z) / DEG;
  if (!Number.isFinite(az) || !Number.isFinite(aspect) || aspect <= 0) return null;
  const pivot = { x, y: height(x, z), z };
  const fov = lensFov(1), rest = playOrbit(0).pitch;
  const distance = Math.max(SCENE_VIEWS.play.rest.up / Math.sin(rest * DEG), closestOrbitDistance(fov, aspect) + .001);
  if (!Number.isFinite(distance)) return null;
  let best: PreviewCamera | null = null, cost = Infinity;
  for (const rise of [0, 7, 14]) {
    const pitch = rest + rise;
    for (const turn of [0, -12, 12, -24, 24]) {
      const change = rise + Math.abs(turn) / 2;
      if (change >= cost) continue;
      const azimuth = az + turn, theta = azimuth * DEG;
      const want = { radius: distance, phi: Math.PI / 2 - pitch * DEG, theta };
      // Reject a pose that would immediately be changed by the free camera's terrain guard.
      if (liftOrbit(pivot, want, height, { minPolar: 0, maxRadius: distance }).phi !== want.phi) continue;
      const dir = towardCamera(theta, pitch);
      const risk = foreground(pivot, dir, distance, height, world);
      if (risk + change < cost) {
        cost = risk + change;
        best = { fov, pitch, distance, azimuth };
      }
    }
  }
  return best;
}

/** Allow three cells around the pivot for the subject itself. Reject an obstructed centre or an eye under
 * a roof. Prefer clear shoulders in the near three cells where free-view objects fade.
 * Sample the drawn shapes, including crossings, rather than a whole tree's footprint. */
function foreground(p: WorldPoint, dir: WorldPoint, distance: number, height: Height, world: Obstacles): number {
  const endX = p.x + distance * dir.x, endZ = p.z + distance * dir.z;
  if (world.roofed(endX, endZ, p.y + distance * dir.y - .2)) return Infinity;
  let risk = 0;
  for (let near = 0; near < distance - 3; near += .2) {
    const along = distance - near;
    const x = p.x + along * dir.x, y = p.y + along * dir.y, z = p.z + along * dir.z;
    if (height(x, z) >= y - .08 || world.drawnBetween(x, z, y - .12, y + .12)) return Infinity;
    if (near <= 3 && !risk) {
      for (const side of [-1, 1]) {
        if (world.drawnBetween(x + side * dir.z, z - side * dir.x, y - .8, y + .8)) risk = 20;
      }
    }
  }
  return risk;
}
