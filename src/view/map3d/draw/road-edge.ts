import type { Material } from 'three';
import type { RoadMaterialPattern } from '../../../config/catalog/road-material';

type Finish = 'garden' | 'earth' | 'cobble';

/** Match only the catalog's own stock image at its native scale. User patterns and prints
 * on top of those roads still retain their material, sampling, transparency and orientation. */
export function roadFinish(id: string, pattern?: RoadMaterialPattern): Finish | undefined {
  if (typeof pattern !== 'object' || pattern.kind !== 'image' || pattern.image !== id) return;
  if (id === 'path-cobblestone' && pattern.repeat === 3) return 'cobble';
  if (id === 'path-garden-stone' && pattern.repeat === 2.5) return 'garden';
  if (id === 'path-rustic-dirt' && pattern.repeat === 2) return 'earth';
}

const field = /* glsl */ `
  float roadSeed(vec2 cell) {
    vec3 q = fract(cell.xyx * vec3(.1031,.1030,.0973));
    q += dot(q,q.yzx + 33.33);
    return fract((q.x+q.y)*q.z);
  }
  float roadNoise(vec2 p) {
    vec2 cell = floor(p), t = fract(p);
    t *= t * (3. - 2.*t);
    return mix(mix(roadSeed(cell),roadSeed(cell+vec2(1,0)),t.x),
               mix(roadSeed(cell+vec2(0,1)),roadSeed(cell+vec2(1)),t.x),t.y);
  }
`;

// The catalog artwork has already been sampled by <map_fragment>. Only vary
// coverage at the joined outline. Lighting and shadows act on the original RGB.
const catalogEdge = (finish: Finish) => /* glsl */ `
  if (margin > 0.) {
    float cloud = roadNoise(p*1.24);
    float tuft = nearby > 0. ? (roadNoise(p*17.)-.5)*nearby : 0.;
    tuft *= ${finish === 'earth' ? '1.' : '.57'};
    diffuseColor.a = smoothstep(.075, .99, a + margin * (.91*tuft + .46*(cloud-.5) - .165));
  }
`;

const edge = /* glsl */ `
  float wave = sin(p.x * 29.0 + sin(p.y * 18.0)) * cos(p.y * 31.0 - sin(p.x * 13.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.32,.215,.101), margin * .43);
  diffuseColor.a = smoothstep(.04,1.0,a + margin * (.29 * wave * nearby - .14));
`;

/** A continuous field in map coordinates, independent of the camera and of mesh batching. */
export function softenRoadEdge(material: Material, preview = false, finish?: Finish, clock = { value: 0 }): void {
  material.onBeforeCompile = (shader) => {
    if (preview) {
      const varyings = 'varying vec2 vRoadPoint;\n';
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\n' + varyings)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoadPoint = (modelMatrix * vec4(transformed, 1.)).xz;\n');
      shader.uniforms.uRoadTime = clock;
      shader.fragmentShader = '#define HQ_SUN 1\n#define CLOUD_TIME uRoadTime\nuniform float uRoadTime;\n' + shader.fragmentShader.replace('#include <common>', '#include <common>\n' + varyings + (finish ? field : ''));
    }
    const fragment = /* glsl */ `
    {
      float a = diffuseColor.a;
      vec2 p = vRoadPoint;
      float pixel = length(fwidth(p));
      float nearby = 1.-smoothstep(.02,.09,pixel);
      float margin = 4.*a*(1.-a);
      ${finish ? catalogEdge(finish) : edge}
    }
    `;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\n' + (preview ? fragment : 'diffuseColor.a = smoothstep( 0.0, 1.0, diffuseColor.a );'),
    );
  };
  material.customProgramCacheKey = () => preview ? 'road-edge-ground-' + (finish ?? 'plain') : 'road-edge';
}
