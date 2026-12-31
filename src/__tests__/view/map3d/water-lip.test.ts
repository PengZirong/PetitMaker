import * as THREE from 'three';
import { expect, it } from 'vitest';
import { makeState, setTerrain } from '../../_support/map-state';
import { TerrainType } from '../../../core/model/types';
import { WATER_RECESS } from '../../../view/map3d/geometry/coords';
import { crownOffset, landingOffset } from '../../../view/map3d/geometry/terrain/fall-profile';
import { toGeometry } from '../../../view/map3d/draw/mesh-upload';
import { buildChunkTerrain } from '../../../view/map3d/geometry/terrain/terrain-geometry';
import type { FallSheet } from '../../../view/map3d/geometry/terrain/terrain-water';
import { fallField, waterField } from '../../../view/map3d/water/fields';
import { bindWater } from '../../../view/map3d/water/material';

// R65 full-size stills. Measure the original world-space boundaries
// independently of the shader. Pixel centres lie at half coordinates.
function view(eye: THREE.Vector3, yaw: number, pitch: number) {
  const camera = new THREE.PerspectiveCamera(36,16/9,.5,1500);
  camera.position.copy(eye);
  camera.rotation.set(THREE.MathUtils.degToRad(-pitch),THREE.MathUtils.degToRad(yaw),0,'YXZ');
  camera.updateMatrixWorld();
  return camera;
}

it('locates the F-side discontinuity behind the opposed spillways, before the near lip', () => {
  const state = makeState(169,140);
  for (let x=59;x<=63;x++) {
    setTerrain(state,x,31,x===59 || x===63 ? TerrainType.Mountain : TerrainType.Water,2);
    setTerrain(state,x,32,TerrainType.Mountain,1);
  }
  const sheets: FallSheet[] = [];
  const {water,under} = buildChunkTerrain(state,3,1,true,true,s=>sheets.push(s));
  const wet = toGeometry(water,'water');
  waterField(wet,state);
  const flow = wet.getAttribute('aFlow');
  expect(sheets).toHaveLength(6);
  expect(flow.count).toBeGreaterThan(0);
  for (let i=0;i<flow.count;i++) {
    expect([flow.getX(i),flow.getY(i),flow.getZ(i)]).toEqual([0,0,1]);
  }
  const camera = view(new THREE.Vector3(-34.25778319,13,-32.14827890),-28,30);
  const row = (x: number, y: number, z: number) => {
    const project = (u: number) => new THREE.Vector3(u,y,z).project(camera);
    const a = project(-25), b = project(-22);
    return 360*(1-THREE.MathUtils.lerp(a.y,b.y,((x+.5)/640-1-a.x)/(b.x-a.x)));
  };
  expect(under.positions.some((v,i)=>i%3===1 && v===1 && under.positions[i+1]===-39.25)).toBe(true);
  for (const [x,boundary] of [[1085,685],[1110,673],[1130,663]] as const) {
    expect(Math.abs(row(x,1,-39.25)-boundary)).toBeLessThan(.5);
    expect(row(x,1.75,-38.75)-boundary).toBeGreaterThan(4);
  }
  wet.dispose();
});

it('traces K-focus across two unequal falling jets, without an intervening bank', () => {
  const state = makeState(169,140);
  for (let x=58;x<=64;x++) {
    setTerrain(state,x,38,TerrainType.Mountain,1);
    setTerrain(state,x,39,x===58 || x===64 ? TerrainType.Mountain : TerrainType.Water,1);
    if (x<=62) setTerrain(state,x,40,TerrainType.Water,0);
  }
  const sheets: FallSheet[] = [];
  const {fall} = buildChunkTerrain(state,3,2,true,true,s=>sheets.push(s));
  const camera = view(new THREE.Vector3(-28.70451116,6.84393835,-15.74766366),-17,26);
  const face = new THREE.Mesh(toGeometry(fall,'fall'),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
  const ray = new THREE.Raycaster();
  fallField(face.geometry,sheets);
  const trace = (x: number, y: number) => {
    ray.setFromCamera(new THREE.Vector2((x+.5)/640-1,1-(y+.5)/360),camera);
    return ray.intersectObject(face)[0]!;
  };
  const sample = (x: number, y: number) => trace(x,y).point;
  expect(sample(782,275).x).toBeGreaterThan(-22);
  expect(sample(783,275).x).toBeGreaterThan(-22);
  const left = sample(782,279), right = sample(783,279);
  expect(left.x).toBeLessThan(-22);
  expect(right.x).toBeGreaterThan(-22);
  // R83 reached .039 cell across this run. Check all ten rows so
  // simply moving the step away from row 279 cannot pass.
  expect(left.y).toBeGreaterThan(right.y);
  let sum = 0;
  for (let y=275;y<285;y++) {
    const gap = Math.abs(sample(782,y).y-sample(783,y).y);
    expect(gap).toBeLessThan(.023);
    sum += gap;
  }
  expect(sum/10).toBeLessThan(.019);
  // Preserve the R83 shoulder, the transition and the last segment
  // above the splash. Moving earlier arc samples altered these rays.
  for (const [x,y,height] of [
    [779,262,.74630],[780,262,.68267],[781,263,.66771],
    [781,267,.68769],[782,267,.62303],[787,269,.57875],[788,269,.57119],
    [784,295,.22411],
  ] as const) expect(sample(x,y).y).toBeCloseTo(height,4);
  // The upper dark stripe is a separate part of the fold. The old
  // softened envelope misses the recessed jet there. The neighbouring
  // free jet must stay below both bounds.
  const excess = (x: number) => {
    const hit = trace(x,263), {a,b,c} = hit.face!;
    const weights = hit.barycoord!;
    const read = (key: string, component: number) => {
      const values = face.geometry.getAttribute(key);
      return [a,b,c].reduce((s,id,i)=>s+values.getComponent(id,component)*weights.getComponent(i),0);
    };
    const h = read('aWaterField',1), pulse = read('aPulse',0), past = read('aPulse',1);
    const drop = h+read('aWaterField',0)+WATER_RECESS*(1-read('aSprayRise',0));
    const delta = (scale: number, height: number, reach: number) =>
      past-.04-scale*(.11+.204*pulse)-reach*(.06+.626*pulse)*Math.sqrt(height);
    expect(h).toBeLessThan(.086);
    return [delta(.49,h+.041,.67),delta(Math.min(.49,.46*Math.sqrt(drop)),h,.68)] as const;
  };
  const [old,shoulder] = excess(781);
  expect(old).toBeLessThan(.005);
  expect(shoulder).toBeGreaterThan(.025);
  expect(Math.max(...excess(779))).toBeLessThan(0);
  face.geometry.dispose();
  face.material.dispose();
});

it('keeps the crown mist outside an unswept waterfall profile', () => {
  let maxThrow = 0;
  for (const drop of [.67,.75,.92,1,1.75,2,4,8]) for (let i=0;i<=64;i++) {
    const pulse = i/64;
    const run = landingOffset(drop,pulse)-crownOffset(drop,pulse);
    for (let j=1;j<=6;j++) {
      const t = j/6, h = drop*t*t*(1+.87*(.5-pulse)*(1-t)**2);
      const reach = run*t*(1.28-.28*t);
      maxThrow = Math.max(maxThrow,reach/((.06+.626*pulse)*Math.sqrt(h)));
    }
  }
  expect(maxThrow).toBeGreaterThan(.67);
  expect(maxThrow).toBeLessThan(.68);
});

it('restricts the extra optical path to overlapping lips and scatters only the fast rim', () => {
  const shader = (fall: boolean) => {
    const material = new THREE.MeshLambertMaterial();
    const source = { ...THREE.ShaderLib.lambert, uniforms:{} } as Parameters<typeof bindWater>[1];
    bindWater(material,source,fall);
    material.dispose();
    return source.fragmentShader;
  };
  const pool = shader(false), curtain = shader(true);
  expect(pool).toContain('vLip*uWaterFlags.z-lip');
  expect(pool).toContain('smoothstep(.73,.98,abs(eye.y))');
  expect(pool).toContain('waterOpacity*crossing');
  expect(pool).toContain('layers += spray*(1.+waterOpacity*layers)');
  expect(curtain).toContain('rim*surge*(1.-smoothstep(.09,.27,air))');
  expect(pool).toContain('clamp(-dot(eye.xz,vFlow)');
  expect(pool).toContain('(mix(layers,crest,carry)+waterOpacity*layers*crest)/(1.+crossTerm)');
  expect(curtain).toContain('smoothstep(.005,.081,past-freeRun)');
  expect(curtain).toContain('smoothstep(.005,.049,past-reach)');
  expect(curtain).toContain('1.-smoothstep(.086,.186,h)');
  expect(curtain).not.toContain('float crossing');
});

it('keeps the downstream spray transition bounded at partial coverage', () => {
  for (const a of [0,.03,.25,.5,.75,1]) {
    const gain = (layers: number) => (1+layers)/(1+a*layers);
    for (const wave of [0,.5,1]) {
      const spray = a*(12+6*wave);
      const crest = 14+spray*(1+14*a);
      expect(1+a*crest).toBeCloseTo((1+14*a)*(1+a*spray),12);
      const start = a*gain(2), end = a*gain(crest);
      for (const coverage of [0,.2,.5,.8,1]) {
        const path = (THREE.MathUtils.lerp(2,crest,coverage)+a*2*crest)/(1+a*THREE.MathUtils.lerp(crest,2,coverage));
        const alpha = a*gain(path);
        expect(alpha).toBeCloseTo(THREE.MathUtils.lerp(start,end,coverage),12);
        expect(alpha).toBeGreaterThanOrEqual(start-1e-12);
        expect(alpha).toBeLessThanOrEqual(end+1e-12);
        expect(alpha).toBeCloseTo(1-(1-a)*((1-coverage)/(1+2*a)+coverage/(1+a*crest)),12);
      }
    }
  }
});

it('recognises the full lip beside a recessed spillway in every direction', () => {
  // The bank vector is half the sum of the dry quadrants. Exactly one
  // dry quadrant on the downstream side marks the end of the long lip.
  // Refill that quadrant and there must be no compensation at either end.
  for (const east of [true,false]) for (const sign of [-1,1]) for (const filled of [false,true]) {
    const state = makeState(17,16);
    const put = (across: number, row: number, kind: TerrainType, tier: number) => {
      const along = 8+row*sign;
      setTerrain(state,east ? along : across,east ? across : along,kind,tier);
    };
    for (let i=6;i<=9;i++) {
      put(i,-1,TerrainType.Mountain,1);
      put(i,0,i===7 || i===8 ? TerrainType.Water : TerrainType.Mountain,1);
    }
    put(7,1,TerrainType.Water,0);
    if (filled) put(8,1,TerrainType.Water,0);
    const wet = toGeometry(buildChunkTerrain(state,0,0,true,true,()=>{}).water,'water');
    waterField(wet,state);
    const p = wet.getAttribute('position'), f = wet.getAttribute('aFlow'), w = wet.getAttribute('aWaterField');
    const tips: number[][] = [];
    for (let i=0;i<p.count;i++) {
      const downstream = w.getX(i)*f.getX(i)+w.getY(i)*f.getY(i);
      if (!f.getZ(i) || w.getZ(i)!==0 || w.getW(i)!==.75 || downstream!==.5) continue;
      const x = p.getX(i)+8.5, z = p.getZ(i)+8;
      tips.push([east ? z : x,east ? x : z]);
    }
    expect(tips).toEqual(filled ? [] : [[7.5,8+.5*sign]]);
    wet.dispose();
  }
});

it('aligns the two headwater ramps before tinting without extending the falling sheet', () => {
  const material = new THREE.MeshLambertMaterial();
  const shader = (fall: boolean, ocean = false) => {
    const source = { ...THREE.ShaderLib.lambert, uniforms:{} } as Parameters<typeof bindWater>[1];
    bindWater(material,source,fall,ocean);
    return source;
  };
  const pool = shader(false);
  expect(pool.vertexShader).toContain('aWaterField.w == .75');
  expect(pool.vertexShader).toContain('dot(aWaterField.xy,aFlow.xy) == .5');
  expect(pool.fragmentShader).toContain('abs(fract(p+uGridOff)-.5)');
  const scale = pool.fragmentShader.indexOf(`lip = min(1.,lip/(1.-${WATER_RECESS}*notch))`);
  expect(scale).toBeGreaterThan(pool.fragmentShader.indexOf('float lip = vLip'));
  expect(scale).toBeLessThan(pool.fragmentShader.indexOf('float arcLine = lip'));
  expect(shader(false,true).fragmentShader).toContain('const float vLipNotch = 0.');
  expect(shader(true).fragmentShader).not.toContain('vLipNotch');
  material.dispose();
  // At the shared edge the full-length interpolant reaches .75 at
  // the start of the recessed curtain. Past the corner it saturates.
  const smooth = THREE.MathUtils.smoothstep;
  for (const run of [.56,.62,.68,.75,.85,1]) {
    const corrected = (across: number) => {
      const tip = Math.min(run,1-across);
      const edge = Math.min(across,1-across);
      const notch = smooth(tip,.4,.56)*(1-smooth(edge,0,.4));
      return Math.min(1,run/(1-WATER_RECESS*notch));
    };
    expect(corrected(0)).toBeCloseTo(Math.min(1,run/(1-WATER_RECESS)),10);
    for (const distance of [.4,.55,.7,.9,1]) expect(corrected(distance)).toBe(run);
  }
});
