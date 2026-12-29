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
  const profiles = { 'm:tree-peach': 5, 'm:tree-ginkgo': 6, 'm:tree-fir': 6, 'm:tree-apple': 4, 'm:tree-mango': 4 };
  for (const [name, count] of Object.entries(profiles)) {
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
    expect(aspects.size, name).toBe(count);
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
  // At the lower shoulder the bent tip is still broad and only a short
  // cap remains. The silhouette must not end in a long conical point.
  const pos = geo.getAttribute('position');
  const point = (i: number) => new THREE.Vector3().fromBufferAttribute(pos, i);
  expect(point(8).distanceTo(point(12))).toBeGreaterThan(.58 * Math.max(size.x, size.z));
  expect(pos.getY(8) - pos.getY(0)).toBeLessThan(.105 * size.y);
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

it('keeps the centre of the ginkgo crown covered from every azimuth', () => {
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  for (const detail of [2, 3] as const) {
    const tree = new THREE.Mesh(crown('tree-ginkgo', box, detail)!, material);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      const eye = new THREE.Vector3(Math.sin(a), .87, Math.cos(a)).normalize();
      for (const x of [-.17, 0, .17]) {
        const target = new THREE.Vector3(x * Math.cos(a), 3.51, -x * Math.sin(a));
        const ray = new THREE.Raycaster(target.addScaledVector(eye, 5), eye.clone().negate());
        expect(ray.intersectObject(tree)[0]?.point.y).toBeGreaterThan(3.36);
      }
    }
    tree.geometry.dispose();
  }
  material.dispose();
});

it('leaves the flower centres exposed through the surrounding skirts from all sides', () => {
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  const tree = new THREE.Mesh(crown('tree-peach', box, 2)!, material);
  const geometry = tree.geometry, indices = geometry.index!;
  const position = geometry.getAttribute('position'), mask = geometry.getAttribute('aLeafPaint');
  // Find the common root of the five petal fans, excluding their pollen caps.
  const spokes = new Map<number, number>();
  for (let j = 0; j < indices.count; j += 3) {
    const root = indices.getX(j);
    if (mask.getZ(root) < 0) spokes.set(root, (spokes.get(root) ?? 0) + 1);
  }
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, eye = new THREE.Vector3(Math.sin(a), .51, Math.cos(a)).normalize();
    let exposed = 0;
    for (const [root, count] of spokes) {
      if (count < 20) continue;
      const target = new THREE.Vector3().fromBufferAttribute(position, root);
      const ray = new THREE.Raycaster(target.addScaledVector(eye, 5), eye.clone().negate());
      const hit = ray.intersectObject(tree)[0];
      if (hit?.face && hit.distance > 4.7 && mask.getZ(hit.face.a) < 0) exposed++;
    }
    expect(exposed).toBeGreaterThanOrEqual(8);
  }
  geometry.dispose();
  material.dispose();
});

it('roots every ginkgo fan inside at least one of the closed foliage shells', () => {
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  const direction = new THREE.Vector3(.07, 1, .13).normalize();
  for (const detail of [1, 2, 3] as const) {
    const g = crown('tree-ginkgo', box, detail)!;
    const paint = g.getAttribute('aLeafPaint'), pos = g.getAttribute('position'), index = g.index!;
    const shells: number[] = [];
    // Fan weights peak at .61. Every shell triangle has at least one
    // painted corner off the pole. Leave the fans themselves out of the ray test.
    for (let j = 0; j < index.count; j += 3) {
      const a = index.getX(j), b = index.getX(j+1), c = index.getX(j+2);
      if (Math.max(paint.getZ(a),paint.getZ(b),paint.getZ(c)) > .65) shells.push(a,b,c);
    }
    g.setIndex(shells);
    const mesh = new THREE.Mesh(g, material);
    let fans = 0;
    for (let i = 0; i < paint.count; i++) {
      if (Math.abs(paint.getZ(i) - .61) > .00001) continue;
      fans++;
      // Count exits minus entries so intersecting two overlapping
      // closed shells cannot cancel as they would in an odd-even test.
      const ray = new THREE.Raycaster(new THREE.Vector3().fromBufferAttribute(pos, i), direction);
      const winding = ray.intersectObject(mesh).reduce((n, hit) => n + Math.sign(hit.face!.normal.dot(direction)), 0);
      expect(winding).toBeGreaterThan(0);
    }
    expect(fans).toBeGreaterThan(0);
    g.dispose();
  }
  material.dispose();
});

it('models the three umbrella trees with distinct pickable crowns and reduced distant meshes', () => {
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  const silhouettes = new Set<string>();
  for (const id of ['tree-baobab', 'tree-welcoming-pine', 'tree-dragonblood']) {
    let previous = 0;
    for (const detail of [0, 1, 2, 3] as const) {
      const geometry = crown(id, box, detail)!;
      const triangles = geometry.index!.count / 3;
      expect(triangles).toBeGreaterThan(previous);
      expect(triangles).toBeLessThan([260, 650, 1000, 1400][detail]!);
      previous = triangles;
      expect(geometry.boundingBox!.max.y).toBeCloseTo(4);
      expect(geometry.boundingBox!.min.y).toBeGreaterThanOrEqual(-.001);
      expect(geometry.getAttribute('normal').array.every(Number.isFinite)).toBe(true);
      const ray = new THREE.Raycaster(new THREE.Vector3(0, 6, 0), new THREE.Vector3(0, -1, 0));
      expect(ray.intersectObject(new THREE.Mesh(geometry, mat))[0]?.point.y).toBeGreaterThan(3);
      if (detail === 2) silhouettes.add(geometry.getAttribute('position').array.join(','));
      geometry.dispose();
    }
  }
  expect(silhouettes.size).toBe(3);
  mat.dispose();
});

it('joins a lobed root to the narrower fruit-tree waist without an open side', () => {
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  for (const id of ['tree-apple', 'tree-plum', 'tree-mango']) {
    const tree = new THREE.Mesh(crown(id, box, 2)!, material);
    const sample = (height: number) => Array.from({ length: 24 }, (_, i) => {
      const a = i / 12 * Math.PI;
      const ray = new THREE.Raycaster(new THREE.Vector3(0, height, 0), new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
      return ray.intersectObject(tree)[0]?.distance ?? 0;
    });
    const foot = sample(.06), waist = sample(.64);
    expect(Math.min(...foot, ...waist)).toBeGreaterThan(.065);
    expect(Math.max(...foot) / Math.min(...foot)).toBeGreaterThan(1.21);
    expect(foot.reduce((a, b) => a + b)).toBeGreaterThan(waist.reduce((a, b) => a + b) * 1.21);
    tree.geometry.dispose();
  }
  material.dispose();
});

it('cups the inner petals between the pollen cap and the outer flower rim', () => {
  const shape = new PlantShape();
  shape.blossom(new THREE.Vector3(), new THREE.Vector3(0, 0, 1), 1.2, 1, { bend: .06, close: false });
  const g = shape.geometry(), pos = g.getAttribute('position');
  let tips = 0;
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getY(i));
    if (r > .42 && r < .67 && pos.getZ(i) > .24) tips++;
  }
  expect(tips).toBeGreaterThanOrEqual(5);
  expect(g.index!.count / 3).toBeLessThanOrEqual(55);
  g.dispose();
});

it('keeps a common mid-height fade anchor around the complete tree at every detail level', () => {
  for (const id of ['tree-apple', 'tree-mango', 'tree-peach', 'tree-ginkgo', 'tree-baobab']) {
    for (const level of [0,1,2,3] as const) {
      const g = crown(id, box, level)!;
      const fade = g.getAttribute('aObjFade'), pos = g.getAttribute('position');
      const center = new THREE.Vector3().fromBufferAttribute(fade,0);
      expect(center.toArray()).toEqual([0,2,0]);
      const radius = fade.getW(0);
      expect(radius).toBeLessThan(3);
      let error = 0;
      const vertex = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        error = Math.max(error, Math.abs(radius-fade.getW(i)), center.distanceTo(vertex.fromBufferAttribute(pos,i))-fade.getW(i));
      }
      expect(error).toBeLessThan(1e-5);
      g.dispose();
    }
  }
});
