import { expect, it } from 'vitest';
import * as THREE from 'three';
import { canopyGaps } from '../../../view/map3d/lighting/canopy';
import { ContactLayer } from '../../../view/map3d/lighting/contact';

it('keeps soft openings irregular, including along diagonal rows', () => {
  const texture = canopyGaps();
  const { data, width, height } = texture.image;
  expect(texture.generateMipmaps).toBe(true);
  expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter);
  expect(texture.wrapS).toBe(THREE.RepeatWrapping);
  expect(texture.wrapT).toBe(THREE.RepeatWrapping);
  const pixels = data as Uint8Array;
  const bright = pixels.filter(v => v > 210).length / pixels.length;
  expect(bright).toBeGreaterThan(.03);
  expect(bright).toBeLessThan(.15);
  const mean = pixels.reduce((sum, v) => sum + v, 0) / pixels.length;
  const variance = pixels.reduce((sum, v) => sum + (v - mean) ** 2, 0);
  // A dot grid or bands of openings repeat when shifted by one spacing.
  // Check multiple orientations past the diameter of a typical opening.
  let peak = 0;
  for (let dy = 0; dy <= height/2; dy += 4) {
    for (let dx = -width/2; dx <= width/2; dx += 4) {
      if (dx*dx + dy*dy < 144) continue;
      let covariance = 0;
      for (let y = 0; y < height; y++) {
        const row = (y+dy)%height * width;
        for (let x = 0; x < width; x++) {
          covariance += (pixels[y*width+x]! - mean) * (pixels[row + (x+dx+width)%width]! - mean);
        }
      }
      peak = Math.max(peak, Math.abs(covariance) / variance);
    }
  }
  expect(peak).toBeLessThan(.24);
  texture.dispose();
});

it('keeps each crown anchored during a pan and releases its shared tile on disposal', () => {
  const scene = new THREE.Scene(), contacts = new ContactLayer(scene);
  const geo = new THREE.BoxGeometry(3,4,2), mesh = new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial(),1);
  const groups = new Map([['m:tree-peach', {mesh, geo, capacity:1, isModel:true, instances:[], boundsStale:false}]]);
  const batch = scene.children[0] as THREE.InstancedMesh;
  const fragment = (batch.material as THREE.ShaderMaterial).fragmentShader;
  const cutoff = fragment.indexOf('dot(q,q) >= .96*.96');
  expect(cutoff).toBeGreaterThan(fragment.indexOf('dFdy(patchUV)'));
  expect(fragment.indexOf('textureGrad(uGaps,patchUV,dx,dy)')).toBeGreaterThan(cutoff);
  expect(fragment).toContain('smoothstep(.55,.96,radius+.15*gap)');
  const uniforms = (batch.material as THREE.ShaderMaterial).uniforms;
  const texture = uniforms.uGaps!.value as THREE.DataTexture;
  const original = new THREE.Matrix4(), shifted = new THREE.Matrix4();
  let disposed = false;
  texture.addEventListener('dispose', () => { disposed = true; });
  contacts.setBreeze(0,true);
  contacts.update(groups,new THREE.Vector3(),true);
  batch.getMatrixAt(0,original);
  contacts.setBreeze(1,true);
  contacts.update(groups,new THREE.Vector3(17,0,0),true);
  batch.getMatrixAt(0,shifted);
  expect(shifted).toEqual(original);
  expect(uniforms.uFocus!.value.x).toBe(17);
  expect(uniforms.uGaps!.value).toBe(texture);
  contacts.update(groups,new THREE.Vector3(19,0,0),true);
  expect(batch.count).toBe(1);
  contacts.dispose();
  expect(disposed).toBe(true);
  mesh.dispose();
  mesh.material.dispose();
  geo.dispose();
});
