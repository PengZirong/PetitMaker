import { SEA_Y } from '../geometry/coords';
import * as THREE from 'three';
import type { RenderProfile } from '../../../state/display/render-profile';

/** Piggyback on the existing linear resolve. Depth is sampled only in full-quality previews. */
export class Finish {
  private buffer?: THREE.DepthTexture;
  private params = {
    uD: { value: null as THREE.DepthTexture | null },
    uTexel: { value: new THREE.Vector2() },
    uFocal: { value: 1 },
    uSeaRay: { value: new THREE.Vector4() },
    uPlane: { value: new THREE.Vector2() },
    uFinish: { value: new THREE.Vector4() },
  };

  constructor(private target: THREE.WebGLRenderTarget, private copy: THREE.MeshBasicMaterial) {}

  configure(profile?: RenderProfile): void {
    const { target, copy } = this;
    const active = profile?.post && (profile.ao || profile.bloom || profile.contact || profile.exposure !== 1);
    // Keep depth testing in every scene pass. Only AO and contact need a resolved
    // depth copy after MSAA, even when bloom or exposure keeps the finish active.
    target.resolveDepthBuffer = !!(profile?.post && (profile.ao || profile.contact));
    // r169 stores only the last compiled uniform dictionary on each material. A program
    // cache hit after HQ → Classic → HQ would otherwise sample the wrong depth binding.
    // Release just the program references on a variant change, never the source texture.
    if (!!active !== !!this.buffer) copy.dispose();
    if (active && !this.buffer) {
      target.dispose();
      this.buffer = new THREE.DepthTexture(target.width, target.height, THREE.UnsignedIntType);
      target.depthTexture = this.params.uD.value = this.buffer;
      copy.customProgramCacheKey = () => 'preview-linear-finish';
      copy.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, this.params);
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', functions)
          .replace('#include <opaque_fragment>', pass);
      };
      copy.needsUpdate = true;
    } else if (!active && this.buffer) {
      target.dispose();
      target.depthTexture = null;
      if (copy.defines) delete copy.defines.DENSE_RESOLVE;
      this.params.uD.value = null;
      this.buffer = undefined;
      delete (copy as Partial<THREE.MeshBasicMaterial>).customProgramCacheKey;
      delete (copy as Partial<THREE.MeshBasicMaterial>).onBeforeCompile;
      copy.needsUpdate = true;
    }
    if (active && copy.defines?.DENSE_RESOLVE !== !!profile?.ultra) {
      copy.defines = { ...copy.defines, DENSE_RESOLVE: !!profile?.ultra };
      copy.needsUpdate = true;
    }
    if (profile) this.params.uFinish.value.set(profile.ao ? .54 : 0, profile.contact ? .68 : 0,
      profile.bloom ? (profile.ultra ? .24 : .16) : 0, profile.exposure);
  }

  frame(camera: THREE.Camera): void {
    if (!this.buffer || !(camera instanceof THREE.PerspectiveCamera)) return;
    this.params.uFocal.value = camera.projectionMatrix.elements[5]! * .5;
    this.params.uPlane.value.set(camera.near, camera.far);
    // Recover height relative to the sea with one dot product in the
    // resolve. Include projection offsets (asymmetric and tiled views).
    camera.updateWorldMatrix(true, false);
    const p = camera.projectionMatrix.elements, w = camera.matrixWorld.elements;
    const x = w[1]! / p[0]!, y = w[5]! / p[5]!;
    this.params.uSeaRay.value.set(x, y, x*p[8]! + y*p[9]! - w[9]!, w[13]! - SEA_Y);
    this.params.uTexel.value.set(1 / this.target.width, 1 / this.target.height);
  }
}

const functions = /* glsl */ `
#include <common>
uniform highp sampler2D uD;
uniform vec2 uTexel, uPlane;
uniform float uFocal;
uniform vec4 uFinish, uSeaRay;
float linearDistance(ivec2 cell, ivec2 endCell) {
  highp float z = texelFetch(uD,clamp(cell,ivec2(0),endCell),0).x;
  return uPlane.x * uPlane.y / mix(uPlane.y,uPlane.x,z);
}
`;

// Material variants have fixed radii and directions. Emit constant
// offsets instead of recomputing a trigonometric spiral per fragment.
function resolveDisc(count: number): string {
  const samples = (length: number, body: (i: number) => string) => Array.from({ length }, (_, i) => {
    const a = i * 2.39996, ring = .22 + .78 * i / (count-1);
    return /* glsl */ `
  {
    const vec2 dir = vec2(${Math.cos(a).toFixed(9)},${Math.sin(a).toFixed(9)});
    const float ring = ${ring.toFixed(9)};
    ${body(i)}
  }`;
  }).join('');
  // Only one depth-dependent branch for the whole spiral. Bloom does
  // not depend on the depth mask. Its final tap would have zero weight.
  return /* glsl */ `
if (fadeAO > 0.) {
  ${samples(count, i => `
    vec2 offsetPx = floor(radiusPx * dir * ring + .5);
    // The innermost east tap often lands on the centre or its
    // immediate neighbour. Both depths were fetched with the slope.
    float delta;
    if (${i} == 0 && offsetPx.x <= 1.) delta = -right.x * offsetPx.x;
    else delta = z - linearDistance(pixel + ivec2(offsetPx),endCell);
    // Ignore large jumps across foreground silhouettes and reject sloped planar surfaces.
    float plane = dot(slope,offsetPx);
    float occ = smoothstep(.028,.12,delta + clamp(plane,-.24,.24)) * (1. - smoothstep(.125,.375,abs(delta)));
    float falloff = 1. - smoothstep(.29,1.09,ring);
    shadow += fadeAO * occ * (uFinish.x * falloff + uFinish.y * (1.-ring));
  `)}
}
if (uFinish.z > 0.) {
  ${samples(count-1, () => `
    vec3 tap = texture2D(map,uv + dir * ring * .008 * vec2(uTexel.x/uTexel.y,1.)).rgb;
    halo += max(tap - .69, vec3(0.)) * (1.-ring);
  `)}
}
`;
}

const pass = /* glsl */ `
// Use the actual target dimensions even when the drawing buffer is
// limited by the device. Offsets and clipping are in target pixels.
ivec2 endCell = textureSize(uD,0) - 1;
ivec2 pixel = ivec2(vMapUv * vec2(endCell+1));
vec2 uv = (vec2(pixel) + .5) * uTexel;
// The grade and bloom do not depend on depth. Only sample a depth
// footprint when contact or ambient occlusion will use it.
bool useDepth = uFinish.x > 0. || uFinish.y > 0.;
float z = useDepth ? linearDistance(pixel,endCell) : 51.;
float fadeAO = 0.;
float contour = 0.;
float contact = 0.;
vec2 slope = vec2(0.);
vec2 right = vec2(0.);
float radiusPx = clamp(.147 * uFocal / (max(1.,z) * uTexel.y), 2., 13.);
// At 51 cells both contour and occlusion have reached zero.
if (z < 51.) {
  // Reconstruct the local slope from the shallower of two one-sided differences.
  // Never borrow a derivative across a foreground silhouette.
  ivec2 dx = ivec2(1,0), dy = ivec2(0,1);
  vec2 left = z - vec2(linearDistance(pixel-dx,endCell),linearDistance(pixel-dy,endCell));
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
  contact = max(foot.x,foot.y)*solid*fadeAO*uFinish.y;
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
pigment *= 1. - contour * uFinish.x * vec3(.42,.54,.59);
outgoingLight = (pigment + halo * uFinish.z * (2./float(taps))) * uFinish.w;
#include <opaque_fragment>
`;
