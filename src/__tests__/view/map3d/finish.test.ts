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

it('specialises the fixed occlusion pair without retaining it on partial profiles or Classic', () => {
  const target = new THREE.WebGLRenderTarget(64, 32);
  const copy = new THREE.MeshBasicMaterial({ map: target.texture });
  const finish = new Finish(target, copy);
  for (const ultra of [false, true]) {
    for (const [ao, contact] of [[true,true], [true,false], [false,true], [false,false], [true,true]] as const) {
      const profile = { ...defaultProfile, ao, contact, ultra };
      finish.configure(profile);
      expect(copy.defines?.FULL_OCCLUSION).toBe(ao && contact);
      const version = copy.version;
      finish.configure(profile);
      expect(copy.version).toBe(version);
      const shader = { ...THREE.ShaderLib.basic, uniforms: {} } as Parameters<THREE.Material['onBeforeCompile']>[0];
      copy.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
      const pair = shader.uniforms.uFinish!.value as THREE.Vector4;
      expect([pair.x,pair.y]).toEqual([ao ? .54 : 0, contact ? .68 : 0]);
      if (ao && contact) expect(shader.fragmentShader).toContain(`const vec2 discStrength = vec2(${pair.x},${pair.y});`);
    }
  }
  finish.configure();
  expect(copy.defines?.FULL_OCCLUSION).toBeUndefined();
  target.dispose();
  copy.dispose();
});

it('uses unfiltered centre texels at native scale and updates its ray and footprint on resize and zoom', () => {
  const target = new THREE.WebGLRenderTarget(1280, 720);
  const copy = new THREE.MeshBasicMaterial({ map: target.texture });
  const finish = new Finish(target, copy);
  finish.configure(defaultProfile);
  const shader = { ...THREE.ShaderLib.basic, uniforms: {} } as Parameters<THREE.Material['onBeforeCompile']>[0];
  copy.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  expect(shader.fragmentShader).toContain('uNative ? texelFetch(map,pixel,0) : textureLod(map,vMapUv,0.)');
  const camera = new THREE.PerspectiveCamera(45, 16/9, .1, 200);
  const output = { width: 1280, height: 720 };
  for (const [w, h, zoom] of [[1280,720,1], [960,540,1.8], [1279,720,2], [1280,720,.9]] as const) {
    target.setSize(w, h);
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
    finish.frame(camera, output);
    expect(shader.uniforms.uNative!.value).toBe(w === output.width && h === output.height);
    const scale = shader.uniforms.uProjection!.value as THREE.Vector2;
    expect(scale.x).toBeCloseTo(.008 * h / w, 10);
    expect(scale.y).toBeCloseTo(.147 * camera.projectionMatrix.elements[5]! * .5 * h, 10);
  }
  target.dispose();
  copy.dispose();
});

it('keeps bloom while detaching unused depth, then restores a fresh depth sampler', () => {
  const target = new THREE.WebGLRenderTarget(1280, 720, { samples: 4 });
  const copy = new THREE.MeshBasicMaterial({ map: target.texture });
  const finish = new Finish(target, copy);
  let prior: THREE.DepthTexture | null = null;
  for (const depth of [true, false, true]) {
    finish.configure({ ...defaultProfile, ao: depth, contact: false });
    const shader = { ...THREE.ShaderLib.basic, uniforms: {} } as Parameters<THREE.Material['onBeforeCompile']>[0];
    copy.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    expect(shader.fragmentShader).toContain('halo +=');
    expect(shader.fragmentShader.includes('linearDistance(')).toBe(depth);
    expect(shader.uniforms.uD!.value).toBe(target.depthTexture);
    if (depth) {
      expect(target.depthTexture).toBeInstanceOf(THREE.DepthTexture);
      expect(target.depthTexture).not.toBe(prior);
      prior = target.depthTexture;
    } else expect(target.depthTexture).toBeNull();
  }
  target.dispose();
  copy.dispose();
});

it('only substitutes slope differences for taps that actually coincide with the centre or its direct neighbours', () => {
  // Pixel offsets are monotone on each ray. Check both sides of each rounding
  // transition across the entire supported radius range, including clamped edges.
  for (const n of [5, 8]) {
    for (const i of n === 5 ? [0,2] : [0,1,2,4]) {
      const angle = i * 2.39996, ring = .22 + .78 * i / (n-1);
      const dx = Math.cos(angle) * ring, dy = Math.sin(angle) * ring;
      const radii = [2,13];
      for (const d of [dx,dy]) {
        for (let k = .5; k <= 13 * Math.abs(d); k++) {
          const r = k / Math.abs(d);
          if (r > 2) radii.push(r-1e-6, r+1e-6);
        }
      }
      for (const radius of radii) {
        const x = Math.floor(dx * radius + .5), y = Math.floor(dy * radius + .5);
        if (i === 0 && x <= 1) expect(y).toBe(0);
        if (i === 2 && y >= -1) expect(x).toBe(0);
        if ((i === 1 || i === 4) && x >= -1 && y === 0) expect(x).toBeLessThanOrEqual(0);
      }
    }
  }
});

it('bypasses the daylight curve only when every channel is below every possible knee', () => {
  const target = new THREE.WebGLRenderTarget(32, 16, { type: THREE.HalfFloatType });
  const copy = new THREE.MeshBasicMaterial({ map: target.texture });
  const finish = new Finish(target, copy);
  for (const depth of [true, false]) {
    finish.configure({ ...defaultProfile, ao: depth, contact: depth });
    const shader = { ...THREE.ShaderLib.basic, uniforms: {} } as Parameters<THREE.Material['onBeforeCompile']>[0];
    copy.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    const code = shader.fragmentShader.replace(/\s+/g, '');
    const guard = code.indexOf('if(all(lessThanEqual(rgb,vec3(.75))))returnrgb;');
    const knee = /floatknee=mix\(([.\d]+),([.\d]+),smoothstep\(/.exec(code)!;
    expect(guard).toBeGreaterThanOrEqual(0);
    expect(guard).toBeLessThan(code.indexOf('floatpaired='));
    // smoothstep ranges over [0,1], so the smaller endpoint bounds
    // the entire curve, including tied channels and saturated colours.
    expect(Math.min(Number(knee[1]), Number(knee[2]))).toBeGreaterThan(.75);
    expect(Math.max(Number(knee[1]), Number(knee[2]))).toBeLessThan(.994);
    expect(code).toContain('floatspan=.994-knee;');
    expect(code).toContain('vec3high=max(rgb-knee,vec3(0.));');
    expect(code).toContain('returnmin(rgb,vec3(knee))+span*high/(span+high);');
  }
  finish.configure();
  target.dispose();
  copy.dispose();
});

it('rolls off daylight after exposure on the linear float resolve and restores other modes', () => {
  for (const type of [THREE.HalfFloatType, THREE.UnsignedByteType]) {
    const target = new THREE.WebGLRenderTarget(32, 16, { type });
    const copy = new THREE.MeshBasicMaterial({ map: target.texture });
    const finish = new Finish(target, copy);
    const original = copy.onBeforeCompile;
    const inspect = () => {
      const shader = { ...THREE.ShaderLib.basic, uniforms: {} } as Parameters<THREE.Material['onBeforeCompile']>[0];
      copy.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
      const code = shader.fragmentShader;
      expect(code.indexOf('* uFinish.w;')).toBeGreaterThan(0);
      expect(code.indexOf('daylightHighlights(outgoingLight)')).toBeGreaterThan(code.indexOf('* uFinish.w;'));
      expect(code.indexOf('#include <opaque_fragment>')).toBeGreaterThan(code.indexOf('daylightHighlights(outgoingLight)'));
      return shader.uniforms.uHighlights!;
    };
    for (const depth of [true, false]) {
      const options = { ...defaultProfile, ao: depth, contact: depth };
      finish.configure(options);
      const switcher = inspect();
      expect(switcher.value).toBe(type === THREE.HalfFloatType);
      for (const environment of ['night', 'sunset', 'snow'] as const) {
        finish.configure({ ...options, environment });
        expect(switcher.value).toBe(false);
      }
      finish.configure(options);
      expect(switcher.value).toBe(type === THREE.HalfFloatType);
      finish.configure({ ...options, grade: false });
      expect(switcher.value).toBe(false);
    }
    finish.configure({ ...defaultProfile, ao: false, contact: false, bloom: false });
    expect(copy.onBeforeCompile === original).toBe(type !== THREE.HalfFloatType);
    expect(target.resolveDepthBuffer).toBe(false);
    finish.configure({ ...defaultProfile, post: false });
    expect(copy.onBeforeCompile).toBe(original);
    finish.configure(defaultProfile);
    finish.configure();
    expect(copy.onBeforeCompile).toBe(original);
    target.dispose();
    copy.dispose();
  }
});
