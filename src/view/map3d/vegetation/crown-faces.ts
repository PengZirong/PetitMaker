import * as THREE from 'three';

// Only the opaque colour draw needs this permutation. The catalogue
// mesh keeps its original corner streams, shadow order and picking IDs.
const faces = new WeakMap<THREE.BufferGeometry, {
  axis: THREE.Vector3;
  position: THREE.BufferAttribute;
  version: number;
  index: THREE.BufferAttribute;
}>();
const view = new THREE.Matrix4(), pose = new THREE.Matrix4(), axis = new THREE.Vector3();

export function crownFaceOrder(mesh: THREE.InstancedMesh, camera: THREE.Camera): THREE.BufferAttribute | undefined {
  const { geometry, count } = mesh;
  const p = geometry.getAttribute('position');
  if (count < 8 || geometry.index || geometry.groups.length || geometry.drawRange.start !== 0 ||
      !(p instanceof THREE.BufferAttribute) || !p.count || p.count % 3 || p.count > 65535 ||
      geometry.drawRange.count < p.count) return;

  // The batch shares one index. Average the view-depth gradients of
  // the visible poses, including their yaw and scale. Quantise only the
  // sort direction to reuse the index over small pans. The actual depth
  // test still uses every displaced vertex at the full camera precision.
  view.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);
  axis.setScalar(0);
  for (let i = 0; i < count; i++) {
    mesh.getMatrixAt(i, pose);
    const e = pose.premultiply(view).elements;
    axis.x += e[2];
    axis.y += e[6];
    axis.z += e[10];
  }
  if (!(axis.lengthSq() > 1e-8)) return;
  axis.normalize().multiplyScalar(8).round();
  const old = faces.get(geometry);
  if (old && old.position === p && old.version === p.version && old.axis.equals(axis)) return old.index;

  // A larger view Z is nearer. Sort by rest-pose centroid and keep
  // every triangle's winding, corner order and stable tie order.
  const scores = new Float64Array(p.count / 3);
  const order = new Uint16Array(scores.length);
  for (let f = 0; f < scores.length; f++) {
    const i = f * 3;
    scores[f] = axis.x * (p.getX(i) + p.getX(i+1) + p.getX(i+2))
              + axis.y * (p.getY(i) + p.getY(i+1) + p.getY(i+2))
              + axis.z * (p.getZ(i) + p.getZ(i+1) + p.getZ(i+2));
    order[f] = f;
  }
  order.sort((a,b) => scores[b]! - scores[a]!);
  const index = old?.index.count === p.count ? old.index : new THREE.BufferAttribute(new Uint16Array(p.count),1);
  for (let f = 0; f < order.length; f++) {
    const j = order[f]! * 3;
    index.array[f*3] = j;
    index.array[f*3+1] = j+1;
    index.array[f*3+2] = j+2;
  }
  index.needsUpdate = true;
  faces.set(geometry, { axis: axis.clone(), position: p, version: p.version, index });
  return index;
}

// Three releases the element buffer attached at geometry disposal.
export function disposeCrownGeometry(geometry: THREE.BufferGeometry): void {
  const original = geometry.index, cached = faces.get(geometry);
  if (cached && !original) geometry.index = cached.index;
  try {
    geometry.dispose();
  } finally {
    geometry.index = original;
    faces.delete(geometry);
  }
}
