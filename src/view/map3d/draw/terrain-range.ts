import * as THREE from 'three';

// Keep the static index buffer, including the order of overlapping
// transparent faces. Blocks follow the terrain builder's cell traversal.
// Whole leading/trailing blocks outside the lens can skip vertex work.
const stride = 16 * 3;
const clip = new THREE.Matrix4(), frustum = new THREE.Frustum();
const point = new THREE.Vector3(), box = new THREE.Box3();

function blockBounds(positions: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  indices: THREE.BufferAttribute): Float32Array {
  const boxes = new Float32Array(Math.ceil(indices.count / stride) * 6);
  for (let start = 0, offset = 0; start < indices.count; start += stride, offset += 6) {
    box.makeEmpty();
    const end = Math.min(start + stride, indices.count);
    for (let i = start; i < end; i++) {
      box.expandByPoint(point.fromBufferAttribute(positions, indices.getX(i)));
    }
    box.min.toArray(boxes, offset);
    box.max.toArray(boxes, offset + 3);
  }
  return boxes;
}

function outside(boxes: Float32Array, offset: number): boolean {
  // The rank bias shifts vertices along the eye ray. Only use the four
  // side planes, so moving the near plane cannot erase a ranked edge.
  for (let i = 0; i < 4; i++) {
    const plane = frustum.planes[i]!, {x,y,z} = plane.normal;
    point.set(boxes[offset + (x < 0 ? 0 : 3)]!,
      boxes[offset + (y < 0 ? 1 : 4)]!, boxes[offset + (z < 0 ? 2 : 5)]!);
    if (plane.distanceToPoint(point) < -.01) return true;
  }
  return false;
}

/** Only for static, non-instanced HQ terrain and sheets. Shadow draws
 * and ray tests retain the complete geometry. Edits replace the chunk. */
export function trimTerrain(mesh: THREE.Mesh): () => void {
  const geo = mesh.geometry, index = geo.index;
  if (!index || index.count < 4 * stride) return () => {};
  const before = mesh.onBeforeRender, after = mesh.onAfterRender;
  const previous = new THREE.Matrix4();
  let boxes: Float32Array | undefined;
  let first = 0, count = 0, active = false;
  mesh.onBeforeRender = function (...args) {
    before.apply(this,args);
    const [, , camera, geometry, material] = args;
    if (!(camera instanceof THREE.PerspectiveCamera) || geometry !== geo || material !== this.material ||
        geo.drawRange.start !== 0 || geo.drawRange.count !== Infinity) return;
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(this.matrixWorld);
    if (!boxes || !previous.equals(clip)) {
      boxes ??= blockBounds(geo.getAttribute('position'),index);
      previous.copy(clip);
      frustum.setFromProjectionMatrix(clip);
      let head = 0, tail = boxes.length;
      while (head < tail && outside(boxes,head)) head += 6;
      while (tail > head && outside(boxes,tail - 6)) tail -= 6;
      first = Math.min(index.count, head / 6 * stride);
      count = Math.min(index.count, tail / 6 * stride) - first;
    }
    active = true;
    geo.setDrawRange(first,count);
  };
  mesh.onAfterRender = function (...args) {
    if (active) geo.setDrawRange(0,Infinity);
    active = false;
    after.apply(this,args);
  };
  return () => {
    mesh.onBeforeRender = before;
    mesh.onAfterRender = after;
  };
}
