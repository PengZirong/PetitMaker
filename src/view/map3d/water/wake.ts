import type { BufferGeometry } from 'three';
import { TerrainType, type GridState } from '../../../core/model/types';
import { getCell } from '../../../core/model/grid-model';
import { terrainCellAt } from '../../../core/grid/grid-convert';
import { chunkKey } from '../../../core/grid/rect';
import { TERRAIN_GRID } from '../../../core/game/profile';
import { FALL_PROUD } from '../geometry/terrain/fall-profile';
import { cellSurfacePieces, pieceYAt, type SurfacePiece } from '../geometry/terrain/surface-pieces';
import { cellCornerWorld, waterSurfaceY } from '../geometry/coords';
import type { FallSheet } from '../geometry/terrain/terrain-water';

interface WakeTerrain {
  state: GridState;
  cuts: Map<number, SurfacePiece[]>;
}

interface Impact {
  x: number; z: number; level: number;
  dx: number; dz: number; recessed?: boolean;
}

export interface WakeBucket {
  pool?: BufferGeometry;
  impacts?: Impact[];
  hasWake?: boolean;
}

// The rolling foam tracks every quarter-column. The longer wave averages
// out the small folds. Retain only a centre per jet after remeshing.
export function impactCentres(sheets: readonly FallSheet[]): Impact[] {
  const centres: Impact[] = [];
  for (const { foot, out, landing, source } of sheets) {
    if (!foot?.length) continue;
    let x = 0, z = 0;
    for (const point of foot) { x += point[0]; z += point[1]; }
    x /= foot.length;
    z /= foot.length;
    // The lower pool extends under the recessed lip of an upper tile.
    const recessed = source !== undefined && source-FALL_PROUD-x*out[0]-z*out[1] > 1e-7;
    centres.push({ x, z, level: landing, dx: out[0], dz: out[1], recessed });
  }
  return centres;
}

// One cell of headroom behind the foot keeps the first interval signed
// across the recessed edge. Zero is still water, including the sea frame.
export const WAKE_RADIUS = 3.6;

// A cut can expose water beneath a dry island, or bank beneath water.
// Test each open interval between polygon crossings once, ignoring shared endpoints.
function wetCut(pieces: SurfacePiece[], jet: Impact, a: number, b: number, stops: number[]): boolean {
  const lo = stops[0]!, hi = stops[1]!;
  for (const { poly } of pieces) {
    for (let i = 0, j = poly.length-1; i < poly.length; j = i++) {
      const p = poly[j]!, q = poly[i]!;
      const dx = q[0]-p[0], dz = q[1]-p[1], det = a*dz-b*dx;
      if (Math.abs(det) < 1e-10) continue;
      const x = p[0]-jet.x, z = p[1]-jet.z;
      const t = (x*dz-z*dx)/det, s = (x*b-z*a)/det;
      if (t > lo && t < hi && s >= 0 && s <= 1) stops.push(t);
    }
  }
  stops.sort((u,v) => u-v);
  for (let i = 1; i < stops.length; i++) {
    if (stops[i]! - stops[i-1]! < 1e-7) continue;
    const t = .5*(stops[i]!+stops[i-1]!);
    if (Math.abs(pieceYAt(pieces,jet.x+a*t,jet.z+b*t)-jet.level) > .001) return false;
  }
  return true;
}

// Walk actual cell crossings. Equally spaced samples can skip a narrow
// diagonal bank. Only clipped cells need polygon work, cached per edit.
function clearPath({ state, cuts }: WakeTerrain, jet: Impact,
  a: number, b: number, forward: number): boolean {
  const { width, height } = state.template;
  const u = jet.x + width/2, v = jet.z + height/2;
  let lo = 0;
  const sx = Math.sign(a), sz = Math.sign(b);
  let { x, y } = terrainCellAt(u,v);
  let endX = a ? (x+.5*sx-u)/a : Infinity, endZ = b ? (y+.5*sz-v)/b : Infinity;
  while (lo < 1) {
    const hi = Math.min(1,endX,endZ);
    const belowLip = lo === 0 && jet.recessed && forward >= 0;
    if (hi-lo > 1e-7 && !belowLip) {
      const block = getCell(state.cells,x,y)?.terrain;
      if (block?.corners?.some(c => c !== 'square')) {
        const key = x+y*width;
        let pieces = cuts.get(key);
        if (!pieces) {
          const origin = cellCornerWorld(x,y,width,height,TERRAIN_GRID);
          pieces = cellSurfacePieces(state,x,y,origin.x,origin.z) ?? [];
          cuts.set(key,pieces);
        }
        if (!wetCut(pieces,jet,a,b,[lo,hi])) return false;
      } else if (block?.type !== TerrainType.Water || Math.abs(waterSurfaceY(block.elevation)-jet.level) > .001) {
        return false;
      }
    }
    if (hi === endX) { x += sx; endX += sx/a; }
    if (hi === endZ) { y += sz; endZ += sz/b; }
    lo = hi;
  }
  return true;
}

function distance(terrain: WakeTerrain, jets: Impact[], x: number, y: number, z: number): number {
  let nearest = WAKE_RADIUS;
  for (const jet of jets) {
    if (Math.abs(jet.level-y) > .001) continue;
    const a = x-jet.x, b = z-jet.z;
    const forward = a*jet.dx + b*jet.dz;
    if (forward < -1 || forward >= nearest) continue;
    const side = Math.max(0,Math.abs(a*jet.dz-b*jet.dx)-.38);
    if (side > WAKE_RADIUS) continue;
    const d = Math.sqrt(side*side + Math.max(0,forward)**2) + Math.min(0,forward)*Math.max(0,1-side);
    if (d >= nearest) continue;
    // Preserve signed contact on rear vertices at the lip of a recessed pool.
    if ((forward < 0 && side < .24) || clearPath(terrain,jet,a,b,forward)) nearest = d;
  }
  return nearest;
}

function neighbours(key: string, visit: (other: string) => void): void {
  const [x,y] = key.split(',').map(Number);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) visit(chunkKey(x!+i,y!+j));
}

/** A jet and its receivers may live on opposite sides of a bucket seam.
 * Refresh after all dirty meshes have been replaced, including removals.
 * No per-frame queries, changes to water positions or extra draw calls. */
export function updateWakes(state: GridState, chunks: ReadonlyMap<string, WakeBucket>, dirty?: ReadonlySet<string>): void {
  const receivers = new Set<string>();
  const terrain: WakeTerrain = { state, cuts: new Map() };
  if (dirty) {
    for (const key of dirty) neighbours(key, k => receivers.add(k));
  } else {
    for (const key of chunks.keys()) receivers.add(key);
  }
  for (const key of receivers) {
    const bucket = chunks.get(key);
    if (!bucket?.pool) continue;
    // Bin the nearest jets by four-cell squares. Every admissible
    // sample lies less than 3.6 + .38 cells away on either axis.
    const stride = Math.ceil(state.template.width/4)+4;
    const nearby = new Map<number, Impact[]>();
    neighbours(key, k => {
      const impacts = chunks.get(k)?.impacts;
      if (!impacts) return;
      for (const jet of impacts) {
        const mid = Math.floor(jet.x/4) + stride*Math.floor(jet.z/4);
        for (let i=-1;i<=1;i++) for (let j=-1;j<=1;j++) {
          const cell = mid+i+j*stride;
          const list = nearby.get(cell);
          if (list) list.push(jet);
          else nearby.set(cell,[jet]);
        }
      }
    });
    if (!nearby.size && !bucket.hasWake) continue;
    const p = bucket.pool.getAttribute('position'), wake = bucket.pool.getAttribute('aWake');
    const field = bucket.pool.getAttribute('aWaterField');
    let changed = false;
    bucket.hasWake = false;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const jets = nearby.get(Math.floor(x/4) + stride*Math.floor(z/4));
      const d = jets && field.getZ(i) < 1 ? distance(terrain,jets,x,p.getY(i),z) : WAKE_RADIUS;
      const value = (WAKE_RADIUS-d)/(WAKE_RADIUS+1);
      if (value > 0) bucket.hasWake = true;
      const old = wake.getX(i);
      wake.setX(i,value);
      if (wake.getX(i) !== old) changed = true;
    }
    if (changed) wake.needsUpdate = true;
  }
}
