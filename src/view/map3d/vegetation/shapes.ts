import * as THREE from 'three';
import { ensureFadeRadius } from '../draw/proximity-fade';

// A notched edge and curled corners give the fan a paired, rounded silhouette.
const FAN_EDGE = [[-.94, .49], [-1, .75], [-.72, .95], [-.32, 1], [0, .79],
  [.3, .99], [.74, .95], [1, .74], [.96, .5]] as const;

const PETAL_EDGE = [[-.83, .36], [-1, .74], [-.57, .97], [0, 1],
  [.62, .97], [1, .74], [.83, .36]] as const;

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
  private indices: number[] = [];

  vertex(point: THREE.Vector3, normal: THREE.Vector3, color: THREE.Color, bend: number, u = 0, v = 0, mask = 0): number {
    this.paint.push(u, v, mask);
    this.positions.push(point.x, point.y, point.z);
    this.normals.push(normal.x, normal.y, normal.z);
    this.colors.push(color.r, color.g, color.b);
    return this.flex.push(bend) - 1;
  }

  /** Ellipsoid with a fluted rim and upward-biased normals. A negative taper widens its skirt. */
  tuft(center: THREE.Vector3, size: THREE.Vector3, [base, tip]: [THREE.Color, THREE.Color],
    [sides, bands]: [number, number], [bend, taper = 0, paint = 0]: [number, number?, number?]): void {
    const start = this.flex.length;
    const stride = sides + (paint ? 1 : 0);
    for (let j = 0; j <= bands; j++) {
      const t = j / bands;
      const h = -Math.cos(t * Math.PI);
      for (let i = 0; i < stride; i++) {
        const a = (i % sides) * 2 * Math.PI / sides + Math.sin(j * 2 + center.y) * 0.16;
        const ripple = Math.sin(5 * a + center.z * 8 + t * 3);
        const r = Math.sin(t * Math.PI) * (1 + taper * h + 0.105 * ripple);
        const p = radial(a, r, h + 0.095 * r * ripple).multiply(size).add(center);
        const norm = radial(a, Math.sin(t * Math.PI), h + 0.36).normalize();
        const c = base.clone().lerp(tip, t * t).multiplyScalar(1 + ripple * 0.085);
        this.vertex(p, norm, c, bend * (0.7 + 0.3 * t),
          i / sides * 2 + center.x + 0.08 * Math.sin(t * 5 + center.z),
          center.z + 1 - t, Math.sin(t * Math.PI) ** 0.35 * paint);
        if (i === sides) continue;
        const b = start + j * stride + i, next = start + j * stride + (i + 1) % stride;
        if (j > 0 && j < bands) this.indices.push(b, next, b + stride);
        if (j < bands - 1) this.indices.push(next, next + stride, b + stride);
      }
    }
  }

  branch(start: THREE.Vector3, end: THREE.Vector3, [r0, r1]: [number, number], bark: THREE.Color, sides = 6): void {
    const axis = end.clone().sub(start).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, axis);
    const first = this.flex.length;
    for (let i = 0; i < sides; i++) {
      const normal = radial(2 * Math.PI * i / sides, 1, 0).applyQuaternion(q);
      this.vertex(start.clone().addScaledVector(normal, r0), normal, bark.clone().multiplyScalar(0.68), 0);
      this.vertex(end.clone().addScaledVector(normal, r1), normal, bark, 0);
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

  /** Tilt the blossom into the tangent plane of its host cluster. A negative paint
   * weight marks petals and stamens so that snow can sit behind them. */
  blossom(center: THREE.Vector3, facing: THREE.Vector3, angle: number, radius: number, bend: number): void {
    const right = new THREE.Vector3(facing.z, 0, -facing.x).normalize();
    const vertical = new THREE.Vector3().crossVectors(right, facing);
    const heart = new THREE.Color('#e55176'), pink = new THREE.Color('#ffb5b8');
    const gold = new THREE.Color('#fff490');
    const k = this.vertex(center, facing, heart, bend, 0, 0, -1);
    for (let i = 0; i < 5; i++) {
      const a = angle + i * Math.PI * 0.4;
      const axis = vertical.clone().multiplyScalar(Math.cos(a)).addScaledVector(right, Math.sin(a));
      const side = new THREE.Vector3().crossVectors(facing, axis);
      for (let j = 0; j < PETAL_EDGE.length; j++) {
        const [x, t] = PETAL_EDGE[j]!;
        const p = center.clone().addScaledVector(axis, t * radius).addScaledVector(side, x * radius * 0.44)
          .addScaledVector(facing, t * t * radius * 0.18);
        const n = facing.clone().addScaledVector(axis, -0.18 * t).addScaledVector(side, x * 0.16).normalize();
        const index = this.vertex(p, n, heart.clone().lerp(pink, t), bend, 0, 0, -1);
        if (j) this.indices.push(k, index - 1, index);
      }
    }
    const tip = center.clone().addScaledVector(facing, radius * 0.15);
    const c = this.vertex(tip, facing, gold, bend, 0, 0, -1);
    for (let i = 0; i < 10; i++) {
      const a = angle + i * Math.PI * 0.2;
      const r = radius * (i & 1 ? 0.18 : 0.31);
      const p = center.clone().addScaledVector(facing, radius * 0.075)
        .addScaledVector(vertical, r * Math.cos(a)).addScaledVector(right, r * Math.sin(a));
      this.vertex(p, facing, gold, bend, 0, 0, -1);
      this.indices.push(c, c + 1 + i, c + 1 + (i + 1) % 10);
    }
  }

  /** A ginkgo blade bends over the edge of the bough, leaving a broad lit lip. */
  fan(root: THREE.Vector3, axis: THREE.Vector3, width: number, [base, tip]: [THREE.Color, THREE.Color],
    bend: number): void {
    const side = new THREE.Vector3(axis.z, 0, -axis.x).normalize();
    const n = new THREE.Vector3(axis.x, axis.length() * 1.8, axis.z).normalize();
    const k = this.vertex(root, n, base, bend * 0.8);
    for (let j = 0; j < FAN_EDGE.length; j++) {
      const [x, t] = FAN_EDGE[j]!;
      const p = root.clone().addScaledVector(axis, t).addScaledVector(side, x * width);
      p.y += width * (0.65 * t * (1 - t) - 0.21 * x * x);
      const normal = n.clone().addScaledVector(side, x * 0.35).normalize();
      this.vertex(p, normal, base.clone().lerp(tip, t), bend * (0.8 + 0.2 * t));
      if (j > 0) this.indices.push(k, k + j, k + j + 1);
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

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setIndex(this.indices);
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    g.setAttribute('aLeafPaint', new THREE.Float32BufferAttribute(this.paint, 3));
    g.setAttribute('aFlex', new THREE.Float32BufferAttribute(this.flex, 1));
    return g;
  }
}

/** Match the authored height and canopy spread, keeping placement, fades and walking bounds. */
export function fitTree(shape: PlantShape, box: THREE.Box3): THREE.BufferGeometry {
  const g = shape.geometry();
  g.computeBoundingBox();
  const b = g.boundingBox!;
  const radius = (lo: number, hi: number) => Math.max(Math.abs(lo), Math.abs(hi));
  g.scale(radius(box.min.x, box.max.x) / radius(b.min.x, b.max.x), box.max.y / b.max.y,
    radius(box.min.z, box.max.z) / radius(b.min.z, b.max.z));
  ensureFadeRadius(g);
  return g;
}
