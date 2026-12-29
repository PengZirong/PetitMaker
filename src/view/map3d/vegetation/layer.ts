import * as THREE from 'three';
import type { GridState } from '../../../core/model/types';
import { addProximityFade, type ProximityFade } from '../draw/proximity-fade';
import type { InstanceGroup } from '../layers/object-layer';
import { crown, treeDetail, type TreeDetail } from './trees';
import { leafPaint } from './leaves';
import { varyTrees } from './variation';
import { windBasis } from './wind';
import { Meadow, MEADOW_REACH, SEDGE_REACH } from './meadow';

export interface VegetationOptions {
  camera?: THREE.Camera;
  trees: boolean;
  grass: boolean;
  wind: boolean;
  snow?: boolean;
}

function foliageMaterial(fade: ProximityFade, time: THREE.IUniform<number>, wind: THREE.IUniform<number>, snow: THREE.IUniform<number>,
  meadowFocus: THREE.IUniform<THREE.Vector3>) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  addProximityFade(mat, fade);
  const base = mat.onBeforeCompile;
  const paint = leafPaint();
  mat.addEventListener('dispose', () => paint.dispose());
  mat.customProgramCacheKey = () => 'vegetation-v10';
  mat.onBeforeCompile = (shader, renderer) => {
    base.call(mat, shader, renderer);
    shader.fragmentShader = '#define HQ_SUN 1\n#define CLOUD_TIME uPlantTime\nuniform float uPlantTime;\n' + shader.fragmentShader;
    shader.uniforms.uLeafPaint = { value: paint };
    shader.uniforms.uPlantTime = time;
    shader.uniforms.uWind = wind;
    shader.uniforms.uMeadowFocus = meadowFocus;
    shader.uniforms.uSnowDust = snow;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', /* glsl */ `
      #include <common>
      attribute float aFlex;
      attribute vec3 aLeafPaint;
      varying vec3 vLeafPaint;
      uniform float uPlantTime;
      uniform float uWind;
      uniform vec3 uMeadowFocus;
      varying float vFoliage;
    `).replace('#include <beginnormal_vertex>', /* glsl */ `
      #include <beginnormal_vertex>
      vec2 plant = instanceMatrix[3].xz;
      float variant = fract(sin(dot(plant, vec2(78.233, 12.9898))) * 4375.545);
      vLeafPaint = aLeafPaint + vec3(variant, .57 * variant, 0.0);
      vec2 drift = vec2(0.);
      if (uWind > 0.0 && aFlex > 0.) {
        ${windBasis}
        float phase = dot(plant, vec2(.48,.32)) + uPlantTime * 1.72;
        float gust = sin(phase) + .33 * sin(phase * 1.92 + position.y * 4.0 + position.x * 3.0);
        drift = vec2(.80,.31) * aFlex * uWind * gust;
        // Roll the normal with the same crosswind that lifts the tip.
        // The edge catches light while the branch is changing direction.
        if (aLeafPaint.z > 0.0) {
          float flutter = sin(phase * 2.3 + variant * 6.28 + position.z * 5.0) * aLeafPaint.z;
          drift += vec2(-.065,.166) * aFlex * flutter;
          vec2 slope = windToLocal * vec2(-.058,.16) * flutter;
          objectNormal += vec3(slope.x*objectNormal.y,-dot(slope,objectNormal.xz),slope.y*objectNormal.y);
        }
        drift = windToLocal * drift;
        // Roll the low flower heads with the same wave as the tall grass.
        if (aLeafPaint.z < -2.5) objectNormal.xz += drift * objectNormal.y;
      }
    `).replace('#include <begin_vertex>', /* glsl */ `
      #include <begin_vertex>
      transformed.xz += drift;
      if (aLeafPaint.z < -1.5) {
        // Use one hue across neighbouring flowers. The palette is tied
        // to world position and survives instance compaction and panning.
        if (aLeafPaint.z < -2.5 && aLeafPaint.x > 0.0 && sin(dot(plant,vec2(.123,-.19))) < -.68) {
          vColor.rgb = mix(vec3(.072,.116,.59),vec3(.55,.85,1.),aLeafPaint.x);
        }
        vLeafPaint.z = 0.0;
        float reach = distance(plant, uMeadowFocus.xy);
        float fadeOut = aLeafPaint.z < -2.5 ? smoothstep(27., ${SEDGE_REACH}.0, reach)
          : smoothstep(15., ${MEADOW_REACH}.0, reach);
        transformed *= (1.0 - fadeOut) * uMeadowFocus.z;
      }
      vFoliage = smoothstep(.0,.015,aFlex);
      vColor.rgb *= mix(vec3(.91,.98,1.05),vec3(1.12,1.01,.84),variant);
      if (aLeafPaint.z == -1.0) {
        // Give a flowering crown one blush across all its sprays. The
        // pink and cream forms still share the same gold pollen centre.
        float petal = smoothstep(.01,.10,color.b - color.g);
        vColor.rgb *= mix(vec3(1.),mix(vec3(.88,.67,.97),vec3(1.10,1.38,1.12),variant),petal);
      }
      if (aLeafPaint.z > 0.0) {
        float warmth = fract(dot(plant,vec2(.7121,.3769)));
        vColor.rgb *= mix(vec3(.77,.93,1.27),vec3(1.13,1.06,.77),warmth);
        // A different side of each crown carries fresh young shoots.
        float flank = dot(position.xz,vec2(variant-.5,warmth-.5));
        vColor.rgb *= clamp(1.0 + .26*flank,.72,1.21);
      }
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', /* glsl */ `
      #include <common>
      varying float vFoliage;
      uniform float uSnowDust;
      varying vec3 vLeafPaint;
      uniform sampler2D uLeafPaint;
    `).replace('#include <opaque_fragment>', /* glsl */ `
      float paintLight = texture2D(uLeafPaint,vLeafPaint.xy).r * 1.86;
      float bloom = step(.5, -vLeafPaint.z);
      float deposit = dot(normal,viewMatrix[1].xyz) + .27 * (paintLight - 1.0);
      float powdered = (1.0 - bloom) * smoothstep(.54,.82,deposit);
      outgoingLight = mix(outgoingLight,vec3(.69,.80,.91) * (.69+.28*powdered),
        vFoliage * uSnowDust * powdered);
      outgoingLight *= mix(1.0, paintLight, max(0.0, vLeafPaint.z) * (1.0 - .68 * uSnowDust * powdered));
      outgoingLight += .084 * bloom * diffuseColor.rgb;
      vec3 eyeDir = normalize(vViewPosition);
      float rim = 1.0 - abs(dot(normal, eyeDir));
      #if NUM_DIR_LIGHTS > 0
        // Thin foliage transmits warm light when viewed against the sun.
        // Keep it on the painted parts, and let snow suppress it.
        vec3 sunDir = directionalLights[0].direction;
        float through = smoothstep(-.05,.79,-dot(normal,sunDir));
        outgoingLight += bloom * diffuseColor.rgb * directLight.color
          * (.023 + .114 * through) * vec3(1.,.752,.58);
        float forward = smoothstep(-.55,.8,-dot(eyeDir,sunDir));
        float leaf = max(0.0,vLeafPaint.z) * (1.0-uSnowDust*powdered);
        // Reuse the shadowed sun in Lambert's final directional pass.
        // Sky fill remains cool below the overlapping lips of the crown.
        outgoingLight += leaf * (reflectedLight.indirectDiffuse * vec3(-.19,.02,.26)
          + diffuseColor.rgb * directLight.color * vec3(1.,.95,.49)
          * through * (.11+.23*forward+.09*rim));
      #endif
      outgoingLight += vFoliage * diffuseColor.rgb * vec3(1.0,.93,.60)
        * (.085 + .21 * rim * rim + (gl_FrontFacing ? .0 : .12));
      #include <opaque_fragment>
    `);
  };
  return mat;
}

const windBounds = new WeakMap<THREE.BufferGeometry, THREE.Sphere>();

function treeBounds(geometry: THREE.BufferGeometry): THREE.Sphere {
  const cached = windBounds.get(geometry);
  if (cached) return cached;
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const bounds = geometry.boundingSphere!.clone();
  const flex = geometry.getAttribute('aFlex'), paint = geometry.getAttribute('aLeafPaint');
  // Upper bounds for the two displacements in foliageMaterial at full wind.
  const gust = 1.33 * Math.hypot(.80, .31), flutter = Math.hypot(.065, .166);
  let drift = 0;
  for (let i = 0; i < flex.count; i++) {
    drift = Math.max(drift, flex.getX(i) * (gust + Math.max(0, paint.getZ(i)) * flutter));
  }
  bounds.radius += drift + .002;
  windBounds.set(geometry, bounds);
  return bounds;
}

function installTreePasses(mesh: THREE.InstancedMesh): () => void {
  // Rows at the end of a batch are often entirely behind the player. Trim just
  // that suffix during the colour draw, keeping IDs, uploads and casters intact.
  const beforeDraw = mesh.onBeforeRender, afterDraw = mesh.onAfterRender;
  const frustum = new THREE.Frustum(), matrix = new THREE.Matrix4(), world = new THREE.Sphere();
  let instances = 0;
  mesh.onBeforeRender = function (...args) {
    beforeDraw.apply(this, args);
    instances = mesh.count;
    if (!instances || !args[3].hasAttribute('aFlex')) return;
    const camera = args[2], bounds = treeBounds(args[3]);
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (; mesh.count > 0; mesh.count--) {
      mesh.getMatrixAt(mesh.count - 1, matrix);
      world.copy(bounds).applyMatrix4(matrix).applyMatrix4(mesh.matrixWorld);
      if (frustum.intersectsSphere(world)) break;
    }
  };
  mesh.onAfterRender = function (...args) {
    mesh.count = instances;
    afterDraw.apply(this, args);
  };

  // Shadow hooks run separately. Keep every caster, limiting only ornament indices.
  const before = mesh.onBeforeShadow, after = mesh.onAfterShadow;
  let count = Infinity;
  mesh.onBeforeShadow = function (...args) {
    before.apply(this, args);
    const geometry = args[4];
    count = geometry.drawRange.count;
    const end: number | undefined = geometry.userData.shadowCount;
    if (end !== undefined) geometry.drawRange.count = Math.max(0, Math.min(count, end - geometry.drawRange.start));
  };
  mesh.onAfterShadow = function (...args) {
    args[4].drawRange.count = count;
    after.apply(this, args);
  };
  return () => {
    mesh.onBeforeRender = beforeDraw;
    mesh.onAfterRender = afterDraw;
    mesh.onBeforeShadow = before;
    mesh.onAfterShadow = after;
  };
}

// A grove can cover the whole island. A close camera should not force
// thousands of distant fruit and leaf details into the colour and sun
// passes. Choose a single shared mesh from the nearest visible member,
// retaining a generous margin for wind, branch overhang and motion.
class GroveRange {
  private clip = new THREE.Matrix4();
  private frustum = new THREE.Frustum();
  private instance = new THREE.Matrix4();
  private sphere = new THREE.Sphere();
  private ready = false;

  reset(): void {
    this.ready = false;
  }

  forGroup(group: InstanceGroup, camera: THREE.Camera | undefined, detail: TreeDetail): TreeDetail {
    if (detail < 2 || group.mesh.count < 32 || !(camera instanceof THREE.PerspectiveCamera)) return detail;
    if (!this.ready) {
      camera.updateWorldMatrix(true, false);
      this.frustum.setFromProjectionMatrix(this.clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      this.ready = true;
    }
    const { mesh, geo } = group;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const { min, max } = geo.boundingBox!;
    // Include every yaw of the original box about the trunk, plus sway.
    const radius = Math.hypot(Math.max(-min.x, max.x), max.y * .5, Math.max(-min.z, max.z)) + .32;
    // Preserve fine detail through the telephoto presets and Ultra zoom.
    const reach = (detail === 3 ? 25 : 34) * Math.max(1, camera.projectionMatrix.elements[5]! / 1.92);
    const eye = camera.matrixWorld.elements;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, this.instance);
      const proxy = this.sphere;
      proxy.center.set(0, max.y * .5, 0);
      proxy.radius = radius;
      proxy.applyMatrix4(this.instance).applyMatrix4(mesh.matrixWorld);
      if (!proxy.radius) continue;
      // Depth, rather than Euclidean distance, governs apparent size at
      // the edges of a perspective view. Pad the frustum by another cell.
      const depth = (eye[12]! - proxy.center.x) * eye[8]! + (eye[13]! - proxy.center.y) * eye[9]!
        + (eye[14]! - proxy.center.z) * eye[10]!;
      proxy.radius += 1;
      if (depth - proxy.radius < reach && this.frustum.intersectsSphere(proxy)) return detail;
    }
    // Do not drop straight to the overview hull. Keep the fruit, flower
    // clusters and live wind even if the entire grove is outside the view.
    return detail === 3 ? 2 : 1;
  }
}

/** Reuse the live instance slots (transforms, hidden layers, previews and picking). Never
 * overwrite the shared model cache or group.geo, which remain the editor's sizing reference. */
export class VegetationLayer {
  private range = new GroveRange();
  private snow = { value: 0 };
  private wind = { value: 0 };
  private mat: THREE.MeshLambertMaterial;
  private cache = new Map<string, THREE.BufferGeometry | null>();
  private originals = new Map<InstanceGroup, {
    material: THREE.Material | THREE.Material[];
    mesh: THREE.InstancedMesh;
    restorePasses: () => void;
  }>();
  private versions = new WeakMap<THREE.InstancedMesh, number>();
  private meadow?: Meadow;
  private meadowFocus = { value: new THREE.Vector3() };
  animated = false;

  constructor(private scene: THREE.Scene, fade: ProximityFade, time: THREE.IUniform<number>) {
    this.mat = foliageMaterial(fade, time, this.wind, this.snow, this.meadowFocus);
  }

  update(state: GridState, groups: ReadonlyMap<string, InstanceGroup>, focus: THREE.Vector3,
    distance: number, options: VegetationOptions): void {
    const detail = treeDetail(distance);
    this.snow.value = Number(!!options.snow);
    this.wind.value = options.wind && detail > 0 ? 1 : 0;
    if (options.trees) {
      this.range.reset();
      for (const [key, group] of groups) {
        if (!key.startsWith('m:tree-') || !group.mesh.count) continue;
        const id = key.slice(2);
        const level = this.range.forGroup(group, options.camera, detail);
        const lodKey = id + '/' + level;
        if (!this.cache.has(lodKey)) {
          if (!group.geo.boundingBox) group.geo.computeBoundingBox();
          this.cache.set(lodKey, crown(id, group.geo.boundingBox!, level));
        }
        const geometry = this.cache.get(lodKey);
        if (!geometry) continue;
        if (group.mesh.instanceMatrix.version !== this.versions.get(group.mesh)) {
          varyTrees(group);
          this.versions.set(group.mesh, group.mesh.instanceMatrix.version);
        }
        const previous = this.originals.get(group);
        if (previous?.mesh !== group.mesh) {
          // ObjectLayer can grow the buffer by replacing the mesh in place.
          previous?.restorePasses();
          const mesh = group.mesh;
          this.originals.set(group, { mesh, material: mesh.material, restorePasses: installTreePasses(mesh) });
        } else if (group.mesh.geometry === geometry) continue;
        group.mesh.geometry = geometry;
        group.mesh.material = this.mat;
        group.boundsStale = true;
      }
      for (const [group, original] of this.originals) {
        if (groups.get(group.mesh.name) !== group) {
          original.restorePasses();
          this.originals.delete(group);
        }
      }
    } else this.restoreTrees();
    if (options.grass && detail >= 2) {
      this.meadow ??= new Meadow(this.scene, this.mat);
      this.meadowFocus.value.set(focus.x, focus.z, 1 - THREE.MathUtils.smoothstep(distance, 25, 34));
      this.meadow.update(state, focus, options.camera);
    } else {
      this.meadow?.dispose();
      this.meadow = undefined;
    }
    this.animated = !!this.wind.value && (!!this.meadow || this.originals.size > 0);
  }

  private restoreTrees(): void {
    for (const [group, { material, restorePasses }] of this.originals) {
      restorePasses();
      varyTrees(group, true);
      this.versions.delete(group.mesh);
      group.mesh.material = material;
      group.mesh.geometry = group.geo;
      group.boundsStale = true;
    }
    this.originals.clear();
  }

  dispose(): void {
    this.animated = false;
    this.restoreTrees();
    this.meadow?.dispose();
    this.meadow = undefined;
    for (const geo of this.cache.values()) geo?.dispose();
    this.cache.clear();
    this.mat.dispose();
  }
}
