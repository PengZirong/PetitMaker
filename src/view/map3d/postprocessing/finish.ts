import { SEA_Y } from '../geometry/coords';
import * as THREE from 'three';
import type { RenderProfile } from '../../../state/display/render-profile';

const aoStrength = .54, contactStrength = .68;

/** Piggyback on the existing linear resolve. Depth is sampled only in full-quality previews. */
export class Finish {
  private active = false;
  private params = {
    uD: { value: null as THREE.DepthTexture | null },
    uTexel: { value: new THREE.Vector2() },
    uNative: { value: false },
    uHighlights: { value: false },
    uProjection: { value: new THREE.Vector2() },
    uSeaRay: { value: new THREE.Vector4() },
    uPlane: { value: new THREE.Vector2() },
    uFinish: { value: new THREE.Vector4() },
  };

  constructor(private target: THREE.WebGLRenderTarget, private copy: THREE.MeshBasicMaterial) {}

  configure(profile?: RenderProfile): void {
    const { target, copy } = this;
    // An eight-bit intermediate has already clipped the scene. Leave the
    // fallback unchanged and keep the curve out of Classic and weather.
    const highlights = !!(profile?.post && profile.grade && profile.environment === 'day'
      && target.texture.type === THREE.HalfFloatType);
    this.params.uHighlights.value = highlights;
    const active = highlights || !!(profile?.post && (profile.ao || profile.bloom || profile.contact || profile.exposure !== 1));
    // Keep depth testing in every scene pass. Only AO and contact need a resolved
    // depth copy after MSAA, even when bloom or exposure keeps the finish active.
    target.resolveDepthBuffer = !!(profile?.post && (profile.ao || profile.contact));
    const depth = target.resolveDepthBuffer;
    // r169 stores only the last compiled uniform dictionary on each material.
    // Dispose the program on a mode change to avoid stale sampler bindings.
    if (active !== this.active || depth !== !!this.params.uD.value) {
      copy.dispose();
      if (depth !== !!this.params.uD.value) {
        target.dispose();
        target.depthTexture = this.params.uD.value = depth
          ? new THREE.DepthTexture(target.width, target.height, THREE.UnsignedIntType) : null;
      }
      if (active) {
        copy.customProgramCacheKey = () => depth ? 'preview-linear-finish' : 'preview-colour-finish';
        copy.onBeforeCompile = shader => {
          Object.assign(shader.uniforms, this.params);
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', functions + (depth ? depthFunctions : ''))
            .replace('#include <map_fragment>', centre)
            .replace('#include <opaque_fragment>', depth ? pass : colourPass);
        };
      } else {
        if (copy.defines) {
          delete copy.defines.DENSE_RESOLVE;
          delete copy.defines.FULL_OCCLUSION;
        }
        delete (copy as Partial<THREE.MeshBasicMaterial>).customProgramCacheKey;
        delete (copy as Partial<THREE.MeshBasicMaterial>).onBeforeCompile;
      }
      this.active = active;
      copy.needsUpdate = true;
    }
    const full = !!(depth && profile?.ao && profile.contact);
    if (active && (copy.defines?.DENSE_RESOLVE !== !!profile?.ultra || copy.defines?.FULL_OCCLUSION !== full)) {
      copy.defines = { ...copy.defines, DENSE_RESOLVE: !!profile?.ultra, FULL_OCCLUSION: full };
      copy.needsUpdate = true;
    }
    if (profile) this.params.uFinish.value.set(profile.ao ? aoStrength : 0, profile.contact ? contactStrength : 0,
      profile.bloom ? (profile.ultra ? .24 : .16) : 0, profile.exposure);
  }

  frame(camera: THREE.Camera, output?: { width: number; height: number }): void {
    if (!this.active) return;
    const { width, height } = this.target;
    this.params.uNative.value = output?.width === width && output.height === height;
    this.params.uTexel.value.set(1 / width, 1 / height);
    // Horizontal bloom extent in UV space and AO radius at unit depth.
    this.params.uProjection.value.set(.008 * height / width, .147 * camera.projectionMatrix.elements[5]! * .5 * height);
    if (!this.params.uD.value || !(camera instanceof THREE.PerspectiveCamera)) return;
    this.params.uPlane.value.set(camera.near, camera.far);
    // Recover height relative to the sea with one dot product in the
    // resolve. Include projection offsets (asymmetric and tiled views).
    camera.updateWorldMatrix(true, false);
    const p = camera.projectionMatrix.elements, w = camera.matrixWorld.elements;
    const x = w[1]! / p[0]!, y = w[5]! / p[5]!;
    this.params.uSeaRay.value.set(x, y, x*p[8]! + y*p[9]! - w[9]!, w[13]! - SEA_Y);
  }
}

const functions = /* glsl */ `
#include <common>
uniform bool uNative, uHighlights;
// Apply the same display curve separately to each linear channel. A
// sunlit red channel should not erase a green or blue texture gradient.
// At the knee the curve joins the identity with unit slope. Resolve only
// after ambient occlusion, glow and exposure have contributed.
vec3 daylightHighlights(vec3 rgb) {
  if (!uHighlights) return rgb;
  // Every knee is at least .76. Below it min returns the input and
  // all three roll-off terms are zero. Leave a margin for mix rounding.
  if (all(lessThanEqual(rgb,vec3(.75)))) return rgb;
  // Raise the knee when two channels are bright, so a single hot
  // channel cannot weaken its own roll-off. The median is continuous
  // across hue changes. Below the knee all gradients remain untouched.
  float paired = max(min(rgb.r,rgb.g),min(max(rgb.r,rgb.g),rgb.b));
  float knee = mix(.76,.968,smoothstep(.53,.81,paired));
  // Leave half an sRGB code value of headroom for quantization.
  float span = .994-knee;
  vec3 high = max(rgb-knee,vec3(0.));
  return min(rgb,vec3(knee)) + span * high / (span + high);
}
uniform vec2 uTexel, uProjection;
uniform vec4 uFinish;
`;

// The render target is linear and mip-free. Use a single exact sample at
// native scale and preserve bilinear interpolation for a clamped buffer.
const centre = /* glsl */ `
ivec2 endCell = textureSize(map,0) - 1;
ivec2 pixel = clamp(ivec2(vMapUv * vec2(endCell+1)),ivec2(0),endCell);
vec2 uv = (vec2(pixel) + .5) * uTexel;
diffuseColor *= uNative ? texelFetch(map,pixel,0) : textureLod(map,vMapUv,0.);
`;

const depthFunctions = /* glsl */ `
// With both terms enabled the spiral weights depend only on the
// compile-time ring. Keep partial presets on the live uniform pair.
#ifdef FULL_OCCLUSION
  const vec2 discStrength = vec2(${aoStrength},${contactStrength});
#else
  #define discStrength (uFinish.xy)
#endif
uniform highp sampler2D uD;
uniform vec2 uPlane;
uniform vec4 uSeaRay;
float linearDistance(ivec2 cell, ivec2 endCell) {
  highp float z = texelFetch(uD,clamp(cell,ivec2(0),endCell),0).x;
  return uPlane.x * uPlane.y / mix(uPlane.y,uPlane.x,z);
}
`;

// Material variants have fixed radii and directions. Emit constant
// offsets instead of recomputing a trigonometric spiral per fragment.
function resolveDisc(count: number, depth = true): string {
  const samples = (length: number, body: (i: number) => string) => Array.from({ length }, (_, i) => {
    const a = i * 2.39996, ring = .22 + .78 * i / (count-1);
    return /* glsl */ `
  {
    const vec2 dir = vec2(${Math.cos(a).toFixed(9)},${Math.sin(a).toFixed(9)});
    const float ring = ${ring.toFixed(9)};
    ${body(i)}
  }`;
  }).join('');
  // At a two-pixel minimum radius, the east and south taps (and two
  // west taps in Ultra) can coincide with a slope sample or the centre.
  const difference = (i: number): string => {
    const read = 'z - linearDistance(pixel + ivec2(offsetPx),endCell)';
    if (i === 0) return `offsetPx.x <= 1. ? -right.x * offsetPx.x : ${read}`;
    if (i === 2) return `offsetPx.y >= -1. ? -left.y * offsetPx.y : ${read}`;
    if (count === 8 && (i === 1 || i === 4)) return `offsetPx.x >= -1. && offsetPx.y == 0. ? -left.x * offsetPx.x : ${read}`;
    return read;
  };
  // Bloom is independent of the depth mask. Its final tap has zero weight.
  const disc = depth ? /* glsl */ `
if (fadeAO > 0.) {
  float radiusPx = clamp(uProjection.y / max(1.,z), 2., 13.);
  ${samples(count, i => `
    vec2 offsetPx = floor(radiusPx * dir * ring + .5);
    float delta = ${difference(i)};
    // Ignore large jumps across foreground silhouettes and reject sloped planar surfaces.
    float plane = dot(slope,offsetPx);
    float occ = smoothstep(.028,.12,delta + clamp(plane,-.24,.24)) * (1. - smoothstep(.125,.375,abs(delta)));
    const float falloff = 1. - smoothstep(.29,1.09,ring);
    shadow += fadeAO * occ * (discStrength.x * falloff + discStrength.y * (1.-ring));
  `)}
}
` : '';
  return /* glsl */ `
${disc}
if (uFinish.z > 0.) {
  ${samples(count-1, () => `
    vec3 tap = textureLod(map,uv + dir * ring * vec2(uProjection.x,.008),0.).rgb;
    halo += max(tap - .69, vec3(0.)) * (1.-ring);
  `)}
}
`;
}

const colourPass = /* glsl */ `
vec3 halo = vec3(0.);
#ifdef DENSE_RESOLVE
const int taps = 8;
${resolveDisc(8,false)}
#else
const int taps = 5;
${resolveDisc(5,false)}
#endif
outgoingLight = (outgoingLight + halo * uFinish.z * (2./float(taps))) * uFinish.w;
outgoingLight = daylightHighlights(outgoingLight);
#include <opaque_fragment>
`;

const pass = /* glsl */ `
float z = linearDistance(pixel,endCell);
float fadeAO = 0.;
float contour = 0.;
float contact = 0.;
vec2 slope = vec2(0.);
vec2 right = vec2(0.);
vec2 left = vec2(0.);
// At 51 cells both contour and occlusion have reached zero.
if (z < 51.) {
  // Reconstruct the local slope from the shallower of two one-sided differences.
  // Never borrow a derivative across a foreground silhouette.
  ivec2 dx = ivec2(1,0), dy = ivec2(0,1);
  left = z - vec2(linearDistance(pixel-dx,endCell),linearDistance(pixel-dy,endCell));
  right = vec2(linearDistance(pixel+dx,endCell),linearDistance(pixel+dy,endCell)) - z;
  slope = mix(left,right,lessThan(abs(right),abs(left)));
  fadeAO = (1.-smoothstep(22.,48.,z)) * (1.-smoothstep(.06,.24,length(slope)));
  // Draw only on the near side of a depth discontinuity. The second
  // difference cancels the slope of planar ground and walls.
  vec2 stepBack = max(right,-left);
  vec2 crease = smoothstep(vec2(.065),vec2(.24),min(stepBack, right-left));
  contour = max(crease.x,crease.y) * (1.-smoothstep(26.,51.,z));
  // The transparent sea writes the depth of its surface. A steep
  // foreshortened shoulder behind it can create a false crease across
  // a continuous foam cell. Preserve casts, bloom and dry-ground AO.
  float level = uSeaRay.w + z*dot(uSeaRay.xyz,vec3(2.*uv-1.,1.));
  float solid = smoothstep(.072,.228,abs(level));
  contour *= solid;
  fadeAO *= mix(.04,1.,solid);
  // Ground side of the same four samples. Reject a foreground canopy
  // and the waterline. A zero second difference leaves a planar slope
  // untouched even if the camera skims along it.
  vec2 rise = max(left,-right);
  vec2 foot = smoothstep(vec2(.014),vec2(.084),min(rise,left-right))
            * (1.-smoothstep(vec2(.135),vec2(.31),rise));
  contact = max(foot.x,foot.y)*solid*fadeAO*discStrength.y;
}
float shadow = 0.;
vec3 halo = vec3(0.);
// Four cardinal depth taps above already describe the inner ring. Use
// five offset samples for HQ. Ultra keeps the denser eight-sample disc.
#ifdef DENSE_RESOLVE
const int taps = 8;
#else
const int taps = 5;
#endif
// A stable disc shares the same orientation at all neighbouring pixels.
// Limit occlusion to short separations to avoid repeated silhouettes.
#ifdef DENSE_RESOLVE
${resolveDisc(8)}
#else
${resolveDisc(5)}
#endif
// Project a constant world-space occluder through the active lens. Keep
// the sky contribution slightly cooler in creases and under foliage.
vec3 pigment = outgoingLight * (1. - vec3(1.03,.97,.84) * min(.70,1.13*shadow / float(taps) + .21*contact));
pigment *= 1. - contour * discStrength.x * vec3(.42,.54,.59);
outgoingLight = (pigment + halo * uFinish.z * (2./float(taps))) * uFinish.w;
outgoingLight = daylightHighlights(outgoingLight);
#include <opaque_fragment>
`;
