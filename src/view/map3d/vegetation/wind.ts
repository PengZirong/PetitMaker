import type * as THREE from 'three';

/** Use one prevailing wind for the whole grove, including rotated
 * meadow patches and flowers. Undo the instance yaw only. Preserving
 * length keeps each displacement within its original local bounds.
 * A temporarily hidden instance may have zero scale. */
export const windBasis = /* glsl */ `
  vec2 across = instanceMatrix[0].xz;
  across *= inversesqrt(max(dot(across, across), 1e-8));
  mat2 windToLocal = mat2(across.x,-across.y,across.y,across.x);
`;

const windBounds = new WeakMap<THREE.BufferGeometry, THREE.Sphere>();

export function treeBounds(geometry: THREE.BufferGeometry): THREE.Sphere {
  const cached = windBounds.get(geometry);
  if (cached) return cached;
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const bounds = geometry.boundingSphere!.clone();
  const flex = geometry.getAttribute('aFlex'), paint = geometry.getAttribute('aLeafPaint');
  // Upper bounds for the two displacements in foliageMaterial at full wind.
  const gust = 1.33 * Math.hypot(.80, .31), flutter = Math.hypot(.065, .166);
  let drift = 0;
  for (let i = 0; i < flex.count; i++) {
    drift = Math.max(drift, flex.getX(i) * (gust + Math.max(0, paint.getZ(i)) * flutter));
  }
  bounds.radius += drift + .002;
  windBounds.set(geometry, bounds);
  return bounds;
}
