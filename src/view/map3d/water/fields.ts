import * as THREE from 'three';
import { TerrainType, type GridState } from '../../../core/model/types';
import { getCell } from '../../../core/model/grid-model';
import { terrainCellAt } from '../../../core/grid/grid-convert';
import { DIR_OFFSETS } from '../../../core/grid/directions';
import { waterfallFacesAt } from '../../../core/domain/terrain/waterfall-geometry';
import { cellSurfacePieces, pieceYAt, type SurfacePiece } from '../geometry/terrain/surface-pieces';
import { TERRAIN_GRID } from '../../../core/game/profile';
import { cellCornerWorld, waterSurfaceY, WATER_RECESS, zoneSurface } from '../geometry/coords';
import { POOL_TURN } from '../geometry/terrain/rounded-cap';
import { FALL_PROUD, fallPulse } from '../geometry/terrain/fall-profile';
import type { FallSheet } from '../geometry/terrain/terrain-water';

/** Dry direction, fraction of open sea and relative depth. Sampling the same world vertex in
 *  adjoining buckets gives the same field, including across the offset terrain and zone grids.
 *  Opposing shore vectors cancel mid-channel, even for a single-cell stream. */
export function waterField(geometry: THREE.BufferGeometry, state?: GridState): void {
  const points = geometry.getAttribute('position');
  const field = new THREE.BufferAttribute(new Float32Array(points.count * 4), 4);
  // Signed normalized direction and a lip mask in six bytes per vertex.
  // Height limits exclude the lower pool in the same horizontal footprint.
  const flow = new THREE.BufferAttribute(new Int16Array(points.count * 3), 3, true);
  geometry.setAttribute('aWaterField', field);
  geometry.setAttribute('aFlow', flow);
  // Only interior HQ surfaces can receive a wake. Fill the distance
  // after neighbouring sheets have all supplied their landing points.
  if (state) geometry.setAttribute('aWake', new THREE.BufferAttribute(new Uint8Array(points.count),1,true));
  const cache = new Map<string, number>();
  const cuts = new Map<number, SurfacePiece[]>();
  const pours = new Map<number, ReturnType<typeof waterfallFacesAt>>();
  for (let i = 0; i < points.count; i++) {
    if (!state) { field.setXYZW(i, 0, 0, 1, 1); continue; } // outer sea strips
    const { width, height } = state.template;
    const u = points.getX(i) + width / 2, v = points.getZ(i) + height / 2;
    const level = points.getY(i);
    const key = u + ',' + v + ',' + level;
    const first = cache.get(key);
    if (first !== undefined) {
      field.copyAt(i, field, first);
      flow.copyAt(i, flow, first);
      continue;
    }
    cache.set(key, i);
    let sea = 0, wet = 0, bx = 0, bz = 0, fx = 0, fz = 0, lip = 0;
    for (const du of [-1, 1]) for (const dv of [-1, 1]) {
      const x = u + du * .002, y = v + dv * .002;
      const cell = getCell(state.cells, Math.floor(x), Math.floor(y));
      if (!cell || zoneSurface(cell.zone) === 'sea') { sea++; wet++; continue; }
      const t = terrainCellAt(x, y);
      const block = getCell(state.cells, t.x, t.y)?.terrain;
      const id = t.y * width + t.x;
      let submerged = block?.type === TerrainType.Water;
      if (block?.corners?.some(c => c !== 'square')) {
        let pieces = cuts.get(id);
        if (!pieces) {
          const origin = cellCornerWorld(t.x, t.y, width, height, TERRAIN_GRID);
          pieces = cellSurfacePieces(state, t.x, t.y, origin.x, origin.z) ?? [];
          cuts.set(id, pieces);
        }
        submerged = Math.abs(pieceYAt(pieces, x-width/2, y-height/2) - level) < .001;
      }
      if (!submerged) { bx += du; bz += dv; continue; }
      wet++;
      if (block?.type !== TerrainType.Water || block.elevation <= 0) continue;
      let faces = pours.get(id);
      if (!faces) { faces = waterfallFacesAt(state, t.x, t.y); pours.set(id, faces); }
      for (const face of faces) {
        const { dx, dy } = DIR_OFFSETS[face.flowDirection];
        fx += dx; fz += dy;
        // Terrain cell centres are integers. A pour begins half a cell
        // downstream, or a quarter cell for a recessed pool-to-pool lip.
        if (Math.abs(level-waterSurfaceY(block.elevation)) < .001 &&
          (u-t.x)*dx + (v-t.y)*dy >= .249) lip = 1;
      }
    }
    if (wet === 0 && level >= waterSurfaceY(1)) {
      // A convex roll places its intermediate waterline vertices inside
      // the original dry square. Use the arc normal and the same shallow
      // edge depth as its two tangents instead of a dark open-water fleck.
      const t = terrainCellAt(u,v);
      const x = u - t.x, z = v - t.y;
      const dx = Math.sign(x)*(.5-POOL_TURN)-x, dz = Math.sign(z)*(.5-POOL_TURN)-z;
      if (Math.abs(Math.hypot(dx,dz)-POOL_TURN) < 1e-4) {
        wet = 2;
        bx = 2*dx/POOL_TURN;
        bz = 2*dz/POOL_TURN;
      }
    }
    const strength = Math.max(1, Math.hypot(fx, fz));
    flow.setXYZ(i, fx / strength, fz / strength, lip);
    field.setXYZW(i, bx / 2, bz / 2, sea / Math.max(1, wet), wet / 4);
  }
}

/** A river mouth can share a batch with quiet water several cells inland.
 *  Prove zero marine weight across the entire field, including vertices
 *  outside today's draw range. The sea frame and falling jets use their
 *  own programs and never opt in. */
export function specializeFreshWater(mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>, enabled: () => boolean): void {
  const { geometry, material } = mesh;
  const field = geometry.getAttribute('aWaterField');
  if (!(field instanceof THREE.BufferAttribute) || field.itemSize !== 4 || field.normalized ||
      field.count !== geometry.getAttribute('position').count || !(field.array instanceof Float32Array)) return;
  for (let i = 0; i < field.count; i++) if (field.getZ(i) !== 0) return;

  // Keep one transparent material ID and its sorting, depth rank and
  // uniforms. Three includes the temporary define in the program key.
  // Remeshing an edited bucket repeats the proof on its new field.
  const { array, version } = field;
  const fresh = { HQ_FRESH_WATER: 1 };
  const before = mesh.onBeforeRender, after = mesh.onAfterRender;
  mesh.onBeforeRender = function (...args) {
    before.apply(this,args);
    if (!enabled() || !(args[2] instanceof THREE.PerspectiveCamera) ||
        args[3] !== geometry || args[4] !== material || material.defines !== undefined ||
        geometry.getAttribute('aWaterField') !== field || field.array !== array || field.version !== version) return;
    material.defines = fresh;
    material.needsUpdate = true;
  };
  mesh.onAfterRender = function (...args) {
    if (material.defines === fresh) {
      material.defines = undefined;
      material.needsUpdate = true;
    }
    after.apply(this,args);
  };
}

/** Actual lip and landing distances in world units, shared by every strip of the cascade. */
export function fallField(geometry: THREE.BufferGeometry, sheets: readonly FallSheet[]): void {
  const points = geometry.getAttribute('position');
  const field = new THREE.BufferAttribute(new Float32Array(points.count * 4), 4);
  const pulse = new THREE.BufferAttribute(new Float32Array(points.count * 4), 4);
  geometry.setAttribute('aPulse',pulse);
  // Retain the true landing field for geometry queries. One byte encodes
  // how far whitewater from a higher impact reaches into the lower jet.
  const spray = new THREE.BufferAttribute(new Uint8Array(points.count),1,true);
  geometry.setAttribute('aSprayRise',spray);
  for (const sheet of sheets) {
    const [dx,dz] = sheet.out;
    const origin = sheet.a[0]*dx + sheet.a[1]*dz;
    // A connector owns a small contiguous tail of the sheet. Zero
    // means a regular face. Values 1 to 2 walk from this jet to its peer.
    const left = sheet.foot?.[0] ?? sheet.a;
    const right = sheet.foot?.[sheet.foot.length-1] ?? sheet.b;
    const edgeL = left[0]*dz-left[1]*dx, edgeR = right[0]*dz-right[1]*dx;
    let panel = 0;
    for (let i = sheet.start; i < sheet.end; i++) {
      let lip = origin, landing = sheet.landing, cross = 0, lift = 0;
      const join = sheet.joins?.[panel];
      if (join && i >= join.start) {
        const weight = join.weights[i-join.start]!;
        cross = 1 + weight;
        lip += weight*(join.lip-origin);
        landing += weight*(join.landing-sheet.landing);
        // The same impact height on either side of the connecting panel.
        // A full tier of separation still reads as two distinct landings.
        const step = join.landing-sheet.landing;
        lift = Math.min(WATER_RECESS,Math.abs(step)) * (step > 0 ? 1-weight : weight);
        if (i+1 === join.start + join.weights.length) panel++;
      }
      const y = points.getY(i);
      // Distance past the actual edge distinguishes the horizontal
      // overhang from the upstream pool even though both have h = 0.
      const past = points.getX(i)*dx + points.getZ(i)*dz - lip + FALL_PROUD;
      const across = points.getX(i)*dz-points.getZ(i)*dx;
      const rim = Math.max(0,
        sheet.rims?.[0] ? 1-3.5*Math.abs(across-edgeL) : 0,
        sheet.rims?.[1] ? 1-3.5*Math.abs(across-edgeR) : 0);
      if (!cross && sheet.splashRise) {
        const [a,b] = sheet.splashRise;
        if (a) lift = Math.min(WATER_RECESS,a) * Math.max(0,1-2*Math.abs(across-edgeL));
        if (b) lift = Math.max(lift,Math.min(WATER_RECESS,b) * (1-2*Math.abs(across-edgeR)));
      }
      spray.setX(i, lift / WATER_RECESS);
      pulse.setXYZW(i,fallPulse(across,sheet.source ?? lip,sheet.top),past,cross,rim);
      field.setXYZW(i, y - landing, sheet.top - y, sheet.out[0], sheet.out[1]);
    }
  }
  geometry.setAttribute('aWaterField', field);
}
