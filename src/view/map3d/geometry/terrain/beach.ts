import { hashInts01 } from '../../../../core/base/hash';
import { SAND_ZONE, isSandZone } from '../../../../core/game/zones';
import { zoneColor } from '../../draw/palette';
import { GROUND_SLAB_Y, SEA_Y, zoneSurface } from '../coords';
import type { CellAt, Region } from './terrain-geometry';

// Extra support immediately under the crest keeps a grazing camera from
// seeing a hard silhouette at the first break of slope.
const stations = [0,.125,.25,.5,.75,.875,1] as const;

/** Match the first row of the slope exactly, even across a chunk
 * boundary. A single long edge meeting six smaller ones leaves specks
 * of the dark backing wall visible after subpixel rasterization. */
export function beachCrest(r: Region, at: CellAt): boolean {
  const { x, y, gx0, gz0 } = at;
  const sea = (dx: number, dy: number) => {
    const neighbor = r.state.cells[y+dy]?.[x+dx];
    return !!neighbor && zoneSurface(neighbor.zone) === 'sea';
  };
  const west = sea(-1,0), south = sea(0,1), east = sea(1,0), north = sea(0,-1);
  if (!(west || south || east || north)) return false;
  const mesh = r.ground, color = zoneColor(SAND_ZONE);
  const centre = mesh.positions.length / 3;
  mesh.positions.push(gx0+.5,GROUND_SLAB_Y,gz0+.5);
  mesh.colors.push(...color);
  // Walk once around the perimeter, sharing the corner with the next
  // edge. Inland edges keep the exact length of an ordinary slab.
  const edge = (u: number,v: number,du: number,dv: number,rolled: boolean) => {
    const n = rolled ? stations.length-1 : 1;
    for (let i=0;i<n;i++) {
      const t = stations[i]!;
      const k = mesh.positions.length / 3;
      mesh.positions.push(gx0+u+du*t,GROUND_SLAB_Y,gz0+v+dv*t);
      mesh.colors.push(...color);
      if (k > centre+1) mesh.index.push(centre,k-1,k);
    }
  };
  edge(0,0,0,1,west);
  edge(0,1,1,0,south);
  edge(1,1,0,-1,east);
  edge(1,0,-1,0,north);
  mesh.index.push(centre,mesh.positions.length/3-1,centre+1);
  return true;
}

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
  // channel between two beaches stays open. The nonuniform intervals
  // let the surface sweep continuously around convex and concave turns.
  const steps = stations.length-1, stride = steps + 1, bed = SEA_Y - .12;
  for (let j = 0; j <= steps; j++) for (let i = 0; i <= steps; i++) {
    const u = stations[i]!, v = stations[j]!;
    let d2 = 1, support = 0;
    for (let k = 0; k < sand.length; k += 2) {
      const dx = Math.max(0, Math.abs(u-sand[k]!)-.5);
      const dz = Math.max(0, Math.abs(v-sand[k+1]!)-.5);
      const square = dx*dx+dz*dz;
      d2 = Math.min(d2,square);
      // Weight both sides of an inlet, fading a neighbour to zero before
      // it leaves the 3x3 stencil. This also rounds the end of a headland.
      const weight = Math.max(0,1-square/.64);
      support += weight*weight;
    }
    const px = gx0+u, pz = gz0+v;
    const distance = Math.sqrt(d2);
    const ripple = .053*Math.sin(px*1.23+pz*.92) + .038*Math.cos(pz*2.76-px*2.13)
      + .026*Math.sin(px*5.62-pz*4.51);
    // A steep Hermite midpoint hides the sea-plane crossing from an
    // inland orbit. Limit the grade on the visible half and let the
    // buried half taper away. Diagonal corners use the same distance.
    const toe = SEA_Y - Math.max(.009,Math.min(.031,.027-.08*ripple-.009*support));
    const above = Math.min(1,2*distance);
    const below = Math.max(0,2*distance-1);
    const shelf = above*(.84+.16*above);
    const h = distance <= .5 ? GROUND_SLAB_Y + (toe-GROUND_SLAB_Y)*shelf
      : toe + (bed-toe)*below*(2-below);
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

  // Only coves and isolated sand tips get small, half-immersed stones.
  // Opposing sides of a one-cell channel never get extra caps.
  const sandy = (dx: number, dy: number) => isSandZone(r.state.cells[y+dy]?.[x+dx]?.zone);
  const sx = Number(sandy(1,0))-Number(sandy(-1,0));
  const sz = Number(sandy(0,1))-Number(sandy(0,-1));
  const tip = sand.length === 2 && (sx !== 0 || sz !== 0);
  if (!tip && (!sx || !sz)) return;
  const seed = hashInts01(x,y,19);
  const cobble = (u: number,v: number,radius: number,along = 0) => {
    const cx = gx0+.5+sx*(.5-u)-sz*along, cz = gz0+.5+sz*(.5-v)+sx*along;
    const k = mesh.positions.length/3;
    const vertex = (dx: number,h: number,dz: number,tint: number) => {
      mesh.positions.push(cx+dx*radius,h,cz+dz*radius);
      mesh.colors.push(tint*.91,tint*.89,tint*.94);
    };
    vertex(.13, SEA_Y+radius*1.75, -.12, .37+.12*seed);
    for (let i=0;i<7;i++) {
      const theta = i*2*Math.PI/7+seed*3;
      const dx = Math.cos(theta), dz = .82*Math.sin(theta);
      vertex(dx*.69, SEA_Y+radius*(1.36+.21*dx), dz*.69, .26+.09*seed);
      vertex(dx, SEA_Y-.03, dz, .115);
      const a = k+1+i*2, b = k+1+((i+1)%7)*2;
      mesh.index.push(k,b,a,a,b,b+1,a,b+1,a+1);
    }
  };
  if (tip) {
    // Stay entirely within the outer sea cell, short of its centre.
    const lateral = .32*seed-.16;
    cobble(.297,.297,.145+.015*seed,lateral);
    cobble(.354,.354,.103,lateral+(seed>.5?-.212:.212));
    return;
  }
  cobble(.32,.31,.124+.051*seed);
  if (seed>.35) cobble(.27,.49,.091);
}
