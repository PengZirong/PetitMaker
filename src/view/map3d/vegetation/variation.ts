import * as THREE from 'three';
import { hashInts01 } from '../../../core/base/hash';
import { composeInstance, writeMatrix, type InstanceGroup } from '../layers/object-layer';

const narrow = new THREE.Vector3(.78, 1, .92);
const spreading = new THREE.Vector3(1, .84, .84);
// Fruit trees range from slender upright leaders to broad low forks.
// No component grows past the catalog dimensions, including during picks.
const fruitHabits = [
  new THREE.Vector3(.78, 1, .91),
  new THREE.Vector3(.95, .91, .76),
  new THREE.Vector3(.89, .96, .98),
  new THREE.Vector3(1, .87, .91),
];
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
    const orchard = mesh.name === 'm:tree-apple' || mesh.name === 'm:tree-plum';
    const flowering = mesh.name === 'm:tree-peach';
    const minWidth = orchard ? .95 : flowering ? .82 : .88;
    const width = minWidth + hashInts01(137, x, z) * (1 - minWidth);
    // Mix juveniles and mature leaders through a row without changing
    // the planting cell or giving a tree different sizes between LODs.
    const maturity = hashInts01(36, x, z);
    const height = flowering ? .766 + .234 * maturity : .86 + .14 * maturity;
    composeInstance(individual, inst, angle + inst.rotationY, width, height);
    // Three stable aspect ratios change the outline from one flowering or
    // golden tree to the next, using the same transforms for picking and shadows.
    if (mesh.name === 'm:tree-peach' || mesh.name === 'm:tree-ginkgo' || mesh.name === 'm:tree-flame'
      || mesh.name === 'm:tree-fir' || mesh.name === 'm:tree-baobab'
      || mesh.name === 'm:tree-dragonblood' || mesh.name === 'm:tree-welcoming-pine') {
      const shape = Math.floor(hashInts01(64, x, z) * 3);
      if (shape === 0) individual.scale(narrow);
      else if (shape === 1) individual.scale(spreading);
    } else if (orchard || mesh.name === 'm:tree-mango' || mesh.name === 'm:tree-avocado') {
      individual.scale(fruitHabits[Math.floor(hashInts01(89, x, z) * fruitHabits.length)]!);
    }
    if (restore && !matches(array, i, individual)) continue;
    writeMatrix(group, i, restore ? canonical : individual);
  }
}
