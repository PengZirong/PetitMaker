import * as THREE from 'three';
import type { ProximityFade } from './proximity-fade';

// Fade origins are constant across each part. Keep one sphere per run
// before attribute upload, including any offset doors and roof panels.
const groups = new WeakMap<THREE.BufferGeometry, THREE.Sphere[]>();
const matrix = new THREE.Matrix4(), center = new THREE.Vector3();

const spanBounds = new WeakSet<THREE.BufferGeometry>();
const placed = new THREE.Box3();

/** Only opt in for unpartitioned meshes with a matching box-distance shader. */
export function markBoxFade(geometry: THREE.BufferGeometry): void {
  spanBounds.add(geometry);
}

export function outsideFade(mesh: THREE.InstancedMesh, geometry: THREE.BufferGeometry,
  fade: ProximityFade, eye?: THREE.Vector3): boolean {
  if (!eye || fade.uniforms.uFadeMode.value !== 0) return false;
  mesh.updateWorldMatrix(true, false);
  if (!mesh.matrixWorld.equals(identity)) return false;
  const start = fade.uniforms.uFadeRange.value.y + .05;
  if (spanBounds.has(geometry)) {
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      placed.copy(geometry.boundingBox!).applyMatrix4(matrix);
      if (!(placed.distanceToPoint(eye) > start)) return false;
    }
    return true;
  }
  let ranges = groups.get(geometry);
  if (!ranges) {
    const attr = geometry.getAttribute('aObjFade');
    if (!attr?.count) return false;
    ranges = [];
    for (let i = 0; i < attr.count; i++) {
      const radius = attr.getW(i);
      if (radius < 0) continue;
      center.fromBufferAttribute(attr, i);
      const last = ranges[ranges.length - 1];
      if (last && last.radius === radius && last.center.equals(center)) continue;
      ranges.push(new THREE.Sphere(center.clone(),radius));
    }
    groups.set(geometry,ranges);
  }
  for (let i = 0; i < mesh.count; i++) {
    // Match the vertex shader: transform the centre with the complete
    // live placement and scale only the radius by its longest column.
    // This remains valid for skew and non-uniform growth and avoids
    // treating an ordinary unit placement as sqrt(3) times its size.
    mesh.getMatrixAt(i, matrix);
    const scale = matrix.getMaxScaleOnAxis();
    for (const range of ranges) {
      if (range.center.lengthSq() === 0) center.setFromMatrixPosition(matrix);
      else center.copy(range.center).applyMatrix4(matrix);
      const extent = start + range.radius * scale;
      if (!(center.distanceToSquared(eye) > extent * extent)) return false;
    }
  }
  return true;
}

const identity = new THREE.Matrix4();
