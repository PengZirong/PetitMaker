import { bindSunTiles } from '../lighting/sun-tiles';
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

// Only soften the vertex coverage. Before <color_fragment>, diffuseColor.a
// carries the material opacity and sampled ink. A translucent texel on a fully
// covered tile is part of the artwork, even when its alpha looks like a verge.
const catalogEdge = (finish: Finish) => /* glsl */ `
  vec2 p = vRoadPoint;
  float nearby = 1.-smoothstep(.02,.09,length(fwidth(p)));
  float margin = 4.*a*(1.-a);
  // Perspective interpolation can turn full coverage into .99999994.
  // For either finish the noise term lies in [-.85,.52]. At these
  // endpoints even its extrema still clamp to the same smoothstep.
  // Keep the sampled ink alpha, including any translucent texels.
  if (a >= .998 && a < 1.) {
    diffuseColor.a = roadOpacity;
  } else if (a <= .024 && a > 0.) {
    diffuseColor.a = 0.;
  } else if (margin > 0.) {
    float cloud = roadNoise(p*1.24);
    float tuft = nearby > 0. ? (roadNoise(p*17.)-.5)*nearby : 0.;
    tuft *= ${finish === 'earth' ? '1.' : '.57'};
    diffuseColor.a = roadOpacity * smoothstep(.075, .99, a + margin * (.91*tuft + .46*(cloud-.5) - .165));
  }
`;

/** The stock feather is the same smoothstep in both modes. In HQ the
 * sampled ink opacity stays outside it, so a translucent surface print
 * keeps its authored alpha. Only the optional remodel perturbs coverage. */
export function softenRoadEdge(material: Material, preview = false, stock?: Finish, clock = { value: 0 }, remodel = false): void {
  const finish = remodel ? stock : undefined;
  material.onBeforeCompile = (shader, renderer) => {
    bindSunTiles(shader, renderer, preview);
    // Three reuses a material's latest uniform table when it returns
    // to a cached program. Keep the same clock through Classic even
    // though only the preview shader declares and reads this uniform.
    shader.uniforms.uRoadTime = clock;
    if (!preview) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.a = smoothstep( 0.0, 1.0, diffuseColor.a );',
      );
      return;
    }
    if (finish) {
      const varyings = 'varying vec2 vRoadPoint;\n';
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\n' + varyings)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoadPoint = (modelMatrix * vec4(transformed, 1.)).xz;\n');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + varyings + field);
    }
    shader.fragmentShader = '#define HQ_SUN 1\n#define CLOUD_TIME uRoadTime\nuniform float uRoadTime;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', /* glsl */ `
        float roadOpacity = diffuseColor.a;
        #include <color_fragment>
        #ifdef USE_COLOR_ALPHA
        {
          float a = vColor.a;
          ${finish ? catalogEdge(finish) : 'diffuseColor.a = roadOpacity * smoothstep(0., 1., a);'}
        }
        #endif
      `);
  };
  material.customProgramCacheKey = () => preview ? 'road-edge-ground-' + (finish ?? 'plain') : 'road-edge';
}
