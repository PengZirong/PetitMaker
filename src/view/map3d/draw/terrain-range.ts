import * as THREE from 'three';

// Preserve the static index array and the order of overlapping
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

// A chunk may cross the lens many times. Keep triangle order and winding,
// including for translucent water. Reject only when one side plane excludes
// all three vertices. Near/far clipping and ranked faces stay with the GPU.
const minSaving = 96 * 3;
type IndexScratch = { packed: THREE.TypedArray; masks: Uint8Array };
function visibleIndices(positions: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  source: THREE.TypedArray, { packed, masks }: IndexScratch, start: number, count: number): number {
  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(positions, i);
    let mask = 0;
    for (let j = 0; j < 4; j++) {
      if (frustum.planes[j]!.distanceToPoint(point) < -.01) mask |= 1 << j;
    }
    masks[i] = mask;
  }
  let written = 0;
  for (let i = start; i < start + count; i += 3) {
    const a = source[i]!, b = source[i+1]!, c = source[i+2]!;
    if (masks[a]! & masks[b]! & masks[c]!) continue;
    packed[written++] = a;
    packed[written++] = b;
    packed[written++] = c;
  }
  return written;
}

/** Only for static, non-instanced HQ terrain and sheets. Shadow draws
 * and ray tests retain the complete geometry. Edits replace the chunk. */
export function trimTerrain(mesh: THREE.Mesh, pack = false): () => void {
  const geo = mesh.geometry, index = geo.index;
  if (!index || index.count < 4 * stride) return () => {};
  const before = mesh.onBeforeRender, after = mesh.onAfterRender;
  const previous = new THREE.Matrix4();
  let boxes: Float32Array | undefined;
  let first = 0, count = 0, active = false;
  // Three r169 updates the element buffer in renderBufferDirect, after
  // onBeforeRender / onBeforeShadow. Reuse that one GPU allocation for both
  // passes. Keep its width, length and attribute identity fixed throughout.
  const source = index.array, shadow = mesh.onBeforeShadow;
  let scratch: IndexScratch | undefined;
  let pending = false, compact = false, uploaded = false;
  const canonical = () => {
    if (!uploaded) return;
    // A partial update cannot restore an entire packed prefix.
    if (index.updateRanges.length) index.clearUpdateRanges();
    index.needsUpdate = true;
    uploaded = false;
  };
  if (pack) mesh.onBeforeShadow = function (...args) {
    canonical();
    shadow.apply(this,args);
  };
  mesh.onBeforeRender = function (...args) {
    before.apply(this,args);
    const [, , camera, geometry, material] = args;
    if (!(camera instanceof THREE.PerspectiveCamera) || geometry !== geo || material !== this.material ||
        geo.drawRange.start !== 0 || geo.drawRange.count !== Infinity ||
        geo.index !== index || index.array !== source || index.updateRanges.length ||
        ('wireframe' in material && material.wireframe)) {
      canonical();
      return;
    }
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(this.matrixWorld);
    // First use (including a rebuilt chunk) can pack on its initial upload.
    // During a pan keep the original index buffer and trim only the ends.
    // A camera cut is always drawn using the new lens, even for one frame.
    const moved = !!boxes && !previous.equals(clip);
    if (!boxes || moved) {
      boxes ??= blockBounds(geo.getAttribute('position'),index);
      previous.copy(clip);
      frustum.setFromProjectionMatrix(clip);
      let head = 0, tail = boxes.length;
      while (head < tail && outside(boxes,head)) head += 6;
      while (tail > head && outside(boxes,tail - 6)) tail -= 6;
      first = Math.min(index.count, head / 6 * stride);
      count = Math.min(index.count, tail / 6 * stride) - first;
      compact = false;
      pending = pack && count > minSaving && !geo.groups.length;
    }
    if (pending && !moved) {
      pending = false;
      // This frustum is scratch space shared by every mesh. A different
      // chunk may have left its own transform here since the moving frame.
      frustum.setFromProjectionMatrix(clip);
      const positions = geo.getAttribute('position');
      scratch ??= { packed: source.slice(), masks: new Uint8Array(positions.count) };
      const kept = visibleIndices(positions, source, scratch, first, count);
      if (kept && count - kept >= minSaving) {
        first = 0;
        count = kept;
        compact = true;
      }
    }
    if (compact) {
      index.array = scratch!.packed;
      if (!uploaded) index.needsUpdate = true;
      uploaded = true;
    } else canonical();
    active = true;
    geo.setDrawRange(first,count);
  };
  mesh.onAfterRender = function (...args) {
    if (active) {
      if (compact) index.array = source;
      geo.setDrawRange(0,Infinity);
    }
    active = false;
    after.apply(this,args);
  };
  return () => {
    canonical();
    if (pack) mesh.onBeforeShadow = shadow;
    mesh.onBeforeRender = before;
    mesh.onAfterRender = after;
  };
}
