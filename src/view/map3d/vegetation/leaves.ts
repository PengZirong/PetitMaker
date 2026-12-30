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

/** Linear lighting responses, sampled together. R is the existing folded
 * leaf relief, G is a five-lobed blossom cup and B is longitudinal bark,
 * and the spare alpha channel carries evergreen needle relief.
 * No palette is encoded here. Wrap the neighbours of border cells as well. */
export function crownLight(leaves: THREE.DataTexture) {
  const size = leaves.image.width, source = leaves.image.data as Uint8Array;
  const data = new Uint8Array(size * size * 4);
  const period = Math.PI * 2 / size;
  for (let y = 0; y < size; y++) {
    const v = y * period;
    for (let x = 0; x < size; x++) {
      const u = x * period, i = y*size+x;
      const lean = .74*Math.sin(2*v+.6*Math.cos(u*3)) + .27*Math.sin(v*4+u*5);
      const ridge = .64*Math.sin(15*u+lean)+.36*Math.sin(27*u+.5*lean+v);
      const crack = Math.max(0,-ridge-.45);
      data[4*i] = source[i]!;
      data[4*i+1] = Math.round(source[i]! * .59);
      data[4*i+2] = Math.round(134 + 17*ridge - 99*crack*crack + 5*Math.sin(56*u+lean));
      // Overlapping pairs of needles on off-centre sprays. A slight
      // warp avoids a regular chevron across the entire conifer.
      const branch = 5*u+.42*Math.sin(4*v)+.29*Math.sin(v+2*u);
      const edge = Math.abs(Math.sin(branch));
      const needle = 15*v-3*edge+.76*Math.sin(2*u+v)+.6*Math.cos(3*v-u);
      const facet = Math.sin(needle)+.35*Math.cos(needle*2-1.3);
      data[4*i+3] = Math.round(144-26*edge+34*facet+10*Math.cos(3*u+4*v));
    }
  }
  for (let j = 0; j < 7; j++) for (let k = 0; k < 8; k++) {
    const jitter = (n: number) => seedHash01(1711+j*181+k*7,n)-.5;
    const cx = Math.round((k+.5*(j%2)+.57*jitter(0))*size/8);
    const cy = Math.round((j+.51*jitter(1))*size/7);
    const radius = 12+7*jitter(2), yaw = 6*jitter(3);
    for (let y=-17; y<=17; y++) for (let x=-17; x<=17; x++) {
      const angle = Math.atan2(y,x)+yaw;
      const roll = Math.cos(5*angle);
      const d = Math.hypot(x,y)/(radius*(1+.18*roll));
      if (d>1.12) continue;
      const i = ((cy+y+size)%size)*size+(cx+x+size)%size;
      const rim = Math.max(0,1-Math.abs(d-.82)*5);
      const core = d<.2 ? 41 : -38*Math.max(0,1-d*1.7);
      const level = d>1 ? 72 : 151 + 21*roll + 27*rim + core - 23*y/radius;
      data[4*i+1] = Math.max(data[4*i+1]!,Math.round(level));
    }
  }
  const tex = new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
