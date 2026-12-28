import { getCell } from '../../../../core/model/grid-model';
import { TerrainType } from '../../../../core/model/types';
import { terrainCellAt } from '../../../../core/grid/grid-convert';
import { GROUND_SLAB_Y, zoneSurface } from '../coords';
import type { Region } from './terrain-geometry';

/** Sample either side of a shared vertex. Read the map, including the other side of a bucket
 *  boundary, so a newly rebuilt bank shades exactly as the adjacent unchanged one. */
function bankAtVertex(r: Region, x: number, z: number): number {
  const { width, height } = r.state.template;
  const u = x + width / 2, v = z + height / 2;
  const d = 0.001;
  for (let du = -d; du <= d; du += 2 * d) {
    for (let dv = -d; dv <= d; dv += 2 * d) {
      const cell = getCell(r.state.cells, Math.floor(u + du), Math.floor(v + dv));
      if (cell && zoneSurface(cell.zone) === 'sea') return 1;
      const t = terrainCellAt(u + du, v + dv);
      const block = getCell(r.state.cells, t.x, t.y)?.terrain;
      if (block && (block.type === TerrainType.Water || block.corners) && r.riverbed.submergedAt(x + du, z + dv)) return 1;
    }
  }
  return 0;
}

/** The opaque land has no texture UVs. Its preview UV carries the cliff's actual summit and
 *  the interpolated wet-bank weight, so grass grows only along the top of a multi-tier cliff. */
export function bankField(r: Region): void {
  const { positions } = r.ground;
  const uv: number[] = [];
  const cache = new Map<string, number>();
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i]!, z = positions[i + 2]!;
    const key = x + ',' + z;
    let wet = cache.get(key);
    if (wet === undefined) {
      wet = bankAtVertex(r, x, z);
      cache.set(key, wet);
    }
    const y = positions[i+1]!;
    const green = r.ground.colors[i+1]! > Math.max(r.ground.colors[i]!,r.ground.colors[i+2]!);
    if (r.rounded && green && wet && y < 0 && r.riverbed.submergedAt(x,z)) {
      // Grass hangs down to different depths along the bank. Shift the
      // visible root line only on submerged green toes, never on the dry
      // slab, sand or rock caps. Use world coordinates across bucket joins.
      const reach = .128+.027*Math.sin(3.1*x+4.21*z)+.014*Math.cos(7.73*x-5.97*z);
      uv.push(GROUND_SLAB_Y-reach, .83-2.6*reach);
    } else if (r.rounded && green && wet && y < GROUND_SLAB_Y && r.riverbed.submergedAt(x,z)) {
      // Drape the turf with the slab colour. Fade to the damp bank on
      // the lower ledge instead of painting a stripe along every tip.
      uv.push(GROUND_SLAB_Y,.57);
    } else uv.push(GROUND_SLAB_Y,wet);
  }
  r.ground.uv = uv;
}
