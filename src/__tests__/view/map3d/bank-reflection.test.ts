import * as THREE from 'three';
import { expect, it } from 'vitest';
import { bindWater } from '../../../view/map3d/water/material';

function fragment(falling = false) {
  const material = new THREE.MeshLambertMaterial();
  const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as Parameters<typeof bindWater>[1];
  bindWater(material, shader, falling);
  material.dispose();
  return shader.fragmentShader;
}

it('keeps bank reflection separate from bed transmission and the falling curtain', () => {
  const pool = fragment();
  const start = pool.indexOf('float turnShade');
  const end = pool.indexOf('float shadeBank');
  const bed = pool.indexOf('bedRecess = (1.-smoothstep(.28,.59,overhang+.19*grad.y)) * (1.-sea);');
  expect(bed).toBeGreaterThan(0);
  expect(start).toBeGreaterThan(bed);
  expect(end).toBeGreaterThan(start);
  expect(pool).toContain('float layers = 1.65*path + 3.2*bedRecess + 5.*foam;');
  expect(pool.match(/bedRecess/g)).toHaveLength(3);
  const light = pool.slice(start,end);
  expect(light).toContain('uWaterFlags.w*swellDetail*(1.-sea)*(1.-smoothstep(.13,.54,vLip))');
  expect(light).toContain('overhang = clamp(overhang-bankView*(turnShade+reach),0.,1.);');
  expect(light).not.toMatch(/texture|meadowNoise|diffuseColor|opacity|discard|sin\(|cos\(/);
  expect(fragment(true)).not.toContain('turnShade');
});

it('closes the bright inside bend and keeps an open tip and a one-cell channel lighter', () => {
  const pool = fragment();
  const bend = /min\(abs\(vWaterField.x\),abs\(vWaterField.y\)\)\*\(([.\d]+)-([.\d]+)\*occupancy\)/.exec(pool)!;
  const ray = /grazing = smoothstep\(([-.\d]+),([.\d]+),facing-([.\d]+)\*reflection.y\)/.exec(pool)!;
  const span = /reach = \(grazing-([.\d]+)\)\*([.\d]+)\*bank\*overhang\*\(1.-overhang\)/.exec(pool)!;
  const { smoothstep, clamp, lerp } = THREE.MathUtils;
  const exposure = (x: number, z: number, wet: number, facing: number, rise: number) => {
    const occupancy = smoothstep(wet,.34,.96);
    const bank = Math.max(Math.abs(x),Math.abs(z));
    const shore = lerp(1-smoothstep(bank,.08,.97),occupancy,.39);
    const h = shore + (.84+.68*(1-shore))*shore*(1-shore);
    const turn = Math.min(Math.abs(x),Math.abs(z))*(Number(bend[1])-Number(bend[2])*occupancy);
    const grazing = smoothstep(facing-Number(ray[3])*rise,Number(ray[1]),Number(ray[2]));
    const reach = (grazing-Number(span[1]))*Number(span[2])*bank*h*(1-h);
    return { initial: h, light: clamp(h-turn-reach,0,1) };
  };
  for (const sign of [-1,1]) {
    const inside = exposure(.5*sign,-.5,.25,.3,.6);
    const tip = exposure(.5*sign,-.5,.75,.3,.6);
    expect(inside.light).toBeLessThan(inside.initial-.20);
    expect(tip.light).toBeGreaterThan(inside.light+.20);
  }
  // With the river open, the second component no longer adds shade.
  // Keep the directional reflection on the first, identical component.
  for (const sign of [-1,1]) {
    const edge = exposure(sign*.5,0,1,.25,.5);
    expect(exposure(sign*.5,.5,1,.25,.5).light).toBeCloseTo(edge.light,7);
    expect(exposure(sign*.5,-.5,.75,.3,.6).light).toBeGreaterThan(.6);
  }
  for (const wet of [.25,.5,1]) {
    const centre = exposure(0,0,wet,0,.6);
    expect(centre.light).toBe(centre.initial);
  }
  const far = exposure(.8,0,.6,.68,.5);
  const near = exposure(-.8,0,.6,0,.5);
  expect(far.light).toBeLessThan(far.initial);
  expect(near.light).toBeGreaterThan(near.initial);
});
