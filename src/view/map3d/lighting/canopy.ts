import * as THREE from 'three';
import { hashInt32 } from '../../../core/base/hash';

/** Transmitted light between overlapping sprays. The small openings share
 * a branch direction but vary in size, depth and spacing. Wrap each mark
 * across the tile boundary so moving leaves do not expose a straight seam. */
export function canopyGaps(): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size);
  let index = 1451;
  const random = () => hashInt32(++index) / 4294967296;
  for (let spray = 0; spray < 54; spray++) {
    const x = size * random(), y = size * random(), angle = random() * Math.PI * 2;
    const count = 2 + Math.floor(3 * random());
    for (let i = 0; i < count; i++) {
      const direction = angle + 1.71 * (random() - .5);
      const c = Math.cos(direction), s = Math.sin(direction);
      const offset = (i - .5 * (count - 1)) * 5.7;
      const cx = x + offset * c, cy = y + offset * s;
      const length = 3.4 + 5.7 * random(), width = length * (.31 + .45 * random());
      const depth = 112 + 143 * random();
      for (let j = Math.floor(cy - length); j <= cy + length; j++) {
        for (let k = Math.floor(cx - length); k <= cx + length; k++) {
          const u = ((k - cx) * c + (j - cy) * s) / length;
          const v = ((j - cy) * c - (k - cx) * s) / width;
          const t = 1 - u * u - v * v;
          if (t <= 0) continue;
          const pixel = ((j + size) % size) * size + (k + size) % size;
          const gap = depth * t * t * (3 - 2 * t);
          // Blend intersecting openings without clipping them into flat discs.
          data[pixel] = Math.round(data[pixel]! + (1 - data[pixel]! / 255) * gap);
        }
      }
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RedFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.needsUpdate = true;
  return texture;
}
