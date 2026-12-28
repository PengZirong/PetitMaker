import { expect, it } from 'vitest';
import * as THREE from 'three';
import { PlantShape, shadeUnderBoughs } from '../../../view/map3d/vegetation/shapes';
import { crown } from '../../../view/map3d/vegetation/trees';

const box = new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 4, 1));

it('uses a bounded set of asymmetric fan silhouettes at constant triangle cost', () => {
  const outlines = new Set<string>();
  for (const kind of [0, 1, 2]) {
    const plant = new PlantShape();
    plant.fan(new THREE.Vector3(), new THREE.Vector3(0, -0.2, 0.48), 0.23,
      [new THREE.Color('#b45d25'), new THREE.Color('#ffe565')], { bend: .03, kind, tilt: .08 });
    const geo = plant.geometry();
    expect(geo.index!.count).toBe(24);
    outlines.add(Array.from(geo.getAttribute('position').array).join(','));
    geo.dispose();
  }
  expect(outlines.size).toBe(3);
});

it('keeps fruit and flower geometry reproducible across camera rebuilds and within triangle budgets', () => {
  for (const id of ['tree-apple', 'tree-peach', 'tree-ginkgo', 'tree-mango']) {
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

it('keeps a pickable fruit canopy at full and reduced detail, with moving leaf lips inside the catalog spread', () => {
  for (const id of ['tree-apple', 'tree-plum', 'tree-mango', 'tree-avocado']) {
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    let previous = 0;
    for (const detail of [0, 1, 2, 3] as const) {
      const geo = crown(id, box, detail)!;
      const mesh = new THREE.Mesh(geo, mat);
      const ray = new THREE.Raycaster(new THREE.Vector3(0, 6, 0), new THREE.Vector3(0, -1, 0));
      expect(ray.intersectObject(mesh)[0]?.point.y).toBeGreaterThan(3);
      expect(geo.index!.count).toBeGreaterThan(previous);
      previous = geo.index!.count;
      expect(geo.boundingBox!.min.x).toBeGreaterThan(-1.0001);
      expect(geo.boundingBox!.max.z).toBeLessThan(1.0001);
      expect(geo.boundingBox!.max.y).toBeCloseTo(4);
      expect(geo.getAttribute('aFlex').array.some(n => n > 0.06)).toBe(true);
      geo.dispose();
    }
    mat.dispose();
  }
});

it('varies flowering, golden and fruit tree habits without new batches, then restores the editor transforms', async () => {
  const { varyTrees } = await import('../../../view/map3d/vegetation/variation');
  const { composeInstance } = await import('../../../view/map3d/layers/object-layer');
  const instances = Array.from({ length: 32 }, (_, x) => ({ x, y: 1, z: 4, rotationY: .3,
    scaleX: 1, scaleY: 1, scaleZ: 1, color: [1, 1, 1] as const }));
  const geo = new THREE.BoxGeometry();
  const material = new THREE.MeshLambertMaterial();
  const mesh = new THREE.InstancedMesh(geo, material, instances.length);
  const group = { geo, mesh, isModel: true, capacity: instances.length, instances, boundsStale: false };
  const matrix = new THREE.Matrix4();
  instances.forEach((inst, i) => mesh.setMatrixAt(i, composeInstance(matrix, inst)));
  const before = mesh.instanceMatrix.array.slice();
  for (const name of ['m:tree-peach', 'm:tree-ginkgo', 'm:tree-apple', 'm:tree-mango']) {
    mesh.name = name;
    varyTrees(group);
    const aspects = new Set<string>();
    const scale = new THREE.Vector3();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      scale.setFromMatrixScale(matrix);
      aspects.add((scale.x / scale.z).toFixed(2));
      expect(matrix.elements[12]).toBe(i);
    }
    expect(aspects.size).toBe(name.endsWith('apple') || name.endsWith('mango') ? 4 : 3);
    varyTrees(group, true);
    expect(mesh.instanceMatrix.array).toEqual(before);
  }
  mesh.dispose();
  material.dispose();
  geo.dispose();
});

it('preserves most of the planted silhouette in the overview proxy', () => {
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  for (const id of ['tree-apple', 'tree-ginkgo', 'tree-peach']) {
    const near = new THREE.Mesh(crown(id, box, 2)!, material);
    const far = new THREE.Mesh(crown(id, box, 0)!, material);
    let samples = 0, retained = 0;
    for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) {
      const ray = new THREE.Raycaster(new THREE.Vector3(x / 5, 5, z / 5), new THREE.Vector3(0, -1, 0));
      if (!ray.intersectObject(near).length) continue;
      samples++;
      if (ray.intersectObject(far).length) retained++;
    }
    expect(retained / samples, id).toBeGreaterThan(.7);
    near.geometry.dispose();
    far.geometry.dispose();
  }
  material.dispose();
});

it('lifts mango fruit and leaf skirts clear of the trunk, with mottled shading on the blades', () => {
  for (const detail of [1, 2, 3] as const) {
    const geo = crown('tree-mango', box, detail)!;
    const positions = geo.getAttribute('position');
    const flex = geo.getAttribute('aFlex');
    const paint = geo.getAttribute('aLeafPaint');
    let lowest = Infinity, painted = 0;
    for (let i = 0; i < positions.count; i++) {
      if (flex.getX(i) > .01) lowest = Math.min(lowest, positions.getY(i));
      if (paint.getZ(i) > .35) painted++;
    }
    expect(lowest).toBeGreaterThan(1.3);
    expect(painted).toBeGreaterThan(positions.count / 2);
    geo.dispose();
  }
});

it('keeps the mango root flare inside its planting cell and exposes ripe fruit to picking', () => {
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  for (const detail of [2, 3] as const) {
    const geo = crown('tree-mango', box, detail)!;
    const pos = geo.getAttribute('position'), color = geo.getAttribute('color');
    const mesh = new THREE.Mesh(geo, mat);
    let toes = 0, visible = 0;
    for (let i = 0; i < pos.count; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(pos, i);
      if (p.y < .3) {
        const radius = Math.hypot(p.x, p.z);
        expect(radius).toBeLessThan(.48);
        if (color.getY(i) > color.getX(i)) toes++;
      }
      if (color.getX(i) < .75 || color.getY(i) < .32 || i % 8) continue;
      const dir = new THREE.Vector3(p.x, .39, p.z).normalize();
      const ray = new THREE.Raycaster(p.clone().addScaledVector(dir, 2), dir.negate());
      const face = ray.intersectObject(mesh)[0]?.face;
      if (face && color.getX(face.a) > .75) visible++;
    }
    expect(toes).toBeGreaterThan(30);
    expect(visible).toBeGreaterThan(2);
    geo.dispose();
  }
  mat.dispose();
});

it('mixes small paired tips into the fruit-tree rim within five percent of the previous face count', () => {
  const previous = [270, 1281, 2221, 3264];
  for (const id of ['tree-apple', 'tree-plum', 'tree-avocado', 'tree-mango']) {
    for (const detail of [0, 1, 2, 3] as const) {
      const geo = crown(id, box, detail)!;
      const paint = geo.getAttribute('aLeafPaint');
      let shoots = 0;
      for (let i = 0; i < paint.count; i++) {
        if (Math.abs(paint.getZ(i) - .85) < .00001) shoots++;
      }
      if (id === 'tree-mango' || !detail) {
        expect(shoots).toBe(0);
      } else {
        expect(shoots).toBeGreaterThan(0);
        expect(geo.index!.count / 3).toBeLessThan(previous[detail]! + shoots);
        expect(geo.index!.count / 3).toBeLessThanOrEqual(previous[detail]! * 1.05);
      }
      geo.dispose();
    }
  }
});

it('keeps a full-height sun silhouette without sending the inner foliage through the shadow pass', () => {
  for (const id of ['tree-apple', 'tree-ginkgo', 'tree-fir', 'tree-peach', 'tree-mango']) {
    for (const detail of [1, 2, 3] as const) {
      const geo = crown(id, box, detail)!;
      const end = geo.userData.shadowCount as number;
      const pos = geo.getAttribute('position');
      expect(end % 3).toBe(0);
      expect(end).toBeLessThan(geo.index!.count);
      const shadow = new THREE.Box3(), point = new THREE.Vector3();
      for (let i = 0; i < end; i++) {
        shadow.expandByPoint(point.fromBufferAttribute(pos, geo.index!.getX(i)));
      }
      expect(shadow.min.y).toBeLessThan(.01);
      expect(shadow.max.y).toBeGreaterThan(3.55);
      expect(shadow.max.x - shadow.min.x).toBeGreaterThan(1.15);
      if (detail >= 2) {
        // Fir needles contribute more of their outline than the inner
        // ornaments on fruit and flowering crowns.
        const limit = id === 'tree-fir' ? .75 : .62;
        expect(end).toBeLessThan(limit * geo.index!.count);
      }
      geo.dispose();
    }
  }
});

it('uses rounded young fans and continuous tapered rings on the trunk', () => {
  const plant = new PlantShape(), wood = new THREE.Color('#87573e');
  plant.trunk([[new THREE.Vector3(), .3], [new THREE.Vector3(.04, .5, 0), .19],
    [new THREE.Vector3(-.05, 1, 0), .16]], wood);
  const trunk = plant.geometry();
  expect(trunk.getAttribute('position').count).toBe(24);
  expect(trunk.index!.count / 3).toBe(32);
  trunk.dispose();
  const leaf = new PlantShape();
  leaf.fan(new THREE.Vector3(), new THREE.Vector3(0, -.09, .27), .147,
    [new THREE.Color('#ac6132'), new THREE.Color('#ffe478')], { bend: .04, kind: 0, tilt: .15 });
  const geo = leaf.geometry();
  expect(geo.index!.count / 3).toBe(6);
  geo.dispose();
});

it('keeps ripe mangoes taller than wide with amber shoulders and a green bent tip', () => {
  const plant = new PlantShape();
  plant.mango(new THREE.Vector3(), .22, .6, 8);
  const geo = plant.geometry();
  geo.computeBoundingBox();
  const size = geo.boundingBox!.getSize(new THREE.Vector3());
  expect(size.y).toBeGreaterThan(1.5 * Math.max(size.x, size.z));
  const color = geo.getAttribute('color');
  expect(color.getY(0)).toBeGreaterThan(color.getX(0));
  expect(color.getX(32)).toBeGreaterThan(color.getY(32));
  expect(geo.index!.count / 3).toBe(64);
  geo.dispose();
});

it('cools sheltered leaves and petals once, leaving wood and sunlit tips alone', () => {
  const shape = new PlantShape();
  const up = new THREE.Vector3(0, 1, 0), white = new THREE.Color(1, 1, 1);
  for (const [x, y, mask] of [[0, 1, 1], [0, 1, -1], [0, 1, 0], [0, 3, 1], [2, 1, 1]] as const) {
    shape.vertex(new THREE.Vector3(x, y, 0), up, white, .05, [0, 0, mask]);
  }
  const canopy = new THREE.Sphere(new THREE.Vector3(0, 2, 0), 1);
  const a = shape.geometry(), b = shape.geometry();
  shadeUnderBoughs(a, [canopy]);
  shadeUnderBoughs(b, [canopy, canopy]);
  const colors = a.getAttribute('color');
  expect(colors.array).toEqual(b.getAttribute('color').array);
  for (const i of [0, 1]) {
    expect(colors.getZ(i)).toBeLessThan(1);
    expect(colors.getZ(i)).toBeGreaterThan(colors.getY(i));
    expect(colors.getY(i)).toBeGreaterThan(colors.getX(i));
    expect(colors.getX(i)).toBeGreaterThan(.5);
  }
  for (const i of [2, 3, 4]) expect(new THREE.Color().fromBufferAttribute(colors, i)).toEqual(white);
  a.dispose();
  b.dispose();
});

it('mixes rounded and long blades at equal cost with the same attachment', () => {
  const root = new THREE.Vector3(.5, 2.5, .1), axis = new THREE.Vector3(.4, -.3, .1);
  const [a, b] = [false, true].map(round => {
    const plant = new PlantShape();
    plant.drape(root, axis, .2, [new THREE.Color('#357845'), new THREE.Color('#8fcc6c')], { roll: -.12, bend: .07, round });
    return plant.geometry();
  }) as [THREE.BufferGeometry, THREE.BufferGeometry];
  expect(a.index!.array).toEqual(b.index!.array);
  expect(a.getAttribute('position').array).not.toEqual(b.getAttribute('position').array);
  for (const g of [a, b]) {
    const origin = new THREE.Vector3().fromBufferAttribute(g.getAttribute('position'), 0);
    expect(origin.distanceTo(root)).toBeLessThan(.0001);
    g.dispose();
  }
});

it('uses less geometry for blossom sprays and wrapped ginkgo skirts at each scale', () => {
  // Previous single-instance triangle budgets, including the reduced sun pass.
  const budgets = [
    ['tree-ginkgo', [264,648,1562,2306], [264,606,819,1107]],
    ['tree-peach', [434,1502,2308,4220], [314,522,618,898]],
  ] as const;
  for (const [id, full, depth] of budgets) {
    for (const level of [0,1,2,3] as const) {
      const g = crown(id, box, level)!;
      expect(g.index!.count / 3).toBeLessThan(full[level]);
      expect((g.userData.shadowCount ?? g.index!.count) / 3).toBeLessThan(depth[level]);
      expect(g.boundingBox!.max.y).toBeCloseTo(4);
      g.dispose();
    }
  }
});

it('opens the five petals away from the throat while buds stay compact', () => {
  const samples = [.15, .35].map(radius => {
    const plant = new PlantShape();
    plant.blossom(new THREE.Vector3(), new THREE.Vector3(0,0,1), .41, radius, { bend: .07, close: false });
    const geo = plant.geometry();
    const pos = geo.getAttribute('position');
    const painted = geo.getAttribute('aLeafPaint');
    let width = 0, depth = 0;
    for (let i = 0; i < pos.count; i++) {
      expect(painted.getZ(i)).toBe(-1);
      width = Math.max(width, Math.hypot(pos.getX(i), pos.getY(i)));
      depth = Math.max(depth, pos.getZ(i));
    }
    geo.dispose();
    return width / depth;
  });
  expect(samples[1]!).toBeGreaterThan(2 * samples[0]!);
});
