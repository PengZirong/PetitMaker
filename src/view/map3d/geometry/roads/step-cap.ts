import { hexToRgb01 } from '../../draw/palette';
import { SPAN_DECK_CLEARANCE } from '../coords';
import { quad } from '../mesh-emit';
import type { MeshData } from '../types';

type Point = [number, number, number];

const mortar = hexToRgb01('#756f70');
const lip = hexToRgb01('#969294');
const riser = hexToRgb01('#666166');
const joint = .011;

/** On a half-grid ramp the high terrain extends a full cell into the model.
 * Its first tread covers .53 cells, the second is buried. Cap the remaining
 * turf and continue the second riser just in front of the rounded cliff.
 * Local +Z points down the flight, local +X across. */
export function pushStepCap(mesh: MeshData, head: Point, axis: 0 | 1, sign: number): void {
  const [x, y, z] = head;
  const at = (u: number, v: number, d: number): Point => axis === 1
    ? [x + sign*u, y + SPAN_DECK_CLEARANCE + v, z + sign*d]
    : [x + sign*d, y + SPAN_DECK_CLEARANCE + v, z - sign*u];
  const ring = (l: number, r: number, a: number, b: number, h: number): [Point, Point, Point, Point] =>
    [at(l,h,a), at(l,h,b), at(r,h,b), at(r,h,a)];
  // The approach decal tucks over this bed. Continue it below the stock
  // tread to fill the gaps between its stones without covering their tops.
  quad(mesh, ring(-.98,.98,-.085,.524,-.018), mortar);

  const course = (ends: number[], a: number, b: number, h: number, colours: string[]): void => {
    for (let i = 0; i < colours.length; i++) {
      const l = ends[i]! + (i ? joint : 0);
      const r = ends[i+1]! - (i + 1 < colours.length ? joint : 0);
      const top = ring(l+.016,r-.016,a+.016,b-.016,h);
      const rim = ring(l,r,a,b,h-.018);
      const base = ring(l,r,a,b,h-.206);
      const stone = hexToRgb01(colours[i]!);
      quad(mesh,top,stone);
      // Recess mortar across the tread and down the face. Adjacent stones
      // share the strip's edges, so no coplanar overlays fight at distance.
      if (i) {
        const previous = ends[i]! - joint;
        const seam = ring(previous,l,a,b,h-.018);
        quad(mesh,seam,mortar);
        quad(mesh,[seam[1],at(previous,h-.206,b),base[1],rim[1]],riser);
      }
      for (let j = 0; j < 4; j++) {
        const k = (j+1)%4;
        quad(mesh,[top[j]!,rim[j]!,rim[k]!,top[k]!],j === 1 ? stone : lip);
        if (j === 1) {
          // The stock steps have a narrow nose above a darker recessed face.
          const left = at(l,h-.057,b), right = at(r,h-.057,b);
          quad(mesh,[rim[j]!,left,right,rim[k]!],lip);
          quad(mesh,[left,base[j]!,base[k]!,right],riser);
        } else if ((j === 0 && i === 0) || (j === 2 && i === colours.length-1)) {
          quad(mesh,[rim[j]!,base[j]!,base[k]!,rim[k]!],mortar);
        }
      }
    }
  };
  course([-.993,-.36,.36,.993], .524,1.032,0,['#a7a4a7','#b5b1b1','#aaa7a9']);
  course([-.993,-.64,0,.64,.993], 1.013,1.244,-.183,['#b2aeb0','#a7a4a7','#b5b1b1','#adaaad']);
}
