import { describe, expect, it } from 'vitest';
import { terrainOf } from '../../_support/terrain-walls';
import { makeState, setTerrain } from '../../_support/map-state';
import { TerrainType } from '../../../core/model/types';
import { GROUND_SLAB_Y, WATER_RECESS, waterSurfaceY } from '../../../view/map3d/geometry/coords';
import { emptyMesh } from '../../../view/map3d/geometry/mesh-emit';
import { joinFallColumns } from '../../../view/map3d/geometry/terrain/fall-join';
import { buildChunkTerrain } from '../../../view/map3d/geometry/terrain/terrain-geometry';
import { surfaceAt } from '../../../view/map3d/geometry/terrain/pick';
import type { MeshData } from '../../../view/map3d/geometry/types';
import { toGeometry } from '../../../view/map3d/draw/mesh-upload';
import { splashGeometry } from '../../../view/map3d/water/splash';
import { fallField } from '../../../view/map3d/water/fields';
import type { FallSheet } from '../../../view/map3d/geometry/terrain/terrain-water';

type Point = [number, number];
function sideTriangles(mesh: MeshData, east: boolean) {
  const faces: Point[][] = [];
  const { positions, index } = mesh;
  for (let i=0;i<index.length;i+=3) {
    const tri = index.slice(i,i+3);
    // The seam between cells 15 and 16 is at -0.5 on the terrain grid.
    if (tri.every(k => positions[3*k+(east ? 2 : 0)] === -.5)) {
      faces.push(tri.map((k): Point => [positions[3*k+1]!,positions[3*k+(east ? 0 : 2)]!]));
    }
  }
  return faces;
}

function area(a: Point, b: Point, p: Point) {
  return (b[0]-a[0])*(p[1]-a[1]) - (b[1]-a[1])*(p[0]-a[0]);
}

describe('adjacent waterfall profiles', () => {
  it('continues the submerged liner once where two recessed jets land on water and a dry terrace', () => {
    for (const east of [true,false]) for (const sign of [-1,1]) {
      const state = makeState(32,32);
      const put = (across: number, row: number, type: TerrainType, tier: number) => {
        const along = 16 + row*sign;
        setTerrain(state,east ? along : across,east ? across : along,type,tier);
      };
      for (let x=14;x<=17;x++) {
        put(x,-1,TerrainType.Mountain,2);
        put(x,0,x===15 || x===16 ? TerrainType.Water : TerrainType.Mountain,2);
        put(x,1,x===15 ? TerrainType.Water : TerrainType.Mountain,1);
        put(x,2,x===15 ? TerrainType.Water : TerrainType.Mountain,1);
      }
      // The two jets are in different buckets. The lower basin owns
      // only the missing quarter-cell, from its bed to its waterline.
      const liners = (bucket: number) => {
        const mesh = buildChunkTerrain(state,east ? 1 : bucket,east ? bucket : 1,true,true,()=>{}).under;
        return sideTriangles(mesh,east).filter(tri => tri.every(([h,d]) =>
          d*sign >= .5-WATER_RECESS && d*sign <= .5 && h <= waterSurfaceY(1)));
      };
      const wet = liners(0);
      expect(wet).toHaveLength(2);
      expect(liners(1)).toHaveLength(0);
      const covered = wet.reduce((sum,t) => sum + Math.abs(area(t[0]!,t[1]!,t[2]!))*.5,0);
      expect(covered).toBeCloseTo(WATER_RECESS*(waterSurfaceY(1)-GROUND_SLAB_Y));
      put(16,1,TerrainType.Water,1);
      expect(liners(0)).toHaveLength(0);
      expect(liners(1)).toHaveLength(0);
    }
  });

  it('keeps a confined chute close to its walls and lets exposed end jets tuck inwards', () => {
    for (const bank of ['M1','.']) {
      const state = terrainOf(['M2 M2 M2 M2 M2','M2 W2 W2 W2 M2',
        bank+' W1 W1 W1 '+bank, bank+' W1 W1 W1 '+bank]);
      const sheets: FallSheet[] = [];
      buildChunkTerrain(state,0,0,true,true,sheet => sheets.push(sheet));
      const front = sheets.filter(s => s.top === waterSurfaceY(2) && s.out[1] === 1);
      expect(front).toHaveLength(3);
      const gaps = front.flatMap(s => [Math.abs(s.a[0]-s.foot![0]![0]),
        Math.abs(s.b[0]-s.foot!.at(-1)![0])]).filter(gap => gap > 0);
      expect(gaps).toHaveLength(2);
      for (const gap of gaps) {
        if (bank === 'M1') expect(gap).toBeLessThan(.025);
        else expect(gap).toBeGreaterThan(.10);
      }
    }
  });

  it('closes a flush-to-recessed lip once across a bucket boundary in every orientation', () => {
    for (const east of [true,false]) for (const sign of [-1,1]) {
      const state = makeState(32,32);
      const put = (across: number, row: number, type: TerrainType, tier: number) => {
        const along = 16+row*sign;
        setTerrain(state,east ? along : across,east ? across : along,type,tier);
      };
      for (let x=14;x<=17;x++) {
        put(x,-1,TerrainType.Mountain,1);
        put(x,0,x===15 || x===16 ? TerrainType.Water : TerrainType.Mountain,1);
      }
      put(15,1,TerrainType.Water,0); // first jet into water, second onto dry land
      const sample = () => surfaceAt(state,east ? sign : -1,east ? -1 : sign);
      const before = sample();
      expect(before?.kind).toBe('water');
      for (const bucket of [0,1]) {
        const cx = east ? 1 : bucket, cy = east ? bucket : 1;
        const classic = buildChunkTerrain(state,cx,cy);
        const curved = buildChunkTerrain(state,cx,cy,true,true,()=>{});
        expect(sideTriangles(classic.fall,east)).toHaveLength(0);
        expect(curved.fall.alpha).toHaveLength(curved.fall.positions.length/3);
        const panels = sideTriangles(curved.fall,east);
        if (!bucket) {
          expect(panels).toHaveLength(0);
          continue;
        }
        const probe: Point = [.729,sign*.525];
        const intersections = panels.filter(triangle => {
          const signs = triangle.map((v,i)=>area(v,triangle[(i+1)%3]!,probe));
          return signs.every(s=>s>=0) || signs.every(s=>s<=0);
        });
        expect(intersections).toHaveLength(1);
        // Intersect the real panel edges at one world height, not
        // equal arc indices (the two jets have different flight times).
        const middle: number[] = [];
        for (const tri of panels) {
          tri.forEach(([h,d],i) => {
            const [y,z] = tri[(i+1)%3]!;
            if ((h > .52) !== (y > .52)) middle.push(d+(.52-h)*(z-d)/(y-h));
          });
        }
        expect(middle.length).toBeGreaterThanOrEqual(2);
        const span = Math.max(...middle) - Math.min(...middle);
        expect(span).toBeGreaterThan(0);
        expect(span).toBeLessThan(.017);
        // The gap remains open at the lip but narrows once the two
        // columns reach the dry bank, in all four flow directions.
        const bank = panels.flat().filter(([h]) => h === GROUND_SLAB_Y).map(([,d]) => d);
        const gap = Math.max(...bank) - Math.min(...bank);
        expect(gap).toBeGreaterThan(0);
        expect(gap).toBeLessThan(WATER_RECESS/5);
        expect(sideTriangles(curved.water,east)).toHaveLength(0);
      }
      expect(sample()).toEqual(before);
    }
  });

  it('carries one discharge profile through a lip step while keeping the two real landings', () => {
    const state = terrainOf(['M1 M1 M1 M1 M1', 'M1 W1 W1 W1 M1', '. W0 . W0 .']);
    const sheets: FallSheet[] = [];
    const { fall } = buildChunkTerrain(state,0,0,true,true,s => sheets.push(s));
    const geo = toGeometry(fall,'fall');
    fallField(geo,sheets);
    const position = geo.getAttribute('position'), pulse = geo.getAttribute('aPulse');
    const lift = geo.getAttribute('aSprayRise'), field = geo.getAttribute('aWaterField');
    const recessed = sheets.find(s => s.joins?.length === 2)!;
    const peers = sheets.filter(s => s !== recessed && s.out[1] === 1);
    expect(peers).toHaveLength(2);
    for (const neighbour of peers) {
      const lip = [recessed.a[0], recessed.b[0]].find(x => x === neighbour.a[0] || x === neighbour.b[0])!;
      const end = (s: FallSheet) => s.foot![s.a[0] === lip ? 0 : s.foot!.length-1]!;
      const advance = end(neighbour)[1] - end(recessed)[1];
      expect(recessed.source).toBe(neighbour.source);
      expect(recessed.landing).toBeGreaterThan(neighbour.landing);
      expect(advance).toBeGreaterThan(0);
      expect(advance).toBeLessThan(neighbour.a[1] - recessed.a[1]);
      const flow = new Set<number>();
      for (const s of [recessed, neighbour]) {
        let landing = Infinity;
        for (let i = s.start; i < s.end; i++) {
          if (s === neighbour && Math.abs(position.getX(i)-lip) > .5) expect(lift.getX(i)).toBe(0);
          if (position.getX(i) !== lip) continue;
          flow.add(pulse.getX(i));
          if (!pulse.getZ(i)) landing = Math.min(landing, position.getY(i));
          // The original heights stay distinct but the aeration front
          // meets at the higher impact across the full connector.
          const surface = position.getY(i)-field.getX(i)+WATER_RECESS*lift.getX(i);
          expect(surface).toBeCloseTo(recessed.landing,3);
        }
        expect(landing).toBeCloseTo(s.landing, 6);
      }
      expect(flow.size).toBe(1);
    }
    geo.dispose();
  });

  it('anchors foam to tucked corners and both sides of a stepped jet without extra spray quads', () => {
    const state = terrainOf(['M1 M1 M1 M1 M1', 'M1 W1 W1 W1 M1', '. W0 . W0 .']);
    const sheets: FallSheet[] = [];
    const { fall } = buildChunkTerrain(state,0,0,true,true,sheet => sheets.push(sheet));
    const jets = sheets.filter(s => s.out[1]===1);
    expect(jets).toHaveLength(3);
    const geo = toGeometry(fall,'fall');
    fallField(geo,sheets);
    const edge = geo.getAttribute('aPulse');
    for (const jet of jets) {
      expect(jet.rims).toEqual([true,true]);
      const foam = splashGeometry([jet]);
      const plain = splashGeometry([{...jet,rims:undefined}]);
      expect(foam.index!.count).toBeLessThanOrEqual(plain.index!.count);
      const p = foam.getAttribute('position'), uv = foam.getAttribute('aDrop');
      const feather: number[] = [];
      for (let k=16;k<p.count;k++) if (uv.getX(k)<0) {
        expect(uv.getW(k)).toBe(0);
        feather.push(p.getX(k));
      }
      // Only the two outer jets tuck against a real bank. The centre
      // owns two shifted joins but neither may be feathered across.
      if (jet.joins?.length===2) expect(feather).toHaveLength(0);
      else {
        expect(feather).toHaveLength(2);
        expect(feather[0]).toBe(feather[1]);
        expect([jet.a[0],jet.b[0]]).toContain(feather[0]);
      }
      const lobes: number[] = [];
      for (let j=16;j<p.count;j+=4) if (uv.getW(j)===3) lobes.push(p.getX(j));
      for (const i of [0,14]) {
        const near = i ? 13 : 0, far = i ? 14 : 3;
        const x = p.getX(near), z = p.getZ(near)+(p.getZ(far)-p.getZ(near))*uv.getZ(near);
        expect(lobes).toContain(x);
        let shared = false;
        for (let k=jet.start;k<jet.end;k++) {
          if (Math.abs(x-fall.positions[k*3]!)>1e-5 || Math.abs(z-fall.positions[k*3+2]!)>1e-5
            || fall.positions[k*3+1]!==jet.landing) continue;
          shared = true;
          expect(edge.getW(k)).toBeCloseTo(1,5);
        }
        expect(shared).toBe(true);
      }
      plain.dispose();
      foam.dispose();
    }
    geo.dispose();
  });

  it('joins falls of equal setback only when their landing surfaces differ', () => {
    const panel = (right: string) => {
      // 5 columns put the boundary of cells 2 and 3 at x=0.
      const state = terrainOf(['M2 M2 M2 M2 M2', 'M2 M2 W2 W2 M2', '. . W1 '+right+' .']);
      const { fall } = buildChunkTerrain(state,0,0,true,true,()=>{});
      let count = 0;
      for (let i=0; i<fall.index.length; i+=3) {
        if (fall.index.slice(i,i+3).every(k=>fall.positions[k*3]===0)) count++;
      }
      return count;
    };
    expect(panel('W1')).toBe(0);
    expect(panel('M1')).toBeGreaterThan(0);
  });

  it('borrows both adjacent streams at panel boundaries even when the centre has two joins', () => {
    const state = terrainOf(['M1 M1 M1 M1 M1', 'M1 W1 W1 W1 M1', '. W0 . W0 .']);
    const sheets: FallSheet[] = [];
    const { fall } = buildChunkTerrain(state,0,0,true,true,sheet => sheets.push(sheet));
    const middle = sheets.find(s=>s.joins?.length === 2)!;
    expect(middle).toBeDefined();
    const geo = toGeometry(fall,'fall');
    fallField(geo,sheets);
    const p = geo.getAttribute('position'), field = geo.getAttribute('aWaterField');
    const pulse = geo.getAttribute('aPulse');
    const column = new Map<string,number>();
    const key = (i: number) => [p.getX(i),p.getY(i),p.getZ(i)].join(',');
    for (let i=0;i<p.count;i++) if (!pulse.getZ(i)) column.set(key(i),i);
    for (const panel of middle.joins!) {
      const checked = new Set<string>();
      for (let i=panel.start;i<panel.start+panel.weights.length;i++) {
        const j = column.get(key(i));
        if (j === undefined) continue;
        expect(field.getX(i)).toBeCloseTo(field.getX(j),5);
        expect(pulse.getX(i)).toBeCloseTo(pulse.getX(j),5);
        expect(pulse.getY(i)).toBeCloseTo(pulse.getY(j),5);
        expect([1,2]).toContain(pulse.getZ(i));
        checked.add(key(i));
      }
      expect(checked.size).toBe(14);
    }
    geo.dispose();
  });

  it('splits a crossing instead of doubling transparent fragments', () => {
    const mesh = emptyMesh();
    joinFallColumns(mesh,[[-.5,1,0],[-.5,0,1]],[[-.5,1,1],[-.5,0,0]],[0,1],[1,1,1]);
    const faces = sideTriangles(mesh,false);
    expect(faces).toHaveLength(2);
    for (const tri of faces) {
      expect(tri).toContainEqual([.5,.5]);
      expect(Math.abs(area(tri[0]!,tri[1]!,tri[2]!))).toBeCloseTo(.5);
    }
  });
});
