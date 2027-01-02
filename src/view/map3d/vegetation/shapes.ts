import * as THREE from 'three';
import { ensureFadeRadius } from '../draw/proximity-fade';

// Young leaves have a shallow split or no visible split. Older fans can have
// extra scallops. All outlines use the same number of triangles per blade.
const FAN_EDGES = [
  [[-.96, .45], [-1, .72], [-.77, .91], [-.35, .98], [0, .88],
    [.28, 1], [.72, .97], [1, .79], [.93, .52]],
  [[-.88, .48], [-1, .72], [-.81, .92], [-.42, .99], [.08, 1],
    [.56, .96], [.87, .86], [1, .69], [.96, .42]],
  [[-.96, .43], [-.99, .77], [-.77, .92], [-.38, .8], [0, 1],
    [.32, .85], [.61, .91], [.96, .74], [.94, .49]],
] as const;

const SMALL_FAN = [[-.85, .36], [-1, .66], [-.69, .92], [.03, 1],
  [.71, .90], [1, .67], [.82, .36]] as const;
const SHELTERED_FAN = [[-.94,.41],[-.93,.82],[-.19,1],[.78,.91],[.96,.45]] as const;
const BUD_EDGE = [[-.83, .54], [-.76, .89], [0, 1], [.8, .92], [.9, .55]] as const;
// On smaller blossoms the two shoulder points project together. Keep
// the full five-tip outline and spend those faces on the receptacle.
const OPEN_EDGE = [[-.91, .43], [-.83, .86], [0, 1], [.77, .88], [.96, .47]] as const;
const INNER_FOLD = [[-.89,.51],[-.08,1],[.88,.63]] as const;
const PETAL_EDGE = [[-.81, .32], [-1, .66], [-.68, .93], [0, 1],
  [.67, .91], [1, .64], [.85, .31]] as const;
const NOTCHED_EDGE = [[-.82, .35], [-1, .71], [-.58, .97], [.04, .89],
  [.48, 1], [.98, .76], [.87, .42]] as const;

// A softly folded leaf. Coordinates run from the left shoulder around the
// pendent tip to the right shoulder. Five triangles per blade, no alpha test.
const BROAD_EDGE = [[-.87, .34], [-.96, .73], [-.47, .95],
  [.26, 1], [.89, .78], [.94, .36]] as const;

// A cupped, asymmetric young blade. Sharing the topology of the long
// blade lets a few short oval tips break the radial lines at no extra cost.
const ROUND_EDGE = [[-.91, .41], [-.85, .78], [-.32, .965],
  [.34, .96], [.89, .77], [.85, .36]] as const;

// The small umbrella leaf trades one triangle for a second, overlapping
// row. Spreading the shoulders keeps light off the shadow core.
const SPOON_EDGE = [[-.98, .48], [-.72, .87], [.06, 1], [.79, .86], [.93, .43]] as const;

// Sheltered fruit-tree blades keep both shoulders and a broad, tilted
// tip. Omit the extra arc sample where skirts overlap at map scale.
const TUCKED_EDGE = [[-.97,.46],[-.52,.94],[.53,.97],[.95,.45]] as const;

// Two overlapping, offset tips share a root and the same five triangles.
// Mix them with single leaves so a whole branch never repeats one lip.
const PAIRED_EDGE = [[-.94, .56], [-.57, .96], [-.12, .78],
  [.29, 1], [.84, .86], [.95, .42]] as const;

// Two short blades overlap at a shaded notch. One additional triangle
// gives each blade a broad rounded end instead of a single long point.
const SHORT_EDGE = [[-.97, .42], [-.86, .77], [-.48, .83], [-.04, .53],
  [.28, .93], [.76, .88], [.98, .48]] as const;

type LeafPaint = readonly [u: number, v: number, mask: number];
const UNPAINTED: LeafPaint = [0, 0, 0];
const BLOSSOM: LeafPaint = [0, 0, -1];
// The interval between blossoms and unpainted geometry is free on the
// shared vertex layout. Both marks use the ordinary wood lighting path.
export const BARK_MARK = -.125;
export const FRUIT_SKIN = -.25;
const UP = new THREE.Vector3(0, 1, 0);
export const radial = (angle: number, radius: number, height: number) =>
  new THREE.Vector3(Math.sin(angle) * radius, height, Math.cos(angle) * radius);

/** Small indexed parts share one vertex layout. Flex is measured in cells at full gust. */
export class PlantShape {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private flex: number[] = [];
  private paint: number[] = [];
  // One index buffer, with the shadow silhouette first. Details remain
  // available to raycasting and the colour pass, without a second mesh.
  private silhouette: number[] = [];
  private ornaments: number[] = [];
  private indices = this.silhouette;

  set castsShadow(enabled: boolean) {
    this.indices = enabled ? this.silhouette : this.ornaments;
  }

  vertex(point: THREE.Vector3, normal: THREE.Vector3, color: THREE.Color, bend: number, [u, v, mask]: LeafPaint = UNPAINTED): number {
    this.paint.push(u, v, mask);
    this.positions.push(point.x, point.y, point.z);
    this.normals.push(normal.x, normal.y, normal.z);
    this.colors.push(color.r, color.g, color.b);
    return this.flex.push(bend) - 1;
  }

  /** Ellipsoid with a fluted rim and upward-biased normals. A negative taper widens its skirt. */
  tuft(center: THREE.Vector3, size: THREE.Vector3, [base, tip]: [THREE.Color, THREE.Color],
    [sides, bands]: [number, number], [bend, taper = 0, paint = 0, fluting = 1]: [number, number?, number?, number?]): void {
    const start = this.flex.length;
    const stride = sides + (paint > 0 ? 1 : 0);
    const current = this.indices;
    for (let j = 0; j <= bands; j++) {
      // Omit the hidden bottom cap of closed, painted crowns in the
      // overhead sun pass. Keep the equator for oblique lighting.
      this.indices = j === 0 && paint > 0 && bands >= 4 ? this.ornaments : current;
      const t = j / bands;
      const h = -Math.cos(t * Math.PI);
      for (let i = 0; i < stride; i++) {
        const a = (i % sides) * 2 * Math.PI / sides + Math.sin(j * 2 + center.y) * 0.16;
        const ripple = fluting * Math.sin(5 * a + center.z * 8 + t * 3);
        const r = Math.sin(t * Math.PI) * (1 + taper * h + 0.105 * ripple);
        const p = radial(a, r, h + 0.095 * r * ripple).multiply(size).add(center);
        const norm = radial(a, Math.sin(t * Math.PI), h + 0.36).normalize();
        const c = base.clone().lerp(tip, t * t).multiplyScalar(1 + ripple * 0.085);
        const cheek = a + center.z;
        this.vertex(p, norm, c, bend * (0.7 + 0.3 * t), paint === FRUIT_SKIN
          ? [r * Math.cos(cheek), r * Math.sin(cheek), FRUIT_SKIN]
          : [i / sides * 2 + center.x + 0.08 * Math.sin(t * 5 + center.z),
            center.z + 1 - t, Math.sin(t * Math.PI) ** 0.35 * paint]);
        if (i === sides) continue;
        const b = start + j * stride + i, next = start + j * stride + (i + 1) % stride;
        if (j > 0 && j < bands) this.indices.push(b, next, b + stride);
        if (j < bands - 1) this.indices.push(next, next + stride, b + stride);
      }
    }
    this.indices = current;
  }

  /** Bent lime tip, asymmetric belly and broad amber shoulders. The
   * longitudinal colour bands remain visible from an elevated camera. */
  mango(center: THREE.Vector3, radius: number, phase: number, sides: number): void {
    const rings = [
      [-1.08, 0, .38, '#94c235'], [-.91, .652, .283, '#bad936'],
      [-.36, .925, .114, '#f8da4b'], [.29, 1, 0, '#ffb335'],
      [.787, .765, 0, '#ed862b'], [.96, 0, 0, '#ba5621'],
    ] as const;
    const first = this.flex.length;
    for (const [j, [h, width, drift, hex]] of rings.entries()) {
      const origin = radial(phase + 1.07, radius * drift, h * radius * 1.46).add(center);
      const color = new THREE.Color(hex);
      for (let i = 0; i < sides; i++) {
        const a = i * 2 * Math.PI / sides;
        const p = radial(a, width * radius * .946, 0).add(origin);
        const normal = radial(a, width, h + .03).normalize();
        // One cheek catches light, fading towards the stem and tip.
        const cheek = a - phase + .37;
        const k = this.vertex(p, normal, color, .042,
          [width * Math.cos(cheek), width * Math.sin(cheek), FRUIT_SKIN]);
        const next = first + j * sides + (i + 1) % sides;
        if (j > 0 && j < rings.length-1) this.indices.push(k, next, k + sides);
        if (j < rings.length-2) this.indices.push(next, next + sides, k + sides);
      }
    }
  }

  /** Connect adjacent samples on consecutive rings in outward order. */
  quad(a: number, b: number, c: number, d: number): void {
    this.indices.push(a, b, c, b, d, c);
  }

  /** Shared horizontal rings keep the bark continuous across the bends.
   * Taper the root ridges up the trunk and shade the fork under the crown. */
  trunk(rings: readonly [THREE.Vector3, number][], bark: THREE.Color, lobed = false): void {
    const sides = lobed ? 12 : 8;
    for (const [j, [center, radius]] of rings.entries()) {
      const first = this.flex.length;
      const ambient = j === 0 ? .56 : j === 1 ? 1.08 : j === 2 ? .88 : .64;
      // Three rounded buttresses meet a single, continuous soil line.
      // The second ring projects farthest before rolling into the waist.
      const relief = lobed ? (j === 0 ? .31 : j === 1 ? .32 : j === 2 ? .116 : .056) : j ? .056 : .14;
      const slope = lobed && j < 3 ? (j === 0 ? -.22 : .39) : j === 0 ? .33 : .07;
      for (let i = 0; i < sides; i++) {
        const a = i * Math.PI * 2 / sides + j * .084;
        const grain = Math.sin(a * 3 + .61) * .72 + .28 * Math.cos(a * 4);
        // Stagger the toe crests instead of projecting a single horizontal
        // rim around the foot. Keep the entire first ring at soil height.
        const arch = lobed && j === 1 ? .34 * grain * center.y : 0;
        const point = radial(a, radius * (1 + grain * relief), arch).add(center);
        const ridge = lobed ? relief * (1.12 * Math.sin(4 * a) - 2.16 * Math.cos(3 * a + .61)) : grain * .15;
        const roll = lobed && j === 1 ? .45 * grain : 0;
        const normal = radial(a + ridge, 1, slope + roll).normalize();
        // Root valleys occlude skylight close to the ground. Fade that
        // contact tone before the first fork, even on a deep trunk.
        const contact = lobed && j < 2 ? (j ? .73 : .43) + .30*grain : 1;
        const color = bark.clone().multiplyScalar(ambient * contact * (1 + .25 * grain));
        color.r *= 1 + .08 * Math.cos(a + j);
        // Reuse the foliage atlas as short, vertical bark striations.
        // A planar projection avoids a seam at the wrap of the ring.
        this.vertex(point, normal, color, 0, [point.x*1.27+point.z*.859, point.y*.257, -.375]);
        if (j > 0) {
          const k = first + i, n = first + (i + 1) % sides;
          this.quad(k - sides, n - sides, k, n);
        }
      }
    }
  }

  branch(start: THREE.Vector3, end: THREE.Vector3, [r0, r1]: [number, number], bark: THREE.Color,
    { sides = 6, bend = 0 }: { sides?: number; bend?: number } = {}): void {
    const axis = end.clone().sub(start).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, axis);
    const first = this.flex.length;
    const shade = bark.clone().multiplyScalar(.84);
    for (let i = 0; i < sides; i++) {
      const normal = radial(2 * Math.PI * i / sides, 1, 0).applyQuaternion(q);
      this.vertex(start.clone().addScaledVector(normal, r0), normal, shade, bend);
      this.vertex(end.clone().addScaledVector(normal, r1), normal, bark, bend);
      const k = first + i * 2, n = first + (i + 1) % sides * 2;
      this.indices.push(k, n, k + 1, n, n + 1, k + 1);
    }
  }

  /** Rounded, cupped leaves. The underside receives the same broad crown normal.
   * Stems start inside the cluster, keeping the blade attached as its outer edge moves. */
  oval(root: THREE.Vector3, axis: THREE.Vector3, width: number, [base, tip]: [THREE.Color, THREE.Color],
    bend: number): void {
    const side = new THREE.Vector3(axis.z, 0, -axis.x).normalize();
    const n = new THREE.Vector3(axis.x, axis.length() * 1.24, axis.z).normalize();
    const k = this.flex.length;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      const t = 0.5 - 0.5 * Math.cos(a);
      const offset = Math.sin(a);
      const point = root.clone().addScaledVector(axis, t).addScaledVector(side, width * offset);
      point.y += width * 0.27 * t;
      const normal = n.clone().addScaledVector(side, offset * 0.25).normalize();
      this.vertex(point, normal, base.clone().lerp(tip, t), bend * (0.73 + 0.27 * t));
    }
    this.indices.push(k, k + 7, k + 1, k + 1, k + 7, k + 2, k + 2, k + 7, k + 6,
      k + 2, k + 6, k + 3, k + 3, k + 6, k + 5, k + 3, k + 5, k + 4);
  }

  /** The leaf arches above its root, then hangs down over the layer below.
   * The off-axis tip and different sky normals across the fold keep the lip
   * readable when the camera looks down on a fully lit crown. */
  drape(root: THREE.Vector3, axis: THREE.Vector3, width: number, [base, tip]: [THREE.Color, THREE.Color],
    { roll, bend, short = false, round = false, spoon = false, tucked = false }:
      { roll: number; bend: number; short?: boolean; round?: boolean; spoon?: boolean; tucked?: boolean }): void {
    const side = new THREE.Vector3(axis.z, 0, -axis.x).normalize();
    const n = new THREE.Vector3(axis.x, axis.length() * 0.92, axis.z).normalize();
    // Paint small, overlapping shadows across the broad blades with the
    // existing mipmapped tile. A shared projection avoids a stamp per leaf.
    const u = root.x * .58 + root.y * .13, v = root.z * .58 - root.y * .41;
    const k = this.vertex(root, n, base, bend * 0.78, [u, v, short ? .85 : .67]);
    const edge = short ? SHORT_EDGE : tucked ? TUCKED_EDGE : spoon ? SPOON_EDGE
      : round ? ROUND_EDGE : roll > .035 ? PAIRED_EDGE : BROAD_EDGE;
    for (let j = 0; j < edge.length; j++) {
      const [x, t] = edge[j]!;
      const p = root.clone().addScaledVector(axis, t).addScaledVector(side, x * width);
      p.y += width * ((round ? 1.77 : 1.22) * t * (1 - t) - 0.14 * Math.abs(x) + roll * x);
      const normal = n.clone().addScaledVector(side, (round ? .52 : .31) * x - roll);
      normal.y += 0.54 - 0.86 * t * t;
      const light = base.clone().lerp(tip, .19 + .81 * t).multiplyScalar(1 - (round ? .26 : .16) * x * x);
      if (short) {
        // Anchor a denser crop of the shared tile at the shoot, oriented
        // down its own axis. The inner crease stays in shade as it sways.
        light.multiplyScalar(j === 3 ? .58 : x < 0 ? .91 : 1.08);
        this.vertex(p, normal.normalize(), light, bend * (.78 + .22 * t),
          [u + .21 * x + roll * t, v + .43 * t, .85 - .24 * t]);
      } else {
        this.vertex(p, normal.normalize(), light, bend * (.78 + .22 * t),
          [p.x * .58 + p.y * .13, p.z * .58 - p.y * .41, .67 - .31 * t]);
      }
      if (j > 0) this.indices.push(k, k + j, k + j + 1);
    }
  }

  /** A closed bud grows from inside the host bough. Keep the tip and
   * shoulder in the same place as the second ring rolls in at close range. */
  flowerBud(anchor: THREE.Vector3, facing: THREE.Vector3, angle: number, radius: number,
    { bend, close, bough }: { bend: number; close: boolean; bough: THREE.Vector3 }): void {
    const side = new THREE.Vector3(facing.z,0,-facing.x).normalize();
    const up = new THREE.Vector3().crossVectors(facing, side);
    const base = anchor.clone().lerp(bough, .24);
    const root = this.vertex(base, facing.clone().negate(), new THREE.Color('#504426'), bend*.91, BLOSSOM);
    // Sink the heart below the petal lips. A single pale apex used to
    // wash out the whole bud when viewed down the flowering branch.
    const tip = this.vertex(anchor.clone().addScaledVector(facing, .96*radius), facing,
      new THREE.Color('#be3851'), bend*1.1, BLOSSOM);
    const fold = new THREE.Color('#a52d4b'), lip = new THREE.Color('#ffd2bf');
    for (let row = 0; row <= Number(close); row++) {
      const first = root + 2 + row*5;
      for (let i = 0; i < 5; i++) {
        // Turn two shoulders inwards towards the dark calyx. These
        // creases separate the short petal from the broad, wrapping one
        // without adding a second fan or splitting the watertight mesh.
        const seam = i === 1 || i === 3;
        const a = angle + i * .4 * Math.PI + row*.23;
        const n = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
        const reach = (seam ? .29 : 1.06) + .24*row + .11 * Math.sin(3*a);
        const width = (seam ? .36 : .84) * (row ? .66 : 1);
        const p = anchor.clone().addScaledVector(facing, reach*radius).addScaledVector(n, width*radius);
        const color = fold.clone().lerp(lip, seam ? .07*row : .75 + .14*row + .10*Math.sin(2*a));
        this.vertex(p, n.addScaledVector(facing, seam ? -.22 : .55).normalize(), color, bend*(1 + .067*row), BLOSSOM);
        const l = first + i, r = first + (i+1)%5;
        if (row) this.quad(l-5,r-5,l,r);
        else this.indices.push(root,r,l);
        if (!close || row) this.indices.push(tip,l,r);
      }
    }
  }

  /** Tilt the blossom into the tangent plane of its host cluster. A negative paint
   * weight marks petals and stamens so that snow can sit behind them. */
  blossom(center: THREE.Vector3, facing: THREE.Vector3, angle: number, radius: number,
    { bend, close, bough }: { bend: number; close: boolean; bough?: THREE.Vector3 }): void {
    const right = new THREE.Vector3(facing.z, 0, -facing.x).normalize();
    const vertical = new THREE.Vector3().crossVectors(right, facing);
    // Five folded blades enclose a small throat on the younger buds.
    const bud = radius < .22;
    const heart = new THREE.Color('#cd395d');
    const pink = new THREE.Color('#ffa5ad').lerp(new THREE.Color('#ffded0'), 0.41 + 0.39 * Math.sin(angle * 3));
    const opening = THREE.MathUtils.smoothstep(radius, 0.136, 0.36);
    const cup = 1.02 - .77 * opening + .086 * Math.cos(angle * 2);
    pink.multiplyScalar(.62 + .33 * opening + .17 * Math.cos(angle));
    const gold = new THREE.Color('#fff490');
    const k = this.vertex(center, facing, heart, bend, BLOSSOM);
    if (bough) {
      // Two folded sepals share the actual flower throat. Bury their
      // wide end in the solid core even as the petals catch the wind.
      const root = center.clone().lerp(bough, .41);
      const width = Math.min(.135, radius*.48);
      const green = new THREE.Color('#66863a');
      const stem = (axis: THREE.Vector3, scale: number) => this.vertex(
        root.clone().addScaledVector(axis, width*scale), facing, green, bend*.94);
      const l = stem(right,-1), m = stem(vertical,1), r = stem(right,1);
      this.indices.push(k,l,m,k,m,r);
    }
    if (!bud) {
      // Turn the underside back towards the sepals. A folded, closed
      // five-sided receptacle keeps the bloom thick from every side,
      // including views where the five fans align with the lens.
      const rose = heart.clone().lerp(pink,.58);
      const base = this.vertex(center.clone().addScaledVector(facing,-.46*radius),
        facing.clone().negate(),heart.clone().multiplyScalar(.62),bend,BLOSSOM);
      for (let i = 0; i < 5; i++) {
        const a = angle + i * Math.PI * .4;
        const n = vertical.clone().multiplyScalar(Math.cos(a)).addScaledVector(right,Math.sin(a));
        const p = center.clone().addScaledVector(n,.61*radius).addScaledVector(facing,-.052*radius);
        this.vertex(p,n,rose,bend,BLOSSOM);
        const l = base+1+i, r = base+1+(i+1)%5;
        this.indices.push(k,l,r, base,r,l);
      }
    }
    for (let i = 0; i < 5; i++) {
      const a = angle + i * Math.PI * .4 + .075 * Math.sin(i + 2 * angle);
      const edge = bud ? BUD_EDGE : !close ? OPEN_EDGE
        : Math.cos(a * 2) < -.36 ? NOTCHED_EDGE : PETAL_EDGE;
      const length = radius * (.92 + .13 * Math.cos(3 * angle + i * 4));
      const width = radius * (.326 + .211 * opening + .046 * Math.cos(a * 3));
      const curl = cup + 0.11 * Math.sin(a * 2);
      const axis = vertical.clone().multiplyScalar(Math.cos(a)).addScaledVector(right, Math.sin(a));
      const side = new THREE.Vector3().crossVectors(facing, axis);
      for (let j = 0; j < edge.length; j++) {
        const [x, t] = edge[j]!;
        const p = center.clone().addScaledVector(axis, t * length).addScaledVector(side, x * width)
          // Fold the two flanks toward the pollen. A single flat fan
          // nearly disappears when the camera is tangent to a bough.
          .addScaledVector(facing, radius * (t*t*curl + .17*x*x*t));
        const n = facing.clone().addScaledVector(axis, -1.39*curl*t).addScaledVector(side, -.52*x*t).normalize();
        const tint = heart.clone().lerp(pink, t * (.47 + .53 * t));
        tint.multiplyScalar(.97 + .19*t - .13*x*x);
        const index = this.vertex(p, n, tint, bend * (1 + .25 * t * t), BLOSSOM);
        if (j) this.indices.push(k, index - 1, index);
      }
    }
    // The second whorl closes the gaps between the five outer petals.
    if (!bud) {
      for (let i = 0; i < 5; i++) {
        const a = angle + (i + .49) * Math.PI * .4;
        const axis = vertical.clone().multiplyScalar(Math.cos(a)).addScaledVector(right, Math.sin(a));
        const side = new THREE.Vector3().crossVectors(facing, axis);
        const tint = pink.clone().lerp(new THREE.Color('#ffdad3'), .28 + .25 * Math.cos(a * 2));
        const length = radius * (.52 + .079 * Math.sin(a * 3));
        for (const [j, [x, t]] of INNER_FOLD.entries()) {
          const p = center.clone().addScaledVector(axis, length * t).addScaledVector(side, .245 * radius * x)
            .addScaledVector(facing, radius * (.124 + (.17 + .31 * cup) * t * t + .088*x*x*t));
          const n = facing.clone().addScaledVector(axis, -.67 * t).addScaledVector(side, .34 * x).normalize();
          const index = this.vertex(p, n, heart.clone().lerp(tint, t), bend * (1 + .13 * t), BLOSSOM);
          if (j) this.indices.push(k, index - 1, index);
        }
      }
    }
    const tip = center.clone().addScaledVector(facing, radius * 0.18);
    const c = this.vertex(tip, facing, heart, bend, BLOSSOM);
    const rays = bud || !close ? 5 : 10;
    for (let i = 0; i < rays; i++) {
      const a = angle + i * 2 * Math.PI / rays;
      const r = radius * (bud ? .116 : !close ? .197 : i & 1 ? .116 : .29);
      const p = center.clone().addScaledVector(facing, radius * 0.075)
        .addScaledVector(vertical, r * Math.cos(a)).addScaledVector(right, r * Math.sin(a));
      this.vertex(p, facing, gold, bend, BLOSSOM);
      this.indices.push(c, c + 1 + i, c + 1 + (i + 1) % rays);
    }
    if (close && radius >= .331) {
      // Slender filaments end in a wider pollen tip. Omit them at map scale.
      for (let j = 0; j < 8; j++) {
        const a = angle + j * Math.PI * 0.25;
        const axis = vertical.clone().multiplyScalar(Math.cos(a)).addScaledVector(right, Math.sin(a));
        const side = new THREE.Vector3().crossVectors(facing, axis);
        const p = tip.clone().addScaledVector(axis, radius * (0.29 + j % 3 * 0.048));
        const l = this.vertex(p.clone().addScaledVector(side, -0.047 * radius), facing, gold, bend, BLOSSOM);
        this.vertex(p.clone().addScaledVector(side, 0.047 * radius), facing, gold, bend, BLOSSOM);
        this.vertex(p.addScaledVector(axis, 0.054 * radius), facing, gold, bend, BLOSSOM);
        this.indices.push(c, l, l + 1, l, l + 2, l + 1);
      }
    }
  }

  /** A ginkgo blade bends over the edge of the bough, leaving a broad lit lip. */
  fan(root: THREE.Vector3, axis: THREE.Vector3, width: number, [base, tip]: [THREE.Color, THREE.Color],
    { bend, kind, tilt, sheltered }: { bend: number; kind: number; tilt: number; sheltered?: boolean }): void {
    // Short, sheltered fans need fewer edge samples than exposed blades.
    const edge = sheltered ? SHELTERED_FAN : axis.lengthSq() < .14 ? SMALL_FAN : FAN_EDGES[kind]!;
    const side = new THREE.Vector3(axis.z, 0, -axis.x).normalize();
    // Steeper lower fans catch less sky than the flat blades on the crown.
    const up = axis.length() * 1.8 + Math.min(0, axis.y + .16);
    const n = new THREE.Vector3(axis.x, up, axis.z).normalize()
      .addScaledVector(side, -tilt).normalize();
    const u = root.x * .51 + root.y * .19, v = root.z * .51;
    const k = this.vertex(root, n, base, bend * 0.8, [u, v, .61]);
    for (let j = 0; j < edge.length; j++) {
      const [x, t] = edge[j]!;
      const p = root.clone().addScaledVector(axis, t).addScaledVector(side, x * width);
      p.y += width * (0.57 * t * (1 - t) - 0.19 * x * x + tilt * x);
      const normal = n.clone().addScaledVector(side, x * 0.35).normalize();
      const light = base.clone().lerp(tip, .12 + .88 * t).multiplyScalar(1 - .18 * Math.abs(x));
      const index = this.vertex(p, normal, light, bend * (.8 + .2 * t), [u + .15 * x, v + .28 * t, .58 - .31 * t]);
      if (j > 0) this.indices.push(k, index - 1, index);
    }
  }

  /** Kites with a central fold for fine blades. */
  leaf(root: THREE.Vector3, axis: THREE.Vector3, width: number, [base, tip]: [THREE.Color, THREE.Color],
    [bend, fixed = 0]: [number, number?]): void {
    const side = new THREE.Vector3(axis.z, 0, -axis.x).normalize().multiplyScalar(width);
    const n = new THREE.Vector3(axis.x, axis.length(), axis.z).normalize();
    const center = root.clone().addScaledVector(axis, 0.44);
    center.y += width * 0.4;
    const k = this.vertex(root, n, base, fixed);
    const mid = tip.clone().lerp(base, 0.44);
    this.vertex(center.clone().add(side), n, mid, bend * 0.6 + fixed * 0.4);
    this.vertex(root.clone().add(axis), n, tip, bend);
    this.vertex(center.sub(side), n, mid, bend * 0.6 + fixed * 0.4);
    this.indices.push(k, k + 3, k + 1, k + 1, k + 3, k + 2);
  }

  /** The free lens sees the leader before the roots. Send the upper
   * foliage first to let opaque crowns reject hidden fragments early.
   * Sort small contiguous packets, retaining shared leaf vertices and
   * triangle winding. Keep the sun prefix separate from the fine leaves. */
  orderCrown(): void {
    const packetSize = 12 * 3;
    for (const indices of [this.silhouette, this.ornaments]) {
      const packets = [];
      for (let start = 0; start < indices.length; start += packetSize) {
        const end = Math.min(start + packetSize, indices.length);
        let height = 0;
        for (let i = start; i < end; i++) height += this.positions[3 * indices[i]! + 1]!;
        packets.push({start, end, height: height / (end - start)});
      }
      packets.sort((a, b) => b.height - a.height);
      const source = indices.slice();
      let out = 0;
      for (const {start, end} of packets) {
        for (let i = start; i < end; i++) indices[out++] = source[i]!;
      }
    }
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setIndex(this.silhouette.concat(this.ornaments));
    if (this.ornaments.length) g.userData.shadowCount = this.silhouette.length;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    g.setAttribute('aLeafPaint', new THREE.Float32BufferAttribute(this.paint, 3));
    g.setAttribute('aFlex', new THREE.Float32BufferAttribute(this.flex, 1));
    return g;
  }
}

/** Approximate how much sky each leaf sees from the other boughs in
 * the same tree. The upper branch blocks a wider, softer cone farther
 * below its centre. Use the strongest overlap to preserve reflected
 * light in the crown and leave the wood and fruit pigment untouched.
 * Baked per shared LOD before fitting, independent of camera or wind. */
export function shadeUnderBoughs(g: THREE.BufferGeometry, boughs: readonly THREE.Sphere[]): void {
  const positions = g.getAttribute('position');
  const paint = g.getAttribute('aLeafPaint');
  const colors = g.getAttribute('color');
  for (let i = 0; i < positions.count; i++) {
    const mask = paint.getZ(i);
    if (mask <= 0 && mask > -.5) continue;
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    let shade = 0;
    for (const { center, radius } of boughs) {
      const rise = center.y - y;
      if (rise <= 0 || rise >= 2.6 * radius) continue;
      const dx = center.x - x, dz = center.z - z, reach = radius + .35 * rise;
      const overlap = 1 - (dx * dx + dz * dz) / (reach * reach);
      if (overlap <= 0) continue;
      const height = rise / radius;
      const occlusion = Math.min(1, 3 * height) * (1 - height / 2.6);
      shade = Math.max(shade, overlap * occlusion);
    }
    colors.setXYZ(i, colors.getX(i) * (1 - .54 * shade),
      colors.getY(i) * (1 - .41 * shade), colors.getZ(i) * (1 - .19 * shade));
  }
}

/** Match the authored height and canopy spread, keeping placement, fades and walking bounds. */
export function fitTree(shape: PlantShape, box: THREE.Box3, boughs: readonly THREE.Sphere[]): THREE.BufferGeometry {
  shape.orderCrown();
  const g = shape.geometry();
  if (boughs.length) shadeUnderBoughs(g, boughs);
  g.computeBoundingBox();
  const b = g.boundingBox!;
  const radius = (lo: number, hi: number) => Math.max(Math.abs(lo), Math.abs(hi));
  g.scale(radius(box.min.x, box.max.x) / radius(b.min.x, b.max.x), box.max.y / b.max.y,
    radius(box.min.z, box.max.z) / radius(b.min.z, b.max.z));
  // A sphere around the foot extends a full tree height below ground,
  // dissolving intact rows beside the camera. Anchor the fade halfway
  // up the authored trunk at every LOD and include the widest branch.
  ensureFadeRadius(g, new THREE.Vector3(0, box.max.y * .5, 0));
  return g;
}
