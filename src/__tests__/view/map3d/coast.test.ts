import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { makeState, setZone, setTerrain } from '../../_support/map-state';
import { TerrainType } from '../../../core/model/types';
import { GRASS_ZONE, OFF_MAP_ZONE, RIM_ZONE, SAND_ZONE } from '../../../core/game/zones';
import { createGridUniforms } from '../../../view/map3d/draw/grid-drape';
import { TerrainLayer3D } from '../../../view/map3d/layers/terrain-layer';
import { CoastField } from '../../../view/map3d/water/coast';
import { bindWater } from '../../../view/map3d/water/material';

it('carries a continuous signed shelf beyond the outer cells, without uploads for inland river edits', () => {
  const state = makeState(32, 16);
  for (let x=0; x<32; x++) setZone(state,x,15,OFF_MAP_ZONE);
  const field = new CoastField(state);
  const { width, height, data } = field.texture.image;
  expect(field.texture.format).toBe(THREE.RGBAFormat);
  const value = (x: number,y: number) => data[4*((y+(height-16)/2)*width+x+(width-32)/2)]!;
  expect(value(16,12)).toBeLessThan(value(16,14));
  expect(value(16,14)).toBeLessThan(128);
  expect(value(16,15)).toBeGreaterThan(128);
  expect(value(16,15)).toBeLessThan(value(16,16));
  expect(value(16,16)).toBeLessThan(value(16,20));
  expect(value(16,15)).toBe(value(15,15));
  const version = field.texture.version;
  setTerrain(state,17,5,TerrainType.Water,0);
  field.updateBucket(state,1,0);
  field.flush();
  expect(field.texture.version).toBe(version);
  setZone(state,16,14,OFF_MAP_ZONE);
  field.updateBucket(state,1,0);
  field.flush();
  expect(field.texture.version).toBe(version+1);
  expect(value(16,14)).toBeGreaterThan(128);
  field.dispose();
});

it('shares one texture per scene and releases it once on each exit and direct HQ disposal', () => {
  const state = makeState(8,8);
  const layer = new TerrainLayer3D({
    scene: new THREE.Scene(), meshState: () => state, hiddenLayers: () => new Set(),
    numbersShown: () => false, gridUniforms: createGridUniforms(),
  });
  layer.drape();
  layer.buildAll(state);
  const key = layer.wetMat.customProgramCacheKey();
  const compile = (material: THREE.Material) => {
    const shader = { ...THREE.ShaderLib.lambert, uniforms:{} } as Parameters<THREE.Material['onBeforeCompile']>[0];
    material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    return shader.uniforms.uCoast?.value as THREE.DataTexture | undefined;
  };
  expect(compile(layer.wetMat)).toBeUndefined();
  const clock = { value: 0 };
  for (let i=0;i<3;i++) {
    layer.setPreview(true,clock);
    const texture = compile(layer.wetMat)!;
    expect(texture).toBeInstanceOf(THREE.DataTexture);
    expect(compile(layer.opaqueMat)).toBe(texture);
    const dispose = vi.spyOn(texture,'dispose');
    if (i === 2) layer.dispose();
    else layer.setPreview(false,clock);
    expect(dispose).toHaveBeenCalledOnce();
    expect(layer.wetMat.customProgramCacheKey()).toBe(key);
    expect(compile(layer.wetMat)).toBeUndefined();
  }
});

it('preserves water depth, lighting and open-sea samples across the HQ frame seam', () => {
  const state = makeState(8,8);
  state.template.chunkGrid = { origin: { x: -4, y: -4 }, columns: 1, rows: 1 };
  for (let x = 0; x < 8; x++) setZone(state,x,7,OFF_MAP_ZONE);
  const scene = new THREE.Scene();
  const layer = new TerrainLayer3D({
    scene, meshState: () => state, hiddenLayers: () => new Set(),
    numbersShown: () => false, gridUniforms: createGridUniforms(),
  });
  layer.drape();
  layer.buildAll(state);
  const frame = scene.children.find(m => m instanceof THREE.Mesh &&
    m.material.customProgramCacheKey().includes('sea-edge') && m.geometry.hasAttribute('aWaterField')) as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  const time = { value: 0 };
  const original = frame.geometry;
  for (const enabled of [false, true, false, true]) {
    layer.setPreview(enabled,time);
    layer.flush();
    const inner = scene.children.find(m => m instanceof THREE.Mesh && m.material === layer.wetMat) as THREE.Mesh;
    expect(frame.geometry === original).toBe(!enabled);
    if (enabled) {
      const p = frame.geometry.getAttribute('position');
      const xs = new Set<number>();
      for (let i = 0; i < p.count; i++) if (p.getZ(i) === 4) xs.add(p.getX(i));
      for (let x = -4; x <= 4; x++) expect(xs.has(x)).toBe(true);
    }
    expect(frame.receiveShadow).toBe(inner.receiveShadow);
    expect(frame.material.depthWrite).toBe(enabled && layer.wetMat.depthWrite);
    expect(frame.material.alphaTest).toBe(enabled ? 1 / 255 : 0);
    if (!enabled) continue;
    const pos = inner.geometry.getAttribute('position');
    const samples = Array.from({ length: pos.count }, (_, i) => i).filter(i => pos.getZ(i) === 4);
    expect(samples.length).toBeGreaterThan(0);
    const sample = (geometry: THREE.BufferGeometry, i: number) => {
      const field = geometry.getAttribute('aWaterField');
      return [field.getX(i),field.getY(i),field.getZ(i),field.getW(i)];
    };
    const openSea = sample(frame.geometry,0);
    expect(openSea).toEqual([0,0,1,1]);
    for (const i of samples) expect(sample(inner.geometry,i)).toEqual(openSea);
  }
  layer.dispose();
});

it('shares a filtered daylight swell across the sea seam without moving the swash', () => {
  const fragment = (fall: boolean, ocean: boolean) => {
    const mat = new THREE.MeshLambertMaterial();
    const shader = { ...THREE.ShaderLib.lambert, uniforms:{} } as Parameters<typeof bindWater>[1];
    bindWater(mat,shader,fall,ocean);
    mat.dispose();
    return shader.fragmentShader;
  };
  const source = fragment(false,false), frame = fragment(false,true);
  const wind = (s: string) => s.slice(s.indexOf('float windFold'),s.indexOf('if (nearBeach >='));
  const waves = wind(source);
  expect(waves).toBe(wind(frame));
  expect(fragment(true,false)).not.toContain('windFold');
  expect(source).toMatch(/!defined\(HQ_FRESH_WATER\)[\s\S]*if \(sea > 0\.\)[\s\S]*float windFold/);
  expect(source).toContain('float t = uStreamTime * uWaterFlags.y');
  expect(waves).toContain('uSceneStyle.x > .5 && uSceneStyle.y < .5 && directionalLights[0].color.g > 2.20');
  expect(waves).not.toMatch(/texture|meadowNoise|coastDistance|cameraPosition|uStreamTime/);
  expect(waves).toContain('smoothstep(.85,1.65,nearBeach)*sea');
  expect(source).toContain('windFold*smoothstep(1.48,2.42,nearBeach)');
  expect(source).toMatch(/float swellFront = [^;]*fold;[\s\S]*float crestLight = [^;]*fold/);
  expect(source).toContain('(.014+.28*fresnel)*uWaterFlags.w');
  // Once the old gradient fades out, bound the phase change across
  // one pixel, including both extrema of the first sine's derivative.
  const dirs = [...waves.matchAll(/dot\(p,vec2\(([-.\d]+),([-.\d]+)\)\)/g)];
  expect(dirs).toHaveLength(2);
  const [a,b] = dirs.map(d => new THREE.Vector2(Number(d[1]),Number(d[2]))) as [THREE.Vector2,THREE.Vector2];
  const bend = Number(/\+([.\d]+)\*rise\)/.exec(waves)![1]);
  const cutoff = Number(/1\.-smoothstep\([.\d]+,([.\d]+),footprint\)/.exec(waves)![1]);
  expect(cutoff).toBeGreaterThan(.34);
  for (const sign of [-1,1]) {
    expect(cutoff*b.clone().addScaledVector(a,sign*bend).length()).toBeLessThan(Math.PI);
  }
});

it('blends grass quarters into sand across bucket seams without changing the waterline', () => {
  const state = makeState(32, 16);
  for (let y = 0; y < 16; y++) {
    setZone(state, 16, y, RIM_ZONE);
    for (let x = 17; x < 32; x++) setZone(state, x, y, SAND_ZONE);
  }
  const field = new CoastField(state);
  const { width, height, data } = field.texture.image;
  const offset = (x: number) => 4 * ((height / 2) * width + x + (width - 32) / 2);
  const land = (x: number) => data[offset(x) + 1]!;
  expect(land(14)).toBe(0);
  expect(land(15)).toBeGreaterThan(0);
  expect(land(15)).toBeLessThan(128);
  expect(land(16)).toBe(128);
  expect(data[offset(16)+2]).toBe(255);
  expect(data[offset(17)+2]).toBe(0);
  expect(land(17)).toBeGreaterThan(128);
  expect(land(18)).toBe(255);
  const previous = data.slice();
  const version = field.texture.version;
  setZone(state, 16, 8, GRASS_ZONE);
  field.updateBucket(state, 1, 0);
  expect(data).toEqual(previous);
  field.flush();
  expect(field.texture.version).toBe(version + 1);
  expect(land(15)).toBeLessThan(previous[offset(15)+1]!);
  expect(land(16)).toBeLessThan(128);
  expect(data[offset(16)+2]).toBe(0);
  expect(data.every((v, i) => i % 4 !== 0 || v === previous[i])).toBe(true);
  field.updateBucket(state, 1, 0);
  field.flush();
  expect(field.texture.version).toBe(version + 1);
  field.dispose();
});

it('keeps the offshore sand mask uniform along edited beach tips and bucket seams', () => {
  const state = makeState(32,16);
  for (let y=0;y<16;y++) for (let x=0;x<32;x++) setZone(state,x,y,OFF_MAP_ZONE);
  setZone(state,16,8,SAND_ZONE);
  const field = new CoastField(state);
  const {width,height,data} = field.texture.image;
  const mark = (x: number,y: number) => 255-data[4*((y+(height-16)/2)*width+x+(width-32)/2)+1]!;
  // No decorative directions packed into the offshore samples.
  expect([mark(15,8),mark(17,8),mark(16,7),mark(16,9)]).toEqual([0,0,0,0]);
  expect([mark(15,7),mark(17,9),mark(16,8)]).toEqual([0,0,0]);
  setZone(state,16,9,SAND_ZONE);
  field.updateBucket(state,1,0);
  field.flush();
  expect(mark(15,8)).toBe(0);
  setZone(state,15,7,SAND_ZONE);
  field.updateBucket(state,0,0);
  field.flush();
  // The same sea cell now has a cove opening towards the lower left.
  expect(mark(15,8)).toBe(0);
  setZone(state,14,8,SAND_ZONE);
  field.updateBucket(state,0,0);
  field.flush();
  expect(mark(15,8)).toBe(0);
  field.dispose();
});

it('only bypasses the shelf past its last possible contribution including river mouths', () => {
  const layer = new TerrainLayer3D({
    scene: new THREE.Scene(), meshState: () => state, hiddenLayers: () => new Set(),
    numbersShown: () => false, gridUniforms: createGridUniforms(),
  });
  const state = makeState(8,8);
  layer.drape();
  layer.buildAll(state);
  layer.setPreview(true, { value: 0 });
  const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as Parameters<THREE.Material['onBeforeCompile']>[0];
  layer.wetMat.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  const source = shader.fragmentShader;
  const threshold = Number(/if \(nearBeach >= ([\d.]+)\)/.exec(source)?.[1]);
  // Both signed wave trains and the filtered normal can line up at their minima.
  const minX = -.5-.057-.115, minY = -.5-.162-.081;
  const coast = threshold + .22*minX + .09*minY;
  expect(threshold).toBeLessThan(12);
  expect(coast+1.08*minX+.38*minY).toBeGreaterThan(10.4);
  expect(coast+.33*minX+.24*minY).toBeGreaterThan(1.74);
  expect(coast).toBeGreaterThan(6.4);
  expect(threshold+.052*minX+.039*minY).toBeGreaterThan(.85);
  expect(source).toContain('nearBeach < 1.48 || apron > 0.');
  expect(source.match(/foamRaft\(p,t,footprint\)/g)).toHaveLength(1);
  layer.dispose();
});

it('rounds the projected film inside a cove while preserving the dry cutoff and submerged toe', () => {
  const field = new CoastField(makeState(8,8));
  const mat = new THREE.MeshLambertMaterial();
  field.bind(mat,false);
  const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as Parameters<typeof mat.onBeforeCompile>[0];
  mat.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  const source = shader.fragmentShader;
  const sand = Number(/float beachReach = beach \+ ([.\d]+) \+ washOffset/.exec(source)?.[1]);
  const sea = Number(/float seaReach = atSea \+ ([.\d]+);/.exec(source)?.[1]);
  const radius = Number(/const float radius = ([.\d]+);/.exec(source)?.[1]);
  const threshold = Number(/beachReach > -([.\d]+)/.exec(source)?.[1]);
  expect(source).toContain('smoothstep(-.26,.26,front)');
  expect(threshold).toBe(.26);
  expect(source).toContain('min(beachReach,seaReach) - overlapWidth*overlapWidth*(.25/radius)');
  expect(source).toContain('(.13*eddy + .08*sandGrain - .12*runup)*(1.-slope)');
  expect(source.match(/coastDistance\(plane\)/g)).toHaveLength(1);

  const front = (a: number, b: number) =>
    Math.min(a,b) - Math.max(0,radius-Math.abs(a-b))**2/(4*radius);
  // At the crossing the two limits must be interchangeable and have
  // equal influence. On a straight run preserve the nearer one exactly.
  const h = 1e-5;
  expect(front(h,0)).toBe(front(0,h));
  expect((front(h,0)-front(0,0))/h).toBeCloseTo(.5,4);
  expect((front(0,0)-front(-h,0))/h).toBeCloseTo(.5,4);
  expect(front(.1,.9)).toBe(.1);
  expect(front(.9,.1)).toBe(.1);
  // A one-cell return can undershoot both fields by a fraction of
  // a cell. Keep partial cover there at rest and full cover on the toe.
  expect(front(sand-.35,sea-.05)).toBeGreaterThan(-threshold);
  expect(front(sand+.39,sea+.39)).toBeGreaterThan(threshold);
  const maximum = (.13+.08)*.5 + .12*(.014+.418+.154+.055);
  expect(sand+maximum-.77).toBeLessThan(-threshold);
  field.dispose();
  mat.dispose();
});

it('reflects the sky on an exposed wet shoulder without extending the film onto straight sand', () => {
  const state = makeState(16,16);
  for (let y=0;y<16;y++) for (let x=0;x<16;x++) {
    setZone(state,x,y,y < 8 || (y === 8 && x >= 8) ? SAND_ZONE : OFF_MAP_ZONE);
  }
  const field = new CoastField(state), flags = new THREE.Vector4(1,1,1,1);
  const mat = new THREE.MeshLambertMaterial();
  field.bind(mat,false,flags);
  const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as Parameters<typeof mat.onBeforeCompile>[0];
  mat.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  expect(shader.uniforms.uTideFlags!.value).toBe(flags);
  const source = shader.fragmentShader;
  expect(source).toContain('film = max(smoothstep(-.27,.32,flow),slope)*apron*sandShare*uTideFlags.x');
  expect(source).toContain('capeFilm = film*uTideFlags.w*smoothstep(.10,.52,beach-.5*slope)*(1.-smoothstep(.78,1.,slope))');
  expect(source).toContain('mirror = capeFilm*(.02+.54*g2*g2*grazing)');
  expect(source).toContain('mix(reflectedLight.indirectDiffuse,hemisphereLights[0].skyColor,mirror)');
  // Sample the actual signed, quantized texture at a straight section
  // and at the corner of a one-cell spit. Texture centres sit at n+.5.
  const {width,height,data} = field.texture.image;
  const red = (x: number,y: number) => data[4*((y+(height-16)/2)*width+x+(width-16)/2)]!;
  const mix = THREE.MathUtils.lerp, step = THREE.MathUtils.smoothstep;
  const shelf = (x: number,y: number) => {
    const i = Math.floor(x-.5), j = Math.floor(y-.5);
    const row = (v: number) => mix(red(i,v),red(i+1,v),x-.5-i);
    return (mix(row(j),row(j+1),y-.5-j)/127.5-1)*12;
  };
  const exposed = (distance: number, slope: number) =>
    step(distance-.5*slope,.10,.52)*(1-step(slope,.78,1));
  // The shallowest allowed drop is .259 over half a cell. The straight
  // rolled mesh cannot fall less than the linear part of its shelf law.
  for (let i=0;i<=50;i++) {
    const d = i/100;
    const lowerBound = step(.259*.84*2*d,0,.25);
    expect(exposed(shelf(4,8+d),lowerBound)).toBe(0);
  }
  const cape = shelf(7.75,9);
  expect(exposed(cape,.5)).toBeGreaterThan(.95);
  expect(exposed(cape,1)).toBe(0);
  field.dispose();
  mat.dispose();
});

it('keeps the moving swash continuous on sand and sea, including at the shorter fork cutoff', () => {
  const state = makeState(8,8);
  const layer = new TerrainLayer3D({
    scene: new THREE.Scene(), meshState: () => state, hiddenLayers: () => new Set(),
    numbersShown: () => false, gridUniforms: createGridUniforms(),
  });
  layer.drape();
  layer.buildAll(state);
  const clock = { value: 2.5 };
  layer.setPreview(true,clock);
  const compile = (mat: THREE.Material) => {
    const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as Parameters<typeof mat.onBeforeCompile>[0];
    mat.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    return shader;
  };
  const sand = compile(layer.opaqueMat), water = compile(layer.wetMat);
  for (const dynamic of [true, false, true]) {
    layer.setWaterOptions({ dynamic });
    expect(sand.uniforms.uStreamTime).toBe(clock);
    expect(water.uniforms.uStreamTime).toBe(clock);
    expect(sand.uniforms.uTideFlags!.value.y).toBe(Number(dynamic));
    expect(water.uniforms.uWaterFlags!.value.y).toBe(Number(dynamic));
  }
  const helpers = (s: string) => s.slice(s.indexOf('float swashLine('),s.indexOf('uniform vec2 uCoastSize'));
  const source = water.fragmentShader, shared = helpers(source);
  expect(shared).toBe(helpers(sand.fragmentShader));
  expect(sand.fragmentShader).toContain('swashLine(s,washTime)');
  expect(source).toContain('swashLine(p,t)');

  // Read the amplitudes in the actual shader. The inner arc and both
  // sines range over [-1,1], independently of frequency or clock phase.
  const line = /return ([.\d]+)\+([.\d]+)\*sin\([^)]+\)\+([.\d]+)\*arc\+([.\d]+)\*sin/.exec(shared)!;
  const mean = Number(line[1]), swing = Number(line[2])+Number(line[3])+Number(line[4]);
  const limit = Number(/if \(nearBeach < ([.\d]+)\) \{\s+float lapping/.exec(source)![1]);
  expect(limit).toBe(1.48);
  const gx = .5+.057+.115, gy = .5+.162+.081, aa = .21;
  expect(.39+.28*gx+.12*gy+.25+aa).toBeLessThan(limit);
  expect(mean+swing+.18+aa).toBeLessThan(limit);
  expect(shared).toContain('(.26+.09*sin(4.*a-t))');
  expect(mean+swing+.09+.26+.09+.082*gy+.107+aa).toBeLessThan(limit);
  // On the dry side the footprint appears on both sides and cancels.
  const flow = -1.54-(mean-swing)+(.173+.088)*.5;
  expect(flow).toBeLessThan(-.27);
  expect(flow).toBeLessThan(-(.273+.068+.089+.069));

  // The return and the long crest move in opposite directions. Retain
  // the six existing scalar waves and avoid further shoreline lookups.
  const waves = source.slice(source.indexOf('float crossSea ='),source.indexOf('seaSpray = sea*coastDetail'));
  expect(waves).toContain('sin(.81*crossSea-.84*t)');
  expect(waves).toContain('sin(direction*.71+.67*t)');
  expect(waves).toMatch(/float shoreLip = [^;]*ebb/);
  expect(waves).toContain('waveTip*crestLight');
  // The shared swash ends at 1.48. Only thin the offshore crest after
  // both bubble networks are available, before either tip contribution.
  const drain = waves.indexOf('float drain = smoothstep(1.48,2.42,nearBeach)*swellDetail');
  expect(drain).toBeGreaterThan(waves.indexOf('raft = group*foamRaft'));
  expect(waves.slice(drain)).toContain('1.-max(raft,bubbleNet)');
  const thin = waves.indexOf('waveTip *= 1.-drain');
  expect(thin).toBeGreaterThan(drain);
  expect(waves.indexOf('max(.95*waveTip,wake*bubbles)')).toBeGreaterThan(thin);
  expect(waves.indexOf('waveTip*crestLight')).toBeGreaterThan(thin);

  // The apron cut must not switch off the coarse bubbles while the
  // brightest possible tip is still visible, even at the leading edge.
  const widest = .66+.77+.19*gx;
  const extent = (.314+.125)*widest+aa;
  expect(extent+.35).toBeLessThan(1.52);
  expect(waves.match(/\b(?:cos|sin)\(/g)).toHaveLength(6);
  expect(waves+shared).not.toMatch(/\b(?:texture\w*|meadowNoise|coastDistance)\s*\(/);

  // The Frobenius norm bounds the displacement Jacobian everywhere.
  // A norm below unity prevents the distorted bubble sheet folding.
  const froth = shared.slice(shared.indexOf('float coastFroth('));
  const warp = /vec2 eddy = sin\(mat2\(([^)]+)\)\*shape/.exec(froth)![1]!.split(',').map(Number);
  const gain = Number(/shape \+= ([.\d]+)\*eddy/.exec(froth)![1]);
  expect(gain*Math.hypot(...warp)).toBeLessThan(1);
  expect(froth.match(/\b(?:cos|sin)\(/g)).toHaveLength(3);
  layer.dispose();
});
