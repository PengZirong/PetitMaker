import { canopyGaps } from './canopy';
import { InstanceRevision } from '../layers/instance-revision';
import { daylight } from '../render-profiles/daylight';
import * as THREE from 'three';
import type { InstanceGroup } from '../layers/object-layer';
import { ROAD_DECAL_LIFT, SPAN_DECK_CLEARANCE, WATER_RECESS } from '../geometry/coords';

// Width and depth include the soft shoulder outside the actual plinth.
// All are local to the model, so rotation and placement tweens still apply.
const fixtures = new Map<string, [shape: number, width: number, depth: number]>([
  ['m:decoration-moonlit-crane-plum-pavilion', [15, 4.45, 4.45]],
  ['m:decoration-sprouting-star-large-planter', [16, 1.92, 1.92]],
  ['m:greenery-colorful-daisy-box', [17, 1.17, 1.026]],
  ['m:furniture-afternoon-garden-table', [18, 1.1, 1.1]],
  ['m:outdoor-rustic-wooden-fence|lone|-', [19, 1.27, .69]],
  ['m:decoration-wildwood-bonfire', [20, 3.92, 3.92]],
  ['m:decoration-meadow-nap-tent', [22, 3.72, 2.83]],
  ['m:decoration-floradise-tent', [23, 2.65, 2.65]],
  ['m:furniture-food-stall', [24, 2.68, 1.48]],
  ['m:furniture-bazaar-stall', [24, 2.68, 1.48]],
  ['m:furniture-daisy-flower-stand', [25, 1.16, 1.06]],
]);

// Compared with a roof box, a cabin plinth is both narrower and further
// back. The catalog geometry stays stable as detail and pick LODs change.
const plinths = new WeakMap<THREE.BufferGeometry, THREE.Box3>();

// These catalog trunks start with a centred seven-sided collar. Its base
// radius varies with the full model's height calibration. Measure the
// planted ring once, ignoring the cap centre and everything above it.
const collarWidths = new WeakMap<THREE.BufferGeometry, number>();
function collarWidth(geometry: THREE.BufferGeometry): number {
  const saved = collarWidths.get(geometry);
  if (saved !== undefined) return saved;
  const p = geometry.getAttribute('position');
  let radiusSq = 0;
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(p.getY(i)) > .0001) continue;
    const x = p.getX(i), z = p.getZ(i);
    radiusSq = Math.max(radiusSq, x*x + z*z);
  }
  const radius = Math.sqrt(radiusSq);
  const width = radius >= .4 && radius <= .65 ? 3.5*radius : 0;
  collarWidths.set(geometry,width);
  return width;
}

// Only the arched deck slats end at z = ±.44. Read their actual
// post-fit elevation (not the unscaled height in the catalog file).
const gardenRises = new WeakMap<THREE.BufferGeometry, number>();
function gardenRise(geometry: THREE.BufferGeometry): number {
  const saved = gardenRises.get(geometry);
  if (saved !== undefined) return saved;
  const position = geometry.getAttribute('position');
  let rise = 0;
  for (let i = 0; i < position.count; i++) {
    if (Math.abs(Math.abs(position.getZ(i)) - .44) < .0003) rise = Math.max(rise, position.getY(i));
  }
  gardenRises.set(geometry, rise);
  return rise;
}

function plinthBounds(geometry: THREE.BufferGeometry): THREE.Box3 {
  let bounds = plinths.get(geometry);
  if (!bounds) {
    bounds = new THREE.Box3();
    const point = new THREE.Vector3(), positions = geometry.getAttribute('position');
    for (let i = 0; i < positions.count; i++) {
      if (positions.getY(i) < .12 && positions.getZ(i) > -.92) {
        bounds.expandByPoint(point.fromBufferAttribute(positions, i));
      }
    }
    if (bounds.isEmpty()) bounds.copy(geometry.boundingBox!);
    plinths.set(geometry, bounds);
  }
  return bounds;
}

// The top row of park steps meets the shelf at local +Z. The villa
// meets the lawn at the -Z edge of its lowest porch slab. Measure
// the fitted stone edge once per catalog geometry.
const sillFrames = new WeakMap<THREE.BufferGeometry, THREE.Matrix4>();
function sillFrame(geometry: THREE.BufferGeometry, steps: boolean): THREE.Matrix4 | undefined {
  const cached = sillFrames.get(geometry);
  if (cached) return cached;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const y = steps ? geometry.boundingBox!.max.y : geometry.boundingBox!.min.y;
  const p = geometry.getAttribute('position'), sign = steps ? 1 : -1;
  let end = -Infinity, left = Infinity, right = -Infinity;
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(p.getY(i)-y) > .0001) continue;
    const depth = p.getZ(i)*sign;
    if (depth > end + .0001) {
      end = depth;
      left = right = p.getX(i);
    } else if (Math.abs(depth-end) <= .0001) {
      left = Math.min(left,p.getX(i));
      right = Math.max(right,p.getX(i));
    }
  }
  if (!(right > left)) return;
  // Both contacts fall to zero within a quarter cell. The unit stair
  // mesh spans three cells along Z after its instance transform.
  const frame = new THREE.Matrix4().makeScale((right-left)/.93,1,steps ? .16 : .48)
    .setPosition((left+right)/2,y,end*sign);
  sillFrames.set(geometry,frame);
  return frame;
}

/** Contact is a small translucent footprint, depth-tested like the actual object.
 * Reuse visible transforms, including hidden slots. No additional picking surfaces. */
export class ContactLayer {
  // The catalog permits one player villa. Reuse the fitted, moving sill
  // as a world-to-receiver frame for light on the existing road surface.
  // A zero bottom-right coefficient means there is no active receiver.
  readonly roadToPorch = new THREE.Matrix4().multiplyScalar(0);

  // A footprint type cannot be inferred from scale: short bridges and broad
  // trees may have identical transforms, but need different shadow rolloffs.
  private readonly kind = new THREE.InstancedBufferAttribute(new Float32Array(1024), 1)
    .setUsage(THREE.DynamicDrawUsage);
  private readonly extent = new THREE.Vector3();
  private readonly center = new THREE.Vector3();
  private readonly plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  private readonly breeze = { value: new THREE.Vector2() };
  private readonly fireTime = { value: 0 };
  private readonly gaps = canopyGaps();
  private readonly focus = { value: new THREE.Vector3() };
  private readonly material = new THREE.ShaderMaterial({
    uniforms: { uBreeze: this.breeze, uFireTime: this.fireTime, uFocus: this.focus, uGaps: { value: this.gaps } },
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vertexShader: `
      varying vec2 coord;
      varying float vShape;
      uniform vec2 uBreeze;
      uniform float uFireTime;
      uniform vec3 uFocus;
      varying float vGust;
      varying vec3 vPatch;
      attribute float footprint;
      void main() {
        coord = uv * 2. - 1.;
        vShape = footprint;
        vec4 world = instanceMatrix * vec4(position,1.);
        vGust = 0.;
        vPatch = vec3(0.);
        if (footprint == 20. || footprint == 21.) {
          // Phase locked to the same wood pile even after slot compaction.
          float seed = fract(dot(instanceMatrix[3].xz,vec2(.228,.541)));
          float clock = uFireTime + seed*8.;
          float rise = sin(5.2*clock);
          float pulse = .89+.08*rise+.067*sin(8.7*clock);
          // The unobstructed fraction of the ember bed grows rapidly
          // as it rises above the horizontal logs. Move the centroid
          // only a few centimetres, keeping the pile's outline fixed.
          vGust = smoothstep(.747,1.037,pulse);
          vPatch.xy = vec2(.049*rise,.035*sin(6.7*clock));
        }
        if (footprint == 34.) {
          // Vary the soft shoulder by planting position. The contact
          // edge stays fixed to the trunk even when its crown sways.
          vPatch.xy = fract(mat2(.2179,-.4673,.7217,.3149) * instanceMatrix[3].xz) - .5;
        }
        if (footprint == 11. || footprint == 12.) {
          // Use the same undisturbed planting position and world wind
          // as leaf tips and shoots. Only the light fringe moves.
          vec2 origin = instanceMatrix[3].xz;
          // Choose a part of the tile from the fixed planting position.
          // No camera coordinates, instance indices or time-based seeds.
          vPatch.xy = fract(mat2(.2179,-.4673,.7217,.3149) * origin);
          // Fade before the CPU drops a fringe at 18 cells during a pan.
          vec3 delta = instanceMatrix[3].xyz - uFocus;
          vPatch.z = 1.-smoothstep(196.,320.,dot(delta,delta));
          float phase = dot(origin,vec2(.48,.32)) + uBreeze.x*1.72;
          // Match the second harmonic of the wind that rolls the leaf
          // normals. Opposite edges of the crown lean at different rates.
          vGust = sin(phase) + .33*sin(1.92*phase+coord.x*1.43+coord.y*2.1);
          bool tree = footprint == 11.;
          // A horizontal plane has zero local Y. Store the actual optical
          // height on its unused Y axis without another instance attribute.
          float height = tree ? instanceMatrix[1].y : .53;
          world.xz -= vec2(-.94,.23)*height/1.23;
          world.xz += vec2(.8,.31)*vGust*(tree ? .103 : .049);
        }
        gl_Position = projectionMatrix * modelViewMatrix * world;
      }`,
    fragmentShader: `
      uniform sampler2D uGaps;
      varying float vGust;
      varying vec3 vPatch;
      varying vec2 coord;
      varying float vShape;
      vec4 contactColor() {
        // Perspective interpolation can turn the same per-instance ID
        // into 2.9999998 on a neighbouring pixel. Recover the category
        // before branching so a circular root never leaks the box fallback.
        float shape = floor(vShape + .5);
        // Most pixels belong to the broad foliage fringes or their roots.
        // Finish these before evaluating the bridge and fixture profiles.
        vec3 ink = vec3(.028,.021,.032);
        float strength;
        if (shape == 11. || shape == 12.) {
          // Project a continuous, mip-filtered field. Local coordinates
          // rotate with the crown and the two wind harmonics bend it gently.
          vec2 q = coord - .012*vGust*vec2(1.,-.48);
          // Sample only where the projection can darken the receiver.
          // The R8 gap is nonnegative, so radius alone bounds the rim.
          // Derive the UV gradient before the test for fragments sharing
          // a quad with the transparent margin.
          vec2 patchUV = vPatch.xy + .394*q;
          vec2 dx = dFdx(patchUV), dy = dFdy(patchUV);
          if (dot(q,q) >= .96*.96) return vec4(0.);
          float gap = textureGrad(uGaps,patchUV,dx,dy).r;
          float radius = length(q);
          float rim = vPatch.z*(1.-smoothstep(.55,.96,radius+.15*gap));
          if (shape == 11.) {
            // Each overlapping crown absorbs some warm ground bounce.
            // Restrict warm skylight leaks to the sheltered inner area.
            float transmitted = smoothstep(.32,.93,gap)*(1.-smoothstep(.31,.77,radius));
            ink = mix(vec3(.008,.018,.039),vec3(.68,.76,.26),transmitted);
            strength = rim*mix(.328,.115,smoothstep(.015,.54,gap));
          } else {
            strength = .32*rim*(1.-.82*gap)*(.46+.54*smoothstep(.12,.48,radius));
          }
          return vec4(ink,strength);
        }
        if (shape == 34.) {
          // One corner faces local +Z (-UV.y). Fold across X to get all
          // seven supporting planes from four normals. At the ground the
          // apothem in these coordinates is cos(pi/7) * 2/3.5.
          vec2 p = vec2(abs(coord.x),coord.y);
          float face = max(max(p.y,dot(p,vec2(.781831,.623490))),
                           max(dot(p,vec2(.974928,-.222521)),dot(p,vec2(.433884,-.900969))));
          // The crease reaches farther at projecting corners. Round out
          // the penumbra into the grass before the edge of the quad.
          float radius = length(coord);
          float corner = smoothstep(.01,.063,radius-face);
          float reach = .118 + corner*(.097+.105*dot(coord,vPatch.xy));
          float crease = 1.-smoothstep(0.,reach,face-.51484);
          float shoulder = 1.-smoothstep(.47,.93,length(coord+.1*vPatch.xy));
          return vec4(.016,.013,.012,.52*crease+.34*shoulder);
        }
        float root = 1.-smoothstep(.12,1.,length(coord));
        root = max(root, .47*(1.-smoothstep(.21,.91,length(coord*vec2(1.,1.51)))));
        if (shape == 0.) return vec4(ink,.49*root + .29*(1.-smoothstep(.26,.54,length(coord))));
        if (shape == 10.) return vec4(ink,.36*root+.48*(1.-smoothstep(.08,.43,length(coord))));
        vec2 edge = abs(coord);
        if (shape == 32. || shape == 33.) {
          // Short-range ambient occlusion under each fixed abutment.
          // A rounded log attenuates more gradually than a flat plank.
          bool logEnd = shape == 32.;
          float contact = 1.-smoothstep(.03,logEnd ? .93 : .73,edge.x);
          float width = 1.-smoothstep(.66,.94,edge.y);
          vec2 toe = vec2(edge.x, (edge.y-(logEnd ? .75 : .72))*3.);
          float post = 1.-smoothstep(.08,.78,length(toe));
          return vec4(ink,.44*width*contact + .28*post);
        }
        if (shape == 29.) {
          // A tight crease and a softer penumbra around a finite edge.
          float d = length(vec2(max(edge.x-.93,0.)/.07,edge.y));
          return vec4(ink,.21*(1.-smoothstep(0.,.38,d)) + .17*(1.-smoothstep(0.,1.,d)));
        }
        if (shape == 1. || shape == 26. || shape == 28.) {
          // Convert from the soft footprint to the unscaled span. The
          // dedicated stock receivers follow stock-light's deck stations.
          // Other spans get a soft silhouette without invented plank joints.
          vec2 span = edge * vec2(.67,1.43);
          float end = 1.-smoothstep(.41,.64,span.x);
          // The flat deck lies closer to its reflection than the high
          // arch. Retain the soft shadow below the ends of the logs.
          float across = shape == 1. ? 1.-smoothstep(.30,1.04,span.y) : 1.-smoothstep(.23,.84,span.y);
          float deck = end * across;
          if (shape == 28.) return vec4(.008,.059,.071,.69*deck);
          bool logs = shape == 1.;
          // Thirteen round logs have one centred on zero. Fourteen flat
          // slats straddle a centre joint. Fade seams before they alias.
          float station = logs ? span.x*13.+.5 : span.x*14.;
          float resolve = 1.-smoothstep(.24,.72,fwidth(station));
          float opening = smoothstep(.28,.5,abs(fract(station)-.5)) * resolve;
          float rim = smoothstep(.19,.46,span.y);
          float band = 1.-smoothstep(.015,.091,abs(span.y-(logs ? .35 : .43)));
          deck *= 1.-opening * (logs ? .11+.29*rim : .058+.08*rim) * (1.-.82*band);
          // Let the paired rails/cords meet the legs at the actual width.
          vec2 corner = logs ? vec2(.48,.45) : vec2(.50,.43);
          float foot = 1.-smoothstep(.02,.15,length(span-corner));
          deck = max(deck,.88*foot);
          return vec4(.008,.059,.071,(logs ? .81 : .72)*deck);
        }
        if (shape == 27.) {
          float deck = (1.-smoothstep(.43,1.,edge.x)) * (1.-smoothstep(.16,1.,edge.y));
          // Paired wooden anchors at either end. Overlap the deck shadow
          // without extending the solid band across the whole stream.
          vec2 anchor = (edge - vec2(.31,.71)) * vec2(6.,5.);
          // Opt-in remodel only. Sixteen logs span the middle 90%. This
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
          return vec4(.008,.059,.071,.79*deck);
        }
        float base = 1.-smoothstep(.67,1.,length(max(edge-.55,vec2(0.)))+.55);
        strength = .39*base;
        if (shape == 3.) strength = .51 * (1.-smoothstep(.18,1.,length(coord)));
        if (shape == 4.) strength = .31 * (1.-smoothstep(.03,1.,length(coord)));
        if (shape == 9.) {
          // Four iron shoes at x=±.75, z≈±.26 on a two-seat park bench.
          vec2 shoe = (edge-vec2(.622,.437))*vec2(6.8,3.6);
          strength = .27*base + .52*(1.-smoothstep(.18,1.03,length(shoe)));
        }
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
        if (shape == 4.) ink = vec3(1.,.48,.056);
        if (shape == 13. || shape == 14.) {
          // The low landing narrows toward the path (local -Z = +UV.y).
          // Two distances give a tight seam and a soft ambient shoulder.
          vec2 inset = shape == 13. ? vec2(.72,.69) : vec2(.737-.081*coord.y,.731);
          float d = length(max(edge-inset,vec2(0.)));
          strength = .45*(1.-smoothstep(.005,.137,d)) + .23*(1.-smoothstep(.04,.26,d));
        }
        if (shape == 15.) {
          // Six faces of the pavilion floor, with a point on the Z axis.
          float apothem = max(edge.x,dot(edge,vec2(.5,.866025)));
          strength = .48*(1.-smoothstep(.668,.782,apothem)) + .24*(1.-smoothstep(.68,.864,apothem));
        }
        if (shape == 16.) {
          // The clay foot is much narrower than the rim of the pot.
          strength = .48*(1.-smoothstep(.499,.689,length(coord))) + .24*root;
        }
        if (shape == 17.) {
          // A daisy box rests on four small feet.
          vec2 foot = edge-vec2(.489,.475);
          strength = .36*base + .45*(1.-smoothstep(.037,.31,length(foot)));
        }
        if (shape == 18.) {
          // The garden table's three curved legs meet the lawn.
          float toe = min(length(vec2(edge.x,coord.y)-vec2(.34,.197)),
            length(coord+vec2(0.,.394)));
          strength = .3*root + .53*(1.-smoothstep(.02,.246,toe));
        }
        if (shape == 19.) {
          // Three short round stakes. Joined fence poses keep the common
          // contact because elbows and diagonal runs use other centres.
          vec2 p = coord*vec2(.635,.345);
          float peg = min(length(p),length(vec2(abs(p.x)-.311,p.y-.025)));
          strength = .54*(1.-smoothstep(.076,.198,peg)) + .18*(1.-smoothstep(.09,.303,peg));
        }
        if (shape == 20. || shape == 21.) {
          // Leave an occluded patch under the logs. Warm return is
          // strongest between the two lower timbers and at the ends.
          float corners = max(edge.x,edge.y);
          float shelter = 1.-smoothstep(.39,.63,corners);
          // At a low ebb most light stops at the log frame. Let a flare
          // reach farther into the lawn, keeping the same outer limit
          // (.94 plus at most .049 of centre drift on either axis).
          float heat = 1.-smoothstep(.16,.72+.22*vGust,length(coord-vPatch.xy));
          heat *= .38+.62*smoothstep(.29,.46,edge.y);
          float light = heat * (shape == 21. ? .64+.36*vGust : .16+.54*vGust);
          strength = .71*shelter + light*(1.-.71*shelter);
          ink = mix(vec3(.069,.025,.012),vec3(1.,.365,.041),light/max(.001,strength));
        }
        if (shape == 22.) {
          // The skirt touches down on both flanks. Pull the occlusion
          // back in front of the recessed opening.
          float fold = smoothstep(.1,.27,edge.x);
          float throat = 1.-smoothstep(.397,.79,coord.y);
          strength = base * (.21+.51*max(fold,throat));
        }
        if (shape == 23.) strength = .49*root+.32*(1.-smoothstep(.33,.74,length(coord)));
        if (shape == 24. || shape == 25.) {
          vec2 pad = shape == 24. ? vec2(.63,.52) : vec2(.584,.43);
          vec2 toe = (edge-pad)*vec2(1.5,1.);
          strength = .32*base+.47*(1.-smoothstep(.026,.256,length(toe)));
        }
        return vec4(ink,strength);
      }
      void main() {
        gl_FragColor = contactColor();
        #include <colorspace_fragment>
      }`,
  });
  private readonly shadows = new THREE.InstancedMesh(this.plane, this.material, this.kind.count);
  private readonly revision = new InstanceRevision();
  private readonly local = new THREE.Matrix4();
  private readonly world = new THREE.Matrix4();
  private readonly abutment = new THREE.Matrix4();
  private readonly landing = new THREE.Matrix4().makeScale(2.38, 1, 1.88).setPosition(0, ROAD_DECAL_LIFT+.006, -1.575);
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

  setBreeze(time: number, enabled: boolean, fire = enabled): void {
    this.breeze.value.set(time, Number(enabled));
    this.fireTime.value = fire ? time : 0;
  }

  update(groups: ReadonlyMap<string, InstanceGroup>, focus: THREE.Vector3, enabled: boolean, night = false): void {
    const wind = !night && this.breeze.value.y > 0;
    if (!this.revision.changed(groups,focus,enabled ? (night ? 2 : wind ? 3 : 1) : 0)) return;
    const mesh = this.shadows;
    const [x,y,z] = daylight.direction;
    mesh.count = 0;
    this.roadToPorch.elements[15] = 0;
    if (!enabled) return;
    this.focus.value.copy(focus);
    let fringes = 0;
    for (const [key, group] of groups) {
      const bridge = key.startsWith('m:bridge-');
      const tree = key.startsWith('m:tree-');
      const house = /^m:(building-|facility-)/.test(key);
      const cabin = house && key.endsWith('-cabin');
      const fixture = fixtures.get(key);
      const stake = /fence|bench|mossy-rock/.test(key) || key.startsWith('m:flower-') || key === 'm:furniture-sunflower-lounger';
      const lamp = /lamp|streetlight/.test(key);
      const steps = key === 'm:ramp-park-steps';
      if (!group.mesh.visible || !(steps || fixture || house || bridge || tree || lamp || stake || key.includes('umbrella'))) continue;
      const collar = tree && /^m:tree-(fir|ginkgo|mango|apple|plum|peach|flame|avocado)$/.test(key)
        ? collarWidth(group.geo) : 0;
      const sill = (steps || key === 'm:building-myhouse') && group.mesh.geometry === group.geo
        ? sillFrame(group.geo,steps) : undefined;
      if (steps && !sill) continue;
      const pole = lamp || key.includes('umbrella');
      if ((pole || tree) && !group.geo.boundingBox) group.geo.computeBoundingBox();
      this.center.set(0, 0, 0);
      if (fixture) {
        this.local.makeScale(fixture[1], 1, fixture[2]);
      } else if (house || stake) {
        if (!group.geo.boundingBox) group.geo.computeBoundingBox();
        const bounds = cabin ? plinthBounds(group.geo) : group.geo.boundingBox!;
        bounds.getSize(this.extent);
        bounds.getCenter(this.center);
        const margin = key.startsWith('m:flower-') ? .12 : stake ? .47 : cabin ? 1.06 : .81;
        this.local.makeScale(this.extent.x + margin, 1, this.extent.z + margin);
      } else {
        const size = tree ? collar || 1.51 : lamp ? 1.19 : .73;
        this.local.makeScale(bridge ? 1.34 : size, 1, bridge ? 2.86 : size);
      }
      // The paving overlay sits above the grass plane. Keep the small
      // object contacts visible on either substrate, including at seams.
      const lift = bridge ? -SPAN_DECK_CLEARANCE - WATER_RECESS + .018 : ROAD_DECAL_LIFT;
      this.local.setPosition(this.center.x, lift + .006, this.center.z);
      const seat = key === 'm:furniture-sunflower-lounger';
      const pad = key === 'm:furniture-park-bench' ? 9 : key.startsWith('m:flower-') ? 10 : 3;
      // InstanceRevision also tracks a change of geometry on a live
      // preview. A returned catalog crossing must lose the remodel shadow.
      const span = key === 'm:bridge-plank' ? (group.mesh.geometry === group.geo ? 1 : 27)
        : key === 'm:bridge-light-wood' ? 26 : 28;
      const deckHeight = span === 1 ? WATER_RECESS + SPAN_DECK_CLEARANCE
        : span === 26 ? WATER_RECESS + SPAN_DECK_CLEARANCE + gardenRise(group.geo) : .42;
      const shape = fixture?.[0] ?? (cabin ? 13 : house ? 2 : bridge ? span : seat ? 7 : stake ? pad : pole && !lamp ? 8 : collar ? 34 : 0);
      const fringe = wind && (tree || key.startsWith('m:flower-'));
      if (tree && fringe) {
        const box = group.geo.boundingBox!;
        const spread = Math.min(4.1, 1.18*Math.max(box.max.x-box.min.x, box.max.z-box.min.z));
        this.extent.set(spread, .654*box.max.y, spread);
      }
      for (let i = 0; i < group.mesh.count && mesh.count < mesh.instanceMatrix.count; i++) {
        group.mesh.getMatrixAt(i, this.world);
        if (this.world.elements[5] === 0 || this.eye.setFromMatrixPosition(this.world).distanceToSquared(focus) > 2304) continue;
        // Use the same depth-tested batch for the soft pool under a night lamp.
        // Reserve the last slot for the actual foot shadow.
        if (lamp && night && mesh.count + 1 < mesh.instanceMatrix.count) {
          this.kind.setX(mesh.count, 4);
          this.world.scale(this.extent.set(3.75, 1, 3.75));
          this.world.elements[13] += ROAD_DECAL_LIFT + .004;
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
        if (fringe && fringes < 256 && mesh.count+1 < mesh.instanceMatrix.count
          && this.eye.distanceToSquared(focus) < 324) {
          fringes++;
          this.kind.setX(mesh.count,tree ? 11 : 12);
          if (tree) {
            // Preserve the crown's actual planted orientation and aspect.
            this.world.scale(this.extent);
          } else this.world.makeScale(.681,1,.681);
          this.world.setPosition(this.eye.x,this.eye.y+ROAD_DECAL_LIFT+.003,this.eye.z);
          mesh.setMatrixAt(mesh.count++,this.world);
          group.mesh.getMatrixAt(i, this.world);
        }
        if (sill && (steps || mesh.count + 1 < mesh.instanceMatrix.count)) {
          this.kind.setX(mesh.count,29);
          this.world.multiply(sill);
          // Receiver offsets are world distances. The step head already
          // clears the paving and the porch rests directly on its substrate.
          this.world.elements[13] += ROAD_DECAL_LIFT + .006 - (steps ? SPAN_DECK_CLEARANCE : 0);
          mesh.setMatrixAt(mesh.count++,this.world);
          if (steps) continue;
          if (!night) this.roadToPorch.copy(this.world).invert();
          group.mesh.getMatrixAt(i, this.world);
        }
        if (cabin && group.mesh.geometry.userData.cabinLanding && mesh.count + 1 < mesh.instanceMatrix.count) {
          // Project in the entrance's local frame, including after rotation.
          this.kind.setX(mesh.count,14);
          this.world.multiply(this.landing);
          mesh.setMatrixAt(mesh.count++,this.world);
          group.mesh.getMatrixAt(i, this.world);
        }
        this.kind.setX(mesh.count, shape === 20 && night ? 21 : shape);
        this.world.multiply(this.local);
        // Project towards the down-sun bank, in world axes regardless of the
        // span rotation. Use the crown of the arch or the flat landing.
        if (bridge) {
          this.world.elements[12] -= deckHeight * x / y;
          this.world.elements[14] -= deckHeight * z / y;
        }
        mesh.setMatrixAt(mesh.count++, this.world);
        // The cast shadow moves with the sun on the water. The two ends
        // stay on the bank, below the actual deck but just above paving.
        // They use the same contact batch and never touch the road mesh.
        if ((shape === 1 || shape === 26) && mesh.count + 2 <= mesh.instanceMatrix.count) {
          group.mesh.getMatrixAt(i, this.world);
          const m = this.world.elements;
          const length = Math.hypot(m[0], m[2]);
          if (length < .001) continue;
          const stop = shape === 1 ? .5 : .498;
          this.abutment.makeScale(Math.min(.15, .5 / length), 1, 1.2);
          for (let sign = -1; sign <= 1; sign += 2) {
            if (sign === 1) group.mesh.getMatrixAt(i, this.world);
            this.abutment.setPosition(stop * sign, ROAD_DECAL_LIFT + .003 - SPAN_DECK_CLEARANCE, 0);
            this.kind.setX(mesh.count, shape === 1 ? 32 : 33);
            mesh.setMatrixAt(mesh.count++, this.world.multiply(this.abutment));
          }
        }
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
    this.gaps.dispose();
    this.material.dispose();
    this.plane.dispose();
  }
}
