import { bindSunTiles } from '../lighting/sun-tiles';
import { acquireLattice, valueNoise } from './noise-lattice';
import { bindWater } from '../water/material';
import { bindGround, ground } from './ground-material';
import * as THREE from 'three';

const styleByClock = new WeakMap<THREE.IUniform<number>, THREE.IUniform<THREE.Vector2>>();
export function sceneStyle(time: THREE.IUniform<number>): THREE.IUniform<THREE.Vector2> {
  let style = styleByClock.get(time);
  if (!style) {
    style = { value: new THREE.Vector2(1, 0) };
    styleByClock.set(time, style);
  }
  return style;
}

type Surface = 'ground' | 'ocean' | 'water' | 'fall' | 'object';

// The grid pass already supplies vGridW in map coordinates, including on the sea frame.
// The same phase on either side of a chunk boundary keeps edits and camera motion seamless.
const noise = /* glsl */ `
float meadowHash(vec2 p) {
  vec3 a = fract(vec3(p.xyx) * vec3(.1031, .11369, .13787));
  a += dot(a, a.yzx + 19.19);
  return fract((a.x + a.y) * a.z);
}
${valueNoise}
`;

// Apply before tone mapping, fog and editor overlays. The global Lambert chunks stay untouched.
const wrap = /* glsl */ `
if (uSceneStyle.x > .5) {
float edgeLight = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
// Estimate illumination independently of pigment. Dark wood in sun should stay warm.
float sunShare = dot(reflectedLight.directDiffuse, vec3(.30,.59,.11)) /
                 max(.012, dot(diffuseColor.rgb, vec3(.30,.59,.11)));
float shaded = 1.0 - smoothstep(.42,.76,sunShare);
outgoingLight *= mix(vec3(1.02,1.,.97), vec3(.87,.94,1.09), shaded);
outgoingLight += edgeLight * vec3(.044,.038,.020) * (1.0 - .72 * shaded);
float luma = dot(outgoingLight, vec3(.2126,.7152,.0722));
outgoingLight = mix(vec3(luma), outgoingLight, .98);
outgoingLight += vec3(.006,.009,.013) * (1.0 - smoothstep(.04,.48,luma));
// Soft shoulder in linear light preserves white roof and wall detail.
vec3 hot = max(outgoingLight - .76, vec3(0.0));
outgoingLight = min(outgoingLight, vec3(.76)) + hot / (1.0 + hot * 4.0);
}
`;

/** Chain the original grid / depth / proximity hooks. Switching back restores both callbacks,
 * including the cache identity of the stock program, even when two renderers share a page. */
export function previewMaterial(mat: THREE.Material, surface: Surface, time: THREE.IUniform<number>): () => void {
  const field = surface === 'object' ? undefined : acquireLattice(time);
  const compile = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  const originalKey = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => originalKey + '|meadow-v3-' + surface;
  mat.onBeforeCompile = (shader, renderer) => {
    if (surface !== 'fall') bindSunTiles(shader, renderer);
    compile.call(mat, shader, renderer);
    shader.uniforms.uSceneStyle = sceneStyle(time);
    shader.uniforms.uSkyTime = time;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>',
      '#include <common>\nuniform vec2 uSceneStyle;\nuniform float uSkyTime;\n#define CLOUD_TIME uSkyTime\n');
    if (surface === 'ground') {
      shader.fragmentShader = '#define HQ_TURF\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
        // bindGround has already assigned part of the existing cloud
        // to direct light. Only the residual filters the combined light.
        // Skylight still reaches the blue channel under a passing cloud.
        outgoingLight *= 1. - vec3(.156,.129,.073) * shadeCloud;
        // Snow is a scene-wide switch. In daylight skip the normal
        // transform and irradiance ratio on every land fragment.
        if (uSceneStyle.y > 0.) {
          float upness = max(0.,inverseTransformDirection(normal,viewMatrix).y);
          float frost = smoothstep(.58,.94,upness) * smoothstep(-.14,-.025,vGridW.y) * uSceneStyle.y;
          outgoingLight = mix(outgoingLight, vec3(.77,.86,.96) * (.63 + .4 * clamp(length(reflectedLight.directDiffuse) / max(.01, length(diffuseColor.rgb)),0.,1.)), frost);
        }
        #include <opaque_fragment>
      `);
    }
    if (surface !== 'object') {
      shader.uniforms.uStreamTime = time;
      shader.uniforms.uLattice = { value: field!.texture };
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uStreamTime;\n' + noise);
      if (surface === 'ground') {
        bindGround(mat, shader);
        shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
          #include <color_fragment>
          float bladeShade = 0., landGain = 1., grassShare = 0.;
          float cutExposure = 0.;
          vec2 slabNoise = vec2(-1.);
          {
            ${ground}
          }
        `);
      } else {
        bindWater(mat, shader, surface === 'fall', surface === 'ocean');
      }
    }
    if (surface === 'object' || surface === 'ground') {
      shader.fragmentShader = '#define HQ_SUN\n' + shader.fragmentShader.replace('#include <opaque_fragment>', wrap + '\n#include <opaque_fragment>');
    }
  };
  mat.needsUpdate = true;
  return () => {
    // Evict the HQ uniform table before switching back to the stock program. Textures
    // and instance buffers belong to the scene and remain valid across material disposal.
    mat.dispose();
    field?.release();
    mat.onBeforeCompile = compile;
    mat.customProgramCacheKey = key;
    mat.needsUpdate = true;
  };
}
