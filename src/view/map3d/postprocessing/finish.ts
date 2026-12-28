import * as THREE from 'three';
import type { RenderProfile } from '../../../state/display/render-profile';

/** Piggyback on the existing linear resolve. Depth is sampled only in full-quality previews. */
export class Finish {
  private buffer?: THREE.DepthTexture;
  private params = {
    uD: { value: null as THREE.DepthTexture | null },
    uTexel: { value: new THREE.Vector2() },
    uFocal: { value: 1 },
    uPlane: { value: new THREE.Vector2() },
    uFinish: { value: new THREE.Vector4() },
  };

  constructor(private target: THREE.WebGLRenderTarget, private copy: THREE.MeshBasicMaterial) {}

  configure(profile?: RenderProfile): void {
    const { target, copy } = this;
    const active = profile?.post && (profile.ao || profile.bloom || profile.contact || profile.exposure !== 1);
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
    this.params.uTexel.value.set(1 / this.target.width, 1 / this.target.height);
  }
}

const functions = /* glsl */ `
#include <common>
uniform highp sampler2D uD;
uniform vec2 uTexel, uPlane;
uniform float uFocal;
uniform vec4 uFinish;
float linearDistance(vec2 uv) {
  highp float z = texture2D(uD,uv).x;
  return uPlane.x * uPlane.y / mix(uPlane.y,uPlane.x,z);
}
`;

const pass = /* glsl */ `
vec2 uv = (floor(vMapUv / uTexel) + .5) * uTexel;
float z = linearDistance(uv);
vec2 radius = uTexel * clamp(.162 * uFocal / (max(1.,z) * uTexel.y), 2., 15.);
// Reconstruct the local slope from the shallower of two one-sided differences.
 // Never borrow a derivative across a foreground silhouette.
vec2 dx = vec2(uTexel.x,0.);
vec2 dy = vec2(0.,uTexel.y);
vec2 left = z - vec2(linearDistance(uv-dx),linearDistance(uv-dy));
vec2 right = vec2(linearDistance(uv+dx),linearDistance(uv+dy)) - z;
vec2 slope = mix(left,right,lessThan(abs(right),abs(left)));
float fadeAO = (1.-smoothstep(22.,48.,z)) * (1.-smoothstep(.06,.24,length(slope)));
// Draw only on the near side of a depth discontinuity. The second
// difference cancels the slope of planar ground and walls.
vec2 stepBack = max(right,-left);
vec2 crease = smoothstep(vec2(.065),vec2(.24),min(stepBack, right-left));
float contour = max(crease.x,crease.y) * (1.-smoothstep(26.,51.,z));
float shadow = 0.;
vec3 halo = vec3(0.);
// Four cardinal depth taps above already describe the inner ring. Use
// five offset samples for HQ. Ultra keeps the denser eight-sample disc.
#ifdef DENSE_RESOLVE
const int taps = 8;
#else
const int taps = 5;
#endif
vec2 parity = mod(floor(gl_FragCoord.xy),2.);
vec2 turn = vec2(1.-parity.x,parity.x) * (1.-2.*parity.y);
mat2 rotation = mat2(turn, -turn.y, turn.x);
for (int i=0; i<taps; i++) {
  // Four complementary orientations, locked to the pixel grid. Avoid
  // projecting a translated copy of the object onto pale sand with each
  // of the five depth taps. Bloom keeps the same original directions.
  float a = float(i) * 2.39996;
  vec2 dir = vec2(cos(a),sin(a));
  float ring = .22 + .78 * float(i) / float(taps-1);
  vec2 offsetPx = floor(radius / uTexel * (rotation * dir) * ring + .5);
  vec2 offsetUV = offsetPx * uTexel;
  float delta = z - linearDistance(uv + offsetUV);
  // Ignore large jumps across foreground silhouettes and reject sloped planar surfaces.
  float plane = dot(slope,offsetPx);
  float occ = smoothstep(.028,.12,delta + clamp(plane,-.24,.24)) * (1. - smoothstep(.14,.46,abs(delta)));
  float falloff = 1. - smoothstep(.34,1.19,ring);
  shadow += fadeAO * occ * (uFinish.x * falloff + uFinish.y * (1.-ring));
  vec3 tap = texture2D(map,uv + dir * ring * .008 * vec2(uTexel.x/uTexel.y,1.)).rgb;
  halo += max(tap - .69, vec3(0.)) * (1.-ring);
}
// Project a constant world-space occluder through the active lens. Keep
// the sky contribution slightly cooler in creases and under foliage.
vec3 pigment = outgoingLight * (1. - vec3(1.03,.97,.84) * min(.70,1.13*shadow / float(taps)));
pigment *= 1. - contour * uFinish.x * vec3(.42,.54,.59);
outgoingLight = (pigment + halo * uFinish.z * (2./float(taps))) * uFinish.w;
#include <opaque_fragment>
`;
