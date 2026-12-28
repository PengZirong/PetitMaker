import * as THREE from 'three';
import { fnv1a32, seedHash01 } from '../../../core/base/hash';
import { fitTree, PlantShape, radial } from './shapes';

// Preserve the catalog's color families and bark while extending the painted range in sunlight.
// 禾夏花树 and 塔法花树 are flowering trees. Their catalog IDs do not describe fruit.
type Species = [shade: string, sun: string, bark: string, fruit?: string];
const palettes: Record<string, Species> = {
  'tree-apple': ['#2d5937', '#96bd55', '#755039', '#da573e'],
  'tree-fir': ['#24513f', '#70a64b', '#805437'],
  'tree-peach': ['#b56c91', '#f6bed7', '#886039'],
  'tree-plum': ['#2d5937', '#86ac54', '#755039', '#806180'],
  'tree-ginkgo': ['#b58b39', '#f6ce65', '#a7916a'],
  'tree-mango': ['#2d5937', '#89b854', '#886039', '#e3af42'],
  'tree-avocado': ['#2d5937', '#82a94a', '#886039', '#85718c'],
  'tree-flame': ['#a86630', '#edb746', '#886039'],
};

export type TreeDetail = 0 | 1 | 2 | 3;

export function treeDetail(distance: number): TreeDetail {
  return distance < 15 ? 3 : distance < 34 ? 2 : distance < 68 ? 1 : 0;
}

/** Unusual silhouettes such as bamboo and cacti retain their own authored meshes. */
export function crown(id: string, bounds: THREE.Box3, detail: TreeDetail): THREE.BufferGeometry | null {
  const palette = palettes[id];
  if (!palette) return null;
  const shade = new THREE.Color(palette[0]), sun = new THREE.Color(palette[1]);
  const wood = new THREE.Color(palette[2]).lerp(new THREE.Color('#736153'), 0.3);
  const flowering = id === 'tree-peach' || id === 'tree-flame';
  const ginkgo = id === 'tree-ginkgo';
  const pine = id === 'tree-fir';
  const g = new PlantShape();
  const seed = fnv1a32(id);
  const fork = new THREE.Vector3(0.06, 1.1, 0);
  g.branch(new THREE.Vector3(), fork, [0.28, 0.16], wood, 9);
  g.branch(new THREE.Vector3(0.055, 0.97, 0), new THREE.Vector3(-0.12, 2.65, 0), [0.171, 0.058], wood, 9);
  if (detail >= 2) {
    for (let i = 0; i < 5; i++) {
      const root = radial(i * 1.257 + 0.3, 0.395, 0.016);
      g.branch(new THREE.Vector3(0, 0.4, 0), root, [0.144, 0.033], wood);
    }
  }
  const tiers = pine || ginkgo ? 4 : detail === 0 ? 4 : 7;
  for (let i = 0; i < tiers; i++) {
    const phase = i * 2.39996 + seedHash01(seed, 1);
    const layer = i / (tiers - 1);
    const spread = pine ? 1.38 - layer * 0.8 : ginkgo ? 1.53 - layer * 0.59 : i === tiers - 1 ? 1.03 : 0.86 + 0.18 * seedHash01(seed, i);
    const h = pine ? 1.64 + 1.95 * layer : ginkgo ? 1.91 + 1.46 * layer : 1.92 + 1.48 * layer;
    const offset = pine ? 0.05 : ginkgo ? 0.125 : (i === tiers - 1 ? 0.13 : 0.77 - layer * 0.23);
    const center = radial(phase, offset, h);
    const low = shade.clone().lerp(sun, 0.14 * layer);
    const high = shade.clone().lerp(sun, 0.55 + 0.45 * layer);
    if (!pine && !ginkgo && detail && i < 5) {
      const joint = new THREE.Vector3(0.046, 0.93 + i * 0.089, 0);
      g.branch(joint, center, [0.119, 0.053], wood, 7);
    }
    const sides = [6, 8, 11, 16][detail]!, bands = [3, 4, 6, 8][detail]!;
    const height = pine ? 0.86 : ginkgo ? 0.58 : 0.7 + 0.16 * seedHash01(seed, i + 6);
    g.tuft(center, new THREE.Vector3(spread, height, spread * 0.96),
      [low, high], [sides, bands], [0.023 * h, pine ? -0.54 : -0.14]);
    // Small sprays of overlapping rounded leaves follow the direction of each branch.
    const sprays = [0, 1, 5, 9][detail]!;
    for (let k = 0; k < sprays; k++) {
      const a = phase + k * 2.39996;
      const y = seedHash01(seed + i, k) * 1.22 - 0.49;
      const r = spread * Math.sqrt(1 - y * y) * (1 - y * (pine ? 0.54 : 0.14));
      const anchor = radial(a, r * 0.937, y * height).add(center);
      const color = low.clone().lerp(high, 0.45 + y * 0.29);
      const tip = color.clone().lerp(sun, 0.30 + 0.24 * seedHash01(seed + k, i));
      const length = 0.22 + 0.11 * seedHash01(seed, k);
      for (let j = -1; j <= 1; j++) {
        const axis = radial(a + j * 0.66, length * (j ? 0.81 : 1),
          (pine ? -0.16 : y * 0.18 + 0.045) - j * 0.039);
        g.oval(anchor, axis, length * (pine ? 0.24 : 0.31), [color, tip], 0.025 * h);
      }
    }
    if (flowering && detail >= 2) {
      const petal = new THREE.Color(id === 'tree-peach' ? '#ffe5e8' : '#ffe08b');
      const blossom = radial(phase, spread * 1.01, 0.106).add(center);
      for (let p = 0; p < 5; p++) {
        g.oval(blossom, radial(p * 1.257, 0.124, 0.06), 0.054, [high, petal], 0.025 * h);
      }
    }
    if (palette[3] && detail && i < 5) {
      const fruit = radial(phase, spread * 0.89, -height * 0.46).add(center);
      const ripe = new THREE.Color(palette[3]);
      g.tuft(fruit, new THREE.Vector3(0.145, 0.155, 0.145),
        [ripe.clone().multiplyScalar(0.55), ripe.clone().lerp(new THREE.Color('#ffdda2'), 0.25)],
        [detail > 1 ? 8 : 5, detail > 1 ? 5 : 3], [0.042]);
    }
  }
  return fitTree(g, bounds);
}
