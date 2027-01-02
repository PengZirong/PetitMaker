import { coastJoinery } from './coast-detail';
import { smoothProduce } from './market';
import { DAISY_STAND, daisyStand } from './daisy-stand';
import * as THREE from 'three';
import { DAISIES, STAKES, TEA_TABLE, benchEdges, basketFlowers, daisyBox, gardenCraft, gardenTable, stakeCaps } from './garden-craft';
import { campCraft, dressOuting, outingCraft } from './outings';
import { PAVILION, cabin, cabinGlass, cabinShade, pavilion } from './district';
import { PLANTER, planter, glazePlanter } from './sprouting-pot';
import { LAYER_HEIGHT } from '../geometry/coords';
import { leafShingles } from './district-roofs';
import { lampTrim } from './cast-lamp';
import { mossyRock } from './moss';
import { pier } from './pier';
import { patioUmbrella, lounger } from './parasol';
import { markBoxFade } from '../draw/solid-range';
import { benchSlats, bridgeSurface, cottageRoof, cottageTrim, plankBridge } from './joinery';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { ModelPart } from '../../../config/catalog/model-spec';
import { getCatalogItem } from '../../../state/catalog/catalog';
import { buildModel } from '../models/build-model';
import { getSpec } from '../models/registry';
import { ensureFadeRadius } from '../draw/proximity-fade';

export function structuralGroup(key: string): boolean {
  return campCraft(key) || key === 'm:' + DAISIES || key === 'm:' + PAVILION || key === 'm:' + PLANTER || /^(d:|m:(building-|bridge-|ramp-|facility-|furniture-|outdoor-|decoration-.*(?:lamp|fence|bench|rock|umbrella)))/.test(key);
}

/** Single-plane chamfer for the villa's repeated stones and mouldings.
 * Three vertices at each corner give six faces, twelve bevels and eight
 * corner facets (44 triangles, down from 108 on the rounded primitive). */
function dressedBlock(part: ModelPart, radius: number): ModelPart {
  const mesh: NonNullable<ModelPart['mesh']> = { vertices: [], triangles: [] };
  const { vertices, triangles } = mesh;
  const quad = (a: number, b: number, c: number, d: number) => triangles.push([a,b,c], [a,c,d]);
  for (let corner = 0; corner < 8; corner++) {
    for (let axis = 0; axis < 3; axis++) {
      const coord = (k: number) => (corner & (1 << k) ? 1 : -1) * (.5 - (axis === k ? 0 : radius / part.size[k]!));
      vertices.push([coord(0), coord(1) + .5, coord(2)]);
      if (corner & (1 << axis)) continue;
      const next = 3 * (corner + (1 << axis));
      const b = (axis + 1) % 3, c = (axis + 2) % 3;
      quad(3 * corner + b, 3 * corner + c, next + c, next + b);
    }
    triangles.push([3 * corner, 3 * corner + 1, 3 * corner + 2]);
  }
  for (let axis = 0; axis < 3; axis++) {
    const u = 3 * (1 << ((axis + 1) % 3)), v = 3 * (1 << ((axis + 2) % 3));
    for (const i of [axis, axis + 3 * (1 << axis)]) quad(i, i + u, i + u + v, i + v);
  }
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (const face of triangles) {
    a.fromArray(vertices[face[0]]!);
    b.fromArray(vertices[face[1]]!).sub(a);
    c.fromArray(vertices[face[2]]!).sub(a);
    a.y -= .5;
    if (b.cross(c).dot(a) < 0) face.reverse();
  }
  return { ...part, shape: 'mesh', mesh };
}

/** A bevel in authored units. The original calibration bounds continue to own the placement. */
function bevel(part: ModelPart, dressed: boolean): ModelPart {
  const [w, h, d] = part.size;
  if (part.shape !== 'box' || part.rotX || part.rotZ || Math.min(w, h, d) < 0.065) return part;
  const r = Math.min(0.045, Math.min(w, h, d) * 0.21);
  if (dressed) return dressedBlock(part, r);
  const shape = new RoundedBoxGeometry(w, h, d, 1, r);
  const p = shape.getAttribute('position');
  const mesh: NonNullable<ModelPart['mesh']> = { vertices: [], triangles: [] };
  for (let i = 0; i < p.count; i++) {
    mesh.vertices.push([p.getX(i) / w, p.getY(i) / h + 0.5, p.getZ(i) / d]);
    if (i % 3 === 2) mesh.triangles.push([i - 2, i - 1, i]);
  }
  shape.dispose();
  return { ...part, shape: 'mesh', mesh };
}

function house(parts: ModelPart[]): void {
  // A pair of inset mullions and a projecting sill on each front window.
  for (const x of [-1.985, 1.985]) {
    parts.push(
      { shape: 'box', pos: [x, 1.37, -1.227], size: [0.036, 0.61, 0.03], color: '#fff1cc' },
      { shape: 'box', pos: [x, 1.64, -1.227], size: [0.56, 0.038, 0.03], color: '#fff1cc' },
      { shape: 'box', pos: [x, 1.31, -1.206], size: [0.74, 0.07, 0.22], color: '#936643' });
  }
  for (const sign of [-1, 1]) {
    // Sunlit lip and deeper fascia on the exposed eaves.
    parts.push({ shape: 'box', pos: [sign * 1.565, 1.93, 0.5], size: [0.125, 0.122, 3.94], color: '#28564e' },
      { shape: 'box', pos: [sign * 1.58, 2.048, 0.5], size: [0.124, 0.057, 3.96], color: '#78b9a1' });
  }
}

// These studies replace a catalog silhouette or a painted assembly. Match
// by catalog ID, including tiered keys, before building any trial geometry.
export function remodelOnly(key: string): boolean {
  if (!key.startsWith('m:')) return false;
  const id = key.split(/[:|]/,2)[1];
  return id === 'decoration-stone-garden-mossy-rock' || id === 'facility-station' ||
    id === PLANTER || id === PAVILION;
}

/** Detail variants are exclusive to the scene. No writes to the catalog sidecars. */
export function detailedModel(key: string, compact = false, remodel = false): THREE.BufferGeometry | null {
  if (!remodel && remodelOnly(key)) return null;
  const outing = outingCraft(key);
  const small = outing || gardenCraft(key);
  if (!small && key !== 'm:' + PAVILION && key !== 'm:' + PLANTER && (!/^m:(building-|bridge-|ramp-|facility-|decoration-.*lamp|decoration-stone-garden-mossy-rock$|decoration-green-street-patio-umbrella$|furniture-sunflower-lounger$|furniture-park-bench)/.test(key) || key.includes('|'))) return null;
  const [, id, tier] = (key===STAKES ? key.split('|')[0]! : key).split(':');
  const spec = getSpec(id!);
  if (!spec) return null;
  const source = id === 'decoration-stone-garden-mossy-rock' ? mossyRock()
    : id === DAISY_STAND ? daisyStand(spec.parts)
    : id === PLANTER ? planter(spec.parts)
    : id === 'building-myhouse' ? cottageRoof(spec.parts) : spec.parts;
  const isCabin = id!.startsWith('building-') && id!.endsWith('-cabin');
  const clone = source.map(part => {
    // The station has long flush deck markings. Avoid generating rounded
    // geometry for each stripe and for the slabs replaced by the pier.
    if (small || isCabin || id === PAVILION || id === PLANTER || id === 'facility-station' || id === 'furniture-park-bench') return { ...part };
    if (part.shape === 'cylinder' && id !== 'decoration-laneway-streetlamp') return { ...part, seg: Math.max(12, part.seg ?? 8) };
    return { ...bevel(part, id === 'building-myhouse') };
  });
  const parts = outing ? dressOuting(key,clone,remodel) : clone;
  if (isCabin) {
    cabin(parts);
    for (let i=0; i<parts.length; i++) parts[i] = bevel(parts[i]!, true);
  }
  if (id===DAISIES) daisyBox(parts);
  if (id===TEA_TABLE) gardenTable(parts);
  if (key===STAKES) stakeCaps(parts);
  if (id === PAVILION) pavilion(parts);
  if (id === 'furniture-sunflower-lounger') lounger(parts);
  if (id === 'facility-station') pier(parts);
  if (id === 'building-myhouse') {
    house(parts);
    cottageTrim(parts);
  }
  if (id === 'decoration-laneway-streetlamp') lampTrim(parts);
  if (id === 'bridge-plank') plankBridge(parts);
  if (id === 'decoration-green-street-patio-umbrella') patioUmbrella(parts);
  if (id === 'furniture-park-bench') benchSlats(parts);
  if (compact) coastJoinery(id!, parts);
  const basket = id===DAISIES ? basketFlowers(parts) : undefined;
  const glass = isCabin ? cabinGlass(parts) : undefined;
  const shingles = isCabin && spec.heightInLayers ? leafShingles(parts, spec.heightInLayers*LAYER_HEIGHT) : undefined;
  const geo = buildModel({ ...spec, parts }, getCatalogItem(id!), 'full', Number(tier ?? 1), spec);
  basket?.(geo);
  glass?.(geo);
  shingles?.(geo);
  if (isCabin) {
    geo.userData.cabinLanding = true;
    cabinShade(geo);
  }
  if (id==='furniture-park-bench') benchEdges(geo);
  if (id === PLANTER) glazePlanter(geo);
  if (remodel && id === 'furniture-food-stall') smoothProduce(geo,parts);
  ensureFadeRadius(geo);
  if (bridgeSurface(key)) markBoxFade(geo);
  return geo;
}
