import * as THREE from 'three';
import { expect, it } from 'vitest';
import { makeState, setTerrain } from '../../_support/map-state';
import { TerrainType } from '../../../core/model/types';
import { toGeometry } from '../../../view/map3d/draw/mesh-upload';
import { buildChunkTerrain } from '../../../view/map3d/geometry/terrain/terrain-geometry';
import type { FallSheet } from '../../../view/map3d/geometry/terrain/terrain-water';
import { waterField } from '../../../view/map3d/water/fields';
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
  const {fall} = buildChunkTerrain(state,3,2,true,true,()=>{});
  const camera = view(new THREE.Vector3(-28.70451116,6.84393835,-15.74766366),-17,26);
  const face = new THREE.Mesh(toGeometry(fall,'fall'),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
  const ray = new THREE.Raycaster();
  const sample = (x: number, y: number) => {
    ray.setFromCamera(new THREE.Vector2((x+.5)/640-1,1-(y+.5)/360),camera);
    return ray.intersectObject(face)[0]!.point;
  };
  expect(sample(782,275).x).toBeGreaterThan(-22);
  expect(sample(783,275).x).toBeGreaterThan(-22);
  const left = sample(782,279), right = sample(783,279);
  expect(left.x).toBeLessThan(-22);
  expect(right.x).toBeGreaterThan(-22);
  expect(left.y-right.y).toBeCloseTo(.032,2);
  face.geometry.dispose();
  face.material.dispose();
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
