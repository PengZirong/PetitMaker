import type * as THREE from 'three';

type Surface = 'ground' | 'water' | 'fall' | 'object';

// The grid pass already supplies vGridW in map coordinates, including on the sea frame.
// The same phase on either side of a chunk boundary keeps edits and camera motion seamless.
const noise = /* glsl */ `
float meadowHash(vec2 p) {
  vec3 a = fract(vec3(p.xyx) * vec3(.1031, .11369, .13787));
  a += dot(a, a.yzx + 19.19);
  return fract((a.x + a.y) * a.z);
}
float meadowNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f *= f * (3.0 - 2.0 * f);
  return mix(mix(meadowHash(i), meadowHash(i+vec2(1,0)), f.x),
             mix(meadowHash(i+vec2(0,1)), meadowHash(i+vec2(1)), f.x), f.y);
}
`;

const ground = /* glsl */ `
vec3 p = vGridW;
float cover = meadowNoise(p.xz * .38);
float grain = meadowNoise(p.xz * 5.0 + p.y);
float detail = 1.0 - smoothstep(.025, .16, length(fwidth(p)));
vec3 wn = normalize(cross(dFdx(p), dFdy(p)));
float up = abs(wn.y);
if (diffuseColor.g > diffuseColor.r && diffuseColor.g > diffuseColor.b && p.y > -.1) {
  vec3 lawn = mix(vec3(.175,.42,.066), vec3(.44,.70,.12), cover);
  lawn *= 1.0 + .14 * (grain - .5) * detail;
  lawn = mix(lawn, diffuseColor.rgb, .18);
  // A thin turf band, then ochre strata. Low light near the foot anchors each terrace.
  float band = fract(p.y - .02 + .038 * grain);
  float turf = max(smoothstep(.32, .82, up), smoothstep(.735, .84, band));
  vec3 earth = mix(vec3(.39,.192,.087), vec3(.68,.408,.196), band);
  earth *= .87 + .18 * grain;
  diffuseColor.rgb = mix(earth, lawn, turf);
} else if (up > .8 && p.y > 0.0) {
  diffuseColor.rgb *= .92 + .12 * cover + .06 * (grain - .5) * detail;
}
`;

const water = /* glsl */ `
vec2 p = vGridW.xz;
float t = uStreamTime;
float fine = 1.0 - smoothstep(.035, .22, length(fwidth(p)));
float swell = meadowNoise(p * .64 + vec2(.08, .13) * t);
float ripple = sin(p.y * 12.0 + 4.0 * swell + t * 1.45 + sin(p.x * 3.8 + t));
float sparkle = smoothstep(.88, .99, ripple) * smoothstep(.57, .79, meadowNoise(p*2.7 - t*.26));
vec3 eye = normalize(cameraPosition - vGridW);
float fresnel = pow(1.0 - clamp(abs(eye.y), 0.0, 1.0), 3.0);
vec3 pool = mix(vec3(.022,.30,.38), vec3(.065,.65,.66), swell);
pool += fine * (.018 * ripple + sparkle * vec3(.57,.65,.64));
diffuseColor.rgb = mix(pool, vec3(.59,.87,.95), .12 + .6 * fresnel);
`;

const fall = /* glsl */ `
float crossStream = vGridW.x + vGridW.z;
float phase = vGridW.y + uStreamTime * 1.55;
float threads = meadowNoise(vec2(crossStream * 14.0, phase * 1.7));
float white = smoothstep(.53, .87, threads) * (1.0 - smoothstep(.05,.24,fwidth(crossStream)));
diffuseColor.rgb = mix(vec3(.13,.63,.74), vec3(.88,1.,1.), .24 + .70 * white);
diffuseColor.a = max(diffuseColor.a, .77 + .18 * white);
`;

// Apply before tone mapping, fog and editor overlays. The global Lambert chunks stay untouched.
const wrap = /* glsl */ `
float edgeLight = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
// Estimate illumination independently of pigment. Dark wood in sun should stay warm.
float sunShare = dot(reflectedLight.directDiffuse, vec3(.30,.59,.11)) /
                 max(.012, dot(diffuseColor.rgb, vec3(.30,.59,.11)));
float shaded = 1.0 - smoothstep(.42,.76,sunShare);
outgoingLight *= mix(vec3(1.02,1.,.97), vec3(.75,.84,1.01), shaded);
outgoingLight += edgeLight * vec3(.044,.038,.020) * (1.0 - .72 * shaded);
float luma = dot(outgoingLight, vec3(.2126,.7152,.0722));
outgoingLight = mix(vec3(luma), outgoingLight, .88);
outgoingLight += vec3(.012,.018,.023) * (1.0 - smoothstep(.04,.48,luma));
// Soft shoulder in linear light preserves white roof and wall detail.
vec3 hot = max(outgoingLight - .76, vec3(0.0));
outgoingLight = min(outgoingLight, vec3(.76)) + hot / (1.0 + hot * 4.0);
`;

/** Chain the original grid / depth / proximity hooks. Switching back restores both callbacks,
 * including the cache identity of the stock program, even when two renderers share a page. */
export function previewMaterial(mat: THREE.Material, surface: Surface, time: THREE.IUniform<number>): () => void {
  const compile = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  const originalKey = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => originalKey + '|meadow-v2-' + surface;
  mat.onBeforeCompile = (shader, renderer) => {
    compile.call(mat, shader, renderer);
    if (surface !== 'object') {
      const body = surface === 'ground' ? ground : surface === 'fall' ? fall : water;
      shader.uniforms.uStreamTime = time;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uStreamTime;\n' + noise)
        .replace('#include <color_fragment>', '#include <color_fragment>\n{\n' + body + '\n}');
    }
    if (surface === 'object' || surface === 'ground') {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', wrap + '\n#include <opaque_fragment>');
    }
  };
  mat.needsUpdate = true;
  return () => {
    mat.onBeforeCompile = compile;
    mat.customProgramCacheKey = key;
    mat.needsUpdate = true;
  };
}
