import * as THREE from 'three';
import { fnv1a32, hashInts01 } from '../../../core/base/hash';
import { fitTree, PlantShape, radial } from './shapes';
import type { TreeDetail } from './trees';

// Keep the distinct habits in the three catalog icons. A stout bottle
// trunk supports the baobab, a white fork the dragon tree and a bent
// leader the pine. Each crown is a single mesh shared by the grove.
const profiles = {
  'tree-baobab': { bark: '#ba8756', shade: '#1e4937', sun: '#9fc957', root: .66, neck: .37 },
  'tree-dragonblood': { bark: '#c7b59c', shade: '#384e24', sun: '#a9c352', root: .55, neck: .29 },
  'tree-welcoming-pine': { bark: '#876044', shade: '#164739', sun: '#72aa4d', root: .46, neck: .19 },
};

type UmbrellaTree = keyof typeof profiles;

// Angle, reach, rise and lobe radius. A long pine arm grows out over
// the shorter tiers on one side. A baobab rises on two forked shoulders.
// Different elevations leave windows in each silhouette after rotation.
const scaffolds = {
  'tree-welcoming-pine': [
    [1.42, 1.49, 1.89, .79], [1.02, .96, 2.26, .69], [4.52, 1.13, 2.48, .91],
    [2.98, .93, 2.63, .75], [5.94, .92, 2.88, .74], [2.28, .61, 3.04, .68], [4.86, .24, 3.37, .99],
  ],
  'tree-baobab': [
    [.34, 1.20, 2.31, .91], [2.02, .97, 2.61, .84], [3.61, 1.19, 2.48, .76],
    [4.99, .88, 2.54, .87], [3.99, .91, 3.02, .83], [.52, .64, 2.91, .63], [2.51, .27, 3.4, .99],
  ],
  'tree-dragonblood': [
    [.27, 1.28, 2.61, .62], [1.67, 1.03, 2.87, .67], [2.73, 1.26, 2.73, .65],
    [4.32, 1.11, 2.57, .72], [5.66, .88, 2.86, .71], [3.21, .62, 3.21, .74], [1.28, .21, 3.27, .87],
  ],
} as const;

function skirt(g: PlantShape, center: THREE.Vector3, [radius, height, phase]: [number, number, number],
  [shade, sun]: [THREE.Color, THREE.Color], { detail, seed }: { detail: TreeDetail; seed: number }): void {
  // Stagger the upper leaves between the lower blades. Root the upper
  // row under the shoulder so the overhanging lip reads from above too.
  const lower = [0, 7, 10, 14][detail]!;
  const upper = [0, 0, 6, 10][detail]!;
  g.castsShadow = false;
  for (let row = 0; row < 2; row++) {
    const count = row ? upper : lower;
    for (let i = 0; i < count; i++) {
      const age = hashInts01(seed, i, 17 + row);
      const a = phase + row * .93 + 2 * Math.PI * (i + .37 * age) / count;
      const outer = Math.cos(a - phase);
      const root = radial(a, radius * (row ? .31 : .655), height * (row ? .68 : .15)).add(center);
      const reach = radius * ((row ? .48 : .377) + age * .156 + .056 * outer);
      const drop = height * ((row ? .28 : .57) + .23 * age + .13 * Math.sin(a * 2 + phase));
      const axis = radial(a + .52 * (age - .5), reach, -drop);
      const tip = shade.clone().lerp(sun, .33 + .31 * age + .22 * row).multiplyScalar(.93 + .18 * outer);
      const half = radius * Math.min(.473, (row ? 2.97 : 4.07) / count);
      g.drape(root, axis, half, [shade, tip],
        { bend: center.y * .022, roll: .54 * (age - .5), round: true, spoon: true });
    }
  }
  g.castsShadow = true;
}

export function umbrellaCrown(id: UmbrellaTree, bounds: THREE.Box3, detail: TreeDetail): THREE.BufferGeometry {
  const profile = profiles[id];
  const pine = id === 'tree-welcoming-pine', dragon = id === 'tree-dragonblood';
  const wood = new THREE.Color(profile.bark), shade = new THREE.Color(profile.shade);
  const sun = new THREE.Color(profile.sun), seed = fnv1a32(id);
  const g = new PlantShape(), boughs: THREE.Sphere[] = [];
  const fork = new THREE.Vector3(pine ? .23 : -.09, pine ? 1.47 : 1.88, .07);
  const waist = new THREE.Vector3(pine ? -.14 : .046, .51, -.05);
  const leader = new THREE.Vector3(pine ? -.08 : .12, 3.19, 0);
  const { root, neck } = profile;
  const bottle = detail > 1 && id === 'tree-baobab';
  const shoulder = waist.clone().lerp(fork, .72);
  shoulder.x += pine ? .14 : -.06;
  const base: [THREE.Vector3, number][] = [[new THREE.Vector3(), bottle ? .568 : root]];
  if (detail > 1) base.push([waist.clone().multiplyScalar(bottle ? .39 : .32), root * (bottle ? 1.04 : 1.135)]);
  g.trunk([...base, [waist, root * (bottle ? .69 : .79)], [shoulder, neck * .92],
    [fork, neck * 1.11], [leader, .11]], wood, detail > 1);
  if (bottle) {
    g.castsShadow = false;
    const green = new THREE.Color('#41672a'), lime = new THREE.Color('#c3d65a');
    for (const a of [.93, 3.21, 5.24]) {
      g.leaf(radial(a,.699,0), radial(a+.64,.192,.257+.073*Math.cos(a)), .097, [green,lime], [.018]);
    }
    g.castsShadow = true;
  }
  // Five unequal lower limbs, a shoulder and a leader. Leave windows
  // between shoulders, especially where the pale dragon forks divide.
  for (let i = 0; i < 7; i++) {
    const habit = hashInts01(seed, i, 19);
    const [a, spread, rise, radius] = scaffolds[id][i]!;
    const height = radius * (pine ? .49 : dragon ? .62 : .68) * (.86 + .27 * habit);
    const center = radial(a, spread, rise);
    const joint = radial(a + .49 * (habit - .5), spread * .63, rise - height * .94);
    const origin = fork.clone().lerp(leader, i * .073);
    if (detail) {
      g.branch(origin, joint, [neck * .54, .092], wood, { sides: i < 3 ? 5 : 4 });
      // The last, thin segment disappears inside the foliage shell.
      g.branch(joint, center, [.10, .046], wood, { sides: 3 });
    } else g.branch(origin, center, [.139, .044], wood, { sides: 3 });
    const low = shade.clone().multiplyScalar(.59 + i * .056);
    const high = shade.clone().lerp(sun, .57 + habit * .19 + i * .04);
    const sides = [5, 5, 6, 8][detail]!, rings = detail ? 4 : 3;
    g.tuft(center, new THREE.Vector3(radius * (detail ? .927 : 1.06), height, radius * (detail ? .872 : 1)),
      [low, high], [sides, rings], [rise * .022, -.22, .93]);
    if (detail) {
      boughs.push(new THREE.Sphere(center, radius));
      skirt(g, center, [radius, height, a], [low, high], { detail, seed: seed + i * 41 });
    }
  }
  return fitTree(g, bounds, boughs);
}
