import * as THREE from 'three';
import { seedHash01 } from '../../../core/base/hash';

/** Original seamless, linear-value paint for the body of each leaf cluster. Rows overlap
 * from the lower branches up. The shadows sit under the blades, never over the rim.
 * Using a single red channel means we can share the pattern across species. */
export function leafPaint(): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size).fill(96);
  const columns = 8, rows = 6;
  const unit = size / columns;
  // Extra rows ensure the depth order at the vertical seam matches the rest of the tile.
  for (let row = rows + 1; row >= -2; row--) {
    for (let i = 0; i < columns; i++) {
      const seed = 171 + (row + rows) % rows * columns + i;
      const jitter = (n: number) => seedHash01(43 * seed, n) - 0.5;
      const cx = (i + 0.5 * (row & 1) + jitter(1) * 0.46) * unit;
      const cy = row * size / rows + jitter(2) * 16;
      const lean = jitter(3) * 0.94;
      const width = unit * (0.71 + jitter(4) * 0.32);
      const height = unit * (1.03 + jitter(5) * 0.34);
      const light = 1 + jitter(6) * 0.48;
      for (let y = Math.floor(cy - height); y <= cy + height + 8; y++) {
        const v = (y - cy) / height;
        const center = cx + v * lean * width;
        for (let x = Math.floor(center - width); x < center + width; x++) {
          const u = (x - center) / width;
          const a = Math.abs(u);
          const index = ((y + size) % size) * size + (x + size) % size;
          const curve = v + 0.085 * Math.cos(u * 8) * Math.max(0, v);
          const d = u * u + curve * curve;
          if (d < 1) {
            const fold = u > 0 ? 9 : -5;
            const lightEdge = v > 0 && d > 0.8 ? 22 : 0;
            const value = light * (148 + 35 * v - 16 * a + lightEdge + fold);
            data[index] = Math.min(255, Math.round(value));
          } else if (v > 0 && d < 1.48) {
            data[index] = Math.round(data[index]! * (0.45 + (d - 1) * 1.1));
          }
        }
      }
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RedFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
