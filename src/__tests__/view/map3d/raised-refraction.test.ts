import * as THREE from 'three';
import { expect, it } from 'vitest';
import { GROUND_SLAB_Y, WATER_RECESS, waterSurfaceY } from '../../../view/map3d/geometry/coords';
import { bindWater } from '../../../view/map3d/water/material';

function source(fall = false) {
  const material = new THREE.MeshLambertMaterial();
  const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as Parameters<typeof bindWater>[1];
  bindWater(material, shader, fall);
  material.dispose();
  return shader.fragmentShader;
}

it('uses the existing shadow and lenses only on the horizontal surface of a raised pool', () => {
  const pool = source();
  const gate = pool.indexOf(`if (sea < 1. && vGridW.y > ${GROUND_SLAB_Y} && dot(normal,viewMatrix[1].xyz) > .9`);
  expect(gate).toBeGreaterThan(pool.indexOf('lightNet = glow*lensWeight'));
  expect(pool.match(/float blocked =/g)).toHaveLength(1);
  expect(pool.indexOf('float blocked =')).toBeLessThan(gate);
  const end = pool.indexOf('float recess =',gate);
  expect(end).toBeGreaterThan(gate);
  const bed = pool.slice(gate,end);
  expect(bed).toContain('bedWindow*(1.-blocked)*(1.-sea)*swellDetail');
  expect(bed).toContain(`throughWater(reflectedLight.directDiffuse,absorption,1.-${WATER_RECESS})`);
  expect(bed).not.toMatch(/texture|meadowNoise|riverCells|gravel|opacity|diffuseColor|discard|vec3\(/);
  expect(source(true)).not.toContain('bedWindow');
  expect(waterSurfaceY(0)).toBeLessThan(GROUND_SLAB_Y);
  expect(waterSurfaceY(1)).toBeGreaterThan(GROUND_SLAB_Y);
});

it('tapers the refracted illumination before a spill or bank and bounds the return in a trough', () => {
  const body = source();
  const gate = /bedWindow = smoothstep\(([.\d]+),([.\d]+),shore\)\*\(1\.-smoothstep\(([.\d]+),([.\d]+),vLip\)\)/.exec(body)!;
  const { smoothstep } = THREE.MathUtils;
  const weight = (shore: number, lip: number) =>
    smoothstep(shore, Number(gate[1]), Number(gate[2])) * (1-smoothstep(lip, Number(gate[3]), Number(gate[4])));
  expect(weight(.10,0)).toBe(0);
  expect(weight(1,.8)).toBe(0);
  expect(weight(.95,0)).toBe(1);
  expect(weight(.6,.35)).toBeLessThan(weight(.6,0));
  const trough = Number(/pool \*= 1\.-([.\d]+)\*incident\*\(1\.-convergence\)/.exec(body)![1]);
  expect(trough).toBeGreaterThan(0);
  expect(1-trough).toBeGreaterThan(.6);
  // The bed sees a two-way path under the existing fresh-water absorption.
  const beam = /pool \+= beam\*incident\*\(([.\d]+)\+([.\d]+)\*convergence\+([.\d]+)\*lightNet\)/.exec(body)!;
  const maximum = Number(beam[1])+Number(beam[2])+Number(beam[3]);
  for (const absorption of [1.96,.87,2.62]) {
    expect(maximum/(1+absorption*(1-WATER_RECESS))**2).toBeLessThan(1);
  }
});
