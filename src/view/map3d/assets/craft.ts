import * as THREE from 'three';
import { mossyRock } from './moss';
import { pier } from './pier';
import { patioUmbrella, lounger } from './parasol';
import { benchSlats, cottageRoof, cottageTrim, lampTrim, plankBridge } from './joinery';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { ModelPart } from '../../../config/catalog/model-spec';
import { getCatalogItem } from '../../../state/catalog/catalog';
import { buildModel } from '../models/build-model';
import { getSpec } from '../models/registry';
import { ensureFadeRadius } from '../draw/proximity-fade';

export function structuralGroup(key: string): boolean {
  return /^(d:|m:(building-|bridge-|ramp-|facility-|furniture-|outdoor-|decoration-.*(?:lamp|fence|bench|rock|umbrella)))/.test(key);
}

/** A bevel in authored units. The original calibration bounds continue to own the placement. */
function bevel(part: ModelPart): ModelPart {
  const [w, h, d] = part.size;
  if (part.shape !== 'box' || part.rotX || part.rotZ || Math.min(w, h, d) < 0.065) return part;
  const r = Math.min(0.045, Math.min(w, h, d) * 0.21);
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
  for (const p of parts) {
    if (p.color === '#525458') p.color = '#488ca7';
    if (p.color === '#457768') p.color = '#315d54';
    if (p.color === '#c7b0a2') p.color = '#f6d5aa';
    if (p.color === '#d3c0ac') p.color = '#f5debc';
    if (p.color === '#c4ad9c') p.color = '#a86842';
  }
}

/** Detail variants are exclusive to the scene. No writes to the catalog sidecars. */
export function detailedModel(key: string): THREE.BufferGeometry | null {
  if (!/^m:(building-|bridge-|ramp-|facility-|decoration-.*lamp|decoration-stone-garden-mossy-rock$|decoration-green-street-patio-umbrella$|furniture-sunflower-lounger$|furniture-park-bench)/.test(key) || key.includes('|')) return null;
  const [, id, tier] = key.split(':');
  const spec = getSpec(id!);
  if (!spec) return null;
  const source = id === 'decoration-stone-garden-mossy-rock' ? mossyRock()
    : id === 'building-myhouse' ? cottageRoof(spec.parts) : spec.parts;
  const parts = source.map(part => {
    // The station has long flush deck markings. Avoid generating rounded
    // geometry for each stripe and for the slabs replaced by the pier.
    if (id === 'facility-station') return { ...part };
    if (part.shape === 'cylinder' && id !== 'decoration-laneway-streetlamp') return { ...part, seg: Math.max(12, part.seg ?? 8) };
    return { ...bevel(part) };
  });
  if (id === 'furniture-sunflower-lounger') lounger(parts);
  if (id === 'facility-station') pier(parts);
  if (id === 'building-myhouse') {
    house(parts);
    cottageTrim(parts);
  }
  if (id === 'decoration-laneway-streetlamp') lampTrim(parts);
  if (id === 'bridge-plank') plankBridge(parts);
  if (id === 'decoration-green-street-patio-umbrella') patioUmbrella(parts);
  if (id === 'furniture-park-bench') {
    benchSlats(parts);
    for (const x of [-0.55, 0.55]) for (const z of [-0.269, -0.13, 0.004, 0.138, 0.277]) {
      parts.push({ shape: 'cylinder', pos: [x, 0.599, z], size: [0.031, 0.008, 0.031], color: '#815b34', seg: 6 });
    }
  }
  const geo = buildModel({ ...spec, parts }, getCatalogItem(id!), 'full', Number(tier ?? 1), spec);
  ensureFadeRadius(geo);
  return geo;
}
