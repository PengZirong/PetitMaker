import { hexToRgb01 } from '../../draw/palette';
import { SPAN_DECK_CLEARANCE } from '../coords';
import { quad } from '../mesh-emit';
import type { MeshData } from '../types';

type Point = [number, number, number];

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
  const course = (ends: number[], a: number, b: number, h: number, colours: string[]): void => {
    for (let i = 0; i < colours.length; i++) {
      const l = ends[i]!, r = ends[i+1]!;
      const top = ring(l+.017,r-.017,a+.017,b-.017,h);
      const rim = ring(l,r,a,b,h-.018);
      const base = ring(l,r,a,b,h-.206);
      const stone = hexToRgb01(colours[i]!);
      quad(mesh,top,stone);
      for (let j = 0; j < 4; j++) {
        const k = (j+1)%4;
        quad(mesh,[top[j]!,rim[j]!,rim[k]!,top[k]!],stone);
        // The two end faces and the front are visible. The rear is buried.
        if (j === 1 || (j === 0 && i === 0) || (j === 2 && i === colours.length-1)) {
          quad(mesh,[rim[j]!,base[j]!,base[k]!,rim[k]!],stone);
        }
      }
    }
  };
  course([-.993,-.36,.36,.993], .524,1.032,0,['#aaa7aa','#b5b1b1','#adaaad']);
  course([-.993,-.64,0,.64,.993], 1.013,1.244,-.183,['#b2aeb0','#aaa7aa','#b5b1b1','#adaaad']);
}
