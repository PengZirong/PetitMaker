import * as THREE from 'three';
import { fnv1a32, hashInts01, seedHash01 } from '../../../core/base/hash';
import { fruitStock } from './fruit-stock';
import { umbrellaCrown } from './umbrella';
import { fitTree, FRUIT_SKIN, PlantShape, radial } from './shapes';

// Preserve the catalog's color families and bark while extending the painted range in sunlight.
// 禾夏花树 and 塔法花树 are flowering trees. Their catalog IDs do not describe fruit.
type Species = [shade: string, sun: string, bark: string, fruit?: string];
const palettes: Record<string, Species> = {
  'tree-apple': ['#103c33', '#85b64a', '#88553e', '#da573e'],
  'tree-fir': ['#24513f', '#70a64b', '#805437'],
  'tree-peach': ['#39593a', '#9dbf52', '#886039'],
  'tree-plum': ['#10302b', '#6ca74c', '#7c493c', '#806180'],
  'tree-ginkgo': ['#b45d25', '#ffe565', '#a7916a'],
  'tree-mango': ['#123c31', '#689d42', '#865138', '#ffb33e'],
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

// In the densely overlapping middle whorl, inward blades grow into
// the neighbouring cores. Leave that space to the solid boughs, keeping
// the outer skirt, base, exposed leader and every shadow caster intact.
// Test the broad part of the blade, not its buried point of attachment.
function innerShoot(root: THREE.Vector3, axis: THREE.Vector3, detail: TreeDetail): boolean {
  const y = root.y + .65 * axis.y;
  const x = root.x + .65 * axis.x, z = root.z + .65 * axis.z;
  // At medium distance the broad middle ring is hidden by the next
  // branch. Never remove a blade in the sun silhouette or the leader.
  const radius = detail === 2 && y > 1.93 && y < 2.78 ? 1.06 : .74;
  return y > 1.72 && y < 2.91 && x*x + z*z < radius*radius;
}

function leafyBough(g: PlantShape, center: THREE.Vector3, [width, height]: [number, number],
  [low, high]: [THREE.Color, THREE.Color],
  { phase, fine, seed, detail }: { phase: number; fine: boolean; seed: number; detail: 1 | 2 | 3 }): void {
  const bend = center.y * 0.025;
  // Fruit trees have dense scalloped skirts. Round the lower edge by
  // folding fewer, broader leaves down over a recessed shadow core.
  const foot = fine ? .897 : .872;
  g.tuft(center, new THREE.Vector3(width * foot, height * .90, width * (foot - .02)),
    [low, high], detail === 3 ? [9, 5] : [7, 3], [bend * 0.82, -0.11, 0.73]);
  for (let j = 0; j < SKIRTS.length; j++) {
    const [start, lift, end, drop] = SKIRTS[j]!;
    const count = (detail === 3 ? 19 : detail === 1 ? 9 : 14) - 2 * j - Number(detail === 2 && j === 2);
    // Local runs of young tips alternate with mature blades on the two
    // lower skirts only. Cap the extra faces at two for every five blades.
    const offset = Math.floor(seedHash01(seed, j + 321) * 5);
    for (let k = 0; k < count; k++) {
      const short = fine && j === 1 && (k + offset) % 5 < 2;
      const m = j * 89 + k;
      const step = 2 * Math.PI / count;
      const a = phase + 0.71 * j + step * (k + 0.24 * seedHash01(seed, m));
      // Exposed outer leaves arc toward open sky while the inner side
      // tucks into its neighbour. Keep each branch coherent across LOD.
      const outer = .5 + .5 * Math.cos(a - phase);
      // Only the outer fringe projects beyond the solid shadow cores.
      // Keep the whole skirt on the leader and inside the colour pass.
      const silhouette = j === 0 && (outer >= .25 || center.y > 3.1);
      g.castsShadow = silhouette;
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
      const round = !short && (j === 0 || hashInts01(seed, m, 401) < (fine ? .68 : .47));
      const axis = radial(a + sweep, reach, slope * (round && j === 0 ? 1.12 : round ? .88 : 1));
      if (!silhouette && innerShoot(root, axis, detail)) continue;
      // A few narrow blades leave staggered openings between the skirts.
      const gap = fine && j > 0 && seedHash01(seed, m + 408) < .19;
      const half = width * end * step * (.49 + .13 * seedHash01(seed, m + 67)) * (gap ? .69 : 1);
      const exposure = (.64 + .36 * outer + .19 * Math.sin(2 * a + phase))
        * (j === 0 ? .74 : j === 1 ? .89 : 1);
      const tip = low.clone().lerp(high, .08 + .33 * j + .22 * seedHash01(seed, m + 111))
        .multiplyScalar(exposure);
      const base = low.clone().lerp(high, .14 * j).multiplyScalar(.54 + .42 * outer);
      if (short) {
        axis.y *= .74 + .14 * seedHash01(seed, m + 273);
        tip.lerp(high, .10);
      }
      const roll = (round ? .28 : .40) * (seedHash01(seed, m + 130) - .5) + .33 * sweep;
      // Keep paired and silhouette tips. Flatten just the leading arc
      // of a blade where the next skirt covers it, never at close range.
      const tucked = detail < 3 && j > 0 && !short && (outer < .8 || j === 2);
      const spoon = detail === 2 && j > 0 && !short && !tucked;
      g.drape(root, axis, round ? half * 1.18 : half, [base, tip], { roll, bend, short, round, spoon, tucked });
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
function mangoRoots(g: PlantShape, seed: number): void {
  const deep = new THREE.Color('#334a25'), gold = new THREE.Color('#c7c64b');
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + .3;
    const clump = radial(a + .42, .677, 0);
    const top = deep.clone().lerp(gold, .32 + .57 * seedHash01(seed, i + 107));
    for (let j = -1; j <= 1; j++) {
      const h = .155 + .158 * seedHash01(seed + i, j + 26);
      g.oval(clump, radial(a + .53 + .85 * j, .15, h), .066, [deep, top], .009);
    }
  }
}

// The flowering tree carries mixed sprays on staggered shelves. The
// ginkgo has staggered fans on six forks and a low, amber leader.
// Coordinates are local to the shared model, fitted once to the catalog.
type Bough = readonly [azimuth: number, offset: number, rise: number, spread: number, depth: number];
const FLOWERING: readonly Bough[] = [
  // A low, spreading arm faces a short upright one. A second leader
  // clears the saddle so yaw changes the skyline, not just flower order.
  [.09, 1.41, 1.67, .87, .46], [1.58, .84, 2.14, .61, .74],
  [3.42, 1.08, 1.83, .79, .55], [4.92, .86, 2.19, .85, .53],
  [.92, .98, 2.32, .85, .55], [2.69, 1.11, 2.78, .77, .64],
  [4.03, .74, 2.59, .61, .65], [5.83, .62, 3.34, .91, .74],
];
// Keep the solid clusters shallow so their lit caps cannot bury the
// moving fan tips, even in an elevated view. Leave the leader taller.
const GINKGO: readonly Bough[] = [
  [.806, 1.156, 1.927, .853, .354], [3.061, .840, 2.178, .739, .424],
  [5.145, 1.012, 2.432, .582, .444], [8.005, .895, 2.587, .723, .314],
  [10.261, .659, 3.035, .768, .436], [12.345, .829, 3.325, .605, .458],
  [15.205, .20, 3.443, .98, .398],
];

// Three low, three offset mid-level boughs support a domed leader.
// Keeping the first tier nearly level leaves a continuous dark lip above
// the trunk from a low angle while the fruit hang on the exposed edge.
const APPLE: readonly Bough[] = [
  [.16, 1.134, 1.915, .97, .743], [2.13, .91, 2.112, 1.036, .81],
  [4.33, 1.094, 1.754, .957, .734], [1.08, .844, 2.524, .807, .723],
  [3.42, .858, 2.74, .98, .795], [5.54, .987, 2.633, .875, .75],
  [.762, .19, 3.253, 1.022, .804],
];

// Plum fruit sits under a wider fork with two nearly equal leaders.
// Keep one low and one rising arm opposite each other so a yaw changes
// the outline, not just the fruit positions.
const PLUM: readonly Bough[] = [
  [.68, 1.09, 2.14, .907, .639], [2.62, .96, 1.806, .978, .705],
  [4.55, 1.032, 1.946, .862, .625], [1.60, .922, 2.669, .922, .669],
  [3.39, .941, 2.479, .765, .755], [5.58, .853, 3.057, .936, .761],
  [2.198, .465, 3.22, .994, .723],
];

// Wider lower arms, an opening beside a shorter lateral and a slightly
// offset leader. The two unequal flanks read differently after rotation.
const MANGO: readonly Bough[] = [
  [.09, 1.158, 2.213, 1.04, .657], [2.15, .998, 2.565, .86, .665],
  [4.018, 1.198, 2.111, .968, .695], [1.176, .811, 2.746, .85, .711],
  [3.204, .798, 2.991, .742, .652], [5.361, .815, 2.908, 1.04, .671],
  [2.172, .373, 3.369, 1.092, .779],
];

type Spray = { detail: TreeDetail; phase: number; branch: number; seed: number };

// Reuse the same fan budget across the crown. More blades go round
// the broad leader and the bottom row wraps under the lip, screening the hull.
function ginkgoLeaves(g: PlantShape, center: THREE.Vector3, [spread, height]: [number, number],
  [shade, sun]: [THREE.Color, THREE.Color], { detail, phase, branch, seed }: Spray): void {
  const top = branch === GINKGO.length - 1;
  const rows = (top ? [[], [4], [12, 8, 4], [15, 10, 6]]
    : [[], [4], [9, 6], [12, 8, 5]])[detail]!;
  const bank = .18 * Math.sin(phase * 2.17);
  const d = center.y * .026;
  for (const [row, count] of rows.entries()) {
    const tier = row / rows.length;
    // Root every fan inside the solid core, even at the last ring.
    // The top row ends below the crest and cannot form a floating lid.
    const inner = .635 - .68 * tier;
    const outer = 1.08 - .11 * tier - .30 * tier * tier;
    const lift = .14 + .87 * tier;
    const drop = .67 - .80 * tier;
    for (let k = 0; k < count; k++) {
      const silhouette = row === 0 && (detail === 1 || (k + branch) % 2 === 0);
      g.castsShadow = silhouette;
      const n = 107 * branch + 23 * row + k;
      const age = hashInts01(seed, n, 61);
      const step = 2 * Math.PI / count;
      const a = phase + row * 1.33 + step * (k + .39 * (age - .5));
      const flank = Math.cos(a - phase);
      const wave = bank * flank + .11 * Math.sin(a * 3 + phase) + .14 * (age - .5);
      const anchor = radial(a, spread * inner, height * (lift + wave * .20)).add(center);
      const reach = spread * (outer - inner + .126 * (age - .5));
      const slope = height * Math.min(-.096, -drop + .32 * wave + .13 * (seedHash01(seed, n + 7) - .5));
      const tilt = (.47 - .28 * tier) * (hashInts01(seed, n, 73) - .5);
      const axis = radial(a + .54 * tilt + .21 * Math.sin(phase - a), reach, slope);
      if (row > 0 && innerShoot(anchor, axis, detail)) continue;
      const width = spread * Math.min(.31, outer * step * (.49 + .21 * seedHash01(seed, n + 72)));
      // A sheltered half of a spray stays ochre. The tips at the low
      // forks are pale yellow and the centre of the top spray is amber.
      const tip = shade.clone().lerp(sun, .69 + .28 * age);
      tip.g *= top ? 1.04 - .47 * tier : 1.15 + .11 * flank;
      tip.multiplyScalar(.91 + .11 * flank + .14 * tier);
      const base = shade.clone().lerp(tip, .32 + .13 * tier);
      const sheltered = detail === 2 && !silhouette && !top && (row > 0 || flank < .3);
      g.fan(anchor, axis, width, [base, tip], {
        bend: d, kind: Math.floor(seedHash01(seed, n + 55) * 3), tilt, sheltered,
      });
    }
  }
}

function floweringSpray(g: PlantShape, center: THREE.Vector3, [spread, height]: [number, number],
  [shade, sun]: [THREE.Color, THREE.Color], { detail, phase, branch, seed }: Spray): void {
  // The outline and depth pass come from the core. Spend the old oval
  // budget on the overlapping leaf edge between and in front of flowers.
  const blades = [0, 4, 11, 19][detail]!;
  for (let j = 0; j < blades; j++) {
    const size = hashInts01(seed, branch, j);
    const a = phase + (j + size * .4) * 2 * Math.PI / blades;
    const rise = .16 + .28 * Math.sin(2 * a + phase);
    const base = radial(a, spread * .79, height * rise).add(center);
    const axis = radial(a + .49 * (size - .5), spread * (.38 - .12 * size), -height * (.47 + .29 * size));
    if (innerShoot(base, axis, detail)) continue;
    const tip = shade.clone().lerp(sun, .29 + .53 * size);
    g.drape(base, axis, spread * 4.2 / blades, [shade, tip],
      { roll: .4 * (size - .5), bend: .023 * center.y, round: size < .58, spoon: detail >= 2 && size >= .51 });
  }
  // Alternate leading blooms with a smaller folded companion on the
  // same branch. Vary the size of the whole spray independently of its yaw.
  const count = detail ? [0, 2, 3, 5][detail]! + [0,-1,1,-1,1,0,0,1][branch]! : Number(branch % 4 === 1);
  const size = hashInts01(seed, branch, 91);
  const start = phase + .96 * (size - .5);
  const side = branch % 2 ? 1 : -1;
  for (let b = 0; b < count; b++) {
    const n = branch * 13 + b;
    // Some forks carry a tight knot of buds, others bear an isolated
    // half-open flower. Keep those stages fixed through LOD switches.
    const closed = b === 3 || (b === 1 && branch % 2 === 1);
    const companion = b % 2 === 1;
    const bud = companion || (b === 2 && branch % 4 === 0);
    const pair = Math.floor(b / 2);
    // Fan later flowers to either side of the fork instead of
    // directing the second one back into the centre of the tree.
    const azimuth = pair === 0 ? 0 : pair === 1 ? 1.22 : -1.36;
    const a = start + side * (azimuth - (companion ? .59 + .16 * size : 0));
    const y = (pair ? .48 : .16) + .31 * (hashInts01(seed, n, 4) - .5) + (companion ? .17 : 0);
    const lean = hashInts01(seed, n, 53) - .5;
    const pitch = THREE.MathUtils.degToRad((pair ? 24 : 5) + 41 * hashInts01(seed, branch, b + 13));
    const normal = radial(a + .94 * lean - side * (bud ? .18 : 0), Math.cos(pitch), Math.sin(pitch));
    const roll = 2 * Math.PI * seedHash01(seed, n + 56);
    const radius = (bud ? .133 : .249) + (bud ? .062 : .124) * size + .035 * lean;
    // Trace the tapered hull at this latitude. The lower band carries
    // an extra leaf lip. Only open petals clear its full thickness.
    const shell = Math.sqrt(1 - y * y) * (1 - .14 * y);
    const lip = detail ? .088 * (1 - THREE.MathUtils.smoothstep(y, .12, .47)) : 0;
    const anchor = radial(a, spread * (shell + lip), y * height)
      .add(center).addScaledVector(normal, radius * (bud ? .013 : .19));
    const bend = (.021 + .006 * size) * center.y, close = detail === 3;
    if (closed) {
      g.flowerBud(anchor, normal, roll, radius, { bend, close, bough: center });
      if (b === 1 && branch !== 5) {
        const twin = radial(a - side * .36, spread * (shell + lip), (y - .18) * height).add(center);
        const outward = radial(a - side * .53, .94, .34).normalize();
        g.flowerBud(twin, outward, -roll, radius * .71, { bend, close, bough: center });
      }
    } else {
      g.blossom(anchor, normal, roll, radius, { bend, close, bough: detail >= 2 ? center : undefined });
    }
  }
}

/** Unusual silhouettes such as bamboo and cacti retain their own authored meshes. */
export function crown(id: string, bounds: THREE.Box3, detail: TreeDetail): THREE.BufferGeometry | null {
  if (id === 'tree-baobab' || id === 'tree-dragonblood' || id === 'tree-welcoming-pine') {
    return umbrellaCrown(id, bounds, detail);
  }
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
  const orchard = id === 'tree-apple' || id === 'tree-plum';
  const g = new PlantShape();
  const boughs: THREE.Sphere[] = [];
  const seed = fnv1a32(id);
  const fork = new THREE.Vector3(fan ? .138 : .06, mango ? 1.36 : 1.1, fan ? -.04 : 0);
  // A flared foot flows into a bowed trunk. Keep the fork position stable
  // even on the simplest proxy so the lower limbs meet the same leader.
  const waist = new THREE.Vector3(fan ? -.079 : -.043, .41, .034);
  const girth = broad || pine ? 1.26 : fan ? 1.23 : 1.10;
  const rootRadius = .32 * girth;
  if (orchard || mango) {
    fruitStock(g, fork, wood, { detail, seed, mango });
    if (detail >= 2 && mango) mangoRoots(g, seed);
  } else {
    const lobed = peach && detail >= 2;
    if (lobed) fruitStock(g, fork, wood, { detail, seed, mango, flowering: true });
    else if ((fan || pine) && detail >= 2) {
      // Bind the golden tree's former five root spikes into a single,
      // smooth stock. Four-sided inner limbs pay for the extra ring.
      g.trunk([[new THREE.Vector3(), rootRadius], [waist.clone().multiplyScalar(.46), rootRadius * 1.16],
        [waist, .237 * girth], [fork, .185 * girth], [new THREE.Vector3(-.12, 2.65, 0), .058]], wood, true);
    } else g.trunk([[new THREE.Vector3(), rootRadius], [waist, .216 * girth], [fork, .185 * girth],
      [new THREE.Vector3(-.12, 2.65, 0), .058]], wood);
    if (detail >= 2) {
      for (let i = 0; i < 5; i++) {
        const angle = i*1.257 + .3, t = seedHash01(seed, i + 240);
        const root = radial(angle, rootRadius + (ginkgo ? .099 : .024) + .033*t, lobed ? .002 : .021);
        if (!lobed && !fan && !pine) g.branch(radial(angle,rootRadius*.44,.265+.066*t),root,[.128,.018],wood, { sides: 4 });
        if (i%2 === 0) {
          g.leaf(root,radial(angle+.42,.123,.127+.061*t),.056,
            [new THREE.Color('#406332'),new THREE.Color('#9ac245')],[.026]);
        }
      }
    }
  }
  const layout = peach ? FLOWERING : ginkgo ? GINKGO : mango ? MANGO
    : id === 'tree-apple' ? APPLE : id === 'tree-plum' ? PLUM : undefined;
  const tiers = layout?.length ?? (pine ? 4 : 7);
  for (let i = 0; i < tiers; i++) {
    g.castsShadow = true;
    const habit = HABITS[(i + (seed % 3)) % 3]!;
    const form = layout?.[i];
    const phase = form ? form[0] : i * 2.39996 + seedHash01(seed, 1)
      + (broad ? .94 * seedHash01(seed, i + 16) : fan ? habit.twist : 0);
    const layer = i / (tiers - 1);
    const top = i === tiers - 1;
    const size = seedHash01(seed, i);
    const spread = form ? form[3] : pine ? 1.38 - layer * .8
      : fan ? (top ? .77 : (.57 + .13 * size) * habit.girth)
      : top ? (mango ? .82 : 1.03) : .58 + .46 * size;
    // Mango fruit hangs from high, outward-growing forks. Lift the low
    // branches most and leave the crown leader at the authored height.
    const rise = broad ? (mango ? .61 : .18) * (1 - layer)
      + .29 * (seedHash01(seed, i + 32) - .5) : 0;
    const h = form ? form[2] : pine ? 1.64 + 1.95 * layer : 1.78 + rise + 1.74 * layer + 0.19 * (size - 0.5)
      + (fan ? 0.095 * Math.sin(phase * 2.72) : 0);
    const offset = form ? form[1] : pine ? .091 + .28 * size : top ? (mango ? .41 : broad ? .29 : .2) : broad
      ? .88 + .41 * seedHash01(seed, i + 12) - layer * .36
      : 1.18 - layer * 0.39 + 0.13 * Math.sin(phase * 1.63);
    const center = radial(phase, offset, h);
    if (detail) boughs.push(new THREE.Sphere(center, spread));
    const low = shade.clone().lerp(sun, .1 * layer + (peach ? .17 : pine ? .135 : 0));
    const high = shade.clone().lerp(sun, 0.62 + 0.38 * layer);
    if (ginkgo) {
      // Amber crown above lemon-yellow lower forks. Carry the gradient
      // onto the proxy hull as well as the separate fan-shaped blades.
      const tint = detail ? 1 : 1.3 - .58 * layer;
      high.g *= (1.22 - .47 * layer * layer) * tint;
      low.g *= (1.32 - .35 * layer) * tint;
    }
    if (broad) {
      low.multiplyScalar(.68 + .21 * layer);
      high.multiplyScalar(.86 + .25 * seedHash01(seed, i + 39));
    }
    if (!pine && top) {
      g.branch(new THREE.Vector3(-0.11, 2.56, 0), center, [0.066, 0.03], wood);
    }
    if (!pine && !top && !detail) {
      g.branch(new THREE.Vector3(0.046, (mango ? 1.16 : .93) + i * 0.089, 0), center, [0.12, 0.046], wood, { sides: 3 });
    } else if (!pine && !top) {
      const joint = new THREE.Vector3(0.046, (mango ? 1.16 : .93) + i * 0.089, 0);
      const elbow = radial(phase + (fan ? habit.twist * 1.24 : .15), offset * .59, h - .5);
      if (fan) joint.x += .065;
      if (peach) {
        // Start at varying heights on the bowed stock. Opposite forks
        // rise sharply or bow outwards underneath the lower flower sprays.
        joint.y += .12 * Math.cos(phase*2);
        elbow.add(radial(phase + Math.PI / 2, .22 * Math.cos(phase + i), .14 * Math.sin(phase)));
      }
      if ((mango || orchard) && detail > 1) {
        // Open the lower fork on alternating sides while keeping the
        // elbow tucked in the skirt and the joint embedded in the stock.
        joint.y += .092 * Math.sin(phase + i);
        elbow.add(radial(phase + 1.57, .15 * Math.cos(phase + i), -.064 * (1 - layer)));
      }
      g.branch(joint, elbow, mango ? [.255, .15] : fan ? [.145, .093] : [.12, .077], wood, { sides: fan || broad ? 4 : 5 });
      // Branch tips under dense fruiting crowns overlap the sun silhouette.
      g.castsShadow = !broad;
      g.branch(elbow, center, mango ? [.16, .066] : fan ? [.102, .043] : [.084, .046], wood, { sides: peach || broad ? 3 : 4 });
      g.castsShadow = true;
    }
    const sides = (peach || ginkgo) && !detail ? 5 : (fan || peach ? [6, 6, 7, 9] : [6, 8, 10, 12])[detail]!;
    const bands = (fan || peach ? [3, 4, 4, 5] : [3, 4, 5, 6])[detail]!;
    const height = form ? form[4] * (ginkgo ? 1.19 - .16*layer : 1) : pine ? .86 : fan ? (.28 + size * .06) * habit.depth
      : .65 + .16 * seedHash01(seed, i + 6);
    const taper = pine ? -0.43 : fan ? -0.26 : -0.14;
    if (broad && detail) {
      const aspect = orchard || mango ? 1 : .9 * habit.depth;
      leafyBough(g, center, [spread, height * aspect], [low, high], { phase, fine: !mango, seed: seed + i * 613, detail });
    } else {
      // At overview scale the fluted hull also stands in for the leaf lip.
      const hull = ginkgo ? spread * (detail ? .98 : 1.08) : !detail && fan ? spread + .246 : spread;
      g.tuft(center, new THREE.Vector3(hull, height, hull * 0.96),
        [low, high], [sides, bands], [0.023 * h, taper, detail ? 1 : 0]);
    }
    // Small sprays of overlapping rounded leaves follow the direction of each branch.
    if (ginkgo && detail) {
      if (top && detail >= 2) {
        // Close the valley under the overlapping upper forks. This
        // recessed core shares the original shell's shadow.
        g.castsShadow = false;
        g.tuft(new THREE.Vector3(0,h - .32,0), new THREE.Vector3(.84,.51,.83),
          [low, high], [6,3], [.021*h, -.09, .86]);
      }
      ginkgoLeaves(g, center, [spread, height], [low, sun], { detail, phase, branch: i, seed });
    } else if (fan && detail) {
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
          warm.g *= .84 + .26 * layer + .12 * Math.cos(phase);
          warm.multiplyScalar(.90 + .07 * tier + .16 * flank + .09 * size);
          const curl = habit.twist + 0.25 * Math.sin(phase - a);
          const roll = 0.51 * (seedHash01(seed, n + 19) - 0.5);
          const width = length * (.38 + .18 * seedHash01(seed, n + 72));
          const kind = Math.floor(seedHash01(seed, n + 100) * 3);
          g.fan(anchor, radial(a + curl, length, slope), width, [low, warm], { bend: .026 * h, kind, tilt: roll });
        }
      }
    }
    // A continuous skirt of pendent tips breaks up the large polygonal
    // edges of the fir. Reuse the leaf blade and the existing tree batch.
    if (pine && detail) {
      const count = [0, 7, 15, 23][detail]!;
      for (let k = 0; k < count; k++) {
        const v = seedHash01(seed + i, k);
        const a = phase + (k + .39*(v-.5)) * 2 * Math.PI / count;
        // Bent tips fall in broken clusters instead of identical rings.
        const flank = .5 + .33 * Math.sin(a*3 + phase) + .17 * Math.cos(a - phase);
        const anchor = radial(a, spread * .86, height * (.11 + v * .16)).add(center);
        const tip = low.clone().lerp(high, .13 + v * .31 + .29*flank);
        g.drape(anchor, radial(a, spread * (.28 + .235*flank), -height * (.536 + v * .41 + .28*flank)),
          spread * (3.5 + 1.35*v) / count, [low, tip], { roll: (v - .5) * .33, bend: h * .023 });
      }
    }
    g.castsShadow = false;
    const sprays = pine ? [0, 1, 3, 6][detail]! : 0;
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
          -.16 - j * .039);
        if (detail === 2 && j !== 0) {
          // Flanking needles roll around a central oval in opposite directions.
          g.drape(anchor, axis, length * .25, [color, tip], { bend: .025 * h, roll: j*.15, round: true });
        } else g.oval(anchor, axis, length * .25, [color, tip], .025 * h);
      }
    }
    if (peach) {
      floweringSpray(g, center, [spread, height], [low, high], { detail, phase, branch: i, seed });
    } else if (id === 'tree-flame' && detail >= 2) {
      const petal = new THREE.Color('#ffe08b');
      const blossom = radial(phase, spread * 1.01, 0.106).add(center);
      for (let p = 0; p < 5; p++) {
        g.oval(blossom, radial(p * 1.257, 0.14, 0.055), 0.068, [high, petal], 0.025 * h);
      }
    }
    if (palette[3] && detail && i < 5 && (!mango || i !== 1)) {
      // Insert the stalk deep inside the fluted hull rather than relying on
      // a smooth ellipsoid estimate. Its end is embedded in the fruit itself.
      // Hang the smaller mangoes under uneven boughs so one or two
      // appear through the leaves rather than a ring clear of the canopy.
      const fruit = mango
        ? radial(phase + .16 * habit.twist, spread * (1.052 + .055 * size), -height * .532).add(center)
        : radial(phase, spread * (orchard ? 1.02 : .81), -height * (orchard ? .683 : .546)).add(center);
      if (orchard) {
        // Lift low fruit and tuck the upper crop closer to its shorter
        // forks. The stalk and calyx follow the same fruit.
        const lift = Math.max(0, 1.67 - fruit.y);
        const upper = THREE.MathUtils.smoothstep(fruit.y, 1.8, 2.18);
        // Let the outward-facing tips peek through the leaf lip while
        // keeping the lowest and most sheltered fruit clear of underplanting.
        const exposed = i === 1 || i === 3;
        fruit.add(radial(phase, -.47 * lift - (exposed ? .14 : .32) * upper,
          .77 * lift + (exposed ? -.04 : .08) * upper));
        fruit.add(radial(phase + Math.PI / 2, .23 * (size - .5), 0));
      }
      const stalk = radial(phase, spread * 0.62, height * (mango ? .26 : -.09)).add(center);
      const radius = mango ? .163 + .063 * size : .181 + .027 * size;
      const pedicel = fruit.clone().add(new THREE.Vector3(0, mango ? radius * 1.23 : .076, 0));
      if (mango) {
        const knuckle = radial(phase, -.068, .14).add(pedicel);
        g.branch(stalk, knuckle, [.041, .031], wood, { sides: 4, bend: .042 });
        g.branch(knuckle, pedicel, [.034, .024], wood, { sides: 4, bend: .042 });
      } else g.branch(stalk, pedicel, [.034, .018], wood, { sides: 4, bend: .042 });
      if (detail > 1) {
        const calyx = fruit.clone().add(new THREE.Vector3(0, mango ? radius * 1.39 : .122, 0));
        g.oval(calyx, radial(phase + 1.35, 0.174, 0.063), 0.063, [low, high], 0.042);
      }
      const ripe = new THREE.Color(palette[3]);
      if (mango) {
        g.mango(fruit, radius, phase, detail > 1 ? 8 : 5);
      } else g.tuft(fruit, new THREE.Vector3(.159, .171, .159),
        [ripe.clone().multiplyScalar(0.55), ripe.clone().lerp(new THREE.Color('#ffdda2'), 0.25)],
        [detail > 1 ? 7 : 5, detail > 1 ? 4 : 3], [0.042, 0, orchard ? FRUIT_SKIN : 0]);
    }
  }
  return fitTree(g, bounds, boughs);
}
