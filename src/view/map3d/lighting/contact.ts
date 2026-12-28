import * as THREE from 'three';
import type { InstanceGroup } from '../layers/object-layer';
import { SPAN_DECK_CLEARANCE, WATER_RECESS } from '../geometry/coords';

/** Contact is a small translucent footprint, depth-tested like the actual object.
 * Reuse visible transforms, including hidden slots. No additional picking surfaces. */
export class ContactLayer {
  // A footprint type cannot be inferred from scale: short bridges and broad
  // trees may have identical transforms, but need different shadow rolloffs.
  private readonly kind = new THREE.InstancedBufferAttribute(new Float32Array(768), 1)
    .setUsage(THREE.DynamicDrawUsage);
  private readonly extent = new THREE.Vector3();
  private readonly plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  private readonly material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vertexShader: `
      varying vec2 coord;
      varying float shape;
      attribute float footprint;
      void main() {
        coord = uv * 2. - 1.;
        shape = footprint;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 coord;
      varying float shape;
      void main() {
        float root = 1.-smoothstep(.12,1.,length(coord));
        vec2 edge = abs(coord);
        float deck = (1.-smoothstep(.62,1.,edge.x)) * (1.-smoothstep(.36,1.,edge.y));
        float base = 1.-smoothstep(.67,1.,length(max(edge-.55,vec2(0.)))+.55);
        float strength = shape < .5 ? .47*root : (shape < 1.5 ? .69*deck : .39*base);
        vec3 ink = shape == 1. ? vec3(.008,.059,.071) : vec3(.028,.021,.032);
        gl_FragColor = vec4(ink,strength);
        #include <colorspace_fragment>
      }`,
  });
  private readonly shadows = new THREE.InstancedMesh(this.plane, this.material, 768);
  private readonly local = new THREE.Matrix4();
  private readonly world = new THREE.Matrix4();
  private readonly eye = new THREE.Vector3();

  constructor(private scene: THREE.Scene) {
    this.plane.setAttribute('footprint', this.kind);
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
      const house = /^m:(building-|facility-)/.test(key);
      if (!group.mesh.visible || !(house || bridge || tree || /lamp|streetlight|umbrella|bench/.test(key))) continue;
      if (house) {
        if (!group.geo.boundingBox) group.geo.computeBoundingBox();
        group.geo.boundingBox!.getSize(this.extent);
        this.local.makeScale(this.extent.x + .48, 1, this.extent.z + .48);
      } else {
        const size = tree ? 1.25 : .73;
        this.local.makeScale(bridge ? 1.17 : size, 1, bridge ? 2.68 : size);
      }
      this.local.setPosition(0, (bridge ? -SPAN_DECK_CLEARANCE - WATER_RECESS + .018 : 0) + .006, 0);
      for (let i = 0; i < group.mesh.count && mesh.count < mesh.instanceMatrix.count; i++) {
        group.mesh.getMatrixAt(i, this.world);
        if (this.world.elements[5] === 0 || this.eye.setFromMatrixPosition(this.world).distanceToSquared(focus) > 2304) continue;
        this.kind.setX(mesh.count, house ? 2 : bridge ? 1 : 0);
        this.world.multiply(this.local);
        // Project towards the down-sun bank, in world axes regardless of the
        // span rotation. The translucent water receives no depth of its own.
        if (bridge) {
          this.world.elements[12] += .26;
          this.world.elements[14] -= .18;
        }
        mesh.setMatrixAt(mesh.count++, this.world);
      }
    }
    if (mesh.count) {
      this.kind.needsUpdate = true;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    this.scene.remove(this.shadows);
    this.shadows.dispose();
    this.material.dispose();
    this.plane.dispose();
  }
}
