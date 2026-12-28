import * as THREE from 'three';
import type { GridState } from '../../../core/model/types';
import { bucketSpan } from '../../../core/grid/buckets';
import { zoneSurface } from '../geometry/coords';

const REACH = 12;

/** One signed cell-centred distance texture spans both the saved rectangle
 * and its four ocean strips. Positive offshore, negative inland. Only zone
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
    const bytes = new Uint8Array(count);
    this.bytes = bytes;
    this.texture = new THREE.DataTexture(bytes, this.size.x, this.size.y, THREE.RedFormat);
    this.texture.minFilter = this.texture.magFilter = THREE.LinearFilter;
    this.read(state, 0, 0, width, height);
    this.flush();
  }

  private read(state: GridState, x0: number, y0: number, x1: number, y1: number): void {
    for (let y = y0; y < y1; y++) {
      let i = (y + REACH) * this.size.x + x0 + REACH;
      for (let x = x0; x < x1; x++, i++) {
        const cell = state.cells[y]?.[x];
        const land = cell && zoneSurface(cell.zone) === 'land' ? 1 : 0;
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
      const i = y*w+x, v = land[i];
      if (land[i-1] !== v || land[i+1] !== v || land[i-w] !== v || land[i+w] !== v) d[i] = .5;
      else d[i] = Math.min(REACH, Math.min(d[i-1]!, d[i-w]!) + 1,
        Math.min(d[i-w-1]!, d[i-w+1]!) + Math.SQRT2);
    }
    for (let y = h-2; y > 0; y--) for (let x = w-2; x > 0; x--) {
      const i = y*w+x;
      d[i] = Math.min(d[i]!, Math.min(d[i+1]!, d[i+w]!) + 1,
        Math.min(d[i+w-1]!, d[i+w+1]!) + Math.SQRT2);
    }
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.round(127.5 * (1 + (land[i] ? -1 : 1) * d[i]! / REACH));
    }
    this.texture.needsUpdate = true;
  }

  /** Called after previewMaterial, which owns restoration of the original
   * hooks and program key. The same sampler is used on ground and water. */
  bind(material: THREE.Material, wet: boolean): void {
    const compile = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + '|coast';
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
// Restrict the damp band to sandy pigments near ground level. Vary the
// run-up separately from the moving water so the sand dries gradually.
if (vGridW.y < .09 && diffuseColor.r > diffuseColor.g && diffuseColor.g > diffuseColor.b) {
  float beach = coastDistance(vGridW.xz);
  float eddy = meadowNoise(vGridW.xz*.58) - .5;
  float wash = smoothstep(-2.75, -.15, beach + .91*eddy) * uLand.y;
  diffuseColor.rgb *= mix(vec3(1.),vec3(.69,.57,.48),wash);
}
`;
