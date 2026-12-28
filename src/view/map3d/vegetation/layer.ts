import * as THREE from 'three';
import type { GridState } from '../../../core/model/types';
import { addProximityFade, type ProximityFade } from '../draw/proximity-fade';
import type { InstanceGroup } from '../layers/object-layer';
import { crown, treeDetail } from './trees';
import { Meadow } from './meadow';

export interface VegetationOptions {
  trees: boolean;
  grass: boolean;
  wind: boolean;
  snow?: boolean;
}

function foliageMaterial(fade: ProximityFade, time: THREE.IUniform<number>, wind: THREE.IUniform<number>, snow: THREE.IUniform<number>) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  addProximityFade(mat, fade);
  const base = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => 'vegetation-v1';
  mat.onBeforeCompile = (shader, renderer) => {
    base.call(mat, shader, renderer);
    shader.uniforms.uPlantTime = time;
    shader.uniforms.uWind = wind;
    shader.uniforms.uSnowDust = snow;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', /* glsl */ `
      #include <common>
      attribute float aFlex;
      uniform float uPlantTime;
      uniform float uWind;
      varying float vFoliage;
    `).replace('#include <begin_vertex>', /* glsl */ `
      #include <begin_vertex>
      vec2 plant = instanceMatrix[3].xz;
      float variant = fract(sin(dot(plant, vec2(78.233, 12.9898))) * 4375.545);
      float phase = dot(plant, vec2(.48,.32)) + uPlantTime * 1.72;
      float gust = sin(phase) + .33 * sin(phase * 1.92 + position.y * 4.0 + position.x * 3.0);
      transformed.xz += vec2(.80,.31) * aFlex * uWind * gust;
      vFoliage = smoothstep(.0,.015,aFlex);
      vColor.rgb *= mix(vec3(.91,.98,1.05),vec3(1.12,1.01,.84),variant);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', /* glsl */ `
      #include <common>
      varying float vFoliage;
      uniform float uSnowDust;
    `).replace('#include <opaque_fragment>', /* glsl */ `
      float powdered = smoothstep(.04,.74,inverseTransformDirection(normal,viewMatrix).y);
      outgoingLight = mix(outgoingLight,vec3(.69,.80,.91) * (.69+.28*powdered),
        vFoliage * uSnowDust * powdered);
      float rim = 1.0 - abs(dot(normal, normalize(vViewPosition)));
      outgoingLight += vFoliage * diffuseColor.rgb * vec3(1.0,.93,.60)
        * (.085 + .21 * rim * rim + (gl_FrontFacing ? .0 : .12));
      #include <opaque_fragment>
    `);
  };
  return mat;
}

/** Reuse the live instance slots (transforms, hidden layers, previews and picking). Never
 * overwrite the shared model cache or group.geo, which remain the editor's sizing reference. */
export class VegetationLayer {
  private snow = { value: 0 };
  private wind = { value: 0 };
  private mat: THREE.MeshLambertMaterial;
  private cache = new Map<string, THREE.BufferGeometry | null>();
  private originals = new Map<InstanceGroup, THREE.Material | THREE.Material[]>();
  private meadow?: Meadow;
  animated = false;

  constructor(private scene: THREE.Scene, fade: ProximityFade, time: THREE.IUniform<number>) {
    this.mat = foliageMaterial(fade, time, this.wind, this.snow);
  }

  update(state: GridState, groups: ReadonlyMap<string, InstanceGroup>, focus: THREE.Vector3,
    distance: number, options: VegetationOptions): void {
    const detail = treeDetail(distance);
    this.snow.value = Number(!!options.snow);
    this.wind.value = options.wind && detail > 0 ? 1 : 0;
    if (options.trees) {
      for (const [key, group] of groups) {
        if (!key.startsWith('m:tree-') || !group.mesh.count) continue;
        const id = key.slice(2);
        const lodKey = id + '/' + detail;
        if (!this.cache.has(lodKey)) {
          if (!group.geo.boundingBox) group.geo.computeBoundingBox();
          this.cache.set(lodKey, crown(id, group.geo.boundingBox!, detail));
        }
        const geometry = this.cache.get(lodKey);
        if (!geometry || group.mesh.geometry === geometry) continue;
        if (!this.originals.has(group)) this.originals.set(group, group.mesh.material);
        group.mesh.geometry = geometry;
        group.mesh.material = this.mat;
        group.boundsStale = true;
      }
      for (const group of this.originals.keys()) {
        if (groups.get(group.mesh.name) !== group) this.originals.delete(group);
      }
    } else this.restoreTrees();
    if (options.grass && detail >= 2) {
      this.meadow ??= new Meadow(this.scene, this.mat);
      this.meadow.update(state, focus, detail === 3);
    } else {
      this.meadow?.dispose();
      this.meadow = undefined;
    }
    this.animated = !!this.wind.value && (!!this.meadow || this.originals.size > 0);
  }

  private restoreTrees(): void {
    for (const [group, material] of this.originals) {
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
