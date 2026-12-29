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
  g.trunk([[new THREE.Vector3(), root], [waist, root * .76], [fork, neck], [leader, .11]], wood);
  if (detail > 1) {
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257;
      g.branch(waist.clone().add(radial(a, root * .49, 0)), radial(a + .12, root * 1.27, .025),
        [root * .26, .025], wood, { sides: 4 });
    }
  }
  // Five unequal lower limbs, a shoulder and a leader. Leave windows
  // between shoulders, especially where the pale dragon forks divide.
  for (let i = 0; i < 7; i++) {
    const habit = hashInts01(seed, i, 19);
    const a = i * 2.39996 + .57 * habit;
    const spread = i === 6 ? .12 : i === 5 ? .64 : .9 + .43 * habit;
    const radius = (dragon ? .53 : .69) + .15 * hashInts01(seed, i, 9) + (i === 6 ? .2 : 0);
    const height = radius * (pine ? .61 : dragon ? .76 : .71);
    const rise = (pine ? 2.03 : 2.57) + (pine ? .19 : .106) * i + .24 * (habit - .5);
    const center = radial(a, spread, rise);
    const joint = radial(a + .36 * (habit - .5), spread * .63, rise - height * .97);
    const origin = fork.clone().lerp(leader, i * .073);
    if (detail) {
      g.branch(origin, joint, [neck * .54, .092], wood, { sides: 5 });
      g.branch(joint, center, [.10, .046], wood, { sides: 4 });
    } else g.branch(origin, center, [.139, .044], wood, { sides: 3 });
    const low = shade.clone().multiplyScalar(.71 + i * .052);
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
