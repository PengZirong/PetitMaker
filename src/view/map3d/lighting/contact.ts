import * as THREE from 'three';
import type { InstanceGroup } from '../layers/object-layer';
import { SPAN_DECK_CLEARANCE, WATER_RECESS } from '../geometry/coords';

/** Contact is a small translucent footprint, depth-tested like the actual object.
 * Reuse visible transforms, including hidden slots. No additional picking surfaces. */
export class ContactLayer {
  private readonly plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  private readonly material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vertexShader: `
      varying vec2 coord;
      varying float bridge;
      void main() {
        coord = uv * 2. - 1.;
        bridge = step(1.6, length(instanceMatrix[0].xyz) + length(instanceMatrix[2].xyz));
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 coord;
      varying float bridge;
      void main() {
        float strength = mix(1.-smoothstep(.18,1.,length(coord)),
          (1.-smoothstep(.72,1.,abs(coord.x)))*(1.-smoothstep(.36,1.,abs(coord.y))),bridge);
        gl_FragColor = vec4(mix(vec3(.032,.045,.037),vec3(.014,.088,.095),bridge),strength*.33);
        #include <colorspace_fragment>
      }`,
  });
  private readonly shadows = new THREE.InstancedMesh(this.plane, this.material, 768);
  private readonly local = new THREE.Matrix4();
  private readonly world = new THREE.Matrix4();
  private readonly eye = new THREE.Vector3();

  constructor(private scene: THREE.Scene) {
    this.shadows.frustumCulled = false;
    this.shadows.raycast = () => {};
    this.shadows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shadows.renderOrder = 4;
    this.shadows.count = 0;
    scene.add(this.shadows);
  }

  update(groups: ReadonlyMap<string, InstanceGroup>, focus: THREE.Vector3, enabled: boolean): void {
    const mesh = this.shadows;
    mesh.count = 0;
    if (!enabled) return;
    for (const [key, group] of groups) {
      const bridge = key.startsWith('m:bridge-');
      const tree = key.startsWith('m:tree-');
      if (!group.mesh.visible || !(bridge || tree || /lamp|streetlight/.test(key))) continue;
      const size = tree ? .77 : .48;
      this.local.makeScale(bridge ? 1.04 : size, 1, bridge ? 1.94 : size);
      this.local.setPosition(0, (bridge ? -SPAN_DECK_CLEARANCE - WATER_RECESS : 0) + .006, 0);
      for (let i = 0; i < group.mesh.count && mesh.count < mesh.instanceMatrix.count; i++) {
        group.mesh.getMatrixAt(i, this.world);
        if (this.world.elements[5] === 0 || this.eye.setFromMatrixPosition(this.world).distanceToSquared(focus) > 2304) continue;
        mesh.setMatrixAt(mesh.count++, this.world.multiply(this.local));
      }
    }
    if (mesh.count) mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.scene.remove(this.shadows);
    this.shadows.dispose();
    this.material.dispose();
    this.plane.dispose();
  }
}
