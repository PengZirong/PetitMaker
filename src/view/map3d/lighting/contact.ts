import { InstanceRevision } from '../layers/instance-revision';
import { daylight } from '../render-profiles/daylight';
import * as THREE from 'three';
import type { InstanceGroup } from '../layers/object-layer';
import { ROAD_DECAL_LIFT, SPAN_DECK_CLEARANCE, WATER_RECESS } from '../geometry/coords';

/** Contact is a small translucent footprint, depth-tested like the actual object.
 * Reuse visible transforms, including hidden slots. No additional picking surfaces. */
export class ContactLayer {
  // A footprint type cannot be inferred from scale: short bridges and broad
  // trees may have identical transforms, but need different shadow rolloffs.
  private readonly kind = new THREE.InstancedBufferAttribute(new Float32Array(1024), 1)
    .setUsage(THREE.DynamicDrawUsage);
  private readonly extent = new THREE.Vector3();
  private readonly center = new THREE.Vector3();
  private readonly plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  private readonly breeze = { value: new THREE.Vector2() };
  private readonly material = new THREE.ShaderMaterial({
    uniforms: { uBreeze: this.breeze },
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vertexShader: `
      varying vec2 coord;
      varying float vShape;
      uniform vec2 uBreeze;
      varying float vGust;
      attribute float footprint;
      void main() {
        coord = uv * 2. - 1.;
        vShape = footprint;
        vec4 world = instanceMatrix * vec4(position,1.);
        vGust = 0.;
        if (footprint >= 11.) {
          // Use the same undisturbed planting position and world wind
          // as leaf tips and shoots. Only the light fringe moves.
          vec2 origin = instanceMatrix[3].xz;
          float phase = dot(origin,vec2(.48,.32)) + uBreeze.x*1.72;
          // Match the second harmonic of the wind that rolls the leaf
          // normals. Opposite edges of the crown lean at different rates.
          vGust = sin(phase) + .33*sin(1.92*phase+coord.x*1.43+coord.y*2.1);
          bool tree = footprint == 11.;
          float height = tree ? 2.48 : .53;
          world.xz -= vec2(-.94,.23)*height/1.23;
          world.xz += vec2(.8,.31)*vGust*(tree ? .103 : .049);
        }
        gl_Position = projectionMatrix * modelViewMatrix * world;
      }`,
    fragmentShader: `
      varying float vGust;
      varying vec2 coord;
      varying float vShape;
      void main() {
        // Perspective interpolation can turn the same per-instance ID
        // into 2.9999998 on a neighbouring pixel. Recover the category
        // before branching so a circular root never leaks the box fallback.
        float shape = floor(vShape + .5);
        float root = 1.-smoothstep(.12,1.,length(coord));
        root = max(root, .47*(1.-smoothstep(.21,.91,length(coord*vec2(1.,1.51)))));
        vec2 edge = abs(coord);
        float deck = (1.-smoothstep(.43,1.,edge.x)) * (1.-smoothstep(.16,1.,edge.y));
        // Paired wooden anchors at either end. Overlap the deck shadow
        // without extending the solid band across the whole stream.
        vec2 anchor = (edge - vec2(.31,.71)) * vec2(6.,5.);
        if (shape == 1.) {
          // Sixteen logs span the central 90% of the bridge. The profile
          // rolls off across the cords, leaving a faint reflected rim.
          float station = coord.x * (1.34*.5*16./.9);
          float notch = abs(fract(station)-.5);
          float ripple = smoothstep(.18,.5,notch) * (1.-smoothstep(.61,.71,edge.x));
          // Open up the penumbra between the projecting log ends. The two
          // lashings at z=±.342 block some of that reflected light.
          float cord = 1.-smoothstep(.015,.088,abs(edge.y-.342/1.43));
          float ends = smoothstep(.16,.43,edge.y);
          deck *= .92 + .08*cord - ripple * (.103+.44*ends)*(1.-.69*cord);
          vec2 tip = (edge - vec2(.723,.299)) * vec2(9.,7.);
          float shoe = 1.-smoothstep(.12,1.36,length(tip));
          deck += .91 * shoe * (1.-deck);
          deck = max(deck, .64 * (1.-smoothstep(.14,1.45,length(anchor))));
        }
        float base = 1.-smoothstep(.67,1.,length(max(edge-.55,vec2(0.)))+.55);
        float strength = shape < .5 ? .54*root : (shape < 1.5 ? .79*deck : .39*base);
        if (shape == 3.) strength = .51 * (1.-smoothstep(.18,1.,length(coord)));
        if (shape == 4.) strength = .31 * (1.-smoothstep(.03,1.,length(coord)));
        if (shape == 9.) {
          // Four iron shoes at x=±.75, z≈±.26 on a two-seat park bench.
          vec2 shoe = (edge-vec2(.622,.437))*vec2(6.8,3.6);
          strength = .27*base + .52*(1.-smoothstep(.18,1.03,length(shoe)));
        }
        if (shape == 10.) strength = .36*root+.48*(1.-smoothstep(.08,.43,length(coord)));
        if (shape == 7.) {
          // Three pairs of feet under the actual lounger stretcher.
          vec2 foot = vec2(edge.x-.51,min(edge.y,abs(edge.y-.69)));
          float pad = length(foot*vec2(3.8,5.9));
          strength = .24 * base + .44 * (1.-smoothstep(.06,1.,pad));
        }
        if (shape == 8.) strength = .63*root + .16*(1.-smoothstep(.45,.85,length(coord)));
        if (shape == 5. || shape == 6.) {
          float pole = 1.-smoothstep(.07,.96,edge.y);
          // The canopy itself occludes the upper end of an umbrella pole.
          float open = shape == 5. ? 1. : 1.-smoothstep(-.72,.07,coord.x);
          strength = .32*pole*(1.-smoothstep(.68,1.,edge.x))*open;
        }
        if (shape >= 11.) {
          // A few broken lobes at the edge of the crown catch ground
          // that falls between texels of the static directional map.
          // Preserve the static core from the sun map. Light between
          // the clusters opens up in the outer half of the footprint.
          vec2 q = coord - .037*vGust*vec2(1.,-.48);
          float spots = sin(q.x*13. + q.y*7. - vGust*.32) * cos(q.y*14. - q.x*3. + vGust*.26);
          float radius = length(q);
          float rim = 1.-smoothstep(.52,.95,radius+.15*spots);
          float gap = smoothstep(.23,.57,radius)*smoothstep(-.65,.49,spots);
          strength = rim * (shape == 11. ? .274 : .32) * (1.-.82*gap) * (.46+.54*smoothstep(.12,.48,radius));
        }
        vec3 ink = shape == 1. ? vec3(.008,.059,.071) : vec3(.028,.021,.032);
        if (shape == 4.) ink = vec3(1.,.48,.056);
        gl_FragColor = vec4(ink,strength);
        #include <colorspace_fragment>
      }`,
  });
  private readonly shadows = new THREE.InstancedMesh(this.plane, this.material, this.kind.count);
  private readonly revision = new InstanceRevision();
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

  setBreeze(time: number, enabled: boolean): void {
    this.breeze.value.set(time, Number(enabled));
  }

  update(groups: ReadonlyMap<string, InstanceGroup>, focus: THREE.Vector3, enabled: boolean, night = false): void {
    const wind = !night && this.breeze.value.y > 0;
    if (!this.revision.changed(groups,focus,enabled ? (night ? 2 : wind ? 3 : 1) : 0)) return;
    const mesh = this.shadows;
    const [x,y,z] = daylight.direction;
    mesh.count = 0;
    if (!enabled) return;
    let fringes = 0;
    for (const [key, group] of groups) {
      const bridge = key.startsWith('m:bridge-');
      const tree = key.startsWith('m:tree-');
      const house = /^m:(building-|facility-)/.test(key);
      const stake = /fence|bench|mossy-rock/.test(key) || key.startsWith('m:flower-') || key === 'm:furniture-sunflower-lounger';
      const lamp = /lamp|streetlight/.test(key);
      if (!group.mesh.visible || !(house || bridge || tree || lamp || stake || key.includes('umbrella'))) continue;
      const pole = lamp || key.includes('umbrella');
      if (pole && !group.geo.boundingBox) group.geo.computeBoundingBox();
      this.center.set(0, 0, 0);
      if (house || stake) {
        if (!group.geo.boundingBox) group.geo.computeBoundingBox();
        group.geo.boundingBox!.getSize(this.extent);
        group.geo.boundingBox!.getCenter(this.center);
        const margin = key.startsWith('m:flower-') ? .12 : stake ? .47 : .81;
        this.local.makeScale(this.extent.x + margin, 1, this.extent.z + margin);
      } else {
        const size = tree ? 1.51 : lamp ? 1.19 : .73;
        this.local.makeScale(bridge ? 1.34 : size, 1, bridge ? 2.86 : size);
      }
      // The paving overlay sits above the grass plane. Keep the small
      // object contacts visible on either substrate, including at seams.
      const lift = bridge ? -SPAN_DECK_CLEARANCE - WATER_RECESS + .018 : stake || house ? ROAD_DECAL_LIFT : 0;
      this.local.setPosition(this.center.x, lift + .006, this.center.z);
      for (let i = 0; i < group.mesh.count && mesh.count < mesh.instanceMatrix.count; i++) {
        group.mesh.getMatrixAt(i, this.world);
        if (this.world.elements[5] === 0 || this.eye.setFromMatrixPosition(this.world).distanceToSquared(focus) > 2304) continue;
        // Use the same depth-tested batch for the soft pool under a night lamp.
        // Reserve the last slot for the actual foot shadow.
        if (lamp && night && mesh.count + 1 < mesh.instanceMatrix.count) {
          this.kind.setX(mesh.count, 4);
          this.world.scale(this.extent.set(3.75, 1, 3.75));
          this.world.elements[13] += .004;
          mesh.setMatrixAt(mesh.count++, this.world);
          group.mesh.getMatrixAt(i, this.world);
        }
        // A narrow pole can be smaller than one shadow texel. Fill its
        // penumbra along the same direction as the scene sun. Keep the
        // pool and stem separate so the night light remains unobstructed.
        if (pole && !night && mesh.count + 1 < mesh.instanceMatrix.count) {
          const height = group.geo.boundingBox!.max.y * Math.abs(this.world.elements[5]);
          const dx = -x * height / y, dz = -z * height / y;
          this.world.makeRotationY(Math.atan2(-dz,dx));
          this.world.scale(this.extent.set(Math.hypot(dx,dz), 1, lamp ? .21 : .185));
          this.world.setPosition(this.eye.x+dx*.5, this.eye.y+ROAD_DECAL_LIFT+.004, this.eye.z+dz*.5);
          this.kind.setX(mesh.count, lamp ? 5 : 6);
          mesh.setMatrixAt(mesh.count++, this.world);
          group.mesh.getMatrixAt(i, this.world);
        }
        // Keep space for contact shadows on dense maps. A near field of
        // plants shares the contact draw instead of rerendering a shadow map.
        if (wind && (tree || key.startsWith('m:flower-')) && fringes < 256 && mesh.count+1 < mesh.instanceMatrix.count
          && this.eye.distanceToSquared(focus) < 324) {
          fringes++;
          this.kind.setX(mesh.count,tree ? 11 : 12);
          const size = tree ? 3.51 : .681;
          this.world.makeScale(size,1,size);
          this.world.setPosition(this.eye.x,this.eye.y+ROAD_DECAL_LIFT+.003,this.eye.z);
          mesh.setMatrixAt(mesh.count++,this.world);
          group.mesh.getMatrixAt(i, this.world);
        }
        const seat = key === 'm:furniture-sunflower-lounger';
        const pad = key === 'm:furniture-park-bench' ? 9 : key.startsWith('m:flower-') ? 10 : 3;
        this.kind.setX(mesh.count, house ? 2 : bridge ? 1 : seat ? 7 : stake ? pad : pole && !lamp ? 8 : 0);
        this.world.multiply(this.local);
        // Project towards the down-sun bank, in world axes regardless of the
        // span rotation. The translucent water receives no depth of its own.
        if (bridge) {
          this.world.elements[12] -= .42 * x / y;
          this.world.elements[14] -= .42 * z / y;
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
