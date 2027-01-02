import * as THREE from 'three';
import { expect, it } from 'vitest';
import { composeInstance } from '../../../view/map3d/layers/object-layer';
import { BARK_MARK, FRUIT_SKIN } from '../../../view/map3d/vegetation/shapes';
import { crown } from '../../../view/map3d/vegetation/trees';
import { varyTrees } from '../../../view/map3d/vegetation/variation';

const box = new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 4, 1));

it('breaks up the skyline of regularly spaced flowering rows without moving the hit slots', () => {
  const geo = crown('tree-peach', box, 2)!;
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  for (const [dx, dz] of [[3, 0], [0, 3], [2, 2]] as const) {
    const instances = Array.from({ length: 20 }, (_, i) => ({
      x: dx * i - 32, y: 0, z: dz * i - 26.5, rotationY: .4,
      scaleX: 1, scaleY: 1, scaleZ: 1, color: [1, 1, 1] as const,
    }));
    const mesh = new THREE.InstancedMesh(geo, material, instances.length);
    mesh.name = 'm:tree-peach';
    const group = { geo, mesh, isModel: true, capacity: instances.length, instances, boundsStale: false };
    const matrix = new THREE.Matrix4();
    instances.forEach((inst, i) => mesh.setMatrixAt(i, composeInstance(matrix, inst)));
    const original = mesh.instanceMatrix.array.slice();
    varyTrees(group);
    const heights = instances.map(({ x, z }, i) => {
      mesh.getMatrixAt(i, matrix);
      const scale = new THREE.Vector3().setFromMatrixScale(matrix);
      expect(Math.max(scale.x, scale.y, scale.z)).toBeLessThanOrEqual(1.00001);
      const ray = new THREE.Raycaster(new THREE.Vector3(x, 6, z), new THREE.Vector3(0, -1, 0));
      expect(ray.intersectObject(mesh)[0]?.instanceId).toBe(i);
      return scale.y;
    });
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(.27);
    expect(heights.filter((h, i) => i > 0 && Math.abs(h - heights[i-1]!) > .1).length).toBeGreaterThan(6);
    varyTrees(group, true);
    expect(mesh.instanceMatrix.array).toEqual(original);
    mesh.dispose();
  }
  geo.dispose();
  material.dispose();
});

it('keeps the flowering and umbrella trees within budget with a continuous root flare', () => {
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  for (const id of ['tree-peach', 'tree-baobab', 'tree-welcoming-pine', 'tree-dragonblood']) {
    for (const detail of [1, 2, 3] as const) {
      const geo = crown(id, box, detail)!;
      const tree = new THREE.Mesh(geo, material);
      // Compare the colour mesh and the caster prefix against the previous models.
      const flower = id === 'tree-peach';
      const full = flower ? [372, 1389, 2053, 3525] : [246, 617, 941, 1340];
      const shadow = flower ? [262, 426, 512, 736] : [246, 400, 500, 710];
      expect(geo.index!.count / 3).toBeLessThan(full[detail]!);
      expect(geo.userData.shadowCount / 3).toBeLessThan(shadow[detail]!);
      if (detail > 1) {
        for (let i = 0; i < 24; i++) {
          const a = Math.PI * i / 12;
          const direction = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
          const width = [.023, .16, .49].map(y => {
            // Ignore the three grass blades that emerge beside the trunk.
            const flex = geo.getAttribute('aFlex');
            const hits = new THREE.Raycaster(new THREE.Vector3(0, y, 0), direction).intersectObject(tree)
              .filter(({ face }) => face && !flex.getX(face.b) && !flex.getX(face.c));
            expect(hits).toHaveLength(1);
            return hits[0]!.distance;
          });
          expect(width[1]).toBeGreaterThan(width[2]!);
        }
      }
      geo.dispose();
    }
  }
  material.dispose();
});

it('tapers the bark chips without folding a ring into the foot of the fruit tree', () => {
  for (const id of ['tree-mango', 'tree-apple', 'tree-plum']) {
    const geo = crown(id, box, 2)!;
    const pos = geo.getAttribute('position');
    // Ten trunk rings precede the branches, with two pairs framing the exposed wood.
    const sides = 16;
    const widths = [];
    for (let i = 0; i < sides; i++) {
      const y = (j: number) => pos.getY(j * sides + i);
      expect(y(0)).toBeCloseTo(0);
      for (let j = 1; j < 10; j++) expect(y(j)).toBeGreaterThan(y(j-1));
      widths.push(y(6) - y(5));
    }
    expect(Math.max(...widths)).toBeGreaterThan(2 * Math.min(...widths));
    geo.dispose();
  }
});

it('rolls each fruit-tree toe into an arched bark plate without adding faces or gaps', () => {
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  const sides = 16;
  for (const [id, budget] of [['tree-mango', 3095], ['tree-apple', 2911], ['tree-plum', 2908]] as const) {
    const geometry = crown(id, box, 3)!;
    expect(geometry.index!.count / 3).toBeLessThanOrEqual(budget);
    const color = geometry.getAttribute('color');
    const pos = geometry.getAttribute('position');
    for (let i = 0; i < sides; i += 4) {
      // Each lobe catches light above its two neighbouring creases.
      const arch = 2 * sides + i;
      expect(pos.getY(arch) - pos.getY(arch + 2)).toBeGreaterThan(.06);
      expect(color.getX(arch)).toBeGreaterThan(1.5 * color.getX(arch + sides));
    }
    // Packet order depends on the height of the crown. The ten stock
    // rings still own the same vertices, wherever the triangles land.
    const bark: number[] = [];
    const index = geometry.index!;
    for (let i = 0; i < index.count; i += 3) {
      const face = [index.getX(i), index.getX(i+1), index.getX(i+2)];
      if (face.every(v => v < 10*sides)) bark.push(...face);
    }
    expect(bark).toHaveLength(9 * sides * 6);
    geometry.setIndex(bark);
    const mesh = new THREE.Mesh(geometry, material);
    for (let i = 0; i < 32; i++) {
      const a = (i + .17) * Math.PI / 16;
      const direction = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      for (const y of [.06, .22, .28, .35, .41, .72, .83]) {
        expect(new THREE.Raycaster(new THREE.Vector3(0, y, 0), direction).intersectObject(mesh)).toHaveLength(1);
      }
    }
    geometry.dispose();
  }
  material.dispose();
});

it('reserves the bark and fruit surface coordinates for the orchard', () => {
  for (const id of ['tree-mango', 'tree-apple', 'tree-plum', 'tree-avocado', 'tree-peach', 'tree-fir',
    'tree-flame', 'tree-welcoming-pine', 'tree-dragonblood', 'tree-baobab', 'tree-ginkgo']) {
    const orchard = ['tree-mango', 'tree-apple', 'tree-plum'].includes(id);
    const geo = crown(id, box, 2)!;
    const pos = geo.getAttribute('position');
    const paint = geo.getAttribute('aLeafPaint');
    let bark = 0, cheek = 0, lowest = Infinity;
    for (let i = 0; i < paint.count; i++) {
      if (paint.getZ(i) === BARK_MARK) bark++;
      if (paint.getZ(i) === FRUIT_SKIN) {
        cheek = Math.max(cheek, Math.hypot(paint.getX(i), paint.getY(i)));
        lowest = Math.min(lowest, pos.getY(i));
      }
    }
    expect(bark).toBe(orchard ? 16 * 10 : 0);
    expect(cheek > .85).toBe(orchard);
    if (orchard && id !== 'tree-mango') expect(lowest).toBeGreaterThan(1.25);
    geo.dispose();
  }
});

it('separates adjacent fruit and flower crown profiles in dense rows and wide avenues and staggered peach rows', () => {
  const geo = new THREE.BoxGeometry();
  const material = new THREE.MeshLambertMaterial();
  for (const [dx, dz] of [[2, 0], [3, 0], [0, 2], [0, 3], [6, 0], [0, 6],
    [7, 0], [0, 7], [10, 0], [0, 10], [10, 2], [10, -2], [1, 4], [3, 1]] as const) {
    const instances = Array.from({ length: 48 }, (_, i) => ({
      x: dx * i - 42, y: 0, z: dz * i - 55.5, rotationY: Math.PI,
      scaleX: 1, scaleY: 1, scaleZ: 1, color: [1, 1, 1] as const,
    }));
    const mesh = new THREE.InstancedMesh(geo, material, instances.length);
    const group = { mesh, geo, instances, boundsStale: false, capacity: mesh.count, isModel: true };
    const m = new THREE.Matrix4(), scale = new THREE.Vector3();
    instances.forEach((inst, i) => mesh.setMatrixAt(i, composeInstance(m, inst)));
    const original = mesh.instanceMatrix.array.slice();
    for (const name of ['m:tree-avocado', 'm:tree-mango', 'm:tree-plum', 'm:tree-peach']) {
      if ((dx + dz > 6 || (dx && dz)) && name !== 'm:tree-peach') continue;
      if (dx + dz === 6 && name !== 'm:tree-mango' && name !== 'm:tree-peach') continue;
      mesh.name = name;
      varyTrees(group);
      const aspects = instances.map((_, i) => {
        mesh.getMatrixAt(i, m);
        scale.setFromMatrixScale(m);
        if (name === 'm:tree-mango') expect(scale.y / Math.min(scale.x,scale.z)).toBeLessThan(1.15);
        return (scale.x / scale.z).toFixed(3);
      });
      expect(new Set(aspects).size).toBe(name === 'm:tree-peach' ? 5 : 4);
      expect(aspects.every((v, i) => v !== aspects[i - 1])).toBe(true);
      varyTrees(group, true);
      expect(mesh.instanceMatrix.array).toEqual(original);
    }
    mesh.dispose();
  }
  geo.dispose();
  material.dispose();
});

it('arches the baobab and golden root shoulders above a level footprint within the old triangle budget', () => {
  for (const [id, budget] of [['tree-baobab', 938], ['tree-ginkgo', 1436], ['tree-flame', 1616]] as const) {
    const geo = crown(id, box, 2)!;
    const pos = geo.getAttribute('position');
    const shoulders = [];
    for (let i = 0; i < 12; i++) {
      expect(pos.getY(i)).toBeCloseTo(0);
      shoulders.push(pos.getY(12 + i));
      expect(pos.getY(12 + i)).toBeGreaterThan(0);
      expect(pos.getY(12 + i)).toBeLessThan(pos.getY(24 + i));
    }
    expect(Math.max(...shoulders) - Math.min(...shoulders)).toBeGreaterThan(.06);
    expect(geo.index!.count / 3).toBeLessThan(budget);
    geo.dispose();
  }
});
