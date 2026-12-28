import { expect, it } from 'vitest';
import * as THREE from 'three';
import { PlantShape } from '../../../view/map3d/vegetation/shapes';
import { crown } from '../../../view/map3d/vegetation/trees';

const box = new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 4, 1));

it('uses a bounded set of asymmetric fan silhouettes at constant triangle cost', () => {
  const outlines = new Set<string>();
  for (const kind of [0, 1, 2]) {
    const plant = new PlantShape();
    plant.fan(new THREE.Vector3(), new THREE.Vector3(0, -0.2, 0.48), 0.23,
      [new THREE.Color('#b45d25'), new THREE.Color('#ffe565')], 0.03, kind, 0.08);
    const geo = plant.geometry();
    expect(geo.index!.count).toBe(24);
    outlines.add(Array.from(geo.getAttribute('position').array).join(','));
    geo.dispose();
  }
  expect(outlines.size).toBe(3);
});

it('keeps fruit and flower geometry reproducible across camera rebuilds and within triangle budgets', () => {
  for (const id of ['tree-apple', 'tree-peach', 'tree-ginkgo']) {
    for (const detail of [0, 1, 2, 3] as const) {
      const a = crown(id, box, detail)!;
      const b = crown(id, box, detail)!;
      const positions = a.getAttribute('position').array;
      const duplicate = b.getAttribute('position').array;
      expect(positions.length).toBe(duplicate.length);
      expect(positions.every((v, i) => Number.isFinite(v) && v === duplicate[i])).toBe(true);
      expect(a.index!.count / 3).toBeLessThan([450, 1800, 3100, 5800][detail]!);
      a.dispose();
      b.dispose();
    }
  }
});
