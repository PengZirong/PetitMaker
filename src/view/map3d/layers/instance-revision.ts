import type { InstancedMesh, Vector3 } from 'three';
import type { InstanceGroup } from './object-layer';

/** A small derivative batch can be reused as long as the exact set of
 * source slots, transforms, visibility and spatial window still match.
 * Compare mesh identity too. Growth replaces a mesh with a fresh version. */
export class InstanceRevision {
  private slots: { key: string; mesh: InstancedMesh; geometry: InstancedMesh['geometry']; version: number; count: number; visible: boolean }[] = [];
  private x = NaN;
  private y = NaN;
  private z = NaN;
  private mode = -1;

  changed(groups: ReadonlyMap<string, InstanceGroup>, center: Vector3, mode: number): boolean {
    let dirty = this.x !== center.x || this.y !== center.y || this.z !== center.z || this.mode !== mode;
    this.x = center.x;
    this.y = center.y;
    this.z = center.z;
    this.mode = mode;
    let index = 0;
    for (const [key, {mesh}] of groups) {
      const slot = this.slots[index];
      const { version } = mesh.instanceMatrix;
      if (!slot || slot.mesh !== mesh || slot.geometry !== mesh.geometry || slot.key !== key || slot.version !== version ||
          slot.count !== mesh.count || slot.visible !== mesh.visible) {
        this.slots[index] = { key, mesh, geometry: mesh.geometry, version, count: mesh.count, visible: mesh.visible };
        dirty = true;
      }
      index++;
    }
    if (index !== this.slots.length) {
      dirty = true;
      this.slots.length = index;
    }
    return dirty;
  }
}
