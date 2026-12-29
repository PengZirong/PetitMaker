import type { GridState, PlacedObject } from '../../../../core/model/types';
import { doorOf, objectElevation, objectRect } from '../../../../state/objects/object-geometry';
import { rampOrientation, rampSpanHolds } from '../../../../core/domain/terrain/ramp-span';
import { ROAD_FEATHER } from '../../../shared/road/shape';
import type { Pt } from '../../../shared/terrain/quadrant-poly';
import { emptyMesh } from '../mesh-emit';
import { pushStepCap } from './step-cap';
import { ROAD_DECAL_LIFT, surfaceY } from '../coords';

function deck(obj: PlacedObject): boolean {
  return obj.catalogId === 'bridge-plank' || obj.catalogId === 'bridge-light-wood';
}

export function hasLanding(obj: PlacedObject): boolean {
  return obj.catalogId === 'ramp-park-steps' || obj.catalogId === 'building-myhouse' || deck(obj);
}

interface Landing { axis: 0 | 1; plane: number; lo: number; hi: number; extension?: number; cap?: boolean }

/** Roads keep their original outline. Interrupt the inward fade only at the physical
 * tread of a same-level entrance, easing back to grass either side of the jambs. */
export class RoadLandings {
  readonly caps = emptyMesh();
  private levels = new Map<number, Landing[]>();

  constructor(state: GridState, origin: { x: number; z: number }) {
    for (const obj of state.objects.values()) {
      if (!hasLanding(obj)) continue;
      const y = surfaceY(objectElevation(state, obj)) + ROAD_DECAL_LIFT;
      const list = this.levels.get(y) ?? [];
      this.levels.set(y, list);
      const r = objectRect(obj);
      const x = r.x + origin.x, z = r.y + origin.z;
      if (obj.catalogId === 'ramp-park-steps') {
        // Roads end on integer grid lines. Park steps may begin half a
        // cell farther along at the high end of a two-level crossing.
        const { spanAxis, highAtStart } = rampOrientation(obj.rotation);
        const vertical = spanAxis === 'y';
        const start = vertical ? r.y : r.x;
        const high = start + (highAtStart ? 0 : vertical ? r.h : r.w);
        const edge = highAtStart ? Math.floor(high) : Math.ceil(high);
        const lo = vertical ? x : z;
        list.push({ axis: vertical ? 1 : 0, plane: edge + (vertical ? origin.z : origin.x),
          lo, hi: lo + (vertical ? r.w : r.h), extension: high - edge,
          cap: Math.abs(high - edge) === .5 && rampSpanHolds(state, obj, 2, 3, 1) });
      } else if (deck(obj)) {
        // The first and last Lightwood boards stop .002 spans short
        // of the footprint. Tuck a sliver of paving under both boards.
        const tuck = obj.catalogId === 'bridge-light-wood' ? .002 * Math.max(r.w, r.h) + .01 : 0;
        for (const end of [0, 1]) {
          const extension = end ? -tuck : tuck;
          list.push(r.w > r.h
            ? { axis: 0, plane: x + end * r.w, lo: z, hi: z + r.h, extension }
            : { axis: 1, plane: z + end * r.h, lo: x, hi: x + r.w, extension });
        }
      } else {
        const { facing } = doorOf(r, obj.rotation);
        const centre = facing.x ? z + r.h / 2 : x + r.w / 2;
        const plane = facing.x ? x + (facing.x > 0 ? r.w : 0) : z + (facing.y > 0 ? r.h : 0);
        list.push({ axis: facing.x ? 0 : 1, plane, lo: centre - 1.47, hi: centre + 1.47 });
      }
    }
  }

  /** Extend only a flat, facing stretch of
   * pavement. The feather is already split at the two jambs. */
  tread(a: Pt, b: Pt, inset: Pt, y: number): Pt[] | undefined {
    for (const landing of this.levels.get(y) ?? []) {
      const { axis, plane, lo, hi, extension } = landing;
      if (!extension || a[axis] !== plane || b[axis] !== plane || (inset[axis]-plane)*extension >= 0) continue;
      const u = a[1-axis]!, v = b[1-axis]!;
      if (Math.min(u,v) < lo || Math.max(u,v) > hi || Math.abs(u-v) < 1e-6) continue;
      // A split feather or two adjoining road tiles still touch just one flight.
      if (landing.cap) {
        const mid = (lo + hi) / 2, head = plane + extension, top = y - ROAD_DECAL_LIFT;
        pushStepCap(this.caps, axis ? [mid,top,head] : [head,top,mid], axis, Math.sign(extension));
        landing.cap = false;
      }
      const lifted = (p: Pt): Pt => {
        let along = p[1-axis]!;
        // A rounded road ends one corner radius short of the jamb on
        // either side. Fan the half-cell extension out to the full tread,
        // leaving the original outline and narrower partial paths intact.
        if (Math.abs(extension) === .5 && Math.abs(u-v) >= (hi-lo)*.5-ROAD_FEATHER) {
          if (Math.abs(along-lo-ROAD_FEATHER) < 1e-6) along = lo;
          if (Math.abs(hi-along-ROAD_FEATHER) < 1e-6) along = hi;
        }
        return axis === 0 ? [plane+extension,along] : [along,plane+extension];
      };
      return [b,a,lifted(a),lifted(b)];
    }
    return undefined;
  }

  coverage(p: Pt, y: number): number {
    let alpha = 0;
    for (const { axis, plane, lo, hi } of this.levels.get(y) ?? []) {
      const along = p[1 - axis]!;
      const d = Math.max(Math.abs(p[axis] - plane), lo - along, along - hi);
      alpha = Math.max(alpha, Math.min(1, (.125 - d) / .09));
    }
    return alpha;
  }

  /** A straight run can span many cells. Insert stops at the threshold and its
   * falloff so no bright wedge is interpolated along the rest of the street. */
  stops(a: Pt, b: Pt, y: number): number[] {
    const cuts = new Set<number>();
    for (const { axis, plane, lo, hi } of this.levels.get(y) ?? []) {
      if (Math.abs(a[axis] - plane) > 1e-6 || Math.abs(b[axis] - plane) > 1e-6) continue;
      const u = a[1 - axis]!, length = b[1 - axis]! - u;
      if (!length) continue;
      for (const x of [lo - .125, lo, hi, hi + .125]) {
        const t = (x - u) / length;
        if (t > 1e-6 && t < 1 - 1e-6) cuts.add(t);
      }
    }
    return [...cuts].sort((l, r) => l - r);
  }
}
