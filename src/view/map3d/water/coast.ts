import * as THREE from 'three';
import type { GridState } from '../../../core/model/types';
import { bucketSpan } from '../../../core/grid/buckets';
import { isGrassZone, isRimZone } from '../../../core/game/zones';
import { GROUND_SLAB_Y, SEA_Y, zoneSurface } from '../geometry/coords';

const REACH = 12;
const SEA = 0, SAND = 1, RIM = 2, GRASS = 3;

/** One signed cell-centred distance texture spans both the saved rectangle
 * and its four ocean strips. Red is positive offshore, negative inland.
 * Green is the grass/sand mix across the half-cell rim. Only zone
 * changes invalidate it; riverbed painting does not redefine the sea. */
export class CoastField {
  private readonly land: Uint8Array;
  private readonly distance: Float32Array;
  private readonly bytes: Uint8Array;
  readonly texture: THREE.DataTexture;
  private readonly size: THREE.Vector2;
  private changed = true;

  constructor(state: GridState) {
    const { width, height } = state.template;
    this.size = new THREE.Vector2(width + REACH*2, height + REACH*2);
    const count = this.size.x * this.size.y;
    this.land = new Uint8Array(count);
    this.distance = new Float32Array(count);
    const bytes = new Uint8Array(count * 2);
    this.bytes = bytes;
    this.texture = new THREE.DataTexture(bytes, this.size.x, this.size.y, THREE.RGFormat);
    this.texture.minFilter = this.texture.magFilter = THREE.LinearFilter;
    this.read(state, 0, 0, width, height);
    this.flush();
  }

  private read(state: GridState, x0: number, y0: number, x1: number, y1: number): void {
    for (let y = y0; y < y1; y++) {
      let i = (y + REACH) * this.size.x + x0 + REACH;
      for (let x = x0; x < x1; x++, i++) {
        const cell = state.cells[y]?.[x];
        const land = !cell || zoneSurface(cell.zone) === 'sea' ? SEA
          : isGrassZone(cell.zone) ? GRASS : isRimZone(cell.zone) ? RIM : SAND;
        if (land !== this.land[i]) {
          this.land[i] = land;
          this.changed = true;
        }
      }
    }
  }

  updateBucket(state: GridState, cx: number, cy: number): void {
    if (cx < 0 || cy < 0) return;
    const { x0, y0, x1, y1 } = bucketSpan(cx, cy, state.template.width, state.template.height);
    this.read(state, x0, y0, x1, y1);
  }

  /** A two-pass chamfer transform, once per group of edits. Both sides of
   * a land/sea transition start half a cell away from the physical edge. */
  flush(): void {
    if (!this.changed) return;
    this.changed = false;
    const { land, distance: d, bytes, size: { x: w, y: h } } = this;
    d.fill(REACH);
    for (let y = 1; y < h-1; y++) for (let x = 1; x < w-1; x++) {
      const i = y*w+x, v = !!land[i];
      if (!!land[i-1] !== v || !!land[i+1] !== v || !!land[i-w] !== v || !!land[i+w] !== v) d[i] = .5;
      else d[i] = Math.min(REACH, Math.min(d[i-1]!, d[i-w]!) + 1,
        Math.min(d[i-w-1]!, d[i-w+1]!) + Math.SQRT2);
    }
    for (let y = h-2; y > 0; y--) for (let x = w-2; x > 0; x--) {
      const i = y*w+x;
      d[i] = Math.min(d[i]!, Math.min(d[i+1]!, d[i+w]!) + 1,
        Math.min(d[i+w-1]!, d[i+w+1]!) + Math.SQRT2);
    }
    // The mesh colours the grass-facing half of a rim cell green. Start
    // with that same midpoint, then soften isolated steps with a separable
    // [1,2,1] kernel. This costs one pass on zone edits, not nine samples
    // per pixel. The padded exterior is always sea.
    const sand = (i: number) => land[i] === GRASS ? 0 : land[i] === RIM ? 1 : 2;
    for (let i = 0; i < land.length; i++) {
      bytes[2*i] = Math.round(127.5 * (1 + (land[i] ? -1 : 1) * d[i]! / REACH));
      if (!land[i]) { bytes[2*i+1] = 255; continue; }
      const sides = sand(i-1) + sand(i+1) + sand(i-w) + sand(i+w);
      const corners = sand(i-w-1) + sand(i-w+1) + sand(i+w-1) + sand(i+w+1);
      bytes[2*i+1] = Math.round(255 * (4*sand(i) + 2*sides + corners) / 32);
    }
    this.texture.needsUpdate = true;
  }

  /** Called after previewMaterial, which owns restoration of the original
   * hooks and program key. The same sampler is used on ground and water. */
  bind(material: THREE.Material, wet: boolean): void {
    const compile = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + '|coast-rg';
    material.onBeforeCompile = (shader, renderer) => {
      compile.call(material, shader, renderer);
      shader.uniforms.uCoast = { value: this.texture };
      shader.uniforms.uCoastSize = { value: this.size };
      shader.fragmentShader = '#define COAST_FIELD\n' + shader.fragmentShader.replace('#include <common>', `
        #include <common>
        uniform sampler2D uCoast;
        uniform vec2 uCoastSize;
        float coastDistance(vec2 p) {
          return (texture2D(uCoast, p / uCoastSize + .5).r * 2. - 1.) * ${REACH.toFixed(1)};
        }`);
      if (!wet) shader.fragmentShader = shader.fragmentShader.replace('#include <alphamap_fragment>', wetSand);
    };
  }

  dispose(): void { this.texture.dispose(); }
}

const wetSand = /* glsl */ `
#include <alphamap_fragment>
// Only the original ground slab carries grass/sand transitions. Road
// coatings, cliff tops, submerged riverbeds and the editing grid stay intact.
float coastPixel = length(fwidth(vGridW.xz));
if (vGridW.y < .09 && uLand.y > 0.) {
  vec2 edge = texture2D(uCoast, vGridW.xz / uCoastSize + .5).rg * 2. - 1.;
  float beach = edge.r * ${REACH.toFixed(1)};
  float overlap = 1. - smoothstep(.42, .95, abs(edge.g));
  float sandShare = float(diffuseColor.r > diffuseColor.g && diffuseColor.g > diffuseColor.b);
  if (overlap > 0. && abs(vGridW.y - ${GROUND_SLAB_Y.toFixed(4)}) < .0005) {
    vec2 shore = mat2(.819,.574,-.574,.819) * vGridW.xz;
    float patchTone = meadowNoise(shore*.58);
    float grainTone = meadowNoise(vGridW.xz*4.6 + vec2(vGridW.y*1.4,patchTone));
    float fineScale = 1. - smoothstep(.025,.109,coastPixel);
    float tips = meadowNoise(shore*vec2(15.,7.) + 1.4*grainTone);
    float limit = edge.g + .52*(patchTone-.5)
      + fineScale*(.32*(grainTone-.5) + .19*(tips-.5));
    // Small isolated sandy flecks on turf, short pale blades over dry sand.
    float straw = smoothstep(-.43,.08,limit);
    float sand = smoothstep(-.078 - coastPixel, .235 + coastPixel, limit);
    vec3 lawn = mix(vec3(.11,.34,.029), vec3(.23,.56,.066),patchTone);
    vec3 dune = mix(vec3(.84,.59,.30), vec3(1.,.84,.496),patchTone);
    vec3 strawTips = mix(vec3(.37,.47,.09),vec3(.74,.67,.228),grainTone);
    vec3 mixed = mix(mix(lawn,strawTips,straw*.8),dune,sand);
    mixed *= 1. + fineScale*(.11*(grainTone-.5)+.18*(tips-.5));
    diffuseColor.rgb = mix(diffuseColor.rgb,mixed,overlap);
    sandShare = mix(sandShare,sand,overlap);
  }
  if (sandShare > 0. && beach > -3.22) {
    float eddy = meadowNoise(vGridW.xz*.58) - .5;
    float wash = smoothstep(-2.96, -.19, beach + 1.16*eddy) * sandShare;
    float slope = 1. - smoothstep(${SEA_Y.toFixed(3)}, ${GROUND_SLAB_Y.toFixed(3)},vGridW.y);
    // Saturated sand carries into a thin film of green water on the slope.
    // Avoid painting the deep floor or the vertical faces of the grass bank.
    float apron = float(vGridW.y > ${(SEA_Y-.112).toFixed(3)}) * smoothstep(.45,.94,edge.g);
    float noiseSand = meadowNoise(vGridW.xz*5.7);
    vec3 dampSand = vec3(.59,.275,.127)*(1.+.36*eddy+.1*(noiseSand-.5));
    vec3 wading = vec3(.292,.446,.253)*(1.+.21*eddy);
    diffuseColor.rgb = mix(diffuseColor.rgb,dampSand,wash*apron*.78);
    diffuseColor.rgb = mix(diffuseColor.rgb,wading,slope*apron*sandShare);
  }
}
`;
