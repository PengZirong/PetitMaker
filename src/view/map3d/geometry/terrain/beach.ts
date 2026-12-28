import { SAND_ZONE, isSandZone } from '../../../../core/game/zones';
import { zoneColor } from '../../draw/palette';
import { GROUND_SLAB_Y, SEA_Y } from '../coords';
import type { CellAt, Region } from './terrain-geometry';

/** Roll the beach into an adjacent sea cell. Evaluate the distance to the
 * actual sand rectangles, including diagonal neighbours at the end of a spit.
 * The original wall remains closed and neither the slab nor water is carved. */
export function beachSlope(r: Region, at: CellAt): void {
  const { x, y, gx0, gz0 } = at;
  const sand: number[] = [];
  for (let dy = -1; dy <= 1; dy++) {
    const row = r.state.cells[y+dy];
    for (let dx = -1; dx <= 1; dx++) {
      if (isSandZone(row?.[x+dx]?.zone)) sand.push(dx+.5,dy+.5);
    }
  }
  if (!sand.length) return;
  const mesh = r.ground;
  const color = zoneColor(SAND_ZONE);
  const start = mesh.positions.length / 3;
  // Stop below the water before the cell centre, so even a one-cell
  // channel between two beaches stays open. Four intervals on each axis
  // let the surface sweep continuously around convex and concave turns.
  const steps = 4, stride = steps + 1, bed = SEA_Y - .12;
  for (let j = 0; j <= steps; j++) for (let i = 0; i <= steps; i++) {
    const u = i/steps, v = j/steps;
    let d2 = 1;
    for (let k = 0; k < sand.length; k += 2) {
      const dx = Math.max(0, Math.abs(u-sand[k]!)-.5);
      const dz = Math.max(0, Math.abs(v-sand[k+1]!)-.5);
      d2 = Math.min(d2,dx*dx+dz*dz);
    }
    const px = gx0+u, pz = gz0+v;
    const reach = .606 + .054*Math.sin(px*1.23+pz*.92) + .032*Math.cos(pz*2.76-px*2.13);
    const q = Math.min(1,Math.sqrt(d2)/reach);
    const h = GROUND_SLAB_Y + (bed-GROUND_SLAB_Y)*q*(1.23-.23*q);
    mesh.positions.push(px,h,pz);
    mesh.colors.push(...color);
  }
  for (let j = 0; j < steps; j++) for (let i = 0; i < steps; i++) {
    const a = start+j*stride+i, b = a+1, c = b+stride, d = a+stride;
    const height = (n: number) => mesh.positions[n*3+1]!;
    if (Math.max(height(a),height(b),height(c),height(d)) <= bed+1e-6) continue;
    // Span the gentler diagonal near a corner, instead of biasing every
    // inlet towards the same axis.
    if (Math.abs(height(a)-height(c)) < Math.abs(height(b)-height(d))) mesh.index.push(a,d,c,a,c,b);
    else mesh.index.push(a,d,b,d,c,b);
  }
}
