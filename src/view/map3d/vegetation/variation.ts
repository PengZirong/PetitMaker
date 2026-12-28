import * as THREE from 'three';
import { hashInts01 } from '../../../core/base/hash';
import { composeInstance, writeMatrix, type InstanceGroup } from '../layers/object-layer';

const narrow = new THREE.Vector3(0.85, 1, 0.94);
const spreading = new THREE.Vector3(1, 0.91, 0.86);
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
    const width = 0.88 + hashInts01(137, x, z) * 0.12;
    const height = 0.86 + hashInts01(36, x, z) * 0.14;
    composeInstance(individual, inst, angle + inst.rotationY, width, height);
    // Three stable aspect ratios change the outline from one flowering or
    // golden tree to the next, using the same transforms for picking and shadows.
    if (mesh.name === 'm:tree-peach' || mesh.name === 'm:tree-ginkgo' || mesh.name === 'm:tree-flame') {
      const shape = Math.floor(hashInts01(64, x, z) * 3);
      if (shape === 0) individual.scale(narrow);
      else if (shape === 1) individual.scale(spreading);
    }
    if (restore && !matches(array, i, individual)) continue;
    writeMatrix(group, i, restore ? canonical : individual);
  }
}
