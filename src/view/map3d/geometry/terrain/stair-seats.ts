import { rampOrientation, rampSpanHolds } from '../../../../core/domain/terrain/ramp-span';
import { bucketOf } from '../../../../core/grid/buckets';
import { chunkKey } from '../../../../core/grid/rect';
import { terrainRun } from '../../../../core/grid/footprint';
import { TerrainType, type GridState, type PlacedObject } from '../../../../core/model/types';
import { mapCenterOffset, layerToY } from '../coords';
import type { MeshData } from '../types';

interface Seat {
  axis: 0 | 2;
  sign: number;
  head: number;
  center: number;
  top: number;
  chunks: Set<string>;
}

/** A half-grid park flight overlaps the upper shelf by a full cell. At an
 * integer head the overlap is only half a cell and its first step clears it. */
function seatFor(state: GridState, stair: PlacedObject): Seat | undefined {
  if (stair.catalogId !== 'ramp-park-steps' || stair.width !== undefined || stair.spanLength !== undefined) return;
  const { spanAxis, highAtStart } = rampOrientation(stair.rotation);
  const vertical = spanAxis === 'y', across = vertical ? 'x' : 'y';
  const high = stair.position[spanAxis] + (highAtStart ? 0 : 3);
  if (high - Math.floor(high) !== .5 || !rampSpanHolds(state, stair, 2, 3, 1)) return;
  const row = high + (highAtStart ? .5 : -.5);
  const span = terrainRun(stair.position[across], 2, across);
  const chunks = new Set<string>();
  for (let p = span.lo; p <= span.hi; p++) {
    const x = vertical ? p : row, y = vertical ? row : p;
    const cell = state.cells[y]?.[x]?.terrain;
    if (cell?.type !== TerrainType.Mountain || cell.patchOnly || cell.corners?.some(c => c !== 'square')) return;
    const { cx, cy } = bucketOf(x,y);
    chunks.add(chunkKey(cx,cy));
  }
  const off = mapCenterOffset(state.template.width,state.template.height);
  return {
    axis: vertical ? 2 : 0, sign: highAtStart ? 1 : -1,
    head: high - (vertical ? off.z : off.x),
    center: stair.position[across] + 1 - (vertical ? off.x : off.z),
    top: layerToY(stair.elevation), chunks,
  };
}

// Split the original summit and roll in place. The park model's first stone
// spans .006–.524 from its high end. The next occupies .536–.994, width
// 1.986, with the backing .182 below the plateau. Recess just inside those
// edges. Keeping a continuous ground sheet closes the thin joints and both
// cheeks without synthetic stone, a hole through the cliff or a new draw.
function recess(mesh: MeshData, seat: Seat): void {
  const { axis, sign, head, center, top } = seat;
  const { positions, colors, uv, index } = mesh;
  const across = 2 - axis;
  const depth = (i: number) => (positions[i*3 + axis]! - head)*sign;
  const side = (i: number) => positions[i*3 + across]! - center;
  const height = (i: number) => positions[i*3+1]! - top;
  const planes = [
    (i: number) => depth(i)-.46, (i: number) => depth(i)-.52,
    (i: number) => side(i)+.993, (i: number) => side(i)+.98,
    (i: number) => side(i)-.98, (i: number) => side(i)-.993,
  ];
  function interpolate(a: number, b: number, t: number): number {
    const id = positions.length/3;
    const copy = (stream: number[], stride: number) => {
      for (let k=0; k<stride; k++) {
        const start = stream[a*stride+k]!;
        stream.push(start + t*(stream[b*stride+k]! - start));
      }
    };
    copy(positions,3);
    copy(colors,3);
    if (uv) copy(uv,2);
    return id;
  }
  // Both halves reuse their cut vertices and preserve winding. Defer the
  // displacement until all adjacent triangles have read their source data.
  const moved = new Set<number>();
  const out: number[] = [];
  function split(poly: number[], n: number): void {
    const plane = planes[n];
    if (!plane) {
      for (const i of poly) moved.add(i);
      for (let j=1; j+1<poly.length; j++) out.push(poly[0]!,poly[j]!,poly[j+1]!);
      return;
    }
    const lo: number[] = [], hi: number[] = [];
    let positive = false;
    for (let j=0; j<poly.length; j++) {
      const a = poly[j]!, b = poly[(j+1)%poly.length]!;
      const da = plane(a), db = plane(b);
      if (da > 1e-9) positive = true;
      if (da <= 1e-9) lo.push(a);
      if (da >= -1e-9) hi.push(a);
      if ((da > 1e-9 && db < -1e-9) || (da < -1e-9 && db > 1e-9)) {
        const point = interpolate(a,b,da/(da-db));
        lo.push(point); hi.push(point);
      }
    }
    if (lo.length >= 3) split(lo,n+1);
    if (positive && hi.length >= 3) split(hi,n+1);
  }
  for (let j=0; j<index.length; j+=3) {
    const a=index[j]!, b=index[j+1]!, c=index[j+2]!;
    if (Math.max(depth(a),depth(b),depth(c)) <= .46 || Math.min(depth(a),depth(b),depth(c)) > 1 ||
        Math.max(side(a),side(b),side(c)) <= -.993 || Math.min(side(a),side(b),side(c)) >= .993 ||
        Math.max(height(a),height(b),height(c)) <= -1 || Math.max(height(a),height(b),height(c)) > 0) {
      out.push(a,b,c);
    } else split([a,b,c],0);
  }
  for (const i of moved) {
    const amount = Math.max(0,Math.min(1,(depth(i)-.46)/.06,(.993-Math.abs(side(i)))/.013));
    const y = height(i);
    positions[3*i+1] = top + y - .215*amount*Math.max(0,1+y);
  }
  mesh.index = out;
}

/** Reevaluate support when the terrain changes, including changes to the
 * low landing in another bucket. Only the former and new heads need remeshing. */
export class StairSeats {
  private seats = new Map<string, Seat>();

  update(state: GridState, stairs: Iterable<PlacedObject>, hidden: ReadonlySet<number>, dirty: Set<string>): void {
    const next = new Map<string,Seat>();
    for (const stair of stairs) {
      if (hidden.has(stair.elevation)) continue;
      const seat = seatFor(state,stair);
      if (!seat) continue;
      const key = [seat.axis,seat.sign,seat.head,seat.center,seat.top].join('/');
      next.set(key,seat);
      if (!this.seats.has(key)) for (const chunk of seat.chunks) dirty.add(chunk);
    }
    for (const [key,seat] of this.seats) {
      if (!next.has(key)) for (const chunk of seat.chunks) dirty.add(chunk);
    }
    this.seats = next;
  }

  apply(mesh: MeshData, chunk: string): void {
    for (const seat of this.seats.values()) if (seat.chunks.has(chunk)) recess(mesh,seat);
  }
}
