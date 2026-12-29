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
  const count = [0, 5, 11, 16][detail]!;
  g.castsShadow = false;
  for (let i = 0; i < count; i++) {
    const age = hashInts01(seed, i, 17);
    const a = phase + 2 * Math.PI * (i + .35 * age) / count;
    const anchor = radial(a, .69 * radius, height * .27).add(center);
    const stem = radial(a + .25 * (age - .5), radius * (.34 + age * .16), -height * (.51 + .37 * age));
    const tip = shade.clone().lerp(sun, .29 + .24 * age);
    g.drape(anchor, stem, radius * Math.min(.44, 4.1 / count), [shade, tip],
      { bend: center.y * .022, roll: .43 * (age - .5), round: true });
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
  const shoulder = waist.clone().lerp(fork, .72);
  shoulder.x += pine ? .14 : -.06;
  g.trunk([[new THREE.Vector3(), root], [waist, root * .79], [shoulder, neck * .92],
    [fork, neck * 1.11], [leader, .11]], wood);
  if (detail > 1) {
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094 + .51;
      const foot = radial(a, root * .83, .237);
      g.tuft(foot, new THREE.Vector3(root * .39, .237, root * .37),
        [wood.clone().multiplyScalar(.57), wood], [5, 2], [0]);
    }
  }
  // Five unequal lower limbs, a shoulder and a leader. Leave windows
  // between shoulders, especially where the pale dragon forks divide.
  for (let i = 0; i < 7; i++) {
    const habit = hashInts01(seed, i, 19);
    const [a, spread, rise, radius] = scaffolds[id][i]!;
    const height = radius * (pine ? .52 : dragon ? .68 : .77);
    const center = radial(a, spread, rise);
    const joint = radial(a + .49 * (habit - .5), spread * .63, rise - height * .94);
    const origin = fork.clone().lerp(leader, i * .073);
    if (detail) {
      g.branch(origin, joint, [neck * .54, .092], wood, { sides: 5 });
      g.branch(joint, center, [.10, .046], wood, { sides: 4 });
    } else g.branch(origin, center, [.139, .044], wood, { sides: 3 });
    const low = shade.clone().multiplyScalar(.59 + i * .056);
    const high = shade.clone().lerp(sun, .57 + habit * .19 + i * .04);
    const sides = [5, 6, 8, 10][detail]!, rings = [3, 4, 4, 5][detail]!;
    g.tuft(center, new THREE.Vector3(radius, height, radius * .94),
      [low, high], [sides, rings], [rise * .022, -.22, .93]);
    if (detail) {
      boughs.push(new THREE.Sphere(center, radius));
      skirt(g, center, [radius, height, a], [low, high], { detail, seed: seed + i * 41 });
    }
  }
  return fitTree(g, bounds, boughs);
}
