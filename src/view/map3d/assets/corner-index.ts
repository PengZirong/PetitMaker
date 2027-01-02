import * as THREE from 'three';

/** The model builder expands triangles for per-face colour and depth
 * ranking. Adjacent roof panels and bevels still share many identical
 * corners. Reuse those vertex shader results without changing attribute
 * offsets, triangle order, the pick mesh, or any individual float. */
export function indexCorners(geo: THREE.BufferGeometry): number {
  const pos = geo.getAttribute('position');
  if (!pos || geo.index || pos.count > 65535 || geo.morphAttributes.position) return 0;
  const streams = Object.values(geo.attributes);
  if (streams.some(a => !(a instanceof THREE.BufferAttribute) || a.count !== pos.count)) return 0;
  const index = new Uint16Array(pos.count);
  let shared = 0;
  for (let i = 0; i < pos.count; i++) {
    index[i] = i;
    // Search only the small post-transform cache. Compare positions
    // first, then all components (including UV, normal and fade group).
    previous: for (let j = i - 1; j >= 0 && j >= i - 16; j--) {
      if (pos.getX(i) !== pos.getX(j) || pos.getY(i) !== pos.getY(j) || pos.getZ(i) !== pos.getZ(j)) continue;
      for (const a of streams) {
        for (let k = 0; k < a.itemSize; k++) {
          if (!Object.is(a.array[i*a.itemSize+k], a.array[j*a.itemSize+k])) continue previous;
        }
      }
      index[i] = index[j]!;
      shared++;
      break;
    }
  }
  if (shared < pos.count / 8) return 0;
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  return shared;
}
