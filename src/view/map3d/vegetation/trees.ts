import * as THREE from 'three';
import { fnv1a32, hashInts01, seedHash01 } from '../../../core/base/hash';
import { fitTree, PlantShape, radial } from './shapes';

// Preserve the catalog's color families and bark while extending the painted range in sunlight.
// 禾夏花树 and 塔法花树 are flowering trees. Their catalog IDs do not describe fruit.
type Species = [shade: string, sun: string, bark: string, fruit?: string];
const palettes: Record<string, Species> = {
  'tree-apple': ['#205c43', '#a6d552', '#755039', '#da573e'],
  'tree-fir': ['#24513f', '#70a64b', '#805437'],
  'tree-peach': ['#39593a', '#9dbf52', '#886039'],
  'tree-plum': ['#245041', '#6eae69', '#755039', '#806180'],
  'tree-ginkgo': ['#b45d25', '#ffe565', '#a7916a'],
  'tree-mango': ['#184538', '#78aa46', '#795134', '#ffb33e'],
  'tree-avocado': ['#335930', '#96b348', '#886039', '#85718c'],
  'tree-flame': ['#a86630', '#edb746', '#886039'],
};

export type TreeDetail = 0 | 1 | 2 | 3;

export function treeDetail(distance: number): TreeDetail {
  return distance < 15 ? 3 : distance < 34 ? 2 : distance < 68 ? 1 : 0;
}

// Each fruiting branch has a small shadow core surrounded by overlapping
// skirts. The rim is real geometry so the openings survive picks and shadows.
// [root radius, root height, outer radius, outer height] in cluster units.
const SKIRTS = [[0.68, 0.12, 1.02, -0.59], [0.39, 0.58, 1, -0.09],
  [0.035, 0.87, 0.78, 0.35]] as const;

function leafyBough(g: PlantShape, center: THREE.Vector3, width: number, height: number,
  low: THREE.Color, high: THREE.Color, detail: 1 | 2 | 3, seed: number,
  { phase, fine }: { phase: number; fine: boolean }): void {
  const bend = center.y * 0.025;
  g.tuft(center, new THREE.Vector3(width * 0.81, height * 0.9, width * 0.79),
    [low, high], detail === 3 ? [9, 5] : [7, 3], [bend * 0.82, -0.11, 0.73]);
  for (let j = 0; j < SKIRTS.length; j++) {
    const [start, lift, end, drop] = SKIRTS[j]!;
    // The lower skirt and solid core carry the projected outline.
    g.castsShadow = j === 0;
    const count = detail === 3 ? 22 - 2 * j : (detail === 1 ? 9 : 15) - 2 * j;
    // Local runs of young tips alternate with mature blades on the two
    // lower skirts only. Cap the extra faces at two for every five blades.
    const offset = Math.floor(seedHash01(seed, j + 321) * 5);
    for (let k = 0; k < count; k++) {
      const short = fine && j < 2 && (k + offset) % 5 < 2;
      const m = j * 89 + k;
      const step = 2 * Math.PI / count;
      const a = phase + 0.71 * j + step * (k + 0.24 * seedHash01(seed, m));
      // Exposed outer leaves arc toward open sky while the inner side
      // tucks into its neighbour. Keep each branch coherent across LOD.
      const outer = .5 + .5 * Math.cos(a - phase);
      const wave = Math.sin(a * 3 + phase) * .14 + .14 * (outer - .5);
      if (fine && j === 1 && outer < .24 && k % 2 === 0) continue;
      const root = radial(a, width * start, height * (lift + wave * 0.38)).add(center);
      // Offset the crest into the sheltered side of the branch.
      if (j === 2) root.add(radial(phase + .52, -width * .13, 0));
      const reach = width * (end - start + .19 * (outer - .5) + 0.16 * (seedHash01(seed, m + 17) - 0.5));
      const slope = height * (drop - lift + wave + 0.18 * (seedHash01(seed, m + 33) - 0.5));
      // Adjacent shoots part on either side of a branch. Vary both
      // the yaw and slope, keeping the petiole fixed at the same root.
      const sweep = fine ? .21 * Math.sin(a * 2 + phase) + .76 * (hashInts01(seed, j, k) - .5)
        : .32 * (seedHash01(seed, m + 50) - .5);
      const round = fine && !short && hashInts01(seed, m, 401) < .45;
      const axis = radial(a + sweep, reach, slope * (round ? .81 : 1));
      // A few narrow blades leave staggered openings between the skirts.
      const gap = fine && seedHash01(seed, m + 408) < .25;
      const half = width * end * step * (.49 + .13 * seedHash01(seed, m + 67)) * (gap ? .69 : 1);
      const exposure = .64 + .36 * outer + .19 * Math.sin(2 * a + phase);
      const tip = low.clone().lerp(high, .08 + .33 * j + .22 * seedHash01(seed, m + 111))
        .multiplyScalar(exposure);
      const base = low.clone().lerp(high, .14 * j).multiplyScalar(.54 + .42 * outer);
      if (short) {
        axis.y *= .74 + .14 * seedHash01(seed, m + 273);
        tip.lerp(high, .10);
      }
      const roll = .40 * (seedHash01(seed, m + 130) - .5) + .33 * sweep;
      g.drape(root, axis, round ? half * 1.18 : half, roll, [base, tip], { bend, short, round });
    }
  }
  g.castsShadow = true;
}

// Mix compact buds, open sprays and drooping boughs within one instanced
// geometry. The same branch keeps its profile when switching LOD.
const HABITS = [
  { girth: .81, depth: 1.13, pitch: -.061, twist: -.28, extra: -1 },
  { girth: 1.08, depth: .84, pitch: .037, twist: .18, extra: 1 },
  { girth: .98, depth: 1.04, pitch: 0, twist: .036, extra: 0 },
] as const;

/** Short leaves rise through the root flare, dark at the soil and yellow
 * at the tips. Keep the tufts on the trunk side of the footprint edge. */
function mangoRoots(g: PlantShape, seed: number, wood: THREE.Color): void {
  const deep = new THREE.Color('#334a25'), gold = new THREE.Color('#c7c64b');
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257 + .3;
    const root = radial(a, .64, .017);
    g.branch(radial(a, .24, .51), root, [.2, .047], wood, 5);
    const clump = radial(a + .42, .605, 0);
    const top = deep.clone().lerp(gold, .32 + .57 * seedHash01(seed, i + 107));
    for (let j = -1; j <= 1; j++) {
      const h = .155 + .158 * seedHash01(seed + i, j + 26);
      g.oval(clump, radial(a + .53 + .85 * j, .15, h), .066, [deep, top], .009);
    }
  }
}

/** Unusual silhouettes such as bamboo and cacti retain their own authored meshes. */
export function crown(id: string, bounds: THREE.Box3, detail: TreeDetail): THREE.BufferGeometry | null {
  const palette = palettes[id];
  if (!palette) return null;
  const shade = new THREE.Color(palette[0]), sun = new THREE.Color(palette[1]);
  const wood = new THREE.Color(palette[2]).lerp(new THREE.Color('#736153'), 0.3);
  const peach = id === 'tree-peach';
  const ginkgo = id === 'tree-ginkgo';
  const fan = ginkgo || id === 'tree-flame';
  const pine = id === 'tree-fir';
  const broad = !!palette[3];
  const mango = id === 'tree-mango';
  const g = new PlantShape();
  const boughs: THREE.Sphere[] = [];
  const seed = fnv1a32(id);
  const fork = new THREE.Vector3(fan ? .138 : .06, mango ? 1.36 : 1.1, fan ? -.04 : 0);
  // A flared foot flows into a bowed trunk. Keep the fork position stable
  // even on the simplest proxy so the lower limbs meet the same leader.
  const waist = new THREE.Vector3(fan ? -.079 : -.043, .41, .034);
  const girth = broad || pine ? 1.26 : fan ? 1.23 : 1.10;
  const rootRadius = mango ? .57 : .32 * girth;
  g.trunk([[new THREE.Vector3(), rootRadius], [waist, mango ? .39 : .216 * girth],
    [fork, mango ? .42 : .185 * girth], [new THREE.Vector3(-.12, 2.65, 0), mango ? .11 : .058]], wood);
  if (mango) {
    if (detail >= 2) mangoRoots(g, seed, wood);
  } else {
    if (detail >= 2) {
      for (let i = 0; i < 5; i++) {
        const angle = i*1.257 + .3, t = seedHash01(seed, i + 240);
        const root = radial(angle, rootRadius + .024 + .033*t, .021);
        g.branch(radial(angle,rootRadius*.44,.265+.066*t),root,[.128,.018],wood,4);
        if (i%2 === 0) {
          g.leaf(root,radial(angle+.42,.123,.127+.061*t),.056,
            [new THREE.Color('#406332'),new THREE.Color('#9ac245')],[.026]);
        }
      }
    }
  }
  const tiers = pine ? 4 : peach ? 10 : 7;
  for (let i = 0; i < tiers; i++) {
    g.castsShadow = true;
    const habit = HABITS[(i + (seed % 3)) % 3]!;
    const phase = i * 2.39996 + seedHash01(seed, 1)
      + (broad ? .94 * seedHash01(seed, i + 16) : fan || peach ? habit.twist : 0);
    const layer = i / (tiers - 1);
    const top = i === tiers - 1;
    const size = seedHash01(seed, i);
    // Ginkgo has fan-shaped clusters on lateral forks. Its lowest branches should
    // leave small windows onto the trunk when seen from a low courtyard camera.
    const spread = pine ? 1.38 - layer * 0.8
      : ginkgo ? (top ? .98 : (.66 + .15 * size) * habit.girth)
      : fan ? (top ? .77 : (.57 + .13 * size) * habit.girth)
      : peach ? (.476 + .236 * size) * habit.girth : top ? (mango ? .82 : 1.03) : .58 + .46 * size;
    // Mango fruit hangs from high, outward-growing forks. Lift the low
    // branches most and leave the crown leader at the authored height.
    const rise = broad ? (mango ? .61 : .18) * (1 - layer)
      + .29 * (seedHash01(seed, i + 32) - .5) : 0;
    const h = pine ? 1.64 + 1.95 * layer : 1.78 + rise + 1.74 * layer + 0.19 * (size - 0.5)
      + (fan || peach ? 0.095 * Math.sin(phase * 2.72) : 0);
    const offset = pine ? 0.065 : top ? (mango ? .41 : broad ? .29 : .2) : broad
      ? .88 + .41 * seedHash01(seed, i + 12) - layer * .36
      : (ginkgo ? 1.03 : fan ? 1.18 : 1.145) - layer * 0.39 + 0.13 * Math.sin(phase * 1.63);
    const center = radial(phase, offset, h);
    if (detail) boughs.push(new THREE.Sphere(center, spread));
    const low = shade.clone().lerp(sun, 0.1 * layer);
    const high = shade.clone().lerp(sun, 0.62 + 0.38 * layer);
    if (ginkgo) {
      // Amber crown above lemon-yellow lower forks. Carry the gradient
      // onto the proxy hull as well as the separate fan-shaped blades.
      const tint = detail ? 1 : 1.3 - .58 * layer;
      high.g *= (1.22 - .47 * layer * layer) * tint;
      low.g *= (1.32 - .35 * layer) * tint;
    }
    if (broad) {
      low.multiplyScalar(.75 + .19 * layer);
      high.multiplyScalar(.86 + .25 * seedHash01(seed, i + 39));
    }
    if (!pine && top) {
      g.branch(new THREE.Vector3(-0.11, 2.56, 0), center, [0.066, 0.03], wood);
    }
    if (!pine && !top && !detail) {
      g.branch(new THREE.Vector3(0.046, (mango ? 1.16 : .93) + i * 0.089, 0), center, [0.12, 0.046], wood, 3);
    } else if (!pine && !top) {
      const joint = new THREE.Vector3(0.046, (mango ? 1.16 : .93) + i * 0.089, 0);
      const elbow = radial(phase + (fan ? habit.twist * 1.24 : .15), offset * .59, h - .5);
      if (fan) joint.x += .065;
      g.branch(joint, elbow, mango ? [.255, .15] : fan ? [.145, .093] : [.12, .077], wood, 5);
      g.branch(elbow, center, mango ? [.16, .066] : fan ? [.102, .043] : [.084, .046], wood, 4);
    }
    const sides = peach && !detail ? 5 : (fan || peach ? [6, 6, 7, 9] : [6, 8, 10, 12])[detail]!;
    const bands = (fan || peach ? [3, 4, 4, 5] : [3, 4, 5, 6])[detail]!;
    const height = pine ? 0.86 : fan ? ((ginkgo ? .37 : .28) + size * .06) * habit.depth
      : ((peach ? 0.43 : 0.65) + 0.16 * seedHash01(seed, i + 6)) * (peach ? habit.depth : 1);
    const taper = pine ? -0.54 : fan ? -0.26 : -0.14;
    if (broad && detail) {
      const aspect = (mango ? .85 : id === 'tree-plum' ? .74 : .9) * habit.depth;
      leafyBough(g, center, spread, height * aspect, low, high, detail, seed + i * 613, { phase, fine: !mango });
    } else {
      // At overview scale the fluted hull also stands in for the leaf lip.
      const hull = !detail && fan ? spread + 0.246 : spread;
      g.tuft(center, new THREE.Vector3(hull, height, hull * 0.96),
        [low, high], [sides, bands], [0.023 * h, taper, detail ? 1 : 0]);
    }
    // Small sprays of overlapping rounded leaves follow the direction of each branch.
    if (fan && detail) {
      // Open, offset skirts. Each successive row sits a little higher and folds
      // over the roots of the one below, exposing the notches around the outline.
      const rows = detail === 1 ? 1 : detail;
      const pitch = .17 * Math.sin(phase * 2.3) + habit.pitch;
      const bank = .18 * (size * 2 - 1);
      for (let row = 0; row < rows; row++) {
        const count = (detail === 1 ? 5 : detail === 2 ? 12 : 15) - row * 5 + habit.extra;
        const tier = row / rows;
        const lift = height * (0.24 + 0.80 * tier);
        const radius = spread * (0.73 - 0.86 * tier);
        for (let k = 0; k < count; k++) {
          g.castsShadow = row === 0 && (detail === 1 || k % 3 !== 1);
          const n = 43 * i + 17 * row + k;
          const a = phase + row * 1.33 + 2 * Math.PI * k / count + 0.23 * seedHash01(seed, n);
          const flank = Math.cos(a - phase);
          // Tilt each spray along the fork. Vary the length and angle
          // together so short, rounded leaves sit between older fans.
          const grade = pitch * flank + bank * Math.sin(a - phase);
          const length = (.237 + .165 * seedHash01(seed, n + 8))
            * (1 + .17 * flank) * (1 - .16 * tier);
          const anchor = radial(a, radius, lift + radius * grade + length * .052).add(center);
          const slope = -.127 + length * grade + .06 * tier + habit.pitch + 0.064 * Math.sin(2 * a + phase)
            + 0.13 * (seedHash01(seed, n + 9) - 0.5);
          const warm = low.clone().lerp(sun, 0.47 + 0.38 * seedHash01(seed, n + 2) + tier * 0.2);
          // Ripe upper leaves warm towards amber. The underside remains ochre.
          warm.g *= ginkgo
            ? 1.27 - .59 * layer * layer + .064 * Math.cos(phase)
            : .84 + .26 * layer + .12 * Math.cos(phase);
          warm.multiplyScalar(.90 + .07 * tier + .16 * flank + .09 * size);
          const curl = habit.twist + 0.25 * Math.sin(phase - a);
          const roll = 0.51 * (seedHash01(seed, n + 19) - 0.5);
          // Keep the outer silhouette, but bring the base of the ginkgo
          // fans forward. Broad, rounded tips overlap along the side lip.
          const shoulder = ginkgo ? .44 : .38;
          const width = length * (shoulder + .18 * seedHash01(seed, n + 72));
          const kind = Math.floor(seedHash01(seed, n + 100) * 3);
          const blade = radial(a + curl, length, slope);
          if (ginkgo && !row) {
            anchor.addScaledVector(blade, .12);
            blade.multiplyScalar(.88);
          }
          g.fan(anchor, blade, width, [low, warm], 0.026 * h, kind, roll);
          if (detail >= 2 && ginkgo && !row && (k+i)%3 === 0) {
            // A short new leaf breaks through the outside edge. Its parent
            // already supplies the shadow, so skip it in the depth pass.
            g.castsShadow = false;
            const sprout = anchor.clone().addScaledVector(blade,.56);
            sprout.y += .047;
            const bud = warm.clone().multiplyScalar(1.18);
            g.fan(sprout, radial(a-.51,length*.63,slope*.49), width*.59,
              [warm,bud], .032*h, (kind+1)%3, -.42+roll);
          }
        }
      }
    }
    // A continuous skirt of pendent tips breaks up the large polygonal
    // edges of the fir. Reuse the leaf blade and the existing tree batch.
    if (pine && detail) {
      const count = [0, 7, 15, 23][detail]!;
      for (let k = 0; k < count; k++) {
        const a = phase + k * 2 * Math.PI / count;
        const v = seedHash01(seed + i, k);
        const anchor = radial(a, spread * .86, height * (.11 + v * .16)).add(center);
        const tip = low.clone().lerp(high, .14 + v * .28);
        g.drape(anchor, radial(a, spread * .34, -height * (.59 + v * .21)),
          spread * 4.1 / count, (v - .5) * .33, [low, tip], { bend: h * .023 });
      }
    }
    g.castsShadow = false;
    const sprays = fan || broad ? 0 : (peach ? [0, 1, 3, 7] : [0, 1, 3, 6])[detail]!;
    for (let k = 0; k < sprays; k++) {
      const a = phase + k * 2.39996;
      const y = seedHash01(seed + i, k) * 1.18 - 0.23;
      const r = spread * Math.sqrt(1 - y * y) * (1 + y * taper);
      const anchor = radial(a, r * 0.964, y * height).add(center);
      const color = low.clone().lerp(high, 0.45 + y * 0.29);
      const tip = color.clone().lerp(sun, 0.30 + 0.24 * seedHash01(seed + k, i));
      const length = 0.23 + 0.11 * seedHash01(seed + i, k);
      for (let j = -1; j <= 1; j++) {
        const axis = radial(a + j * 0.66, length * (j ? 0.81 : 1),
          (pine ? -0.16 : y * 0.08 - 0.04) - j * 0.039);
        g.oval(anchor, axis, length * (pine ? 0.25 : 0.37), [color, tip], 0.025 * h);
      }
    }
    if (peach) {
      // Reserve some flowers for the top of the tree and fan the rest outwards.
      const count = detail ? [1, 2, 3, 5][detail]! + habit.extra : Number(i % 4 === 1);
      for (let b = 0; b < count; b++) {
        const n = i * 13 + b;
        const a = phase + (b % 2 ? 1 : -1) * b * 1.16 + 0.79 * seedHash01(seed, n + 5);
        const y = (b === 2 || b === 4 ? 0.60 : -0.06) + 0.37 * seedHash01(seed, n + 11);
        const r = Math.sqrt(1 - y * y);
        const outward = radial(a, r, y + 0.3).normalize();
        const normal = radial(a + 0.81 * (seedHash01(seed, n + 41) - 0.5),
          r, y + 0.08 + 0.56 * seedHash01(seed, n + 51)).normalize();
        // Let newly opened buds sit inside the leaf lip. The mature
        // blooms lean forward into the sun on the same branch.
        const mature = b === 0 || b === 2;
        const lift = (mature ? .058 : -.022) + .084 * (seedHash01(seed, n + 83) - .5);
        const anchor = radial(a, spread * r * (1 + y * taper), y * height)
          .add(center).addScaledVector(outward, lift);
        const roll = 2 * Math.PI * seedHash01(seed, n + 56);
        const radius = (mature ? 0.224 : 0.111) + 0.14 * seedHash01(seed, n + 33);
        g.blossom(anchor, normal, roll, radius, 0.022 * h, detail === 3);
      }
    } else if (id === 'tree-flame' && detail >= 2) {
      const petal = new THREE.Color('#ffe08b');
      const blossom = radial(phase, spread * 1.01, 0.106).add(center);
      for (let p = 0; p < 5; p++) {
        g.oval(blossom, radial(p * 1.257, 0.14, 0.055), 0.068, [high, petal], 0.025 * h);
      }
    }
    if (palette[3] && detail && i < 5) {
      // Insert the stalk deep inside the fluted hull rather than relying on
      // a smooth ellipsoid estimate. Its end is embedded in the fruit itself.
      // Mangoes sit on the outward edge just below the supporting leaves.
      const fruit = mango
        ? radial(phase + .16 * habit.twist, spread * 1.154, -height * .55).add(center)
        : radial(phase, spread * .81, -height * .546).add(center);
      const stalk = radial(phase, spread * 0.62, height * (mango ? .26 : -.09)).add(center);
      const radius = .205 + .036 * size;
      const pedicel = fruit.clone().add(new THREE.Vector3(0, mango ? radius * 1.41 : .076, 0));
      if (mango) {
        const knuckle = radial(phase, -.068, .14).add(pedicel);
        g.branch(stalk, knuckle, [.041, .031], wood, 4, .042);
        g.branch(knuckle, pedicel, [.034, .024], wood, 4, .042);
      } else g.branch(stalk, pedicel, [.034, .018], wood, 4, .042);
      if (detail > 1) {
        const calyx = fruit.clone().add(new THREE.Vector3(0, mango ? radius * 1.59 : .122, 0));
        g.oval(calyx, radial(phase + 1.35, 0.174, 0.063), 0.063, [low, high], 0.042);
      }
      const ripe = new THREE.Color(palette[3]);
      if (mango) {
        g.mango(fruit, radius, phase, detail > 1 ? 8 : 5);
      } else g.tuft(fruit, new THREE.Vector3(0.145, 0.155, 0.145),
        [ripe.clone().multiplyScalar(0.55), ripe.clone().lerp(new THREE.Color('#ffdda2'), 0.25)],
        [detail > 1 ? 7 : 5, detail > 1 ? 4 : 3], [0.042]);
    }
  }
  return fitTree(g, bounds, boughs);
}
