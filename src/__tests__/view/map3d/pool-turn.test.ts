import { expect, it } from 'vitest';
import { TerrainType } from '../../../core/model/types';
import { buildChunkTerrain } from '../../../view/map3d/geometry/terrain/terrain-geometry';
import { waterField } from '../../../view/map3d/water/fields';
import { toGeometry } from '../../../view/map3d/draw/mesh-upload';
import { surfaceAt } from '../../../view/map3d/geometry/terrain/pick';
import { makeState, setTerrain } from '../../_support/map-state';
import { terrainOf } from '../../_support/terrain-walls';

type Point = [number,number,number];
const key = (p: Point) => p.map(n=>Math.round(n*1e6)).join(',');

it('wraps four adjacent raised pools around a dry square, even across a four-way bucket split', () => {
  const state = makeState(32,32);
  for (let i=13;i<=19;i++) for (let j=13;j<=19;j++) {
    setTerrain(state,i,j,i===16 && j===16 ? TerrainType.Mountain : TerrainType.Water,2);
  }
  const sample = () => surfaceAt(state,-.47,-.47);
  const original = sample();
  const edges = new Map<string,number>();
  const wall = new Set<string>(), liners = new Set<string>(), corners = new Set<string>();
  const inside = ([x,,z]:Point) => Math.max(Math.abs(x),Math.abs(z))<=.5;
  let area = 0;
  for (const cx of [0,1]) for (const cy of [0,1]) {
    const before = buildChunkTerrain(state,cx,cy,true,false,()=>{});
    const { solid,under,water,fall } = buildChunkTerrain(state,cx,cy,true,true,()=>{});
    expect(fall).toEqual(before.fall);
    expect(solid.uv!.length).toBe(2*solid.positions.length/3);
    expect(water.alpha!.length).toBe(water.positions.length/3);
    const pool = toGeometry(water,'water');
    waterField(pool,state);
    const field = pool.getAttribute('aWaterField');
    for (const mesh of [solid,under,water]) {
      for (let i=0;i<mesh.index.length;i+=3) {
        const tri = mesh.index.slice(i,i+3).map(k=>mesh.positions.slice(k*3,k*3+3) as Point);
        const [a,b,c] = tri as [Point,Point,Point];
        if (mesh===under) {
          if (tri.some(p=>p[1]===1)) {
            for (const p of tri) if (p[1]===1.75 && inside(p)) liners.add(key(p));
          }
          continue;
        }
        if (!tri.every(inside)) continue;
        const dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2];
        const ex=c[0]-a[0], ey=c[1]-a[1], ez=c[2]-a[2];
        const up=dz*ex-dx*ez;
        expect(Math.hypot(up,dy*ez-dz*ey,dx*ey-dy*ex)).toBeGreaterThan(1e-8);
        expect(up).toBeGreaterThanOrEqual(-1e-8);
        if (mesh===water) {
          area+=up/2;
          for (const k of mesh.index.slice(i,i+3)) {
            const x = water.positions[k*3]!, z = water.positions[k*3+2]!;
            if (Math.abs(x)===.5 && Math.abs(z)===.5) continue;
            expect(field.getW(k)).toBe(.5);
            expect(Math.hypot(field.getX(k), field.getY(k))).toBeCloseTo(1);
            expect(x*field.getX(k)+z*field.getY(k)).toBeLessThan(0);
          }
          for (const p of tri) {
            expect(p[1]).toBe(1.75);
            if (Math.min(Math.abs(p[0]),Math.abs(p[2]))===.5) corners.add(key(p));
          }
          continue;
        }
        for (let j=0;j<3;j++) {
          const p=tri[j]!, q=tri[(j+1)%3]!;
          if (p[1]===1) wall.add(key([p[0],1.75,p[2]]));
          if (p[1]===1 && q[1]===1) continue;
          const k = [key(p),key(q)].sort().join('/');
          edges.set(k,(edges.get(k)??0)+1);
        }
      }
    }
  }
  expect(corners.size).toBe(4);
  expect(area).toBeCloseTo(.44**2*(4-8*Math.sin(Math.PI/8)),5);
  expect(wall.size).toBe(20);
  expect(wall).toEqual(liners);
  expect([...edges].filter(([,n])=>n!==2)).toEqual([]);
  expect(sample()).toEqual(original);
});

it('requires all three waters at one level, with no cuts or patches', () => {
  for (const grid of [
    ['M2 W2','W2 W1'],['M2 W2','W2 W2[f/s/s/s]'],
    ['M2 W2','W1 W2'],['M2 W2[f/s/s/s]','W2 W2'],
    ['M2p1[f/e/e/e] W2','W2 W2'],['M2[f/s/s/s] W2','W2 W2'],
  ]) {
    const state = terrainOf(grid);
    const before = buildChunkTerrain(state,0,0,true,false);
    const after = buildChunkTerrain(state,0,0,true,true);
    expect(after.water).toEqual(before.water);
    expect(after.under).toEqual(before.under);
  }
});
