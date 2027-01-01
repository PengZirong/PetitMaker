import * as THREE from 'three';
import { indexCorners } from '../assets/corner-index';

// This bark passes the yellow-leaf test in linear RGB. Match the catalog's
// float32 vertex paint exactly, including branches high inside the crown.
const bark = new THREE.Color(0x886039);
const barkR = Math.fround(bark.r), barkG = Math.fround(bark.g), barkB = Math.fround(bark.b);

// One lighting anchor per connected fan or blossom. The model builder
// expands its triangles. Join their corners in a temporary disjoint
// set seeded by the sky bake's exact position keys. Keep the original
// vertices and normal islands independent, including the two sides of
// each petal. Never infer a part from the triangle order.
function packClusters(g: THREE.BufferGeometry, parent: Uint32Array,
  paint: THREE.BufferAttribute, light: THREE.BufferAttribute) {
  const p = g.getAttribute('position');
  const root = (i: number) => {
    while (i !== parent[i]!) {
      parent[i] = parent[parent[i]!]!;
      i = parent[i]!;
    }
    return i;
  };
  const corner = (i: number) => root(g.index?.getX(i) ?? i);
  for (let i = 0; i < (g.index?.count ?? p.count); i += 3) {
    const a = corner(i);
    parent[corner(i+1)] = a;
    parent[corner(i+2)] = a;
  }

  // Bounds, not triangle averages: tessellation density must not weight
  // one end of a fan more heavily than the other.
  const boxes = new Map<number, THREE.Box3>();
  const point = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const id = root(i);
    let box = boxes.get(id);
    if (!box) {
      box = new THREE.Box3();
      boxes.set(id,box);
    }
    box.expandByPoint(point.fromBufferAttribute(p,i));
  }
  const { min, max } = g.boundingBox!;
  const r = Math.max(.01,Math.abs(min.x),Math.abs(max.x),Math.abs(min.z),Math.abs(max.z));
  const h = Math.max(.001,max.y-min.y);
  const codes = new Map<number,number>();
  for (const [id,box] of boxes) {
    const c = box.getCenter(point);
    const x = 128 + Math.round(127*c.x/r);
    const y = Math.round(255*(c.y-min.y)/h);
    const z = 128 + Math.round(127*c.z/r);
    // Exactly representable binary fractions. 1 is reserved for wood
    // and is also WebGL's default W for the other three-channel trees.
    codes.set(id,(65536*x+256*y+z)/16777216);
  }
  for (let i = 0; i < p.count; i++) {
    light.setW(i, paint.getZ(i) > 0 && light.getZ(i) === 0 ? codes.get(root(i))! : 1);
  }
}

/**
 * Build a lighting and motion stream on the actual authored triangles. Keep the
 * source colours, position, normals, depth ranks, pick order and fade anchors intact.
 * Facets on either side of a thin petal must never cancel one another.
 */
export function catalogTree(source: THREE.BufferGeometry, id: string): THREE.BufferGeometry {
  const g = source.clone();
  if (!g.boundingBox) g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const height = Math.max(.001, max.y - min.y);
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), c = g.getAttribute('color');
  // Bake a small sky visibility field once. Taps just above the local
  // branch distinguish a sheltered joint from an exposed leaf tip.
  const width = 32;
  const cell = Math.max(max.x-min.x, max.z-min.z, .01) / (width-1);
  const radius = .5 * (width-1) * cell;
  const canopy = new Float32Array(width*width).fill(min.y);
  for (let i = 0; i < p.count; i++) {
    const col = Math.round((p.getX(i)-min.x)/cell), row = Math.round((p.getZ(i)-min.z)/cell);
    const at = row*width+col;
    canopy[at] = Math.max(canopy[at]!,p.getY(i));
  }
  // Small fir sprays and broad ginkgo fans should not project at the
  // same scale. Keep the same spacing at every camera distance.
  const frequency = id === 'tree-fir' ? 1.14 : id === 'tree-ginkgo' ? 1.22 :
    id === 'tree-mango' ? .91 : id === 'tree-peach' ? 1.17 : 1;
  // One projection family per model. This replaces a constant in the
  // lighting stream, so the corner-equivalence classes are unchanged.
  const family = id === 'tree-fir' || id === 'tree-welcoming-pine' ? 1
    : id === 'tree-ginkgo' ? -1
    : id === 'tree-mango' || id === 'tree-apple' || id === 'tree-plum' ? -2 : 0;
  const orchard = family === -2 || id === 'tree-avocado';
  const hasWarmBark = id === 'tree-mango' || id === 'tree-peach' || id === 'tree-flame' || id === 'tree-avocado';
  const clusters = id === 'tree-ginkgo' || id === 'tree-peach' ? new Uint32Array(p.count) : undefined;
  const stride = clusters ? 4 : 3;
  const lightField = new THREE.BufferAttribute(new Float32Array(p.count*stride),stride);
  const bend = new Float32Array(p.count);
  const light = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
  // Multiple triangles and smoothing islands use the same sky at a
  // point. Evaluate the 5x5 neighbourhood once per unique position.
  const points = new Map<string, { first: number; islands: THREE.Vector3[]; sky: number; cover: number }>();
  const joined: THREE.Vector3[] = [];
  const face = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const key = x + '/' + y + '/' + z;
    const t = (y - min.y) / height;
    // One bend per point, including the seam between adjacent parts.
    // A flexible crown and a rooted trunk. treeBounds derives its
    // conservative wind envelope from this same per-point amplitude.
    bend[i] = .092 * t * t;
    const r = c.getX(i), green = c.getY(i), b = c.getZ(i);
    const branch = hasWarmBark && r === barkR && green === barkG && b === barkB;
    const leaf = !branch && (green >= r || (green > b * 2.2 && green > r * .42));
    const blossom = r > green && b > green && r > b;
    const wood = !leaf && !blossom && (t < .39 || (r < .47 && r > green && green > b));
    const strength = leaf || blossom ? THREE.MathUtils.smoothstep(t, .13, .39) : 0;
    light.setXYZ(i,frequency,family,strength);
    let point = points.get(key);
    if (!point) {
      const col = Math.round((x-min.x)/cell), row = Math.round((z-min.z)/cell);
      let shadow = 0, overhead = 0;
      for (let k = Math.max(0,row-2); k<=Math.min(width-1,row+2); k++) {
        for (let j = Math.max(0,col-2); j<=Math.min(width-1,col+2); j++) {
          const dy = canopy[k*width+j]!-y;
          shadow += THREE.MathUtils.smoothstep(dy,.02,.39);
          // On overlapping orchard lobes the local test saturates at
          // the same brightness as a single shaded shell. Count the
          // taller boughs separately, using the very same height taps.
          if (orchard) overhead += THREE.MathUtils.smoothstep(dy,.11*height,.28*height);
        }
      }
      point = { first: i, islands: [], sky: 1-.54*Math.min(1,shadow/12), cover: Math.min(1,overhead/9) };
      points.set(key, point);
    }
    if (clusters) clusters[i] = point.first;
    let exposure = point.sky;
    if (orchard && green >= r && leaf) exposure *= 1-.48*point.cover;
    if (id === 'tree-fir' && leaf) {
      // The top cone (#689449) runs through nine exposed sprays
      // (#568548). Its long faces have no samples at that crossing,
      // so the vertex-only sky test lights the whole cone like the tip.
      // Shade the lower shell and let the outer sprays see the sky.
      if (green > .266) exposure *= .60+.40*THREE.MathUtils.smoothstep(t,.80,1);
      else if (green > .21) exposure += (1-exposure)*THREE.MathUtils.smoothstep(t,.75,.84);
    }
    lightField.setXYZ(i,exposure,Number(blossom),Number(wood));
    face.fromBufferAttribute(n, i);
    const match = point.islands.find(v => v.dot(face) > .55 * v.length());
    if (match) joined.push(match.add(face));
    else {
      const first = face.clone();
      joined.push(first);
      point.islands.push(first);
    }
  }
  // Blend only the orientation of the lighting projections. Depth rank,
  // shadow bias and picking all need the original normal on each facet.
  // Signed bytes suffice for axis weights, without a new varying.
  const axis = new THREE.BufferAttribute(new Int8Array(p.count*3),3,true);
  for (const { islands } of points.values()) for (const sum of islands) sum.normalize();
  for (let i = 0; i < p.count; i++) {
    face.copy(joined[i]!);
    axis.setXYZ(i, face.x, face.y, face.z);
    if (id === 'tree-ginkgo' && light.getZ(i) > 0) {
      // The lower fans extend just beyond the dome above them. Vertical
      // sky taps miss its obstruction of the upper hemisphere. The
      // projection axis keeps this extra shading continuous.
      const x = p.getX(i), z = p.getZ(i), t = (p.getY(i)-min.y)/height;
      const lip = THREE.MathUtils.smoothstep((x*x+z*z)/(radius*radius),.28,.79);
      const cover = 1-THREE.MathUtils.smoothstep(t,.59,.76);
      const shade = .68*lip*cover*THREE.MathUtils.smoothstep(axis.getY(i),.08,.71);
      lightField.setX(i,lightField.getX(i)*(1-shade));
    }
  }
  if (clusters) packClusters(g,clusters,light,lightField);
  g.setAttribute('aCrownAxis',axis);
  g.setAttribute('aFlex', new THREE.BufferAttribute(bend, 1));
  g.setAttribute('aLeafPaint', light);
  g.setAttribute('aTreeLight',lightField);
  indexCorners(g);
  return g;
}
