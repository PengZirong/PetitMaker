import * as THREE from 'three';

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

const envelopes = new WeakMap<THREE.BufferGeometry, readonly THREE.Box3[]>();

/** Hierarchy-free support boxes for the colour pass, built alongside the sphere. */
export function treeEnvelope(geometry: THREE.BufferGeometry) {
  treeBounds(geometry);
  return envelopes.get(geometry);
}

export function treeBounds(geometry: THREE.BufferGeometry): THREE.Sphere {
  const cached = windBounds.get(geometry);
  if (cached) return cached;
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const bounds = geometry.boundingSphere!.clone();
  const flex = geometry.getAttribute('aFlex'), paint = geometry.getAttribute('aLeafPaint');
  // Upper bounds for the two displacements in foliageMaterial at full wind.
  const gust = 1.33 * Math.hypot(.80, .31), flutter = Math.hypot(.065, .166);
  const pos = geometry.getAttribute('position');
  const cells = pos?.count === flex.count ? Array.from({length:12}, () => new THREE.Box3()) : [];
  const center = bounds.center, band = bounds.radius * .3;
  const point = new THREE.Vector3();
  let drift = 0;
  for (let i = 0; i < flex.count; i++) {
    const margin = Math.max(0, flex.getX(i)) * (gust + Math.max(0, paint.getZ(i)) * flutter);
    drift = Math.max(drift, margin);
    if (!cells.length) continue;
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const tier = y < center.y - band ? 0 : y > center.y + band ? 2 : 1;
    const box = cells[tier * 4 + Number(x > center.x) * 2 + Number(z > center.z)]!;
    box.expandByPoint(point.set(x - margin, y, z - margin));
    box.expandByPoint(point.set(x + margin, y, z + margin));
  }
  if (cells.length && flex.count) envelopes.set(geometry, cells.filter(b => !b.isEmpty()).map(b => b.expandByScalar(.002)));
  bounds.radius += drift + .002;
  windBounds.set(geometry, bounds);
  return bounds;
}
