/**
 * Water terrain as mesh data: a body one layer deep at its tier over the ground it was dug from, its
 * sides culled against neighbouring water and banks, and the waterfalls its open sides pour, each in
 * its recess. No three.js.
 */
import { TerrainType, type GridState, type CornerTrim, type Corners, type TerrainCell } from '../../../../core/model/types';
import { getCell } from '../../../../core/model/grid-model';
import { solidTopOf } from '../../../../core/domain/terrain/terrain-surface';
import type { CornerPos } from '../../../../core/model/corners';
import { patchCornerSplit } from '../../../shared/terrain/patch-split';
import { cutBackingByCorner } from '../../../shared/terrain/cut-backing';
import { cornerPolygon, type Pt } from '../../../shared/terrain/quadrant-poly';
import { layerToY, waterSurfaceY } from '../coords';
import { surfaceHeightAt } from './pick';
import { FALL_OPACITY, WATER_OPACITY, terrainColor, underWaterColor, waterColor, type Rgb } from '../../draw/palette';
import type { MeshData } from '../types';
import { pushPolyTop, quad } from '../mesh-emit';
import type { CellAt, Region } from './terrain-geometry';
import { basinWall, bedUnder, bedY, clearSurface, middleOf, stillSide } from './terrain-water-faces';
import { emitStrata, neighborsOf, pushBevelQuads, pushRevealBacking } from './terrain-mountain';
import { FALL_PROUD, crownOffset, fallPulse, landingOffset } from './fall-profile';
import { joinFallColumns } from './fall-join';
import { poolTurn, POOL_TURN } from './rounded-cap';
import { fallRecess, fallSides, massTop } from './ground-top';

const LANDING_REACH = 0.25; // how far past its lip a fall is asked what it lands on

/** Optional preview metadata. The visible sheet, end caps and lip all share this drop. */
export interface FallSheet {
  start: number;
  end: number;
  a: Pt;
  b: Pt;
  out: readonly [number, number];
  landing: number;
  top: number;
  /** Along-flow coordinate of the unrecessed lip. Adjacent jets draw
   * from the same upstream current even when one lip is set back. */
  source?: number;
  /** World-space impacts from the actual columns, including ends tucked against a bank. */
  foot?: Pt[];
  /** Endpoints that meet a bank or a neighbouring jet of different reach. */
  rims?: readonly [boolean, boolean];
  /** Rise of the spray from a neighbouring, higher landing at each end. */
  splashRise?: readonly [number, number];
  joins?: { start: number; weights: number[]; lip: number; landing: number }[];
}

type FallJoin = { lip: Pt; landing: number };

/** A waterfall's sheet under its lip, the line `edge` at `drop.top`, down to `drop.landing`: one
 *  flat, upright face of water FALL_PROUD out along `out`, in front of the cliff under the lip, which
 *  shows through it, joined to the lip by a strip of that width and closed at the ends `drop.ends` names. */
function cascade(
  m: MeshData, edge: readonly [Pt, Pt], out: readonly [number, number],
  drop: { landing: number; top: number; source: number; ends: readonly [boolean, boolean]; tuck: readonly [number,number] },
  joins?: (FallJoin | undefined)[],
): Pick<FallSheet,'foot'|'joins'> | undefined {
  let foot: Pt[] | undefined;
  let panels: FallSheet['joins'];
  const [b1, b2] = edge;
  const { landing, top } = drop;
  // Classic omits join metadata and retains its original flat sheet.
  const curved = joins !== undefined;
  if (top <= landing) return;
  const col = waterColor();
  const at = (b: Pt, o: number, y: number): [number, number, number] => [b[0] + out[0] * o, y, b[1] + out[1] * o];
  if (curved) {
    // Follow a jet out over the lip, then break it into uneven lobes. Evaluate
    // the profile in world space so two independently meshed cells agree.
    const steps = 6, columns = 4;
    // Where only one lip is recessed, its last half-cell bends forward
    // towards the adjacent jet. Keep the true pool edge, tier and landing
    // height. A bridge panel still closes the remaining physical step.
    const setback = (k: number): number => {
      const peer = joins[k];
      if (!peer) return 0;
      const p = edge[k]!;
      return (peer.lip[0] - p[0])*out[0] + (peer.lip[1] - p[1])*out[1];
    };
    const startGap = setback(0), endGap = setback(1);
    // Coupling runs from zero in the interior to one on the shared edge.
    const column = (p: Pt, impact: number, end: number, gap = 0, coupling = 0) => {
      const across = p[0] * out[1] - p[1] * out[0];
      const lip = p[0] * out[0] + p[1] * out[1] + FALL_PROUD;
      const seed = top * 4.18 + lip * 1.82;
      const jet = fallPulse(across, drop.source, top);
      const width = 1 - .45 * Math.abs(end);
      const reach = landingOffset(top - impact, jet) * width;
      const crown = crownOffset(top - impact, jet) * width;
      return Array.from({ length: steps + 1 }, (_, j) => {
        // Concentrate one existing sample at the turn into the vertical
        // sheet. Keep all three shoulder segments and the final segment
        // feeding the splash at their original positions.
        const turn = coupling === 1 && j === steps - 2;
        const t = (turn ? j - .5 : j) / steps;
        // Start horizontal. Keep a fuller shoulder under the strongest
        // jets, easing back to the original landing height and slope.
        const descent = t*t * (1 + .87*(.5-jet)*(1-t)*(1-t));
        const y = j === steps ? impact : top - (top - impact) * descent;
        // At a low bank the two jets share one splash. Let the recessed
        // jet catch up after the crown, before the aerated part of the
        // fall. Leave clearance for the joining panel down to the foot.
        let sweep = gap * (.09 + .55*t*t);
        if (turn) {
          // The lower jet has a longer free throw. Compensate for the
          // shorter flight at the joint, in proportion to the bank step.
          const lead = (reach - crown) * t*(1-t) / (top - impact + gap);
          sweep = gap * (.99 + lead);
        } else if (coupling > 0) {
          const f = Math.min(1, Math.max(0, 2*t - 1/3));
          sweep = gap * (.09 + .90*f*f*(3-2*f));
        }
        const d = FALL_PROUD + crown + (reach - crown) * t * (1.28 - .28*t) + sweep;
        const q = at(p, d, y);
        const tuck = end * t * (.19 + .08 * Math.sin(seed));
        q[0] += (b2[0] - b1[0]) * tuck;
        q[2] += (b2[1] - b1[1]) * tuck;
        return q;
      });
    };
    const rows = Array.from({ length: columns + 1 }, (_, i) => {
      const u = i / columns;
      const p: Pt = [b1[0] + (b2[0] - b1[0]) * u, b1[1] + (b2[1] - b1[1]) * u];
      const gap = u < .5 ? startGap : endGap;
      const peer = joins[u < .5 ? 0 : 1];
      // Match only short jets landing a bank depth apart. Spread the
      // bend over both outer strips to avoid a steep last triangle.
      const coupled = gap > 0 && top - landing <= 1 && peer !== undefined &&
        Math.abs(landing - peer.landing - gap) < 1e-6;
      const weight = coupled ? Math.abs(2*u - 1) : (2*u - 1)**2;
      return column(p,landing,drop.tuck[0]*(1-u)-drop.tuck[1]*u,gap*weight,coupled ? weight : 0);
    });
    foot = rows.map((row): Pt => [row[steps]![0], row[steps]![2]]);
    // Keep the pool edge unsplit. The pulse varies by at most .587 over
    // a quarter cell. Twice either quarter's reach exceeds the midpoint
    // by at least .04 + .49*(.11*.55 - .204*.587), keeping both fans open.
    const start = m.positions.length/3;
    for (const q of [at(b1,0,top),at(b2,0,top),...rows.map(row=>row[0]!)]) {
      m.positions.push(...q);
      m.colors.push(...col);
    }
    m.index.push(start,start+2+columns/2,start+1);
    for (let i = 0; i < columns; i++) {
      const left = rows[i]!, right = rows[i+1]!;
      m.index.push(i<columns/2 ? start : start+1,start+2+i,start+3+i);
      for (let j = 0; j < steps; j++) {
        quad(m, [left[j+1]!, right[j+1]!, right[j]!, left[j]!], col);
      }
    }
    [b1, b2].forEach((b, k) => {
      const edge = rows[k * columns]!;
      const peer = joins[k];
      if (peer) {
        const start = m.positions.length/3;
        const weights = joinFallColumns(m,edge,column(peer.lip,peer.landing,0),out,col);
        const lip = peer.lip[0]*out[0] + peer.lip[1]*out[1] + FALL_PROUD;
        if (weights.length) (panels ??= []).push({ start, weights, lip, landing: peer.landing });
      }
      if (!drop.ends[k]) return;
      for (let j = 0; j < steps; j++) {
        const lo = edge[j+1]!, hi = edge[j]!;
        quad(m, [at(b, 0, lo[1]), lo, hi, at(b, 0, hi[1])], col);
      }
    });
  } else {
    quad(m, [at(b1, FALL_PROUD, landing), at(b2, FALL_PROUD, landing), at(b2, FALL_PROUD, top), at(b1, FALL_PROUD, top)], col);
  }
  if (!curved) quad(m, [at(b1, 0, top), at(b1, FALL_PROUD, top), at(b2, FALL_PROUD, top), at(b2, 0, top)], col);
  if (!curved) [b1, b2].forEach((b, i) => {
    if (drop.ends[i]) quad(m, [at(b, 0, landing), at(b, FALL_PROUD, landing), at(b, FALL_PROUD, top), at(b, 0, top)], col);
  });
  const alpha = (m.alpha ??= []);
  while (alpha.length < m.positions.length / 3) alpha.push(FALL_OPACITY / WATER_OPACITY);
  return curved ? { foot, joins: panels } : undefined;
}

/** The mountain at (x, y) as the block that can bank water: its own mass with its cuts, or under a
 *  fillet the real base it rounds. Null for a cell that holds no such block. */
function bankAt(state: GridState, x: number, y: number): TerrainCell | null {
  const t = getCell(state.cells, x, y)?.terrain;
  if (!t || t.type !== TerrainType.Mountain) return null;
  if (!t.patchOnly) return t;
  const { baseTier, baseCorners } = patchCornerSplit(state, x, y, t);
  return baseTier >= 1 ? { ...t, corners: baseCorners, elevation: baseTier, patchOnly: false } : null;
}

/** Where a still water side face toward the bank `bank` may start: the top of a square block, whose own wall
 *  stands in the same plane below it (two coplanar faces fight for depth and flicker as the camera moves), else the
 *  lowest waterline. A cut block leaves part of the side open, so the face stays whole. */
function waterSideFloor(bank: TerrainCell | null): number {
  if (!bank || bank.corners?.some((c) => c !== 'square')) return waterSurfaceY(0);
  return Math.max(waterSurfaceY(0), layerToY(bank.elevation));
}

/** Water mass top of the cell at (x,y), or 0 if none. */
function waterTop(state: GridState, x: number, y: number): number {
  const t = getCell(state.cells, x, y)?.terrain;
  return t && t.type === TerrainType.Water ? solidTopOf(t, TerrainType.Water) : 0;
}

/** One open side of water standing at `tier`, over `edge`, facing the cell `out` away: where it is a
 *  waterfall face, a sheet down to the water or ground it lands on, `side.back` inside the cell's
 *  side where it falls in a recess; else the still side of the water's own layer, from its bed (or
 *  `floor`, a bank standing in its plane) up. */
function emitWaterSide(
  r: Region, at: CellAt, tier: number,
  side: { edge: readonly [Pt, Pt]; falls: boolean; out: readonly [number, number]; floor: number; back?: number },
): void {
  const { edge, back = 0 } = side;
  const yTop = waterSurfaceY(tier);
  if (!side.falls) {
    stillSide(r, edge, Math.max(bedY(tier), side.floor), yTop);
    return;
  }
  const [a, b] = edge, [ox, oz] = side.out;
  const reach = back + LANDING_REACH;
  const landing = surfaceHeightAt(r.state, (a[0] + b[0]) / 2 + ox * reach, (a[1] + b[1]) / 2 + oz * reach);
  const start = r.fall.positions.length / 3;
  // Adjacent pours normally share a boundary. A recessed lip against
  // a flush one, or unequal landing heights, instead need a side panel.
  // Let the recessed side own it, breaking ties with the lower landing.
  // Read the neighbouring cell rather than the neighbouring mesh so the
  // closure also works when the two pours are in different buckets.
  const joins: (FallJoin | undefined)[] | undefined = r.onFall ? [] : undefined;
  const rims: [boolean,boolean] = [false,false];
  const splashRise: [number,number] = [0,0];
  const tuck: [number,number] = [0,0];
  const ends = edge.map((p,i) => {
    const lx = ox !== 0 ? 0 : p[0] > at.x0 + .5 ? 1 : -1;
    const ly = oz !== 0 ? 0 : p[1] > at.z0 + .5 ? 1 : -1;
    const x = at.x+lx, y = at.y+ly;
    if (!fallSides(r.state,x,y)(ox,oz)) {
      rims[i] = true;
      // In a walled chute the jet follows the bank instead of drawing
      // away from it and exposing the entire side of the recess. Keep a
      // small clearance for the end cap and the original two lip corners.
      const confined = joins && back > 0 && massTop(r.state,x,y) >= tier &&
        squareCorner(r.state,x,y,ox-lx,oz-ly) &&
        waterTop(r.state,at.x+ox,at.y+oz) >= 1 &&
        layerToY(massTop(r.state,x+ox,y+oz)) > landing &&
        squareCorner(r.state,x+ox,y+oz,-ox-lx,-oz-ly);
      tuck[i] = confined ? .075 : 1;
      return true;
    }
    if (joins && side.back !== undefined && squarePool(r.state,x,y,tier)) {
      const other = surfaceHeightAt(r.state,p[0]+lx*.5+ox*reach,p[1]+ly*.5+oz*reach);
      if (other < yTop) {
        splashRise[i] = Math.max(0,other-landing);
        const shift = back - fallRecess(r,x,y,ox,oz);
        // Both jets aerate at the change of level, though just one
        // owns the panel. This also works across bucket boundaries.
        rims[i] = shift !== 0 || landing !== other;
        if (shift > 0 || (shift === 0 && landing < other)) {
          joins[i] = { lip: [p[0]+ox*shift,p[1]+oz*shift], landing: other };
        }
      }
    }
    return false;
  }) as [boolean,boolean];
  const source = a[0]*ox + a[1]*oz + back + FALL_PROUD;
  const profile = cascade(r.fall, edge, side.out, { landing, top: yTop, ends, source, tuck }, joins);
  if (r.onFall && yTop > landing) {
    const foot = (p: Pt): Pt => [p[0] + ox * FALL_PROUD, p[1] + oz * FALL_PROUD];
    r.onFall({ start, end: r.fall.positions.length / 3, a: foot(a), b: foot(b), out: side.out, top: yTop, landing, source, rims, splashRise, ...profile });
  }
  if (r.beds) fallBacking(r, edge, { landing, tier });
}

/** The cliff behind a waterfall of water at `fall.tier`, as ground under water: one unlit band a layer,
 *  from the landing up to the bed, in that layer's under-water colour, over `edge`: the back of the
 *  fall's recess, or on a cliff's face the cliff's own plane, where it shows over the lit wall. */
function fallBacking(r: Region, edge: readonly [Pt, Pt], fall: { landing: number; tier: number }): void {
  // Wound against the cliff's own wall, so its normal points out to where it is seen from.
  const [b, a] = edge;
  for (let e = 1; e < fall.tier; e++) {
    const lo = Math.max(fall.landing, layerToY(e - 1)), hi = layerToY(e);
    if (hi <= lo) continue;
    quad(r.under, [[a[0], lo, a[1]], [b[0], lo, b[1]], [b[0], hi, b[1]], [a[0], hi, a[1]]], underWaterColor(terrainColor(e)));
  }
}

/** The quadrants (TL, TR, BL, BR) of a cell along its side facing (dx, dy), the one nearer the low x or z end first. */
const SIDE_QUADRANTS: Record<string, readonly [number, number]> = { '1,0': [1, 3], '-1,0': [0, 2], '0,1': [2, 3], '0,-1': [0, 1] };

/** What half of a water side meets in a cut bank: the bank itself, an opening onto something lower, or the same water going on. */
type Half = 'bank' | 'open' | 'water';

/** What the two halves of a water side at `tier` meet in the cut bank at (nx, ny), whose side `facing`
 *  meets it, the half nearer the low x or z end first: a kept corner is the bank itself; a cut one is
 *  what the cut shows there, a bank where that stands no lower than the water, the same water where it
 *  is water on this layer, else an opening. Null for any other neighbour (square, lower than the
 *  water), whose side is judged whole. */
function cutBankHalves(state: GridState, nx: number, ny: number, facing: readonly [number, number], tier: number): readonly [Half, Half] | null {
  const n = bankAt(state, nx, ny);
  if (!n || !n.corners || n.corners.every((c) => c === 'square')) return null;
  if (n.elevation < tier) return null;
  const backs = cutBackingByCorner(n, n.elevation, neighborsOf(state, nx, ny));
  const half = (q: number): Half => {
    if (n.corners![q] === 'square') return 'bank';
    const back = backs[q];
    if (!back || back.elevation < tier) return 'open';
    return back.type === TerrainType.Water && back.elevation === tier ? 'water' : 'bank';
  };
  const [low, high] = SIDE_QUADRANTS[`${facing[0]},${facing[1]}`]!;
  return [half(low), half(high)];
}

/** The stretches of `edge`, on a cell side running along `axis` (0 for x, 1 for z) with its middle at
 *  `mid`, whose half meets `what`. */
function stretches(edge: readonly [Pt, Pt], halves: readonly [Half, Half], what: Half, axis: 0 | 1, mid: number): (readonly [Pt, Pt])[] {
  const [a, b] = edge;
  const lo = Math.min(a[axis], b[axis]), hi = Math.max(a[axis], b[axis]);
  const at = (v: number): Pt => (axis === 0 ? [v, a[1]] : [a[0], v]);
  const out: (readonly [Pt, Pt])[] = [];
  if (halves[0] === what && lo < mid) out.push([at(lo), at(Math.min(hi, mid))]);
  if (halves[1] === what && hi > mid) out.push([at(Math.max(lo, mid)), at(hi)]);
  return out;
}

/** The stretch `edge` of the side of the water cell `at`, standing at `tier`, that faces the cell `out`
 *  away: nothing against water no lower, the basin's wall against a bank, against a cut bank what each
 *  half of it meets, else one open side, which pours where `pours` says so. */
function emitCellSide(
  r: Region, at: CellAt, tier: number, side: { out: readonly [number, number]; edge: readonly [Pt, Pt]; pours: () => boolean; back?: number },
): void {
  const { state } = r;
  const [dx, dy] = side.out;
  const nx = at.x + dx, ny = at.y + dy;
  // Where a bank closes the side, the basin's wall stands in front of it under the surface.
  const basin = r.beds && tier >= 1, centre: Pt = [at.x0 + 0.5, at.z0 + 0.5];
  const beside = waterTop(state, nx, ny);
  if (tier <= beside) {
    // Higher water beside stands on ground that banks this water, unless its fall's recess opens onto it.
    if (tier < beside && basin && fallRecess(r, nx, ny, -dx, -dy) === 0) basinWall(r, side.edge, centre, tier);
    return;
  }
  const yTop = waterSurfaceY(tier);
  const halves = cutBankHalves(state, nx, ny, [-dx, -dy], tier);
  if (halves) {
    const axis = dx !== 0 ? 1 : 0;
    const mid = (axis === 1 ? at.z0 : at.x0) + 0.5;
    for (const part of stretches(side.edge, halves, 'open', axis, mid)) stillSide(r, part, bedY(tier), yTop);
    if (basin) for (const part of stretches(side.edge, halves, 'bank', axis, mid)) basinWall(r, part, centre, tier);
    return;
  }
  const floor = waterSideFloor(bankAt(state, nx, ny));
  if (floor >= yTop) {
    if (basin && r.rounded && side.back === 0) {
      // The rounded mountain emits the curved basin liner. Shorten the
      // two straight liners so the pointed corner cannot show through.
      const tip = (p: Pt): Pt => {
        const tx = dx ? 0 : (p[0]-centre[0])*2;
        const tz = dy ? 0 : (p[1]-centre[1])*2;
        if (Math.abs(tx+tz) !== 1 || !poolTurn(r,nx,ny,[tx-dx,tz-dy],tier)) return p;
        return [p[0]-tx*POOL_TURN,p[1]-tz*POOL_TURN];
      };
      basinWall(r,[tip(side.edge[0]),tip(side.edge[1])],centre,tier);
    } else if (basin) basinWall(r, side.edge, centre, tier);
    return;
  }
  emitWaterSide(r, at, tier, { edge: side.edge, falls: side.pours(), out: side.out, floor, back: side.back });
}

function squarePool(state: GridState, x: number, y: number, tier: number): boolean {
  const t = getCell(state.cells,x,y)?.terrain;
  return !!t && t.type===TerrainType.Water && t.elevation===tier && !t.patchOnly && !t.corners?.some(c=>c!=='square');
}

/** Whether the cell at (x, y) stands square at its corner toward (cx, cy), each -1 or 1: a mountain's
 *  kept corner, or any cell that is not a cut mountain. */
function squareCorner(state: GridState, x: number, y: number, cx: number, cy: number): boolean {
  const t = getCell(state.cells, x, y)?.terrain;
  if (t?.type !== TerrainType.Mountain || !t.corners) return true;
  return t.corners[(cy > 0 ? 2 : 0) + (cx > 0 ? 1 : 0)] === 'square';
}

/** The recess a waterfall of the cell `at`, standing at `tier`, falls in: the strip `d` deep along the
 *  cell's side facing `out`, between the set-back lip and that side. Its floor is what the fall lands
 *  on, carried in from the cell in front (water over its bed, or ground). Its two ends are the flanks
 *  of the cells beside it, which those cells draw down to this floor (`terrain-mountain.ts`), unless
 *  they pour the same way; and under a pool's surface its back and ends are walls of the pool's basin. */
function emitRecess(r: Region, at: CellAt, tier: number, out: readonly [number, number], d: number): void {
  const { state, solid, water, under } = r;
  const { x, y, x0, z0 } = at;
  const [dx, dy] = out;
  const x1 = x0 + 1, z1 = z0 + 1;
  const xa = dx > 0 ? x1 - d : x0, xb = dx < 0 ? x0 + d : x1, za = dy > 0 ? z1 - d : z0, zb = dy < 0 ? z0 + d : z1;
  const inside: Pt = [(xa + xb) / 2, (za + zb) / 2];
  const floor = (m: MeshData, h: number, col: Rgb): void => quad(m, [[xa, h, za], [xa, h, zb], [xb, h, zb], [xb, h, za]], col);
  const pool = waterTop(state, x + dx, y + dy);
  if (pool >= 1) {
    const bed = bedUnder(r, { ...at, x: x + dx, y: y + dy }, pool);
    floor(under, bed.y, bed.cap);
    const from = water.positions.length / 3;
    floor(water, waterSurfaceY(pool), waterColor());
    clearSurface(water, from);
    // The back of the recess under the pool's surface.
    const lip: readonly [Pt, Pt] = dx !== 0 ? [[dx > 0 ? xa : xb, za], [dx > 0 ? xa : xb, zb]] : [[xa, dy > 0 ? za : zb], [xb, dy > 0 ? za : zb]];
    basinWall(r, lip, inside, pool);
  } else {
    const ground = massTop(state, x + dx, y + dy);
    if (ground >= 1) floor(solid, layerToY(ground), terrainColor(ground));
  }
  for (const sign of [-1, 1]) {
    const lx = dy * sign, ly = dx * sign;
    const px = lx > 0 ? x1 : x0, pz = ly > 0 ? z1 : z0;
    const edge: readonly [Pt, Pt] = dx !== 0 ? [[xa, pz], [xb, pz]] : [[px, za], [px, zb]];
    if (fallRecess(r, x + lx, y + ly, dx, dy) > 0) {
      // Two neighbouring pours can land on a pool and a solid terrace.
      // The latter owns its floor but has no wet face underneath. Continue
      // the pool's existing liner across the ledge, once on the lower side.
      if (r.onFall && pool >= 1 && massTop(state,x+lx+dx,y+ly+dy) >= pool &&
          squareCorner(state,x+lx+dx,y+ly+dy,-lx-dx,-ly-dy)) {
        basinWall(r,edge,inside,pool);
      }
      continue;
    }
    // A cut that opens the flank beside the recess leaves no bank for the pool to lie against there.
    if (pool >= 1 && squareCorner(state, x + lx, y + ly, dx || -lx, dy || -ly)) basinWall(r, edge, inside, pool);
    const beside = getCell(state.cells, x + lx, y + ly)?.terrain;
    if (beside?.type === TerrainType.Water && solidTopOf(beside, TerrainType.Water) === tier) {
      // A joined curtain already closes the visible part of this plane.
      if (r.onFall && squarePool(state,x+lx,y+ly,tier) && fallSides(state,x+lx,y+ly)(dx,dy)) continue;
      stillSide(r, edge, bedY(tier), waterSurfaceY(tier));
    }
  }
}

/** A full-square water body at `tier`: its surface over the ground it was dug from, and the four
 *  cell sides, each culled against that side's water and bank. A side that pours stands back from
 *  the cell's side with the ground under it, and its waterfall falls in the recess that leaves. */
function emitSquareWater(r: Region, at: CellAt, tier: number): void {
  const { state, water, solid } = r;
  const { x, y, x0, z0 } = at;
  const yTop = waterSurfaceY(tier);
  const back = { w: fallRecess(r, x, y, -1, 0), e: fallRecess(r, x, y, 1, 0), n: fallRecess(r, x, y, 0, -1), s: fallRecess(r, x, y, 0, 1) };
  const xa = x0 + back.w, xb = x0 + 1 - back.e, za = z0 + back.n, zb = z0 + 1 - back.s;
  quad(water, [[xa, yTop, za], [xa, yTop, zb], [xb, yTop, zb], [xb, yTop, za]], waterColor());
  const sides: readonly (readonly [number, number, number, readonly [Pt, Pt]])[] = [
    [-1, 0, back.w, [[xa, zb], [xa, za]]], [1, 0, back.e, [[xb, za], [xb, zb]]],
    [0, -1, back.n, [[xa, za], [xb, za]]], [0, 1, back.s, [[xb, zb], [xa, zb]]],
  ];
  if (r.beds && tier >= 1) {
    clearSurface(water, water.positions.length / 3 - 4);
    const bed = bedUnder(r, at, tier);
    quad(r.under, [[xa, bed.y, za], [xa, bed.y, zb], [xb, bed.y, zb], [xb, bed.y, za]], bed.cap);
    // The ground under it, culled as a mountain's is; the back of a recess is drawn with its waterfall.
    for (const [dx, dy, d, edge] of sides) {
      if (d === 0) emitStrata(solid, massTop(state, x + dx, y + dy), tier - 1, [edge[0][0], edge[0][1], edge[1][0], edge[1][1]]);
    }
  }
  const falls = fallSides(state, x, y);
  for (const [dx, dy, d, edge] of sides) {
    if (d > 0) emitRecess(r, at, tier, [dx, dy], d);
    emitCellSide(r, at, tier, { out: [dx, dy], edge, pours: () => falls(dx, dy), back: d });
  }
}

/**
 * Trimmed water quadrants at `tier`: the kept surfaces over the ground they lie on, and walls on the
 * surviving outline from that bed up. Inner fans for a fillet, outer fans for a real cut; only a
 * real cut's sides pour (`pours`), a fillet being a filled corner.
 *
 * The wall outline is recovered by edge cancellation: a straight edge shared by two kept quadrants
 * is interior water (drawn from both, it cancels), so only the true outline survives — cell-side
 * rims (culled against that side's water, exactly like the square body) and the diagonal or curved
 * cut faces that open onto whatever the trim reveals (a lower lake, the sea, the ground), which never
 * pour and are left out where `backs`, the cut's backing by corner, puts a bank no lower than the
 * water behind them. The DoubleSide water material makes the per-face winding irrelevant.
 */
function emitTrimmedWater(
  r: Region, at: CellAt,
  pass: { tier: number; corners: Corners; innerFans: boolean; pours: boolean; backs?: readonly ({ type: TerrainType; elevation: number } | null)[] },
): void {
  const { tier, corners, innerFans, pours } = pass;
  const { state, water } = r;
  const { x, y, x0, z0 } = at;
  const x1 = x0 + 1, z1 = z0 + 1, mx = x0 + 0.5, mz = z0 + 0.5;
  const wc = waterColor();
  const yTop = waterSurfaceY(tier);
  const bed = r.beds && tier >= 1 ? bedUnder(r, at, tier) : null;
  if (bed && tier >= 2) {
    // Where a bank stands behind a cut of the water, the ground under the water has no face there.
    const floors = pass.backs?.map((b) => (b?.type === TerrainType.Mountain ? Math.min(b.elevation, tier - 1) : 0));
    pushBevelQuads(r, corners, at, { layer: tier - 1, cap: bed.cap, bed: r.under, floors }, innerFans);
  }
  const quads: ReadonlyArray<readonly [CornerTrim, number, number, CornerPos]> = [
    [corners[0]!, x0, z0, 'TL'],
    [corners[1]!, mx, z0, 'TR'],
    [corners[2]!, x0, mz, 'BL'],
    [corners[3]!, mx, mz, 'BR'],
  ];
  const edges = new Map<string, { edge: readonly [Pt, Pt]; quadrant: number; inside: Pt }>();
  const ekey = (a: Pt, b: Pt) => `${a[0]},${a[1]}|${b[0]},${b[1]}`;
  for (const [quadrant, [trim, ox, oz, pos]] of quads.entries()) {
    const poly = cornerPolygon(trim, { x: ox, z: oz, s: 0.5, pos }, innerFans);
    if (!poly) continue;
    const from = water.positions.length / 3;
    pushPolyTop(water, poly, yTop, wc);
    if (bed) {
      clearSurface(water, from);
      if (tier === 1) pushPolyTop(r.under, poly, bed.y, bed.cap);
    }
    for (let k = 0; k < poly.length; k++) {
      const p1 = poly[k]!, p2 = poly[(k + 1) % poly.length]!;
      const rev = ekey(p2, p1);
      if (edges.has(rev)) edges.delete(rev); // shared with a sibling quadrant → interior, cancel
      else edges.set(ekey(p1, p2), { edge: [p1, p2], quadrant, inside: middleOf(poly) });
    }
  }
  const falls = fallSides(state, x, y);
  for (const { edge, quadrant, inside } of edges.values()) {
    // A surviving edge on a cell side is a rim, culled against that side's water neighbour.
    // Everything else (a mid-line edge exposed by an empty sibling, a triangle hypotenuse, a fan
    // arc) is a cut face, shown unless a bank stands behind it.
    const [p1, p2] = edge;
    let out: readonly [number, number] | null = null;
    if (p1[0] === x0 && p2[0] === x0) out = [-1, 0];
    else if (p1[0] === x1 && p2[0] === x1) out = [1, 0];
    else if (p1[1] === z0 && p2[1] === z0) out = [0, -1];
    else if (p1[1] === z1 && p2[1] === z1) out = [0, 1];
    if (!out) {
      const back = pass.backs?.[quadrant];
      if (!(back && back.type === TerrainType.Mountain && back.elevation >= tier)) stillSide(r, edge, bedY(tier), yTop);
      else if (bed) basinWall(r, edge, inside, tier);
      continue;
    }
    const [dx, dy] = out;
    emitCellSide(r, at, tier, { out, edge, pours: () => pours && falls(dx, dy) });
  }
}

/** Water terrain (lakes, rivers, waterfalls): a translucent body one layer deep at its tier, over
 *  the ground it was dug from, its side walls exposed-face culled against neighbouring water so the
 *  translucent interior faces never double up into dark seams. */
export function emitWater(r: Region, t: TerrainCell, at: CellAt): void {
  const { state } = r;
  const { x, y } = at;
  // Γ patch: the 2D drawCell split (cellRenderSpec) — a real water base body only when its support
  // tier is a real elevated pool (baseTier >= 1), plus the wrapped corner's fillet at the cell's
  // tier. A cosmetic gamma over ground (baseTier < 1) draws no base, just the fillet over the grass
  // floor, exactly like 2D, so the empty corners stay grass.
  if (t.patchOnly) {
    const { baseTier, baseCorners, filletCorners } = patchCornerSplit(state, x, y, t);
    if (baseTier >= 1) {
      if (baseCorners.some((c) => c !== 'square')) {
        const base = { ...t, corners: baseCorners, elevation: baseTier, patchOnly: false };
        pushRevealBacking(r, base, baseTier, neighborsOf(state, x, y), at);
        const backs = cutBackingByCorner(base, baseTier, neighborsOf(state, x, y));
        emitTrimmedWater(r, at, { tier: baseTier, corners: baseCorners, innerFans: false, pours: true, backs });
      } else {
        emitSquareWater(r, at, baseTier);
      }
    }
    emitTrimmedWater(r, at, { tier: t.elevation, corners: filletCorners, innerFans: true, pours: false });
    return;
  }
  const top = solidTopOf(t, TerrainType.Water);
  if (!(t.corners && t.corners.some((c) => c !== 'square'))) {
    emitSquareWater(r, at, top);
    return;
  }
  // Back each cut corner with the surface it reveals — the mountain bank behind a cut water corner,
  // or the lower water behind a cut mountain corner — so a water cut that rounds toward land shows
  // the land filling behind it, never a hole (mirrors view/shared/terrain/cut-backing.ts).
  pushRevealBacking(r, t, top, neighborsOf(state, x, y), at);
  emitTrimmedWater(r, at, { tier: top, corners: t.corners!, innerFans: false, pours: true, backs: cutBackingByCorner(t, top, neighborsOf(state, x, y)) });
}
