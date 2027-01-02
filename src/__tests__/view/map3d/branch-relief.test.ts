import * as THREE from 'three';
import { expect, it } from 'vitest';
import { makeState } from '../../_support/map-state';
import { getSpec, loadModels, modeledIds } from '../../../view/map3d/models/registry';
import { modelGeometry } from '../../../view/map3d/models/build-model';
import { catalogTree } from '../../../view/map3d/vegetation/catalog-tree';
import { VegetationLayer } from '../../../view/map3d/vegetation/layer';
import { createProximityFade } from '../../../view/map3d/draw/proximity-fade';

const ids = ['tree-ginkgo','tree-apple','tree-mango','tree-plum'];

it.each(['full','lite'] as const)('retains lateral shade below open %s crowns', async quality => {
  await loadModels(ids);
  const { smoothstep } = THREE.MathUtils;
  for (const id of ids) {
    const g = catalogTree(modelGeometry(id,quality)!,id);
    const paint = g.getAttribute('aLeafPaint'), light = g.getAttribute('aTreeLight');
    const axis = g.getAttribute('aCrownAxis'), flex = g.getAttribute('aFlex');
    const color = g.getAttribute('color');
    let top = 0, lateral = 0, reopened = 0, invalid = 0;
    for (let i = 0; i < flex.count; i++) {
      if (paint.getZ(i) <= 0 || light.getY(i) || light.getZ(i)) continue;
      if (paint.getY(i) < -1.5 && color.getY(i) < color.getX(i)) continue;
      const h = flex.getX(i);
      const previous = 1-smoothstep(h,.039,.087);
      const opening = smoothstep(axis.getY(i),.05,.76)*light.getX(i);
      const shade = (1-smoothstep(h,.031,.066))*(1-opening);
      if (!(shade >= 0 && shade <= previous)) invalid++;
      if (h >= .066 && shade === 0) top++;
      if (axis.getY(i) <= .05 && shade > .3) lateral++;
      if (h < .066 && opening > .1 && shade < previous) reopened++;
    }
    expect(invalid,id).toBe(0);
    expect(Math.min(top,lateral,reopened),id).toBeGreaterThan(0);
  }
});

it.each(['full','lite'] as const)('keeps %s root and fold selectors off fruit and on homogeneous triangles', async quality => {
  await loadModels(ids);
  for (const id of ids) {
    const source = modelGeometry(id,quality)!;
    const g = catalogTree(source,id);
    const paint = g.getAttribute('aLeafPaint'), light = g.getAttribute('aTreeLight');
    const color = g.getAttribute('color'), flex = g.getAttribute('aFlex'), pos = g.getAttribute('position');
    const axis = g.getAttribute('aCrownAxis');
    const parts = getSpec(id)!.parts;
    const wood = new Set(parts.filter(p=>p.shape==='cylinder').map(p=>new THREE.Color(p.color).getHex()));
    const leaves = new Set(parts.filter(p=>p.shape==='petal').map(p=>new THREE.Color(p.color).getHex()));
    const swatch = new THREE.Color();
    let roots = 0, stems = 0, sides = 0, fruit = 0, mixed = 0, bad = 0;
    const indices = g.index;
    const height = g.boundingBox!.max.y - g.boundingBox!.min.y;
    let face = -1;
    for (let corner = 0; corner < (indices?.count ?? pos.count); corner++) {
      const i = indices?.getX(corner) ?? corner;
      const rgb = swatch.setRGB(color.getX(i),color.getY(i),color.getZ(i)).getHex();
      const family = paint.getY(i);
      // Match the existing warm-fruit exclusion before filtering wood.
      const mask = family < -1.5 && color.getY(i) < color.getX(i) ? 0 : paint.getZ(i);
      const stem = family < -.5 && light.getZ(i) > .5 && mask === 0 && light.getY(i) === 0;
      const leaf = family < -.5 && mask > 0 && light.getY(i) === 0;
      if (wood.has(rgb) !== stem || leaves.has(rgb) !== leaf || (stem && leaf)) bad++;
      const channel = stem ? 2 : leaf ? 1 : 0;
      if (corner%3 === 0) face = channel;
      if (face !== channel) mixed++;
      if (stem) {
        stems++;
        const h = Math.sqrt(flex.getX(i)/.092);
        if (Math.abs(h - (pos.getY(i)-g.boundingBox!.min.y)/height) > 1e-5) bad++;
        if (h === 0) roots++;
      } else if (leaf) {
        if (Math.abs(axis.getY(i)) < .5) sides++;
      } else fruit++;
    }
    expect({bad,mixed},id).toEqual({bad:0,mixed:0});
    expect(Math.min(roots,stems,sides),id).toBeGreaterThan(0);
    if (id !== 'tree-ginkgo') expect(fruit,id).toBeGreaterThan(0);
    for (const key of ['color','position','normal']) {
      expect(g.getAttribute(key).array).toEqual(source.getAttribute(key).array);
    }
    g.dispose();
  }
});

it.each(['full','lite'] as const)('preserves %s exposure across every signed orchard triangle', async quality => {
  const trees = modeledIds().filter(id => id.startsWith('tree-'));
  await loadModels(trees);
  const orchard = new Set(['tree-apple','tree-mango','tree-plum']);
  const seen = new Set<string>();
  for (const id of trees) {
    const g = catalogTree(modelGeometry(id,quality)!,id);
    const paint = g.getAttribute('aLeafPaint'), light = g.getAttribute('aTreeLight');
    const count = g.index?.count ?? paint.count;
    const family = orchard.has(id) ? -2 : id === 'tree-ginkgo' ? -1 : undefined;
    let invalid = 0, exposure = 0, packed = 0;
    for (let k = 0; k < count; k++) {
      const i = g.index?.getX(k) ?? k;
      const selector = paint.getY(i);
      if (family === undefined ? selector < 0 : selector !== family) invalid++;
      // Vary shelter across the face, including the darkest possible
      // lip, bough, overhang and neighbour factors at the first corner.
      const weight = [.125,.25,.625][k%3]!;
      const shade = k%3 === 0 ? .79*(1-.53)*(1-.45*1.2)*(1-.48) : 1;
      const sky = Math.fround(light.getX(i)*shade);
      if (!(sky > 0 && sky <= 1)) invalid++;
      exposure += weight*sky;
      packed += weight*(selector < -1.5 ? -sky : sky);
      if (k%3 === 2) {
        if ((packed < 0) !== orchard.has(id) || Math.abs(packed) !== exposure) invalid++;
        if (packed < 0) seen.add(id);
        exposure = packed = 0;
      }
    }
    expect(invalid,id).toBe(0);
    g.dispose();
  }
  expect(seen).toEqual(orchard);
});

it.each(['full','lite'] as const)('isolates the %s bark triangles from all leaf and fruit shading', async quality => {
  const trees = modeledIds().filter(id => id.startsWith('tree-'));
  await loadModels(trees);
  const swatch = new THREE.Color();
  let crossings = 0;
  for (const id of trees) {
    const g = catalogTree(modelGeometry(id,quality)!,id);
    const wood = g.getAttribute('aTreeLight'), paint = g.getAttribute('aLeafPaint');
    const pos = g.getAttribute('position'), flex = g.getAttribute('aFlex'), color = g.getAttribute('color');
    const stems = new Set(getSpec(id)!.parts.filter(p => p.shape === 'cylinder').map(p => new THREE.Color(p.color).getHex()));
    let mixed = 0, invalid = 0, count = 0, low = 0;
    let packed = 0, opening = 0;
    for (let k = 0; k < (g.index?.count ?? pos.count); k++) {
      const i = g.index?.getX(k) ?? k;
      if (wood.getZ(i) > .5) {
        count++;
        if (paint.getZ(i) !== 0 || wood.getY(i) !== 0) invalid++;
        const y = pos.getY(i);
        if (y < .38) low++;
        // A warm petal can carry the wood flag high in the crown.
        // Neither the side gradient nor contact may reach that petal.
        if (y < .38 || flex.getX(i) < .01) {
          const rgb = swatch.setRGB(color.getX(i),color.getY(i),color.getZ(i)).getHex();
          if (!stems.has(rgb) || y < 0) invalid++;
        }
      }
      // The channel stores negative opening on the crown and linear
      // height above one on bark. Test interpolation across the full
      // range, including the endpoints where the original mask lives.
      const weight = [.27,.12,.61][k%3]!;
      const exposure = [0,.46,1][k%3]!;
      packed += weight*(wood.getZ(i) ? 1+exposure : -exposure);
      opening += weight*exposure;
      if (k%3 === 2) {
        if (count !== 0 && count !== 3) mixed++;
        const bark = Number(packed >= .5);
        if (bark !== wood.getZ(i) || Math.abs(Math.abs(packed-bark)-opening) > 1e-6) invalid++;
        packed = opening = 0;
        if (low > 0 && low < 3) crossings++;
        count = low = 0;
      }
    }
    expect({invalid,mixed},id).toEqual({invalid:0,mixed:0});
    g.dispose();
  }
  expect(crossings).toBeGreaterThan(0);
});

it('preserves the warm lower fans without opening shaded fruit, green leaves or pink blossoms', async () => {
  const trees = [...ids,'tree-peach'];
  await loadModels(trees);
  const { smoothstep } = THREE.MathUtils;
  for (const id of trees) {
    const g = catalogTree(modelGeometry(id)!,id);
    const paint = g.getAttribute('aLeafPaint'), light = g.getAttribute('aTreeLight');
    const color = g.getAttribute('color');
    let preserved = 0, changed = 0, ordinary = 0;
    for (let i = 0; i < paint.count; i++) {
      if (light.getZ(i)) continue;
      const red = color.getX(i), green = color.getY(i);
      const leaf = paint.getY(i) < -1.5 && red > green ? 0 : paint.getZ(i);
      const gold = leaf*(1-light.getY(i))*smoothstep(red-green,0,.28*Math.max(.001,red));
      // At the same low opening the warm mask should keep the original
      // leaf pattern out of the cool shade response, even with no beam.
      const low = smoothstep(.35,.19,.92);
      const opening = low+(1-low)*gold;
      if (id === 'tree-ginkgo' && leaf === 1) {
        if (opening > .99) preserved++;
        else changed++;
      } else if (id !== 'tree-ginkgo') {
        ordinary++;
        if (opening !== low) changed++;
      }
    }
    expect(changed,id).toBe(0);
    expect(id === 'tree-ginkgo' ? preserved : ordinary,id).toBeGreaterThan(0);
    g.dispose();
  }
});

it('keeps the shade pocket continuous across tiers and moves it with the planting', () => {
  const { smoothstep, lerp } = THREE.MathUtils;
  // A diameter through the local opening. Hold the incoming beam fixed
  // to isolate the variation from the original two-lobed gain.
  const beam = (x: number, stem: number, opening: number, shaft = .5) => {
    const p = x+(.60-stem)*opening;
    const clear = smoothstep((p-1.36*opening)**2+2.4*(stem-.63)**2,.018,.37);
    return lerp(shaft,1,.38*smoothstep(-p*opening,0,.32))*(.05+.95*clear);
  };
  for (const sign of [-1,1]) {
    const x = .55*sign, opening = .4*sign;
    expect(beam(x,.55,opening)).toBeLessThan(.05);
    expect(beam(x,.72,opening)).toBeLessThan(.05);
    expect(beam(x,1,opening)).toBeGreaterThan(.45);
    expect(beam(-x,.63,opening)).toBeGreaterThan(.60);
    expect(beam(x,.63,-opening)).toBeCloseTo(beam(-x,.63,opening));
    for (const shaft of [0,.5,1]) for (let i=0;i<=100;i++) {
      const value = beam(x,i/100,opening,shaft);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    }
  }
});

it('bounds the gain of an inward facing lip', () => {
  const gain = (sideLight: number, y: number, fold: number, gap: number) =>
    1-.57*(1-y*y)*(.56*fold+.44*(1-gap))*(.70-.60*sideLight);
  expect(gain(-.5,0,1,0)).toBeCloseTo(.43);
  expect(gain(.5,0,1,0)).toBeGreaterThan(gain(-.5,0,1,0));
  expect(gain(-.5,0,0,1)).toBe(1);
  expect(gain(-.5,1,1,0)).toBe(1);
  expect(gain(-.5,-1,1,0)).toBe(1);
});

it('splits sky-facing caps at the same openings as the skirts without reversing the gain', () => {
  // At maximum exposure retain the original peak and baked sky return.
  const gain = (y: number, gap: number, sky = 0, tier = 1, {opening = .5, side = .5} = {}) =>
    1+Math.max(0,y)*((.68+.24*opening)*gap-.61 + (.28+.24*side)*sky*tier*(1-gap));
  expect(gain(1,0,1)).toBeCloseTo(.79);
  expect(gain(1,0,1,0)).toBe(gain(1,0));
  expect(gain(1,1,1)).toBe(gain(1,1));
  expect(gain(1,.5,1)).toBeCloseTo(.99);
  expect(gain(1,0,.5)).toBeCloseTo(.59);
  expect(gain(1,0)).toBeCloseTo(.39);
  expect(gain(1,1)).toBeCloseTo(1.19);
  expect(gain(.5,0)).toBeGreaterThan(gain(1,0));
  expect(gain(1,1,1,1,{opening:-.5,side:-.5})).toBeCloseTo(.95);
  expect(gain(1,0,1,1,{opening:-.5,side:-.5})).toBeCloseTo(.55);
  // The aperture changes the exposed peak. Side light changes only
  // the covered orchard return, and never darkens a fully open gap.
  for (const opening of [-.5,0,.5]) {
    for (const side of [-.5,0,.5]) {
      const open = gain(1,1,1,1,{opening,side});
      const shut = gain(1,0,1,1,{opening,side});
      expect(open).toBe(gain(1,1,0,1,{opening}));
      expect(shut).toBe(gain(1,0,1,1,{opening:0,side}));
      expect(gain(1,0,1,0,{opening,side})).toBeCloseTo(.39);
      expect(gain(1,0,0,1,{opening,side})).toBeCloseTo(.39);
      expect(open).toBeGreaterThan(shut);
      expect(open).toBeLessThanOrEqual(1.19 + Number.EPSILON);
      expect(shut).toBeGreaterThanOrEqual(.55 - Number.EPSILON);
      expect(gain(1,.5,1,1,{opening,side})).toBeCloseTo((open+shut)/2);
      for (const y of [-1,-.5,0]) expect(gain(y,.5,1,1,{opening,side})).toBe(1);
    }
  }
  for (const y of [-1,-.5,0]) {
    expect(gain(y,0,1)).toBe(1);
    expect(gain(y,0)).toBe(1);
    expect(gain(y,1)).toBe(1);
  }
});

it('keeps relief local to the dry-day catalogue pass and the original three texture taps', async () => {
  await loadModels(ids);
  const stock = new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true,side:THREE.DoubleSide});
  const layer = new VegetationLayer(new THREE.Scene(),createProximityFade(),{value:0});
  const groups = new Map(ids.map(id=>{
    const geo = modelGeometry(id)!;
    const mesh = new THREE.InstancedMesh(geo,stock,1);
    mesh.name = 'm:'+id;
    mesh.setMatrixAt(0,new THREE.Matrix4());
    const group = {geo,mesh,isModel:true,capacity:1,instances:[],boundsStale:false};
    return [mesh.name,group] as const;
  }));
  const sun = new THREE.DirectionalLight();
  sun.position.set(-.94,1.23,.23);
  const update = (daySun?: THREE.DirectionalLight,snow=false) =>
    layer.update(makeState(),groups,new THREE.Vector3(),12,{trees:true,wind:true,grass:false,daySun,snow});
  update(sun);
  for (const {mesh} of groups.values()) {
    const shader = {...THREE.ShaderLib.lambert, uniforms:{}} as Parameters<THREE.Material['onBeforeCompile']>[0];
    mesh.material.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
    const v = shader.vertexShader, f = shader.fragmentShader;
    expect(mesh.material.customProgramCacheKey()).toMatch(/^vegetation-v56-/);
    const petals = v.indexOf('bool petals = aLeafPaint.x > 1.16 && vTreeLight.y > .5 && color.r < .86;');
    const start = v.lastIndexOf('#if NUM_DIR_LIGHTS == 1',petals);
    expect(start).toBeGreaterThan(v.indexOf('vLeafPaint.z = 0.;'));
    expect(v.slice(start,petals)).toContain('if (uSnowDust == 0.)');
    const shared = v.slice(petals,v.indexOf('float gold =',petals));
    expect(shared).toContain('if (vLeafPaint.z > 0. && (aLeafPaint.y < -.5 || petals))');
    expect(shared).toContain('vec2 p = position.xz + (.60-stem)*opening;');
    const pocket = shared.indexOf('if (aLeafPaint.y == -1. || petals)');
    expect(pocket).toBeGreaterThan(shared.indexOf('float shaft ='));
    const lighting = shared.slice(pocket,shared.indexOf('float sky =',pocket));
    expect(lighting).toContain('vec2 pocket = p - 1.36*opening;');
    expect(lighting).toContain('smoothstep(.018,.37,dot(pocket,pocket)+2.4*rise*rise)');
    expect(lighting).toContain('shaft = mix(shaft,1.,.38*opposite)*(.05+.95*clear);');
    expect(shared).toContain('aLeafPaint.y == -1. ? .76 : (petals ? .64 : .28)');
    expect(f).not.toContain('vec2 pocket');
    expect(shared).toContain('vBranch.w = mix(vBranch.w,sky,share);');
    expect(shared).toContain('vTreeLight.x = mix(vTreeLight.x,.30+.65*sky,share);');
    expect(shared).toContain('vLeafPaint.x = mix(vLeafPaint.x,-.56+.80*shaft+.13*stem,share);');
    expect(shared).not.toMatch(/texture|texelFetch|aCrownAxis|uPlantTime|viewMatrix|transformed|vColor|vLeafPaint\.z\s*=/);
    expect(f).not.toContain('float lobes');
    expect(f.match(/texture2D\(uLeafPaint,/g)).toHaveLength(3);
    const dry = v.indexOf('if (uCrownSun.y > 0. && uSnowDust == 0.');
    expect(dry).toBeGreaterThan(v.indexOf('vLeafPaint.z = 0.;'));
    const fan = v.indexOf('mat2 fan = mat2(along,yaw,-yaw,along)');
    expect(fan).toBeGreaterThan(dry);
    expect(fan).toBeLessThan(v.indexOf('vPlanes *= vPlanes;'));
    expect(v).toContain('vec2 flankAxis = fan*aCrownAxis.xz;');
    expect(v).toContain('site.xz = (fan*site.xz)*(1.40+.48*opening.y);');
    const scale = v.indexOf('site *= vec3(.74,.80,.74);');
    expect(v.slice(fan,v.indexOf('vBranch.xyz = site')).match(/site \*=/g)).toHaveLength(1);
    expect(v).not.toContain('vec3(1.31,1.,1.31)');
    expect(v).toContain('if (aLeafPaint.y < -1.5) vCrown.z = -vCrown.z;');
    expect(f).toContain('vec3 vTreeLight = vec3(abs(vCrown.z),0.,vCrown.w);');
    expect(f).not.toContain('flankAxis');
    const cover = f.indexOf('float covered = clamp(max(0.,-vCrown.y)*(1.06-.62*skyFraction-.44*shelter)-foldGain,0.,1.);');
    const screen = f.indexOf('if (vCrown.z < 0.) {');
    expect(screen).toBeGreaterThan(f.indexOf('rim * rim * transmission'));
    expect(cover).toBeGreaterThan(screen);
    const end = f.indexOf('#include <opaque_fragment>');
    const close = f.indexOf('}',screen);
    expect(close).toBeGreaterThan(f.indexOf('- outgoingLight * vec3(.50,.48,.08)'));
    expect(close).toBeLessThan(end);
    const fillLight = f.slice(cover,end);
    expect(fillLight).toContain('covered * (reflectedLight.indirectDiffuse * vec3(.05,.08,.78)');
    expect(fillLight).toContain('- outgoingLight * vec3(.50,.48,.08)');
    expect(fillLight).not.toMatch(/texture|vColor|diffuseColor|discard|uPlantTime|normal/);
    expect(v.indexOf('cleft = vLeafPaint.z * side')).toBeGreaterThan(dry);
    expect(v).toContain('vLeafPaint.x -= .57*cleft*(.70-.60*sideLight)*(1.+vLeafPaint.x);');
    expect(f).not.toContain('cleft');
    expect(f).not.toContain('float foot =');
    const cap = v.indexOf('float cap = (.68+.24*opening.x)*gap-.61;');
    expect(v).toContain('vec2 opening = fract(plant*vec2(.371,.243)+variant*vec2(.73,1.29))-.5;');
    expect(v).toContain('float gapLight = smoothstep(-.37,.37,flank)-.5;');
    expect(cap).toBeGreaterThan(dry);
    expect(cap).toBeLessThan(v.indexOf('float shelter ='));
    const orchard = v.indexOf('if (aLeafPaint.y < -1.5)',cap);
    const fill = v.indexOf('cap += (.28+.24*gapLight)*aTreeLight.x*tier*(1.-gap);');
    expect(orchard).toBeGreaterThan(cap);
    expect(scale).toBeGreaterThan(orchard);
    expect(fill).toBeGreaterThan(scale);
    expect(fill).toBeLessThan(v.indexOf('} else {',orchard));
    expect(v.indexOf('capLight = max(0.,aCrownAxis.y)*cap;')).toBeGreaterThan(fill);
    expect(v.indexOf('vLeafPaint.x += capLight*(1.+vLeafPaint.x);'))
      .toBeGreaterThan(v.indexOf('vLeafPaint.x += (11.*aFlex-.54)'));
    expect(f).not.toContain('capLight');
    expect(v.slice(cap,fill)).not.toMatch(/uPlantTime|transformed|viewMatrix|vColor|texture2D|texelFetch/);
    update();
    expect(shader.uniforms.uCrownSun!.value).toEqual(new THREE.Vector3());
    update(sun,true);
    expect(shader.uniforms.uSnowDust!.value).toBe(1);
    update(sun);
    expect(shader.uniforms.uSnowDust!.value).toBe(0);
  }
  layer.dispose();
  for (const {mesh,geo} of groups.values()) {
    expect(mesh.geometry).toBe(geo);
    expect(mesh.material).toBe(stock);
    mesh.dispose();
  }
  stock.dispose();
});

it('screens warm light under dry leaf folds and leaves the open tips and stock fruit alone', () => {
  const { clamp } = THREE.MathUtils;
  const cover = (signedLeaf: number, sky: number, shelter: number, red: number) => {
    const mask = Math.max(0,-signedLeaf);
    const gain = mask*clamp(1.35*(red-.535),-.23,.085);
    return clamp(mask*(1.06-.62*sky-.44*shelter)-gain,0,1);
  };
  // Both inputs are nonnegative linear intensities after Lambert.
  const light = (c: number, outgoing: number, indirect: number) =>
    [.50,.48,.08].map((loss,i) => outgoing+c*(indirect*[.05,.08,.78][i]!-loss*outgoing));
  for (const red of [0,.4,.535,.9,1]) {
    for (const sky of [0,.5,1]) {
      for (const shelter of [0,.5,1]) {
        // Bark and fruit have weight zero, snow and moonlight are unsigned.
        for (const y of [0,.5,1]) expect(cover(y,sky,shelter,red)).toBe(0);
        const c = cover(-1,sky,shelter,red);
        expect(cover(-1,1,shelter,red)).toBeLessThanOrEqual(c);
        expect(cover(-1,sky,1,red)).toBeLessThanOrEqual(c);
        expect(cover(-1,sky,shelter,1)).toBeLessThanOrEqual(c);
        expect(cover(-.5,sky,shelter,red)).toBeLessThanOrEqual(c);
        expect(Math.min(...light(c,1,0))).toBeGreaterThanOrEqual(.5);
        expect(light(c,0,0)).toEqual([0,0,0]);
      }
    }
  }
  expect(cover(-1,1,1,.85)).toBe(0);
  expect(cover(-1,0,0,.24)).toBe(1);
  expect(light(1,1,1)[2]).toBeGreaterThan(1);
  expect(light(1,1,1)[1]).toBeLessThan(1);
});
