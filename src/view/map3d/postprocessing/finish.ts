import * as THREE from 'three';
import type { RenderProfile } from '../../../state/display/render-profile';

/** Piggyback on the existing linear resolve. Depth is sampled only in full-quality previews. */
export class Finish {
  private buffer?: THREE.DepthTexture;
  private params = {
    uD: { value: null as THREE.DepthTexture | null },
    uTexel: { value: new THREE.Vector2() },
    uPlane: { value: new THREE.Vector2() },
    uFinish: { value: new THREE.Vector4() },
  };

  constructor(private target: THREE.WebGLRenderTarget, private copy: THREE.MeshBasicMaterial) {}

  configure(profile?: RenderProfile): void {
    const { target, copy } = this;
    const active = profile?.post && (profile.ao || profile.bloom || profile.contact || profile.exposure !== 1);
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
      this.params.uD.value = null;
      this.buffer = undefined;
      delete (copy as Partial<THREE.MeshBasicMaterial>).customProgramCacheKey;
      delete (copy as Partial<THREE.MeshBasicMaterial>).onBeforeCompile;
      copy.needsUpdate = true;
    }
    if (profile) this.params.uFinish.value.set(profile.ao ? .32 : 0, profile.contact ? .42 : 0,
      profile.bloom ? (profile.ultra ? .24 : .16) : 0, profile.exposure);
  }

  frame(camera: THREE.Camera): void {
    if (!this.buffer || !(camera instanceof THREE.PerspectiveCamera)) return;
    this.params.uPlane.value.set(camera.near, camera.far);
    this.params.uTexel.value.set(1 / this.target.width, 1 / this.target.height);
  }
}

const functions = /* glsl */ `
#include <common>
uniform sampler2D uD;
uniform vec2 uTexel, uPlane;
uniform vec4 uFinish;
float linearDistance(vec2 uv) {
  float z = texture2D(uD,uv).x;
  return uPlane.x * uPlane.y / mix(uPlane.y,uPlane.x,z);
}
`;

const pass = /* glsl */ `
vec2 uv = vMapUv;
float z = linearDistance(uv);
vec2 radius = uTexel * clamp(.22 / (max(1.,z) * uTexel.y), 2., 13.);
float shadow = 0.;
vec3 halo = vec3(0.);
for (int i=0; i<8; i++) {
  float a = float(i) * 2.39996;
  vec2 dir = vec2(cos(a),sin(a));
  float ring = .22 + .78 * float(i) / 7.;
  vec2 offsetUV = radius * dir * ring;
  float delta = z - linearDistance(uv + offsetUV);
  // Ignore large jumps across foreground silhouettes and reject sloped planar surfaces.
  float plane = dot(vec2(dFdx(z),dFdy(z)), offsetUV / uTexel);
  float occ = smoothstep(.014,.09,delta + clamp(plane,-.24,.24)) * (1. - smoothstep(.17,.62,abs(delta)));
  shadow += occ * (uFinish.x + uFinish.y * (1.-ring));
  vec3 tap = texture2D(map,uv + dir * ring * .008 * vec2(uTexel.x/uTexel.y,1.)).rgb;
  halo += max(tap - .69, vec3(0.)) * (1.-ring);
}
outgoingLight = (outgoingLight * (1. - shadow / 8.) + halo * uFinish.z * .25) * uFinish.w;
#include <opaque_fragment>
`;
