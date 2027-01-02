import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { makeState, setTerrain } from '../../_support/map-state';
import { terrainOf } from '../../_support/terrain-walls';
import { TerrainType } from '../../../core/model/types';
import { createGridUniforms } from '../../../view/map3d/draw/grid-drape';
import { previewMaterial } from '../../../view/map3d/draw/preview-material';
import { toGeometry } from '../../../view/map3d/draw/mesh-upload';
import { buildChunkTerrain } from '../../../view/map3d/geometry/terrain/terrain-geometry';
import type { FallSheet } from '../../../view/map3d/geometry/terrain/terrain-water';
import { TerrainLayer3D } from '../../../view/map3d/layers/terrain-layer';
import { FALL_PROUD, crownOffset, fallPulse, landingOffset } from '../../../view/map3d/geometry/terrain/fall-profile';
import { waterControls } from '../../../view/map3d/water/material';
import { fallField, waterField } from '../../../view/map3d/water/fields';
import { splashGeometry } from '../../../view/map3d/water/splash';

const valley = () => terrainOf(['M2 M2 M2 M2 M2', 'M2 M2 W2 M2 M2', 'M2 M2 W2 M2 M2', '. . W0 . .', '. . W0 . .']);

describe('water preview', () => {
  it('keeps opposing banks and flow aligned across the bucket boundary', () => {
    const state = makeState(32,16);
    for (let x = 13; x < 19; x++) setTerrain(state,x,6,TerrainType.Water,0);
    const sample = (cx: number) => {
      const geo = toGeometry(buildChunkTerrain(state,cx,0).water, 'water');
      waterField(geo,state);
      const p = geo.getAttribute('position'), field = geo.getAttribute('aWaterField');
      const points = new Map<number, number>();
      for (let i = 0; i < p.count; i++) {
        if (p.getX(i) === -.5) points.set(p.getZ(i),field.getY(i));
      }
      geo.dispose();
      return [...points].sort();
    };
    const first = sample(0);
    expect(first).toHaveLength(2);
    expect(first.map(p => p[1]).sort()).toEqual([-1,1]);
    expect(sample(1)).toEqual(first);
  });

  it('turns only the curtain normal before Lambert shading and shares the existing water texture', () => {
    const clock = { value: 0 };
    const compile = (kind: 'water' | 'fall' | 'ocean') => {
      const material = new THREE.MeshLambertMaterial({flatShading:true});
      const undo = previewMaterial(material,kind,clock);
      const shader = {...THREE.ShaderLib.lambert,uniforms:{}} as Parameters<typeof material.onBeforeCompile>[0];
      material.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
      return {shader,undo};
    };
    const pool = compile('water'), drop = compile('fall');
    expect(pool.shader.uniforms.uLattice!.value).toBe(drop.shader.uniforms.uLattice!.value);
    const outer = compile('ocean');
    expect(outer.shader.fragmentShader).toContain('const vec4 vWaterField = vec4(0.,0.,1.,1.)');
    expect(pool.shader.fragmentShader).toContain('varying vec4 vWaterField');
    expect(outer.shader.uniforms.uLattice!.value).toBe(pool.shader.uniforms.uLattice!.value);
    outer.undo();
    const body = drop.shader.fragmentShader;
    const turn = body.indexOf('normal = normalize(mix(normal,roll');
    expect(turn).toBeGreaterThan(body.indexOf('#include <normal_fragment_maps>'));
    expect(turn).toBeLessThan(body.indexOf('#include <lights_lambert_fragment>'));
    expect(pool.shader.fragmentShader).not.toContain('vPulse');
    expect(body).not.toContain('riverCells');
    pool.undo();
    drop.undo();
  });

  it('bounds each caustic neighbour and preserves the first seed for every nearest-site tie', () => {
    const material = new THREE.MeshLambertMaterial();
    const undo = previewMaterial(material,'water',{ value: 0 });
    const shader = {...THREE.ShaderLib.lambert,uniforms:{}} as Parameters<typeof material.onBeforeCompile>[0];
    material.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
    undo();
    const source = shader.fragmentShader.replace(/\s/g,'');
    expect(source).toContain('boolwins=earlier?site.x<=d:site.x<d;');
    const order = [{ id: 4, earlier: false }];
    const calls = /riverNeighbour\(best,tile,uv,time,margin,vec2\((-?\d+\.),(-?\d+\.)\),([^,]+),(true|false)\);/g;
    for (const [,col,row,gap,earlier] of source.matchAll(calls)) {
      const x = Number(col), y = Number(row);
      const axis = (offset: number, name: string) => offset === 0 ? '' : (offset < 0 ? 'lo.' : 'hi.')+name;
      expect(gap).toBe([axis(x,'x'),axis(y,'y')].filter(Boolean).join('+'));
      order.push({ id: 4+x+3*y, earlier: earlier === 'true' });
    }
    expect(order.map(site => site.id).sort()).toEqual([0,1,2,3,4,5,6,7,8]);
    // Each nonempty subset of the nine sites can share the minimum.
    // The exhaustive shader keeps the first such site in row-major order.
    for (let mask = 1; mask < 512; mask++) {
      let winner = -1;
      for (const { id, earlier } of order) {
        if ((mask & (1 << id)) && (winner < 0 || earlier)) winner = id;
      }
      expect(winner).toBe(31-Math.clz32(mask & -mask));
    }
  });

  it('bounds caustic motion only after seeding the centre and keeps both sides of the support', () => {
    const material = new THREE.MeshLambertMaterial();
    const undo = previewMaterial(material,'water',{ value: 0 });
    const shader = {...THREE.ShaderLib.lambert,uniforms:{}} as Parameters<typeof material.onBeforeCompile>[0];
    material.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
    undo();
    material.dispose();
    const source = shader.fragmentShader.replace(/\s/g,'');
    expect(source).toContain('riverSite(tile,vec2(0.),uv,time,0.);');
    expect(source).toContain('riverSite(tile,cell,uv,time,limit);');
    expect(source).toContain('if(limit>0.){vec2gap=max(abs(uv-anchor)-.131,vec2(0.));' +
      'if(dot(gap,gap)>limit)returnvec2(10.,0.);}vec2samplePoint=anchor+.13*sin(time+6.28*r.yx);');
    expect(source).toContain('vec4best=vec4(centre.x,10.,10.,centre.y);');

    // Sweep the entire range of offsets from the unanimated anchor.
    // Include both extrema independently, even though the two oscillators
    // share a clock. An anchor-only cut would lose a moving highlight.
    let rejected = 0, entering = 0, excess = 0;
    for (let i = -36; i <= 36; i++) for (let j = -36; j <= 36; j++) {
      const x = i / 20, y = j / 20;
      const gapSq = Math.max(0,Math.abs(x)-.131)**2 + Math.max(0,Math.abs(y)-.131)**2;
      for (const dx of [-.13,0,.13]) for (const dy of [-.13,0,.13]) {
        const distance = (x-dx)**2 + (y-dy)**2;
        excess = Math.max(excess,gapSq-distance);
        for (const limit of [.12,.52,1.7]) {
          if (gapSq > limit) rejected++;
          if (x*x+y*y > limit && distance < limit && gapSq <= limit) entering++;
        }
      }
    }
    expect(excess).toBe(0);
    expect(rejected).toBeGreaterThan(0);
    expect(entering).toBeGreaterThan(0);
  });

  it('uses the real drop height and flow and retains the classic water footprint', () => {
    const state = valley(), sheets: FallSheet[] = [];
    const classic = buildChunkTerrain(state,0,0);
    const enhanced = buildChunkTerrain(state,0,0,true,true,sheet => sheets.push(sheet));
    expect(sheets).toHaveLength(1);
    expect(enhanced.water).toEqual(classic.water);
    expect(enhanced.fall.index.length).toBeGreaterThan(classic.fall.index.length);
    const geometry = toGeometry(enhanced.fall,'fall');
    fallField(geometry,sheets);
    const f = geometry.getAttribute('aWaterField');
    expect(f.count).toBe(geometry.getAttribute('position').count);
    for (let i = 0; i < f.count; i++) {
      expect(f.getX(i)+f.getY(i)).toBeCloseTo(sheets[0]!.top-sheets[0]!.landing);
      expect(f.getW(i)).toBe(1);
    }
    // The top is a strip, not a line. Sky reflection must be able to
    // taper along it before the water begins to fall.
    const pulse = geometry.getAttribute('aPulse');
    const acrossTop = Array.from({ length: f.count }, (_, i) => i)
      .filter(i => Math.abs(f.getY(i)) < 1e-5)
      .map(i => pulse.getY(i));
    expect(Math.min(...acrossTop)).toBeCloseTo(0);
    expect(Math.max(...acrossTop)).toBeGreaterThan(.06);
    const water = toGeometry(enhanced.water,'water');
    waterField(water,state);
    const flow = water.getAttribute('aFlow');
    expect(Array.from({ length: flow.count }, (_, i) => flow.getY(i))).toContain(1);
    const foam = splashGeometry(sheets);
    expect(foam.getAttribute('position').count).toBeGreaterThan(4);
    expect(foam.getAttribute('position').array.every(Number.isFinite)).toBe(true);
    expect(foam.getAttribute('position').getY(0)).toBeCloseTo(sheets[0]!.landing+.017);
    geometry.dispose();
    water.dispose();
    foam.dispose();
  });

  it('meets the upstream colour mask at both corners of each cardinal drop', () => {
    let grid = ['M2 M2 M2 M2 M2', 'M2 M2 W2 M2 M2', 'M2 M2 W2 M2 M2', '. . W0 . .', '. . W0 . .']
      .map(row => row.split(' '));
    for (let i = 0; i < 4; i++) {
      const state = terrainOf(grid.map(row => row.join(' ')));
      const sheets: FallSheet[] = [];
      const data = buildChunkTerrain(state,0,0,true,true,sheet => sheets.push(sheet));
      const wet = toGeometry(data.water,'water'), drop = toGeometry(data.fall,'fall');
      waterField(wet,state);
      fallField(drop,sheets);
      const joins = (mesh: THREE.BufferGeometry, keep: (slot: number) => boolean) => {
        const point = mesh.getAttribute('position');
        const result = new Set<string>();
        for (let j = 0; j < point.count; j++) {
          if (keep(j)) result.add([point.getX(j),point.getY(j),point.getZ(j)].join(','));
        }
        return result;
      };
      const lip = joins(wet, j => wet.getAttribute('aFlow').getZ(j) === 1);
      const edge = joins(drop, j => Math.abs(drop.getAttribute('aPulse').getY(j)) < .00001
        && Math.abs(drop.getAttribute('aWaterField').getY(j)) < .00001);
      expect(edge.size).toBe(2);
      expect(lip).toEqual(edge);
      wet.dispose();
      drop.dispose();
      grid = grid[0]!.map((_, x) => grid.map(row => row[x]!).reverse());
    }
  });

  it('distinguishes an entire flagged pool from an ordinary one-way lip', () => {
    // A single raised row pours north and south. Its two masks overlap
    // at all four vertices but the two signed flows cancel in each cell.
    const state = terrainOf(['. . . . .', 'M2 W2 W2 W2 M2', 'M1 M1 M1 M1 M1']);
    const sheets: FallSheet[] = [];
    const { water } = buildChunkTerrain(state,0,0,true,true,sheet => sheets.push(sheet));
    expect(sheets).toHaveLength(6);
    const wet = toGeometry(water,'water');
    waterField(wet,state);
    const flow = wet.getAttribute('aFlow');
    for (let i = 0; i < flow.count; ++i) {
      expect(flow.getZ(i)).toBe(1);
      expect(flow.getX(i)).toBe(0);
      expect(flow.getY(i)).toBe(0);
    }
    wet.dispose();
  });

  it('rolls the strongest jets forward without folding the lip or crossing the landing', () => {
    for (const height of [.67, .92, 1, 2, 7]) {
      expect(crownOffset(height,1) - crownOffset(height,0)).toBeGreaterThan(.075);
      let gap = Infinity;
      for (let x=-40; x<=40; x++) {
        for (const [start, end] of [[0,0],[1,0],[0,1],[1,1]] as const) {
          const depths = [.25,.5,.75].map(u => {
            const jet = fallPulse(x+u, -13.5, height+.75);
            const side = 1 - .45*Math.abs(start*(1-u)-end*u);
            const crown = crownOffset(height,jet) * side;
            gap = Math.min(gap,landingOffset(height,jet)*side-crown);
            return FALL_PROUD+crown;
          });
          gap = Math.min(gap,2*Math.min(depths[0]!,depths[2]!)-depths[1]!);
        }
      }
      expect(gap).toBeGreaterThan(.01);
    }
  });

  it('shares curved edges between jets and gives the landing a broken silhouette', () => {
    const state = terrainOf(['M2 M2 M2 M2 M2', 'M2 W2 W2 W2 M2', 'M2 W2 W2 W2 M2', '. W0 W0 W0 .', '. W0 W0 W0 .']);
    const sheets: FallSheet[] = [];
    const { fall } = buildChunkTerrain(state,0,0,true,true,sheet => sheets.push(sheet));
    const forward = sheets.filter(s => s.out[1] === 1).sort((a,b) => a.a[0]-b.a[0]);
    expect(forward.length).toBe(3);
    const seam = Math.max(forward[0]!.a[0], forward[0]!.b[0]);
    function boundary(sheet: FallSheet) {
      const samples = new Set<string>();
      for (let i=sheet.start; i<sheet.end; i++) {
        if (fall.positions[i*3] === seam) samples.add(fall.positions.slice(i*3+1,i*3+3).join(','));
      }
      return samples;
    }
    expect(boundary(forward[0]!).size).toBeGreaterThan(5);
    expect(boundary(forward[0]!)).toEqual(boundary(forward[1]!));
    const middle = forward[1]!;
    const contact = new Set<number>();
    const crown = new Set<number>();
    for (let i=middle.start; i<middle.end; i++) {
      if (fall.positions[i*3+1] === middle.top) crown.add(fall.positions[i*3+2]!);
      if (fall.positions[i*3+1] === middle.landing) contact.add(fall.positions[i*3+2]!);
    }
    expect(contact.size).toBeGreaterThan(2);
    expect(crown.size).toBeGreaterThan(2);
    // At the centre of a run the start of the foam follows each jet's
    // actual lower edge, including the weak jets between visible surges.
    const foam = splashGeometry([middle]);
    const front = foam.getAttribute('aDrop'), centres = foam.getAttribute('position');
    for (let i=0; i<16; i+=4) {
      for (const side of [0,1]) {
        const a = i+side, b = i+3-side;
        const target = centres.getZ(a) + front.getZ(a)*(centres.getZ(b)-centres.getZ(a));
        expect(Math.min(...Array.from(contact,v=>Math.abs(target-v)))).toBeLessThan(.00001);
      }
    }
    foam.dispose();
    const geo = splashGeometry(sheets);
    const drops = geo.getAttribute('aDrop');
    expect(Array.from({length:drops.count},(_,i)=>drops.getW(i))).toContain(2);
    geo.dispose();
  });

  it('tracks physical distance to impact across a foam strip with unequal throws', () => {
    const foam = splashGeometry([{
      start: 0, end: 0, a: [0,1], b: [0,2], out: [-1,0], top: .75, landing: -.17,
      foot: [[-.1,1],[-.4,1.25],[-.17,1.5],[-.23,1.75],[-.13,2]],
    }]);
    const flow = foam.getAttribute('aDirection'), p = foam.getAttribute('position');
    const drops = foam.getAttribute('aDrop');
    // The first diagonal goes from the lip at z=1 to the outer limit
    // at z=1.25. The impact line at its midpoint is x=-.25.
    const distance = (i: number) => (drops.getY(i) - drops.getZ(i)) * -flow.getX(i);
    expect(-flow.getX(2)).toBeCloseTo(-p.getX(2),6);
    expect((distance(0) + distance(2)) / 2).toBeCloseTo(-p.getX(2)/2 - .25,6);
    for (let i=0; i<16; i++) {
      expect(flow.getX(i)).toBeLessThan(0);
      expect(flow.getY(i)).toBe(0);
      expect(drops.getZ(i)).toBeLessThan(1);
    }
    foam.dispose();
  });

  it('keeps the foam continuous across buckets and gives successive drops different impact clusters', () => {
    const strip = (x: number, tier: number): FallSheet => ({
      start: 0, end: 0, a: [x,3*tier], b: [x+1,3*tier],
      out: [0,1], top: tier+1, landing: tier,
    });
    const profile = (tier: number) => {
      const values: number[] = [];
      for (let x = 0; x < 5; x++) {
        const geo = splashGeometry([strip(x,tier)]);
        const pulse = geo.getAttribute('aPulse'), drop = geo.getAttribute('aDrop');
        if (x) expect(pulse.getX(0)).toBe(values.at(-1));
        for (let i = 0; i < pulse.count; i += 4) {
          if (drop.getW(i) === 0) values.push(pulse.getX(i+1));
          if (drop.getW(i) === 3) expect(pulse.getX(i)).toBeGreaterThan(.39);
        }
        geo.dispose();
      }
      expect(Math.max(...values) - Math.min(...values)).toBeGreaterThan(.5);
      return values.map(v => v > .4);
    };
    const tiers = [0,1,2].map(profile);
    expect(tiers[0]).not.toEqual(tiers[1]);
    expect(tiers[1]).not.toEqual(tiers[2]);
  });

  it('extends a turbulent pool beyond the upper chute without splitting adjacent foam strips', () => {
    const strip = (x: number, landing: number) => splashGeometry([{
      start: 0, end: 0, a: [x,0], b: [x+1,0], out: [0,1], top: landing+1, landing,
    }]);
    const downstream = (x: number, landing: number) => {
      const geo = strip(x, landing);
      const p = geo.getAttribute('position'), uv = geo.getAttribute('aDrop');
      // Compare the energy left beyond the actual contact, independent of throw.
      const reach = (i: number) => p.getZ(i)*(1-uv.getZ(i));
      const result = { left: p.getZ(3), right: p.getZ(14), run: [3,6,10,14].map(reach) };
      geo.dispose();
      return result;
    };
    const chute = downstream(0, .75), pool = downstream(0, -.17);
    expect(pool.right).toEqual(downstream(1, -.17).left);
    expect(chute.right).toEqual(downstream(1, .75).left);
    // A single cell can lie in a quiet portion of both falls. Measure
    // the plume across the full three-cell channel.
    const channel = (y: number) => [-1,0,1].flatMap(x => downstream(x, y).run);
    const low = channel(-.17);
    expect(Math.max(...low)).toBeGreaterThan(Math.max(...channel(.75)));
    expect(Math.max(...low)-Math.min(...low)).toBeGreaterThan(.2);
  });

  it('idles when water is culled, turns off spray independently and releases per-bucket buffers', () => {
    const state = valley(), scene = new THREE.Scene();
    const layer = new TerrainLayer3D({
      scene, meshState: () => state, hiddenLayers: () => new Set(), numbersShown: () => false,
      gridUniforms: createGridUniforms(),
    });
    layer.drape();
    layer.buildAll(state);
    layer.setPreview(true,{ value: 0 });
    layer.flush();
    const sprite = scene.children.find(o => (o as THREE.Mesh).material instanceof THREE.ShaderMaterial) as THREE.Mesh;
    const release = vi.spyOn(sprite.geometry,'dispose');
    expect(layer.waterAnimated).toBe(false);
    const wet = scene.children.find(o => (o as THREE.Mesh).material === layer.wetMat) as THREE.Mesh;
    wet.onBeforeRender({} as THREE.WebGLRenderer,scene,new THREE.Camera(),wet.geometry,layer.wetMat,new THREE.Group());
    expect(layer.waterAnimated).toBe(true);
    layer.setWaterOptions({ dynamic: false });
    expect(layer.waterAnimated).toBe(false);
    const curtain = scene.children.find(o => (o as THREE.Mesh).geometry?.hasAttribute('aPulse')
      && (o as THREE.Mesh).material instanceof THREE.MeshLambertMaterial) as THREE.Mesh;
    expect(waterControls(layer.wetMat).value.y).toBe(0);
    expect(waterControls(curtain.material as THREE.Material).value.y).toBe(0);
    expect((sprite.material as THREE.ShaderMaterial).uniforms.uWaterFlags!.value.y).toBe(0);
    layer.setWaterOptions({ waterfall: false });
    expect(layer.flush()).toBe(true);
    expect(release).toHaveBeenCalledOnce();
    expect(scene.children.some(o => (o as THREE.Mesh).material instanceof THREE.ShaderMaterial)).toBe(false);
    layer.setPreview(false,{ value: 0 });
    layer.flush();
    expect(layer.waterAnimated).toBe(false);
    layer.dispose();
  });
});
