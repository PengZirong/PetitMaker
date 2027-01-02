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

export interface TreeEnvelope {
  boxes: readonly THREE.Box3[];
  reaches(u: number, v: number, w: number, offset: number): boolean;
}

const windBounds = new WeakMap<THREE.BufferGeometry, { sphere: THREE.Sphere; unchanged: () => boolean }>();
const envelopes = new WeakMap<THREE.BufferGeometry, TreeEnvelope>();

function unchanged(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): () => boolean {
  const buffer = a instanceof THREE.BufferAttribute ? a : a.data;
  const { array, version } = buffer;
  return () => buffer.array === array && buffer.version === version;
}

/** Coarse sectors and the swept points for the colour pass only. */
export function treeEnvelope(geometry: THREE.BufferGeometry) {
  treeBounds(geometry);
  return envelopes.get(geometry);
}

export function treeBounds(geometry: THREE.BufferGeometry): THREE.Sphere {
  const cached = windBounds.get(geometry);
  if (cached?.unchanged()) return cached.sphere;
  if (cached) envelopes.delete(geometry);
  if (cached || !geometry.boundingSphere) geometry.computeBoundingSphere();
  const bounds = geometry.boundingSphere!.clone();
  const flex = geometry.getAttribute('aFlex'), paint = geometry.getAttribute('aLeafPaint');
  // Upper bounds for the two displacements in foliageMaterial at full wind.
  const gust = 1.33 * Math.hypot(.80, .31), flutter = Math.hypot(.065, .166);
  const pos = geometry.getAttribute('position');
  const cells = pos?.count === flex.count ? Array.from({length:12}, () => new THREE.Box3()) : [];
  const center = bounds.center, band = bounds.radius * .3;
  const point = new THREE.Vector3();
  const sweep = new Float64Array(cells.length ? flex.count : 0);
  let drift = 0;
  for (let i = 0; i < flex.count; i++) {
    const margin = Math.max(0, flex.getX(i)) * (gust + Math.max(0, paint.getZ(i)) * flutter);
    drift = Math.max(drift, margin);
    if (!cells.length) continue;
    sweep[i] = margin;
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const tier = y < center.y - band ? 0 : y > center.y + band ? 2 : 1;
    const box = cells[tier * 4 + Number(x > center.x) * 2 + Number(z > center.z)]!;
    box.expandByPoint(point.set(x - margin, y, z - margin));
    box.expandByPoint(point.set(x + margin, y, z + margin));
  }
  if (cells.length && flex.count) envelopes.set(geometry, {
    boxes: cells.filter(b => !b.isEmpty()).map(b => b.expandByScalar(.002)),
    reaches(u, v, w, offset) {
      // Keep the same horizontal wind square as the sector boxes, but
      // do not combine extrema belonging to different vertices. Include
      // the box pad in local space and the lens allowance in world units.
      const across = Math.abs(u) + Math.abs(w);
      const padded = offset + .01 + .002 * (across + Math.abs(v));
      for (let i = 0; i < sweep.length; i++) {
        const d = padded + u*pos.getX(i) + v*pos.getY(i) + w*pos.getZ(i) + across*sweep[i]!;
        if (!(d < 0)) return true;
      }
      return false;
    },
  });
  bounds.radius += drift + .002;
  if (!pos) return bounds;
  const samePos = unchanged(pos), sameFlex = unchanged(flex), samePaint = unchanged(paint);
  windBounds.set(geometry, {
    sphere: bounds,
    unchanged: () => geometry.getAttribute('position') === pos && geometry.getAttribute('aFlex') === flex &&
      geometry.getAttribute('aLeafPaint') === paint && samePos() && sameFlex() && samePaint(),
  });
  return bounds;
}
