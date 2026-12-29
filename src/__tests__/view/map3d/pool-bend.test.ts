import { describe, expect, it } from 'vitest';
import { makeState, setTerrain } from '../../_support/map-state';
import { terrainOf } from '../../_support/terrain-walls';
import { TerrainType } from '../../../core/model/types';
import { buildChunkTerrain } from '../../../view/map3d/geometry/terrain/terrain-geometry';
import { surfaceAt } from '../../../view/map3d/geometry/terrain/pick';

type Point = [number, number, number];
const key = (p: Point) => p.map(n => Math.round(n*1e6)).join(',');
const inPool = ([x,,z]: Point) => Math.max(Math.abs(x),Math.abs(z)) < .5;

describe('raised pool banks', () => {
  it('joins the crown, roll and wet wall across four buckets and keeps the pool centre clear', () => {
    const state = makeState(32,32);
    for (let y=14; y<=18; y++) for (let x=14; x<=18; x++) {
      setTerrain(state,x,y,x===16 && y===16 ? TerrainType.Water : TerrainType.Mountain,2);
    }
    // Pool corners lie on x,z = ±.5. The north-west corner spans four buckets.
    const pick = () => surfaceAt(state,-.42,-.42);
    const before = pick();
    expect(before?.kind).toBe('water');
    // Include both banks and the entire dry diagonal. The outside edge
    // of this test region meets the next row of unmodified flat caps.
    const near = ([x,,z]: Point) => Math.max(Math.abs(x),Math.abs(z)) <= 1.5;
    const edges = new Map<string,number>();
    const toes = new Set<string>(), submerged = new Set<string>(), turns = new Set<string>();
    for (const cx of [0,1]) for (const cy of [0,1]) {
      const classic = buildChunkTerrain(state,cx,cy);
      const { solid, water, under } = buildChunkTerrain(state,cx,cy,true);
      expect(water).toEqual(classic.water);
      expect(solid.uv).toHaveLength(solid.positions.length/3*2);
      for (let i=0; i<under.positions.length; i+=3) {
        const p = under.positions.slice(i,i+3) as Point;
        if (p[1]===1.75 && inPool(p)) submerged.add(key(p));
      }
      for (let i=0; i<solid.index.length; i+=3) {
        const tri = solid.index.slice(i,i+3).map(k => {
          const p = solid.positions.slice(k*3,k*3+3) as Point;
          if (inPool(p)) {
            const [x,y,z] = p;
            expect(Math.max(Math.abs(x),Math.abs(z))).toBeGreaterThan(.3);
            if (y===1) {
              expect(solid.uv![2*k+1]).toBe(-1.75);
              toes.add(key([x,1.75,z]));
              if (Math.abs(Math.abs(x)-Math.abs(z))<1e-6) turns.add(key(p));
            }
          }
          return p;
        });
        if (!tri.some(near)) continue;
        const [a,b,c] = tri as [Point,Point,Point];
        const dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2];
        const ex=c[0]-a[0], ey=c[1]-a[1], ez=c[2]-a[2];
        const up = dz*ex-dx*ez;
        expect(up).toBeGreaterThanOrEqual(-1e-9);
        expect(Math.hypot(dy*ez-dz*ey,up,dx*ey-dy*ex)).toBeGreaterThan(1e-8);
        for (let j=0; j<3; j++) {
          const p = tri[j]!, q = tri[(j+1)%3]!;
          if (!near(p) || !near(q) || (p[1]===1 && q[1]===1)) continue;
          const edge = [key(p),key(q)].sort().join('/');
          edges.set(edge,(edges.get(edge) ?? 0)+1);
        }
      }
    }
    expect(turns.size).toBe(4);
    expect(toes).toEqual(submerged);
    expect([...edges].filter(([,n]) => n!==2)).toEqual([]);
    expect(pick()).toEqual(before);
  });

  it('leaves the opposite waterfall lip and its recess exactly where the square pool put them', () => {
    const state = terrainOf(['M1 M1 M1','M1 W1 M1','. . .']);
    const classic = buildChunkTerrain(state,0,0);
    const preview = buildChunkTerrain(state,0,0,true,true,()=>{});
    const straight = buildChunkTerrain(state,0,0,true,false,()=>{});
    expect(preview.fall.index.length).toBeGreaterThan(0);
    expect(preview.fall).toEqual(straight.fall);
    expect(preview.water).toEqual(straight.water);
    expect(preview.under.index.length).toBeGreaterThan(straight.under.index.length);
    expect(straight.under).toEqual(classic.under);
    expect(buildChunkTerrain(state,0,0,false,true).solid.positions).toEqual(classic.solid.positions);
  });

  it('keeps hand cuts, patches, unequal tiers and open diagonals out of the bend', () => {
    for (const cells of [
      ['M2 M2','M2 W2[f/s/s/s]'], ['M2 M2','M2[f/s/s/s] W2'],
      ['M2[s/s/s/f] M2','M2 W2'], ['M2p1[f/e/e/e] M2','M2 W2'],
      ['M1 M2','M2 W2'], ['M2 M3','M2 W2'], ['. M2','M2 W2'],
    ]) {
      const state = terrainOf(cells);
      const straight = buildChunkTerrain(state,0,0,true,false);
      const preview = buildChunkTerrain(state,0,0,true);
      expect(preview.solid.positions).toEqual(straight.solid.positions);
      expect(preview.under).toEqual(straight.under);
    }
  });
});
