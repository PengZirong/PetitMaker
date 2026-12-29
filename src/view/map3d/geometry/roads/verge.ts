import { hashInts01 } from '../../../../core/base/hash';
import type { Pt } from '../../../shared/terrain/quadrant-poly';
import type { MeshData } from '../types';
import { ROAD_DECAL_LIFT } from '../coords';

/** A few real tufts and chips in the outer part of straight dirt shoulders.
 * Work within the feather after landing cuts. Keep everything in its road
 * cell and out of painted cells. The soil shader handles the finer grit. */
export function vergeCluster(mesh: MeshData, a: Pt, b: Pt, y: number, printed: ReadonlySet<string>): void {
  const dx = b[0]-a[0], dz = b[1]-a[1];
  const length = Math.abs(dx)+Math.abs(dz);
  if ((dx && dz) || length < .27) return;
  const seed = hashInts01(Math.round(a[0]*64), Math.round(a[1]*64));
  if (seed < .47) return;
  const tx = Math.sign(dx), tz = Math.sign(dz);
  const chip = seed > .84;
  const reach = chip ? .19 : .085;
  const x = a[0] + dx*.5 - tz*reach, z = a[1] + dz*.5 + tx*reach;
  // Allow for a print crossing a cell boundary at half-grid placement.
  for (const u of [-.125,.125]) for (const v of [-.125,.125]) {
    if (printed.has(Math.floor(x+u)+','+Math.floor(z+v))) return;
  }
  const scale = .72 + .28 * hashInts01(Math.round(z*31), Math.round(x*31));
  for (let j = -1; j <= 1; j++) {
    const k = mesh.positions.length/3;
    const h = scale * (chip ? j ? .024 : .052 : j ? .083 + j*.019 : .143);
    const r = scale * (chip ? j ? .023 : .048 : .026);
    const lean = chip ? 0 : j*.049;
    const centre = j*(chip ? .084 : .041);
    const depth = chip ? j*.036 : .023*(1-j*j);
    const vertex = (u: number, d: number, height: number, brightness: number) => {
      mesh.positions.push(x + tx*(u+centre) - tz*(d+depth), y+height, z + tz*(u+centre) + tx*(d+depth));
      if (chip) mesh.colors.push(.72*brightness,.46*brightness,.23*brightness);
      else mesh.colors.push(.43*brightness,.63*brightness,.088*brightness);
    };
    vertex(-r,0,-ROAD_DECAL_LIFT,.38);
    vertex(0,r,-ROAD_DECAL_LIFT,.52);
    vertex(r,0,-ROAD_DECAL_LIFT,.45);
    vertex(0,-r,-ROAD_DECAL_LIFT,.36);
    vertex(lean,chip ? 0 : .038,h,.82+seed*.33);
    for (let i=0; i<4; i++) mesh.index.push(k+i,k+(i+1)%4,k+4);
  }
}
