import * as THREE from 'three';

// A batch of horizontal sheets with the same winding has a constant
// facing from above the highest one, even on different terraces. Only
// one of Three's back/front passes can contribute. Keep that pass exactly,
// including FLIP_SIDED for the normal bias and ranked depth on back faces.
const identity = new THREE.Matrix4();
export function drawLevelSheet(mesh: THREE.Mesh, enabled: () => boolean): void {
  const pos = mesh.geometry.getAttribute('position'), index = mesh.geometry.index;
  if (!index || !pos.count) return;
  let level = -Infinity;
  let winding = 0;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i+1), c = index.getX(i+2);
    const h = pos.getY(a);
    if (h !== pos.getY(b) || h !== pos.getY(c)) return;
    level = Math.max(level,h);
    const y = (pos.getZ(b)-pos.getZ(a))*(pos.getX(c)-pos.getX(a))
      - (pos.getX(b)-pos.getX(a))*(pos.getZ(c)-pos.getZ(a));
    if (!y) continue;
    if (winding && winding * y < 0) return;
    winding = Math.sign(y);
  }
  if (!winding) return;

  const before = mesh.onBeforeRender, after = mesh.onAfterRender;
  let selected = false;
  mesh.onBeforeRender = function (...args) {
    before.apply(this,args);
    const [, , camera, , material] = args;
    if (!enabled() || material !== this.material || material.side !== THREE.DoubleSide ||
        !(camera instanceof THREE.PerspectiveCamera) || !this.matrixWorld.equals(identity) ||
        camera.matrixWorld.elements[13] <= level + .001) return;
    material.side = winding > 0 ? THREE.FrontSide : THREE.BackSide;
    material.needsUpdate = true;
    selected = true;
  };
  // Other chunks share this material. Restore it before the next object,
  // including during a Classic comparison or a picking pass.
  mesh.onAfterRender = function (...args) {
    if (selected) {
      selected = false;
      args[4].side = THREE.DoubleSide;
      args[4].needsUpdate = true;
    }
    after.apply(this,args);
  };
}
