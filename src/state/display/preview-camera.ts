import type { WorldPoint } from './view-camera';
export { default as districtLenses } from './district-lenses.json';
import lenses from './scene-lenses.json';

export interface PreviewCamera {
  fov: number;
  pitch: number;
  distance: number;
  azimuth?: number;
  /** An explicit orbit point for subject framing. Normal presets keep the ground under the focus. */
  pivot?: WorldPoint;
}

/** Pinhole calibration for a level square of known side in cells. The lens points at
 * its centre, near and far edges horizontal. Pixel measurements use the uncropped frame. */
export function fitSquare(side: number, near: number, far: number, rise: number, height: number): PreviewCamera | null {
  if (![side, near, far, rise, height].every(v => Number.isFinite(v) && v > 0) || near <= far || rise > height) return null;
  // Projected row widths are focal * side / (distance +/- half depth).
  const sine = 2 * rise / (near + far);
  if (sine >= 1) return null;
  const pitch = Math.asin(sine);
  const distance = .5 * side * Math.cos(pitch) * (near + far) / (near - far);
  const focal = 2 * distance * near * far / (side * (near + far));
  const fov = 2 * Math.atan(height / (2 * focal)) * 180 / Math.PI;
  const degrees = pitch * 180 / Math.PI;
  if (!Number.isFinite(distance) || fov < 16 || fov > 80 || degrees < 4 || degrees > 64) return null;
  return { fov, pitch: degrees, distance };
}

// Fitted from the public courtyard composition (docs/rendering/visual-reference.md).
// Absolute scale is unconstrained. Keep the user's heading and frame a local garden.
export const courtyardLens: PreviewCamera = { fov: 40.34, pitch: 27.31, distance: 21 };

// P1 canal vanishing-line estimate. The distance is a framing choice, not
// inferred world scale. Keep the editor heading as for the courtyard lens.
export const riverLens: PreviewCamera = { fov: 29, pitch: 42, distance: 25 };

// Same ground-centred compositions as the four comparison tracks. Headings
// are relative to map north. The distance is an editorial framing choice.
export const sceneLenses = {
  river: lenses.A, courtyard: lenses.B, forest: lenses.C, coast: lenses.D,
} as const;

// Pivots stay on the user's map. The field tests supply their own target.
export const detailLenses = {
  woodland: lenses.woodland, orchardRow: lenses.orchardRow,
  house: lenses.house, shore: lenses.shore, pier: lenses.pier, surf: lenses.surf,
  approach: lenses.approach, entry: lenses.entry, inlet: lenses.inlet, ramp: lenses.ramp,
} as const;
