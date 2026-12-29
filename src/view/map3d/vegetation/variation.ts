import * as THREE from 'three';
import { hashInts01 } from '../../../core/base/hash';
import { composeInstance, writeMatrix, type InstanceGroup } from '../layers/object-layer';

const narrow = new THREE.Vector3(.78, 1, .92);
const spreading = new THREE.Vector3(1, .84, .84);
// Pair narrow upright leaders with broad, lower sprays and oval forms.
// At strides of two, three, six, seven and ten cells on either axis,
// and for staggered rows (10,±2), the nearest integer stays over
// .238 turns away. Jitter leaves a full fifth between neighbours
// without inspecting the row or its slot order.
const flowerHabits = [
  new THREE.Vector3(1, 1, 1),
  new THREE.Vector3(.84, .99, .69),
  new THREE.Vector3(1, .88, .92),
  new THREE.Vector3(.71, 1, .94),
  new THREE.Vector3(.91, .97, 1),
];
function flowerHabit(x: number, z: number): THREE.Vector3 {
  const phase = (x * .22431 - z * .242176) / 8 + .034 * hashInts01(89, x, z);
  return flowerHabits[Math.floor((phase - Math.floor(phase)) * flowerHabits.length)]!;
}

// A jittered two-dimensional irrational sequence keeps successive
// planting sites at different stages of growth, even in straight rows.
// Work in whole cells with the same eighth-cell precision as the yaw.
function growth(x: number, z: number, noise: number): number {
  const phase = (x * .754877666 + z * .569840291) / 8 + .33 * (noise - .5);
  const age = phase - Math.floor(phase);
  return age * age * (3 - 2 * age);
}

// Fruit trees range from slender upright leaders to broad low forks.
// No component grows past the catalog dimensions, including during picks.
const fruitHabits = [
  new THREE.Vector3(.78, 1, .91),
  new THREE.Vector3(.95, .91, .76),
  new THREE.Vector3(.89, .96, .98),
  new THREE.Vector3(1, .87, .91),
];
// The fruit hang from these same branches. A tall, narrow transform
// stretches the fruit and blocks furniture behind a mature tree, so keep
// the four mango profiles closer to the broad, low end of the range.
const mangoHabits = [
  new THREE.Vector3(.92, .91, .98),
  new THREE.Vector3(.97, .93, .89),
  new THREE.Vector3(.96, .90, .99),
  new THREE.Vector3(1, .87, .91),
];
// The phase step stays over a quarter turn from an integer, even with
// jitter, in both dense rows (2,3) and widely spaced avenues (6).
function orchardHabit(x: number, z: number, apple: boolean, mango: boolean): THREE.Vector3 {
  const noise = hashInts01(89, x, z);
  // Keep the spread of the low apple boughs over adjoining flower beds.
  if (mango) {
    const phase = (x * .22540333 + z * .21779) / 8 + .045 * noise;
    return mangoHabits[Math.floor((phase - Math.floor(phase)) * mangoHabits.length)]!;
  }
  const phase = apple ? noise : (x * .15849365 + z * .19098301) / 8 + .06 * noise;
  return fruitHabits[Math.floor((phase - Math.floor(phase)) * fruitHabits.length)]!;
}
// Pair upright leaders with wind-pruned and spreading crowns. Phase
// steps stay out of the same sixth for 2, 3 and 6 cell rows on either
// axis. Keep the stem on its original site at every detail level.
const skyline = [
  new THREE.Vector3(.73, 1, .89), new THREE.Vector3(.97, .89, .84),
  new THREE.Vector3(.96, .98, 1), new THREE.Vector3(.84, .94, .92),
  new THREE.Vector3(1, .90, .99), new THREE.Vector3(.87, 1, .78),
];
function skylineHabit(x: number, z: number): THREE.Vector3 {
  const phase = (x * .2098 + z * .2196) / 8 + .051 * hashInts01(174,x,z);
  return skyline[Math.floor((phase - Math.floor(phase)) * skyline.length)]!;
}
const canonical = new THREE.Matrix4();
const individual = new THREE.Matrix4();

function matches(values: ArrayLike<number>, slot: number, matrix: THREE.Matrix4): boolean {
  for (let j = 0; j < 16; j++) {
    if (values[16 * slot + j] !== Math.fround(matrix.elements[j]!)) return false;
  }
  return true;
}

/** Only transform canonical tree slots. Hidden layers, placement effects and active
 * tweens own their temporary matrices. The same matrix drives shadows and raycasts.
 * Position seeds survive batch compaction, object loading order and quality changes. */
export function varyTrees(group: InstanceGroup, restore = false): void {
  const { mesh, instances } = group;
  const orchard = mesh.name === 'm:tree-apple' || mesh.name === 'm:tree-plum';
  const flowering = mesh.name === 'm:tree-peach';
  const conifer = mesh.name === 'm:tree-fir';
  const golden = mesh.name === 'm:tree-ginkgo';
  const mango = mesh.name === 'm:tree-mango';
  const umbrella = mesh.name === 'm:tree-baobab' || mesh.name === 'm:tree-dragonblood'
    || mesh.name === 'm:tree-welcoming-pine';
  for (let i = 0; i < mesh.count; i++) {
    const inst = instances[i];
    if (!inst) continue;
    const x = Math.round(inst.x * 8), z = Math.round(inst.z * 8);
    composeInstance(canonical, inst);
    const array = mesh.instanceMatrix.array;
    if (!restore && !matches(array, i, canonical)) continue;
    const angle = hashInts01(194, x, z) * 2 * Math.PI;
    // Keep mature orchard crowns closer to their full catalog spread
    // while retaining the four directional habits and trunk heights.
    const noise = hashInts01(36, x, z);
    const age = flowering || mango || umbrella || conifer || golden ? growth(x, z, noise) : noise;
    const minWidth = orchard ? .95 : mango ? .915 : .88;
    const width = (minWidth + hashInts01(137, x, z) * (1 - minWidth)) * (flowering ? .914 + .086 * age : 1);
    const height = conifer ? .69 + .31 * age : golden ? .76 + .24 * age : flowering ? .68 + .32 * age : mango || umbrella ? .81 + .19 * age : .86 + .14 * age;
    composeInstance(individual, inst, angle + inst.rotationY, width, height);
    // Use the same transforms for the colour pass, picking and shadows.
    if (flowering) {
      individual.scale(flowerHabit(x, z));
    } else if (golden || conifer) {
      individual.scale(skylineHabit(x,z));
    } else if (umbrella || mesh.name === 'm:tree-flame') {
      const shape = Math.floor(hashInts01(64, x, z) * 3);
      if (shape === 0) individual.scale(narrow);
      else if (shape === 1) individual.scale(spreading);
    } else if (orchard || mango || mesh.name === 'm:tree-avocado') {
      individual.scale(orchardHabit(x, z, mesh.name === 'm:tree-apple', mango));
    }
    if (restore && !matches(array, i, individual)) continue;
    writeMatrix(group, i, restore ? canonical : individual);
  }
}
