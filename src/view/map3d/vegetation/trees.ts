import * as THREE from 'three';
import { fnv1a32, seedHash01 } from '../../../core/base/hash';
import { fitTree, PlantShape, radial } from './shapes';

type Species = [shade: string, sun: string, fruit?: string];
const palettes: Record<string, Species> = {
  'tree-apple': ['#286049', '#abdb51', '#f45939'],
  'tree-fir': ['#184941', '#77b759'],
  'tree-peach': ['#477540', '#d2df62', '#ff9d86'],
  'tree-plum': ['#365644', '#91c761', '#aa4d88'],
  'tree-ginkgo': ['#b3622d', '#ffda56'],
  'tree-mango': ['#25604a', '#88c649', '#ffb442'],
  'tree-avocado': ['#224e39', '#87c654', '#60803c'],
  'tree-flame': ['#9c3d30', '#ff9353'],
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
  const wood = new THREE.Color('#9d6241');
  const pine = id === 'tree-fir';
  const g = new PlantShape();
  const seed = fnv1a32(id);
  const fork = new THREE.Vector3(0.06, 1.1, 0);
  g.branch(new THREE.Vector3(), fork, [0.28, 0.16], wood, 9);
  g.branch(fork, new THREE.Vector3(-0.12, 2.65, 0), [0.16, 0.058], wood);
  if (detail >= 2) {
    for (let i = 0; i < 5; i++) {
      const root = radial(i * 1.257 + 0.3, 0.46, 0.01);
      g.branch(new THREE.Vector3(0, 0.4, 0), root, [0.135, 0.018], wood);
    }
  }
  const tiers = pine ? 4 : detail === 0 ? 4 : 7;
  for (let i = 0; i < tiers; i++) {
    const phase = i * 2.39996 + seedHash01(seed, 1);
    const layer = i / (tiers - 1);
    const spread = pine ? 1.38 - layer * 0.8 : i === tiers - 1 ? 1.03 : 0.86 + 0.18 * seedHash01(seed, i);
    const h = pine ? 1.64 + 1.95 * layer : 1.92 + 1.48 * layer;
    const offset = pine ? 0.05 : (i === tiers - 1 ? 0.13 : 0.77 - layer * 0.23);
    const center = radial(phase, offset, h);
    const low = shade.clone().lerp(sun, 0.14 * layer);
    const high = shade.clone().lerp(sun, 0.55 + 0.45 * layer);
    if (!pine && detail && i < 5) g.branch(fork, center, [0.112, 0.045], wood, 5);
    const sides = [6, 8, 11, 16][detail]!, bands = [3, 4, 6, 8][detail]!;
    const height = pine ? 0.86 : 0.7 + 0.16 * seedHash01(seed, i + 6);
    g.tuft(center, new THREE.Vector3(spread, height, spread * 0.96),
      [low, high], [sides, bands], [0.023 * h, pine ? -0.54 : -0.14]);
    const leaves = [0, 4, 18, 37][detail]!;
    for (let k = 0; k < leaves; k++) {
      const a = phase + k * 2.39996;
      const y = seedHash01(seed + i, k) * 1.32 - 0.59;
      const r = spread * Math.sqrt(1 - y * y) * (1 - y * (pine ? 0.54 : 0.14));
      const anchor = radial(a, r * 0.84, y * height).add(center);
      const color = low.clone().lerp(high, 0.42 + y * 0.31);
      const tip = color.clone().lerp(sun, 0.23 + 0.35 * seedHash01(seed + k, i));
      const axis = radial(a, 0.29 + 0.1 * seedHash01(seed, k), pine ? -0.23 : y * 0.26 + 0.03);
      g.leaf(anchor, axis, pine ? 0.077 : 0.115, [color, tip], [0.035 * h, 0.016 * h]);
    }
    if (palette[2] && detail && i < 5) {
      const fruit = radial(phase, spread * 0.89, -height * 0.46).add(center);
      const ripe = new THREE.Color(palette[2]);
      g.tuft(fruit, new THREE.Vector3(0.145, 0.155, 0.145),
      [ripe.clone().multiplyScalar(0.55), ripe.clone().lerp(new THREE.Color('#ffdda2'), 0.25)], [detail > 1 ? 8 : 5, detail > 1 ? 5 : 3], [0.042]);
      if (detail >= 2 && id === 'tree-peach') {
        const blossom = radial(phase + 0.47, spread, 0.13).add(center);
        for (let p = 0; p < 5; p++) g.leaf(blossom, radial(p * 1.257, 0.135, 0.062), 0.055, [ripe, new THREE.Color('#fff5e7')], [0.054, 0.045]);
      }
    }
  }
  return fitTree(g, bounds);
}
