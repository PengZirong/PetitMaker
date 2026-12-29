import * as THREE from 'three';
import { seedHash01 } from '../../../core/base/hash';
import { PlantShape, radial } from './shapes';
import type { TreeDetail } from './trees';

type Stock = { detail: TreeDetail; seed: number; mango: boolean };

// The foot is continuous with the trunk. Lobes fade into the waist over
// two rings, so the soil line never exposes individual spikes or sockets.
// The two middle rings delimit a short oblique scar in the bark.
export function fruitStock(g: PlantShape, fork: THREE.Vector3, bark: THREE.Color,
  { detail, seed, mango }: Stock): void {
  const sides = detail >= 2 ? 16 : detail ? 12 : 7;
  const radius = mango ? .482 : .403;
  const phase = seedHash01(seed, 42) * Math.PI * 2;
  const ridge = new THREE.Color('#ffbe50');
  const rings = detail >= 2 ? [0, .113, .242, .37, .49, .515, .615, .644, 1, 2] : [0, .22, 1, 2];
  let previous = 0;
  for (const [j, t] of rings.entries()) {
    const center = t === 2 ? new THREE.Vector3(-.12, 2.65, 0) : fork.clone().multiplyScalar(t);
    if (t < 1) center.x -= .085 * Math.sin(t * Math.PI);
    const base = t < .4;
    const ribs = t === 0 ? .218 : t === .113 ? .267 : t === .242 ? .21 : base ? .118 : .05;
    const width = radius * (t === 0 ? 1.38 : t === .113 ? 1.50 : t === .242 ? 1.36 : base ? 1.16 : t === 2 ? .22 : t === 1 ? 1.07 : .94);
    // A strip bounded by two tight rings avoids bleeding into the whole trunk.
    const band = t >= .49 && t <= .644;
    const cambium = t === .515 || t === .615;
    let first = 0;
    for (let i = 0; i < sides; i++) {
      const a = phase + Math.PI * 2 * i / sides;
      const lobe = 4 * (a - phase) + .48 * Math.sin(2 * a + phase) + .47 * t;
      const rib = Math.cos(lobe);
      const side = Math.cos(a - phase);
      const nick = band ? .078 * Math.sin(a - phase) + .016 * rib : 0;
      const p = radial(a, width * (1 + ribs * rib), nick).add(center);
      const normal = radial(a + 3.2 * ribs * Math.sin(lobe), 1, base ? t ? .55 : -.24 : .055).normalize();
      const tone = t === 0 ? .55 : t === 1 ? .79 : t === 2 ? .52 : 1.12;
      const color = bark.clone().multiplyScalar(tone * (1.03 + .385 * rib + .14 * side));
      if (cambium) color.lerp(ridge, THREE.MathUtils.smoothstep(Math.abs(side), .63, .95) * (t === .515 ? .94 : .69));
      const v = g.vertex(p, normal, color, 0);
      if (!i) first = v;
      if (!j) continue;
      const next = (i + 1) % sides;
      g.quad(previous + i, previous + next, first + i, first + next);
    }
    previous = first;
  }
}
