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
