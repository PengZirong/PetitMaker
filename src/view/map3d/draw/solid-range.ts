import * as THREE from 'three';
import type { ProximityFade } from './proximity-fade';

// Bound *every* fade group, including offset doors and roof panels, about
// the model origin. Use live matrices, since dragging, growing and hiding
// instances do not necessarily update the saved placements.
const reach = new WeakMap<THREE.BufferGeometry, number>();
const matrix = new THREE.Matrix4(), center = new THREE.Vector3();

export function outsideFade(mesh: THREE.InstancedMesh, geometry: THREE.BufferGeometry,
  fade: ProximityFade, eye?: THREE.Vector3): boolean {
  if (!eye || fade.uniforms.uFadeMode.value !== 0) return false;
  let radius = reach.get(geometry);
  if (radius === undefined) {
    const attr = geometry.getAttribute('aObjFade');
    if (!attr?.count) return false;
    radius = 0;
    for (let i = 0; i < attr.count; i++) {
      if (attr.getW(i) < 0) continue;
      radius = Math.max(radius, center.fromBufferAttribute(attr, i).length() + attr.getW(i));
    }
    reach.set(geometry, radius);
  }
  mesh.updateWorldMatrix(true, false);
  // The shader scales the group centre with the world matrix, but its
  // radius with the instance alone. Bound both by the Frobenius norm
  // (also safe for skewed instance matrices).
  if (!mesh.matrixWorld.equals(identity)) return false;
  const start = fade.uniforms.uFadeRange.value.y + .05;
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix);
    const e = matrix.elements;
    const extent = start + radius * Math.sqrt(
      e[0]**2 + e[1]**2 + e[2]**2 + e[4]**2 + e[5]**2 + e[6]**2 + e[8]**2 + e[9]**2 + e[10]**2);
    if (!(center.setFromMatrixPosition(matrix).distanceToSquared(eye) > extent * extent)) return false;
  }
  return true;
}

const identity = new THREE.Matrix4();
