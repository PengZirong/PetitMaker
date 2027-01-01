import { expect, it } from 'vitest';
import * as THREE from 'three';
import { addLights } from '../../../view/map3d/scene/environment';

it('limits the angular mist response to open, sunlit air without changing transmittance', () => {
  addLights(new THREE.Scene());
  const { lights_fragment_begin: lights, fog_fragment: fog } = THREE.ShaderChunk;
  expect(lights).toContain('vec3 geometryViewDir = ( isOrthographic )');
  const term = fog.match(/if \(localAir > 0\.\) \{([^}]+)\}/)![1]!;
  expect(fog.indexOf(term)).toBeGreaterThan(fog.indexOf('float localAir = clearAir*(1.-fogFactor);'));
  expect(term).toContain('-dot(geometryViewDir,directionalLights[0].direction)');
  expect(term).toContain('float opening = (1.-petitCloud)*(1.-petitShelter);');
  expect(term).toContain('petitHaze += fogColor * phase * (opening*localAir*(1.-fogFactor));');
  expect(term).not.toMatch(/texture|discard|fog(?:Color|Factor)\s*[*+/-]?=/);
  const ramp = /forward = smoothstep\(([-.\d]+),([.\d]+),cosine\)/.exec(term)!;
  const lobes = /phase = mix\(vec3\(([^)]+)\),vec3\(([^)]+)\),forward\)/.exec(term)!;
  const [cool, warm] = lobes.slice(1).map(row => row.split(',').map(Number));
  expect(Number(ramp[1])).toBeGreaterThanOrEqual(-1);
  expect(Number(ramp[2])).toBeLessThanOrEqual(1);
  expect(cool![0]).toBeLessThan(cool![2]!);
  expect(warm![0]).toBeGreaterThan(warm![1]!);
  expect(warm![1]).toBeGreaterThan(warm![2]!);

  // Both the angular blend and shelter are affine. Sweep the endpoints
  // of each and partial cloud cover, which also affects the shade curve.
  const loss = /petitHaze \*= 1\.-vec3\(([^)]+)\)/.exec(fog)![1]!.split(',').map(Number);
  const shade = /petitHaze \*= 1\.-mix\(([\d.]+),([\d.]+),petitCloud\)/.exec(fog)!;
  let slope = Infinity, peak = 0;
  for (const phase of [cool!, warm!]) for (const [channel, gain] of phase.entries()) {
    for (const shelter of [0,1]) for (let j=0; j<=32; j++) {
      const cloud = j/32;
      let previous = 0;
      for (let i=1; i<=2000; i++) {
        const f = i/2000, air = Math.max(0,f-.1)*(1-f), weight = f-3*air*air;
        const local = air*(1-weight);
        const open = 1-loss[channel]!*cloud*air*air;
        const covered = 1-THREE.MathUtils.lerp(Number(shade[1]), Number(shade[2]), cloud)*shelter*local*local;
        const delta = gain*(1-cloud)*(1-shelter)*local*(1-weight);
        const scattered = weight*(open*covered+delta);
        if (i === 200 || i === 2000) expect(scattered).toBe(weight);
        slope = Math.min(slope,2000*(scattered-previous));
        peak = Math.max(peak,Math.abs(weight*delta));
        previous = scattered;
      }
    }
  }
  expect(slope).toBeGreaterThan(.075);
  expect(peak).toBeGreaterThan(.1);
  expect(peak).toBeLessThan(.2);
});
