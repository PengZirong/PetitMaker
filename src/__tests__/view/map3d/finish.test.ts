import * as THREE from 'three';
import { expect, it } from 'vitest';
import { Finish } from '../../../view/map3d/postprocessing/finish';
import { defaultProfile } from '../../../state/display/render-profile';

it('invalidates the r169 copy program only on a variant switch and rebinds depth', () => {
  const target = new THREE.WebGLRenderTarget(64, 32);
  const copy = new THREE.MeshBasicMaterial({ map: target.texture });
  const original = copy.customProgramCacheKey();
  let count = 0;
  copy.addEventListener('dispose', () => count++);
  const finish = new Finish(target, copy);
  for (let i = 0; i < 3; i++) {
    finish.configure(defaultProfile);
    const depth = target.depthTexture;
    expect(depth).toBeInstanceOf(THREE.DepthTexture);
    finish.configure({ ...defaultProfile, exposure: 1.1 });
    expect(target.depthTexture).toBe(depth);
    expect(copy.map).toBe(target.texture);
    expect(count).toBe(2*i + 1);
    finish.configure();
    expect(target.depthTexture).toBeNull();
    expect(copy.customProgramCacheKey()).toBe(original);
    expect(count).toBe(2*i + 2);
  }
  target.dispose();
  copy.dispose();
});

it('resolves MSAA depth only for enabled depth readers and keeps the scene depth test', () => {
  const target = new THREE.WebGLRenderTarget(64, 32, { samples: 4 });
  const copy = new THREE.MeshBasicMaterial({ map: target.texture });
  const finish = new Finish(target, copy);
  for (const post of [true, false, true]) {
    for (const ao of [true, false]) for (const contact of [true, false]) {
      finish.configure({ ...defaultProfile, post, ao, contact });
      expect(target.depthBuffer).toBe(true);
      expect(target.resolveDepthBuffer).toBe(post && (ao || contact));
      expect(target.samples).toBe(4);
    }
  }
  finish.configure();
  expect(target.resolveDepthBuffer).toBe(false);
  target.dispose();
  copy.dispose();
});

it('recovers the same water level from depth in offset and banked cameras', () => {
  const target = new THREE.WebGLRenderTarget(1280, 720);
  const copy = new THREE.MeshBasicMaterial({ map: target.texture });
  const finish = new Finish(target, copy);
  finish.configure(defaultProfile);
  const shader = { uniforms: {}, fragmentShader: '#include <common>\\n#include <opaque_fragment>' };
  copy.onBeforeCompile(shader as unknown as Parameters<typeof copy.onBeforeCompile>[0], {} as THREE.WebGLRenderer);
  const uniform = (shader.uniforms as { uSeaRay: { value: THREE.Vector4 } }).uSeaRay;
  const camera = new THREE.PerspectiveCamera(32, 16/9, .1, 1000);
  for (const side of [-1, 1]) {
    camera.position.set(side * 6, 8, 14);
    camera.lookAt(0,0,0);
    camera.rotateZ(.14*side);
    camera.setViewOffset(1920,1080,300,180,1280,720);
    camera.updateMatrixWorld();
    finish.frame(camera);
    const { x,y,z,w } = uniform.value;
    for (const height of [-.17, .08, 1]) {
      const point = new THREE.Vector3(side, height, -1);
      const ndc = point.clone().project(camera);
      const depth = -point.applyMatrix4(camera.matrixWorldInverse).z;
      expect(w+depth*(x*ndc.x+y*ndc.y+z)).toBeCloseTo(height + .17, 6);
    }
  }
  finish.configure();
  target.dispose();
  copy.dispose();
});

it('keeps the five and eight tap resolve variants on clamped target pixels', () => {
  const target = new THREE.WebGLRenderTarget(64, 32);
  const copy = new THREE.MeshBasicMaterial({ map: target.texture });
  const finish = new Finish(target, copy);
  for (const ultra of [false, true, false]) {
    finish.configure({ ...defaultProfile, ultra });
    const shader = { uniforms: {}, fragmentShader: '#include <common>\n#include <opaque_fragment>' };
    copy.onBeforeCompile(shader as unknown as Parameters<typeof copy.onBeforeCompile>[0], {} as THREE.WebGLRenderer);
    expect(copy.defines?.DENSE_RESOLVE).toBe(ultra);
    const parts = shader.fragmentShader.split('#ifdef DENSE_RESOLVE').at(-1)!.split('#else');
    for (const [index, taps] of [8, 5].entries()) {
      const variant = parts[index]!;
      const [ao, bloom] = variant.split('if (uFinish.z > 0.)');
      expect(variant.match(/if \(fadeAO > 0\.\)/g)).toHaveLength(1);
      expect(ao!.match(/shadow \+=/g)).toHaveLength(taps);
      expect(bloom!.match(/halo \+=/g)).toHaveLength(taps - 1);
      const offsets = (glsl: string) => glsl.match(/const vec2 dir = [^;]+;\s+const float ring = [^;]+;/g);
      const spiral = offsets(ao!);
      expect(spiral).toHaveLength(taps);
      expect(spiral!.at(-1)).toContain('ring = 1.000000000;');
      expect(offsets(bloom!)).toEqual(spiral!.slice(0, -1));
    }
    expect(shader.fragmentShader).toContain('texelFetch(uD,clamp(cell,ivec2(0),endCell),0)');
    expect(shader.fragmentShader).not.toContain('sin(');
  }
  finish.configure();
  target.dispose();
  copy.dispose();
});
