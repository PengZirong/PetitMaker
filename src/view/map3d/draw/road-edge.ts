import { bindSunTiles } from '../lighting/sun-tiles';
import { Matrix4, type IUniform, type Material } from 'three';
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

// Share the plain road program, with no spill on user art, prints, ghosts
// or maps with no active villa. Lambert already interpolates the view point.
const noPorch = { value: new Matrix4().multiplyScalar(0) };
const porchLight = /* glsl */ `
  #if defined(USE_MAP) && defined(USE_COLOR_ALPHA) && NUM_DIR_LIGHTS > 0
  if (uRoadPorch[3].w > .5 && directionalLights[0].color.g > 2.20) {
    vec3 point = cameraPosition - vViewPosition * mat3(viewMatrix);
    vec3 q = (uRoadPorch * vec4(point,1.)).xyz;
    // The sill contact spans .48 cells, with the step ends at ±.465
    // in its local X. Only illuminate the outside, on the same level.
    float run = -.48*q.z;
    if (abs(q.y) < .025 && run > 0. && run < 3.6 && abs(q.x) < .465) {
      float nearSill = smoothstep(0.,.07,run);
      float surround = (1.-smoothstep(.30,.465,abs(q.x))) *
                       (1.-smoothstep(.25,3.6,run)) * nearSill;
      // The sides of the portico cut skylight. Shade the exposed edge
      // of the stones a little more without modifying feather or ink.
      float aperture = 1.-smoothstep(.0,.31,abs(q.x));
      float shoulder = 1.-smoothstep(.35,1.,vColor.a);
      outgoingLight *= 1.-surround*(.22*(1.-aperture)+.25*shoulder);
      // The entrance throws its warmest light just beyond the last
      // slab. Keep the dark mortar and leave headroom on pale stones.
      float pool = max(0.,1.-12.*q.x*q.x);
      float flux = .64*surround*pool*pool/(1.+1.3*run*run);
      outgoingLight += diffuseColor.rgb * vec3(1.,.48,.115) * flux *
                       clamp(1.-outgoingLight.r,0.,1.);
    }
  }
  #endif
`;

/** The stock feather is the same smoothstep in both modes. In HQ the
 * sampled ink opacity stays outside it, so a translucent surface print
 * keeps its authored alpha. Only the optional remodel perturbs coverage. */
export function softenRoadEdge(material: Material, preview = false, stock?: Finish, clock = { value: 0 },
  { remodel = false, porch }: { remodel?: boolean; porch?: IUniform<Matrix4> } = {}): void {
  const finish = remodel ? stock : undefined;
  material.onBeforeCompile = (shader, renderer) => {
    bindSunTiles(shader, renderer, preview);
    // Three reuses a material's latest uniform table when it returns
    // to a cached program. Keep the same clock through Classic even
    // though only the preview shader declares and reads this uniform.
    shader.uniforms.uRoadTime = clock;
    shader.uniforms.uRoadPorch = stock && porch ? porch : noPorch;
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
    if (!finish) {
      shader.fragmentShader = 'uniform mat4 uRoadPorch;\n' + shader.fragmentShader.replace(
        '#include <opaque_fragment>', porchLight + '#include <opaque_fragment>');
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
