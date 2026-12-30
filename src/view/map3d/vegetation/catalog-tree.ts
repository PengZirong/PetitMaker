import * as THREE from 'three';

/**
 * Build a lighting and motion stream on the actual authored triangles. Keep the
 * source colours, position, depth ranks, pick order and fade anchors intact.
 * Facets on either side of a thin petal must never cancel one another.
 */
export function catalogTree(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = source.clone();
  if (!g.boundingBox) g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const height = Math.max(.001, max.y - min.y);
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), c = g.getAttribute('color');
  const bend = new Float32Array(p.count);
  const light = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
  const normals = new Map<string, THREE.Vector3[]>();
  const joined: THREE.Vector3[] = [];
  const face = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const key = x + '/' + y + '/' + z;
    const t = (y - min.y) / height;
    // One bend per point, including the seam between adjacent parts.
    bend[i] = .054 * t * t;
    const r = c.getX(i), green = c.getY(i), b = c.getZ(i);
    const leaf = green >= r || (green > b * 2.2 && green > r * .42);
    const blossom = r > green && b > green && r > b;
    const strength = leaf || blossom ? THREE.MathUtils.smoothstep(t, .13, .39) : 0;
    // The small-scale paint affects incident light only, never the base RGB.
    light.setXYZ(i, .56*x + .39*z, .67*y + .19*z - .15*x, strength * .82);
    face.fromBufferAttribute(n, i);
    const cluster = normals.get(key);
    const match = cluster?.find(v => v.dot(face) > .55 * v.length());
    if (match) joined.push(match.add(face));
    else {
      const first = face.clone();
      joined.push(first);
      if (cluster) cluster.push(first);
      else normals.set(key, [first]);
    }
  }
  for (let i = 0; i < p.count; i++) {
    face.fromBufferAttribute(n, i).lerp(joined[i]!.normalize(), .78).normalize();
    n.setXYZ(i, face.x, face.y, face.z);
  }
  g.setAttribute('aFlex', new THREE.BufferAttribute(bend, 1));
  g.setAttribute('aLeafPaint', light);
  return g;
}
