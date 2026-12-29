import * as THREE from 'three';
import { seedHash01 } from '../../../core/base/hash';
import { PlantShape, radial } from './shapes';
import type { TreeDetail } from './trees';

type Stock = { detail: TreeDetail; seed: number; mango: boolean; flowering?: boolean };

// Every four radial samples trace a toe, two shoulders and the shaded
// crease before the next toe. Close the toe at the soil and roll the
// shoulders toward the trunk without separate cones or intersecting roots.
export function fruitStock(g: PlantShape, fork: THREE.Vector3, bark: THREE.Color,
  { detail, seed, mango, flowering }: Stock): void {
  const fine = detail >= 2;
  const orchard = fine && !flowering;
  const sides = fine ? flowering ? 12 : 16 : detail ? 12 : 7;
  const radius = flowering ? .268 : mango ? .482 : .403;
  const phase = seedHash01(seed, 42) * Math.PI * 2;
  const ridge = new THREE.Color('#ffcf65');
  const rings = !fine ? [0, .22, 1, 2] : flowering ? [0, .145, .396, 1, 2]
    : [0, .113, .242, .37, .49, .515, .615, .644, 1, 2];
  let previous = 0;
  for (const [j, t] of rings.entries()) {
    const center = t === 2 ? new THREE.Vector3(-.12, 2.65, 0) : fork.clone().multiplyScalar(t);
    if (t < 1) center.x -= (flowering ? .045 : .085) * Math.sin(t * Math.PI);
    const base = t < .4;
    const band = t >= .49 && t <= .644;
    const cambium = t === .515 || t === .615;
    const relief = !fine ? 0 : j === 0 ? .93 : j === 1 ? 1 : t === .242 ? .65 : base ? .16 : 0;
    const stem = flowering ? (t === 2 ? .22 : t === 1 ? .76 : .91)
      : t === 2 ? .22 : t === 1 ? 1.07 : base ? 1.06 : .97;
    let first = 0;
    for (let i = 0; i < sides; i++) {
      const u = Math.PI * 2 * i / sides, turn = Math.sin(i * Math.PI / 2);
      const lobe = .5 + .5 * Math.cos(i * Math.PI / 2);
      const a = phase + u + relief * (.075 * Math.sin(u + phase) - .057 * turn);
      const toe = (.87 + .15 * Math.cos(u - phase)) * Math.sqrt(lobe);
      const grain = Math.sin(3 * u + phase + .64 * t) + .43 * Math.cos(5 * u - .61 * t);
      const body = fine ? stem + (flowering ? .86 : .708) * toe * relief + .024 * grain
        : (base ? 1.39 : stem) * (1 + (t === 0 ? .23 : base ? .095 : .031) * Math.cos(4 * u + .27 * t));
      // Roll the buttress into the soil and lift the bark over its
      // shoulder. The exposed cambium sits just inside the broken edge.
      const shoulder = t === .242;
      const lip = t === .37;
      const reliefWidth = t === 0 ? -.105 * toe : shoulder ? -.104 * toe
        : lip ? -.034 : cambium ? -.039 : .026 * grain;
      const width = body + (orchard ? reliefWidth : 0);
      // Two irregular chips on opposite sides. Their edges converge at
      // the tips and change pitch separately from the dark grain below.
      const side = Math.cos(u);
      const chip = THREE.MathUtils.smoothstep(Math.abs(side), .51, .99);
      // Keep the lowest notch above the final buttress ring, including
      // the shorter apple stock. The upper and lower edges never cross.
      const cut = THREE.MathUtils.clamp(chip - .52 + .33 * grain, -.73, .74);
      // Carry the two existing shoulder rings over the same arch.
      // Stagger the high points and let a thin dark rim close the top
      // before the next band. Keep clear of the lowest apple notch.
      const arch = .044 * toe + .052 * (Math.sqrt(lobe) - .48) + .010 * turn;
      const rim = (.242 - t) * fork.y + arch + (lip ? .028 + .006 * grain : 0);
      const scar = .093 + .149 * Math.sin(u) + .026 * Math.sin(5 * u - 1.4)
        + (t < .56 ? -.049 : .049) * cut;
      const offset = orchard && (shoulder || lip) ? rim : band ? scar
        : orchard && t === 1 ? .076 * Math.sin(3 * u - phase)
        : t > 0 && base ? .077 * toe * relief : 0;
      const p = radial(a, width * radius, offset).add(center);
      const slope = t === 0 ? -.28 : base ? .17 + .82 * toe : .055;
      const fold = shoulder ? .46 : lip ? -.25 : t === .49 ? .42 : t === .644 ? -.29 : 0;
      const normal = radial(a + .78 * turn * relief, 1, slope + (orchard ? fold : 0)).normalize();
      const tone = t === 0 ? .49 : t === 1 ? .79 : t === 2 ? .52 : 1.12;
      const wood = (1.06 + .195 * grain + .09 * side) * (1 + relief * (toe * 1.32 - .58));
      const color = bark.clone().multiplyScalar(tone * wood);
      if (orchard) {
        // Short warm plates between the roots and fork. Separate their
        // highlights from the paler, recessed scar higher up the stock.
        const light = .5 + .5 * Math.sin(3 * u - .6 * phase);
        const plate = shoulder ? .87 + .87 * lobe : lip ? .73 + .19 * light
          : t === 1 ? .73 + 1.27 * light : t === .644 ? .73
          : t === .49 ? 1 + .76 * (1 - chip) * light : 1;
        color.multiplyScalar(plate);
        if (cambium) color.lerp(ridge, chip * (t === .515 ? .99 : .48 + .45 * light));
      }
      const v = g.vertex(p, normal, color, 0);
      if (!i) first = v;
      if (!j) continue;
      const next = (i + 1) % sides;
      g.quad(previous + i, previous + next, first + i, first + next);
    }
    previous = first;
  }
}
